import { Choix } from "../composants/Base";
import { afficheDe, useAffiches } from "../outils/affiches";
import { modifier, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { Affiche, type Rangee } from "./Etagere";

/* Le top 5 de chaque rayon : la place est gardée avec l'œuvre. */

const RANGS = [1, 2, 3, 4, 5];

/** Met l'œuvre à ce rang ; celles qui s'y trouvaient descendent d'une marche, et la dernière sort du podium. */
function placer(place: number, rang: number) {
  modifier(j => {
    const lib = j.lib!,
      choisie = lib[place],
      deja = choisie.top;
    delete choisie.top;
    if (deja == rang) return;
    let arrivante = choisie;
    for (let r = rang; r <= RANGS.length; r++) {
      const occupante = lib.find(o => o != arrivante && o.type == choisie.type && o.top == r);
      arrivante.top = r;
      if (!occupante) return;
      delete occupante.top;
      arrivante = occupante;
    }
  });
}

export const ChoixDuRang = ({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) => (
  <div className="rangs">
    <span className="lab">{tr("Dans mon top 5")}</span>
    <Choix
      options={RANGS.map(r => [r, String(r)] as const)}
      valeur={oeuvre.top}
      choisir={rang => placer(place, rang)}
    />
  </div>
);

export function Podium({ rangees, ouvrir }: { rangees: Rangee[]; ouvrir: (place: number) => void }) {
  const { actives, trouvees } = useAffiches(),
    marche = (rang: number) => {
      const r = rangees.find(({ oeuvre }) => oeuvre.top == rang),
        image = r && (r.oeuvre.img ?? (actives ? afficheDe(trouvees, r.oeuvre) : undefined));
      return (
        <button key={rang} type="button" className={"marche m" + rang} disabled={!r} onClick={() => ouvrir(r!.place)}>
          {r ? <Affiche image={image} titre={r.oeuvre.title} /> : <span className="affiche vide" aria-hidden="true" />}
          <b>{rang}</b>
          <small>{r?.oeuvre.title}</small>
        </button>
      );
    };
  return (
    <>
      <h3>{tr("Mon top 5")}</h3>
      {/* La première marche au milieu, comme sur un vrai podium. */}
      <div className="podium">{[2, 1, 3].map(marche)}</div>
      <div className="podium suite">{[4, 5].map(marche)}</div>
      <small>{tr("Pour y mettre un titre : reste appuyé dessus, ou ouvre sa fiche, puis choisis sa place.")}</small>
    </>
  );
}
