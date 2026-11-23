"""Swimlane flowchart (who does what) for the Day 2 salon workflow.
Writes an SVG and a draw.io file with identical layout. Sources: Day 2 docs only
(walkthrough §2, role journeys §3, scenarios §4, state model §5, decisions §8)."""
import sys, textwrap, html, json
from pathlib import Path

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

# ---------------- lanes ----------------
LEFT, LANE_W, TOP = 96, 244, 20
O, B, R, S, K, X = range(6)
LANES = [
    ("OWNER", "Owner / operations manager", "whole organisation, all branches", "#F1EFE8", "#5F5E5A"),
    ("BRANCH MANAGER", "Branch manager", "only their assigned branch(es)", "#FAEEDA", "#854F0B"),
    ("RECEPTIONIST", "Receptionist (front desk)", "their branch; proposal D1", "#E6F1FB", "#185FA5"),
    ("STYLIST", "Stylist", "own schedule only", "#FBEAF0", "#993556"),
    ("SYSTEM", "System: checks and saved results", "runs automatically", "#EEEDFE", "#534AB7"),
    ("SYSTEM", "System: rejections", "nothing is saved", "#FCEBEB", "#A32D2D"),
]
HEAD_H = 74
W = LEFT + 6 * LANE_W + 30
def lane_cx(c): return LEFT + c * LANE_W + LANE_W / 2
def bound(i): return LEFT + (i + 1) * LANE_W   # right edge of lane i

STYLE = {
    "state": ("#E1F5EE", "#0F6E56"),
    "err": ("#FCEBEB", "#A32D2D"),
    "note": ("#FFFFFF", "#888780"),
    "pill": ("#FFFFFF", "#2C2C2A"),
}

# ---------------- nodes ----------------
# (id, row, col, kind, text)
N = []
def n(i, r, c, k, t): N.append(dict(id=i, row=r, col=c, kind=k, text=t))

BANDS = [
    ("1  Set up the salon (owner, once)", 0, 5),
    ("2  Start of each day", 6, 8),
    ("3  Book an appointment (receptionist; a branch manager can do the same)", 9, 16),
    ("4  Safety checks: the system runs all 5 on every new booking and every move", 17, 22),
    ("5  Before the visit: the customer changes the booking", 23, 25),
    ("6  The salon changes plans: closure, absence, stylist leaves -> 'Needs action'", 26, 30),
    ("7  The visit", 31, 35),
    ("8  End of the week", 36, 38),
]

