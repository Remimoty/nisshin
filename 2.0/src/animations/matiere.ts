import { journal } from "../outils/journal";
import type { Point } from "./formes";
import { point } from "./particules";
import { hasard } from "./pinceau";
import { lireFinesse } from "./reglage";

/* La matière de l'app : cadres au pinceau ou en grains, selon « Mouvements ». Le CSS s'en sert comme de pochoirs
   (matiere.css) : la couleur reste celle de la tuile. Dessin de 200 sur 200, dont 40 pour chaque coin. */

/** Un point du cadre arrondi, à la fraction k de son tour, en partant du bas à gauche vers la droite. */
function surLeCadre(k: number, bord: number): Point {
  const rayon = 34,
    droit = 200 - 2 * (bord + rayon),
    quart = (Math.PI / 2) * rayon,
    cote = droit + quart;
  let l = (((k % 1) + 1) % 1) * 4 * cote;
  const n = Math.floor(l / cote);
  l -= n * cote;
  // Le côté du bas ; les trois autres s'en déduisent en tournant.
  const a = Math.max(0, l - droit) / rayon,
    x = -droit / 2 + Math.min(l, droit) + Math.sin(a) * rayon,
    y = droit / 2 + Math.cos(a) * rayon;
  return n == 0 ? [100 + x, 100 + y] : n == 1 ? [100 + y, 100 - x] : n == 2 ? [100 - x, 100 - y] : [100 - y, 100 + x];
}

const pochoir = (contenu: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200" fill="none" stroke="#000">${contenu}</svg>`,
  )}")`;

/** Un seul coup de pinceau qui fait le tour : chargé en bas, sec sur la fin. bordure : épaisseur réglée, 1 au départ. */
function cadreAuPinceau(bordure: number) {
  const poils = 11,
    pas = 90,
    plein = 1.6 + 2.6 * bordure;
  let d = "";
  for (let poil = 0; poil < poils; poil++) {
    const ecart = (poil / (poils - 1)) * 2 - 1,
      longueur = 0.97 - hasard(poil) * 0.06;
    let pose = false;
    for (let i = 0; i <= pas; i++) {
      const s = i / pas,
        epais = plein * (s < 0.25 ? 1 : 1 - 0.62 * Math.min(1, (s - 0.25) / 0.2)),
        sec = 0.62 * Math.max(0, (s - 0.2) / 0.8),
        encre = 0.5 + 0.5 * Math.sin(s * (26 + 40 * hasard(poil + 20)) + 6.28 * hasard(poil + 60));
      if (s > longueur || encre < sec) {
        pose = false;
        continue;
      }
      const [x, y] = surLeCadre(s, plein + 2 + ecart * epais + Math.sin(s * 40) * 0.5);
      d += (pose ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      pose = true;
    }
  }
  return pochoir(`<path stroke-width="${0.4 + plein * 0.17}" stroke-linecap="round" d="${d}"/>`);
}

/** Des grains le long du bord, plus serrés aux coins, et quelques-uns qui s'échappent. */
function cadreEnGrains(bordure: number, quantite: number, taille: number) {
  const n = Math.round(230 * quantite),
    grain = taille * (0.55 + 0.45 * bordure);
  let fins = "",
    gros = "";
  for (let i = 0; i < n; i++) {
    const [x, y] = surLeCadre(
        i / n + hasard(i) * 0.002,
        8 + (hasard(i + 300) - 0.5) * 2.5 * bordure + (hasard(i + 600) > 0.9 ? 6 : 0),
      ),
      auCoin = Math.min(x, 200 - x) < 40 && Math.min(y, 200 - y) < 40;
    if (auCoin || i % 2) fins += point(x, y);
    if (auCoin && i % 3 == 0) gros += point(x, y);
  }
  return pochoir(
    `<g stroke-linecap="square"><path stroke-width="${2.2 * grain}" d="${fins}"/><path stroke-width="${3.6 * grain}" d="${gros}"/></g>`,
  );
}

/** Un trait de pinceau horizontal, pour souligner un titre. */
function soulignement() {
  let d = "";
  for (let poil = 0; poil < 9; poil++) {
    let pose = false;
    for (let i = 0; i <= 50; i++) {
      const s = i / 50,
        encre = 0.5 + 0.5 * Math.sin(s * (14 + 26 * hasard(poil + 5)) + 6.28 * hasard(poil + 9));
      if (encre < 0.9 * Math.max(0, (s - 0.35) / 0.65) || s > 1 - 0.15 * hasard(poil)) {
        pose = false;
        continue;
      }
      d += `${pose ? "L" : "M"}${(4 + s * 190).toFixed(1)} ${(100 + (poil - 4) * (1.9 - s * 0.9) + 2 * Math.sin(s * 4)).toFixed(1)}`;
      pose = true;
    }
  }
  return pochoir(`<path stroke-width="2.3" stroke-linecap="round" d="${d}"/>`).replace(
    encodeURIComponent('height="200" viewBox="0 0 200 200"'),
    encodeURIComponent('height="20" viewBox="0 90 200 20" preserveAspectRatio="none"'),
  );
}

let pose = "";
/** Pose les pochoirs dont le CSS a besoin, et les refait quand un réglage les change. */
export function preparerLaMatiere() {
  const { mouv, bw } = journal(),
    { quantite, taille } = lireFinesse(),
    bordure = Math.max(0.2, Math.min(4, bw ?? 1)),
    voulu = [mouv, bordure, quantite, taille].join(" ");
  if (voulu == pose) return;
  pose = voulu;
  const { style } = document.body;
  style.setProperty("--grain", String(taille));
  if (mouv == "encre") {
    style.setProperty("--cadre-encre", cadreAuPinceau(bordure));
    style.setProperty("--trait-encre", soulignement());
  }
  if (mouv == "jarvis") style.setProperty("--cadre-grains", cadreEnGrains(bordure, quantite, taille));
}
