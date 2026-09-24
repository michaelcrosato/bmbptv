// The UI's entry point for the app (the shell itself is in ui-shell.ts, so the contract stays small).
import type {Ui, UiDeps} from './ui-api.ts';
import {UiShell} from './ui-shell.ts';

export function createUi(deps: UiDeps): Ui { return new UiShell(deps); }
