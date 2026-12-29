import { Bouton } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { MAXIMUM, rappelsActifs, rappelsPossibles, reglerLesRappels, useRappels } from "../../outils/rappels";
import { telephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

/** Des rappels discrets, trois par jour au plus. */
export function Rappels() {
  const { actifs, heures } = useRappels(),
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
        aide="Jamais si elle est déjà remplie. Rien de ton journal n'y apparaît."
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
          <p>
            <small>{tr("Certains téléphones retardent les rappels pour ménager la batterie.")}</small>
          </p>
        </>
      )}
    </>
  );
}
