import type { SeasonModel } from '../data';
import { odds, simulate, type SimConfig, type SimRun } from '../sim';
import { esc, hideTip, ordinal, showTip, state } from '../state';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const ROW = 28;

/** Simulator chapter: controls on the left, live standings + Monte Carlo odds on the right. */
export function mountSimulator(el: HTMLElement, m: SeasonModel) {
  const done = m.races.length;
  const cfg: SimConfig = { branch: m.complete ? Math.max(1, Math.round(done / 2)) : done, chaos: 0.35, pace: {}, seed: 1 };
  let mode: 'replay' | 'whatif' = 'whatif';
  let run: SimRun;
  let cur = 0;
  let timer: number | null = null;
  let speed = 1;

  el.innerHTML = `
    <div class="controls panel">
      <div class="seg" style="margin:0"><button data-m="replay">Replay</button><button data-m="whatif" class="on">What if…</button></div>
      <div class="ctl c-branch">
        <label>Real results through <b class="v-branch"></b></label>
        <input type="range" class="i-branch" min="0" max="${done}" step="1" value="${cfg.branch}">
        <div class="hint h-branch"></div>
      </div>
      <div class="ctl c-chaos">
        <label>Chaos <b class="v-chaos"></b></label>
        <input type="range" class="i-chaos" min="0" max="1" step="0.05" value="${cfg.chaos}">
        <div class="hint">Race-day randomness and retirements. 0 is a processional season, 1 is Monza in the rain.</div>
      </div>
      <div class="btns">
        <button class="btn primary b-play">▶ Play</button>
        <button class="btn b-roll" title="Simulate again with a new random seed">↻ Re-roll</button>
        <button class="btn b-speed" title="Playback speed" style="flex:0 0 52px">1×</button>
      </div>
      <div class="ctl c-pace">
        <label>Driver pace <b class="v-pace">model</b></label>
        <div class="pace-list"></div>
        <div class="hint">Nudge a driver's pace and the odds update. Tracked drivers sit on top.</div>
      </div>
      <div class="sim-note"></div>
    </div>
    <div class="stage">
      <div class="ticker">
        <div><div class="rd"></div><div class="gp"></div></div>
        <div class="podium"></div>
      </div>
      <div class="race-bars hl"></div>
      <div class="rounds"></div>
      <div class="odds-grid panel">
        <div class="odds"><h4><span>Championship odds</span><span class="runs"></span></h4><div class="odds-list hl"></div></div>
        <div class="dist"><h4><span>Final position probability</span><span>P1 → P10</span></h4><div class="dist-grid hl"></div></div>
      </div>
    </div>`;

  const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector(s) as T;
  const bars = $('.race-bars'), roundsEl = $('.rounds');

  // ---- pace sliders ----
  function paceList() {
    const order = [...m.drivers].sort((a, b) => Number(state.tracked.includes(b.id)) - Number(state.tracked.includes(a.id))).slice(0, 14);
    $('.pace-list').innerHTML = order.map((d) => `<div class="pace" data-notrack data-d="${d.id}"><i style="background:${d.color}"></i><span>${esc(d.code)}</span>
      <input type="range" min="-0.15" max="0.15" step="0.01" value="${cfg.pace[d.id] ?? 0}" data-p="${d.id}"><span class="v">${fmtPace(cfg.pace[d.id] ?? 0)}</span></div>`).join('');
  }
  const fmtPace = (v: number) => (v === 0 ? '±0' : `${v > 0 ? '+' : ''}${Math.round(v * 100)}`);
  $('.pace-list').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.dataset.p) return;
    cfg.pace[t.dataset.p] = Number(t.value);
    (t.nextElementSibling as HTMLElement).textContent = fmtPace(Number(t.value));
    $('.v-pace').textContent = Object.values(cfg.pace).some(Boolean) ? 'custom' : 'model';
    recompute(false);
  });

  // ---- controls ----
  el.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.m as typeof mode;
    el.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x === b));
    if (mode === 'replay') cfg.branch = done;
    else if (cfg.branch === done && m.complete) cfg.branch = Math.max(1, Math.round(done / 2));
    $<HTMLInputElement>('.i-branch').value = String(cfg.branch);
    recompute(true);
  }));
  $('.i-branch').addEventListener('input', (e) => {
    cfg.branch = Number((e.target as HTMLInputElement).value);
    if (cfg.branch < done || !m.complete) setMode('whatif');
    else setMode('replay');
    recompute(true);
  });
  const setMode = (mm: typeof mode) => {
    mode = mm;
    el.querySelectorAll<HTMLElement>('[data-m]').forEach((x) => x.classList.toggle('on', x.dataset.m === mm));
  };
  $('.i-chaos').addEventListener('input', (e) => { cfg.chaos = Number((e.target as HTMLInputElement).value); recompute(false); });
  $('.b-play').addEventListener('click', () => (timer ? stop() : play()));
  $('.b-roll').addEventListener('click', () => { cfg.seed = Math.floor(Math.random() * 1e6); recompute(true); play(); });
  $('.b-speed').addEventListener('click', () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    $('.b-speed').textContent = `${speed}×`;
    if (timer) { stop(); play(); }
  });

  function play() {
    if (cur >= run.rounds.length - 1) cur = mode === 'replay' ? -1 : Math.max(-1, cfg.branch - 1);
    stop();
    $('.b-play').textContent = '❚❚ Pause';
    timer = window.setInterval(() => {
      if (cur >= run.rounds.length - 1) return stop();
      show(cur + 1);
    }, 950 / speed);
    show(cur + 1);
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    $('.b-play').textContent = '▶ Play';
  }

  let oddsTimer = 0;
  function recompute(resetCursor: boolean) {
    const sims = m.calendar.length - cfg.branch;
    $('.v-branch').textContent = cfg.branch === 0 ? 'nothing' : `round ${cfg.branch}`;
    $('.v-chaos').textContent = cfg.chaos.toFixed(2);
    $('.h-branch').innerHTML = sims === 0
      ? 'Pure replay of what happened.'
      : `<b style="color:var(--ink)">${sims}</b> round${sims > 1 ? 's' : ''} simulated${cfg.branch < 3 ? '; pace is taken from the whole real season' : `; pace from rounds 1–${cfg.branch}`}.`;
    run = simulate(m, cfg);
    if (resetCursor) cur = Math.max(0, Math.min(run.rounds.length - 1, (mode === 'replay' ? 0 : cfg.branch - 1)));
    cur = Math.min(cur, run.rounds.length - 1);
    renderRounds();
    show(cur, true);
    clearTimeout(oddsTimer);
    oddsTimer = window.setTimeout(renderOdds, 60);
  }

  // ---- rounds strip ----
  function renderRounds() {
    roundsEl.innerHTML = run.rounds.map((r, i) => `<button data-i="${i}" class="${r.real ? 'real' : 'simd'}${i === cur ? ' cur' : ''}">${r.race.round}</button>`).join('');
  }
  roundsEl.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b) { stop(); show(Number(b.dataset.i)); }
  });
  roundsEl.addEventListener('pointermove', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return hideTip();
    const r = run.rounds[Number(b.dataset.i)];
    const win = r.results.find((x) => x.pos === 1);
    showTip(e as PointerEvent, `<h5>R${r.race.round} · ${esc(r.race.name)}</h5><div class="sub">${r.real ? 'Real result' : 'Simulated'}</div>${win ? `Winner: ${esc(m.byId.get(win.id)?.name ?? win.id)}` : ''}`);
  });
  roundsEl.addEventListener('pointerleave', hideTip);

  // ---- live standings ----
  const rows = new Map<string, HTMLElement>();
  function show(i: number, instant = false) {
    cur = i;
    roundsEl.querySelectorAll('button').forEach((b, k) => b.classList.toggle('cur', k === i));
    const r = run.rounds[i];
    $('.rd').textContent = `ROUND ${r.race.round} / ${run.rounds.length} · ${r.race.locality.toUpperCase()}`;
    $('.gp').innerHTML = `${esc(r.race.name)}<span class="tag ${r.real ? 'real' : 'simd'}">${r.real ? 'REAL' : 'SIMULATED'}</span>`;
    const pod = r.results.filter((x) => x.pos && x.pos <= 3).sort((a, b) => a.pos! - b.pos!);
    const hts = [74, 56, 44];
    $('.podium').innerHTML = [pod[1], pod[0], pod[2]].map((p) => {
      if (!p) return '';
      const d = m.byId.get(p.id)!;
      return `<div data-d="${p.id}" style="height:${hts[p.pos! - 1]}px;background:${d.color}">${esc(d.code)}<span>P${p.pos}</span></div>`;
    }).join('');

    const ids = run.final.filter((d) => run.cum.get(d)![run.rounds.length - 1] > 0 || state.tracked.includes(d)).slice(0, 20);
    const maxPts = Math.max(1, ...ids.map((d) => run.cum.get(d)![run.rounds.length - 1]));
    const order = [...ids].sort((a, b) => run.standing.get(a)![i] - run.standing.get(b)![i]);
    bars.style.height = `${order.length * ROW}px`;
    const got = new Map(r.results.map((x) => [x.id, x]));
    for (const [id, row] of rows) if (!ids.includes(id)) { row.remove(); rows.delete(id); }
    order.forEach((id, k) => {
      const d = m.byId.get(id)!;
      let row = rows.get(id);
      if (!row) {
        row = document.createElement('div');
        row.className = 'rb-row';
        row.dataset.d = id;
        row.style.setProperty('--c', d.color);
        row.innerHTML = `<span class="rb-pos"></span><span class="rb-code" style="color:${d.color}">${esc(d.code)}</span>
          <div class="rb-track"><div class="rb-fill"><div class="real"></div><div class="simp"></div></div><div class="rb-val"></div></div>`;
        row.style.transform = `translateY(${k * ROW}px)`;
        bars.appendChild(row);
        rows.set(id, row);
      }
      if (instant) row.style.transition = 'none';
      row.style.transform = `translateY(${k * ROW}px)`;
      const total = run.cum.get(id)![i], real = run.realCum.get(id)![i];
      const pct = (total / maxPts) * 88;
      const fill = row.querySelector<HTMLElement>('.rb-fill')!;
      fill.style.width = `${pct}%`;
      (fill.firstElementChild as HTMLElement).style.width = total ? `${(real / total) * 100}%` : '0';
      const val = row.querySelector<HTMLElement>('.rb-val')!;
      val.style.left = `${pct}%`;
      const e = got.get(id);
      const gained = e ? e.pts + e.sprintPts : 0;
      val.innerHTML = `${fmt(total)}<span class="delta">${gained ? `+${fmt(gained)}` : e && !e.pos ? 'DNF' : ''}</span>`;
      row.querySelector('.rb-pos')!.textContent = String(k + 1);
      if (instant) requestAnimationFrame(() => (row!.style.transition = ''));
    });
  }

  // ---- odds ----
  function renderOdds() {
    const o = odds(m, cfg, 1500);
    $('.runs').textContent = `${o.runs.toLocaleString()} seasons`;
    const contenders = [...o.title.entries()].sort((a, b) => b[1] - a[1]);
    const list = (contenders.length ? contenders : [[m.drivers[0].id, 0] as [string, number]]).slice(0, 8);
    const champ = m.complete ? m.drivers[0].id : null;
    $('.odds-list').innerHTML = list.map(([id, n]) => {
      const d = m.byId.get(id)!, p = n / o.runs;
      return `<div class="odd-row${id === champ ? ' actual' : ''}" data-d="${id}"><b style="color:${d.color}">${esc(d.code)}</b>
        <div class="odd-bar"><i style="transform:scaleX(${p});background:${d.color}"></i></div><span class="pct">${pctFmt(p)}</span></div>`;
    }).join('') + (champ ? `<div class="sim-note" style="margin-top:10px">★ actual champion. Mean simulated points: ${list.slice(0, 3).map(([id]) => `${m.byId.get(id)!.code} ${Math.round(o.meanPts.get(id)!)}`).join(' · ')}</div>` : '');

    const top = [...o.meanPts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => id);
    const cols = 10;
    $('.dist-grid').innerHTML = `<div style="display:grid;grid-template-columns:44px repeat(${cols},1fr);gap:2px">` +
      top.map((id) => {
        const d = m.byId.get(id)!;
        const arr = o.positions.get(id) ?? [];
        return `<b data-d="${id}" style="color:${d.color};font-size:12px;line-height:22px">${esc(d.code)}</b>` +
          Array.from({ length: cols }, (_, k) => {
            const p = (arr[k] ?? 0) / o.runs;
            return `<div class="dist-cell" data-d="${id}" data-k="${k}" title="${esc(d.code)} ${ordinal(k + 1)}: ${pctFmt(p)}" style="height:22px;border-radius:2px;background:${d.color};opacity:${p ? 0.12 + p * 0.88 : 0.04}"></div>`;
          }).join('');
      }).join('') + '</div>';
  }
  const pctFmt = (p: number) => (p === 0 ? '0%' : p < 0.01 ? '<1%' : p > 0.99 && p < 1 ? '>99%' : `${Math.round(p * 100)}%`);

  $('.sim-note').innerHTML = `<b>How it works.</b> Each driver gets a pace rating from recent finishing and qualifying positions (newer races weigh more) and a reliability rate. Simulated races add noise, retire cars and score with the ${m.season} points system${m.sprintTable.length ? ', sprints included' : ''}.`;

  paceList();
  recompute(true);

  // Start playing when the chapter scrolls into view, once.
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); setTimeout(play, 400); }
  }, { threshold: 0.35 });
  io.observe(el);

  return {
    destroy() { stop(); io.disconnect(); },
    refreshPace: paceList,
  };
}
