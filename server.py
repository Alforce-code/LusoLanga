#!/usr/bin/env python3
"""
LusoLanga - Hardened Local Backend & SQLite Database Server
Zero external dependencies (Python 3 stdlib only).

Features:
- Serves static PWA files from this directory (blocks server.py, .db, .env*, supabase/, data/).
- Real session token authentication (HttpOnly cookie + Bearer header) backed by SQLite.
- Strictly enforces participant isolation (A/B/C), message requests, blocks, duplicate prevention,
  delivery/read receipts, reactions, retraction, archive/hide, typing indicators, and private
  file attachments (images, audio, PDFs, documents) with MIME/size validation.
- Security headers on every response and sliding-window rate limiting for sensitive endpoints.
"""

import base64
import hashlib
import hmac
import json
import mimetypes
import os
import queue
import re
import secrets
import sqlite3
import sys
import threading
import time
import uuid
from collections import defaultdict, deque
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import signature_api

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
ATTACH_DIR = DATA_DIR / "attachments"
DB_PATH = DATA_DIR / "lusolanga.db"
PORT = int(os.environ.get("PORT", "8001"))

ADMIN_PASS_SALT = "luso::"
ADMIN_PASS_HASH = os.environ.get(
    "LUSOLANGA_ADMIN_HASH",
    "8e6feac931072ec4f68d3d955ca21596bd0f1903233ba210ac01d650ca0bd072",
)

DB_LOCK = threading.Lock()
MAX_BODY_BYTES = 26 * 1024 * 1024  # 26 MB safety cap (for 20 MB binary encoded uploads)
MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
SESSION_TTL_MS = 30 * 24 * 3600 * 1000  # 30 days

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".m4a",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "application/pdf": ".pdf",
    "text/plain": ".txt",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
}

# Lightweight in-memory sliding-window rate limiter
RATE_LOCK = threading.Lock()
RATE_BUCKETS = defaultdict(deque)


# Thread-safe Server-Sent Events (SSE) Real-Time Event Broker
# Strictly delivers private events ONLY to authorised user_id subscribers.
class RealtimeHub:
    def __init__(self):
        self._lock = threading.Lock()
        self._subs = defaultdict(set)  # user_id -> set[queue.Queue]
        self._last_seen = {}           # user_id -> epoch ms

    def subscribe(self, user_id: str):
        q = queue.Queue(maxsize=128)
        became_online = False
        with self._lock:
            if not self._subs[user_id]:
                became_online = True
            self._subs[user_id].add(q)
            self._last_seen[user_id] = now_ms()
        if became_online:
            self.broadcast_all("presence.updated", {"userId": user_id, "online": True, "lastSeen": now_ms()})
        return q

    def unsubscribe(self, user_id: str, q):
        went_offline = False
        ts = now_ms()
        with self._lock:
            s = self._subs.get(user_id)
            if s and q in s:
                s.discard(q)
            if not s:
                self._subs.pop(user_id, None)
                went_offline = True
            self._last_seen[user_id] = ts
        if went_offline:
            self.broadcast_all("presence.updated", {"userId": user_id, "online": False, "lastSeen": ts})

    def online_user_ids(self):
        with self._lock:
            return list(self._subs.keys())

    def last_seen_map(self):
        with self._lock:
            return dict(self._last_seen)

    def publish(self, user_ids, event_name: str, data: dict):
        msg = (event_name, data, now_ms())
        targets = set(u for u in (user_ids or []) if u)
        with self._lock:
            queues = []
            for uid in targets:
                queues.extend(self._subs.get(uid, ()))
        for q in queues:
            try:
                q.put_nowait(msg)
            except queue.Full:
                try:
                    q.get_nowait()
                    q.put_nowait(msg)
                except Exception:
                    pass

    def broadcast_all(self, event_name: str, data: dict):
        with self._lock:
            all_ids = list(self._subs.keys())
        self.publish(all_ids, event_name, data)


REALTIME_HUB = RealtimeHub()


