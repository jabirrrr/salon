// The iPad's screen, three apps in turn as the visitor scrolls (fictional sample data, labelled):
//   the team: every role, each with its part of the salon;
//   WhatsApp: a client booking by tapping buttons, then paying after the visit;
//   the menu: services by category with their minutes and prices; each row stocks the product wall (NicheProducts).
import { useLayoutEffect, useRef } from "react";
import { SAMPLE_MENU } from "../../lib/sampleMenu.js";
import { span, useStep } from "../landingStore.js";
import { NICHE_SLOTS, SCREENS, productsAt } from "../story.js";

function Header({ title, sub }) {
  return (
    <header className="app-bar">
      <span className="app-logo">Salon Desk</span>
      <span className="app-crumb">{title}</span>
      {sub && <span className="app-date">{sub}</span>}
      <span className="app-sample">Sample data</span>
    </header>
  );
}

const TEAM = [
  ["You", "Owner", "Every branch, the money and the settings"],
  ["Anita", "General manager", "All branches"],
  ["Farhan", "Branch manager", "Anna Nagar"],
  ["Pooja", "Receptionist", "Anna Nagar · the desk and WhatsApp"],
  ["Arjun", "Stylist", "Today: 5 bookings · on his phone"],
  ["Divya", "Stylist", "Today: 3 bookings · on her phone"],
  ["Rahul", "Stylist", "Today: 3 bookings · on his phone"],
];
function Team() {
  const n = useStep((p) => Math.round(TEAM.length * span(p, ...SCREENS.team)));
  return (
    <div className="app">
      <Header title="Team" sub="Maison Aura" />
      <ul className="list">
        {TEAM.slice(0, n).map(([name, role, part]) => (
          <li key={name} className="row pop">
            <span className="day-avatar">{name[0]}</span>
            <span className="row-main"><b>{name}</b><small>{part}</small></span>
            <span className={`role-chip ${role === "Stylist" ? "role-chip--soft" : ""}`}>{role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// [from: "client" | "salon", text, buttons?]
const CHAT = [
  ["client", "Hi"],
  ["salon", "Hi Meera! What would you like to do?", ["Book", "My bookings", "Help"]],
  ["client", "Book"],
  ["salon", "Which branch?", ["Anna Nagar", "Besant Nagar"]],
  ["client", "Anna Nagar"],
  ["salon", "Pick a service", ["Haircut · ₹400", "Hair Spa · ₹1,200", "Manicure · ₹500"]],
  ["client", "Haircut · ₹400"],
  ["salon", "Arjun is free at", ["4:45 PM", "5:30 PM"]],
  ["client", "4:45 PM"],
  ["salon", "Booked ✓ Haircut with Arjun, Saturday 4:45 PM, Anna Nagar."],
  ["salon", "Thanks for coming in, Meera!", ["Pay ₹400"]],
];
function WhatsApp() {
  const n = useStep((p) => Math.round(CHAT.length * span(p, ...SCREENS.whatsapp)));
  const body = useRef(null);
  // older messages leave the top whole, never sliced by the header
  useLayoutEffect(() => { for (const el of body.current.children) el.style.visibility = el.offsetTop < 8 ? "hidden" : "visible"; }, [n]);
  return (
    <div className="app chat">
      <header className="chat-bar"><span className="day-avatar">M</span><span><b>Maison Aura</b><small>WhatsApp · Sample chat</small></span></header>
      <div className="chat-body" ref={body}>
        {CHAT.slice(0, n).map(([from, text, buttons], i) => (
          <div key={i} className={`bubble bubble--${from} pop`}>
            {text}
            {buttons && <div className="bubble-buttons">{buttons.map((b) => <span key={b} className={b.startsWith("Pay") ? "is-pay" : ""}>{b}</span>)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

// twelve services, two from each of the first six categories: one service per three products on the wall
const MENU_COUNT = NICHE_SLOTS / 3;
const MENU_GROUPS = (() => {
  const seen = new Map();
  for (const s of SAMPLE_MENU) { const list = seen.get(s.category) ?? []; if (list.length < 2) list.push(s); seen.set(s.category, list); }
  return [...seen].slice(0, MENU_COUNT / 2);
})();
function Menu() {
  const products = useStep(productsAt);
  const rows = Math.ceil(products / 3);
  return (
    <div className="app">
      <Header title="Menu" sub={`${rows} of ${MENU_COUNT} services`} />
      <ul className="list list--menu">
        {MENU_GROUPS.map(([category, services], g) => rows > g * 2 && (
          <li key={category}>
            <p className="menu-cat pop">{category}</p>
            {services.slice(0, rows - g * 2).map((s) => (
              <div key={s.name} className="row row--menu pop"><b>{s.name}</b><small>{s.minutes} min</small><span>₹{s.price.toLocaleString("en-IN")}</span></div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function TabletScreen() {
  const app = useStep((p) => (p < SCREENS.whatsapp[0] - 0.02 ? "team" : p < SCREENS.menu[0] - 0.05 ? "whatsapp" : "menu"));
  return <div key={app} className="fade-enter h-full">{app === "team" ? <Team /> : app === "whatsapp" ? <WhatsApp /> : <Menu />}</div>;
}
