"""Generate PRD v2 Figures 5-7 (architecture, booking request flow, data model) as SVG.
Run: python -I "E:/webverse files/claude/salon/day-03/scripts/make_architecture_diagrams.py"
Output: day-03/docs/diagrams/03-architecture.svg, 03-request-flow.svg, 03-data-model.svg
All content is the PROPOSED design from PRD v2 §36-§38; nothing here is built."""
from pathlib import Path
from html import escape

OUT = Path(__file__).resolve().parent.parent / "docs" / "diagrams"
FONT = '"Segoe UI",Arial,sans-serif'
STYLE = f"""<style>
.th{{font:600 13px {FONT};fill:#2C2C2A}}
.th2{{font:700 14px {FONT};fill:#0F4F4A}}
.ts{{font:400 11px {FONT};fill:#444441}}
.tl{{font:italic 400 10.5px {FONT};fill:#5F5E5A}}
.tc{{font:600 10.5px Consolas,"Courier New",monospace;fill:#2C2C2A}}
.arr{{stroke:#5F5E5A;stroke-width:1.5;fill:none}}
.arrd{{stroke:#9A6B12;stroke-width:1.5;fill:none;stroke-dasharray:5 4}}
.life{{stroke:#9C9A92;stroke-width:1;stroke-dasharray:4 4}}
.lbl{{paint-order:stroke;stroke:#FFFFFF;stroke-width:5px;stroke-linejoin:round}}
</style>"""
COL = {
    "gray": ("#F1EFE8", "#5F5E5A"), "teal": ("#E1F5EE", "#0F6E56"), "purple": ("#EEEDFE", "#534AB7"),
    "coral": ("#FAECE7", "#993C1D"), "amber": ("#FDF3DC", "#9A6B12"), "green": ("#E3F4E1", "#25803A"),
    "blue": ("#E6EEF8", "#3C4E8C"), "band": ("#F8F7F3", "#E2E0D8"), "white": ("#FFFFFF", "#C8C6BE"),
}
MARK = ('<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" '
        'orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#5F5E5A" stroke-width="1.5" '
        'stroke-linecap="round" stroke-linejoin="round"/></marker>'
        '<marker id="ad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" '
        'orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#9A6B12" stroke-width="1.5" '
        'stroke-linecap="round" stroke-linejoin="round"/></marker></defs>')


class Svg:
    def __init__(self, w, h, title, desc):
        self.w, self.h, self.parts = w, h, []
        self.head = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img">\n'
                     f"<title>{escape(title)}</title>\n<desc>{escape(desc)}</desc>\n{STYLE}\n{MARK}\n"
                     f'<rect x="0" y="0" width="{w}" height="{h}" fill="#FFFFFF"/>')

    def box(self, x, y, w, h, color, title="", lines=(), rx=8, dashed=False, title_cls="th", sw=1.0, mono=False):
        f, s = COL[color]
        d = ' stroke-dasharray="6 4"' if dashed else ""
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="{s}" stroke-width="{sw}"{d}/>')
        n = (1 if title else 0) + len(lines)
        cy = y + h / 2 - (n - 1) * 7.5
        if title:
            self.parts.append(f'<text class="{title_cls}" x="{x + w / 2}" y="{cy}" text-anchor="middle" dominant-baseline="central">{escape(title)}</text>')
            cy += 15
        for ln in lines:
            cls = "tc" if mono else "ts"
            self.parts.append(f'<text class="{cls}" x="{x + w / 2}" y="{cy}" text-anchor="middle" dominant-baseline="central">{escape(ln)}</text>')
            cy += 14

    def text(self, x, y, s, cls="ts", anchor="start"):
        self.parts.append(f'<text class="{cls}" x="{x}" y="{y}" text-anchor="{anchor}" dominant-baseline="central">{escape(s)}</text>')

    def line(self, pts, dashed=False, arrow=True):
        d = "M" + " L".join(f"{x} {y}" for x, y in pts)
        cls, m = ("arrd", "ad") if dashed else ("arr", "a")
        me = f' marker-end="url(#{m})"' if arrow else ""
        self.parts.append(f'<path d="{d}" class="{cls}"{me}/>')

    def save(self, name):
        (OUT / name).write_text(self.head + "\n" + "\n".join(self.parts) + "\n</svg>\n", encoding="utf-8")
        print("wrote", name)


# ---------------------------------------------------------------- Figure 5: architecture
s = Svg(680, 640, "System architecture (proposed)",
        "Three kinds of screen (staff browser, stylist phone page, WhatsApp simulator) call one Express server. "
        "Every request passes the session, the permission check and input validation, then reaches shared services. "
        "Both booking doors use the same bookability and booking services. PostgreSQL stores all data and its "
        "exclusion constraint guarantees no double booking. No real WhatsApp provider is connected in the prototype.")
