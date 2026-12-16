import type { SeasonModel } from '../data';
import { esc, hideTip, showTip, state } from '../state';
import { mountRaceTables } from './raceTables';
import { helmetSVG } from '../helmets';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const ROW = 28;

/**
 * Season replay: the real championship told race by race. Live standings bars,
 * the race's podium and full classification, and the constructors' table after
 * each round. No simulation: every number is what happened.
 */
export function mountReplay(el: HTMLElement, tablesEl: HTMLElement, m: SeasonModel) {
  const n = m.races.length;
  let cur = 0;
  let timer: number | null = null;
  let speed = 1;

  el.innerHTML = `
    <div class="controls panel">
      <div class="btns">
        <button class="btn primary b-play">▶ Play</button>
        <button class="btn b-speed" title="Playback speed" style="flex:0 0 52px">1×</button>
      </div>
      <div class="ctl">
        <label>Round <b class="v-round"></b></label>
        <input type="range" class="i-round" min="0" max="${n - 1}" step="1" value="0">
      </div>
    </div>
    <div class="stage">
      <div class="ticker">
        <div><div class="rd"></div><div class="gp"></div><div class="where"></div></div>
        <div class="podium"></div>
      </div>
      <div class="facts"></div>
      <div class="race-bars hl"></div>
      <div class="rounds"></div>
      <div class="odds-grid panel">
        <div class="classif"><h4><span>Race classification</span><span>grid → finish</span></h4><div class="cl-list hl"></div></div>
        <div class="cons"><h4><span>Constructors after this round</span><span class="cons-r"></span></h4><div class="cons-list"></div></div>
      </div>
    </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as T;
  const bars = $('.race-bars'), roundsEl = $('.rounds'), slider = $<HTMLInputElement>('.i-round');

  // ---- controls ----
  $('.b-play').addEventListener('click', () => (timer ? stop() : play()));
  $('.b-speed').addEventListener('click', () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    $('.b-speed').textContent = `${speed}×`;
    if (timer) { stop(); play(); }
  });
  slider.addEventListener('input', () => { stop(); show(Number(slider.value)); });
  // No keyboard stepping: arrow keys on the slider fought with playback, so the slider is pointer-only.
  slider.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault();
  });

  function play() {
    if (cur >= n - 1) cur = -1;
    stop();
    $('.b-play').textContent = '❚❚ Pause';
    timer = window.setInterval(() => (cur >= n - 1 ? stop() : show(cur + 1)), 3000 / speed);
    show(cur + 1);
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    $('.b-play').textContent = '▶ Play';
  }

  // ---- rounds strip (future rounds of an unfinished season are shown, disabled) ----
  roundsEl.innerHTML = m.calendar.map((r, i) =>
    `<button data-i="${i}" ${r.done ? '' : 'disabled'} class="${r.done ? 'real' : 'future'}">${r.round}</button>`).join('');
  roundsEl.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b && !b.disabled) { stop(); show(Number(b.dataset.i)); }
  });
  roundsEl.addEventListener('pointermove', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return hideTip();
    const i = Number(b.dataset.i), r = m.calendar[i];
    const win = m.byId.get(m.winners[i] ?? '');
    showTip(e as PointerEvent, `<h5>R${r.round} · ${esc(r.name)}</h5><div class="sub">${r.date}</div>${win ? `Winner: ${esc(win.name)}` : 'Not raced yet'}`);
  });
  roundsEl.addEventListener('pointerleave', hideTip);

  // ---- one round ----
  const rows = new Map<string, HTMLElement>();
  const ids = m.drivers.filter((d) => d.total > 0 || state.tracked.includes(d.id)).slice(0, 20).map((d) => d.id);
  const maxPts = Math.max(1, ...ids.map((d) => m.byId.get(d)!.total));

  function show(i: number, instant = false) {
    cur = i;
    slider.value = String(i);
    roundsEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('cur', k === i));
    const race = m.races[i];
    $('.v-round').textContent = `${i + 1} / ${n}`;
    $('.rd').textContent = `ROUND ${race.round} / ${m.calendar.length} · ${race.date}`;
    $('.gp').innerHTML = `${esc(race.name)}${race.sprint ? '<span class="tag real">SPRINT</span>' : ''}`;
    $('.where').textContent = `${race.circuit} · ${race.locality}, ${race.country}`;

    const pod = m.podiums[i].map((id) => m.byId.get(id)!);
    const hts = [74, 56, 44];
    $('.podium').innerHTML = [pod[1], pod[0], pod[2]].map((d) => {
      if (!d) return '';
      const p = d.weekends[i]!.pos!;
      return `<div data-d="${d.id}" data-tip="${esc(d.name)}" style="height:${hts[p - 1]}px;background:${d.color}">${esc(d.code)}<span>P${p}</span></div>`;
    }).join('');

    // Live standings bars: points before this round, plus what this weekend added.
    const order = [...ids].sort((a, b) => m.byId.get(a)!.standing[i] - m.byId.get(b)!.standing[i]);
    bars.style.height = `${order.length * ROW}px`;
    order.forEach((id, k) => {
      const d = m.byId.get(id)!;
      let row = rows.get(id);
      if (!row) {
        row = document.createElement('div');
        row.className = 'rb-row';
        row.dataset.d = id;
        row.style.setProperty('--c', d.color);
        // --i staggers the helmets' slide-in, top row first.
        row.style.setProperty('--i', String(k));
        row.innerHTML = `<span class="rb-pos"></span><span class="rb-helmet">${helmetSVG(d.id, d.color, m.season)}</span><span class="rb-code" data-tip="${esc(d.name)}" style="color:${d.color}">${esc(d.code)}</span>
          <div class="rb-track"><div class="rb-fill"><div class="real"></div><div class="gain"></div></div><div class="rb-val"></div></div>`;
        row.style.transform = `translateY(${k * ROW}px)`;
        bars.appendChild(row);
        rows.set(id, row);
      }
      if (instant) row.style.transition = 'none';
      row.style.transform = `translateY(${k * ROW}px)`;
      const total = d.cum[i], before = d.cum[i - 1] ?? 0;
      const pct = (total / maxPts) * 88;
      const fill = row.querySelector<HTMLElement>('.rb-fill')!;
      fill.style.width = `${pct}%`;
      (fill.firstElementChild as HTMLElement).style.width = total ? `${(before / total) * 100}%` : '0';
      const val = row.querySelector<HTMLElement>('.rb-val')!;
      val.style.left = `${pct}%`;
      const w = d.weekends[i];
      const moved = i > 0 ? d.standing[i - 1] - d.standing[i] : 0;
      val.innerHTML = `${fmt(total)}<span class="delta">${w?.pts ? `+${fmt(w.pts)}` : w && !w.pos && w.text !== '—' ? 'DNF' : ''}</span>${moved ? `<span class="move ${moved > 0 ? 'up' : 'down'}">${moved > 0 ? '▲' : '▼'}${Math.abs(moved)}</span>` : ''}`;
      row.querySelector('.rb-pos')!.textContent = String(k + 1);
      if (instant) requestAnimationFrame(() => (row!.style.transition = ''));
    });

    tables.setCurrent(i, !instant);
    renderFacts(i);
    renderClassification(i);
    renderConstructors(i);
  }

  /** The race at a glance: one row of key facts under the title. */
  function renderFacts(i: number) {
    const field = m.drivers.filter((d) => d.weekends[i] && d.weekends[i]!.text !== '—');
    const pole = m.byId.get(m.poles[i] ?? '');
    const fl = field.find((d) => d.weekends[i]!.fl);
    const outs = field.filter((d) => !d.weekends[i]!.pos).length;
    const leader = m.drivers.find((d) => d.standing[i] === 1)!;
    const second = m.drivers.find((d) => d.standing[i] === 2);
    // Biggest climb from the grid among classified finishers.
    const climb = field.filter((d) => d.weekends[i]!.pos && d.weekends[i]!.grid)
      .map((d) => ({ d, g: d.weekends[i]!.grid! - d.weekends[i]!.pos! })).sort((a, b) => b.g - a.g)[0];
    const fact = (k: string, v: string) => `<div class="fact"><span class="k">${k}</span><span class="v">${v}</span></div>`;
    const who = (d?: { id: string; code: string; name: string; color: string }) => (d ? `<b data-d="${d.id}" data-tip="${esc(d.name)}" style="color:${d.color}">${esc(d.code)}</b>` : '–');
    $('.facts').innerHTML =
      fact('Pole', who(pole)) +
      fact('Winner', who(m.byId.get(m.winners[i] ?? ''))) +
      (fl ? fact('Fastest lap', who(fl)) : '') +
      (climb && climb.g > 0 ? fact('Best climb', `${who(climb.d)} <small>+${climb.g}</small>`) : '') +
      fact('Starters', `${field.length} <small>· ${outs} out</small>`) +
      fact('Leader', `${who(leader)} ${second ? `<small>+${fmt(leader.cum[i] - second.cum[i])}</small>` : ''}`);
  }

  function renderClassification(i: number) {
    const field = m.drivers.filter((d) => d.weekends[i] && d.weekends[i]!.text !== '—')
      .sort((a, b) => (a.weekends[i]!.pos ?? 99) - (b.weekends[i]!.pos ?? 99));
    $('.cl-list').style.gridTemplateRows = `repeat(${Math.ceil(field.length / 2)}, auto)`;
    $('.cl-list').innerHTML = field.map((d) => {
      const w = d.weekends[i]!;
      const gain = w.pos && w.grid ? w.grid - w.pos : null;
      return `<div class="cl-row" data-d="${d.id}">
        <span class="p">${w.pos ?? esc(w.text)}</span>
        <i style="background:${d.color}"></i>
        <span class="nm" title="${esc(d.name)}">${esc(d.family)}</span>
        <span class="g">${w.grid ? `P${w.grid}` : 'PL'}</span>
        <span class="mv ${gain && gain > 0 ? 'up' : gain && gain < 0 ? 'down' : ''}">${gain == null ? esc(w.pos ? '' : w.status) : gain === 0 ? '·' : `${gain > 0 ? '▲' : '▼'}${Math.abs(gain)}`}</span>
        <span class="pt">${w.pts ? `+${fmt(w.pts)}` : ''}</span>
      </div>`;
    }).join('');
  }

  function renderConstructors(i: number) {
    const teams = [...m.teams].sort((a, b) => b.cum[i] - a.cum[i]);
    const max = Math.max(1, teams[0].cum[i]);
    $('.cons-r').textContent = `R${m.races[i].round}`;
    $('.cons-list').innerHTML = teams.map((t, k) => `<div class="odd-row">
      <span class="pos-n">${k + 1}</span>
      <div><div class="t-nm">${esc(t.name)}</div><div class="odd-bar"><i style="transform:scaleX(${t.cum[i] / max});background:${t.color}"></i></div></div>
      <span class="pct">${fmt(t.cum[i])}</span></div>`).join('');
  }

  // Slide the helmets in the first time the standings come into view.
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    bars.classList.add('helmets-in');
    seen.disconnect();
  }, { threshold: 0.15 });
  seen.observe(bars);

  const tables = mountRaceTables(tablesEl, m, (k) => { stop(); show(k); });
  show(0, true);


  return { destroy() { stop(); seen.disconnect(); } };
}

