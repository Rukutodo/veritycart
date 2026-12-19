# VerityCart — E-commerce Dark Pattern & Artificial Scarcity Detector

Paste a product link or upload a screenshot, and VerityCart tells you whether a "buy now" prompt is genuine or manipulative. It looks for fake countdown timers, "Only 2 left" claims that change on reload, pre-checked add-ons, hidden fees, confirmshaming, and social-proof pressure.

**No paid APIs and no LLM.** Everything runs on your own machine: rule-based forensics, a small scikit-learn text classifier, local OCR, and a headless browser. Data is stored in a local SQLite file.

> **Standard sentiment analysis misses dark patterns.** "Only 2 left in stock!" reads as neutral text. VerityCart classifies manipulative *intent* and then *verifies* the claim by loading the page twice in fresh browser sessions. A timer that restarts, or a stock number that changes, is hard evidence.

---

## What works today

| Feature | Status |
| --- | --- |
| Sign up, sign in, sign out (local accounts, JWT + bcrypt) | Working |
| Scan a product **link** (loads it twice and compares timers and stock) | Working |
| Scan a **screenshot** (OCR, pressure-language detection, annotated image) | Working |
| Evidence report: risk score, plain-English "why" and "what to do" per finding | Working |
| Overview dashboard, scan history, delete scans | Working |
| In-app alert when a scan scores as high risk | Working |
| ML Metrics page | Working |
| Watchlist (save product links) | Saves links only. **No automatic re-checking yet.** |
| Browser extension | **Not built** |
| Android app | **Not built** |
| Web push notifications | **Not built** |
| Dark mode | **Not built** |

## How detection works

Three layers feed one scorer. Each finding carries its evidence and the layer that found it.

1. **Rules and DOM forensics.** Patterns for low-stock claims, urgency copy, live-viewer counts, confirmshaming wording, pre-checked add-ons, hidden fees shown in tiny text, lopsided accept/decline buttons, and the **reload check** (does a countdown restart, does the stock number change between two fresh loads).
2. **Text classifier.** TF-IDF (word and character n-grams) plus Logistic Regression, trained on the public dataset described under Data sources. It only counts when the text also contains a concrete pressure cue, and on its own it can never push a page to "High".
3. **Screenshots.** RapidOCR reads the text with positions. OpenCV checks for red urgency badges and draws boxes on the image.

Explanations come from fixed templates filled with the evidence, so there is no generated text.

### Accuracy, honestly

- **Held-out split of the training data:** about 0.96 F1. The split is random, and the dataset may contain near-duplicate sentences, so this is probably optimistic.
- **Golden set** (`apps/api/app/engine/golden.py`, about 26 manipulative and 60 ordinary page lines): 1.00 precision and recall. It was written while fixing false positives, so it is a regression check and **not** an independent benchmark.
- **Real sites:** a few homepages and product pages were tried. Detection on live product pages with real urgency tactics is not yet measured. If you find a false positive or a miss, add the line to `golden.py` and the test suite.

---

## Requirements

- **Python 3.11 or newer**
- **Node.js 20 or newer** (with npm)
- About **2 GB of free RAM** during a scan, and about **1.5 GB of disk** (Chromium, OCR models, dependencies)
- Windows, macOS or Linux. Commands below are shown for Windows PowerShell, with macOS/Linux alternatives where they differ.

## Ports

All services use the 7000–7999 range.

| Service | Port |
| --- | --- |
| API (FastAPI) | 7000 |
| Web app (Vite) | 7001 |
| Demo store (dark patterns) | 7002 |

---

## Quick start (one command)

You only need **Python 3.11+**, **Node.js 20+** and **git** installed. Everything else is checked and installed for you.

```bash
git clone https://github.com/Rukutodo/veritycart.git
cd veritycart
python run.py
```

On Windows, use `py run.py` if `python` isn't found.

`run.py` does this, in order, and only does the work that is actually missing:

