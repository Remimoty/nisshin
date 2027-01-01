import { useMemo } from "react";
import { aDesAutres, SesAutres } from "../composants/SesAutres";
import { apprendre, detailsDe, useAffiches } from "../outils/affiches";
import type { Membre } from "../outils/ensembles";
import { A_VOIR, journal, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { chercherLeMembre } from "./memeOeuvre";

/** Rien d'écrit dessus : elle peut partir, ou changer d'état, d'un simple toucher. */
const nue = (o: Oeuvre) =>
  ["Terminé", A_VOIR].includes(o.status) &&
  !Object.keys(o.log).length &&
  !Object.keys(o.vu ?? {}).length &&
  ![o.img, o.note, o.avis, o.emo, o.top, o.quand].some(Boolean);

/** Dans la fiche d'un album, d'un film ou d'un livre : ce que la même personne a fait d'autre, rangé aussitôt dans la bibliothèque. */
export function AutresOeuvres({
  oeuvre,
  place,
  deplacer,
}: {
  oeuvre: Oeuvre;
  place: number;
  /** En enlever une rangée avant celle-ci change sa place. */
  deplacer: (place: number) => void;
}) {
  const { type } = oeuvre,
    { lib = [] } = useJournal(),
    { details } = useAffiches(),
    trouver = useMemo(() => chercherLeMembre(type, lib), [type, lib]),
    par = detailsDe(details, oeuvre)?.par[0],
    // Un film fait à deux : ceux de la première personne nommée.
    nom = type == "Film" ? par?.split(/, | & /)[0] : par;
  if (!aDesAutres(type) || !nom) return null;
  const poser = (membres: Membre[], etat: string) => {
    const changes: Membre[] = [],
      nouvelles: [Oeuvre, Membre][] = [];
    modifier(j => {
      const liste = (j.lib ??= []);
      for (const m of membres) {
        const la = trouver(m),
          i = la ? lib.indexOf(la) : -1;
        if (i >= 0) {
          // « À voir » ne reprend pas ce qui est déjà noté ou daté.
          if (etat == A_VOIR && !nue(liste[i])) continue;
          liste[i].status = etat;
        } else {
          const nouvelle: Oeuvre = {
            ...{ type, title: m.titre, status: etat, log: {} },
            ...(m.an && { an: m.an }),
            ...(m.par[0] && { par: m.par[0] }),
            ...(m.ref && { ref: m.ref }),
          };
          // À la fin : la fiche ouverte garde sa place.
          liste.push(nouvelle);
          nouvelles.push([nouvelle, m]);
        }
        changes.push(m);
      }
    });
    for (const [o, m] of nouvelles) apprendre(o, m);
    return changes;
  };
  const oter = (membres: Membre[]) => {
    const avant = journal().lib ?? [],
      chercher = chercherLeMembre(type, avant),
      partis = membres.flatMap(m => {
        const la = chercher(m);
        return la && nue(la) ? [{ m, i: avant.indexOf(la) }] : [];
      }),
      places = new Set(partis.map(p => p.i));
    if (!places.size) return [];
    modifier(j => void (j.lib = j.lib!.filter((_, i) => !places.has(i))));
    deplacer(place - [...places].filter(i => i < place).length);
    return partis.map(p => p.m);
  };
  return (
    <SesAutres
      key={type + nom}
      {...{ type, nom, poser, oter }}
      estMoi={m => trouver(m) == oeuvre}
      etatDe={m => trouver(m)?.status}
    />
  );
}
