import { animate } from "motion/react";
import { journal } from "../outils/journal";
import { habiller } from "../outils/univers";
import { galet } from "./formes";
import { point } from "./particules";
import { hasard } from "./pinceau";
import { auCalme, lireFinesse } from "./reglage";

/* Ce qui jaillit sous le doigt quand on touche une tuile ou un bouton, selon « Mouvements ». */

interface Touche {
  x: number;
  y: number;
  /** Le bouton touché, tel qu'il est à l'écran. */
  cadre: DOMRect;
  /** 1 pour une tuile, moins pour un petit bouton. */
  force: number;
  graine: number;
}
interface Eclat {
  duree: number;
  opacite: number;
  /** Tracé quand l'éclat a fait la fraction k de son chemin. */
  dessiner: (touche: Touche, k: number) => string;
}

const ronds = (touche: Touche, depart: number, distance: number, rayon: number, k: number) => {
  const { quantite, taille } = lireFinesse(),
    nombre = Math.round(depart * quantite);
  return Array.from({ length: nombre }, (_, i) => {
    const alea = hasard(touche.graine + i),
      a = ((i + alea) / nombre) * 2 * Math.PI,
      loin = distance * (0.5 + alea * 0.8) * k,
      r = rayon * taille * (0.4 + hasard(touche.graine + i + 40)) * (1 - k * 0.7),
      x = touche.x + Math.cos(a) * loin,
      y = touche.y + Math.sin(a) * loin;
    return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  }).join("");
};
const tacheEn = ({ x, y, graine }: Touche, rayon: number, t: number, ampleur: number) =>
  galet(rayon, t, graine, ampleur).replace(
    /(-?[\d.]+) (-?[\d.]+)/g,
    (_, px, py) => `${(+px + x).toFixed(1)} ${(+py + y).toFixed(1)}`,
  );

const ECLATS: Record<string, Eclat> = {
  /** Le bord du bouton se défait en grains, qui filent vers l'extérieur. */
  jarvis: {
    duree: 0.8,
    opacite: 1,
    dessiner({ x, y, cadre, force, graine }, k) {
      const n = Math.round((18 + 52 * force) * lireFinesse().quantite),
        { left, top, width, height } = cadre;
      let d = "";
      for (let i = 0; i < n; i++) {
        const alea = hasard(graine + i),
          l = ((i + alea) / n) * 2 * (width + height),
          [px, py] =
            l < width
              ? [left + l, top]
              : l < width + height
                ? [left + width, top + l - width]
                : l < 2 * width + height
                  ? [left + l - width - height, top + height]
                  : [left, top + l - 2 * width - height],
          loin = Math.hypot(px - x, py - y) || 1,
          elan = (14 + 60 * alea * force) * k,
          tourne = 10 * Math.sin(i + k * 5) * k;
        d += point(px + ((px - x) / loin) * elan + tourne, py + ((py - y) / loin) * elan - tourne);
      }
      return d;
    },
  },
  /** Une goutte d'encre tombe et éclabousse. */
  encre: {
    duree: 0.8,
    opacite: 0.75,
    dessiner: (touche, k) =>
      tacheEn(touche, (14 + 44 * touche.force) * (0.2 + 0.8 * k), k * 2, 0.22) +
      ronds(touche, 9, 34 + 62 * touche.force, 3 + 3 * touche.force, k),
  },
  /** Une bulle molle gonfle, puis se disperse en gouttes. */
  organique: {
    duree: 0.65,
    opacite: 0.55,
    dessiner: (touche, k) =>
      tacheEn(touche, (12 + 34 * touche.force) * Math.sin(Math.min(1, k * 1.3) * 1.57), k * 6, 0.12) +
      ronds(touche, 6, 40 + 60 * touche.force, 4 + 4 * touche.force, k),
  },
};

export function eclater(bouton: Element, x: number, y: number) {
  const mouvement = habiller(journal()).mouv || "organique",
    eclat = ECLATS[mouvement];
  if (!eclat || auCalme()) return;
  const touche: Touche = {
    x,
    y,
    cadre: bouton.getBoundingClientRect(),
    force: bouton.matches(".tile, .start, .panel") ? 1 : 0.3,
    graine: Math.random() * 1000,
  };
  document.querySelector(".eclat")?.remove();
  const calque = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    trace = document.createElementNS("http://www.w3.org/2000/svg", "path");
  calque.setAttribute("class", "eclat " + mouvement);
  calque.setAttribute("aria-hidden", "true");
  // La couleur du bouton, lue maintenant : la page va peut-être changer.
  calque.style.setProperty("--c", getComputedStyle(bouton).getPropertyValue("--c") || "var(--ink)");
  calque.append(trace);
  document.body.append(calque);
  animate(0, 1, {
    duration: eclat.duree,
    ease: "linear",
    onUpdate(temps) {
      // Vif au départ, puis de plus en plus lent.
      trace.setAttribute("d", eclat.dessiner(touche, 1 - (1 - temps) ** 3));
      trace.setAttribute("opacity", String(eclat.opacite * (1 - temps ** 2)));
    },
    onComplete: () => calque.remove(),
  });
}
