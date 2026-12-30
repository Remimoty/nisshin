import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Daruma } from "../animations/logos/Daruma";
import { Eveil } from "../animations/logos/Eveil";
import type { Style } from "../outils/journal";

/** Arrêts sur image : le daruma n'a qu'un œil peint, l'éveil garde son chapeau baissé. */
const EN_ATTENTE = { daruma: 1.9, eveil: 1.25 };
const TAILLE = 120;

/**
 * L'emblème choisi, en texte SVG, pour le centre du widget. Tant que la journée n'est pas bouclée, il attend ; ensuite le
 * daruma ouvre son second œil, et l'éveil relève son chapeau. Le logo d'origine garde le soleil : rien à rendre.
 */
export function embleme({ logo, dar }: Style, bouclee: boolean, { encre, accent }: { encre: string; accent: string }) {
  if (logo == "origine") return undefined;
  const hote = document.createElement("div"),
    racine = createRoot(hote);
  flushSync(() =>
    racine.render(
      logo == "daruma" ? (
        <Daruma couleur={dar} t={bouclee ? undefined : EN_ATTENTE.daruma} />
      ) : (
        <Eveil sansAnneau t={bouclee ? undefined : EN_ATTENTE.eveil} />
      ),
    ),
  );
  const svg = hote.innerHTML;
  racine.unmount();
  // Une image isolée ne connaît ni les couleurs de la page, ni celle du texte autour.
  return svg
    .replace(
      "<svg ",
      `<svg x="${-TAILLE / 2}" y="${-TAILLE / 2}" width="${TAILLE}" height="${TAILLE}" color="${encre}" `,
    )
    .replaceAll("var(--sun)", accent);
}
