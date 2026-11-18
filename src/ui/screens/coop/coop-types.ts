// What the co-op screens show and can do. The app's co-op link (app/coop-link.ts) provides it; the screens never
// touch the network. Every text shown here arrives through textContent.

// The waiting screen (a guest while the host is paused, silent or gone).
export interface CoopWaitArgs {
  read(): {title: string; text: string; rejoin: boolean};
  rejoin(): void;
  leave(): void;
}
