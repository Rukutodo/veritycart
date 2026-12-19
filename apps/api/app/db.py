import sqlite3
from contextlib import contextmanager

from .config import DB_PATH

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, full_name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS scans(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, source_type TEXT, url TEXT, domain TEXT,
  risk_score INTEGER, verdict TEXT, original_image_path TEXT, annotated_image_path TEXT,
  reload_diff_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS findings(
  id INTEGER PRIMARY KEY AUTOINCREMENT, scan_id INTEGER, category TEXT, severity TEXT,
  confidence REAL, trigger_type TEXT, evidence_text TEXT, explanation TEXT, advice TEXT,
  bbox_json TEXT, source_layer TEXT);
CREATE TABLE IF NOT EXISTS watch_items(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, url TEXT, domain TEXT,
  last_stock_text TEXT, last_price TEXT, unchanged_streak_count INTEGER DEFAULT 0, last_checked_at TEXT);
CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, scan_id INTEGER, title TEXT, message TEXT,
  severity TEXT, is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS model_metrics(
  id INTEGER PRIMARY KEY AUTOINCREMENT, model_name TEXT, precision REAL, recall REAL, f1 REAL,
  dataset_version TEXT, evaluated_at TEXT DEFAULT CURRENT_TIMESTAMP);
"""


def connect():
    c = sqlite3.connect(DB_PATH, check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA journal_mode=WAL")
    return c


@contextmanager
def db():
    c = connect()
    try:
        yield c
        c.commit()
    finally:
        c.close()


def init_db():
    with db() as c:
        c.executescript(SCHEMA)
        cols = [r["name"] for r in c.execute("PRAGMA table_info(watch_items)")]
        if "created_at" not in cols:
            c.execute("ALTER TABLE watch_items ADD COLUMN created_at TEXT")
