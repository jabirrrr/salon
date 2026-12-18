// The bookings that fly in: small glass slips, one for each booking on the laptop's day view (the three booked on
// WhatsApp are shaped as chat bubbles). They appear as the visitor stands under the arch, hang in the salon near and far
// while the camera turns to the desk, and land on the laptop one by one, each in its own slot at the moment its booking
// appears there (bookings.js bookingAt, slotOn). Everything follows the scroll, so scrolling up flies them back out.
//
// The slips are page elements, placed every frame from points in the salon: real frosted glass, sharp text, and they
// can pass in front of the laptop's screen, which is a page element too (Devices.jsx). Decorative: aria-hidden, no
// pointer events, and below the captions.
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { fitFov } from "../world/cameras.js";
import { ease2 } from "../world/path.js";
import { LAPTOP, LAPTOP_AT } from "../world/deviceKit.js";
import { BOOKINGS, bookingAt, clock, slotOn } from "./bookings.js";
import { drift, FX, landing, span } from "./landingStore.js";
import { laptopDisplay, SHOTS } from "./story.js";

const BASE = 230;                             // a slip's width in CSS pixels before scaling (big, so it only ever shrinks)
const APPEAR = 0.162, TURN = [0.232, 0.31];  // the first slip shows; the slips leave the room for the desk
const FLY = 0.03;                             // how much scroll one slip needs to fly from beside the laptop into it
const WIDTH = { room: 0.38, desk: 0.042 };    // metres

// where each slip hangs: [across, up, metres away] in the view from under the arch, then in the view of the desk
// (across and up run -1 … 1 over the screen)
const PLACES = [
  [[-0.5, 0.42, 2.2], [-0.12, 0.42, 0.3]], [[0.5, 0.5, 2.5], [0.88, 0.42, 0.3]], [[-0.2, 0.24, 2.9], [-0.22, 0.86, 0.33]],
  [[0.74, 0.1, 1.9], [0.86, 0.84, 0.29]], [[-0.8, 0.06, 2.0], [-0.6, 0.6, 0.29]], [[0.2, 0.36, 3.0], [0.2, 0.88, 0.34]],
  [[0.42, -0.16, 2.7], [0.9, -0.04, 0.31]], [[-0.46, -0.04, 2.9], [-0.56, 0.9, 0.32]], [[0.06, 0.64, 2.4], [0.5, 0.6, 0.32]],
  [[0.8, -0.42, 2.2], [-0.46, 0.3, 0.31]], [[-0.14, -0.3, 2.8], [-0.84, 0.32, 0.29]], [[0.3, -0.54, 2.1], [0.54, 0.88, 0.31]],
  [[-0.72, 0.7, 2.8], [-0.86, 0.82, 0.28]],
];
const WHATSAPP = new Set([2, 5, 10]);   // the bookings that came in on WhatsApp: their slips are chat bubbles
const SLIPS = BOOKINGS.map((_, i) => ({ booking: i, chat: WHATSAPP.has(i) }));
const ON_PHONE = (i) => i % 2 === 0;

const els = [];   // the slips' elements, by place

