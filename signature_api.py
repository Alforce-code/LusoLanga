#!/usr/bin/env python3
"""
LusoLanga Signature Features Backend API Module (Python stdlib + SQLite)
Powers:
  1. LusoLanga Workroom
  2. LusoChallenges
  3. Problem-to-Solution
Reuses server.py's SQLite DB, session authentication, attachment validation, and RealtimeHub (SSE).
"""

import base64
import json
import re
import sqlite3
import time
import uuid
from datetime import datetime
from pathlib import Path

CHALLENGE_CATEGORIES = [
    "Graphic Design",
    "Photography",
    "Tailoring",
    "Carpentry",
    "Programming",
    "Web Development",
    "Electrical Work",
    "Plumbing",
    "Hairdressing",
    "Agriculture",
    "Writing",
    "Digital Marketing",
    "Video Editing",
    "Business and Entrepreneurship",
    "Other Skills",
]

WORKROOM_STATUSES = {
    "proposal", "awaiting_acceptance", "agreed", "scheduled", "in_progress",
    "submitted_for_review", "revision_requested", "completed", "cancelled", "disputed", "archived",
}

PROBLEM_STATUSES = {
    "draft", "open", "receiving_responses", "reviewing_responses",
    "provider_selected", "work_agreed", "in_progress", "completed", "cancelled", "closed",
}

ALLOWED_FILE_MIMES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "application/pdf": ".pdf",
    "text/plain": ".txt",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
}
MAX_FILE_BYTES = 20 * 1024 * 1024


def _now_ms() -> int:
    return int(time.time() * 1000)


def _safe_name(name: str) -> str:
    base = Path(name or "file").name
    base = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return base[:100] or "file"


