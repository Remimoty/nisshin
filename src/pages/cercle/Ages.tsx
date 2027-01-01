import { Bouton, teinte } from "../../composants/Base";
import { bientot, direLAge, direLAnniversaire, lireNaissance } from "../../outils/anniversaires";
import { aujourdhui } from "../../outils/dates";
import { familleDe, generations, pourMoi } from "../../outils/famille";
import { modifier, useJournal, type Personne } from "../../outils/journal";
import { langue, tr } from "../../outils/langue";
import { COULEURS_DES_LIENS, lienDe, LIENS, nomDuLien } from "../../outils/liens";
import { nomDeGeneration } from "./Arbre";
import { Rond } from "./Rond";

/** « 18 avril 1962 », « 5 mai », « 1968 ». */
export function direLaNaissance(p: Personne) {
  const { jour, mois, annee } = lireNaissance(p.anniv);
  if (!jour) return p.ne ? String(p.ne) : "";
  return new Date(annee ?? 2024, mois! - 1, jour).toLocaleDateString(langue(), {
    day: "numeric",
    month: "long",
    ...(annee && { year: "numeric" }),
  });
}
const naissanceDe = (p: Personne) => (lireNaissance(p.anniv).annee ?? p.ne ?? 9999) + (p.anniv?.slice(-5) ?? "");

/** Tout le monde, avec son âge : la famille par génération, puis les autres par lien. Ceux qu'on a cachés sont en bas. */
export function Ages({ ouvrir }: { ouvrir: (id: string) => void }) {
  const j = useJournal(),
    f = familleDe(j),
    rangs = generations(f),
    gens = (j.people ?? []).toSorted((a, b) => naissanceDe(a).localeCompare(naissanceDe(b))),
    visibles = gens.filter(p => !p.cache),
    [fete] = bientot(j, aujourdhui(), 365),
    famille = [...new Set(visibles.flatMap(p => rangs.get(p.name) ?? []))].sort((a, b) => a - b),
    groupes: [string, Personne[]][] = [
      ...famille.map((r): [string, Personne[]] => [nomDeGeneration(r), visibles.filter(p => rangs.get(p.name) == r)]),
      ...LIENS.map((l): [string, Personne[]] => [
        nomDuLien(l),
        visibles.filter(p => !rangs.has(p.name) && lienDe(p) == l),
      ]),
    ];
  const ligne = (p: Personne) => (
    <button key={p.name} type="button" className="ligne-de-personne" onClick={() => ouvrir(p.name)}>
      <Rond personne={p} />
      <span>
        {p.name}
        <small>{[pourMoi(f, p), !p.mort && direLaNaissance(p)].filter(Boolean).join(" · ")}</small>
      </span>
      <em>{direLAge(p)}</em>
    </button>
  );
  return (
    <div className="ages">
      {fete && <p>{direLAnniversaire(fete.personne, fete.jour, fete.dans)}.</p>}
      {!gens.length && <p>{tr("Personne encore. Commence par quelqu'un qui compte.")}</p>}
      {groupes.map(
        ([nom, liste]) =>
          liste.length > 0 && (
            <section key={nom}>
              <h4>{nom}</h4>
              {liste.map(ligne)}
            </section>
          ),
      )}
      {gens.some(p => p.cache) && (
        <section>
          <h4>{tr("Hors de la carte")}</h4>
          {gens
            .filter(p => p.cache)
            .map(p => (
              <div key={p.name} className="hors-de-la-carte" style={teinte(COULEURS_DES_LIENS[lienDe(p)])}>
                {ligne(p)}
                <Bouton
                  classe="chip"
                  onClick={() => modifier(j => void delete j.people!.find(x => x.name == p.name)!.cache)}
                >
                  {tr("Sur la carte")}
                </Bouton>
              </div>
            ))}
        </section>
      )}
    </div>
  );
}
