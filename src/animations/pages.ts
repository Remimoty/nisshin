import { animate } from "motion/react";
import { journal, type Style } from "../outils/journal";
import { habiller } from "../outils/univers";
import { hasard } from "./pinceau";
import { auCalme } from "./reglage";
import { faireDeferler } from "./vague";

let doigt = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", e => (doigt = { x: e.clientX, y: e.clientY }), true);

/** Tant que la personne n'a rien choisi, l'encre a sa vague, et les autres mouvements la vitre floutée. */
export const animationChoisie = ({ anim, mouv }: Style) => anim ?? (mouv == "encre" ? "vague" : "");

/** Animation entre les pages, au choix dans les réglages. sens : 1 vers la suite, -1 en arrière. */
export function animerLaPage(sens: number) {
  const page = document.querySelector("main")!,
    anim = animationChoisie(habiller(journal()));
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
  if (anim == "pinceau") return peindreLaPage(sens);
  if (anim == "vague") return faireDeferler(sens);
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

/** Les poils du pinceau, d'un bord à l'autre de l'écran. */
const POILS = Array.from({ length: 96 }, (_, i) => {
  const place = i / 95;
  return {
    place,
    // Le pinceau est bombé : son milieu passe d'abord. Ses mèches se séparent à peine.
    retard: 0.16 * (2 * place - 1) ** 2 + 0.012 * Math.sin(place * 23 + 1) + 0.018 * hasard(i),
    // Certains poils n'ont presque plus d'encre : le papier se voit entre les autres.
    encre: hasard(i + 300) > 0.8 ? 0.08 : 0.3 + 0.4 * hasard(i + 600),
    groupe: Math.floor(hasard(i + 900) * 3),
  };
});
const EPAISSEURS = [0.55, 0.95, 1.5];

/**
 * Un seul coup de pinceau, large comme l'écran, découvre la page : vers le bas pour avancer, vers le haut pour revenir.
 * Derrière la pointe, l'encre encore humide s'efface en séchant.
 */
function peindreLaPage(sens: number) {
  const l = innerWidth,
    h = innerHeight,
    pas = l / (POILS.length - 1),
    voile = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  voile.setAttribute("class", "voile");
  voile.setAttribute("aria-hidden", "true");
  if (sens < 0) voile.style.transform = "scaleY(-1)";
  voile.innerHTML =
    `<linearGradient id="encre" gradientUnits="userSpaceOnUse" x1="0" x2="0"><stop stop-color="var(--ink)" stop-opacity="0"/>` +
    `<stop offset=".55" stop-color="var(--ink)" stop-opacity=".28"/><stop offset="1" stop-color="var(--ink)" stop-opacity=".82"/></linearGradient>` +
    `<path fill="var(--bg)"/><g stroke="url(#encre)" stroke-linecap="round">${EPAISSEURS.map(e => `<path stroke-width="${pas * e}"/>`).join("")}</g>`;
  document.body.append(voile);
  const degrade = voile.querySelector("linearGradient")!,
    [reste, ...traits] = voile.querySelectorAll("path");
  // La main n'est pas une règle : le trait ondule un peu.
  const onduler = (x: number, y: number) => x + 12 * Math.sin((y / h) * 3.6 + 0.6);
  animate(0.04, 1.75, {
    duration: 0.95,
    // Elle se pose, file, puis ralentit à peine en levant le pinceau.
    ease: [0.35, 0.1, 0.55, 0.95],
    onUpdate(k) {
      let bord = "";
      const encre = ["", "", ""];
      for (const poil of POILS) {
        const y = (k - poil.retard) * h,
          x = onduler(poil.place * l, y);
        bord += `L${x.toFixed(1)} ${y.toFixed(1)}`;
        const haut = y - poil.encre * h,
          milieu = (y + haut) / 2;
        encre[poil.groupe] +=
          `M${x.toFixed(1)} ${(y + 2).toFixed(1)}Q${onduler(poil.place * l, milieu).toFixed(1)} ${milieu.toFixed(1)} ${onduler(poil.place * l, haut).toFixed(1)} ${haut.toFixed(1)}`;
      }
      reste.setAttribute("d", `M-30 ${h + 20}V${((k - POILS[0].retard) * h).toFixed(1)}${bord}H${l + 30}V${h + 20}Z`);
      degrade.setAttribute("y1", String((k - 0.62) * h));
      degrade.setAttribute("y2", String(k * h));
      traits.forEach((trait, i) => trait.setAttribute("d", encre[i]));
    },
    onComplete: () => voile.remove(),
  });
}
