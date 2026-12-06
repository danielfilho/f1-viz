import * as d3 from 'd3';
import type { SeasonModel, Summary } from '../data';
import { teamColor } from '../teams';
import { esc, ordinal } from '../state';

export function renderHero(el: HTMLElement, m: SeasonModel) {
  const champ = m.drivers[0];
  const second = m.drivers[1];
  const team = m.teamById.get(champ.team)!;
  const margin = champ.total - (second?.total ?? 0);
  const distinctWinners = new Set(m.winners.filter(Boolean)).size;
  const done = m.races.length, total = m.calendar.length;
  const status = m.complete ? 'World Champion' : `Championship leader · after ${done} of ${total}`;
  const clinch = m.clinchedAt != null && m.clinchedAt < total - 1
    ? `sealed it in <strong>${esc(m.races[m.clinchedAt].name)}</strong>, round ${m.clinchedAt + 1} of ${total}`
    : m.complete ? `took it down to the <strong>last race</strong>` : `has the edge with ${total - done} rounds to go`;
  const fmt = (v: number) => (Number.isInteger(v) ? v : v.toFixed(1));

  el.innerHTML = `
    <div class="year">${m.season}</div>
    <div>
      <div class="eyebrow"><b>●</b> ${m.season} · ${status}${m.complete ? '' : '<span class="pending-badge">IN PROGRESS</span>'}</div>
      <h1><span class="given">${esc(champ.given)}</span>${esc(champ.family)}</h1>
      <div class="team-line"><i style="background:${team.color}"></i>${esc(team.name)} · ${esc(champ.nat)}</div>
      <p class="lede">${esc(champ.family)} won ${champ.wins} of ${done} Grands Prix and ${clinch},
        finishing <strong>${fmt(margin)} point${margin === 1 ? '' : 's'}</strong> clear of ${second ? esc(second.name) : 'the field'}.
        ${distinctWinners} different drivers won a race; ${m.leadChanges ? `the lead changed hands ${m.leadChanges} time${m.leadChanges === 1 ? '' : 's'}` : `${esc(champ.family)} led from the first round to the last`}.</p>
    </div>
    <div class="stats">
      ${stat(fmt(champ.total), 'Points')}
      ${stat(champ.wins, 'Wins', `/${done}`)}
      ${stat(champ.podiums, 'Podiums')}
      ${stat(champ.poles, 'Poles')}
      ${stat(`+${fmt(margin)}`, 'Margin')}
      ${stat(m.teams[0] ? `<span style="color:${m.teams[0].color}">${esc(short(m.teams[0].name))}</span>` : '—', 'Constructors')}
    </div>
    <svg class="hero-spark"></svg>
  `;
  spark(el.querySelector('.hero-spark')!, m);
}

const short = (n: string) => n.replace(/ F1 Team| Racing| Team$/g, '').split(' ').slice(0, 2).join(' ');
const stat = (v: string | number, k: string, small = '') =>
  `<div class="stat"><div class="v">${v}${small ? `<small>${small}</small>` : ''}</div><div class="k">${k}</div></div>`;

/** Gap between the champion and the runner-up after each round, as a filled ribbon. */
function spark(svg: SVGSVGElement, m: SeasonModel) {
  const w = svg.clientWidth || 1200, h = 70;
  const [a, b] = m.drivers;
  if (!b) return;
  const gap = a.cum.map((v, i) => v - b.cum[i]);
  const x = d3.scaleLinear([0, gap.length - 1], [0, w]);
  const ext = d3.max(gap, Math.abs) || 1;
  const y = d3.scaleLinear([-ext, ext], [h, 0]);
  const s = d3.select(svg).attr('viewBox', `0 0 ${w} ${h}`);
  s.append('line').attr('x1', 0).attr('x2', w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#2f2f33');
  const area = d3.area<number>().x((_, i) => x(i)).y0(y(0)).y1((d) => y(d)).curve(d3.curveMonotoneX);
  const clipA = `ca${m.season}`, clipB = `cb${m.season}`;
  s.append('clipPath').attr('id', clipA).append('rect').attr('width', w).attr('height', y(0));
  s.append('clipPath').attr('id', clipB).append('rect').attr('y', y(0)).attr('width', w).attr('height', h - y(0));
  s.append('path').attr('d', area(gap)).attr('fill', a.color).attr('opacity', .8).attr('clip-path', `url(#${clipA})`);
  s.append('path').attr('d', area(gap)).attr('fill', b.color).attr('opacity', .8).attr('clip-path', `url(#${clipB})`);
  s.append('text').attr('x', 0).attr('y', 10).attr('font-size', 10).attr('fill', '#7a7a77')
    .text(`${a.code} ahead ▲   ▼ ${b.code} ahead — gap after each round`);
}

export function renderTimeline(el: HTMLElement, summary: Summary, current: number, pick: (y: number) => void) {
  el.innerHTML = '';
  for (const s of summary.seasons) {
    const color = teamColor(s.team, s.season);
    const share = s.races ? s.wins / s.races : 0;
    const b = document.createElement('button');
    b.className = 'tl-col' + (s.season === current ? ' on' : '');
    b.style.color = color;
    const code = summary.drivers[s.champ]?.code ?? '';
    b.innerHTML = `<div class="tl-bar" style="height:calc((100% - 36px) * ${(12 + share * 88) / 100});background:${color}"></div><span class="tl-code">${esc(code)}</span><span class="tl-y">${s.season}</span>`;
    b.title = `${s.season} · ${summary.drivers[s.champ]?.name} · ${s.wins}/${s.races} wins${s.complete ? '' : ' (in progress)'}`;
    b.addEventListener('click', () => pick(s.season));
    el.appendChild(b);
  }
}

export { ordinal };
