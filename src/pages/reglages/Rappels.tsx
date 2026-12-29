import { Bouton } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { aujourdhui, decaler } from "../../outils/dates";
import { FAMILLES, messagesAVenir, type Famille } from "../../outils/messages";
import { MAXIMUM, rappelsActifs, rappelsPossibles, reglerLesRappels, useRappels } from "../../outils/rappels";
import { telephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

const TOUTES = Object.keys(FAMILLES) as Famille[];

/** Des rappels discrets, trois par jour au plus. */
export function Rappels() {
  const { actifs, heures, familles } = useRappels(),
    j = useJournal();
  if (!rappelsPossibles)
    return (
      <p>
        {tr(
          telephone
            ? "Mets l'app à jour pour avoir les rappels."
            : "Une page web ne peut pas te prévenir toute seule. Crée plutôt une alarme qui se répète dans l'appli Horloge ou Rappels de ton téléphone.",
        )}
      </p>
    );
  const changer = (nouvelles: string[]) => reglerLesRappels({ heures: nouvelles }, j);
  return (
    <>
      <Bascule
        nom="Me rappeler de noter ma journée"
        aide="Trois par jour au plus, et jamais si elle est déjà remplie."
        actif={actifs}
        basculer={oui => reglerLesRappels({ actifs: oui }, j)}
      />
      {actifs && !rappelsActifs() && (
        <>
          <p>{tr("Android bloque encore les notifications de Nisshin.")}</p>
          <Bouton onClick={() => telephone!.rappelsAutoriser!()}>{tr("Autoriser")}</Bouton>
        </>
      )}
      {actifs && (
        <>
          {heures.map((heure, i) => (
            <div key={i} className="heure-de-rappel">
              <Saisie
                type="time"
                aria-label={tr("Heure du rappel") + " " + (i + 1)}
                valeur={heure}
                saisir={t => t && changer(heures.map((h, k) => (k == i ? t : h)))}
              />
              {heures.length > 1 && (
                <Bouton
                  classe="chip"
                  aria-label={tr("Enlever ce rappel")}
                  onClick={() => changer(heures.filter((_, k) => k != i))}
                >
                  ×
                </Bouton>
              )}
            </div>
          ))}
          {heures.length < MAXIMUM && (
            <Bouton classe="chip" onClick={() => changer([...heures, heures.length == 1 ? "08:00" : "13:00"])}>
              {tr("+ Un autre rappel")}
            </Bouton>
          )}
          <Bascule
            nom="Rappels personnels"
            aide="Ils citent ton journal et ton Cercle. Android peut les montrer sur l'écran verrouillé."
            actif={familles.length > 0}
            basculer={oui => reglerLesRappels({ familles: oui ? TOUTES : [] }, j)}
          />
          {familles.length > 0 && (
            <>
              <div className="chips" style={{ marginTop: 10 }}>
                {TOUTES.map(f => (
                  <Bouton
                    key={f}
                    classe="chip"
                    actif={familles.includes(f)}
                    onClick={() =>
                      reglerLesRappels(
                        { familles: TOUTES.filter(x => (x == f ? !familles.includes(f) : familles.includes(x))) },
                        j,
                      )
                    }
                  >
                    {tr(FAMILLES[f])}
                  </Bouton>
                ))}
              </div>
              <label className="lab">{tr("Ce que ça donnerait")}</label>
              {[1, 2, 3].map(n => (
                <p key={n} className="exemple-de-rappel">
                  {messagesAVenir(j, familles, 1)[decaler(aujourdhui(), n)][0]}
                </p>
              ))}
            </>
          )}
          <p>
            <small>{tr("Certains téléphones retardent les rappels pour ménager la batterie.")}</small>
          </p>
        </>
      )}
    </>
  );
}