# 1 setup
n("o_start", 0, O, "pill", "START: owner signs up")
n("o_org", 1, O, "act", "Create the organisation + 3 branches (North, Central, South) with weekly opening hours")
n("k_org", 1, K, "sys", "Organisation saved, O1 is the owner. Every record carries the organisation ID (SC-01)")
n("o_svc", 2, O, "act", "Add services: Haircut 45 min, Hair colour 120 min, Bridal 180 min")
n("o_inv", 3, O, "act", "Invite staff: each person gets a role AND a list of branches (SC-02)")
n("k_deny", 3, K, "sys", "Deny by default: no branch list = sees no branch data")
n("o_shift", 4, O, "act", "Set each stylist's shifts per branch (e.g. ST2: North Tue-Thu, Central Fri-Sun)")
n("k_sh", 4, K, "dec", "Shift inside the branch's opening hours?")
n("x_sh", 4, X, "err", "SHIFT_OUTSIDE_BRANCH_HOURS: not saved (SC-03)")
n("k_shok", 5, K, "sys", "Shift saved for that branch")
# 2 start of day
n("b_morn", 6, B, "act", "Morning: open today's calendar for MY branch; check who is in")
n("t_sched", 6, S, "act", "Open 'My schedule': own bookings at every branch, branch name on each; customer phone hidden (SC-05)")
n("b_abs", 7, B, "dec", "Is a stylist absent today?")
n("b_mark", 8, B, "act", "Mark the absence (e.g. ST1 sick at 08:30) (SC-18)")
n("k_absblock", 8, K, "sys", "New bookings for that stylist today are refused (STAFF_ABSENT)")
# 3 booking
n("r_start", 9, R, "pill", "Customer phones or walks in")
n("r_find", 10, R, "act", "Search for the customer by phone number")
n("k_ph", 10, K, "dec", "Phone already in this organisation?")
n("x_dup", 10, X, "err", "*If staff still try to add it as new: DUPLICATE_PHONE; the existing record is offered (SC-28)")
n("r_new", 11, R, "act", "Create the customer (name + phone only)")
n("k_use", 11, K, "sys", "Use the existing customer: one record per phone across all branches (K7)")
n("r_pick", 12, R, "act", "Pick service -> stylist -> time (walk-in: start now) (SC-04, SC-24)")
n("r_free", 13, R, "dec", "Free slot at THIS branch?")
n("r_area", 14, R, "act", "Type the area name, e.g. 'Northtown' (no GPS) (K9, P7)")
n("k_slots", 14, K, "sys", "Free slots from ALL branches, matching area first. Free/busy only, no customer names or phones (SC-26, 27, 30)")
n("r_choose", 15, R, "act", "Choose a slot; a walk-in may be booked at another branch (D6)")
n("r_book", 16, R, "act", "Press 'Book'")
# 4 checks
n("k1", 17, K, "dec", "Allowed to book at this branch?")
n("x1", 17, X, "err", "403 wrong branch / 404 other organisation (SC-20)")
n("k2", 18, K, "dec", "Start time not already past?")
n("x2", 18, X, "err", "START_IN_PAST (SC-24)")
n("k3", 19, K, "dec", "Branch open for the WHOLE service, no closure?")
n("x3", 19, X, "err", "BRANCH_CLOSED or OUTSIDE_BRANCH_HOURS (SC-07, SC-16)")
n("k4", 20, K, "dec", "Stylist present and on shift at THIS branch?")
n("x4", 20, X, "err", "STAFF_ABSENT or STAFF_NOT_ON_SHIFT_AT_BRANCH (SC-08, SC-18)")
n("k5", 21, K, "dec", "Stylist free at ALL branches? (database also stops two at once)")
n("x5", 21, X, "err", "STAFF_CONFLICT, shows the clashing time (SC-09, 10, 11)")
n("k_booked", 22, K, "state", "BOOKED: on the branch calendar and the stylist's day (SC-04)")
n("x_rej", 22, X, "err", "REJECTED: nothing saved, reason shown, slot stays free")
# 5 changes
n("r_cancel_q", 23, R, "dec", "Customer wants to cancel?")
n("k_cancel", 23, K, "state", "CANCELLED: reason 'customer'; marked late if under 24 h; row kept, slot free again (SC-12)")
n("r_move_q", 24, R, "dec", "Customer wants a different time?")
n("r_move", 25, R, "act", "Reschedule: choose the new time (same 5 safety checks)")
n("k_resch", 25, K, "state", "Old booking -> RESCHEDULED, linked to the new BOOKED one; not a cancellation. If a check fails, the original stays (SC-13, 19)")
# 6 needs action
n("o_close", 26, O, "act", "Add a closure, e.g. Diwali at Central (SC-16, SC-17)")
n("k_closed", 26, K, "sys", "Closure saved. New bookings in that period -> BRANCH_CLOSED")
n("o_leave", 27, O, "act", "Deactivate a stylist who leaves: can't log in; past bookings keep their name (SC-22)")
n("k_needs", 28, K, "sys", "NEEDS ACTION list: affected future bookings stay BOOKED; nothing is cancelled automatically (D5)")
n("b_fix", 29, B, "dec", "Another stylist or time works? (owner, BM or receptionist)")
n("k_salon", 29, K, "state", "CANCELLED: reason 'salon_initiated'; not counted against the customer (SC-18)")
n("b_moveit", 30, B, "act", "Move it (reschedule rules; history kept)")
n("r_call", 30, R, "act", "Phone the customer to explain (by hand; no automatic messages in the MVP)")
# 7 visit
n("r_arr", 31, R, "dec", "Customer arrived?")
n("b_noshow", 32, B, "act", "After the start time: mark NO_SHOW (SC-14)")
n("t_do", 32, S, "act", "Read the customer's style record, then do the service (SC-29)")
n("k_ns", 33, K, "dec", "Start time passed?")
n("x_early", 33, X, "err", "TOO_EARLY_FOR_NO_SHOW: not saved")
n("t_style", 33, S, "act", "Update the style record, text only, e.g. 'clipper 2 sides, 0 at the bottom' (P6)")
n("b_late", 34, B, "note", "If a service runs late: move the NEXT booking first. The system never stretches over it (SC-25)")
n("k_noshow", 34, K, "state", "NO_SHOW saved, with who marked it and when")
n("r_done", 35, R, "act", "After the end time: mark COMPLETED (a stylist cannot)")
n("k_done", 35, K, "state", "COMPLETED")
n("x_final", 35, X, "note", "Final states never change: INVALID_STATE_TRANSITION (SC-15)")
# 8 week
n("o_sum", 36, O, "act", "Open the weekly summary")
n("k_sum", 36, K, "sys", "Per branch: booked, completed, cancelled (late / not late / salon), no-show, rescheduled + 'Booked value (not collected)'; never 'revenue' (SC-23)")
n("o_plan", 37, O, "act", "Plan next week: shifts, closures, staff")
n("o_end", 38, O, "pill", "END: next week starts again at step 2")

