import details from "../donnees/tableaux-dits.txt?raw";
import { climat } from "../donnees/statistiques";
import { bientot, direLAnniversaire } from "./anniversaires";
import { evenementsDu, type Evenement } from "./agenda";
import { aujourdhui, decaler, enDuree, enJour, jourEcrit } from "./dates";
import { hasard, lignes, motDuJour, type OeuvreDuJour } from "./duJour";
import { habitudesDe, faite } from "./habitudes";
import { heureDite } from "./heures";
import { reponses, sommeil, type Journal } from "./journal";
import { enPhrase, frEn, tr } from "./langue";
import type { Phrase } from "./lecture";
import { ciel, type Releve } from "./meteo";
import { operationsDu } from "./budget";
import { queteDe, queteDuJour } from "./quetes";
import { questionDe } from "./questions";

/* Ce que dit la voix : la journée qui commence, d'après l'accueil, et celle qui finit, d'après le journal. Des phrases écrites d'avance, où les mots
   de la personne sont repris tels quels. Ce qui manque ne se dit pas, et ne se reproche jamais. */

/** Ce qu'on peut faire dire : sa clé dans les réglages, son nom, et s'il est allumé d'origine. */
export const DU_MATIN = [
  ["lireMeteo", "Météo", true],
  ["lireAgenda", "Agenda", true],
  ["lireFetes", "Anniversaires", true],
  ["lireOeuvre", "L’œuvre du jour", true],
  ["lireMot", "Mot du jour", true],
  ["lireQuete", "La quête qui attend", false],
] as const;
export const DU_SOIR = [
  ["lireNuit", "Ma nuit", true],
  ["lireHabitudes", "Mes habitudes", true],
  ["lireGens", "Qui j'ai vu", true],
  ["lireQueteFaite", "Ma quête", true],
  ["lireBonheur", "Mon petit bonheur", true],
  ["lireDemain", "Demain", true],
  ["lireTitres", "Films, séries, lectures", false],
  ["lireAppris", "Ce que j'ai appris", false],
  ["lireArgent", "Mes dépenses", false],
] as const;
type Cle = (typeof DU_MATIN)[number][0] | (typeof DU_SOIR)[number][0];
const DEPART = new Map<string, boolean>([...DU_MATIN, ...DU_SOIR].map(([cle, , oui]) => [cle, oui]));
export const seDit = (j: Journal, cle: Cle | "lireMatin" | "lireSoir") =>
  j.pan?.[cle] ? j.pan[cle] != "0" : (DEPART.get(cle) ?? true);

/** La même chose, dite autrement d'un jour à l'autre. */
const varier = (jour: string, ...facons: string[]) => facons[hasard(jour + facons[0]) % facons.length];
const enListe = (noms: string[]) =>
  noms.length < 2 ? (noms[0] ?? "") : noms.slice(0, -1).join(", ") + frEn(" et ", " and ") + noms.at(-1);
const phrase = (x: string) => (/[.!?…]$/.test(x.trim()) ? x.trim() : x.trim() + ".");
/** « Vendredi 1er janvier » */
export const leJour = (jour: string) => jourEcrit(jour).replace(/ 1 /, frEn(" 1er ", " 1 "));
const sansMajuscule = (x: string) => x[0].toLowerCase() + x.slice(1);

/** Ce qu'il y a à voir dans un tableau, pour cadrer dessus. */
export const coeurDuTableau = (fichier: string) => {
  const [x, y] = (lignes(details).find(l => l[0] == fichier)?.[1] ?? "50,40").split(",");
  return `${x}% ${y}%`;
};

/** Les détails d'un tableau, chacun à sa place, et l'anecdote. */
export function direLeTableau({ fichier, titre, peintre, annee, anecdote, genre }: OeuvreDuJour): Omit<Phrase, "ou">[] {
  const quoi = {
      "": frEn("L'œuvre du jour s'appelle", "Today's artwork is called"),
      film: frEn("Le film du jour,", "Today's film,"),
      album: frEn("L'album du jour,", "Today's album,"),
    }[genre ?? ""],
    siens = genre ? [] : lignes(details).filter(l => l[0] == fichier),
    dits = siens.map(([, ou, fr, en]) => ({
      texte: fr == "*" ? phrase(anecdote) : frEn(fr, en),
      point: ou.split(",").map(Number) as [number, number, number],
    }));
  /** « vers 1503 » se dit tel quel ; « 1656 », « en 1656 ». */
  const date = /^\d/.test(annee) ? frEn("en ", "in ") + annee : annee.replace("c. ", "around "),
    auteur = frEn(peintre.replace(/^Le /, "au ").replace(/^(?!au )/, "à "), peintre);
  return [
    {
      texte: `${quoi} ${genre ? frEn("c'est ", "is ") : ""}${phrase(titre)} ${frEn(`On ${genre ? "le" : "la"} doit ${auteur}, ${date}.`, `It is by ${auteur}, ${date}.`)}`,
    },
    ...dits,
    ...(siens.some(l => l[2] == "*") ? [] : [{ texte: phrase(anecdote) }]),
  ];
}

