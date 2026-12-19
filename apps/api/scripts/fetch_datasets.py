"""Download the public training dataset (Yada et al., 2022; derived from Mathur et al., 2019).

Run from apps/api:  python scripts/fetch_datasets.py
The API still starts without it (it falls back to a small built-in seed set), but accuracy is much better with it.
"""
import sys
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/yamanalab/ec-darkpattern/master/dataset/dataset.tsv"
DEST = Path(__file__).resolve().parent.parent / "data" / "datasets" / "yada" / "dataset.tsv"


def main():
    DEST.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {URL}")
    try:
        urllib.request.urlretrieve(URL, DEST)
    except Exception as e:  # noqa: BLE001
        sys.exit(f"Download failed: {e}")
    rows = sum(1 for _ in open(DEST, encoding="utf-8")) - 1
    print(f"Saved {rows} rows to {DEST}")


if __name__ == "__main__":
    main()
