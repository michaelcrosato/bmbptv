// The input shapes other folders read: raw input for one frame, touch sticks and UI actions.

export type UiAction = 'pause' | 'map' | 'mute' | 'fullscreen' | 'camera' | 'dev' | 'devStep' | 'diagnostics' |
  'back' | 'confirm' | 'up' | 'down' | 'left' | 'right' | 'tabPrev' | 'tabNext';

export interface Stick {
  id: number; x: number; y: number; px: number; py: number; dx: number; dy: number; angle: number;
}

export interface RawInput {
  move: {x: number; y: number};      // screen direction, length <= 1
  aimAngle: number | null;           // screen angle from keys, sticks or the right touch stick
  pointer: {x: number; y: number} | null; // mouse position on the canvas (CSS pixels), when the mouse aims
  fire: boolean;
  action: number; exit: number; room: number; // presses since the last read
  extra: number;                     // bit i: the active room's key i was pressed since the last read
  touchAuto: boolean;                // touch auto-fire is on and a touch stick is active
  device: 'keyboard' | 'touch' | 'pad';
}

// Returns true when the action was used (the key's default is then prevented). pad: the index of the controller that
// sent it (none for keys); same-screen co-op tells its players apart by it.
export type ActionHandler = (action: UiAction, event?: KeyboardEvent, pad?: number) => boolean;

// A key the active room reads (its RoomKey data): the keyboard code, its bit in the frame, an optional pad button.
export interface RoomKeyBinding { code: string; bit: number; pad?: number }
