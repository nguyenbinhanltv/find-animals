// The darkroom set, drawn under a red safelight: everything is a shade of red or black.
const L = '#1D0504', M = '#6E1D14', B = '#C2634E', P = '#E39A84';
const wrap = (w: number, h: number, body: string, extra = ''): string => `<svg viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false" ${extra}>${body}</svg>`;

export const LAMP = wrap(220, 130, `<path d="M110 0V34" stroke="${L}" stroke-width="7"/><path d="M62 74C62 48 84 32 110 32S158 48 158 74Z" fill="#3A0B07" stroke="${L}" stroke-width="5"/><path d="M70 74C72 100 90 112 110 112S148 100 150 74Z" fill="#FF6A45" stroke="${L}" stroke-width="5"/><path d="M82 82C86 96 96 102 106 103" stroke="#FFC9A8" stroke-width="6" opacity=".8"/>`);

/** Five pictures nobody will ever frame. 120 × 90. */
const photo = (body: string): string => wrap(120, 90, `<rect width="120" height="90" fill="${P}"/>${body}`);
const ground = `<path d="M0 62C30 56 80 60 120 55V90H0Z" fill="${B}"/>`;
export const FAILED_PRINTS: readonly string[] = [
  // thumb
  photo(`${ground}<path d="M86 50h26M86 62h26M92 44v28M106 44v28" stroke="${M}" stroke-width="4"/><path d="M-6 96C-4 40 14 14 40 22C64 30 66 62 50 96Z" fill="${M}"/><path d="M18 40C24 30 38 28 46 38" stroke="${B}" stroke-width="5"/>`),
  // subject has left the picture
  photo(`${ground}<path d="M120 34C102 32 94 46 98 62C100 70 110 74 120 73Z" fill="${M}"/><path d="M97 44C88 42 82 34 88 30S96 36 89 40 76 42 76 34" stroke="${M}" stroke-width="5"/><path d="M104 70v14M114 72v12" stroke="${M}" stroke-width="6"/>`),
  // goat, too close
  photo(`<path d="M-10 -10H130V100H-10Z" fill="${B}"/><path d="M60 -10C86 20 86 60 78 100H42C34 60 34 20 60 -10Z" fill="${P}"/><ellipse cx="22" cy="40" rx="19" ry="16" fill="#F0B9A4" stroke="${L}" stroke-width="5"/><rect x="10" y="35" width="24" height="10" rx="3" fill="${L}"/><ellipse cx="99" cy="40" rx="19" ry="16" fill="#F0B9A4" stroke="${L}" stroke-width="5"/><rect x="87" y="35" width="24" height="10" rx="3" fill="${L}"/><path d="M0 22L42 25M78 25L120 22" stroke="${L}" stroke-width="7"/>`),
  // own boots
  photo(`<path d="M0 0H120V90H0Z" fill="${B}"/><path d="M28 -4H50V46C58 54 58 70 42 72C26 72 22 62 26 48Z" fill="${M}" stroke="${L}" stroke-width="4"/><path d="M70 -4H92L94 48C98 62 94 72 78 72C62 70 62 54 70 46Z" fill="${M}" stroke="${L}" stroke-width="4"/><path d="M6 20l6 5M104 66l8 4M12 78l7-3" stroke="${M}" stroke-width="3"/>`),
  // one honest chicken
  photo(`${ground}<path d="M38 66C28 50 38 38 52 42C58 44 60 40 62 32C64 22 76 20 80 30L88 34L80 37C80 52 74 70 56 72C48 72 42 70 38 66Z" fill="${M}"/><path d="M64 24C62 14 72 14 72 20C76 14 82 18 78 26" fill="${L}"/><path d="M54 72v10M64 71v11" stroke="${M}" stroke-width="4"/><circle cx="73" cy="30" r="2" fill="${P}"/>`),
];

const tray = (x: number, tilt: number, inside: string): string => `<g transform="translate(${x} 20) rotate(${tilt} 130 40)"><path d="M0 14H260L238 66H22Z" fill="#3A0B07" stroke="${L}" stroke-width="6"/><path d="M16 20H244L236 40H24Z" fill="${M}"/>${inside}</g>`;
const ripple = (x: number): string => `<path d="M${x} 30c10-4 20 4 30 0s20 4 30 0" stroke="${B}" stroke-width="3" opacity=".8"/>`;
const bottle = (x: number, h: number, mark: string): string => `<path d="M${x} 92V${92 - h}C${x} ${80 - h} ${x + 14} ${80 - h} ${x + 14} ${70 - h}V${60 - h}H${x + 30}V${70 - h}C${x + 30} ${80 - h} ${x + 44} ${80 - h} ${x + 44} ${92 - h}V92Z" fill="#2A0705" stroke="${L}" stroke-width="5"/><path d="M${x + 6} ${88 - h * 0.7}H${x + 38}V${88 - h * 0.2}H${x + 6}Z" fill="${B}"/>${mark}`;
/** Work bench: three trays and two bottles, 1200 × 150, anchored to the bottom edge. */
export const BATH = wrap(1200, 150, `<path d="M0 92H1200V150H0Z" fill="#2A0705"/><path d="M0 92H1200" stroke="${L}" stroke-width="7"/><path d="M0 104H1200" stroke="${M}" stroke-width="3" opacity=".5"/>` +
  bottle(60, 44, `<path d="M74 64l16 12M90 64l-16 12" stroke="${L}" stroke-width="4"/>`) + bottle(116, 26, '') +
  tray(200, 0, ripple(50) + ripple(130)) + tray(500, 0, `<path d="M92 34L112 8L166 12L160 36Z" fill="${P}" stroke="${L}" stroke-width="4"/>${ripple(30)}`) + tray(800, 0, ripple(60) + ripple(150)) +
  `<path d="M1096 92C1090 60 1100 44 1122 44S1154 60 1148 92Z" fill="${M}" stroke="${L}" stroke-width="5"/><path d="M1148 56c20-4 22 22-1 20" stroke="${L}" stroke-width="6"/>`, 'preserveAspectRatio="xMidYMax slice"');
