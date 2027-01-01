import { useState } from "react";
import { Bouton, Choix } from "../../composants/Base";
import {
  basculerLeParent,
  descendDe,
  enfantDe,
  familleDe,
  generations,
  genreDe,
  MOI,
  mettreEnCouple,
  mettreEnFratrie,
  partager,
  possibleEnFratrie,
} from "../../outils/famille";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { ChoisirQuelquun, nomDe } from "./Choisir";

type Lien = "enfant" | "parent" | "fratrie" | "couple";
/** Au féminin, au masculin, sans savoir ; en français puis en anglais. */
const MOTS: Record<Lien, [string, string, string, string, string, string]> = {
  enfant: ["fille", "fils", "enfant", "daughter", "son", "child"],
  parent: ["mère", "père", "parent", "mother", "father", "parent"],
  fratrie: ["sœur", "frère", "frère ou sœur", "sister", "brother", "sibling"],
  couple: ["compagne", "compagnon", "moitié", "partner", "partner", "partner"],
};

/** Une bulle lâchée sur une autre : ce que la première est pour la seconde. */
export function Relier({
  a,
  b,
  avant,
  fermer,
}: {
  a: string;
  b: string;
  /** Juste avant d'écrire, pour pouvoir annuler. */
  avant: (dit: string) => void;
  fermer: () => void;
}) {
  const j = useJournal(),
    f = familleDe(j),
    [lien, setLien] = useState<Lien>(),
    [g, setG] = useState(genreDe(f.gens.get(a))),
    moities = [
      ...new Set([...f.couples(b).map(c => c.avec), ...f.enfants(b).flatMap(f.parents)].filter(x => x != b && x != a)),
    ],
    actuelle = f.couples(b).find(c => !c.fini && c.avec != a)?.avec ?? "",
    [avec, setAvec] = useState(actuelle),
    [autre, setAutre] = useState(false),
    parentsDeB = f.parents(b),
    [communs, setCommuns] = useState("tous"),
    parentsDeA = f.parents(a);
  const dire = (l: Lien) => {
      const mots = MOTS[l],
        k = g == "f" ? 0 : g == "h" ? 1 : 2,
        feminin = k == 0 || (l == "couple" && k == 2),
        mien = b == MOI;
      return frEn(
        (mien ? (feminin ? "Ma " : "Mon ") : feminin ? "Sa " : "Son ") + mots[k],
        (mien ? "My " : "Their ") + mots[k + 3],
      );
    },
    /** Impossible, ou déjà dit. */
    bloque: Record<Lien, boolean> = {
      enfant: parentsDeA.length > 1 || parentsDeA.includes(b) || descendDe(f, b, a),
      parent: parentsDeB.length > 1 || parentsDeB.includes(a) || descendDe(f, a, b),
      fratrie: f.fratrie(b).includes(a) || !possibleEnFratrie(f, a, b),
      couple: f.couples(b).some(c => c.avec == a) || descendDe(f, a, b) || descendDe(f, b, a),
    },
    complets = [
      ...(parentsDeA.length > 1 ? [a] : []),
      ...(parentsDeB.length > 1 && bloque.parent && !parentsDeB.includes(a) ? [b] : []),
    ];
  const valider = () => {
    if (!lien) return;
    avant(frEn(`${nomDe(a)} et ${b == MOI ? "toi" : b} : relié.`, `${nomDe(a)} and ${b == MOI ? "you" : b}: linked.`));
    if (g)
      modifier(j => {
        const p = j.people?.find(p => p.name == a);
        if (p && genreDe(p) != g) p.g = g;
      });
    if (lien == "enfant") enfantDe(a, [...new Set([...parentsDeA, b, avec].filter(Boolean))].slice(0, 2));
    if (lien == "parent") basculerLeParent(b, a);
    if (lien == "couple") mettreEnCouple(b, a, {});
    if (lien == "fratrie") {
      mettreEnFratrie(b, a);
      if (communs != "tous") partager(b, a, [communs]);
    }
    fermer();
  };
  return (
    <>
      <h3>{frEn(`${nomDe(a)} et ${b == MOI ? "toi" : b}`, `${nomDe(a)} and ${b == MOI ? "you" : b}`)}</h3>
      <p>
        {b == MOI ? frEn(`Pour toi, ${a} est…`, `To you, ${a} is…`) : frEn(`Pour ${b}, ${a} est…`, `To ${b}, ${a} is…`)}
      </p>
      <div className="quel-lien">
        {(Object.keys(MOTS) as Lien[]).map(l => (
          <Bouton key={l} actif={lien == l} disabled={bloque[l]} onClick={() => setLien(l)}>
            {dire(l)}
          </Bouton>
        ))}
      </div>
      {complets.map(x => (
        <small key={x}>
          {x == MOI ? tr("Tu as déjà deux parents.") : x + frEn(" a déjà deux parents.", " already has two parents.")}
        </small>
      ))}
      {lien == "enfant" && parentsDeA.length == 0 && (
        <>
          <span className="lab">{tr("Avec qui ?")}</span>
          <div className="chips">
            {[...new Set([...moities, ...(avec ? [avec] : [])])].map(x => (
              <Bouton key={x} classe="chip" actif={avec == x} onClick={() => setAvec(x)}>
                {nomDe(x)}
              </Bouton>
            ))}
            <Bouton classe="chip" actif={autre} onClick={() => setAutre(!autre)}>
              {tr("Quelqu'un d'autre")}
            </Bouton>
            <Bouton
              classe="chip"
              actif={!avec && !autre}
              onClick={() => {
                setAvec("");
                setAutre(false);
              }}
            >
              {tr("Je ne sais pas")}
            </Bouton>
          </div>
          {autre && (
            <ChoisirQuelquun
              f={f}
              unSeul
              rel={generations(f).has(b) ? undefined : f.gens.get(b)?.rel}
              sauf={[a, b, ...moities, ...f.enfants(a)]}
              choisir={setAvec}
              fermer={() => setAutre(false)}
            />
          )}
        </>
      )}
      {lien == "fratrie" && parentsDeB.length == 2 && !parentsDeA.length && (
        <>
          <span className="lab">{tr("Mêmes parents ?")}</span>
          <Choix
            options={[
              ["tous", tr("Les deux")] as const,
              ...parentsDeB.map(p => [p, frEn("Seulement ", "Only ") + nomDe(p)] as const),
            ]}
            valeur={communs}
            choisir={setCommuns}
          />
        </>
      )}
      <span className="lab">{nomDe(a)}</span>
      <Choix
        options={[
          ["f", tr("Elle")],
          ["h", tr("Il")],
        ]}
        valeur={g}
        choisir={setG}
      />
      <div className="chips fin">
        <Bouton disabled={!lien} onClick={valider}>
          {frEn("Valider", "Done")}
        </Bouton>
        <Bouton onClick={fermer}>{tr("Annuler")}</Bouton>
      </div>
    </>
  );
}
