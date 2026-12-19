import asyncio
import json
import re
import time
import uuid
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from . import auth
from .config import ANNOTATED_DIR, API_PORT, CORS_ORIGINS, UPLOADS_DIR
from .db import db, init_db
from .engine import forensics, golden, ml, scorer, scraper

METRICS: dict = {}
VERDICT_TEXT = {"High": "High Risk — Dark Patterns Detected", "Moderate": "Moderate — Mild Sales Pressure",
                "Low": "Genuine / Low Risk"}


@asynccontextmanager
async def lifespan(app):
    init_db()
    m = ml.train()
    g = golden.evaluate()
    t0 = time.perf_counter()
    for _ in range(20):
        ml.classify("Hurry! Only 2 left in stock")
    METRICS.update(train=m, golden=g, avg_ms=round((time.perf_counter() - t0) / 20 * 1000, 1))
    with db() as c:
        c.execute("INSERT INTO model_metrics(model_name,precision,recall,f1,dataset_version) VALUES(?,?,?,?,?)",
                  (m["model_name"], m["precision"], m["recall"], m["f1"], m["dataset_version"]))
    yield
    await scraper.shutdown()


app = FastAPI(title="Dark Pattern Detector API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_origin_regex=r"(chrome|moz)-extension://.*",
                   allow_methods=["*"], allow_headers=["*"])


class Creds(BaseModel):
    email: str
    password: str
    full_name: str | None = None


class DomIn(BaseModel):
    url: str = ""
    source_type: str = "dom"
    snippets: list[str] | None = None
    reload_second_snippets: list[str] | None = None
    dom: dict | None = None
    save: bool = True


class UrlIn(BaseModel):
    url: str
    reload_diff: bool = True


class WatchIn(BaseModel):
    url: str
    last_stock_text: str | None = None
    last_price: float | None = None


# ---------- report shaping (the shape the web UI expects) ----------
def _iso(ts):
    return (ts.replace(" ", "T") + "Z") if ts and "T" not in ts else ts


def _bbox(raw):
    pts = json.loads(raw) if isinstance(raw, str) and raw else raw
    if not pts:
        return None
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return {"x1": min(xs), "y1": min(ys), "x2": max(xs), "y2": max(ys)}


def _diff_out(d):
    if not d:
        return None
    t, s = d.get("timers", []), d.get("stock", [])
    return {
        "timers_load_1": [x["first"] for x in t], "timers_load_2": [x["second"] for x in t],
        "stocks_load_1": [x["first"] for x in s], "stocks_load_2": [x["second"] for x in s],
        "timer_reset_detected": bool(d.get("reset")), "stock_randomized_detected": bool(d.get("stock_changed")),
        "timer_before": t[0]["first"] if t else None, "timer_after": t[0]["second"] if t else None,
        "stock_before": s[0]["first"] if s else None, "stock_after": s[0]["second"] if s else None,
    }


def _finding_out(f, i=0):
    return {"id": f.get("id", i), "category": f["category"], "severity": f["severity"], "confidence": f["confidence"],
            "trigger_type": f["trigger_type"], "evidence_text": f["evidence_text"], "explanation": f["explanation"],
            "advice": f["advice"], "bbox": _bbox(f.get("bbox_json", f.get("bbox"))), "source_layer": f["source_layer"]}


def _report(s, fs):
    fs = [f for f in fs if f["severity"] != "info"]
    sid = s["id"]
    return {
        "id": sid, "source_type": s["source_type"], "url": s["url"], "domain": s["domain"] or "screenshot upload",
        "risk_score": s["risk_score"], "verdict": VERDICT_TEXT.get(s["verdict"], s["verdict"]),
        "original_image_url": f"/api/scans/{sid}/image/original" if s["original_image_path"] else None,
        "annotated_image_url": f"/api/scans/{sid}/image/annotated" if s["annotated_image_path"] else None,
        "reload_diff": _diff_out(json.loads(s["reload_diff_json"]) if s["reload_diff_json"] else None),
        "created_at": _iso(s["created_at"]), "findings": [_finding_out(f) for f in fs],
        "finding_count": len(fs), "ml_enabled": True,
    }