# ---------------- edges ----------------
# (src, dst, label, opts)
E = []
def e(s, d, label="", **o): E.append(dict(s=s, d=d, label=label, **o))
e("o_start", "o_org"); e("o_org", "k_org"); e("o_org", "o_svc"); e("o_svc", "o_inv")
e("o_inv", "k_deny"); e("o_inv", "o_shift"); e("o_shift", "k_sh")
e("k_sh", "k_shok", "Yes"); e("k_sh", "x_sh", "No", exit="right", red=True)
e("x_sh", "o_shift", "fix and retry", red=True, loop=True)
e("k_shok", "b_morn", "every day"); e("k_shok", "t_sched", "every day")
e("b_morn", "b_abs"); e("b_abs", "b_mark", "Yes"); e("b_mark", "k_absblock")
e("b_abs", "r_start", "No: open for customers", exit="right")
e("k_absblock", "k_needs", "their bookings", via=K)
e("r_start", "r_find"); e("r_find", "k_ph")
e("k_ph", "k_use", "Yes"); e("k_ph", "r_new", "No", exit="left")
e("k_ph", "x_dup", "Yes*", exit="right", red=True)
e("x_dup", "k_use", red=True)
e("r_new", "r_pick"); e("k_use", "r_pick")
e("r_pick", "r_free"); e("r_free", "r_area", "No"); e("r_free", "r_book", "Yes", exit="right")
e("r_area", "k_slots"); e("k_slots", "r_choose"); e("r_choose", "r_book")
e("r_book", "k1")
for a, b2, x in [("k1", "k2", "x1"), ("k2", "k3", "x2"), ("k3", "k4", "x3"), ("k4", "k5", "x4"), ("k5", "k_booked", "x5")]:
    e(a, b2, "Yes"); e(a, x, "No", exit="right", red=True); e(x, "x_rej", exit="right", bus=True, red=True)
e("x_rej", "r_pick", "try another time", via=K - 1 + 1, red=True)
e("k_booked", "r_cancel_q")
e("r_cancel_q", "k_cancel", "Yes", exit="right"); e("r_cancel_q", "r_move_q", "No")
e("r_move_q", "r_move", "Yes"); e("r_move", "k_resch")
e("r_move_q", "r_arr", "No", exit="left")
e("k_resch", "r_arr", "new booking")
e("o_close", "k_closed"); e("k_closed", "k_needs", "existing bookings"); e("o_leave", "k_needs", "their future bookings")
e("k_needs", "b_fix"); e("b_fix", "b_moveit", "Yes"); e("b_fix", "k_salon", "No", exit="right")
e("b_moveit", "r_call"); e("k_salon", "r_call")
e("r_arr", "b_noshow", "No", exit="left"); e("r_arr", "t_do", "Yes", exit="right")
e("b_noshow", "k_ns"); e("k_ns", "k_noshow", "Yes"); e("k_ns", "x_early", "No", exit="right", red=True)
e("t_do", "t_style"); e("t_do", "b_late", "runs late?", dashed=True)
e("t_style", "r_done"); e("r_done", "k_done")
e("o_sum", "k_sum"); e("k_sum", "o_plan", "read it"); e("o_plan", "o_end")
e("k_done", "k_sum", "all states counted", dashed=True, via=K)

