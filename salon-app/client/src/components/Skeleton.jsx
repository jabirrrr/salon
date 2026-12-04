// Skeleton loading screens (developer 2026-12-04: "skeleton loading screen for the whole site").
// While the app starts (session check + data) and while a page fetches its own data, grey shapes in the page's real
// layout gently shimmer (.skeleton in index.css; no shimmer when the device asks for less motion), so the page fills
// in instead of blinking from blank to full. The shapes are hidden from screen readers; the wrapper announces
// "Loading …" once (role=status).

/** One grey block. Size it with Tailwind classes (h-4 w-24 …). */
export function Bone({ className = "" }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}

/** A few lines of text, the last one shorter. */
export function TextLines({ lines = 2, className = "" }) {
  return (
    <span aria-hidden="true" className={`block space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => <Bone key={i} className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />)}
    </span>
  );
}

/** A card with a heading and some content inside the real .card style. */
export function CardSkel({ className = "", children, title = true }) {
  return (
    <div aria-hidden="true" className={`card p-4 md:p-5 ${className}`}>
      {title && <div className="mb-4 flex items-center gap-2"><Bone className="h-5 w-5 rounded-md" /><Bone className="h-4 w-40" /></div>}
      {children}
    </div>
  );
}

/** List rows: avatar, two lines, a pill on the right. */
export function RowsSkel({ rows = 4, avatar = true, action = true }) {
  return (
    <div aria-hidden="true" className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-3">
          {avatar && <Bone className="h-9 w-9 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1 space-y-2"><Bone className="h-3.5 w-1/3" /><Bone className="h-3 w-1/2" /></div>
          {action && <Bone className="h-8 w-16 shrink-0 rounded-full" />}
        </div>
      ))}
    </div>
  );
}

/** Bars of a chart from a baseline. */
export function ChartSkel({ bars = 7, height = "h-48" }) {
  const hs = ["h-[30%]", "h-[55%]", "h-[42%]", "h-[70%]", "h-[48%]", "h-[62%]", "h-[85%]", "h-[38%]", "h-[58%]", "h-[46%]"];
  return (
    <div aria-hidden="true" className={`flex items-end gap-3 border-b border-line px-2 ${height}`}>
      {Array.from({ length: bars }, (_, i) => <Bone key={i} className={`flex-1 rounded-b-none rounded-t-md ${hs[i % hs.length]}`} />)}
    </div>
  );
}

/** A summary tile: icon + label, a big number, a line. */
export function TileSkel() {
  return (
    <div aria-hidden="true" className="card flex flex-col gap-3 p-3.5 sm:p-5">
      <div className="flex items-center gap-2"><Bone className="h-4 w-4 rounded" /><Bone className="h-3.5 w-24" /></div>
      <Bone className="h-7 w-16" />
      <Bone className="h-3 w-3/4" />
    </div>
  );
}

/** The page title and its line of context, as in Shell. */
function TitleSkel({ action = false }) {
  return (
    <div aria-hidden="true" className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-2"><Bone className="h-8 w-48" /><Bone className="h-3.5 w-64 max-w-[70vw]" /></div>
      {action && <Bone className="h-10 w-36 rounded-full" />}
    </div>
  );
}

const Tabs = ({ n = 2 }) => (
  <div aria-hidden="true" className="inline-flex gap-1 rounded-full bg-white/70 p-1">
    {Array.from({ length: n }, (_, i) => <Bone key={i} className="h-9 w-24 rounded-full" />)}
  </div>
);

// ---------- one shape per page ----------

function DashboardSkel() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => <Bone key={i} className={`h-9 rounded-full ${i ? "w-24" : "w-32"}`} />)}
        <Bone className="ml-auto h-9 w-32 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <TileSkel key={i} />)}</div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <CardSkel><ChartSkel /></CardSkel>
        <CardSkel>
          <div className="flex flex-col items-center gap-4"><Bone className="h-36 w-36 rounded-full" /><RowsSkel rows={3} avatar={false} action={false} /></div>
        </CardSkel>
      </div>
      <CardSkel className="mt-5">
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr))]">
          {Array.from({ length: 3 }, (_, i) => <div key={i} className="space-y-3 rounded-2xl bg-panel p-4"><Bone className="h-4 w-2/3" /><Bone className="h-2 w-full rounded-full" /><Bone className="h-10 w-full" /></div>)}
        </div>
      </CardSkel>
      <CardSkel className="mt-5"><RowsSkel rows={3} /></CardSkel>
    </>
  );
}

function DaySkel() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3" aria-hidden="true"><Bone className="h-10 w-64 rounded-full" /><Bone className="h-8 w-24 rounded-full" /></div>
      {/* phones: stylist chips + agenda cards */}
      <div className="md:hidden">
        <div className="mb-3 flex gap-2">{Array.from({ length: 3 }, (_, i) => <Bone key={i} className="h-9 w-24 rounded-full" />)}</div>
        <CardSkel title={false}><RowsSkel rows={4} avatar={false} /></CardSkel>
      </div>
      {/* tablets and up: a column per stylist with booking blocks */}
      <div className="card hidden p-4 md:block" aria-hidden="true">
        <div className="grid grid-cols-[3rem_repeat(3,minmax(0,1fr))] gap-3">
          <span />
          {Array.from({ length: 3 }, (_, i) => <div key={i} className="flex items-center gap-2 rounded-xl bg-panel p-2"><Bone className="h-8 w-8 rounded-full" /><Bone className="h-3.5 w-20" /></div>)}
          {Array.from({ length: 6 }, (_, r) => (
            <div key={r} className="contents">
              <Bone className="h-3 w-10" />
              {Array.from({ length: 3 }, (_, c) => <div key={c} className="h-16">{(r + c) % 3 === 0 ? <Bone className="h-14 w-full rounded-md" /> : null}</div>)}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function ListSkel({ rows = 5, search = false, tabs = 0 }) {
  return (
    <>
      {tabs > 0 && <div className="mb-4"><Tabs n={tabs} /></div>}
      <CardSkel title={!search}>
        {search && <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]" aria-hidden="true"><Bone className="h-10 w-full rounded-lg" /><Bone className="h-10 w-full rounded-lg" /></div>}
        <RowsSkel rows={rows} />
      </CardSkel>
    </>
  );
}

function CardsGridSkel({ cards = 4 }) {
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
      {Array.from({ length: cards }, (_, i) => (
        <CardSkel key={i} title={false}>
          <div className="mb-4 flex items-center gap-3"><Bone className="h-11 w-11 rounded-full" /><div className="flex-1 space-y-2"><Bone className="h-4 w-1/2" /><Bone className="h-3 w-1/3" /></div></div>
          <TextLines lines={3} />
        </CardSkel>
      ))}
    </div>
  );
}

function ChatsSkel() {
  return (
    <div className="card grid overflow-hidden md:min-h-[60vh] md:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]" aria-hidden="true">
      <div className="space-y-1 border-line p-3 md:border-r">{Array.from({ length: 5 }, (_, i) => <div key={i} className="flex gap-3 p-2"><Bone className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Bone className="h-3.5 w-1/2" /><Bone className="h-3 w-3/4" /></div></div>)}</div>
      <div className="hidden flex-col gap-3 bg-panel/50 p-4 md:flex"><BubblesSkel /></div>
    </div>
  );
}

/** Chat bubbles, left and right. */
export function BubblesSkel({ n = 5 }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: n }, (_, i) => <Bone key={i} className={`h-12 rounded-2xl ${i % 2 ? "ml-auto w-1/2" : "w-2/3"}`} />)}
    </div>
  );
}

function DemoSkel() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]" aria-hidden="true">
      <div className="mx-auto w-full max-w-[380px]">
        <div className="mb-3 flex gap-2">{Array.from({ length: 3 }, (_, i) => <Bone key={i} className="h-8 w-28 rounded-full" />)}</div>
        <div className="overflow-hidden rounded-[2rem] border-[6px] border-line bg-panel p-3"><Bone className="mb-3 h-12 w-full rounded-xl" /><div className="h-[380px]"><BubblesSkel n={6} /></div></div>
      </div>
      <div className="space-y-4"><CardSkel><TextLines lines={4} /></CardSkel><CardSkel><RowsSkel rows={2} avatar={false} /></CardSkel></div>
    </div>
  );
}

/** Staff → Performance (also used by the Performance tab on its first load). */
export function PerformanceSkel() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <TileSkel key={i} />)}</div>
      <div className="grid gap-4 lg:grid-cols-3">
        <CardSkel className="lg:col-span-2"><ChartSkel bars={10} /></CardSkel>
        <CardSkel><Bone className="mb-4 h-10 w-24" />{Array.from({ length: 5 }, (_, i) => <Bone key={i} className="mb-2 h-2 w-full rounded-full" />)}</CardSkel>
      </div>
      <CardSkel>{Array.from({ length: 4 }, (_, i) => <div key={i} className="mb-3 grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3"><Bone className="h-3.5 w-20" /><Bone className={`h-4 ${["w-full", "w-4/5", "w-1/2", "w-1/3"][i]}`} /></div>)}</CardSkel>
    </div>
  );
}

function StaffSkel({ performance }) {
  return (
    <>
      <div className="mb-4"><Tabs n={2} /></div>
      {performance ? <PerformanceSkel /> : <ListSkel rows={6} search />}
    </>
  );
}

function ServicesSkel() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 2 }, (_, g) => (
        <CardSkel key={g}>
          <div className="space-y-2">{Array.from({ length: 3 }, (_, i) => <div key={i} className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-3"><Bone className="h-4 flex-1" /><Bone className="h-4 w-14" /><Bone className="h-4 w-12" /><Bone className="h-8 w-16 rounded-full" /></div>)}</div>
        </CardSkel>
      ))}
    </div>
  );
}

function ScheduleSkel() {
  return (
    <div className="mx-auto max-w-[420px] space-y-3 md:max-w-2xl">
      <div className="flex items-center gap-3"><Bone className="h-12 w-12 rounded-full" /><div className="flex-1 space-y-2"><Bone className="h-4 w-1/2" /><Bone className="h-3 w-1/3" /></div></div>
      {Array.from({ length: 4 }, (_, i) => <CardSkel key={i} title={false}><TextLines lines={2} /></CardSkel>)}
    </div>
  );
}

const NAMES = {
  "/dashboard": "Dashboard", "/day": "Day view", "/needs-action": "Needs action", "/chats": "WhatsApp chats", "/whatsapp-demo": "WhatsApp demo",
  "/stylists": "Stylists", "/customers": "Customers", "/hours": "Hours & closures", "/summary": "Weekly summary", "/staff": "Staff",
  "/setup": "Services", "/me": "My schedule",
};

/** The skeleton of the page at this address (title included). */
export function PageSkeleton({ path = "", title = true }) {
  const p = "/" + (path.split("/")[1] ?? "");
  const body = {
    "/dashboard": <DashboardSkel />, "/day": <DaySkel />, "/needs-action": <ListSkel rows={4} />, "/chats": <ChatsSkel />,
    "/whatsapp-demo": <DemoSkel />, "/stylists": <CardsGridSkel cards={4} />, "/customers": <ListSkel rows={6} search tabs={2} />,
    "/hours": <div className="space-y-4"><CardSkel><RowsSkel rows={3} avatar={false} /></CardSkel><CardSkel><RowsSkel rows={2} avatar={false} /></CardSkel></div>,
    "/summary": <CardsGridSkel cards={3} />, "/staff": <StaffSkel />, "/setup": <ServicesSkel />, "/me": <ScheduleSkel />,
  }[p] ?? <DashboardSkel />;
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading {NAMES[p] ?? "the page"}…</span>
      {title && p !== "/me" && <TitleSkel action={["/day", "/setup", "/dashboard"].includes(p)} />}
      {body}
    </div>
  );
}

/** While the app starts: the app frame (side menu, top bar; on phones the header and bottom bar) + the page skeleton. */
export function AppSkeleton({ path = "" }) {
  if (path.startsWith("/signin")) return <SignInSkel />;
  let collapsed = false;
  try { const v = localStorage.getItem("salon.sidebar"); collapsed = v ? v === "collapsed" : window.innerWidth < 1024; } catch { /* storage blocked */ }
  return (
    <div className="flex min-h-full">
      <aside aria-hidden="true" className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-sidebar md:flex ${collapsed ? "w-[72px]" : "w-[248px]"}`}>
        <div className="flex h-16 items-center gap-3 px-4"><Bone className="h-9 w-9 rounded-xl" />{!collapsed && <Bone className="h-4 w-24" />}</div>
        <div className="flex flex-1 flex-col gap-2 px-3 pt-2">
          {Array.from({ length: 11 }, (_, i) => <Bone key={i} className={`h-9 rounded-full ${collapsed ? "w-11" : i === 0 ? "w-full" : "w-4/5"}`} />)}
        </div>
        <div className="flex items-center gap-3 border-t border-line p-4"><Bone className="h-9 w-9 rounded-full" />{!collapsed && <Bone className="h-4 w-20" />}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header aria-hidden="true" className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 md:px-6 lg:px-8">
          <Bone className="h-9 w-9 rounded-xl md:hidden" />
          <Bone className="hidden h-8 w-56 rounded-full md:block" />
          <div className="ml-auto flex items-center gap-2"><Bone className="h-9 w-28 rounded-full" /><Bone className="h-10 w-10 rounded-full" /></div>
        </header>
        <main className="flex-1 px-4 pb-28 pt-6 md:px-6 md:pb-8 lg:px-8"><PageSkeleton path={path} /></main>
      </div>
      <nav aria-hidden="true" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-surface px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="flex flex-col items-center gap-1"><Bone className="h-6 w-10 rounded-full" /><Bone className="h-2.5 w-12" /></div>)}
      </nav>
    </div>
  );
}

function SignInSkel() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-full place-items-center p-4">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="card w-full max-w-md space-y-4 p-6">
        <Bone className="h-10 w-10 rounded-xl" /><Bone className="h-7 w-48" /><Bone className="h-3.5 w-64 max-w-full" />
        <Bone className="h-11 w-full rounded-lg" /><Bone className="h-11 w-full rounded-lg" /><Bone className="h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}
