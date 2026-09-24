// The arena view chosen for each screen orientation (ALL or NEAR), saved on this device and never networked.
// null means "not chosen": the camera then uses its default for that orientation.
import type {CameraChoice, CameraView, SaveKey} from './persistence-types.ts';

const view = (v: unknown): CameraView | null => (v === 'all' || v === 'near' ? v : null);

// Unknown values count as "not chosen" (the legacy rule), so one bad field never loses the other.
export function cameraChoiceFrom(raw: unknown): CameraChoice | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  return {portrait: view(r.portrait), landscape: view(r.landscape)};
}

export const cameraChoiceKey: SaveKey<CameraChoice> = {
  name: 'bmbp2-camera', version: 1, maxBytes: 200, defaults: () => ({portrait: null, landscape: null}),
  read: raw => cameraChoiceFrom(raw),
};
