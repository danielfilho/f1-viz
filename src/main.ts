import './style.css';
import { buildModel, loadIndex, loadSeason, loadSummary, type SeasonModel, type Summary } from './data';
import { bindDrivers, onChange, setTracked, state } from './state';
import { renderHero, renderTimeline } from './sections/hero';
import { renderMap } from './sections/map';
import { renderBump, renderCurves } from './sections/lines';
import { renderMatrix, renderStrips, renderTeams } from './sections/tables';
import { renderTracker } from './sections/tracker';
import { mountSimulator } from './sections/simulator';

const q = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

let years: number[] = [];
let summary: Summary | null = null;
let model: SeasonModel | null = null;
let curveMode: 'points' | 'gap' = 'points';
let sim: ReturnType<typeof mountSimulator> | null = null;

async function boot() {
  const [index, sum] = await Promise.all([loadIndex(), loadSummary().catch(() => null)]);
  summary = sum;
  years = index.map((s) => s.season);
  const fromHash = Number(location.hash.match(/^#(\d{4})/)?.[1]);
  const fromUrl = new URLSearchParams(location.search).get('track');
  if (fromUrl) setTracked(fromUrl.split(','));
  // Default to the last finished season.
  const lastComplete = [...index].reverse().find((s) => s.done === s.races)?.season ?? years[years.length - 1];
  await show(years.includes(fromHash) ? fromHash : lastComplete);

  bindDrivers(document.querySelector('main')!);
  q('.sw-prev').addEventListener('click', () => step(-1));
  q('.sw-next').addEventListener('click', () => step(1));
  addEventListener('keydown', (e) => {
    if ((e.target as Element).closest('input')) return;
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
    sim?.refreshPace();
    const url = new URL(location.href);
    if (state.tracked.length) url.searchParams.set('track', key); else url.searchParams.delete('track');
    history.replaceState(null, '', url);
  });
  reveal();
}

function step(dir: number) {
  if (!model) return;
  const i = years.indexOf(model.season) + dir;
  if (i >= 0 && i < years.length) show(years[i]);
}

async function show(year: number) {
  model = buildModel(await loadSeason(year));
  const m = model;
  q('.sw-year').textContent = String(year);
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
  sim?.destroy();
  sim = mountSimulator(q('.sim'), m);
}

function reveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.08 });
  document.querySelectorAll('.chapter').forEach((s) => { s.classList.add('reveal'); io.observe(s); });
}

boot();
