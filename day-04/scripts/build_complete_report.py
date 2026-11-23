"""Day 4 complete report: one combined Markdown file + a print-ready HTML (Mermaid drawn in the page).
Usage: python build_d4.py
"""
import re, html
from pathlib import Path
import markdown

D4 = Path(r"E:\webverse files\claude\salon\day-04\docs")
OUT_MD = D4 / "daily-reports" / "day-04-complete-report.md"
OUT_HTML = Path(__file__).with_name("day-04-complete-report.html")

parts = [
    ("Daily report", D4 / "daily-reports" / "day-04.md", "md"),
    ("Wireframes", D4 / "design" / "salon-wireframes.md", "md"),
    ("Architecture", D4 / "architecture" / "salon-architecture.md", "md"),
    ("API contracts", D4 / "architecture" / "salon-api-contracts.md", "md"),
    ("Entity relationship diagram (ERD)", D4 / "architecture" / "salon-erd.mmd", "mmd"),
]

# ---------- 1. combined Markdown ----------
md = ["# Day 4 Complete Report — Design & Architecture",
      "",
      "| Field | Value |",
      "|---|---|",
      "| Project | Multi-Branch Salon Management MVP (fictional \"Demo Salon Co.\") |",
      "| Developer | Mohamed Jabir (intern) · Founder/mentor: Razeen |",
      "| Day | Day 4 — Design & Architecture (2026-11-20; evidence added 2026-11-21) |",
      "| Status | **Draft — awaiting Razeen's sign-off** (architecture §12). A clickable UI prototype with fake data was made before sign-off; this is disclosed in the architecture's founder summary |",
      "| How this file is made | The five Day 4 deliverables below, copied in full and unchanged, one after another. The separate files stay the source; rebuild this file after editing them |",
      "| Data | All people, branches and phone numbers are fictional |",
      "",
      "## Contents",
      ""]
for i, (title, path, _) in enumerate(parts, 1):
    md.append(f"{i}. **{title}** — `docs/{path.relative_to(D4).as_posix()}`")
md.append("")
for i, (title, path, kind) in enumerate(parts, 1):
    text = path.read_text(encoding="utf-8")
    md += ["", "---", "", f"<!-- Part {i}: {title} — docs/{path.relative_to(D4).as_posix()} -->", ""]
    if kind == "mmd":
        md += [f"# {title}", "", f"*Source file: `docs/{path.relative_to(D4).as_posix()}` (Mermaid). The `%%` lines are notes about keys, checks and indexes.*", "",
               "```mermaid", text.rstrip("\n"), "```"]
    else:
        md.append(text.rstrip("\n"))
OUT_MD.write_text("\n".join(md) + "\n", encoding="utf-8")

# ---------- 2. print HTML ----------
css = """
@page { size: A4; margin: 22mm 16mm 20mm 16mm;
  @top-left { content: 'Day 4 · Design & Architecture (draft)'; font: 8pt 'Segoe UI', Arial; color: #777; }
  @top-right { content: 'Multi-Branch Salon Management MVP'; font: 8pt 'Segoe UI', Arial; color: #777; }
  @bottom-center { content: 'Page ' counter(page) ' of ' counter(pages); font: 8.5pt 'Segoe UI', Arial; color: #555; }
  @bottom-right { content: 'Fictional data only · awaiting sign-off'; font: 7.5pt 'Segoe UI', Arial; color: #999; } }
@page :first { @top-left { content: none; } @top-right { content: none; } @bottom-center { content: none; } @bottom-right { content: none; } }
body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1a1a1a; }
h1 { font-size: 19pt; border-bottom: 2px solid #0f766e; padding-bottom: 4px; color: #0f4f4a; break-after: avoid; margin-top: 26px; }
h2 { font-size: 14pt; color: #0f4f4a; margin-top: 18px; break-after: avoid; }
h3 { font-size: 12pt; margin-top: 14px; break-after: avoid; color: #1f3d3a; }
table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 8.8pt; }
th, td { border: 1px solid #c8c8c8; padding: 4px 6px; vertical-align: top; text-align: left; word-break: break-word; }
th { background: #e6f2f1; }
tr { break-inside: avoid; }
thead { display: table-header-group; }
p, li { orphans: 3; widows: 3; }
code { font-family: Consolas, monospace; font-size: 8.8pt; background: #f2f2f2; padding: 0 2px; }
pre { background: #f6f6f6; border: 1px solid #ddd; padding: 7px 9px; font-size: 7.9pt; line-height: 1.25; white-space: pre; overflow: hidden; }
pre.short { break-inside: avoid; }
pre code { background: none; padding: 0; font-size: 7.9pt; }
blockquote { border-left: 3px solid #0f766e; margin: 8px 0; padding: 4px 12px; color: #333; background: #f4faf9; }
.doc { break-before: page; }
.parttag { color: #777; font-size: 8.5pt; margin: 0; }
.cover { text-align: center; padding-top: 55mm; }
.cover h1 { border: none; font-size: 26pt; }
.cover p { font-size: 12pt; color: #444; }
.toc { margin: 16mm auto 0; text-align: left; width: 72%; font-size: 11pt; }
.mermaid { background: none; border: none; text-align: center; white-space: normal; break-inside: avoid; }
.mermaid svg { max-width: 100%; height: auto; }
.erd .mermaid svg { max-height: 245mm; }
"""
FENCE = re.compile(r"^( +)```[^\n]*\n(.*?)\n\1```[ \t]*$", re.M | re.S)
MERMAID = re.compile(r"```mermaid\n(.*?)\n```", re.S)


