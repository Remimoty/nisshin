import { Bouton } from "../../composants/Base";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { telechargerLIa, useIa } from "../../outils/ia";
import { montre } from "../../outils/panneaux";
import { Bascule, Famille } from "./Menu";

/** Le réglage n'existe que si ce téléphone a une IA. */
export function Ia() {
  const j = useJournal(),
    { etat, recu } = useIa(),
    actif = montre(j, "ia");
  if (etat == "absente") return null;
  return (
    <Famille nom="Shin, l'IA de ton téléphone">
      <Bascule
        nom="Ranger mes récits et mes relevés"
        aide="Dans Raconte et dans le Budget. Rien ne quitte ton téléphone, et tu vérifies toujours avant d'enregistrer."
        actif={actif}
        basculer={oui =>
          modifier(j => {
            (j.pan ??= {}).ia = oui ? "2" : "0";
          })
        }
      />
      {actif && etat == "a-telecharger" && (
        <>
          <p>{tr("Android doit d'abord télécharger le modèle. Il est lourd : fais-le en wifi.")}</p>
          <Bouton onClick={telechargerLIa}>{tr("Télécharger le modèle")}</Bouton>
        </>
      )}
      {actif && etat == "telecharge" && (
        <p role="status">
          {tr("Téléchargement en cours…")}
          {recu > 0 && " " + Math.round(recu / 1_000_000).toLocaleString(langue()) + frEn(" Mo", " MB")}
        </p>
      )}
    </Famille>
  );
}
