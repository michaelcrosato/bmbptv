// Unit tests read every line in English, as the game shows them with no translation (src/lines.ts).
import {installLanguage} from '../src/lang/lang-api.ts';
import {LINE_BLOCK} from '../src/lines.ts';

installLanguage(LINE_BLOCK, {}, 'en');
