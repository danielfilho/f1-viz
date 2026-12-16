import * as d3 from 'd3';
import type { DriverModel, SeasonModel } from '../data';
import { esc, hideTip, ordinal, showTip, state } from '../state';

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Label y-positions pushed apart so end labels never overlap. */
function dodge(ys: { y: number }[], gap: number, min: number, max: number) {
  const s = [...ys].sort((a, b) => a.y - b.y);
  for (let it = 0; it < 30; it++) {
    for (let i = 1; i < s.length; i++) if (s[i].y - s[i - 1].y < gap) {
      const mid = (s[i].y + s[i - 1].y) / 2;
      s[i - 1].y = mid - gap / 2; s[i].y = mid + gap / 2;
    }
    s.forEach((d) => (d.y = Math.max(min, Math.min(max, d.y))));
  }
}

export function renderCurves(el: HTMLElement, m: SeasonModel, mode: 'points' | 'gap') {
  el.innerHTML = '';
  const W = 1320, H = 560, M = { t: 20, r: 170, b: 50, l: 44 };
  const n = m.races.length;
  // Everyone in the top ten plus anyone tracked.
  const shown = m.drivers.filter((d, i) => i < 10 || state.tracked.includes(d.id));
  const leaderCum = d3.range(n).map((i) => d3.max(m.drivers, (d) => d.cum[i])!);
  const val = (d: DriverModel, i: number) => (mode === 'points' ? d.cum[i] : d.cum[i] - leaderCum[i]);
  const x = d3.scaleLinear([0, n - 1], [M.l, W - M.r]);
  const ext = mode === 'points' ? [0, d3.max(shown, (d) => d.total)! * 1.04] : [d3.min(shown, (d) => d3.min(d3.range(n), (i) => val(d, i)))!, 0];
  const y = d3.scaleLinear(ext as [number, number], [H - M.b, M.t]).nice();

  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').classed('hl', true);
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${M.l - 8},0)`)
    .call(d3.axisLeft(y).ticks(6).tickSize(-(W - M.r - M.l + 8)))
    .call((g) => g.selectAll('.tick line').attr('class', 'grid-line'));
  svg.append('g').selectAll('text').data(m.races).join('text').attr('class', 'race-tick')
    .attr('x', (_, i) => x(i)).attr('y', H - M.b + 22).attr('text-anchor', 'middle')
    .text((r) => r.country.slice(0, 3).toUpperCase());
  svg.append('g').selectAll('text').data(m.races).join('text').attr('class', 'race-tick')
    .attr('x', (_, i) => x(i)).attr('y', H - M.b + 36).attr('text-anchor', 'middle').attr('opacity', .5)
    .text((r) => r.round);

  const line = d3.line<number>().x((_, i) => x(i)).y((v) => y(v)).curve(d3.curveMonotoneX);
  const lines = svg.append('g').selectAll('path').data([...shown].reverse()).join('path')
    .attr('class', 'line').attr('data-d', (d) => d.id)
    .attr('stroke', (d) => d.color).attr('stroke-dasharray', (d) => (d.dashed ? '5 3' : null))
    .attr('d', (d) => line(d3.range(n).map((i) => val(d, i))));
  // Draw-on animation.
  lines.each(function () {
    const p = this as SVGPathElement, L = p.getTotalLength();
    d3.select(p).attr('stroke-dasharray', `${L} ${L}`).attr('stroke-dashoffset', L)
      .transition().duration(1600).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0)
      .on('end', function (d: any) { d3.select(this).attr('stroke-dasharray', d.dashed ? '5 3' : null); });
  });

  // End labels, dodged.
  const labels = shown.map((d) => ({ d, y: y(val(d, n - 1)) }));
  dodge(labels, 15, M.t, H - M.b);
  const lab = svg.append('g').selectAll('g').data(labels).join('g').attr('class', 'end-label').attr('data-d', (l) => l.d.id).attr('data-tip', (l) => l.d.name)
    .attr('transform', (l) => `translate(${x(n - 1) + 10},${l.y})`);
  lab.append('circle').attr('r', 3).attr('cx', -10).attr('cy', (l) => y(val(l.d, n - 1)) - l.y).attr('fill', (l) => l.d.color);
  lab.append('text').attr('dy', '0.35em').attr('fill', (l) => l.d.color)
    .html((l) => `${esc(l.d.code)} <tspan class="pts" dx="4">${fmt(mode === 'points' ? l.d.total : val(l.d, n - 1))}</tspan>`);

  // Hover rule with a standings tooltip.
  const rule = svg.append('line').attr('class', 'hover-rule').attr('y1', M.t).attr('y2', H - M.b).attr('opacity', 0);
  svg.append('rect').attr('x', M.l).attr('y', M.t).attr('width', W - M.l - M.r).attr('height', H - M.t - M.b)
    .attr('fill', 'transparent')
    .on('pointermove', (e) => {
      const [px] = d3.pointer(e);
      const i = Math.max(0, Math.min(n - 1, Math.round(x.invert(px))));
      rule.attr('x1', x(i)).attr('x2', x(i)).attr('opacity', 1);
      const top = [...m.drivers].sort((a, b) => a.standing[i] - b.standing[i]).slice(0, 8);
      showTip(e, `<h5>After R${i + 1} · ${esc(m.races[i].name)}</h5>` + top.map((d) =>
        `<div class="r"><span><i style="background:${d.color}"></i>${d.standing[i]}. ${esc(d.code)}</span><span>${fmt(d.cum[i])}</span></div>`).join(''));
    })
    .on('pointerleave', () => { rule.attr('opacity', 0); hideTip(); })
    .lower();
}

export function renderBump(el: HTMLElement, m: SeasonModel) {
  el.innerHTML = '';
  const n = m.races.length;
  const top = m.drivers.filter((d, i) => i < 10 || state.tracked.includes(d.id));
  const maxRank = Math.min(m.drivers.length, Math.max(14, d3.max(top, (d) => d3.max(d.standing))!));
  const W = 1320, rowH = 30, M = { t: 24, r: 180, b: 20, l: 150 };
  const H = M.t + M.b + rowH * (maxRank - 1);
  const x = d3.scalePoint<number>(d3.range(n), [M.l, W - M.r]);
  const y = d3.scaleLinear([1, maxRank], [M.t, H - M.b]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').classed('hl', true);

  svg.append('g').selectAll('line').data(d3.range(1, maxRank + 1)).join('line').attr('class', 'grid-line')
    .attr('x1', M.l).attr('x2', W - M.r).attr('y1', y).attr('y2', y);
  svg.append('g').selectAll('text').data(d3.range(1, maxRank + 1)).join('text').attr('class', 'race-tick')
    .attr('x', M.l - 130).attr('y', y).attr('dy', '.35em').text((d) => `P${d}`);
  svg.append('g').selectAll('text').data(m.races).join('text').attr('class', 'race-tick')
    .attr('x', (_, i) => x(i)!).attr('y', 8).attr('text-anchor', 'middle').text((r) => r.round);

  const clamp = (v: number) => Math.min(v, maxRank);
  const line = d3.line<number>().x((_, i) => x(i)!).y((v) => y(clamp(v))).curve(d3.curveBumpX);
  const g = svg.append('g').selectAll('g').data([...top].reverse()).join('g').attr('data-d', (d) => d.id).style('cursor', 'pointer');
  g.append('path').attr('class', 'line').attr('d', (d) => line(d.standing)).attr('stroke', (d) => d.color)
    .attr('stroke-width', 3).attr('stroke-dasharray', (d) => (d.dashed ? '6 3' : null)).attr('opacity', 0.95);
  g.selectAll('circle').data((d) => d.standing.map((s, i) => ({ d, s, i }))).join('circle')
    .attr('cx', (p) => x(p.i)!).attr('cy', (p) => y(clamp(p.s))).attr('r', (p) => (p.d.weekends[p.i]?.pos === 1 ? 5.5 : 3))
    .attr('fill', (p) => (p.d.weekends[p.i]?.pos === 1 ? '#fff' : p.d.color)).attr('stroke', '#0a0a0b').attr('stroke-width', 1.5)
    .on('pointermove', (e, p) => {
      const w = p.d.weekends[p.i];
      showTip(e, `<h5>${esc(p.d.name)}</h5><div class="sub">R${p.i + 1} · ${esc(m.races[p.i].name)}</div>
        <div class="r"><span>Race result</span><span>${w ? (w.pos ? `P${w.pos}` : w.status) : 'DNS'}</span></div>
        <div class="r"><span>Championship</span><span>${ordinal(p.s)}</span></div>
        <div class="r"><span>Points</span><span>${fmt(p.d.cum[p.i])}</span></div>`);
    })
    .on('pointerleave', hideTip);
  // Names at both ends.
  g.append('text').attr('x', W - M.r + 14).attr('y', (d) => y(clamp(d.standing[n - 1]))).attr('dy', '.35em')
    .attr('font-size', 12).attr('font-weight', 700).attr('fill', (d) => d.color).text((d) => `${d.family.toUpperCase()}`);
  g.append('text').attr('x', M.l - 14).attr('y', (d) => y(clamp(d.standing[0]))).attr('dy', '.35em').attr('text-anchor', 'end')
    .attr('font-size', 11).attr('fill', (d) => d.color).attr('data-tip', (d) => d.name).text((d) => d.code);
}
