#!/usr/bin/env python3
"""Create GitHub Issues for every leaf task in tools/issues.json.

Records the mapping task_id -> issue number in tools/issue_map.json.
Skips tasks already present in the map (idempotent).
"""

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ISSUES = json.loads((ROOT / "tools" / "issues.json").read_text(encoding="utf-8"))
MAP_PATH = ROOT / "tools" / "issue_map.json"

map_data = {}
if MAP_PATH.exists():
    map_data = json.loads(MAP_PATH.read_text(encoding="utf-8"))

created, skipped, failed = 0, 0, 0
for item in ISSUES:
    if item["task_id"] in map_data:
        skipped += 1
        continue
    cmd = ["gh", "issue", "create", "--title", item["title"], "--body", item["body"]]
    for label in item["labels"]:
        cmd += ["--label", label]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"FAILED {item['task_id']}: {res.stderr[:300]}")
        failed += 1
        continue
    url = res.stdout.strip()
    number = int(re.search(r"/(\d+)$", url).group(1))
    map_data[item["task_id"]] = number
    created += 1
    print(f"created #{number} for {item['task_id']}")

MAP_PATH.write_text(json.dumps(map_data, indent=2) + "\n", encoding="utf-8")
print(f"done: created={created} skipped={skipped} failed={failed} total_mapped={len(map_data)}")
sys.exit(0 if created + skipped + failed == len(ISSUES) and failed == 0 else 1)
