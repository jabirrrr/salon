"""v2 DRAFT layout: a user-journey flowchart with one column per role
(owner, branch manager, receptionist, customer on WhatsApp, stylist on phone). No "System" column:
rules appear as plain-language checks inside the journey.
Based on the developer's answers of 2026-11-18. Not approved; the PRD does not match it yet.
Usage: python -I flowchart_v2_layout.py <out.svg>"""
import sys, html
out = sys.argv[1]

W = 1510
LANES = {  # key: (label, cx, box width, x0, x1)
    "O": ("Owner", 265, 240, 130, 400),
    "M": ("Branch manager", 545, 240, 410, 680),
    "R": ("Receptionist", 825, 240, 690, 960),
    "C": ("Customer\n(on WhatsApp)", 1105, 240, 970, 1240),
    "T": ("Stylist\n(on their phone)", 1375, 230, 1250, 1500),
}
TOP = 64
COL = {
    "gray": ("#F1EFE8", "#5F5E5A", "#2C2C2A", "#444441"),
    "teal": ("#E1F5EE", "#0F6E56", "#085041", "#0F6E56"),
    "purple": ("#EEEDFE", "#534AB7", "#3C3489", "#3C3489"),
    "coral": ("#FAECE7", "#993C1D", "#712B13", "#993C1D"),
    "amber": ("#FDF3DC", "#9A6B12", "#6B4A0C", "#8A5F10"),
}
LANE_HDR = {"O": "#0F4F4A", "M": "#1E5F74", "R": "#3C4E8C", "C": "#25803A", "T": "#7A4A8C"}
svg = []
nodes = {}

def esc(s): return html.escape(s, quote=False)

def node(nid, lane, cy, title, sub="", color="gray", h=None, dashed=False, w=None, cx=None):
    _, lcx, lw, _, _ = LANES[lane]
    w = w or lw; cx = cx or lcx
    cy += TOP
    subs = [s for s in sub.split("\n") if s] if sub else []
    h = h or (34 + 16 * len(subs) if subs else 40)
    x, y = cx - w / 2, cy - h / 2
    fill, stroke, tc, sc = COL[color]
    rx = 18 if color == "purple" else 8
    dash = ' stroke-dasharray="6 4"' if dashed else ""
    sw = 1.6 if (dashed or color == "purple") else 1
    svg.append(f'<g class="node" data-id="{nid}" tabindex="0" role="button" aria-label="{html.escape(title + (" " + sub.replace(chr(10), " ") if sub else ""))}">')
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{dash}/>')
    ty = cy - len(subs) * 8
    svg.append(f'<text x="{cx}" y="{ty}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="13" font-weight="600" fill="{tc}">{esc(title)}</text>')
    for i, s in enumerate(subs):
        svg.append(f'<text x="{cx}" y="{ty + 16 * (i + 1)}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="11.5" fill="{sc}">{esc(s)}</text>')
    svg.append('</g>')
    nodes[nid] = dict(cx=cx, cy=cy, l=x, r=x + w, t=y, b=y + h)

def P(nid, side):
    n = nodes[nid]
    return {"t": (n["cx"], n["t"]), "b": (n["cx"], n["b"]), "l": (n["l"], n["cy"]), "r": (n["r"], n["cy"])}[side]

def path(points, label=None, lpos=None, dashed=False, anchor="start"):
    d = "M" + " L".join(f"{x} {y}" for x, y in points)
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    svg.append(f'<path d="{d}" fill="none" stroke="#5F5E5A" stroke-width="1.5"{dash} marker-end="url(#a)"/>')
    if label:
        lx, ly = lpos
        svg.append(f'<text x="{lx}" y="{ly}" text-anchor="{anchor}" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-style="italic" fill="#5F5E5A">{esc(label)}</text>')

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
    path(pts, label, (x1 - 5, y1 - 6), anchor="end")

PHASES = []
def phase(n, title, y0, y1, shade):
    PHASES.append((n, title, y0 + TOP, y1 + TOP, shade))

