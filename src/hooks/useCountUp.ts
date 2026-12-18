import { useEffect, useState } from 'react';

export function useCountUp(target: number, durationMs = 750): number {
  const [val, setVal] = useState(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || target === 0) {
      setVal(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Apple ease-out quint
      const eased = 1 - Math.pow(1 - t, 4);
      setVal(Math.round(from + (target - from) * eased));
      if (t < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return val;
}
