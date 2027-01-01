// Every picture in the interface, drawn here as inline SVG. Lines use currentColor so the same
// icon works in ink on paper and in cream on paint; fills come from the farm palette.
import type { CueKind } from '../contracts.ts';
import type { CardId } from '../../shared/protocol.ts';

const RED = '#C4392C', BARN = '#A8402F', TEAL = '#43A59C', YEL = '#E8B13A', HAY = '#DDB55A', ORG = '#DE8A35', PINK = '#E3A294', PINKD = '#C07A6F', CREAM = '#F6EEDD', MUD = '#8A6246', GRASS = '#8C9556', METAL = '#A9AFAC';
const INK = '#2F2118';

const svg = (box: number, body: string, w = 3): string =>
  `<svg viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" focusable="false">${body}</svg>`;
const s48 = (body: string): string => svg(48, body, 2.8);
/** Filled silhouette plus line. */
const p = (d: string, fill = 'none', extra = ''): string => `<path d="${d}" fill="${fill}" ${extra}/>`;
const dot = (x: number, y: number, r: number, fill = 'currentColor'): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;

// ---------------------------------------------------------------- portraits
// Passport photos: dead ahead, no expression, tiny eyes under a heavy lid.
const head = (body: string): string => `<svg viewBox="0 0 96 96" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">${body}</svg>`;
const eye = (x: number, y: number, side: 1 | -1, r = 3.3): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${x + 1}" cy="${y - 0.6}" r=".9" fill="${CREAM}" stroke="none"/><path d="M${x - 6} ${y - 3.2 - side * 0.25}L${x + 6} ${y - 3.2 + side * 0.25}" stroke-width="3.4"/>`;

