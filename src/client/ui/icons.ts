// Every picture in the interface, drawn here as inline SVG. Lines use currentColor so the same
// icon works in ink on paper and in cream on paint; fills come from the farm palette.
import type { CueKind } from '../contracts.ts';
import type { ChoreKind } from '../../shared/chores.ts';
import type { HapKind } from '../../shared/happenings.ts';
import type { CardId, PrizeKind } from '../../shared/protocol.ts';
import type { Season, SeasonPick } from '../../shared/season.ts';

const RED = '#C4392C', BARN = '#A8402F', TEAL = '#43A59C', YEL = '#E8B13A', HAY = '#DDB55A', ORG = '#DE8A35', PINK = '#E3A294', PINKD = '#C07A6F', CREAM = '#F6EEDD', MUD = '#8A6246', GRASS = '#8C9556', METAL = '#A9AFAC', BRASS = '#D9A636', WOOL = '#F2E8D2', HIDE = '#4B403D', TAN = '#D29A5B', HARE = '#B79A7C';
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
  // goose: owns the place
  head(
    p('M29 95C30 82 37 72 37 58H59C59 72 66 82 67 95Z', CREAM) + p('M33 88c4 3 8 4 15 4s11-1 15-4', 'none', 'stroke="#D8C6A2" stroke-width="4"') +
    p('M48 9C64 9 72 20 71 34S62 58 48 58 26 48 25 34 32 9 48 9Z', CREAM) +
    p('M33 21C37 15 43 13 48 13', 'none', 'stroke="#FFFBF0" stroke-width="4"') +
    p('M33 41C35 32 61 32 63 41C67 55 59 69 48 69S29 55 33 41Z', ORG) + p('M40 35C40 25 56 25 56 35C56 41 40 41 40 35Z', '#C96F26') +
    p('M34 50C42 57 54 57 62 50', 'none') + p('M43 44l-1 3M53 44l1 3', 'none', 'stroke-width="2.6"') +
    eye(33, 29, 1) + eye(63, 29, -1) + p('M27 23L39.5 26.5M69 23L56.5 26.5', 'none', 'stroke-width="4"')),
  // sheep: no opinion, and it is final
  head(
    p('M48 9C56 3 66 6 69 14C78 13 86 21 83 30C92 35 92 48 84 53C88 62 81 72 72 73C68 83 57 87 48 82C39 87 28 83 24 73C15 72 8 62 12 53C4 48 4 35 13 30C10 21 18 13 27 14C30 6 40 3 48 9Z', WOOL) +
    p('M18 34c2 3 6 3 8 0M70 34c2 3 6 3 8 0M20 62c2 3 6 3 8 0M68 62c2 3 6 3 8 0', 'none', 'stroke="#CDBB98" stroke-width="3"') +
    p('M29 45C19 39 9 42 6 51C13 58 24 56 31 51Z', '#B99472') + p('M67 45C77 39 87 42 90 51C83 58 72 56 65 51Z', '#B99472') +
    p('M48 30C62 30 68 39 67 51C66 67 60 86 48 86S30 67 29 51C28 39 34 30 48 30Z', '#D9BFA0') +
    p('M33 36C29 28 37 22 43 26C47 19 57 20 59 27C66 27 68 35 62 38C57 42 51 40 48 38C44 42 36 42 33 36Z', WOOL) +
    p('M42 66H54L48 73Z', MUD, 'stroke-width="2.6"') + p('M48 73V77M41 79C45 81 51 81 55 79', 'none', 'stroke-width="2.8"') +
    eye(38, 53, 1) + eye(58, 53, -1)),
  // cow: retired, still attends
  head(
    p('M39 25C32 22 27 15 28 6C36 8 43 14 46 22Z', '#CDBB98') + p('M57 25C64 22 69 15 68 6C60 8 53 14 50 22Z', '#CDBB98') +
    p('M30 36C22 26 10 25 3 32C6 44 19 50 31 46Z', HIDE) + p('M27 37C21 32 14 31 9 34C13 41 21 44 28 42Z', PINKD, 'stroke="none"') +
    p('M66 36C74 26 86 25 93 32C90 44 77 50 65 46Z', HIDE) + p('M69 37C75 32 82 31 87 34C83 41 75 44 68 42Z', PINKD, 'stroke="none"') +
    p('M48 18C62 18 69 27 69 40C69 56 68 72 64 80C60 88 36 88 32 80C28 72 27 56 27 40C27 27 34 18 48 18Z', CREAM) +
    p('M55 20C64 22 67.4 30 67.4 40C67.4 48 67 54 66 60C58 62 52 55 52 45C52 36 57 29 55 20Z', HIDE, 'stroke="none"') +
    p('M38 23C43 28 50 28 56 22M41 29C46 32 51 31 55 27', 'none', 'stroke="#CDBB98" stroke-width="3"') +
    p('M48 60C63 60 72 66 71 76C70 87 60 92 48 92S26 87 25 76C24 66 33 60 48 60Z', '#D79C90') +
    `<ellipse cx="37" cy="72" rx="3.8" ry="3" fill="${INK}" stroke="none"/><ellipse cx="59" cy="72" rx="3.8" ry="3" fill="${INK}" stroke="none"/>` + p('M37 83C44 86 52 86 59 83', 'none', 'stroke-width="3"') +
    eye(37, 46, 1) + dot(60, 46.4, 5.2, '#D8C6A2') + eye(60, 46, -1)),
  // dog: loves this job
  head(
    p('M21 42L17 9C30 11 40 18 44 28Z', '#A66A36') + p('M75 42L79 9C66 11 56 18 52 28Z', '#A66A36') + p('M25 31L24 19C30 21 34 24 36 28Z', PINKD, 'stroke="none"') + p('M71 31L72 19C66 21 62 24 60 28Z', PINKD, 'stroke="none"') +
    p('M48 21C67 21 77 33 77 49S68 85 48 85 19 65 19 49 29 21 48 21Z', TAN) +
    p('M48 43C59 43 67 54 67 65S59 83 48 83 29 76 29 65 37 43 48 43Z', CREAM, 'stroke="none"') +
    p('M43 73C42 86 44 93 49 93S56 86 55 73Z', '#D98577') + p('M49 78v8', 'none', 'stroke-width="2.4"') +
    p('M39 57C41 52 55 52 57 57C57 63 52 67 48 67S39 63 39 57Z', INK) + dot(44.5, 56.6, 1.5, CREAM) + p('M48 67V72M35 70C38 77 45 77 48 72C51 77 58 77 61 70', 'none') +
    eye(34, 46, 1) + eye(62, 46, -1)),
  // cat: you work here
  head(
    p('M19 46L16 11L43 25Z', '#DE8F42') + p('M77 46L80 11L53 25Z', '#DE8F42') + p('M24 33L23 21L34 27Z', PINKD, 'stroke="none"') + p('M72 33L73 21L62 27Z', PINKD, 'stroke="none"') +
    p('M48 23C69 23 81 36 81 54S68 86 48 86 15 72 15 54 27 23 48 23Z', '#E9A255') +
    p('M48 26V38M39 27L41 36M57 27L55 36M18 55L27 57M19 65L28 64M78 55L69 57M77 65L68 64', 'none', 'stroke="#A85E22" stroke-width="4"') +
    p('M48 65C52 60 63 62 63 69C63 77 54 79 48 75C42 79 33 77 33 69C33 62 44 60 48 65Z', CREAM) + p('M43 60H53L48 66Z', PINKD, 'stroke-width="2.6"') +
    p('M29 69L9 66M29 74L11 78M67 69L87 66M67 74L85 78', 'none', 'stroke-width="2.4"') +
    [33, 63].map((x) => `<ellipse cx="${x}" cy="49.5" rx="6.6" ry="5.4" fill="#C7CC6B" stroke-width="2.6"/><rect x="${x - 1.5}" y="45" width="3" height="9" rx="1.5" fill="${INK}" stroke="none"/>`).join('') + p('M24 46H42M54 46H72', 'none', 'stroke-width="5"')),
  // rabbit: saw everything
  head(
    p('M39 42C27 30 24 8 32 3C43 5 47 24 46 39Z', HARE) + p('M38 34C32 25 31 14 34 9C39 14 41 25 41 34Z', PINKD, 'stroke="none"') +
    p('M52 39C51 27 55 14 64 9C71 6 82 15 83 25C76 27 70 22 67 21C63 27 60 34 58 42Z', HARE) + p('M67 21C66 16 70 12 74 14', 'none', 'stroke-width="2.8"') +
    p('M48 35C66 35 77 47 77 62S66 91 48 91 19 77 19 62 30 35 48 35Z', HARE) +
    p('M48 70C53 63 66 65 66 74C66 83 56 86 48 82C40 86 30 83 30 74C30 65 43 63 48 70Z', CREAM) + p('M43 79H53V90H43Z', '#FFFBF0', 'stroke-width="2.8"') + p('M48 80V89', 'none', 'stroke-width="2"') +
    p('M42 64H54L48 71Z', PINKD, 'stroke-width="2.6"') + p('M30 74L14 72M30 79L16 84M66 74L82 72M66 79L80 84', 'none', 'stroke-width="2.2"') +
    eye(33, 56, 1, 3.8) + eye(63, 56, -1, 3.8)),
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
/** A thick limb: ink outside, paint inside. */
const limb = (d: string, fill: string, w = 9): string => p(d, 'none', `stroke-width="${w + 5}"`) + p(d, 'none', `stroke="${fill}" stroke-width="${w}"`);
const grass = (x: number, y: number): string => p(`M${x} ${y}c0-4-2-7-4-9M${x + 3} ${y}c0-5 1-8 2-11M${x + 6} ${y}c0-4 3-7 5-8`, 'none', `stroke="${GRASS}" stroke-width="3"`);
const HISS = s48(limb('M45 42C45 30 38 27 30 26', CREAM) + p('M34 16C40 18 41 26 38 31C34 36 27 35 23 32L24 19C27 15 31 15 34 16Z', CREAM) + p('M25 18L9 15L23 25Z', ORG) + p('M23 26L12 33L25 33Z', ORG) + dot(31, 22, 2) + p('M28 16L35 19', 'none', 'stroke-width="3"') + p('M7 21L2 20M8 26L3 27M6 32L3 35', 'none'));
const SIFT = s48(limb('M44 30C44 12 30 6 23 16', CREAM) + p('M15 15C20 10 29 13 29 20C29 27 22 30 17 28C12 26 11 19 15 15Z', CREAM) + p('M16 27L13 41C17 44 22 42 23 39L25 27Z', ORG) + dot(21, 20, 2) + grass(5, 45) + grass(28, 45));
const WOOLLY = (x: number, y: number): string => p(`M${x} ${y}c-5-2-5-9 1-10c0-6 8-8 11-4c4-4 11-2 11 3c6 1 7 8 2 11c0 6-8 7-11 4c-4 4-12 2-14-4z`, WOOL);
const GRAZE = s48(WOOLLY(21, 20) + p('M9 20C12 13 23 14 24 22C25 31 21 39 14 39C8 39 6 28 9 20Z', '#D9BFA0') + p('M22 20C26 18 30 20 30 24C27 26 24 26 22 24Z', '#B99472') + dot(15, 25, 2) + p('M10 35h6', 'none', 'stroke-width="2.4"') + grass(3, 45) + grass(20, 45) + grass(34, 45));
const SHAKE = s48(WOOLLY(13, 28) + p('M16 21c2 3 5 3 7 0M26 24c2 3 5 3 7 0M18 30c2 3 5 3 7 0', 'none', 'stroke="#CDBB98" stroke-width="2.4"') + p('M7 15C4 20 4 28 7 33M41 15C44 20 44 28 41 33', 'none') + p('M8 42c2-3 6-2 6 1M33 43c1-4 6-3 6 0M36 7c2-3 6-1 5 2M6 7c1-3 5-3 6 0', 'none', 'stroke-width="2.4"'));
const CUD = s48(p('M6 15C8 6 16 3 24 3S40 6 42 15C44 27 38 34 24 34S4 27 6 15Z', '#D79C90') + `<ellipse cx="16" cy="13" rx="3.4" ry="2.8" fill="${INK}" stroke="none"/><ellipse cx="32" cy="13" rx="3.4" ry="2.8" fill="${INK}" stroke="none"/>` + p('M11 24C18 29 30 29 37 24', 'none') + p('M30 27C36 30 41 33 45 32M28 28C33 33 38 38 43 39', 'none', 'stroke-width="5.2"') + p('M30 27C36 30 41 33 45 32M28 28C33 33 38 38 43 39', 'none', `stroke="${HAY}" stroke-width="2.4"`) + p('M8 42H24M12 38L8 42L12 46M20 38L24 42L20 46', 'none'));
const WALLOW = s48(p('M19 13C15 11 13 8 14 3C18 4 21 7 22 11Z', '#CDBB98') + p('M29 13C33 11 35 8 34 3C30 4 27 7 26 11Z', '#CDBB98') + p('M15 19C11 14 5 13 2 16C4 22 10 25 15 24Z', HIDE) + p('M33 19C37 14 43 13 46 16C44 22 38 25 33 24Z', HIDE) + p('M24 10C32 10 35 15 35 22L34 38H14L13 22C13 15 16 10 24 10Z', CREAM) + p('M27 11.4C32 12.4 33.6 17 33.6 22L33.4 27C29 28 26 25 26 20C26 17 28 15 27 11.4Z', HIDE, 'stroke="none"') + dot(30, 21.8, 2.7, '#D8C6A2') + p('M15 18.5H21M27 18.5H33', 'none', 'stroke-width="3.2"') + dot(18, 21.8, 1.7) + dot(30, 21.8, 1.7) + p('M14.4 38C13 31 18 28.6 24 28.6S35 31 33.6 38Z', '#D79C90', 'stroke-width="2.4"') + dot(20, 32, 1.6) + dot(28, 32, 1.6) + p('M2 38C8 33 12 37 16 36C21 34 27 34 32 36C37 38 41 33 46 38V45H2Z', MUD) + p('M9 41h8M27 41h10', 'none', 'stroke="#B38A66" stroke-width="2.4"'));
const SUPPER = s48(p('M5 27H43L38 43H10Z', METAL) + p('M14 27C16 20 32 20 34 27Z', CREAM) + p('M10 34H38', 'none', `stroke="${BARN}" stroke-width="3.4"`) + p('M16 15C13 10 18 6 21 9L28 14C31 10 37 12 35 16C38 19 34 23 31 20L23 15C22 19 17 19 16 15Z', CREAM));
const BOW = s48(p('M37 18C45 15 45 8 41 4', 'none', 'stroke-width="6.6"') + p('M37 18C45 15 45 8 41 4', 'none', `stroke="${TAN}" stroke-width="2"`) + p('M39 40V24C39 17 32 16 28 20L18 27C15 29 15 31 17 33L26 32L31 29L33 40Z', TAN) + p('M5 25C4 20 9 17 14 18C20 18 22 25 20 30C17 34 11 34 7 31L3 30C2 28 3 26 5 25Z', TAN) + p('M13 18L17 11L20 21Z', '#A66A36') + dot(11.4, 24, 1.8) + p('M18 33L6 38H2M25 32L14 39H9', 'none', 'stroke-width="4"') + p('M2 43H46M45 21l-4 2M34 6l3 4', 'none'));
const LAP = s48(p('M17 3H31V14C31 24 17 24 17 14Z', '#D98577') + p('M24 6V15', 'none', 'stroke-width="2.4"') + p('M4 29H44C43 38 35 42 24 42S5 38 4 29Z', CREAM) + `<ellipse cx="24" cy="29" rx="20" ry="5.4" fill="#FFFBF0"/>` + p('M17 29C20 31 28 31 31 29', 'none', 'stroke-width="2.4"') + p('M12 22l-3-4M36 22l3-4', 'none') + p('M10 36C18 39 30 39 38 36', 'none', `stroke="${TEAL}" stroke-width="2.8"`));
const WASH = s48(p('M14 45V25C8 23 8 12 15 11C17 5 27 4 29 10C36 9 39 18 34 24V45Z', '#E9A255') + p('M14 36H21M34 32H27M14 30H19', 'none', 'stroke="#A85E22" stroke-width="3.4"') + p('M19 22C19 17 28 17 28 22C28 26 19 26 19 22Z', PINKD, 'stroke-width="2.4"') + dot(15.6, 16.4, 2.1, PINKD) + dot(22.6, 12, 2.1, PINKD) + dot(30.4, 15.6, 2.1, PINKD) + p('M41 9v6M38 12h6M6 30v5M3.5 32.5h5M42 28v4M40 30h4', 'none', 'stroke-width="2.4"'));
const NIBBLE = s48(p('M29 15C36 18 38 25 33 30L9 45C6 46 3 43 4 40L17 17C19 13 24 12 29 15Z', ORG) + p('M14 27l5 3M11 34l4 2M23 23l4 3', 'none', 'stroke-width="2.4"') + p('M28 15C27 9 30 5 33 3C34 7 34 9 33 12C37 8 41 7 45 8C43 12 40 15 35 17Z', GRASS) + p('M38 32a3 3 0 0 1-4-3M39 38l3 3M34 41l1 4', 'none') + p('M20 41C20 37 24 36 26 38C26 34 31 33 32 36L34 30L20 41Z', '#F4E7C9'));
const SCOPE = s48(p('M16 18C11 12 11 4 15 2C20 4 21 12 20 17Z', HARE) + p('M26 17C25 12 26 4 31 2C35 4 35 12 30 18Z', HARE) + p('M23 15C31 15 34 21 33 26L33 40H13L13 26C12 21 15 15 23 15Z', HARE) + dot(18.6, 23, 2) + dot(27.4, 23, 2) + p('M21 27.5H25L23 30Z', PINKD, 'stroke-width="2"') + p('M17 34c3 2 9 2 12 0', CREAM, 'stroke-width="2.4"') + p('M2 45C4 36 12 35 16 38C20 41 27 41 31 38C35 35 43 36 46 45Z', MUD) + p('M39 15l5-2M40 21h5M7 15l-4-2M7 21H2', 'none'));
/** A rabbit has nothing to say, and says it with a foot. */
const THUMP = s48(p('M10 5C20 2 27 7 26 15L25 23C33 22 41 25 42 31C42 35 38 36 34 36H14C7 36 5 30 8 24C11 18 9 11 10 5Z', HARE) + p('M33 36v-5M27 36v-4', 'none', 'stroke-width="2.4"') + p('M4 42H44M10 46H18M28 46H38M44 20l3-3M42 14l2-5', 'none'));
/** [act1, act2] per species, matching SPEC. */
export const VERBS: readonly (readonly [string, string])[] = [[PECK, SCRATCH], [PREEN, DIP], [ROOT, ROLL], [CHEW, HOP], [HISS, SIFT], [GRAZE, SHAKE], [CUD, WALLOW], [SUPPER, BOW], [LAP, WASH], [NIBBLE, SCOPE]];
export const callOf = (sp: number): string => (sp === 9 ? THUMP : CALL);

