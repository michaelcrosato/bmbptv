// The input contract: devices read into one RawInput per frame (screen directions) plus UI actions for the router.
// The key bindings are data (bindings.data.ts). The app turns RawInput into a quantized InputFrame with the camera.
export {InputDevices} from './devices.ts';
export type {ActionHandler, RawInput, RoomKeyBinding, Stick, UiAction} from './input-types.ts';
export {PAD, UI_KEYS} from './bindings.data.ts';
