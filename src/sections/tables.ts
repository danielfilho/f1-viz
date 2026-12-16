import * as d3 from 'd3';
import type { SeasonModel } from '../data';
import { esc, hideTip, showTip } from '../state';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Mario-Kart-style race strips: one bar per driver, one segment per weekend sized by points. */
export function renderStrips(el: HTMLElement, m: SeasonModel) {
  el.innerHTML = '';
  const scorers = m.drivers.filter((d) => d.total > 0);
  const max = scorers[0]?.total || 1;
  const wrap = document.createElement('div');
  wrap.className = 'hl';
  for (const d of scorers) {
    const row = document.createElement('div');
    row.className = 'strip-row';
    row.dataset.d = d.id;
    const bar = document.createElement('div');
    bar.className = 'strip-bar';
    d.weekends.forEach((w, i) => {
      if (!w || w.pts <= 0) return;
      const s = document.createElement('div');
      s.className = 'strip-seg' + (w.pos === 1 ? ' win' : '') + (w.racePts === 0 ? ' sprint-only' : '');
      s.style.width = `calc(${(w.pts / max) * 100}% - 1px)`;
      s.style.background = m.teamById.get(w.team)?.color ?? d.color;
      // Only label segments that have room for it.
      if (w.pts / max > 0.022) s.textContent = w.pos ? String(w.pos) : '';
      s.addEventListener('pointermove', (e) => showTip(e, `<h5>${esc(d.code)} · R${i + 1} ${esc(m.races[i].name)}</h5>
        <div class="r"><span>Grand Prix</span><span>${w.pos ? `P${w.pos}` : esc(w.status)}</span></div>
        ${w.sprintPts ? `<div class="r"><span>Sprint</span><span>P${w.sprintPos} · +${fmt(w.sprintPts)}</span></div>` : ''}
        <div class="r"><span>Points</span><span>+${fmt(w.pts)}</span></div>
        <div class="r"><span>Running total</span><span>${fmt(d.cum[i])}</span></div>`));
      s.addEventListener('pointerleave', hideTip);
      bar.appendChild(s);
    });
    row.innerHTML = `<div class="strip-name"><span class="pos">${d.rank}</span><b data-tip="${esc(d.name)}">${esc(d.code)}</b>${esc(d.family)}</div>`;
    row.appendChild(bar);
    row.insertAdjacentHTML('beforeend', `<div class="strip-total">${fmt(d.total)}</div>`);
    wrap.appendChild(row);
  }
  el.appendChild(wrap);
  // Animate bars growing from the left once.
  wrap.querySelectorAll<HTMLElement>('.strip-bar').forEach((b, i) => {
    b.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 900, delay: i * 35, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  });
}

export function renderMatrix(el: HTMLElement, m: SeasonModel) {
  const head = m.races.map((r) => `<th title="${esc(r.name)}"><span>${esc(r.name.replace(' GP', ''))}</span></th>`).join('');
  const rows = m.drivers.map((d) => {
    const cells = d.weekends.map((w, i) => {
      if (!w) return '<td></td>';
      const cls = w.pos === 1 ? 'p1' : w.pos && w.pos <= 3 ? 'pod' : w.pos && w.racePts > 0 ? 'pts' : w.pos ? '' : 'out';
      const pole = w.grid === 1 ? ' pole' : '';
      const label = w.pos ?? (w.text === 'R' ? '×' : w.text === 'D' ? 'DQ' : w.text === 'W' ? 'W' : w.text === 'N' ? 'NC' : w.text === '—' ? '' : '×');
      return `<td class="${cls}${pole}" data-i="${i}">${label}</td>`;
    }).join('');
    return `<tr data-d="${d.id}"><th class="dn"><i style="background:${d.color}"></i>${esc(d.name)}</th>${cells}<td class="tot">${fmt(d.total)}</td></tr>`;
  }).join('');
  el.innerHTML = `<table class="mx hl"><thead><tr><th></th>${head}<th></th></tr></thead><tbody>${rows}</tbody></table>
    <div class="legend"><span><i style="background:var(--red)"></i>Win</span><span><i style="background:var(--ink)"></i>Podium</span>
    <span><i style="background:#3a3a3f"></i>Points</span><span><i style="background:var(--bg-2)"></i>Finished</span>
    <span><i style="box-shadow:inset 0 0 0 1px #4a4a50"></i>Retired / DQ</span><span><i style="background:var(--gold);width:6px;height:6px;border-radius:50%"></i>Pole position</span></div>`;
  el.querySelector('tbody')!.addEventListener('pointermove', (e) => {
    const td = (e.target as Element).closest('td[data-i]') as HTMLElement | null;
    if (!td) return hideTip();
    const d = m.byId.get(td.parentElement!.dataset.d!)!;
    const i = Number(td.dataset.i), w = d.weekends[i]!;
    showTip(e, `<h5>${esc(d.name)}</h5><div class="sub">R${i + 1} · ${esc(m.races[i].name)} · ${esc(m.teamById.get(w.team)?.name ?? '')}</div>
      <div class="r"><span>Grid</span><span>${w.grid || 'Pit lane'}</span></div>
      <div class="r"><span>Result</span><span>${w.pos ? `P${w.pos}` : esc(w.status)}</span></div>
      <div class="r"><span>Points</span><span>${fmt(w.pts)}</span></div>`);
  });
  el.querySelector('tbody')!.addEventListener('pointerleave', hideTip);
}

