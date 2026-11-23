"""Build presentation/system-flowchart-v2.html (DRAFT v2) (one self-contained file, works offline).
Run:  python -I "E:/webverse files/claude/salon/presentation/_source/build_page_v2.py"
"""
import json, re, subprocess, sys
sys.dont_write_bytecode = True
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from details_v2 import DETAILS, STORY  # noqa: E402

svg_path = HERE / "flowchart_v2.svg"
subprocess.run([sys.executable, "-I", str(HERE / "flowchart_v2_layout.py"), str(svg_path)], check=True)
svg = svg_path.read_text(encoding="utf-8")
svg = re.sub(r'width="\d+" height="\d+" viewBox', 'id="chart" viewBox', svg, count=1)

ids = set(re.findall(r'data-id="([^"]+)"', svg))
missing = ids - set(DETAILS); extra = set(DETAILS) - ids
assert not missing and not extra, (missing, extra)
assert all(s in ids for s, _ in STORY)

PHASES = {1: "Set up", 2: "Who sees what", 3: "Book (2 doors)", 4: "The visit", 5: "Review", 6: "Salon changes", 7: "Weekly summary"}
data = json.dumps({"details": DETAILS, "story": STORY, "phases": PHASES}, ensure_ascii=False).replace("</", "<\\/")

page = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Salon Flow v2 Draft</title>
<style>
:root{--ink:#2C2C2A;--muted:#5F5E5A;--line:#E2E0D8;--bg:#F5F4EF;--card:#FFFFFF;--brand:#0F4F4A;--brand2:#0F6E56;--hi:#E8A317}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font-family:"Segoe UI",Arial,sans-serif}
header{background:var(--brand);color:#fff;padding:12px 20px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px}
header h1{font-size:19px;margin:0;font-weight:700}
header p{margin:0;font-size:12.5px;opacity:.85}
.toolbar{position:sticky;top:0;z-index:5;background:var(--card);border-bottom:1px solid var(--line);padding:8px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.toolbar .group{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.toolbar .sep{width:1px;height:24px;background:var(--line);margin:0 4px}
button{font:inherit;font-size:13px;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:8px;padding:6px 10px;cursor:pointer;min-height:32px}
button:hover{border-color:var(--brand2)}
button:focus-visible,.node:focus-visible{outline:3px solid var(--hi);outline-offset:2px}
button.primary{background:var(--brand2);color:#fff;border-color:var(--brand2);font-weight:600}
button .num{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--brand2);color:#fff;font-size:11px;font-weight:700;margin-right:5px}
.storybar{display:none;gap:6px;align-items:center}
body.story .storybar{display:flex}
body.story .story-start{display:none}
.storybar .count{font-size:12.5px;color:var(--muted);min-width:78px;text-align:center}
.layout{display:grid;grid-template-columns:1fr 390px;height:calc(100vh - 104px)}
.chart-wrap{overflow:auto;padding:12px}
#chart{display:block;background:#fff;border:1px solid var(--line);border-radius:10px;height:auto}
.node{cursor:pointer}
.node rect{transition:stroke-width .15s,opacity .2s,filter .2s}
.node:hover rect{stroke-width:2.2}
.node.sel rect{stroke:var(--hi)!important;stroke-width:3.5!important;filter:drop-shadow(0 0 6px rgba(232,163,23,.55))}
body.story .node{opacity:.28}
body.story .node.done,body.story .node.sel{opacity:1}
.node.done rect{stroke-width:2.2}
aside{border-left:1px solid var(--line);background:var(--card);overflow:auto;padding:18px 20px}
aside .chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.chip{font-size:11.5px;padding:2px 8px;border-radius:99px;background:#EEF4F2;color:var(--brand);font-weight:600}
aside h2{font-size:18px;margin:4px 0 12px;color:var(--brand)}
.storytext{background:#FDF3DC;border:1px solid #E9D3A0;border-radius:8px;padding:10px 12px;font-size:14px;line-height:1.5;margin-bottom:14px}
.sec{margin-bottom:14px}
.sec h3{font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 4px}
.sec p{margin:0;font-size:14px;line-height:1.55}
.sec.rule p{font-family:Consolas,"Courier New",monospace;font-size:13px;background:#F6F5F1;border-radius:6px;padding:8px 10px}
.howto li{margin:0 0 8px;font-size:14px;line-height:1.5}
.close{display:none}
.disclaimer{font-size:12px;color:var(--muted);border-top:1px solid var(--line);margin-top:18px;padding-top:10px}
@media (max-width:900px){
  .layout{grid-template-columns:1fr;height:auto}
  .chart-wrap{height:calc(100vh - 150px)}
  aside{position:fixed;left:0;right:0;bottom:0;max-height:58vh;border-left:0;border-top:2px solid var(--brand2);border-radius:14px 14px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.15);transform:translateY(105%);transition:transform .25s;z-index:10}
  body.open aside{transform:none}
  .close{display:inline-block;float:right}
  header h1{font-size:16px}
}
</style>
</head>
<body>
<header>
  <h1>How the salon system would work <span style="background:#FDF3DC;color:#6B4A0C;border-radius:99px;padding:2px 10px;font-size:12px;vertical-align:middle">DRAFT v2 · to discuss</span></h1>
  <p>Adds WhatsApp booking (simulated), stylist phone page and one-click review · not approved · PRD not updated yet · all names fictional</p>
</header>
<div class="toolbar" role="toolbar" aria-label="Flowchart controls">
  <div class="group" id="phases" aria-label="Jump to phase"></div>
  <span class="sep"></span>
  <button class="primary story-start" id="storyStart">&#9654; Karthik on WhatsApp</button>
  <div class="storybar" aria-live="polite">
    <button id="prev">&#9664; Back</button><span class="count" id="count"></span><button class="primary" id="next">Next &#9654;</button><button id="exit">Exit story</button>
  </div>
  <span class="sep"></span>
  <div class="group"><button id="zout" aria-label="Zoom out">&minus;</button><button id="zfit">Fit width</button><button id="zin" aria-label="Zoom in">+</button></div>
</div>
<div class="layout">
  <div class="chart-wrap" id="wrap">__SVG__</div>
  <aside id="panel" aria-live="polite">
    <div id="panelBody"></div>
  </aside>
</div>
<script>
const DATA = __DATA__;
const D = DATA.details, STORY = DATA.story;
const wrap = document.getElementById('wrap'), chart = document.getElementById('chart');
const panelBody = document.getElementById('panelBody');
const BASE_W = chart.viewBox.baseVal.width;
let zoom = 1, step = -1;

function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
const HOWTO = `<div class="chips"><span class="chip">How to use</span></div>
<h2>Explain the system one box at a time</h2>
<ol class="howto">
<li><b>Click any box</b> to see what happens, a salon example, the rule or error code, and where it is written in the PRD.</li>
<li><b>Karthik on WhatsApp</b> follows one customer from a message at home, through a full branch and a slot taken a second earlier, to a booking at a nearby branch, a style note and a one-click review. Use Next / Back or the arrow keys.</li>
<li><b>Phase buttons</b> jump to a part of the flow when someone asks a question.</li>
<li>Columns show <b>who</b> does each step: owner, branch manager, receptionist, customer on WhatsApp, stylist on their phone. The receptionist and WhatsApp are <b>two doors</b> that share one search and <b>one safety check</b>.</li>
</ol>
<div class="sec"><h3>Colours</h3><p>Grey: someone does something · Purple: safety check · Teal: done / saved · Coral: refused / blocked · Amber: needs action or a suggestion · Dashed: not decided yet</p></div>
<p class="disclaimer"><b>Draft for discussion with Razeen.</b> Steps marked "v2 draft" come from the developer's answers of 2026-11-18 and are not in the PRD yet. WhatsApp is simulated: no real messages are sent. This is not the salon software. All people, branches and clients are fictional.</p>`;

function showHowto(){ panelBody.innerHTML = HOWTO; }
function select(id, storyText){
  const d = D[id]; if(!d) return;
  document.querySelectorAll('.node.sel').forEach(n=>n.classList.remove('sel'));
  const g = chart.querySelector(`.node[data-id="${id}"]`); g.classList.add('sel');
  panelBody.innerHTML = `<button class="close" id="closeBtn" aria-label="Close details">&times;</button>
  <div class="chips"><span class="chip">Phase ${d.phase} · ${esc(DATA.phases[d.phase])}</span><span class="chip">${esc(d.lane)}</span></div>
  <h2>${esc(d.title)}</h2>
  ${storyText ? `<div class="storytext">${esc(storyText)}</div>` : ''}
  <div class="sec"><h3>What happens</h3><p>${esc(d.what)}</p></div>
  <div class="sec"><h3>Salon example</h3><p>${esc(d.example)}</p></div>
  <div class="sec rule"><h3>Rule / error code</h3><p>${esc(d.rule)}</p></div>
  <div class="sec"><h3>Where it is written</h3><p>${esc(d.refs)}</p></div>`;
  const cb = document.getElementById('closeBtn'); if(cb) cb.onclick = closePanel;
  document.body.classList.add('open');
  scrollToEl(g);
}
function closePanel(){ document.body.classList.remove('open'); document.querySelectorAll('.node.sel').forEach(n=>n.classList.remove('sel')); if(step<0) showHowto(); }
function scrollToEl(el, top){
  const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  const narrow = window.innerWidth < 900;
  const y = wrap.scrollTop + r.top - w.top - (top ? 8 : (narrow ? Math.min(60, wrap.clientHeight*0.12) : (wrap.clientHeight/2 - r.height/2)));
  const x = wrap.scrollLeft + r.left - w.left - (wrap.clientWidth/2 - r.width/2);
  wrap.scrollTo({top: Math.max(0,y), left: Math.max(0,x), behavior: 'smooth'});
}
function setZoom(z){ zoom = Math.min(2, Math.max(0.3, z)); chart.style.width = (BASE_W*zoom) + 'px'; }
function fit(){ const avail = wrap.clientWidth - 26; let z = avail / BASE_W; if (window.innerWidth < 900) z = Math.max(z, 0.62); setZoom(z); }

// phases
const ph = document.getElementById('phases');
Object.entries(DATA.phases).forEach(([n, name]) => {
  const b = document.createElement('button'); b.innerHTML = `<span class="num">${n}</span>${esc(name)}`;
  b.onclick = () => scrollToEl(document.getElementById('phase-' + n), true); ph.appendChild(b);
});
// nodes
chart.querySelectorAll('.node').forEach(g => {
  g.addEventListener('click', () => { if(step>=0) exitStory(); select(g.dataset.id); });
  g.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); g.click(); } });
});
// story
function goStep(i){
  step = Math.max(0, Math.min(STORY.length-1, i));
  document.body.classList.add('story');
  chart.querySelectorAll('.node').forEach(n => n.classList.remove('done'));
  STORY.slice(0, step+1).forEach(([id]) => chart.querySelector(`.node[data-id="${id}"]`).classList.add('done'));
  document.getElementById('count').textContent = `Step ${step+1} of ${STORY.length}`;
  document.getElementById('prev').disabled = step === 0;
  document.getElementById('next').disabled = step === STORY.length-1;
  select(STORY[step][0], STORY[step][1]);
}
function exitStory(){ step = -1; document.body.classList.remove('story'); chart.querySelectorAll('.node').forEach(n=>n.classList.remove('done')); }
document.getElementById('storyStart').onclick = () => goStep(0);
document.getElementById('next').onclick = () => goStep(step+1);
document.getElementById('prev').onclick = () => goStep(step-1);
document.getElementById('exit').onclick = () => { exitStory(); closePanel(); showHowto(); };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if(step>=0) exitStory(); closePanel(); showHowto(); }
  if (step >= 0 && e.key === 'ArrowRight') goStep(step+1);
  if (step >= 0 && e.key === 'ArrowLeft') goStep(step-1);
});
document.getElementById('zin').onclick = () => setZoom(zoom*1.2);
document.getElementById('zout').onclick = () => setZoom(zoom/1.2);
document.getElementById('zfit').onclick = fit;
window.addEventListener('resize', () => { if (Math.abs(chart.getBoundingClientRect().width - (wrap.clientWidth-26)) > 40 && window.innerWidth >= 900) fit(); });
showHowto(); fit();
</script>
</body>
</html>
"""
out = HERE.parent / "system-flowchart-v2.html"
out.write_text(page.replace("__SVG__", svg.replace('<?xml version="1.0"?>', "")).replace("__DATA__", data), encoding="utf-8")
print("page written:", out, f"{out.stat().st_size:,} bytes", "| boxes:", len(ids), "| story steps:", len(STORY))