export const SPECIES_HEAD: readonly string[] = [
  // chicken
  head(
    p('M20 95C20 79 25 67 32 60H64C71 67 76 79 76 95Z', '#C98544') +
    p('M29 80l5 8 6-9 8 9 8-9 6 9 5-8', 'none', `stroke="${MUD}" stroke-width="3"`) +
    p('M33 27C24 21 27 9 36 13C35 3 48 1 50 11C56 4 67 9 62 19C62 24 60 27 58 30Z', RED) +
    p('M48 21C63 21 72 32 72 46S62 71 48 71 24 60 24 46 33 21 48 21Z', CREAM) +
    p('M30 60c5 6 11 9 18 9s13-3 18-9', 'none', 'stroke="#D8C6A2" stroke-width="4"') +
    p('M43 60C36 65 37 76 42 76S47 70 48 65C49 70 49 76 54 76S60 65 53 60Z', RED) +
    p('M37 50C42 42 54 42 59 50C57 57 53 62 48 63C43 62 39 57 37 50Z', YEL) + p('M38 51.5C44 55 52 55 58 51.5', 'none', 'stroke-width="3"') +
    eye(32, 41, 1) + eye(64, 41, -1)),
  // duck
  head(
    p('M22 95C22 84 28 74 35 70H61C68 74 74 84 74 95Z', '#A98B66') +
    p('M33 71C42 77 54 77 63 71L65 79C54 85 42 85 31 79Z', CREAM) +
    p('M44 13C42 7 47 3 52 6C50 7 50 10 52 13Z', '#3F7A5E') +
    p('M48 12C65 12 75 24 75 41S64 74 48 74 21 58 21 41 31 12 48 12Z', '#3F7A5E') +
    p('M31 24C36 18 43 17 48 17', 'none', 'stroke="#68A183" stroke-width="4"') +
    p('M26 53C27 46 37 43 48 43S69 46 70 53C72 61 62 69 48 69S24 61 26 53Z', YEL) +
    p('M27 56C36 63 60 63 69 56', 'none') + p('M43 49l-1.4 3M53 49l1.4 3', 'none', 'stroke-width="2.6"') +
    eye(33, 35, 1) + eye(63, 35, -1)),
  // pig
  head(
    p('M25 36C10 32 6 17 11 9C22 9 34 17 38 27Z', PINKD) + p('M71 36C86 32 90 17 85 9C74 9 62 17 58 27Z', PINKD) +
    p('M48 19C71 19 84 33 84 53S70 89 48 89 12 73 12 53 25 19 48 19Z', PINK) +
    p('M26 33C32 27 40 25 47 25', 'none', 'stroke="#F0BDB0" stroke-width="4"') +
    p('M33 79C42 85 54 85 63 79', 'none', 'stroke-width="3.2"') +
    p('M48 49C60 49 67 54 67 62S60 75 48 75 29 70 29 62 36 49 48 49Z', '#CF8479') +
    `<ellipse cx="41" cy="62" rx="3" ry="4.6" fill="${INK}" stroke="none"/><ellipse cx="55" cy="62" rx="3" ry="4.6" fill="${INK}" stroke="none"/>` +
    eye(27, 46, 1) + eye(69, 46, -1)),
  // goat: rectangular pupils, as nature insisted
  head(
    p('M37 27C37 14 28 4 16 5C17 15 23 25 31 33Z', '#CDBB98') + p('M59 27C59 14 68 4 80 5C79 15 73 25 65 33Z', '#CDBB98') +
    p('M29 41C18 34 7 38 3 47C11 54 23 54 31 49Z', MUD) + p('M67 41C78 34 89 38 93 47C85 54 73 54 65 49Z', MUD) +
    p('M41 78C41 86 43 91 48 95C53 91 55 86 55 78Z', CREAM) +
    p('M48 19C63 19 71 28 70 42C69 58 63 81 48 81S27 58 26 42C25 28 33 19 48 19Z', '#8F7357') +
    p('M48 21C53 27 54 40 53 50C60 54 61 63 58 71C56 77 52 79 48 79S40 77 38 71C35 63 36 54 43 50C42 40 43 27 48 21Z', CREAM, 'stroke="none"') +
    p('M43 24C45 19 51 19 53 24L50 32L48 28L46 32Z', CREAM, 'stroke-width="2.6"') +
    p('M42 60L54 60L48 66.5Z', INK, 'stroke-width="2.4"') + p('M48 67V71M41 73C45 76 51 76 55 73', 'none', 'stroke-width="2.8"') +
    [35, 61].map((x, i) => `<ellipse cx="${x}" cy="43" rx="5.4" ry="4.6" fill="${YEL}" stroke-width="2.4"/><rect x="${x - 3.6}" y="41.8" width="7.2" height="2.8" rx="1" fill="${INK}" stroke="none"/><path d="M${x - 7} ${38.5 - (i ? -0.3 : 0.3)}L${x + 7} ${38.5 - (i ? 0.3 : -0.3)}" stroke-width="3.6"/>`).join('')),
];