def check_rate_limit(key: str, limit: int, window_sec: int) -> bool:
    now = time.monotonic()
    cutoff = now - window_sec
    with RATE_LOCK:
        q = RATE_BUCKETS[key]
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True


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


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_conn() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ATTACH_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def ensure_column(conn: sqlite3.Connection, table: str, col: str, ddl: str) -> None:
    cols = {r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if col not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")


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
                    is_suspended INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    last_login_at INTEGER DEFAULT 0,
                    login_count INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL,
                    user_agent TEXT DEFAULT '',
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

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

                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY,
                    participant_one TEXT NOT NULL,
                    participant_two TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    requested_by TEXT NOT NULL,
                    context_post_id TEXT DEFAULT '',
                    archived_by_one INTEGER NOT NULL DEFAULT 0,
                    archived_by_two INTEGER NOT NULL DEFAULT 0,
                    hidden_by_one_at INTEGER DEFAULT 0,
                    hidden_by_two_at INTEGER DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    accepted_at INTEGER DEFAULT 0,
                    UNIQUE (participant_one, participant_two)
                );
                CREATE INDEX IF NOT EXISTS idx_conv_p1 ON conversations(participant_one, updated_at DESC);
                CREATE INDEX IF NOT EXISTS idx_conv_p2 ON conversations(participant_two, updated_at DESC);

                CREATE TABLE IF NOT EXISTS message_blocks (
                    blocker_id TEXT NOT NULL,
                    blocked_id TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    PRIMARY KEY (blocker_id, blocked_id)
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

                CREATE TABLE IF NOT EXISTS message_typing (
                    conversation_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    is_typing INTEGER NOT NULL DEFAULT 0,
                    updated_at INTEGER NOT NULL,
                    PRIMARY KEY (conversation_id, user_id)
                );

                CREATE TABLE IF NOT EXISTS attachments (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL,
                    owner_id TEXT NOT NULL,
                    filename TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    size_bytes INTEGER NOT NULL,
                    stored_path TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_attach_conv ON attachments(conversation_id);
                """
            )
            # Idempotent upgrades for existing SQLite databases
            ensure_column(conn, "users", "is_suspended", "INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "messages", "conversation_id", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "client_message_id", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "delivery_status", "TEXT NOT NULL DEFAULT 'sent'")
            ensure_column(conn, "messages", "delivered_at", "INTEGER DEFAULT 0")
            ensure_column(conn, "messages", "read_at", "INTEGER DEFAULT 0")
            ensure_column(conn, "messages", "reply_to", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "post_id", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "attachment_id", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "attachment_name", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "attachment_mime", "TEXT DEFAULT ''")
            ensure_column(conn, "messages", "attachment_size", "INTEGER DEFAULT 0")
            ensure_column(conn, "messages", "reactions_json", "TEXT DEFAULT '{}'")
            ensure_column(conn, "messages", "is_deleted", "INTEGER NOT NULL DEFAULT 0")
            ensure_column(conn, "messages", "deleted_at", "INTEGER DEFAULT 0")

            conn.execute(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_sender_client
                ON messages(from_id, client_message_id)
                WHERE client_message_id IS NOT NULL AND client_message_id <> ''
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON messages(conversation_id, created_at)"
            )
            signature_api.init_signature_tables(conn)
            conn.commit()
        finally:
            conn.close()


def ordered_pair(a: str, b: str):
    return (a, b) if a < b else (b, a)


def is_blocked(conn: sqlite3.Connection, a: str, b: str) -> bool:
    row = conn.execute(
        """
        SELECT 1 FROM message_blocks
        WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
        LIMIT 1
        """,
        (a, b, b, a),
    ).fetchone()
    return bool(row)


def create_session(conn: sqlite3.Connection, user_id: str, ua: str = "") -> str:
    token = secrets.token_urlsafe(32)
    ts = now_ms()
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)",
        (hash_token(token), user_id, ts, ts + SESSION_TTL_MS, (ua or "")[:200]),
    )
    return token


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
        "isSuspended": bool(row["is_suspended"]) if "is_suspended" in row.keys() else False,
        "createdAt": row["created_at"],
        "lastLoginAt": row["last_login_at"] or 0,
        "loginCount": row["login_count"] or 0,
    }


def row_to_message(r: sqlite3.Row) -> dict:
    try:
        reactions = json.loads(r["reactions_json"] or "{}") if r["reactions_json"] else {}
    except Exception:
        reactions = {}
    return {
        "id": r["id"],
        "conversationId": r["conversation_id"] or "",
        "clientMessageId": r["client_message_id"] or "",
        "from": r["from_id"],
        "to": r["to_id"],
        "text": "This message was deleted" if r["is_deleted"] else (r["text"] or ""),
        "attachmentType": "text" if r["is_deleted"] else (r["attachment_type"] or "text"),
        "attachmentId": "" if r["is_deleted"] else (r["attachment_id"] or ""),
        "attachmentName": "" if r["is_deleted"] else (r["attachment_name"] or ""),
        "attachmentMime": "" if r["is_deleted"] else (r["attachment_mime"] or ""),
        "attachmentSize": 0 if r["is_deleted"] else int(r["attachment_size"] or 0),
        "attachmentUrl": f"/api/attachments/{r['attachment_id']}" if (not r["is_deleted"] and r["attachment_id"]) else "",
        "localAudioKey": "" if r["is_deleted"] else (r["local_audio_key"] or ""),
        "replyTo": r["reply_to"] or "",
        "postId": r["post_id"] or "",
        "reactions": {} if r["is_deleted"] else reactions,
        "isDeleted": bool(r["is_deleted"]),
        "deletedAt": int(r["deleted_at"] or 0),
        "deliveryStatus": r["delivery_status"] or ("read" if r["is_read"] else "sent"),
        "deliveredAt": int(r["delivered_at"] or 0),
        "readAt": int(r["read_at"] or 0),
        "read": bool(r["is_read"]) or (r["delivery_status"] == "read"),
        "createdAt": int(r["created_at"] or 0),
    }


def upsert_users_from_state(conn: sqlite3.Connection, users: list) -> None:
    for u in users or []:
        if not isinstance(u, dict):
            continue
        uid = str(u.get("id") or "").strip()
        email = str(u.get("email") or "").strip().lower()
        if not uid or not email:
            continue
        existing = conn.execute(
            "SELECT id, role, verified, is_suspended FROM users WHERE id = ? OR lower(email) = ?",
            (uid, email),
        ).fetchone()
        if existing:
            # Never allow workspace state sync to escalate role/verified/suspension status
            conn.execute(
                """
                UPDATE users SET
                    name = ?, handle = ?, status = ?, category = ?,
                    headline = ?, location = ?, phone = ?, whatsapp = ?, bio = ?,
                    skills_json = ?, services_json = ?
                WHERE id = ?
                """,
                (
                    str(u.get("name") or "Member"),
                    str(u.get("handle") or "@member"),
                    str(u.get("status") or "Open to Work"),
                    str(u.get("category") or "Data & Tech"),
                    str(u.get("headline") or ""),
                    str(u.get("location") or "Malawi"),
                    str(u.get("phone") or ""),
                    str(u.get("whatsapp") or ""),
                    str(u.get("bio") or ""),
                    json.dumps(u.get("skills") or []),
                    json.dumps(u.get("services") or []),
                    existing["id"],
                ),
            )
        else:
            safe_role = str(u.get("role") or "talent")
            if safe_role not in ("talent", "employer", "both"):
                safe_role = "talent"
            conn.execute(
                """
                INSERT INTO users (
                    id, name, handle, email, password_hash, role, status, category,
                    headline, location, phone, whatsapp, bio, skills_json, services_json,
                    auth_provider, verified, created_at, last_login_at, login_count
                ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
                """,
                (
                    uid,
                    str(u.get("name") or "Member"),
                    str(u.get("handle") or "@member"),
                    email,
                    safe_role,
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
    # Messages are strictly owned by the messages table and NEVER synced through shared workspace state
    clean["messages"] = []
    return clean


def safe_filename(name: str) -> str:
    base = Path(name or "attachment").name
    base = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return (base[:100] or "attachment")


class LusoLangaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        sys.stderr.write(f"[LusoLanga] {self.address_string()} - {format % args}\n")

    def _add_security_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "geolocation=(), camera=(), microphone=(self)")

    def end_headers(self):
        self._add_security_headers()
        super().end_headers()

    def _send_json(self, status: int, data: dict, set_cookie: str = "") -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        if set_cookie:
            self.send_header("Set-Cookie", set_cookie)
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

    def _extract_token(self) -> str:
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        cookie_hdr = self.headers.get("Cookie") or ""
        if cookie_hdr:
            try:
                c = SimpleCookie()
                c.load(cookie_hdr)
                if "luso_session" in c:
                    return c["luso_session"].value
            except Exception:
                pass
        return ""

    def _session_cookie_header(self, token: str, clear: bool = False) -> str:
        if clear:
            return "luso_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
        return f"luso_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={30 * 24 * 3600}"

    def _get_auth_user(self, conn: sqlite3.Connection):
        token = self._extract_token()
        if not token:
            return None
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ? AND s.expires_at > ? AND COALESCE(u.is_suspended, 0) = 0
            LIMIT 1
            """,
            (hash_token(token), now_ms()),
        ).fetchone()
        return row

    def _is_forbidden_static(self, req_path: str) -> bool:
        norm = req_path.replace("\\", "/").lower()
        if norm.startswith("/data/") or norm.startswith("/data") and norm == "/data":
            return True
        if norm.endswith((".db", ".db-wal", ".db-shm", ".sql")):
            return True
        if norm.endswith(("/server.py", "/signature_api.py")) or norm in ("/server.py", "/signature_api.py") or "/.env" in norm:
            return True
        if norm.startswith("/supabase/") or norm.startswith("/.git/"):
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
                    c_cnt = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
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
                    "conversationsCount": c_cnt,
                    "updatedAt": st_row["updated_at"] if st_row else 0,
                    "authRequired": True,
                },
            )
            return

        # Verify current session
        if parsed.path == "/api/auth/session":
            with DB_LOCK:
                conn = get_conn()
                try:
                    u = self._get_auth_user(conn)
                    if not u:
                        self._send_json(200, {"ok": True, "authenticated": False, "user": None})
                        return
                    self._send_json(200, {"ok": True, "authenticated": True, "user": row_to_user_summary(u)})
                    return
                finally:
                    conn.close()

        # Authenticated inbox / conversations list
        if parsed.path == "/api/conversations":
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]
                    rows = conn.execute(
                        """
                        SELECT c.* FROM conversations c
                        WHERE (c.participant_one = ? OR c.participant_two = ?)
                          AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id)
                        ORDER BY c.updated_at DESC
                        """,
                        (uid, uid),
                    ).fetchall()
                    blocks = {
                        r["blocked_id"]
                        for r in conn.execute("SELECT blocked_id FROM message_blocks WHERE blocker_id = ?", (uid,)).fetchall()
                    }
                    out = []
                    for r in rows:
                        is_one = r["participant_one"] == uid
                        other_id = r["participant_two"] if is_one else r["participant_one"]
                        hidden_at = int((r["hidden_by_one_at"] if is_one else r["hidden_by_two_at"]) or 0)
                        last_msg = conn.execute(
                            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1",
                            (r["id"],),
                        ).fetchone()
                        if last_msg and hidden_at and int(last_msg["created_at"]) <= hidden_at:
                            continue
                        unread = conn.execute(
                            """
                            SELECT COUNT(*) FROM messages
                            WHERE conversation_id = ? AND to_id = ? AND is_read = 0 AND is_deleted = 0
                            """,
                            (r["id"], uid),
                        ).fetchone()[0]
                        out.append(
                            {
                                "id": r["id"],
                                "participantOne": r["participant_one"],
                                "participantTwo": r["participant_two"],
                                "otherUserId": other_id,
                                "status": r["status"],
                                "requestedBy": r["requested_by"],
                                "contextPostId": r["context_post_id"] or "",
                                "archived": bool(r["archived_by_one"] if is_one else r["archived_by_two"]),
                                "blockedByMe": other_id in blocks,
                                "unreadCount": unread,
                                "lastMessage": row_to_message(last_msg) if last_msg else None,
                                "createdAt": int(r["created_at"] or 0),
                                "updatedAt": int(r["updated_at"] or 0),
                                "acceptedAt": int(r["accepted_at"] or 0),
                            }
                        )
                    self._send_json(200, {"ok": True, "conversations": out, "blockedIds": list(blocks)})
                    return
                finally:
                    conn.close()

        # Authenticated SSE Real-Time Messaging & Presence Stream
        # Only delivers events targeted to the authenticated session user.
        if parsed.path == "/api/messages/stream":
            qs = parse_qs(parsed.query)
            q_tok = (qs.get("token") or [""])[0].strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me and q_tok:
                        me = conn.execute(
                            """
                            SELECT u.* FROM sessions s
                            JOIN users u ON u.id = s.user_id
                            WHERE s.token_hash = ? AND s.expires_at > ? AND COALESCE(u.is_suspended, 0) = 0
                            LIMIT 1
                            """,
                            (hash_token(q_tok), now_ms()),
                        ).fetchone()
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]
                finally:
                    conn.close()

            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Connection", "keep-alive")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()

            sub_q = REALTIME_HUB.subscribe(uid)
            try:
                init_payload = json.dumps({
                    "userId": uid,
                    "onlineUserIds": REALTIME_HUB.online_user_ids(),
                    "lastSeen": REALTIME_HUB.last_seen_map(),
                    "serverTime": now_ms(),
                })
                self.wfile.write(f"event: connected\ndata: {init_payload}\n\n".encode("utf-8"))
                self.wfile.flush()
                while True:
                    try:
                        ev_name, ev_data, ev_id = sub_q.get(timeout=15.0)
                        frame = f"id: {ev_id}\nevent: {ev_name}\ndata: {json.dumps(ev_data)}\n\n"
                        self.wfile.write(frame.encode("utf-8"))
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                REALTIME_HUB.unsubscribe(uid, sub_q)
            return

        # Online presence lookup (authenticated)
        if parsed.path == "/api/messages/presence":
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                finally:
                    conn.close()
            self._send_json(200, {
                "ok": True,
                "onlineUserIds": REALTIME_HUB.online_user_ids(),
                "lastSeen": REALTIME_HUB.last_seen_map(),
            })
            return

        # Authenticated private messages endpoint (strict A/B/C isolation)
        if parsed.path == "/api/messages":
            qs = parse_qs(parsed.query)
            conv_id = (qs.get("conversationId") or [""])[0].strip()
            partner_id = (qs.get("partnerId") or [""])[0].strip()
            before_ts = int((qs.get("before") or ["0"])[0] or "0")
            limit = max(1, min(500, int((qs.get("limit") or ["200"])[0] or "200")))
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]

                    if conv_id:
                        c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                        if not c:
                            self._send_json(404, {"ok": False, "error": "Conversation not found."})
                            return
                        if uid not in (c["participant_one"], c["participant_two"]):
                            self._send_json(403, {"ok": False, "error": "Access denied."})
                            return
                        if before_ts > 0:
                            rows = conn.execute(
                                "SELECT * FROM messages WHERE conversation_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?",
                                (conv_id, before_ts, limit),
                            ).fetchall()
                        else:
                            rows = conn.execute(
                                "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?",
                                (conv_id, limit),
                            ).fetchall()
                        rows = list(reversed(rows))
                    elif partner_id:
                        p1, p2 = ordered_pair(uid, partner_id)
                        c = conn.execute(
                            "SELECT * FROM conversations WHERE participant_one = ? AND participant_two = ?",
                            (p1, p2),
                        ).fetchone()
                        if c:
                            if before_ts > 0:
                                rows = conn.execute(
                                    "SELECT * FROM messages WHERE conversation_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?",
                                    (c["id"], before_ts, limit),
                                ).fetchall()
                            else:
                                rows = conn.execute(
                                    "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?",
                                    (c["id"], limit),
                                ).fetchall()
                            rows = list(reversed(rows))
                        else:
                            rows = conn.execute(
                                """
                                SELECT * FROM messages
                                WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)
                                ORDER BY created_at ASC LIMIT ?
                                """,
                                (uid, partner_id, partner_id, uid, limit),
                            ).fetchall()
                    else:
                        rows = conn.execute(
                            """
                            SELECT * FROM messages
                            WHERE from_id = ? OR to_id = ?
                            ORDER BY created_at ASC LIMIT ?
                            """,
                            (uid, uid, limit),
                        ).fetchall()
                    self._send_json(200, {"ok": True, "messages": [row_to_message(r) for r in rows], "hasMore": len(rows) >= limit})
                    return
                finally:
                    conn.close()

        # Typing status (participant-only)
        if parsed.path == "/api/messages/typing":
            qs = parse_qs(parsed.query)
            conv_id = (qs.get("conversationId") or [""])[0].strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    cutoff = now_ms() - 8000
                    rows = conn.execute(
                        """
                        SELECT user_id FROM message_typing
                        WHERE conversation_id = ? AND user_id <> ? AND is_typing = 1 AND updated_at > ?
                        """,
                        (conv_id, me["id"], cutoff),
                    ).fetchall()
                    self._send_json(200, {"ok": True, "typingUserIds": [r["user_id"] for r in rows]})
                    return
                finally:
                    conn.close()

        # Private attachment download (participant-only)
        if parsed.path.startswith("/api/attachments/"):
            att_id = parsed.path.split("/api/attachments/", 1)[1].strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    att = conn.execute("SELECT * FROM attachments WHERE id = ?", (att_id,)).fetchone()
                    if not att:
                        self._send_json(404, {"ok": False, "error": "Attachment not found."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (att["conversation_id"],)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    file_path = ATTACH_DIR / att["stored_path"]
                    if not file_path.exists():
                        self._send_json(404, {"ok": False, "error": "File missing."})
                        return
                    data = file_path.read_bytes()
                    self.send_response(200)
                    self.send_header("Content-Type", att["mime_type"])
                    self.send_header("Content-Length", str(len(data)))
                    self.send_header("Cache-Control", "private, max-age=300")
                    disp = "inline" if att["mime_type"].startswith(("image/", "audio/", "application/pdf")) else "attachment"
                    self.send_header("Content-Disposition", f'{disp}; filename="{safe_filename(att["filename"])}"')
                    self.end_headers()
                    self.wfile.write(data)
                    return
                finally:
                    conn.close()

        if parsed.path.startswith(("/api/workroom/", "/api/challenges", "/api/problems", "/api/certificates/", "/api/achievements/", "/api/signature/")):
            qs = parse_qs(parsed.query)
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if signature_api.handle_get(self, parsed, qs, conn, me, ATTACH_DIR):
                        return
                finally:
                    conn.close()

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
                state["messages"] = []  # Never leak private messages in public state snapshot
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

        # ------------------------------------------------------------------
        # Conversations & Message Requests (strictly authenticated)
        # ------------------------------------------------------------------
        if parsed.path == "/api/conversations/start":
            if not check_rate_limit(f"conv_start:{ip}", 30, 60):
                self._send_json(429, {"ok": False, "error": "Too many requests. Please wait a moment."})
                return
            other_id = str(body.get("otherUserId") or "").strip()
            context_post_id = str(body.get("contextPostId") or "").strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]
                    if not other_id or other_id == uid:
                        self._send_json(400, {"ok": False, "error": "Invalid recipient."})
                        return
                    if is_blocked(conn, uid, other_id):
                        self._send_json(403, {"ok": False, "error": "Messaging is unavailable with this user."})
                        return
                    p1, p2 = ordered_pair(uid, other_id)
                    c = conn.execute(
                        "SELECT * FROM conversations WHERE participant_one = ? AND participant_two = ?",
                        (p1, p2),
                    ).fetchone()
                    ts = now_ms()
                    if c:
                        if c["status"] == "blocked":
                            self._send_json(403, {"ok": False, "error": "Messaging is unavailable with this user."})
                            return
                        if c["status"] == "declined" and c["requested_by"] == uid:
                            conn.execute(
                                "UPDATE conversations SET status = 'pending', updated_at = ?, accepted_at = 0 WHERE id = ?",
                                (ts, c["id"]),
                            )
                        conv_id = c["id"]
                        status = "pending" if (c["status"] == "declined" and c["requested_by"] == uid) else c["status"]
                        requested_by = c["requested_by"]
                    else:
                        conv_id = "conv_" + uuid.uuid4().hex[:14]
                        status = "pending"
                        requested_by = uid
                        conn.execute(
                            """
                            INSERT INTO conversations (id, participant_one, participant_two, status, requested_by, context_post_id, created_at, updated_at)
                            VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
                            """,
                            (conv_id, p1, p2, uid, context_post_id, ts, ts),
                        )
                    conn.commit()
                    self._send_json(200, {"ok": True, "conversationId": conv_id, "status": status, "requestedBy": requested_by})
                    return
                finally:
                    conn.close()

        if parsed.path == "/api/conversations/respond":
            conv_id = str(body.get("conversationId") or "").strip()
            accept = bool(body.get("accept"))
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Conversation not found or access denied."})
                        return
                    if c["requested_by"] == me["id"] or c["status"] != "pending":
                        self._send_json(403, {"ok": False, "error": "Only the recipient can respond to a pending request."})
                        return
                    ts = now_ms()
                    new_status = "accepted" if accept else "declined"
                    conn.execute(
                        "UPDATE conversations SET status = ?, accepted_at = ?, updated_at = ? WHERE id = ?",
                        (new_status, ts if accept else 0, ts, conv_id),
                    )
                    conn.commit()
                    REALTIME_HUB.publish(
                        [c["participant_one"], c["participant_two"]],
                        "conversation.updated",
                        {"conversationId": conv_id, "status": new_status, "acceptedAt": ts if accept else 0, "updatedAt": ts},
                    )
                    self._send_json(200, {"ok": True, "status": new_status})
                    return
                finally:
                    conn.close()

        if parsed.path in ("/api/conversations/archive", "/api/conversations/hide"):
            conv_id = str(body.get("conversationId") or "").strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    is_one = c["participant_one"] == me["id"]
                    if parsed.path.endswith("/archive"):
                        archived = 1 if body.get("archived", True) else 0
                        col = "archived_by_one" if is_one else "archived_by_two"
                        conn.execute(f"UPDATE conversations SET {col} = ? WHERE id = ?", (archived, conv_id))
                    else:
                        col = "hidden_by_one_at" if is_one else "hidden_by_two_at"
                        conn.execute(f"UPDATE conversations SET {col} = ? WHERE id = ?", (now_ms(), conv_id))
                    conn.commit()
                    self._send_json(200, {"ok": True})
                    return
                finally:
                    conn.close()

        # Blocks
        if parsed.path == "/api/blocks":
            target_id = str(body.get("userId") or "").strip()
            unblock = bool(body.get("unblock", False))
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]
                    if not target_id or target_id == uid:
                        self._send_json(400, {"ok": False, "error": "Invalid user."})
                        return
                    p1, p2 = ordered_pair(uid, target_id)
                    if unblock:
                        conn.execute("DELETE FROM message_blocks WHERE blocker_id = ? AND blocked_id = ?", (uid, target_id))
                        if not is_blocked(conn, uid, target_id):
                            conn.execute(
                                """
                                UPDATE conversations SET status = CASE WHEN accepted_at > 0 THEN 'accepted' ELSE 'pending' END,
                                updated_at = ? WHERE participant_one = ? AND participant_two = ? AND status = 'blocked'
                                """,
                                (now_ms(), p1, p2),
                            )
                    else:
                        conn.execute(
                            "INSERT OR IGNORE INTO message_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)",
                            (uid, target_id, now_ms()),
                        )
                        conn.execute(
                            "UPDATE conversations SET status = 'blocked', updated_at = ? WHERE participant_one = ? AND participant_two = ?",
                            (now_ms(), p1, p2),
                        )
                    conn.commit()
                    REALTIME_HUB.publish(
                        [uid, target_id],
                        "conversation.updated",
                        {"otherUserId": target_id, "blockerId": uid, "blocked": not unblock, "status": "blocked" if not unblock else "accepted"},
                    )
                    self._send_json(200, {"ok": True, "blocked": not unblock})
                    return
                finally:
                    conn.close()

        # Private Attachment Upload (base64 JSON, validated MIME & size)
        if parsed.path == "/api/attachments":
            if not check_rate_limit(f"upload:{ip}", 25, 60):
                self._send_json(429, {"ok": False, "error": "Upload rate limit reached."})
                return
            conv_id = str(body.get("conversationId") or "").strip()
            filename = safe_filename(str(body.get("filename") or "file"))
            mime = str(body.get("mimeType") or "").strip().lower()
            data_b64 = str(body.get("dataBase64") or "")
            if mime not in ALLOWED_MIME_TYPES:
                self._send_json(400, {"ok": False, "error": "File type not permitted."})
                return
            try:
                raw = base64.b64decode(data_b64, validate=True)
            except Exception:
                self._send_json(400, {"ok": False, "error": "Invalid file payload."})
                return
            if not raw or len(raw) > MAX_ATTACHMENT_BYTES:
                self._send_json(400, {"ok": False, "error": "File must be between 1 byte and 20 MB."})
                return
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    if c["status"] == "blocked" or (c["status"] == "pending" and c["requested_by"] != me["id"]):
                        self._send_json(403, {"ok": False, "error": "Cannot upload to this conversation."})
                        return
                    att_id = "att_" + uuid.uuid4().hex[:14]
                    ext = ALLOWED_MIME_TYPES[mime]
                    stored_name = f"{att_id}{ext}"
                    (ATTACH_DIR / stored_name).write_bytes(raw)
                    conn.execute(
                        """
                        INSERT INTO attachments (id, conversation_id, owner_id, filename, mime_type, size_bytes, stored_path, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (att_id, conv_id, me["id"], filename, mime, len(raw), stored_name, now_ms()),
                    )
                    conn.commit()
                    self._send_json(
                        201,
                        {
                            "ok": True,
                            "attachment": {
                                "id": att_id,
                                "filename": filename,
                                "mimeType": mime,
                                "sizeBytes": len(raw),
                                "url": f"/api/attachments/{att_id}",
                            },
                        },
                    )
                    return
                finally:
                    conn.close()

        # Send a message (STRICTLY derives sender from session token!)
        if parsed.path == "/api/messages":
            if not check_rate_limit(f"msg:{ip}", 60, 60):
                self._send_json(429, {"ok": False, "error": "Too many messages sent. Slow down."})
                return
            to_id = str(body.get("to") or body.get("recipientId") or "").strip()
            conv_id = str(body.get("conversationId") or "").strip()
            text = str(body.get("text") or "").strip()
            att_type = str(body.get("attachmentType") or "text").strip()
            att_id = str(body.get("attachmentId") or "").strip()
            att_name = str(body.get("attachmentName") or "").strip()
            att_mime = str(body.get("attachmentMime") or "").strip()
            att_size = int(body.get("attachmentSize") or 0)
            audio_key = str(body.get("localAudioKey") or "").strip()
            reply_to = str(body.get("replyTo") or "").strip()
            post_id = str(body.get("postId") or "").strip()
            client_msg_id = str(body.get("clientMessageId") or "").strip()

            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]

                    if not to_id or to_id == uid:
                        self._send_json(400, {"ok": False, "error": "Valid recipient required."})
                        return
                    if not text and not att_id and not audio_key:
                        self._send_json(400, {"ok": False, "error": "Message cannot be empty."})
                        return
                    if len(text) > 5000:
                        self._send_json(400, {"ok": False, "error": "Message is too long (max 5000 characters)."})
                        return
                    if is_blocked(conn, uid, to_id):
                        self._send_json(403, {"ok": False, "error": "Messaging unavailable with this user."})
                        return

                    # Idempotent duplicate check
                    if client_msg_id:
                        dup = conn.execute(
                            "SELECT * FROM messages WHERE from_id = ? AND client_message_id = ?",
                            (uid, client_msg_id),
                        ).fetchone()
                        if dup:
                            self._send_json(200, {"ok": True, "message": row_to_message(dup), "duplicate": True})
                            return

                    p1, p2 = ordered_pair(uid, to_id)
                    c = conn.execute(
                        "SELECT * FROM conversations WHERE participant_one = ? AND participant_two = ?",
                        (p1, p2),
                    ).fetchone()
                    ts = now_ms()
                    if not c:
                        conv_id = conv_id or ("conv_" + uuid.uuid4().hex[:14])
                        conn.execute(
                            """
                            INSERT INTO conversations (id, participant_one, participant_two, status, requested_by, context_post_id, created_at, updated_at)
                            VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
                            """,
                            (conv_id, p1, p2, uid, post_id, ts, ts),
                        )
                        c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    else:
                        conv_id = c["id"]

                    if c["status"] == "blocked":
                        self._send_json(403, {"ok": False, "error": "Messaging unavailable with this user."})
                        return
                    if c["status"] == "declined":
                        if c["requested_by"] != uid:
                            self._send_json(403, {"ok": False, "error": "This message request was declined."})
                            return
                        conn.execute(
                            "UPDATE conversations SET status = 'pending', updated_at = ? WHERE id = ?",
                            (ts, conv_id),
                        )
                    if c["status"] == "pending" and c["requested_by"] != uid:
                        self._send_json(403, {"ok": False, "error": "Accept the message request before replying."})
                        return

                    # Verify attachment belongs to this conversation and sender
                    if att_id:
                        att = conn.execute("SELECT * FROM attachments WHERE id = ? AND conversation_id = ?", (att_id, conv_id)).fetchone()
                        if not att or att["owner_id"] != uid:
                            self._send_json(403, {"ok": False, "error": "Invalid attachment."})
                            return
                        att_name = att["filename"]
                        att_mime = att["mime_type"]
                        att_size = att["size_bytes"]

                    mid = str(body.get("id") or ("m_" + uuid.uuid4().hex[:14]))
                    conn.execute(
                        """
                        INSERT INTO messages (
                            id, conversation_id, client_message_id, from_id, to_id, text,
                            attachment_type, attachment_id, attachment_name, attachment_mime, attachment_size,
                            local_audio_key, reply_to, post_id, delivery_status, is_read, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', 0, ?)
                        """,
                        (
                            mid, conv_id, client_msg_id, uid, to_id, text,
                            att_type, att_id, att_name, att_mime, att_size,
                            audio_key, reply_to, post_id, ts,
                        ),
                    )
                    # Unhide conversation for recipient on new incoming message
                    col_unhide = "hidden_by_one_at" if c["participant_one"] == to_id else "hidden_by_two_at"
                    conn.execute(f"UPDATE conversations SET updated_at = ?, {col_unhide} = 0 WHERE id = ?", (ts, conv_id))
                    row = conn.execute("SELECT * FROM messages WHERE id = ?", (mid,)).fetchone()
                    conv_row = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    conn.commit()
                    msg_out = row_to_message(row)
                    REALTIME_HUB.publish(
                        [uid, to_id],
                        "message.new",
                        {
                            "message": msg_out,
                            "conversationId": conv_id,
                            "conversationStatus": conv_row["status"] if conv_row else "pending",
                            "requestedBy": conv_row["requested_by"] if conv_row else uid,
                        },
                    )
                    self._send_json(201, {"ok": True, "message": msg_out, "conversationId": conv_id, "conversationStatus": conv_row["status"] if conv_row else "pending"})
                    return
                finally:
                    conn.close()

        # Mark delivered / read (STRICTLY recipient = session user!)
        if parsed.path in ("/api/messages/delivered", "/api/messages/read"):
            conv_id = str(body.get("conversationId") or "").strip()
            partner_id = str(body.get("partnerId") or "").strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    uid = me["id"]
                    ts = now_ms()
                    if conv_id:
                        c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                        if not c or uid not in (c["participant_one"], c["participant_two"]):
                            self._send_json(403, {"ok": False, "error": "Access denied."})
                            return
                        if parsed.path.endswith("/delivered"):
                            cur = conn.execute(
                                """
                                UPDATE messages SET delivery_status = 'delivered', delivered_at = CASE WHEN delivered_at = 0 THEN ? ELSE delivered_at END
                                WHERE conversation_id = ? AND to_id = ? AND delivery_status = 'sent'
                                """,
                                (ts, conv_id, uid),
                            )
                        else:
                            cur = conn.execute(
                                """
                                UPDATE messages SET is_read = 1, delivery_status = 'read',
                                    delivered_at = CASE WHEN delivered_at = 0 THEN ? ELSE delivered_at END,
                                    read_at = CASE WHEN read_at = 0 THEN ? ELSE read_at END
                                WHERE conversation_id = ? AND to_id = ? AND (is_read = 0 OR delivery_status <> 'read')
                                """,
                                (ts, ts, conv_id, uid),
                            )
                    elif partner_id:
                        cur = conn.execute(
                            """
                            UPDATE messages SET is_read = 1, delivery_status = 'read', read_at = CASE WHEN read_at = 0 THEN ? ELSE read_at END
                            WHERE from_id = ? AND to_id = ? AND is_read = 0
                            """,
                            (ts, partner_id, uid),
                        )
                    else:
                        self._send_json(400, {"ok": False, "error": "conversationId or partnerId required."})
                        return
                    conn.commit()
                    if cur.rowcount > 0:
                        if conv_id:
                            c_rc = conn.execute("SELECT participant_one, participant_two FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                            targets = [c_rc["participant_one"], c_rc["participant_two"]] if c_rc else [uid]
                        else:
                            targets = [uid, partner_id]
                        REALTIME_HUB.publish(
                            targets,
                            "receipt.updated",
                            {
                                "conversationId": conv_id,
                                "readerId": uid,
                                "partnerId": partner_id,
                                "status": "delivered" if parsed.path.endswith("/delivered") else "read",
                                "at": ts,
                            },
                        )
                    self._send_json(200, {"ok": True, "updated": cur.rowcount})
                    return
                finally:
                    conn.close()

        # React / Retract / Typing
        if parsed.path == "/api/messages/react":
            mid = str(body.get("messageId") or "").strip()
            emoji = str(body.get("emoji") or "").strip()[:12]
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    m = conn.execute("SELECT * FROM messages WHERE id = ?", (mid,)).fetchone()
                    if not m or me["id"] not in (m["from_id"], m["to_id"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    if m["is_deleted"]:
                        self._send_json(400, {"ok": False, "error": "Message was deleted."})
                        return
                    reactions = json.loads(m["reactions_json"] or "{}") if m["reactions_json"] else {}
                    arr = list(reactions.get(emoji) or [])
                    if me["id"] in arr:
                        arr = [x for x in arr if x != me["id"]]
                    else:
                        arr.append(me["id"])
                    if arr:
                        reactions[emoji] = arr
                    else:
                        reactions.pop(emoji, None)
                    conn.execute("UPDATE messages SET reactions_json = ? WHERE id = ?", (json.dumps(reactions), mid))
                    conn.commit()
                    REALTIME_HUB.publish(
                        [m["from_id"], m["to_id"]],
                        "message.reacted",
                        {"messageId": mid, "conversationId": m["conversation_id"] or "", "reactions": reactions},
                    )
                    self._send_json(200, {"ok": True, "reactions": reactions})
                    return
                finally:
                    conn.close()

        if parsed.path == "/api/messages/retract":
            mid = str(body.get("messageId") or "").strip()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    m = conn.execute("SELECT * FROM messages WHERE id = ?", (mid,)).fetchone()
                    if not m or m["from_id"] != me["id"]:
                        self._send_json(403, {"ok": False, "error": "Only the sender can delete this message."})
                        return
                    conn.execute(
                        """
                        UPDATE messages SET is_deleted = 1, deleted_at = ?, text = 'This message was deleted',
                            attachment_id = '', attachment_name = '', reactions_json = '{}'
                        WHERE id = ?
                        """,
                        (now_ms(), mid),
                    )
                    conn.commit()
                    REALTIME_HUB.publish(
                        [m["from_id"], m["to_id"]],
                        "message.retracted",
                        {"messageId": mid, "conversationId": m["conversation_id"] or ""},
                    )
                    self._send_json(200, {"ok": True})
                    return
                finally:
                    conn.close()

        if parsed.path == "/api/messages/typing":
            conv_id = str(body.get("conversationId") or "").strip()
            is_typing = 1 if body.get("isTyping") else 0
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    c = conn.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
                    if not c or me["id"] not in (c["participant_one"], c["participant_two"]):
                        self._send_json(403, {"ok": False, "error": "Access denied."})
                        return
                    conn.execute(
                        """
                        INSERT INTO message_typing (conversation_id, user_id, is_typing, updated_at)
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT(conversation_id, user_id) DO UPDATE SET is_typing = excluded.is_typing, updated_at = excluded.updated_at
                        """,
                        (conv_id, me["id"], is_typing, now_ms()),
                    )
                    conn.commit()
                    partner = c["participant_two"] if c["participant_one"] == me["id"] else c["participant_one"]
                    REALTIME_HUB.publish(
                        [partner],
                        "typing.updated",
                        {"conversationId": conv_id, "userId": me["id"], "isTyping": bool(is_typing)},
                    )
                    self._send_json(200, {"ok": True})
                    return
                finally:
                    conn.close()

        # Persist workspace state snapshot (never stores passwords or private messages)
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

        # Register user with salted scrypt password + real session token
        if parsed.path == "/api/auth/register":
            if not check_rate_limit(f"auth:{ip}", 20, 60):
                self._send_json(429, {"ok": False, "error": "Too many attempts. Please wait a minute."})
                return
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
            safe_role = str(body.get("role") or "talent")
            if safe_role not in ("talent", "employer", "both"):
                safe_role = "talent"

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
                            auth_provider, verified, is_suspended, created_at, last_login_at, login_count
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 1)
                        """,
                        (
                            uid,
                            name,
                            str(body.get("handle") or ("@" + email.split("@")[0])),
                            email,
                            pw_hash,
                            safe_role,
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
                    token = create_session(conn, uid, ua)
                    ev = record_auth_event(conn, uid, name, email, "register", provider, ip, ua)
                    row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(
                201,
                {"ok": True, "user": row_to_user_summary(row), "sessionToken": token, "event": ev},
                set_cookie=self._session_cookie_header(token),
            )
            return

        # Login (verifies scrypt hash; issues real session token)
        if parsed.path == "/api/auth/login":
            if not check_rate_limit(f"auth:{ip}", 25, 60):
                self._send_json(429, {"ok": False, "error": "Too many login attempts. Please wait a minute."})
                return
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
                    if row["is_suspended"]:
                        self._send_json(403, {"ok": False, "error": "This account is suspended."})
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
                    token = create_session(conn, row["id"], ua)
                    ev = record_auth_event(conn, row["id"], row["name"], row["email"], ev_type, row["auth_provider"], ip, ua)
                    updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(
                200,
                {"ok": True, "user": row_to_user_summary(updated), "sessionToken": token, "event": ev},
                set_cookie=self._session_cookie_header(token),
            )
            return

        # Change password (authenticated)
        if parsed.path == "/api/auth/change-password":
            current_pw = str(body.get("currentPassword") or "")
            new_pw = str(body.get("newPassword") or "")
            if len(new_pw) < 6:
                self._send_json(400, {"ok": False, "error": "New password must be at least 6 characters."})
                return
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if not me:
                        self._send_json(401, {"ok": False, "error": "Authentication required."})
                        return
                    if me["password_hash"] and not verify_password(current_pw, me["password_hash"]):
                        self._send_json(403, {"ok": False, "error": "Current password is incorrect."})
                        return
                    conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_pw), me["id"]))
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True})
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
                        if row["is_suspended"]:
                            self._send_json(403, {"ok": False, "error": "This account is suspended."})
                            return
                        conn.execute(
                            "UPDATE users SET last_login_at = ?, login_count = COALESCE(login_count, 0) + 1 WHERE id = ?",
                            (ts, row["id"]),
                        )
                        uid = row["id"]
                        ev = record_auth_event(conn, uid, row["name"], row["email"], "google_login", "google", ip, ua)
                        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    else:
                        uid = str(body.get("id") or ("u_" + uuid.uuid4().hex[:10]))
                        safe_role = str(body.get("role") or "talent")
                        if safe_role not in ("talent", "employer", "both"):
                            safe_role = "talent"
                        conn.execute(
                            """
                            INSERT INTO users (
                                id, name, handle, email, password_hash, role, status, category,
                                headline, location, phone, whatsapp, bio, skills_json, services_json,
                                auth_provider, verified, is_suspended, created_at, last_login_at, login_count
                            ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, '', '[]', '[]', 'google', 0, 0, ?, ?, 1)
                            """,
                            (
                                uid, name, str(body.get("handle") or ("@" + email.split("@")[0])), email,
                                safe_role, "Hiring Talent" if safe_role == "employer" else "Open to Work",
                                str(body.get("category") or "Data & Tech"), str(body.get("headline") or ""),
                                str(body.get("location") or "Malawi"), str(body.get("phone") or ""),
                                str(body.get("whatsapp") or ""), ts, ts,
                            ),
                        )
                        ev = record_auth_event(conn, uid, name, email, "register", "google", ip, ua)
                        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    token = create_session(conn, uid, ua)
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(
                200,
                {"ok": True, "user": row_to_user_summary(updated), "sessionToken": token, "event": ev},
                set_cookie=self._session_cookie_header(token),
            )
            return

        # Logout (revokes session token and clears cookie)
        if parsed.path == "/api/auth/logout":
            token = self._extract_token()
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if token:
                        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))
                    ev = record_auth_event(
                        conn,
                        me["id"] if me else str(body.get("userId") or ""),
                        me["name"] if me else str(body.get("name") or ""),
                        me["email"] if me else str(body.get("email") or ""),
                        "logout",
                        me["auth_provider"] if me else str(body.get("provider") or "email"),
                        ip,
                        ua,
                    )
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"ok": True, "event": ev}, set_cookie=self._session_cookie_header("", clear=True))
            return

        # Protected Admin Overview
        if parsed.path == "/api/admin/overview":
            if not check_rate_limit(f"admin:{ip}", 10, 60):
                self._send_json(429, {"ok": False, "error": "Too many attempts."})
                return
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
                    ev_rows = conn.execute("SELECT * FROM auth_events ORDER BY created_at DESC LIMIT 150").fetchall()
                    st_row = conn.execute("SELECT payload, updated_at FROM workspace_state WHERE id = 1").fetchone()
                    total_logins = conn.execute(
                        "SELECT COUNT(*) FROM auth_events WHERE event_type IN ('login', 'google_login', 'demo_login')"
                    ).fetchone()[0]
                    active_today = conn.execute("SELECT COUNT(*) FROM users WHERE last_login_at >= ?", (day_ago,)).fetchone()[0]
                    msg_cnt = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
                    conv_cnt = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
                    size_b = DB_PATH.stat().st_size if DB_PATH.exists() else 0
                finally:
                    conn.close()

            st = json.loads(st_row["payload"]) if st_row else {}
            users_out = [row_to_user_summary(r) for r in user_rows]
            events_out = [
                {
                    "id": r["id"], "userId": r["user_id"], "userName": r["user_name"], "email": r["email"],
                    "eventType": r["event_type"], "provider": r["provider"], "ipAddress": r["ip_address"],
                    "userAgent": r["user_agent"], "createdAt": r["created_at"],
                }
                for r in ev_rows
            ]
            self._send_json(
                200,
                {
                    "ok": True,
                    "dbInfo": {
                        "engine": "SQLite (Session-Auth)",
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
                        "totalMessages": msg_cnt,
                        "totalConversations": conv_cnt,
                        "openReports": sum(1 for r in (st.get("reports") or []) if r.get("status") == "open"),
                        "pendingVerifications": sum(1 for v in (st.get("verificationRequests") or []) if v.get("status") == "pending"),
                    },
                    "users": users_out,
                    "authEvents": events_out,
                },
            )
            return

        if parsed.path.startswith(("/api/workroom/", "/api/challenges", "/api/problems", "/api/certificates/", "/api/signature/")):
            with DB_LOCK:
                conn = get_conn()
                try:
                    me = self._get_auth_user(conn)
                    if signature_api.handle_post(self, parsed, body, conn, me, REALTIME_HUB, ATTACH_DIR):
                        return
                finally:
                    conn.close()

        self._send_json(404, {"ok": False, "error": "Unknown API endpoint."})


def main() -> None:
    init_db()
    mimetypes.add_type("application/manifest+json", ".json")
    mimetypes.add_type("image/svg+xml", ".svg")
    server = ThreadingHTTPServer(("0.0.0.0", PORT), LusoLangaHandler)
    server.daemon_threads = True
    print(f"LusoLanga backend + SQLite DB running at http://localhost:{PORT}/index.html")
    print(f"SQLite database: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LusoLanga server...")
        server.server_close()


if __name__ == "__main__":
    main()
