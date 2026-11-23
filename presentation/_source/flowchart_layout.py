"""Layout of the clickable system flowchart (SVG). Used by build_page.py.
Usage: python -I flowchart_layout.py <out.svg>"""
import sys, html
out = sys.argv[1]

W = 1510
LANES = {  # key: (label, cx, box width, x0, x1)
    "O": ("Owner", 260, 240, 130, 390),
    "F": ("Front desk\n(receptionist / branch manager)", 550, 260, 400, 700),
    "S": ("System\n(rules & database)", 845, 250, 710, 980),
    "E": ("Rejected\n(nothing saved)", 1120, 240, 990, 1250),
    "T": ("Stylist", 1380, 220, 1260, 1500),
}
TOP = 64  # content offset below title
COL = {
    "gray": ("#F1EFE8", "#5F5E5A", "#2C2C2A", "#444441"),
    "teal": ("#E1F5EE", "#0F6E56", "#085041", "#0F6E56"),
    "purple": ("#EEEDFE", "#534AB7", "#3C3489", "#3C3489"),
    "coral": ("#FAECE7", "#993C1D", "#712B13", "#993C1D"),
    "amber": ("#FDF3DC", "#9A6B12", "#6B4A0C", "#8A5F10"),
}
svg = []
nodes = {}

def esc(s): return html.escape(s, quote=False)

def node(nid, lane, cy, title, sub="", color="gray", h=None, code=False):
    _, cx, w, _, _ = LANES[lane]
    cy += TOP
    subs = [s for s in sub.split("\n") if s] if sub else []
    h = h or (34 + 16 * len(subs) if subs else 40)
    x, y = cx - w / 2, cy - h / 2
    fill, stroke, tc, sc = COL[color]
    rx = 18 if color == "purple" else 8
    svg.append(f'<g class="node" data-id="{nid}" tabindex="0" role="button" aria-label="{html.escape(title + (" " + sub.replace(chr(10), " ") if sub else ""))}">')
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="1"/>')
    lines = 1 + len(subs)
    ty = cy - (lines - 1) * 8
    font = 'font-family="Consolas,Courier New,monospace"' if code else 'font-family="Segoe UI,Arial,sans-serif"'
    svg.append(f'<text x="{cx}" y="{ty}" text-anchor="middle" dominant-baseline="central" {font} font-size="13" font-weight="600" fill="{tc}">{esc(title)}</text>')
    for i, s in enumerate(subs):
        svg.append(f'<text x="{cx}" y="{ty + 16 * (i + 1)}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="11.5" fill="{sc}">{esc(s)}</text>')
    svg.append('</g>')
    nodes[nid] = dict(cx=cx, cy=cy, l=x, r=x + w, t=y, b=y + h)

def P(nid, side):
    n = nodes[nid]
    return {"t": (n["cx"], n["t"]), "b": (n["cx"], n["b"]), "l": (n["l"], n["cy"]), "r": (n["r"], n["cy"])}[side]

def path(points, label=None, lpos=None, dashed=False):
    d = "M" + " L".join(f"{x} {y}" for x, y in points)
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    svg.append(f'<path d="{d}" fill="none" stroke="#5F5E5A" stroke-width="1.5"{dash} marker-end="url(#a)"/>')
    if label:
        lx, ly = lpos
        svg.append(f'<text x="{lx}" y="{ly}" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-style="italic" fill="#5F5E5A">{esc(label)}</text>')

def down(a, b, label=None):
    (x1, y1), (x2, y2) = P(a, "b"), P(b, "t")
    pts = [(x1, y1), (x2, y2 - 2)] if x1 == x2 else [(x1, y1), (x1, (y1 + y2) / 2), (x2, (y1 + y2) / 2), (x2, y2 - 2)]
    path(pts, label, (x1 + 6, y1 + 13))

def right(a, b, label=None):
    (x1, y1), (x2, y2) = P(a, "r"), P(b, "l")
    pts = [(x1, y1), (x2 - 2, y2)] if y1 == y2 else [(x1, y1), ((x1 + x2) / 2, y1), ((x1 + x2) / 2, y2), (x2 - 2, y2)]
    path(pts, label, (x1 + 5, y1 - 6))

