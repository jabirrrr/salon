// The laptop's screen: Salon Desk's front-desk day view for one branch (fictional sample data, labelled). As the
// visitor scrolls, the bookings arrive one by one; then a booking for 4:00 PM with Arjun aims at a slot that is
// already taken, is refused ("Arjun is already booked at 4:00 PM") and lands at the next free time, 4:45 PM: the
// product refusing a double booking, as on the current welcome page.
import { span, useStep } from "../landingStore.js";
import { SCREENS } from "../story.js";
import { BOOKINGS, clock, END, ROW, START, STYLISTS, tall, top } from "../bookings.js";

const COLORS = ["#E8EAFB", "#FBEFE3", "#E6F4EC", "#F7E8EF"];

export default function DayView() {
  const shown = useStep((p) => Math.round(BOOKINGS.length * span(p, ...SCREENS.dayview.rows)));
  const clash = useStep((p) => { const t = span(p, ...SCREENS.dayview.clash); return t <= 0 ? 0 : t < 0.3 ? 1 : t < 0.62 ? 2 : 3; });
  // the clashing booking: 1 dropping onto Arjun's 4:00 PM (taken), 2 refused, 3 moved to 4:45 PM
  const kiranAt = clash === 3 ? 16.75 : 16;
  return (
    <div className="app">
      <header className="app-bar">
        <span className="app-logo">Salon Desk</span>
        <span className="app-crumb">Maison Aura · Anna Nagar</span>
        <span className="app-date">Saturday</span>
        <span className="app-sample">Sample data</span>
      </header>
      <div className="day">
        <div className="day-times">
          {Array.from({ length: END - START + 1 }, (_, i) => <span key={i} style={{ top: i * ROW }}>{clock(START + i)}</span>)}
        </div>
        <div className="day-cols">
          {STYLISTS.map((s, c) => (
            <div key={s} className="day-col">
              <div className="day-head"><span className="day-avatar">{s[0]}</span>{s}</div>
              <div className="day-grid" style={{ height: (END - START) * ROW, "--row": `${ROW}px` }}>
                {BOOKINGS.map(([col, h, min, client, service], i) => col === c && i < shown && (
                  <div key={i} className={`booking pop ${min < 45 ? "booking--line" : ""}`} style={{ top: top(h), height: tall(min), background: COLORS[c] }}>
                    <span><b>{client}</b> · {service}</span><small>{clock(h)}</small>
                  </div>
                ))}
                {c === 0 && clash > 0 && (
                  <div className={`booking booking--new ${clash === 2 ? "is-refused" : ""} ${clash === 3 ? "is-moved" : ""}`}
                    style={{ top: top(kiranAt), height: tall(45), left: clash === 1 ? 10 : 4 }}>
                    <span><b>Kiran</b> · Haircut</span><small>{clock(kiranAt)}</small>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        {clash === 2 && <div className="toast toast--no">Arjun is already booked at 4:00 PM</div>}
        {clash === 3 && <div className="toast toast--ok">Booked at the next free time: 4:45 PM with Arjun</div>}
      </div>
    </div>
  );
}
