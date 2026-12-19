#!/usr/bin/env python3
"""One-command launcher for VerityCart.

    python run.py            check everything, install what is missing, then start the app
    python run.py --check    only check / install, do not start
    python run.py --no-open  start but do not open the browser

Works on Windows, macOS and Linux. Needs only Python 3.11+ and Node.js 20+ to be installed already;
everything else (virtual env, Python packages, headless Chromium, web packages) is checked and installed here.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:  # noqa: BLE001
    pass

ROOT = Path(__file__).resolve().parent
API_DIR, WEB_DIR, STORE_DIR = ROOT / "apps" / "api", ROOT / "apps" / "web", ROOT / "apps" / "mock-store"
VENV = API_DIR / ".venv"
IS_WIN = os.name == "nt"
VENV_PY = VENV / ("Scripts/python.exe" if IS_WIN else "bin/python")
LOGS = ROOT / "logs"
PORTS = {"API": 7000, "Web app": 7001, "Demo store": 7002}
DATASET = API_DIR / "datasets" / "yada2022" / "dataset.tsv"


def say(tag: str, msg: str) -> None:
    print(f"[{tag:^5}] {msg}", flush=True)


def fail(msg: str, hint: str = "") -> None:
    say("FAIL", msg)
    if hint:
        print(f"        {hint}", flush=True)
    sys.exit(1)


def run(cmd, cwd=None, quiet=True, env=None):
    return subprocess.run([str(c) for c in cmd], cwd=cwd, env=env, text=True, encoding="utf-8", errors="replace",
                          stdout=subprocess.PIPE if quiet else None, stderr=subprocess.STDOUT if quiet else None)


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def port_open(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(0.4)
        return s.connect_ex(("127.0.0.1", port)) == 0


# ---------------------------------------------------------------- checks
def check_python() -> None:
    v = sys.version_info
    if v < (3, 11):
        fail(f"Python {v.major}.{v.minor} found, but 3.11 or newer is required.",
             "Install it from https://www.python.org/downloads/ and run this script with it (try: py -3.12 run.py).")
    say(" ok ", f"Python {v.major}.{v.minor}.{v.micro}")


def check_node() -> str:
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        fail("Node.js (with npm) was not found.",
             "Install Node.js 20 or newer from https://nodejs.org/ (or: winget install OpenJS.NodeJS.LTS), then run this again.")
    out = run([node, "--version"]).stdout.strip().lstrip("v")
    try:
        major = int(out.split(".")[0])
    except ValueError:
        major = 0
    if major < 20:
        fail(f"Node.js {out} found, but 20 or newer is required.", "Update from https://nodejs.org/ and run this again.")
    say(" ok ", f"Node.js {out}")
    return npm


def ensure_venv() -> None:
    if VENV_PY.exists():
        say(" ok ", "Python virtual environment")
        return
    say(" .. ", "Creating Python virtual environment (apps/api/.venv)")
    r = run([sys.executable, "-m", "venv", VENV])
    if r.returncode or not VENV_PY.exists():
        fail("Could not create the virtual environment.", (r.stdout or "")[-600:])
    say(" ok ", "Virtual environment created")


def ensure_python_packages() -> None:
    req = API_DIR / "requirements.txt"
    marker = VENV / ".requirements.sha256"
    probe = "import fastapi, uvicorn, sklearn, scipy, joblib, numpy, PIL, cv2, rapidocr_onnxruntime, playwright, jwt, bcrypt, multipart"
    importable = run([VENV_PY, "-c", probe]).returncode == 0
    unchanged = marker.exists() and marker.read_text().strip() == digest(req)
    if importable and unchanged:
        say(" ok ", "Python packages")
        return
    why = "missing packages" if not importable else "requirements changed"
    say(" .. ", f"Installing Python packages ({why}); this can take a few minutes the first time")
    r = run([VENV_PY, "-m", "pip", "install", "--disable-pip-version-check", "-r", req])
    if r.returncode:
        fail("pip install failed.", (r.stdout or "")[-1500:])
    marker.write_text(digest(req))
    say(" ok ", "Python packages installed")


def ensure_chromium() -> None:
    probe = ("from playwright.sync_api import sync_playwright\n"
             "with sync_playwright() as p:\n    b = p.chromium.launch()\n    b.close()\n")
    if run([VENV_PY, "-c", probe]).returncode == 0:
        say(" ok ", "Headless Chromium (used to scan links)")
        return
    say(" .. ", "Installing headless Chromium (about 140 MB)")
    r = run([VENV_PY, "-m", "playwright", "install", "chromium"])
    if r.returncode:
        fail("Chromium install failed.", (r.stdout or "")[-1500:])
    if run([VENV_PY, "-c", probe]).returncode:
        fail("Chromium installed but still cannot start.",
             "On Linux you may need system libraries: python -m playwright install-deps chromium")
    say(" ok ", "Chromium installed")


def ensure_web_packages(npm: str) -> None:
    lock = WEB_DIR / "package-lock.json"
    pkg = WEB_DIR / "package.json"
    marker = WEB_DIR / "node_modules" / ".install.sha256"
    h = digest(lock if lock.exists() else pkg)
    if (WEB_DIR / "node_modules").exists() and marker.exists() and marker.read_text().strip() == h:
        say(" ok ", "Web app packages")
        return
    say(" .. ", "Installing web app packages (npm install)")
    r = run([npm, "install", "--no-audit", "--no-fund"], cwd=WEB_DIR)
    if r.returncode:
        fail("npm install failed.", (r.stdout or "")[-1500:])
    # npm may rewrite the lock file, so fingerprint it after installing
    marker.write_text(digest(lock if lock.exists() else pkg))
    say(" ok ", "Web app packages installed")


def check_dataset() -> None:
    if DATASET.exists():
        say(" ok ", "Training dataset (apps/api/datasets/yada2022)")
    else:
        say("warn ", "Training dataset missing: the classifier will use a tiny seed set and be much less accurate. "
                     "Restore apps/api/datasets/yada2022/dataset.tsv from the repository.")


def check_ports() -> None:
    busy = [(n, p) for n, p in PORTS.items() if port_open(p)]
    if busy:
        names = ", ".join(f"{n} (port {p})" for n, p in busy)
        fail(f"Already in use: {names}.",
             "Another copy of the app may be running. Stop it, or free those ports, then run this again.")
    say(" ok ", "Ports 7000, 7001, 7002 are free")


# ---------------------------------------------------------------- launch
def start(name: str, cmd, cwd: Path):
    LOGS.mkdir(exist_ok=True)
    log = open(LOGS / f"{name}.log", "w", encoding="utf-8", errors="replace")
    env = dict(os.environ, PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
    kw = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if IS_WIN else {"start_new_session": True}
    return subprocess.Popen([str(c) for c in cmd], cwd=cwd, stdout=log, stderr=subprocess.STDOUT, env=env, **kw)


def stop(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    try:
        if IS_WIN:
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
    except Exception:  # noqa: BLE001
        proc.kill()


def wait_http(url: str, proc: subprocess.Popen, timeout: int) -> bool:
    end = time.time() + timeout
    while time.time() < end:
        if proc.poll() is not None:
            return False
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status < 500:
                    return True
        except Exception:  # noqa: BLE001
            time.sleep(1.5)
    return False


def main() -> None:
    ap = argparse.ArgumentParser(description="Check, install and launch VerityCart.")
    ap.add_argument("--check", action="store_true", help="only check/install, do not start")
    ap.add_argument("--no-open", action="store_true", help="do not open the browser")
    args = ap.parse_args()

    print("\nVerityCart launcher: checking requirements\n", flush=True)
    check_python()
    npm = check_node()
    ensure_venv()
    ensure_python_packages()
    ensure_chromium()
    ensure_web_packages(npm)
    check_dataset()
    if args.check:
        say(" ok ", "All requirements are in place. Run `python run.py` to start.")
        return
    check_ports()

    print("\nStarting services\n", flush=True)
    procs = {
        "api": start("api", [VENV_PY, "-m", "app.main"], API_DIR),
        "web": start("web", [npm, "run", "dev"], WEB_DIR),
        "store": start("store", [VENV_PY, "-m", "http.server", "7002", "--bind", "127.0.0.1"], STORE_DIR),
    }
    try:
        checks = [("API (first start trains the model)", "http://127.0.0.1:7000/health", "api", 240),
                  ("Web app", "http://127.0.0.1:7001/", "web", 90),
                  ("Demo store", "http://127.0.0.1:7002/index.html", "store", 30)]
        for label, url, key, timeout in checks:
            say(" .. ", f"Waiting for {label}")
            if not wait_http(url, procs[key], timeout):
                fail(f"{label} did not start.", f"See logs/{key}.log")
            say(" ok ", f"{label} is up")

        print("\n  VerityCart is running\n"
              "    App         http://127.0.0.1:7001\n"
              "    API docs    http://127.0.0.1:7000/docs\n"
              "    Demo stores http://127.0.0.1:7002/index.html  (dark)\n"
              "                http://127.0.0.1:7002/clean.html  (honest)\n"
              "\n  Logs are in the logs/ folder. Press Ctrl+C to stop everything.\n", flush=True)
        if not args.no_open:
            webbrowser.open("http://127.0.0.1:7001")
        while True:
            for name, p in procs.items():
                if p.poll() is not None:
                    fail(f"The {name} service stopped unexpectedly.", f"See logs/{name}.log")
            time.sleep(2)
    except KeyboardInterrupt:
        print("\nStopping...", flush=True)
    finally:
        for p in procs.values():
            stop(p)
    say(" ok ", "Stopped")


if __name__ == "__main__":
    main()
