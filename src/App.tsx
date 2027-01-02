import { useEffect, useLayoutEffect, useRef } from "react";
import { Decor } from "./animations/Decor";
import { eclater } from "./animations/eclats";
import { preparerLaMatiere } from "./animations/matiere";
import { Ouverture } from "./animations/Ouverture";
import { animerLaPage } from "./animations/pages";
import { useBienvenue, useOuverture } from "./animations/reglage";
import { ClavierFini } from "./composants/ClavierFini";
import { GuideIphone } from "./composants/GuideIphone";
import { Seconde } from "./composants/Seconde";
import { SouvenirTombe } from "./composants/SouvenirTombe";
import { Visite } from "./composants/Visite";
import { Menu } from "./composants/Menu";
import { PhraseDuMatin } from "./composants/PhraseDuMatin";
import { Secours } from "./composants/Secours";
import { appliquerApparence } from "./outils/apparence";
import { APERCU } from "./outils/fictif";
import { FICTIF, journal, useJournal } from "./outils/journal";
import { tr } from "./outils/langue";
import { aujourdhui } from "./outils/dates";
import { usePC } from "./outils/ecran";
import { useGarde } from "./outils/magasin";
import {
  ATLAS,
  BIBLIOTHEQUE,
  CALENDRIER,
  CERCLE,
  FILM,
  HABITUDES,
  INSTANT_DEMANDE,
  MA_JOURNEE,
  glisserVers,
  GOUTS,
  lieu,
  LIVRE,
  MES_PROCHES,
  MES_TITRES,
  PAGE_GUIDE,
  APPRIS,
  PLANNER,
  RACONTE,
  rang,
  reculer,
  REGLAGES,
  tuileDe,
  useNavigation,
} from "./outils/navigation";
import { tuilesDe } from "./outils/panneaux";
import { usePartie } from "./outils/planner";
import { envoyerLesLudiques } from "./outils/ludique";
import { preparerLesPastilles } from "./outils/pastilles";
import { usePhotos } from "./outils/photos";
import { envoyerLesRappels } from "./outils/rappels";
import { Accueil } from "./pages/Accueil";
import { Bienvenue } from "./pages/Bienvenue";
import { Bibliotheque } from "./pages/Bibliotheque";
import { Calendrier } from "./pages/Calendrier";
import { MesProches, useTrouves } from "./pages/MesProches";
import { MaJournee } from "./pages/MaJournee";
import { Appris } from "./pages/Appris";
import { Guide } from "./pages/Guide";
import { MesTitres, useTitres } from "./pages/MesTitres";
import { Livre } from "./pages/Livre";
import { PorteDuCercle } from "./pages/PorteDuCercle";
import { Atlas } from "./pages/Atlas";
import { Film } from "./pages/Film";
import { Gouts } from "./pages/Gouts";
import { Habitudes } from "./pages/Habitudes";
import { PageDeTuile } from "./pages/PageDeTuile";
import { quitterLeFictif } from "./outils/fictif";
import { Planner } from "./pages/planner/Planner";
import { Raconte, useRecit } from "./pages/Raconte";
import { Reglages } from "./pages/Reglages";
import { Tuiles } from "./pages/Tuiles";
import { sonner } from "./sons/toucher";
import { useUnivers, useVenueDeLUnivers } from "./univers";
import { actualiserLeWidget, actualiserLesMiens } from "./widget/envoi";