export const MORPH = s48(p('M24 9C14 8 7 15 8 25C9 34 17 40 26 39', 'none', `stroke="${HAY}" stroke-width="7"`) + p('M24 39C34 40 41 33 40 23C39 14 31 8 22 9', 'none', `stroke="${HAY}" stroke-width="7"`) + p('M24 7C12 7 5 16 7 27M24 41C36 41 43 32 41 21') + p('M30 2L23 8L31 13M18 46L25 40L17 35') + p('M15 20C18 16 21 17 24 21M33 27C30 32 27 31 24 27', 'none', `stroke="${INK}" stroke-width="2.4"`) + dot(24, 24, 2.6));
export const TAIL = s48(p('M6 32C14 33 21 31 26 26C33 19 29 9 22 11S18 25 27 29 42 27 42 18', 'none', `stroke="${PINKD}" stroke-width="8"`) + p('M6 32C14 33 21 31 26 26C33 19 29 9 22 11S18 25 27 29 42 27 42 18', 'none', 'stroke-width="2.6"'));

// ---------------------------------------------------------------- cards
export const CARD: Record<CardId, string> = {
  echo: s48(p('M4 31C4 24 9 20 16 20S28 24 28 31 23 42 16 42C14 42 12 42 11 41L5 45L6 38C5 36 4 34 4 31Z', CREAM) + p('M11 31h10', 'none', `stroke="${BARN}"`) + p('M29 17C29 9 33 4 38 4S46 9 46 15 42 25 38 25', 'none', 'stroke-dasharray="1 5.6"') + p('M22 15C24 11 27 9 31 9M27 4L32 9L27 14')),
  entourage: s48([[9, 1], [22, 0.86], [34, 0.74]].map(([x, k]) => p(`M${x - 6 * k} 38C${x - 8 * k} 30 ${x - 7 * k} 22 ${x} 21S${x + 8 * k} 30 ${x + 6 * k} 38Z`, YEL) + dot(x + 2.4, 27.5, 1.7) + p(`M${x + 5 * k} 29l5 1.6-5 2`, ORG, 'stroke-width="2.2"')).join('') + p('M5 42H43') + p('M9 14c0-4 5-4 5 0M22 12c0-4 5-4 5 0', 'none', 'stroke-width="2.4"')),
  bow: s48(p('M19 27L9 45L18 41L23 46L26 30M29 27L39 45L30 41L26 46L23 30', BARN) + p('M21 19C14 8 3 7 3 14V29C3 36 14 34 21 25Z', RED) + p('M27 19C34 8 45 7 45 14V29C45 36 34 34 27 25Z', RED) + p('M10 16L16 21M10 27L16 23M38 16L32 21M38 27L32 23', 'none', 'stroke-width="2.2"') + p('M19 16H29V28H19Z', '#DE6A55')),
  hayfever: s48(p('M12 38C4 38 3 28 10 26C8 17 19 13 23 19C27 11 40 14 38 23C46 24 46 37 37 38Z', '#E9D6A4') + p('M14 27l9 4M25 22l8-3M29 32l8-1M18 34l4-4', 'none', `stroke="${HAY}" stroke-width="4"`) + p('M14 27l9 4M25 22l8-3M29 32l8-1', 'none', 'stroke-width="2"') + p('M10 10l-4-5M24 9V3M38 10l4-5', 'none')),
  quickfix: s48(p('M4 24H30V43H4Z', METAL) + `<circle cx="17" cy="33.5" r="6" fill="${CREAM}"/>` + dot(17, 33.5, 2.2) + p('M8 24V20H15V24', METAL) + p('M26 20C22 15 25 12 28 14L35 19L29 9C27 5 31 4 33 7L40 15C45 20 45 26 41 29C37 31 32 27 26 20Z', '#DDA27C') + p('M18 14L14 9M21 9L20 3', 'none')),
  quitting: s48(p('M7 20H29C38 20 42 25 42 31S37 41 30 41 19 36 19 30H7Z', YEL) + `<circle cx="30.5" cy="30.5" r="4.6" fill="${CREAM}"/>` + p('M21 20V15H27V20', YEL) + p('M10 12L7 7M17 10L17 4M34 14L37 8M41 18L45 15', 'none')),
};

