// Builds public/data/summary.json (champions per season + career rows per driver)
// from the per-season files written by fetch-data.mjs. Run: bun scripts/build-summary.mjs
import { readFile, writeFile } from 'node:fs/promises';

const DIR = new URL('../public/data/', import.meta.url);
const index = JSON.parse(await readFile(new URL('index.json', DIR), 'utf8'));
const seasons = [];
const drivers = {};

for (const { season } of index) {
  const s = JSON.parse(await readFile(new URL(`${season}.json`, DIR), 'utf8'));
  const pts = new Map(), counts = new Map(), team = new Map(), teamPts = new Map(), wins = new Map();
  for (const r of [...s.results, ...s.sprints]) {
    const isRace = s.results.includes(r);
    pts.set(r[1], (pts.get(r[1]) ?? 0) + r[5]);
    teamPts.set(r[2], (teamPts.get(r[2]) ?? 0) + r[5]);
    if (!isRace) continue;
    const t = team.get(r[1]) ?? new Map();
    t.set(r[2], (t.get(r[2]) ?? 0) + 1);
    team.set(r[1], t);
    if (r[3]) {
      const c = counts.get(r[1]) ?? [];
      c[r[3] - 1] = (c[r[3] - 1] ?? 0) + 1;
      counts.set(r[1], c);
      if (r[3] === 1) wins.set(r[1], (wins.get(r[1]) ?? 0) + 1);
    }
  }
  const order = [...pts.keys()].sort((a, b) => {
    if (pts.get(b) !== pts.get(a)) return pts.get(b) - pts.get(a);
    const ca = counts.get(a) ?? [], cb = counts.get(b) ?? [];
    for (let i = 0; i < 30; i++) if ((cb[i] ?? 0) !== (ca[i] ?? 0)) return (cb[i] ?? 0) - (ca[i] ?? 0);
    return 0;
  });
  const mainTeam = (d) => [...team.get(d).entries()].sort((a, b) => b[1] - a[1])[0][0];
  order.forEach((d, i) => {
    const info = s.drivers[d];
    drivers[d] ??= { name: `${info.given} ${info.family}`, code: info.code, seasons: [] };
    drivers[d].seasons.push([season, i + 1, pts.get(d), wins.get(d) ?? 0, mainTeam(d)]);
  });
  const champ = order[0];
  // Constructors' championship started in 1958; Ergast points include the 2007 McLaren exclusion only partially.
  const cteam = [...teamPts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  seasons.push({
    season, champ, team: mainTeam(champ), pts: pts.get(champ), margin: pts.get(champ) - (pts.get(order[1]) ?? 0),
    wins: wins.get(champ) ?? 0, races: s.races.filter((r) => r.done).length, cteam,
    complete: s.races.every((r) => r.done),
  });
}
await writeFile(new URL('summary.json', DIR), JSON.stringify({ seasons, drivers }));
console.log('summary:', seasons.length, 'seasons,', Object.keys(drivers).length, 'drivers');
