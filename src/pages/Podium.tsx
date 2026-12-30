import { useState } from "react";
import { Bouton, Choix } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { afficheDe, useAffiches } from "../outils/affiches";
import { A_VOIR, modifier, type Oeuvre } from "../outils/journal";
import { langue, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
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

/** Le podium, ou la liste où choisir le titre d'une marche. */
export function Podium({
  rangees,
  ouvrir,
  rang,
  choisir,
}: {
  rangees: Rangee[];
  ouvrir: (place: number) => void;
  /** La marche à remplir ; null : le podium entier. */
  rang: number | null;
  choisir: (rang: number | null) => void;
}) {
  const { actives, trouvees } = useAffiches(),
    imageDe = (o: Oeuvre) => o.img ?? (actives ? afficheDe(trouvees, o) : undefined);
  if (rang)
    return (
      <Titres
        rang={rang}
        rangees={rangees}
        imageDe={imageDe}
        choisir={place => {
          placer(place, rang);
          choisir(null);
        }}
      />
    );
  const marche = (n: number) => {
    const r = rangees.find(({ oeuvre }) => oeuvre.top == n);
    return (
      <div key={n} className={"marche m" + n}>
        <button
          type="button"
          aria-label={r?.oeuvre.title ?? tr("Choisir le numéro") + " " + n}
          onClick={() => (r ? ouvrir(r.place) : choisir(n))}
        >
          {r ? (
            <Affiche image={imageDe(r.oeuvre)} titre={r.oeuvre.title} />
          ) : (
            <span className="affiche vide">
              <Picto nom="plus" />
            </span>
          )}
        </button>
        <button
          type="button"
          className="socle"
          aria-label={tr("Choisir le numéro") + " " + n}
          onClick={() => choisir(n)}
        >
          {n}
        </button>
        <small>{r?.oeuvre.title}</small>
      </div>
    );
  };
  return (
    <>
      <h3>{tr("Mon top 5")}</h3>
      {/* La première marche au milieu, comme sur un vrai podium. */}
      <div className="podium">{[2, 1, 3].map(marche)}</div>
      <div className="podium suite">{[4, 5].map(marche)}</div>
      <small>{tr("Touche un + ou un numéro pour choisir le titre, une affiche pour ouvrir sa fiche.")}</small>
    </>
  );
}

/** Au-delà, mieux vaut écrire le début du titre. */
const MONTRES = 40;

function Titres({
  rang,
  rangees,
  imageDe,
  choisir,
}: {
  rang: number;
  rangees: Rangee[];
  imageDe: (oeuvre: Oeuvre) => string | undefined;
  choisir: (place: number) => void;
}) {
  const [cherche, setCherche] = useState(""),
    voulu = simplifier(cherche).trim(),
    enPlace = rangees.find(({ oeuvre }) => oeuvre.top == rang),
    // Les mieux notés d'abord : le podium s'y trouve sûrement.
    possibles = rangees
      .filter(r => r != enPlace && r.oeuvre.status != A_VOIR && simplifier(r.oeuvre.title).includes(voulu))
      .sort((a, b) => (b.oeuvre.note ?? 0) - (a.oeuvre.note ?? 0));
  return (
    <>
      <h3>
        {tr("Choisir le numéro")} {rang}
      </h3>
      {enPlace && (
        <Bouton classe="btn wide" onClick={() => choisir(enPlace.place)}>
          {tr("Retirer")} « {enPlace.oeuvre.title} »
        </Bouton>
      )}
      <Saisie
        valeur={cherche}
        saisir={setCherche}
        placeholder={tr("Chercher un titre")}
        aria-label={tr("Chercher un titre")}
      />
      {!possibles.length && <p>{tr("Rien de ce nom dans ta bibliothèque.")}</p>}
      {possibles.slice(0, MONTRES).map(({ oeuvre, place }) => (
        <button key={place} type="button" className="vu" onClick={() => choisir(place)}>
          {imageDe(oeuvre) && <Affiche image={imageDe(oeuvre)} titre={oeuvre.title} />}
          <span>{oeuvre.title}</span>
          <small>
            {[oeuvre.top && "Top " + oeuvre.top, oeuvre.an, oeuvre.note && "★ " + oeuvre.note.toLocaleString(langue())]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </>
  );
}