// ---------------------------------------------------------------- chores and things
const bell = (x: number, y: number, k: number, lean = 0): string => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${k})">${p('M-15 11C-10 7 -12 -11 0 -11S10 7 15 11Z', BRASS) + p('M-4 11C-4 18 4 18 4 11', ORG) + p('M0 -11V-16')}</g>`;
export const KEY = s48(`<circle cx="14" cy="17" r="10.5" fill="${BRASS}"/><circle cx="14" cy="17" r="3.8" fill="${CREAM}"/>` + p('M21 22L43 39L39 44L34 40L31 44L26 40L29 36L18 27Z', BRASS));
export const STICK = s48(p('M5 38L41 12', 'none', 'stroke-width="10"') + p('M5 38L41 12', 'none', `stroke="${MUD}" stroke-width="4.6"`) + p('M22 26L19 15', 'none', 'stroke-width="5"') + p('M19 15C13 14 10 9 11 5C17 5 21 9 19 15Z', GRASS) + p('M31 19C31 25 35 29 41 29C41 23 37 19 31 19Z', GRASS));
export const CHORE: Record<ChoreKind, string> = {
  egg: s48(p('M24 7C31 7 36 17 36 25S31 37 24 37 12 33 12 25 17 7 24 7Z', CREAM) + p('M18 20C19 15 21 13 23 12', 'none', 'stroke="#FFFFFF" stroke-width="3.4"') + p('M3 29C10 33 16 34 24 34S38 33 45 29C45 39 37 44 24 44S3 39 3 29Z', HAY) + p('M8 34l9 5M22 35l-6 7M28 42l8-7M40 33l-9 5', 'none', 'stroke-width="2.2"')),
  carrots: s48(p('M31 16C37 20 38 27 32 31L9 45C6 46 3 43 4 40L19 18C22 14 27 13 31 16Z', ORG) + p('M15 28l6 4M11 35l4 3M25 23l4 3', 'none', 'stroke-width="2.4"') + p('M30 16C27 10 30 5 33 2C36 6 36 9 35 12C39 8 43 8 46 9C44 14 41 17 36 19Z', GRASS)),
  rope: s48(p('M4 4H14V44H4Z', '#B98A5A') + p('M14 17C22 14 26 22 33 20', 'none', 'stroke-width="9"') + p('M14 17C22 14 26 22 33 20', 'none', `stroke="${HAY}" stroke-width="4.4"`) + p('M33 20L44 14M33 20L46 20M33 20L43 27', 'none', 'stroke-width="2.4"') + p('M1 15H17M1 21H17', 'none', 'stroke-width="6.6"') + p('M1.5 15H16.5M1.5 21H16.5', 'none', `stroke="${HAY}" stroke-width="2.4"`) + p('M14 21C20 28 20 34 17 40', 'none', 'stroke-width="7"') + p('M14 21C20 28 20 34 17 40', 'none', `stroke="${HAY}" stroke-width="2.6"`)),
  post: s48(p('M22 40L30 5L39 7L33 42Z', '#B98A5A') + p('M30 5L35 2L39 7', '#B98A5A') + p('M31 14l3 1M29 24l4 1', 'none', 'stroke-width="2.4"') + p('M8 44C10 36 18 37 22 39C27 35 37 36 41 44Z', MUD) + p('M5 24H18M13 19L18 24L13 29', 'none', 'stroke-width="4"')),
  key: KEY,
  dive: s48(p('M19 22H30V32C37 33 42 35 42 41H16Z', BARN) + p('M19 27H30M24 37h6', 'none', 'stroke-width="2.4"') + p('M3 14C8 8 12 8 16 12S26 17 30 12 39 8 45 14', 'none', `stroke="${TEAL}" stroke-width="5"`) + p('M3 14C8 8 12 8 16 12S26 17 30 12 39 8 45 14') + `<circle cx="9" cy="33" r="3.4"/><circle cx="12" cy="23" r="2.2"/><circle cx="38" cy="23" r="2.6"/>`),
  mud: s48(p('M4 36C2 29 9 27 13 29C14 22 22 22 25 27C30 21 39 24 38 30C45 30 47 38 41 40C35 46 8 45 4 36Z', MUD) + p('M14 36h10M30 35h5', 'none', 'stroke="#B38A66" stroke-width="2.6"') + p('M17 17C17 12 21 10 24 10S31 12 31 17 17 21 17 17Z', MUD) + dot(15.6, 8, 2.9, MUD) + dot(21.4, 4.4, 2.9, MUD) + dot(27.8, 4.6, 2.9, MUD) + dot(33, 8.6, 2.9, MUD)),
  guard: s48(p('M5 28H43V45H5Z', HAY) + p('M15 28V45M33 28V45', 'none', `stroke="${TEAL}" stroke-width="3.4"`) + p('M7 14C14 4 34 4 41 14C34 24 14 24 7 14Z', CREAM) + `<circle cx="24" cy="14" r="5" fill="${INK}"/>` + dot(25.6, 12.6, 1.4, CREAM)),
  flock: s48('<g transform="translate(.6 2) scale(.95)">' + WOOLLY(19, 29) + p('M37 20C43 19 46 24 44 29C42 33 37 33 35 29Z', '#D9BFA0') + dot(40.6, 25.4, 1.6) + p('M21 35V43M32 35V43', 'none', 'stroke-width="3.6"') + p('M3 41h4M3 33h5M3 25h4', 'none', 'stroke-width="3.2"') + p('M33 8H43M39 4L43 8L39 12', 'none') + '</g>'),
  dig: s48(p('M3 44C6 30 16 24 26 25C36 26 43 33 45 44Z', MUD) + `<ellipse cx="25" cy="39" rx="10" ry="5.6" fill="${INK}"/>` + dot(10, 15, 2.6, MUD) + dot(19, 9, 3.2, MUD) + dot(31, 12, 2.4, MUD) + p('M14 22C12 17 13 12 16 9M27 20C28 14 32 9 38 8', 'none', 'stroke-dasharray="1 5" stroke-width="3"')),
  wagon: s48(p('M4 24C5 12 15 7 24 7S38 12 39 24Z', HAY) + p('M14 15l7 3M24 12l6 4M20 21l8-3', 'none', 'stroke-width="2.2"') + p('M2 24H41V31H2Z', BARN) + p('M41 28L47 24', 'none', 'stroke-width="4"') + `<circle cx="12" cy="36" r="8" fill="${YEL}"/><circle cx="31" cy="36" r="8" fill="${YEL}"/>` + p('M12 28V44M4 36H20M31 28V44M23 36H39', 'none', 'stroke-width="2.2"')),
  bells: s48(bell(15, 20, 0.72, 14) + bell(33, 30, 0.72, -14) + p('M4 8l3 3M27 7l-2 4M44 15l-3 3M19 39l3-2', 'none')),
};
/** What is between the teeth, by number. */
export const MOUTH: readonly string[] = ['', STICK, KEY];
export const LIST = s48(p('M8 7H40V45H8Z', '#B98A5A') + p('M12 11H36V41H12Z', CREAM) + p('M17 4H31V12H17Z', METAL) + p('M17 21l2.6 3 4-5M17 32l2.6 3 4-5', 'none', `stroke="${BARN}" stroke-width="3"`) + p('M27 22H32M27 33H32', 'none'));
export const BIKE = s48(`<circle cx="11" cy="32" r="9"/><circle cx="37" cy="32" r="9"/>` + p('M11 32L18 18H33L24 32ZM18 18L24 32M33 18L37 32M31 11H37L33 18M14 15H22', 'none', 'stroke-width="6"') + p('M11 32L18 18H33L24 32ZM18 18L24 32M33 18L37 32M31 11H37L33 18', 'none', `stroke="${BARN}" stroke-width="2.4"`) + dot(24, 32, 3, YEL));
export const TOWER = s48(p('M15 21L9 45M33 21L39 45M13 30L36 38M35 30L12 38', 'none', 'stroke-width="3.4"') + p('M9 15H39V22H9Z', '#B98A5A') + p('M14 15V10M34 15V10M24 15V10', 'none') + p('M7 10L24 1L41 10Z', BARN));
export const BINOS = s48(p('M9 9H20V20L23 36C23 46 4 46 4 36Z', '#4E6B58') + p('M39 9H28V20L25 36C25 46 44 46 44 36Z', '#4E6B58') + p('M19 15H29V25H19Z', METAL) + p('M10 6H19V11H10ZM29 6H38V11H29Z', METAL) + p('M6 36C10 39 17 39 21 36M27 36C31 39 38 39 42 36', 'none', `stroke="${TEAL}" stroke-width="3"`));
export const TRAPCAM = s48(p('M19 27H29V45H19Z', '#B98A5A') + p('M7 6H41V29H7Z', GRASS) + p('M7 6H41V12H7Z', CREAM) + `<circle cx="24" cy="20" r="6.6" fill="${CREAM}"/><circle cx="24" cy="20" r="3" fill="${INK}"/>` + p('M15 34H33M15 39H33', 'none', 'stroke-width="2.4"') + dot(35.6, 17, 2, YEL));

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