s.text(20, 18, "Clients: one React app (Vite + Tailwind CSS) in a browser, on the developer's machine", "tl")
s.box(20, 30, 200, 62, "blue", "Staff screens (React)", ["owner · branch manager", "receptionist (front desk)"])
s.box(240, 30, 200, 62, "blue", "Stylist phone page", ["React page at 375 px width", "schedule · notes · ratings"])
s.box(460, 30, 200, 62, "green", "WhatsApp simulator", ["React chat screen (simulated)", "no real messages sent"])
for x in (120, 340, 560):
    s.line([(x, 92), (x, 124)])
s.text(128, 108, "HTTPS-style JSON + session cookie", "tl")
s.text(552, 108, "POST /api/whatsapp/inbound", "tl", "end")
# server
s.box(20, 126, 640, 330, "band", rx=10)
s.text(34, 142, "Node.js + Express server (one app)", "th2")
s.box(36, 156, 608, 44, "white", "Routes  /api/…", ["auth · setup · appointments · search · day-view · stylist · needs-action · summary · ratings · whatsapp"])
s.line([(340, 200), (340, 214)])
s.box(36, 216, 608, 44, "purple", "Every request:  session  →  can(user, action, target)  →  input validation",
      ["staff: organization, role, branches from the session · customer: from the sender number · refusals logged"])
s.line([(340, 260), (340, 274)])
s.text(44, 284, "Services: each rule lives in exactly one place", "tl")
svc = [("bookability", "7 checks, §9.2", "coral"), ("booking", "transactions, §8", "teal"), ("suggestions", "slot search, §9.5", "teal"),
       ("chat", "states W-01…, §22", "green"), ("feedback", "rating · thank-you", "teal"), ("notes", "notes · photos · consent", "teal"),
       ("summary", "weekly counts", "teal"), ("clock", "\"now\" (fixed in tests)", "gray")]
for i, (n, sub, c) in enumerate(svc):
    col, row = i % 4, i // 4
    x, y = 36 + col * 154, 296 + row * 56
    s.box(x, y, 144, 46, c, n, [sub], title_cls="th")
s.box(36, 408, 608, 36, "amber", "One function for both doors: front desk and WhatsApp call the same bookability + booking services (AC-13)", [], title_cls="ts")
# db
s.line([(340, 456), (340, 486)])
s.text(348, 471, "parameterised SQL inside transactions", "tl")
s.box(20, 488, 640, 112, "band", rx=10)
s.text(34, 504, "PostgreSQL database", "th2")
s.box(36, 518, 196, 70, "white", "Business data", ["organization · branches · staff", "shifts · customers · appointments", "reviews · notes · photos"])
s.box(242, 518, 196, 70, "coral", "Exclusion constraint", ["no two active bookings for one", "stylist overlap — at any branch", "error 23P01 → STAFF_CONFLICT"])
s.box(448, 518, 196, 70, "white", "Logs and audit", ["AppointmentEvent (history)", "AccessDeniedLog · MessageLog", "(channel = simulated)"])
s.box(20, 606, 640, 28, "amber", "Not in the prototype: a real WhatsApp Business connection (needs Razeen's approval; a webhook would replace the simulator)", [], dashed=True, title_cls="ts")
s.save("03-architecture.svg")

# ---------------------------------------------------------------- Figure 6: request flow
cols = [("BM-North", "front desk", 58), ("Karthik", "WhatsApp sim.", 168), ("Express +", "permissions", 285),
        ("bookability", "7 checks", 400), ("booking", "transaction", 515), ("PostgreSQL", "constraint", 628)]
s = Svg(690, 600, "Booking request flow: two doors, one rule set (proposed)",
        "Thursday 13:52. BM-North books a walk-in for ST2 at North 14:30 at the front desk while Karthik taps the same "
        "slot in the WhatsApp simulator one second later. Both requests pass routes and permissions and reach the same "
        "bookability checks and booking service. The database accepts the first insert and rejects the second with an "
        "exclusion violation. BM-North sees the booking; Karthik receives fresh slot suggestions instead of an error.")
for name, sub, x in cols:
    color = "green" if name == "Karthik" else ("coral" if name == "PostgreSQL" else ("blue" if name == "BM-North" else "gray"))
    s.box(x - 50, 14, 100, 42, color, name, [sub])
    s.line([(x, 56), (x, 560)], arrow=False)
    s.parts[-1] = s.parts[-1].replace('class="arr"', 'class="life"')

def msg(y, x1, x2, label, dashed=False, num=None):
    s.line([(x1, y), (x2 - (6 if x2 > x1 else -6), y)], dashed=dashed)
    lx = (x1 + x2) / 2
    s.text(lx, y - 9, (f"{num}. " if num else "") + label, "ts lbl", "middle")

