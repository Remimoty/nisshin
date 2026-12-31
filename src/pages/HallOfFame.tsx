import { Bouton, teinte } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { allerVoir, GOUTS } from "../outils/navigation";
import { tr } from "../outils/langue";
import { Affiche } from "./Etagere";
import { ART, RANGS, useCandidats, type Candidat } from "./Podium";

const ETAGERES: [string, string, string][] = [
  ["Film", "Films", "#d0607e"],
  ["Série", "Séries", "#3fa9c9"],
  ["Animé", "Animés", "#e0763c"],
  ["Jeu", "Jeux vidéo", "#2a9d8f"],
  ["Livre", "Livres", "#8a6d4b"],
  ["Album", "Albums", "#8b6fc0"],
  [ART, "Art", "#ee5a3f"],
];
type Gestes = { ouvrir: (candidat: Candidat) => void; choisir: (type: string, rang: number | null) => void };

/** La vitrine : mon top 5 de tout, sur un seul écran. */
export const HallOfFame = (gestes: Gestes) => (
  <div className="vitrine">
    <Bouton classe="btn wide avec-dessin" onClick={() => allerVoir(GOUTS)}>
      <Picto nom="envie" /> {tr("Mon portrait de goûts")}
    </Bouton>
    {ETAGERES.map(([type, nom, couleur]) => (
      <Etagere key={type} type={type} nom={nom} couleur={couleur} {...gestes} />
    ))}
  </div>
);

function Etagere({ type, nom, couleur, ouvrir, choisir }: Gestes & { type: string; nom: string; couleur: string }) {
  const candidats = useCandidats(type),
    carree = type == "Album";
  return (
    <section className={"etagere" + (carree ? " carree" : "")} style={teinte(couleur)}>
      <button type="button" className="nom-de-l-etagere" onClick={() => choisir(type, null)}>
        {tr(nom)}
      </button>
      {RANGS.map(rang => {
        const c = candidats.find(({ top }) => top == rang);
        return (
          <button
            key={rang}
            type="button"
            className="expose"
            aria-label={`${tr(nom)}, ${rang}${c ? " : " + c.titre : ""}`}
            onClick={() => (c ? ouvrir(c) : choisir(type, rang))}
          >
            {c ? (
              <Affiche image={c.image} titre={c.titre} carree={carree} />
            ) : (
              <span className={"affiche vide" + (carree ? " carre" : "")}>+</span>
            )}
            {c && <i>{rang}</i>}
          </button>
        );
      })}
    </section>
  );
}
