import './style.css';
// d3-transition patches selection.prototype as a side effect; production tree-shaking drops it
// unless it is imported explicitly.
import 'd3-transition';
import { buildModel, loadIndex, loadSeason, loadSummary, type SeasonModel, type Summary } from './data';
import { bindDrivers, onChange, setTracked, state } from './state';
import { renderHero, renderTimeline } from './sections/hero';
import { renderMap } from './sections/map';
import { renderBump, renderCurves } from './sections/lines';
import { renderMatrix, renderStrips, renderTeams } from './sections/tables';
import { renderTracker } from './sections/tracker';
import { mountReplay } from './sections/replay';

const q = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

let years: number[] = [];
let summary: Summary | null = null;
let model: SeasonModel | null = null;
let curveMode: 'points' | 'gap' = 'points';
let replay: ReturnType<typeof mountReplay> | null = null;

const bootEl = q('.boot');
const bootMsg = (t: string) => (q('.boot-msg').textContent = t);

async function start() {
  bootEl.classList.remove('failed');
  bootMsg('Loading season data…');
  try {
    await boot();
    bootEl.classList.add('done');
    setTimeout(() => bootEl.remove(), 600);
  } catch (e) {
    console.error(e);
    bootEl.classList.add('failed');
    bootMsg(`Couldn't load the data. ${e instanceof Error ? e.message : ''}`);
  }
}
q('.boot-retry').addEventListener('click', start);

async function boot() {
  const [index, sum] = await Promise.all([loadIndex(), loadSummary().catch(() => null)]);
  bootMsg(`${index.length} seasons found · loading ${index[index.length - 1]?.season ?? ''}…`);
  summary = sum;
  years = index.map((s) => s.season);
  const fromHash = Number(location.hash.match(/^#(\d{4})/)?.[1]);
  const fromUrl = new URLSearchParams(location.search).get('track');
  if (fromUrl) setTracked(fromUrl.split(','));
  // Default to the last finished season.
  const lastComplete = [...index].reverse().find((s) => s.done === s.races)?.season ?? years[years.length - 1];
  const first = years.includes(fromHash) ? fromHash : lastComplete;
  bootMsg(`${index.length} seasons found · loading ${first}…`);
  if (!(await show(first, true))) throw new Error(`Season ${first} failed to load.`);

  bindDrivers(document.querySelector('main')!);
  q('.sw-prev').addEventListener('click', () => step(-1));
  bindYearInput();
  q('.sw-next').addEventListener('click', () => step(1));
  addEventListener('keydown', (e) => {
    // Season arrows stay out of inputs and the replay, where a stray ←/→ would swap the season mid-playback.
    if ((e.target as Element).closest('input, #replay')) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-for="curves"] button').forEach((b) =>
    b.addEventListener('click', () => {
      curveMode = b.dataset.mode as typeof curveMode;
      document.querySelectorAll('[data-for="curves"] button').forEach((x) => x.classList.toggle('on', x === b));
      if (model) renderCurves(q('.curves'), model, curveMode);
    }));

  // Tracking changes re-render the views that depend on which drivers are shown.
  let lastTracked = '';
  onChange(() => {
    const key = state.tracked.join();
    if (key === lastTracked || !model) return;
    lastTracked = key;
    renderTracker(q('.tracker'), model, summary);
    renderCurves(q('.curves'), model, curveMode);
    renderBump(q('.bump'), model);
    const url = new URL(location.href);
    if (state.tracked.length) url.searchParams.set('track', key); else url.searchParams.delete('track');
    history.replaceState(null, '', url);
  });
  reveal();
}

const yearInput = () => q<HTMLInputElement>('.sw-year');

/** The header year is an input: type a season and press Enter (↑/↓ step, Esc cancels). */
function bindYearInput() {
  const input = yearInput();
  q('#sw-years').innerHTML = years.map((y) => `<option value="${y}"></option>`).join('');
  const current = () => String(requested || model?.season || '');
  const commit = () => {
    const y = Number(input.value.trim());
    if (years.includes(y)) {
      input.classList.remove('invalid');
      if (y !== requested) show(y);
      return true;
    }
    input.classList.remove('invalid');
    void input.offsetWidth; // restart the shake animation
    input.classList.add('invalid');
    input.title = `Seasons ${years[0]}–${years[years.length - 1]}`;
    return false;
  };
  input.addEventListener('focus', () => input.select());
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 4);
    input.classList.remove('invalid');
    // Jump as soon as four digits make a valid season.
    if (input.value.length === 4 && years.includes(Number(input.value))) commit();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { if (commit()) input.blur(); }
    else if (e.key === 'Escape') { input.value = current(); input.classList.remove('invalid'); input.blur(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); requestAnimationFrame(() => input.select()); }
  });
  input.addEventListener('blur', () => { input.value = current(); input.classList.remove('invalid'); });
}

let requested = 0;
function step(dir: number) {
  // Step from the season last asked for, so rapid clicks keep moving while one is still loading.
  const i = years.indexOf(requested || model?.season || 0) + dir;
  if (i >= 0 && i < years.length) show(years[i]);
}

let loadToken = 0;

/** Fetch and render a season. Returns false if loading failed. Only the latest request renders. */
async function show(year: number, initial = false): Promise<boolean> {
  const token = ++loadToken;
  requested = year;
  yearInput().value = String(year);
  q('.load-error')?.remove();
  // Only show the loading state if the fetch is not instant (cached seasons are).
  const slow = setTimeout(() => document.body.classList.add('is-loading'), 120);
  let raw;
  try {
    raw = await loadSeason(year);
  } catch (e) {
    if (token !== loadToken) return false;
    console.error(e);
    if (!initial) loadError(year, model?.season);
    return false;
  } finally {
    clearTimeout(slow);
    if (token === loadToken) document.body.classList.remove('is-loading');
  }
  if (token !== loadToken) return false;
  model = buildModel(raw);
  const m = model;
  document.title = `${year} · Formula 1 Atlas`;
  history.replaceState(null, '', `${location.search}#${year}`);
  if (summary) renderTimeline(q('.timeline'), summary, year, (y) => { show(y); scrollTo({ top: 0, behavior: 'smooth' }); });

  renderHero(q('#hero'), m);
  renderMap(q('.map'), q('.race-strip'), m);
  renderCurves(q('.curves'), m, curveMode);
  renderStrips(q('.strips'), m);
  renderBump(q('.bump'), m);
  renderMatrix(q('.matrix'), m);
  renderTeams(q('.teams'), m);
  renderTracker(q('.tracker'), m, summary);
  replay?.destroy();
  replay = mountReplay(q('.replay'), q('.race-tables'), m);
  return true;
}

function loadError(year: number, fallback?: number) {
  if (fallback) { yearInput().value = String(fallback); requested = fallback; }
  const box = document.createElement('div');
  box.className = 'load-error';
  box.setAttribute('role', 'alert');
  box.innerHTML = `<span>Couldn't load the ${year} season.</span><button type="button" class="retry">Retry</button><button type="button" class="x" aria-label="Dismiss">×</button>`;
  box.querySelector('.retry')!.addEventListener('click', () => show(year));
  box.querySelector('.x')!.addEventListener('click', () => box.remove());
  document.body.appendChild(box);
}

function reveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.08 });
  document.querySelectorAll('.chapter').forEach((s) => { s.classList.add('reveal'); io.observe(s); });
}

start();
