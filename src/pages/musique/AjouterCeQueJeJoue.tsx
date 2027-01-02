import { useState } from "react";
import { Bouton, teinte } from "../../composants/Base";
import { Volet } from "../../composants/Volet";
import { useArtistes, type Artiste } from "../../outils/artistes";
import type { Oeuvre } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { retenir, seRappeler } from "../../outils/memoire";
import { destinationDe, LIKES, titresDe, useMaReserve, type ListeDeReserve } from "../../outils/reserve";
import { combienDe } from "../Remplir";
import { albumsDe } from "../../outils/pistes";
import { DepuisMesAlbums, PistesDeLAlbum } from "../morceaux/DepuisMesAlbums";
import { ListeACocher, type Piste } from "./ListeACocher";

type Source = "" | "liste" | "artiste" | "album";
type Ouvert = { liste: ListeDeReserve } | { artiste: Artiste } | { album: Oeuvre };

/** D'où viennent les morceaux que je joue : une playlist, un artiste, ou un album. Rien à taper. */
export function AjouterCeQueJeJoue({ instrument, importer }: { instrument: string; importer?: () => void }) {
  const { j, r, nom } = useMaReserve(),
    artistes = useArtistes()
      .filter(a => !a.ote)
      .sort((a, b) => a.nom.localeCompare(b.nom, langue())),
    [source, setSource] = useState((seRappeler("sourceDeCeQueJeJoue") ?? "") as Source),
    [ouvert, setOuvert] = useState<Ouvert | null>(null),
    listes = (r?.listes ?? [])
      .filter(l => l.n == LIKES || destinationDe(j, l.n) != "non")
      // D'abord celles que je veux apprendre ou que je joue.
      .sort((a, b) => poids(destinationDe(j, a.n)) - poids(destinationDe(j, b.n)) || nom(a.n).localeCompare(nom(b.n))),
    avecTitres = artistes.filter(a => titresDeLArtiste(a).length),
    sources: [Source, string, boolean][] = [
      ["liste", "Dans une playlist", listes.length > 0],
      ["artiste", "Chez un artiste", avecTitres.length > 0],
      ["album", "Dans un album", albumsDe(j).length > 0],
    ],
    possibles = sources.filter(([, , oui]) => oui);
  function titresDeLArtiste(a: Artiste): Piste[] {
    const tous = new Map<string, Piste>();
    for (const x of a.prefs) tous.set(x.t.toLowerCase(), x);
    for (const [t, par, alb] of Object.values(r?.titres ?? {}))
      if (par && par.toLowerCase() == a.nom.toLowerCase() && !tous.has(t.toLowerCase()))
        tous.set(t.toLowerCase(), { t, par, alb });
    return [...tous.values()];
  }
  if (!possibles.length)
    return importer ? (
      <div className="depuis-mes-albums">
        <span className="lab">{tr("Ajouter ce que je joue")}</span>
        <p>{tr("Écris un titre avec la loupe, ou apporte tes playlists pour piocher dedans.")}</p>
        <Bouton onClick={importer}>{tr("Importer mes playlists")}</Bouton>
      </div>
    ) : null;
  const ligne = (cle: string, texte: string, n: number, toucher: () => void) => (
    <button key={cle} type="button" className="une-piste" onClick={toucher}>
      <span>{texte}</span>
      <em>{frEn(`${n} titre${n > 1 ? "s" : ""}`, `${n} song${n > 1 ? "s" : ""}`)}</em>
    </button>
  );
  const fermer = () => setOuvert(null);
  return (
    <div className="depuis-mes-albums">
      <span className="lab">{tr("Ajouter ce que je joue")}</span>
      <div className="chips">
        {possibles.map(([cle, texte]) => (
          <Bouton
            key={cle}
            classe="chip"
            actif={source == cle}
            aria-expanded={source == cle}
            onClick={() => {
              const suite = source == cle ? "" : cle;
              setSource(suite);
              retenir("sourceDeCeQueJeJoue", suite);
            }}
          >
            {tr(texte)}
          </Bouton>
        ))}
      </div>
      {source == "liste" && (
        <div className="a-piocher">
          {listes.map(l => ligne(l.n, nom(l.n), titresDe(r!, j, l).length, () => setOuvert({ liste: l })))}
        </div>
      )}
      {source == "artiste" && (
        <div className="a-piocher">
          {avecTitres.map(a => ligne(a.cle, a.nom, titresDeLArtiste(a).length, () => setOuvert({ artiste: a })))}
        </div>
      )}
      {source == "album" && <DepuisMesAlbums ouvrir={album => setOuvert({ album })} />}
      {ouvert && (
        <Volet fermer={fermer} style={teinte("#d9a441")}>
          {"album" in ouvert ? (
            <PistesDeLAlbum album={ouvert.album} instrument={instrument} fermer={fermer} />
          ) : "liste" in ouvert ? (
            <ListeACocher
              tete={
                <>
                  <h3>{nom(ouvert.liste.n)}</h3>
                  <small>{combienDe("Morceau", titresDe(r!, j, ouvert.liste).length)}</small>
                </>
              }
              pistes={titresDe(r!, j, ouvert.liste)}
              neuf={{ par: "" }}
              {...{ instrument, fermer }}
            />
          ) : (
            <ListeACocher
              tete={<h3>{ouvert.artiste.nom}</h3>}
              pistes={titresDeLArtiste(ouvert.artiste)}
              neuf={{ par: ouvert.artiste.nom }}
              {...{ instrument, fermer }}
            />
          )}
        </Volet>
      )}
    </div>
  );
}
const poids = (d: string) => ["apprendre", "joue", "adore", "pref", "ambiance"].indexOf(d);
