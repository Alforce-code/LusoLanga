#!/usr/bin/env python3
"""
LusoLanga - Real Local Backend & SQLite Database Server
Zero external dependencies (Python 3 stdlib only).

- Serves static PWA files from this directory.
- Exposes real REST API endpoints backed by SQLite (data/lusolanga.db):
    GET  /api/health
    GET  /api/state
    POST /api/state
    POST /api/auth/register
    POST /api/auth/login
    POST /api/auth/google
    POST /api/auth/logout
    POST /api/admin/overview   (requires X-Admin-Pass header)
- Blocks direct HTTP access to server.py, .db files, and .env* files.
"""

import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import sqlite3
import sys
import threading
import time
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
DB_PATH = DATA_DIR / "lusolanga.db"
PORT = int(os.environ.get("PORT", "8001"))

# Matches LusoAdapters.verifyAdminPass SHA-256 hash of "luso::LUSO@Admin2026"
ADMIN_PASS_SALT = "luso::"
ADMIN_PASS_HASH = os.environ.get(
    "LUSOLANGA_ADMIN_HASH",
    "8e6feac931072ec4f68d3d955ca21596bd0f1903233ba210ac01d650ca0bd072",
)

DB_LOCK = threading.Lock()
MAX_BODY_BYTES = 5 * 1024 * 1024  # 5 MB safety limit


def now_ms() -> int:
    return int(time.time() * 1000)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=2**14, r=8, p=1)
    return f"scrypt${salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if not stored:
        return False
    if stored.startswith("scrypt$"):
        parts = stored.split("$")
        if len(parts) != 3:
            return False
        _, salt, expected_hex = parts
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=2**14, r=8, p=1)
        return hmac.compare_digest(dk.hex(), expected_hex)
    return hmac.compare_digest(stored, password)


def verify_admin_pass(candidate: str) -> bool:
    if not candidate:
        return False
    digest = hashlib.sha256((ADMIN_PASS_SALT + candidate).encode("utf-8")).hexdigest()
    return hmac.compare_digest(digest, ADMIN_PASS_HASH)


