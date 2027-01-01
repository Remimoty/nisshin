import { aujourdhui, decaler, enJour } from "./dates";
import { hasard } from "./duJour";
import { FICTIF, journal, modifier, useJournal, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { sorteDeJour } from "./journee";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { photosDuMoment } from "./photos";
import { queteDuJour, rythmeDesQuetes } from "./quetes";
import { clesDe, dejaDit, questionDe, SORTES, TOUTES, type Question, type Sorte } from "./questions";
import { rappelsActifs, useRappels } from "./rappels";
import { telephone } from "./telephone";

/* Les notifications ludiques : une petite question, deux ou trois boutons, et la réponse plus tard. Android les montre à l'heure dite et
   retient ce qui a été touché ; la page prépare les questions d'avance, puis range les réponses dans le journal (« appris »).
   Sans Android, les mêmes questions attendent dans l'app, à la même heure. */

export interface Reglage {
  actifs: boolean;
  /** Combien par jour : trois au plus, au-delà on ne les lit plus. */
  combien: number;
  de: string;
  a: string;
  sortes: Sorte[];
  /** Le résultat, le soir. */
  soir: boolean;
  /** Avec le son du téléphone. */
  son: boolean;
  /** « Maintenant. » : une seconde à filmer, à une heure qu'on ne connaît pas. Jamais, quelques fois par semaine, ou chaque jour. */
  instant: "0" | "1" | "2";
  /** La quête du jour prévient aussi. */
  quete: boolean;
}
/** Questions, instant et quête réunis : au-delà, on ne les lit plus. */
export const AU_PLUS = 3;
const DEPART: Reglage = {
  ...{ actifs: false, combien: 2, de: "10:00", a: "20:00", sortes: TOUTES, soir: true, son: false },
  ...{ instant: "0", quete: false },
};
/** Combien de questions par jour, une fois l'instant et la quête comptés. */
export const questionsParJour = ({ actifs, combien, instant, quete }: Reglage) =>
  actifs ? Math.min(combien, AU_PLUS - +(instant != "0") - +quete) : 0;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
function charger(): Reglage {
  try {
    const lu = JSON.parse(seRappeler("ludique") ?? "");
    return {
      ...DEPART,
      actifs: !!lu.actifs,
      combien: [1, 2, 3].includes(lu.combien) ? lu.combien : DEPART.combien,
      de: HEURE.test(lu.de) ? lu.de : DEPART.de,
      a: HEURE.test(lu.a) ? lu.a : DEPART.a,
      sortes: TOUTES.filter(s => !Array.isArray(lu.sortes) || lu.sortes.includes(s)),
      soir: lu.soir !== false,
      son: !!lu.son,
      instant: ["1", "2"].includes(lu.instant) ? lu.instant : "0",
      quete: !!lu.quete,
    };
  } catch {
    return DEPART;
  }
}
/** Une question posée, ou à venir : l'heure sert de numéro. */
interface Prevue {
  t: number;
  c: string;
}
function chargerLePlan(): Prevue[] {
  try {
    const lu = JSON.parse(seRappeler("ludiquePlan") ?? "[]");
    return Array.isArray(lu) ? lu.filter(p => typeof p?.t == "number" && typeof p?.c == "string") : [];
  } catch {
    return [];
  }
}
const magasin = creerMagasin({ reglage: charger(), plan: chargerLePlan() });
export const ludiquesActives = () => magasin.lire().reglage.actifs;
export const ludiquesPossibles = !!telephone?.ludique;
export function useLudique() {
  useRappels();
  return magasin.utiliser().reglage;
}
function garderLePlan(plan: Prevue[]) {
  magasin.changer({ plan });
  retenir("ludiquePlan", JSON.stringify(plan));
}

export function reglerLesLudiques(partie: Partial<Reglage>, j: Journal) {
  const reglage = { ...magasin.lire().reglage, ...partie };
  magasin.changer({ reglage });
  retenir("ludique", JSON.stringify(reglage));
  if (
    (partie.actifs || partie.quete || (partie.instant ?? "0") != "0") &&
    ludiquesPossibles &&
    !telephone?.rappelsPermis?.()
  )
    telephone?.rappelsAutoriser?.();
  // Ce qui était prévu ne vaut plus : on garde seulement ce qui a déjà été posé.
  garderLePlan(magasin.lire().plan.filter(p => p.t <= Date.now()));
  envoyerLesLudiques(j);
}

const MINUTE = 60_000,
  JOURS_D_AVANCE = 14,
  /** Ce qui a été raté revient une semaine plus tard. */
  REVIENT = 7,
  /** Une question posée reste à prendre pendant la journée, et son numéro sert un mois. */
  MEMOIRE = 31;

/** L'heure de chaque question d'un jour : une par tranche, jamais au bord, et jamais la même deux jours de suite. */
function heuresDu(jour: string, combien: number, { de, a }: Reglage) {
  const debut = +new Date(`${jour}T${de}`),
    // « 20:00 à 10:00 » : on ne réveille personne, tout se pose dans l'heure qui suit le début.
    fin = Math.max(+new Date(`${jour}T${a}`), debut + 60 * MINUTE),
    tranche = (fin - debut) / combien;
  return Array.from({ length: combien }, (_, i) => {
    const part = 0.12 + (hasard(jour + "h" + i) % 1000) / 1000 / 1.32;
    return Math.round((debut + tranche * (i + part)) / MINUTE) * MINUTE;
  });
}

/** Quand chaque question a été posée pour la dernière fois, et si la réponse était la bonne. */
function dejaPosees(j: Journal) {
  const vues = new Map<string, { jour: string; ok: boolean }>();
  for (const jour of Object.keys(j.appris ?? {}).sort())
    for (const { c, ok } of j.appris![jour]) vues.set(c, { jour, ok });
  return vues;
}

/** Ce qui n'est pas une question : sa clé n'a pas de deux-points. */
const INSTANT = "instant",
  QUETE = "quete",
  estQuestion = (c: string) => c.includes(":");
/** Ce que chaque heure du jour porte. L'instant et la quête changent de place d'un jour à l'autre. */
function placesDu(jour: string, reglage: Reglage) {
  const places = [
      ...(reglage.instant != "0" ? [INSTANT] : []),
      ...(reglage.quete ? [QUETE] : []),
      ...Array.from({ length: questionsParJour(reglage) }, () => ""),
    ],
    tour = hasard(jour + "places") % Math.max(1, places.length);
  return [...places.slice(tour), ...places.slice(0, tour)];
}
/** Le moment est-il bienvenu ? Jamais un jour de travail, ni quand c'est déjà fait. */
function bienvenue(c: string, t: number, j: Journal, { instant }: Reglage) {
  const jour = enJour(new Date(t));
  if (estQuestion(c)) return true;
  if (sorteDeJour(j, jour) == "t") return false;
  if (c == INSTANT) return !photosDuMoment()[jour] && (instant == "2" || hasard(jour + INSTANT) % 7 < 3);
  return rythmeDesQuetes(j) != "0" && (jour != aujourdhui() || queteDuJour(j)?.e == null);
}

/** Ce qui vient : d'abord ce qui a été raté il y a une semaine, puis du neuf, puis le plus ancien. */
function prevoir(j: Journal, reglage: Reglage, plan: Prevue[]) {
  const posees = dejaPosees(j),
    prises = new Set(plan.map(p => p.c)),
    sortes = reglage.sortes.length ? reglage.sortes : TOUTES,
    cles = new Map(sortes.map(s => [s, clesDe(s, j).toSorted((a, b) => hasard(a) - hasard(b))])),
    suite: Prevue[] = [...plan];
  let rang = plan.length + posees.size;
  for (let n = 0; n < JOURS_D_AVANCE; n++) {
    const jour = decaler(aujourdhui(), n);
    const places = placesDu(jour, reglage);
    for (const [i, t] of heuresDu(jour, places.length, reglage).entries()) {
      if (t <= Date.now() || suite.some(p => p.t == t)) continue;
      if (places[i]) {
        suite.push({ t, c: places[i] });
        continue;
      }
      const libre = (c: string) => !prises.has(c) && !dejaDit(c, jour) && !!questionDe(c, j),
        rates = [...posees].filter(
          ([c, v]) => !v.ok && v.jour <= decaler(jour, -REVIENT) && sortes.includes(c.split(":")[0] as Sorte),
        ),
        aRevoir = rates.find(([c]) => libre(c))?.[0];
      let choisie = aRevoir;
      // Une sorte différente à chaque fois ; si elle est épuisée, la suivante.
      for (let k = 0; !choisie && k < sortes.length; k++) {
        const liste = cles.get(sortes[(rang + k) % sortes.length])!;
        choisie =
          liste.find(c => !posees.has(c) && libre(c)) ??
          liste.toSorted((a, b) => (posees.get(a)?.jour ?? "").localeCompare(posees.get(b)?.jour ?? "")).find(libre);
      }
      if (!choisie) continue;
      rang++;
      prises.add(choisie);
      suite.push({ t, c: choisie });
    }
  }
  return suite.sort((a, b) => a.t - b.t);
}

let dernier = "";
/** Prépare les questions des jours qui viennent, et les donne à Android. */
export function envoyerLesLudiques(j: Journal) {
  if (FICTIF) return;
  const { reglage } = magasin.lire(),
    ancien = magasin.lire().plan.filter(p => p.t > Date.now() - MEMOIRE * 1440 * MINUTE),
    actif = reglage.actifs || reglage.quete || reglage.instant != "0",
    plan = actif ? prevoir(j, reglage, ancien) : ancien;
  if (JSON.stringify(plan) != JSON.stringify(magasin.lire().plan)) garderLePlan(plan);
  if (!telephone?.ludique) return;
  const debut = +new Date(aujourdhui() + "T00:00"),
    contenu = JSON.stringify({
      actif,
      son: reglage.son,
      canal: tr("Notifications ludiques"),
      // Avec le dernier rappel du jour, pour n'en faire qu'une ; sinon à 21 h.
      soir: reglage.soir && reglage.actifs ? heureDuSoir() : "",
      resultat: tr("# sur # aujourd'hui"),
      retenir: tr("À retenir : "),
      voir: tr("Voir les réponses"),
      raconter: tr("Raconter ma journée"),
      // Huit questions de suite sans réponse : Android pose celle-ci à la place de la suivante.
      lasse: {
        apres: SANS_REPONSE,
        titre: tr("On continue les questions ?"),
        texte: tr("Les huit dernières sont restées sans réponse."),
        choix: [tr("Continuer"), tr("Une par jour"), tr("Arrêter")],
      },
      questions: plan
        .filter(p => p.t >= debut && (p.t < Date.now() || bienvenue(p.c, p.t, j, reglage)))
        .flatMap(({ t, c }): object[] => {
          if (c == INSTANT)
            return [
              {
                ...{ t, titre: tr("Maintenant."), ouvre: "Instant" },
                texte: tr("Montre ce que tu as sous les yeux. Pas besoin que ce soit beau."),
                choix: [tr("Filmer"), tr("Pas maintenant")],
              },
            ];
          if (c == QUETE)
            return [
              {
                ...{ t, titre: tr("Une quête t'attend"), ouvre: "Quete" },
                texte: tr("Petite, et faisable aujourd'hui. Touche pour savoir laquelle."),
                choix: [tr("Voir la quête"), tr("Pas aujourd'hui")],
              },
            ];
          const q = questionDe(c, j);
          return q
            ? [
                {
                  t,
                  titre: tr(SORTES[q.sorte][1]),
                  texte: q.texte,
                  choix: q.choix,
                  bonne: q.bonne,
                  nom: q.sorte == "vrai" ? "" : q.nom,
                  img: q.img ?? "",
                },
              ]
            : [];
        }),
    });
  if (contenu == dernier) return;
  dernier = contenu;
  telephone.ludique(contenu);
}
/** L'heure du résultat : celle du dernier rappel, s'il est en fin de journée. */
export function heureDuSoir() {
  const derniere = rappelsActifs()
    ? JSON.parse(seRappeler("rappels") ?? "{}")
        .heures?.toSorted()
        .at(-1)
    : undefined;
  return derniere >= "18:00" ? (derniere as string) : "21:00";
}

/** Après autant de questions laissées, l'app demande s'il faut continuer. */
const SANS_REPONSE = 8;

/** Une réponse donnée entre dans le journal, une seule fois. */
function ranger(t: number, r: number) {
  const prevue = magasin.lire().plan.find(p => p.t == t),
    q = prevue && estQuestion(prevue.c) && questionDe(prevue.c, journal()),
    jour = enJour(new Date(t));
  if (!q || !(r in q.choix) || journal().appris?.[jour]?.some(a => a.c == q.cle)) return;
  modifier(j => {
    ((j.appris ??= {})[jour] ??= []).push({ c: q.cle, r: q.choix[r], ok: r == q.bonne });
  });
}
/** Ce qui a été touché sur les notifications pendant que l'app était fermée. */
export function releverLesReponses() {
  if (FICTIF) return;
  try {
    const lues: { t: number; r: number }[] = JSON.parse(telephone?.ludiqueReponses?.() ?? "[]");
    for (const { t, r } of lues) ranger(t, r);
    // « On continue ? » : 1, une par jour ; 2, on arrête. Android l'a déjà appliqué de son côté.
    const suite = telephone?.ludiqueLasse?.() ?? "";
    if (suite == "1") reglerLesLudiques({ combien: 1 }, journal());
    if (suite == "2") reglerLesLudiques({ actifs: false }, journal());
  } catch {
    // Illisible : Android les garde, et la prochaine ouverture les relira.
  }
}
/** Répondre ici plutôt que sur la notification, qui s'en va. */
export function repondreIci(t: number, r: number) {
  ranger(t, r);
  telephone?.ludiqueRepondre?.(String(t), r);
}

/** La question du moment : posée aujourd'hui, et toujours sans réponse. */
export function useQuestionEnAttente(): { t: number; q: Question } | undefined {
  const j = useJournal(),
    { plan, reglage } = magasin.utiliser(),
    jour = aujourdhui(),
    faites = new Set((j.appris?.[jour] ?? []).map(a => a.c)),
    derniere = plan.filter(p => estQuestion(p.c) && p.t <= Date.now() && enJour(new Date(p.t)) == jour).at(-1),
    q = reglage.actifs && derniere && !faites.has(derniere.c) ? questionDe(derniere.c, j) : null;
  return q ? { t: derniere!.t, q } : undefined;
}

/** Combien de bonnes réponses ce jour-là : « 2 sur 3 ». */
export function direLeScore(liste: { ok: boolean }[]) {
  const ok = liste.filter(a => a.ok).length;
  return frEn(`${ok} sur ${liste.length}`, `${ok} out of ${liste.length}`);
}
