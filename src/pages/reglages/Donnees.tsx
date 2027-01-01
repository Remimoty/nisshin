import { useState } from "react";
import type { Age } from "../../donnees/fictif";
import { Bouton } from "../../composants/Base";
import { essayerLeFictif, quitterLeFictif } from "../../outils/fictif";
import { echangeAllume } from "../../outils/echange";
import { grandEcran } from "../../outils/ecran";
import { MonOrdinateur } from "./MonOrdinateur";
import { lieuDeCopie, useCopie } from "../../outils/copie";
import { FICTIF, useJournal } from "../../outils/journal";
import { montre } from "../../outils/panneaux";
import { useSouvenirs } from "../../outils/souvenirs";
import { tr } from "../../outils/langue";
import { protection, telephone, useTelephone } from "../../outils/telephone";
import { Famille, Menu, Segment } from "./Menu";
import { CapsuleScellee, RepartirDeZero } from "./Remise";
import { Emporter } from "./Emporter";
import { MesVoix } from "./MesVoix";
import { AppliRecentes, Verrou } from "./Protection";
import { Archives, CopieDuJournal, CopieParMail, dateDe, MotDePasseDeLaCopie } from "./Sauvegarde";

/** Garder son journal, et le protéger. */
export function Donnees() {
  useTelephone();
  useCopie();
  const [age, setAge] = useState<Age>("unAn");
  const j = useJournal(),
    combienDeVoix = Object.keys(useSouvenirs()).length,
    { verrou, discret } = protection(),
    lieu = lieuDeCopie();
  // Avec les données fictives, rien ne doit être copié ni restauré : ce n'est pas le vrai journal.
  if (FICTIF)
    return (
      <Famille nom="Données fictives">
        <p>{tr("Tu te promènes dans un faux journal. Le tien est intact, et t'attend.")}</p>
        <Bouton onClick={quitterLeFictif}>{tr("Revenir à mon journal")}</Bouton>
      </Famille>
    );
  return (
    <>
      <Famille nom="Sauvegarde">
        <Menu
          nom={telephone ? "Google Drive" : "Copie dans un fichier"}
          valeur={telephone && tr(lieu == "Google Drive" ? "Connecté" : lieu ? "Hors de Drive" : "Non connecté")}
        >
          <CopieDuJournal />
        </Menu>
        {telephone && (
          <Menu nom="Mot de passe de la copie" valeur={tr(telephone.copieChiffree() == "non" ? "Aucun" : "Activé")}>
            <MotDePasseDeLaCopie />
          </Menu>
        )}
        {(telephone?.copieRelire || grandEcran()) && (
          <Menu nom="Mon ordinateur" valeur={telephone && tr(echangeAllume() ? "Allumé" : "Éteint")}>
            <MonOrdinateur />
          </Menu>
        )}
        {telephone?.copieEnvoyer && (
          <Menu nom="Envoyer par mail" valeur={dateDe("envoyeLe")}>
            <CopieParMail />
          </Menu>
        )}
        <Menu nom="Revenir en arrière">
          <Archives />
        </Menu>
        {montre(j, "voix") && (
          <Menu nom="Mes voix" valeur={combienDeVoix ? String(combienDeVoix) : undefined}>
            <MesVoix />
          </Menu>
        )}
        <Menu nom="Export en texte">
          <Emporter />
        </Menu>
      </Famille>
      {telephone && (
        <Famille nom="Protection">
          <Menu nom="Verrou de l'app" valeur={tr(verrou ? "Activé" : "Aucun")}>
            <Verrou />
          </Menu>
          <Menu nom="Applis récentes" valeur={tr(discret ? "Caché" : "Visible")}>
            <AppliRecentes />
          </Menu>
        </Famille>
      )}
      <Famille nom="Données fictives">
        <p>{tr("Pour voir l'app remplie : un journal inventé, à ton style. Le tien n'est pas touché.")}</p>
        <Segment
          options={[
            ["debut", "Au début"],
            ["sixMois", "À 6 mois"],
            ["unAn", "À 1 an"],
          ]}
          valeur={age}
          choisir={setAge}
        />
        <Bouton onClick={() => void essayerLeFictif(age)}>{tr("Voir avec des données fictives")}</Bouton>
      </Famille>
      <CapsuleScellee />
      <RepartirDeZero />
    </>
  );
}