def indented_fence(m):
    ind = len(m.group(1))
    body = "\n".join(l[ind:] if l.startswith(" " * ind) else l for l in m.group(2).split("\n"))
    return "\n\n<pre><code>" + html.escape(body) + "</code></pre>\n\n"


def render(text):
    holders = []

    def keep(m):
        holders.append(m.group(1))
        return f"\n\nMERMAIDHOLDER{len(holders) - 1}\n\n"
    text = MERMAID.sub(keep, text)
    text = re.sub(r"(?<!!)\[([^\]]+)\]\((?!https?://)[^)]+\)", r"\1", text)   # local links -> text
    text = FENCE.sub(indented_fence, text)
    body = markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists"])
    body = re.sub(r"<pre>(.*?)</pre>", lambda m: ('<pre class="short">' if m.group(1).count("\n") <= 22 else "<pre>") + m.group(1) + "</pre>", body, flags=re.S)
    body = body.replace("<li>[ ] ", "<li>&#9744; ").replace("<li>[x] ", "<li>&#9745; ")
    for i, src in enumerate(holders):
        body = body.replace(f"<p>MERMAIDHOLDER{i}</p>", f'<pre class="mermaid">{html.escape(src)}</pre>')
    return body


sections = []
for i, (title, path, kind) in enumerate(parts, 1):
    text = path.read_text(encoding="utf-8")
    if kind == "mmd":
        text = f"# {title}\n\n*Source file: `docs/{path.relative_to(D4).as_posix()}`. Drawn with Mermaid 11.4.1 from the file exactly as saved.*\n\n```mermaid\n{text.rstrip()}\n```"
    tag = f'<p class="parttag">Part {i} of {len(parts)} · docs/{path.relative_to(D4).as_posix()}</p>'
    sections.append(f'<section class="doc{" erd" if kind == "mmd" else ""}">{tag}{render(text)}</section>')

toc = "".join(f"<li>{html.escape(t)} <span style='color:#888'>· docs/{p.relative_to(D4).as_posix()}</span></li>" for t, p, _ in parts)
cover = ('<section class="cover"><h1>Day 4 Complete Report</h1>'
         '<p style="font-size:15pt">Design &amp; Architecture</p>'
         '<p>Multi-Branch Salon Management MVP (fictional “Demo Salon Co.”)</p>'
         '<p>Day 4 · 2026-11-20 (evidence added 2026-11-21) · <b>Draft — awaiting Razeen\'s sign-off</b></p>'
         '<p>Prepared by Mohamed Jabir, Developer Intern · Approver: Razeen, Founder</p>'
         f'<ol class="toc">{toc}</ol>'
         '<p style="margin-top:22mm;font-size:9pt">All people, branches and customers are fictional. '
         'A clickable UI prototype with fake data was made before sign-off — see the architecture’s founder summary.</p></section>')
script = """<script src="https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js"></script>
<script>mermaid.initialize({startOnLoad:false, securityLevel:'strict', er:{useMaxWidth:true}, flowchart:{useMaxWidth:true}});
mermaid.run({querySelector:'.mermaid'}).then(()=>{document.title+=' ';window.MERMAID_DONE=true;}).catch(e=>{document.body.insertAdjacentHTML('afterbegin','<p style=color:red>MERMAID ERROR '+e.message+'</p>');window.MERMAID_DONE=true;});</script>"""
OUT_HTML.write_text(f"<!doctype html><html><head><meta charset='utf-8'><title>Day 4 Complete Report</title><style>{css}</style></head>"
                    f"<body>{cover}{''.join(sections)}{script}</body></html>", encoding="utf-8")
print("md:", OUT_MD, OUT_MD.stat().st_size, "bytes |", "html:", OUT_HTML.stat().st_size, "bytes | mermaid blocks:",
      sum(s.count('class="mermaid"') for s in sections))