/** Toute l'app : la page en cours, la barre du bas, et ce qui s'affiche par-dessus. */
export function App() {
  const j = useJournal(),
    { accueil, page, courbe, chemin } = useNavigation(),
    [recit, setRecit] = useRecit(),
    [trouves] = useTrouves(),
    [titres] = useTitres(),
    { visible: ouvertureEnCours } = useOuverture(),
    bienvenue = useBienvenue(),
    partie = usePartie(),
    univers = useUnivers(),
    pc = usePC(),
    photos = usePhotos(),
    vuePage = accueil ? "accueil" : "page " + page,
    tuile = tuileDe(page);

  // Le CSS règle certaines pages d'après leur lettre : w accueil, h tuiles, t raconte, c cercle.
  const vue =
    pc && (accueil || page == null)
      ? undefined
      : accueil
        ? "w"
        : page == null
          ? "h"
          : (page == RACONTE && !recit) || (page == MES_PROCHES && !trouves) || (page == MES_TITRES && !titres)
            ? "t"
            : page == CERCLE
              ? "c"
              : undefined;
  useLayoutEffect(() => {
    appliquerApparence(j, vue);
    preparerLaMatiere();
  }, [j, vue, univers]);
  useVenueDeLUnivers();
  useEffect(() => {
    actualiserLeWidget(j);
    actualiserLesMiens(j);
    envoyerLesRappels(j);
    preparerLesPastilles(j);
  }, [j]);
  // Une photo prise, et l'instant au hasard n'a plus de raison de sonner aujourd'hui.
  useEffect(() => envoyerLesLudiques(j), [j, photos]);
  // Une partie du Planner s'ouvre comme une page.
  const dedans = !accueil && page == PLANNER ? partie : "";
  useAnimationDePage(
    accueil ? "accueil" : page + (courbe ? " courbe" : "") + dedans,
    rang({ accueil, page }) + (dedans ? 0.5 : 0),
  );
  useEffect(() => {
    addEventListener("touchstart", debutDuGlissement, { passive: true });
    addEventListener("touchend", finDuGlissement, { passive: true });
    document.addEventListener("click", faireRebondir);
    // Avant React, qui retire peut-être la tuile touchée pour changer de page.
    document.addEventListener("click", faireJaillir, true);
    return () => {
      removeEventListener("touchstart", debutDuGlissement);
      removeEventListener("touchend", finDuGlissement);
      document.removeEventListener("click", faireRebondir);
      document.removeEventListener("click", faireJaillir, true);
    };
  }, []);

  const pages = (
    <>
      {/* Rien n'est touchable ni lu derrière l'animation d'ouverture. */}
      <main
        id="app"
        inert={ouvertureEnCours}
        data-page={accueil ? "accueil" : tuile ? "tuile" : (page ?? "tuiles")}
        // Venu du menu, il n'y a nulle part où revenir : l'ordinateur n'y montre pas de bouton Retour.
        data-seule={chemin.length ? undefined : ""}
      >
        {APERCU && <p className="fictif">{tr("Aperçu · tout est inventé, rien n'est gardé dans ton app")}</p>}
        {FICTIF && !APERCU && (
          <button type="button" className="fictif" onClick={quitterLeFictif}>
            {tr("Données fictives · revenir à mon journal")}
          </button>
        )}
        {/* Une clé par page : en changer remet le secours à zéro. */}
        <Secours key={vuePage} revenir={reculer}>
          {pc && (accueil || page == null) ? (
            <pc.TableauDeBord />
          ) : accueil ? (
            <Accueil />
          ) : page == null ? (
            <Tuiles />
          ) : page == RACONTE ? (
            <Raconte recit={recit} setRecit={setRecit} />
          ) : page == CERCLE ? (
            <PorteDuCercle />
          ) : page == MES_PROCHES ? (
            <MesProches />
          ) : page == MES_TITRES ? (
            <MesTitres />
          ) : page == BIBLIOTHEQUE ? (
            <Bibliotheque />
          ) : page == CALENDRIER ? (
            <Calendrier />
          ) : page == LIVRE ? (
            <Livre />
          ) : page == ATLAS ? (
            <Atlas />
          ) : page == FILM ? (
            <Film />
          ) : page == GOUTS ? (
            <Gouts />
          ) : page == HABITUDES ? (
            <Habitudes />
          ) : page == PLANNER ? (
            <Planner />
          ) : page == MA_JOURNEE ? (
            <MaJournee />
          ) : page == APPRIS ? (
            <Appris />
          ) : page == PAGE_GUIDE ? (
            <Guide />
          ) : page == REGLAGES ? (
            <Reglages />
          ) : (
            tuile && <PageDeTuile key={tuile.nom} tuile={tuile} />
          )}
        </Secours>
      </main>
      <Secours>
        <Decor />
      </Secours>
      {pc ? <pc.Lateral /> : !accueil && <Menu />}
      <ClavierFini />
      <Secours>
        <Ouverture />
      </Secours>
    </>
  );
  return (
    <>
      {bienvenue ? <Bienvenue /> : pages}
      <Secours>
        <PhraseDuMatin />
      </Secours>
      {!bienvenue && (
        <Secours>
          <Visite />
        </Secours>
      )}
      {!bienvenue && (
        <Secours>
          <SouvenirTombe />
          <InstantOuvert />
        </Secours>
      )}
      <GuideIphone />
    </>
  );
}

/** L'instant au hasard : touché sur la notification, la caméra s'ouvre tout de suite. */
function InstantOuvert() {
  const [demande, setDemande] = useGarde(INSTANT_DEMANDE, "");
  return demande == aujourdhui() && <Seconde jour={demande} fermer={() => setDemande("")} />;
}

function useAnimationDePage(vue: string, place: number) {
  const avant = useRef({ vue, place });
  useLayoutEffect(() => {
    if (vue != avant.current.vue) animerLaPage(place < avant.current.place ? -1 : 1);
    avant.current = { vue, place };
  }, [vue, place]);
}

/* Glisser le doigt passe à la tuile voisine. */
let depart: { x: number; y: number } | null = null;
function debutDuGlissement(e: TouchEvent) {
  const { clientX: x, clientY: y } = e.touches[0];
  depart = (e.target as Element).closest("input,textarea,nav") ? null : { x, y };
}
function finDuGlissement(e: TouchEvent) {
  const { page } = lieu(),
    tuiles = tuilesDe(journal()),
    place = tuiles.findIndex(t => t.nom == page),
    { clientX, clientY } = e.changedTouches[0];
  if (!depart || place < 0) return;
  const dx = clientX - depart.x;
  if (Math.abs(dx) < 80 || Math.abs(clientY - depart.y) > 50) return;
  const voisine = place + (dx < 0 ? 1 : -1);
  if (!tuiles[voisine]) return;
  glisserVers(tuiles[voisine].nom);
}

/** Un son, et des grains, de l'encre ou des gouttes jaillissent sous le doigt. L'orbe a déjà sa propre réaction. */
function faireJaillir(e: MouseEvent) {
  const bouton = (e.target as Element).closest("button:not(.orb)");
  if (!e.detail || !bouton) return;
  eclater(bouton, e.clientX, e.clientY);
  // Un bouton de musique ne doit pas couvrir la musique.
  if (!bouton.closest(".musique")) sonner(bouton.matches(".tile, .start, .panel"));
}

/** Le bouton touché rebondit, puis redevient normal. */
function faireRebondir(e: MouseEvent) {
  const bouton = (e.target as Element).closest("button");
  if (!e.detail || !bouton) return;
  bouton.classList.add("pop");
  setTimeout(() => bouton.classList.remove("pop"), 500);
}