// ---------------------------------------------------------------- verbs
const grains = (x: number, y: number): string => [[0, 0], [5, 1.6], [-5, 1.8], [10, 0.4]].map(([a, b]) => dot(x + a, y + b, 1.6, HAY)).join('');
const PECK = s48(p('M9 7C22 5 33 12 33 23C33 28 31 31 28 33L25 43L18 33C10 31 6 25 7 16', CREAM) + p('M18 33C22 35 25 35 28 33L25 43Z', YEL) + dot(22, 22, 2.3) + p('M8 7c-3-3-1-6 2-4 1-3 5-2 5 1', RED) + grains(36, 42) + p('M37 33l3-3M40 37l4-1'));
const SCRATCH = s48(p('M19 4L21 21', 'none', `stroke="${ORG}" stroke-width="5"`) + p('M17 4L19 21M23 4L23 20') + p('M21 21L10 32M21 21L22 36M21 21L33 29', 'none', `stroke="${ORG}" stroke-width="6.5"`) + p('M21 21L10 32M21 21L22 36M21 21L33 29', 'none', 'stroke-width="2.4"') + p('M5 41C14 37 24 43 32 39S42 40 44 41', 'none') + p('M36 24l5-4M38 31l6-1M5 24l3 3'));
const PREEN = s48(p('M38 6C22 7 11 18 10 37C27 37 39 26 38 6Z', CREAM) + p('M5 43C12 33 21 23 31 14') + p('M17 28l10-1M22 22l9-2M14 34l8 0', 'none', 'stroke-width="2.2"') + p('M40 30c3 2 3 5 0 8M34 36c2 1 2 4 0 6', 'none', 'stroke-width="2.4"'));
const DIP = s48(p('M17 20L13 10M29 20L33 10', 'none', `stroke="${ORG}" stroke-width="5"`) + p('M7 10L13 4L18 9ZM28 9L33 4L39 10Z', ORG) + p('M9 35C7 24 14 16 21 15L23 8L26 15C34 16 41 24 39 35Z', CREAM) + p('M19 23C22 25 25 25 28 22', 'none', 'stroke-width="2.4"') + p('M3 35C7 31 11 31 14 34S20 38 24 35 31 31 34 34 41 38 45 34V42C40 46 8 46 3 42Z', TEAL));
const ROOT = s48(p('M3 24C2 12 10 5 20 6C29 7 34 14 36 22L41 30L33 37L24 32C14 36 4 33 3 24Z', PINK) + p('M36 21L43 29L32 39L27 32Z', PINKD) + p('M36 30l1.4 1.6', 'none', 'stroke-width="3.2"') + p('M9 8C7 1 17 0 20 7L14 15Z', PINKD) + dot(25, 17, 2.2) + p('M20 45C23 38 28 41 32 39C35 36 41 37 45 45Z', MUD) + p('M43 24l3-4M17 41l-4 2', 'none'));
const ROLL = s48(p('M11 27C13 20 20 18 27 18S42 21 42 29 35 39 26 39 10 36 11 27Z', PINK) + p('M17 20L15 10H20L22 18ZM31 18L33 9H38L37 20Z', PINK) + p('M15 12.4H20M33 11.4H37.6', 'none', 'stroke-width="4"') + p('M12 24C6 23 3 26 3 30S7 36 12 35Z', PINKD) + p('M6 28.4v3', 'none', 'stroke-width="2.6"') + p('M14.5 28C16 30.6 19 30.6 20.5 28', 'none', 'stroke-width="2.4"') + p('M42 28c4 1 5-4 2-5', 'none', 'stroke-width="2.4"') + p('M3 42C9 38 14 45 22 42S36 39 45 43', 'none', `stroke="${MUD}" stroke-width="5"`) + p('M26 11V4M9 14L5 9', 'none'));
const CHEW = s48(p('M17 36L24 47L31 36Z', CREAM) + p('M8 20C8 9 15 4 24 4S40 9 40 20C40 32 34 39 24 39S8 32 8 20Z', CREAM) + p('M17 9H31L24 17Z', INK) + p('M24 17V23M13 24C17 30 31 30 35 24', 'none') + p('M4 33C12 30 18 29 24 29M46 36C38 31 32 29 24 28M7 43C13 36 19 31 25 29M41 44C37 37 31 31 24 29', 'none', `stroke="${INK}" stroke-width="5.2"`) + p('M4 33C12 30 18 29 24 29M46 36C38 31 32 29 24 28M7 43C13 36 19 31 25 29M41 44C37 37 31 31 24 29', 'none', `stroke="${HAY}" stroke-width="2.4"`));
const HOP = s48(p('M4 40C5 22 13 12 22 10', 'none', 'stroke-dasharray="1 6.4" stroke-width="3.4"') + p('M22 33H46V45H22Z', HAY) + p('M30 33V45M38 33V45', 'none', 'stroke-width="2.2"') + p('M27 3L37 2C38 10 35 14 36 21L28 22C27 15 30 11 27 3Z', '#8F7357') + p('M28 22L36 21L39 31H26Z', '#4A3A30') + p('M31.4 23L32 31', 'none', `stroke="${CREAM}" stroke-width="1.8"`) + p('M44 24l3-4M19 27l-4-3', 'none'));
export const CALL = s48(p('M5 20C5 10 13 5 24 5S43 10 43 20 35 35 24 35C22 35 20 35 18 34L9 41L11 31C7 28 5 25 5 20Z', CREAM) + p('M14 21C15 15 18 15 19 20S23 26 25 20 29 14 31 20 34 24 35 20', 'none', `stroke="${BARN}" stroke-width="3.2"`));
/** [act1, act2] per species, matching SPEC. */
export const VERBS: readonly (readonly [string, string])[] = [[PECK, SCRATCH], [PREEN, DIP], [ROOT, ROLL], [CHEW, HOP]];