def load_report(c, sid, uid):
    s = c.execute("SELECT * FROM scans WHERE id=? AND user_id=?", (sid, uid)).fetchone()
    if not s:
        raise HTTPException(404, "Scan not found")
    fs = [dict(r) for r in c.execute("SELECT * FROM findings WHERE scan_id=?", (sid,))]
    return _report(dict(s), fs)


def _persist(user, source, url, findings, diff=None, orig=None, annotated=None):
    findings = scorer.dedupe(findings)
    s, verdict, _ = scorer.score(findings)
    domain = urlparse(url).netloc if url else None
    if not user:  # unauthenticated (e.g. extension without a token): analyze but don't store
        fake = dict(id=0, source_type=source, url=url, domain=domain, risk_score=s, verdict=verdict,
                    original_image_path=None, annotated_image_path=None,
                    reload_diff_json=json.dumps(diff) if diff else None, created_at="")
        return _report(fake, [dict(f, bbox_json=json.dumps(f.get("bbox"))) for f in findings])
    with db() as c:
        sid = c.execute(
            "INSERT INTO scans(user_id,source_type,url,domain,risk_score,verdict,original_image_path,annotated_image_path,reload_diff_json)"
            " VALUES(?,?,?,?,?,?,?,?,?)",
            (user["id"], source, url, domain, s, verdict, orig, annotated, json.dumps(diff) if diff else None)).lastrowid
        for f in findings:
            c.execute(
                "INSERT INTO findings(scan_id,category,severity,confidence,trigger_type,evidence_text,explanation,advice,bbox_json,source_layer)"
                " VALUES(?,?,?,?,?,?,?,?,?,?)",
                (sid, f["category"], f["severity"], f["confidence"], f["trigger_type"], f["evidence_text"],
                 f["explanation"], f["advice"], json.dumps(f.get("bbox")), f["source_layer"]))
        if s >= 60:
            c.execute("INSERT INTO notifications(user_id,scan_id,title,message,severity) VALUES(?,?,?,?,?)",
                      (user["id"], sid, "High-risk page detected",
                       f"{domain or source} scored {s}/100 for manipulative design.", "high"))
        return load_report(c, sid, user["id"])


def optional_user(cred=Depends(auth.bearer)):
    try:
        return auth.current_user(cred)
    except HTTPException:
        return None


def _user_out(u):
    return {"id": u["id"], "email": u["email"], "full_name": u["full_name"] or "", "created_at": _iso(u.get("created_at"))}


# ---------- routes ----------
@app.get("/health")
def health():
    return {"status": "ok", "ok": True, "ml_loaded": bool(METRICS), "zero_llm": True, "port": API_PORT}


def _auth_response(uid):
    with db() as c:
        u = dict(c.execute("SELECT id,email,full_name,created_at FROM users WHERE id=?", (uid,)).fetchone())
    return {"access_token": auth.make_token(uid), "token_type": "bearer", "user": _user_out(u)}


@app.post("/auth/signup")
def signup(b: Creds):
    email = b.email.strip().lower()
    with db() as c:
        if c.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
            raise HTTPException(409, "That email is already registered. Try signing in.")
        uid = c.execute("INSERT INTO users(email,password_hash,full_name) VALUES(?,?,?)",
                        (email, auth.hash_pw(b.password), (b.full_name or "").strip())).lastrowid
    return _auth_response(uid)


@app.post("/auth/login")
@app.post("/auth/signin")
def login(b: Creds):
    with db() as c:
        r = c.execute("SELECT * FROM users WHERE email=?", (b.email.strip().lower(),)).fetchone()
    if not r or not auth.check_pw(b.password, r["password_hash"]):
        raise HTTPException(401, "Incorrect email or password.")
    return _auth_response(r["id"])


@app.get("/auth/me")
def me(u=Depends(auth.current_user)):
    with db() as c:
        row = dict(c.execute("SELECT id,email,full_name,created_at FROM users WHERE id=?", (u["id"],)).fetchone())
    return _user_out(row)


def _dom_from_snippets(snips):
    text = "\n".join(snips)
    return {"text": text,
            "timers": re.findall(r"\b\d{1,2}:\d{2}(?::\d{2})?\b", text),
            "stock": [m.group(0) for m in re.finditer(r"only\s+\d+\s+left(?:\s+in\s+stock)?|\d+\s+(?:left|remaining)\s+in stock", text, re.I)]}


