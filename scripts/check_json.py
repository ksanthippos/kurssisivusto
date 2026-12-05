#!/usr/bin/env python3
"""
check_json.py
Tarkistaa kaikkien projektin JSON-tiedostojen syntaksin ennen Git-committia.
Estää virheellisten JSON-tiedostojen (puuttuvat pilkut, ylimääräiset pilkut tms.) commitoinnin.
"""

import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
SKIP_DIRS = {".git", "node_modules", ".latex-aux"}


def find_json_files(root_dir):
    json_files = []
    for dirpath, dirnames, filenames in os.walk(root_dir):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for filename in filenames:
            if filename.lower().endswith(".json"):
                json_files.append(os.path.join(dirpath, filename))
    return sorted(json_files)


def main():
    files = find_json_files(ROOT_DIR)
    errors = []

    for path in files:
        rel_path = os.path.relpath(path, ROOT_DIR)
        try:
            with open(path, "r", encoding="utf-8") as f:
                json.load(f)
        except json.JSONDecodeError as e:
            errors.append((rel_path, f"rivi {e.lineno}, sarake {e.colno}: {e.msg}"))
        except Exception as e:
            errors.append((rel_path, str(e)))

    if errors:
        print("❌ JSON-syntaksivirhe havaittu! Commit estetty:")
        for rel_path, err_msg in errors:
            print(f"  • {rel_path}: {err_msg}")
        sys.exit(1)

    print(f"✅ JSON-tarkistus OK ({len(files)} tiedostoa)")
    sys.exit(0)


if __name__ == "__main__":
    main()