export const MORPH = s48(p('M24 9C14 8 7 15 8 25C9 34 17 40 26 39', 'none', `stroke="${HAY}" stroke-width="7"`) + p('M24 39C34 40 41 33 40 23C39 14 31 8 22 9', 'none', `stroke="${HAY}" stroke-width="7"`) + p('M24 7C12 7 5 16 7 27M24 41C36 41 43 32 41 21') + p('M30 2L23 8L31 13M18 46L25 40L17 35') + p('M15 20C18 16 21 17 24 21M33 27C30 32 27 31 24 27', 'none', `stroke="${INK}" stroke-width="2.4"`) + dot(24, 24, 2.6));
export const TAIL = s48(p('M6 32C14 33 21 31 26 26C33 19 29 9 22 11S18 25 27 29 42 27 42 18', 'none', `stroke="${PINKD}" stroke-width="8"`) + p('M6 32C14 33 21 31 26 26C33 19 29 9 22 11S18 25 27 29 42 27 42 18', 'none', 'stroke-width="2.6"'));

// ---------------------------------------------------------------- cards
export const CARD: Record<CardId, string> = {
  echo: s48(p('M4 31C4 24 9 20 16 20S28 24 28 31 23 42 16 42C14 42 12 42 11 41L5 45L6 38C5 36 4 34 4 31Z', CREAM) + p('M11 31h10', 'none', `stroke="${BARN}"`) + p('M29 17C29 9 33 4 38 4S46 9 46 15 42 25 38 25', 'none', 'stroke-dasharray="1 5.6"') + p('M22 15C24 11 27 9 31 9M27 4L32 9L27 14')),
  entourage: s48([[9, 1], [22, 0.86], [34, 0.74]].map(([x, k]) => p(`M${x - 6 * k} 38C${x - 8 * k} 30 ${x - 7 * k} 22 ${x} 21S${x + 8 * k} 30 ${x + 6 * k} 38Z`, YEL) + dot(x + 2.4, 27.5, 1.7) + p(`M${x + 5 * k} 29l5 1.6-5 2`, ORG, 'stroke-width="2.2"')).join('') + p('M5 42H43') + p('M9 14c0-4 5-4 5 0M22 12c0-4 5-4 5 0', 'none', 'stroke-width="2.4"')),
  hayfever: s48(p('M12 38C4 38 3 28 10 26C8 17 19 13 23 19C27 11 40 14 38 23C46 24 46 37 37 38Z', '#E9D6A4') + p('M14 27l9 4M25 22l8-3M29 32l8-1M18 34l4-4', 'none', `stroke="${HAY}" stroke-width="4"`) + p('M14 27l9 4M25 22l8-3M29 32l8-1', 'none', 'stroke-width="2"') + p('M10 10l-4-5M24 9V3M38 10l4-5', 'none')),
  quickfix: s48(p('M4 24H30V43H4Z', METAL) + `<circle cx="17" cy="33.5" r="6" fill="${CREAM}"/>` + dot(17, 33.5, 2.2) + p('M8 24V20H15V24', METAL) + p('M26 20C22 15 25 12 28 14L35 19L29 9C27 5 31 4 33 7L40 15C45 20 45 26 41 29C37 31 32 27 26 20Z', '#DDA27C') + p('M18 14L14 9M21 9L20 3', 'none')),
  quitting: s48(p('M7 20H29C38 20 42 25 42 31S37 41 30 41 19 36 19 30H7Z', YEL) + `<circle cx="30.5" cy="30.5" r="4.6" fill="${CREAM}"/>` + p('M21 20V15H27V20', YEL) + p('M10 12L7 7M17 10L17 4M34 14L37 8M41 18L45 15', 'none')),
};

