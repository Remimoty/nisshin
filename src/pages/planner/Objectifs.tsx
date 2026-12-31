import { useState } from "react";
import { Bouton, teinte } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import { useJournal, type Objectif } from "../../outils/journal";
import { aujourdhui, jourEcrit } from "../../outils/dates";
import { ouvrirJour } from "../../outils/navigation";
import { frEn, tr } from "../../outils/langue";
import { garder, useGarde } from "../../outils/magasin";
import { nouvelIdentifiant, planifier } from "../../outils/planner";
import { Piece } from "../../univers";
import { EnTeteDePartie } from "./Planner";

const AU_PLUS = 3,
  OUVERT = "objectif ouvert",
  NOUVEAU = "objectif à écrire";
/** Commence un objectif depuis une autre page. */
export const proposerUnObjectif = (nom: string) => garder(NOUVEAU, { ...vide(), nom });
const vide = (): Objectif => ({ id: nouvelIdentifiant(), nom: "", etapes: [] });

const faites = (o: Objectif) => o.etapes.filter(e => e.ok).length;
const changer = (id: string, recette: (o: Objectif) => void) =>
  planifier(p => {
    const o = p.obj?.find(o => o.id == id);
    if (o) recette(o);
  });

/** Trois objectifs en même temps, pas plus. Les autres attendent en pause, ou sont finis. */
export function Objectifs() {
  const tous = useJournal().plan?.obj ?? [],
    [ouvert, setOuvert] = useGarde(OUVERT, ""),
    [fiche, setFiche] = useGarde<Objectif | null>(NOUVEAU, null),
    enCours = tous.filter(o => !o.e),
    un = tous.find(o => o.id == ouvert),
    volet = fiche && <Fiche key={fiche.id} depart={fiche} fermer={() => setFiche(null)} />;
  if (un)
    return (
      <>
        <Un o={un} fermer={() => setOuvert("")} modifier={() => setFiche(un)} />
        {volet}
      </>
    );
  return (
    <>
      <EnTeteDePartie titre="Objectifs" />
      {!enCours.length && !fiche && (
        <p>{tr("Un objectif, c'est une envie, une raison, et une première petite étape.")}</p>
      )}
      {enCours.length > 0 && (
        <Piece
          nom="Objectifs"
          objectifs={enCours.map(o => ({
            ...{ id: o.id, nom: o.nom, quand: o.quand ?? "", faites: faites(o), total: o.etapes.length },
            ...{ suite: o.etapes.find(e => !e.ok)?.x ?? "", ouvrir: () => setOuvert(o.id) },
          }))}
          sinon={enCours.map(o => (
            <Ligne key={o.id} o={o} ouvrir={() => setOuvert(o.id)} />
          ))}
        />
      )}
      {enCours.length < AU_PLUS ? (
        <Bouton classe="btn wide" onClick={() => setFiche(vide())}>
          {tr("Un nouvel objectif")}
        </Bouton>
      ) : (
        <p>
          <small>{tr("Trois au plus en même temps. Finis-en un, ou mets-le en pause.")}</small>
        </p>
      )}
      {[
        ["p", "En pause"],
        ["f", "Finis"],
      ].map(([etat, nom]) => {
        const ceux = tous.filter(o => o.e == etat);
        return (
          ceux.length > 0 && (
            <div key={etat} className="g panel lignes">
              <h3>{tr(nom)}</h3>
              {ceux.map(o => (
                <button key={o.id} type="button" onClick={() => setOuvert(o.id)}>
                  <span>{o.nom}</span>
                  <small>{o.etapes.length > 0 && `${faites(o)} / ${o.etapes.length}`}</small>
                </button>
              ))}
            </div>
          )
        );
      })}
      {volet}
    </>
  );
}

function Ligne({ o, ouvrir }: { o: Objectif; ouvrir: () => void }) {
  const suite = o.etapes.find(e => !e.ok);
  return (
    <Bouton classe="g panel objectif" onClick={ouvrir}>
      <span>
        <b>{o.nom}</b>
        <small>{o.quand}</small>
      </span>
      <progress max={o.etapes.length || 1} value={faites(o)} />
      <small>
        {!o.etapes.length
          ? tr("Ajoute une première étape")
          : suite
            ? `${faites(o)} / ${o.etapes.length} · ${frEn("prochaine : ", "next: ")}${suite.x}`
            : tr("Toutes les étapes sont faites")}
      </small>
    </Bouton>
  );
}

