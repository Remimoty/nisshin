import { useEffect, useMemo, useState } from "react";
import { BarreDeChoix, LE_TEMPS_DE_REPRENDRE, Repris } from "../../composants/BarreDeChoix";
import { Bouton, Choix } from "../../composants/Base";
import { modifier } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { titresDe, useMaReserve, type ListeDeReserve, type TitreRange } from "../../outils/reserve";
import { combienDe } from "../Remplir";
import { adorer, jouer, leMorceau, TitreDeReserve } from "./TitreDeReserve";

const PAGE = 60,
  comparer = (a: string, b: string) => +!a - +!b || a.localeCompare(b, langue());
export const trierLesTitres = (titres: TitreRange[], tri: string) =>
  tri == "par"
    ? titres.toSorted((a, b) => comparer(a.par, b.par) || comparer(a.t, b.t))
    : tri == "titre"
      ? titres.toSorted((a, b) => comparer(a.t, b.t))
      : titres;

/** Une playlist de ma réserve : ses titres, à ranger un par un ou plusieurs à la fois. */
export function Ambiance({ liste, mot }: { liste: ListeDeReserve; mot?: (x: TitreRange) => boolean }) {
  const { j, r, nom } = useMaReserve(),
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
      <div className="entete-de-liste">
        <h3>
          {nom(liste.n)} · {titres.length}
        </h3>
        {!choisis && titres.length > 1 && (
          <Bouton classe="chip" onClick={() => setChoisis(new Set())}>
            {tr("Choisir")}
          </Bouton>
        )}
      </div>
      <Choix
        options={[
          ["", tr("Ordre de la playlist")],
          ["par", tr("Artiste")],
          ["titre", tr("Titre")],
        ]}
        valeur={tri}
        choisir={setTri}
      />
      {titres.slice(0, combien).map(x => (
        <TitreDeReserve key={x.id} titre={x} choisi={choisis && choisis.has(x.id)} choisir={() => basculer(x.id)} />
      ))}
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