def left(a, b, label=None):
    (x1, y1), (x2, y2) = P(a, "l"), P(b, "r")
    pts = [(x1, y1), (x2 + 2, y2)] if y1 == y2 else [(x1, y1), ((x1 + x2) / 2, y1), ((x1 + x2) / 2, y2), (x2 + 2, y2)]
    path(pts, label, (x2 + 8, y2 - 6))

PHASES = []
def phase(n, title, y0, y1, shade):
    PHASES.append((n, title, y0 + TOP, y1 + TOP, shade))

# ---------------- Phase 1: setup ----------------
phase(1, "Set up the salon\n(once)", 10, 440, True)
node("o1", "O", 50, "Create organization & branches", "weekly hours per day · timezone\narea names for search")
node("o2", "O", 135, "Add closures / holidays", "per branch, e.g. Diwali")
node("o3", "O", 210, "Add services", "duration · buffer · price")
node("o4", "O", 290, "Invite staff", "one role + assigned branches\n(no branches = no access)")
node("f1", "F", 375, "Set weekly shifts", "per stylist, per branch\n(owner or branch manager)")
node("s1", "S", 375, "Shift inside branch hours,", "and no overlap with a shift\nat another branch?", "purple")
node("e1", "E", 375, "SHIFT_OUTSIDE_BRANCH_HOURS", "or SHIFT_OVERLAP", "coral", code=True)
node("t1", "T", 375, "Shift saved", "stylist can be booked\nonly inside it", "teal")
down("o1", "o2"); down("o2", "o3"); down("o3", "o4")
down("o4", "f1")
right("f1", "s1"); right("s1", "e1", "no")
path([(P("s1", "b")[0], P("s1", "b")[1]), (P("s1", "b")[0], P("s1", "b")[1] + 16), (1380, P("s1", "b")[1] + 16), (1380, P("t1", "b")[1] + 2)], "yes", (P("s1", "b")[0] + 6, P("s1", "b")[1] + 13))

# ---------------- Phase 2: sign-in ----------------
phase(2, "Sign in &\naccess check\n(every request)", 450, 640, False)
node("f2", "F", 495, "Staff member signs in", "owner · manager · receptionist · stylist")
node("s2", "S", 495, "Session stores", "organization + role + branches", "teal")
node("s3", "S", 585, "Allowed for this role", "and this branch?", "purple")
node("e3", "E", 585, "403 own salon · 404 other salon", "attempt logged; no data shown", "coral")
right("f2", "s2"); down("s2", "s3"); right("s3", "e3", "no")
svg.append(f'<text x="{P("s3","l")[0]-8}" y="{P("s3","l")[1]+4}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-style="italic" fill="#5F5E5A">yes → continue</text>')

# ---------------- Phase 3: booking ----------------
phase(3, "Book an\nappointment", 650, 1330, True)
node("f3", "F", 695, "Client phones or walks in", "")
node("f4", "F", 775, "Find client by phone", "one record per phone,\nshared by all branches")
node("s4", "S", 775, "New client: phone already", "in this salon?", "purple")
node("e4", "E", 775, "DUPLICATE_PHONE", "existing client offered instead", "coral", code=True)
node("f5", "F", 870, "Choose service, stylist,", "start time")
node("f6", "F", 955, "Free slot at this branch?", "", "purple")
node("f7", "F", 1045, "Search other branches", "by service + typed area\nfree/busy only (no client data)")
node("f8", "F", 1135, "Submit booking", "")
node("s5", "S", 1135, "7 safety checks, in order", "access · not in past · not closed\nhours · not absent · on shift\nno overlap at any branch", "purple", h=104)
node("e5", "E", 1135, "Rejected with the reason", "403 · START_IN_PAST · BRANCH_CLOSED\nOUTSIDE_BRANCH_HOURS · STAFF_ABSENT\nSTAFF_NOT_ON_SHIFT_AT_BRANCH\nSTAFF_CONFLICT", "coral", h=104)
node("s6", "S", 1250, "Database: overlapping", "active booking? (final guard)", "purple")
node("e6", "E", 1250, "409 STAFF_CONFLICT", "same-second clash; rolled back", "coral", code=True)
node("s7", "S", 1312, "Saved as booked", "", "teal", h=36)
node("t3", "T", 1312, "Appears on My schedule", "all branches · no client phone", "teal")
down("f3", "f4"); right("f4", "s4", "new")
right("s4", "e4", "yes")
path([P("s4", "b"), (P("s4", "b")[0], P("s4", "b")[1] + 14), (P("f5", "r")[0] + 30, P("s4", "b")[1] + 14), (P("f5", "r")[0] + 30, P("f5", "r")[1]), (P("f5", "r")[0] + 2, P("f5", "r")[1])], "no → create", (P("s4", "b")[0] + 6, P("s4", "b")[1] + 12))
down("f4", "f5", "found"); down("f5", "f6"); down("f6", "f7", "no (branch full)")
lx = P("f6", "l")[0] - 14
path([P("f6", "l"), (lx, P("f6", "l")[1]), (lx, P("f8", "l")[1]), (P("f8", "l")[0] - 2, P("f8", "l")[1])], "yes", (lx - 24, P("f6", "l")[1] + 40))
down("f7", "f8", "pick a slot")
right("f8", "s5"); right("s5", "e5", "no")
down("s5", "s6", "all pass"); right("s6", "e6", "yes")
down("s6", "s7", "no"); right("s7", "t3")
svg.append(f'<text x="{P("s7","l")[0]-8}" y="{P("s7","l")[1]+4}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-style="italic" fill="#5F5E5A">also on the branch day calendar</text>')

