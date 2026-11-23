"""Checks the Day 2 research docs against the acceptance conditions.

Run from anywhere:  python "E:/webverse files/claude/salon/day-02/scripts/check_day02_docs.py"
Exit code 0 = all checks pass, 1 = at least one failed.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WF = ROOT / "research/02-workflows-and-validation-plan.md"
SR = ROOT / "research/02-scope-and-risks.md"

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" -> {detail}" if detail else ""))


wf = WF.read_text(encoding="utf-8")
sr = SR.read_text(encoding="utf-8")

# 1. Scenarios: rows like "| SC-07 | Must | N | ..."
rows = re.findall(r"^\| (SC-\d+b?) \| (Must|Should|Later) \| ([HNE]) \|", wf, re.M)
types = [t for _, _, t in rows]
ids = [i for i, _, _ in rows]
check("At least 12 scenarios", len(rows) >= 12, f"{len(rows)} found")
check("At least 5 negative/edge", types.count("N") + types.count("E") >= 5,
      f"N={types.count('N')}, E={types.count('E')}")
check("Scenario IDs unique", len(ids) == len(set(ids)))
check("Every scenario has a priority", all(p for _, p, _ in rows))

# 2. Personas covered
for role in ["Owner", "Branch manager", "Receptionist", "Stylist"]:
    check(f"Journey for {role}", re.search(rf"^### 3\.\d+ {role}", wf, re.M | re.I) is not None)

# 3. Walkthrough topics
for topic in ["3 branches|North, \\*\\*Central\\*\\*, \\*\\*South", "cross-branch", "cancel",
              "absent|sick", "closure|holiday", "STAFF_CONFLICT"]:
    check(f"Walkthrough mentions /{topic}/", re.search(topic, wf, re.I) is not None)

# 4. Priority matrix has Must/Should/Later columns
check("Must/Should/Later matrix", re.search(r"^\| Area \| Must \| Should \| Later \|", sr, re.M) is not None)

# 5. Exactly 3 technical + 3 business risks
tech = re.findall(r"^\| \*\*T\d\*\* \|", sr, re.M)
biz = re.findall(r"^\| \*\*B\d\*\* \|", sr, re.M)
check("3 technical risks", len(tech) == 3, str(len(tech)))
check("3 business risks", len(biz) == 3, str(len(biz)))

# 6. Two differentiators, 5 design partners, dependencies
check("2 differentiators", len(re.findall(r"^### Differentiator \d", sr, re.M)) == 2)
check("5 design-partner profiles", len(re.findall(r"^\| DP-\d \|", sr, re.M)) == 5)
check("Dependencies listed", len(re.findall(r"^\| DEP-\d \|", sr, re.M)) >= 3)

# 7. Interview script + hypotheses, no fabricated findings
check("Interview script present", "### 7.3 Script" in wf)
hyps = re.findall(r"^\| H\d+ ", wf, re.M)
check("Hypotheses with pass signals", len(hyps) >= 6, f"{len(hyps)} hypotheses")
filled = re.findall(r"^\| P\d \|(.*)\|$", wf, re.M)
check("Findings template is still empty (no fabricated findings)",
      len(filled) == 5 and all(r.replace("|", "").strip() == "" for r in filled), f"{len(filled)} rows")
bad = re.findall(r"\b(we validated|interviews showed|participants said|customers told us)\b", wf + sr, re.I)
check("No claims of validation", not bad, ", ".join(bad))

# 8. Governance: 'revenue' only appears in a negated / warning context
for line in (wf + sr).splitlines():
    if re.search(r"\brevenue\b", line, re.I) and not re.search(
            r"not|never|no field|mislead|lost|looks like|monthly revenue|revenue reports", line, re.I):
        check("'revenue' used only in a warning context", False, line.strip()[:80])
        break
else:
    check("'revenue' used only in a warning context", True)

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
