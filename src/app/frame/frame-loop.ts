// The frame driver: measures real time (capped at 85 ms a frame), runs whole 1/60 s steps until the game has reached
// the frame's moment, then draws that moment: `alpha` of the way from the step before the newest to the newest, so
// motion is even on any screen (a 144 Hz screen draws 2.4 frames a step) without drawing the past. A frame time
// within a millisecond of 2 or 1 steps (half that of 1/2, a quarter of 1/4) counts as exactly that, and on 60 and
// 30 Hz screens the steps are kept a quarter step clear of the frames, so timestamps that wobble never run 0 and 2
// steps in turn (uneven for input, and for a co-op guest's frames on their way to the host). The backlog is capped
// at 0.3 s. A frame that throws stops the loop and reports the error once, so the app can show BROADCAST
// INTERRUPTED and save the session.

export const STEP_SECONDS = 1 / 60;
const FRAME_CAP = 0.085, BACKLOG_CAP = 0.3, SNAP = 0.001, CENTER = 0.1;
const SNAPS = [2, 1, 1 / 2, 1 / 4].map(n => n * STEP_SECONDS);

export interface FrameHandlers {
  // Called once per frame before stepping, with the capped frame time in seconds.
  frame(dt: number): void;
  // How many steps to run for this much backlog time; normally 1 per STEP_SECONDS (Dev Mode may scale it).
  speed(): number;
  step(): void;
  // alpha: 0..1, where the frame's moment lies between the step before the newest (0) and the newest (1).
  draw(dt: number, alpha: number): void;
  crash(error: unknown): void;
}

export interface FrameLoop { start(): void; stop(): void; readonly running: boolean }

// A frame time a whisker away from a whole number of steps (or a half or quarter step) is that exactly.
export function snapFrame(dt: number): number {
  for (const s of SNAPS) if (Math.abs(dt - s) < SNAP * Math.min(1, s / STEP_SECONDS)) return s;
  return dt;
}

export function createFrameLoop(h: FrameHandlers, raf: (cb: FrameRequestCallback) => number = requestAnimationFrame,
  caf: (id: number) => void = cancelAnimationFrame): FrameLoop {
  // ahead: how far the newest step is past the frame's moment, 0..1 step (in seconds).
  let last = 0, ahead = 0, handle = 0, running = false;
  const tick = (now: number) => {
    if (!running) return;
    try {
      const dt = snapFrame(Math.min(FRAME_CAP, last ? Math.max(0, (now - last) / 1000) : 0));
      last = now;
      h.frame(dt);
      let owed = Math.min(BACKLOG_CAP, dt * h.speed() - ahead);
      // Whole steps a frame: ease the newest step toward a quarter step past the frame's moment.
      if (dt === STEP_SECONDS || dt === 2 * STEP_SECONDS) owed += (ahead - STEP_SECONDS / 4) * CENTER;
      while (owed > 1e-9) {
        h.step();
        owed -= STEP_SECONDS;
      }
      ahead = -Math.min(0, owed);
      h.draw(dt, 1 - ahead / STEP_SECONDS);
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