// ---------------------------------------------------------------- farmer
export const CAMERA = s48(p('M5 15H43V40H5Z', BARN) + p('M5 15H43V21H5Z', CREAM) + p('M13 15V9H25V15', METAL) + `<circle cx="25" cy="29" r="9" fill="${CREAM}"/><circle cx="25" cy="29" r="4.6" fill="${TEAL}"/>` + p('M36 11V15M34 11H39'));
export const CAMERA_JAM = s48(p('M6 21H34V43H6Z', BARN, 'transform="rotate(-5 20 32)"') + `<circle cx="20" cy="32" r="7.4" fill="${CREAM}"/>` + p('M16 28l8 8M24 28l-8 8', 'none') + p('M31 20C38 17 31 11 37 8S40 2 45 4', 'none', `stroke-width="9"`) + p('M31 20C38 17 31 11 37 8S40 2 45 4', 'none', `stroke="${MUD}" stroke-width="4.4"`) + p('M10 14l-3-4M18 12l0-6'));
export const GRAIN = s48(p('M6 20H31L27 37H11Z', METAL) + p('M31 23L44 13', 'none', `stroke-width="6.6"`) + p('M31 23L44 13', 'none', `stroke="${MUD}" stroke-width="2"`) + p('M7 20C10 12 27 12 30 20Z', HAY) + grains(20, 42) + dot(31, 41, 1.6, HAY) + dot(13, 16.4, 1.2, INK) + dot(19, 15, 1.2, INK) + dot(25, 17, 1.2, INK));
export const HUNGER = s48(p('M17 5V13C17 18 7 20 7 30C7 39 15 44 25 43C36 42 42 34 40 26C38 19 30 20 27 16C26 14 26 10 26 5', PINK) + p('M13 30L18 26L21 33L26 27L29 34L34 29', 'none', 'stroke-width="3"'));
export const mouse = (b: 'l' | 'r'): string => s48(p('M11 19C11 9 16 4 24 4S37 9 37 19V30C37 39 32 44 24 44S11 39 11 30Z', CREAM) + p(b === 'l' ? 'M24 4C16 4 11 9 11 19V21H24Z' : 'M24 4C32 4 37 9 37 19V21H24Z', BARN) + p('M11 21H37M24 4V21'));