def init_signature_tables(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS workroom_deals (
            id TEXT PRIMARY KEY,
            conversation_id TEXT DEFAULT '',
            problem_id TEXT DEFAULT '',
            client_id TEXT NOT NULL,
            provider_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            category TEXT DEFAULT 'Other Local Skills',
            required_skills_json TEXT DEFAULT '[]',
            location TEXT DEFAULT '',
            work_type TEXT DEFAULT 'on_site',
            start_date TEXT DEFAULT '',
            due_date TEXT DEFAULT '',
            budget_amount REAL,
            currency TEXT DEFAULT 'MWK',
            payment_terms TEXT DEFAULT 'Direct arrangement between client and provider (no in-app escrow).',
            materials_required TEXT DEFAULT '',
            conditions TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'proposal',
            version INTEGER NOT NULL DEFAULT 1,
            client_accepted_version INTEGER DEFAULT 0,
            provider_accepted_version INTEGER DEFAULT 0,
            client_accepted_at INTEGER DEFAULT 0,
            provider_accepted_at INTEGER DEFAULT 0,
            submitted_at INTEGER DEFAULT 0,
            completion_notes TEXT DEFAULT '',
            completed_at INTEGER DEFAULT 0,
            confirmed_by TEXT DEFAULT '',
            published_by_client INTEGER NOT NULL DEFAULT 0,
            published_by_provider INTEGER NOT NULL DEFAULT 0,
            archived_by_client INTEGER NOT NULL DEFAULT 0,
            archived_by_provider INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_wr_deals_client ON workroom_deals(client_id, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_wr_deals_provider ON workroom_deals(provider_id, updated_at DESC);

        CREATE TABLE IF NOT EXISTS workroom_deal_revisions (
            id TEXT PRIMARY KEY,
            deal_id TEXT NOT NULL,
            version INTEGER NOT NULL,
            author_id TEXT NOT NULL,
            snapshot_json TEXT NOT NULL,
            change_note TEXT DEFAULT '',
            created_at INTEGER NOT NULL,
            UNIQUE (deal_id, version)
        );

        CREATE TABLE IF NOT EXISTS workroom_quotations (
            id TEXT PRIMARY KEY,
            deal_id TEXT NOT NULL,
            quote_number TEXT UNIQUE NOT NULL,
            version INTEGER NOT NULL DEFAULT 1,
            provider_id TEXT NOT NULL,
            client_id TEXT NOT NULL,
            description TEXT DEFAULT '',
            labour_cost REAL NOT NULL DEFAULT 0,
            materials_cost REAL NOT NULL DEFAULT 0,
            additional_cost REAL NOT NULL DEFAULT 0,
            total_amount REAL NOT NULL DEFAULT 0,
            currency TEXT DEFAULT 'MWK',
            estimated_duration TEXT DEFAULT '',
            valid_until TEXT DEFAULT '',
            terms TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'sent',
            client_note TEXT DEFAULT '',
            accepted_at INTEGER DEFAULT 0,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workroom_tasks (
            id TEXT PRIMARY KEY,
            deal_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            assigned_to TEXT DEFAULT '',
            due_date TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'todo',
            completion_notes TEXT DEFAULT '',
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workroom_evidence (
            id TEXT PRIMARY KEY,
            deal_id TEXT NOT NULL,
            uploaded_by TEXT NOT NULL,
            stage TEXT NOT NULL DEFAULT 'progress',
            note TEXT DEFAULT '',
            stored_path TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            mime_type TEXT DEFAULT '',
            size_bytes INTEGER DEFAULT 0,
            is_public_history INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workroom_timeline (
            id TEXT PRIMARY KEY,
            deal_id TEXT NOT NULL,
            actor_id TEXT DEFAULT '',
            event_type TEXT NOT NULL,
            summary TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS challenges (
            id TEXT PRIMARY KEY,
            organiser_id TEXT DEFAULT '',
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Other Skills',
            difficulty TEXT NOT NULL DEFAULT 'Intermediate',
            cover_url TEXT DEFAULT '',
            description TEXT DEFAULT '',
            objective TEXT DEFAULT '',
            required_skills_json TEXT DEFAULT '[]',
            instructions TEXT DEFAULT '',
            requirements TEXT DEFAULT '',
            accepted_types TEXT DEFAULT 'Images, PDF, Documents, Video, Project link',
            rules TEXT DEFAULT '',
            judging_method TEXT DEFAULT 'professional',
            criteria_json TEXT NOT NULL,
            reward_summary TEXT DEFAULT '',
            sponsor_name TEXT DEFAULT '',
            sponsor_verified INTEGER NOT NULL DEFAULT 0,
            is_featured INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'active',
            starts_at INTEGER NOT NULL,
            deadline_at INTEGER DEFAULT 0,
            allow_late INTEGER NOT NULL DEFAULT 0,
            results_published INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS challenge_judges (
            challenge_id TEXT NOT NULL,
            judge_id TEXT NOT NULL,
            assigned_by TEXT DEFAULT '',
            created_at INTEGER NOT NULL,
            PRIMARY KEY (challenge_id, judge_id)
        );

        CREATE TABLE IF NOT EXISTS challenge_submissions (
            id TEXT PRIMARY KEY,
            challenge_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            skills_used_json TEXT DEFAULT '[]',
            tools_used TEXT DEFAULT '',
            project_url TEXT DEFAULT '',
            stored_path TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            mime_type TEXT DEFAULT '',
            size_bytes INTEGER DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'submitted',
            total_score REAL,
            added_to_portfolio INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            UNIQUE (challenge_id, user_id)
        );

        CREATE TABLE IF NOT EXISTS challenge_assessments (
            id TEXT PRIMARY KEY,
            challenge_id TEXT NOT NULL,
            submission_id TEXT NOT NULL,
            judge_id TEXT NOT NULL,
            scores_json TEXT NOT NULL,
            weighted_total REAL NOT NULL DEFAULT 0,
            feedback TEXT DEFAULT '',
            created_at INTEGER NOT NULL,
            UNIQUE (submission_id, judge_id)
        );

        CREATE TABLE IF NOT EXISTS challenge_certificates (
            id TEXT PRIMARY KEY,
            certificate_code TEXT UNIQUE NOT NULL,
            challenge_id TEXT NOT NULL,
            submission_id TEXT DEFAULT '',
            recipient_id TEXT NOT NULL,
            recipient_name TEXT NOT NULL,
            challenge_title TEXT NOT NULL,
            achievement TEXT NOT NULL DEFAULT 'Challenge Finisher',
            awarded_by TEXT NOT NULL DEFAULT 'LusoLanga',
            issued_at INTEGER NOT NULL,
            is_public_on_profile INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS problem_requests (
            id TEXT PRIMARY KEY,
            owner_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            category TEXT NOT NULL DEFAULT 'Other Local Skills',
            required_skills_json TEXT DEFAULT '[]',
            location TEXT DEFAULT 'Malawi',
            exact_address TEXT DEFAULT '',
            show_contact_public INTEGER NOT NULL DEFAULT 0,
            preferred_contact TEXT DEFAULT 'LusoLanga Messages',
            work_mode TEXT DEFAULT 'on_site',
            budget_min REAL,
            budget_max REAL,
            currency TEXT DEFAULT 'MWK',
            preferred_date TEXT DEFAULT '',
            urgency TEXT DEFAULT 'normal',
            photo_path TEXT DEFAULT '',
            photo_name TEXT DEFAULT '',
            photo_mime TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'open',
            selected_response_id TEXT DEFAULT '',
            selected_provider_id TEXT DEFAULT '',
            workroom_deal_id TEXT DEFAULT '',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS problem_responses (
            id TEXT PRIMARY KEY,
            problem_id TEXT NOT NULL,
            provider_id TEXT NOT NULL,
            solution TEXT NOT NULL,
            proposed_price REAL,
            currency TEXT DEFAULT 'MWK',
            estimated_duration TEXT DEFAULT '',
            availability TEXT DEFAULT '',
            requires_inspection INTEGER NOT NULL DEFAULT 0,
            portfolio_note TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'submitted',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            UNIQUE (problem_id, provider_id)
        );

        CREATE TABLE IF NOT EXISTS signature_notifications (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            actor_id TEXT DEFAULT '',
            notif_type TEXT NOT NULL,
            title TEXT DEFAULT '',
            text TEXT NOT NULL,
            target_kind TEXT DEFAULT '',
            target_id TEXT DEFAULT '',
            is_read INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sig_notif_user ON signature_notifications(user_id, created_at DESC);
        """
    )


def _save_file(attach_dir: Path, prefix: str, filename: str, mime: str, b64: str):
    if not b64:
        return "", "", "", 0, None
    mime_l = str(mime or "").strip().lower()
    if mime_l not in ALLOWED_FILE_MIMES:
        return "", "", "", 0, "File type not permitted."
    try:
        raw = base64.b64decode(b64, validate=True)
    except Exception:
        return "", "", "", 0, "Invalid file encoding."
    if not raw or len(raw) > MAX_FILE_BYTES:
        return "", "", "", 0, "File must be between 1 byte and 20 MB."
    sig_dir = attach_dir / "signature"
    sig_dir.mkdir(parents=True, exist_ok=True)
    ext = ALLOWED_FILE_MIMES[mime_l]
    stored = f"{prefix}_{uuid.uuid4().hex[:14]}{ext}"
    (sig_dir / stored).write_bytes(raw)
    return stored, _safe_name(filename), mime_l, len(raw), None


def _add_notif(conn, hub, user_id, actor_id, ntype, title, text, target_kind, target_id):
    if not user_id or user_id == actor_id:
        return
    nid = "sn_" + uuid.uuid4().hex[:12]
    ts = _now_ms()
    conn.execute(
        """
        INSERT INTO signature_notifications (id, user_id, actor_id, notif_type, title, text, target_kind, target_id, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
        """,
        (nid, user_id, actor_id, ntype, title, text, target_kind, target_id, ts),
    )
    if hub:
        hub.publish([user_id], "notification.new", {
            "id": nid, "userId": user_id, "actorId": actor_id, "type": ntype,
            "title": title, "text": text, "targetKind": target_kind, "targetId": target_id, "createdAt": ts,
        })


def _add_timeline(conn, deal_id, actor_id, ev_type, summary):
    conn.execute(
        "INSERT INTO workroom_timeline (id, deal_id, actor_id, event_type, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        ("tl_" + uuid.uuid4().hex[:12], deal_id, actor_id, ev_type, summary, _now_ms()),
    )


def _user_brief(conn, uid):
    if not uid:
        return None
    r = conn.execute("SELECT id, name, handle, headline, category, location, verified FROM users WHERE id = ?", (uid,)).fetchone()
    if not r:
        return {"id": uid, "name": "Member", "handle": "", "headline": "", "category": "", "location": "Malawi", "verified": False}
    return {
        "id": r["id"], "name": r["name"], "handle": r["handle"], "headline": r["headline"],
        "category": r["category"], "location": r["location"], "verified": bool(r["verified"]),
    }


def _confirmed_job_count(conn, uid) -> int:
    return conn.execute(
        "SELECT COUNT(*) FROM workroom_deals WHERE status = 'completed' AND (provider_id = ? OR client_id = ?) AND confirmed_by <> ''",
        (uid, uid),
    ).fetchone()[0]


def _deal_to_dict(conn, r):
    try:
        skills = json.loads(r["required_skills_json"] or "[]")
    except Exception:
        skills = []
    return {
        "id": r["id"], "conversationId": r["conversation_id"] or "", "problemId": r["problem_id"] or "",
        "clientId": r["client_id"], "providerId": r["provider_id"],
        "client": _user_brief(conn, r["client_id"]), "provider": _user_brief(conn, r["provider_id"]),
        "title": r["title"], "description": r["description"], "category": r["category"],
        "requiredSkills": skills, "location": r["location"], "workType": r["work_type"],
        "startDate": r["start_date"], "dueDate": r["due_date"],
        "budgetAmount": r["budget_amount"], "currency": r["currency"] or "MWK",
        "paymentTerms": r["payment_terms"], "materialsRequired": r["materials_required"],
        "conditions": r["conditions"], "status": r["status"], "version": r["version"],
        "clientAcceptedVersion": r["client_accepted_version"], "providerAcceptedVersion": r["provider_accepted_version"],
        "clientAcceptedAt": r["client_accepted_at"], "providerAcceptedAt": r["provider_accepted_at"],
        "submittedAt": r["submitted_at"], "completionNotes": r["completion_notes"],
        "completedAt": r["completed_at"], "confirmedBy": r["confirmed_by"],
        "publishedByClient": bool(r["published_by_client"]), "publishedByProvider": bool(r["published_by_provider"]),
        "archivedByClient": bool(r["archived_by_client"]), "archivedByProvider": bool(r["archived_by_provider"]),
        "createdAt": r["created_at"], "updatedAt": r["updated_at"],
    }


def _quote_to_dict(r):
    return {
        "id": r["id"], "dealId": r["deal_id"], "quoteNumber": r["quote_number"], "version": r["version"],
        "providerId": r["provider_id"], "clientId": r["client_id"], "description": r["description"],
        "labourCost": r["labour_cost"], "materialsCost": r["materials_cost"],
        "additionalCost": r["additional_cost"], "totalAmount": r["total_amount"],
        "currency": r["currency"] or "MWK", "estimatedDuration": r["estimated_duration"],
        "validUntil": r["valid_until"], "terms": r["terms"], "status": r["status"],
        "clientNote": r["client_note"], "acceptedAt": r["accepted_at"], "createdAt": r["created_at"],
    }


def _challenge_to_dict(conn, r, me_id=""):
    try:
        skills = json.loads(r["required_skills_json"] or "[]")
    except Exception:
        skills = []
    try:
        criteria = json.loads(r["criteria_json"] or "[]")
    except Exception:
        criteria = []
    sub_count = conn.execute("SELECT COUNT(*) FROM challenge_submissions WHERE challenge_id = ?", (r["id"],)).fetchone()[0]
    my_sub = None
    is_judge = False
    if me_id:
        sr = conn.execute("SELECT id, status, total_score FROM challenge_submissions WHERE challenge_id = ? AND user_id = ?", (r["id"], me_id)).fetchone()
        if sr:
            my_sub = {"id": sr["id"], "status": sr["status"], "totalScore": sr["total_score"]}
        is_judge = bool(conn.execute("SELECT 1 FROM challenge_judges WHERE challenge_id = ? AND judge_id = ?", (r["id"], me_id)).fetchone())
    return {
        "id": r["id"], "organiserId": r["organiser_id"], "organiser": _user_brief(conn, r["organiser_id"]),
        "title": r["title"], "category": r["category"], "difficulty": r["difficulty"],
        "coverUrl": r["cover_url"], "description": r["description"], "objective": r["objective"],
        "requiredSkills": skills, "instructions": r["instructions"], "requirements": r["requirements"],
        "acceptedTypes": r["accepted_types"], "rules": r["rules"], "judgingMethod": r["judging_method"],
        "criteria": criteria, "rewardSummary": r["reward_summary"],
        "sponsorName": r["sponsor_name"], "sponsorVerified": bool(r["sponsor_verified"]),
        "isFeatured": bool(r["is_featured"]), "status": r["status"],
        "startsAt": r["starts_at"], "deadlineAt": r["deadline_at"],
        "allowLate": bool(r["allow_late"]), "resultsPublished": bool(r["results_published"]),
        "participantCount": sub_count, "mySubmission": my_sub, "isJudge": is_judge,
        "createdAt": r["created_at"],
    }


def _problem_to_dict(conn, r, me_id=""):
    is_owner = bool(me_id and r["owner_id"] == me_id)
    try:
        skills = json.loads(r["required_skills_json"] or "[]")
    except Exception:
        skills = []
    resp_count = conn.execute("SELECT COUNT(*) FROM problem_responses WHERE problem_id = ?", (r["id"],)).fetchone()[0]
    my_resp = None
    if me_id:
        mr = conn.execute("SELECT id, status, proposed_price FROM problem_responses WHERE problem_id = ? AND provider_id = ?", (r["id"], me_id)).fetchone()
        if mr:
            my_resp = {"id": mr["id"], "status": mr["status"], "proposedPrice": mr["proposed_price"]}
    return {
        "id": r["id"], "ownerId": r["owner_id"], "owner": _user_brief(conn, r["owner_id"]),
        "title": r["title"], "description": r["description"], "category": r["category"],
        "requiredSkills": skills, "location": r["location"],
        "exactAddress": r["exact_address"] if (is_owner or r["selected_provider_id"] == me_id) else "",
        "showContactPublic": bool(r["show_contact_public"]),
        "preferredContact": r["preferred_contact"] if (is_owner or r["show_contact_public"] or r["selected_provider_id"] == me_id) else "LusoLanga Messages",
        "workMode": r["work_mode"], "budgetMin": r["budget_min"], "budgetMax": r["budget_max"],
        "currency": r["currency"] or "MWK", "preferredDate": r["preferred_date"],
        "urgency": r["urgency"], "hasPhoto": bool(r["photo_path"]),
        "photoUrl": f"/api/problems/{r['id']}/photo" if r["photo_path"] else "",
        "notes": r["notes"], "status": r["status"],
        "selectedResponseId": r["selected_response_id"], "selectedProviderId": r["selected_provider_id"],
        "workroomDealId": r["workroom_deal_id"], "responseCount": resp_count, "myResponse": my_resp,
        "createdAt": r["created_at"], "updatedAt": r["updated_at"],
    }


def _next_quote_number(conn) -> str:
    yr = datetime.utcnow().year
    n = conn.execute("SELECT COUNT(*) FROM workroom_quotations").fetchone()[0] + 1
    return f"QT-{yr}-{n:04d}"


def _next_cert_code() -> str:
    return f"LL-CERT-{uuid.uuid4().hex[:8].upper()}"


def _is_admin_user(u) -> bool:
    return bool(u and u["role"] == "admin")


def _serve_file(handler, attach_dir: Path, stored: str, name: str, mime: str):
    fp = attach_dir / "signature" / stored
    if not fp.exists():
        handler._send_json(404, {"ok": False, "error": "File not found."})
        return
    data = fp.read_bytes()
    handler.send_response(200)
    handler.send_header("Content-Type", mime or "application/octet-stream")
    handler.send_header("Content-Length", str(len(data)))
    handler.send_header("Cache-Control", "private, max-age=300")
    disp = "inline" if (mime or "").startswith(("image/", "video/", "application/pdf")) else "attachment"
    handler.send_header("Content-Disposition", f'{disp}; filename="{_safe_name(name)}"')
    handler.end_headers()
    handler.wfile.write(data)


def handle_get(handler, parsed, qs, conn, me, attach_dir: Path) -> bool:
    p = parsed.path

    # ---- Public Certificate Verification ----
    m = re.fullmatch(r"/api/certificates/([^/]+)", p)
    if m:
        key = m.group(1)
        r = conn.execute(
            "SELECT * FROM challenge_certificates WHERE certificate_code = ? OR id = ?",
            (key, key),
        ).fetchone()
        if not r:
            handler._send_json(404, {"ok": False, "error": "Certificate not found."})
            return True
        handler._send_json(200, {
            "ok": True,
            "verified": True,
            "certificate": {
                "id": r["id"], "certificateCode": r["certificate_code"],
                "recipientName": r["recipient_name"], "challengeTitle": r["challenge_title"],
                "achievement": r["achievement"], "awardedBy": r["awarded_by"],
                "issuedAt": r["issued_at"], "isPublicOnProfile": bool(r["is_public_on_profile"]),
            },
        })
        return True

    # ---- Public Confirmed Work History for a Profile ----
    m = re.fullmatch(r"/api/workroom/history/([^/]+)", p)
    if m:
        uid = m.group(1)
        rows = conn.execute(
            """
            SELECT * FROM workroom_deals
            WHERE status = 'completed' AND confirmed_by <> ''
              AND ((client_id = ? AND published_by_client = 1) OR (provider_id = ? AND published_by_provider = 1))
            ORDER BY completed_at DESC
            """,
            (uid, uid),
        ).fetchall()
        out = []
        for r in rows:
            try:
                skills = json.loads(r["required_skills_json"] or "[]")
            except Exception:
                skills = []
            pub_ev = conn.execute(
                "SELECT id, stage, note, file_name, mime_type FROM workroom_evidence WHERE deal_id = ? AND is_public_history = 1",
                (r["id"],),
            ).fetchall()
            out.append({
                "id": r["id"], "title": r["title"], "category": r["category"],
                "skills": skills, "completedAt": r["completed_at"],
                "clientName": (_user_brief(conn, r["client_id"]) or {}).get("name", "Client"),
                "providerName": (_user_brief(conn, r["provider_id"]) or {}).get("name", "Provider"),
                "confirmed": True,
                "evidence": [{"id": e["id"], "stage": e["stage"], "note": e["note"], "fileName": e["file_name"], "url": f"/api/workroom/evidence/{e['id']}/file"} for e in pub_ev],
            })
        handler._send_json(200, {"ok": True, "history": out, "confirmedCount": len(out)})
        return True

    # ---- Public Achievements for a Profile ----
    m = re.fullmatch(r"/api/achievements/([^/]+)", p)
    if m:
        uid = m.group(1)
        rows = conn.execute(
            "SELECT * FROM challenge_certificates WHERE recipient_id = ? AND is_public_on_profile = 1 ORDER BY issued_at DESC",
            (uid,),
        ).fetchall()
        handler._send_json(200, {
            "ok": True,
            "achievements": [{
                "id": r["id"], "certificateCode": r["certificate_code"],
                "challengeTitle": r["challenge_title"], "achievement": r["achievement"],
                "awardedBy": r["awarded_by"], "issuedAt": r["issued_at"],
            } for r in rows],
        })
        return True

    # ---- Challenges List & Detail (publicly readable non-drafts) ----
    if p == "/api/challenges":
        me_id = me["id"] if me else ""
        cat = (qs.get("category") or [""])[0].strip()
        status = (qs.get("status") or [""])[0].strip()
        rows = conn.execute("SELECT * FROM challenges ORDER BY is_featured DESC, created_at DESC").fetchall()
        out = []
        for r in rows:
            if r["status"] == "draft" and (not me_id or (r["organiser_id"] != me_id and not _is_admin_user(me))):
                continue
            if cat and cat != "all" and r["category"] != cat:
                continue
            if status and status not in ("all", "featured", "my_submissions", "my_achievements") and r["status"] != status:
                continue
            d = _challenge_to_dict(conn, r, me_id)
            if status == "featured" and not d["isFeatured"]:
                continue
            if status == "my_submissions" and not d["mySubmission"]:
                continue
            out.append(d)
        certs = []
        if me_id:
            cr = conn.execute("SELECT * FROM challenge_certificates WHERE recipient_id = ? ORDER BY issued_at DESC", (me_id,)).fetchall()
            certs = [{
                "id": c["id"], "certificateCode": c["certificate_code"], "challengeId": c["challenge_id"],
                "challengeTitle": c["challenge_title"], "recipientName": c["recipient_name"],
                "achievement": c["achievement"], "awardedBy": c["awarded_by"],
                "issuedAt": c["issued_at"], "isPublicOnProfile": bool(c["is_public_on_profile"]),
            } for c in cr]
        handler._send_json(200, {"ok": True, "categories": CHALLENGE_CATEGORIES, "challenges": out, "myCertificates": certs})
        return True

    m = re.fullmatch(r"/api/challenges/([^/]+)", p)
    if m:
        cid = m.group(1)
        r = conn.execute("SELECT * FROM challenges WHERE id = ?", (cid,)).fetchone()
        if not r:
            handler._send_json(404, {"ok": False, "error": "Challenge not found."})
            return True
        me_id = me["id"] if me else ""
        if r["status"] == "draft" and (not me_id or (r["organiser_id"] != me_id and not _is_admin_user(me))):
            handler._send_json(403, {"ok": False, "error": "Draft challenge is private."})
            return True
        ch = _challenge_to_dict(conn, r, me_id)
        is_org = bool(me_id and (r["organiser_id"] == me_id or _is_admin_user(me)))
        is_judge = ch["isJudge"] or is_org
        subs = []
        srows = conn.execute("SELECT * FROM challenge_submissions WHERE challenge_id = ? ORDER BY COALESCE(total_score, -1) DESC, created_at ASC", (cid,)).fetchall()
        for s in srows:
            if not (r["results_published"] or is_judge or (me_id and s["user_id"] == me_id)):
                continue
            assessments = []
            if is_judge or (me_id and s["user_id"] == me_id and r["results_published"]):
                ar = conn.execute("SELECT * FROM challenge_assessments WHERE submission_id = ?", (s["id"],)).fetchall()
                assessments = [{
                    "id": a["id"], "judgeId": a["judge_id"], "judge": _user_brief(conn, a["judge_id"]),
                    "scores": json.loads(a["scores_json"] or "{}"), "weightedTotal": a["weighted_total"],
                    "feedback": a["feedback"], "createdAt": a["created_at"],
                } for a in ar]
            try:
                sk = json.loads(s["skills_used_json"] or "[]")
            except Exception:
                sk = []
            subs.append({
                "id": s["id"], "challengeId": s["challenge_id"], "userId": s["user_id"],
                "author": _user_brief(conn, s["user_id"]), "title": s["title"], "description": s["description"],
                "skillsUsed": sk, "toolsUsed": s["tools_used"], "projectUrl": s["project_url"],
                "hasFile": bool(s["stored_path"]), "fileName": s["file_name"],
                "fileUrl": f"/api/challenges/evidence/{s['id']}/file" if s["stored_path"] else "",
                "status": s["status"], "totalScore": s["total_score"],
                "addedToPortfolio": bool(s["added_to_portfolio"]),
                "assessments": assessments, "createdAt": s["created_at"], "updatedAt": s["updated_at"],
            })
        judges = [_user_brief(conn, jr["judge_id"]) for jr in conn.execute("SELECT judge_id FROM challenge_judges WHERE challenge_id = ?", (cid,)).fetchall()]
        handler._send_json(200, {"ok": True, "challenge": ch, "submissions": subs, "judges": judges, "canJudge": is_judge, "canManage": is_org})
        return True

    m = re.fullmatch(r"/api/challenges/evidence/([^/]+)/file", p)
    if m:
        sid = m.group(1)
        s = conn.execute("SELECT * FROM challenge_submissions WHERE id = ?", (sid,)).fetchone()
        if not s or not s["stored_path"]:
            handler._send_json(404, {"ok": False, "error": "File not found."})
            return True
        ch = conn.execute("SELECT * FROM challenges WHERE id = ?", (s["challenge_id"],)).fetchone()
        me_id = me["id"] if me else ""
        is_judge = bool(me_id and conn.execute("SELECT 1 FROM challenge_judges WHERE challenge_id = ? AND judge_id = ?", (s["challenge_id"], me_id)).fetchone())
        allowed = bool(ch and ch["results_published"]) or (me_id and (s["user_id"] == me_id or is_judge or (ch and ch["organiser_id"] == me_id) or _is_admin_user(me)))
        if not allowed:
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        _serve_file(handler, attach_dir, s["stored_path"], s["file_name"], s["mime_type"])
        return True

    # ---- Problem-to-Solution List & Detail ----
    if p == "/api/problems":
        me_id = me["id"] if me else ""
        cat = (qs.get("category") or [""])[0].strip()
        status = (qs.get("status") or [""])[0].strip()
        q = (qs.get("q") or [""])[0].strip().lower()
        rows = conn.execute("SELECT * FROM problem_requests ORDER BY created_at DESC").fetchall()
        out = []
        for r in rows:
            if r["status"] == "draft" and (not me_id or r["owner_id"] != me_id):
                continue
            if cat and cat != "all" and r["category"] != cat:
                continue
            if status and status not in ("all", "recent", "near_me", "my_skills", "closing", "relevant") and r["status"] != status:
                continue
            d = _problem_to_dict(conn, r, me_id)
            if q and q not in f"{d['title']} {d['description']} {d['category']} {d['location']} {' '.join(d['requiredSkills'])}".lower():
                continue
            out.append(d)
        handler._send_json(200, {"ok": True, "problems": out})
        return True

    m = re.fullmatch(r"/api/problems/([^/]+)/photo", p)
    if m:
        r = conn.execute("SELECT photo_path, photo_name, photo_mime FROM problem_requests WHERE id = ?", (m.group(1),)).fetchone()
        if not r or not r["photo_path"]:
            handler._send_json(404, {"ok": False, "error": "Photo not found."})
            return True
        _serve_file(handler, attach_dir, r["photo_path"], r["photo_name"], r["photo_mime"])
        return True

    m = re.fullmatch(r"/api/problems/([^/]+)", p)
    if m:
        pid = m.group(1)
        r = conn.execute("SELECT * FROM problem_requests WHERE id = ?", (pid,)).fetchone()
        if not r:
            handler._send_json(404, {"ok": False, "error": "Problem not found."})
            return True
        me_id = me["id"] if me else ""
        if r["status"] == "draft" and r["owner_id"] != me_id:
            handler._send_json(403, {"ok": False, "error": "Private draft."})
            return True
        d = _problem_to_dict(conn, r, me_id)
        is_owner = bool(me_id and r["owner_id"] == me_id)
        rrows = conn.execute("SELECT * FROM problem_responses WHERE problem_id = ? ORDER BY created_at DESC", (pid,)).fetchall()
        resps = []
        for rr in rrows:
            if not (is_owner or (me_id and rr["provider_id"] == me_id) or _is_admin_user(me)):
                continue
            resps.append({
                "id": rr["id"], "problemId": rr["problem_id"], "providerId": rr["provider_id"],
                "provider": _user_brief(conn, rr["provider_id"]),
                "confirmedJobs": _confirmed_job_count(conn, rr["provider_id"]),
                "solution": rr["solution"], "proposedPrice": rr["proposed_price"],
                "currency": rr["currency"] or "MWK", "estimatedDuration": rr["estimated_duration"],
                "availability": rr["availability"], "requiresInspection": bool(rr["requires_inspection"]),
                "portfolioNote": rr["portfolio_note"], "status": rr["status"],
                "createdAt": rr["created_at"], "updatedAt": rr["updated_at"],
            })
        handler._send_json(200, {"ok": True, "problem": d, "responses": resps, "isOwner": is_owner})
        return True

    # ---- Everything below requires authentication ----
    if p.startswith(("/api/workroom/", "/api/signature/")):
        if not me:
            handler._send_json(401, {"ok": False, "error": "Authentication required."})
            return True
        uid = me["id"]

        if p == "/api/signature/notifications":
            rows = conn.execute(
                "SELECT * FROM signature_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60",
                (uid,),
            ).fetchall()
            handler._send_json(200, {
                "ok": True,
                "notifications": [{
                    "id": r["id"], "actorId": r["actor_id"], "actor": _user_brief(conn, r["actor_id"]),
                    "type": r["notif_type"], "title": r["title"], "text": r["text"],
                    "targetKind": r["target_kind"], "targetId": r["target_id"],
                    "read": bool(r["is_read"]), "createdAt": r["created_at"],
                } for r in rows],
            })
            return True

        if p == "/api/workroom/deals":
            rows = conn.execute(
                "SELECT * FROM workroom_deals WHERE client_id = ? OR provider_id = ? ORDER BY updated_at DESC",
                (uid, uid),
            ).fetchall()
            deals = [_deal_to_dict(conn, r) for r in rows]
            qrows = conn.execute(
                "SELECT * FROM workroom_quotations WHERE client_id = ? OR provider_id = ? ORDER BY created_at DESC",
                (uid, uid),
            ).fetchall()
            quotes = [_quote_to_dict(q) for q in qrows]
            trows = conn.execute(
                """
                SELECT t.* FROM workroom_timeline t
                JOIN workroom_deals d ON d.id = t.deal_id
                WHERE d.client_id = ? OR d.provider_id = ?
                ORDER BY t.created_at DESC LIMIT 30
                """,
                (uid, uid),
            ).fetchall()
            activity = [{
                "id": t["id"], "dealId": t["deal_id"], "actorId": t["actor_id"],
                "eventType": t["event_type"], "summary": t["summary"], "createdAt": t["created_at"],
            } for t in trows]
            handler._send_json(200, {"ok": True, "deals": deals, "quotations": quotes, "activity": activity})
            return True

        m = re.fullmatch(r"/api/workroom/deals/([^/]+)", p)
        if m:
            did = m.group(1)
            r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
            if not r:
                handler._send_json(404, {"ok": False, "error": "Engagement not found."})
                return True
            if uid not in (r["client_id"], r["provider_id"]) and not _is_admin_user(me):
                handler._send_json(403, {"ok": False, "error": "Access denied."})
                return True
            quotes = [_quote_to_dict(q) for q in conn.execute("SELECT * FROM workroom_quotations WHERE deal_id = ? ORDER BY created_at DESC", (did,)).fetchall()]
            tasks = [{
                "id": t["id"], "dealId": t["deal_id"], "title": t["title"], "description": t["description"],
                "assignedTo": t["assigned_to"], "dueDate": t["due_date"], "status": t["status"],
                "completionNotes": t["completion_notes"], "createdAt": t["created_at"], "updatedAt": t["updated_at"],
            } for t in conn.execute("SELECT * FROM workroom_tasks WHERE deal_id = ? ORDER BY created_at ASC", (did,)).fetchall()]
            ev = [{
                "id": e["id"], "dealId": e["deal_id"], "uploadedBy": e["uploaded_by"],
                "uploader": _user_brief(conn, e["uploaded_by"]), "stage": e["stage"],
                "note": e["note"], "fileName": e["file_name"], "mimeType": e["mime_type"],
                "sizeBytes": e["size_bytes"], "isPublicHistory": bool(e["is_public_history"]),
                "url": f"/api/workroom/evidence/{e['id']}/file" if e["stored_path"] else "",
                "createdAt": e["created_at"],
            } for e in conn.execute("SELECT * FROM workroom_evidence WHERE deal_id = ? ORDER BY created_at DESC", (did,)).fetchall()]
            revs = [{
                "version": rv["version"], "authorId": rv["author_id"], "changeNote": rv["change_note"],
                "snapshot": json.loads(rv["snapshot_json"] or "{}"), "createdAt": rv["created_at"],
            } for rv in conn.execute("SELECT * FROM workroom_deal_revisions WHERE deal_id = ? ORDER BY version DESC", (did,)).fetchall()]
            tl = [{
                "id": t["id"], "actorId": t["actor_id"], "eventType": t["event_type"],
                "summary": t["summary"], "createdAt": t["created_at"],
            } for t in conn.execute("SELECT * FROM workroom_timeline WHERE deal_id = ? ORDER BY created_at DESC", (did,)).fetchall()]
            handler._send_json(200, {"ok": True, "deal": _deal_to_dict(conn, r), "quotations": quotes, "tasks": tasks, "evidence": ev, "revisions": revs, "timeline": tl})
            return True

        m = re.fullmatch(r"/api/workroom/evidence/([^/]+)/file", p)
        if m:
            e = conn.execute("SELECT * FROM workroom_evidence WHERE id = ?", (m.group(1),)).fetchone()
            if not e or not e["stored_path"]:
                handler._send_json(404, {"ok": False, "error": "Evidence file not found."})
                return True
            d = conn.execute("SELECT client_id, provider_id FROM workroom_deals WHERE id = ?", (e["deal_id"],)).fetchone()
            if not e["is_public_history"] and (not d or (uid not in (d["client_id"], d["provider_id"]) and not _is_admin_user(me))):
                handler._send_json(403, {"ok": False, "error": "Access denied."})
                return True
            _serve_file(handler, attach_dir, e["stored_path"], e["file_name"], e["mime_type"])
            return True

    return False


def handle_post(handler, parsed, body, conn, me, hub, attach_dir: Path) -> bool:
    p = parsed.path
    if not p.startswith(("/api/workroom/", "/api/challenges", "/api/problems", "/api/certificates/", "/api/signature/")):
        return False

    if not me:
        handler._send_json(401, {"ok": False, "error": "Authentication required."})
        return True
    uid = me["id"]
    ts = _now_ms()

    # ---------- WORKROOM ----------
    if p == "/api/workroom/deals":
        title = str(body.get("title") or "").strip()
        client_id = str(body.get("clientId") or uid).strip()
        provider_id = str(body.get("providerId") or "").strip()
        if not title or len(title) < 3:
            handler._send_json(400, {"ok": False, "error": "Work title must be at least 3 characters."})
            return True
        if not provider_id or client_id == provider_id or uid not in (client_id, provider_id):
            handler._send_json(400, {"ok": False, "error": "Choose a valid client and service provider."})
            return True
        did = "wd_" + uuid.uuid4().hex[:14]
        skills = body.get("requiredSkills") if isinstance(body.get("requiredSkills"), list) else []
        budget = float(body["budgetAmount"]) if body.get("budgetAmount") not in (None, "") else None
        c_acc_v = 1 if uid == client_id else 0
        p_acc_v = 1 if uid == provider_id else 0
        conn.execute(
            """
            INSERT INTO workroom_deals (
                id, conversation_id, problem_id, client_id, provider_id, title, description, category,
                required_skills_json, location, work_type, start_date, due_date, budget_amount, currency,
                payment_terms, materials_required, conditions, status, version,
                client_accepted_version, provider_accepted_version, client_accepted_at, provider_accepted_at,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_acceptance', 1, ?, ?, ?, ?, ?, ?)
            """,
            (
                did, str(body.get("conversationId") or ""), str(body.get("problemId") or ""),
                client_id, provider_id, title, str(body.get("description") or "").strip(),
                str(body.get("category") or "Other Local Skills"), json.dumps(skills),
                str(body.get("location") or "").strip(), str(body.get("workType") or "on_site"),
                str(body.get("startDate") or ""), str(body.get("dueDate") or ""), budget,
                str(body.get("currency") or "MWK"),
                str(body.get("paymentTerms") or "Direct arrangement between client and provider (no in-app escrow)."),
                str(body.get("materialsRequired") or ""), str(body.get("conditions") or ""),
                c_acc_v, p_acc_v, ts if c_acc_v else 0, ts if p_acc_v else 0, ts, ts,
            ),
        )
        conn.execute(
            "INSERT INTO workroom_deal_revisions (id, deal_id, version, author_id, snapshot_json, change_note, created_at) VALUES (?, ?, 1, ?, ?, 'Initial proposal', ?)",
            ("wrv_" + uuid.uuid4().hex[:12], did, uid, json.dumps({"title": title, "description": body.get("description", ""), "budgetAmount": budget, "currency": body.get("currency", "MWK")}), ts),
        )
        _add_timeline(conn, did, uid, "created", f"{me['name']} created work deal proposal \"{title}\".")
        other = provider_id if uid == client_id else client_id
        _add_notif(conn, hub, other, uid, "workroom", "New Work Deal", f"sent you a work deal proposal: \"{title}\".", "workroom", did)
        row = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        conn.commit()
        if hub:
            hub.publish([client_id, provider_id], "workroom.updated", {"dealId": did, "action": "created"})
        handler._send_json(201, {"ok": True, "deal": _deal_to_dict(conn, row)})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/revise", p)
    if m:
        did = m.group(1)
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        new_v = r["version"] + 1
        title = str(body.get("title") or r["title"]).strip()
        desc = str(body.get("description") if body.get("description") is not None else r["description"]).strip()
        budget = float(body["budgetAmount"]) if body.get("budgetAmount") not in (None, "") else r["budget_amount"]
        due = str(body.get("dueDate") if body.get("dueDate") is not None else r["due_date"])
        c_v = new_v if uid == r["client_id"] else 0
        p_v = new_v if uid == r["provider_id"] else 0
        conn.execute(
            """
            UPDATE workroom_deals SET title=?, description=?, budget_amount=?, due_date=?, status='awaiting_acceptance',
                version=?, client_accepted_version=?, provider_accepted_version=?,
                client_accepted_at=?, provider_accepted_at=?, updated_at=?
            WHERE id=?
            """,
            (title, desc, budget, due, new_v, c_v, p_v, ts if c_v else 0, ts if p_v else 0, ts, did),
        )
        conn.execute(
            "INSERT INTO workroom_deal_revisions (id, deal_id, version, author_id, snapshot_json, change_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            ("wrv_" + uuid.uuid4().hex[:12], did, new_v, uid, json.dumps({"title": title, "description": desc, "budgetAmount": budget, "dueDate": due}), str(body.get("changeNote") or "Terms revised"), ts),
        )
        _add_timeline(conn, did, uid, "revised", f"{me['name']} proposed revision v{new_v}.")
        other = r["provider_id"] if uid == r["client_id"] else r["client_id"]
        _add_notif(conn, hub, other, uid, "workroom", "Deal Revised", f"revised work deal \"{title}\" (v{new_v}).", "workroom", did)
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "action": "revised"})
        handler._send_json(200, {"ok": True, "version": new_v})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/respond", p)
    if m:
        did = m.group(1)
        action = str(body.get("action") or "accept").strip()
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        other = r["provider_id"] if uid == r["client_id"] else r["client_id"]
        if action == "accept":
            c_v = r["version"] if uid == r["client_id"] else r["client_accepted_version"]
            p_v = r["version"] if uid == r["provider_id"] else r["provider_accepted_version"]
            c_at = ts if uid == r["client_id"] else r["client_accepted_at"]
            p_at = ts if uid == r["provider_id"] else r["provider_accepted_at"]
            both = (c_v == r["version"] and p_v == r["version"])
            new_st = "agreed" if both else "awaiting_acceptance"
            conn.execute(
                "UPDATE workroom_deals SET client_accepted_version=?, provider_accepted_version=?, client_accepted_at=?, provider_accepted_at=?, status=?, updated_at=? WHERE id=?",
                (c_v, p_v, c_at, p_at, new_st, ts, did),
            )
            _add_timeline(conn, did, uid, "accepted", f"{me['name']} accepted v{r['version']}." + (" Both parties agreed!" if both else ""))
            _add_notif(conn, hub, other, uid, "workroom", "Deal Agreed" if both else "Deal Accepted", f"{'finalized agreement' if both else 'accepted terms'} on \"{r['title']}\".", "workroom", did)
        elif action == "reject":
            conn.execute("UPDATE workroom_deals SET status='cancelled', updated_at=? WHERE id=?", (ts, did))
            _add_timeline(conn, did, uid, "rejected", f"{me['name']} rejected the deal proposal.")
            _add_notif(conn, hub, other, uid, "workroom", "Deal Declined", f"declined \"{r['title']}\".", "workroom", did)
        else:
            note = str(body.get("note") or "Requested changes")
            conn.execute("UPDATE workroom_deals SET status='revision_requested', updated_at=? WHERE id=?", (ts, did))
            _add_timeline(conn, did, uid, "changes_requested", f"{me['name']} requested changes: {note}")
            _add_notif(conn, hub, other, uid, "workroom", "Changes Requested", f"requested changes on \"{r['title']}\".", "workroom", did)
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "action": action})
        handler._send_json(200, {"ok": True})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/status", p)
    if m:
        did = m.group(1)
        new_st = str(body.get("status") or "").strip()
        if new_st not in WORKROOM_STATUSES:
            handler._send_json(400, {"ok": False, "error": "Invalid status."})
            return True
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        # Completion MUST be confirmed by the client — provider cannot self-confirm!
        if new_st == "completed":
            if uid != r["client_id"]:
                handler._send_json(403, {"ok": False, "error": "Only the client can confirm job completion."})
                return True
            if r["status"] not in ("submitted_for_review", "in_progress"):
                handler._send_json(400, {"ok": False, "error": "Work must be submitted for review or in progress first."})
                return True
            conn.execute("UPDATE workroom_deals SET status='completed', completed_at=?, confirmed_by=?, updated_at=? WHERE id=?", (ts, uid, ts, did))
        elif new_st == "submitted_for_review":
            if uid != r["provider_id"]:
                handler._send_json(403, {"ok": False, "error": "Only the service provider can submit work for review."})
                return True
            conn.execute("UPDATE workroom_deals SET status='submitted_for_review', submitted_at=?, completion_notes=?, updated_at=? WHERE id=?", (ts, str(body.get("completionNotes") or ""), ts, did))
        else:
            conn.execute("UPDATE workroom_deals SET status=?, updated_at=? WHERE id=?", (new_st, ts, did))
        _add_timeline(conn, did, uid, "status", f"{me['name']} updated status to {new_st.replace('_', ' ')}.")
        other = r["provider_id"] if uid == r["client_id"] else r["client_id"]
        _add_notif(conn, hub, other, uid, "workroom", "Workroom Update", f"marked \"{r['title']}\" as {new_st.replace('_', ' ')}.", "workroom", did)
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "status": new_st})
        handler._send_json(200, {"ok": True, "status": new_st})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/(archive|publish-history)", p)
    if m:
        did, op = m.group(1), m.group(2)
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        if op == "archive":
            val = 1 if body.get("archived", True) else 0
            col = "archived_by_client" if uid == r["client_id"] else "archived_by_provider"
            conn.execute(f"UPDATE workroom_deals SET {col}=?, updated_at=? WHERE id=?", (val, ts, did))
        else:
            if r["status"] != "completed" or not r["confirmed_by"]:
                handler._send_json(400, {"ok": False, "error": "Only confirmed completed engagements can be published."})
                return True
            val = 1 if body.get("publish", True) else 0
            col = "published_by_client" if uid == r["client_id"] else "published_by_provider"
            conn.execute(f"UPDATE workroom_deals SET {col}=?, updated_at=? WHERE id=?", (val, ts, did))
        conn.commit()
        handler._send_json(200, {"ok": True})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/quotations", p)
    if m:
        did = m.group(1)
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid != r["provider_id"]:
            handler._send_json(403, {"ok": False, "error": "Only the service provider can issue quotations."})
            return True
        labour = float(body.get("labourCost") or 0)
        materials = float(body.get("materialsCost") or 0)
        extra = float(body.get("additionalCost") or 0)
        total = max(0.0, labour + materials + extra)
        # Supersede previous non-accepted quotes without touching accepted history
        conn.execute("UPDATE workroom_quotations SET status='superseded' WHERE deal_id=? AND status IN ('sent','changes_requested')", (did,))
        prev_v = conn.execute("SELECT COALESCE(MAX(version),0) FROM workroom_quotations WHERE deal_id=?", (did,)).fetchone()[0]
        qid = "qt_" + uuid.uuid4().hex[:12]
        qnum = _next_quote_number(conn)
        conn.execute(
            """
            INSERT INTO workroom_quotations (
                id, deal_id, quote_number, version, provider_id, client_id, description,
                labour_cost, materials_cost, additional_cost, total_amount, currency,
                estimated_duration, valid_until, terms, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?)
            """,
            (
                qid, did, qnum, prev_v + 1, uid, r["client_id"], str(body.get("description") or r["title"]),
                labour, materials, extra, total, str(body.get("currency") or "MWK"),
                str(body.get("estimatedDuration") or ""), str(body.get("validUntil") or ""),
                str(body.get("terms") or ""), ts,
            ),
        )
        _add_timeline(conn, did, uid, "quotation", f"{me['name']} sent quotation {qnum} ({body.get('currency') or 'MWK'} {total:,.0f}).")
        _add_notif(conn, hub, r["client_id"], uid, "workroom", "New Quotation", f"sent you quotation {qnum} for \"{r['title']}\".", "workroom", did)
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "action": "quotation"})
        handler._send_json(201, {"ok": True, "quotation": _quote_to_dict(conn.execute("SELECT * FROM workroom_quotations WHERE id=?", (qid,)).fetchone())})
        return True

    m = re.fullmatch(r"/api/workroom/quotations/([^/]+)/respond", p)
    if m:
        qid = m.group(1)
        action = str(body.get("action") or "accepted").strip()
        q = conn.execute("SELECT * FROM workroom_quotations WHERE id = ?", (qid,)).fetchone()
        if not q or uid != q["client_id"]:
            handler._send_json(403, {"ok": False, "error": "Only the client can respond to a quotation."})
            return True
        if q["status"] == "accepted":
            handler._send_json(400, {"ok": False, "error": "An accepted quotation cannot be modified."})
            return True
        st = "accepted" if action == "accept" else "rejected" if action == "reject" else "changes_requested"
        note = str(body.get("note") or "")
        conn.execute("UPDATE workroom_quotations SET status=?, client_note=?, accepted_at=? WHERE id=?", (st, note, ts if st == "accepted" else 0, qid))
        if st == "accepted":
            conn.execute("UPDATE workroom_deals SET budget_amount=?, currency=?, status='agreed', client_accepted_version=version, provider_accepted_version=version, client_accepted_at=?, provider_accepted_at=?, updated_at=? WHERE id=?", (q["total_amount"], q["currency"], ts, ts, ts, q["deal_id"]))
        _add_timeline(conn, q["deal_id"], uid, "quotation_" + st, f"{me['name']} marked quotation {q['quote_number']} as {st.replace('_', ' ')}.")
        _add_notif(conn, hub, q["provider_id"], uid, "workroom", "Quotation Response", f"marked {q['quote_number']} as {st.replace('_', ' ')}.", "workroom", q["deal_id"])
        conn.commit()
        if hub:
            hub.publish([q["client_id"], q["provider_id"]], "workroom.updated", {"dealId": q["deal_id"], "action": "quotation_" + st})
        handler._send_json(200, {"ok": True, "status": st})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/tasks", p)
    if m:
        did = m.group(1)
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        title = str(body.get("title") or "").strip()
        if len(title) < 2:
            handler._send_json(400, {"ok": False, "error": "Task title required."})
            return True
        tid = "wt_" + uuid.uuid4().hex[:12]
        conn.execute(
            "INSERT INTO workroom_tasks (id, deal_id, title, description, assigned_to, due_date, status, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'todo', ?, ?, ?)",
            (tid, did, title, str(body.get("description") or ""), str(body.get("assignedTo") or r["provider_id"]), str(body.get("dueDate") or ""), uid, ts, ts),
        )
        _add_timeline(conn, did, uid, "task_added", f"{me['name']} added task \"{title}\".")
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "action": "task"})
        handler._send_json(201, {"ok": True, "taskId": tid})
        return True

    m = re.fullmatch(r"/api/workroom/tasks/([^/]+)/update", p)
    if m:
        tid = m.group(1)
        t = conn.execute("SELECT * FROM workroom_tasks WHERE id = ?", (tid,)).fetchone()
        if not t:
            handler._send_json(404, {"ok": False, "error": "Task not found."})
            return True
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (t["deal_id"],)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        st = str(body.get("status") or t["status"])
        if st not in ("todo", "in_progress", "done"):
            st = t["status"]
        conn.execute("UPDATE workroom_tasks SET status=?, completion_notes=?, updated_at=? WHERE id=?", (st, str(body.get("completionNotes") or t["completion_notes"]), ts, tid))
        _add_timeline(conn, t["deal_id"], uid, "task_updated", f"{me['name']} marked task \"{t['title']}\" as {st.replace('_', ' ')}.")
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": t["deal_id"], "action": "task"})
        handler._send_json(200, {"ok": True})
        return True

    m = re.fullmatch(r"/api/workroom/deals/([^/]+)/evidence", p)
    if m:
        did = m.group(1)
        r = conn.execute("SELECT * FROM workroom_deals WHERE id = ?", (did,)).fetchone()
        if not r or uid not in (r["client_id"], r["provider_id"]):
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        stage = str(body.get("stage") or "progress")
        if stage not in ("before", "progress", "after", "document", "completion"):
            stage = "progress"
        stored, fname, mime, sz, err = _save_file(attach_dir, "ev", body.get("fileName", ""), body.get("mimeType", ""), body.get("dataBase64", ""))
        if err:
            handler._send_json(400, {"ok": False, "error": err})
            return True
        eid = "ev_" + uuid.uuid4().hex[:12]
        conn.execute(
            "INSERT INTO workroom_evidence (id, deal_id, uploaded_by, stage, note, stored_path, file_name, mime_type, size_bytes, is_public_history, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (eid, did, uid, stage, str(body.get("note") or ""), stored, fname, mime, sz, 1 if body.get("isPublicHistory") else 0, ts),
        )
        _add_timeline(conn, did, uid, "evidence", f"{me['name']} uploaded {stage} evidence.")
        other = r["provider_id"] if uid == r["client_id"] else r["client_id"]
        _add_notif(conn, hub, other, uid, "workroom", "New Evidence", f"uploaded {stage} evidence for \"{r['title']}\".", "workroom", did)
        conn.commit()
        if hub:
            hub.publish([r["client_id"], r["provider_id"]], "workroom.updated", {"dealId": did, "action": "evidence"})
        handler._send_json(201, {"ok": True, "evidenceId": eid})
        return True

    # ---------- LUSOCHALLENGES ----------
    if p == "/api/challenges":
        title = str(body.get("title") or "").strip()
        if len(title) < 4:
            handler._send_json(400, {"ok": False, "error": "Challenge title must be at least 4 characters."})
            return True
        criteria = body.get("criteria") if isinstance(body.get("criteria"), list) and body.get("criteria") else [
            {"name": "Creativity", "weight": 25},
            {"name": "Technical quality", "weight": 30},
            {"name": "Relevance", "weight": 25},
            {"name": "Presentation", "weight": 20},
        ]
        total_w = sum(float(c.get("weight") or 0) for c in criteria)
        if abs(total_w - 100) > 0.01:
            handler._send_json(400, {"ok": False, "error": f"Assessment criteria weights must total 100% (currently {total_w}%)."})
            return True
        cid = "ch_" + uuid.uuid4().hex[:12]
        skills = body.get("requiredSkills") if isinstance(body.get("requiredSkills"), list) else []
        deadline = int(body.get("deadlineAt") or 0)
        conn.execute(
            """
            INSERT INTO challenges (
                id, organiser_id, title, category, difficulty, cover_url, description, objective,
                required_skills_json, instructions, requirements, accepted_types, rules,
                judging_method, criteria_json, reward_summary, sponsor_name, sponsor_verified,
                is_featured, status, starts_at, deadline_at, allow_late, results_published, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 0, 0, ?)
            """,
            (
                cid, uid, title, str(body.get("category") or "Other Skills"),
                str(body.get("difficulty") or "Intermediate"), str(body.get("coverUrl") or ""),
                str(body.get("description") or ""), str(body.get("objective") or ""),
                json.dumps(skills), str(body.get("instructions") or ""), str(body.get("requirements") or ""),
                str(body.get("acceptedTypes") or "Images, PDF, Documents, Video, Project link"),
                str(body.get("rules") or ""), str(body.get("judgingMethod") or "professional"),
                json.dumps(criteria), str(body.get("rewardSummary") or ""), str(body.get("sponsorName") or ""),
                1 if body.get("isFeatured") else 0, str(body.get("status") or "active"),
                ts, deadline, ts,
            ),
        )
        conn.commit()
        if hub:
            hub.broadcast_all("challenge.updated", {"challengeId": cid, "action": "created"})
        handler._send_json(201, {"ok": True, "challenge": _challenge_to_dict(conn, conn.execute("SELECT * FROM challenges WHERE id=?", (cid,)).fetchone(), uid)})
        return True

    m = re.fullmatch(r"/api/challenges/([^/]+)/submit", p)
    if m:
        cid = m.group(1)
        ch = conn.execute("SELECT * FROM challenges WHERE id = ?", (cid,)).fetchone()
        if not ch:
            handler._send_json(404, {"ok": False, "error": "Challenge not found."})
            return True
        if ch["deadline_at"] and ts > ch["deadline_at"] and not ch["allow_late"]:
            handler._send_json(400, {"ok": False, "error": "This challenge deadline has passed."})
            return True
        title = str(body.get("title") or "").strip()
        if len(title) < 3:
            handler._send_json(400, {"ok": False, "error": "Submission title required."})
            return True
        stored, fname, mime, sz, err = _save_file(attach_dir, "chsub", body.get("fileName", ""), body.get("mimeType", ""), body.get("dataBase64", ""))
        if err:
            handler._send_json(400, {"ok": False, "error": err})
            return True
        skills = body.get("skillsUsed") if isinstance(body.get("skillsUsed"), list) else []
        existing = conn.execute("SELECT * FROM challenge_submissions WHERE challenge_id=? AND user_id=?", (cid, uid)).fetchone()
        if existing:
            sid = existing["id"]
            conn.execute(
                """
                UPDATE challenge_submissions SET title=?, description=?, skills_used_json=?, tools_used=?, project_url=?,
                    stored_path=CASE WHEN ?<>'' THEN ? ELSE stored_path END,
                    file_name=CASE WHEN ?<>'' THEN ? ELSE file_name END,
                    mime_type=CASE WHEN ?<>'' THEN ? ELSE mime_type END,
                    size_bytes=CASE WHEN ?>0 THEN ? ELSE size_bytes END,
                    updated_at=?
                WHERE id=?
                """,
                (title, str(body.get("description") or ""), json.dumps(skills), str(body.get("toolsUsed") or ""), str(body.get("projectUrl") or ""),
                 stored, stored, fname, fname, mime, mime, sz, sz, ts, sid),
            )
        else:
            sid = "cs_" + uuid.uuid4().hex[:12]
            conn.execute(
                """
                INSERT INTO challenge_submissions (
                    id, challenge_id, user_id, title, description, skills_used_json, tools_used,
                    project_url, stored_path, file_name, mime_type, size_bytes, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
                """,
                (sid, cid, uid, title, str(body.get("description") or ""), json.dumps(skills),
                 str(body.get("toolsUsed") or ""), str(body.get("projectUrl") or ""),
                 stored, fname, mime, sz, ts, ts),
            )
            _add_notif(conn, hub, ch["organiser_id"], uid, "challenge", "New Submission", f"submitted \"{title}\" to \"{ch['title']}\".", "challenge", cid)
        conn.commit()
        handler._send_json(201, {"ok": True, "submissionId": sid})
        return True

    m = re.fullmatch(r"/api/challenges/([^/]+)/assess", p)
    if m:
        cid = m.group(1)
        ch = conn.execute("SELECT * FROM challenges WHERE id = ?", (cid,)).fetchone()
        sub = conn.execute("SELECT * FROM challenge_submissions WHERE id = ? AND challenge_id = ?", (str(body.get("submissionId") or ""), cid)).fetchone()
        if not ch or not sub:
            handler._send_json(404, {"ok": False, "error": "Submission not found."})
            return True
        if sub["user_id"] == uid:
            handler._send_json(403, {"ok": False, "error": "Judges cannot score their own submission."})
            return True
        is_judge = bool(conn.execute("SELECT 1 FROM challenge_judges WHERE challenge_id=? AND judge_id=?", (cid, uid)).fetchone())
        if not (is_judge or ch["organiser_id"] == uid or _is_admin_user(me)):
            handler._send_json(403, {"ok": False, "error": "You are not assigned to judge this challenge."})
            return True
        criteria = json.loads(ch["criteria_json"] or "[]")
        scores = body.get("scores") if isinstance(body.get("scores"), dict) else {}
        weighted = 0.0
        for c in criteria:
            val = max(0.0, min(100.0, float(scores.get(c["name"]) or 0)))
            weighted += val * (float(c["weight"]) / 100.0)
        weighted = round(weighted, 2)
        conn.execute(
            """
            INSERT INTO challenge_assessments (id, challenge_id, submission_id, judge_id, scores_json, weighted_total, feedback, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(submission_id, judge_id) DO UPDATE SET scores_json=excluded.scores_json, weighted_total=excluded.weighted_total, feedback=excluded.feedback, created_at=excluded.created_at
            """,
            ("ca_" + uuid.uuid4().hex[:12], cid, sub["id"], uid, json.dumps(scores), weighted, str(body.get("feedback") or ""), ts),
        )
        avg = conn.execute("SELECT AVG(weighted_total) FROM challenge_assessments WHERE submission_id=?", (sub["id"],)).fetchone()[0]
        conn.execute("UPDATE challenge_submissions SET total_score=?, status='scored', updated_at=? WHERE id=?", (round(float(avg or 0), 2), ts, sub["id"]))
        conn.commit()
        handler._send_json(200, {"ok": True, "weightedTotal": weighted, "averageScore": round(float(avg or 0), 2)})
        return True

    m = re.fullmatch(r"/api/challenges/([^/]+)/publish", p)
    if m:
        cid = m.group(1)
        ch = conn.execute("SELECT * FROM challenges WHERE id = ?", (cid,)).fetchone()
        if not ch or (ch["organiser_id"] != uid and not _is_admin_user(me)):
            handler._send_json(403, {"ok": False, "error": "Only the challenge organiser can publish results."})
            return True
        conn.execute("UPDATE challenges SET results_published=1, status='completed' WHERE id=?", (cid,))
        subs = conn.execute("SELECT * FROM challenge_submissions WHERE challenge_id=? ORDER BY COALESCE(total_score, -1) DESC", (cid,)).fetchall()
        issued = 0
        for idx, s in enumerate(subs):
            exists = conn.execute("SELECT 1 FROM challenge_certificates WHERE challenge_id=? AND recipient_id=?", (cid, s["user_id"])).fetchone()
            if not exists:
                ub = _user_brief(conn, s["user_id"])
                ach = "1st Place Winner" if idx == 0 and s["total_score"] is not None else "Top Finalist" if idx < 3 and s["total_score"] is not None else "Challenge Participant"
                conn.execute(
                    """
                    INSERT INTO challenge_certificates (id, certificate_code, challenge_id, submission_id, recipient_id, recipient_name, challenge_title, achievement, awarded_by, issued_at, is_public_on_profile)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
                    """,
                    ("cert_" + uuid.uuid4().hex[:12], _next_cert_code(), cid, s["id"], s["user_id"], ub["name"], ch["title"], ach, ch["sponsor_name"] or "LusoLanga", ts),
                )
                _add_notif(conn, hub, s["user_id"], uid, "challenge", "Challenge Results", f"published results for \"{ch['title']}\". Your certificate is ready!", "challenge", cid)
                issued += 1
        conn.commit()
        if hub:
            hub.broadcast_all("challenge.updated", {"challengeId": cid, "action": "published"})
        handler._send_json(200, {"ok": True, "certificatesIssued": issued})
        return True

    m = re.fullmatch(r"/api/certificates/([^/]+)/profile", p)
    if m:
        cert = conn.execute("SELECT * FROM challenge_certificates WHERE id = ? OR certificate_code = ?", (m.group(1), m.group(1))).fetchone()
        if not cert or cert["recipient_id"] != uid:
            handler._send_json(403, {"ok": False, "error": "Access denied."})
            return True
        val = 1 if body.get("showOnProfile", True) else 0
        conn.execute("UPDATE challenge_certificates SET is_public_on_profile=? WHERE id=?", (val, cert["id"]))
        conn.commit()
        handler._send_json(200, {"ok": True, "isPublicOnProfile": bool(val)})
        return True

    # ---------- PROBLEM-TO-SOLUTION ----------
    if p == "/api/problems":
        title = str(body.get("title") or "").strip()
        if len(title) < 4:
            handler._send_json(400, {"ok": False, "error": "Problem title must be at least 4 characters."})
            return True
        stored, fname, mime, sz, err = _save_file(attach_dir, "prob", body.get("fileName", ""), body.get("mimeType", ""), body.get("dataBase64", ""))
        if err:
            handler._send_json(400, {"ok": False, "error": err})
            return True
        pid = "pr_" + uuid.uuid4().hex[:12]
        skills = body.get("requiredSkills") if isinstance(body.get("requiredSkills"), list) else []
        bmin = float(body["budgetMin"]) if body.get("budgetMin") not in (None, "") else None
        bmax = float(body["budgetMax"]) if body.get("budgetMax") not in (None, "") else None
        st = "draft" if body.get("status") == "draft" else "open"
        conn.execute(
            """
            INSERT INTO problem_requests (
                id, owner_id, title, description, category, required_skills_json, location, exact_address,
                show_contact_public, preferred_contact, work_mode, budget_min, budget_max, currency,
                preferred_date, urgency, photo_path, photo_name, photo_mime, notes, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                pid, uid, title, str(body.get("description") or ""), str(body.get("category") or "Other Local Skills"),
                json.dumps(skills), str(body.get("location") or "Malawi"), str(body.get("exactAddress") or ""),
                1 if body.get("showContactPublic") else 0, str(body.get("preferredContact") or "LusoLanga Messages"),
                str(body.get("workMode") or "on_site"), bmin, bmax, str(body.get("currency") or "MWK"),
                str(body.get("preferredDate") or ""), str(body.get("urgency") or "normal"),
                stored, fname, mime, str(body.get("notes") or ""), st, ts, ts,
            ),
        )
        conn.commit()
        if st == "open" and hub:
            hub.broadcast_all("problem.updated", {"problemId": pid, "action": "created"})
        handler._send_json(201, {"ok": True, "problem": _problem_to_dict(conn, conn.execute("SELECT * FROM problem_requests WHERE id=?", (pid,)).fetchone(), uid)})
        return True

    m = re.fullmatch(r"/api/problems/([^/]+)/status", p)
    if m:
        pid = m.group(1)
        r = conn.execute("SELECT * FROM problem_requests WHERE id = ?", (pid,)).fetchone()
        if not r or r["owner_id"] != uid:
            handler._send_json(403, {"ok": False, "error": "Only the request owner can update status."})
            return True
        st = str(body.get("status") or "").strip()
        if st not in PROBLEM_STATUSES:
            handler._send_json(400, {"ok": False, "error": "Invalid problem status."})
            return True
        conn.execute("UPDATE problem_requests SET status=?, updated_at=? WHERE id=?", (st, ts, pid))
        conn.commit()
        if hub:
            hub.broadcast_all("problem.updated", {"problemId": pid, "status": st})
        handler._send_json(200, {"ok": True, "status": st})
        return True

    m = re.fullmatch(r"/api/problems/([^/]+)/responses", p)
    if m:
        pid = m.group(1)
        r = conn.execute("SELECT * FROM problem_requests WHERE id = ?", (pid,)).fetchone()
        if not r or r["status"] in ("draft", "cancelled", "closed", "completed"):
            handler._send_json(400, {"ok": False, "error": "This problem is not accepting responses."})
            return True
        if r["owner_id"] == uid:
            handler._send_json(403, {"ok": False, "error": "You cannot respond to your own problem."})
            return True
        sol = str(body.get("solution") or "").strip()
        if len(sol) < 5:
            handler._send_json(400, {"ok": False, "error": "Describe your proposed solution."})
            return True
        price = float(body["proposedPrice"]) if body.get("proposedPrice") not in (None, "") else None
        existing = conn.execute("SELECT id FROM problem_responses WHERE problem_id=? AND provider_id=?", (pid, uid)).fetchone()
        if existing:
            rid = existing["id"]
            conn.execute(
                "UPDATE problem_responses SET solution=?, proposed_price=?, estimated_duration=?, availability=?, requires_inspection=?, portfolio_note=?, updated_at=? WHERE id=?",
                (sol, price, str(body.get("estimatedDuration") or ""), str(body.get("availability") or ""), 1 if body.get("requiresInspection") else 0, str(body.get("portfolioNote") or ""), ts, rid),
            )
        else:
            rid = "resp_" + uuid.uuid4().hex[:12]
            conn.execute(
                """
                INSERT INTO problem_responses (id, problem_id, provider_id, solution, proposed_price, currency, estimated_duration, availability, requires_inspection, portfolio_note, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
                """,
                (rid, pid, uid, sol, price, str(body.get("currency") or r["currency"] or "MWK"),
                 str(body.get("estimatedDuration") or ""), str(body.get("availability") or ""),
                 1 if body.get("requiresInspection") else 0, str(body.get("portfolioNote") or ""), ts, ts),
            )
        if r["status"] == "open":
            conn.execute("UPDATE problem_requests SET status='receiving_responses', updated_at=? WHERE id=?", (ts, pid))
        _add_notif(conn, hub, r["owner_id"], uid, "problem", "New Solution Proposal", f"responded to your problem \"{r['title']}\".", "problem", pid)
        conn.commit()
        if hub:
            hub.publish([r["owner_id"], uid], "problem.updated", {"problemId": pid, "action": "response"})
        handler._send_json(201, {"ok": True, "responseId": rid})
        return True

    m = re.fullmatch(r"/api/problems/([^/]+)/select", p)
    if m:
        pid = m.group(1)
        r = conn.execute("SELECT * FROM problem_requests WHERE id = ?", (pid,)).fetchone()
        if not r or r["owner_id"] != uid:
            handler._send_json(403, {"ok": False, "error": "Only the request owner can select a provider."})
            return True
        rid = str(body.get("responseId") or "").strip()
        resp = conn.execute("SELECT * FROM problem_responses WHERE id=? AND problem_id=?", (rid, pid)).fetchone()
        if not resp:
            handler._send_json(404, {"ok": False, "error": "Response not found."})
            return True
        conn.execute("UPDATE problem_responses SET status='declined' WHERE problem_id=? AND id<>?", (pid, rid))
        conn.execute("UPDATE problem_responses SET status='selected' WHERE id=?", (rid,))
        deal_id = r["workroom_deal_id"] or ""
        if body.get("createWorkroom", True) and not deal_id:
            deal_id = "wd_" + uuid.uuid4().hex[:14]
            skills = r["required_skills_json"] or "[]"
            conn.execute(
                """
                INSERT INTO workroom_deals (
                    id, problem_id, client_id, provider_id, title, description, category, required_skills_json,
                    location, work_type, budget_amount, currency, status, version,
                    client_accepted_version, provider_accepted_version, client_accepted_at, provider_accepted_at,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_acceptance', 1, 1, 0, ?, 0, ?, ?)
                """,
                (deal_id, pid, uid, resp["provider_id"], r["title"], r["description"] + "\n\nSelected solution: " + resp["solution"],
                 r["category"], skills, r["location"], r["work_mode"], resp["proposed_price"], resp["currency"] or "MWK", ts, ts, ts),
            )
            _add_timeline(conn, deal_id, uid, "from_problem", f"Created from Problem-to-Solution request \"{r['title']}\".")
        conn.execute(
            "UPDATE problem_requests SET status='provider_selected', selected_response_id=?, selected_provider_id=?, workroom_deal_id=?, updated_at=? WHERE id=?",
            (rid, resp["provider_id"], deal_id, ts, pid),
        )
        _add_notif(conn, hub, resp["provider_id"], uid, "problem", "Provider Selected!", f"selected your proposal for \"{r['title']}\".", "workroom" if deal_id else "problem", deal_id or pid)
        conn.commit()
        if hub:
            hub.publish([uid, resp["provider_id"]], "problem.updated", {"problemId": pid, "status": "provider_selected", "dealId": deal_id})
            if deal_id:
                hub.publish([uid, resp["provider_id"]], "workroom.updated", {"dealId": deal_id, "action": "created"})
        handler._send_json(200, {"ok": True, "workroomDealId": deal_id})
        return True

    if p == "/api/signature/notifications/read":
        conn.execute("UPDATE signature_notifications SET is_read=1 WHERE user_id=?", (uid,))
        conn.commit()
        handler._send_json(200, {"ok": True})
        return True

    return False
