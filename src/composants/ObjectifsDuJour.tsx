import { useState } from "react";
import { decaler, jourEtMois } from "../outils/dates";
import { journal, reponses, useJournal, type Objectif } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { allerVoirLaPartie, nouvelIdentifiant, planifier } from "../outils/planner";
import { Bouton } from "./Base";
import { useEnPartant } from "./enPartant";
import { Saisie } from "./Saisie";

/** Autant que le Planner en laisse mener à la fois. */
const AU_PLUS = 3;
const changer = (id: string, recette: (o: Objectif) => void) =>
  planifier(p => {
    const o = p.obj?.find(o => o.id == id);
    if (o) recette(o);
  });

/** Avancer sur mes objectifs du Planner : une étape cochée, une phrase, et la dernière fois rappelée. */
export function ObjectifsDuJour({ jour }: { jour: string }) {
  const enCours = (useJournal().plan?.obj ?? []).filter(o => !o.e || o.log?.[jour] != null),
    [nom, setNom] = useState("");
  const creer = () => {
    if (!nom.trim()) return;
    planifier(
      p => void (p.obj ??= []).push({ id: nouvelIdentifiant(), nom: nom.trim(), etapes: [], log: { [jour]: "" } }),
    );
    setNom("");
  };
  useEnPartant(() => {
    if (nom.trim().length > 1 && reponses(journal(), jour, "obj")["Avancée sur un objectif"] == "Oui") creer();
  });
  return (
    <div className="kids">
      {enCours.length > 0 && (
        <div className="chips">
          {enCours.map(o => (
            <Bouton
              key={o.id}
              classe="chip"
              actif={o.log?.[jour] != null}
              onClick={() =>
                changer(o.id, o => {
                  const log = (o.log ??= {});
                  if (log[jour] == null) log[jour] = "";
                  else delete log[jour];
                })
              }
            >
              {o.nom}
            </Bouton>
          ))}
        </div>
      )}
      {enCours
        .filter(o => o.log?.[jour] != null)
        .map(o => (
          <Avancee key={o.id} o={o} jour={jour} />
        ))}
      {enCours.filter(o => !o.e).length < AU_PLUS && (
        <div className="ajout">
          <Saisie
            valeur={nom}
            saisir={setNom}
            placeholder={tr(enCours.length ? "Un autre objectif" : "Ton premier objectif")}
            aria-label={tr("Un nouvel objectif")}
            onKeyDown={e => e.key == "Enter" && creer()}
          />
          {nom.trim() && <Bouton onClick={creer}>{tr("Ajouter")}</Bouton>}
        </div>
      )}
      {enCours.length > 0 && (
        <Bouton classe="lien-discret" onClick={() => allerVoirLaPartie("plObj")}>
          {tr("Ouvrir mes objectifs")}
        </Bouton>
      )}
    </div>
  );
}

function Avancee({ o, jour }: { o: Objectif; jour: string }) {
  const derniere = Object.keys(o.log ?? {})
      .filter(d => d < jour && o.log![d])
      .sort()
      .at(-1),
    // Celles qui restent, et celles cochées ce jour-là : on peut se raviser.
    etapes = o.etapes.map((e, i) => ({ e, i })).filter(({ e }) => !e.ok || e.le == jour);
  return (
    <div className="oeuvre-du-jour">
      <b>{o.nom}</b>
      {derniere && (
        <p>
          <small>
            {(derniere == decaler(jour, -1) ? tr("Hier") : frEn("Le ", "On ") + jourEtMois(derniere)) +
              frEn(" : ", ": ")}
            {o.log![derniere]}
          </small>
        </p>
      )}
      {etapes.slice(0, 4).map(({ e, i }) => (
        <button
          key={i}
          type="button"
          className={"chk etape" + (e.ok ? " on" : "")}
          aria-pressed={!!e.ok}
          onClick={() =>
            changer(o.id, o => {
              const celle = o.etapes[i];
              if (celle.ok) {
                delete celle.ok;
                delete celle.le;
              } else Object.assign(celle, { ok: true, le: jour });
            })
          }
        >
          <i className="box">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12l6 6L20 6" />
            </svg>
          </i>
          <span>{e.x}</span>
        </button>
      ))}
      <Saisie
        type="zone"
        lignes={2}
        valeur={o.log![jour]}
        saisir={x => changer(o.id, o => void (o.log![jour] = x))}
        placeholder={tr("Ce que j'ai fait, et la suite")}
        aria-label={tr("Ce que j'ai fait, et la suite")}
      />
    </div>
  );
}
