import { aRappeler, nomDuDomaine } from "./carnet";
import { aujourdhui, decaler } from "./dates";
import { habitudesDe, routineFinie } from "./habitudes";
import { FICTIF, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { PICTOS } from "../donnees/pictos";
import { dessinDe, FAMILLES, messagesAVenir, TEXTES, type Famille, type Message } from "./messages";
import { photographier } from "./photographier";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { avancementDuJour, estBref } from "./journee";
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
  /** Vibrer franchement, même si le téléphone ne le fait pas pour les autres : utile à qui n'entend pas. */
  vibre?: boolean;
  /** Dire ce qui est à refaire dans le carnet de santé, même sans les autres rappels. */
  sante?: boolean;
}
function charger(): Reglage {
  try {
    const { actifs, heures, familles = [], vibre, sante } = JSON.parse(seRappeler("rappels") ?? "");
    if (Array.isArray(heures) && heures.length)
      return {
        actifs: !!actifs,
        heures,
        familles: FAMILLES.filter(f => familles.includes(f)),
        vibre: !!vibre,
        sante: !!sante,
      };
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
  if ((partie.actifs || partie.sante) && !telephone?.rappelsPermis?.()) telephone?.rappelsAutoriser?.();
  envoyerLesRappels(j);
}

/** Tout ce qui se remplit chaque jour l'est. */
function journeeFaite(j: Journal) {
  const jour = aujourdhui(),
    faites = avancementDuJour(j, jour);
  // Un jour de travail, trois réponses suffisent : pas de rappel pour les habitudes.
  if (estBref(j, jour)) return faites.every(Boolean);
  return (
    (faites.length > 0 || habitudesDe(j, jour).length > 0) &&
    faites.every(Boolean) &&
    (!habitudesDe(j, jour).length || routineFinie(j, jour))
  );
}

/** Les dessins des rappels, en images qu'Android sait montrer. Préparés une fois, quand les rappels personnels servent. */
let images: Record<string, string> = {},
  enPreparation = false;
async function preparerLesImages(j: Journal) {
  if (enPreparation) return;
  enPreparation = true;
  const faites = await Promise.all(
    FAMILLES.map(async f => [
      f,
      await photographier(
        `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-6 -6 36 36" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="18" fill="#ee5a3f" stroke="none"/>${PICTOS[dessinDe(f)]}</svg>`,
      ),
    ]),
  );
  images = Object.fromEntries(faites);
  envoyerLesRappels(j);
}

/** L'heure du rappel de santé, quand il est seul : assez tard pour appeler un cabinet. */
const HEURE_DU_CARNET = "10:00";
/** Ajoute ce qui est à refaire, au premier rappel du jour. */
function avecLeCarnet(
  j: Journal,
  messages: Record<string, (Message | null)[]>,
  heures: string[],
  voulu: boolean,
): Record<string, (Message | null)[]> {
  if (!voulu || !heures.length) return messages;
  const rang = heures.indexOf(heures.toSorted()[0]),
    tous = { ...messages };
  for (let n = 0; n < 60; n++) {
    const jour = decaler(aujourdhui(), n),
      soins = aRappeler(j, jour);
    if (!soins.length) continue;
    const texte =
        frEn("Carnet de santé, à refaire : ", "Health record, due again: ") +
        soins.map(s => nomDuDomaine(s.d)).join(", ") +
        ".",
      avant = tous[jour]?.[rang];
    tous[jour] = heures.map((_, i) =>
      i != rang
        ? (tous[jour]?.[i] ?? null)
        : // Un anniversaire le même jour : les deux se disent.
          { texte: avant?.toujours ? avant.texte + " " + texte : texte, page: "Carnet", toujours: true },
    );
  }
  return tous;
}

let dernier = "";
/** Donne à Android les heures, les textes, et la date si la journée est déjà faite. */
export function envoyerLesRappels(j: Journal) {
  if (FICTIF || !telephone?.rappels) return;
  const { actifs, heures, familles, vibre, sante } = rappels.lire(),
    voulues = actifs ? heures.slice(0, MAXIMUM) : sante ? [HEURE_DU_CARNET] : [],
    personnels = actifs && familles.length > 0,
    contenu = JSON.stringify({
      heures: voulues,
      // Sans les autres rappels, un jour sans rien à dire reste silencieux.
      seul: !actifs,
      faite: journeeFaite(j) ? aujourdhui() : "",
      canal: tr("Rappels"),
      vibre: !!vibre,
      textes: TEXTES.map(tr),
      messages: avecLeCarnet(j, personnels ? messagesAVenir(j, familles, voulues) : {}, voulues, !!sante),
      images: personnels ? images : {},
    });
  if (contenu == dernier) return;
  dernier = contenu;
  telephone.rappels(contenu);
  // Sans images, les rappels marchent déjà : elles suivent dès qu'elles sont prêtes.
  if (personnels) preparerLesImages(j).catch(() => {});
}
