"""Checks the Day 3 PRD docs against the Day 3 acceptance conditions.

Run from anywhere:  python "E:/webverse files/claude/salon/day-03/scripts/check_day03_prd.py"
Exit code 0 = all checks pass, 1 = at least one failed.
Checks structure and wording only -- not whether the requirements are right.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRD = ROOT / "archive/prd/salon-mvp-prd-v1-first-submission.md"   # first submission, archived after the revision
US = ROOT / "docs/prd/salon-user-stories-and-acceptance.md"
WF = ROOT.parent / "day-02/research/02-workflows-and-validation-plan.md"

results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" -> {detail}" if detail else ""))


for p in (PRD, US):
    check(f"File exists: {p.relative_to(ROOT).as_posix()}", p.exists())
if not (PRD.exists() and US.exists()):
    sys.exit(1)

prd = PRD.read_text(encoding="utf-8")
us = US.read_text(encoding="utf-8")

# 1. At least 15 user stories, each with Given/When/Then
stories = re.split(r"^### (US-\d+) ", us, flags=re.M)[1:]
story_map = dict(zip(stories[0::2], stories[1::2]))
check("At least 15 user stories", len(story_map) >= 15, f"{len(story_map)} found")
missing_gwt = [s for s, body in story_map.items()
               if not all(re.search(rf"\b{w}\b", body) for w in ("Given", "When", "Then"))]
check("Every story has Given/When/Then", not missing_gwt, ", ".join(missing_gwt))

# 2. At least 5 edge or unauthorized stories (from the heading type tag)
headings = re.findall(r"^### (US-\d+) .*\(([^)]*)\)\s*$", us, re.M)
eu = [s for s, tag in headings if re.search(r"\b[EU]\b", tag)]
unauth = [s for s, tag in headings if re.search(r"\bU\b", tag)]
check("At least 5 edge/unauthorized stories", len(eu) >= 5, f"{len(eu)} ({len(unauth)} unauthorized)")

# 3. Index table agrees with headings
index_ids = re.findall(r"^\| (US-\d+) \|", us, re.M)
check("Story index lists every story once", sorted(index_ids) == sorted(story_map), f"{len(index_ids)} rows")

# 4. Permissions matrix with 4 roles
check("Permissions matrix header",
      re.search(r"^\| Action \| Owner \| Branch manager \| Receptionist.*\| Stylist \|", prd, re.M))
check("403 and 404 rules stated", "`403`" in prd and "`404`" in prd)

# 5. Booking state transitions
check("Transitions table", re.search(r"^\| From \| To \| Who \| When \|", prd, re.M))
for st in ("booked", "cancelled", "rescheduled", "no_show", "completed"):
    check(f"State `{st}` in PRD", f"`{st}`" in prd)
check("INVALID_STATE_TRANSITION defined", "INVALID_STATE_TRANSITION" in prd)

# 6. Required PRD topics
for label, pat in [("Concurrency section", r"^## \d+\. Concurrency"),
                   ("Timezones section", r"^## \d+\. Timezones"),
                   ("Buffers", r"buffer"),
                   ("Shifts/closures/absences", r"Shifts, closures, absences"),
                   ("Customer data section", r"^## \d+\. Customer data"),
                   ("Calendar views", r"Branch day view"),
                   ("Success measures", r"^## \d+\. Success measures"),
                   ("2-10 branch positioning", r"2.10 branch positioning")]:
    check(label, re.search(pat, prd, re.M | re.I))

# 7. Non-goals explicit, incl. POS and voice
ng = re.search(r"^## \d+\. Non-goals.*?(?=^## )", prd, re.M | re.S)
check("Non-goals section", ng)
check("Non-goals name POS and voice",
      ng and re.search(r"POS", ng.group(0)) and re.search(r"voice", ng.group(0), re.I))

# 8. Scope sized for days 5-10 and every Must scenario ranked
for d in range(5, 11):
    check(f"Plan row for Day {d}", re.search(rf"^\| {d} \|", prd, re.M))
must = re.findall(r"^\| (SC-\d+b?) \| Must \|", WF.read_text(encoding="utf-8"), re.M)
tiers = re.search(r"\| \*\*A — .*?\n\| \*\*C — [^\n]*", prd, re.S)
tier_text = tiers.group(0) if tiers else ""
tier_ids = set()
for m in re.finditer(r"SC-(\d+b?)((?:, \d+b?)*)", tier_text):
    tier_ids.add("SC-" + m.group(1))
    tier_ids.update("SC-" + x.strip() for x in m.group(2).split(",") if x.strip())
missing = [s for s in must if s not in tier_ids]
check("All Day 2 Must scenarios ranked in tiers", not missing and len(must) == 28,
      f"{len(must)} Must; missing: {', '.join(missing) or 'none'}")

# 9. Founder review questions + sign-off checklist
fq = re.search(r"### Questions for Razeen(.*?)### Sign-off", prd, re.S)
nq = len(re.findall(r"^\d+\. ", fq.group(1), re.M)) if fq else 0
check("Founder review questions (>=5)", nq >= 5, str(nq))
boxes = re.findall(r"^- \[ \] ", prd, re.M)
check("Sign-off checklist (>=8 boxes, unticked)", len(boxes) >= 8 and "- [x]" not in prd, str(len(boxes)))
check("Risks and open questions", re.search(r"^## \d+\. Risks and open questions", prd, re.M)
      and len(re.findall(r"^\| OQ-\d+ \|", prd, re.M)) >= 5)

# 10. Honesty and governance
check("D1-D7 marked Approved with a date",
      all(re.search(rf"^\| D{i} \|.*\*\*Approved\*\* 2026-\d\d-\d\d", prd, re.M) for i in range(1, 8)))
check("No decision left as Assumed", not re.search(r"\*\*Assumed\*\*", prd + us))
bad = re.findall(r"\b(we validated|interviews showed|participants said|customers told us|tests? passed)\b",
                 prd + us, re.I)
check("No claims of validation or passing tests", not bad, ", ".join(bad))
for line in (prd + us).splitlines():
    if re.search(r"\brevenue\b", line, re.I) and not re.search(r"\bno\b|not|never|K5|revenue\" ", line, re.I):
        check("'revenue' only in a warning context", False, line.strip()[:80])
        break
else:
    check("'revenue' only in a warning context", True)
phones = re.findall(r"\+91[-\s]?\d[\d\s-]{8,}\d", prd + us)
real = [p for p in phones if not re.sub(r"\D", "", p).startswith("91900000")]
check("Only fake-range phone numbers", not real, ", ".join(real))

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