@app.post("/analyze/dom")
def analyze_dom(b: DomIn, u=Depends(optional_user)):
    dom = b.dom if b.dom is not None else _dom_from_snippets(b.snippets or [])
    fs = forensics.analyze_dom(dom)
    fs += ml.analyze_sentences(forensics.split_sentences(dom.get("text", "")),
                               covered=[f["evidence_text"][:60] for f in fs])
    diff = None
    if b.reload_second_snippets:
        rf, diff = forensics.reload_diff(dom, _dom_from_snippets(b.reload_second_snippets))
        fs += rf
    return _persist(u if b.save else None, b.source_type or "dom", b.url, fs, diff=diff)


@app.post("/analyze/url")
async def analyze_url(b: UrlIn, u=Depends(optional_user)):
    shot = str(UPLOADS_DIR / f"{uuid.uuid4().hex}.png")
    try:
        a, b2 = await asyncio.wait_for(scraper.fetch_twice(b.url, shot), timeout=70)
    except asyncio.TimeoutError:
        raise HTTPException(504, "The page took too long to load. Try a direct product link, or upload a screenshot instead.")
    except Exception as e:
        msg = str(e)
        if any(k in msg for k in ("ERR_HTTP2", "ERR_CONNECTION", "ERR_ABORTED", "ERR_BLOCKED")):
            raise HTTPException(502, "This site refused the automated browser (bot protection). Open the page yourself, take a screenshot and upload it instead.")
        raise HTTPException(502, "Could not load that page. Check the link, or upload a screenshot instead.")
    fs = forensics.analyze_dom(a)
    fs += ml.analyze_sentences(forensics.split_sentences(a.get("text", "")),
                               covered=[f["evidence_text"][:60] for f in fs])
    rf, diff = forensics.reload_diff(a, b2) if b.reload_diff else ([], None)
    return _persist(u, "url", b.url, fs + rf, diff=diff, orig=shot)


@app.post("/analyze/screenshot")
def analyze_screenshot(file: UploadFile = File(...), u=Depends(optional_user)):
    from .engine import visual
    name = uuid.uuid4().hex
    orig = str(UPLOADS_DIR / f"{name}.png")
    ann = str(ANNOTATED_DIR / f"{name}.png")
    with open(orig, "wb") as fh:
        fh.write(file.file.read())
    try:
        fs, _ = visual.analyze_image(orig, ann)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return _persist(u, "screenshot", None, fs, orig=orig, annotated=ann)


@app.get("/scans")
def scans(u=Depends(auth.current_user)):
    with db() as c:
        ids = [r["id"] for r in c.execute("SELECT id FROM scans WHERE user_id=? ORDER BY id DESC LIMIT 200", (u["id"],))]
        return [load_report(c, i, u["id"]) for i in ids]


@app.get("/scans/{sid}")
def scan(sid: int, u=Depends(auth.current_user)):
    with db() as c:
        return load_report(c, sid, u["id"])


@app.delete("/scans/{sid}")
def scan_delete(sid: int, u=Depends(auth.current_user)):
    with db() as c:
        if not c.execute("SELECT 1 FROM scans WHERE id=? AND user_id=?", (sid, u["id"])).fetchone():
            raise HTTPException(404, "Scan not found")
        c.execute("DELETE FROM findings WHERE scan_id=?", (sid,))
        c.execute("DELETE FROM notifications WHERE scan_id=?", (sid,))
        c.execute("DELETE FROM scans WHERE id=?", (sid,))
    return {"status": "deleted"}


@app.get("/scans/{sid}/image/{kind}")
def scan_image(sid: int, kind: str, u=Depends(auth.current_user)):
    col = {"original": "original_image_path", "annotated": "annotated_image_path"}.get(kind)
    if not col:
        raise HTTPException(404)
    with db() as c:
        r = c.execute(f"SELECT {col} p FROM scans WHERE id=? AND user_id=?", (sid, u["id"])).fetchone()
    if not r or not r["p"]:
        raise HTTPException(404)
    return FileResponse(r["p"])


