import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Dessin } from "../../composants/Picto";
import { BarreDeChoix, LE_TEMPS_DE_REPRENDRE, Repris } from "../../composants/BarreDeChoix";
import { Bouton, Choix } from "../../composants/Base";
import { modifier } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { titresDe, useMaReserve, type ListeDeReserve, type TitreRange } from "../../outils/reserve";
import { combienDe } from "../Remplir";
import { useGrille } from "./grille";
import { adorer, DemanderLesPochettes, DesTitres, jouer, leMorceau } from "./TitreDeReserve";

const PAGE = 60,
  comparer = (a: string, b: string) => +!a - +!b || a.localeCompare(b, langue());
export const trierLesTitres = (titres: TitreRange[], tri: string) =>
  tri == "par"
    ? titres.toSorted((a, b) => comparer(a.par, b.par) || comparer(a.t, b.t))
    : tri == "titre"
      ? titres.toSorted((a, b) => comparer(a.t, b.t))
      : titres;

/** Une playlist de ma réserve : ses titres, à ranger un par un ou plusieurs à la fois. */
export function Ambiance({
  liste,
  mot,
  entete,
}: {
  liste: ListeDeReserve;
  mot?: (x: TitreRange) => boolean;
  /** Le haut du cadre, avec les outils d'ici. */
  entete: (combien: number | string, outils: ReactNode, choix?: number) => ReactNode;
}) {
  const { j, r } = useMaReserve(),
    [grille, basculerLaGrille] = useGrille(),
    [reglages, setReglages] = useState(false),
    [tri, setTri] = useGarde("tri des ambiances", ""),
    [combien, setCombien] = useState(PAGE),
    [choisis, setChoisis] = useState<Set<string>>(),
    [otes, setOtes] = useState<string[] | null>(null),
    tous = useMemo(() => (r ? titresDe(r, j, liste) : []), [r, j.reserve, liste]),
    titres = trierLesTitres(mot ? tous.filter(mot) : tous, tri);
  useEffect(() => {
    if (!otes) return;
    const minuterie = setTimeout(() => setOtes(null), LE_TEMPS_DE_REPRENDRE);
    return () => clearTimeout(minuterie);
  }, [otes]);
  const pris = titres.filter(x => choisis?.has(x.id)),
    finir = () => setChoisis(undefined),
    basculer = (id: string) => {
      const suite = new Set(choisis);
      if (!suite.delete(id)) suite.add(id);
      setChoisis(suite);
    },
    retirer = () => {
      const cles = pris.map(x => liste.n + "|" + x.id);
      modifier(j => {
        const c = (j.reserve ??= {});
        c.ote = [...new Set([...(c.ote ?? []), ...cles])];
      });
      setOtes(cles);
      finir();
    };
  return (
    <div className="g panel">
      {entete(
        titres.length < tous.length ? titres.length + "/" + tous.length : tous.length,
        <>
          <Dessin
            nom={tr("En choisir plusieurs")}
            picto="choisir"
            actif={!!choisis}
            onClick={() => setChoisis(choisis ? undefined : new Set())}
          />
          <Dessin
            nom={tr(grille ? "Voir en liste" : "Voir en grille")}
            picto={grille ? "grille" : "rangs"}
            onClick={basculerLaGrille}
          />
          <Dessin nom={tr("Trier")} picto="filtres" actif={reglages} onClick={() => setReglages(!reglages)} />
        </>,
        choisis?.size,
      )}
      {reglages && (
        <div className="filtres">
          <span className="lab">{tr("Trier par")}</span>
          <Choix
            options={[
              ["", tr("Ordre de la playlist")],
              ["par", tr("Artiste")],
              ["titre", tr("Titre")],
            ]}
            valeur={tri}
            choisir={setTri}
          />
        </div>
      )}
      <DemanderLesPochettes />
      <DesTitres titres={titres.slice(0, combien)} choisis={choisis} choisir={basculer} />
      {!titres.length && <p>{tr("Rien ici pour l'instant.")}</p>}
      {titres.length > combien && (
        <div className="chips">
          <Bouton classe="chip" onClick={() => setCombien(combien + PAGE * 2)}>
            {tr("Voir la suite")}
          </Bouton>
        </div>
      )}
      {choisis && (
        <BarreDeChoix>
          <div>
            <Bouton onClick={() => setChoisis(new Set(pris.length == titres.length ? [] : titres.map(x => x.id)))}>
              {tr(pris.length == titres.length ? "Ne rien choisir" : "Tout choisir")}
            </Bouton>
            <Bouton
              disabled={!pris.length}
              onClick={() => {
                pris.forEach(adorer);
                finir();
              }}
            >
              {tr("J'adore")}
            </Bouton>
            <Bouton
              disabled={!pris.length}
              onClick={() => {
                for (const x of pris.filter(x => !leMorceau(j.morceaux, x)?.j)) jouer(x, 0);
                finir();
              }}
            >
              {tr("Envie d'apprendre")}
            </Bouton>
          </div>
          <div>
            <Bouton id="back" onClick={finir}>
              {tr("Annuler")}
            </Bouton>
            <Bouton classe="btn danger" disabled={!pris.length} onClick={retirer}>
              {tr("Retirer") + (pris.length ? " " + pris.length : "")}
            </Bouton>
          </div>
        </BarreDeChoix>
      )}
      {otes && (
        <Repris
          dit={combienDe("Morceau", otes.length) + frEn(otes.length > 1 ? " retirés." : " retiré.", " removed.")}
          annuler={() => {
            modifier(j => void (j.reserve!.ote = j.reserve!.ote?.filter(x => !otes.includes(x))));
            setOtes(null);
          }}
        />
      )}
    </div>
  );
}
