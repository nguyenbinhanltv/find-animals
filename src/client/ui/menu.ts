// Title and lobby: a farm sign-post standing at the left edge of the live yard.
import { MAX_PLAYERS, MIN_PLAYERS, NAME_MAX } from '../../shared/constants.ts';
import type { Board, PlayerInfo } from '../../shared/protocol.ts';
import type { Season } from '../../shared/season.ts';
import type { TitleError } from '../contracts.ts';
import { createBoard } from './board.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, setAttrs } from './dom.ts';
import { DICE, GATE, HAT, LINK, TAIL, WHEEL, WIND_UP } from './icons.ts';
import { NAMES, type Key } from './i18n.ts';
import { leaf } from './season.ts';
import { loadName, saveName } from './settings.ts';

export interface TitleOpts { code: string; error?: TitleError }
export interface LobbyOpts { code: string; link: string; players: PlayerInfo[]; meId: string; practice: boolean; running: boolean; board: Board; next: Season }
export interface Menu extends View { title(o: TitleOpts): void; lobby(o: LobbyOpts): void; pings(ms: ReadonlyMap<string, number>): void; hide(): void; readonly showing: 'title' | 'lobby' | null }

const CODE_MAX = 8;
const nail = (): HTMLElement => h('i', { class: 'nail', attrs: { 'aria-hidden': 'true' } });