# ---------------- Phase 4: what happens to a booking ----------------
phase(4, "After booking:\neach booking ends\nin one final state", 1340, 1830, False)
node("f9", "F", 1385, "Client wants another time", "(before start)")
node("s8", "S", 1385, "rescheduled → new booked", "same checks · one transaction\nold and new linked", "purple")
node("e8", "E", 1385, "Check fails:", "original booking unchanged", "coral")
node("f10", "F", 1475, "Client cancels", "(before start)")
node("s9", "S", 1475, "cancelled", "who · when · reason\nlate if under 24 h (client only)", "coral")
node("e9", "E", 1475, "After start time:", "CANCEL_AFTER_START", "coral")
node("f11", "F", 1565, "Client doesn't arrive", "")
node("s10", "S", 1565, "no_show", "only at or after start · who + when", "coral")
node("e10", "E", 1565, "Too early:", "TOO_EARLY_FOR_NO_SHOW", "coral")
node("t4", "T", 1645, "Does the service", "sees client's style record")
node("f12", "F", 1720, "Mark completed", "(at or after end time)")
node("s11", "S", 1720, "completed", "who + when", "teal")
node("t5", "T", 1720, "Updates style record", "text; follows client to\nany branch", "teal")
node("s12", "S", 1800, "Final states never change", "nothing is ever deleted", "gray")
right("f9", "s8"); right("s8", "e8", "no")
right("f10", "s9"); right("s9", "e9", "no")
right("f11", "s10"); right("s10", "e10", "no")
yb = P("t4", "b")[1] + 14
path([P("t4", "b"), (1380, yb), (550, yb), (550, P("f12", "t")[1] - 2)], "service finished", (1100, yb - 5))
right("f12", "s11"); right("s11", "t5")
svg.append(f'<text x="{P("s12","r")[0]+10}" y="{P("s12","r")[1]+4}" font-family="Consolas,Courier New,monospace" font-size="11.5" font-weight="600" fill="#712B13">any change → INVALID_STATE_TRANSITION</text>')

# ---------------- Phase 5: salon changes ----------------
phase(5, "Salon changes\n(closure or\nstylist absent)", 1840, 2120, True)
node("o5", "O", 1890, "Add a closure", "e.g. Central closed for Diwali")
node("f13", "F", 1965, "Record stylist absence", "e.g. sick today (branch manager)")
node("s13", "S", 1925, "No automatic cancelling", "affected bookings stay booked\nand go to the Needs action list", "amber", h=70)
node("e13", "E", 1925, "New bookings in that time blocked","BRANCH_CLOSED · STAFF_ABSENT", "coral")
node("f14", "F", 2065, "Work the Needs action list", "move / give to another stylist,\nor cancel as salon-initiated")
node("s14", "S", 2065, "Salon-initiated changes", "never counted as client late cancels", "teal")
path([P("o5", "r"), (690, P("o5", "r")[1]), (690, P("s13", "l")[1] - 10), (P("s13", "l")[0] - 2, P("s13", "l")[1] - 10)])
right("f13", "s13"); right("s13", "e13")
path([P("s13", "b"), (P("s13", "b")[0], P("s13", "b")[1] + 18), (P("f14", "r")[0] + 40, P("s13", "b")[1] + 18), (P("f14", "r")[0] + 40, P("f14", "t")[1] - 14), (550, P("f14", "t")[1] - 14), (550, P("f14", "t")[1] - 2)])
right("f14", "s14")