1. Checks the Python and Node.js versions (and tells you what to install if they're missing or too old).
2. Creates the Python virtual environment in `apps/api/.venv` if it doesn't exist.
3. Installs the Python packages if any are missing or `requirements.txt` changed.
4. Installs the headless Chromium browser used for link scans if it can't start.
5. Runs `npm install` for the web app if needed.
6. Confirms the bundled training dataset is present.
7. Checks that ports 7000, 7001 and 7002 are free.
8. Starts the API, the web app and the demo store, waits until each is healthy, and opens http://127.0.0.1:7001.

The **first run takes several minutes** (large downloads: Python packages, about 140 MB of Chromium, web packages). Later runs start in under a minute. Press **Ctrl+C** to stop everything. Logs are written to the `logs/` folder.

Options:

| Command | What it does |
| --- | --- |
| `python run.py` | Check, install what's missing, start, open the browser |
| `python run.py --check` | Only check and install; don't start anything |
| `python run.py --no-open` | Start without opening the browser |

Then go to **Using it** below.

## Manual setup (optional)

Use this if you'd rather run each step yourself, or `run.py` fails and you want to see what's happening.

```powershell
# Backend
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m playwright install chromium
cd ../..

# Frontend
cd apps/web
npm install
cd ../..
```

Then start the three services in three terminals:

```powershell
# Terminal 1: API (from apps/api, venv activated). The first start trains the classifier.
python -m app.main

# Terminal 2: web app (from apps/web)
npm run dev

# Terminal 3: demo store (from apps/mock-store)
python -m http.server 7002 --bind 127.0.0.1
```

The training dataset ships inside the repo (`apps/api/datasets/yada2022/`), so there is nothing else to download.

**Windows notes**

- If PowerShell refuses to run `Activate.ps1` ("running scripts is disabled"), run this once and try again: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- If `python` isn't found, use `py` instead (for example `py -m venv .venv`).

---

## Using it

1. After the short splash screen you reach the sign-in screen. Click **Explore Live Demo** for a ready-made account with sample scans, or create your own account.
2. On **Overview**, paste a product link and click **Scan Link**. The quick links next to the box load the demo stores:
   - **Dark Demo Store** (`http://127.0.0.1:7002`) has a restarting timer, random stock count, a pre-checked add-on, a hidden fee and a confirmshaming button. It should score high.
   - **Honest Store** (`http://127.0.0.1:7002/clean.html`) is a normal page. It should score low.
3. Open a report to see the score, the **Before vs. After Reload Proof**, and each finding with the exact quote, why it looks manipulative and what to do.
4. **Upload Screenshot** works for pages you can't scan by link, such as pages behind a login or sites that block automation.
5. **Sign out** is at the bottom of the sidebar.

## Run the tests

```powershell
cd apps/api
.\.venv\Scripts\Activate.ps1
python -m pytest -q tests        # unit tests
python -m tests.golden           # golden-set precision/recall and any false positives
```

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `This site refused the automated browser (bot protection)` | Some shops (for example Myntra) block headless browsers. Take a screenshot yourself and use **Upload Screenshot**. |
| `The page took too long to load` | Scans stop after 70 seconds. Try a direct product link, or upload a screenshot. |
| `run.py` says a port is already in use | Another copy of the app (or another program) holds ports 7000-7002. Stop it and run again. |
| `run.py` says Python or Node is missing or too old | Install Python 3.11+ from python.org and Node.js 20+ from nodejs.org, then run it again. |
| A service didn't start | Open the matching file in `logs/` (`api.log`, `web.log`, `store.log`). |
| Browser shows a blank page | Check the web app terminal for errors, and confirm the API is running (`http://127.0.0.1:7000/health` should return `"status":"ok"`). |
| `playwright` says the browser is missing | Run `python -m playwright install chromium` inside the activated venv. |
| Accuracy seems low | Check that `apps/api/datasets/yada2022/dataset.tsv` exists. Without it the model trains on a tiny built-in seed set. Restart the API to retrain. |
| Reset everything | Stop the API and delete the `apps/api/data` folder. It is recreated on the next start. |

---

## Project layout

```text
apps/
  api/             FastAPI backend and the detection engine
    app/main.py          routes and report shaping
    app/engine/          forensics.py (rules + reload diff), ml.py (classifier),
                         visual.py (OCR + OpenCV), scraper.py (Playwright),
                         scorer.py, explain.py, golden.py (eval set)
    datasets/yada2022/   training data (Apache-2.0, with LICENSE and NOTICE)
    tests/               unit tests and golden eval
    data/                created at runtime: SQLite DB, uploads, trained model (git-ignored)
  web/             React + TypeScript + Tailwind app (Vite)
  mock-store/      demo shop pages (dark and honest) for reliable demos
packages/
  shared-types/    TypeScript types for the API responses
run.py             one-command launcher: checks, installs what's missing, starts everything
```

## API at a glance

Interactive docs are served at **http://127.0.0.1:7000/docs** while the API runs.

| Method and path | Purpose |
| --- | --- |
| `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` | Accounts and sessions |
| `POST /analyze/url` | Load a link twice, run all layers, return a report |
| `POST /analyze/screenshot` | Upload an image (multipart `file`) |
| `POST /analyze/dom` | Analyze page text or DOM data (the planned extension will use this) |
| `GET /scans`, `GET /scans/{id}`, `DELETE /scans/{id}` | History and reports |
| `GET /dashboard/summary` | Overview numbers |
| `GET/POST/DELETE /watchlist` | Saved product links |
| `GET /notifications`, `POST /notifications/{id}/read` | Alerts |
| `GET /model/metrics` | Classifier metrics shown in the app |

## Security notes

- Built for local use. The API only listens on `127.0.0.1`.
- The default JWT signing secret is for development. If you ever expose the API beyond your machine, set your own: `JWT_SECRET=<long random string>` before starting it.
- Scans load the pages you give them in a headless browser. Only scan links you trust.
- Passwords are hashed with bcrypt. Accounts, scans and uploaded screenshots stay in `apps/api/data`.

## Data sources and credits

- **Yada et al. (2022)**, *Dark patterns in e-commerce: a dataset and its baseline evaluations*: [yamanalab/ec-darkpattern](https://github.com/yamanalab/ec-darkpattern). This is the training dataset (2,356 labeled snippets). It is included unmodified in `apps/api/datasets/yada2022/` under its **Apache-2.0** license; see the `LICENSE` and `NOTICE.md` there.
- **Mathur et al. (2019)**, *Dark Patterns at Scale*: [aruneshmathur/dark-patterns](https://github.com/aruneshmathur/dark-patterns). It is the source of the dark-pattern texts in the Yada dataset.
- The category names loosely follow India's CCPA dark-pattern guidelines (2023).
- Front-end design is adapted from a separate prototype in this hackathon workspace.

## License

No license has been chosen yet. Add one before inviting outside contributions.
