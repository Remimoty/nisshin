import { useState } from "react";
import { changerUneFois } from "../outils/fois";
import { useJournal, type Fois } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import {
  ajouterLeMorceau,
  changerLeMorceau,
  derniereFoisJoue,
  instrumentHabituel,
  jouesLe,
  niveauDe,
  noterLaPratique,
} from "../outils/morceaux";
import { Niveaux } from "../pages/morceaux/FicheDeMorceau";
import { Bouton, Choix } from "./Base";
import { Saisie } from "./Saisie";

const EN_VUE = 8,
  DUREES = [15, 30, 45, 60, 90, 120],
  ECRIT = "Artiste, album, commentaire";

/** « Pratique », dans Loisirs : on touche les morceaux joués, et la durée. Le reste se compte tout seul. */
export function Pratique({ jour, cle, f }: { jour: string; cle: string; f: Fois }) {
  const j = useJournal(),
    [voulu, setVoulu] = useState(""),
    tous = (j.morceaux ?? []).filter(m => m.j),
    joues = jouesLe(j, jour),
    minutes = joues.reduce((n, m) => n + m.log![jour], 0),
    // Ceux du jour d'abord, puis ce que j'apprends, puis les derniers joués.
    ordre = tous.toSorted(
      (a, b) =>
        +(niveauDe(b) == 1) - +(niveauDe(a) == 1) ||
        (derniereFoisJoue(b) ?? "").localeCompare(derniereFoisJoue(a) ?? ""),
    ),
    montres = ordre.filter((m, i) => i < EN_VUE || joues.includes(m)),
    titres = (ids: string[]) =>
      tous
        .filter(m => ids.includes(m.id))
        .map(m => m.t)
        .join(", ");
  const noter = (ids: string[], combien: number) => {
    const avant = titres(joues.map(m => m.id));
    noterLaPratique(jour, ids, combien);
    // Le nom des morceaux va aussi dans la réponse du jour, sauf si la personne y a écrit autre chose.
    changerUneFois(jour, cle, f.id, f => {
      if (f.r[ECRIT] && f.r[ECRIT] != avant) return;
      const suite = titres(ids);
      if (suite) f.r[ECRIT] = suite;
      else delete f.r[ECRIT];
    });
  };
  const ajouter = () => {
    if (!voulu.trim()) return;
    const id = ajouterLeMorceau({ t: voulu }, "joue", { i: instrumentHabituel(j), n: 1 });
    setVoulu("");
    changerLeMorceau(id, m => void ((m.log ??= {})[jour] = 0));
  };
  return (
    <>
      <span className="lab">{tr("J'ai joué")}</span>
      <div className="chips">
        {montres.map(m => {
          const oui = joues.includes(m);
          return (
            <Bouton
              key={m.id}
              classe="chip"
              actif={oui}
              onClick={() =>
                noter(oui ? joues.filter(x => x != m).map(x => x.id) : [...joues, m].map(x => x.id), minutes)
              }
            >
              {m.t}
            </Bouton>
          );
        })}
      </div>
      <div className="ajout">
        <Saisie
          valeur={voulu}
          saisir={setVoulu}
          placeholder={tr("Un autre morceau")}
          aria-label={tr("Un autre morceau")}
          onKeyDown={e => e.key == "Enter" && ajouter()}
        />
        {voulu.trim() && <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>}
      </div>
      {joues.length > 0 && (
        <>
          <span className="lab">{tr("Combien de temps")}</span>
          <Choix
            options={DUREES.map(
              n => [n, n < 60 ? n + " min" : n % 60 ? Math.floor(n / 60) + " h " + (n % 60) : n / 60 + " h"] as const,
            )}
            // Partagé entre les morceaux, le total peut être à une minute près.
            valeur={DUREES.find(n => Math.abs(n - minutes) < joues.length)}
            choisir={n =>
              noter(
                joues.map(m => m.id),
                n,
              )
            }
          />
          {joues
            .filter(m => niveauDe(m) == 1)
            .slice(0, 3)
            .map(m => (
              <div key={m.id}>
                <span className="lab">{m.t + frEn(" a avancé ?", ": any progress?")}</span>
                <Niveaux valeur={m.j![0].n} choisir={n => changerLeMorceau(m.id, m => void (m.j![0].n = n))} />
              </div>
            ))}
        </>
      )}
    </>
  );
}
