const EVENTS = ["pointerdown", "pointermove", "touchstart", "wheel", "scroll", "keydown", "focusin"] as const;

/** Runs `callback` once, on the visitor's first sign of activity. Returns a cleanup. */
export function onFirstInteraction(callback: () => void): () => void {
  const stop = () => EVENTS.forEach((name) => window.removeEventListener(name, run));
  const run = () => {
    stop();
    callback();
  };
  EVENTS.forEach((name) => window.addEventListener(name, run, { passive: true }));
  return stop;
}
