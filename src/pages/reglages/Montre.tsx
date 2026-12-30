import { useEffect } from "react";
import { Bouton, Message } from "../../composants/Base";
import { jourEtMois } from "../../outils/dates";
import { heureDite } from "../../outils/heures";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { montre } from "../../outils/panneaux";
import { autoriserLaSante, dernierRecu, etatDeLaSante, lireLaSante, useSante } from "../../outils/sante";
import { useTelephone } from "../../outils/telephone";
import { Bascule } from "./Menu";

/** Relier la montre, par Health Connect. Le dernier relevé dit si elle transmet vraiment. */
export function Montre() {
  const j = useJournal(),
    lu = useSante(),
    etat = etatDeLaSante(),
    actif = montre(j, "sante");
  useTelephone();
  useEffect(lireLaSante, [actif, etat]);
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
  const { nuit, pas } = dernierRecu(lu ?? {});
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
          {lu.erreur && !nuit && !pas
            ? tr("Health Connect ne répond pas.") + " (" + lu.erreur + ")"
            : [
                nuit
                  ? frEn("Dernière nuit : ", "Last night: ") +
                    `${heureDite(nuit.d)} → ${heureDite(nuit.f)} (${jourEtMois(nuit.jour)})`
                  : tr("Aucune nuit reçue"),
                pas
                  ? frEn("Pas\u00a0:\u00a0", "Steps:\u00a0") +
                    `${pas.n.toLocaleString(langue())} (${jourEtMois(pas.jour)})`
                  : tr("Aucun pas reçu"),
              ].join(" · ")}
        </Message>
      )}
    </>
  );
}