// ---------------------------------------------------------------- heckling, keys 1-6
export const REACTIONS: readonly string[] = [
  // two hooves, slow clap
  s48(p('M3 34L10 27L18 37L10 45Z', CREAM) + p('M10 27C12 19 17 14 23 12L24 22L29 18C29 27 25 33 18 37Z', '#6B5040') + p('M45 34L38 27L30 37L38 45Z', CREAM) + p('M38 27C37 20 33 15 27 12L26 21', '#6B5040') + p('M29 18C30 27 27 32 30 37L38 27', '#6B5040', 'stroke="none"') + p('M30 37C25 33 23 29 24 22', 'none') + p('M25 7V2M14 10L10 5M36 10L40 5')),
  // side eye
  s48(p('M3 25C7 16 18 16 22 25C18 32 7 32 3 25Z', CREAM) + p('M26 25C30 16 41 16 45 25C41 32 30 32 26 25Z', CREAM) + dot(17, 24.6, 3.6) + dot(40, 24.6, 3.6) + p('M2 17L21 15M26 15L45 17', 'none', 'stroke-width="4"') + p('M15 41H31', 'none')),
  // flop sweat
  s48(p('M18 4C18 4 6 19 6 28C6 36 12 41 18 41S30 36 30 28C30 19 18 4 18 4Z', '#8CCBC4') + p('M12 27C12 32 14 35 18 35', 'none', `stroke="${CREAM}" stroke-width="3.2"`) + p('M38 21C38 21 33 28 33 32.5C33 36 35 38 38 38S43 36 43 32.5C43 28 38 21 38 21Z', '#8CCBC4')),
  // dropped the egg
  s48(p('M9 22C10 11 17 4 24 4S38 11 39 22L33 18L29 24L24 18L19 24L15 18Z', CREAM) + p('M5 39C5 33 12 33 15 34C19 28 31 28 34 34C39 32 44 35 43 39C42 44 7 45 5 39Z', CREAM) + `<ellipse cx="25" cy="37" rx="7" ry="4.2" fill="${YEL}"/>`),
  // cannot look: bucket on the head
  s48(p('M8 33C5 27 8 24 11 24L36 24C43 27 43 38 35 41H17C12 41 9 38 8 33Z', CREAM) + p('M21 33C25 38 32 38 36 32', 'none') + p('M20 41V46H16M30 41V46H26', 'none', `stroke="${ORG}"`) + p('M16 3H32L37 25H11Z', METAL) + p('M10 21H38V26H10Z', CREAM) + p('M14 11H34', 'none', 'stroke-width="2.2"') + p('M37 24C45 21 45 8 34 7', 'none', 'stroke-width="2.4"')),
  // best in show
  s48(p('M16 27L10 45L18 41L23 46L26 30M32 27L38 45L30 41L25 46L22 30', TEAL) + p('M24 3L28.6 6.4L34.3 6.2L35.9 11.6L40.6 14.9L38.7 20.3L40.6 25.6L35.9 28.9L34.3 34.3L28.6 34L24 37.4L19.4 34L13.7 34.3L12.1 28.9L7.4 25.6L9.3 20.3L7.4 14.9L12.1 11.6L13.7 6.2L19.4 6.4Z', BARN) + `<circle cx="24" cy="20.2" r="9" fill="${CREAM}"/>` + p('M21.4 17.4L24.8 15V26', 'none')),
];

// ---------------------------------------------------------------- sound cues
export const CUE: Record<CueKind, string> = {
  bell: s48(p('M9 35C14 31 12 13 24 13S34 31 39 35Z', YEL) + p('M20 35C20 42 28 42 28 35', ORG) + p('M24 13V7M6 20L3 14M42 20L45 14')),
  morph: MORPH,
  growl: HUNGER,
  call: CALL,
  splash: s48(p('M24 5C24 5 17 14 17 19C17 23 20 26 24 26S31 23 31 19C31 14 24 5 24 5Z', '#8CCBC4') + p('M5 36C11 30 16 30 20 35S29 40 33 35 40 31 44 36', 'none', `stroke="${TEAL}" stroke-width="4.6"`) + p('M5 36C11 30 16 30 20 35S29 40 33 35 40 31 44 36M9 20l-4-5M39 20l4-5')),
  flap: s48(p('M6 30C12 12 28 5 44 8C42 14 40 16 37 18C40 19 39 23 34 25C36 27 33 31 28 31C24 37 13 39 6 30Z', CREAM) + p('M16 28C22 20 29 16 37 18M21 31C26 27 30 25 34 25', 'none', 'stroke-width="2.4"') + p('M10 42H20M26 42H32')),
  hooves: s48([[7, 24], [27, 12]].map(([x, y]) => p(`M${x + 6} ${y}C${x} ${y + 4} ${x - 1} ${y + 13} ${x + 2} ${y + 18}L${x + 6} ${y + 15}Z`, '#6B5040') + p(`M${x + 9} ${y}C${x + 15} ${y + 4} ${x + 16} ${y + 13} ${x + 13} ${y + 18}L${x + 9} ${y + 15}Z`, '#6B5040')).join('')),
  printer: s48(p('M6 8H42V24H6Z', BARN) + p('M13 18H35V43H13Z', CREAM) + p('M17 22H31V34H17Z', GRASS) + p('M18 38.5H28', 'none', 'stroke-width="2.2"')),
  shutter: s48(`<circle cx="24" cy="24" r="18" fill="${METAL}"/>` + p('M24 15L32 19.5V28.5L24 33L16 28.5V19.5Z', CREAM) + p('M24 15L38 13M32 19.5L41 31M32 28.5L26 42M24 33L10 35M16 28.5L7 17M16 19.5L22 6', 'none', 'stroke-width="2.4"')),
  sneeze: CARD.hayfever,
  grain: GRAIN,
  whistle: CARD.quitting,
  steps: s48(p('M8 4H19V24C25 27 29 28 29 34H8Z', GRASS) + p('M8 34H29V38H8Z', '#6B5040') + p('M8 11H19', 'none') + p('M35 20c4 1 5 5 3 9M41 15c5 3 6 11 3 17', 'none')),
};

