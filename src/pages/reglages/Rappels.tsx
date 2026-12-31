import { Bouton } from "../../composants/Base";
import { Picto } from "../../composants/Picto";
import { Heure } from "../../composants/Heure";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { dessinDe, FAMILLES, messagesAVenir, nomDeFamille, type Famille } from "../../outils/messages";
import { MAXIMUM, rappelsActifs, rappelsPossibles, reglerLesRappels, useRappels } from "../../outils/rappels";
import { telephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

/** La même que celle des rappels dans Rappel.java : on la sent en l'activant. */
const VIBRATION = [400, 200, 400, 200, 600];

/** Des rappels discrets, trois par jour au plus. */
export function Rappels() {
  const { actifs, heures, familles, vibre } = useRappels(),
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
        aide="Trois par jour au plus. Journée déjà remplie : seuls un anniversaire ou le bilan du dimanche passent."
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
              <Heure
                obligatoire
                nom={tr("Heure du rappel") + " " + (i + 1)}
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
            nom="Faire vibrer"
            aide="Trois vibrations franches, pour qui n'entend pas toujours son téléphone. « Ne pas déranger » reste respecté."
            actif={!!vibre}
            basculer={oui => {
              reglerLesRappels({ vibre: oui }, j);
              if (oui) navigator.vibrate?.(VIBRATION);
            }}
          />
          <Bascule
            nom="Rappels personnels"
            aide="Ils citent ton journal et ton Cercle. Android peut les montrer sur l'écran verrouillé."
            actif={familles.length > 0}
            basculer={oui => reglerLesRappels({ familles: oui ? FAMILLES : [] }, j)}
          />
          {familles.length > 0 && (
            <>
              <div className="chips" style={{ marginTop: 10 }}>
                {FAMILLES.map(f => (
                  <Bouton
                    key={f}
                    classe="chip"
                    actif={familles.includes(f)}
                    onClick={() =>
                      reglerLesRappels(
                        { familles: FAMILLES.filter(x => (x == f ? !familles.includes(f) : familles.includes(x))) },
                        j,
                      )
                    }
                  >
                    <Picto nom={dessinDe(f)} /> {tr(nomDeFamille(f))}
                  </Bouton>
                ))}
              </div>
              <label className="lab">{tr("Ce que ça donnerait")}</label>
              <Exemples familles={familles} />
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

/** Les trois prochains rappels qui citeraient vraiment quelque chose. */
function Exemples({ familles }: { familles: Famille[] }) {
  const j = useJournal(),
    prochains = Object.values(messagesAVenir(j, familles, ["21:00"]))
      .flat()
      .filter(m => m.famille);
  if (!prochains.length)
    return <p>{tr("Ton journal est encore trop jeune : les rappels resteront neutres au début.")}</p>;
  return prochains.slice(0, 3).map(({ texte, famille }, i) => (
    <p key={i} className="exemple-de-rappel avec-icone">
      <Picto nom={dessinDe(famille!)} />
      <span>{texte}</span>
    </p>
  ));
}
