// Downloads F1 season data from the Jolpica (Ergast-compatible) API and writes
// compact JSON files to public/data. Run: node scripts/fetch-data.mjs [from] [to]
import { writeFile, mkdir } from 'node:fs/promises';

const BASE = 'https://api.jolpi.ca/ergast/f1';
const OUT = new URL('../public/data/', import.meta.url);
const from = Number(process.argv[2] ?? 2000);
const to = Number(process.argv[3] ?? new Date().getFullYear());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    await sleep(350);
    const res = await fetch(url, { headers: { 'User-Agent': 'f1-viz-data-fetch' } });
    if (res.ok) return res.json();
    if (res.status === 429) { await sleep(4000 * (i + 1)); continue; }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`Gave up on ${url}`);
}

async function paged(path, key) {
  const races = new Map();
  let offset = 0, total = Infinity;
  while (offset < total) {
    const j = await get(`${BASE}/${path}.json?limit=100&offset=${offset}`);
    total = Number(j.MRData.total);
    for (const r of j.MRData.RaceTable.Races) {
      const prev = races.get(r.round);
      if (prev) prev[key].push(...(r[key] ?? []));
      else races.set(r.round, { ...r, [key]: [...(r[key] ?? [])] });
    }
    offset += 100;
  }
  return [...races.values()];
}

const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));

async function season(year) {
  const results = await paged(`${year}/results`, 'Results');
  if (!results.length) return null;
  let sprints = [];
  if (year >= 2021) sprints = await paged(`${year}/sprint`, 'SprintResults');
  const schedule = (await get(`${BASE}/${year}.json?limit=100`)).MRData.RaceTable.Races;

  const drivers = {}, constructors = {};
  const row = (round, r) => {
    drivers[r.Driver.driverId] ??= {
      code: r.Driver.code ?? r.Driver.familyName.slice(0, 3).toUpperCase(),
      given: r.Driver.givenName, family: r.Driver.familyName,
      nat: r.Driver.nationality, num: r.Driver.permanentNumber ?? r.number,
    };
    constructors[r.Constructor.constructorId] ??= { name: r.Constructor.name, nat: r.Constructor.nationality };
    const finished = /^\d+$/.test(r.positionText);
    return [Number(round), r.Driver.driverId, r.Constructor.constructorId,
      finished ? Number(r.position) : null, r.positionText, num(r.points) ?? 0,
      num(r.grid), r.status, num(r.laps), r.FastestLap?.rank === '1' ? 1 : 0];
  };

  const races = schedule.map((s) => {
    const done = results.find((r) => r.round === s.round);
    return {
      round: Number(s.round), name: s.raceName.replace(' Grand Prix', ' GP'),
      circuit: s.Circuit.circuitName, circuitId: s.Circuit.circuitId,
      locality: s.Circuit.Location.locality, country: s.Circuit.Location.country,
      lat: Number(s.Circuit.Location.lat), lng: Number(s.Circuit.Location.long),
      date: s.date, sprint: !!s.Sprint || sprints.some((x) => x.round === s.round),
      done: !!done,
    };
  });

  return {
    season: year, races, drivers, constructors,
    results: results.flatMap((r) => r.Results.map((x) => row(r.round, x))),
    sprints: sprints.flatMap((r) => r.SprintResults.map((x) => row(r.round, x))),
  };
}

await mkdir(OUT, { recursive: true });
const index = [];
for (let y = from; y <= to; y++) {
  try {
    const s = await season(y);
    if (!s) { console.log(y, 'no data'); continue; }
    await writeFile(new URL(`${y}.json`, OUT), JSON.stringify(s));
    index.push({ season: y, races: s.races.length, done: s.races.filter((r) => r.done).length });
    console.log(y, s.races.length, 'races', s.results.length, 'results');
  } catch (e) { console.error(y, e.message); }
}
// merge with existing index so partial runs don't drop seasons
let existing = [];
try { existing = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('index.json', OUT), 'utf8')); } catch {}
const merged = new Map(existing.map((e) => [e.season, e]));
for (const e of index) merged.set(e.season, e);
await writeFile(new URL('index.json', OUT), JSON.stringify([...merged.values()].sort((a, b) => a.season - b.season)));
console.log('done');
