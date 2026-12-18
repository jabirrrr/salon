// The storyboard as data (plan §4): each scene's camera, panel side, light zone and timing.
// The 3D world reads `cam` and `zone`; the still-picture fallback reads `still` / `lit` and the wipe.

export const SCENES = [
  {
    id: "welcome", layout: "hero",
    cam: "c1", still: "s1-rest", poster: "s0",
    focal: { phone: "50% 60%" },                  // object-position of the stills on phones (desktop is centred)
    bandH: "55svh",
    announce: "Welcome to Salon Desk",
  },
  {
    id: "business", step: 1, layout: "right",
    stepLabel: "Your front desk", title: "Tell us about your salon", intro: "Your salon, its branches and when they're open.",
    cam: "c2", zone: "desk", moveIn: 3200, still: "s2-rest", lit: "s2-lit",
    focal: { phone: "42% 50%" }, bandH: "40svh",
    light: { wipe: "radial", wx: "47%", wy: "8%", ms: 1300, says: "The front desk lights up." },
    // phones: the journey card shown while the camera walks here (src/ui/JourneyCard.jsx)
    journey: { walk: "Walking in to the front desk…", place: "the front desk", tip: "Your progress is saved as you go, so you can stop and come back." },
  },
  {
    id: "team", step: 2, layout: "left",
    stepLabel: "Your team", title: "Who works with you?", intro: "Your stylists and your front-desk team. Each person signs in with their own account.",
    cam: "c3", zone: "stations", moveIn: 3600, still: "s3-rest", lit: "s3-lit",
    focal: { phone: "62% 50%" }, bandH: "40svh",
    light: { wipe: "left", ms: 1800, says: "The mirror lights come on, one after another." },
    journey: { walk: "Over to the styling stations…", place: "the styling stations", tip: "Each person signs in with their own account." },
  },
  {
    id: "menu", step: 3, layout: "right",
    stepLabel: "Your menu", title: "What do you offer?", intro: "Your services, how long each one takes, and the price.",
    cam: "c4", zone: "products", moveIn: 4000, still: "s4-rest", lit: "s4-lit",
    focal: { phone: "30% 50%" }, bandH: "40svh",
    light: { wipe: "up", ms: 1600, says: "The product wall lights up." },
    journey: { walk: "Along to the product wall…", place: "the product wall", tip: "How long each service takes shapes your booking calendar." },
  },
  {
    id: "done", layout: "center",
    cam: "c5", zone: "open", moveIn: 4000, still: "s5-rest", lit: "s5-lit",
    focal: { phone: "50% 45%" }, bandH: "55svh",
    light: { wipe: "radial", wx: "58%", wy: "35%", ms: 1700, says: "Your salon is open." },
    journey: { walk: "Through to the back of the salon…", light: "Turning on every light…", tip: "Your team's sign-in details are on the next screen." },
    announce: "Your salon is ready",
  },
];

export const STEPS = 3;
export const EXPECTED_STILLS = ["s0", "s1-rest", "s2-rest", "s2-lit", "s3-rest", "s3-lit", "s4-rest", "s4-lit", "s5-rest", "s5-lit"];

export const TIMING = {
  heroOut: 250,        // welcome text fades before the first move
  panelOut: 350,       // panel leaves after its lights are on
  back3d: 1600,        // Back in 3D: the camera really moves back along the path
  cut: 300,            // reduced motion: every camera change is a cut through an ivory fade
  stillsTravel: 1400,  // stills mode: the scene pushes out, the next one settles in
  reducedTravel: 400,  // stills mode, reduced motion: a plain crossfade
  back: 500,           // stills mode Back: crossfade to the previous scene, its lights as they were
  introStills: 2200,   // stills mode: the doors view dissolves into the view under the arch
  bridge: 700,         // the fade into the dashboard's own colours
};

/** The light zones that are on, given which scenes are lit (and the scene lighting up right now). */
export function zonesOn(lit, scene, phase) {
  const on = {};
  SCENES.forEach((sc, i) => { if (sc.zone) on[sc.zone] = !!lit[i] || (phase === "lighting" && scene === i); });
  return on;
}

export const announceFor = (i) => {
  const sc = SCENES[i];
  return sc.step ? `Step ${sc.step} of ${STEPS}: ${sc.stepLabel}` : sc.announce;
};