const quand = (e: Evenement) => (e.jour ? "" : frEn(", à ", ", at ") + heureDite(e.debut));
function direLAgenda(evenements: Evenement[]) {
  const suite = evenements.filter(e => (e.jour || e.fin > Date.now()) && e.titre),
    dire = (e: Evenement) => e.titre + quand(e);
  if (!suite.length) return;
  if (suite.length == 1)
    return frEn("Une seule chose à l'agenda : ", "Just one thing on the calendar: ") + phrase(dire(suite[0]));
  if (suite.length < 4)
    return (
      frEn(`${suite.length} choses à l'agenda : `, `${suite.length} things on the calendar: `) +
      phrase(suite.map(dire).join(" ; "))
    );
  return frEn(
    `${suite.length} choses à l'agenda. D'abord : ${phrase(dire(suite[0]))}`,
    `${suite.length} things on the calendar. First: ${phrase(dire(suite[0]))}`,
  );
}

export interface DuMatin {
  releve: Releve | null;
  evenements: Evenement[];
  /** Ce qui est accroché au mur ; rien si l'accueil ne le montre pas. */
  oeuvre?: OeuvreDuJour;
  mot: boolean;
  /** Le Cercle est sous verrou : pas de noms à voix haute. */
  discret: boolean;
}
/** L'accueil, raconté de haut en bas. */
export function raconterLeMatin(j: Journal, { releve: r, evenements, oeuvre, mot, discret }: DuMatin): Phrase[] {
  const jour = aujourdhui(),
    nom = j.name ? " " + j.name : "",
    dites: (Phrase | false | undefined)[] = [
      {
        ou: "jour",
        texte:
          (new Date().getHours() < 18 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening")) +
          nom +
          frEn(". On est ", ". It's ") +
          phrase(frEn(sansMajuscule(leJour(jour)), leJour(jour))),
      },
    ];
  if (seDit(j, "lireMeteo") && r && j.city)
    dites.push({
      ou: "jour",
      texte: frEn(
        `Il fait ${r.degres}° à ${j.city.name}, ${enPhrase(ciel(r).texte)}. De ${r.min} à ${r.max}° aujourd'hui.`,
        `It's ${r.degres}° in ${j.city.name}, ${tr(ciel(r).texte).toLowerCase()}. From ${r.min} to ${r.max}° today.`,
      ),
    });
  const agenda = seDit(j, "lireAgenda") && direLAgenda(evenements);
  if (agenda) dites.push({ ou: "agenda", texte: agenda });
  if (seDit(j, "lireFetes"))
    for (const { personne, dans, jour: le } of bientot(j, jour, 7).slice(0, 2)) {
      if (discret) {
        dites.push({ ou: "fetes", texte: tr("Un anniversaire approche dans ton Cercle.") });
        break;
      }
      dites.push({ ou: "fetes", texte: phrase(direLAnniversaire(personne, le, dans)) });
    }
  if (seDit(j, "lireOeuvre") && oeuvre) dites.push(...direLeTableau(oeuvre).map(p => ({ ...p, ou: "oeuvre" })));
  if (seDit(j, "lireMot") && mot) {
    const { mot: m, sens, exemple } = motDuJour(jour);
    dites.push(
      { ou: "mot", texte: frEn("Le mot du jour : ", "The word of the day: ") + sansMajuscule(m) + ". " + phrase(sens) },
      !!exemple && { ou: "mot", texte: frEn("Par exemple : ", "For example: ") + sansMajuscule(phrase(exemple)) },
    );
  }
  const q = seDit(j, "lireQuete") && queteDuJour(j);
  if (q && q.e != "fait" && q.e != "non")
    dites.push({
      ou: "fin",
      texte:
        q.e == "oui"
          ? frEn("Ta quête, toujours ouverte : ", "Your quest, still open: ") + phrase(sansMajuscule(q.q.nom))
          : tr("Une quête t'attend, cachée sur la page des tuiles."),
    });
  dites.push({
    ou: "fin",
    texte: varier(
      jour,
      tr("Voilà. Passe une belle journée."),
      tr("C'est tout. Belle journée à toi."),
      tr("Voilà pour aujourd'hui. À toi de jouer."),
    ),
  });
  return dites.filter((p): p is Phrase => !!p);
}

/** Un moment de la journée, sur la ligne du soir. */
export interface Moment {
  cle: string;
  picto: string;
  couleur: string;
  titre: string;
  detail: string;
  texte: string;
}
const AU_PLUS = 6,
  /** En dessous, il n'y a pas de quoi raconter. */
  ASSEZ = 3,
  BONS_REVEILS = ["En forme", "Énergie débordante"];

/** La journée était dure : elle se dit en peu de mots, sans la détailler. */
function difficile(j: Journal, jour: string) {
  const note = reponses(j, jour, "bil")["Note de la journée"] as number | undefined,
    humeur = climat(reponses(j, jour, "men").Émotions);
  return (note != null && note < 5) || (note == null && humeur != null && humeur < 4.5);
}

export function momentsDuJour(j: Journal, jour: string): Moment[] {
  const som = reponses(j, jour, "som"),
    nuit = sommeil(som),
    tous: (Moment | false | undefined | null)[] = [],
    dure = difficile(j, jour);
  if (seDit(j, "lireNuit") && nuit && nuit > 120 && !dure) {
    const bien = BONS_REVEILS.includes(String(som["État au réveil"])),
      duree = enDuree(nuit);
    tous.push({
      ...{ cle: "nuit", picto: "lune", couleur: "#5b7fd6" },
      titre: frEn(`${duree} de sommeil`, `${duree} of sleep`),
      detail: bien ? frEn("réveil en forme", "woke up well") : "",
      texte:
        nuit >= 420
          ? frEn(`Tu as bien dormi : ${duree}`, `You slept well: ${duree}`) +
            (bien ? frEn(", et un réveil en forme.", ", and woke up well.") : ".")
          : frEn(`Ta nuit a duré ${duree}.`, `Your night lasted ${duree}.`),
    });
  }
  const faites = habitudesDe(j, jour).filter(h => faite(j, h, jour));
  if (seDit(j, "lireHabitudes") && faites.length && !dure) {
    const noms = faites.slice(0, 5).map(h => h.nom),
      n = faites.length;
    tous.push({
      ...{ cle: "habitudes", picto: "lotus", couleur: "#2a9d8f" },
      titre: frEn(`${n} habitude${n > 1 ? "s" : ""}`, `${n} habit${n > 1 ? "s" : ""}`),
      detail: noms.join(" · "),
      texte:
        varier(
          jour,
          frEn(`${n} habitude${n > 1 ? "s" : ""} aujourd'hui : `, `${n} habit${n > 1 ? "s" : ""} today: `),
          frEn("Côté habitudes, tu as tenu : ", "Habits you kept: "),
        ) + phrase(enListe(noms.map(sansMajuscule))),
    });
  }
  const rencontres = j.meet?.[jour] ?? [],
    vus = [...new Set(rencontres.filter(m => !m.how || m.how == "En vrai").map(m => m.name))],
    parles = [...new Set(rencontres.filter(m => m.how && m.how != "En vrai").map(m => m.name))].filter(
      n => !vus.includes(n),
    );
  if (seDit(j, "lireGens") && (vus.length || parles.length))
    tous.push({
      ...{ cle: "gens", picto: "personne", couleur: "#d0607e" },
      titre: enListe([...vus, ...parles].slice(0, 4)),
      detail: vus.length ? tr("En vrai").toLowerCase() : tr("Des nouvelles").toLowerCase(),
      texte: vus.length
        ? varier(jour, frEn("Tu as vu ", "You saw "), frEn("Tu as passé du temps avec ", "You spent time with ")) +
          phrase(enListe(vus.slice(0, 4)))
        : frEn("Tu as eu des nouvelles de ", "You heard from ") + phrase(enListe(parles.slice(0, 4))),
    });
  const q = j.quetes?.[jour],
    quete = q?.e == "fait" && queteDe(q.q);
  if (seDit(j, "lireQueteFaite") && quete)
    tous.push({
      ...{ cle: "quete", picto: "cible", couleur: "#c25b9c", titre: quete.nom, detail: tr("quête faite") },
      texte: frEn(
        `Ta quête : ${sansMajuscule(quete.nom)}. C'est fait.`,
        `Your quest: ${sansMajuscule(quete.nom)}. Done.`,
      ),
    });
  const bonheur = (reponses(j, jour, "men")["Petit bonheur du jour"] ?? reponses(j, jour, "bil")["Meilleur moment"]) as
    string | undefined;
  if (seDit(j, "lireBonheur") && typeof bonheur == "string" && bonheur.trim())
    tous.push({
      ...{
        cle: "bonheur",
        picto: "coeur",
        couleur: "#f2a541",
        titre: frEn(`« ${bonheur.trim()} »`, `“${bonheur.trim()}”`),
      },
      detail: tr("ton petit bonheur"),
      texte:
        varier(
          jour,
          frEn("Ton petit bonheur, avec tes mots : ", "Your small joy, in your own words: "),
          frEn("À garder d'aujourd'hui : ", "One to keep from today: "),
        ) + phrase(sansMajuscule(bonheur.trim())),
    });
  if (!dure) {
    const titres = (Array.isArray(j.lib) ? j.lib : []).filter(o => o.log?.[jour]).map(o => o.title);
    if (seDit(j, "lireTitres") && titres.length)
      tous.push({
        ...{
          cle: "titres",
          picto: "film",
          couleur: "#8a6d4b",
          titre: titres.slice(0, 3).join(" · "),
          detail: tr("dans ta bibliothèque"),
        },
        texte: frEn("Au programme, il y avait ", "On the menu there was ") + phrase(enListe(titres.slice(0, 3))),
      });
    const appris = (j.appris?.[jour] ?? []).flatMap(a => (a.ok ? [questionDe(a.c, j)?.nom ?? []].flat() : []));
    if (seDit(j, "lireAppris") && appris.length)
      tous.push({
        ...{ cle: "appris", picto: "idee", couleur: "#c9973f", titre: appris[0], detail: tr("appris aujourd'hui") },
        texte: frEn("Tu as retenu : ", "You learned: ") + phrase(appris[0]),
      });
    const depense = operationsDu(j.plan ?? {}, jour.slice(0, 7))
      .filter(o => o.j == jour && !o.g)
      .reduce((s, o) => s + o.n, 0);
    if (seDit(j, "lireArgent") && depense > 0)
      tous.push({
        ...{
          cle: "argent",
          picto: "argent",
          couleur: "#c9973f",
          titre: Math.round(depense) + " €",
          detail: tr("dépensés"),
        },
        texte: frEn(`Tu as dépensé ${Math.round(depense)} euros.`, `You spent ${Math.round(depense)} euros.`),
      });
  }
  const bons = tous.filter((m): m is Moment => !!m);
  // Demain ne compte pas dans « assez » : il ne raconte pas aujourd'hui.
  const demain = jour == aujourdhui() && seDit(j, "lireDemain") && direDemain(jour);
  return [...bons.slice(0, AU_PLUS - (demain ? 1 : 0)), ...(demain ? [demain] : [])];
}
function direDemain(jour: string): Moment | undefined {
  const suite = evenementsDu(decaler(jour, 1)).filter(
      e => e.titre && (e.jour || enJour(new Date(e.debut)) == decaler(jour, 1)),
    ),
    [e] = suite.sort((a, b) => +b.jour - +a.jour || a.debut - b.debut);
  if (!e) return;
  return {
    ...{ cle: "demain", picto: "lieu", couleur: "#3fa9c9", detail: e.titre! },
    titre: frEn("Demain", "Tomorrow") + (e.jour ? "" : ", " + heureDite(e.debut)),
    texte:
      (suite.length == 1
        ? frEn("Demain, une seule chose : ", "Tomorrow, just one thing: ")
        : frEn("Demain, d'abord : ", "Tomorrow, first: ")) + phrase(e.titre! + quand(e)),
  };
}
/** Y a-t-il de quoi raconter ? Un jour dur, une seule bonne chose suffit. */
export function aRaconter(j: Journal, jour: string) {
  const n = momentsDuJour(j, jour).filter(m => m.cle != "demain").length;
  return n >= (difficile(j, jour) ? 1 : ASSEZ);
}
export function raconterLeSoir(j: Journal, jour: string): Phrase[] {
  const nom = j.name ? " " + j.name : "",
    ceSoir = jour == aujourdhui(),
    dure = difficile(j, jour);
  return [
    {
      ou: "",
      texte: !ceSoir
        ? phrase(leJour(jour)) + " " + tr("Voilà ce qu'il en reste.")
        : frEn("Bonsoir", "Good evening") +
          nom +
          ". " +
          (dure ? tr("On fait court, ce soir.") : varier(jour, tr("Voilà ta journée."), tr("On repasse ta journée."))),
    },
    ...momentsDuJour(j, jour).map(m => ({ ou: m.cle, texte: m.texte })),
    {
      ou: "fin",
      texte: !ceSoir
        ? tr("C'était un jour à toi.")
        : dure
          ? tr("Demain est un autre jour. Repose-toi.")
          : varier(
              jour,
              tr("Le reste peut attendre. Bonne nuit."),
              tr("C'est gardé. Bonne nuit."),
              tr("Voilà. Tu peux poser la journée."),
            ),
    },
  ];
}