export const HORN = s48(p('M5 19L14 17L38 6L40 37L15 30L6 29Z', CREAM) + p('M14 17L15 30M13 30L17 43L23 42L20 31M44 16C46 20 46 24 44 28', 'none', 'stroke-width="3.6"'));

// ---------------------------------------------------------------- what the day brings
export const HAP: Record<HapKind, string> = {
  three: s48(`<circle cx="24" cy="26" r="17" fill="${CREAM}"/>` + p('M24 26V14.5M24 26H34', 'none', `stroke="${BARN}" stroke-width="4"`) + p('M24 12V10.5M38 26H39.5M24 40V41.5M10 26H8.5M10 9L5 14M38 9L43 14', 'none', 'stroke-width="2.6"')),
  roll: s48(p('M21 29H27V46H21Z', '#B98A5A') + p('M5 5H43V30H5Z', '#D2A169') + p('M12 11V24M18 11V24M24 11V24M30 11V24M9 22L34 13', 'none', 'stroke-width="2.8"') + dot(38, 17.5, 1.8)),
  dark: s48(p('M17 34C17 28 10 26 10 17C10 8 17 3 24 3S38 8 38 17C38 26 31 28 31 34Z', '#5D5148') + p('M17 34H31V40H17ZM20 40H28V45H20Z', METAL) + p('M20 26L17 17L24 21L31 17L28 26', 'none', `stroke="${CREAM}" stroke-width="2.2"`) + p('M5 6L43 42', 'none', `stroke="${RED}" stroke-width="4.4"`)),
  ufo: s48(p('M17 24L8 46H40L31 24Z', '#F6E3A0') + p('M15 16C15 2 33 2 33 16Z', '#8CCBC4') + p('M3 20C3 14 12 13 24 13S45 14 45 20 36 28 24 28 3 26 3 20Z', METAL) + dot(12, 20.5, 2.2, RED) + dot(24, 22.5, 2.2, YEL) + dot(36, 20.5, 2.2, RED)),
  fox: s48(p('M6 4L18 14H30L42 4L41 25C39 33 31 37 24 46C17 37 9 33 7 25Z', ORG) + p('M7 25C13 24 17 28 19 34L24 46C17 37 9 33 7 25ZM41 25C35 24 31 28 29 34L24 46C31 37 39 33 41 25Z', CREAM, 'stroke-width="2"') + dot(17, 23, 2.1) + dot(31, 23, 2.1) + dot(24, 43, 2.9)),
  radio: s48(p('M14 16L36 3', 'none') + p('M4 16H44V43H4Z', BARN) + `<circle cx="16" cy="29.5" r="8" fill="${CREAM}"/>` + dot(16, 29.5, 2.4) + p('M28 22H40V28H28Z', CREAM) + p('M34 22V28', 'none', 'stroke-width="2.2"') + dot(30.5, 36, 2.6, YEL) + dot(38, 36, 2.6, YEL)),
  gust: s48(p('M24 24V46', 'none', `stroke="${INK}" stroke-width="5"`) + p('M24 22V2L36 8C38 15 31 21 24 22Z', RED) + p('M25 23H45L39 35C32 37 26 30 25 23Z', YEL) + p('M24 24V43L12 38C10 31 17 25 24 24Z', TEAL) + p('M23 22H3L9 10C16 8 22 15 23 22Z', CREAM) + `<circle cx="24" cy="22.6" r="3" fill="${INK}"/>`),
  sprinkler: s48(p('M20 28H28V46H20Z', METAL) + p('M15 24H33V29H15Z', METAL) + p('M22 21C18 11 11 9 5 12M26 21C30 11 37 9 43 12M24 20V5', 'none', `stroke="${TEAL}" stroke-width="3.4" stroke-dasharray="2 5.6"`) + p('M7 20C4 25 4 29 7 29S10 25 7 20ZM41 20C38 25 38 29 41 29S44 25 41 20Z', '#8CCBC4', 'stroke-width="2.2"')),
  burnt: s48(p('M8 24H40V38C40 44 35 46 24 46S8 44 8 38Z', '#6A6460') + p('M4 29H8M40 29H44', 'none', 'stroke-width="4"') + p('M8 24C10 19 17 20 20 21C24 17 30 18 31 21C36 19 39 21 40 24Z', INK) + p('M16 14C12 10 19 8 15 3M25 13C21 9 28 7 24 2M34 14C30 10 37 8 33 3', 'none', 'stroke-width="2.6"')),
  snow: s48(p('M24 4V44M7 14L41 34M41 14L7 34M24 11L18 6M24 11L30 6M24 37L18 42M24 37L30 42M13 17.5L6 19M35 30.5L42 29M35 17.5L42 19M13 30.5L6 29', 'none', `stroke="${TEAL}" stroke-width="3.4"`)),
  heap: s48(p('M2 45C6 32 14 24 21 24S35 32 39 45Z', HAY) + grains(15, 39) + grains(20, 31) + p('M22 20L41 8L46 17L28 29Z', BARN) + `<circle cx="38" cy="26" r="7.4" fill="${YEL}"/>` + p('M38 18.6V33.4M30.6 26H45.4', 'none', 'stroke-width="2.2"')),
};
/** Sun, leaf, a hat with a bobble on it, and a blossom: what people look at to know what time of year it is. */
const PETAL = 'M24 23C15 20 14 7 21 4L24 7.5L27 4C34 7 33 20 24 23Z';
export const SEASON: Record<Season, string> = {
  summer: s48(p('M24 2V9M24 39V46M2 24H9M39 24H46M8.4 8.4L13.4 13.4M34.6 34.6L39.6 39.6M39.6 8.4L34.6 13.4M13.4 34.6L8.4 39.6', 'none', `stroke="${ORG}" stroke-width="4.4"`) + `<circle cx="24" cy="24" r="11.4" fill="${YEL}"/>` + p('M17.5 22.5C18.5 18.5 21.5 17 24.5 17', 'none', 'stroke="#F6E3A0" stroke-width="3"')),
  autumn: s48(p('M9 38C4 20 16 5 43 5C44 30 32 42 13 36.5Z', ORG) + p('M4 45C12 34 21 23 34 14M17.5 29L16 19M17.5 29L29 30M25.5 21L25 13.5M25.5 21L35 21.5', 'none', 'stroke-width="2.6"')),
  winter: s48(p('M8 34C7 18 14 11 24 11S41 18 40 34Z', BARN) + p('M17 33C16 23 18 16 21 12M31 33C32 23 30 16 27 12', 'none', `stroke="${CREAM}" stroke-width="3"`) + p('M5 32H43V43H5Z', CREAM) + p('M12 33V42M19 33V42M29 33V42M36 33V42', 'none', 'stroke-width="2.2"') + `<circle cx="24" cy="7.5" r="5.4" fill="${CREAM}"/>`),
  spring: s48([0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a} 24 25)">${p(PETAL, PINK, 'stroke-width="2.6"')}</g>`).join('') + `<circle cx="24" cy="25" r="5" fill="${YEL}" stroke-width="2.4"/>` + p('M24 18V13.5M30.6 23L35 21.5M28 30.6L30.8 34.4M20 30.6L17.2 34.4M17.4 23L13 21.5', 'none', `stroke="${RED}" stroke-width="2"`)),
};
/** The same four on one wheel, and somebody turns it. */
export const PICK: Record<SeasonPick, string> = { turn: s48([[PINK, 'M24 24V7A17 17 0 0 1 41 24Z'], [YEL, 'M24 24H41A17 17 0 0 1 24 41Z'], [ORG, 'M24 24V41A17 17 0 0 1 7 24Z'], [CREAM, 'M24 24H7A17 17 0 0 1 24 7Z']].map(([c, d]) => p(d, c, 'stroke-width="2.4"')).join('') + p('M39 3L41 11.5L32.5 13', 'none', 'stroke-width="3.4"') + p('M9 45L7 36.5L15.5 35', 'none', 'stroke-width="3.4"')), ...SEASON };
const CLOUD = (fill: string): string => p('M13 27C4 27 2 16 11 14C12 4 27 1 31 9C40 7 46 14 43 20C44 25 40 27 36 27Z', fill);
export const THUNDER = s48(CLOUD(METAL) + p('M27 19L16 33H24L19 46L35 28H26.5L31 19Z', YEL, 'stroke-width="2.6"')), RAIN = s48(CLOUD(CREAM) + p('M14 32L10 42M24 32L20 45M34 32L30 42', 'none', `stroke="${TEAL}" stroke-width="4.4"`));
/** The whole family in one frame. */
export const GROUP = s48(p('M3 7H45V42H3Z', '#B98A5A') + p('M8 12H40V37H8Z', CREAM) + [[15, 30, 4.6], [24, 26, 5.4], [33, 30, 4.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${YEL}" stroke-width="2.2"/>` + dot(x - 1.5, y, 0.95) + dot(x + 1.5, y, 0.95)).join('') + p('M8 37C10 33 20 33 24 33S38 33 40 37', GRASS, 'stroke-width="2.2"') + p('M17 7L24 2L31 7', 'none', 'stroke-width="2.4"'));
/** Somebody was the most of something. */
export const PRIZE: Record<PrizeKind, string> = {
  extra: GROUP, busy: LIST, quick: MORPH, loud: HORN,
  runner: s48(p('M10 8L22 6C23 16 29 20 41 24C46 26 45 35 42 36H8C6 26 12 20 10 8Z', TEAL) + p('M8 36H42V42H8Z', CREAM) + p('M25 17L29 12M30 20L34 15', 'none', 'stroke-width="2.6"') + p('M4 14H1M5 22H1M4 30H0', 'none')),
  statue: s48(p('M10 37H38V46H10Z', METAL) + p('M15 31H33V37H15Z', METAL) + p('M19 31C15 24 17 18 23 17C23 10 33 9 34 15L38 17L34 19C35 25 33 31 29 31Z', '#C9CEC8') + dot(29.6, 14.6, 1.6) + p('M25 9C21 5 23 2 26 3C29 1 32 4 29 8', CREAM, 'stroke-width="2.2"')),
  hungry: HUNGER,
};

// ---------------------------------------------------------------- sound cues
export const CUE: Record<CueKind, string> = {
  saucer: HAP.ufo, fox: HAP.fox, spray: HAP.sprinkler, crash: HAP.heap, group: GROUP,
  ring: CHORE.bells,
  flash: s48(p('M26 2L9 27H21L17 46L39 18H27Z', YEL) + p('M5 10l-3-3M42 33l4 2M40 6l3-4', 'none')),
  bike: BIKE,
  bell: s48(p('M9 35C14 31 12 13 24 13S34 31 39 35Z', YEL) + p('M20 35C20 42 28 42 28 35', ORG) + p('M24 13V7M6 20L3 14M42 20L45 14')),
  morph: MORPH,
  growl: HUNGER,
  call: CALL,
  splash: s48(p('M24 5C24 5 17 14 17 19C17 23 20 26 24 26S31 23 31 19C31 14 24 5 24 5Z', '#8CCBC4') + p('M5 36C11 30 16 30 20 35S29 40 33 35 40 31 44 36', 'none', `stroke="${TEAL}" stroke-width="4.6"`) + p('M5 36C11 30 16 30 20 35S29 40 33 35 40 31 44 36M9 20l-4-5M39 20l4-5')),
  flap: s48(p('M6 30C12 12 28 5 44 8C42 14 40 16 37 18C40 19 39 23 34 25C36 27 33 31 28 31C24 37 13 39 6 30Z', CREAM) + p('M16 28C22 20 29 16 37 18M21 31C26 27 30 25 34 25', 'none', 'stroke-width="2.4"') + p('M10 42H20M26 42H32')),
  hooves: s48([[7, 24], [27, 12]].map(([x, y]) => p(`M${x + 6} ${y}C${x} ${y + 4} ${x - 1} ${y + 13} ${x + 2} ${y + 18}L${x + 6} ${y + 15}Z`, '#6B5040') + p(`M${x + 9} ${y}C${x + 15} ${y + 4} ${x + 16} ${y + 13} ${x + 13} ${y + 18}L${x + 9} ${y + 15}Z`, '#6B5040')).join('')),
  printer: s48(p('M6 8H42V24H6Z', BARN) + p('M13 18H35V43H13Z', CREAM) + p('M17 22H31V34H17Z', GRASS) + p('M18 38.5H28', 'none', 'stroke-width="2.2"')),
  shutter: s48(`<circle cx="24" cy="24" r="18" fill="${METAL}"/>` + p('M24 15L32 19.5V28.5L24 33L16 28.5V19.5Z', CREAM) + p('M24 15L38 13M32 19.5L41 31M32 28.5L26 42M24 33L10 35M16 28.5L7 17M16 19.5L22 6', 'none', 'stroke-width="2.4"')),
  sneeze: CARD.hayfever, thunder: THUNDER,
  geese: s48([[24, 10], [13, 20], [35, 20], [5, 32], [43, 32]].map(([x, y]) => p(`M${x - 5} ${y + 3}C${x - 3} ${y - 1} ${x - 1} ${y} ${x} ${y + 2}C${x + 1} ${y} ${x + 3} ${y - 1} ${x + 5} ${y + 3}`, 'none', 'stroke-width="3"')).join('')),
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
export const GHOST = s48(p('M9 43V19C9 2 39 2 39 19V43L34 38L29 43L24 38L19 43L14 38Z', CREAM) + dot(18.5, 20, 2.8) + dot(29.5, 20, 2.8) + p('M20 28C22 31 26 31 28 28', 'none'));
/** Points ahead; the hand that turns it is in errands.ts. */
export const ARROW = s48(p('M24 3L41 41L24 32L7 41Z', BARN));
export const HERE = s48(`<circle cx="24" cy="24" r="17" fill="${CREAM}"/><circle cx="24" cy="24" r="7" fill="${BARN}"/>`);
/** A tick as a pencil makes it. One stroke, so that it can be drawn. */
export const TICK = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path pathLength="1" d="M7 27C12 30 15 35 18 41C24 26 32 14 43 6"/></svg>`;
export const LINK = s48(p('M20 28L29 19M22 14L27 9C31 5 37 5 40 8S43 17 39 21L34 26M26 34L21 39C17 43 11 43 8 40S5 31 9 27L14 22', 'none', 'stroke-width="4"'));
export const CHECK = s48(p('M8 26L19 37L40 11', 'none', 'stroke-width="6"'));
export const CROSS = s48(p('M12 12L36 36M36 12L12 36', 'none', 'stroke-width="5.4"'));
export const GATE = s48(p('M5 10V43M43 10V43', 'none', 'stroke-width="5"') + p('M9 18H39M9 27H39M9 36H39M11 36L37 18', 'none', 'stroke-width="3.4"'));
export const WIND_UP = s48(p('M24 24V43M24 24C17 26 8 24 8 15S17 5 24 15C31 5 40 6 40 15S31 26 24 24Z', METAL) + p('M19 43H29'));
export const DICE = s48(p('M8 14L26 7L41 16L39 35L21 42L7 32Z', CREAM) + p('M8 14L23 23L41 16M23 23L21 42', 'none') + dot(24, 14.6, 2.2) + dot(15, 27, 2.2) + dot(31, 28, 2.2) + dot(31.5, 28.5, 2.2));
export const PIN = `<svg viewBox="0 0 24 40" focusable="false"><path d="M6 2h5v36H6zM13 2h5v36h-5z" fill="#C79D6C" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 15h14v4H5z" fill="${METAL}" stroke="${INK}" stroke-width="1.2"/></svg>`;