# ---------------- sizing ----------------
CH, LH, FS = 6.6, 15.5, 12.5
for nd in N:
    k = nd["kind"]
    if k == "dec":
        lines = textwrap.wrap(nd["text"], 20)
        nd["w"], nd["h"] = 204, max(70, len(lines) * LH + 40)
    else:
        lines = textwrap.wrap(nd["text"], 28)
        nd["w"], nd["h"] = 200, max(40, len(lines) * LH + 16)
    nd["lines"] = lines
byid = {nd["id"]: nd for nd in N}

ROWS = max(nd["row"] for nd in N) + 1
GAP, BAND_GAP = 50, 40
row_h = [max([nd["h"] for nd in N if nd["row"] == r] or [40]) for r in range(ROWS)]
band_of = {}
for bi, (_, a, b) in enumerate(BANDS):
    for r in range(a, b + 1):
        band_of[r] = bi
row_top, y = [], TOP + HEAD_H + 46
for r in range(ROWS):
    if r > 0:
        y += GAP + (BAND_GAP if band_of[r] != band_of[r - 1] else 0)
    row_top.append(y); y += row_h[r]
CH_BOTTOM = y + 40
for nd in N:
    nd["cx"] = lane_cx(nd["col"]); nd["cy"] = row_top[nd["row"]] + row_h[nd["row"]] / 2
def bot(r): return row_top[r] + row_h[r]
def gap_below(r): return (bot(r) + row_top[r + 1]) / 2 if r + 1 < ROWS else bot(r) + 24
def gap_above(r): return gap_below(r - 1) if r > 0 else row_top[r] - 24
def port(nd, side):
    x, y, w, h = nd["cx"], nd["cy"], nd["w"], nd["h"]
    return {"top": (x, y - h / 2), "bottom": (x, y + h / 2), "left": (x - w / 2, y), "right": (x + w / 2, y)}[side]

TR = [6, -6, 12, -12, 18, -18, 3, -3]
used = {}
def track(key):
    i = used.get(key, 0); used[key] = i + 1
    return TR[i % len(TR)]

for ed in E:
    s, d = byid[ed["s"]], byid[ed["d"]]
    sx, sy = s["cx"], s["cy"]
    dx = d["cx"]
    exit_ = ed.get("exit", "bottom")
    if s["row"] == d["row"] and ed.get("loop"):
        p0 = port(s, "bottom"); gy = gap_below(s["row"]) + track(("g", s["row"]))
        ed["sides"] = ("bottom", "bottom"); pb = port(d, "bottom")
        ed["pts"] = [p0, (sx, gy), (pb[0], gy), pb]; continue
    if s["row"] == d["row"]:
        if d["col"] > s["col"]:
            p0, p1 = port(s, "right"), port(d, "left"); ed["sides"] = ("right", "left")
        else:
            p0, p1 = port(s, "left"), port(d, "right"); ed["sides"] = ("left", "right")
        ed["pts"] = [p0, (p1[0], p0[1])]; continue
    ed["sides"] = (exit_, "top")
    p1 = port(d, "top")
    if ed.get("bus"):
        p0 = port(s, "right"); cx = bound(X) - 2; gy = gap_above(d["row"])
        ed["pts"] = [p0, (cx, p0[1]), (cx, gy), (dx, gy), p1]; continue
    if exit_ == "bottom":
        p0 = port(s, "bottom")
        between = [m for m in N if m["col"] == s["col"] and min(s["row"], d["row"]) < m["row"] < max(s["row"], d["row"])]
        if d["col"] == s["col"] and d["row"] > s["row"] and not between:
            ed["pts"] = [p0, p1]; continue
        gy1 = gap_below(s["row"]) + track(("g", s["row"]))
        if d["row"] == s["row"] + 1:
            ed["pts"] = [p0, (sx, gy1), (dx, gy1), p1]; continue
        if "via" in ed: b = ed["via"]
        elif d["col"] > s["col"]: b = s["col"]
        elif d["col"] < s["col"]: b = s["col"] - 1
        else: b = s["col"]
        cx = bound(b) + track(("c", b))
        gy2 = gap_above(d["row"]) + track(("g", d["row"] - 1))
        ed["pts"] = [p0, (sx, gy1), (cx, gy1), (cx, gy2), (dx, gy2), p1]
    else:
        p0 = port(s, exit_)
        b = s["col"] if exit_ == "right" else s["col"] - 1
        cx = bound(b) + track(("c", b))
        gy2 = gap_above(d["row"]) + track(("g", d["row"] - 1))
        ed["pts"] = [p0, (cx, p0[1]), (cx, gy2), (dx, gy2), p1]

