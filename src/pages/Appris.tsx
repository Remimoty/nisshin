import { useState } from "react";
import { Bouton, Panneau } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { aujourdhui, jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { direLeScore, ludiquesPossibles, repondreIci, useLudique, useQuestionEnAttente } from "../outils/ludique";
import { APPRIS, ouvrirReglage } from "../outils/navigation";
import { questionDe, SORTES } from "../outils/questions";

type Reponse = { c: string; r: string; ok: boolean };
const SEMAINES = 14;

/** Ce que les notifications ludiques m'ont fait retenir, jour par jour. */
export function Appris() {
  const { appris = {} } = useJournal(),
    { actifs } = useLudique(),
    [tout, setTout] = useState(false),
    jour = aujourdhui(),
    avant = Object.keys(appris)
      .filter(d => d < jour && appris[d].length)
      .sort()
      .reverse(),
    // La dernière réponse à une question compte : ce qui a été raté puis retrouvé est appris.
    etat = new Map(
      Object.keys(appris)
        .sort()
        .flatMap(d => appris[d].map(a => [a.c, a.ok] as const)),
    ),
    sues = [...etat.values()].filter(Boolean).length,
    aRevoir = etat.size - sues;
  return (
    <>
      <EnTete page={APPRIS} />
      {!actifs && (
        <Panneau couleur="#f2a541" marge>
          <h3>{tr("Apprendre en passant")}</h3>
          <p>
            {tr(
              ludiquesPossibles
                ? "Une ou deux petites questions par jour, en notification. Tu touches une réponse, elle s'en va, et le résultat t'attend ici."
                : "Une ou deux petites questions par jour : un mot, un tableau, un album. Elles t'attendent ici.",
            )}
          </p>
          <Bouton onClick={() => ouvrirReglage("Notifications ludiques", "Moi")}>
            {tr("Choisir dans les réglages")}
          </Bouton>
        </Panneau>
      )}
      <EnAttente />
      {appris[jour]?.length > 0 && (
        <Panneau couleur="#2a9d8f" marge>
          <h3>{tr("Aujourd'hui") + " · " + direLeScore(appris[jour])}</h3>
          <Reponses liste={appris[jour]} />
        </Panneau>
      )}
      {avant.length > 0 && (
        <Panneau couleur="#5b7fd6" marge long={avant.length > 8}>
          <h3>{tr("Les jours d'avant")}</h3>
          {(tout ? avant : avant.slice(0, SEMAINES)).map(d => (
            <details key={d}>
              <summary>
                <span>{jourEcrit(d)}</span>
                <small>{direLeScore(appris[d])}</small>
              </summary>
              <Reponses liste={appris[d]} />
            </details>
          ))}
          {!tout && avant.length > SEMAINES && (
            <div className="chips fin">
              <Bouton classe="chip" onClick={() => setTout(true)}>
                {tr("Tout voir")}
              </Bouton>
            </div>
          )}
        </Panneau>
      )}
      {etat.size > 0 && (
        <p className="en-tout">
          {frEn(
            `En tout : ${sues} chose${sues > 1 ? "s" : ""} retenue${sues > 1 ? "s" : ""}`,
            `In all: ${sues} learned`,
          ) + (aRevoir ? frEn(`, ${aRevoir} à revoir`, `, ${aRevoir} to review`) : "")}
        </p>
      )}
      {actifs && !etat.size && <p className="vide">{tr("Rien encore : la première question arrive bientôt.")}</p>}
    </>
  );
}

/** La question du moment, si la notification est passée sans réponse, ou s'il n'y en a pas sur cet appareil. */
function EnAttente() {
  const attente = useQuestionEnAttente();
  if (!attente) return null;
  const { t, q } = attente;
  return (
    <Panneau couleur="#ee5a3f" marge>
      <h3>{tr(SORTES[q.sorte][1])}</h3>
      {q.img && <img className="tableau-a-trouver" src={`oeuvres/${q.img}.webp`} alt={q.texte} />}
      <p>{q.texte}</p>
      <div className="chips">
        {q.choix.map((choix, i) => (
          <Bouton key={choix} classe="chip" onClick={() => repondreIci(t, i)}>
            {choix}
          </Bouton>
        ))}
      </div>
    </Panneau>
  );
}

/** Chaque réponse : juste ou pas, et ce qu'il y a à en retenir. Sert aussi au jour choisi dans le calendrier. */
export function Reponses({ liste }: { liste: Reponse[] }) {
  const j = useJournal();
  return liste.map(({ c, r, ok }) => {
    const q = questionDe(c, j);
    return (
      <div key={c} className="appris">
        <i className={ok ? "ok" : undefined} role="img" aria-label={tr(ok ? "Bien vu" : "Raté")}>
          {ok ? "✓" : "×"}
        </i>
        <div>
          {/* Une question retirée des listes depuis : il reste ce qu'on avait répondu. */}
          {q?.nom ?? c.replace(/^\w+:|\|.*$/g, "")}
          <small>
            {q?.dit}
            {!ok && " " + frEn(`Tu avais dit «\u00a0${r}\u00a0».`, `You said “${r}”.`)}
          </small>
        </div>
        {q?.img && <img src={`oeuvres/${q.img}.webp`} alt="" />}
      </div>
    );
  });
}
