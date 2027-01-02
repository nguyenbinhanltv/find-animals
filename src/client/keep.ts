// What the browser remembers for us. Private windows and locked-down browsers may refuse, already at the mention of the
// word; then it is simply not remembered, and the game runs all the same.
type Where = 'localStorage' | 'sessionStorage';
const shelf = (where: Where) => ({
  get(key: string): string | null { try { return window[where].getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { window[where].setItem(key, value); } catch { /* not remembered */ } },
  drop(key: string): void { try { window[where].removeItem(key); } catch { /* there was nothing */ } },
});
/** Until somebody clears it. */
export const forever = shelf('localStorage');
/** As long as this tab is open. */
export const visit = shelf('sessionStorage');
