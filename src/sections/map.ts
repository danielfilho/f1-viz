import * as d3 from 'd3';
import { feature } from 'topojson-client';
import land110 from 'world-atlas/land-110m.json';
import type { SeasonModel } from '../data';
import { esc, hideTip, showTip } from '../state';

const W = 1320, H = 600;
const projection = d3.geoNaturalEarth1().scale(245).translate([W / 2 - 20, H / 2 + 40]);
let dotsCache: [number, number][] | null = null;

/** Land as a lattice of dots, sampled once. */
function landDots(): [number, number][] {
  if (dotsCache) return dotsCache;
  const land = feature(land110 as any, (land110 as any).objects.land) as any;
  const step = 1.6;
  const out: [number, number][] = [];
  for (let lat = -56; lat <= 76; lat += step) {
    // Keep the dot spacing roughly even on screen.
    const lstep = step / Math.max(0.35, Math.cos((lat * Math.PI) / 180)) * 0.9;
    for (let lng = -180; lng < 180; lng += lstep) {
      if (d3.geoContains(land, [lng, lat])) {
        const p = projection([lng, lat]);
        if (p) out.push(p as [number, number]);
      }
    }
  }
  return (dotsCache = out);
}

export function renderMap(el: HTMLElement, strip: HTMLElement, m: SeasonModel) {
  el.innerHTML = '';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
  const dots = landDots();
  svg.append('g').selectAll('circle').data(dots).join('circle')
    .attr('class', 'dot-land').attr('cx', (d) => d[0]).attr('cy', (d) => d[1]).attr('r', 1.7);

  const cal = m.calendar;
  const raceIdx = new Map(m.races.map((r, i) => [r.round, i]));
  const winnerOf = (round: number) => {
    const i = raceIdx.get(round);
    return i == null ? null : m.byId.get(m.winners[i] ?? '') ?? null;
  };

  // Route between consecutive rounds as great-circle arcs.
  const path = d3.geoPath(projection);
  const route = svg.append('path').attr('class', 'route')
    .attr('d', path({ type: 'LineString', coordinates: cal.map((r) => [r.lng, r.lat]) } as any));
  const len = (route.node() as SVGPathElement).getTotalLength();
  route.attr('stroke-dasharray', `${len} ${len}`).attr('stroke-dashoffset', len)
    .transition().duration(2400).ease(d3.easeCubicInOut).attr('stroke-dashoffset', 0)
    .on('end', function () { d3.select(this).attr('stroke-dasharray', '2 3'); });

  // Spread races that share a venue (double-headers) around their point.
  const seen = new Map<string, number>();
  const g = svg.append('g').selectAll('g').data(cal).join('g').attr('class', 'race-dot')
    .attr('transform', (r) => {
      const [x, y] = projection([r.lng, r.lat])!;
      const k = seen.get(r.circuitId) ?? 0;
      seen.set(r.circuitId, k + 1);
      return `translate(${x + k * 9},${y - k * 9})`;
    });
  g.append('circle').attr('class', 'halo')
    .attr('r', 11).attr('stroke', (r) => winnerOf(r.round)?.color ?? '#7a7a77');
  g.append('circle').attr('class', 'core').attr('r', 0)
    .attr('fill', (r) => winnerOf(r.round)?.color ?? '#3a3a3f')
    .transition().delay((_, i) => 200 + i * (2200 / cal.length)).duration(400).ease(d3.easeBackOut)
    .attr('r', (r) => (r.done ? 6 : 4));
  g.append('text').attr('x', 10).attr('y', -9).text((r) => r.round);

  const tip = (e: PointerEvent, r: (typeof cal)[number]) => {
    const i = raceIdx.get(r.round);
    const pod = i == null ? [] : m.podiums[i].map((id) => m.byId.get(id)!);
    const pole = i == null ? null : m.byId.get(m.poles[i] ?? '');
    showTip(e, `<h5>R${r.round} · ${esc(r.name)}</h5><div class="sub">${esc(r.circuit)} · ${esc(r.locality)}, ${esc(r.country)} · ${r.date}${r.sprint ? ' · Sprint' : ''}</div>
      ${pod.length ? pod.map((d, k) => `<div class="r"><span><i style="background:${d.color}"></i>P${k + 1} ${esc(d.name)}</span></div>`).join('') : '<div class="sub">Not raced yet</div>'}
      ${pole ? `<div class="sub" style="margin-top:6px">Pole: ${esc(pole.name)}</div>` : ''}`);
  };
  g.on('pointermove', (e, r) => tip(e, r)).on('pointerleave', hideTip);

  // Strip of rounds under the map.
  strip.innerHTML = '';
  for (const r of cal) {
    const w = winnerOf(r.round);
    const b = document.createElement('button');
    b.className = 'rs-cell' + (r.sprint ? ' sprint' : '') + (r.done ? '' : ' future');
    b.style.setProperty('--c', w?.color ?? '#3a3a3f');
    if (w) b.dataset.d = w.id;
    b.innerHTML = `<span class="r">R${r.round}</span><span class="w">${w ? esc(w.code) : esc(r.country.slice(0, 3).toUpperCase())}</span>`;
    b.addEventListener('pointermove', (e) => tip(e, r));
    b.addEventListener('pointerleave', hideTip);
    strip.appendChild(b);
  }
}
