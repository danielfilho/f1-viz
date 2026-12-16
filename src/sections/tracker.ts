import * as d3 from 'd3';
import type { DriverModel, SeasonModel, Summary } from '../data';
import { teamColor } from '../teams';
import { esc, hideTip, ordinal, showTip, state, toggleTrack } from '../state';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

export function renderTracker(el: HTMLElement, m: SeasonModel, summary: Summary | null) {
  const chips = m.drivers.map((d) =>
    `<button class="chip${state.tracked.includes(d.id) ? ' on' : ''}" data-pick="${d.id}" data-tip="${esc(d.name)}"><i style="background:${d.color}"></i>${esc(d.code)}</button>`).join('');
  const tracked = state.tracked.map((id) => m.byId.get(id)).filter(Boolean) as DriverModel[];
  const missing = state.tracked.filter((id) => !m.byId.has(id));
  el.innerHTML = `<div class="picker">${chips}</div>
    ${tracked.length ? '<div class="cards"></div>' : `<div class="empty">Pick a driver above, or click any line, bar or name on the page.${missing.length ? `<br><small>${missing.length} tracked driver${missing.length > 1 ? 's' : ''} did not race in ${m.season}.</small>` : ''}</div>`}`;
  el.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => b.addEventListener('click', () => toggleTrack(b.dataset.pick!)));
  const cards = el.querySelector('.cards');
  if (!cards) return;
  for (const d of tracked) cards.appendChild(card(d, m, summary));
}

function card(d: DriverModel, m: SeasonModel, summary: Summary | null) {
  const c = document.createElement('div');
  c.className = 'card';
  c.style.setProperty('--c', d.color);
  const team = m.teamById.get(d.team)!;
  const mate = m.drivers.find((o) => o.id !== d.id && o.team === d.team);
  // Head-to-head: races both finished, who was ahead.
  let ahead = 0, behind = 0;
  if (mate) d.weekends.forEach((w, i) => {
    const o = mate.weekends[i];
    if (!w || !o || w.team !== o.team) return;
    const a = w.pos ?? 99, b = o.pos ?? 99;
    if (a === 99 && b === 99) return;
    a < b ? ahead++ : behind++;
  });
  c.innerHTML = `
    <button class="x" aria-label="Stop tracking">×</button>
    <div class="bignum">${esc(d.num ?? '')}</div>
    <h3><small>${esc(d.given)}</small>${esc(d.family)}</h3>
    <div class="meta">${esc(team.name)} · ${esc(d.nat)} · ${ordinal(d.rank)} in ${m.season}</div>
    <div class="row4">
      <div><b>${fmt(d.total)}</b><span>Points</span></div>
      <div><b>${d.wins}</b><span>Wins</span></div>
      <div><b>${d.podiums}</b><span>Podiums</span></div>
      <div><b>${d.dnfs}</b><span>DNF</span></div>
    </div>
    <div class="lbl"><span>Grid → finish, every race</span><span>avg ${d.avgGrid?.toFixed(1) ?? '–'} → ${d.avgFinish?.toFixed(1) ?? '–'}</span></div>
    <svg class="gf"></svg>
    ${mate ? `<div class="lbl"><span>vs ${esc(mate.family)}</span><span>race head-to-head</span></div>
      <div class="h2h"><div style="flex:${ahead || 0.01};background:${d.color}">${ahead}</div><div style="flex:${behind || 0.01}">${behind}</div></div>` : ''}
    ${summary?.drivers[d.id] ? `<div class="lbl"><span>Career · championship position</span><span>${summary.drivers[d.id].seasons.length} seasons</span></div><svg class="career"></svg>` : ''}
  `;
  c.querySelector('.x')!.addEventListener('click', () => toggleTrack(d.id));
  requestAnimationFrame(() => {
    gridFinish(c.querySelector('.gf')!, d, m);
    if (summary?.drivers[d.id]) career(c.querySelector('.career')!, d, m.season, summary);
  });
  return c;
}

