import { animate } from "motion/react";
import { journal, type Style } from "../outils/journal";
import { hasard } from "./pinceau";
import { auCalme } from "./reglage";

let doigt = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", e => (doigt = { x: e.clientX, y: e.clientY }), true);

/** Tant que la personne n'a rien choisi, l'encre a son coup de pinceau, et les autres mouvements la vitre floutée. */
export const animationChoisie = ({ anim, mouv }: Style) => anim ?? (mouv == "encre" ? "pinceau" : "");

/** Animation entre les pages, au choix dans les réglages. sens : 1 vers la suite, -1 en arrière. */
export function animerLaPage(sens: number) {
  const page = document.querySelector("main")!,
    anim = animationChoisie(journal());
  document.querySelectorAll(".pane, .voile").forEach(e => e.remove());
  page.getAnimations().forEach(a => a.cancel());
  if (auCalme() || anim == "none") return;
  if (!anim) {
    // Une vitre floutée se pose sur la nouvelle page, puis s'efface.
    const vitre = document.createElement("div");
    vitre.className = "pane";
    document.body.append(vitre);
    setTimeout(() => vitre.remove(), 600);
    return;
  }
  if (anim == "pinceau") return peindreLaPage();
  // Le soleil se lève à l'endroit touché.
  const soleil = (taille: string) =>
      `circle(${taille} at ${doigt.x - page.offsetLeft}px ${doigt.y - page.offsetTop}px)`,
    etapes: Record<string, Keyframe[]> = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      slide: [
        { opacity: 0, transform: `translateX(${sens * 22}%)` },
        { opacity: 1, transform: "none" },
      ],
      sun: [{ clipPath: soleil("0px") }, { clipPath: soleil("130vmax") }],
    };
  page.animate(etapes[anim], { duration: anim == "sun" ? 650 : 380, easing: "cubic-bezier(0.25, 0.7, 0.3, 1)" });
}

/** Un large pinceau traverse l'écran d'une ligne à l'autre, comme on écrit, et la page apparaît sous son passage. */
function peindreLaPage() {
  const l = innerWidth,
    h = innerHeight,
    lignes = 4,
    haut = h / lignes;
  // Chaque ligne part du bord où finit la précédente ; de légers creux évitent la règle.
  let ligne = `M${-haut * 0.6} ${haut * 0.55}`;
  for (let i = 0; i < lignes; i++) {
    const y = (i + 0.5) * haut,
      [de, a] = i % 2 ? [l, 0] : [0, l],
      dehors = i % 2 ? -haut * 0.5 : l + haut * 0.5;
    ligne += `C${de + (a - de) * 0.3} ${y - haut * 0.16} ${de + (a - de) * 0.7} ${y + haut * 0.16} ${dehors} ${y}`;
    if (i < lignes - 1) ligne += `L${dehors} ${y + haut}`;
  }
  // Des poils fins et décalés donnent au trait un bout effiloché. Chacun garde son retard.
  const POILS = 26,
    poil = (i: number, epais: number) =>
      `<path pathLength="1" d="${ligne}" transform="translate(${(hasard(i) - 0.5) * 60} ${((i + 0.5) / POILS - 0.5) * haut * 1.06})" stroke-width="${haut * epais}"/>`,
    poils = Array.from({ length: POILS }, (_, i) => poil(i, 0.03 + 0.03 * hasard(i + 30))).join(""),
    encre = Array.from({ length: POILS }, (_, i) => poil(i, 0.006 + 0.012 * hasard(i + 90))).join("");
  const voile = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  voile.setAttribute("class", "voile");
  voile.setAttribute("aria-hidden", "true");
  voile.innerHTML =
    `<mask id="pinceau" maskUnits="userSpaceOnUse" x="0" y="0" width="${l}" height="${h}">` +
    `<rect width="${l}" height="${h}" fill="#fff"/>` +
    `<g stroke="#000">${poils}<path pathLength="1" d="${ligne}" stroke-width="${haut * 1.3}"/></g></mask>` +
    `<rect width="${l}" height="${h}" fill="var(--bg)" mask="url(#pinceau)"/>` +
    `<g class="bec">${encre}</g>`;
  document.body.append(voile);
  const traits = [...voile.querySelectorAll("mask path")],
    bec = [...voile.querySelectorAll(".bec path")],
    retard = (i: number) => 0.05 * hasard(i + 200);
  animate(0, 1.08, {
    duration: 0.8,
    ease: [0.3, 0.1, 0.6, 1],
    onUpdate(k) {
      // Le dernier trait, plein, ferme les vides que les poils ont laissés.
      traits.forEach((trait, i) =>
        trait.setAttribute("stroke-dasharray", `${Math.max(0, k - (i == POILS ? 0.09 : retard(i)))} 3`),
      );
      // L'encre encore humide, au bout de chaque poil.
      bec.forEach((trait, i) => {
        const bout = Math.max(0, k - retard(i)),
          long = Math.min(bout, 0.04 + 0.07 * hasard(i + 60));
        trait.setAttribute("stroke-dasharray", `0 ${bout - long} ${long} 3`);
      });
    },
    onComplete: () => voile.remove(),
  });
}