X = {c[0]: c[2] for c in cols}
msg(84, X["BM-North"], X["Express +"], "POST /api/appointments", num=1)
msg(108, X["Karthik"], X["Express +"], "tap 14:30 → /api/whatsapp/inbound", num=2)
msg(140, X["Express +"], X["bookability"], "A: can(BM-North, book, North) ✓", num=3)
msg(164, X["Express +"], X["bookability"], "B: customer C3 books for self ✓", num=4)
s.box(X["bookability"] - 62, 178, 124, 46, "purple", "same 7 checks", ["both pass (nothing", "saved yet)"], title_cls="th")
msg(246, X["bookability"], X["booking"], "A and B: create", num=5)
msg(276, X["booking"], X["PostgreSQL"], "INSERT A", num=6)
msg(300, X["booking"], X["PostgreSQL"], "INSERT B", num=7)
s.box(X["PostgreSQL"] - 48, 316, 96, 46, "teal", "A saved", ["14:30 booked"], title_cls="th")
s.box(X["PostgreSQL"] - 48, 368, 96, 46, "coral", "B refused", ["23P01 overlap"], title_cls="th")
msg(436, X["PostgreSQL"], X["booking"], "B → STAFF_CONFLICT, roll back", num=8)
msg(470, X["booking"], X["BM-North"], "A → 201 booked: shows on North's day view", num=9)
msg(504, X["booking"], X["Karthik"], "B → \"14:30 was just taken\" + fresh slots (15:00)", num=10)
s.box(20, 528, 650, 58, "amber", "Result: exactly one active booking for ST2 at 14:30, whichever door was first",
      ["Same code path for both doors · the database is the final guarantee · tested 50 times by AC-14 (planned, not yet run)"], title_cls="th")
s.save("03-request-flow.svg")

# ---------------------------------------------------------------- Figure 7: data model
s = Svg(690, 580, "Data model overview (19 entities, proposed)",
        "Entities of PRD v2 section 7 grouped into setup, people and access, customers, bookings, and logs. "
        "Every table carries organization_id. Appointment links branch, stylist, customer and service and is protected by the "
        "exclusion constraint. Reviews, events and messages hang off appointments. Nothing is ever hard-deleted.")
groups = [
    ("Salon setup", 20, 20, 210, 250, "band", [("Organization", "late window · WhatsApp no."), ("Branch", "hours · address · areas"),
                                                  ("BranchWeeklyHours", "7 rows per branch"), ("BranchClosure", "whole days"),
                                                  ("Service", "duration · price · on WhatsApp?")]),
    ("People and access", 240, 20, 210, 250, "band", [("User", "one role"), ("BranchAssignment", "user ↔ branch"),
                                                       ("Shift", "stylist · branch · weekday"), ("Absence", "whole days, all branches")]),
    ("Customers", 460, 20, 210, 250, "band", [("Customer", "one per phone (D7)"), ("StyleRecord", "current note"),
                                               ("StylePhoto", "needs consent"), ("PhotoConsent", "given / withdrawn"),
                                               ("ChatSession", "WhatsApp state")]),
    ("Bookings", 20, 300, 430, 230, "band", []),
    ("Logs", 460, 300, 210, 230, "band", [("AccessDeniedLog", "403 / 404 attempts"), ("MessageLog", "channel = simulated")]),
]
for name, x, y, w, h, c, items in groups:
    s.box(x, y, w, h, c, rx=10)
    s.text(x + 12, y + 16, name, "th2")
    for i, (n, sub) in enumerate(items):
        s.box(x + 12, y + 30 + i * 43, w - 24, 37, "white", n, [sub], title_cls="th")
s.box(70, 340, 330, 72, "coral", "Appointment", ["branch · stylist · customer · service", "start/end (UTC) · status · source (desk / WhatsApp)",
                                                  "no overlap per stylist (exclusion constraint)"], title_cls="th")
s.box(32, 440, 126, 52, "white", "AppointmentEvent", ["every state change"], title_cls="th")
s.box(172, 440, 126, 52, "white", "Review", ["one per completed"], title_cls="th")
s.box(312, 440, 126, 52, "white", "(link, not a table)", ["old ↔ new appointment"], title_cls="ts")
for x in (95, 235, 375):
    s.line([(x if x != 375 else 360, 412), (x, 438)])
s.text(235, 520, "Every table carries organization_id · nothing is hard-deleted", "tl", "middle")
# relationships into Appointment
s.line([(125, 270), (125, 338)]); s.text(131, 300, "branch, service", "tl")
s.line([(345, 270), (300, 338)]); s.text(330, 300, "stylist", "tl")
s.line([(565, 270), (565, 290), (420, 290), (380, 338)]); s.text(470, 283, "customer", "tl")
s.line([(460, 470), (450, 470), (450, 376), (402, 376)], arrow=True)
s.text(345, 556, "Full field list: PRD §24 · entities: PRD §7", "tl", "middle")
s.save("03-data-model.svg")