# ---------------- permissions table ----------------
PERM = [
    ("Create organisation, branches, opening hours, services", "Yes", "No", "No", "No"),
    ("Invite staff, give roles and branches", "Yes", "No", "No", "No"),
    ("Set stylist shifts", "Yes, all", "Own branch", "No", "No"),
    ("Add closures (holidays)", "Yes", "-", "No", "No"),
    ("Mark a stylist absent", "Yes", "Own branch", "No", "No"),
    ("Book, move, cancel appointments", "Yes, all", "Own branch", "Own branch", "No"),
    ("Search free slots at all branches; book a walk-in there (D6)", "Yes", "Yes", "Yes", "No"),
    ("Mark no-show / completed", "Yes", "Yes", "Yes", "No"),
    ("Sort out the 'Needs action' list", "Yes", "Yes", "Yes", "No"),
    ("Find a customer by phone, see the phone number", "Yes", "Yes", "Yes", "No (hidden)"),
    ("Style record (D7)", "Read + edit", "Read + edit", "Read only", "Own clients: read + edit"),
    ("Open another branch's calendar", "Yes", "No (403)", "No (403)", "No"),
    ("Weekly summary", "Yes", "-", "-", "No"),
]
T_TOP = CH_BOTTOM + 30
T_ROW = 26
T_COLS = [LEFT, LEFT + 2 * LANE_W]  # first col spans 2 lanes
T_W = 6 * LANE_W
role_w = (T_W - 2 * LANE_W) / 4
H = T_TOP + 50 + T_ROW * (len(PERM) + 1) + 60

# ---------------- SVG ----------------
esc = lambda t: html.escape(t, quote=True)
o = []
o.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}" font-family="Segoe UI, Arial, sans-serif">')
o.append('<defs>'
         '<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#444441"/></marker>'
         '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#A32D2D"/></marker>'
         '<marker id="ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#888780"/></marker>'
         '</defs>')
o.append(f'<rect x="0" y="0" width="{W:.0f}" height="{H:.0f}" fill="#FFFFFF"/>')
# lanes
for i, (_, title, sub, fill, stroke) in enumerate(LANES):
    x = LEFT + i * LANE_W
    o.append(f'<rect x="{x}" y="{TOP}" width="{LANE_W}" height="{CH_BOTTOM - TOP:.0f}" fill="{fill}" fill-opacity="0.28" stroke="{stroke}" stroke-opacity="0.5"/>')
    o.append(f'<rect x="{x}" y="{TOP}" width="{LANE_W}" height="{HEAD_H}" fill="{fill}" stroke="{stroke}"/>')
    tl = textwrap.wrap(title, 24)
    for j, t in enumerate(tl):
        o.append(f'<text x="{x + LANE_W / 2}" y="{TOP + 22 + j * 17}" text-anchor="middle" font-size="14" font-weight="700" fill="#2C2C2A">{esc(t)}</text>')
    o.append(f'<text x="{x + LANE_W / 2}" y="{TOP + 22 + len(tl) * 17 + 2}" text-anchor="middle" font-size="11.5" fill="#444441">{esc(sub)}</text>')
