// The Salon Desk 3D landing page (landing.html). A product story told by scrolling through the salon; it shares the 3D
// salon (src/world) with the onboarding prototype but none of its flow.
import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/oswald/500.css";
import "@fontsource/oswald/600.css";
import "@fontsource/oswald/700.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../index.css";
import "./landing.css";
import Landing from "./Landing.jsx";

// Development only: ?font=… previews a candidate display font on the real page (not shipped: the chosen face is
// self-hosted with @fontsource like the others)
const FONT_PREVIEWS = {
  cormorant: ["Cormorant+Garamond:wght@500", "'Cormorant Garamond', serif"],
  instrument: ["Instrument+Serif", "'Instrument Serif', serif"],
  playfair: ["Playfair+Display:wght@500", "'Playfair Display', serif"],
  "playfair-bold": ["Playfair+Display:wght@700;800", "'Playfair Display', serif"],
  syne: ["Syne:wght@700;800", "'Syne', sans-serif"],
  outfit: [null, "'Outfit', sans-serif"],
  jakarta: ["Plus+Jakarta+Sans:wght@600;700", "'Plus Jakarta Sans', sans-serif"],
};
const preview = import.meta.env.DEV && FONT_PREVIEWS[new URLSearchParams(window.location.search).get("font")];
if (preview) {
  const [family, stack] = preview;
  if (family) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${family}&display=block`;
    document.head.appendChild(link);
  }
  document.documentElement.style.setProperty("--font-display", stack);
  document.documentElement.dataset.font = new URLSearchParams(window.location.search).get("font");
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Landing />
  </React.StrictMode>
);
