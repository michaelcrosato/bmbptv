export const pres = {
  roomEditorOverlayEl: /** @type {HTMLElement | null} */ (null), // set by roomEditorSetup(); null until the room editor UI exists
  clock: 0, // seconds since the page loaded (animation time)
  accumulator: 0, // frame time not yet simulated in fixed steps
  lastFrame: 0, // timestamp of the previous frame
  hudClock: 0, // time since the HUD last refreshed
  padPrevious: /** @type {Record<string, boolean>} */ ({}), // controller buttons held last frame (menu presses)
  howReturn: /** @type {Mode} */ ('title'), // where How to Play goes back to
  focusedBeforeModal: /** @type {HTMLElement | null} */ (null), // element that gets focus back when a dialog closes
  perkTimer: 0, // interval id of the perk-choice countdown
  perkDeadline: 0, // when the perk choice picks automatically
  geoBackdropCache: /** @type {CanvasGradient | null} */ (null), // the Wars of Geometry backdrop, drawn once
  viewportFrame: 0, // pending layout frame (requestAnimationFrame id)
  immersiveTried: false, // automatic fullscreen was already attempted
  touchHintUntil: 0, // the touch controls hint shows until this clock time
  mapReturn: /** @type {Mode} */ ('pause'), // where the map goes back to
  mapSelection: 'money', // room selected on the map
  previousLives: -1, // lives shown by the HUD last time (life-lost flash)
  gClassPad: /** @type {{ axis: number, confirm: boolean, index: number, next: number, cols?: number }} */ ({
    axis: 0,
    confirm: false,
    index: 0,
    next: 0,
  }), // controller state on the Gauntlet hero pick (cols: hero grid columns, measured on first use)
  showPaperURL: '', // title-screen paper texture, drawn once
  lastHint: '', // the room hint screen readers last heard
};
