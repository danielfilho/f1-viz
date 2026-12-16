/**
 * Flat side-view helmets: colours and stripes only, no lettering or sponsors.
 *
 * Every design below was read off a reference image, simplified to a base colour,
 * a crown, up to two side stripes and a chin band:
 *  - helmet drawings on Wikimedia Commons (Category:Formula One helmet designs, mostly 1990–2010);
 *  - formula1.com driver helmet images (2016–2024);
 *  - for 2025–26 rookies, the teams' and press descriptions of their helmets.
 * Drivers who changed design keep one entry per era, keyed by the first season it was worn.
 * Anyone without a reference gets a plain grey helmet with a team-colour stripe, so it
 * reads as generic rather than as a made-up design.
 */

type Design = { base: string; crown?: string; stripe?: string; stripe2?: string; chin?: string };
/** A single design, or designs by era: [first season, design], oldest first. */
type Entry = Design | [number, Design][];

const W = '#f4f4f2', K = '#16161a', R = '#d4202a', B = '#1f4fb0', N = '#16245a', G = '#0d8a3f', Y = '#f4c400';

const DESIGNS: Record<string, Entry> = {
  // ---- 1990s (Commons drawings) ----
  senna: { base: Y, stripe: G, stripe2: B },
  bruno_senna: { base: Y, stripe: G, stripe2: K },
  prost: { base: W, stripe: B, stripe2: R },
  mansell: { base: W, crown: B, stripe: R },
  piquet: { base: R, stripe: W },
  patrese: { base: W, crown: N, stripe: N },
  berger: { base: N, crown: R, stripe: W },
  alesi: { base: W, stripe: R, stripe2: K },
  boutsen: { base: N, stripe: '#f2a900', stripe2: R },
  alboreto: { base: Y, crown: B, stripe: B },
  nannini: { base: '#2a2a2e', crown: '#9aa0a6', stripe: '#2a7fd0' },
  capelli: { base: W, crown: B, stripe: G, stripe2: R },
  moreno: { base: '#f2b400', stripe: '#2a4fae', chin: W },
  bernard: { base: B, crown: W, stripe: R },
  warwick: { base: '#2a5fd0', stripe: W, chin: W },
  satoru_nakajima: { base: W, crown: R, stripe: '#2a8fd0' },
  caffi: { base: R, stripe: '#d4ad6a' },
  modena: { base: W, stripe: G },
  gugelmin: { base: R, crown: '#f9d71c', stripe: '#f08a00' },
  alliot: { base: W, crown: B, stripe: R },
  cesaris: { base: W, crown: G, stripe: R },
  schneider: { base: W, crown: Y, stripe: R, stripe2: K },
  grouillard: { base: K, stripe: '#f07a1a' },
  morbidelli: { base: W, crown: '#1f5fd0', stripe: R },
  herbert: { base: '#6a1f2e', crown: W, stripe: R },
  gachot: { base: '#f2d800', crown: W, chin: K },
  bailey: { base: K, crown: Y, stripe: W },
  wendlinger: { base: '#f29a20', stripe: R, stripe2: W },
  fittipaldi: { base: '#e4f000', stripe: '#1a8a3a' },
  katayama: { base: W, crown: N, stripe: R, chin: B },
  belmondo: { base: R, stripe: W },
  andretti: { base: '#d9d9d9', crown: R, stripe2: R, chin: B },
  brundle: { base: W, stripe: R, stripe2: Y },
  damon_hill: { base: N },
  barrichello: { base: W, crown: R, chin: B },
  irvine: { base: W, stripe: '#f07a1a', stripe2: G },
  lamy: { base: '#e63aa0', crown: W, chin: '#2a3fae' },
  verstappen: { base: W, crown: R, stripe: B },
  coulthard: { base: '#1f4fb8', crown: W, stripe: W },
  hakkinen: { base: W, crown: N, stripe: '#3aa0e0' },
  frentzen: { base: N, stripe: '#f39a00', stripe2: R },
  beretta: { base: W, stripe: R, stripe2: Y },
  salo: { base: '#3a8fe0', crown: W, stripe: W },
  ratzenberger: { base: W, stripe: R },
  boullion: { base: W, crown: B, stripe: '#1a8a5a', stripe2: R },
  diniz: { base: '#1f4fb8', stripe: Y },
  villeneuve: { base: W, crown: B, stripe: R, stripe2: Y },
  michael_schumacher: [
    [1991, { base: W, crown: '#1f5fd0', stripe: R, stripe2: Y }],
    [1996, { base: R, stripe: K, chin: K }],
  ],
  ralf_schumacher: { base: '#e8f000', crown: R, stripe: K },
  trulli: { base: W, crown: '#1f4fae', stripe: R, stripe2: G },
  fisichella: { base: W, crown: '#e6ea6a', stripe: '#3cc44a' },
  badoer: { base: Y, crown: W, stripe: R },
  lehto: { base: N, stripe: W, stripe2: R },
  comas: { base: W, crown: R, chin: B },
  panis: { base: B, crown: W, stripe: R },
  wurz: { base: W, crown: '#2a6fd0', stripe: R, stripe2: G },
  // ---- 2000s ----
  liuzzi: { base: '#2a8a4a', crown: '#c8b060', stripe: R },
  albers: { base: '#e8662a', chin: K },
  friesacher: { base: '#2a6fa8', crown: '#a8d0e8' },
  montoya: { base: '#1f3fae', crown: R, stripe: Y },
  heidfeld: { base: '#f2d800', crown: '#1f5fd0', stripe: W, chin: '#1f5fd0' },
  rosa: { base: Y, crown: N, chin: R },
  sato: { base: '#8a96a0', crown: R, stripe: W },
  davidson: { base: W, stripe: R, chin: B },
  firman: { base: '#f2d000', stripe: K },
  baumgartner: { base: B, crown: Y, stripe: R, stripe2: G },
  bruni: { base: '#2a4db0', crown: W, stripe: G },
  webber: { base: W, crown: R, stripe: '#1f4fae', chin: R },
  glock: { base: R, stripe: Y, chin: K },
  kobayashi: { base: '#e8361f', crown: '#1d3fae', stripe: W },
  alonso: [
    [2001, { base: B, crown: R, stripe: Y }],
    [2007, { base: W, crown: B, stripe: R, stripe2: Y }],
    [2015, { base: Y, crown: B, stripe: R, chin: B }],
  ],
  raikkonen: [
    [2001, { base: K, crown: W, stripe: R }],
    [2019, { base: '#2a7fd0', crown: K, stripe: R }],
  ],
  button: [
    [2000, { base: '#c6ef1a', crown: W, stripe: K }],
    [2010, { base: W, crown: R, stripe: B }],
  ],
  massa: { base: '#d9f01a', crown: '#3dbb2c', chin: '#1d3f8a' },
  kubica: [
    [2006, { base: '#ea5b23', crown: W, stripe: R }],
    [2019, { base: R, crown: W, stripe: K }],
  ],
  hamilton: [
    [2007, { base: Y, crown: W, stripe: G, stripe2: R }],
    [2021, { base: '#6b3fc0', crown: K, stripe: '#b8f000', chin: '#b8f000' }],
  ],
  vettel: [
    [2007, { base: N, stripe: R, stripe2: Y }],
    [2015, { base: W, stripe: R, stripe2: Y }],
  ],
  rosberg: { base: '#3a3d44', crown: '#9aa4b0', stripe: W },
  // ---- 2010s–2020s (formula1.com helmet images) ----
  hulkenberg: [
    [2010, { base: K, stripe: Y }],
    [2023, { base: W, stripe: '#3cc44a', chin: '#3cc44a' }],
  ],
  ricciardo: [
    [2011, { base: '#9a9a9a', stripe: '#ff3d8b', stripe2: Y }],
    [2023, { base: '#b8bcc4', crown: N, stripe: R }],
  ],
  ericsson: { base: '#f2c500', crown: '#1d4fa8', chin: '#1d4fa8' },
  bottas: { base: '#0f2f3a', stripe: '#2fd0a0' },
  max_verstappen: { base: W, crown: N, stripe: R, chin: N },
  perez: { base: W, crown: N, stripe: R, stripe2: Y },
  leclerc: [
    [2018, { base: K, stripe: R, stripe2: W }],
    [2019, { base: '#d8141e', crown: W, stripe: K }],
  ],
  sainz: { base: R, crown: K, stripe: Y },
  norris: { base: '#d8f000', stripe: K, chin: K },
  gasly: { base: '#3aa8d0', crown: '#9ae0f0', stripe: '#1f4f8a' },
  ocon: { base: R, crown: '#2a2a2e', stripe: W },
  albon: { base: N, stripe: '#f2a0b8', chin: '#f2a0b8' },
  russell: { base: '#3aa8e0', crown: '#1f6fd0', stripe: N },
  stroll: { base: '#0d4a3a', crown: '#1a6a50', stripe: '#c8f000' },
  piastri: { base: N, crown: '#2a6fd0', stripe: '#ff8000', stripe2: '#3cc44a' },
  zhou: { base: K, stripe: '#3cc4a0', chin: '#6a6a6a' },
  kevin_magnussen: { base: '#f0ede4', crown: '#1aa0a0', stripe: K },
  grosjean: { base: '#f2a020', crown: W, stripe: N },
  kvyat: { base: N, crown: R, stripe: W },
  giovinazzi: { base: W, stripe: G, chin: G },
  latifi: { base: W, crown: N, stripe: '#2a6fd0' },
  mazepin: { base: '#f26a1a', stripe: K },
  mick_schumacher: { base: '#1a2a2e', stripe: '#3cc44a', chin: '#a0e020' },
  nasr: { base: W, crown: R, stripe: R },
  vandoorne: { base: W, crown: K, stripe: '#f07a1a' },
  jolyon_palmer: { base: W, crown: '#1f4fd0', stripe: R },
  haryanto: { base: Y, crown: R, stripe: W },
  aitken: { base: W, stripe: '#2a6fd0', chin: N },
  pietro_fittipaldi: { base: R, crown: W },
  sargeant: { base: W, crown: '#1f3fae', stripe: R },
  // ---- 2024–26 (team and press descriptions) ----
  tsunoda: { base: W, stripe: '#c27a3a', stripe2: R, chin: N },
  lawson: { base: W, stripe: '#f28ab8', chin: '#f28ab8' },
  antonelli: { base: '#2a6fd0', crown: W, stripe: G, stripe2: R },
  bearman: [
    [2024, { base: '#e8f000', stripe: K, chin: K }],
    [2026, { base: '#2a6fd0', crown: W, stripe: '#f2d000' }],
  ],
  hadjar: { base: '#f2d000', crown: '#5a2fa0', stripe: K },
  bortoleto: { base: G, crown: '#f2d000', stripe: W },
  colapinto: { base: '#6cb4e8', crown: W, stripe: K },
  doohan: { base: W, crown: R, stripe: R },
  arvid_lindblad: { base: '#1f4fb8', crown: '#a8f000', stripe: R },
};

