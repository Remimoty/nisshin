import type { Point } from "./formes";

/* Le pinceau japonais : appuyé au départ, plus sec à mesure que l'encre s'épuise. Les poils s'écartent alors et laissent
   voir le papier, ce que la calligraphie appelle « hihaku », le blanc volant. */

/** Un hasard toujours pareil, pour que le dessin ne change pas d'une image à l'autre. */
export const hasard = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const borner = (x: number) => Math.max(0, Math.min(1, x));
const ecrire = (x: number, y: number) => x.toFixed(1) + " " + y.toFixed(1);

/** Épaisseur du trait à la fraction s de sa longueur : attaque, corps, puis arrêt appuyé ou envolée. */
function pression(s: number, balaye: boolean) {
  const attaque = 0.55 + 0.75 * borner(s / 0.07) - 0.55 * borner((s - 0.07) / 0.25);
  return balaye ? attaque * (1 - s ** 2.2) + 0.04 : attaque + 0.42 * borner((s - 0.78) / 0.18);
}

/** Le contour d'un trait de pinceau posé jusqu'à la fraction k de points régulièrement espacés. */
export function coup(points: Point[], k: number, epaisseur: number, graine: number, balaye = false) {
  const dernier = points.length - 1,
    fin = borner(k) * dernier;
  if (fin <= 0) return "";
  const gauche: string[] = [],
    droite: string[] = [];
  for (let i = 0; i < fin + 1; i++) {
    const ici = Math.min(i, fin),
      j = Math.min(dernier - 1, Math.floor(ici)),
      [ax, ay] = points[j],
      [bx, by] = points[j + 1],
      x = ax + (bx - ax) * (ici - j),
      y = ay + (by - ay) * (ici - j),
      l = Math.hypot(bx - ax, by - ay) || 1,
      e = (epaisseur / 2) * pression(ici / dernier, balaye),
      // Les deux bords tremblent chacun de leur côté.
      g = e * (0.95 + 0.1 * hasard(graine + i)),
      d = e * (0.95 + 0.1 * hasard(graine + 50 + i)),
      nx = -(by - ay) / l,
      ny = (bx - ax) / l;
    gauche.push(ecrire(x + nx * g, y + ny * g));
    droite.unshift(ecrire(x - nx * d, y - ny * d));
  }
  return "M" + [...gauche, ...droite].join("L") + "Z";
}

/** Une courbe de Bézier en points réguliers, prête pour le pinceau. */
export const bezier = ([a, b, c, d]: [Point, Point, Point, Point], n = 22): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      u = 1 - t,
      sur = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    return [sur(0), sur(1)];
  });

/** Un trait de plume : un délié (fin), un plein au milieu, un délié. Comme avec une vraie plume, sa pente joue aussi. */
export function plume(points: Point[], delie: number, plein: number) {
  const gauche: string[] = [],
    droite: string[] = [],
    dernier = points.length - 1;
  points.forEach(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)],
      [bx, by] = points[Math.min(dernier, i + 1)],
      l = Math.hypot(bx - ax, by - ay) || 1,
      nx = -(by - ay) / l,
      ny = (bx - ax) / l,
      s = i / dernier,
      // Le bec est tenu à 45 degrés.
      pente = 0.65 + 0.35 * Math.abs(nx + ny) * Math.SQRT1_2,
      e = (delie + (plein - delie) * Math.sin(s ** 0.8 * Math.PI) ** 2 * pente) / 2;
    gauche.push((x + nx * e).toFixed(2) + " " + (y + ny * e).toFixed(2));
    droite.unshift((x - nx * e).toFixed(2) + " " + (y - ny * e).toFixed(2));
  });
  return "M" + [...gauche, ...droite].join("L") + "Z";
}

/** Départ et longueur du cercle au pinceau, en degrés. */
export const DEPART = 118,
  TOUR = 322;

/** Un ensō de rayon 100, poil par poil, réparti en trois couches d'encre. */
function brosser(poils: number, pas: number, epaisseur: number): string[] {
  const couches = ["", "", ""];
  for (let poil = 0; poil < poils; poil++) {
    const ecart = (poil / (poils - 1)) * 2 - 1,
      rythme = 14 + hasard(poil) * 30,
      decalage = hasard(poil + 90) * 6.28,
      longueur = 1 - hasard(poil + 40) * 0.12;
    let pose = false;
    for (let i = 0; i <= pas; i++) {
      const s = i / pas,
        secheresse = 0.95 * borner((s - 0.3) / 0.7) ** 1.4 + 0.3 * Math.abs(ecart) ** 3,
        encre = 0.5 + 0.5 * Math.sin(s * rythme + decalage);
      if (s > longueur || (s > 0.06 && encre < secheresse)) {
        pose = false;
        continue;
      }
      const a = ((DEPART + s * TOUR - Math.abs(ecart) * 3) * Math.PI) / 180,
        r = 100 + 1.6 * Math.sin(s * 5.5) + ecart * (14 - 6 * s) * epaisseur;
      couches[poil % 3] += (pose ? "L" : "M") + ecrire(Math.cos(a) * r, Math.sin(a) * r);
      pose = true;
    }
  }
  return couches;
}
const gardes = new Map<string, string[]>();
function garder(poils: number, pas: number, epaisseur: number) {
  const cle = `${poils} ${epaisseur}`;
  if (!gardes.has(cle)) gardes.set(cle, brosser(poils, pas, epaisseur));
  return gardes.get(cle)!;
}
/** epaisseur : 1 au départ, réglable. */
export const enso = (epaisseur: number) => garder(24, 40, epaisseur);
/** Le même en quelques poils, pour entourer chaque personne du Cercle. */
export const petitEnso = (epaisseur: number) => garder(6, 26, epaisseur).join("");
