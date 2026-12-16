/**
 * Flat side-view helmets: colours and stripes only, no lettering or sponsors.
 *
 * The curated designs are simplified from each driver's best-known livery (drivers
 * change designs often, so these are approximations of their signature look).
 * Everyone else gets a helmet in their team colour.
 */

/** Base colour plus optional crown, two side stripes and chin band; omitted parts take the base colour. */
type Design = { base: string; crown?: string; stripe?: string; stripe2?: string; chin?: string };

const Y = '#f6d10f', W = '#f4f4f2', K = '#16161a', R = '#d4202a', B = '#1f3f99', N = '#13224f', G = '#0d8a3f';

const DESIGNS: Record<string, Design> = {
  senna: { base: Y, stripe: G, stripe2: '#1e4fb4' },
  prost: { base: W, stripe: B, stripe2: R },
  mansell: { base: W, crown: R, stripe: B },
  damon_hill: { base: N, stripe: W, chin: N },
  michael_schumacher: { base: R, crown: W, stripe: K },
  ralf_schumacher: { base: W, crown: B, stripe: R },
  hakkinen: { base: W, crown: B, stripe: B },
  coulthard: { base: '#1d4fb8', stripe: W, chin: W },
  villeneuve: { base: W, crown: B, stripe: R },
  berger: { base: R, stripe: W },
  alesi: { base: R, crown: B, stripe: W },
  barrichello: { base: W, crown: B, stripe: R, stripe2: G },
  irvine: { base: K, stripe: '#1aa34a' },
  frentzen: { base: W, crown: '#2a6bd6', stripe: K },
  montoya: { base: B, crown: Y, stripe: R },
  alonso: { base: '#1f3e9c', stripe: '#ffd200', stripe2: R },
  raikkonen: { base: W, crown: R, stripe: K },
  button: { base: W, crown: '#e5007e', stripe: K },
  massa: { base: Y, stripe: G, stripe2: B },
  webber: { base: N, crown: W, stripe: '#3a7bd5' },
  kubica: { base: W, stripe: R },
  hamilton: { base: Y, stripe: G, chin: K },
  rosberg: { base: W, crown: '#1d6fd1', stripe: Y },
  vettel: { base: W, crown: R, stripe: K },
  ricciardo: { base: K, crown: '#ff2d6b', stripe: W },
  bottas: { base: W, crown: '#1e7fd8', stripe: N },
  perez: { base: W, stripe: '#006847', stripe2: '#ce1126' },
  hulkenberg: { base: W, crown: K, stripe: '#f3c300' },
  max_verstappen: { base: N, crown: '#ff6a00', stripe: R },
  leclerc: { base: W, crown: '#d10a1b', stripe: N },
  sainz: { base: '#ffd000', crown: '#d10a1b', stripe: K },
  norris: { base: '#f3ec19', stripe: K, chin: K },
  russell: { base: W, crown: '#0a3b8f', stripe: K },
  gasly: { base: W, crown: '#0c2c84', stripe: R },
  ocon: { base: '#ff2fa3', crown: W, stripe: '#1d4fb8' },
  piastri: { base: N, crown: W, stripe: '#ff8000' },
  tsunoda: { base: W, stripe: R, chin: K },
  albon: { base: K, crown: '#2a5bd7', stripe: W },
  stroll: { base: W, crown: R, stripe: K },
  antonelli: { base: W, crown: '#00d2be', stripe: K },
};

/** Clip-path ids have to be unique per helmet on the page. */
let uid = 0;

/** Inline SVG of the driver's helmet, facing right (towards the name). */
export function helmetSVG(driverId: string, teamColor: string, size = 20): string {
  const d = DESIGNS[driverId] ?? { base: teamColor, stripe: W, chin: K };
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
