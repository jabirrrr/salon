import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, CalendarDays, BellRing, Scissors, Users, Clock3, BarChart3, Settings2, LogOut, Armchair, FlaskConical, MoreHorizontal,
  PanelLeftClose, PanelLeftOpen, MessageCircle, Smartphone, UserCog, MapPin,
} from "lucide-react";
import { useStore } from "../store.jsx";
import { needsAction } from "../lib/rules.js";
import { fmtDate } from "../lib/time.js";
import { Avatar, TimeFormatToggle } from "./ui.jsx";
import Select from "./Select.jsx";
import NotificationBell from "./NotificationBell.jsx";
import { useChatsWaiting } from "./useChatsWaiting.js";

// Real chats are on "WhatsApp chats" (pages/Chats.jsx); "WhatsApp demo" (pages/WhatsApp.jsx) runs the real bot with fake customers.
export const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "gm", "manager"] },
  { to: "/day", label: "Day view", icon: CalendarDays, roles: ["owner", "gm", "manager", "receptionist"] },
  { to: "/needs-action", label: "Needs action", icon: BellRing, roles: ["owner", "gm", "manager", "receptionist"], badge: "needs" },
  // WhatsApp takeover (2026-12-01): read chats, take over from the bot, reply
  // 017: the owner switches it per person; until the server says otherwise, everyone with the role has it
  { to: "/chats", label: "WhatsApp chats", icon: MessageCircle, roles: ["owner", "gm", "manager", "receptionist"], badge: "chats",
    allowed: (u) => u.role === "owner" || u.chatAccess !== false },
  { to: "/whatsapp-demo", label: "WhatsApp demo", icon: Smartphone, roles: ["owner", "gm", "manager"] },
  { to: "/stylists", label: "Stylists", icon: Scissors, roles: ["owner", "gm", "manager", "receptionist"] },
  { to: "/customers", label: "Customers", icon: Users, roles: ["owner", "gm", "manager", "receptionist"] },
  { to: "/hours", label: "Hours & closures", icon: Clock3, roles: ["owner", "gm", "manager"] },
  { to: "/summary", label: "Weekly summary", icon: BarChart3, roles: ["owner", "gm", "manager"] },
  // 2026-12-04: people and their performance on "Staff"; "Services" keeps the services
  { to: "/staff", label: "Staff", icon: UserCog, roles: ["owner", "gm", "manager"] },
  { to: "/setup", label: "Services", icon: Settings2, roles: ["owner", "gm", "manager"] },
];

function Logo({ withName = false, dark = false }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5" title="Salon Desk">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-secondary text-white shadow-[0_1px_2px_rgb(29_34_51/.15)]"><Armchair size={18} strokeWidth={1.75} aria-hidden="true" /></span>
      {withName && <span className={`truncate text-[15px] font-semibold tracking-[-0.01em] ${dark ? "text-white" : "text-ink"}`} style={{ fontFamily: "var(--font-heading)" }}>Salon Desk</span>}
    </div>
  );
}

// Navigation rail item: icon + label; the current section is a pale indigo pill with indigo text and a slim marker.
const railItem = (isActive, collapsed) =>
  `focus-ring relative flex h-10 shrink-0 items-center gap-3 rounded-lg text-[14px] transition-colors ${collapsed ? "justify-center px-0" : "px-3"} ${isActive
    ? "bg-sidebar-active font-semibold text-accent-ink before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-full before:bg-accent"
    : "font-medium text-sidebar-text hover:bg-sidebar-hover hover:text-ink"}`;

// Sidebar: 232px, or 72px collapsed (remembered per browser). Tablets start collapsed.
const readCollapsed = () => {
  try {
    const v = localStorage.getItem("salon.sidebar");
    if (v) return v === "collapsed";
  } catch { /* storage blocked */ }
  return typeof window !== "undefined" && window.innerWidth < 1024;
};