# ---------------- Phase 1: set up ----------------
phase(1, "Set up the salon\n(once)", 10, 490, True)
node("o1", "O", 55, "Creates the branches", "opening hours · address + map pin\narea names for nearby search", h=66)
node("o2", "O", 145, "Adds closures / holidays", "per branch, e.g. Diwali")
node("o3", "O", 220, "Adds services", "duration · price")
node("o4", "O", 300, "Invites staff", "one role each + their branches\n(no branch = no access)")
node("m1", "M", 380, "Sets stylists' weekly shifts", "own branch (owner can too)\nfits hours? no clash elsewhere?")
node("m2", "M", 455, "Shift refused, reason shown", "outside opening hours, or clashes\nwith a shift at another branch", "coral", h=50)
node("t1", "T", 380, "Shift saved", "can only be booked inside it", "teal")
down("o1", "o2"); down("o2", "o3"); down("o3", "o4"); down("o4", "m1")
down("m1", "m2", "no")
path([P("m1", "r"), (P("t1", "l")[0] - 2, P("t1", "l")[1])], "yes", (P("m1", "r")[0] + 8, P("m1", "r")[1] - 6))

# ---------------- Phase 2: who sees what ----------------
phase(2, "Who can\nsee what", 500, 730, False)
node("o0", "O", 570, "Sees and edits every branch", "all calendars · all bookings\nall summaries", h=66)
node("m0", "M", 570, "Manages own branch only", "calendar · shifts · absences\nedits own branch bookings", h=66)
node("r0", "R", 570, "Books at own branch", "finds clients · books · moves · cancels\ncannot change hours or staff", h=66)
node("c0", "C", 570, "No login needed", "known by WhatsApp number\nsees only own bookings", h=66)
node("t0", "T", 570, "Signs in on phone", "own schedule + branch only\nno client phone numbers", h=66)
node("m9", "M", 680, "Opens another branch?", "blocked · attempt logged", "coral")

# ---------------- Phase 3: book, two doors ----------------
phase(3, "Book an\nappointment:\ntwo doors", 740, 1470, True)
node("r1", "R", 790, "Client walks in or phones", "")
node("r2", "R", 870, "Finds client by phone", "one record per phone, all branches\nnew number → creates client")
node("r3", "R", 990, "Searches free slots", "own branch first\nnearby branches if full")
node("r4", "R", 1115, "Picks a slot and books", "")
node("c1", "C", 790, "Messages the salon", "opens the salon's chat")
node("c2", "C", 870, "Known phone number?", "", "purple", w=200)
node("c2r", "C", 950, "Greets by name", "regular", w=112, cx=1043)
node("c2n", "C", 950, "Asks name, saves", "new client", w=112, cx=1170)
node("c3", "C", 1035, "Gets free slots + services", "near their area · time · branch · map\nnothing today → tomorrow's slots", h=66)
node("c4", "C", 1115, "Taps a slot to book", "no front desk approval")
down("r1", "r2"); down("r2", "r3"); down("r3", "r4")
down("c1", "c2")
path([(1043, P("c2", "b")[1]), (1043, P("c2r", "t")[1] - 2)], "regular", (1049, P("c2", "b")[1] + 13))
path([(1170, P("c2", "b")[1]), (1170, P("c2n", "t")[1] - 2)], "new", (1176, P("c2", "b")[1] + 13))
path([P("c2r", "b"), (1043, P("c3", "t")[1] - 2)]); path([P("c2n", "b"), (1170, P("c3", "t")[1] - 2)])
down("c3", "c4")
node("chk", "R", 1215, "Same safety check for both doors", "branch open · stylist on shift and not absent · not in the past\nstylist free at EVERY branch → never double-booked", "purple", h=66, w=540, cx=965)
path([P("r4", "b"), (P("r4", "b")[0], P("chk", "t")[1] - 2)])
path([P("c4", "b"), (P("c4", "b")[0], P("chk", "t")[1] - 2)])
node("r5", "R", 1320, "Refused, reason shown", "picks another slot", "coral", w=150, cx=880)
node("c5", "C", 1320, "Gets other free slots now", "time · branch · map", "amber", w=176, cx=1148)
node("m3", "M", 1410, "Sees it on the branch calendar", "WhatsApp bookings too", "teal")
node("r6", "R", 1410, "Booked", "on the branch day calendar", "teal")
node("c6", "C", 1410, "Confirmation on WhatsApp", "time · branch · stylist · map pin", "teal")
node("t3", "T", 1410, "On the stylist's phone", "schedule + which branch", "teal")
cb = P("chk", "b")[1]
path([(880, cb), (880, P("r5", "t")[1] - 2)], "taken / not allowed", (886, cb + 13))
path([(1148, cb), (1148, P("c5", "t")[1] - 2)], "taken", (1154, cb + 13))
path([(750, cb), (750, P("r6", "t")[1] - 2)], "free", (756, cb + 13))
path([(1015, cb), (1015, P("c6", "t")[1] - 2)], "free", (1021, cb + 13))
lx = 1243
path([P("c5", "r"), (lx, P("c5", "r")[1]), (lx, P("c4", "r")[1]), (P("c4", "r")[0] + 2, P("c4", "r")[1])], "taps another", (lx - 6, P("c4", "b")[1] + 14), anchor="end")
left("r6", "m3"); right("c6", "t3")

