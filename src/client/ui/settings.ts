import type { Quality, Settings } from '../contracts.ts';
import { calm } from './dom.ts';

const KEY = 'lo-duoi.settings', NAME = 'lo-duoi.name';

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
/** Private windows and locked-down browsers may refuse storage; the game still has to run. */
const write = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* not remembered */ } };

const num = (v: unknown, min: number, max: number, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

export function loadSettings(): Settings {
  let s: Partial<Record<keyof Settings, unknown>> = {};
  try { const v: unknown = JSON.parse(read(KEY) ?? '{}'); if (v && typeof v === 'object') s = v; } catch { /* start clean */ }
  const still = calm(), q = s.quality;
  return {
    lang: s.lang === 'en' ? 'en' : 'vi',
    master: num(s.master, 0, 1, 0.8), sfx: num(s.sfx, 0, 1, 1), ambience: num(s.ambience, 0, 1, 0.6), music: num(s.music, 0, 1, 0.5), voice: num(s.voice, 0, 1, 1),
    sensitivity: num(s.sensitivity, 0.2, 3, 1), invertY: bool(s.invertY, false),
    reducedShake: bool(s.reducedShake, still), reducedFlash: bool(s.reducedFlash, still), cues: bool(s.cues, false),
    netInfo: bool(s.netInfo, true),
    quality: q === 'low' || q === 'medium' || q === 'high' ? (q satisfies Quality) : 'auto',
  };
}
export const saveSettings = (s: Settings): void => write(KEY, JSON.stringify(s));
export const loadName = (): string => (read(NAME) ?? '').trim();
export const saveName = (name: string): void => write(NAME, name);
