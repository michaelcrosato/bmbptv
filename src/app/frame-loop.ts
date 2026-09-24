// The frame driver: measures real time (capped at 85 ms a frame), runs whole 1/60 s steps from a backlog capped at
// 0.3 s, then draws. A frame that throws stops the loop and reports the error once, so the app can show
// BROADCAST INTERRUPTED and save the session.

export const STEP_SECONDS = 1 / 60;
const FRAME_CAP = 0.085, BACKLOG_CAP = 0.3;

export interface FrameHandlers {
  // Called once per frame before stepping, with the capped frame time in seconds.
  frame(dt: number): void;
  // How many steps to run for this much backlog time; normally 1 per STEP_SECONDS (Dev Mode may scale it).
  speed(): number;
  step(): void;
  draw(dt: number, alpha: number): void;
  crash(error: unknown): void;
}

export interface FrameLoop { start(): void; stop(): void; readonly running: boolean }

export function createFrameLoop(h: FrameHandlers, raf: (cb: FrameRequestCallback) => number = requestAnimationFrame,
  caf: (id: number) => void = cancelAnimationFrame): FrameLoop {
  let last = 0, backlog = 0, handle = 0, running = false;
  const tick = (now: number) => {
    if (!running) return;
    try {
      const dt = Math.min(FRAME_CAP, last ? Math.max(0, (now - last) / 1000) : 0);
      last = now;
      h.frame(dt);
      backlog = Math.min(BACKLOG_CAP, backlog + dt * h.speed());
      while (backlog >= STEP_SECONDS) {
        h.step();
        backlog -= STEP_SECONDS;
      }
      h.draw(dt, backlog / STEP_SECONDS);
      handle = raf(tick);
    } catch (error) {
      running = false;
      h.crash(error);
    }
  };
  return {
    start() { if (running) return; running = true; last = 0; handle = raf(tick); },
    stop() { running = false; caf(handle); },
    get running() { return running; },
  };
}
