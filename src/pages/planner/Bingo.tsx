import { useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import {
  anneesDuBingo,
  AU_PLUS,
  bingoDe,
  cocherLaCase,
  ecrireLaCase,
  etatDuBingo,
  ideesDeBingo,
} from "../../outils/bingo";
import { aujourdhui } from "../../outils/dates";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { EnTeteDePartie } from "./Planner";

const IDEES = 6;

/** Vingt-cinq envies pour l'année. Toucher une case la coche ; une ligne pleine s'allume. Rien n'oblige à toutes les remplir. */
export function Bingo() {
  const j = useJournal(),
    cetteAnnee = aujourdhui().slice(0, 4),
    // En décembre, on peut déjà écrire la suivante.
    suivante = aujourdhui().slice(5, 7) == "12" ? [String(+cetteAnnee + 1)] : [],
    annees = [...new Set([...anneesDuBingo(j), cetteAnnee, ...suivante])].sort(),
    [annee, setAnnee] = useGarde("année du bingo", cetteAnnee),
    grille = bingoDe(j, annee),
    ecrites = grille.filter(c => c.t).length,
    { faites, lignes, dansUneLigne, manque } = etatDuBingo(grille),
    [corrige, setCorrige] = useState(false),
    /** La case qu'on écrit. */
    [ouverte, setOuverte] = useState<number | null>(null),
    fermer = () => setOuverte(null);
  return (
    <>
      <EnTeteDePartie titre={"Bingo " + annee} retour={ouverte != null ? fermer : undefined} />
      {annees.length > 1 && (
        <Choix
          options={annees.map(a => [a, a] as const)}
          valeur={annee}
          choisir={a => (setCorrige(false), setAnnee(a))}
        />
      )}
      {!ecrites && (
        <p>
          {tr(
            "Vingt-cinq envies pour l'année, à cocher quand elles arrivent. Touche une case pour écrire la première.",
          )}
        </p>
      )}
      <div className={"bingo" + (corrige ? " corrige" : "")}>
        {grille.map((c, i) => (
          <button
            key={i}
            type="button"
            className={(c.ok ? "on" : "") + (dansUneLigne.has(i) ? " ligne" : "") + (c.t ? "" : " vide")}
            aria-label={c.t || tr("Case vide")}
            aria-pressed={c.t && !corrige ? !!c.ok : undefined}
            onClick={() => (c.t && !corrige ? cocherLaCase(annee, i, c) : setOuverte(i))}
          >
            {c.t || "+"}
          </button>
        ))}
      </div>
      {ecrites > 0 && (
        <p className="etat-du-bingo" role="status">
          {[
            frEn(`${faites} sur ${ecrites}`, `${faites} of ${ecrites}`),
            lignes > 0 && frEn(`${lignes} ligne${lignes > 1 ? "s" : ""}`, `${lignes} line${lignes > 1 ? "s" : ""}`),
            manque == 1 && tr("encore une case et une ligne se remplit"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {ecrites > 0 && (
        <Bouton classe="chip" actif={corrige} onClick={() => setCorrige(!corrige)}>
          {tr(corrige ? "J'ai fini" : "Changer mes cases")}
        </Bouton>
      )}
      {ouverte != null && (
        <Volet fermer={fermer} style={teinte("#f2a541")}>
          <Ecrire annee={annee} place={ouverte} fermer={fermer} />
        </Volet>
      )}
    </>
  );
}

/** Écrire une case, ou prendre une idée. */
function Ecrire({ annee, place, fermer }: { annee: string; place: number; fermer: () => void }) {
  const grille = bingoDe(useJournal(), annee),
    avant = grille[place].t,
    [texte, setTexte] = useState(avant),
    idees = ideesDeBingo(grille),
    // Chaque case commence ailleurs dans la liste : vingt-cinq cases ne proposent pas vingt-cinq fois les mêmes.
    [debut, setDebut] = useState(place * 7),
    garder = (t: string) => {
      ecrireLaCase(annee, place, t);
      fermer();
    };
  return (
    <>
      <h3>{tr(avant ? "Changer cette case" : "Une envie pour l'année")}</h3>
      <Saisie
        valeur={texte}
        saisir={setTexte}
        maxLength={AU_PLUS}
        placeholder={tr("Voir la mer en hiver")}
        aria-label={tr("Une envie pour l'année")}
        enterKeyHint="done"
        onKeyDown={e => e.key == "Enter" && texte.trim() && garder(texte)}
      />
      <span className="lab">{tr("Ou l'une de celles-ci")}</span>
      <div className="chips">
        {Array.from({ length: Math.min(IDEES, idees.length) }, (_, i) => idees[(debut + i) % idees.length]).map(t => (
          <Bouton key={t} classe="chip" actif={t == texte} onClick={() => setTexte(t)}>
            {t}
          </Bouton>
        ))}
      </div>
      {idees.length > IDEES && (
        <Bouton classe="lien-discret" onClick={() => setDebut(debut + IDEES)}>
          {tr("D'autres idées")}
        </Bouton>
      )}
      <div className="chips fin">
        <Bouton disabled={!texte.trim()} onClick={() => garder(texte)}>
          {tr("Garder")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
        {avant && <Bouton onClick={() => garder("")}>{tr("Vider la case")}</Bouton>}
      </div>
    </>
  );
}
