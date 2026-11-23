"""Day 4 design checks: the brief's required files and acceptance conditions.

Run from the day-04 folder (or anywhere):  python scripts/check_day04_design.py
Reads files only; changes nothing.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # day-04
PRD = ROOT.parent / "day-03" / "docs" / "prd" / "salon-mvp-prd-v1.md"
FILES = {
    "wireframes": ROOT / "docs" / "design" / "salon-wireframes.md",
    "architecture": ROOT / "docs" / "architecture" / "salon-architecture.md",
    "erd": ROOT / "docs" / "architecture" / "salon-erd.mmd",
    "api": ROOT / "docs" / "architecture" / "salon-api-contracts.md",
}
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" -> {detail}" if detail else ""))


# 1. Required files
for key, path in FILES.items():
    check(f"Required file exists: {path.relative_to(ROOT)}", path.exists())
if not all(p.exists() for p in FILES.values()):
    raise SystemExit(f"\n{sum(results)}/{len(results)} checks passed")
txt = {k: p.read_text(encoding="utf-8") for k, p in FILES.items()}
wf, arch, erd, api = txt["wireframes"], txt["architecture"], txt["erd"], txt["api"]
REPORT = ROOT / "docs" / "daily-reports" / "day-04.md"
report = REPORT.read_text(encoding="utf-8") if REPORT.exists() else ""
# Recorded command output in the report (```-blocks) is evidence, not prose: it is left out of the text scans.
report_prose = re.sub(r"```.*?```", "", report, flags=re.S)
ALL = {"wireframes": wf, "architecture": arch, "erd": erd, "api": api, "report": report_prose}


def section(text, start, end):
    """Text between two headings; empty (so the check FAILS cleanly) if a heading is missing."""
    i = text.find(start)
    if i < 0:
        return ""
    j = text.find(end, i + len(start))
    return text[i:j if j >= 0 else len(text)]


def entity(name):
    i = erd.find(f"    {name} {{")
    return erd[i:erd.find("}", i)] if i >= 0 else ""
prd = PRD.read_text(encoding="utf-8") if PRD.exists() else ""

# 2. Wireframes: at least 7 named screens, mobile booking, required screens
screens = re.findall(r"^## (W\d+)\. (.+)$", wf, re.M)
check("At least 7 named screens or flows", len(screens) >= 7, f"{len(screens)} found")
nums = [int(s[0][1:]) for s in screens]
check("Screens numbered W1..Wn without gaps", nums == list(range(1, len(nums) + 1)))
titles = " ".join(t.lower() for _, t in screens)
for need in ["sign-in", "onboarding", "branch selector", "staff and services",
             "working hours", "branch calendar", "appointment creation", "cancellation"]:
    check(f"Brief screen present: {need}", need in titles)
w7 = section(wf, "## W7.", "## W8.")
w7_mobile = w7[w7.find("Mobile (375 px)"):] if "Mobile (375 px)" in w7 else ""
parts = {"phone lookup": "Customer phone", "new customer": "Create customer", "service": "← Service",
         "stylist and time": "← Stylist and time", "free times": "Free times", "confirm": "Check and book",
         "note": "Note (optional)", "slot taken error": "STAFF_CONFLICT", "duplicate phone": "DUPLICATE_PHONE",
         "no free times": "No free times", "booked value label": "not collected"}
miss = [k for k, v in parts.items() if v not in w7_mobile]
check("Mobile booking layout complete (lookup, new customer, service, stylist, time, confirm, note, errors)",
      not miss, ", ".join(miss) or "all parts present")
w6 = section(wf, "## W6.", "## W7.")
check("Mobile and desktop calendar layouts present (W6)", "Desktop" in w6 and "Mobile (375 px)" in w6)
blocks = re.findall(r"```text\n(.*?)```", wf, re.S)
check("Every wireframe block exists and is non-empty", len(blocks) >= 15 and all(b.strip() for b in blocks),
      f"{len(blocks)} blocks")
# A block is a phone frame when its first frame line is a border no wider than 37 characters (one frame)
# or two such borders side by side. EVERY frame line in it must then be 37 (or 37 + 1 + 37) wide.
phone_blocks = [b for b in blocks
                if any(re.fullmatch(r"\+-{1,40}\+( \+-{1,40}\+)?", l) for l in b.splitlines()[:3])]
wide = []
for b in phone_blocks:
    for l in b.splitlines():
        if l.startswith(("|", "+")) and len(l) not in (37, 75):
            wide.append(l)
mobile_blocks = re.findall(r"^[^\n]*Mobile[^\n]*\n```text\n(.*?)```", wf, re.S | re.M)
for b in mobile_blocks:
    for l in b.splitlines():
        if l.startswith(("|", "+")) and len(l) not in (37, 75):
            wide.append(l)
check("Every phone frame is exactly phone-width (37 characters, or two side by side)",
      len(phone_blocks) >= 8 and len(mobile_blocks) >= 4 and not wide,
      wide[0][:50] if wide else f"{len(phone_blocks)} phone blocks + {len(mobile_blocks)} 'Mobile' blocks measured")

# 3. ERD: brief tables, keys, FKs, indexes, isolation
brief_tables = ["orgs", "memberships", "branches", "branch_access", "staff", "services",
                "shifts", "customers", "appointments", "appointment_events"]
entities = set(re.findall(r"^    (\w+) \{$", erd, re.M))
missing = [t for t in brief_tables if t not in entities]
check("ERD has all 10 brief tables", not missing, ", ".join(missing) or "all present")
check("ERD is a Mermaid erDiagram", re.search(r"^erDiagram$", erd, re.M) is not None)
no_pk = [e for e in entities
         if " PK" not in erd[erd.index(f"    {e} {{"):erd.index("}", erd.index(f"    {e} {{"))]]
check("Every ERD table has a primary key", not no_pk, ", ".join(no_pk) or "all have PK")
check("ERD marks foreign keys (FK)", erd.count(" FK") >= 20, f"{erd.count(' FK')} FK markers")
fk_lines = re.findall(r'^        uuid (\w+) (?:PK,)?FK(?:,UK)?(?: "([^"]*)")?$', erd, re.M)
not_comp = [col for col, note in fk_lines
            if col not in ("org_id", "user_id") and not (note or "").startswith(f"(org_id, {col}) ->")]
check("Every reference between tenant tables is a composite (org_id, x) foreign key",
      not not_comp, ", ".join(sorted(set(not_comp))) or f"{len(fk_lines)} FK columns checked")
check("ERD lists indexes", len(re.findall(r"^%%  idx_\w+ +ON ", erd, re.M)) >= 5)
check("ERD states the isolation strategy (org_id + composite FKs)",
      "ISOLATION STRATEGY" in erd and "UNIQUE (org_id, id)" in erd and "FOREIGN KEY (org_id, branch_id)" in erd)
tenant = [e for e in entities if e not in ("users", "session", "orgs", "login_attempts")]  # global tables
no_org = [e for e in tenant
          if "org_id" not in erd[erd.index(f"    {e} {{"):erd.index("}", erd.index(f"    {e} {{"))]]
check("Every tenant table has org_id", not no_org, ", ".join(no_org) or "all tenant tables")
rels = re.findall(r"^    (\w+) [|o}{]+--[|o}{]+ (\w+) :", erd, re.M)
rel_names = {x for pair in rels for x in pair}
check("Every relationship names known tables", len(rels) >= 20 and rel_names <= entities, ", ".join(sorted(rel_names - entities)))

# 4. Conflict prevention and transactions
check("Exclusion constraint for stylist overlap (with btree_gist)",
      "no_stylist_overlap" in arch and "EXCLUDE USING gist" in arch and "btree_gist" in arch)
check("Half-open range '[)' allows back-to-back bookings", "'[)'" in arch and "back-to-back" in arch)
check("Only booked/completed occupy time", "WHERE (status IN ('booked', 'completed'))" in arch)
check("Transaction strategy for create, reschedule and cancel",
      all(h in arch for h in ["### 6.3 Create", "### 6.4 Reschedule", "### 6.5 Cancel"]) and "BEGIN" in arch and "COMMIT" in arch)
check("23P01 mapped by constraint name", "23P01" in arch and "STAFF_CONFLICT" in arch)
check("Isolation level choice explained", "READ COMMITTED" in arch and "SERIALIZABLE" in arch)

# 5. Architecture content the brief asks for
for h in ["Tenant scoping", "Authorization", "Booking strategy", "Stack and authentication"]:
    check(f"Architecture section: {h}", h in arch)
adrs = re.findall(r"^### ADR-(\d\d) ", arch, re.M)
check("ADRs present and numbered (>= 5)", len(adrs) >= 5 and adrs == [f"{i:02d}" for i in range(1, len(adrs) + 1)],
      f"{len(adrs)} ADRs")
adr_blocks = re.split(r"^### ADR-\d\d ", arch[arch.find("## 13."):], flags=re.M)[1:]
fields = ["**Status.**", "**Context.**", "**Decision.**", "**Alternatives.**", "**Consequences.**"]
weak = [f"ADR-{i + 1:02d}" for i, b in enumerate(adr_blocks) if not all(f in b for f in fields)]
check("Every ADR has Status, Context, Decision, Alternatives, Consequences", adr_blocks and not weak,
      ", ".join(weak) or f"{len(adr_blocks)} ADRs complete")
check("Founder summary and glossary present", "## Founder summary" in arch and "Glossary" in arch)
check("Chosen auth documented", "express-session" in arch and "bcryptjs" in arch)

# 6. Founder sign-off before implementation
check("Founder sign-off requested before implementation",
      "Founder sign-off requested" in arch and "No feature code will be written until this is signed" in arch)
check("Every document's status line says it awaits sign-off",
      all(re.search(r"(?im)^.*status.*sign-off", t) for t in (wf, arch, erd, api)))
claim = re.compile(
    r"\b(was|were|has been|have been|is|are) (built|implemented|deployed|tested|installed|verified|signed off|"
    r"rendered|confirmed|approved|live)\b"
    r"|\b(\d+/\d+|checks?|tests?|all) passed\b|\b(ran|deployed|rendered|signed off|went live)\b"
    r"|\binstalled(?! mobile)\b|\bapproved\b|\btested\b"
    # "works" only as a result claim about the product, not "a stylist works at North"
    r"|\b(it|app|site|demo|server|code|everything|this|prototype|database|sign-in|booking|login)\s+works\b"
    r"|\bworks\s+(fine|now|online|correctly|on vercel|on neon|end to end)\b", re.I)
# Not a claim: a whole negation or plan ("not yet run", "to be checked", "pending", "planned"), a [YOU] to-do,
# behaviour words ("signed in", "passed in as a parameter"), or the PRD's own dated approval of D1-D7.
VERBS = (r"(built|implemented|deployed|tested|installed|verified|signed|rendered|confirmed|approved|run|ran|"
         r"passed|live|works?|done|connected|sent|written|checked|re-run)")
safe = re.compile(
    r"\b(not|never|nothing|no|n't)\b(\W+\w+){0,3}?\W+(yet\W+)?(been\W+)?" + VERBS + r"\b"
    r"|\bto be (checked|run|done|confirmed|tested)\b|\bpending\b|\bplanned\b|\[YOU\]"
    r"|\bsigned in\b|\bpassed (in|as|into)\b|approved by Razeen on 2026-11-14"
    r"|\b(approve|approval|reported approved)\b.*\b(or drop|or change|evidence pending|needs?|asks?)\b", re.I)
# A claim is proven when it points to a saved evidence file, or ends with "Full output:" and a code block follows.
raw_report_lines = report.splitlines()
proven_lines = {l for i, l in enumerate(raw_report_lines) if l.rstrip().endswith("Full output:")
                and i + 1 < len(raw_report_lines) and raw_report_lines[i + 1].strip().startswith("```")
                and i + 2 < len(raw_report_lines) and raw_report_lines[i + 2].strip() not in ("", "```")}
def evidence_ok(l):
    files = re.findall(r"docs/evidence/[\w.-]+", l)
    if not files or not all((ROOT / m).exists() for m in files):
        return False
    text = "".join((ROOT / m).read_text(encoding="utf-8", errors="replace") for m in files if not m.endswith(".png"))
    # every "n/m" result the line claims must appear in the evidence it names
    return all(n in text for n in re.findall(r"\b\d+/\d+\b", l))
claims = [f"{name}: {l.strip()[:70]}" for name, t in ALL.items() for l in t.splitlines()
          if claim.search(l) and not safe.search(l) and l not in proven_lines and not evidence_ok(l)]
check("No unproven claim that something was built, run, installed or verified (all files)",
      not claims, claims[0] if claims else "")

# 7. API contracts
check("API: error shape documented", '"error": "STAFF_CONFLICT"' in api)
check("API: org_id never accepted from the client",
      re.search(r"^\| Organization \| \*\*Never\*\* accepted from the client", api, re.M) is not None)
used = set(re.findall(r"`([A-Z][A-Z_]{5,})`", api + arch + wf)) | set(re.findall(r"\(([A-Z][A-Z_]{5,})\)", wf))
prd_names = set(re.findall(r"`([A-Z][A-Z_]{5,})`", prd[prd.find("## 12."):prd.find("## 13.")])) if prd else set()
new_names = {"VALIDATION_FAILED", "CUSTOMER_CONFLICT", "WHATSAPP_BOOKING_LIMIT", "STAFF_NOT_ASSIGNED_TO_BRANCH",
             "MOVE_AFTER_START"}
not_words = {"APP_CLOCK", "SESSION_SECRET", "DATABASE_URL", "APP_ORIGIN", "COMMIT", "DELETE", "UPDATE", "ISODOW",
             "META_VERIFY_TOKEN", "WHATSAPP_ALLOWED_SENDERS"}  # settings and SQL words
unknown = used - prd_names - new_names - not_words
check("Every error name is in PRD §12 or the new-names list", not unknown, ", ".join(sorted(unknown)))
check("New error names listed in API §3", all(n in section(api, "## 3.", "## 4.") for n in new_names))

# 8. Data safety
everything = "\n".join(ALL.values())
phones = re.findall(r"(?<![\d-])(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?!\d)", everything)
bad = [p for p in phones if not re.fullmatch(r"(91)?90000000\d\d", re.sub(r"\D", "", p))]
check("Only fake-range phone numbers (all files)", not bad, ", ".join(sorted(set(bad))))
rev = [l for l in everything.splitlines() if re.search(r"\b(revenue|sales|income|earnings)\b", l, re.I)
       and not re.search(r"\b(never|not)\b|\bno (revenue|sales|income|screen)\b|isn't|cannot", l, re.I)]
check("'revenue', 'sales', 'income' only in a warning context (all files)", not rev, rev[0][:80] if rev else "")

# Seed values used in examples (PRD §30) — audit B8, B12
w5 = section(wf, "## W5.", "## W6.")
check("W5 hours match the seed (Central Tue–Sun 10:00–20:00, Monday closed)",
      "Mon  [ ] Closed" in w5 and "[20:00]" in w5 and "[19:00]" not in w5)
check("Day-view examples close at 20:00 (seed)", '"close": "20:00"' in api and '"close": "19:00"' not in api)
check("Closure name matches the seed ('Diwali (test label)')",
      "Diwali (test label)" in wf and not re.search(r"Diwali \(test\)", everything))
w3 = section(wf, "## W3.", "## W4.")
check("W3 never shows BM-North with Central (seed: North only)",
      not any("BM-North" in l and "Central" in l for l in w3.splitlines()) and "BM-North (Branch mgr)" not in w3)
check("Reschedule reason is customer or salon_initiated (PRD §24.14)",
      "reschedule_reason IN ('customer','salon_initiated')" in erd and "Reason (optional)" not in wf
      and 'reason: "customer" \\| "salon_initiated"' in api
      and not any("/reschedule" in l and "reason?" in l for l in api.splitlines()))
resch = [l for l in api.splitlines() if l.startswith("| POST | `/api/appointments/:id/reschedule`")]
check("R9: reschedule row is valid Markdown (6 cells; '|' inside a cell escaped)",
      len(resch) == 1 and len(re.findall(r"(?<!\\)\|", resch[0])) == 7)
check("Slot search returns exactly the AC-19.3 keys",
      "{ branch, stylist, start, end, address, map_url, slot_token }" in api)

# 9. Day 4 audit critical fixes stay fixed (A1-A4)
r = arch[arch.find("### 6.4"):arch.find("### 6.5")]
check("A1: reschedule refuses a booking that has started", "< old.start_at" in r and "MOVE_AFTER_START" in r)
check("A1: W8 offers Reschedule only before the start", "| Reschedule | `booked` and start not passed |" in wf)
check("A2: shifts saved per branch, never all branches at once",
      "/api/branches/:branchId/staff/:stylistId/shifts" in api and "/api/staff/:id/shifts" not in api)
check("A3: online cookie works behind Vercel's proxy (trust proxy)", "trust proxy" in arch)
tok = entity("slot_tokens")
check("A4: slot tokens stored and single use (PRD §9.5 rule 8)",
      all(x in tok for x in ("searched_by", "service_id", "expires_at", "used_at")) and "used_at IS NULL" in arch)

# 10. Wireframe boxes are straight (every |...| line as wide as its block's +---+ border)
ragged = []
for b in blocks:
    borders = [len(l) for l in b.splitlines() if re.fullmatch(r"\+-+\+", l)]
    if not borders:
        continue
    w = max(set(borders), key=borders.count)
    ragged += [l for l in b.splitlines() if l.startswith("|") and l.endswith("|") and len(l) != w]
check("Wireframe boxes are straight", not ragged, ragged[0][:60] if ragged else "all lines match their border")

# 11. Audit round 2 fixes stay fixed (M1-M10)
check("M1: sign-off list asks Razeen about F1-F10", "**F1–F10**" in section(arch, "## 12.", "## 13.")
      and re.search(r"^\| F9 \|", arch, re.M) is not None and re.search(r"^\| F10 \|", arch, re.M) is not None)
check("M3: a moved booking is recorded as Desk by the mover", "source = 'front_desk', created_by = ctx.membershipId" in arch)
check("M3: WhatsApp bookings show 'WhatsApp bot' as creator (label, no account)",
      "WhatsApp bot" in arch and "created_by_label" in api and "\"WhatsApp bot\"" in api)
check("M4: fixed test clock never freezes token expiry or sign-in counting", "expires_at > $real_now" in arch)
check("M5: both databases run in UTC", "SET timezone = 'UTC'" in arch)
check("M6: archived branch / inactive stylist or service cannot be booked", "inactive service also count as missing" in arch)
check("M7: moves are same-branch only (no slot_token on reschedule)",
      "same branch only" in arch and "slot_token?" not in api)
check("M8: a double tap by one customer answers 'already booked'", "already_booked" in arch)
check("M9: PUT /api/customers/:id restored", "| PUT | `/api/customers/:id` |" in api)
check("M10: first sign-in forces a password change (W1b + server rule)",
      "W1b" in wf and "password_change_required" in arch and "One-time password" in wf)
check("Stylists don't see prices (PRD §24.9)", "`price` is left out for stylists" in api)

# 12. Audit round 3 fixes (C1, R1-R8) and the developer's later decisions (R-1, D10-R2) stay fixed
check("C1: the simulator ignores a 'to' number from the browser; owner and branch managers only",
      "any `to` number sent by the browser is ignored" in arch and "**No `to`:**" in api
      and "O, BM *(simulator only" in api and "WHERE org_id = $1" in api)
check("C1/D10-R2: real WhatsApp webhook needs a valid signature", "X-Hub-Signature-256" in arch and "X-Hub-Signature-256" in api)
check("R1: the Tue 1 Dec bookings are labelled as seed rows B01 and B02",
      wf.count("seed rows **B01 and B02**") == 2 and "not in the §30 seed" not in wf)
check("R2: absence reason required; F9 lists the extra items",
      "`reason` required, 1–80 characters" in api and "`setup_complete` in `/api/auth/me`" in arch
      and "nine groups, about 25 items" in arch)
check("R3: password flow lines up (W1b asks for the one-time password; 422, not 401; flag in /me)",
      "One-time password you were given" in wf and "\"must_change_password\": false" in api
      and "`422 VALIDATION_FAILED` (wrong current password" in api and "W1b[W1b New password]" in wf)
check("R4: 'already booked' lookup runs after ROLLBACK; used token remembers its booking",
      "ROLLBACK first" in arch and "appointment_id" in entity("slot_tokens"))
check("R5: real clock for tokens; history ordered by a sequence number",
      "used_at = $real_now" in arch and "int seq" in entity("appointment_events") and "$real_now" in section(arch, "### ADR-07", "### ADR-08"))
check("R6: a move cannot go to an inactive stylist", "(audit R6)" in section(arch, "### 6.4", "### 6.5"))
check("R7: photo upload exempt from the JSON-only rule", "multipart/form-data" in arch and "multipart/form-data" in api)
check("R8: 15-minute grid checked after check 2", "then the 15-minute grid" in arch and "OUTSIDE_BOOKING_WINDOW" in api)
check("R-1: branch managers run their own branch (hours, closures, staff)",
      "own branch (decision R-1)" in arch and "| POST | `/api/branches/:id/closures` | O; BM *(own branch, R-1)*" in api)
check("F10 lists the developer's decisions R-1, S-1, D10-R2 for Razeen",
      all(x in section(arch, "| F10 |", "## 12.") for x in ("**R-1**", "**S-1**", "**D10-R2**")))

# 13. Audit of 2026-11-20 (UI to now): K1, D6, S1-S5 stay fixed
check("K1: the founder summary and sign-off list disclose the UI prototype made before sign-off",
      "Please read first — what already exists" in arch and "**The UI prototype made before this sign-off**" in arch
      and "No feature code is written today" not in arch)
check("D6: the ERD can find the salon from Meta's phone_number_id", "meta_phone_number_id" in entity("orgs"))
check("S1: webhook signature checked on the raw body with a constant-time compare",
      "express.raw" in api and "timingSafeEqual" in api and "raw** request body" in arch)
check("S2: each Meta message id is handled once", "wamid" in entity("whatsapp_inbound") and "ON CONFLICT DO NOTHING" in api)
check("S3: the server's own allowed-senders list", "WHATSAPP_ALLOWED_SENDERS" in api and "allowed-senders list" in arch)
check("S4/S5: a branch manager cannot switch off or re-role someone shared with another branch",
      "works at the BM's branch alone" in api and "BM-North `PUT /api/staff/st-2` with `active: false`" in api)

print(f"\n{sum(results)}/{len(results)} checks passed")
