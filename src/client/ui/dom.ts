// The smallest DOM toolkit that keeps the views readable.
export type Child = Node | string | null | undefined | false;
export interface Props {
  class?: string;
  /** Trusted markup only: our own inline SVG. Player text always goes through text nodes. */
  html?: string;
  text?: string;
  style?: string;
  on?: Partial<{ [E in keyof HTMLElementEventMap]: (ev: HTMLElementEventMap[E]) => void }>;
  attrs?: Record<string, string | number | boolean | null | undefined>;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.html !== undefined) el.innerHTML = props.html;
  if (props.text !== undefined) el.textContent = props.text;
  if (props.style) el.setAttribute('style', props.style);
  if (props.attrs) setAttrs(el, props.attrs);
  if (props.on) for (const [name, fn] of Object.entries(props.on)) el.addEventListener(name, fn as EventListener);
  if (children.length) el.append(...children.filter((c): c is Node | string => !!c || c === ''));
  return el;
}

export function setAttrs(el: Element, attrs: NonNullable<Props['attrs']>): void {
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) el.removeAttribute(k);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

/** Inline SVG from icons.ts, hidden from assistive tech: the text next to it is the label. */
export const icon = (svg: string, cls = ''): HTMLSpanElement => h('span', { class: `ic ${cls}`.trim(), html: svg, attrs: { 'aria-hidden': 'true' } });
export const key = (label: string): HTMLElement => h('kbd', { class: 'cap', text: label });

export function setText(el: Element, text: string): void { if (el.textContent !== text) el.textContent = text; }

/** Restart a CSS animation class. Reading offsetWidth forces one reflow, so only use it on rare events. */
export function replay(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

let steady = false;
/** The game's own "less shake" switch, on top of the system's. */
export const setSteady = (on: boolean): void => { steady = on; };
/** A decorative wiggle. People who asked for less motion get none. */
export function wiggle(el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions): void { if (el && !steady && !calm()) el.animate(frames, opts); }
