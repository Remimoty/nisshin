import type { Reponse } from "./journal";
import { aujourdhui, decaler, moisDe } from "./dates";
import { hasard, motDuJour } from "./duJour";
import { faitesCetteSemaine, habitudesDe, tableauDuMois } from "./habitudes";
import { reponses, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { anniversairesDu, direLAnniversaire } from "./anniversaires";
import { lienDe } from "./liens";
import { BIBLIOTHEQUE, BILAN, CALENDRIER, CERCLE, HABITUDES, LIVRE } from "./pages";
import { saisonDe } from "./livre";
import { montre } from "./panneaux";

/* Les phrases des rappels personnels, puisées dans le journal. Que du positif : on ne ressort ni une mauvaise journée ni
   une émotion difficile, et on ne reproche jamais rien. */

/** Chaque famille a son nom, son dessin, et la page que son rappel ouvre. */
const DEFINITIONS = {
  anniversaires: ["Anniversaires", "gateau", CERCLE],
  souvenirs: ["Mes bons moments", "etoile", CALENDRIER],
  lieux: ["Où j'étais", "lieu", CALENDRIER],
  reves: ["Mes rêves", "reve", CALENDRIER],
  proches: ["Mes proches", "message", CERCLE],
  habitudes: ["Mes habitudes", "boucle", HABITUDES],
  projets: ["Mes projets", "cible", "Tuiles"],
  biblio: ["Mes films et mes lectures", "film", BIBLIOTHEQUE],
  bilan: ["Le bilan du dimanche", "bilan", BILAN],
  livre: ["Mon livre de saison", "lecture", LIVRE],
  curiosites: ["Une curiosité", "idee", "Accueil"],
} as const;
export type Famille = keyof typeof DEFINITIONS;
export const FAMILLES = Object.keys(DEFINITIONS) as Famille[];
export const nomDeFamille = (f: Famille) => DEFINITIONS[f][0];
export const dessinDe = (f: Famille) => DEFINITIONS[f][1];

export interface Message {
  texte: string;
  /** Son dessin ; aucun pour une phrase neutre. */
  famille?: Famille;
  page: string;
  /** À dire même si la journée est déjà remplie. */
  toujours?: boolean;
}

const JOURS_D_AVANCE = 14;
/** On rejoue aussi les jours passés, pour ne pas redire demain ce qui vient d'être dit. */
const JOURS_REJOUES = 21;
/** Jours avant de redire la même chose. Une personne ou une œuvre ne revient pas avant trois semaines. */
const repos = (famille: Famille) => (famille == "proches" || famille == "biblio" ? 21 : 7);
/** Le nombre de semaines change, mais c'est toujours la même phrase. */
const sansChiffres = (texte: string) => texte.replace(/\d+/g, "");

const court = (texte: string, n = 90) => {
  const propre = texte.trim().replace(/\s+/g, " ");
  return propre.length > n ? propre.slice(0, n).replace(/\s+\S*$/, "") + "…" : propre;
};
const texteDe = (r: Reponse | undefined) => (typeof r == "string" && r.trim().length > 3 ? court(r) : "");

/** Il y a une semaine, un mois, trois mois, un an. */
const REGARDS: [number, string, string][] = [
  [7, "Il y a une semaine", "A week ago"],
  [30, "Il y a un mois", "A month ago"],
  [91, "Il y a trois mois", "Three months ago"],
  [365, "Il y a un an", "A year ago"],
];
const BONS_MOMENTS: [string, string][] = [
  ["men", "Petit bonheur du jour"],
  ["bil", "Meilleur moment"],
  ["bil", "Ce qui m'a rendu heureux"],
  ["bil", "Ce dont je suis fier"],
];

function souvenirs(j: Journal, jour: string) {
  return REGARDS.flatMap(([n, fr, en]) => {
    const alors = decaler(jour, -n),
      note = reponses(j, alors, "bil")["Note de la journée"] as number | undefined;
    if (note != null && note < 6) return [];
    return BONS_MOMENTS.flatMap(([theme, champ]) => {
      const texte = texteDe(reponses(j, alors, theme)[champ]);
      return texte ? [`${frEn(fr, en)} : « ${texte} »`] : [];
    }).slice(0, 1);
  });
}

/** Un endroit où l'on était, si l'on ne s'y est pas ennuyé. */
const lieux = (j: Journal, jour: string) =>
  REGARDS.slice(1).flatMap(([n, fr, en]) => {
    const r = reponses(j, decaler(jour, -n), "sor"),
      endroit = texteDe(r["Nom, ville, type, description"]),
      sortie = texteDe(r["Activité, lieu, ville, personnes"]);
    if (endroit && ((r["Note du lieu"] as number) ?? 10) >= 6)
      return [frEn(`${fr}, tu découvrais : « ${endroit} »`, `${en}, you discovered: “${endroit}”`)];
    if (sortie && ((r["Appréciation"] as number) ?? 10) >= 6)
      return [frEn(`${fr}, tu étais de sortie : « ${sortie} »`, `${en}, you were out: “${sortie}”`)];
    return [];
  });

const reves = (j: Journal, jour: string) =>
  REGARDS.slice(1).flatMap(([n, fr, en]) => {
    const r = reponses(j, decaler(jour, -n), "som"),
      reve = texteDe(r["Description du rêve"]),
      cauchemar = (r["Type de rêve"] as string[] | undefined)?.includes("Cauchemar");
    return reve && !cauchemar ? [frEn(`${fr}, tu rêvais : « ${reve} »`, `${en}, you dreamt: “${reve}”`)] : [];
  });

const PROCHES = ["Famille proche", "Meilleurs amis", "Amis proches"];
function proches(j: Journal, jour: string) {
  if (!montre(j, "cercle")) return [];
  const vus: Record<string, string> = {};
  for (const [quand, rencontres] of Object.entries(j.meet ?? {}))
    for (const { name } of rencontres) if (quand > (vus[name] ?? "")) vus[name] = quand;
  return (j.people ?? [])
    .filter(p => !p.tait && !p.mort && !p.cache && (PROCHES.includes(lienDe(p)) || p.prio == 3))
    .flatMap(({ name }) => {
      const jours = vus[name] ? Math.round((Date.parse(jour) - Date.parse(vus[name])) / 86_400_000) : null;
      if (jours == null)
        return [frEn(`Et si tu envoyais un petit mot à ${name} ?`, `How about a quick message to ${name}?`)];
      if (jours < 14) return [];
      const semaines = Math.round(jours / 7);
      return [
        frEn(
          `Un petit message à ${name} ? Ton journal n'en parle plus depuis ${semaines} semaines.`,
          `${name} was last in your journal ${semaines} weeks ago. A quick message?`,
        ),
      ];
    });
}

function habitudes(j: Journal, jour: string) {
  if (!montre(j, "habitudes")) return [];
  const { poses } = tableauDuMois(j, moisDe(jour)),
    phrases = habitudesDe(j, jour).flatMap(h => {
      const reste = h.fois - faitesCetteSemaine(j, h, jour);
      if (h.fois == 7 || reste != 1) return [];
      return [
        frEn(`${h.nom} : encore une fois et ta semaine est tenue.`, `${h.nom}: once more and your week is complete.`),
      ];
    });
  // Le début du mois n'a encore rien à montrer.
  if (poses > 5)
    phrases.push(
      frEn(
        `Ton tableau du mois compte ${poses} coups de pinceau. Va le voir.`,
        `This month's painting has ${poses} strokes. Have a look.`,
      ),
    );
  return phrases;
}

function projets(j: Journal, jour: string) {
  const phrases: string[] = [],
    voulu = texteDe(reponses(j, decaler(jour, -1), "bil")["Demain je veux"]);
  if (voulu) phrases.push(frEn(`Hier, tu voulais : « ${voulu} »`, `Yesterday, you wanted: “${voulu}”`));
  for (let n = 2; n < 60; n++) {
    const suite = texteDe(reponses(j, decaler(jour, -n), "obj")["Progression et prochaine étape"]);
    if (!suite) continue;
    phrases.push(
      frEn(`Ton projet, là où tu l'as laissé : « ${suite} »`, `Your project, where you left it: “${suite}”`),
    );
    break;
  }
  return phrases;
}

function biblio(j: Journal, jour: string) {
  if (!montre(j, "biblio")) return [];
  return (j.lib ?? []).flatMap(({ type, title, status, note, log }) => {
    const dernier = Object.keys(log).sort().at(-1),
      titre = court(title, 50);
    if (status == "En cours")
      return !dernier || dernier < decaler(jour, -4)
        ? [frEn(`Tu en es où dans « ${titre} » ?`, `Where are you in “${titre}”?`)]
        : [];
    // Vu il y a peu : trop tôt pour le revoir.
    if (note != 5 || (dernier && dernier > decaler(jour, -60))) return [];
    return [
      type == "Livre"
        ? frEn(
            `Tu avais mis 5 étoiles à « ${titre} ». Envie de le rouvrir ?`,
            `You gave “${titre}” 5 stars. Open it again?`,
          )
        : type == "Album"
          ? frEn(
              `Tu avais mis 5 étoiles à « ${titre} ». On le réécoute ?`,
              `You gave “${titre}” 5 stars. Play it again?`,
            )
          : frEn(
              `Tu avais mis 5 étoiles à « ${titre} ». On le revoit ?`,
              `You gave “${titre}” 5 stars. Watch it again?`,
            ),
    ];
  });
}

const curiosites = (_: Journal, jour: string) => {
  const { mot, sens } = motDuJour(jour);
  return [frEn(`Le mot du jour : ${mot}. ${sens}`, `Word of the day: ${mot}. ${sens}`)];
};

/** Ceux qui ont leur jour à eux ne se tirent pas au sort. */
type AuHasard = Exclude<Famille, "anniversaires" | "bilan" | "livre">;
const PUISER: Record<AuHasard, (j: Journal, jour: string) => string[]> = {
  souvenirs,
  proches,
  habitudes,
  lieux,
  reves,
  projets,
  biblio,
  curiosites,
};

/** Des phrases toutes faites, sans rien de personnel. */
export const TEXTES = [
  "Une minute pour ta journée ?",
  "Qu'est-ce que tu veux garder d'aujourd'hui ?",
  "Ta journée t'attend, à ton rythme.",
  "Un mot sur aujourd'hui, même court.",
  "Il s'est passé quoi de bien aujourd'hui ?",
];

/** Le jour même, au premier rappel ; et la veille, au dernier, pour avoir le temps d'y penser. */
function anniversaire(j: Journal, jour: string, premier: boolean, dernier: boolean) {
  const phrase = (dans: number) => {
    const quand = decaler(jour, dans),
      fetes = anniversairesDu(j, quand).filter(p => !p.tait);
    return fetes.length ? fetes.map(p => direLAnniversaire(p, quand, dans)).join(". ") + "." : "";
  };
  return (premier && phrase(0)) || (dernier && phrase(1)) || "";
}

/**
 * Les phrases des deux prochaines semaines, une par heure de rappel. Les anniversaires passent d'abord, puis le bilan du
 * dimanche ; sinon chaque jour change de famille. Un rappel sur quatre reste neutre, comme ce qui manque de matière. Le
 * même journal donne toujours les mêmes phrases.
 */
export function messagesAVenir(j: Journal, familles: Famille[], heures: string[]): Record<string, Message[]> {
  const plan: Record<string, Message[]> = {},
    auHasard = familles.filter(f => f in PUISER) as AuHasard[],
    /** Le rang du jour où chaque phrase a été dite pour la dernière fois. */
    dites = new Map<string, number>(),
    dansLOrdre = heures.toSorted(),
    premier = heures.indexOf(dansLOrdre[0]),
    dernier = heures.indexOf(dansLOrdre.at(-1)!);
  for (let n = -JOURS_REJOUES; n < JOURS_D_AVANCE; n++) {
    const jour = decaler(aujourdhui(), n),
      ordre = auHasard.toSorted((a, b) => hasard(jour + a) - hasard(jour + b));
    const phrases = heures.map((_, rang): Message => {
      const neutre = { texte: tr(TEXTES[(hasard(jour) + rang) % TEXTES.length]), page: "Tuiles" },
        dire = (famille: Famille, texte: string, reste?: Partial<Message>) => ({
          ...{ texte, famille, page: DEFINITIONS[famille][2] },
          ...reste,
        });
      if (familles.includes("anniversaires")) {
        const fete = anniversaire(j, jour, rang == premier, rang == dernier);
        if (fete) return dire("anniversaires", fete, { toujours: true });
      }
      if (familles.includes("bilan") && rang == dernier && new Date(jour + "T12:00").getDay() == 0)
        return dire("bilan", tr("C'est dimanche : ta semaine tient en une page. On la regarde ?"), { toujours: true });
      // La saison finit ce soir : son livre est complet.
      if (familles.includes("livre") && rang == dernier && saisonDe(jour).fin == jour)
        return dire(
          "livre",
          frEn(
            `La saison se termine. Ton livre « ${saisonDe(jour).nom} » est prêt.`,
            `The season is ending. Your “${saisonDe(jour).nom}” book is ready.`,
          ),
          { toujours: true },
        );
      if (hasard("neutre" + jour + rang) % 4 == 0) return neutre;
      for (const famille of ordre.splice(0)) {
        const neuves = PUISER[famille](j, jour).filter(t => n - (dites.get(sansChiffres(t)) ?? -99) > repos(famille));
        if (!neuves.length) continue;
        ordre.push(...auHasard.filter(f => f != famille));
        const texte = neuves[hasard(jour + rang + famille) % neuves.length];
        dites.set(sansChiffres(texte), n);
        return dire(famille, texte);
      }
      return neutre;
    });
    if (n >= 0) plan[jour] = phrases;
  }
  return plan;
}
