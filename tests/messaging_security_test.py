#!/usr/bin/env python3
"""
LusoLanga Stage 1 Security & Functional Test Suite
Tests the REAL server.py HTTP API + SQLite database with 3 independent accounts (A, B, C)
plus unauthenticated requests. Uses an isolated temporary database so data/lusolanga.db is untouched.
"""

import base64
import json
import os
import shutil
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import server as srv


def make_req(base_url, method, path, body=None, token=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(base_url + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            raw = r.read()
            ctype = r.headers.get("Content-Type", "")
            return r.status, (json.loads(raw.decode("utf-8")) if "application/json" in ctype else raw)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw.decode("utf-8"))
        except Exception:
            return e.code, raw.decode("utf-8", "ignore")


def run():
    tmp = Path(tempfile.mkdtemp(prefix="luso_test_"))
    orig_data = srv.DATA_DIR
    orig_attach = srv.ATTACH_DIR
    orig_db = srv.DB_PATH
    srv.DATA_DIR = tmp
    srv.ATTACH_DIR = tmp / "attachments"
    srv.DB_PATH = tmp / "test.db"
    srv.init_db()

    httpd = ThreadingHTTPServer(("127.0.0.1", 0), srv.LusoLangaHandler)
    port = httpd.server_address[1]
    base = f"http://127.0.0.1:{port}"
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()

    passed = 0
    try:
        # 1. Static protection (server.py, .db, .env, supabase/)
        for p in ["/server.py", "/data/test.db", "/.env", "/supabase/schema.sql"]:
            code, _ = make_req(base, "GET", p)
            assert code == 403, f"Expected 403 for {p}, got {code}"
        passed += 1

        # 2. Unauthenticated access MUST be rejected (401)
        for p in ["/api/conversations", "/api/messages", "/api/messages?partnerId=someone"]:
            code, _ = make_req(base, "GET", p)
            assert code == 401, f"Expected 401 unauth for {p}, got {code}"
        code, _ = make_req(base, "POST", "/api/messages", {"to": "u_b", "text": "hack"})
        assert code == 401, f"Expected 401 unauth POST /api/messages, got {code}"
        passed += 1

        # 3. Register 3 independent accounts A, B, C
        def reg(name, email):
            code, res = make_req(base, "POST", "/api/auth/register", {
                "name": name, "email": email, "password": "StrongPassword!1", "role": "talent"
            })
            assert code == 201 and res["ok"] and res["sessionToken"], f"Register failed for {email}: {code} {res}"
            return res["user"]["id"], res["sessionToken"]

        a_id, a_tok = reg("Alice A", "alice@test.mw")
        b_id, b_tok = reg("Bob B", "bob@test.mw")
        c_id, c_tok = reg("Charlie C", "charlie@test.mw")
        passed += 1

        # 4. Opening a conversation alone MUST NOT appear in inbox until a message is sent
        code, start = make_req(base, "POST", "/api/conversations/start", {"otherUserId": b_id}, token=a_tok)
        assert code == 200 and start["status"] == "pending", f"start failed: {code} {start}"
        conv_ab = start["conversationId"]
        _, inbox_a = make_req(base, "GET", "/api/conversations", token=a_tok)
        _, inbox_b = make_req(base, "GET", "/api/conversations", token=b_tok)
        assert len(inbox_a["conversations"]) == 0, "Empty conversation must NOT appear in A inbox"
        assert len(inbox_b["conversations"]) == 0, "Empty conversation must NOT appear in B inbox"
        passed += 1

        # 5. A sends initial message request to B (with clientMessageId)
        code, m1 = make_req(base, "POST", "/api/messages", {
            "to": b_id, "conversationId": conv_ab, "text": "Hello Bob, are you available?",
            "clientMessageId": "cid-1001"
        }, token=a_tok)
        assert code == 201 and m1["message"]["from"] == a_id, f"Send failed: {code} {m1}"
        msg1_id = m1["message"]["id"]

        # Duplicate retry MUST return existing message, NOT create a second one
        code, m1_dup = make_req(base, "POST", "/api/messages", {
            "to": b_id, "conversationId": conv_ab, "text": "Hello Bob, are you available?",
            "clientMessageId": "cid-1001"
        }, token=a_tok)
        assert code == 200 and m1_dup.get("duplicate") is True and m1_dup["message"]["id"] == msg1_id
        passed += 1

        # 6. Requester A CANNOT accept its own request (403)
        code, _ = make_req(base, "POST", "/api/conversations/respond", {"conversationId": conv_ab, "accept": True}, token=a_tok)
        assert code == 403, f"A must not self-accept, got {code}"

        # 7. Recipient B cannot reply before accepting pending request (403)
        code, _ = make_req(base, "POST", "/api/messages", {"to": a_id, "conversationId": conv_ab, "text": "early"}, token=b_tok)
        assert code == 403, f"B must not reply before accept, got {code}"
        passed += 1

        # 8. Third user C MUST be blocked from A/B conversation, messages, read receipts, typing, respond
        code, _ = make_req(base, "GET", f"/api/messages?conversationId={conv_ab}", token=c_tok)
        assert code == 403, f"C must not read A/B messages, got {code}"
        code, _ = make_req(base, "POST", "/api/messages/read", {"conversationId": conv_ab}, token=c_tok)
        assert code == 403, f"C must not mark A/B read, got {code}"
        code, _ = make_req(base, "POST", "/api/conversations/respond", {"conversationId": conv_ab, "accept": True}, token=c_tok)
        assert code == 403, f"C must not accept A/B request, got {code}"
        code, _ = make_req(base, "POST", "/api/messages/typing", {"conversationId": conv_ab, "isTyping": True}, token=c_tok)
        assert code == 403, f"C must not set typing on A/B, got {code}"
        code, _ = make_req(base, "POST", "/api/messages/retract", {"messageId": msg1_id}, token=c_tok)
        assert code == 403, f"C must not retract A's message, got {code}"
        code, _ = make_req(base, "POST", "/api/messages/react", {"messageId": msg1_id, "emoji": "👍"}, token=c_tok)
        assert code == 403, f"C must not react to A/B message, got {code}"

        # C attempts to impersonate A via spoofed 'from' field — server MUST force sender = C!
        code, spoof = make_req(base, "POST", "/api/messages", {
            "from": a_id, "to": b_id, "text": "spoofed!"
        }, token=c_tok)
        assert code == 201 and spoof["message"]["from"] == c_id, "Server MUST override spoofed sender with session user"
        # Verify A/B thread still has only 1 message (A's)
        _, ab_msgs = make_req(base, "GET", f"/api/messages?conversationId={conv_ab}", token=a_tok)
        assert len(ab_msgs["messages"]) == 1, f"A/B thread polluted: {ab_msgs}"
        passed += 1

        # 9. B accepts A's request, marks delivered & read, replies
        code, acc = make_req(base, "POST", "/api/conversations/respond", {"conversationId": conv_ab, "accept": True}, token=b_tok)
        assert code == 200 and acc["status"] == "accepted"
        code, _ = make_req(base, "POST", "/api/messages/delivered", {"conversationId": conv_ab}, token=b_tok)
        assert code == 200
        code, _ = make_req(base, "POST", "/api/messages/read", {"conversationId": conv_ab}, token=b_tok)
        assert code == 200
        _, ab_check = make_req(base, "GET", f"/api/messages?conversationId={conv_ab}", token=a_tok)
        assert ab_check["messages"][0]["deliveryStatus"] == "read" and ab_check["messages"][0]["read"] is True
        code, m2 = make_req(base, "POST", "/api/messages", {
            "to": a_id, "conversationId": conv_ab, "text": "Yes, I am available tomorrow!", "replyTo": msg1_id
        }, token=b_tok)
        assert code == 201 and m2["message"]["replyTo"] == msg1_id
        passed += 1

        # 10. Private Attachments: valid PNG allowed for A & B, blocked for C, executable rejected
        tiny_png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
        code, att = make_req(base, "POST", "/api/attachments", {
            "conversationId": conv_ab, "filename": "proof.png", "mimeType": "image/png",
            "dataBase64": base64.b64encode(tiny_png).decode("ascii")
        }, token=a_tok)
        assert code == 201 and att["ok"], f"Upload failed: {code} {att}"
        att_id = att["attachment"]["id"]

        code, dl_b = make_req(base, "GET", f"/api/attachments/{att_id}", token=b_tok)
        assert code == 200 and dl_b == tiny_png, "Participant B must download attachment"
        code, _ = make_req(base, "GET", f"/api/attachments/{att_id}", token=c_tok)
        assert code == 403, f"Non-participant C must NOT download attachment, got {code}"
        code, _ = make_req(base, "GET", f"/api/attachments/{att_id}")
        assert code == 401, "Unauthenticated must NOT download attachment"

        # Executable MIME rejected
        code, _ = make_req(base, "POST", "/api/attachments", {
            "conversationId": conv_ab, "filename": "evil.exe", "mimeType": "application/x-msdownload",
            "dataBase64": base64.b64encode(b"MZ").decode("ascii")
        }, token=a_tok)
        assert code == 400, f"Executable upload must be rejected, got {code}"
        passed += 1

        # 11. Reactions & Retraction
        code, rct = make_req(base, "POST", "/api/messages/react", {"messageId": m2["message"]["id"], "emoji": "🔥"}, token=a_tok)
        assert code == 200 and a_id in rct["reactions"]["🔥"]
        code, _ = make_req(base, "POST", "/api/messages/retract", {"messageId": m2["message"]["id"]}, token=a_tok)
        assert code == 403, "A cannot retract B's message"
        code, _ = make_req(base, "POST", "/api/messages/retract", {"messageId": m2["message"]["id"]}, token=b_tok)
        assert code == 200, "B can retract B's own message"
        passed += 1

        # 12. Blocking prevents further contact; unblocking restores
        code, _ = make_req(base, "POST", "/api/blocks", {"userId": a_id}, token=b_tok)
        assert code == 200
        code, _ = make_req(base, "POST", "/api/messages", {"to": b_id, "conversationId": conv_ab, "text": "blocked msg"}, token=a_tok)
        assert code == 403, f"Blocked user A must not send to B, got {code}"
        code, _ = make_req(base, "POST", "/api/blocks", {"userId": a_id, "unblock": True}, token=b_tok)
        assert code == 200
        code, _ = make_req(base, "POST", "/api/messages", {"to": b_id, "conversationId": conv_ab, "text": "back again"}, token=a_tok)
        assert code == 201, "Unblocked pair should message again"
        passed += 1

        # 13. Workspace state MUST NEVER leak private messages
        _, st = make_req(base, "GET", "/api/state")
        assert not (st.get("state") and st["state"].get("messages")), "Public state must not expose private messages"

        # 14. Logout revokes session
        code, _ = make_req(base, "POST", "/api/auth/logout", {}, token=a_tok)
        assert code == 200
        code, _ = make_req(base, "GET", "/api/conversations", token=a_tok)
        assert code == 401, "Revoked session must return 401"
        passed += 1

        print(f"ALL {passed} STAGE-1 SECURITY & MESSAGING TESTS PASSED!")
    finally:
        httpd.shutdown()
        httpd.server_close()
        srv.DATA_DIR = orig_data
        srv.ATTACH_DIR = orig_attach
        srv.DB_PATH = orig_db
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    run()