o.append(f'<rect x="0" y="{TOP}" width="{LEFT}" height="{HEAD_H}" fill="#FFFFFF" stroke="#888780"/>')
o.append(f'<text x="{LEFT / 2}" y="{TOP + 42}" text-anchor="middle" font-size="12" font-weight="700" fill="#2C2C2A">STEP</text>')
# bands
for bi, (title, a, b) in enumerate(BANDS):
    y0 = row_top[a] - (GAP / 2 + (BAND_GAP if a > 0 else 0) / 2) if a > 0 else TOP + HEAD_H
    y1 = bot(b) + GAP / 2 + (BAND_GAP / 2 if b < ROWS - 1 else 0) if b < ROWS - 1 else CH_BOTTOM
    if a > 0:
        o.append(f'<line x1="0" y1="{y0:.1f}" x2="{LEFT + 6 * LANE_W}" y2="{y0:.1f}" stroke="#2C2C2A" stroke-width="1.4" stroke-dasharray="8 5"/>')
    o.append(f'<rect x="0" y="{y0:.1f}" width="{LEFT}" height="{y1 - y0:.1f}" fill="#F1EFE8" stroke="#888780"/>')
    num, rest = title.split("  ", 1)
    o.append(f'<text x="{LEFT / 2}" y="{y0 + 34:.1f}" text-anchor="middle" font-size="26" font-weight="700" fill="#2C2C2A">{num}</text>')
    for j, t in enumerate(textwrap.wrap(rest, 13)):
        o.append(f'<text x="{LEFT / 2}" y="{y0 + 56 + j * 14:.1f}" text-anchor="middle" font-size="11" fill="#2C2C2A">{esc(t)}</text>')
    # band title across the chart
    o.append(f'<rect x="{LEFT + 4}" y="{y0 + 4:.1f}" width="{len(title) * 7.2 + 50:.0f}" height="17" fill="#FFFFFF" fill-opacity="0.92"/>')
    o.append(f'<text x="{LEFT + 8}" y="{y0 + 16:.1f}" font-size="12.5" font-weight="700" fill="#2C2C2A">STEP {esc(title)}</text>')
# edges (under nodes)
for ed in E:
    col = "#A32D2D" if ed.get("red") else ("#888780" if ed.get("dashed") else "#444441")
    mk = "ar" if ed.get("red") else ("ag" if ed.get("dashed") else "a")
    pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in ed["pts"])
    dash = ' stroke-dasharray="6 4"' if ed.get("dashed") else ""
    o.append(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="1.5"{dash} marker-end="url(#{mk})"/>')
for ed in E:
    if not ed["label"]: continue
    (x0, y0), side = ed["pts"][0], ed["sides"][0]
    col = "#A32D2D" if ed.get("red") else "#2C2C2A"
    if side == "bottom": x, y, anc = x0 + 6, y0 + 14, "start"
    elif side == "right": x, y, anc = x0 + 5, y0 - 6, "start"
    else: x, y, anc = x0 - 5, y0 - 6, "end"
    tw = len(ed["label"]) * 6.4
    rx = x if anc == "start" else x - tw
    o.append(f'<rect x="{rx - 2:.1f}" y="{y - 11:.1f}" width="{tw + 4:.1f}" height="14" fill="#FFFFFF" fill-opacity="0.9" rx="3"/>')
    o.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anc}" font-size="11.5" font-weight="700" fill="{col}">{esc(ed["label"])}</text>')
# nodes
def colours(nd):
    k = nd["kind"]
    if k in STYLE: return STYLE[k]
    return LANES[nd["col"]][3], LANES[nd["col"]][4]
