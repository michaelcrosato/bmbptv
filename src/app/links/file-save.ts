// Saving a JSON file from the page on any device. On a touch screen that can share files, the share sheet ("Save to
// Files", mail, a chat) is how a phone keeps one; everywhere else, or when sharing fails, the browser's download.
export type FileSaved = 'saved' | 'cancelled';

const TYPE = 'application/json';
const REVOKE_MS = 60_000;  // a slow phone may start reading the download late

export async function saveJsonFile(win: Window, name: string, text: string, touch: boolean): Promise<FileSaved> {
  const nav = win.navigator, file = new File([text], name, {type: TYPE});
  if (touch && nav.canShare?.({files: [file]})) {
    // No await before share: the browser allows it only straight after the tap.
    try {
      await nav.share({files: [file], title: name});
      return 'saved';
    } catch (error) {
      if ((error as {name?: string} | null)?.name === 'AbortError') return 'cancelled'; // the player closed the sheet
    }
  }
  download(win, name, text);
  return 'saved';
}

// A hidden link to the text, clicked once.
function download(win: Window, name: string, text: string): void {
  const doc = win.document, url = URL.createObjectURL(new Blob([text], {type: TYPE}));
  const a = doc.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  doc.body.append(a);
  a.click();
  a.remove();
  win.setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}
