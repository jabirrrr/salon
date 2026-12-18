import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
// Self-hosted fonts (no Google Fonts request): Cormorant Garamond for titles, Outfit (the dashboard's face) for the rest.
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "./index.css";
import App from "./App.jsx";
import { flow } from "./onboarding/store.js";

// Judging switches in the address:
//   ?fresh          forget the saved draft        ?sample          fill every form with fictional data
//   ?scene=0..4     open at a scene               ?mode=3d|stills  (the browser pane reports 3G: use ?mode=3d)
//   ?motion=reduce  as if the device asked for reduced motion
//   ?lookdev        the Gate A look-dev room (views, light zones, colour schemes, stats)
//   ?hud            Gate C: the device read-out (frame rate of every camera move and scene, graphics chip, tier)
const q = new URLSearchParams(window.location.search);
const LookDev = lazy(() => import("./LookDev.jsx"));
if (import.meta.env.DEV) window.__flow = flow;   // for scripted checks of the flow (development only)

if (!q.has("lookdev")) {
  if (q.has("fresh")) flow.reset();
  if (["stills", "3d"].includes(q.get("mode"))) flow.set({ forceMode: q.get("mode") });
  if (q.get("motion") === "reduce") flow.set({ forceReduce: true });
  if (q.has("sample")) flow.fillSample();
  if (q.has("scene")) {
    const k = Number(q.get("scene"));
    if (Number.isInteger(k) && k >= 0 && k <= 4) flow.jump(k);
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {q.has("lookdev") ? <Suspense fallback={null}><LookDev /></Suspense> : <App />}
  </React.StrictMode>
);
