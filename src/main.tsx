import { createRoot } from "react-dom/client";
import { passerLOuverture } from "./animations/reglage";
import { App } from "./App";
import { Secours } from "./composants/Secours";
import { archiverLaSemaine } from "./outils/archives";
import { chargerLesPochettes } from "./outils/pochettes";
import { apprendreLesPistes } from "./outils/pistes";
import { chargerLaReserve } from "./outils/reserve";
import { chargerLesPhotos } from "./outils/photos";
import { releverLesPastilles } from "./outils/pastilles";
import { noterLOuverture } from "./outils/ouvertures";
import { chargerLesSecondes } from "./outils/secondes";
import { chargerLesSouvenirs } from "./outils/souvenirs";
import { verifierLIa } from "./outils/ia";
import { releverLesReponses } from "./outils/ludique";
import { lireLaSante, lireLEcran } from "./outils/sante";
import { relireAgenda } from "./outils/agenda";
import { retenirLeTravail } from "./outils/journee";
import { suivreLaTaille, suivreLesBarres } from "./outils/apparence";
import { envoyerCopie, reprendreLaCopie } from "./outils/copie";
import { reprendreLEchange } from "./outils/echange";
import { grandEcran } from "./outils/ecran";
import { aujourdhui } from "./outils/dates";
import { APERCU, essayerLeFictif } from "./outils/fictif";
import { FICTIF, journal, quandMemoirePleine, rattraperLeJournal } from "./outils/journal";
import { tr } from "./outils/langue";
import { oublier } from "./outils/memoire";
import { rafraichirMeteo } from "./outils/meteo";
import { ouvrirDepuisLeWidget } from "./outils/navigation";
import { UNIVERS, universChoisi } from "./outils/univers";
import { faireVenir } from "./univers";
import { brancher, relireLeTelephone, telephone } from "./outils/telephone";
import "./style/base.css";
import "./style/elements.css";
import "./style/styles.css";
import "./style/polices-et-formes.css";
import "./style/accueil.css";
import "./style/ultra-minimaliste.css";
import "./style/mode-clair.css";
import "./style/papier.css";
import "./style/cyberpunk.css";
import "./style/art-deco.css";
import "./style/une-seule-couleur.css";
import "./style/ouverture.css";
import "./style/raconte.css";
import "./style/cercle.css";
import "./style/famille.css";
import "./style/statistiques.css";
import "./style/web.css";
import "./style/reglages.css";
import "./style/bibliotheque.css";
import "./style/morceaux.css";
import "./style/liste.css";
import "./style/musique.css";
import "./style/carnet.css";
import "./style/planner.css";
import "./style/lecture.css";
import "./style/matiere.css";
import "./univers/base.css";

const ouvertLe = aujourdhui();

quandMemoirePleine(() =>
  alert(tr("Mémoire pleine : ta dernière saisie n'est pas enregistrée. Enlève des photos de la bibliothèque.")),
);

/** Au retour dans l'app : l'agenda, la météo et les autorisations ont pu changer. */
function revenir() {
  relireAgenda();
  retenirLeTravail();
  relireLeTelephone();
  releverLesReponses();
  releverLesPastilles();
  noterLOuverture();
  lireLaSante();
  lireLEcran();
  void rafraichirMeteo();
}
brancher("revenir", revenir);
noterLOuverture();
releverLesPastilles();
// Ce qui a été répondu aux notifications pendant que l'app était fermée.
releverLesReponses();
brancher("ouvrirPage", page => {
  // On sait où l'on va : pas d'animation d'ouverture.
  passerLOuverture();
  ouvrirDepuisLeWidget(page);
});
addEventListener("visibilitychange", () => {
  if (document.hidden) envoyerCopie();
  else if (!telephone) {
    // Rouverte le lendemain sans avoir été fermée : repartir sur le bon jour. L'app Android le fait d'elle-même.
    if (aujourdhui() != ouvertLe) location.reload();
    else revenir();
  }
});

// Un lecteur d'écran n'a rien à dire d'une animation : on arrive tout de suite.
if (telephone?.lecteurDEcran?.()) passerLOuverture();
suivreLaTaille();
suivreLesBarres();
// Safari sur iPhone ignore l'interdiction de zoomer écrite dans la page : il faut refuser le geste lui-même.
addEventListener("gesturestart", e => e.preventDefault(), { passive: false });
// L'aperçu n'a jamais de vrai journal : il s'ouvre sur un an inventé.
if (APERCU && !FICTIF) {
  oublier("bienvenue");
  void essayerLeFictif();
}
/** Un grand écran a sa propre mise en page, qu'un téléphone ne charge jamais. */
const ordinateur = grandEcran() ? import("./ordinateur") : undefined;
const montrer = () =>
  createRoot(document.getElementById("racine")!).render(
    <Secours revenir={() => location.reload()}>
      <App />
    </Secours>,
  );
// L'univers choisi arrive avant le premier dessin, pour ne pas changer d'allure sous les yeux. Sans lui, on n'attend rien.
const univers = universChoisi(journal());
if (univers) {
  // Sa couleur de fond tout de suite : le décor habituel ne passe pas devant, même une seconde.
  const { style, dataset } = document.body;
  style.background = UNIVERS[univers].apercu[0];
  dataset.attente = "";
  void Promise.race([faireVenir(univers), new Promise(fin => setTimeout(fin, 1_200))]).then(() => {
    style.background = "";
    delete dataset.attente;
    montrer();
  });
} else if (ordinateur) void Promise.race([ordinateur, new Promise(fin => setTimeout(fin, 1_500))]).then(montrer);
else montrer();
// Les photos et les archives partent avec la copie : on les relit d'abord, sans jamais l'attendre plus de cinq secondes.
void Promise.race([
  // Le filet d'abord : l'archive et la copie doivent partir du journal le plus récent.
  rattraperLeJournal().then(() =>
    Promise.all([
      chargerLesPhotos(),
      chargerLesSecondes(),
      chargerLesSouvenirs(),
      chargerLaReserve(),
      chargerLesPochettes(),
      archiverLaSemaine(),
    ]),
  ),
  new Promise(fin => setTimeout(fin, 5_000)),
]).then(async () => {
  reprendreLEchange();
  reprendreLaCopie();
  if (!FICTIF) await (await ordinateur)?.relierLeTelephone();
});
lireLaSante();
lireLEcran();
verifierLIa();
// Une fois l'app posée : les titres de mes albums, sans rien ralentir.
if (!FICTIF) setTimeout(() => void apprendreLesPistes(), 12_000);
// Sur l'aperçu, rien n'est gardé hors ligne : recharger montre toujours le dernier essai.
if (!telephone && !APERCU) void import("./horsLigne");
