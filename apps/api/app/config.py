import os
from pathlib import Path

# All services live in the 7000-7999 port range.
API_PORT = 7000
WEB_PORT = 7001
MOCK_STORE_PORT = 7002

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"            # runtime files (git-ignored)
DATASETS_DIR = BASE_DIR / "datasets"    # training data shipped with the repo
UPLOADS_DIR = DATA_DIR / "uploads"
ANNOTATED_DIR = DATA_DIR / "annotated"
DB_PATH = DATA_DIR / "app.db"
MODEL_PATH = DATA_DIR / "tfidf_logreg.joblib"

# Override in any shared or deployed setup: set the JWT_SECRET environment variable.
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me-hackathon")
JWT_ALG = "HS256"
JWT_TTL_HOURS = 72

CORS_ORIGINS = [f"http://localhost:{p}" for p in range(7000, 7010)] + [
    f"http://127.0.0.1:{p}" for p in range(7000, 7010)
]

for d in (UPLOADS_DIR, ANNOTATED_DIR):
    d.mkdir(parents=True, exist_ok=True)
