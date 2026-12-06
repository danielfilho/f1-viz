import type { RawRace, SeasonModel } from './data';

/**
 * Season simulator. Real results are kept up to `branch` races; the rest of the
 * calendar is raced by a simple model: every driver has a pace rating built from
 * recent finishing and qualifying positions plus a reliability rate, and each race
 * draws pace + gaussian noise ("chaos"), retires some cars, and scores the order
 * with the season's own points system.
 */
export interface SimConfig {
  branch: number;
  chaos: number;
  pace: Record<string, number>;
  seed: number;
}

export interface Entry { id: string; team: string; pos: number | null; pts: number; sprintPts: number }
export interface SimRound { race: RawRace; real: boolean; results: Entry[] }
export interface SimRun {
  rounds: SimRound[];
  /** cumulative points after each round, per driver */
  cum: Map<string, number[]>;
  /** real-only part of the cumulative points */
  realCum: Map<string, number[]>;
  standing: Map<string, number[]>;
  final: string[];
}
export interface Rating { id: string; team: string; pace: number; dnf: number; samples: number }

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rnd: () => number) {
  const u = 1 - rnd(), v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Pace and reliability for every driver, from the real races before the branch point. */
export function ratings(m: SeasonModel, branch: number): Map<string, Rating> {
  const upto = branch >= 3 ? branch : m.races.length;
  const out = new Map<string, Rating>();
  for (const d of m.drivers) {
    let sw = 0, s = 0, starts = 0, dnfs = 0, team = d.team;
    for (let i = 0; i < upto; i++) {
      const w = d.weekends[i];
      if (!w || w.text === '—') continue;
      team = w.team;
      const field = m.drivers.filter((o) => o.weekends[i] && o.weekends[i]!.text !== '—').length;
      const pct = (p: number) => 1 - (p - 1) / Math.max(1, field - 1);
      const gridPct = w.grid ? pct(w.grid) : null;
      let sample: number | null;
      if (w.pos) sample = 0.65 * pct(w.pos) + 0.35 * (gridPct ?? pct(w.pos));
      else sample = gridPct != null ? gridPct * 0.92 : null;
      starts++;
      if (!w.pos) dnfs++;
      if (sample == null) continue;
      const wt = Math.pow(0.88, upto - 1 - i);
      s += sample * wt; sw += wt;
    }
    // Shrink towards a midfield prior so one-off drivers are not extreme.
    const prior = 0.4, pw = 0.8;
    out.set(d.id, { id: d.id, team, pace: (s + prior * pw) / (sw + pw), dnf: (dnfs + 0.6) / (starts + 5), samples: sw });
  }
  // Drivers with almost no data borrow from their team-mate.
  for (const r of out.values()) {
    if (r.samples > 0.5) continue;
    const mates = [...out.values()].filter((o) => o.team === r.team && o.id !== r.id && o.samples > 0.5);
    if (mates.length) r.pace = Math.max(...mates.map((o) => o.pace)) - 0.04;
  }
  return out;
}

function entrantsFor(m: SeasonModel, calIdx: number, branch: number): { id: string; team: string }[] {
  const race = m.calendar[calIdx];
  const i = m.races.findIndex((r) => r.round === race.round);
  // Use the real entry list where the race happened; otherwise the latest known one.
  const ref = i >= 0 ? i : Math.max(0, Math.min(m.races.length, Math.max(branch, m.races.length)) - 1);
  return m.drivers.filter((d) => d.weekends[ref] && d.weekends[ref]!.text !== '—').map((d) => ({ id: d.id, team: d.weekends[ref]!.team }));
}

function raceOnce(field: { id: string; team: string }[], rt: Map<string, Rating>, cfg: SimConfig, rnd: () => number, table: number[], noiseScale = 1) {
  const sigma = (0.045 + cfg.chaos * 0.2) * noiseScale;
  const dnfMul = 0.45 + cfg.chaos * 1.1;
  const runners = field.map((e) => {
    const r = rt.get(e.id);
    const pace = (r?.pace ?? 0.35) + (cfg.pace[e.id] ?? 0);
    const out = rnd() < (r?.dnf ?? 0.15) * dnfMul * noiseScale;
    return { ...e, score: out ? -Infinity : pace + gauss(rnd) * sigma };
  }).sort((a, b) => b.score - a.score);
  return runners.map((r, k) => ({ id: r.id, team: r.team, pos: r.score === -Infinity ? null : k + 1, pts: r.score === -Infinity ? 0 : table[k] ?? 0 }));
}

export function simulate(m: SeasonModel, cfg: SimConfig, rt = ratings(m, cfg.branch)): SimRun {
  const rnd = mulberry32(cfg.seed);
  const rounds: SimRound[] = [];
  m.calendar.forEach((race, c) => {
    const ri = m.races.findIndex((r) => r.round === race.round);
    if (ri >= 0 && ri < cfg.branch) {
      rounds.push({
        race, real: true,
        results: m.drivers.filter((d) => d.weekends[ri]).map((d) => {
          const w = d.weekends[ri]!;
          return { id: d.id, team: w.team, pos: w.pos, pts: w.racePts, sprintPts: w.sprintPts };
        }),
      });
      return;
    }
    const field = entrantsFor(m, c, cfg.branch);
    const gp = raceOnce(field, rt, cfg, rnd, m.pointsTable);
    const sprint = race.sprint && m.sprintTable.length ? raceOnce(field, rt, cfg, rnd, m.sprintTable, 0.7) : null;
    const sp = new Map(sprint?.map((s) => [s.id, s.pts]) ?? []);
    rounds.push({ race, real: false, results: gp.map((g) => ({ ...g, sprintPts: sp.get(g.id) ?? 0 })) });
  });
  return tally(rounds);
}

function tally(rounds: SimRound[]): SimRun {
  const ids = new Set(rounds.flatMap((r) => r.results.map((e) => e.id)));
  const cum = new Map([...ids].map((d) => [d, [] as number[]]));
  const realCum = new Map([...ids].map((d) => [d, [] as number[]]));
  const standing = new Map([...ids].map((d) => [d, [] as number[]]));
  const wins = new Map([...ids].map((d) => [d, 0]));
  rounds.forEach((r, i) => {
    const got = new Map(r.results.map((e) => [e.id, e]));
    for (const d of ids) {
      const e = got.get(d);
      const p = e ? e.pts + e.sprintPts : 0;
      cum.get(d)!.push((cum.get(d)![i - 1] ?? 0) + p);
      realCum.get(d)!.push((realCum.get(d)![i - 1] ?? 0) + (r.real ? p : 0));
      if (e?.pos === 1) wins.set(d, wins.get(d)! + 1);
    }
    [...ids].sort((a, b) => cum.get(b)![i] - cum.get(a)![i] || wins.get(b)! - wins.get(a)!)
      .forEach((d, k) => standing.get(d)!.push(k + 1));
  });
  const last = rounds.length - 1;
  const final = [...ids].sort((a, b) => standing.get(a)![last] - standing.get(b)![last]);
  return { rounds, cum, realCum, standing, final };
}

export interface Odds { runs: number; title: Map<string, number>; positions: Map<string, number[]>; meanPts: Map<string, number> }

/** Monte Carlo: many seasons from the same branch point. */
export function odds(m: SeasonModel, cfg: SimConfig, runs = 2000): Odds {
  const rt = ratings(m, cfg.branch);
  const title = new Map<string, number>(), positions = new Map<string, number[]>(), meanPts = new Map<string, number>();
  for (let k = 0; k < runs; k++) {
    const run = simulate(m, { ...cfg, seed: cfg.seed * 7919 + k + 1 }, rt);
    run.final.forEach((d, i) => {
      if (i === 0) title.set(d, (title.get(d) ?? 0) + 1);
      const arr = positions.get(d) ?? [];
      arr[i] = (arr[i] ?? 0) + 1;
      positions.set(d, arr);
      const c = run.cum.get(d)!;
      meanPts.set(d, (meanPts.get(d) ?? 0) + c[c.length - 1] / runs);
    });
  }
  return { runs, title, positions, meanPts };
}
