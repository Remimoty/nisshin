import { useEffect, useState } from "react";
import { BarreDeChoix, Coche, LE_TEMPS_DE_REPRENDRE, Repris } from "../../composants/BarreDeChoix";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Dessin } from "../../composants/Picto";
import { chercherLesAffiches, useAffiches } from "../../outils/affiches";
import {
  enOeuvre,
  oterLesArtistes,
  suivreLArtiste,
  useArtistes,
  useImageDArtiste,
  type Artiste,
} from "../../outils/artistes";
import { journal, modifier, type Journal } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { simplifier } from "../../outils/recit";
import { RondDArtiste } from "../../composants/MonArtiste";
import { Appui } from "../Etagere";
import { EnTeteDeListe } from "../../composants/EnTeteDeListe";
import { useGrille } from "./grille";
import { combienDePersonnes } from "../ParPersonne";
import { combienDe } from "../Remplir";

export const COULEUR_DES_ARTISTES = "#c25b9c";
const PAGE = 30,
  comparer = (a: Artiste, b: Artiste) => a.nom.localeCompare(b.nom, langue());

/** Mes artistes, chacun avec sa page : ceux d'un album écouté, d'une playlist, ou ajoutés à la main. */
export function Artistes({ ouvrir, importer }: { ouvrir: (cle: string) => void; importer?: () => void }) {
  const { actives } = useAffiches(),
    image = useImageDArtiste(),
    [tri, setTri] = useGarde("tri des artistes", "prefs"),
    [cherche, setCherche] = useState<string | null>(null),
    [grille, basculerLaGrille] = useGrille(),
    [reglages, setReglages] = useState(false),
    [combien, setCombien] = useState(PAGE),
    [choisis, setChoisis] = useState<Set<string>>(),
    [avant, setAvant] = useState<{ n: number; j: Pick<Journal, "artistes" | "reserve"> } | null>(null),
    mot = simplifier(cherche ?? "").trim(),
    tous = useArtistes().filter(a => !a.ote),
    liste = tous
      .filter(a => !mot || a.cle.includes(mot))
      .sort((a, b) =>
        tri == "nom"
          ? comparer(a, b)
          : tri == "note"
            ? (a.rang ?? 9) - (b.rang ?? 9) || (b.note ?? 0) - (a.note ?? 0) || comparer(a, b)
            : b.prefs.length - a.prefs.length || b.albums.length - a.albums.length || comparer(a, b),
      ),
    montres = liste.slice(0, combien),
    sansImage = montres
      .filter(a => !image(a))
      .map(a => a.nom)
      .join("|");
  useEffect(() => {
    if (actives && sansImage) void chercherLesAffiches(sansImage.split("|").map(enOeuvre));
  }, [actives, sansImage]);
  useEffect(() => {
    if (!avant) return;
    const minuterie = setTimeout(() => setAvant(null), LE_TEMPS_DE_REPRENDRE);
    return () => clearTimeout(minuterie);
  }, [avant]);
  const prendre = (cle: string) => {
      const suite = new Set(choisis);
      if (!suite.delete(cle)) suite.add(cle);
      setChoisis(suite);
    },
    retirer = () => {
      const { artistes, reserve } = journal();
      setAvant({ n: choisis!.size, j: { artistes, reserve } });
      oterLesArtistes([...choisis!]);
      setChoisis(undefined);
    };
  const detail = (a: Artiste) =>
    a.prefs.length
      ? frEn(`${a.prefs.length} préféré${a.prefs.length > 1 ? "s" : ""}`, `${a.prefs.length} favourites`)
      : a.albums.length
        ? combienDe("Album", a.albums.length)
        : "";
  return (
    <div style={teinte(COULEUR_DES_ARTISTES)}>
      <div className="g panel">
        <EnTeteDeListe
          titre={choisis ? frEn("Choix", "Selected") : tr("Artistes")}
          combien={choisis?.size ?? liste.length}
          cherche={cherche}
          chercher={setCherche}
          ajouter={
            tous.some(a => a.cle == mot)
              ? undefined
              : () => {
                  suivreLArtiste(cherche!);
                  setCherche(null);
                }
          }
        >
          <Dessin
            nom={tr("En choisir plusieurs")}
            picto="choisir"
            actif={!!choisis}
            onClick={() => setChoisis(choisis ? undefined : new Set())}
          />
          <Dessin
            nom={tr(grille ? "Voir en liste" : "Voir en grille")}
            picto={grille ? "rangs" : "grille"}
            onClick={basculerLaGrille}
          />
          <Dessin nom={tr("Trier")} picto="filtres" actif={reglages} onClick={() => setReglages(!reglages)} />
        </EnTeteDeListe>
        {reglages && (
          <div className="filtres">
            <span className="lab">{tr("Trier par")}</span>
            <Choix
              options={[
                ["prefs", tr("Préférés")],
                ["nom", tr("Nom")],
                ["note", tr("Note")],
              ]}
              valeur={tri}
              choisir={setTri}
            />
          </div>
        )}
        {!tous.length && (
          <>
            <p>{tr("Tes artistes viendront de tes albums, de tes playlists, ou de la loupe.")}</p>
            {importer && <Bouton onClick={importer}>{tr("Importer mes playlists")}</Bouton>}
          </>
        )}
        <div className={"mur-d-artistes" + (grille ? "" : " en-liste")}>
          {montres.map(a => {
            const img = image(a);
            return (
              <Appui
                key={a.cle}
                aria-pressed={choisis?.has(a.cle)}
                toucher={() => (choisis ? prendre(a.cle) : ouvrir(a.cle))}
                tenir={() => (choisis ? prendre(a.cle) : setChoisis(new Set([a.cle])))}
              >
                <RondDArtiste artiste={a} image={img} />
                {choisis && <Coche oui={choisis.has(a.cle)} />}
                <b>{a.nom}</b>
                <small>{detail(a)}</small>
              </Appui>
            );
          })}
        </div>
        {!liste.length && tous.length > 0 && <p>{tr("Personne de ce nom.")}</p>}
        {liste.length > combien && (
          <div className="chips">
            <Bouton classe="chip" onClick={() => setCombien(combien + PAGE * 2)}>
              {tr("Voir la suite")}
            </Bouton>
          </div>
        )}
      </div>
      {choisis && (
        <BarreDeChoix>
          <div>
            <Bouton onClick={() => setChoisis(new Set(choisis.size == liste.length ? [] : liste.map(a => a.cle)))}>
              {tr(choisis.size == liste.length ? "Ne rien choisir" : "Tout choisir")}
            </Bouton>
          </div>
          <div>
            <Bouton id="back" onClick={() => setChoisis(undefined)}>
              {tr("Annuler")}
            </Bouton>
            <Bouton classe="btn danger" disabled={!choisis.size} onClick={retirer}>
              {tr("Retirer") + (choisis.size ? " " + choisis.size : "")}
            </Bouton>
          </div>
          <small>{tr("Leurs albums restent dans ta bibliothèque.")}</small>
        </BarreDeChoix>
      )}
      {avant && (
        <Repris
          dit={combienDePersonnes("Album", avant.n) + frEn(avant.n > 1 ? " retirés." : " retiré.", " removed.")}
          annuler={() => {
            modifier(j => void Object.assign(j, avant.j));
            setAvant(null);
          }}
        />
      )}
    </div>
  );
}
