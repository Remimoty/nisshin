import { useState } from "react";
import { Bouton, Message, teinte } from "../composants/Base";
import { Saisie } from "../composants/Saisie";
import { aujourdhui } from "../outils/dates";
import { questionDuJour } from "../outils/duJour";
import { modifier, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { Tableau } from "./Accueil";

const lettres = (mot: string) => simplifier(mot).replace(/[^a-z0-9]/g, "");

/** La petite question du jour, cachée dans une tuile. */
export function Question({ jour }: { jour: string }) {
  const { quiz } = useJournal(),
    question = questionDuJour(jour),
    resultat = quiz?.[jour];
  const repondre = (ok: boolean) =>
    modifier(j => {
      (j.quiz ??= {})[jour] = { ok };
    });
  return (
    <div className="g panel quiz" style={teinte("#ee5a3f", { marginBottom: 12 })}>
      <h3>{tr(jour == aujourdhui() ? "La question du jour" : "La question de ce jour-là")}</h3>
      {question.oeuvre && <Tableau oeuvre={question.oeuvre} />}
      <p>{question.texte}</p>
      {resultat ? (
        <>
          <p style={{ fontWeight: 500 }}>
            {resultat.ok ? frEn("✓ Bien vu : ", "✓ Well done: ") : frEn("Raté, c’était : ", "Missed, it was: ")}
            {question.bonne}
          </p>
          <Score resultats={Object.values(quiz!)} />
        </>
      ) : question.choix ? (
        <div className="chips">
          {question.choix.map(choix => (
            <Bouton key={choix} classe="chip" onClick={() => repondre(choix == question.bonne)}>
              {choix}
            </Bouton>
          ))}
        </div>
      ) : (
        <MotAEcrire bonne={question.bonne} repondre={repondre} />
      )}
    </div>
  );
}

function Score({ resultats }: { resultats: { ok: boolean }[] }) {
  const bonnes = resultats.filter(r => r.ok).length,
    s = bonnes > 1 ? "s" : "";
  return (
    <small>
      {frEn(`${bonnes} bonne${s} réponse${s} sur ${resultats.length}`, `${bonnes} right out of ${resultats.length}`)}
    </small>
  );
}

/** Deux essais, avec un indice entre les deux. */
function MotAEcrire({ bonne, repondre }: { bonne: string; repondre: (ok: boolean) => void }) {
  const [ecrit, setEcrit] = useState(""),
    [indice, setIndice] = useState("");
  const valider = () => {
    if (!ecrit.trim()) return;
    if (lettres(ecrit) == lettres(bonne)) repondre(true);
    else if (indice) repondre(false);
    else
      setIndice(
        frEn(
          `Presque ! Il commence par ${bonne[0]} et compte ${bonne.length} lettres.`,
          `Not quite! It starts with ${bonne[0]} and has ${bonne.length} letters.`,
        ),
      );
  };
  return (
    <>
      <Saisie
        valeur={ecrit}
        saisir={setEcrit}
        placeholder={tr("Écris le mot")}
        aria-label={tr("Écris le mot")}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={e => e.key == "Enter" && valider()}
      />
      <Bouton onClick={valider}>{tr("Valider")}</Bouton>
      <Message>{indice}</Message>
    </>
  );
}
