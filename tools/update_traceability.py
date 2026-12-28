#!/usr/bin/env python3
"""Update REQUIREMENT_TRACEABILITY.md rows for specific requirement IDs.

Usage:
  python3 tools/update_traceability.py VIS-0001 VIS-0002 --status Implemented \
      --task 3.4.1.2 --validation "unit test tests/render/sky.test.js" --notes "..."

Regenerates the file via gen_traceability logic, then patches the named rows.
Run gen_traceability.py first if the table structure changed.
"""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRACE = ROOT / "REQUIREMENT_TRACEABILITY.md"


def patch(ids: list[str], status: str, task: str, validation: str, notes: str) -> int:
    lines = TRACE.read_text(encoding="utf-8").splitlines()
    index = {line.split("|")[1].strip(): i for i, line in enumerate(lines) if line.startswith("| ") and line.count("|") >= 6}
    updated = 0
    for rid in ids:
        i = index.get(rid)
        if i is None:
            print(f"warning: {rid} not found in traceability table")
            continue
        cells = [c.strip() for c in lines[i].split("|")]
        # cells[0] is empty (line starts with |), 1=ID, 2=text, 3=status, 4=task, 5=validation, 6=notes
        cells[3] = status
        cells[4] = task
        cells[5] = validation
        cells[6] = notes
        lines[i] = "| " + " | ".join(cells[1:]) + " |"
        updated += 1
    TRACE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Updated {updated} requirement rows.")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--status", required=True)
    ap.add_argument("--task", default="—")
    ap.add_argument("--validation", default="—")
    ap.add_argument("--notes", default="—")
    args = ap.parse_args()
    return patch(args.ids, args.status, args.task, args.validation, args.notes)


if __name__ == "__main__":
    sys.exit(main())
