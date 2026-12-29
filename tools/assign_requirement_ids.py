#!/usr/bin/env python3
"""Assign stable requirement IDs to every requirement bullet in SPEC.md.

Scheme (per SPEC.md section 17):
  PROD product vision, SYS platform/system, WRL world, VEH vehicle,
  VIS visual/rendering, PHY physics, OPT optimization, INP input,
  UX user experience, PERF performance, AUD audio, TST testing.

The script is idempotent: lines already carrying an ID marker are left
untouched so re-running does not renumber anything.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "SPEC.md"
OUT_JSON = ROOT / "tools" / "requirements.json"

SECTION_PREFIX = {
    1: "PROD",
    2: "SYS",
    3: "WRL",
    4: "VEH",
    5: "VIS",
    6: "PHY",
    7: "OPT",
    8: "INP",
    9: "UX",
    10: "PHY",
    11: "PERF",
    12: "AUD",
    13: "SYS",
    14: "PERF",
    15: "SYS",
    16: "TST",
}

# Sections whose list items are policy/meta text rather than requirements.
SKIP_SECTIONS = {17, 18, 19}

BULLET_RE = re.compile(r"^- (.+)$")
NUMBERED_RE = re.compile(r"^\d+\.\s+(.+)$")
ID_RE = re.compile(r"^\*\*[A-Z]{3}-\d{4}\*\*\s")


def main() -> int:
    lines = SPEC.read_text(encoding="utf-8").splitlines()
    counters: dict[str, int] = {}
    requirements: list[dict] = []
    section = 0
    subsection = ""
    out_lines: list[str] = []

    for line in lines:
        h2 = re.match(r"^## (\d+)\.", line)
        if h2:
            section = int(h2.group(1))
            subsection = ""
            out_lines.append(line)
            continue
        h3 = re.match(r"^### ", line)
        if h3:
            subsection = line.lstrip("#").strip()
            out_lines.append(line)
            continue

        m = BULLET_RE.match(line)
        if m is None:
            m2 = NUMBERED_RE.match(line)
            if m2 and section in SECTION_PREFIX and section not in SKIP_SECTIONS:
                m = m2
            else:
                out_lines.append(line)
                continue

        if section not in SECTION_PREFIX or section in SKIP_SECTIONS:
            out_lines.append(line)
            continue

        text = m.group(1)
        if ID_RE.match("**X** " + text) or ID_RE.match(text):
            # Already numbered (idempotent).
            out_lines.append(line)
            continue

        prefix = SECTION_PREFIX[section]
        counters[prefix] = counters.get(prefix, 0) + 1
        rid = f"{prefix}-{counters[prefix]:04d}"
        out_lines.append(f"- **{rid}** {text}")
        requirements.append(
            {
                "id": rid,
                "text": text,
                "section": section,
                "subsection": subsection,
            }
        )

    SPEC.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
    OUT_JSON.write_text(
        json.dumps(requirements, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Assigned {len(requirements)} requirement IDs.")
    by_prefix: dict[str, int] = {}
    for r in requirements:
        by_prefix[r["id"].split("-")[0]] = by_prefix.get(r["id"].split("-")[0], 0) + 1
    for p in sorted(by_prefix):
        print(f"  {p}: {by_prefix[p]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
