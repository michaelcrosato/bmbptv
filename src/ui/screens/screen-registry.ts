// The UI's own screens by id. Co-op, Dev Mode and the editor add theirs at run time with Ui.register.
import type {ScreenFactory, ScreenId} from '../ui-api.ts';
import {choiceScreen} from './choice/choice-screen.ts';
import {confirmScreen} from './confirm/confirm-screen.ts';
import {featuredScreen} from './featured/featured-screen.ts';
import {guideScreen} from './guide/guide-screen.ts';
import {helpScreen} from './help/help-screen.ts';
import {languageScreen} from './title/language-menu.ts';
import {contestantHub} from './hub/contestant-hub.ts';
import {mapScreen} from './map/map-screen.ts';
import {pauseScreen} from './pause/pause-screen.ts';
import {privacyScreen} from './privacy/privacy-screen.ts';
import {recordsDialog} from './records/records-dialog.ts';
import {resultsScreen} from './results/results-screen.ts';
import {contestantNaming} from './roster/contestant-naming.ts';
import {contestantSelect} from './roster/contestant-select.ts';
import {settingsScreen} from './settings/settings-screen.ts';
import {titleScreen} from './title/title-screen.ts';
import {togetherScreen} from './together/together-screen.ts';

export function builtInScreens(): Partial<Record<ScreenId, ScreenFactory>> {
  return {
    title: titleScreen, contestants: contestantSelect, naming: contestantNaming, hub: contestantHub,
    pause: pauseScreen, help: helpScreen, settings: settingsScreen, map: mapScreen, records: recordsDialog,
    results: resultsScreen, guide: guideScreen, featured: featuredScreen, confirm: confirmScreen, choice: choiceScreen,
    privacy: privacyScreen, together: togetherScreen, language: languageScreen,
  };
}
