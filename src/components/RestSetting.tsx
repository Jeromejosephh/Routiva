"use client";

import { useState, useSyncExternalStore } from "react";
import Choice from "@/components/Choice";
import { REST_CHOICES, restLabel } from "@/lib/rest";
import { isSoundOn, playSound, prepareSound, setSoundOn } from "@/lib/rest-sound";
import { toast } from "@/lib/toast";

const noChanges = () => () => {};

export default function RestSetting({ saved }: { saved: number }) {
  const [seconds, setSeconds] = useState(saved);
  const [picked, setPicked] = useState<boolean>();
  const stored = useSyncExternalStore(noChanges, isSoundOn, () => true);
  const sound = picked ?? stored;

  function chooseSound(on: boolean) {
    setPicked(on);
    setSoundOn(on);
    if (!on) return;
    prepareSound();
    void playSound();
  }

  async function choose(next: number) {
    setSeconds(next);
    const ok = await fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restSeconds: next }),
    }).then(
      (res) => res.ok,
      () => false
    );
    if (ok) return;
    setSeconds(seconds);
    toast({ message: "Couldn't change the rest timer. Try again.", variant: "error" });
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="rest" className="font-medium">
          Rest timer
        </label>
        <select
          id="rest"
          value={seconds}
          className="h-11 rounded-xl bg-raised px-3 text-sm"
          onChange={(e) => choose(Number(e.target.value))}
        >
          {REST_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {restLabel(choice)}
            </option>
          ))}
        </select>
      </div>
      {seconds > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium">Timer sound</span>
          <div className="w-36">
            <Choice
              label="Timer sound"
              options={[
                { value: "on", label: "On" },
                { value: "off", label: "Off" },
              ]}
              value={sound ? "on" : "off"}
              onChange={(next) => chooseSound(next === "on")}
            />
          </div>
        </div>
      )}
    </>
  );
}
