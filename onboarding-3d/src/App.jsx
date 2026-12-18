// The onboarding: one fixed stage behind everything (the 3D salon, or its still pictures), the current scene's content
// on top. Only the welcome's scroll entry ever scrolls the page; the panels scroll inside themselves.
import { useEffect } from "react";
import Stage from "./stage/Stage.jsx";
import { useEnv } from "./stage/env.js";
import { SCENES } from "./onboarding/scenes.js";
import { flow, useFlow } from "./onboarding/store.js";
import Welcome from "./scenes/Welcome.jsx";
import BusinessForm from "./scenes/BusinessForm.jsx";
import TeamForm from "./scenes/TeamForm.jsx";
import MenuForm from "./scenes/MenuForm.jsx";
import Completion from "./scenes/Completion.jsx";
import { Bridge, LiveRegion, SkipButton, Wordmark } from "./ui/Chrome.jsx";
import JourneyCard from "./ui/JourneyCard.jsx";
import PrototypeBar from "./PrototypeBar.jsx";
import DeviceHud from "./stage/DeviceHud.jsx";
import { HUD_ON } from "./stage/hud.js";

export default function App() {
  const scene = useFlow((s) => s.scene);
  const travelTo = useFlow((s) => s.travel?.to);
  const typing = useFlow((s) => s.typing);
  const env = useEnv();

  // The store times the lights and the moves, so it needs to know about reduced motion and 3D vs still pictures.
  useEffect(() => { flow.setEnv({ reduce: env.reduce, threeD: env.threeD }); }, [env.reduce, env.threeD]);

  // Phones: how tall the salon band is (taller for the welcome and the finale, a strip while typing).
  const bandH = typing ? "12svh" : SCENES[travelTo ?? scene].bandH;
  useEffect(() => { document.documentElement.style.setProperty("--band-h", bandH); }, [bandH]);

  return (
    <>
      <Stage />
      <Wordmark />
      {scene === 0 && <Welcome />}
      {scene === 1 && <BusinessForm />}
      {scene === 2 && <TeamForm />}
      {scene === 3 && <MenuForm />}
      {scene === 4 && <Completion />}
      <JourneyCard />
      <SkipButton />
      <LiveRegion />
      <Bridge />
      <PrototypeBar />
      {HUD_ON && <DeviceHud />}
    </>
  );
}