def get_conn() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    handle TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT DEFAULT '',
                    role TEXT NOT NULL DEFAULT 'talent',
                    status TEXT NOT NULL DEFAULT 'Open to Work',
                    category TEXT NOT NULL DEFAULT 'Data & Tech',
                    headline TEXT DEFAULT '',
                    location TEXT DEFAULT 'Malawi',
                    phone TEXT DEFAULT '',
                    whatsapp TEXT DEFAULT '',
                    bio TEXT DEFAULT '',
                    skills_json TEXT DEFAULT '[]',
                    services_json TEXT DEFAULT '[]',
                    auth_provider TEXT NOT NULL DEFAULT 'email',
                    verified INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    last_login_at INTEGER DEFAULT 0,
                    login_count INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS auth_events (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    user_name TEXT DEFAULT '',
                    email TEXT DEFAULT '',
                    event_type TEXT NOT NULL,
                    provider TEXT DEFAULT 'email',
                    ip_address TEXT DEFAULT '',
                    user_agent TEXT DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events(created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_auth_events_user ON auth_events(user_id);

                CREATE TABLE IF NOT EXISTS workspace_state (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    payload TEXT NOT NULL,
                    updated_at INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS messages (
                    id TEXT PRIMARY KEY,
                    from_id TEXT NOT NULL,
                    to_id TEXT NOT NULL,
                    text TEXT DEFAULT '',
                    attachment_type TEXT DEFAULT 'text',
                    local_audio_key TEXT DEFAULT '',
                    is_read INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(from_id, to_id, created_at);
                CREATE INDEX IF NOT EXISTS idx_messages_to_read ON messages(to_id, is_read);
                """
            )
            conn.commit()
        finally:
            conn.close()


def sanitize_user_dict(u: dict) -> dict:
    clean = dict(u)
    clean.pop("passwordHash", None)
    clean.pop("password_hash", None)
    return clean


def row_to_user_summary(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "handle": row["handle"],
        "email": row["email"],
        "role": row["role"],
        "status": row["status"],
        "category": row["category"],
        "headline": row["headline"],
        "location": row["location"],
        "phone": row["phone"],
        "whatsapp": row["whatsapp"],
        "authProvider": row["auth_provider"],
        "verified": bool(row["verified"]),
        "createdAt": row["created_at"],
        "lastLoginAt": row["last_login_at"] or 0,
        "loginCount": row["login_count"] or 0,
    }


def upsert_users_from_state(conn: sqlite3.Connection, users: list) -> None:
    for u in users or []:
        if not isinstance(u, dict):
            continue
        uid = str(u.get("id") or "").strip()
        email = str(u.get("email") or "").strip().lower()
        if not uid or not email:
            continue
        existing = conn.execute("SELECT id, login_count, last_login_at, password_hash FROM users WHERE id = ? OR lower(email) = ?", (uid, email)).fetchone()
        if existing:
            conn.execute(
                """
                UPDATE users SET
                    name = ?, handle = ?, role = ?, status = ?, category = ?,
                    headline = ?, location = ?, phone = ?, whatsapp = ?, bio = ?,
                    skills_json = ?, services_json = ?, verified = ?
                WHERE id = ?
                """,
                (
                    str(u.get("name") or "Member"),
                    str(u.get("handle") or "@member"),
                    str(u.get("role") or "talent"),
                    str(u.get("status") or "Open to Work"),
                    str(u.get("category") or "Data & Tech"),
                    str(u.get("headline") or ""),
                    str(u.get("location") or "Malawi"),
                    str(u.get("phone") or ""),
                    str(u.get("whatsapp") or ""),
                    str(u.get("bio") or ""),
                    json.dumps(u.get("skills") or []),
                    json.dumps(u.get("services") or []),
                    1 if u.get("verified") else 0,
                    existing["id"],
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO users (
                    id, name, handle, email, password_hash, role, status, category,
                    headline, location, phone, whatsapp, bio, skills_json, services_json,
                    auth_provider, verified, created_at, last_login_at, login_count
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    uid,
                    str(u.get("name") or "Member"),
                    str(u.get("handle") or "@member"),
                    email,
                    "",
                    str(u.get("role") or "talent"),
                    str(u.get("status") or "Open to Work"),
                    str(u.get("category") or "Data & Tech"),
                    str(u.get("headline") or ""),
                    str(u.get("location") or "Malawi"),
                    str(u.get("phone") or ""),
                    str(u.get("whatsapp") or ""),
                    str(u.get("bio") or ""),
                    json.dumps(u.get("skills") or []),
                    json.dumps(u.get("services") or []),
                    str(u.get("authProvider") or "demo"),
                    1 if u.get("verified") else 0,
                    int(u.get("createdAt") or now_ms()),
                    int(u.get("lastLoginAt") or 0),
                    int(u.get("loginCount") or 0),
                ),
            )


def record_auth_event(
    conn: sqlite3.Connection,
    user_id: str,
    user_name: str,
    email: str,
    event_type: str,
    provider: str,
    ip_address: str,
    user_agent: str,
) -> dict:
    eid = "ae_" + uuid.uuid4().hex[:12]
    ts = now_ms()
    conn.execute(
        """
        INSERT INTO auth_events (id, user_id, user_name, email, event_type, provider, ip_address, user_agent, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (eid, user_id, user_name, email.lower(), event_type, provider, ip_address, (user_agent or "")[:240], ts),
    )
    return {
        "id": eid,
        "userId": user_id,
        "userName": user_name,
        "email": email.lower(),
        "eventType": event_type,
        "provider": provider,
        "ipAddress": ip_address,
        "userAgent": (user_agent or "")[:240],
        "createdAt": ts,
    }


def strip_state_passwords(state: dict) -> dict:
    if not isinstance(state, dict):
        return {}
    clean = dict(state)
    if isinstance(clean.get("users"), list):
        clean["users"] = [sanitize_user_dict(u) for u in clean["users"] if isinstance(u, dict)]
    return clean


class LusoLangaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        sys.stderr.write(f"[LusoLanga] {self.address_string()} - {format % args}\n")

    def _send_json(self, status: int, data: dict) -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0:
            return {}
        if length > MAX_BODY_BYTES:
            raise ValueError("Payload too large")
        body = self.rfile.read(length)
        return json.loads(body.decode("utf-8"))

    def _is_forbidden_static(self, req_path: str) -> bool:
        norm = req_path.replace("\\", "/").lower()
        if norm.startswith("/data/") or norm.endswith(".db") or norm.endswith(".db-wal") or norm.endswith(".db-shm"):
            return True
        if norm.endswith("/server.py") or norm == "/server.py" or "/.env" in norm or norm.startswith("/supabase/"):
            return True
        return False

    def do_HEAD(self):
        parsed = urlparse(self.path)
        if self._is_forbidden_static(parsed.path):
            self.send_error(403, "Forbidden")
            return
        if parsed.path.startswith("/api/"):
            self._send_json(200, {"ok": True})
            return
        super().do_HEAD()

    def do_GET(self):
        parsed = urlparse(self.path)
        if self._is_forbidden_static(parsed.path):
            self.send_error(403, "Forbidden")
            return

        if parsed.path == "/api/health":
            with DB_LOCK:
                conn = get_conn()
                try:
                    u_cnt = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
                    e_cnt = conn.execute("SELECT COUNT(*) FROM auth_events").fetchone()[0]
                    m_cnt = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
                    st_row = conn.execute("SELECT updated_at FROM workspace_state WHERE id = 1").fetchone()
                    size_b = DB_PATH.stat().st_size if DB_PATH.exists() else 0
                finally:
                    conn.close()
            self._send_json(
                200,
                {
                    "ok": True,
                    "db": "sqlite",
                    "dbPath": "data/lusolanga.db",
                    "dbSizeBytes": size_b,
                    "usersCount": u_cnt,
                    "authEventsCount": e_cnt,
                    "messagesCount": m_cnt,
                    "updatedAt": st_row["updated_at"] if st_row else 0,
                },
            )
            return

        if parsed.path == "/api/messages":
            qs = parse_qs(parsed.query)
            uid = (qs.get("userId") or [""])[0].strip()
            if not uid:
                self._send_json(400, {"ok": False, "error": "userId is required."})
                return
            with DB_LOCK:
                conn = get_conn()
                try:
                    rows = conn.execute(
                        """
                        SELECT id, from_id, to_id, text, attachment_type, local_audio_key, is_read, created_at
                        FROM messages
                        WHERE from_id = ? OR to_id = ?
                        ORDER BY created_at ASC
                        """,
                        (uid, uid),
                    ).fetchall()
                finally:
                    conn.close()
            msgs = [
                {
                    "id": r["id"],
                    "from": r["from_id"],
                    "to": r["to_id"],
                    "text": r["text"] or "",
                    "attachmentType": r["attachment_type"] or "text",
                    "localAudioKey": r["local_audio_key"] or "",
                    "read": bool(r["is_read"]),
                    "createdAt": r["created_at"],
                }
                for r in rows
            ]
            self._send_json(200, {"ok": True, "messages": msgs})
            return

        if parsed.path == "/api/state":
            with DB_LOCK:
                conn = get_conn()
                try:
                    row = conn.execute("SELECT payload, updated_at FROM workspace_state WHERE id = 1").fetchone()
                finally:
                    conn.close()
            if not row:
                self._send_json(200, {"ok": True, "state": None, "updatedAt": 0})
                return
            try:
                state = json.loads(row["payload"])
            except Exception:
                state = None
            self._send_json(200, {"ok": True, "state": state, "updatedAt": row["updated_at"]})
            return

        if parsed.path == "/":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        ip = self.client_address[0] if self.client_address else ""
        ua = self.headers.get("User-Agent") or ""

        try:
            body = self._read_json()
        except ValueError as err:
            self._send_json(413, {"ok": False, "error": str(err)})
            return
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON body."})
            return

        # Send a real user-to-user message (persisted in SQLite messages table)
        if parsed.path == "/api/messages":
            from_id = str(body.get("from") or "").strip()
            to_id = str(body.get("to") or "").strip()
            text = str(body.get("text") or "").strip()
            att_type = str(body.get("attachmentType") or "text").strip()
            audio_key = str(body.get("localAudioKey") or "").strip()
            if not from_id or not to_id or from_id == to_id:
                self._send_json(400, {"ok": False, "error": "Valid sender and recipient required."})
                return
            if not text and not audio_key:
                self._send_json(400, {"ok": False, "error": "Message cannot be empty."})
                return
            mid = str(body.get("id") or ("m_" + uuid.uuid4().hex[:12]))
            ts = int(body.get("createdAt") or now_ms())
            with DB_LOCK:
                conn = get_conn()
                try:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO messages (id, from_id, to_id, text, attachment_type, local_audio_key, is_read, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                        """,
                        (mid, from_id, to_id, text, att_type, audio_key, ts),
                    )
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(
                201,
                {
                    "ok": True,
                    "message": {
                        "id": mid,
                        "from": from_id,
                        "to": to_id,
                        "text": text,
                        "attachmentType": att_type,
                        "localAudioKey": audio_key,
                        "read": False,
                        "createdAt": ts,
                    },
                },
            )
            return

        # Mark incoming messages from partnerId -> userId as read
        if parsed.path == "/api/messages/read":
            user_id = str(body.get("userId") or "").strip()
            partner_id = str(body.get("partnerId") or "").strip()
            if not user_id or not partner_id:
                self._send_json(400, {"ok": False, "error": "userId and partnerId required."})
                return
            with DB_LOCK:
                conn = get_conn()
                try:
                    cur = conn.execute(
                        "UPDATE messages SET is_read = 1 WHERE from_id = ? AND to_id = ? AND is_read = 0",
                        (partner_id, user_id),
                    )
                    conn.commit()
                    updated = cur.rowcount
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "updated": updated})
            return

        # Persist workspace state snapshot (posts, lessons, opps, notifications, etc.)
        if parsed.path == "/api/state":
            incoming = body.get("state")
            if not isinstance(incoming, dict) or not isinstance(incoming.get("users"), list):
                self._send_json(400, {"ok": False, "error": "Missing valid state object."})
                return
            clean_state = strip_state_passwords(incoming)
            ts = now_ms()
            with DB_LOCK:
                conn = get_conn()
                try:
                    upsert_users_from_state(conn, incoming.get("users") or [])
                    conn.execute(
                        """
                        INSERT INTO workspace_state (id, payload, updated_at) VALUES (1, ?, ?)
                        ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at
                        """,
                        (json.dumps(clean_state), ts),
                    )
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "updatedAt": ts})
            return

        # Register user with salted scrypt password + audit event
        if parsed.path == "/api/auth/register":
            email = str(body.get("email") or "").strip().lower()
            name = str(body.get("name") or "").strip()
            password = str(body.get("password") or "")
            provider = str(body.get("authProvider") or "email")
            if not name or not email:
                self._send_json(400, {"ok": False, "error": "Name and email are required."})
                return
            if provider != "google" and len(password) < 6:
                self._send_json(400, {"ok": False, "error": "Password must be at least 6 characters."})
                return
            uid = str(body.get("id") or ("u_" + uuid.uuid4().hex[:10]))
            ts = now_ms()
            pw_hash = hash_password(password) if password else ""

            with DB_LOCK:
                conn = get_conn()
                try:
                    exists = conn.execute("SELECT id FROM users WHERE lower(email) = ?", (email,)).fetchone()
                    if exists:
                        self._send_json(409, {"ok": False, "error": "An account with this email already exists."})
                        return
                    conn.execute(
                        """
                        INSERT INTO users (
                            id, name, handle, email, password_hash, role, status, category,
                            headline, location, phone, whatsapp, bio, skills_json, services_json,
                            auth_provider, verified, created_at, last_login_at, login_count
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1)
                        """,
                        (
                            uid,
                            name,
                            str(body.get("handle") or ("@" + email.split("@")[0])),
                            email,
                            pw_hash,
                            str(body.get("role") or "talent"),
                            str(body.get("status") or "Open to Work"),
                            str(body.get("category") or "Data & Tech"),
                            str(body.get("headline") or ""),
                            str(body.get("location") or "Malawi"),
                            str(body.get("phone") or ""),
                            str(body.get("whatsapp") or ""),
                            str(body.get("bio") or ""),
                            json.dumps(body.get("skills") or []),
                            json.dumps(body.get("services") or []),
                            provider,
                            ts,
                            ts,
                        ),
                    )
                    ev = record_auth_event(conn, uid, name, email, "register", provider, ip, ua)
                    row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(201, {"ok": True, "user": row_to_user_summary(row), "event": ev})
            return

        # Login (verifies scrypt hash for email accounts; logs demo logins honestly)
        if parsed.path == "/api/auth/login":
            email = str(body.get("email") or "").strip().lower()
            password = str(body.get("password") or "")
            if not email:
                self._send_json(400, {"ok": False, "error": "Email is required."})
                return
            with DB_LOCK:
                conn = get_conn()
                try:
                    row = conn.execute("SELECT * FROM users WHERE lower(email) = ?", (email,)).fetchone()
                    if not row:
                        self._send_json(404, {"ok": False, "error": "Account not found."})
                        return
                    if row["auth_provider"] != "demo" and row["password_hash"]:
                        if not verify_password(password, row["password_hash"]):
                            self._send_json(401, {"ok": False, "error": "Incorrect password."})
                            return
                    ts = now_ms()
                    ev_type = "demo_login" if row["auth_provider"] == "demo" else "login"
                    conn.execute(
                        "UPDATE users SET last_login_at = ?, login_count = COALESCE(login_count, 0) + 1 WHERE id = ?",
                        (ts, row["id"]),
                    )
                    ev = record_auth_event(conn, row["id"], row["name"], row["email"], ev_type, row["auth_provider"], ip, ua)
                    updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "user": row_to_user_summary(updated), "event": ev})
            return

        # Google profile sign-in adapter
        if parsed.path == "/api/auth/google":
            email = str(body.get("email") or "").strip().lower()
            name = str(body.get("name") or "").strip() or email.split("@")[0]
            if not email:
                self._send_json(400, {"ok": False, "error": "Email is required."})
                return
            ts = now_ms()
            with DB_LOCK:
                conn = get_conn()
                try:
                    row = conn.execute("SELECT * FROM users WHERE lower(email) = ?", (email,)).fetchone()
                    if row:
                        conn.execute(
                            "UPDATE users SET last_login_at = ?, login_count = COALESCE(login_count, 0) + 1 WHERE id = ?",
                            (ts, row["id"]),
                        )
                        ev = record_auth_event(conn, row["id"], row["name"], row["email"], "google_login", "google", ip, ua)
                        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
                    else:
                        uid = str(body.get("id") or ("u_" + uuid.uuid4().hex[:10]))
                        conn.execute(
                            """
                            INSERT INTO users (
                                id, name, handle, email, password_hash, role, status, category,
                                headline, location, phone, whatsapp, bio, skills_json, services_json,
                                auth_provider, verified, created_at, last_login_at, login_count
                            ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, '', '[]', '[]', 'google', 0, ?, ?, 1)
                            """,
                            (
                                uid,
                                name,
                                str(body.get("handle") or ("@" + email.split("@")[0])),
                                email,
                                str(body.get("role") or "talent"),
                                "Hiring Talent" if body.get("role") == "employer" else "Open to Work",
                                str(body.get("category") or "Data & Tech"),
                                str(body.get("headline") or ""),
                                str(body.get("location") or "Malawi"),
                                str(body.get("phone") or ""),
                                str(body.get("whatsapp") or ""),
                                ts,
                                ts,
                            ),
                        )
                        ev = record_auth_event(conn, uid, name, email, "register", "google", ip, ua)
                        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "user": row_to_user_summary(updated), "event": ev})
            return

        # Logout audit log
        if parsed.path == "/api/auth/logout":
            uid = str(body.get("userId") or "")
            email = str(body.get("email") or "").strip().lower()
            name = str(body.get("name") or "").strip()
            provider = str(body.get("provider") or "email")
            with DB_LOCK:
                conn = get_conn()
                try:
                    ev = record_auth_event(conn, uid, name, email, "logout", provider, ip, ua)
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "event": ev})
            return

        # Protected Admin Overview (users, registrations, logins, reports, DB health)
        if parsed.path == "/api/admin/overview":
            passcode = self.headers.get("X-Admin-Pass") or str(body.get("passcode") or "")
            if not verify_admin_pass(passcode):
                self._send_json(403, {"ok": False, "error": "Invalid admin passcode."})
                return
            day_ago = now_ms() - 24 * 3600 * 1000
            with DB_LOCK:
                conn = get_conn()
                try:
                    user_rows = conn.execute(
                        "SELECT * FROM users ORDER BY COALESCE(NULLIF(last_login_at, 0), created_at) DESC"
                    ).fetchall()
                    ev_rows = conn.execute(
                        "SELECT * FROM auth_events ORDER BY created_at DESC LIMIT 150"
                    ).fetchall()
                    st_row = conn.execute("SELECT payload, updated_at FROM workspace_state WHERE id = 1").fetchone()
                    total_logins = conn.execute(
                        "SELECT COUNT(*) FROM auth_events WHERE event_type IN ('login', 'google_login', 'demo_login')"
                    ).fetchone()[0]
                    active_today = conn.execute(
                        "SELECT COUNT(*) FROM users WHERE last_login_at >= ?", (day_ago,)
                    ).fetchone()[0]
                    size_b = DB_PATH.stat().st_size if DB_PATH.exists() else 0
                finally:
                    conn.close()

            st = json.loads(st_row["payload"]) if st_row else {}
            users_out = [row_to_user_summary(r) for r in user_rows]
            events_out = [
                {
                    "id": r["id"],
                    "userId": r["user_id"],
                    "userName": r["user_name"],
                    "email": r["email"],
                    "eventType": r["event_type"],
                    "provider": r["provider"],
                    "ipAddress": r["ip_address"],
                    "userAgent": r["user_agent"],
                    "createdAt": r["created_at"],
                }
                for r in ev_rows
            ]
            self._send_json(
                200,
                {
                    "ok": True,
                    "dbInfo": {
                        "engine": "SQLite",
                        "path": "data/lusolanga.db",
                        "sizeBytes": size_b,
                        "updatedAt": st_row["updated_at"] if st_row else 0,
                    },
                    "stats": {
                        "totalUsers": len(users_out),
                        "registeredReal": sum(1 for u in users_out if u["authProvider"] != "demo"),
                        "totalLogins": total_logins,
                        "activeToday": active_today,
                        "totalPosts": len(st.get("posts") or []),
                        "totalOpps": len(st.get("opportunities") or []),
                        "totalLessons": len(st.get("lessons") or []),
                        "openReports": sum(1 for r in (st.get("reports") or []) if r.get("status") == "open"),
                        "pendingVerifications": sum(1 for v in (st.get("verificationRequests") or []) if v.get("status") == "pending"),
                    },
                    "users": users_out,
                    "authEvents": events_out,
                },
            )
            return

        self._send_json(404, {"ok": False, "error": "Unknown API endpoint."})


def main() -> None:
    init_db()
    mimetypes.add_type("application/manifest+json", ".json")
    mimetypes.add_type("image/svg+xml", ".svg")
    server = ThreadingHTTPServer(("0.0.0.0", PORT), LusoLangaHandler)
    print(f"LusoLanga backend + SQLite DB running at http://localhost:{PORT}/index.html")
    print(f"SQLite database: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LusoLanga server...")
        server.server_close()


if __name__ == "__main__":
    main()
