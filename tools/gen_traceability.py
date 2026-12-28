#!/usr/bin/env python3
"""Generate REQUIREMENT_TRACEABILITY.md from tools/requirements.json.

Regenerable: re-running rebuilds the full table from the requirement
catalog. Use tools/update_traceability.py to mark individual requirements
as implemented/validated/limited and to record task mappings.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REQS = json.loads((ROOT / "tools" / "requirements.json").read_text(encoding="utf-8"))
OUT = ROOT / "REQUIREMENT_TRACEABILITY.md"

PREFIX_ORDER = ["PROD", "SYS", "WRL", "VEH", "VIS", "PHY", "OPT", "INP", "UX", "PERF", "AUD", "TST"]
PREFIX_TITLE = {
    "PROD": "Product vision",
    "SYS": "Platform and system requirements",
    "WRL": "World and road environment",
    "VEH": "Vehicles",
    "VIS": "Rendering and graphics",
    "PHY": "Vehicle dynamics and simulation",
    "OPT": "Optimization",
    "INP": "Controls and peripherals",
    "UX": "User experience and UI",
    "PERF": "Performance and benchmarking",
    "AUD": "Audio",
    "TST": "Validation and testing",
}

STATUS = {"status": "Proposed", "task": "—", "validation": "—", "notes": "—"}


def cell(text: str) -> str:
    return text.replace("|", "\\|")


def main() -> int:
    by_prefix: dict[str, list[dict]] = {p: [] for p in PREFIX_ORDER}
    for r in REQS:
        by_prefix[r["id"].split("-")[0]].append(r)

    out: list[str] = []
    out.append("# DRIVE AMERICA — REQUIREMENT TRACEABILITY")
    out.append("")
    out.append(
        "Every requirement from `SPEC.md` is listed below with a stable ID, its current "
        "status, and its mapping to tasks, implementation, tests, or a documented limitation."
    )
    out.append("")
    out.append("Status labels:")
    out.append("")
    out.append("- **Proposed** — recorded in the specification, not yet worked.")
    out.append("- **Researched** — evaluated; evidence recorded in `DECISIONS.md`.")
    out.append("- **Prototyped** — a measurable prototype exists.")
    out.append("- **Implemented** — the defined behavior exists in the codebase.")
    out.append("- **Validated** — implemented and passing its defined validation.")
    out.append("- **Deferred** — intentionally postponed with recorded rationale.")
    out.append("- **Platform-limited** — not achievable on all target platforms; fallback documented.")
    out.append("- **Rejected** — rejected with documented rationale; original entry preserved.")
    out.append("")
    out.append(
        "Mappings are updated by `tools/update_traceability.py` as tasks complete. "
        "This file is regenerated from `tools/requirements.json`; hand edits to the table "
        "rows are preserved only if the row format is unchanged."
    )
    out.append("")

    total = 0
    for prefix in PREFIX_ORDER:
        rows = by_prefix[prefix]
        if not rows:
            continue
        out.append(f"## {prefix} — {PREFIX_TITLE[prefix]} ({len(rows)} requirements)")
        out.append("")
        out.append("| ID | Requirement | Status | Task | Validation | Notes |")
        out.append("| --- | --- | --- | --- | --- | --- |")
        for r in rows:
            total += 1
            out.append(
                f"| {r['id']} | {cell(r['text'])} | {STATUS['status']} | {STATUS['task']} "
                f"| {STATUS['validation']} | {STATUS['notes']} |"
            )
        out.append("")

    out.append(f"**Total requirements tracked: {total}.**")
    out.append("")
    OUT.write_text("\n".join(out), encoding="utf-8")
    print(f"Wrote {OUT.name} with {total} requirement rows.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
