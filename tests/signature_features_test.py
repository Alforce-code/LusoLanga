#!/usr/bin/env python3
"""
LusoLanga Signature Features End-to-End Test Suite
Tests Workroom, LusoChallenges, and Problem-to-Solution with 4 independent accounts
(Client A, Electrician/Plumber B1, Plumber B2, Outsider C) on an isolated temp SQLite DB.
"""

import base64
import json
import shutil
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import server as srv


def req(base, method, path, body=None, token=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(base + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read()
            ct = resp.headers.get("Content-Type", "")
            return resp.status, (json.loads(raw.decode("utf-8")) if "application/json" in ct else raw)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw.decode("utf-8"))
        except Exception:
            return e.code, raw.decode("utf-8", "ignore")


def run():
    tmp = Path(tempfile.mkdtemp(prefix="luso_sig_"))
    orig = (srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH)
    srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH = tmp, tmp / "attachments", tmp / "sig.db"
    srv.init_db()

    httpd = ThreadingHTTPServer(("127.0.0.1", 0), srv.LusoLangaHandler)
    httpd.daemon_threads = True
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    passed = 0
    try:
        # 1. Static block for signature_api.py
        code, _ = req(base, "GET", "/signature_api.py")
        assert code == 403, f"Expected 403 for signature_api.py, got {code}"
        passed += 1

        def reg(name, email):
            c, d = req(base, "POST", "/api/auth/register", {"name": name, "email": email, "password": "Password!1", "role": "talent"})
            assert c == 201 and d["ok"], f"Register failed: {c} {d}"
            return d["user"]["id"], d["sessionToken"]

        a_id, a_tok = reg("Client Alice", "alice@sig.mw")
        b1_id, b1_tok = reg("Peter Electrician", "peter@sig.mw")
        b2_id, b2_tok = reg("James Plumber", "james@sig.mw")
        c_id, c_tok = reg("Outsider Charlie", "charlie@sig.mw")

        # 2. WORKROOM full workflow
        code, deal_res = req(base, "POST", "/api/workroom/deals", {
            "providerId": b1_id, "title": "Ceiling & LED Installation", "category": "Electrical Work",
            "location": "Area 47, Lilongwe", "budgetAmount": 150000, "currency": "MWK", "description": "Install gypsum ceiling and 6 downlights."
        }, token=a_tok)
        assert code == 201 and deal_res["deal"]["status"] == "awaiting_acceptance"
        did = deal_res["deal"]["id"]

        # Outsider C cannot read A/B1 private Workroom deal
        code, _ = req(base, "GET", f"/api/workroom/deals/{did}", token=c_tok)
        assert code == 403, f"C must not read private deal, got {code}"

        # Provider B1 sends quotation v1
        code, q1 = req(base, "POST", f"/api/workroom/deals/{did}/quotations", {
            "description": "Full installation", "labourCost": 60000, "materialsCost": 100000, "additionalCost": 5000, "currency": "MWK"
        }, token=b1_tok)
        assert code == 201 and q1["quotation"]["totalAmount"] == 165000
        assert q1["quotation"]["quoteNumber"].startswith("QT-")

        # Client requests change, Provider sends revised quote v2, Client accepts
        code, _ = req(base, "POST", f"/api/workroom/quotations/{q1['quotation']['id']}/respond", {"action": "changes_requested", "note": "Can we reduce materials?"}, token=a_tok)
        assert code == 200
        code, q2 = req(base, "POST", f"/api/workroom/deals/{did}/quotations", {
            "description": "Revised materials", "labourCost": 60000, "materialsCost": 85000, "currency": "MWK"
        }, token=b1_tok)
        assert code == 201 and q2["quotation"]["version"] == 2 and q2["quotation"]["totalAmount"] == 145000
        code, _ = req(base, "POST", f"/api/workroom/quotations/{q2['quotation']['id']}/respond", {"action": "accept"}, token=a_tok)
        assert code == 200
        # Accepted quotation cannot be modified
        code, _ = req(base, "POST", f"/api/workroom/quotations/{q2['quotation']['id']}/respond", {"action": "reject"}, token=a_tok)
        assert code == 400
        passed += 1

        # Tasks & Private evidence
        code, tk = req(base, "POST", f"/api/workroom/deals/{did}/tasks", {"title": "Run ceiling wiring"}, token=b1_tok)
        assert code == 201
        code, _ = req(base, "POST", f"/api/workroom/tasks/{tk['taskId']}/update", {"status": "done"}, token=b1_tok)
        assert code == 200

        tiny_png = base64.b64encode(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")).decode("ascii")
        code, ev = req(base, "POST", f"/api/workroom/deals/{did}/evidence", {
            "stage": "after", "note": "Finished ceiling lights", "fileName": "ceiling.png",
            "mimeType": "image/png", "dataBase64": tiny_png, "isPublicHistory": False
        }, token=b1_tok)
        assert code == 201
        # Outsider C CANNOT read private evidence file
        code, _ = req(base, "GET", f"/api/workroom/evidence/{ev['evidenceId']}/file", token=c_tok)
        assert code == 403, f"C must not read private evidence, got {code}"
        # Client A CAN read it
        code, _ = req(base, "GET", f"/api/workroom/evidence/{ev['evidenceId']}/file", token=a_tok)
        assert code == 200
        passed += 1

        # Progress -> submit -> provider CANNOT self-confirm -> client confirms -> publish history
        code, _ = req(base, "POST", f"/api/workroom/deals/{did}/status", {"status": "in_progress"}, token=b1_tok)
        assert code == 200
        code, _ = req(base, "POST", f"/api/workroom/deals/{did}/status", {"status": "submitted_for_review", "completionNotes": "All done!"}, token=b1_tok)
        assert code == 200
        code, _ = req(base, "POST", f"/api/workroom/deals/{did}/status", {"status": "completed"}, token=b1_tok)
        assert code == 403, "Provider must NOT self-confirm completion!"
        code, _ = req(base, "POST", f"/api/workroom/deals/{did}/status", {"status": "completed"}, token=a_tok)
        assert code == 200
        code, _ = req(base, "POST", f"/api/workroom/deals/{did}/publish-history", {"publish": True}, token=b1_tok)
        assert code == 200
        code, hist = req(base, "GET", f"/api/workroom/history/{b1_id}")
        assert code == 200 and hist["confirmedCount"] == 1 and "budgetAmount" not in hist["history"][0]
        passed += 1

        # 3. LUSOCHALLENGES workflow
        # Invalid weights (!=100%) must fail
        code, _ = req(base, "POST", "/api/challenges", {
            "title": "Bad Weights", "criteria": [{"name": "A", "weight": 40}, {"name": "B", "weight": 40}]
        }, token=a_tok)
        assert code == 400

        code, ch_res = req(base, "POST", "/api/challenges", {
            "title": "Blantyre Flyer Design Challenge", "category": "Graphic Design",
            "description": "Design a clean business flyer.", "rewardSummary": "Digital Certificate",
            "isFeatured": True
        }, token=a_tok)
        assert code == 201
        chid = ch_res["challenge"]["id"]

        code, sub = req(base, "POST", f"/api/challenges/{chid}/submit", {
            "title": "Modern Bakery Flyer", "description": "Clean typography & strong CTA.", "toolsUsed": "Figma"
        }, token=b1_tok)
        assert code == 201
        sid = sub["submissionId"]

        # Self-judging blocked
        code, _ = req(base, "POST", f"/api/challenges/{chid}/assess", {
            "submissionId": sid, "scores": {"Creativity": 100}
        }, token=b1_tok)
        assert code == 403, "Participants must NOT judge their own submission!"

        # Organiser Alice scores submission
        code, asc = req(base, "POST", f"/api/challenges/{chid}/assess", {
            "submissionId": sid,
            "scores": {"Creativity": 90, "Technical quality": 80, "Relevance": 85, "Presentation": 95},
            "feedback": "Very strong layout!"
        }, token=a_tok)
        assert code == 200 and asc["weightedTotal"] == 86.75

        # Publish results & verify certificate publicly
        code, pub = req(base, "POST", f"/api/challenges/{chid}/publish", {}, token=a_tok)
        assert code == 200 and pub["certificatesIssued"] == 1
        _, ch_list = req(base, "GET", "/api/challenges", token=b1_tok)
        cert_code = ch_list["myCertificates"][0]["certificateCode"]
        cert_id = ch_list["myCertificates"][0]["id"]
        code, vcert = req(base, "GET", f"/api/certificates/{cert_code}")
        assert code == 200 and vcert["verified"] is True and vcert["certificate"]["achievement"] == "1st Place Winner"

        # Toggle certificate onto profile
        code, _ = req(base, "POST", f"/api/certificates/{cert_id}/profile", {"showOnProfile": True}, token=b1_tok)
        assert code == 200
        code, ach = req(base, "GET", f"/api/achievements/{b1_id}")
        assert code == 200 and len(ach["achievements"]) == 1
        passed += 1

        # 4. PROBLEM-TO-SOLUTION workflow
        code, pr = req(base, "POST", "/api/problems", {
            "title": "Leaking water pipe in kitchen", "description": "Pipe drips under sink.",
            "category": "Plumbing", "location": "Blantyre", "exactAddress": "House 14, Namiwawa SECRET",
            "budgetMin": 15000, "budgetMax": 30000, "urgency": "urgent", "showContactPublic": False
        }, token=a_tok)
        assert code == 201
        pid = pr["problem"]["id"]

        # Public view MUST hide exactAddress!
        _, plist = req(base, "GET", "/api/problems", token=c_tok)
        assert plist["problems"][0]["exactAddress"] == "", "Private exactAddress MUST NOT leak publicly!"

        # Two plumbers respond; Peter B1 has 1 REAL confirmed Workroom job!
        code, r1 = req(base, "POST", f"/api/problems/{pid}/responses", {
            "solution": "Inspect and replace damaged pipe section.", "proposedPrice": 25000, "estimatedDuration": "2 hours", "availability": "Tomorrow"
        }, token=b1_tok)
        assert code == 201
        code, r2 = req(base, "POST", f"/api/problems/{pid}/responses", {
            "solution": "Inspect first then quote final price.", "proposedPrice": 18000, "requiresInspection": True
        }, token=b2_tok)
        assert code == 201

        # Owner sees BOTH responses with accurate confirmedJobs count (1 for Peter, 0 for James)
        _, pdet = req(base, "GET", f"/api/problems/{pid}", token=a_tok)
        by_p = {x["providerId"]: x["confirmedJobs"] for x in pdet["responses"]}
        assert by_p[b1_id] == 1 and by_p[b2_id] == 0

        # Provider B2 can ONLY see its own response, not B1's
        _, pdet_b2 = req(base, "GET", f"/api/problems/{pid}", token=b2_tok)
        assert len(pdet_b2["responses"]) == 1 and pdet_b2["responses"][0]["providerId"] == b2_id

        # Select Peter B1 -> auto-creates Workroom deal awaiting dual acceptance
        code, sel = req(base, "POST", f"/api/problems/{pid}/select", {"responseId": r1["responseId"], "createWorkroom": True}, token=a_tok)
        assert code == 200 and sel["workroomDealId"].startswith("wd_")
        code, new_deal = req(base, "GET", f"/api/workroom/deals/{sel['workroomDealId']}", token=b1_tok)
        assert code == 200 and new_deal["deal"]["status"] == "awaiting_acceptance"
        passed += 1

        print(f"ALL {passed} SIGNATURE FEATURES E2E TESTS PASSED!")
    finally:
        httpd.shutdown()
        httpd.server_close()
        srv.DATA_DIR, srv.ATTACH_DIR, srv.DB_PATH = orig
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    run()