# ---------------- Phase 4: the visit ----------------
phase(4, "The visit and\nwhat happens\nto each booking", 1480, 1960, False)
node("r7", "R", 1530, "Moves the booking", "client wants another time\nsame checks · old + new linked")
node("r8", "R", 1620, "Cancels", "who · when · reason\n\"late\" if under 24 h")
node("r9", "R", 1705, "Marks no-show", "only after the start time")
node("r10", "R", 1790, "Marks completed", "at or after the end time", "teal")
node("r11", "R", 1895, "Final: never changes", "nothing is ever deleted")
node("c7", "C", 1575, "Move / cancel on WhatsApp?", "NOT DECIDED — ask Razeen", "amber", dashed=True)
node("t4", "T", 1530, "Client has style notes?", "", "purple", w=200)
node("t4r", "T", 1610, "Opens notes", "regular", w=112, cx=1316)
node("t4n", "T", 1610, "Starts new notes", "new client", w=112, cx=1440)
node("t5", "T", 1700, "Does the service", "")
node("t6", "T", 1790, "Writes or updates notes", "client ID + text + photo\n(photo only with consent)", h=66)
node("t7", "T", 1895, "Notes saved", "used at every branch", "teal")
path([(1316, P("t4", "b")[1]), (1316, P("t4r", "t")[1] - 2)], "regular", (1322, P("t4", "b")[1] + 13))
path([(1440, P("t4", "b")[1]), (1440, P("t4n", "t")[1] - 2)], "new", (1446, P("t4", "b")[1] + 13))
path([P("t4r", "b"), (1316, P("t5", "t")[1] - 2)]); path([P("t4n", "b"), (1440, P("t5", "t")[1] - 2)])
down("t5", "t6"); down("t6", "t7")
path([P("t5", "l"), (1105, P("t5", "l")[1]), (1105, P("r10", "r")[1]), (P("r10", "r")[0] + 2, P("r10", "r")[1])], "service finished", (1111, P("t5", "l")[1] + 46))
down("r10", "r11")
path([P("c7", "l"), (975, P("c7", "l")[1]), (975, P("r7", "r")[1]), (P("r7", "r")[0] + 2, P("r7", "r")[1])], dashed=True)

# ---------------- Phase 5: one-click review ----------------
phase(5, "One-click\nreview", 1970, 2250, True)
node("c8", "C", 2015, "Asked for feedback", "on WhatsApp once the visit\nis marked completed")
node("c9", "C", 2105, "Taps ★1–5 (one click)", "comment optional")
node("c10", "C", 2190, "Gets a \"Thank you\" message", "", "teal")
node("t8", "T", 2105, "Sees own ratings", "")
node("m5", "M", 2105, "Sees branch ratings", "")
down("c8", "c9"); down("c9", "c10"); right("c9", "t8"); left("c9", "m5")

# ---------------- Phase 6: salon changes ----------------
phase(6, "Salon changes\n(closure or\nstylist absent)", 2260, 2550, False)
node("o5", "O", 2310, "Adds a closure", "e.g. Central closed for Diwali")
node("m6", "M", 2310, "Records stylist absence", "e.g. ST1 sick today")
node("m7", "M", 2405, "Needs action list", "affected bookings stay booked:\nnever cancelled automatically", "amber", h=66)
node("c11", "C", 2405, "Those times disappear", "WhatsApp suggests other\nbranches instead", "coral")
node("r12", "R", 2500, "Works the list", "moves · gives to another stylist ·\nor cancels as salon-initiated")
path([P("o5", "b"), (P("o5", "b")[0], P("m7", "l")[1]), (P("m7", "l")[0] - 2, P("m7", "l")[1])])
down("m6", "m7")
path([P("m7", "b"), (P("m7", "b")[0], P("r12", "l")[1]), (P("r12", "l")[0] - 2, P("r12", "l")[1])])
path([P("m6", "r"), (P("c11", "t")[0], P("m6", "r")[1]), (P("c11", "t")[0], P("c11", "t")[1] - 2)])

