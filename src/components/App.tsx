"use client";

import { useState } from "react";
import { StoreProvider, useLedger } from "./store";
import { Intro } from "./Intro";
import { Gate } from "./Gate";
import { Shell } from "./Shell";

function Root() {
  const { userId, user, choose } = useLedger();
  const [phase, setPhase] = useState<"intro" | "gate" | "desk">(() => {
    if (sessionStorage.getItem("seiwa-seen") === "1" && userId) return "desk";
    return "intro";
  });

  if (phase === "intro") {
    return (
      <Intro
        onDone={() => {
          sessionStorage.setItem("seiwa-seen", "1");
          setPhase("gate");
        }}
      />
    );
  }
  if (phase === "gate" || !user) {
    return <Gate onEnter={(id) => { choose(id); setPhase("desk"); }} />;
  }
  return <Shell user={user} onSwitch={() => setPhase("gate")} />;
}

export default function App() {
  return (
    <StoreProvider>
      <Root />
    </StoreProvider>
  );
}
