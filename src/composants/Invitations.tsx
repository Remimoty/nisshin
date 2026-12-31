import { copieRemise, etatDeLaCopie, remettreLaCopie, useCopie } from "../outils/copie";
import { livreToutFrais, marquerLeLivreVu } from "../outils/livre";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { filmToutFrais } from "../film/scenario";
import { usePhotos } from "../outils/photos";
import { goutsDuMois } from "../outils/gouts";
import { montre } from "../outils/panneaux";
import { FILM, GOUTS, LIVRE, allerVoir, ouvrirReglage } from "../outils/navigation";
import { telephone, useTelephone } from "../outils/telephone";
import { Bouton, teinte } from "./Base";
import { Picto } from "./Picto";

/** Le journal n'existe encore que sur ce téléphone, ou sa copie a vieilli. */
export function InviteALaCopie() {
  useJournal();
  useCopie();
  useTelephone();
  const etat = etatDeLaCopie();
  if (!etat || copieRemise()) return null;
  return (
    <div className="g panel" style={teinte("#f2a541", { marginBottom: 12 })}>
      <h3>{tr(etat == "ratee" ? "La copie sur Drive ne passe plus" : "Ton journal n'est qu'ici")}</h3>
      <p>
        {tr(
          etat == "ratee"
            ? "Reconnecte Google Drive pour que tes derniers jours soient gardés."
            : etat == "vieille"
              ? "Ta dernière copie a plus d'un mois. Une minute suffit."
              : "Si tu perds ce téléphone ou supprimes l'app, tout s'efface. Une minute suffit pour l'éviter.",
        )}
      </p>
      <div className="chips">
        <Bouton onClick={() => ouvrirReglage(telephone ? "Google Drive" : "Copie dans un fichier", "Données")}>
          {tr("Garder une copie")}
        </Bouton>
        <Bouton onClick={remettreLaCopie}>{tr("Plus tard")}</Bouton>
      </div>
    </div>
  );
}

/** Une saison vient de finir, avec assez de photos : son film peut se tourner. */
export function FilmTermine() {
  const frais = filmToutFrais(usePhotos()),
    [, setEdition] = useGarde("édition du film", "");
  if (!frais) return null;
  return (
    <Bouton
      classe="g panel fete avec-icone"
      style={teinte("#ee5a3f")}
      onClick={() => {
        setEdition(frais.cle);
        allerVoir(FILM);
      }}
    >
      <Picto nom="film" />
      <span>{frEn("Ton film est prêt à tourner : ", "Your film is ready to shoot: ") + frais.nom}</span>
    </Bouton>
  );
}

/** En fin de mois, s'il y a du neuf dans la bibliothèque. */
export function GoutsDuMois() {
  const j = useJournal();
  if (!montre(j, "biblio") || !goutsDuMois(j)) return null;
  return (
    <Bouton classe="g panel fete avec-icone" style={teinte("#c25b9c")} onClick={() => allerVoir(GOUTS)}>
      <Picto nom="envie" />
      <span>{tr("Ton portrait de goûts a bougé ce mois-ci")}</span>
    </Bouton>
  );
}

/** Une saison vient de finir : son livre est prêt. */
export function LivreTermine() {
  const j = useJournal(),
    frais = livreToutFrais(j),
    [, setEdition] = useGarde("édition du livre", "");
  if (!frais) return null;
  return (
    <Bouton
      classe="g panel fete avec-icone"
      style={teinte("#2a9d8f")}
      onClick={() => {
        marquerLeLivreVu(frais.cle);
        setEdition(frais.cle);
        allerVoir(LIVRE);
      }}
    >
      <Picto nom="lecture" />
      <span>{frEn("Ton livre est prêt : ", "Your book is ready: ") + frais.nom}</span>
    </Bouton>
  );
}