function designFor(driverId: string, season: number): Design | undefined {
  const e = DESIGNS[driverId];
  if (!e || !Array.isArray(e)) return e;
  let pick = e[0][1];
  for (const [from, d] of e) if (season >= from) pick = d;
  return pick;
}

/** Clip-path ids have to be unique per helmet on the page. */
let uid = 0;

/** Inline SVG of the driver's helmet for that season, facing right (towards the name). */
export function helmetSVG(driverId: string, teamColor: string, season: number, size = 20): string {
  const d = designFor(driverId, season) ?? { base: '#9a9aa0', stripe: teamColor, chin: '#3a3a40' };
  const id = `hm${uid++}`;
  // Rounded back, crown sweeping down to a chin guard that juts forward under the visor.
  const shell = 'M2 13.5C2 6 8 1.5 16 1.5C23.5 1.5 29 6 30.5 12.5L31 18.5C31.2 21 29.8 22.8 27.2 22.8H19C15.5 24.6 9 25.4 5.2 23.4C3 22.2 2 18.8 2 13.5Z';
  return `<svg class="helmet" viewBox="0 0 32 26" width="${size}" height="${Math.round(size * 26 / 32)}" aria-hidden="true">
    <clipPath id="${id}"><path d="${shell}"/></clipPath>
    <g clip-path="url(#${id})">
      <rect width="32" height="26" fill="${d.base}"/>
      ${d.crown ? `<path d="M0 0H32V8.5C22 7 12 8 0 11Z" fill="${d.crown}"/>` : ''}
      ${d.stripe ? `<path d="M0 14.5C10 12 20 11.5 32 12.5V15.5C20 14.5 10 15 0 17.5Z" fill="${d.stripe}"/>` : ''}
      ${d.stripe2 ? `<path d="M0 17.5C10 15 20 14.5 32 15.5V17.5C20 16.5 10 17 0 19.5Z" fill="${d.stripe2}"/>` : ''}
      ${d.chin ? `<path d="M0 20.5H32V26H0Z" fill="${d.chin}"/>` : ''}
    </g>
    <path d="M17.5 8.8H29.9L30.6 15.2H18.6C17 15.2 16.3 13.9 16.3 12.1C16.3 10.2 16.7 8.8 17.5 8.8Z" fill="#0b0b0d"/>
    <path d="M18.5 10.3H29.2" stroke="#ffffff" stroke-opacity=".22" stroke-width=".9" stroke-linecap="round"/>
    <path d="${shell}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
  </svg>`;
}