export function createMenu(ctx: Ctx): Menu {
  const el = h('div', { class: 'menu', attrs: { hidden: true } }), board = createBoard(ctx);
  let showing: Menu['showing'] = null, titleOpts: TitleOpts = { code: '' }, lobbyOpts: LobbyOpts | null = null;
  let name = loadName(), code = '', nameField: HTMLInputElement | null = null, pings: ReadonlyMap<string, number> = new Map();

  const randomName = (): string => { const list = NAMES[ctx.settings.lang], pool = list.filter((n) => n !== name); return pool[Math.floor(Math.random() * pool.length)]; };
  /** An empty field still gets you into the game, just not with dignity. */
  const useName = (): string => { name = (nameField?.value ?? name).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || randomName(); saveName(name); if (nameField) nameField.value = name; return name; };

  const corner = (...extra: HTMLElement[]): HTMLElement => h('nav', { class: 'corner' },
    ...extra,
    h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: () => ctx.openHelp() } }, h('b', { class: 'q', text: '?', attrs: { 'aria-hidden': 'true' } }), ctx.t('help')),
    h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: () => ctx.openSettings() } }, icon(WHEEL), ctx.t('settings')));

  function langSwitch(): HTMLElement {
    const pick = (lang: 'vi' | 'en', label: string): HTMLElement => h('button', {
      text: label, attrs: { type: 'button', lang, 'aria-pressed': ctx.settings.lang === lang ? 'true' : 'false' }, on: { click: () => ctx.change({ lang }) },
    });
    return h('div', { class: 'lang', attrs: { role: 'group', 'aria-label': ctx.t('lang') } }, pick('vi', 'Tiếng Việt'), pick('en', 'English'));
  }

  function drawTitle(): void {
    const t = ctx.t, had = document.activeElement?.id ?? '';
    nameField = h('input', {
      attrs: { id: 'ld-name', type: 'text', maxlength: NAME_MAX, autocomplete: 'nickname', spellcheck: 'false', placeholder: t('nameHint') },
      on: { input: () => { name = nameField?.value ?? ''; saveName(name.trim()); }, focus: () => nameField?.select(), keydown: (e) => { if (e.key === 'Enter' || e.key === 'Escape') nameField?.blur(); } },
    });
    if (!name) name = randomName();
    nameField.value = name;
    const tag = h('div', { class: 'nametag' }, h('i', { class: 'string', attrs: { 'aria-hidden': 'true' } }),
      h('label', { text: t('name'), attrs: { for: 'ld-name' } }), nameField,
      h('button', { class: 'dice', attrs: { type: 'button', 'aria-label': t('dice'), title: t('dice') }, on: { click: () => { name = randomName(); if (nameField) nameField.value = name; saveName(name); } } }, icon(DICE)));

    const host = h('button', { class: 'sign red', attrs: { type: 'button' }, on: { click: () => ctx.actions.host(useName()) } }, nail(), h('span', { class: 'paint', text: t('host') }), h('small', { text: t('hostSub') }));

    const go = h('button', { class: 'go', text: t('go'), attrs: { type: 'submit' } });
    const codeField = h('input', {
      attrs: { id: 'ld-code', type: 'text', maxlength: CODE_MAX, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: '····', 'aria-label': t('code') },
      on: { input: () => { const at = codeField.selectionStart; code = codeField.value = codeField.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); codeField.setSelectionRange(at, at); sync(); },
        // People paste the whole invitation. The code is its last word.
        paste: (e) => { const m = /([A-Za-z0-9]{3,8})\W*$/.exec(e.clipboardData?.getData('text') ?? ''); if (m) { e.preventDefault(); code = codeField.value = m[1].toUpperCase(); sync(); } },
        keydown: (e) => { if (e.key === 'Escape') codeField.blur(); },
      },
    });
    codeField.value = code;
    const sync = (): void => { go.disabled = code.length < 3; };
    sync();
    const join = h('form', { class: 'sign teal', on: { submit: (e) => { e.preventDefault(); if (code.length >= 3) ctx.actions.join(useName(), code); } } },
      nail(), h('label', { class: 'paint', text: t('join'), attrs: { for: 'ld-code' } }), codeField, go);

    const role = (r: 'hider' | 'farmer', svg: string): HTMLElement => h('button', { class: 'role', attrs: { type: 'button', 'aria-label': `${t('practice')}: ${t(r)}` }, on: { click: () => ctx.actions.practice(useName(), r) } }, icon(svg), t(r));
    const practice = h('div', { class: 'sign yellow', attrs: { role: 'group', 'aria-label': t('practice') } }, nail(), h('span', { class: 'paint', text: t('practice') }), h('div', { class: 'roles' }, role('hider', TAIL), role('farmer', HAT)));

    const err = titleOpts.error ? h('p', { class: 'err', text: t(`err.${titleOpts.error}` as Key), attrs: { role: 'alert' } }) : null;
    const signs = titleOpts.code ? [join, err, host, practice] : [host, join, err, practice];
    el.replaceChildren(
      h('h1', { class: 'vh', text: t('game') }),
      h('div', { class: 'post' }, h('i', { class: 'pole', attrs: { 'aria-hidden': 'true' } }), tag, ...signs.filter((s): s is NonNullable<typeof s> => !!s)),
      corner(langSwitch()));
    if (had) el.querySelector<HTMLElement>(`#${CSS.escape(had)}`)?.focus();
  }

  function row(p: PlayerInfo, meId: string): HTMLElement {
    const t = ctx.t, notes = [p.host && t('isHost'), p.id === meId && t('you'), p.bot && t('bot'), !p.connected && t('offline'), p.waiting && t('nextRound')].filter((s): s is string => !!s);
    return h('li', { class: p.bot ? 'bot' : p.connected ? '' : 'off' },
      icon(p.host ? HAT : p.bot ? WIND_UP : TAIL, p.host ? 'hat' : ''), h('b', { text: p.name }), notes.length > 0 && h('small', { text: notes.join(', ') }),
      h('span', { class: 'ms num', text: p.connected && pings.has(p.id) ? `${pings.get(p.id)} ms` : '', attrs: { 'data-p': p.id } }), p.wins > 0 && h('em', { text: t('wins', { n: p.wins }) }));
  }

  function drawLobby(): void {
    const o = lobbyOpts;
    if (!o) return;
    const t = ctx.t, had = (document.activeElement as HTMLElement | null)?.dataset.keep;
    const me = o.players.find((p) => p.id === o.meId), host = o.players.find((p) => p.host), here = o.players.filter((p) => p.connected || p.bot).length;
    const ticket = h('div', { class: 'ticket' }, nail(), h('span', { text: t('yardCode') }), h('output', { text: o.code }),
      h('button', { class: 'copy', attrs: { type: 'button', 'data-keep': 'copy' }, on: { click: () => void copy(o.link) } }, icon(LINK), t('copy')));
    const roster = h('section', { class: 'roster' }, h('h2', { text: o.practice ? t('practiceYard') : t('present', { n: o.players.length }).replace('8', String(MAX_PLAYERS)) }), h('ul', {}, ...o.players.map((p) => row(p, o.meId))));
    const few = here < MIN_PLAYERS && !o.practice && !o.board.fill;
    const start = o.running ? null : me?.host || o.practice
      ? h('button', { class: 'sign red', attrs: { type: 'button', 'data-keep': 'start', 'aria-describedby': few ? 'ld-why' : null }, on: { click: () => ctx.actions.start() } }, nail(), h('span', { class: 'paint', text: t('start') }))
      : null;
    if (start && few) start.disabled = true;
    const why = o.running ? '' : few && start ? t('needTwo') : !start ? t('waitStart', { n: host?.name ?? t('isHost') }) : '';
    board.set(o.board, !!me?.host && !o.running, o.next);
    // What comes next hangs from the board, or by itself where there is no board.
    const next = leaf(ctx, o.next); board.el.querySelector('.leaf')?.remove(); if (!o.practice) board.el.append(next);
    el.replaceChildren(
      o.practice ? h('div', { class: 'board alone' }, next) : board.el,
      h('div', { class: 'post' }, h('i', { class: 'pole', attrs: { 'aria-hidden': 'true' } }), o.practice ? null : ticket, roster, start, why ? h('p', { class: 'why', text: why, attrs: { id: 'ld-why' } }) : null),
      corner(h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: () => ctx.actions.leave() } }, icon(GATE), t('leave'))),
      o.running ? '' : h('p', { class: 'hint' }, t('lobbyHint'), h('span', { class: 'walk' }, ...['W', 'A', 'S', 'D'].map(key), t('help.move'), key('Shift'), t('help.run'), h('i', { text: t('lobbyMouse') }))));
    if (had) el.querySelector<HTMLElement>(`[data-keep="${had}"]`)?.focus();
  }

  async function copy(link: string): Promise<void> {
    try { await navigator.clipboard.writeText(link); } catch { // plain http on a LAN has no clipboard API
      const box = h('textarea', { style: 'position:fixed;opacity:0' });
      box.value = link; document.body.append(box); box.select(); document.execCommand('copy'); box.remove();
    }
    ctx.toast('copied');
  }

  const show = (what: NonNullable<Menu['showing']>): void => { showing = what; el.dataset.view = what; setAttrs(el, { hidden: false }); };
  return {
    el,
    get showing() { return showing; },
    title(o) { titleOpts = o; if (o.code) code = o.code.toUpperCase(); show('title'); el.toggleAttribute('data-invited', !!o.code); drawTitle(); },
    lobby(o) { lobbyOpts = o; nameField = null; show('lobby'); drawLobby(); },
    pings(ms) { pings = ms; if (showing === 'lobby') for (const s of el.querySelectorAll<HTMLElement>('.ms')) { const v = ms.get(s.dataset.p ?? ''); s.textContent = v === undefined ? '' : `${v} ms`; } },
    hide() { if (!showing) return; showing = null; setAttrs(el, { hidden: true }); el.replaceChildren(); nameField = null; },
    relang() { board.relang(); if (showing === 'title') drawTitle(); else if (showing === 'lobby') drawLobby(); },
  };
}
