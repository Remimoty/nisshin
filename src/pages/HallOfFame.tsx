import { useEffect, useState, type CSSProperties } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { chercherLesAffiches, useAffiches } from "../outils/affiches";
import { ARTISTE, enOeuvre } from "../outils/artistes";
import { modifier, useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { garder } from "../outils/magasin";
import { retenir, seRappeler } from "../outils/memoire";
import { MORCEAU } from "../outils/morceaux";
import { allerVoir, GOUTS } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { Affiche } from "./Etagere";
import { ART, CARREES, RANGS, useCandidats, type Candidat } from "./Podium";

const ETAGERES: [string, string, string][] = [
  ["Film", "Films", "#d0607e"],
  ["Série", "Séries", "#3fa9c9"],
  ["Animé", "Animés", "#e0763c"],
  ["Jeu", "Jeux vidéo", "#2a9d8f"],
  ["Livre", "Livres", "#8a6d4b"],
  ["Album", "Albums", "#8b6fc0"],
  [ARTISTE, "Artistes", "#c25b9c"],
  [MORCEAU, "Morceaux", "#d9a441"],
  [ART, "Art", "#ee5a3f"],
];
const TAILLES = [
  ["1", "Petites"],
  ["2", "Moyennes"],
  ["3", "Grandes"],
] as const;
type Gestes = { ouvrir: (candidat: Candidat) => void; choisir: (type: string, rang: number | null) => void };

/** En haut, à côté du titre : mon portrait de goûts, et les réglages de la vitrine. */
export function OutilsDeVitrine({ reglages, regler }: { reglages: boolean; regler: (oui: boolean) => void }) {
  /** Retour, depuis le portrait, ramène ici. */
  const partir = () => {
    garder("vitrine quittée", true);
    allerVoir(GOUTS);
  };
  return (
    <div className="haut-de-vitrine">
      <Bouton classe="dessin" style={teinte("#d0607e")} aria-label={tr("Mon portrait de goûts")} onClick={partir}>
        <Picto nom="envie" />
      </Bouton>
      <Bouton
        classe="dessin"
        style={teinte("#8a6d4b")}
        actif={reglages}
        aria-label={tr("Taille et choix des étagères")}
        onClick={() => regler(!reglages)}
      >
        <Picto nom="filtres" />
      </Bouton>
    </div>
  );
}

/** La vitrine : mon top 5 de tout. Petites, les étagères tiennent sur un seul écran ; grandes, chacune se fait glisser. */
export function HallOfFame({ reglages, ...gestes }: Gestes & { reglages: boolean }) {
  const j = useJournal(),
    { actives } = useAffiches(),
    [taille, setTaille] = useState<string>(seRappeler("tailleVitrine") ?? "1"),
    cachees = j.vitrine ?? [],
    possibles = ETAGERES.filter(([type]) => type != MORCEAU || montre(j, "morceaux")),
    visibles = possibles.filter(([type]) => !cachees.includes(type)),
    // Seules les photos des artistes se cherchent ici : le reste vient des rayons.
    artistes = useCandidats(ARTISTE).filter(c => c.top),
    noms = artistes.map(a => a.titre).join("|");
  useEffect(() => {
    if (actives && noms) void chercherLesAffiches(noms.split("|").map(enOeuvre));
  }, [actives, noms]);
  const basculer = (type: string) =>
    modifier(j => {
      const avant = j.vitrine ?? [];
      j.vitrine = avant.includes(type) ? avant.filter(t => t != type) : [...avant, type];
      if (!j.vitrine.length) delete j.vitrine;
    });
  return (
    <div className={"vitrine taille-" + taille} style={{ "--n": visibles.length } as CSSProperties}>
      {reglages && (
        <div className="reglages-de-vitrine">
          <span className="lab">{tr("Étagères")}</span>
          <Choix
            options={TAILLES.map(([t, nom]) => [t, tr(nom)] as const)}
            valeur={taille}
            choisir={t => {
              setTaille(t);
              retenir("tailleVitrine", t);
            }}
            couleur="#8a6d4b"
          />
          <span className="lab">{tr("Celles que je montre")}</span>
          <div className="chips">
            {possibles.map(([type, nom, couleur]) => (
              <Bouton
                key={type}
                classe="chip"
                style={teinte(couleur)}
                actif={!cachees.includes(type)}
                // Il en reste toujours une.
                disabled={visibles.length == 1 && visibles[0][0] == type}
                onClick={() => basculer(type)}
              >
                {tr(nom)}
              </Bouton>
            ))}
          </div>
        </div>
      )}
      {visibles.map(([type, nom, couleur]) => (
        <UneEtagere key={type} type={type} nom={nom} couleur={couleur} grande={taille == "3"} {...gestes} />
      ))}
    </div>
  );
}

function UneEtagere({
  type,
  nom,
  couleur,
  grande,
  ouvrir,
  choisir,
}: Gestes & { type: string; nom: string; couleur: string; grande: boolean }) {
  const candidats = useCandidats(type),
    carree = CARREES.includes(type),
    places = RANGS.map(rang => {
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
          {grande && <small>{c?.titre}</small>}
        </button>
      );
    }),
    titre = (
      <button type="button" className="nom-de-l-etagere" onClick={() => choisir(type, null)}>
        {tr(nom)}
      </button>
    ),
    classe = (carree ? " carree" : "") + (type == ARTISTE ? " ronde" : "");
  return grande ? (
    <section className={"grande-etagere" + classe} style={teinte(couleur)}>
      {titre}
      <div>{places}</div>
    </section>
  ) : (
    <section className={"etagere" + classe} style={teinte(couleur)}>
      {titre}
      {places}
    </section>
  );
}