// ---------------------------------------------------------------- furniture
export const HAT = s48(p('M4 31C4 25 14 23 24 23S44 25 44 31 34 38 24 38 4 37 4 31Z', HAY) + p('M14 26C14 14 17 9 24 9S34 14 34 26C29 29 19 29 14 26Z', HAY) + p('M14 24C19 27 29 27 34 24', 'none', `stroke="${BARN}" stroke-width="4"`));
export const WHEEL = s48(`<circle cx="24" cy="24" r="18.5" stroke-width="6.4"/><circle cx="24" cy="24" r="18.5" stroke="#D2A169" stroke-width="2"/>` + p('M24 8V40M8 24H40M12.7 12.7L35.3 35.3M35.3 12.7L12.7 35.3', 'none', 'stroke-width="3"') + `<circle cx="24" cy="24" r="5" fill="${YEL}"/>`);
const WAVES = p('M8 23C8 33 14 38 24 38S40 33 40 23M24 38V45M16 45H32', 'none', 'stroke-width="4"');
export const MIC = s48(p('M17 9C17 1 31 1 31 9V22C31 31 17 31 17 22Z', CREAM) + WAVES);
export const MIC_OFF = s48(p('M17 9C17 1 31 1 31 9V22C31 31 17 31 17 22Z', CREAM) + WAVES + p('M6 5L42 43', 'none', `stroke="${BARN}" stroke-width="5"`));
export const HORN = s48(p('M5 19L14 17L38 6L40 37L15 30L6 29Z', CREAM) + p('M14 17L15 30M13 30L17 43L23 42L20 31M44 16C46 20 46 24 44 28', 'none', 'stroke-width="3.6"'));
export const GHOST = s48(p('M9 43V19C9 2 39 2 39 19V43L34 38L29 43L24 38L19 43L14 38Z', CREAM) + dot(18.5, 20, 2.8) + dot(29.5, 20, 2.8) + p('M20 28C22 31 26 31 28 28', 'none'));
export const LINK = s48(p('M20 28L29 19M22 14L27 9C31 5 37 5 40 8S43 17 39 21L34 26M26 34L21 39C17 43 11 43 8 40S5 31 9 27L14 22', 'none', 'stroke-width="4"'));
export const CHECK = s48(p('M8 26L19 37L40 11', 'none', 'stroke-width="6"'));
export const CROSS = s48(p('M12 12L36 36M36 12L12 36', 'none', 'stroke-width="5.4"'));
export const GATE = s48(p('M5 10V43M43 10V43', 'none', 'stroke-width="5"') + p('M9 18H39M9 27H39M9 36H39M11 36L37 18', 'none', 'stroke-width="3.4"'));
export const WIND_UP = s48(p('M24 24V43M24 24C17 26 8 24 8 15S17 5 24 15C31 5 40 6 40 15S31 26 24 24Z', METAL) + p('M19 43H29'));
export const DICE = s48(p('M8 14L26 7L41 16L39 35L21 42L7 32Z', CREAM) + p('M8 14L23 23L41 16M23 23L21 42', 'none') + dot(24, 14.6, 2.2) + dot(15, 27, 2.2) + dot(31, 28, 2.2) + dot(31.5, 28.5, 2.2));
export const PIN = `<svg viewBox="0 0 24 40" focusable="false"><path d="M6 2h5v36H6zM13 2h5v36h-5z" fill="#C79D6C" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 15h14v4H5z" fill="${METAL}" stroke="${INK}" stroke-width="1.2"/></svg>`;
