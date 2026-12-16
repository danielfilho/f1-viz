import type { DriverModel, SeasonModel } from '../data';
import { esc } from '../state';

const COL = 184, GAP = 128, ROW = 24, HEAD = 62;
const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const NS = 'http://www.w3.org/2000/svg';

export type TableOrder = 'race' | 'championship';

interface Slot { d: DriverModel; k: number; label: string; sub: string; pts: number; win: boolean }

/** Rows of table i, top to bottom, in the chosen order. */
function slots(m: SeasonModel, i: number, order: TableOrder): Slot[] {
  if (order === 'race') {
    const field = m.drivers.filter((d) => d.weekends[i] && d.weekends[i]!.text !== '—');
    field.sort((a, b) => {
      const wa = a.weekends[i]!, wb = b.weekends[i]!;
      return (wa.pos ?? 99) - (wb.pos ?? 99) || (wa.grid || 99) - (wb.grid || 99);
    });
    return field.map((d, k) => {
      const w = d.weekends[i]!;
      return { d, k, label: w.pos ? String(w.pos) : w.text === 'R' ? 'DNF' : w.text, sub: fmt(d.cum[i]), pts: w.pts, win: w.pos === 1 };
    });
  }
  // Championship order after round i, for everyone who has raced so far.
  const field = m.drivers.filter((d) => d.weekends.slice(0, i + 1).some((w) => w && w.text !== '—'));
  field.sort((a, b) => a.standing[i] - b.standing[i]);
  return field.map((d, k) => ({ d, k, label: String(k + 1), sub: fmt(d.cum[i]), pts: d.weekends[i]?.pts ?? 0, win: k === 0 }));
}

/**
 * One table per Grand Prix, a row per driver, and a band in the driver's colour
 * flowing from their row in one table to their row in the next.
 */
export function mountRaceTables(el: HTMLElement, m: SeasonModel, onPick: (i: number) => void) {
  const n = m.races.length;
  let order: TableOrder = 'race';
  let cur = 0;

  el.innerHTML = `
    <div class="rt-head">
      <h4>Race by race</h4>
      <div class="seg" style="margin:0"><button data-o="race" class="on">Race result</button><button data-o="championship">Championship</button></div>
    </div>
    <div class="rt-scroll"><div class="rt-inner hl"></div></div>`;
  const scroller = el.querySelector<HTMLElement>('.rt-scroll')!;
  const inner = el.querySelector<HTMLElement>('.rt-inner')!;

  el.querySelectorAll<HTMLButtonElement>('[data-o]').forEach((b) => b.addEventListener('click', () => {
    order = b.dataset.o as TableOrder;
    el.querySelectorAll('[data-o]').forEach((x) => x.classList.toggle('on', x === b));
    build();
    setCurrent(cur, false);
  }));

  function build() {
    const all = Array.from({ length: n }, (_, i) => slots(m, i, order));
    const rows = Math.max(...all.map((s) => s.length));
    const W = n * COL + (n - 1) * GAP, H = HEAD + rows * ROW;
    inner.style.width = `${W}px`;
    inner.style.height = `${H}px`;
    inner.innerHTML = '';

    // Bands: one filled ribbon per driver per run of consecutive races.
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'rt-bands');
    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(rows * ROW));
    svg.style.top = `${HEAD}px`;
    const at = all.map((s) => new Map(s.map((x) => [x.d.id, x.k])));
    const h = ROW / 2 - 1.5;
    for (const d of m.drivers) {
      let run: { i: number; y: number }[] = [];
      const flush = () => {
        if (run.length) svg.appendChild(band(d, run, h));
        run = [];
      };
      for (let i = 0; i < n; i++) {
        const k = at[i].get(d.id);
        if (k == null) { flush(); continue; }
        run.push({ i, y: k * ROW + ROW / 2 });
      }
      flush();
    }
    inner.appendChild(svg);

    // Tables.
    all.forEach((s, i) => {
      const r = m.races[i];
      const t = document.createElement('div');
      t.className = 'rt-table';
      t.dataset.i = String(i);
      t.style.left = `${i * (COL + GAP)}px`;
      t.style.width = `${COL}px`;
      t.innerHTML = `<button class="rt-th" data-notrack>
          <span class="rt-r">R${r.round}${r.sprint ? ' · S' : ''}</span>
          <span class="rt-n">${esc(r.name.replace(' GP', ''))}</span>
        </button>` +
        s.map((x) => `<div class="rt-row" data-d="${x.d.id}" style="top:${HEAD + x.k * ROW}px">
          <span class="p${x.win ? ' w' : ''}">${esc(x.label)}</span>
          <span class="c" data-tip="${esc(x.d.name)}">${esc(x.d.code)}</span>
          <span class="g">${x.pts ? `+${fmt(x.pts)}` : ''}</span>
          <span class="t">${x.sub}</span></div>`).join('');
      t.querySelector('.rt-th')!.addEventListener('click', () => onPick(i));
      inner.appendChild(t);
    });

    const mask = document.createElement('div');
    mask.className = 'rt-future';
    inner.appendChild(mask);
  }

  /** A ribbon through the rows of consecutive tables. */
  function band(d: DriverModel, run: { i: number; y: number }[], h: number) {
    const xl = (i: number) => i * (COL + GAP) - 4, xr = (i: number) => i * (COL + GAP) + COL + 4;
    const edge = (off: number) => {
      let p = '';
      run.forEach((s, j) => {
        const y = s.y + off;
        if (j === 0) p += `M${xl(s.i)},${y}`;
        else {
          const prev = run[j - 1], py = prev.y + off, mx = (xr(prev.i) + xl(s.i)) / 2;
          p += `C${mx},${py} ${mx},${y} ${xl(s.i)},${y}`;
        }
        p += `L${xr(s.i)},${y}`;
      });
      return p;
    };
    const top = edge(-h);
    // Walk the bottom edge backwards so the outline closes into one shape.
    const pts = run;
    let back = '';
    for (let j = pts.length - 1; j >= 0; j--) {
      const s = pts[j], y = s.y + h;
      back += `L${xr(s.i)},${y}L${xl(s.i)},${y}`;
      if (j > 0) {
        const prev = pts[j - 1], py = prev.y + h, mx = (xr(prev.i) + xl(s.i)) / 2;
        back += `C${mx},${y} ${mx},${py} ${xr(prev.i)},${py}`;
      }
    }
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `${top}${back}Z`);
    path.setAttribute('class', 'band');
    path.setAttribute('data-d', d.id);
    path.setAttribute('fill', d.color);
    if (d.dashed) path.setAttribute('fill-opacity', '0.16');
    return path;
  }

  function setCurrent(i: number, smooth = true) {
    cur = i;
    inner.querySelectorAll('.rt-table').forEach((t, k) => {
      t.classList.toggle('cur', k === i);
      t.classList.toggle('ahead', k > i);
    });
    // Side margins of half the viewport let even the first and last table sit in the centre.
    const side = Math.max(0, (scroller.clientWidth - COL) / 2);
    inner.style.marginLeft = inner.style.marginRight = `${side}px`;
    const mask = inner.querySelector<HTMLElement>('.rt-future')!;
    mask.style.left = `${(i + 1) * (COL + GAP) - GAP / 2}px`;
    mask.style.right = `${-side}px`;
    scroller.scrollTo({ left: i * (COL + GAP), behavior: smooth ? 'smooth' : 'auto' });
  }

  build();
  new ResizeObserver(() => setCurrent(cur, false)).observe(scroller);
  return { setCurrent };
}
