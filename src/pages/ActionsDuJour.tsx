import { Bouton } from "../composants/Base";
import { apprendre } from "../outils/affiches";
import type { OeuvreDuJour } from "../outils/duJour";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { BoutonsDAvis } from "./Accueil";
import { aFaire, FAITE } from "./Fiches";
import { ART, ChoixDuRang } from "./Podium";

/**
 * L'appui long sur l'œuvre du jour. Un film ou un album va dans la bibliothèque ; un tableau, déjà dans la galerie, prend
 * sa place dans mon top 5.
 */
export function ActionsDuJour({ oeuvre, image }: { oeuvre: OeuvreDuJour; image?: string }) {
  const { lib = [] } = useJournal(),
    { genre, fichier, titre, peintre, annee } = oeuvre;
  if (!genre)
    return (
      <>
        <h3>{titre}</h3>
        <small>{peintre}</small>
        <ChoixDuRang type={ART} id={fichier} />
        <div className="chips">
          <BoutonsDAvis fichier={fichier} />
        </div>
      </>
    );
  const type = genre == "film" ? "Film" : "Album",
    // Un film peut déjà être là sous son nom d'origine, que porte son rangement.
    noms = [titre, fichier.split("/").at(-1)!].map(t => simplifier(t).trim()),
    place = lib.findIndex(
      o => o.type == type && noms.includes(simplifier(o.title).trim()) && (!o.an || Math.abs(+o.an - +annee) < 2),
    ),
    status = lib[place]?.status;
  const ranger = (voulu: string) => {
    if (place >= 0)
      return modifier(j => {
        j.lib![place].status = voulu;
      });
    const nouvelle: Oeuvre = { type, title: titre, an: annee, par: peintre, status: voulu, log: {} };
    // Un plan de film n'est pas une affiche : la sienne se cherchera ensuite.
    if (genre == "album" && image) apprendre(nouvelle, { img: image, genres: [], par: [], an: annee });
    modifier(j => void (j.lib ??= []).unshift(nouvelle));
  };
  return (
    <>
      <h3>{titre}</h3>
      <small>{peintre + ", " + annee}</small>
      <div className="chips" style={{ marginTop: 12 }}>
        <Bouton actif={!!status && status != A_VOIR} onClick={() => ranger("Terminé")}>
          {tr(FAITE[type])}
        </Bouton>
        <Bouton actif={status == A_VOIR} onClick={() => ranger(A_VOIR)}>
          {tr(aFaire(type))}
        </Bouton>
      </div>
      {place >= 0 && <p role="status">{tr("✓ Dans ta bibliothèque")}</p>}
      {status && status != A_VOIR && <ChoixDuRang type={type} id={String(place)} />}
    </>
  );
}