@app.get("/dashboard/summary")
def summary(u=Depends(auth.current_user)):
    with db() as c:
        t = c.execute("SELECT COUNT(*) n, COALESCE(AVG(risk_score),0) a, COALESCE(SUM(risk_score>=60),0) h FROM scans WHERE user_id=?",
                      (u["id"],)).fetchone()
        cats = c.execute("SELECT f.category, COUNT(*) n FROM findings f JOIN scans s ON s.id=f.scan_id "
                         "WHERE s.user_id=? AND f.severity!='info' GROUP BY f.category ORDER BY n DESC", (u["id"],)).fetchall()
        total_f = sum(r["n"] for r in cats)
        doms = c.execute("SELECT domain, COUNT(*) n, ROUND(AVG(risk_score)) a FROM scans WHERE user_id=? AND domain IS NOT NULL "
                         "GROUP BY domain ORDER BY a DESC LIMIT 8", (u["id"],)).fetchall()
        unread = c.execute("SELECT COUNT(*) n FROM notifications WHERE user_id=? AND is_read=0", (u["id"],)).fetchone()["n"]
        recent_ids = [r["id"] for r in c.execute("SELECT id FROM scans WHERE user_id=? ORDER BY id DESC LIMIT 5", (u["id"],))]
        recent = [load_report(c, i, u["id"]) for i in recent_ids]
    return {"total_scans": t["n"], "avg_risk_score": round(t["a"]), "high_risk_scans": t["h"], "total_findings": total_f,
            "unread_notifications": unread, "by_category": [{"category": r["category"], "count": r["n"]} for r in cats],
            "top_domains": [{"domain": r["domain"], "scan_count": r["n"], "avg_risk": r["a"]} for r in doms],
            "recent_scans": recent}


def _watch_out(r):
    d = dict(r)
    d["created_at"] = _iso(d.get("created_at") or d.get("last_checked_at") or "")
    return d


@app.get("/watchlist")
def watch_list(u=Depends(auth.current_user)):
    with db() as c:
        return [_watch_out(r) for r in c.execute("SELECT * FROM watch_items WHERE user_id=? ORDER BY id DESC", (u["id"],))]


@app.post("/watchlist")
def watch_add(b: WatchIn, u=Depends(auth.current_user)):
    with db() as c:
        wid = c.execute("INSERT INTO watch_items(user_id,url,domain,last_stock_text,last_price,created_at) VALUES(?,?,?,?,?,datetime('now'))",
                        (u["id"], b.url, urlparse(b.url).netloc, b.last_stock_text, b.last_price)).lastrowid
        return _watch_out(c.execute("SELECT * FROM watch_items WHERE id=?", (wid,)).fetchone())


@app.delete("/watchlist/{wid}")
def watch_del(wid: int, u=Depends(auth.current_user)):
    with db() as c:
        c.execute("DELETE FROM watch_items WHERE id=? AND user_id=?", (wid, u["id"]))
    return {"status": "deleted"}


@app.get("/notifications")
def notifs(u=Depends(auth.current_user)):
    with db() as c:
        rows = [dict(r) for r in c.execute("SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50", (u["id"],))]
    for r in rows:
        r["created_at"] = _iso(r["created_at"])
    return rows


@app.post("/notifications/{nid}/read")
def notif_read(nid: int, u=Depends(auth.current_user)):
    with db() as c:
        c.execute("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?", (nid, u["id"]))
    return {"status": "ok"}


@app.get("/model/metrics")
def model_metrics():
    if not METRICS:
        return {"available": False, "message": "Model is still loading."}
    m, g = METRICS["train"], METRICS["golden"]
    r3 = lambda x: round(float(x), 3)
    return {
        "available": True, "model_name": "TF-IDF + Logistic Regression (word + char n-grams)",
        "dataset_version": m["dataset_version"], "train_seconds": m["train_seconds"], "avg_inference_ms": METRICS["avg_ms"],
        "binary": {
            "best_C": 5,
            "val": {"accuracy": r3(m["accuracy"]), "precision": r3(m["precision"]), "recall": r3(m["recall"]),
                    "f1": r3(m["f1"]), "roc_auc": r3(m["roc_auc"])},
            "golden_eval": {k: g[k] for k in ("accuracy", "precision", "recall", "f1", "roc_auc")},
            "golden_hard_negatives": g["hard_negatives"],
        },
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=API_PORT)
