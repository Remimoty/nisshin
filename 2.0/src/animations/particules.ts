import { hasard } from "./pinceau";

/* Le nuage de particules du mouvement Jarvis. Chaque particule connaît sa place dans plusieurs volumes, et passe de l'un
   à l'autre. Toutes tiennent dans quelques tracés faits de points : bien plus léger qu'un élément par particule. */
export type Point3 = [x: number, y: number, z: number];

const OR = Math.PI * (3 - Math.sqrt(5));
const VOLUMES: ((i: number, n: number) => Point3)[] = [
  // Sphère
  (i, n) => {
    const y = 1 - (2 * (i + 0.5)) / n,
      r = Math.sqrt(1 - y * y);
    return [Math.cos(i * OR) * r, y, Math.sin(i * OR) * r];
  },
  // Double hélice, comme de l'ADN
  (i, n) => {
    const k = Math.floor(i / 2) / (n / 2),
      a = k * 4 * Math.PI + (i % 2) * Math.PI;
    return [Math.cos(a) * 0.62, 2.1 * k - 1.05, Math.sin(a) * 0.62];
  },
  // Cube
  (i, n) => {
    const [x, y, z] = VOLUMES[0](i, n),
      m = 1.32 * Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    return [x / m, y / m, z / m];
  },
  // Anneau couché dans un second
  (i, n) => {
    const a = (i / n) * 4 * Math.PI,
      epais = 0.16 * (hasard(i) - 0.5),
      r = 0.98 + epais;
    return i % 2 ? [Math.cos(a) * r, Math.sin(a) * r, epais] : [Math.cos(a) * r, epais, Math.sin(a) * r];
  },
];
/** Secondes passées dans chaque volume, dont le temps de la métamorphose. */
const TENUE = 2.6,
  PASSAGE = 1;
const adoucir = (x: number) => x * x * (3 - 2 * x);

export function creerNuage(n: number) {
  const formes = VOLUMES.map(volume => Array.from({ length: n }, (_, i) => volume(i, n)));

  /** Les tracés à l'instant t, du plus lointain au plus proche. force : la voix, 0 à 1 ; eclat : dispersion, 0 à 1. */
  return function dessiner(t: number, rayon: number, force: number, eclat: number): string[] {
    const plans = ["", "", ""],
      tour = Math.floor(t / TENUE),
      avant = formes[tour % formes.length],
      apres = formes[(tour + 1) % formes.length],
      passage = (t % TENUE) - (TENUE - PASSAGE),
      [ca, sa] = [Math.cos(t * 0.5), Math.sin(t * 0.5)],
      [cb, sb] = [Math.cos(0.45 + 0.25 * Math.sin(t * 0.3)), Math.sin(0.45 + 0.25 * Math.sin(t * 0.3))];
    for (let i = 0; i < n; i++) {
      const alea = hasard(i),
        // Les particules ne partent pas toutes ensemble.
        k = adoucir(Math.max(0, Math.min(1, (passage - alea * 0.4) / (PASSAGE - 0.4)))),
        trouble = 0.35 * Math.sin(k * Math.PI),
        pointe = force * (0.25 + 0.75 * alea) * (0.5 + 0.5 * Math.sin(i * 0.7 + t * 9)),
        loin = rayon * (1 + 0.03 * Math.sin(t * 2 + i) + pointe * 0.6 + eclat * (0.4 + 1.3 * alea) + trouble * alea),
        [ax, ay, az] = avant[i],
        [bx, by, bz] = apres[i],
        x = ax + (bx - ax) * k,
        y = ay + (by - ay) * k,
        z = az + (bz - az) * k,
        x1 = x * ca + z * sa,
        z1 = z * ca - x * sa,
        y2 = y * cb - z1 * sb,
        z2 = z1 * cb + y * sb,
        perspective = 1 / (1.35 - z2 * 0.35);
      plans[z2 < -0.3 ? 0 : z2 < 0.35 ? 1 : 2] += point(x1 * loin * perspective, y2 * loin * perspective);
    }
    return plans;
  };
}

/** Un point : un trait minuscule, dont le bout carré fait un pixel. */
export const point = (x: number, y: number) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`;
