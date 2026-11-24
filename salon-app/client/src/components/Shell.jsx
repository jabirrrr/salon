import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, CalendarDays, BellRing, Scissors, Users, Clock3, BarChart3, Settings2, LogOut, ChevronDown, Sparkles, FlaskConical, MoreHorizontal,
} from "lucide-react";
import { useStore } from "../store.jsx";
import { needsAction } from "../lib/rules.js";
import { fmtDate } from "../lib/time.js";
import { Avatar, TimeFormatToggle } from "./ui.jsx";

// The WhatsApp simulator is cut from today's MVP (decision SCH-1): it is not in the menu; its route shows
// a short notice (App.jsx). pages/WhatsApp.jsx is kept for later.
export const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "manager"] },
  { to: "/day", label: "Day view", icon: CalendarDays, roles: ["owner", "manager", "receptionist"] },
  { to: "/needs-action", label: "Needs action", icon: BellRing, roles: ["owner", "manager", "receptionist"], badge: true },
  { to: "/stylists", label: "Stylists", icon: Scissors, roles: ["owner", "manager", "receptionist"] },
  { to: "/customers", label: "Customers", icon: Users, roles: ["owner", "manager", "receptionist"] },
  { to: "/hours", label: "Hours & closures", icon: Clock3, roles: ["owner", "manager"] },
  { to: "/summary", label: "Weekly summary", icon: BarChart3, roles: ["owner", "manager"] },
  { to: "/setup", label: "Staff & services", icon: Settings2, roles: ["owner", "manager"] },
];

function Logo() {
  return (
    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#2f7bf5] to-[#8b5cf6] text-white shadow-md" title="Salon Desk">
      <Sparkles size={18} />
    </div>
  );
}

export default function Shell({ title, subtitle, actions, children, showBranch = true }) {
  const { user, org, db, myBranches, branchId, api, now, t } = useStore();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  const [more, setMore] = useState(false);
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
  const items = NAV.filter((n) => n.roles.includes(user.role));
  const naCount = needsAction(db, myBranches.map((b) => b.id)).length;

  return (
    <div className="flex min-h-full gap-3 p-0 md:p-3">
      {/* Icon rail (desktop / tablet) */}
      <aside className="sticky top-3 z-30 hidden h-[calc(100vh-1.5rem)] w-16 shrink-0 flex-col items-center gap-3 py-3 md:flex">
        <Logo />
        <nav className="mt-6 flex flex-1 flex-col items-center gap-2.5" aria-label="Main">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              title={n.label}
              aria-label={n.label}
              className={({ isActive }) =>
                `focus-ring relative grid h-10 w-10 place-items-center rounded-full transition ${isActive ? "bg-ink text-white shadow-md" : "bg-white text-ink hover:bg-panel"}`
              }
            >
              <n.icon size={17} strokeWidth={1.8} />
              {n.badge && naCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#f2508f] px-1 text-[9px] font-semibold text-white">{naCount}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="relative" ref={menuRef}>
          <button onClick={() => setMenu((m) => !m)} className="focus-ring rounded-full" aria-label="Account menu" aria-expanded={menu}>
            <Avatar name={user.id} size="sm" ring />
          </button>
          {menu && (
            <div role="menu" className="rise card absolute bottom-0 left-12 z-40 w-56 bg-white p-4 shadow-xl ring-1 ring-line">
              <div className="font-semibold">{user.id}</div>
              <div className="label">{user.label} · {org.name}</div>
              <button onClick={api.logout} className="mt-3 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm hover:bg-panel">
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Content panel */}
      <main className="min-w-0 flex-1 bg-panel/80 pb-24 md:rounded-[2rem] md:pb-6">
        <header className="flex flex-wrap items-center gap-3 px-4 pb-2 pt-4 md:px-7 md:pt-6">
          <div className="md:hidden"><Logo /></div>
          <div className="mr-auto min-w-0">
            <h1 className="truncate text-xl font-semibold md:text-2xl">{title}</h1>
            {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs text-muted lg:inline-flex" title="The prototype uses a fixed clock (PRD §31.4)">
            <FlaskConical size={13} /> Prototype · fictional data · clock {fmtDate(now.date)}, {t(now.time)}
          </span>
          <TimeFormatToggle />
          {showBranch && myBranches.length > 0 && (
            <label className="relative inline-flex items-center">
              <span className="sr-only">Branch</span>
              <select
                value={branchId ?? ""}
                onChange={(e) => api.setBranch(e.target.value)}
                className="focus-ring appearance-none rounded-full bg-white py-2 pl-4 pr-9 text-sm font-medium shadow-sm"
              >
                {myBranches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} · {b.area}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 text-muted" />
            </label>
          )}
          <button onClick={api.logout} className="focus-ring rounded-full md:hidden" aria-label="Sign out">
            <Avatar name={user.id} size="sm" />
          </button>
          {actions}
        </header>
        <div className="px-4 pt-3 md:px-7" key={loc.pathname}>{children}</div>
      </main>

      {/* Bottom bar (phone) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around gap-1 overflow-x-auto border-t border-line bg-white/95 px-2 py-2 backdrop-blur md:hidden" aria-label="Main">
        {(items.length > 5 ? items.slice(0, 4) : items).map((n) => (
          <NavLink key={n.to} to={n.to} className={({ isActive }) => `relative flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] ${isActive ? "text-ink" : "text-muted"}`}>
            {({ isActive }) => (
              <>
                <span className={`grid h-8 w-8 place-items-center rounded-full ${isActive ? "bg-ink text-white" : ""}`}><n.icon size={16} /></span>
                {n.label.split(" ")[0]}
                {n.badge && naCount > 0 && <span className="absolute right-2 top-0 h-2 w-2 rounded-full bg-[#f2508f]" />}
              </>
            )}
          </NavLink>
        ))}
        {items.length > 5 && (
          <button onClick={() => setMore((m) => !m)} className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] ${more ? "text-ink" : "text-muted"}`} aria-expanded={more}>
            <span className={`grid h-8 w-8 place-items-center rounded-full ${more ? "bg-ink text-white" : ""}`}><MoreHorizontal size={16} /></span>
            More
          </button>
        )}
      </nav>
      {more && (
        <div className="rise card fixed inset-x-3 bottom-20 z-30 grid grid-cols-2 gap-2 p-3 md:hidden">
          {items.slice(4).map((n) => (
            <NavLink key={n.to} to={n.to} onClick={() => setMore(false)} className="flex items-center gap-2 rounded-2xl bg-panel px-3 py-2.5 text-sm">
              <n.icon size={16} /> {n.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
