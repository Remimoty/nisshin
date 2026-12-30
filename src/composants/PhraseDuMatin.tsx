import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { tr } from "../outils/langue";
import { lesTraits, phraseDuJour, preparerLesTraits, usePhraseVisible, type Phrase } from "../outils/phrases";

/** Entre 2,4 et 2,8 secondes pour écrire tout l'adage, qu'il ait dix traits ou cinquante. */
const ECRITURE = 2_700,
  DEPART = 500,
  LE_PLUS_LONG = 7_500;

/** La phrase du matin, par-dessus l'app floutée. Elle s'en va seule, ou d'un toucher. */
export function PhraseDuMatin() {
  const [visible, setVisible] = usePhraseVisible();
  return visible ? <Ecran fermer={() => setVisible(false)} /> : null;
}

function Ecran({ fermer }: { fermer: () => void }) {
  const [phrase] = useState(phraseDuJour),
    [pret, setPret] = useState(!!lesTraits() || !phrase?.haut),
    [part, setPart] = useState(false);
  useEffect(() => {
    // Rien n'est touchable ni lu derrière.
    const racine = document.getElementById("racine")!;
    racine.inert = true;
    // Un téléphone lent : ne pas faire attendre plus d'une seconde, quitte à se passer du pinceau.
    const secours = setTimeout(() => setPret(true), 1_000);
    void preparerLesTraits().then(() => setPret(true));
    return () => {
      racine.inert = false;
      clearTimeout(secours);
    };
  }, []);
  const { haut, bas, duree } = useMemo(() => preparer(phrase, pret), [phrase, pret]);
  useEffect(() => {
    if (!pret) return;
    const fin = setTimeout(() => setPart(true), duree);
    return () => clearTimeout(fin);
  }, [pret, duree]);
  useEffect(() => {
    if (!part) return;
    const fin = setTimeout(fermer, 400);
    return () => clearTimeout(fin);
  });
  if (!phrase) return null;
  return createPortal(
    // id="back" : le geste Retour d'Android la passe aussi.
    <button
      type="button"
      id="back"
      className={"phrase" + (part ? " part" : "")}
      aria-label={phrase.texte + ". " + tr("Toucher pour passer")}
      onClick={() => setPart(true)}
    >
      {pret && (
        <span>
          {haut}
          <b>{phrase.texte}</b>
          {bas}
          <small>{phrase.lu ?? tr("Toucher pour passer")}</small>
        </span>
      )}
    </button>,
    document.body,
  );
}

function preparer(phrase: Phrase | null, pret: boolean) {
  const lecture = 2_600 + (phrase?.texte.length ?? 0) * 35;
  if (!pret || !phrase?.haut || !phrase.bas) return { duree: lecture };
  const traits = lesTraits(),
    combien = [...phrase.haut, ...phrase.bas].reduce((n, signe) => n + (traits?.[signe]?.length ?? 0), 0),
    pas = Math.min(75, ECRITURE / Math.max(1, combien)),
    [haut, milieu] = ecrire(phrase.haut, pas, DEPART),
    [bas, fin] = ecrire(phrase.bas, pas, milieu + 120);
  return { haut, bas, duree: Math.min(LE_PLUS_LONG, Math.max(fin + 1_700, lecture)) };
}

/** Écrit ces signes trait par trait : un pinceau large suit chaque chemin, et le contour du trait en garde la forme. */
function ecrire(mots: string, pas: number, depart: number): [React.ReactNode, number] {
  const traits = lesTraits(),
    signes = [...mots];
  if (!signes.every(s => traits?.[s])) return [<i className="sans-pinceau">{mots}</i>, depart + 600];
  let quand = depart;
  const dessin = signes.map((signe, place) => (
    // Les tracés sont posés tête en bas, dans un carré de 1 000.
    <g key={place} transform={`translate(${place * 1000} 880) scale(1 -1)`}>
      {traits![signe].map(([contour, chemin], i) => {
        const nom = `trait-${depart}-${place}-${i}`,
          longueur = chemin.slice(1).reduce((n, [x, y], k) => n + Math.hypot(x - chemin[k][0], y - chemin[k][1]), 260),
          debut = quand;
        quand += pas;
        return (
          <g key={i}>
            <clipPath id={nom}>
              <path d={contour} />
            </clipPath>
            <polyline
              clipPath={`url(#${nom})`}
              points={chemin.join(" ")}
              style={
                {
                  "--l": Math.round(longueur),
                  animationDelay: debut + "ms",
                  animationDuration: pas * 2.4 + "ms",
                } as React.CSSProperties
              }
            />
          </g>
        );
      })}
    </g>
  ));
  return [
    <svg
      className="pinceau"
      viewBox={`-30 -30 ${signes.length * 1000 + 60} 1060`}
      style={{ width: `min(${signes.length * 15.5}vw, ${signes.length * 64}px, 100%)` }}
      aria-hidden="true"
    >
      {dessin}
    </svg>,
    quand,
  ];
}
