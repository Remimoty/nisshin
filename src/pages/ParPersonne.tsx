import { useState, type CSSProperties } from "react";
import { sansBouger } from "../composants/LigneRangee";
import { Coche } from "../composants/BarreDeChoix";
import { afficheDe, detailsDe, useAffiches, type Details } from "../outils/affiches";
import { frEn, langue, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { combienDe } from "./Remplir";
import { Affiche, Etagere, type Gestes, type Rangee } from "./Etagere";

/* Le rayon rangé par artiste, réalisateur ou auteur : une ligne, ou une pile de pochettes, qui s'ouvre sur place. Qui n'a qu'une œuvre
   n'est pas regroupé : on voit l'œuvre. */

export interface Personne {
  cle: string;
  /** Vide : on ne sait pas qui l'a faite. */
  nom: string;
  rangees: Rangee[];
}

/** De A à Z, ou l'inverse ; les œuvres sans nom toujours à la fin. Chacune du plus ancien au plus récent. */
export function regrouper(liste: Rangee[], details: Record<string, Details>, inverse: boolean): Personne[] {
  const groupes = new Map<string, Personne>(),
    anDe = ({ oeuvre }: Rangee) => +(oeuvre.an ?? detailsDe(details, oeuvre)?.an ?? 0) || 9999;
  for (const r of liste) {
    const nom = detailsDe(details, r.oeuvre)?.par[0] ?? "",
      cle = nom ? simplifier(nom).trim() : "sans nom " + r.place,
      groupe = groupes.get(cle);
    if (groupe) groupe.rangees.push(r);
    else groupes.set(cle, { cle, nom, rangees: [r] });
  }
  const comparer = (a: string, b: string) => a.localeCompare(b, langue());
  for (const g of groupes.values()) g.rangees.sort((a, b) => anDe(a) - anDe(b));
  return [...groupes.values()].sort(
    (a, b) =>
      +!a.nom - +!b.nom ||
      (inverse ? -1 : 1) * comparer(a.nom, b.nom) ||
      comparer(a.rangees[0].oeuvre.title, b.rangees[0].oeuvre.title),
  );
}

export function ParPersonne({
  personnes,
  type,
  colonnes,
  choisis,
  choisir,
  ...gestes
}: Gestes & {
  choisis?: Set<number>;
  /** Prend, ou rend, toutes les œuvres de quelqu'un. */
  choisir?: (places: number[]) => void;
  personnes: Personne[];
  type: string;
  /** En grille ; sans lui, une liste. */ colonnes?: number;
}) {
  const [ouverte, setOuverte] = useState(""),
    { actives, trouvees } = useAffiches(),
    basculer = (bouton: HTMLElement, cle: string) => sansBouger(bouton, () => setOuverte(ouverte == cle ? "" : cle));
  const carte = ({ cle, nom, rangees }: Personne) => {
    if (rangees.length < 2)
      return <Etagere key={cle} rangees={rangees} colonnes={colonnes} nue choisis={choisis} {...gestes} />;
    const ici = ouverte == cle,
      notes = rangees.flatMap(({ oeuvre }) => oeuvre.note ?? []),
      moyenne = notes.length && Math.round((notes.reduce((a, b) => a + b) / notes.length) * 10) / 10,
      bouton = (
        <button
          type="button"
          className={colonnes ? undefined : "vu"}
          aria-expanded={ici}
          onClick={e => basculer(e.currentTarget, cle)}
        >
          <span className="tas-de-pochettes">
            {rangees
              .slice(0, 3)
              .reverse()
              .map(({ oeuvre, place }) => (
                <Affiche
                  key={place}
                  image={oeuvre.img ?? (actives ? afficheDe(trouvees, oeuvre) : undefined)}
                  titre={oeuvre.title}
                  carree={type == "Album"}
                />
              ))}
          </span>
          {colonnes ? <b>{nom}</b> : <span>{nom}</span>}
          <small>
            {[combienDe(type, rangees.length), moyenne > 0 && "★\u00a0" + moyenne.toLocaleString(langue())]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {!colonnes && (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ici ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
            </svg>
          )}
        </button>
      );
    return [
      <div key={cle} className="personne">
        {bouton}
        {choisis && (
          <button
            type="button"
            className="prendre-tout"
            aria-label={tr("Tout prendre") + " : " + nom}
            aria-pressed={rangees.every(r => choisis.has(r.place))}
            onClick={() => choisir?.(rangees.map(r => r.place))}
          >
            <Coche oui={rangees.every(r => choisis.has(r.place))} />
          </button>
        )}
      </div>,
      ici && (
        <div key={cle + " ouverte"} className="ses-oeuvres">
          <Etagere rangees={rangees} colonnes={colonnes ?? 3} sansNom choisis={choisis} {...gestes} />
        </div>
      ),
    ];
  };
  return (
    <div className={"par-personne" + (colonnes ? " grille" : "")} style={{ "--colonnes": colonnes } as CSSProperties}>
      {personnes.map(carte)}
    </div>
  );
}

/** « 2021 · 3 albums », puis ce qui date de cette année-là. */
export function ParAnnee({
  rangees,
  toutes,
  anDe,
  type,
  colonnes,
  choisis,
  ...gestes
}: Gestes & {
  choisis?: Set<number>;
  rangees: Rangee[];
  /** Avec celles qui attendent « Voir la suite » : le compte est juste. */
  toutes: Rangee[];
  anDe: (r: Rangee) => string | undefined;
  type: string;
  colonnes?: number;
}) {
  const annees = [...new Set(rangees.map(r => anDe(r) ?? ""))];
  return annees.map(an => (
    <section key={an} className="par-annee">
      <h4>
        {an || tr("Sans année")} · {combienDe(type, toutes.filter(r => (anDe(r) ?? "") == an).length)}
      </h4>
      <Etagere
        rangees={rangees.filter(r => (anDe(r) ?? "") == an)}
        colonnes={colonnes}
        sansAn
        choisis={choisis}
        {...gestes}
      />
    </section>
  ));
}
/** « 7 artistes » */
export const combienDePersonnes = (type: string, n: number) => {
  const [un, plusieurs, one, many] = {
    Album: ["artiste", "artistes", "artist", "artists"],
    Film: ["réalisateur", "réalisateurs", "director", "directors"],
    Livre: ["auteur", "auteurs", "author", "authors"],
  }[type]!;
  return n + "\u00a0" + frEn(n > 1 ? plusieurs : un, n == 1 ? one : many);
};
