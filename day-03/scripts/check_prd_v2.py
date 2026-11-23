"""Checks the revised PRD (version 2.0, saved as day-03/docs/prd/salon-mvp-prd-v1.md as the brief requires) for structure and internal consistency.

Run from anywhere:  python "E:/webverse files/claude/salon/day-03/scripts/check_prd_v2.py"
Exit code 0 = all checks pass, 1 = at least one failed.
Checks structure, cross-references and wording only -- NOT whether the requirements are right,
and NOT whether Razeen has approved anything.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # day-03
SALON = ROOT.parent
PRD = ROOT / "docs/prd/salon-mvp-prd-v1.md"   # content = version 2.0
WF = SALON / "day-02/research/02-workflows-and-validation-plan.md"
US_V1 = SALON / "day-03/docs/prd/salon-user-stories-and-acceptance.md"

results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" -> {detail}" if detail else ""))


check("PRD v2 exists", PRD.exists())
if not PRD.exists():
    sys.exit(1)
prd = PRD.read_text(encoding="utf-8")


def section(num):
    m = re.search(rf"^## {num}\. .*?(?=^## |\Z)", prd, re.M | re.S)
    return m.group(0) if m else ""


# 1. Sections 1-20 present, in order
nums = [int(n) for n in re.findall(r"^## (\d+)\. ", prd, re.M)]
check("Sections 1-39 present in order", nums == list(range(1, 40)), str(nums))
check("Part I, II and III headings present", "# Part I. Requirements" in prd
      and "# Part II. Detailed specifications" in prd and "# Part III. Technical design" in prd)
check("Part III marked as proposed (stack awaits OQ-8)",
      re.search(r"# Part III\. Technical design\s+.*\*\*proposed\*\*", prd, re.S) and "OQ-8" in section(36))
# Branch addresses everywhere must match the §30 seed table
s30_2 = section(30)[section(30).index("### 30.2"):section(30).index("### 30.3")]   # branch table only
seed_addr = dict(re.findall(r"^\| (North|Central|South) \| [^|]+\| ([^|]+?) \|", s30_2, re.M))
want = {a.strip() for a in seed_addr.values()}
used_addr = set(re.findall(r"\d+ [A-Z][a-z]+ (?:Street|Road|Lane|Avenue), [A-Z][a-z]+", prd))
check("Every branch address matches the §30 seed", len(want) == 3 and used_addr <= want | {"9 Test Avenue, Midtown"},
      ", ".join(sorted(used_addr - want - {"9 Test Avenue, Midtown"})))

# 2. Decisions: D1-D7 approved with a date, D8-D15 proposed, nothing assumed
check("D1-D7 marked Approved with a date",
      all(re.search(rf"^\| D{i} \|.*\*\*Approved\*\* 2026-\d\d-\d\d", prd, re.M) for i in range(1, 8)))
check("D8-D15 marked Proposed (not approved)",
      all(re.search(rf"^\| D{i}( \*\((v2|hosting)\)\*)? \|.*\*\*Proposed\*\*", prd, re.M) for i in range(8, 16)))
check("No decision left as Assumed", "**Assumed**" not in prd)
defined_d = set(re.findall(r"^\| (D\d+)", prd, re.M))
used_d = set(re.findall(r"\b(D\d{1,2})\b", prd))
check("Every D-number used is in the register", used_d <= defined_d, ", ".join(sorted(used_d - defined_d)))

# 3. Non-goals: brief exclusions kept; WhatsApp booking no longer excluded
ng = section(4)
for label, pat in [("POS/payments", r"POS"), ("AI voice booking", r"voice"), ("mobile apps", r"mobile apps"),
                   ("inventory/payroll", r"Inventory, payroll"), ("marketplace", r"Marketplace")]:
    check(f"Non-goals still exclude {label}", re.search(pat, ng, re.I))
ng_rows = "\n".join(l for l in ng.splitlines() if l.startswith("| "))   # table rows only, not the intro text
check("Non-goals table no longer excludes 'WhatsApp self-booking'", "WhatsApp self-booking" not in ng_rows)
check("Non-goals keep live WhatsApp out of the prototype", re.search(r"Live WhatsApp Business API", ng))
check("Non-goals table has a Source column", re.search(r"^\| Out of scope \| Source \| Rationale \|", ng, re.M))

# 4. Roles and permissions include the Customer
check("Permissions header has 5 roles incl. Customer",
      re.search(r"^\| Action \| Owner \| Branch manager \| Receptionist.*\| Stylist \| Customer", prd, re.M))
rows = [r for r in re.findall(r"^\| [^|]+(?:\|[^|\n]*){5}\|$", section(6), re.M) if not r.startswith("|---")]
bad_rows = [r[:40] for r in rows if r.count("|") != 7]
check("Every permissions row has 5 role cells", not bad_rows, "; ".join(bad_rows))

# 5. Acceptance criteria AC-01..AC-21 each defined exactly once; every AC referenced exists
ac_defs = re.findall(r"^\| (?:\*\*)?(AC-\d+)", section(15), re.M)
expected_ac = [f"AC-{i:02d}" for i in range(1, 22)]
check("AC-01..AC-21 each defined once", sorted(ac_defs) == expected_ac,
      f"{len(ac_defs)} defined; dupes: {sorted({a for a in ac_defs if ac_defs.count(a) > 1}) or 'none'}")
used_ac = set(re.findall(r"\bAC-(\d+)\b(?!\.\d)", prd))   # AC-24.5 etc. are story-level criteria, not PRD ACs
check("Every AC referenced is defined", all(f"AC-{int(a):02d}" in expected_ac for a in used_ac))

# 6. Open questions referenced exist
oq_defs = set(re.findall(r"^\| (OQ-\d+)", prd, re.M))
oq_used = set(re.findall(r"\b(OQ-\d+)\b", prd))
check("Every OQ referenced is in the table", oq_used <= oq_defs, ", ".join(sorted(oq_used - oq_defs)))

# 7. User stories: v1 has US-01..22, v2 plans US-23..32; nothing else referenced
v1_us = set(re.findall(r"^### (US-\d+)", US_V1.read_text(encoding="utf-8"), re.M)) if US_V1.exists() else set()
planned = set(re.findall(r"^\| (US-\d+) \|", section(15), re.M))
check("Stories US-01..US-32 found in the stories file", v1_us == {f"US-{i:02d}" for i in range(1, 33)}, str(len(v1_us)))
check("Planned stories US-23..US-32 listed", planned == {f"US-{i}" for i in range(23, 33)}, str(sorted(planned)))
refs = set()
for m in re.finditer(r"US-(\d+)((?:[,–-]\s?\d+)*)", prd):
    refs.add(int(m.group(1)))
    refs.update(int(x) for x in re.findall(r"\d+", m.group(2)))
check("Every story referenced exists or is planned", all(1 <= n <= 32 for n in refs),
      ", ".join(str(n) for n in sorted(refs) if not 1 <= n <= 32))

# 8. Every Day 2 Must scenario ranked exactly once in the tiers
must = re.findall(r"^\| (SC-\d+b?) \| Must \|", WF.read_text(encoding="utf-8"), re.M)
tier_rows = re.findall(r"^\| \*\*[ABCD]: [^\n]*", section(17), re.M)
tier_ids = []
for row in tier_rows:
    cell = row.split("|")[2]
    for m in re.finditer(r"SC-(\d+b?)((?:, \d+b?)*)", cell):
        tier_ids.append("SC-" + m.group(1))
        tier_ids += ["SC-" + x.strip() for x in m.group(2).split(",") if x.strip()]
missing = [s for s in must if s not in tier_ids]
dupes = sorted({s for s in tier_ids if tier_ids.count(s) > 1})
check("All 28 Day 2 Must scenarios ranked exactly once", len(must) == 28 and not missing and not dupes,
      f"missing: {missing or 'none'}; duplicates: {dupes or 'none'}")
for d in range(4, 11):
    check(f"Plan row for Day {d}", re.search(rf"^\| {d} \|", section(17), re.M))

# 9. Error names: every UPPER_SNAKE code used in the PRD is listed in the §12 table
codes_12 = set(re.findall(r"`([A-Z][A-Z_]{5,})`", section(12)))
KEYWORDS = {"RESTART"}   # words a customer types in the chat (§22), not error names
KEYWORDS |= {"DATABASE_URL", "TEST_DATABASE_URL", "SESSION_SECRET", "APP_TIMEZONE_DEFAULT", "APP_CLOCK", "NODE_ENV", "SIMULATOR_ENABLED", "DATABASE_URL_UNPOOLED"}
KEYWORDS |= {"ISODOW"}  # SQL weekday function (§37.6)  # .env settings (§37, §39)
codes_all = set(re.findall(r"`([A-Z][A-Z_]{5,})`", prd)) - KEYWORDS
check("Every error name used is in the §12 table", codes_all <= codes_12, ", ".join(sorted(codes_all - codes_12)))

# 10. Local links and images resolve
broken = []
for target in re.findall(r"\]\(([^)#\s]+)\)", prd):
    if target.startswith("http"):
        continue
    if not (PRD.parent / target).resolve().exists():
        broken.append(target)
check("All local links and images resolve", not broken, ", ".join(broken))

# 11. Founder review and honesty
fq = re.search(r"### Questions for Razeen(.*?)### Sign-off", prd, re.S)
check("Founder questions (>=5)", fq and len(re.findall(r"^\d+\. ", fq.group(1), re.M)) >= 5)
boxes = re.findall(r"^- \[ \] ", prd, re.M)
check("Sign-off checklist (>=10 boxes, none ticked)", len(boxes) >= 10 and "- [x]" not in prd, str(len(boxes)))
check("Status says not yet approved", re.search(r"Not yet approved", prd))
check("WhatsApp described as simulated", prd.count("simulated") >= 5)
bad = re.findall(r"\b(we validated|interviews showed|participants said|customers told us|tests? passed)\b", prd, re.I)
check("No claims of validation or passing tests", not bad, ", ".join(bad))
for line in prd.splitlines():
    # allowed: warnings ("no", "not", "never", K5) and the M6 measure that counts "revenue" labels
    if re.search(r"\brevenue\b", line, re.I) and not re.search(r"\bno\b|not|never|K5|\"revenue\" ", line, re.I):
        check("'revenue' only in a warning context", False, line.strip()[:80])
        break
else:
    check("'revenue' only in a warning context", True)
phones = re.findall(r"\+91[-\s]?\d[\d\s-]{8,}\d", prd)
real = [p for p in phones if not re.sub(r"\D", "", p).startswith("91900000")]
check("Only fake-range phone numbers", not real, ", ".join(real))

# 12. Part II consistency
br = re.findall(r"^\| (BR-\d{3}) \|", prd, re.M)
check("Business rules BR-xxx unique and numbered without gaps",
      br and br == [f"BR-{i:03d}" for i in range(1, len(br) + 1)], f"{len(br)} rules")
pt = re.findall(r"^\| (PT-\d{3}) \|", prd, re.M)
check("Permission tests PT-xxx unique and numbered without gaps",
      pt and pt == [f"PT-{i:03d}" for i in range(1, len(pt) + 1)], f"{len(pt)} tests")
gaps_open = re.search(r"### 23\.13 Gaps found and how they were resolved", prd)
check("§23 gaps are recorded with their resolution", gaps_open)

# Seed: recount §30.7 appointment tables and compare with the §30.8 expected summary
s30 = section(30)
STATES = {"`booked`": "booked", "`completed`": "completed", "`no_show`": "no_show",
          "`rescheduled`": "rescheduled", "`cancelled`": "cancelled"}
counted = {}
for branch, prefix in (("North", "N"), ("Central", "A")):
    rows = re.findall(rf"^\| ({prefix}\d\d) \|([^\n]*)$", s30, re.M)
    c = dict(booked=0, completed=0, late=0, notlate=0, salon=0, no_show=0, rescheduled=0, desk=0, wa=0)
    for _id, rest in rows:
        cells = [x.strip() for x in rest.split("|")]
        source, state, detail = cells[5], cells[6], cells[7]
        st = STATES.get(state)
        if st == "cancelled":
            c["salon" if "Salon" in detail else "late" if "late**" in detail else "notlate"] += 1
        elif st:
            c[st] += 1
        c["wa" if source == "WhatsApp" else "desk"] += 1
    counted[branch] = (c, len(rows))
m = re.search(r"\*\*South:\*\* S01, [^,]+, [^,]+, [^,]+, [^,]+, Desk, `completed`", s30)
counted["South"] = (dict(booked=0, completed=1 if m else 0, late=0, notlate=0, salon=0, no_show=0,
                         rescheduled=0, desk=1 if m else 0, wa=0), 1 if m else 0)
mismatch = []
for branch, (c, n) in counted.items():
    row = re.search(rf"^\| {branch} \| ([^\n]*)$", section(30)[section(30).index("### 30.8"):], re.M)
    if not row:
        mismatch.append(f"{branch}: no summary row"); continue
    v = [x.strip() for x in row.group(1).split("|")][:9]
    expect = [c["booked"], c["completed"], c["late"], c["notlate"], c["salon"], c["no_show"], c["rescheduled"], n]
    got = [int(x) for x in v[:8]]
    if got != expect or v[8] != f"{c['desk']} / {c['wa']}":
        mismatch.append(f"{branch}: table {v} vs counted {expect} {c['desk']}/{c['wa']}")
check("§30.8 summary matches a recount of the §30.7 seed rows", not mismatch, "; ".join(mismatch))
completed_total = sum(c["completed"] for c, _ in counted.values())
check("Feedback request count in §30.8 equals completed rows",
      re.search(rf"= \*\*{completed_total}\*\*", s30), f"completed rows = {completed_total}")

# Audit 2026-11-20 safeguards: meaning, not only structure
DUR = {"Haircut": 45, "Hair colour": 120, "Bridal makeup": 180}
active = {}
rows = re.findall(r"^\| ([ANS]\d\d) \| ([A-Za-z]+ \d+) \| (\d\d:\d\d) \| (ST\d) \| [^|]+\| ([A-Za-z ]+?) \| [^|]+\| `(\w+)` \|", s30, re.M)
clash = []
for rid, day, hhmm, sty, svc, state in rows:
    if state not in ("booked", "completed"):
        continue
    h, m = map(int, hhmm.split(":")); start = h * 60 + m; end = start + DUR[svc.strip()]
    for oid, (os_, oe) in active.get((sty, day), {}).items():
        if start < oe and os_ < end:
            clash.append(f"{oid}/{rid}")
    active.setdefault((sty, day), {})[rid] = (start, end)
check("No two active seed bookings overlap for one stylist (§30.7)", rows and not clash, ", ".join(clash) or f"{len(rows)} rows")
check("Stored phone examples are digits-only E.164 (no '+91-' in JSON or the data dictionary)",
      not re.search(r'"(?:from|to)": "\+91-', prd) and not re.search(r"^\| (?:phone_e164|whatsapp_number) \|[^\n]*\+91-", prd, re.M))
check("No client-set via_search flag (slot token instead)", "via_search" not in prd and "slot_token" in prd)
if US_V1.exists():
    _us = US_V1.read_text(encoding="utf-8")
    keys_ok = all("slot token" in (re.search(rf"\*\*{ac}[^\n]*", _us) or [""])[0] for ac in ("AC-19.3", "AC-25.5"))
    check("AC-19.3 and AC-25.5 list the same slot keys (incl. slot token)", keys_ok)

figs = re.findall(r"!\[Figure (\d+)\.", prd)
check("Figures 1-7 each embedded exactly once (incl. architecture 5-7)", sorted(int(f) for f in figs) == list(range(1, 8)),
      str(sorted(int(f) for f in figs)))

# 13. Companion v2 stories (US-23..US-32)
US_V2 = ROOT / "docs/prd/salon-user-stories-and-acceptance.md"   # US-23..32 merged here
check("v2 stories file exists", US_V2.exists())
if US_V2.exists():
    us2 = US_V2.read_text(encoding="utf-8")
    parts = re.split(r"^### (US-\d+) — ", us2, flags=re.M)[1:]
    smap = {k: v for k, v in zip(parts[0::2], parts[1::2]) if int(k[3:]) >= 23}
    check("Stories US-23..US-32 each written once", sorted(smap) == [f"US-{i}" for i in range(23, 33)],
          str(sorted(smap)))
    no_gwt = [s for s, b in smap.items() if not all(re.search(rf"\b{w}\b", b) for w in ("Given", "When", "Then"))]
    check("Every v2 story has Given/When/Then", not no_gwt, ", ".join(no_gwt))
    idx = re.findall(r"^\| (US-\d+) \| [^|]+\| ([^|]+) \|", us2, re.M)
    idx_types = {s: t.strip() for s, t in idx}
    idx_types = {k: v for k, v in idx_types.items() if int(k[3:]) >= 23}
    check("Story index lists every v2 story", sorted(idx_types) == sorted(smap))
    head_types = {s: re.match(r".*\(([^)]*)\)\s*$", b.splitlines()[0]).group(1)
                  for s, b in smap.items() if re.match(r".*\(([^)]*)\)\s*$", b.splitlines()[0])}
    prd_types = {s: t.strip() for s, t in re.findall(r"^\| (US-\d+) \| [^|]+\| ([^|]+) \|$", section(15), re.M)}
    mism = [s for s in smap if not (head_types.get(s, "").split(",")[0:3] and
            set(re.findall(r"\b[HNEU]\b", head_types.get(s, ""))) ==
            set(re.findall(r"\b[HNEU]\b", idx_types.get(s, ""))) ==
            set(re.findall(r"\b[HNEU]\b", prd_types.get(s, ""))))]
    check("Story types agree: heading, index and PRD §15.3", not mism, ", ".join(mism))
    eu = [s for s, t in idx_types.items() if re.search(r"\b[EU]\b", t)]
    check("At least 5 v2 edge/unauthorized stories", len(eu) >= 5, str(len(eu)))
    for i in range(13, 22):
        check(f"AC-{i} covered by a v2 story", re.search(rf"^\| AC-{i} [^\n]*US-\d+", us2, re.M))
    # Seed consistency: ST2 is at North only Tue-Thu, so no North test for ST2 on Fri-Mon
    bad_days = [l.strip()[:70] for l in (us2 + prd).splitlines()
                if "ST2" in l and "North" in l and re.search(r"\b(Friday|Saturday|Sunday|Monday)\b", l)
                and "Known issue in v1" not in l and "G-10" not in l and "Fixed in the revision" not in l   # notes that report the v1 mistake
                # allowed: ST2 at Central on those days, or a test that expects the booking to be refused
                and not re.search(r"Central|refused|STAFF_NOT_ON_SHIFT_AT_BRANCH", l)]
    check("No test puts ST2 at North on Fri-Mon (seed: North Tue-Thu)", not bad_days, " | ".join(bad_days))
    check("No receptionist at North is used (seed has none)", "R-North" not in us2 + prd)
    phones2 = re.findall(r"\+91[-\s]?\d[\d\s-]{8,}\d", us2)
    check("v2 stories use only fake-range phone numbers",
          all(re.sub(r"\D", "", p).startswith("91900000") for p in phones2))

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
