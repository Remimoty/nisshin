import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useOuverture } from "../animations/reglage";
import { MOTS, VISITE, type Bulle } from "../donnees/guide";
import { finirLaVisite, lancerLaVisite, trouver, useEtape, useMots, visiteAttendue } from "../outils/guide";
import { journal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useNavigation } from "../outils/navigation";
import { usePhraseVisible } from "../outils/phrases";
import { Bouton, Panneau } from "./Base";

/** Le temps que la page des tuiles se pose, et que l'œil y arrive. */
const DEPART = 900,
  MARGE = 7,
  /** Ce qu'il faut de place à une bulle. */
  HAUTEUR = 240;

/** La visite du début : elle attend que la page des tuiles soit là, sans rien par-dessus. */
export function Visite() {
  const { accueil, page } = useNavigation(),
    [phrase] = usePhraseVisible(),
    { visible: ouverture } = useOuverture(),
    [etape] = useEtape(),
    libre = !accueil && page == null && !phrase && !ouverture;
  useEffect(() => {
    if (!libre || etape >= 0 || !visiteAttendue()) return;
    const depart = setTimeout(lancerLaVisite, DEPART);
    return () => clearTimeout(depart);
  }, [libre, etape]);
  return etape >= 0 && libre ? <Bulles /> : null;
}

/** Ce qu'une bulle entoure : un dessin du menu, une tuile… */
const chercher = (b: Bulle) => trouver(b.cible(journal()), "main, #racine");

function Bulles() {
  const [etape, setEtape] = useEtape(),
    // Un morceau caché dans les réglages n'a rien à montrer : sa bulle est sautée.
    [bulles] = useState(() => VISITE.filter(chercher)),
    bulle = bulles[etape],
    carte = useRef<HTMLDivElement>(null),
    [place, setPlace] = useState<DOMRect>(),
    derniere = etape == bulles.length - 1;
  const mesurer = useEffectEvent(() => {
    const endroit = bulle && chercher(bulle);
    if (endroit) setPlace(endroit.getBoundingClientRect());
  });
  useLayoutEffect(() => mesurer(), [bulle]);
  useEffect(() => {
    const endroit = bulle && chercher(bulle),
      r = endroit?.getBoundingClientRect();
    // Le menu de certains univers est plus large que l'écran, et se recentre à chaque dessin : on passe après lui.
    if (r && (r.top < 60 || r.bottom > innerHeight || r.left < 0 || (r.right > innerWidth && r.width < innerWidth)))
      endroit!.scrollIntoView({ block: "center", inline: "center" });
    mesurer();
    carte.current?.focus({ preventScroll: true });
    const reprise = setTimeout(() => mesurer(), 400);
    return () => clearTimeout(reprise);
  }, [bulle]);
  useEffect(() => {
    // Rien n'est touchable ni lu derrière.
    const racine = document.getElementById("racine")!,
      suivre = () => mesurer();
    racine.inert = true;
    addEventListener("resize", suivre);
    // La page finit parfois de se poser après nous : la météo, une police, une image.
    const reprises = [300, 900].map(ms => setTimeout(suivre, ms));
    return () => {
      racine.inert = false;
      removeEventListener("resize", suivre);
      reprises.forEach(clearTimeout);
    };
  }, []);
  if (!bulle) return null;
  return createPortal(
    <div className="visite">
      {place && (
        <i
          className="trou"
          style={{
            ...{ left: place.left - MARGE, top: place.top - MARGE },
            ...{ width: place.width + 2 * MARGE, height: place.height + 2 * MARGE },
          }}
        />
      )}
      <div
        className="bulle-de-visite"
        role="dialog"
        aria-modal="true"
        aria-label={tr(bulle.nom)}
        tabIndex={-1}
        ref={carte}
        style={place && ouPoser(place)}
      >
        <h3>{tr(bulle.nom)}</h3>
        <p>{tr(bulle.texte)}</p>
        <div>
          <span role="img" aria-label={frEn(`${etape + 1} sur ${bulles.length}`, `${etape + 1} of ${bulles.length}`)}>
            {bulles.map((b, i) => (
              <i key={b.nom} className={i == etape ? "ici" : undefined} />
            ))}
          </span>
          {!derniere && (
            <button
              type="button"
              className="passer"
              aria-label={tr("Passer la visite")}
              onClick={() => finirLaVisite(true)}
            >
              {tr("Passer")}
            </button>
          )}
          <Bouton onClick={() => (derniere ? finirLaVisite(false) : setEtape(etape + 1))}>
            {tr(derniere ? "Compris" : "Suivant")}
          </Bouton>
        </div>
      </div>
      {/* Pour le geste Retour d'Android : la bulle d'avant, puis la fin de la visite. */}
      <button type="button" id="back" hidden onClick={() => (etape ? setEtape(etape - 1) : finirLaVisite(true))} />
    </div>,
    document.body,
  );
}

/** Sous ce qu'elle montre s'il y a la place, sinon au-dessus ; à côté d'un menu qui prend toute la hauteur. */
function ouPoser({ top, bottom, left, right, height }: DOMRect): CSSProperties {
  if (height > innerHeight / 2)
    return left > innerWidth / 2
      ? { top: "30%", right: innerWidth - left + 2 * MARGE }
      : { top: "30%", left: right + 2 * MARGE };
  const dessous = innerHeight - bottom;
  return dessous > HAUTEUR || dessous > top ? { top: bottom + 3 * MARGE } : { bottom: innerHeight - top + 3 * MARGE };
}

/** Deux phrases en haut d'une grande page, la première fois qu'on l'ouvre. « Compris », et elles ne reviennent plus. */
export function MotDePremiereFois({ page }: { page: string }) {
  const { aLire, lire } = useMots(),
    mot = MOTS[page];
  if (!mot || !aLire(page)) return null;
  return (
    <Panneau couleur="#f2a541" marge>
      <h3>{tr(mot[0])}</h3>
      <p>{tr(mot[1])}</p>
      <Bouton onClick={() => lire(page)}>{tr("Compris")}</Bouton>
    </Panneau>
  );
}
