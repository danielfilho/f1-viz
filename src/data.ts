import { seasonPalette } from './teams';

export type Row = [
  round: number, driver: string, team: string, pos: number | null, posText: string,
  points: number, grid: number | null, status: string, laps: number | null, fastestLap: 0 | 1,
];

export interface RawRace {
  round: number; name: string; circuit: string; circuitId: string; locality: string;
  country: string; lat: number; lng: number; date: string; sprint: boolean; done: boolean;
}

export interface RawSeason {
  season: number;
  races: RawRace[];
  drivers: Record<string, { code: string; given: string; family: string; nat: string; num?: string }>;
  constructors: Record<string, { name: string; nat: string }>;
  results: Row[];
  sprints: Row[];
}

export interface IndexEntry { season: number; races: number; done: number }

/** One driver's weekend: grand prix result plus sprint points. */
export interface Weekend {
  pos: number | null; text: string; grid: number | null; status: string; team: string;
  racePts: number; sprintPts: number; pts: number; sprintPos: number | null; fl: boolean;
}

export interface DriverModel {
  id: string; code: string; given: string; family: string; name: string; nat: string; num?: string;
  team: string; teams: string[]; color: string; dashed: boolean;
  total: number; rank: number; wins: number; podiums: number; poles: number; dnfs: number;
  fastestLaps: number; starts: number; best: number | null; avgFinish: number | null; avgGrid: number | null;
  /** indexed by race index in `races` (completed races only) */
  weekends: (Weekend | null)[];
  cum: number[];
  standing: number[];
}

export interface TeamModel {
  id: string; name: string; color: string; total: number; rank: number; wins: number;
  perRace: number[]; cum: number[]; drivers: string[];
}

export interface SeasonModel {
  season: number;
  calendar: RawRace[];
  races: RawRace[];
  complete: boolean;
  drivers: DriverModel[];
  byId: Map<string, DriverModel>;
  teams: TeamModel[];
  teamById: Map<string, TeamModel>;
  winners: (string | null)[];
  podiums: string[][];
  poles: (string | null)[];
  pointsTable: number[];
  sprintTable: number[];
  clinchedAt: number | null;
  leadChanges: number;
  raw: RawSeason;
}

