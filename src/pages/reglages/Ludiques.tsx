import { Bouton } from "../../composants/Base";
import { Heure } from "../../composants/Heure";
import { direHeure } from "../../outils/heures";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import {
  AU_PLUS,
  questionsParJour,
  heureDuSoir,
  ludiquesPossibles,
  reglerLesLudiques,
  useLudique,
} from "../../outils/ludique";
import { allerVoir, APPRIS } from "../../outils/navigation";
import { SORTES, TOUTES } from "../../outils/questions";
import { rythmeDesQuetes } from "../../outils/quetes";
import { rappelsActifs } from "../../outils/rappels";
import { telephone } from "../../outils/telephone";
import { Bascule, Rangee, Segment } from "./Menu";

/** Une petite question à laquelle on répond d'un toucher. Coupées, il n'en reste que ce qui a été appris. */
export function Ludiques() {
  const j = useJournal(),
    { actifs, combien, de, a, sortes, soir, son, instant, quete } = useLudique(),
    unePrevue = actifs || quete || instant != "0",
    parJour = questionsParJour({ ...useLudique(), combien: AU_PLUS, actifs: true });
  return (
    <>
      <Bascule
        nom="Apprendre en passant"
        aide={
          ludiquesPossibles
            ? "Une petite question en notification. Tu réponds d'un toucher, sans ouvrir l'app."
            : "Une page web ne peut pas te prévenir : les questions t'attendent dans la bibliothèque, sous l'ampoule."
        }
        actif={actifs}
        basculer={oui => reglerLesLudiques({ actifs: oui }, j)}
      />
      {ludiquesPossibles && (
        <>
          <Rangee nom="L'instant au hasard">
            <Segment
              options={[
                ["0", "Jamais"],
                ["1", "Parfois"],
                ["2", "Chaque jour"],
              ]}
              valeur={instant}
              choisir={instant => reglerLesLudiques({ instant }, j)}
            />
            <small>
              {tr(
                "À une heure que tu ne connais pas : « Maintenant ». Une seconde à filmer, telle quelle. Jamais un jour de travail.",
              )}
            </small>
          </Rangee>
          {rythmeDesQuetes(j) != "0" && (
            <Bascule
              nom="Me rappeler la quête du jour"
              aide="Une notification les jours où elle n'a pas encore été ouverte."
              actif={quete}
              basculer={oui => reglerLesLudiques({ quete: oui }, j)}
            />
          )}
        </>
      )}
      {unePrevue && ludiquesPossibles && !telephone?.rappelsPermis?.() && (
        <>
          <p>{tr("Android bloque encore les notifications de Nisshin.")}</p>
          <Bouton onClick={() => telephone!.rappelsAutoriser!()}>{tr("Autoriser")}</Bouton>
        </>
      )}
      {actifs && (
        <>
          {parJour > 1 && (
            <>
              <span className="lab">{tr("Combien de questions par jour")}</span>
              <Segment
                options={Array.from({ length: parJour }, (_, i) => [String(i + 1), String(i + 1)] as const)}
                valeur={String(Math.min(combien, parJour))}
                choisir={n => reglerLesLudiques({ combien: +n }, j)}
              />
            </>
          )}
          {parJour < AU_PLUS && (
            <p>
              <small>{tr("Trois notifications par jour au plus, l'instant et la quête compris.")}</small>
            </p>
          )}
          <span className="lab">{tr("Ce que je veux apprendre")}</span>
          <div className="chips">
            {TOUTES.map(s => (
              <Bouton
                key={s}
                classe="chip"
                actif={sortes.includes(s)}
                onClick={() => {
                  const suite = TOUTES.filter(x => (x == s ? !sortes.includes(s) : sortes.includes(x)));
                  // Toujours au moins une sorte ; pour tout couper, il y a l'interrupteur.
                  if (suite.length) reglerLesLudiques({ sortes: suite }, j);
                }}
              >
                {tr(SORTES[s][0])}
              </Bouton>
            ))}
          </div>
          {ludiquesPossibles && (
            <>
              <Bascule
                nom="Le résultat, le soir"
                aide={
                  rappelsActifs() && heureDuSoir() != "21:00"
                    ? "Avec ton dernier rappel : une seule notification pour les deux."
                    : "À la place de ton rappel de 21 h, s'il y en a un : une seule notification pour les deux."
                }
                actif={soir}
                basculer={oui => reglerLesLudiques({ soir: oui }, j)}
              />
              <Bascule
                nom="Avec un son"
                aide="Éteint, elles arrivent sans bruit ni vibration."
                actif={son}
                basculer={oui => reglerLesLudiques({ son: oui }, j)}
              />
              <p>
                <small>
                  {tr("Selon ton téléphone, il faut dérouler la notification pour voir les réponses.") +
                    (soir ? " " + frEn("Résultat à ", "Result at ") + direHeure(heureDuSoir()) + "." : "")}
                </small>
              </p>
            </>
          )}
        </>
      )}
      {unePrevue && (
        <>
          <span className="lab">{tr("Entre ces deux heures")}</span>
          <div className="entre-deux-heures">
            <Heure obligatoire nom={tr("Pas avant")} valeur={de} saisir={t => t && reglerLesLudiques({ de: t }, j)} />
            <Heure obligatoire nom={tr("Pas après")} valeur={a} saisir={t => t && reglerLesLudiques({ a: t }, j)} />
          </div>
        </>
      )}
      <Bouton classe="lien-discret" onClick={() => allerVoir(APPRIS)}>
        {tr("Ce que j'ai appris")}
      </Bouton>
    </>
  );
}
