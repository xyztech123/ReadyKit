"use client";

import { useEffect, useRef, useState } from "react";

interface AnimatedCountProps {
  value: number;
  durationMs?: number;
  fromZero?: boolean;
  format?: (n: number) => string;
}

/**
 * Smoothly rolls a numeric value using cubic ease-out inside requestAnimationFrame.
 */
export function AnimatedCount({
  value,
  durationMs = 520,
  fromZero = false,
  format = (n) => String(n),
}: AnimatedCountProps) {
  const [display, setDisplay] = useState<number>(fromZero ? 0 : value);
  const currentValRef = useRef<number>(fromZero ? 0 : value);

  useEffect(() => {
    const startVal = currentValRef.current;
    if (startVal === value) return;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (value - startVal) * eased);
      currentValRef.current = next;
      setDisplay(next);
      if (t < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return <>{format(display)}</>;
}
