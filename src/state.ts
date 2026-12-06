/**
 * Cross-chart highlighting. Every mark that belongs to a driver carries
 * data-d="<driverId>"; this module writes one stylesheet that dims everything
 * except the hovered or tracked drivers, so all charts follow along for free.
 */
type Listener = () => void;

export const state = {
  hover: null as string | null,
  tracked: [] as string[],
};

const listeners = new Set<Listener>();
export const onChange = (fn: Listener) => (listeners.add(fn), () => listeners.delete(fn));

const style = document.createElement('style');
document.head.appendChild(style);

function paint() {
  const on = state.hover ? [state.hover] : state.tracked;
  if (!on.length) style.textContent = '';
  else {
    const sel = on.map((d) => `[data-d="${CSS.escape(d)}"]`).join(',');
    style.textContent = `
      .hl [data-d]{opacity:.12;transition:opacity .25s}
      .hl :is(${sel}){opacity:1}
      .hl :is(${sel}).line{stroke-width:3.2px}
      .hl :is(${sel}).band{fill-opacity:.75}
    `;
  }
  document.body.classList.toggle('has-tracked', state.tracked.length > 0);
  listeners.forEach((fn) => fn());
}

export function setHover(d: string | null) {
  if (state.hover === d) return;
  state.hover = d;
  paint();
}

export function toggleTrack(d: string) {
  const i = state.tracked.indexOf(d);
  if (i >= 0) state.tracked.splice(i, 1);
  else {
    state.tracked.push(d);
    if (state.tracked.length > 4) state.tracked.shift();
  }
  paint();
}

export function setTracked(ds: string[]) {
  state.tracked = ds.slice(0, 4);
  paint();
}

/** Wire hover + click-to-track on every [data-d] inside a container. */
export function bindDrivers(root: Element) {
  root.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest('[data-d]');
    setHover(el ? el.getAttribute('data-d') : null);
  });
  root.addEventListener('pointerleave', () => setHover(null));
  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest('[data-d]');
    if (el && !(e.target as Element).closest('[data-notrack]')) toggleTrack(el.getAttribute('data-d')!);
  });
}

// ---- tooltip ----
const tip = document.createElement('div');
tip.className = 'tip';
document.body.appendChild(tip);

export function showTip(e: PointerEvent | MouseEvent, html: string) {
  tip.innerHTML = html;
  tip.style.opacity = '1';
  const pad = 16;
  const r = tip.getBoundingClientRect();
  let x = e.clientX + pad, y = e.clientY + pad;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - pad;
  if (y + r.height > innerHeight - 8) y = e.clientY - r.height - pad;
  tip.style.transform = `translate(${x}px,${y}px)`;
}
export const hideTip = () => (tip.style.opacity = '0');

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
