import { journal } from "../outils/journal";
import { auCalme } from "./reglage";

let doigt = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", e => (doigt = { x: e.clientX, y: e.clientY }), true);

/** Animation entre les pages, au choix dans les réglages. sens : 1 vers la suite, -1 en arrière. */
export function animerLaPage(sens: number) {
  const page = document.querySelector("main")!,
    { anim } = journal();
  document.querySelector(".pane")?.remove();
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
