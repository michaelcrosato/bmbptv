// Every key the game reads, in one table. Game keys feed input frames; UI keys become UI actions that the app's one
// input router handles (menus take keys first). Codes are KeyboardEvent.code values.

export const MOVE_KEYS = {up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD']};
export const AIM_KEYS = {up: ['ArrowUp', 'KeyI'], down: ['ArrowDown', 'KeyK'], left: ['ArrowLeft', 'KeyJ'],
  right: ['ArrowRight', 'KeyL']};
// Presses counted into the next input frame.
export const PRESS_KEYS = {action: ['Space'], exit: ['KeyE'], room: ['KeyT']};
// Keys that act at once, through the router.
export const UI_KEYS = {
  pause: ['Escape', 'KeyP'], map: ['KeyQ'], mute: ['KeyM'], fullscreen: ['KeyF'], camera: ['KeyZ'],
  dev: ['F8'], devStep: ['F9'], diagnostics: ['Backquote', 'F6', 'F7', 'F10'],
};
// Keys whose browser default (scrolling) is prevented during play.
export const PLAY_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'ArrowUp', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'KeyE', 'Space', 'KeyT'];

// Standard gamepad mapping (buttons by index; axes 0-1 left stick, 2-3 right stick).
export const PAD = {
  confirm: 0, back: 1, room: 3, bumperL: 4, bumperR: 5, triggerL: 6, triggerR: 7, select: 8, start: 9,
  up: 12, down: 13, left: 14, right: 15, touchpad: 17, // a DualSense's touchpad press in Chrome and Edge
  moveDead: 0.2, aimDead: 0.26,
  menuStick: 0.6, menuFirstRepeat: 380, menuRepeat: 180, // menus: stick threshold, held-direction repeat (ms)
};
