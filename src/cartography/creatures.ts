// Engraved sea creatures, drawn once as SVG path data so the same art can be
// stamped onto the globe texture (via Path2D) and into SVG plates.
// Coordinates: ~120 units wide, waterline at y = 0, centred on x = 0.

export interface Stroke {
  d: string;
  fill?: boolean; // filled with paper colour, then outlined
  solid?: boolean; // filled with ink
  w?: number; // stroke width (default 1.2)
}

export type CreatureKind = 'serpent' | 'ship' | 'whale' | 'kraken' | 'bottle';

const waves = (xs: number[], y = 3) =>
  xs.map((x) => `M${x - 9} ${y} q4.5 -4 9 0 t9 0`).join(' ');

/** A tapered tentacle: centreline points → filled outline. */
function tentacle(x0: number, dir: 1 | -1, h: number): string {
  const pts: [number, number][] = [];
  const bez = (t: number) => {
    const p0 = [x0, 0];
    const p1 = [x0 + dir * 22, -h * 0.35];
    const p2 = [x0 - dir * 16, -h * 0.75];
    const p3 = [x0 + dir * 4, -h];
    const mt = 1 - t;
    return [0, 1].map(
      (k) => mt ** 3 * p0[k] + 3 * mt * mt * t * p1[k] + 3 * mt * t * t * p2[k] + t ** 3 * p3[k],
    ) as [number, number];
  };
  for (let i = 0; i <= 16; i++) pts.push(bez(i / 16));
  // the curl
  const [cx0, cy0] = pts[pts.length - 1];
  const r = 6;
  const cx = cx0 - dir * r;
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 1.5;
    const rr = r * (1 - i / 16);
    pts.push([cx + dir * rr * Math.cos(a), cy0 + rr * Math.sin(a) * -1]);
  }
  const n = pts.length;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i];
    const [xa, ya] = pts[Math.max(0, i - 1)];
    const [xb, yb] = pts[Math.min(n - 1, i + 1)];
    const dx = xb - xa;
    const dy = yb - ya;
    const len = Math.hypot(dx, dy) || 1;
    const w = 4.2 * (1 - i / n) + 0.5;
    const nx = (-dy / len) * w;
    const ny = (dx / len) * w;
    left.push(`${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`);
    right.push(`${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}`);
  }
  return `M${left.join(' L')} L${right.reverse().join(' L')} Z`;
}

export const CREATURES: Record<CreatureKind, Stroke[]> = {
  serpent: [
    // tail
    { d: 'M-54 0 C-58 -12 -70 -14 -68 -5 C-67 -1 -62 -2 -62 -6', w: 1.6 },
    { d: 'M-68 -5 L-76 -12 L-73 -2 Z', fill: true },
    // humps
    ...[-48, -22, 4].map((x) => ({
      d: `M${x} 0 C${x} -22 ${x + 22} -22 ${x + 22} 0 L${x + 16} 0 C${x + 16} -13 ${x + 6} -13 ${x + 6} 0 Z`,
      fill: true,
    })),
    // scales
    {
      d: [-48, -22, 4]
        .map((x) => `M${x + 4} -9 q3 -3 6 0 M${x + 9} -14 q3 -3 6 0 M${x + 13} -9 q3 -3 6 0`)
        .join(' '),
      w: 0.7,
    },
    // neck & head
    {
      d: 'M32 0 C32 -24 42 -36 56 -38 L70 -34 L69 -30 L58 -29 C50 -26 44 -14 42 0 Z',
      fill: true,
    },
    // fins along neck
    { d: 'M36 -18 L31 -26 L39 -24 M40 -27 L37 -36 L45 -32 M47 -34 L46 -43 L52 -37', w: 1, fill: true },
    // eye, nostril, tongue
    { d: 'M59.5 -34 a1.6 1.6 0 1 0 0.1 0 Z', solid: true },
    { d: 'M69 -32 L77 -31 L81 -35 M77 -31 L81 -27', w: 1 },
    { d: waves([-54, -26, -18, 0, 8, 26, 34, 50]), w: 0.9 },
  ],

  ship: [
    // hull
    { d: 'M-42 -8 L42 -8 L33 6 Q0 11 -31 6 Z', fill: true },
    { d: 'M-40 -3 L39 -3 M-36 2 L35 2', w: 0.7 },
    // stern castle
    { d: 'M-42 -8 L-44 -19 L-27 -19 L-27 -8', fill: true },
    { d: 'M-40 -14 h4 M-34 -14 h4', w: 0.8 },
    // masts & bowsprit
    { d: 'M-10 -8 L-10 -74 M14 -8 L14 -60 M41 -8 L58 -22', w: 1.4 },
    // sails
    { d: 'M-26 -66 Q-10 -59 6 -66 Q10 -50 6 -34 Q-10 -40 -26 -34 Q-22 -50 -26 -66 Z', fill: true },
    { d: 'M-22 -30 Q-10 -26 2 -30 Q5 -21 2 -12 Q-10 -15 -22 -12 Q-19 -21 -22 -30 Z', fill: true },
    { d: 'M2 -54 Q14 -49 26 -54 Q29 -42 26 -30 Q14 -35 2 -30 Q5 -42 2 -54 Z', fill: true },
    { d: 'M16 -58 L54 -21 L20 -26 Q26 -42 16 -58 Z', fill: true },
    // rigging
    { d: 'M-10 -74 L-42 -19 M-10 -74 L14 -60 L58 -22', w: 0.5 },
    // pennant
    { d: 'M-10 -74 L6 -78 L-2 -75 L8 -72 L-10 -70 Z', solid: true },
    { d: waves([-48, -30, -12, 6, 24, 42, 58], 9), w: 0.9 },
  ],

  whale: [
    {
      d: 'M-54 -4 C-52 -26 4 -30 28 -14 C36 -8 44 -8 50 -16 L56 -30 L60 -18 L72 -22 L60 -8 C50 4 30 6 8 4 C-22 6 -50 8 -54 -4 Z',
      fill: true,
    },
    // mouth & belly grooves
    { d: 'M-54 -4 Q-42 2 -28 -1 M-44 2 Q-20 6 4 3 M-40 5 Q-16 8 6 5', w: 0.7 },
    // eye
    { d: 'M-38 -9 a1.6 1.6 0 1 0 0.1 0 Z', solid: true },
    // spout
    {
      d: 'M-40 -24 Q-44 -38 -54 -42 M-40 -24 Q-38 -40 -28 -44 M-40 -24 L-41 -44 M-56 -44 a1 1 0 1 0 0.1 0 M-26 -46 a1 1 0 1 0 0.1 0 M-42 -48 a1 1 0 1 0 0.1 0',
      w: 0.9,
    },
    // hatching on the back
    { d: 'M-30 -21 l3 4 M-20 -23 l3 4 M-10 -24 l3 4 M0 -23 l3 4 M10 -21 l3 4 M20 -17 l3 4', w: 0.6 },
    { d: waves([-60, -40, -20, 0, 20, 40, 60], 7), w: 0.9 },
  ],

  kraken: [
    ...([
      [-40, 1, 40],
      [-16, -1, 54],
      [10, 1, 46],
      [34, -1, 36],
    ] as const).map(([x, dir, h]) => ({ d: tentacle(x, dir, h), fill: true })),
    // suckers
    {
      d: [-40, -16, 10, 34]
        .map((x, i) => `M${x + (i % 2 ? -3 : 3)} -10 a1.2 1.2 0 1 0 0.1 0 M${x + (i % 2 ? 2 : 6)} -20 a1 1 0 1 0 0.1 0`)
        .join(' '),
      w: 0.6,
    },
    { d: waves([-52, -34, -16, 2, 20, 38, 50]), w: 0.9 },
  ],

  bottle: [
    { d: 'M-14 -5 L6 -5 L10 -8 L16 -8 L16 -1 L10 -1 L6 2 L-14 2 Q-18 -1.5 -14 -5 Z', fill: true },
    { d: 'M16 -8 L19 -8 L19 -1 L16 -1', solid: true },
    { d: 'M-10 -3 Q-4 -5 2 -3 M-10 0 Q-4 -2 2 0', w: 0.6 },
    { d: waves([-20, 2, 22], 4), w: 0.8 },
  ],
};