export default function Shell({ title, subtitle, actions, children, showBranch = true }) {
  const { user, org, db, myBranches, branchId, api, now, t, timeFmt } = useStore();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  // Phone account menu (top-right avatar): opens a small card with Sign out instead of signing out on the first tap
  const [phoneMenu, setPhoneMenu] = useState(false);
  const phoneMenuRef = useRef(null);
  const phoneBtnRef = useRef(null);
  const [more, setMore] = useState(false);
  const moreBtnRef = useRef(null);
  const [saved, setSaved] = useState(readCollapsed);
  // Tablets (768–1023px) always start with the slim sidebar; opening it there lasts for this page only.
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches);
  const [tabletOpen, setTabletOpen] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const on = () => { setNarrow(mq.matches); setTabletOpen(false); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const collapsed = narrow ? !tabletOpen : saved;
  const setCollapsed = (fn) => {
    if (narrow) { setTabletOpen((o) => !o); return; }
    setSaved((c) => {
      const next = typeof fn === "function" ? fn(c) : fn;
      try { localStorage.setItem("salon.sidebar", next ? "collapsed" : "open"); } catch { /* keep for this visit */ }
      return next;
    });
  };
  const loc = useLocation();
  // The account menu closes on a click anywhere else and on Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    const esc = (e) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [menu]);
  useEffect(() => {
    if (!more) return;
    const esc = (e) => { if (e.key === "Escape") { setMore(false); moreBtnRef.current?.focus(); } };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [more]);
  useEffect(() => {
    if (!phoneMenu) return;
    const away = (e) => { if (phoneMenuRef.current && !phoneMenuRef.current.contains(e.target)) setPhoneMenu(false); };
    const esc = (e) => { if (e.key === "Escape") { setPhoneMenu(false); phoneBtnRef.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [phoneMenu]);
  const items = NAV.filter((n) => n.roles.includes(user.role) && (!n.allowed || n.allowed(user)));
  const naCount = needsAction(db, myBranches.map((b) => b.id)).length;
  const chatsWaiting = useChatsWaiting(items.some((n) => n.badge === "chats"));
  const badge = (n) => (n.badge === "needs" ? naCount : n.badge === "chats" ? chatsWaiting : 0);
  const badgeLabel = (n) => (n.badge === "chats" ? `${chatsWaiting} waiting for a person` : `${naCount} need action`);

  const moreItems = items.length > 5 ? items.slice(4) : [];
  const moreActive = moreItems.some((n) => loc.pathname.startsWith(n.to));
  const oneBranch = myBranches.length === 1 ? myBranches[0] : null;

  return (
    <div className="flex min-h-full">
      <a href="#main" className="focus-ring sr-only z-[80] rounded-lg bg-surface px-4 py-3 text-sm font-medium text-accent-ink shadow-lg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      {/* Navigation rail (tablet and desktop) */}
      <aside
        className={`sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-line bg-sidebar text-sidebar-text transition-[width] duration-200 ease-out md:flex ${collapsed ? "w-[72px]" : "w-[232px]"}`}
        aria-label="Sidebar"
      >
        <div className={`flex h-14 shrink-0 items-center ${collapsed ? "justify-center px-0" : "px-5"}`}>
          <Logo withName={!collapsed} />
        </div>
        <nav className="scroll-thin flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-3" aria-label="Main">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              title={collapsed ? n.label : undefined}
              aria-label={`${n.label}${badge(n) > 0 ? `, ${badgeLabel(n)}` : ""}`}
              className={({ isActive }) => railItem(isActive, collapsed)}
            >
              {({ isActive }) => (
                <>
                  <n.icon size={19} strokeWidth={isActive ? 1.9 : 1.6} aria-hidden="true" className="shrink-0" />
                  {!collapsed && <span className="truncate">{n.label}</span>}
                  {badge(n) > 0 && (
                    collapsed
                      ? <span className="absolute right-2.5 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger-solid px-1 text-[10px] font-semibold text-white ring-2 ring-sidebar" aria-hidden="true">{badge(n)}</span>
                      : <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-danger-solid px-1.5 text-[11px] font-semibold text-white" aria-hidden="true">{badge(n)}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          {/* Time format sits with the account controls (moved from the top bar, 2026-11-27) */}
          {collapsed ? (
            <button onClick={() => api.setTimeFmt(timeFmt === "12h" ? "24h" : "12h")} title={`Times shown as ${timeFmt === "12h" ? "12-hour" : "24-hour"}; click to switch`}
              aria-label={`Switch to ${timeFmt === "12h" ? "24-hour" : "12-hour"} times`}
              className="focus-ring mb-1 grid h-10 w-full place-items-center rounded-lg text-xs font-semibold transition-colors hover:bg-sidebar-hover hover:text-ink">{timeFmt === "12h" ? "12h" : "24h"}</button>
          ) : (
            <div className="mb-2 flex items-center justify-between gap-2 px-1"><span className="text-xs">Time</span><TimeFormatToggle /></div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className={`focus-ring mb-1 flex h-10 w-full items-center gap-3 rounded-lg text-sm transition-colors hover:bg-sidebar-hover hover:text-ink ${collapsed ? "justify-center" : "px-3"}`}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={19} strokeWidth={1.6} /> : <><PanelLeftClose size={19} strokeWidth={1.6} /> <span>Collapse</span></>}
          </button>
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenu((m) => !m)}
              className={`focus-ring flex w-full items-center gap-3 rounded-lg py-2 text-left transition-colors hover:bg-sidebar-hover ${collapsed ? "justify-center" : "px-2"} ${menu ? "bg-sidebar-hover" : ""}`}
              aria-label="Account menu"
              aria-expanded={menu}
            >
              <Avatar name={user.id} size="sm" />
              {!collapsed && (
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{user.id}</span>
                  <span className="block truncate text-xs">{user.label}</span>
                </span>
              )}
            </button>
            {menu && (
              <div role="menu" className="rise absolute bottom-0 left-full z-40 ml-2 w-60 rounded-xl border border-line bg-surface p-2 text-ink shadow-lg">
                <div className="px-2 py-2">
                  <div className="text-sm font-medium">{user.id}</div>
                  <div className="label">{user.label} · {org.name}</div>
                </div>
                <div className="my-1 border-t border-line" />
                <button role="menuitem" onClick={api.logout} className="focus-ring flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-panel">
                  <LogOut size={16} strokeWidth={1.75} aria-hidden="true" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact top toolbar, 56px: where you are working (branch), notifications, and the demo clock */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md md:px-5 lg:px-6">
          {/* phones: the logo on every page; the 12h / 24h switch sits in the account menu so the branch has room */}
          <div className="shrink-0 md:hidden"><Logo /></div>
          <span className="hidden h-8 min-w-0 items-center gap-2 truncate rounded-full bg-panel px-3 text-xs text-muted lg:inline-flex" title="The prototype uses a fixed clock (PRD §31.4)">
            <FlaskConical size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" /> Prototype · fictional data · {fmtDate(now.date)}, {t(now.time)}
          </span>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {/* Several branches: a picker. Only one branch: just its name (nothing to choose). */}
            {showBranch && myBranches.length > 1 && (
              <Select variant="pill" aria-label="Branch" icon={MapPin} value={branchId ?? ""} onChange={(v) => api.setBranch(v)} className="max-w-[44vw] md:max-w-none"
                options={myBranches.map((b) => ({ value: b.id, label: b.name }))} />
            )}
            {showBranch && oneBranch && (
              <span className="inline-flex h-10 min-w-0 max-w-[44vw] items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[13px] font-medium text-ink md:max-w-none" title="Your branch">
                <MapPin size={15} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
                <span className="truncate"><span className="sr-only">Branch: </span>{oneBranch.name}</span>
              </span>
            )}
            <NotificationBell />
            <div className="relative md:hidden" ref={phoneMenuRef}>
              <button ref={phoneBtnRef} onClick={() => setPhoneMenu((m) => !m)} className="focus-ring grid h-11 w-11 place-items-center rounded-full"
                aria-label="Account menu" aria-haspopup="menu" aria-expanded={phoneMenu}>
                <Avatar name={user.id} size="sm" />
              </button>
              {phoneMenu && (
                <div role="menu" aria-label="Account" className="rise absolute right-0 top-full z-40 mt-2 w-[min(15rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-2 text-ink shadow-lg">
                  <div className="flex items-center gap-3 px-2 py-2">
                    <Avatar name={user.id} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{user.id}</div>
                      <div className="label truncate">{user.label} · {org.name}</div>
                    </div>
                  </div>
                  <div className="my-1 border-t border-line" />
                  <div className="flex items-center justify-between gap-2 px-2 py-1"><span className="text-sm">Time</span><TimeFormatToggle /></div>
                  <div className="my-1 border-t border-line" />
                  <button role="menuitem" autoFocus onClick={api.logout} className="focus-ring flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-danger hover:bg-danger-soft">
                    <LogOut size={16} strokeWidth={1.75} aria-hidden="true" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        {/* full width (developer 2026-12-04: "too much space on the sides"): no centred max width, 16/20/24px gutters */}
        <main id="main" tabIndex={-1} className="w-full min-w-0 flex-1 outline-none px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 md:px-5 md:pb-10 md:pt-6 lg:px-6" key={loc.pathname}>
          {/* Page header: title, a line of context, and the page's own actions on the right */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <h1 className="t-page">{title}</h1>
              {subtitle && <p className="mt-1 text-[13px] text-muted md:text-sm">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {children}
        </main>
      </div>

      {/* Bottom bar (phone) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around gap-1 border-t border-line bg-surface/95 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md md:hidden" aria-label="Main">
        {(items.length > 5 ? items.slice(0, 4) : items).map((n) => (
          <NavLink key={n.to} to={n.to} onClick={() => setMore(false)} className={({ isActive }) => `focus-ring relative flex min-h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium ${isActive ? "text-accent-ink" : "text-muted"}`}>
            {({ isActive }) => (
              <>
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${isActive ? "bg-accent-soft" : ""}`}><n.icon size={20} strokeWidth={isActive ? 1.9 : 1.6} aria-hidden="true" /></span>
                {n.label.split(" ")[0]}
                {badge(n) > 0 && <><span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-danger-solid ring-2 ring-surface" aria-hidden="true" /><span className="sr-only">, {badgeLabel(n)}</span></>}
              </>
            )}
          </NavLink>
        ))}
        {items.length > 5 && (
          <button ref={moreBtnRef} onClick={() => setMore((m) => !m)} aria-haspopup="true" className={`focus-ring flex min-h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium ${more || moreActive ? "text-accent-ink" : "text-muted"}`} aria-expanded={more}>
            <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${more || moreActive ? "bg-accent-soft" : ""}`}><MoreHorizontal size={20} strokeWidth={1.75} aria-hidden="true" /></span>
            More
          </button>
        )}
      </nav>
      {more && (
        <>
          <button aria-label="Close menu" tabIndex={-1} onClick={() => setMore(false)} className="fixed inset-0 z-20 cursor-default bg-ink/10 md:hidden" />
          <div className="rise fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-2 shadow-lg md:hidden">
            {moreItems.map((n) => (
              <NavLink key={n.to} to={n.to} onClick={() => setMore(false)}
                className={({ isActive }) => `focus-ring flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm ${isActive ? "bg-accent-soft font-semibold text-accent-ink" : "text-ink hover:bg-panel"}`}>
                <n.icon size={18} strokeWidth={1.6} aria-hidden="true" className="shrink-0" /> <span className="truncate">{n.label}</span>
                {badge(n) > 0 && <><span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-danger-solid px-1.5 text-[11px] font-semibold text-white" aria-hidden="true">{badge(n)}</span><span className="sr-only">, {badgeLabel(n)}</span></>}
              </NavLink>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
