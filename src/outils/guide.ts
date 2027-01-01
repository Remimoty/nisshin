import { garder, useGarde } from "./magasin";
import { oublier, retenir, seRappeler } from "./memoire";
import { tr } from "./langue";

/* Apprendre l'app : une visite de quelques bulles au tout début, un mot la première fois qu'on ouvre une grande page, et un guide complet
   dans les réglages. Ce qui est vu se retient sur ce téléphone, pas dans le journal. Les textes sont dans donnees/guide.ts. */

/** La visite attend quelqu'un qui n'a encore rien écrit. */
const A_FAIRE = "visite",
  /** Les mots de première fois sont allumés, et ceux déjà lus. */
  MOTS = "motsAllumes",
  LUS = "motsLus";

export const preparerLaVisite = () => {
  retenir(A_FAIRE, 1);
  retenir(MOTS, 1);
};
export const visiteAttendue = () => seRappeler(A_FAIRE) == "1";

const ETAPE = "étape de la visite";
/** La bulle en cours ; -1 quand il n'y a pas de visite. */
export const useEtape = () => useGarde(ETAPE, -1);
export const lancerLaVisite = () => garder(ETAPE, 0);
/** passee : elle n'en voulait pas. Les mots de première fois non plus, alors ; ils se rallument dans le guide. */
export function finirLaVisite(passee: boolean) {
  garder(ETAPE, -1);
  if (passee && visiteAttendue()) retenir(MOTS, 0);
  oublier(A_FAIRE);
}

/** Les pages dont le mot a été lu. null : les mots sont éteints, comme pour tous ceux qui connaissent déjà l'app. */
const lus = () => (seRappeler(MOTS) == "1" ? (seRappeler(LUS) ?? "").split(",") : null);
const CHANGE = "mots de première fois";
export function useMots() {
  // Redessine ce qui en dépend ; la valeur, elle, se relit toujours dans la mémoire.
  const [, secouer] = useGarde(CHANGE, 0);
  return {
    allumes: !!lus(),
    aLire: (page: string) => !!lus() && !lus()!.includes(page),
    lire(page: string) {
      retenir(LUS, [...(lus() ?? []), page].join());
      secouer(Date.now());
    },
    /** Rallumés, ils reviennent tous. */
    regler(oui: boolean) {
      retenir(MOTS, oui ? 1 : 0);
      oublier(LUS);
      secouer(Date.now());
    },
  };
}

const visible = (e: Element) => e.getClientRects().length > 0;
/**
 * Un endroit de la page : « @Calendrier » par son nom pour un lecteur d'écran, « =Budget » par le début de son texte, sinon un sélecteur.
 * Ainsi, il se retrouve aussi dans un univers, qui dessine tout autrement, et en anglais.
 */
export function trouver(cible: string, dans = "main"): HTMLElement | undefined {
  const mot = tr(cible.slice(1)),
    tous = (selecteur: string) =>
      [...document.querySelectorAll<HTMLElement>(`:is(${dans}) :is(${selecteur})`)].filter(visible);
  return cible[0] == "@"
    ? tous("[aria-label]").find(e => e.ariaLabel == mot || e.getAttribute("aria-label") == mot)
    : cible[0] == "="
      ? tous("button,h3,summary,.lab,.rangee").find(e => e.textContent.trim().startsWith(mot))
      : tous(cible)[0];
}

/** Le temps que la page arrive, et se pose. */
const ARRIVEE = 450,
  PATIENCE = 2_500;
const attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));
/** Entoure un endroit un instant, pour qu'on sache où regarder. Le tour a un nom, que l'essai « guide » attend. */
export async function entourer(cible: string) {
  await attendre(ARRIVEE);
  const fin = Date.now() + PATIENCE;
  let endroit = trouver(cible);
  while (!endroit && Date.now() < fin) {
    await attendre(100);
    endroit = trouver(cible);
  }
  if (!endroit) return;
  const { top, bottom } = endroit.getBoundingClientRect();
  if (top < 90 || bottom > innerHeight - 120)
    endroit.scrollIntoView({ block: bottom - top > innerHeight / 2 ? "start" : "center" });
  const trait = `2px solid ${getComputedStyle(document.body).getPropertyValue("--dawn") || "orange"}`;
  endroit.animate(
    [
      { outline: trait, outlineOffset: "5px" },
      { outline: trait, outlineOffset: "5px", offset: 0.8 },
      { outline: "2px solid transparent", outlineOffset: "5px" },
    ],
    { duration: 2_800, id: "montre-moi" },
  );
}
