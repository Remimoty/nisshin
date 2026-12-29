import { useEffect, useLayoutEffect, useRef } from "react";
import { Decor } from "./animations/Decor";
import { eclater } from "./animations/eclats";
import { preparerLaMatiere } from "./animations/matiere";
import { Ouverture } from "./animations/Ouverture";
import { animerLaPage } from "./animations/pages";
import { useBienvenue, useOuverture } from "./animations/reglage";
import { GuideIphone } from "./composants/GuideIphone";
import { Menu } from "./composants/Menu";
import { ETAPES, TUILES } from "./donnees/themes";
import { appliquerApparence } from "./outils/apparence";
import { useJournal } from "./outils/journal";
import {
  allerAEtape,
  BIBLIOTHEQUE,
  CERCLE,
  lieu,
  ouvrir,
  RACONTE,
  rang,
  REGLAGES,
  tuileDe,
  useNavigation,
} from "./outils/navigation";
import { Accueil } from "./pages/Accueil";
import { Bienvenue } from "./pages/Bienvenue";
import { Bibliotheque } from "./pages/Bibliotheque";
import { Cercle } from "./pages/Cercle";
import { PageDeTuile } from "./pages/PageDeTuile";
import { Raconte, useRecit } from "./pages/Raconte";
import { Reglages } from "./pages/Reglages";
import { Tuiles } from "./pages/Tuiles";
import { sonner } from "./sons/toucher";
import { actualiserLeWidget } from "./widget/envoi";

/** Toute l'app : la page en cours, la barre du bas, et ce qui s'affiche par-dessus. */
export function App() {
  const j = useJournal(),
    { accueil, page, courbe } = useNavigation(),
    [recit, setRecit] = useRecit(),
    { visible: ouvertureEnCours } = useOuverture(),
    bienvenue = useBienvenue(),
    tuile = tuileDe(page);

  // Le CSS règle certaines pages d'après leur lettre : w accueil, h tuiles, t raconte, c cercle.
  const vue = accueil ? "w" : page == null ? "h" : page == RACONTE && !recit ? "t" : page == CERCLE ? "c" : undefined;
  useLayoutEffect(() => {
    appliquerApparence(j, vue);
    preparerLaMatiere();
  }, [j, vue]);
  useEffect(() => actualiserLeWidget(j), [j]);
  useAnimationDePage(accueil ? "accueil" : page + (courbe ? " courbe" : ""), rang({ accueil, page }));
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
      <main id="app" inert={ouvertureEnCours}>
        {accueil ? (
          <Accueil />
        ) : page == null ? (
          <Tuiles />
        ) : page == RACONTE ? (
          <Raconte recit={recit} setRecit={setRecit} />
        ) : page == CERCLE ? (
          <Cercle />
        ) : page == BIBLIOTHEQUE ? (
          <Bibliotheque />
        ) : page == REGLAGES ? (
          <Reglages />
        ) : (
          tuile && <PageDeTuile key={tuile.nom} tuile={tuile} />
        )}
      </main>
      <Decor />
      {!accueil && <Menu />}
      <Ouverture />
    </>
  );
  return (
    <>
      {bienvenue ? <Bienvenue /> : pages}
      <GuideIphone />
    </>
  );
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
  const { page, etape } = lieu(),
    place = TUILES.findIndex(t => t.nom == page),
    { clientX, clientY } = e.changedTouches[0];
  if (!depart || place < 0) return;
  const dx = clientX - depart.x;
  if (Math.abs(dx) < 80 || Math.abs(clientY - depart.y) > 50) return;
  const voisine = place + (dx < 0 ? 1 : -1);
  if (!TUILES[voisine]) return;
  if (etape != null && voisine < ETAPES.length) allerAEtape(voisine);
  else ouvrir(TUILES[voisine].nom);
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
