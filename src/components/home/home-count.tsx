"use client";

import { useState } from "react";

import CountUp from "@/components/motion/count-up";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

// A home count rises from 0 to its number once per mount (canonical doc 0008, WS-170).
// Assistive technology reads the final number throughout; the digits in motion are hidden.

/** How the count moves: 0.4 seconds, count mode, easing out, from 0 (doc 0008 decision 4). */
export const homeCountOptions = {
  from: 0,
  duration: 0.4,
  mode: "count",
  easing: "easeOut",
  trigger: "view",
  replayOnHover: false,
  direction: "up",
  format: "standard",
} as const;

/** One of the home dashboard's three counts. `value` is a whole number, 0 or more. */
export function HomeCount({ value }: Readonly<{ value: number }>) {
  const reducedMotion = useReducedMotion();
  const [countedTo] = useState(value);
  const [settled, setSettled] = useState(false);

  // Once the count ends, or the number changes, or motion is reduced, the plain number stays
  // for the rest of this mount: a new value is shown, not counted to (doc 0008 decision 7).
  const plain = settled || reducedMotion || value !== countedTo;
  if (plain && !settled) setSettled(true);

  if (plain) return <span data-home-count="">{value}</span>;

  return (
    <span data-home-count="">
      <span data-home-count-animation="" aria-hidden="true">
        <CountUp
          {...homeCountOptions}
          to={countedTo}
          onEnd={() => {
            setSettled(true);
          }}
        />
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
