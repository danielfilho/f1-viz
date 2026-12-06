import * as d3 from 'd3';

/** Livery colours by Ergast constructorId. Some teams change colour by era. */
const BASE: Record<string, string | ((y: number) => string)> = {
  ferrari: '#E8002D',
  mercedes: '#27F4D2',
  red_bull: '#3671C6',
  mclaren: (y) => (y >= 2017 ? '#FF8000' : y >= 1997 ? '#B9C0C8' : '#F2F2F2'),
  williams: (y) => (y >= 2014 ? '#64C4FF' : '#2F6FDB'),
  alpine: '#0093CC',
  renault: '#FFD400',
  aston_martin: '#229971',
  racing_point: '#F596C8',
  force_india: '#F596C8',
  alphatauri: '#5E8FAA',
  rb: '#6692FF',
  toro_rosso: '#469BFF',
  haas: '#B6BABD',
  alfa: '#C92D4B',
  sauber: (y) => (y >= 2024 ? '#52E252' : '#8FA9D6'),
  bmw_sauber: '#9CC3E6',
  lotus_f1: '#E5B940',
  brawn: '#B8FD6E',
  toyota: '#F25F5C',
  honda: '#E9E4D4',
  bar: '#D7D2C5',
  jordan: '#F9D71C',
  jaguar: '#0E8F52',
  benetton: (y) => (y >= 1996 ? '#5DA9E9' : '#55B748'),
  minardi: '#8A8A8A',
  arrows: '#F28C28',
  prost: '#4A6FE3',
  stewart: '#EDEDED',
  tyrrell: '#4E7CC2',
  ligier: '#3E8EDE',
  footwork: '#E07A5F',
  super_aguri: '#E04646',
  spyker: '#F57C00',
  spyker_mf1: '#F57C00',
  mf1: '#C94B4B',
  midland: '#C94B4B',
  manor: '#ED4A54',
  marussia: '#C2405B',
  virgin: '#D33A4A',
  caterham: '#2FA163',
  lotus_racing: '#2FA163',
  team_lotus: '#2FA163',
  hrt: '#B3A369',
  lola: '#E35D6A',
  forti: '#E8D36B',
  pacific: '#7FB3D5',
  simtek: '#9B59B6',
  larrousse: '#5C7CFA',
  dallara: '#E36414',
  march: '#D98880',
  leyton: '#4FB0C6',
  brabham: '#7DCEA0',
  lotus: '#2FA163',
  lambo: '#A3C4BC',
  ags: '#BBB',
  coloni: '#C9A227',
  osella: '#B5651D',
  euro_brun: '#A9A9A9',
  life: '#DC7633',
  onyx: '#6C5CE7',
  fondmetal: '#7F8C8D',
  andrea_moda: '#95A5A6',
  sauber_ferrari: '#8FA9D6',
  audi: '#E8E8E8',
  cadillac: '#C9A65B',
};

const FALLBACK = ['#8ECAE6', '#FFB703', '#FB8500', '#A3E635', '#F472B6', '#C084FC', '#2DD4BF', '#FCA5A5'];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Make sure a colour reads on the near-black background. */
function lift(c: string) {
  const hcl = d3.hcl(c);
  if (hcl.l < 52) hcl.l = 52 + (hcl.l / 52) * 8;
  return hcl.formatHex();
}

export function teamColor(id: string, year: number): string {
  const b = BASE[id];
  const c = typeof b === 'function' ? b(year) : b ?? FALLBACK[hash(id) % FALLBACK.length];
  return lift(c);
}

/**
 * Colours for every constructor in one season. Teams are taken in order of
 * importance; a colour too close to one already used is shifted so that every
 * team stays distinguishable inside the same chart.
 */
export function seasonPalette(ids: string[], year: number): Map<string, string> {
  const out = new Map<string, string>();
  const used: d3.LabColor[] = [];
  for (const id of ids) {
    let c = d3.lab(teamColor(id, year));
    for (let i = 0; i < 6 && used.some((u) => dist(u, c) < 18); i++) {
      const h = d3.hcl(c);
      h.h = (h.h + 37) % 360;
      h.l = Math.min(85, h.l + 6);
      c = d3.lab(h);
    }
    used.push(c);
    out.set(id, c.formatHex());
  }
  return out;
}

function dist(a: d3.LabColor, b: d3.LabColor) {
  return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b);
}
