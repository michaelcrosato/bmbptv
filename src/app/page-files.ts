// Files the one-file game (bmbptv.html, made by tools/one-file.mjs) carries inside the page: its voices, music and
// privacy page, each a <script type="text/plain" data-file="<path>"> holding the file in base64. A copy served as a
// plain site (npm run dev) carries none and finds them next to the page instead.

const TYPES: Record<string, string> = {mp3: 'audio/mpeg', html: 'text/html'};

export class PageFiles {
  private readonly win: Window;
  private readonly inside = new Map<string, Element>();
  private readonly urls = new Map<string, string>();

  constructor(doc: Document, win: Window) {
    this.win = win;
    for (const el of doc.querySelectorAll('script[data-file]')) this.inside.set(el.getAttribute('data-file') ?? '', el);
  }

  // A file's address from its path beside the page: the page's own copy (made into a blob once), else that path.
  url(path: string): string {
    const el = this.inside.get(path);
    if (!el) return path;
    const made = this.urls.get(path);
    if (made) return made;
    const bytes = Uint8Array.from(this.win.atob((el.textContent ?? '').trim()), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], {type: TYPES[path.split('.').pop() ?? ''] ?? ''}));
    this.urls.set(path, url);
    return url;
  }

  // Links to a file the page carries (PRIVACY, TERMS) open its copy in a new tab: a game saved to disk has no file
  // beside it to open.
  openLinksInside(doc: Document): void {
    doc.addEventListener('click', event => {
      const link = (event.target as Element | null)?.closest?.('a[href]');
      const [path = '', hash] = (link?.getAttribute('href') ?? '').split('#');
      if (!this.inside.has(path)) return;
      event.preventDefault();
      this.win.open(this.url(path) + (hash ? `#${hash}` : ''), '_blank', 'noopener');
    });
  }
}
