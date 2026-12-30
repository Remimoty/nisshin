import { useEffect, useState } from "react";
import { Bouton, Panneau } from "../composants/Base";
import { ListeDeChamps } from "../composants/Champs";
import { Picto } from "../composants/Picto";
import { couleurDeTheme } from "../outils/couleurs";
import { avancementDuJour, choisirSorteDeJour, questionsBreves } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";

/** Un jour de travail : trois questions sur une seule page, puis plus rien à faire. */
export function JourDeTravail({ jour }: { jour: string }) {
  const j = useJournal(),
    faites = avancementDuJour(j, jour),
    complet = faites.every(Boolean),
    commence = faites.some(Boolean),
    devine = !j.jours?.[jour],
    // La page ne se referme pas sous le doigt : on touche « Terminer », ou l'on revient plus tard.
    [fini, setFini] = useState(complet);
  // Un jour deviné par l'agenda, puis rempli, reste un jour de travail même si l'agenda change.
  useEffect(() => {
    if (commence && devine) choisirSorteDeJour(jour, "t");
  }, [commence, devine, jour]);
  const energie = (
    <Bouton classe="btn wide avec-dessin energie" onClick={() => choisirSorteDeJour(jour, "e")}>
      <Picto nom="flamme" /> {tr("J'ai de l'énergie : tout montrer")}
    </Bouton>
  );
  if (complet && fini)
    return (
      <>
        <div className="journee-gardee">
          <Panneau couleur="#2a9d8f" marge>
            <h3>{tr("Ta journée est gardée")}</h3>
            <small>{tr("Le reste peut attendre.")}</small>
            <div className="chips">
              <Bouton classe="chip" onClick={() => setFini(false)}>
                {tr("Revoir mes réponses")}
              </Bouton>
            </div>
          </Panneau>
        </div>
        {energie}
      </>
    );
  return (
    <>
      {questionsBreves(j).map(({ theme, champ }) => (
        <Panneau key={champ.nom} couleur={couleurDeTheme(j, theme)} marge>
          <ListeDeChamps champs={[champ]} theme={theme} jour={jour} replies={[]} />
        </Panneau>
      ))}
      {complet ? (
        // Même forme que « J'ai de l'énergie » : il prend sa place sans rien décaler.
        <Bouton classe="btn wide avec-dessin" onClick={() => setFini(true)}>
          {tr("Terminer")}
        </Bouton>
      ) : (
        energie
      )}
    </>
  );
}