/** Lollipops from grid slot to finishing position, per race. */
function gridFinish(svg: SVGSVGElement, d: DriverModel, m: SeasonModel) {
  const W = svg.clientWidth || 300, H = 90;
  const n = m.races.length;
  const field = d3.max(m.drivers, (x) => d3.max(x.weekends, (w) => Math.max(w?.grid ?? 0, w?.pos ?? 0)))! || 20;
  const x = d3.scaleBand(d3.range(n), [0, W]).padding(0.3);
  const y = d3.scaleLinear([1, field], [4, H - 4]);
  const s = d3.select(svg).attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  s.append('line').attr('x1', 0).attr('x2', W).attr('y1', y(3.5)).attr('y2', y(3.5)).attr('stroke', '#2f2f33').attr('stroke-dasharray', '2 3');
  s.append('line').attr('x1', 0).attr('x2', W).attr('y1', y(10.5)).attr('y2', y(10.5)).attr('stroke', '#2f2f33').attr('stroke-dasharray', '2 3');
  d.weekends.forEach((w, i) => {
    if (!w || w.text === '—') return;
    const cx = x(i)! + x.bandwidth() / 2;
    const g = s.append('g');
    const gy = y(w.grid || field), fy = w.pos ? y(w.pos) : H - 2;
    g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', gy).attr('y2', fy)
      .attr('stroke', w.pos ? (w.pos < (w.grid || 99) ? d.color : '#6a6a70') : '#4a4a50').attr('stroke-width', 2);
    g.append('circle').attr('cx', cx).attr('cy', gy).attr('r', 1.8).attr('fill', '#7a7a77');
    if (w.pos) g.append('circle').attr('cx', cx).attr('cy', fy).attr('r', w.pos === 1 ? 4 : 3).attr('fill', w.pos === 1 ? '#fff' : d.color);
    else g.append('text').attr('x', cx).attr('y', fy).attr('text-anchor', 'middle').attr('font-size', 9).attr('fill', '#e57373').text('×');
    g.append('rect').attr('x', x(i)!).attr('width', x.bandwidth()).attr('height', H).attr('fill', 'transparent')
      .on('pointermove', (e) => showTip(e, `<h5>R${i + 1} · ${esc(m.races[i].name)}</h5>
        <div class="r"><span>Grid</span><span>${w.grid || 'Pit lane'}</span></div>
        <div class="r"><span>Finish</span><span>${w.pos ? `P${w.pos}` : esc(w.status)}</span></div>`))
      .on('pointerleave', hideTip);
  });
}

/** Final championship position for every season of the driver's career. */
function career(svg: SVGSVGElement, d: DriverModel, current: number, summary: Summary) {
  const rows = summary.drivers[d.id].seasons;
  const W = svg.clientWidth || 300, H = 64;
  const years = d3.range(rows[0][0], rows[rows.length - 1][0] + 1);
  const x = d3.scaleBand(years, [0, W]).padding(0.15);
  const worst = Math.max(10, d3.max(rows, (r) => r[1])!);
  const h = d3.scaleLinear([worst + 1, 1], [3, H - 14]);
  const s = d3.select(svg).attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  for (const r of rows) {
    const [yr, rank, pts, wins, team] = r;
    const bh = h(rank);
    s.append('rect').attr('x', x(yr)!).attr('y', H - 14 - bh).attr('width', x.bandwidth()).attr('height', bh).attr('rx', 1.5)
      .attr('fill', rank === 1 ? '#fff' : teamColor(team, yr)).attr('opacity', yr === current ? 1 : 0.6)
      .attr('stroke', yr === current ? '#fff' : 'none')
      .on('pointermove', (e) => showTip(e, `<h5>${yr} · ${ordinal(rank)}</h5><div class="r"><span>Points</span><span>${fmt(pts)}</span></div><div class="r"><span>Wins</span><span>${wins}</span></div><div class="sub">${esc(team)}</div>`))
      .on('pointerleave', hideTip);
  }
  const ends = [years[0], years[years.length - 1]];
  s.selectAll('text.yr').data(ends).join('text').attr('font-size', 9).attr('fill', '#7a7a77').attr('font-family', 'JetBrains Mono')
    .attr('x', (yy, i) => (i ? W : 0)).attr('text-anchor', (_, i) => (i ? 'end' : 'start')).attr('y', H - 2).text((yy) => yy);
  const titles = rows.filter((r) => r[1] === 1).length;
  if (titles) s.append('text').attr('x', W / 2).attr('y', H - 2).attr('text-anchor', 'middle').attr('font-size', 9).attr('fill', '#f2c14e').text(`${titles}× champion`);
}
