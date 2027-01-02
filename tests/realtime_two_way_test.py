#!/usr/bin/env python3
"""
LusoLanga Real-Time Two-Way Messaging & SSE Isolation Verification Test
Opens 3 simultaneous live SSE streams (User A, User B, User C) against server.py
and verifies instant push delivery, two-way replies on a single conversation ID,
receipts, typing indicators, reactions, retraction, reconnect catchup, and C isolation.
"""

import json
import queue
import shutil
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import server as srv


def api(base, method, path, body=None, token=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(base + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8") or "{}")


class SSEClient(threading.Thread):
    def __init__(self, base, token):
        super().__init__(daemon=True)
        self.url = f"{base}/api/messages/stream?token={token}"
        self.events = queue.Queue()
        self.stop_flag = threading.Event()
        self.connected = threading.Event()
        self.resp = None

    def run(self):
        try:
            req = urllib.request.Request(self.url, headers={"Accept": "text/event-stream"})
            with urllib.request.urlopen(req, timeout=20) as r:
                self.resp = r
                ev_name = ""
                ev_data = []
                while not self.stop_flag.is_set():
                    line = r.readline()
                    if not line:
                        break
                    s = line.decode("utf-8", "ignore").rstrip("\r\n")
                    if s.startswith("event:"):
                        ev_name = s[6:].strip()
                    elif s.startswith("data:"):
                        ev_data.append(s[5:].strip())
                    elif s == "":
                        if ev_name:
                            payload = json.loads("\n".join(ev_data)) if ev_data else {}
                            self.events.put((ev_name, payload))
                            if ev_name == "connected":
                                self.connected.set()
                        ev_name = ""
                        ev_data = []
        except Exception:
            pass

    def wait_for(self, target_event, predicate=None, timeout=4.0):
        deadline = time.time() + timeout
        stash = []
        try:
            while time.time() < deadline:
                rem = max(0.05, deadline - time.time())
                try:
                    name, data = self.events.get(timeout=rem)
                except queue.Empty:
                    break
                if name == target_event and (predicate is None or predicate(data)):
                    return data
                stash.append((name, data))
            return None
        finally:
            for item in stash:
                self.events.put(item)

    def stop(self):
        self.stop_flag.set()
        if self.resp:
            try:
                self.resp.close()
            except Exception:
                pass


def run():
    tmp = Path(tempfile.mkdtemp(prefix="luso_rt_"))
    orig_data, orig_attach, orig_db = srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH
    srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH = tmp, tmp / "attachments", tmp / "rt.db"
    srv.init_db()

    httpd = ThreadingHTTPServer(("127.0.0.1", 0), srv.LusoLangaHandler)
    httpd.daemon_threads = True
    port = httpd.server_address[1]
    base = f"http://127.0.0.1:{port}"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    sse_a = sse_b = sse_c = None
    try:
        def reg(name, email):
            code, res = api(base, "POST", "/api/auth/register", {
                "name": name, "email": email, "password": "Password!1", "role": "talent"
            })
            assert code == 201 and res["ok"]
            return res["user"]["id"], res["sessionToken"]

        a_id, a_tok = reg("User A", "a@rt.mw")
        b_id, b_tok = reg("User B", "b@rt.mw")
        c_id, c_tok = reg("User C", "c@rt.mw")

        # 1. Connect all 3 independent SSE streams
        sse_a = SSEClient(base, a_tok); sse_a.start()
        sse_b = SSEClient(base, b_tok); sse_b.start()
        sse_c = SSEClient(base, c_tok); sse_c.start()
        assert sse_a.connected.wait(4), "User A SSE failed to connect"
        assert sse_b.connected.wait(4), "User B SSE failed to connect"
        assert sse_c.connected.wait(4), "User C SSE failed to connect"
        print("PASS 1: All 3 independent SSE streams connected")

        # Unauthenticated SSE rejected
        code, _ = api(base, "GET", "/api/messages/stream")
        assert code == 401
        print("PASS 2: Unauthenticated SSE rejected (401)")

        # 2. A sends -> B receives automatically in real time; C receives NOTHING
        code, s1 = api(base, "POST", "/api/messages", {
            "to": b_id, "text": "Hello, are you available for a project?", "clientMessageId": "rt-msg-1"
        }, token=a_tok)
        assert code == 201
        conv_id = s1["conversationId"]
        msg1_id = s1["message"]["id"]

        ev_b = sse_b.wait_for("message.new", lambda d: d.get("message", {}).get("id") == msg1_id)
        assert ev_b and ev_b["message"]["from"] == a_id and ev_b["conversationId"] == conv_id
        ev_c = sse_c.wait_for("message.new", lambda d: d.get("conversationId") == conv_id, timeout=0.6)
        assert ev_c is None, "CRITICAL LEAK: User C received A/B message!"
        print("PASS 3: A -> B realtime push works; C strictly isolated")

        # 3. B accepts -> A receives conversation.updated automatically
        code, _ = api(base, "POST", "/api/conversations/respond", {"conversationId": conv_id, "accept": True}, token=b_tok)
        assert code == 200
        ev_acc = sse_a.wait_for("conversation.updated", lambda d: d.get("conversationId") == conv_id and d.get("status") == "accepted")
        assert ev_acc is not None
        print("PASS 4: Request acceptance synced in real time to A")

        # 4. B marks delivered & read -> A receives live receipt updates
        api(base, "POST", "/api/messages/delivered", {"conversationId": conv_id}, token=b_tok)
        assert sse_a.wait_for("receipt.updated", lambda d: d.get("status") == "delivered") is not None
        api(base, "POST", "/api/messages/read", {"conversationId": conv_id}, token=b_tok)
        assert sse_a.wait_for("receipt.updated", lambda d: d.get("status") == "read") is not None
        print("PASS 5: Live delivered & read receipts pushed to A")

        # 5. B replies on SAME conversation -> A receives automatically
        code, s2 = api(base, "POST", "/api/messages", {
            "to": a_id, "conversationId": conv_id, "text": "Yes, I am available."
        }, token=b_tok)
        assert code == 201 and s2["conversationId"] == conv_id
        msg2_id = s2["message"]["id"]
        ev_a = sse_a.wait_for("message.new", lambda d: d.get("message", {}).get("id") == msg2_id)
        assert ev_a and ev_a["message"]["from"] == b_id and ev_a["conversationId"] == conv_id
        print("PASS 6: B -> A reply received in real time on SAME conversation ID")

        # 6. Typing indicator delivered ONLY to partner
        api(base, "POST", "/api/messages/typing", {"conversationId": conv_id, "isTyping": True}, token=a_tok)
        assert sse_b.wait_for("typing.updated", lambda d: d.get("userId") == a_id and d.get("isTyping") is True) is not None
        assert sse_c.wait_for("typing.updated", lambda d: d.get("conversationId") == conv_id, timeout=0.5) is None
        print("PASS 7: Typing indicator pushed only to partner B")

        # 7. Live reaction & retraction
        api(base, "POST", "/api/messages/react", {"messageId": msg2_id, "emoji": "🔥"}, token=a_tok)
        assert sse_b.wait_for("message.reacted", lambda d: d.get("messageId") == msg2_id) is not None
        api(base, "POST", "/api/messages/retract", {"messageId": msg2_id}, token=b_tok)
        assert sse_a.wait_for("message.retracted", lambda d: d.get("messageId") == msg2_id) is not None
        print("PASS 8: Live reactions & retraction synced between A and B")

        # 8. Reconnect catchup test (no missed messages, no duplicates)
        sse_b.stop()
        time.sleep(0.15)
        code, s3 = api(base, "POST", "/api/messages", {
            "to": b_id, "conversationId": conv_id, "text": "Missed while offline", "clientMessageId": "rt-msg-offline"
        }, token=a_tok)
        assert code == 201
        _, hist = api(base, "GET", f"/api/messages?conversationId={conv_id}", token=b_tok)
        ids = [m["id"] for m in hist["messages"]]
        assert s3["message"]["id"] in ids and len(ids) == len(set(ids))
        print("PASS 9: Reconnect catchup retrieved missed message with zero duplicates")

        print("ALL 9 REAL-TIME TWO-WAY SSE MESSAGING TESTS PASSED!")
    finally:
        for s in (sse_a, sse_b, sse_c):
            if s:
                s.stop()
        httpd.shutdown()
        httpd.server_close()
        srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH = orig_data, orig_attach, orig_db
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    run()
