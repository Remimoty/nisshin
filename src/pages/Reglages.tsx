import { Bouton, BoutonIcone, Icone } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { etatDeLaCopie, useCopie } from "../outils/copie";
import { modifier, useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { allerVoir, PAGE_GUIDE, REGLAGES } from "../outils/navigation";
import { direMessage } from "../outils/voix";
import { Apparence } from "./reglages/Apparence";
import { Contenu } from "./reglages/Contenu";
import { Donnees } from "./reglages/Donnees";
import { Moi } from "./reglages/Moi";
import { Sons } from "./reglages/Sons";

const ONGLETS = { Moi, Contenu, Style: Apparence, Sons, Données: Donnees };
type Onglet = keyof typeof ONGLETS;

/** Les réglages, en cinq onglets : un fichier par onglet dans « reglages ». */
export function Reglages() {
  useJournal();
  const [onglet, setOnglet] = useGarde<Onglet>("onglet des réglages", "Moi"),
    Page = ONGLETS[onglet],
    aCopier = etatDeLaCopie();
  useCopie();
  return (
    <>
      <EnTete page={REGLAGES}>
        <Langue />
      </EnTete>
      <Bouton classe="vers-le-guide" onClick={() => allerVoir(PAGE_GUIDE)}>
        <span>{tr("Guide")}</span>
        <small>{tr("Tout ce que l'app sait faire")}</small>
        <Icone nom="Avancer" />
      </Bouton>
      <div className="onglets" role="tablist">
        {(Object.keys(ONGLETS) as Onglet[]).map(nom => (
          <Bouton
            key={nom}
            classe={"onglet" + (nom == onglet ? " on" : "")}
            role="tab"
            aria-selected={nom == onglet}
            onClick={() => setOnglet(nom)}
          >
            <Icone nom={nom} />
            {tr(nom)}
            {nom == "Données" && aCopier && <i className="pastille" />}
          </Bouton>
        ))}
      </div>
      <Page />
    </>
  );
}

/** Passe d'une langue à l'autre. */
function Langue() {
  const anglais = useJournal().lang == "en";
  return (
    <BoutonIcone
      icone="Langues"
      classe="btn langue"
      nom={tr("Passer l'app en anglais")}
      onClick={() => {
        direMessage("");
        modifier(j => {
          j.lang = anglais ? "fr" : "en";
        });
      }}
    >
      {anglais ? "EN" : "FR"}
    </BoutonIcone>
  );
}
