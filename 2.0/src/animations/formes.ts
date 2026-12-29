/* Formes dessinées à la main plutôt qu'au compas. */

export type Point = readonly [x: number, y: number];
const milieu = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const ecrire = ([x, y]: Point) => x.toFixed(2) + " " + y.toFixed(2);

/** Un galet : un cercle dont le bord ondule. graine : pour que deux galets ne se ressemblent pas ; ampleur : 0 à 1. */
export function galet(rayon: number, t: number, graine: number, ampleur: number) {
  const n = 10,
    bord: Point[] = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 2 * Math.PI,
        r =
          rayon *
          (1 +
            ampleur *
              (0.5 * Math.sin(2 * a + t * 0.9 + graine) +
                0.35 * Math.sin(3 * a - t * 0.7 + graine * 2.1) +
                0.15 * Math.sin(5 * a + t * 1.3 + graine * 0.7)));
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  const depart = milieu(bord[n - 1], bord[0]);
  return (
    "M" + ecrire(depart) + bord.map((p, i) => `Q${ecrire(p)} ${ecrire(milieu(p, bord[(i + 1) % n]))}`).join("") + "Z"
  );
}

/** Le point situé à la fraction k d'une courbe ; au-delà de 1, elle se prolonge. */
export const surLaCourbe = (a: Point, courbure: Point, b: Point, k: number): Point =>
  [0, 1].map(i => (1 - k) ** 2 * a[i] + 2 * k * (1 - k) * courbure[i] + k * k * b[i]) as unknown as Point;

/** Une tige courbe et pleine, d'épaisseur e0 au départ, e1 au milieu et e2 à l'arrivée. */
export function tige(a: Point, courbure: Point, b: Point, [e0, e1, e2]: [number, number, number]) {
  const cote = (p: Point, q: Point, ici: Point, e: number): [Point, Point] => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      l = Math.hypot(dx, dy) || 1,
      n: Point = [(-dy / l) * e, (dx / l) * e];
    return [
      [ici[0] + n[0], ici[1] + n[1]],
      [ici[0] - n[0], ici[1] - n[1]],
    ];
  };
  const [a1, a2] = cote(a, courbure, a, e0 / 2),
    [m1, m2] = cote(a, b, courbure, e1 / 2),
    [b1, b2] = cote(courbure, b, b, e2 / 2);
  return `M${ecrire(a1)}Q${ecrire(m1)} ${ecrire(b1)}L${ecrire(b2)}Q${ecrire(m2)} ${ecrire(a2)}Z`;
}

/** Cercle ouvert, comme l'ensō tracé d'un seul coup de pinceau. debut et tour en degrés. */
export function arc(rayon: number, debut: number, tour: number) {
  const point = (deg: number): Point => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a) * rayon, Math.sin(a) * rayon];
  };
  return `M${ecrire(point(debut))}A${rayon} ${rayon} 0 ${tour > 180 ? 1 : 0} 1 ${ecrire(point(debut + tour))}`;
}

/** Hexagone de rayon r, tourné de a radians. */
export const hexagone = (r: number, a: number) =>
  "M" +
  [0, 1, 2, 3, 4, 5]
    .map(i => ecrire([Math.cos(a + (i * Math.PI) / 3) * r, Math.sin(a + (i * Math.PI) / 3) * r]))
    .join("L") +
  "Z";