const cache = new Map<number, Promise<RawSeason>>();
async function getJSON<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status} ${r.statusText}`);
  return r.json();
}
export function loadSeason(year: number) {
  if (!cache.has(year)) {
    // A failed request is not cached, so Retry fetches again.
    const p = getJSON<RawSeason>(`data/${year}.json`).catch((e) => { cache.delete(year); throw e; });
    cache.set(year, p);
  }
  return cache.get(year)!;
}
export const loadIndex = () => getJSON<IndexEntry[]>('data/index.json');
export const loadSummary = () => getJSON<Summary>('data/summary.json');

export interface Summary {
  seasons: { season: number; champ: string; team: string; pts: number; margin: number; wins: number; races: number; cteam: string | null; complete: boolean }[];
  drivers: Record<string, { name: string; code: string; seasons: [season: number, rank: number, pts: number, wins: number, team: string][] }>;
}

/** Most common points value per finishing position, i.e. the season's scoring system. */
export function pointsSystem(rows: Row[]): number[] {
  const byPos = new Map<number, Map<number, number>>();
  for (const r of rows) {
    if (r[3] == null) continue;
    const pts = r[5];
    const m = byPos.get(r[3]) ?? new Map();
    m.set(pts, (m.get(pts) ?? 0) + 1);
    byPos.set(r[3], m);
  }
  const table: number[] = [];
  for (let p = 1; p <= 30; p++) {
    const m = byPos.get(p);
    if (!m) { table.push(0); continue; }
    // Prefer the mode; ignores fastest-lap bonuses and half-points races.
    table.push([...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]);
  }
  while (table.length && table[table.length - 1] === 0) table.pop();
  return table;
}

export function standingsOrder<T extends { pts: number; counts: number[] }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    for (let i = 0; i < Math.max(a.counts.length, b.counts.length); i++) {
      const d = (b.counts[i] ?? 0) - (a.counts[i] ?? 0);
      if (d) return d;
    }
    return 0;
  });
}

export function buildModel(raw: RawSeason): SeasonModel {
  const races = raw.races.filter((r) => r.done).sort((a, b) => a.round - b.round);
  const idx = new Map(races.map((r, i) => [r.round, i]));
  const n = races.length;
  const weekends = new Map<string, (Weekend | null)[]>();
  const teamRaces = new Map<string, Map<string, number>>();

  const slot = (d: string) => {
    if (!weekends.has(d)) weekends.set(d, Array(n).fill(null));
    return weekends.get(d)!;
  };
  for (const r of raw.results) {
    const i = idx.get(r[0]);
    if (i == null) continue;
    const w = slot(r[1]);
    // Some old races list a driver twice (shared drives); keep the better entry and add points.
    const prev = w[i];
    const entry: Weekend = {
      pos: r[3], text: r[4], grid: r[6], status: r[7], team: r[2], racePts: r[5],
      sprintPts: 0, pts: r[5], sprintPos: null, fl: !!r[9],
    };
    if (prev) {
      prev.racePts += r[5]; prev.pts += r[5];
      if (r[3] != null && (prev.pos == null || r[3] < prev.pos)) Object.assign(prev, { ...entry, racePts: prev.racePts, pts: prev.pts });
    } else w[i] = entry;
    const tm = teamRaces.get(r[1]) ?? new Map();
    tm.set(r[2], (tm.get(r[2]) ?? 0) + 1);
    teamRaces.set(r[1], tm);
  }
  for (const r of raw.sprints) {
    const i = idx.get(r[0]);
    if (i == null) continue;
    const w = slot(r[1]);
    w[i] ??= { pos: null, text: '—', grid: null, status: 'Sprint only', team: r[2], racePts: 0, sprintPts: 0, pts: 0, sprintPos: null, fl: false };
    w[i]!.sprintPts += r[5];
    w[i]!.pts += r[5];
    w[i]!.sprintPos = r[3];
  }

  const pointsTable = pointsSystem(raw.results);
  const sprintTable = pointsSystem(raw.sprints);

  // Cumulative points and standings after every round.
  const ids = [...weekends.keys()];
  const cum = new Map(ids.map((d) => [d, [] as number[]]));
  const standing = new Map(ids.map((d) => [d, [] as number[]]));
  const counts = new Map(ids.map((d) => [d, [] as number[]]));
  let leadChanges = 0;
  let leader: string | null = null;
  for (let i = 0; i < n; i++) {
    for (const d of ids) {
      const w = weekends.get(d)![i];
      const c = cum.get(d)!;
      c.push((c[i - 1] ?? 0) + (w?.pts ?? 0));
      if (w?.pos) {
        const k = counts.get(d)!;
        k[w.pos - 1] = (k[w.pos - 1] ?? 0) + 1;
      }
    }
    const order = standingsOrder(ids.map((d) => ({ d, pts: cum.get(d)![i], counts: counts.get(d)! })));
    order.forEach((o, r) => standing.get(o.d)!.push(r + 1));
    if (leader && order[0].d !== leader) leadChanges++;
    leader = order[0].d;
  }

  const finalOrder = standingsOrder(ids.map((d) => ({ d, pts: cum.get(d)![n - 1] ?? 0, counts: counts.get(d)! })));

  // Team points per race.
  const teamPts = new Map<string, number[]>();
  for (const d of ids) {
    weekends.get(d)!.forEach((w, i) => {
      if (!w) return;
      const arr = teamPts.get(w.team) ?? Array(n).fill(0);
      arr[i] += w.pts;
      teamPts.set(w.team, arr);
    });
  }
  const teamOrder = [...teamPts.entries()].map(([id, arr]) => ({ id, arr, pts: arr.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.pts - a.pts);
  const palette = seasonPalette(teamOrder.map((t) => t.id), raw.season);

  const drivers: DriverModel[] = finalOrder.map((o, r) => {
    const d = o.d;
    const info = raw.drivers[d];
    const ws = weekends.get(d)!;
    const tr = [...(teamRaces.get(d) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]);
    const team = tr[0]?.[0] ?? ws.find(Boolean)!.team;
    const started = ws.filter((w) => w && w.text !== '—') as Weekend[];
    const finished = started.filter((w) => w.pos != null);
    const grids = started.map((w) => w.grid).filter((g): g is number => !!g);
    return {
      id: d, code: info.code, given: info.given, family: info.family, name: `${info.given} ${info.family}`,
      nat: info.nat, num: info.num, team, teams: tr.map((t) => t[0]), color: palette.get(team) ?? '#999', dashed: false,
      total: cum.get(d)![n - 1] ?? 0, rank: r + 1,
      wins: started.filter((w) => w.pos === 1).length,
      podiums: started.filter((w) => w.pos != null && w.pos <= 3).length,
      poles: started.filter((w) => w.grid === 1).length,
      dnfs: started.filter((w) => w.pos == null).length,
      fastestLaps: started.filter((w) => w.fl).length,
      starts: started.length,
      best: finished.length ? Math.min(...finished.map((w) => w.pos!)) : null,
      avgFinish: finished.length ? finished.reduce((a, w) => a + w.pos!, 0) / finished.length : null,
      avgGrid: grids.length ? grids.reduce((a, b) => a + b, 0) / grids.length : null,
      weekends: ws, cum: cum.get(d)!, standing: standing.get(d)!,
    };
  });
  // Lower-ranked teammate is drawn dashed so team-mates stay apart in line charts.
  const seenTeam = new Set<string>();
  for (const d of drivers) {
    if (seenTeam.has(d.team)) d.dashed = true;
    seenTeam.add(d.team);
  }

  const teams: TeamModel[] = teamOrder.map((t, r) => {
    let c = 0;
    return {
      id: t.id, name: raw.constructors[t.id]?.name ?? t.id, color: palette.get(t.id)!, total: t.pts, rank: r + 1,
      wins: drivers.reduce((a, d) => a + d.weekends.filter((w) => w?.team === t.id && w.pos === 1).length, 0),
      perRace: t.arr, cum: t.arr.map((v) => (c += v)),
      drivers: drivers.filter((d) => d.weekends.some((w) => w?.team === t.id)).map((d) => d.id),
    };
  });

  const winners: (string | null)[] = [], poles: (string | null)[] = [], podiums: string[][] = [];
  for (let i = 0; i < n; i++) {
    const field = drivers.filter((d) => d.weekends[i]);
    winners.push(field.find((d) => d.weekends[i]!.pos === 1)?.id ?? null);
    poles.push(field.find((d) => d.weekends[i]!.grid === 1)?.id ?? null);
    podiums.push(field.filter((d) => (d.weekends[i]!.pos ?? 99) <= 3).sort((a, b) => a.weekends[i]!.pos! - b.weekends[i]!.pos!).map((d) => d.id));
  }

  // The round after which nobody could catch the leader any more.
  const maxRace = pointsTable[0] ?? 10;
  const maxSprint = sprintTable[0] ?? 0;
  const roundMax = raw.races.map((r) => maxRace * (r.round === 22 && raw.season === 2014 ? 2 : 1) + (r.sprint ? maxSprint : 0) + (raw.season >= 2019 && raw.season <= 2024 ? 1 : 0));
  let clinchedAt: number | null = null;
  const complete = raw.races.every((r) => r.done);
  if (drivers.length > 1) {
    for (let i = 0; i < n; i++) {
      const lead = drivers.map((d) => d.cum[i]).sort((a, b) => b - a);
      const remaining = roundMax.slice(i + 1).reduce((a, b) => a + b, 0);
      if (drivers[0].standing[i] === 1 && lead[0] - lead[1] > remaining) { clinchedAt = i; break; }
    }
  }

  return {
    season: raw.season, calendar: raw.races, races, complete, drivers, byId: new Map(drivers.map((d) => [d.id, d])),
    teams, teamById: new Map(teams.map((t) => [t.id, t])), winners, podiums, poles, pointsTable, sprintTable,
    clinchedAt, leadChanges, raw,
  };
}