export interface CreatureSite {
  id: string;
  kind: CreatureKind;
  lat: number;
  lng: number;
  caption: string;
  scale?: number;
  flip?: boolean;
}

/** Where the monsters live. They retreat once we've been within ~3,000 km. */
export const CREATURE_SITES: CreatureSite[] = [
  { id: 'n-atl', kind: 'serpent', lat: 36, lng: -40, caption: 'Here be Dragons' },
  { id: 's-atl', kind: 'ship', lat: -24, lng: -18, caption: 'A Ship, Lost (it refused to ask for directions)' },
  { id: 'n-pac', kind: 'kraken', lat: 32, lng: -150, caption: 'Krakens. Probably.' },
  { id: 's-pac', kind: 'whale', lat: -36, lng: -118, caption: 'Whale of Considerable Size' },
  { id: 'ind', kind: 'serpent', lat: -28, lng: 78, caption: 'Sea Serpent, as reported by a reliable uncle', flip: true },
  { id: 'south', kind: 'bottle', lat: -52, lng: 20, caption: 'Message in a Bottle: “Wish you were here”', scale: 1.4 },
  { id: 'w-pac', kind: 'ship', lat: 20, lng: 158, caption: 'Galleon, Late for Dinner', flip: true },
  { id: 'coral', kind: 'kraken', lat: -20, lng: 165, caption: 'Something Large & Unfriendly' },
  { id: 'arabian', kind: 'whale', lat: 8, lng: 64, caption: 'Whale, Unimpressed', flip: true },
  { id: 'e-pac', kind: 'serpent', lat: 4, lng: -110, caption: 'Hic Sunt Dracones' },
];

/** Labels for continents we haven't set foot on. */
export const TERRA_LABELS: { continent: string; lat: number; lng: number; text: string }[] = [
  { continent: 'Africa', lat: 6, lng: 20, text: 'Hic Sunt Leones' },
  { continent: 'South America', lat: -12, lng: -60, text: 'Terra Nondum Visitata' },
  { continent: 'North America', lat: 52, lng: -102, text: 'Terra Nondum Visitata' },
  { continent: 'Oceania', lat: -25, lng: 133, text: 'Here be Drop Bears' },
  { continent: 'Asia', lat: 58, lng: 95, text: 'Terra Incognita' },
  { continent: 'Europe', lat: 58, lng: 35, text: 'Terra Incognita' },
  { continent: 'Antarctica', lat: -80, lng: 30, text: 'Terra Australis — Very Cold, Probably' },
];
