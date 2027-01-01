import { useState } from "react";
import { useJournal } from "../outils/journal";
import { useGarde } from "../outils/magasin";
import { QUETE_DEMANDEE } from "../outils/navigation";
import { tr } from "../outils/langue";
import { aujourdhui } from "../outils/dates";
import { AUTRES, queteDe, queteDuJour, repondreALaQuete, uneAutreQuete, type EtatDeQuete } from "../outils/quetes";
import { Bouton, Icone, teinte } from "./Base";
import { CaseDuJour } from "./CaseDuJour";
import { Picto } from "./Picto";
import { usePlaces } from "./places";
import { Seconde } from "./Seconde";
import { Volet } from "./Volet";

export const COULEUR_DES_QUETES = "#c25b9c";

/** La quête du jour : cachée dans sa case, puis rangée en petit dans le coin, rose si elle est faite, grise si elle a été laissée. */
export function QueteDuJour({ grande }: { grande?: boolean }) {
  const j = useJournal(),
    { le } = usePlaces(),
    notee = j.quetes?.[le],
    [cachee] = useState(() => queteDuJour(j)),
    quete = notee ? queteDe(notee.q) : cachee?.q,
    etat = notee?.e,
    n = notee?.n ?? 0,
    // Venu de la notification : elle s'ouvre toute seule.
    [demandee, setDemandee] = useGarde(QUETE_DEMANDEE, ""),
    [touchee, setOuverte] = useState(false),
    ouverte = touchee || demandee == aujourdhui(),
    [filme, setFilme] = useState(false);
  if (!quete) return null;
  const dire = (e: EtatDeQuete) => repondreALaQuete(le, quete.numero, e, n),
    fermer = () => {
      setOuverte(false);
      setDemandee("");
    },
    ouvrir = () => {
      if (!etat) dire("vue");
      setOuverte(true);
    },
    nom = etat ? quete.nom : tr("Quête du jour");
  return (
    <>
      {grande ? (
        <CaseDuJour
          {...{ couleur: COULEUR_DES_QUETES, nom, onClick: ouvrir, neuf: !etat }}
          faite={etat == "fait"}
          laissee={etat == "non"}
          dessin={<Picto nom="cible" />}
        />
      ) : (
        <button
          type="button"
          className={"quete-rangee" + (etat == "fait" ? " on" : etat == "non" ? " laissee" : "")}
          style={teinte(COULEUR_DES_QUETES)}
          aria-label={`${nom} (${tr(etat == "fait" ? "faite" : etat == "non" ? "laissée" : "en cours")})`}
          onClick={ouvrir}
        >
          {etat == "fait" ? <Icone nom="Terminer" /> : <Picto nom="cible" />}
        </button>
      )}
      {ouverte && (
        <Volet fermer={fermer} style={teinte(COULEUR_DES_QUETES)}>
          <div className="quete">
            <small>
              {tr(etat == "non" ? "Laissée tout à l'heure" : etat == "fait" ? "Quête faite" : "Quête du jour")}
            </small>
            <h3>{quete.nom}</h3>
            <p>{quete.dit}</p>
            {etat == "non" && <p>{tr("Finalement, l'envie est venue ?")}</p>}
            {etat == "oui" ? (
              <>
                <Bouton
                  classe="btn start"
                  onClick={() => {
                    dire("fait");
                    fermer();
                  }}
                >
                  {tr("C'est fait")}
                </Bouton>
                <div className="deux">
                  {quete.film && le == aujourdhui() && (
                    <Bouton
                      onClick={() => {
                        fermer();
                        setFilme(true);
                      }}
                    >
                      {tr("Filmer")}
                    </Bouton>
                  )}
                  <Bouton
                    onClick={() => {
                      dire("non");
                      fermer();
                    }}
                  >
                    {tr("Finalement, non")}
                  </Bouton>
                </div>
              </>
            ) : etat == "fait" ? (
              <div className="deux">
                <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
                <Bouton onClick={() => dire("oui")}>{tr("Pas encore, en fait")}</Bouton>
              </div>
            ) : (
              <>
                <Bouton
                  classe="btn start"
                  onClick={() => {
                    dire("oui");
                    fermer();
                  }}
                >
                  {tr("J'y vais")}
                </Bouton>
                <div className="deux">
                  {etat != "non" && n < AUTRES && (
                    <Bouton onClick={() => uneAutreQuete(j, le, quete.numero, n)}>{tr("Une autre")}</Bouton>
                  )}
                  <Bouton
                    onClick={() => {
                      dire("non");
                      fermer();
                    }}
                  >
                    {tr(etat == "non" ? "Toujours pas" : "Pas ce soir")}
                  </Bouton>
                </div>
              </>
            )}
            {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
            <button type="button" id="back" hidden onClick={fermer} />
          </div>
        </Volet>
      )}
      {filme && <Seconde jour={le} fermer={() => setFilme(false)} gardee={() => dire("fait")} />}
    </>
  );
}