# ---------------- Phase 6: weekly summary ----------------
phase(6, "Weekly\nsummary", 2130, 2280, False)
node("s15", "S", 2205, "Weekly summary per branch", "booked · completed · no-show · rescheduled\ncancelled: late / not late / salon", "teal", h=70)
node("o6", "O", 2205, "Owner reviews Monday numbers", "\"Booked value (not collected)\"\nnever called revenue", "teal", h=70)
left("s15", "o6")

H = 2280 + TOP + 70

# ---------------- assemble ----------------
bg = []
for n, title, y0, y1, shade in PHASES:
    bg.append(f'<rect id="phase-{n}" x="10" y="{y0}" width="{W-20}" height="{y1-y0}" fill="{"#F8F7F3" if shade else "#FFFFFF"}" stroke="#E2E0D8" stroke-width="1"/>')
    lines = title.split("\n")
    by = (y0 + y1) / 2 - (len(lines) - 1) * 9 - 12
    bg.append(f'<circle cx="65" cy="{by-8}" r="13" fill="#0F6E56"/><text x="65" y="{by-8}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">{n}</text>')
    for i, l in enumerate(lines):
        bg.append(f'<text x="65" y="{by + 22 + i*18}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="12.5" font-weight="600" fill="#2C2C2A">{esc(l)}</text>')
lanehdr = []
for key, (label, cx, w, x0, x1) in LANES.items():
    lanehdr.append(f'<line x1="{x1+5}" y1="{TOP-6}" x2="{x1+5}" y2="{H-60}" stroke="#E2E0D8" stroke-width="1" stroke-dasharray="3 4"/>' if key != "T" else "")
    ls = label.split("\n")
    lanehdr.append(f'<rect x="{x0}" y="{TOP-44}" width="{x1-x0}" height="36" rx="6" fill="#0F4F4A"/>')
    for i, l in enumerate(ls):
        fy = TOP - 26 - (len(ls) - 1) * 7 + i * 14
        lanehdr.append(f'<text x="{(x0+x1)/2}" y="{fy}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="{13 if i==0 else 10.5}" font-weight="{700 if i==0 else 400}" fill="#FFFFFF">{esc(l)}</text>')
legend_y = H - 44
legend = [f'<text x="20" y="{legend_y+14}" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="600" fill="#2C2C2A">Key:</text>']
lx = 60
for col, txt in [("gray", "person does something"), ("purple", "system check / decision"), ("teal", "saved / success"),
                 ("coral", "rejected or lost booking"), ("amber", "needs a person to act")]:
    f, s, _, _ = COL[col]
    legend.append(f'<rect x="{lx}" y="{legend_y}" width="22" height="18" rx="4" fill="{f}" stroke="{s}"/><text x="{lx+28}" y="{legend_y+13}" font-family="Segoe UI,Arial,sans-serif" font-size="12" fill="#444441">{txt}</text>')
    lx += 60 + len(txt) * 6.4
legend.append(f'<text x="{W-20}" y="{legend_y+14}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11.5" fill="#5F5E5A">Source: PRD SALON-PRD-001 §5–§14 · all names fictional</text>')

head = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H+40}" viewBox="0 -40 {W} {H+40}" role="img">
<title>How the multi-branch salon booking system works</title>
<desc>Swimlane flowchart in six phases: setting up the salon, signing in with access checks, booking an appointment with client lookup, cross-branch search, seven safety checks and a database guard, what happens to each booking (reschedule, cancel, no-show, complete), salon changes that go to a Needs action list, and the weekly summary for the owner.</desc>
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#5F5E5A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
<rect x="0" y="-40" width="{W}" height="{H+40}" fill="#FFFFFF"/>
<text x="20" y="-12" font-family="Segoe UI,Arial,sans-serif" font-size="22" font-weight="700" fill="#0F4F4A">How the salon booking system works</text>
<text x="{W-20}" y="-12" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="12.5" fill="#5F5E5A">Multi-Branch Salon Management MVP · end-to-end flow by role</text>
'''
with open(out, "w", encoding="utf-8") as f:
    f.write(head + "\n".join(bg + lanehdr + svg + legend) + "\n</svg>\n")
print("svg written", W, "x", H + 40)
