import { useMemo } from "react";
import { terminee } from "../outils/avancement";
import { bientot, direLAnniversaire } from "../outils/anniversaires";
import { resumeDuJour } from "../outils/bilan";
import { couleurDeTuile } from "../outils/couleurs";
import { aujourdhui, enDuree, jourEcrit } from "../outils/dates";
import { reponses, sommeil, themesEcrits, useJournal, type Journal, type Personne } from "../outils/journal";
import { saluer, tr, frEn } from "../outils/langue";
import { COULEURS_DES_LIENS, lienDe, nomDuLien } from "../outils/liens";
import { ciel, releveUtile, useMeteo } from "../outils/meteo";
import { allerVoir } from "../outils/navigation";
import { useADecouvrir } from "../outils/nouveautes";
import { etapesDe, tuilesDe, type TuileVisible } from "../outils/panneaux";
import { phraseDuSeuil } from "../outils/phrases";
import { protection } from "../outils/telephone";
import { prioriteDe } from "../animations/plan";
import type { Proche, PropsDesTuiles, PropsDuSeuil, TuileVue } from "./contrat";

/* Ce que les univers montrent, tiré du journal une fois pour les cinq. */

const COURT = 26;
const abreger = (x: string) => (x.length > COURT ? x.slice(0, COURT - 1).trimEnd() + "…" : x);

/** Un mot sur ce qui est noté dans une tuile : la durée de la nuit, les gens vus, sinon la première réponse. */
function resumer(j: Journal, jour: string, tuile: TuileVisible, ecrit: ReturnType<typeof resumeDuJour>) {
  const nuit = tuile.themes.includes("som") && sommeil(reponses(j, jour, "som"));
  if (nuit) return enDuree(nuit);
  const vus = tuile.themes.includes("soc") && [...new Set((j.meet?.[jour] ?? []).map(v => v.name))];
  if (vus && vus.length) return abreger(vus.join(", "));
  const [question, reponse] = ecrit.find(t => tuile.themes.includes(t.id))?.lignes[0] ?? [];
  return question ? abreger(reponse || question) : "";
}

export function useTuiles(jour: string): PropsDesTuiles {
  const j = useJournal(),
    neuve = useADecouvrir(j),
    ecrit = useMemo(() => resumeDuJour(j, jour), [j, jour]);
  return {
    date: jourEcrit(jour),
    combien: Object.keys(j.d).length,
    tuiles: tuilesDe(j).map((tuile): TuileVue => {
      const resume = resumer(j, jour, tuile, ecrit);
      return {
        ...{ nom: tuile.nom, titre: tr(tuile.titre), resume, commencee: !!resume, neuve: neuve(tuile.nom) },
        ...{ faite: terminee(j, jour, tuile), couleur: couleurDeTuile(j, tuile.nom) },
        ouvrir: () => allerVoir(tuile.nom),
      };
    }),
  };
}

/** Tout ce que la page de bienvenue d'un univers montre, sauf l'œuvre. */
export function useSeuil(commencer: () => void): Omit<PropsDuSeuil, "cadre"> {
  const j = useJournal(),
    { releve } = useMeteo(),
    r = releveUtile(releve, j.city),
    jour = aujourdhui(),
    date = jourEcrit(jour),
    etapes = etapesDe(j),
    nuit = sommeil(reponses(j, jour, "som"));
  return {
    ...{ prenom: j.name, jour, date, commencer, phrase: phraseDuSeuil() },
    salut: saluer(new Date().getHours() < 18 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening")),
    nomDuJour: date.split(/[ ,]/)[0],
    combien: Object.keys(j.d).filter(d => themesEcrits(j, d).length).length,
    temps: r ? `${r.degres}°, ${tr(ciel(r).texte).toLowerCase()}` : "",
    faites: etapes.filter(t => terminee(j, jour, t)).length,
    total: etapes.length,
    sommeil: nuit ? enDuree(nuit) : "",
  };
}

const JOUR = 86_400_000;
/** Les gens du cercle, les plus proches d'abord, avec le temps écoulé depuis la dernière fois. */
export function useProches(ouvrir: (p: Personne) => void): { proches: Proche[]; fete: string } {
  const j = useJournal(),
    dernieres = useMemo(() => {
      const vues = new Map<string, string>();
      for (const jour of Object.keys(j.meet ?? {}).sort()) for (const v of j.meet![jour]) vues.set(v.name, jour);
      return vues;
    }, [j.meet]),
    maintenant = Date.parse(aujourdhui()),
    fetes = protection().verrou ? [] : bientot(j, aujourdhui(), 21);
  return {
    proches: (j.people ?? [])
      .filter(p => !p.cache)
      .map(p => {
        const vu = dernieres.get(p.name),
          lien = lienDe(p);
        return {
          ...{ nom: p.name, lien: nomDuLien(lien), couleur: COULEURS_DES_LIENS[lien], place: prioriteDe(p) },
          ...{ depuis: vu ? Math.max(0, Math.round((maintenant - Date.parse(vu)) / JOUR)) : null },
          ouvrir: () => ouvrir(p),
        };
      })
      .sort((a, b) => b.place - a.place),
    fete: fetes[0] ? direLAnniversaire(fetes[0].personne, fetes[0].jour, fetes[0].dans) : "",
  };
}
/** « il y a 12 jours » */
export const direDepuis = (n: number | null) =>
  n == null
    ? ""
    : n == 0
      ? tr("aujourd'hui")
      : frEn(`il y a ${n} jour${n > 1 ? "s" : ""}`, `${n} day${n > 1 ? "s" : ""} ago`);
