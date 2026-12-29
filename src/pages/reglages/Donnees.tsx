import { useRef, useState } from "react";
import { Bouton } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { lieuDeCopie, useCopie } from "../../outils/copie";
import { journal, remplacer } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { lireSauvegarde } from "../../outils/nettoyage";
import { protection, telephone, useTelephone } from "../../outils/telephone";
import { Famille, Menu } from "./Menu";
import { AppliRecentes, Verrou } from "./Protection";
import { CopieDuJournal, MotDePasseDeLaCopie } from "./Sauvegarde";

/** Garder son journal, et le protéger. */
export function Donnees() {
  useTelephone();
  useCopie();
  const { verrou, discret } = protection();
  return (
    <>
      <Famille nom="Sauvegarde">
        <Menu
          nom={telephone ? "Google Drive" : "Copie dans un fichier"}
          valeur={telephone && tr(lieuDeCopie() ? "Connecté" : "Non connecté")}
        >
          <CopieDuJournal />
        </Menu>
        {telephone && (
          <Menu nom="Mot de passe de la copie" valeur={tr(telephone.copieChiffree() == "non" ? "Aucun" : "Activé")}>
            <MotDePasseDeLaCopie />
          </Menu>
        )}
        <Menu nom="Sauvegarde en texte">
          <CopierColler />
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
    </>
  );
}

/** Le journal entier sous forme de texte, à copier ou à recoller. */
function CopierColler() {
  const [texte, setTexte] = useState(""),
    [illisible, setIllisible] = useState(false),
    zone = useRef<HTMLTextAreaElement>(null);
  const montrer = () => {
    const contenu = JSON.stringify(journal());
    setTexte(contenu);
    navigator.clipboard?.writeText(contenu).catch(() => {});
    requestAnimationFrame(() => zone.current?.select());
  };
  const restaurer = () => {
    const lu = lireSauvegarde(texte);
    if (lu) remplacer(lu);
    setIllisible(!lu);
    setTexte("");
  };
  return (
    <>
      <Saisie
        type="zone"
        zoneRef={zone}
        valeur={texte}
        saisir={setTexte}
        placeholder={tr(illisible ? "Sauvegarde illisible" : "Colle ici une sauvegarde pour la restaurer")}
        aria-label={tr("Sauvegarde en texte")}
      />
      <div className="chips">
        <Bouton classe="chip" onClick={montrer}>
          {tr("Afficher et copier la mienne")}
        </Bouton>
        <Bouton classe="chip" onClick={restaurer}>
          {tr("Restaurer")}
        </Bouton>
      </div>
    </>
  );
}