export function SlipLayer({ phone }) {
  return (
    <div className="lp-slips" aria-hidden="true">
      {SLIPS.map((s, i) => {
        if (phone && !ON_PHONE(i)) return null;
        const [col, h, , client, service] = BOOKINGS[s.booking];
        return (
          <div key={i} ref={(el) => { els[i] = el; }} className={`lp-slip lp-slip--c${col} ${s.chat ? "lp-slip--chat" : ""}`} style={{ width: BASE }}>
            <span className="lp-slip-shine" />
            <span className="lp-slip-content">
              <b>{client}</b>
              <span className="lp-slip-meta">{service} · {clock(h)}</span>
              {s.chat && <small className="lp-slip-wa">Booked on WhatsApp</small>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** A point `d` metres in front of a shot's camera, `u` across and `v` up its view (-1 … 1). */
function placeIn(shot, aspect, [u, v, d]) {
  const fwd = shot.look.clone().sub(shot.pos).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd);
  const t = Math.tan((fitFov(shot.fov, aspect) * Math.PI) / 360) * d;
  return shot.pos.clone().addScaledVector(fwd, d).addScaledVector(right, u * t * aspect * (aspect < 1 ? 0.76 : 1)).addScaledVector(up, v * t);
}

export default function SlipDriver() {
  const size = useThree((s) => s.size);
  const aspect = size.width / size.height;
  const path = useMemo(() => {
    const { centre, normal } = laptopDisplay();
    const x = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, (-LAPTOP_AT.face * Math.PI) / 180, 0));
    const y = new THREE.Vector3().crossVectors(normal, x);
    const m = LAPTOP.display.w / LAPTOP.css.w;   // metres per screen pixel
    return SLIPS.map((s, i) => {
      const slot = slotOn(s.booking, LAPTOP.css.w);
      return {
        room: placeIn(SHOTS.arch, aspect, PLACES[i][0]), desk: placeIn(SHOTS.desk, aspect, PLACES[i][1]),
        slot: centre.clone().addScaledVector(x, (slot.x - LAPTOP.css.w / 2) * m).addScaledVector(y, (LAPTOP.css.h / 2 - slot.y) * m),
        up: y, slotW: slot.w * m, land: bookingAt(s.booking), tilt: i % 2 ? 1 : -1,
      };
    });
  }, [aspect]);
  const v = useMemo(() => ({ p: new THREE.Vector3(), c: new THREE.Vector3() }), []);
  useEffect(() => () => { els.length = 0; }, []);

  useFrame(({ camera }) => {   // after the camera has moved (LandingRig is mounted first)
    const p = landing.p;
    const focal = size.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    SLIPS.forEach((s, i) => {
      const el = els[i];
      if (!el) return;
      const w = path[i];
      const shown = span(p, APPEAR + i * 0.0025, APPEAR + i * 0.0025 + 0.02);
      const gone = span(p, w.land - 0.003, w.land + 0.001);
      if (shown <= 0 || gone >= 1) { if (el.style.visibility !== "hidden") el.style.visibility = "hidden"; return; }
      const turn = ease2(span(p, TURN[0] + i * 0.0004, TURN[1] + i * 0.0004));   // in step with the camera's turn, so they stay in view
      const t = span(p, w.land - FLY, w.land), fly = t * t * (3 - 2 * t);
      v.p.lerpVectors(w.room, w.desk, turn).lerp(w.slot, fly).addScaledVector(w.up, Math.sin(fly * Math.PI) * 0.035);
      // the world width shrinks from room size to desk size evenly in ratio, as the distance does
      const width = WIDTH.room * (WIDTH.desk / WIDTH.room) ** turn;
      const metres = width + (w.slotW - width) * fly;
      v.c.copy(v.p).applyMatrix4(camera.matrixWorldInverse);
      const depth = -v.c.z;
      const k = (metres * focal) / Math.max(depth, 0.02) / BASE;
      const near = depth > 0 ? 1 - span(k, 1, 1.5) : 0;   // brushing past the camera: fade instead of filling the screen
      const alpha = shown * (1 - gone) * near;
      if (alpha <= 0.01) { el.style.visibility = "hidden"; return; }
      const px = size.width / 2 + (v.c.x / depth) * focal, py = size.height / 2 - (v.c.y / depth) * focal;
      const calm = 1 - fly;
      const [ru, rv] = PLACES[i][0];
      // spatial 3D pitch/yaw/roll in the room + subtle pointer drift, flattening cleanly onto the laptop screen
      const rx = (rv * 11 + (FX ? drift.y * 5 : 0)) * calm;
      const ry = (-ru * 17 + w.tilt * 6 + (FX ? drift.x * 7 : 0)) * calm;
      const rz = (w.tilt * -2.2 * (1 - turn * 0.4)) * calm;
      el.style.visibility = "visible";
      el.style.opacity = alpha >= 0.999 ? "1" : alpha.toFixed(3);
      el.style.zIndex = String(Math.round(100 / (0.1 + depth)));
      el.style.setProperty("--sx", `${(28 + ry * 1.4).toFixed(1)}%`);
      el.style.setProperty("--sy", `${(18 - rx * 1.6).toFixed(1)}%`);
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${(py + (1 - shown) * 18).toFixed(1)}px, 0) translate(-50%, -50%) perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${k.toFixed(4)})`;
    });
  });
  return null;
}
