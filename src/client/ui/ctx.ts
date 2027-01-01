import type { Settings, UiActions } from '../contracts.ts';
import type { ToastArg } from './notes.ts';
import type { Key, Vars } from './i18n.ts';

/** What every view needs from the shell. */
export interface Ctx {
  readonly actions: UiActions;
  readonly settings: Settings;
  t(key: Key, vars?: Vars): string;
  toast(key: ToastArg, name?: string): void;
  change(patch: Partial<Settings>): void;
  openSettings(): void;
  openHelp(): void;
}
export interface View {
  readonly el: HTMLElement;
  /** Language changed: rewrite all text. */
  relang(): void;
}
