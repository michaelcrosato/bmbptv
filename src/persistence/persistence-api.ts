// The persistence contract: every value saved in the browser, each with a schema, a version and a size limit.
// Unreadable data is kept, never overwritten. The legacy game's keys are read once and never changed.
export {browserStore, createStore} from './store.ts';
export type {SaveKey, Store} from './store.ts';
export {defaultSettings, legacySettingsKey, settingsKey} from './settings.ts';
export type {Settings} from './settings.ts';