for nd in N:
    fill, stroke = colours(nd)
    x, y, w, h, k = nd["cx"], nd["cy"], nd["w"], nd["h"], nd["kind"]
    if k == "dec":
        o.append(f'<polygon points="{x},{y - h / 2} {x + w / 2},{y} {x},{y + h / 2} {x - w / 2},{y}" fill="{fill}" stroke="{stroke}" stroke-width="1.6"/>')
    elif k == "pill":
        o.append(f'<rect x="{x - w / 2}" y="{y - h / 2}" width="{w}" height="{h}" rx="{h / 2}" fill="{fill}" stroke="{stroke}" stroke-width="2.2"/>')
    elif k == "note":
        o.append(f'<rect x="{x - w / 2}" y="{y - h / 2}" width="{w}" height="{h}" rx="4" fill="{fill}" stroke="{stroke}" stroke-width="1.3" stroke-dasharray="5 3"/>')
    else:
        rx = 14 if k == "state" else 4
        sw = 2.2 if k == "state" else 1.4
        o.append(f'<rect x="{x - w / 2}" y="{y - h / 2}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')
    ls = nd["lines"]; y0 = y - (len(ls) - 1) * LH / 2 + 4.5
    bold = ' font-weight="700"' if k in ("pill", "state") else ""
    for j, t in enumerate(ls):
        o.append(f'<text x="{x}" y="{y0 + j * LH:.1f}" text-anchor="middle" font-size="{FS}"{bold} fill="#2C2C2A">{esc(t)}</text>')
# key
ky = TOP - 2
# permissions table
o.append(f'<text x="{LEFT}" y="{T_TOP + 22}" font-size="17" font-weight="700" fill="#2C2C2A">Who can do what (from Day 2 role journeys, D1, D6, D7)</text>')
ty = T_TOP + 36
heads = ["Action"] + [LANES[i][1] for i in range(4)]
xs = [LEFT, LEFT + 2 * LANE_W] + [LEFT + 2 * LANE_W + role_w * (i + 1) for i in range(3)]
ws = [2 * LANE_W] + [role_w] * 4
for ri, row in enumerate([tuple(heads)] + PERM):
    yy = ty + ri * T_ROW
    for ci, cell in enumerate(row):
        if ri == 0:
            fill = "#FFFFFF" if ci == 0 else LANES[ci - 1][3]
        else:
            fill = "#FFFFFF" if ci == 0 else ("#E1F5EE" if cell.startswith(("Yes", "Own", "Read")) else ("#FCEBEB" if cell.startswith("No") else "#F1EFE8"))
        o.append(f'<rect x="{xs[ci]}" y="{yy}" width="{ws[ci]}" height="{T_ROW}" fill="{fill}" stroke="#B4B2A9"/>')
        anc, tx = ("start", xs[ci] + 8) if ci == 0 else ("middle", xs[ci] + ws[ci] / 2)
        fw = ' font-weight="700"' if ri == 0 else ""
        o.append(f'<text x="{tx}" y="{yy + 17}" text-anchor="{anc}" font-size="12"{fw} fill="#2C2C2A">{esc(cell)}</text>')
fy = ty + (len(PERM) + 1) * T_ROW + 22
o.append(f'<text x="{LEFT}" y="{fy}" font-size="11.5" fill="#444441">"-" = not planned for this role in the Day 2 documents. The receptionist role is proposal D1 (awaiting approval). D6 (cross-branch slot search) and D7 (shared customers, style records) were approved by Razeen on 2026-11-14.</text>')
o.append(f'<text x="{LEFT}" y="{fy + 18}" font-size="11.5" fill="#444441">Shapes: rounded pill = start/end; rectangle = action; diamond = yes/no question; thick rounded green = appointment state; red = rejected (nothing saved); dashed = note. Fictional data only.</text>')
o.append("</svg>")
(OUT / "swimlane.svg").write_text("\n".join(o), encoding="utf-8")

# ---------------- draw.io ----------------
cells, cid = [], [2]
def nid():
    cid[0] += 1; return f"c{cid[0]}"
def cell_v(value, x, y, w, h, style):
    i = nid()
    cells.append(f'<mxCell id="{i}" value="{esc(value)}" style="{style}" vertex="1" parent="1"><mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')
    return i
for i, (_, title, sub, fill, stroke) in enumerate(LANES):
    x = LEFT + i * LANE_W
    cell_v("", x, TOP, LANE_W, CH_BOTTOM - TOP, f"rounded=0;fillColor={fill};opacity=30;strokeColor={stroke};movable=0;")
    cell_v(f"<b>{esc(title)}</b><br><font style='font-size:11px'>{esc(sub)}</font>", x, TOP, LANE_W, HEAD_H, f"rounded=0;whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};fontSize=14;")
