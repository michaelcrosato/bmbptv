// "Full screen on start": the first time a run starts from a click, the page goes full screen (once per page, and
// only when the setting is on and the page is not full screen already). Clicks count as the gesture browsers need.
import type {UiActions, UiView} from '../ui-api.ts';

let tried = false;

export function enterImmersive(doc: Document, view: UiView, actions: UiActions): void {
  if (tried || !view.settings().autoFullscreen || doc.fullscreenElement) return;
  tried = true;
  actions.toggleFullscreen();
}
