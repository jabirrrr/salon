// The sample bookings (fictional) of one branch's Saturday, Anna Nagar: the laptop's day view (screens/DayView.jsx)
// shows them, and the glass slips (BookingSlips.jsx) fly into it, one slip per booking.
import { SCREENS } from "./story.js";

export const STYLISTS = ["Arjun", "Divya", "Rahul", "Sana"];
export const START = 10, END = 18, ROW = 50;   // 10:00 → 18:00, px per hour
// [stylist, start (hours), minutes, client, service]
export const BOOKINGS = [
  [0, 10, 30, "Ravi", "Classic Haircut"], [3, 10, 45, "Leela", "Manicure"], [1, 10.5, 45, "Nisha", "Blow-dry"],
  [2, 11, 45, "Vikram", "Skin Fade"], [0, 11, 30, "Imran", "Beard Trim"], [1, 12, 60, "Asha", "Classic Facial"],
  [3, 12.5, 60, "Fatima", "Pedicure"], [0, 13, 60, "Kavya", "Hair Colour"], [2, 14, 30, "Joel", "Taper Haircut"],
  [1, 15, 60, "Megha", "Hair Spa"], [0, 16, 45, "Priya", "Layer Cut"], [3, 16.5, 15, "Tara", "Threading"], [2, 17, 30, "Sameer", "Shave"],
];
export const top = (h) => (h - START) * ROW;
/** A booking card's height in px: its minutes to scale, but never less than one full line of text (a 15-minute booking). */
export const tall = (min) => Math.max((min / 60) * ROW, 24) - 2;
export const clock = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")}`; };

/** The p at which booking i appears on the laptop (DayView shows round(count × progress) of them). */
export const bookingAt = (i) => {
  const [a, b] = SCREENS.dayview.rows;
  return a + ((b - a) * (i + 0.5)) / BOOKINGS.length;
};

/** The centre of booking i's slot on the laptop's screen, in its CSS pixels (the layout of .day in landing.css). */
export function slotOn(i, screenW) {
  const [col, h, min] = BOOKINGS[i];
  const left = 8 + 52, gap = 10, w = (screenW - left - 16 - 3 * gap) / 4;
  return { x: left + col * (w + gap) + w / 2, y: 52 + 12 + 38 + top(h) + tall(min) / 2, w };
}
