import { useState } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Volet } from "../composants/Volet";
import { aujourdhui } from "../outils/dates";
import { finirLEssai, lancerLEssai, ouEnEstLEssai, prolongerLEssai, regardsPossibles } from "../outils/essai";
import { habitudesDe } from "../outils/habitudes";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { montre } from "../outils/panneaux";

/** Une question sur soi, trois semaines, et l'écart. Ouverte dans les tendances, à côté de « Ce qui va ensemble ». */
export function Experience() {
  const j = useJournal(),
    [choix, setChoix] = useState(false),
    ou = ouEnEstLEssai(j);
  if (!montre(j, "essai") || !habitudesDe(j, aujourdhui()).length || !regardsPossibles(j).length) return null;
  const jours = (n: number, avec: boolean) =>
    avec ? frEn(`les ${n} jours avec`, `the ${n} days with it`) : frEn(`les ${n} jours sans`, `the ${n} days without`);
  return (
    <>
      {ou ? (
        <div className="g panel" style={teinte("#c25b9c", { marginTop: 12 })}>
          <h3>{tr("Mon expérience")}</h3>
          <small>
            {ou.habitude.nom} · {tr(ou.regard.nom).toLowerCase()} ·{" "}
            {frEn(`${ou.passes} jours sur ${ou.total}`, `${ou.passes} of ${ou.total} days`)}
          </small>
          {!ou.fini && (
            <>
              <progress max={ou.total} value={ou.passes} />
              <p>
                {tr("Vis normalement, et note tes journées. La réponse viendra à la fin, pour ne pas t'influencer.")}
              </p>
            </>
          )}
          {ou.resultat && (
            <>
              <div className="chiffres deux">
                <div style={teinte("#5b7fd6")}>
                  <b>{ou.resultat.avec}</b>
                  <small>{jours(ou.avec, true)}</small>
                </div>
                <div style={teinte("#5b7fd6")}>
                  <b>{ou.resultat.sans}</b>
                  <small>{jours(ou.sans, false)}</small>
                </div>
              </div>
              <p>{ou.resultat.conclusion}</p>
              <small>{tr("C'est court : un indice, pas une preuve.")}</small>
            </>
          )}
          {ou.fini && !ou.resultat && (
            <p>{tr("Il faut au moins quatre jours avec, et quatre jours sans, pour comparer. Continue un peu.")}</p>
          )}
          <div className="chips">
            {ou.fini && (
              <Bouton classe="chip" onClick={prolongerLEssai}>
                {tr("Continuer trois semaines")}
              </Bouton>
            )}
            <Bouton classe="chip" onClick={finirLEssai}>
              {tr(ou.fini ? "Terminer l'expérience" : "Arrêter")}
            </Bouton>
          </div>
        </div>
      ) : (
        <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={() => setChoix(true)}>
          {tr("Essayer quelque chose trois semaines")}
        </Bouton>
      )}
      {choix && <Lancer fermer={() => setChoix(false)} />}
    </>
  );
}

function Lancer({ fermer }: { fermer: () => void }) {
  const j = useJournal(),
    habitudes = habitudesDe(j, aujourdhui()),
    regards = regardsPossibles(j),
    [h, setH] = useState(habitudes[0].id),
    [m, setM] = useState(regards[0][0]);
  return (
    <Volet fermer={fermer} style={teinte("#c25b9c")}>
      <h3>{tr("Essayer quelque chose")}</h3>
      <span className="lab">{tr("Pendant trois semaines, je suis mon habitude")}</span>
      <Choix options={habitudes.map(x => [x.id, x.nom] as const)} valeur={h} choisir={setH} />
      <span className="lab">{tr("Et je regarde")}</span>
      <Choix options={regards.map(([cle, r]) => [cle, tr(r.nom)] as const)} valeur={m} choisir={setM} />
      <p>
        <small>
          {tr("Rien de plus à remplir. Ne la fais pas tous les jours : sans jours sans, il n'y a rien à comparer.")}
        </small>
      </p>
      <div className="chips fin">
        <Bouton
          onClick={() => {
            lancerLEssai(h, m);
            fermer();
          }}
        >
          {tr("Commencer")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}
