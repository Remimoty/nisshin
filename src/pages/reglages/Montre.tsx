import { useEffect } from "react";
import { Bouton, Message } from "../../composants/Base";
import { enDuree, jourEtMois } from "../../outils/dates";
import { heureDite } from "../../outils/heures";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { montre } from "../../outils/panneaux";
import {
  autoriserLaSante,
  dernierRecu,
  derniersRepas,
  etatDeLaSante,
  etatDeLEcran,
  lireLaSante,
  lireLEcran,
  useEcran,
  useSante,
} from "../../outils/sante";
import { telephone, useTelephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

/** Relier la montre, par Health Connect. Le dernier relevé dit si elle transmet vraiment. */
export function Montre() {
  const j = useJournal(),
    lu = useSante(),
    etat = etatDeLaSante(),
    actif = montre(j, "sante"),
    repasPermis = !!telephone?.santeRepas?.(),
    avecRepas = montre(j, "repas");
  useTelephone();
  useEffect(lireLaSante, [actif, avecRepas, repasPermis, etat]);
  if (etat != "ok")
    return (
      <>
        <Bouton onClick={autoriserLaSante}>{tr("Connecter Health Connect")}</Bouton>
        <p>
          {tr(
            "Ton sommeil et tes pas rempliront leurs cases tout seuls. Lus sur ton téléphone, jamais envoyés ailleurs que dans ta copie.",
          )}
        </p>
      </>
    );
  const { nuit, pas } = dernierRecu(lu ?? {}),
    repas = derniersRepas(lu ?? {});
  return (
    <>
      <Bascule
        nom="Remplir mon sommeil et mes pas"
        aide="Ce que tu écris toi-même n'est jamais remplacé."
        actif={actif}
        basculer={oui =>
          modifier(j => {
            (j.pan ??= {}).sante = oui ? "2" : "0";
          })
        }
      />
      {actif && lu && (
        <Message>
          {[
            nuit
              ? frEn("Dernière nuit : ", "Last night: ") +
                `${heureDite(nuit.d)} → ${heureDite(nuit.f)} (${jourEtMois(nuit.jour)})`
              : tr("Aucune nuit reçue"),
            pas
              ? frEn("Pas\u00a0:\u00a0", "Steps:\u00a0") + `${pas.n.toLocaleString(langue())} (${jourEtMois(pas.jour)})`
              : tr("Aucun pas reçu"),
            ...(lu.erreur && !(nuit && pas) ? [tr("Health Connect ne répond pas.") + " (" + lu.erreur + ")"] : []),
          ].join(" · ")}
        </Message>
      )}
      {repasPermis && (
        <>
          <Bascule
            nom="Remplir mes repas"
            aide="Calories et apports, donnés par Yazio ou une autre appli. Coupé, ce qui est déjà noté reste."
            actif={avecRepas}
            basculer={oui => modifier(j => void ((j.pan ??= {}).repas = oui ? "2" : "0"))}
          />
          {avecRepas && lu && (
            <Message>
              {repas
                ? frEn("Dernier repas reçu : ", "Last meal received: ") + jourEtMois(repas)
                : tr("Aucun repas reçu")}
            </Message>
          )}
        </>
      )}
      {telephone?.santeRepas && !repasPermis && (
        <>
          <Bouton
            classe="chip"
            onClick={() => {
              modifier(j => void ((j.pan ??= {}).repas = "2"));
              autoriserLaSante();
            }}
          >
            {tr("Lire aussi mes repas")}
          </Bouton>
          <p>
            <small>
              {tr(
                "Si tu utilises Yazio ou une autre appli de repas, reliée à Health Connect : calories et apports se rempliront seuls.",
              )}
            </small>
          </p>
        </>
      )}
    </>
  );
}

/** Le temps passé sur le téléphone, compté par Android. Il faut l'accorder dans ses réglages : l'app ne peut que montrer le chemin. */
export function TempsDEcran() {
  const j = useJournal(),
    etat = etatDeLEcran(),
    lu = useEcran(),
    actif = j.pan?.ecran == "2",
    jour = Object.keys(lu ?? {})
      .sort()
      .at(-1);
  useTelephone();
  useEffect(lireLEcran, [actif, etat]);
  if (etat != "ok")
    return (
      <>
        <Bouton
          onClick={() => {
            modifier(j => void ((j.pan ??= {}).ecran = "2"));
            telephone!.ecranAutoriser!();
          }}
        >
          {tr("Autoriser le temps d'écran")}
        </Bouton>
        <p>
          {tr(
            "Android ouvre la liste des applis : choisis Nisshin, puis autorise l'accès. Seules les minutes sont gardées, jamais le nom des applis.",
          )}
        </p>
        <p>
          <small>
            {tr(
              "Interrupteur grisé ? Ouvre la fiche de Nisshin, touche les trois points en haut, puis « Autoriser les paramètres restreints ».",
            )}
          </small>
        </p>
        <Bouton classe="chip" onClick={() => telephone!.ouvrirSesReglages!()}>
          {tr("Ouvrir la fiche de Nisshin")}
        </Bouton>
      </>
    );
  return (
    <>
      <Bascule
        nom="Remplir mon temps d'écran"
        aide="Celui de ce téléphone. Ce que tu écris toi-même n'est jamais remplacé."
        actif={actif}
        basculer={oui => modifier(j => void ((j.pan ??= {}).ecran = oui ? "2" : "0"))}
      />
      {actif && jour && <Message>{`${enDuree(lu![jour])} (${jourEtMois(jour)})`}</Message>}
    </>
  );
}