# ---------------- Phase 7: weekly summary ----------------
phase(7, "Weekly\nsummary", 2560, 2710, True)
node("o6", "O", 2635, "Reviews Monday summary", "all branches · ratings\nbooked value (not collected)", "teal", h=66)
node("m8", "M", 2635, "Sees own branch summary", "booked · completed · no-show · cancelled", "teal")

H = 2710 + TOP + 70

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
    if key != "T":
        lanehdr.append(f'<line x1="{x1+5}" y1="{TOP-6}" x2="{x1+5}" y2="{H-60}" stroke="#E2E0D8" stroke-width="1" stroke-dasharray="3 4"/>')
    ls = label.split("\n")
    lanehdr.append(f'<rect x="{x0}" y="{TOP-44}" width="{x1-x0}" height="36" rx="6" fill="{LANE_HDR[key]}"/>')
    for i, l in enumerate(ls):
        fy = TOP - 26 - (len(ls) - 1) * 7 + i * 14
        lanehdr.append(f'<text x="{(x0+x1)/2}" y="{fy}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="{13 if i==0 else 10.5}" font-weight="{700 if i==0 else 400}" fill="#FFFFFF">{esc(l)}</text>')
legend_y = H - 44
legend = [f'<text x="20" y="{legend_y+14}" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="600" fill="#2C2C2A">Key:</text>']
lx = 60
for col, txt in [("gray", "someone does something"), ("purple", "safety check"), ("teal", "done / saved"),
                 ("coral", "refused / blocked"), ("amber", "needs action / suggestion")]:
    f, s, _, _ = COL[col]
    legend.append(f'<rect x="{lx}" y="{legend_y}" width="22" height="18" rx="4" fill="{f}" stroke="{s}"/><text x="{lx+28}" y="{legend_y+13}" font-family="Segoe UI,Arial,sans-serif" font-size="12" fill="#444441">{txt}</text>')
    lx += 60 + len(txt) * 6.4
legend.append(f'<rect x="{lx}" y="{legend_y}" width="22" height="18" rx="4" fill="#FFFFFF" stroke="#9A6B12" stroke-dasharray="4 3"/><text x="{lx+28}" y="{legend_y+13}" font-family="Segoe UI,Arial,sans-serif" font-size="12" fill="#444441">not decided yet</text>')
legend.append(f'<text x="{W-20}" y="{legend_y+14}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11.5" fill="#5F5E5A">DRAFT v2 for discussion · not approved · all names fictional</text>')

head = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H+40}" viewBox="0 -40 {W} {H+40}" role="img">
<title>How the salon system would work (v2 draft)</title>
<desc>Draft user-journey flowchart with one column per role: owner, branch manager, receptionist, customer on WhatsApp, stylist on their phone. Seven phases: set up, who can see what, booking through two doors (front desk and WhatsApp) with one shared safety check so a stylist is never double-booked, the visit and style notes, a one-click review, salon changes, and the weekly summary.</desc>
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#5F5E5A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
<rect x="0" y="-40" width="{W}" height="{H+40}" fill="#FFFFFF"/>
<text x="20" y="-12" font-family="Segoe UI,Arial,sans-serif" font-size="22" font-weight="700" fill="#0F4F4A">How the salon system would work</text>
<rect x="388" y="-31" width="150" height="24" rx="12" fill="#FDF3DC" stroke="#9A6B12"/><text x="463" y="-19" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700" fill="#6B4A0C">DRAFT v2 · to discuss</text>
<text x="{W-20}" y="-12" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="12.5" fill="#5F5E5A">Five roles · WhatsApp booking (simulated) · stylist phone page · one-click review</text>
'''
with open(out, "w", encoding="utf-8") as f:
    f.write(head + "\n".join(bg + lanehdr + svg + legend) + "\n</svg>\n")
print("svg written", W, "x", H + 40, "| boxes:", len(nodes))