export function renderTeams(el: HTMLElement, m: SeasonModel) {
  el.innerHTML = '';
  const n = m.races.length;
  const W = 1320, H = 380, M = { t: 10, r: 10, b: 30, l: 10 };
  const teams = m.teams.filter((t) => t.total > 0);
  const rows = d3.range(n).map((i) => Object.fromEntries(teams.map((t) => [t.id, t.perRace[i]])));
  const stack = d3.stack<Record<string, number>>().keys(teams.map((t) => t.id))
    .offset(d3.stackOffsetWiggle).order(d3.stackOrderInsideOut)(rows);
  const x = d3.scaleLinear([0, n - 1], [M.l, W - M.r]);
  const y = d3.scaleLinear([d3.min(stack, (s) => d3.min(s, (p) => p[0]))!, d3.max(stack, (s) => d3.max(s, (p) => p[1]))!], [H - M.b, M.t]);
  const area = d3.area<d3.SeriesPoint<Record<string, number>>>().x((_, i) => x(i)).y0((p) => y(p[0])).y1((p) => y(p[1])).curve(d3.curveBasis);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
  const byId = new Map(teams.map((t) => [t.id, t]));
  svg.append('g').selectAll('path').data(stack).join('path')
    .attr('d', area).attr('fill', (s) => byId.get(s.key)!.color).attr('opacity', .9)
    .attr('stroke', '#0a0a0b').attr('stroke-width', .6)
    .on('pointermove', (e, s) => {
      const t = byId.get(s.key)!;
      const [px] = d3.pointer(e);
      const i = Math.max(0, Math.min(n - 1, Math.round(x.invert(px))));
      showTip(e, `<h5><i style="background:${t.color}"></i>${esc(t.name)}</h5><div class="sub">R${i + 1} · ${esc(m.races[i].name)}</div>
        <div class="r"><span>Points this weekend</span><span>${fmt(t.perRace[i])}</span></div>
        <div class="r"><span>Season total</span><span>${fmt(t.total)}</span></div>`);
      d3.select(e.currentTarget as SVGPathElement).attr('opacity', 1);
    })
    .on('pointerleave', (e) => { hideTip(); d3.select(e.currentTarget as SVGPathElement).attr('opacity', .9); });
  svg.append('g').selectAll('text').data(m.races).join('text').attr('class', 'race-tick')
    .attr('x', (_, i) => x(i)).attr('y', H - 8).attr('text-anchor', 'middle').text((r) => r.round);
  // Label the thickest part of each of the bigger streams.
  svg.append('g').selectAll('text').data(stack.filter((s) => byId.get(s.key)!.total > teams[0].total * 0.12)).join('text')
    .each(function (s) {
      let best = 0, bi = 0;
      s.forEach((p, i) => { if (p[1] - p[0] > best && i > 0 && i < n - 1) { best = p[1] - p[0]; bi = i; } });
      d3.select(this).attr('x', x(bi)).attr('y', y((s[bi][0] + s[bi][1]) / 2)).attr('dy', '.35em').attr('text-anchor', 'middle')
        .attr('font-size', 11).attr('font-weight', 700).attr('fill', '#000c').attr('pointer-events', 'none')
        .text(byId.get(s.key)!.name.toUpperCase());
    });

  const list = document.createElement('div');
  list.className = 'team-list';
  list.innerHTML = teams.map((t) => `<div class="team-card"><div class="nm"><i style="background:${t.color}"></i>${esc(t.name)}</div>
    <div class="p">${fmt(t.total)}</div><div class="sub">${t.rank === 1 ? 'Constructors’ leader · ' : `P${t.rank} · `}${t.wins} win${t.wins === 1 ? '' : 's'}</div>
    <div class="bar"><i style="width:${(t.total / teams[0].total) * 100}%;background:${t.color}"></i></div></div>`).join('');
  el.appendChild(list);
}
