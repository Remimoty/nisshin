import { terminee } from "./avancement";
import { aujourdhui } from "./dates";
import { habitudesDe, routineFinie } from "./habitudes";
import { FICTIF, type Journal } from "./journal";
import { tr } from "./langue";
import { FAMILLES, messagesAVenir, TEXTES, type Famille } from "./messages";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { etapesDe } from "./panneaux";
import { telephone, useTelephone } from "./telephone";

/* Les rappels, trois par jour au plus. C'est Android qui les montre ; il se tait si la journée est déjà remplie.
   Rien du journal n'y apparaît, sauf si la personne demande des rappels personnels. Une page web, elle, ne sait pas prévenir seule. */

export const MAXIMUM = 3;
export const rappelsPossibles = !!telephone?.rappels;

interface Reglage {
  actifs: boolean;
  heures: string[];
  /** Ce que les rappels peuvent citer ; vide : des phrases neutres. */
  familles: Famille[];
}
function charger(): Reglage {
  try {
    const { actifs, heures, familles = [] } = JSON.parse(seRappeler("rappels") ?? "");
    if (Array.isArray(heures) && heures.length)
      return { actifs: !!actifs, heures, familles: familles.filter((f: string) => Object.hasOwn(FAMILLES, f)) };
  } catch {
    // Jamais réglé.
  }
  return { actifs: false, heures: ["21:00"], familles: [] };
}
const rappels = creerMagasin(charger());

export function useRappels() {
  useTelephone();
  return rappels.utiliser();
}
export const rappelsActifs = () => rappels.lire().actifs && !!telephone?.rappelsPermis?.();

export function reglerLesRappels(partie: Partial<Reglage>, j: Journal) {
  rappels.changer(partie);
  retenir("rappels", JSON.stringify(rappels.lire()));
  if (partie.actifs && !telephone?.rappelsPermis?.()) telephone?.rappelsAutoriser?.();
  envoyerLesRappels(j);
}

/** Tout ce qui se remplit chaque jour l'est. */
function journeeFaite(j: Journal) {
  const jour = aujourdhui(),
    etapes = etapesDe(j);
  return (
    (etapes.length > 0 || habitudesDe(j, jour).length > 0) &&
    etapes.every(tuile => terminee(j, jour, tuile)) &&
    (!habitudesDe(j, jour).length || routineFinie(j, jour))
  );
}

let dernier = "";
/** Donne à Android les heures, les textes, et la date si la journée est déjà faite. */
export function envoyerLesRappels(j: Journal) {
  if (FICTIF || !telephone?.rappels) return;
  const { actifs, heures, familles } = rappels.lire(),
    contenu = JSON.stringify({
      heures: actifs ? heures.slice(0, MAXIMUM) : [],
      faite: journeeFaite(j) ? aujourdhui() : "",
      canal: tr("Rappels"),
      textes: TEXTES.map(tr),
      messages: actifs && familles.length ? messagesAVenir(j, familles, MAXIMUM) : {},
    });
  if (contenu == dernier) return;
  dernier = contenu;
  telephone.rappels(contenu);
}