function Un({ o, fermer, modifier }: { o: Objectif; fermer: () => void; modifier: () => void }) {
  const [etape, setEtape] = useState(""),
    enCours = (useJournal().plan?.obj ?? []).filter(x => !x.e).length,
    prochaine = o.etapes.findIndex(e => !e.ok);
  const ajouter = () => {
    if (!etape.trim()) return;
    changer(o.id, o => void o.etapes.push({ x: etape.trim() }));
    setEtape("");
  };
  const passer = (e?: string) => {
    changer(o.id, o => {
      if (e) o.e = e;
      else delete o.e;
    });
    fermer();
  };
  return (
    <>
      <EnTeteDePartie titre="Objectifs" retour={fermer} />
      <div className="g panel">
        <h3>{o.nom}</h3>
        {o.quand && <small>{o.quand}</small>}
        {o.pourquoi && <p>{o.pourquoi}</p>}
        {o.senti && (
          <p>
            <small>{tr("Quand ce sera fait, je me sentirai")}</small>
            <br />
            {o.senti}
          </p>
        )}
        <Bouton classe="chip" onClick={modifier}>
          {tr("Modifier")}
        </Bouton>
      </div>
      <div className="g panel">
        <h3>{tr("Les étapes")}</h3>
        {o.etapes.map((e, i) => (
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
                } else Object.assign(celle, { ok: true, le: aujourdhui() });
              })
            }
          >
            <i className="box">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12l6 6L20 6" />
              </svg>
            </i>
            <span>{e.x}</span>
            {i == prochaine && <small>{tr("la prochaine")}</small>}
          </button>
        ))}
        <div className="ajout">
          <Saisie
            valeur={etape}
            saisir={setEtape}
            placeholder={tr(o.etapes.length ? "Une étape de plus" : "La plus petite étape possible")}
            aria-label={tr("Une étape de plus")}
          />
          <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        </div>
      </div>
      {Object.keys(o.log ?? {}).length > 0 && (
        <div className="g panel lignes">
          <h3>{tr("Mes avancées")}</h3>
          {Object.keys(o.log!)
            .sort()
            .reverse()
            .slice(0, 30)
            .map(jour => (
              <button key={jour} type="button" onClick={() => ouvrirJour(jour)}>
                <span>
                  <small>{jourEcrit(jour)}</small>
                  {o.log![jour] || tr("J'ai avancé")}
                </span>
              </button>
            ))}
        </div>
      )}
      <div className="chips">
        {o.e ? (
          <Bouton disabled={enCours >= AU_PLUS} onClick={() => passer()}>
            {tr("Reprendre")}
          </Bouton>
        ) : (
          <>
            <Bouton onClick={() => passer("f")}>{tr("C'est fini")}</Bouton>
            <Bouton onClick={() => passer("p")}>{tr("Mettre en pause")}</Bouton>
          </>
        )}
      </div>
    </>
  );
}

/** Écrire un objectif, ou le corriger. Les étapes s'écrivent une par ligne ; celles déjà cochées le restent. */
function Fiche({ depart, fermer }: { depart: Objectif; fermer: () => void }) {
  const [o, setO] = useState(depart),
    [etapes, setEtapes] = useState(depart.etapes.map(e => e.x).join("\n")),
    [sur, setSur] = useState(false),
    connu = !!useJournal().plan?.obj?.some(x => x.id == o.id);
  const enregistrer = () => {
    const propre: Objectif = {
      id: o.id,
      nom: o.nom.trim(),
      ...(o.quand?.trim() && { quand: o.quand.trim() }),
      ...(o.pourquoi?.trim() && { pourquoi: o.pourquoi.trim() }),
      ...(o.senti?.trim() && { senti: o.senti.trim() }),
      ...(o.e && { e: o.e }),
      ...(depart.log && { log: depart.log }),
      etapes: etapes
        .split("\n")
        .map(x => x.trim())
        .filter(Boolean)
        .map(x => depart.etapes.find(e => e.x == x) ?? { x }),
    };
    planifier(p => {
      const liste = (p.obj ??= []),
        place = liste.findIndex(x => x.id == o.id);
      if (place < 0) liste.push(propre);
      else liste[place] = propre;
    });
    fermer();
  };
  return (
    <Volet fermer={fermer} style={teinte("#ee5a3f")}>
      <h3>{tr(connu ? "Mon objectif" : "Un nouvel objectif")}</h3>
      {(
        [
          ["nom", "Quoi ?", "Finir mon solo"],
          ["quand", "Pour quand ? (facultatif)", "juin"],
          ["pourquoi", "Pourquoi je le veux (facultatif)", "Pour le jouer devant quelqu'un."],
          ["senti", "Quand ce sera fait, je me sentirai (facultatif)", "fier, et libre"],
        ] as const
      ).map(([cle, nom, exemple]) => (
        <label key={cle} className="question">
          <span className="lab">{tr(nom)}</span>
          <Saisie valeur={o[cle] ?? ""} saisir={x => setO({ ...o, [cle]: x })} placeholder={tr(exemple)} />
        </label>
      ))}
      <label className="question">
        <span className="lab">{tr("Les étapes, une par ligne (facultatif)")}</span>
        <Saisie type="zone" lignes={4} valeur={etapes} saisir={setEtapes} />
      </label>
      <div className="chips fin">
        <Bouton disabled={!o.nom.trim()} onClick={enregistrer}>
          {tr("Enregistrer")}
        </Bouton>
        {connu && (
          <Bouton
            onClick={() => {
              if (!sur) return setSur(true);
              planifier(p => void (p.obj = p.obj?.filter(x => x.id != o.id)));
              fermer();
            }}
          >
            {tr(sur ? "Confirmer la suppression" : "Supprimer")}
          </Bouton>
        )}
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}
