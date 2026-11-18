// Unit tests read every line in English, as the game shows them with no translation (src/lines.ts), and control
// tags ({key:map}) as a keyboard player reads them.
import {installLanguage, setControlLabel, t} from '../src/lang/lang-api.ts';
import {LINE_BLOCK} from '../src/lines.ts';

installLanguage(LINE_BLOCK, {}, 'en');
setControlLabel(action => t(`control.${action}.keyboard`));
