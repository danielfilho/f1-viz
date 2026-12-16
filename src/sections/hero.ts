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
      ${stat(m.teams[0] ? `<span style="color:${m.teams[0].color}" title="${esc(m.teams[0].name)}">${esc(short(m.teams[0].name))}</span>` : '—', 'Constructors', '', true)}
    </div>
  `;
  fitStats(el.querySelector('.stats')!);
}

/** Shrinks each `.v.fit` value until it fits its cell, and again whenever the panel resizes. */
let fitObserver: ResizeObserver | undefined;
function fitStats(stats: HTMLElement) {
  const fit = () => {
    for (const v of stats.querySelectorAll<HTMLElement>('.v.fit')) {
      v.style.fontSize = v.style.lineHeight = '';
      const max = parseFloat(getComputedStyle(v).fontSize);
      // Fractional width of the text itself: scrollWidth rounds and can hide a sub-pixel overflow.
      const range = document.createRange();
      range.selectNodeContents(v);
      const text = range.getBoundingClientRect().width, room = v.clientWidth;
      if (text <= room) continue;
      // Keep the line box at full size so the label stays level with its neighbours.
      v.style.lineHeight = `${max}px`;
      v.style.fontSize = `${Math.max(14, Math.floor(max * room / text * 0.98))}px`;
    }
  };
  fitObserver?.disconnect();
  fitObserver = new ResizeObserver(fit);
  fitObserver.observe(stats);
  refit = fit;
}
// Web fonts change text widths without resizing the panel, so fit again whenever one finishes loading.
let refit = () => {};
document.fonts?.addEventListener('loadingdone', () => refit());

const short = (n: string) => n.replace(/ F1 Team| Racing| Team$/g, '').split(' ').slice(0, 2).join(' ');
const stat = (v: string | number, k: string, small = '', fit = false) =>
  `<div class="stat"><div class="v${fit ? ' fit' : ''}">${v}${small ? `<small>${small}</small>` : ''}</div><div class="k">${k}</div></div>`;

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
    b.dataset.tip = `${summary.drivers[s.champ]?.name ?? ''} · ${s.season} · ${s.wins}/${s.races} wins${s.complete ? '' : ' (in progress)'}`;
    b.addEventListener('click', () => pick(s.season));
    el.appendChild(b);
  }
}

export { ordinal };