for bi, (title, a, b) in enumerate(BANDS):
    y0 = row_top[a] - (GAP / 2 + BAND_GAP / 2) if a > 0 else TOP + HEAD_H
    y1 = bot(b) + GAP / 2 + BAND_GAP / 2 if b < ROWS - 1 else CH_BOTTOM
    num, rest = title.split("  ", 1)
    cell_v(f"<b style='font-size:24px'>{num}</b><br>{esc(rest)}", 0, y0, LEFT, y1 - y0, "rounded=0;whiteSpace=wrap;html=1;fillColor=#F1EFE8;strokeColor=#888780;fontSize=11;verticalAlign=top;")
idmap = {}
for nd in N:
    fill, stroke = colours(nd); k = nd["kind"]
    base = f"whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};fontSize=12;"
    shape = {"dec": "rhombus;", "pill": "rounded=1;arcSize=50;strokeWidth=2;fontStyle=1;", "state": "rounded=1;strokeWidth=2;fontStyle=1;",
             "note": "rounded=0;dashed=1;"}.get(k, "rounded=0;")
    idmap[nd["id"]] = cell_v(nd["text"], nd["cx"] - nd["w"] / 2, nd["cy"] - nd["h"] / 2, nd["w"], nd["h"], shape + base)
SIDE = {"bottom": (0.5, 1), "top": (0.5, 0), "left": (0, 0.5), "right": (1, 0.5)}
for ed in E:
    col = "#A32D2D" if ed.get("red") else ("#888780" if ed.get("dashed") else "#444441")
    ex, ey = SIDE[ed["sides"][0]]; nx, ny = SIDE[ed["sides"][1]]
    st = (f"edgeStyle=none;rounded=0;html=1;endArrow=block;endFill=1;strokeColor={col};strokeWidth=1.5;fontSize=11;fontStyle=1;"
          f"exitX={ex};exitY={ey};exitDx=0;exitDy=0;entryX={nx};entryY={ny};entryDx=0;entryDy=0;" + ("dashed=1;" if ed.get("dashed") else ""))
    pts = "".join(f'<mxPoint x="{x:.1f}" y="{y:.1f}"/>' for x, y in ed["pts"][1:-1])
    arr = f'<Array as="points">{pts}</Array>' if pts else ""
    cells.append(f'<mxCell id="{nid()}" value="{esc(ed["label"])}" style="{st}" edge="1" parent="1" source="{idmap[ed["s"]]}" target="{idmap[ed["d"]]}">'
                 f'<mxGeometry relative="1" as="geometry">{arr}</mxGeometry></mxCell>')
# permissions table as one HTML cell
rows_html = "".join("<tr>" + "".join(f"<td style='border:1px solid #B4B2A9;padding:3px 6px'>{esc(c)}</td>" for c in r) + "</tr>" for r in PERM)
head_html = "<tr>" + "".join(f"<th style='border:1px solid #B4B2A9;padding:3px 6px'>{esc(h)}</th>" for h in heads) + "</tr>"
cell_v(f"<b style='font-size:16px'>Who can do what</b><table style='border-collapse:collapse;font-size:12px;width:100%'>{head_html}{rows_html}</table>",
       LEFT, T_TOP, T_W, T_ROW * (len(PERM) + 1) + 40, "text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;")
xml = ('<mxfile host="app.diagrams.net"><diagram name="Day 2 swimlane"><mxGraphModel dx="1600" dy="1200" grid="0" gridSize="10" page="0">'
       '<root><mxCell id="0"/><mxCell id="1" parent="0"/>' + "".join(cells) + "</root></mxGraphModel></diagram></mxfile>")
(OUT / "swimlane.drawio").write_text(xml, encoding="utf-8")
json.dump({"W": W, "H": H, "chart_bottom": CH_BOTTOM, "head": [TOP, TOP + HEAD_H],
           "bands": [[t, row_top[a] - (GAP / 2 + BAND_GAP / 2) if a > 0 else TOP + HEAD_H] for t, a, b in BANDS]},
          open(OUT / "layout.json", "w"))
print("nodes", len(N), "edges", len(E), "size", round(W), round(H))
