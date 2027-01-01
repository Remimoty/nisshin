import { useState } from "react";
import { Bouton, Choix } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { afficheDe, detailsDe, useAffiches } from "../outils/affiches";
import { aujourdhui } from "../outils/dates";
import { galerie } from "../outils/duJour";
import { A_VOIR, modifier, useJournal, type Journal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { ARTISTE, changerLArtiste, useArtistes, useImageDArtiste } from "../outils/artistes";
import { MORCEAU, useImageDeMorceau } from "../outils/morceaux";
import { Affiche } from "./Etagere";

/* Le top 5 de chaque rayon, et des tableaux déjà vus. */

export const RANGS = [1, 2, 3, 4, 5];
export const ART = "Tableau";
/** Une pochette, ou la photo d'un artiste. */
export const CARREES = ["Album", ARTISTE, MORCEAU];

/** Ce qui peut monter sur un podium. */
export interface Candidat {
  /** Sa place dans la bibliothèque, ou le nom de rangement d'un tableau. */
  id: string;
  type: string;
  titre: string;
  par?: string;
  an?: string;
  note?: number;
  top?: number;
  image?: string;
}

/** Les tableaux déjà passés à l'accueil, le plus récent d'abord. */
export function tableauxVus(j: Journal) {
  const debut = Object.keys(j.d).sort()[0] ?? aujourdhui();
  return galerie(debut < aujourdhui() ? debut : aujourdhui(), aujourdhui());
}

/** Tout ce qui est fini, rayon par rayon, avec les tableaux vus. */
export function useCandidats(type: string): Candidat[] {
  const j = useJournal(),
    { actives, trouvees, details } = useAffiches(),
    artistes = useArtistes(),
    photo = useImageDArtiste(),
    pochette = useImageDeMorceau();
  if (type == ARTISTE)
    return artistes.map(a => ({ id: a.cle, type, titre: a.nom, note: a.note, top: a.rang, image: photo(a) }));
  if (type == MORCEAU)
    return (j.morceaux ?? [])
      .filter(m => m.e)
      .map(m => ({
        ...{ id: m.id, type, titre: m.t, par: m.par, an: m.an, note: m.note, top: m.top, image: pochette(m) },
      }));
  if (type == ART)
    return tableauxVus(j).map(({ oeuvre }) => ({
      ...{ id: oeuvre.fichier, type, titre: oeuvre.titre, par: oeuvre.peintre, an: oeuvre.annee },
      ...{ top: j.tops?.[oeuvre.fichier], image: `oeuvres/${oeuvre.fichier}.webp` },
    }));
  return (j.lib ?? []).flatMap((o, place) => {
    if (o.type != type || o.status == A_VOIR) return [];
    const d = detailsDe(details, o);
    return [
      {
        ...{ id: String(place), type, titre: o.title, par: d?.par[0], an: o.an ?? d?.an, note: o.note, top: o.top },
        image: o.img ?? (actives ? afficheDe(trouvees, o) : undefined),
      },
    ];
  });
}

/** Met un titre à ce rang. Nouveau, il fait descendre les autres d'une marche, et le dernier sort ; déjà classé, il échange sa place. */
function placer({ id, type, titre }: Candidat, rang: number) {
  modifier(j => {
    const lesMorceaux = j.morceaux ?? [];
    const tops = (j.tops ??= {}),
      // Les tableaux n'ont pas de fiche dans la bibliothèque : leur rang est noté à part.
      rangDe = (cle: string) =>
        type == ART
          ? tops[cle]
          : type == ARTISTE
            ? j.artistes?.[cle]?.top
            : type == MORCEAU
              ? lesMorceaux.find(m => m.id == cle)?.top
              : j.lib![+cle].top,
      noter = (cle: string, r?: number) => {
        if (type == ART) {
          if (r) tops[cle] = r;
          else delete tops[cle];
        } else if (type == ARTISTE) changerLArtiste(j, cle, j.artistes?.[cle]?.n ?? titre, { top: r });
        else if (type == MORCEAU) {
          const m = lesMorceaux.find(m => m.id == cle)!;
          if (r) m.top = r;
          else delete m.top;
        } else if (r) j.lib![+cle].top = r;
        else delete j.lib![+cle].top;
      },
      tous =
        type == ART
          ? Object.keys(tops)
          : type == ARTISTE
            ? Object.keys(j.artistes ?? {})
            : type == MORCEAU
              ? lesMorceaux.map(m => m.id)
              : j.lib!.flatMap((o, i) => (o.type == type ? [String(i)] : [])),
      deja = rangDe(id);
    noter(id);
    if (deja == rang) return;
    if (deja) {
      const occupant = tous.find(cle => cle != id && rangDe(cle) == rang);
      noter(id, rang);
      if (occupant) noter(occupant, deja);
      return;
    }
    let arrivant = id;
    for (const r of RANGS.slice(rang - 1)) {
      const occupant = tous.find(cle => cle != arrivant && rangDe(cle) == r);
      noter(arrivant, r);
      if (!occupant) return;
      noter(occupant);
      arrivant = occupant;
    }
  });
}

export function ChoixDuRang({ type, id, titre }: { type: string; id: string; titre?: string }) {
  const candidat = useCandidats(type).find(c => c.id == id);
  if (!candidat) return null;
  return (
    <div className="rangs">
      <span className="lab">{titre ?? tr("Dans mon top 5")}</span>
      <Choix
        options={RANGS.map(r => [r, String(r)] as const)}
        valeur={candidat.top}
        choisir={rang => placer(candidat, rang)}
      />
    </div>
  );
}

/** Le podium, ou la liste où choisir le titre d'une marche. */
export function Podium({
  type,
  ouvrir,
  rang,
  choisir,
}: {
  type: string;
  ouvrir: (candidat: Candidat) => void;
  /** La marche à remplir ; null : le podium entier. */
  rang: number | null;
  choisir: (rang: number | null) => void;
}) {
  const candidats = useCandidats(type),
    /** Déjà sur une autre marche : on demande avant de l'en changer. */
    [deplace, setDeplace] = useState<Candidat | null>(null);
  if (rang && deplace) {
    const occupant = candidats.find(c => c.top == rang),
      ordinal = (n: number) => frEn(n == 1 ? "1er" : n + "e", "number " + n),
      vignette = (c: Candidat, n: number) => (
        <span>
          <Affiche image={c.image} titre={c.titre} carree={CARREES.includes(type)} />
          <i>{ordinal(n)}</i>
          {c.titre}
        </span>
      );
    return (
      <>
        <h3>
          {deplace.titre} {frEn(`est déjà ${ordinal(deplace.top!)}`, `is already ${ordinal(deplace.top!)}`)}
        </h3>
        <p>
          {frEn(`Le passer ${ordinal(rang)} ?`, `Move it to ${ordinal(rang)}?`) +
            (occupant ? " " + occupant.titre + frEn(" prend alors sa place.", " then takes its place.") : "")}
        </p>
        <div className="echange">
          {vignette(deplace, rang)}
          {occupant && vignette(occupant, deplace.top!)}
        </div>
        <div className="chips fin">
          <Bouton
            onClick={() => {
              placer(deplace, rang);
              setDeplace(null);
              choisir(null);
            }}
          >
            {tr(occupant ? "Échanger" : "Le déplacer")}
          </Bouton>
          {/* Retour revient à la liste, pas plus loin. */}
          <Bouton id="back" onClick={() => setDeplace(null)}>
            {frEn(`Laisser ${ordinal(deplace.top!)}`, `Leave it ${ordinal(deplace.top!)}`)}
          </Bouton>
        </div>
      </>
    );
  }
  if (rang)
    return (
      <Titres
        rang={rang}
        candidats={candidats}
        choisir={c => {
          if (c.top && c.top != rang) return setDeplace(c);
          placer(c, rang);
          choisir(null);
        }}
      />
    );
  const marche = (n: number) => {
    const c = candidats.find(({ top }) => top == n);
    return (
      <div key={n} className={"marche m" + n}>
        <button
          type="button"
          aria-label={c?.titre ?? tr("Choisir le numéro") + " " + n}
          onClick={() => (c ? ouvrir(c) : choisir(n))}
        >
          {c ? (
            <Affiche image={c.image} titre={c.titre} carree={CARREES.includes(type)} />
          ) : (
            <span className={"affiche vide" + (CARREES.includes(type) ? " carre" : "")}>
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
        <small>{c?.titre}</small>
      </div>
    );
  };
  return (
    <>
      <h3>{tr("Mon top 5")}</h3>
      {/* La première marche au milieu, comme sur un vrai podium. */}
      <div className={"podium" + (type == ARTISTE ? " ronde" : "")}>{[2, 1, 3].map(marche)}</div>
      <div className={"podium suite" + (type == ARTISTE ? " ronde" : "")}>{[4, 5].map(marche)}</div>
      <small>{tr("Touche un + ou un numéro pour choisir le titre, une affiche pour ouvrir sa fiche.")}</small>
    </>
  );
}

/** Au-delà, mieux vaut écrire le début du titre. */
const MONTRES = 40;

function Titres({
  rang,
  candidats,
  choisir,
}: {
  rang: number;
  candidats: Candidat[];
  choisir: (candidat: Candidat) => void;
}) {
  const [cherche, setCherche] = useState(""),
    voulu = simplifier(cherche).trim(),
    enPlace = candidats.find(({ top }) => top == rang),
    // Les mieux notés d'abord : le podium s'y trouve sûrement.
    possibles = candidats
      .filter(c => c != enPlace && simplifier(c.titre + " " + (c.par ?? "")).includes(voulu))
      .sort((a, b) => (b.note ?? 0) - (a.note ?? 0));
  return (
    <>
      <h3>
        {tr("Choisir le numéro")} {rang}
      </h3>
      {enPlace && (
        <Bouton classe="btn wide" onClick={() => choisir(enPlace)}>
          {tr("Retirer")} « {enPlace.titre} »
        </Bouton>
      )}
      <Saisie
        valeur={cherche}
        saisir={setCherche}
        placeholder={tr("Chercher un titre")}
        aria-label={tr("Chercher un titre")}
      />
      {!possibles.length && (
        <p>
          {tr(
            voulu
              ? "Rien de ce nom dans ta bibliothèque."
              : "Rien à choisir pour l'instant : ce rayon se remplira peu à peu.",
          )}
        </p>
      )}
      {possibles.slice(0, MONTRES).map(c => (
        <button key={c.id} type="button" className="vu" onClick={() => choisir(c)}>
          {c.image && <Affiche image={c.image} titre={c.titre} carree={CARREES.includes(c.type)} />}
          <span>{c.titre}</span>
          <small>
            {[c.top && "Top " + c.top, c.an, c.note && "★ " + c.note.toLocaleString(langue())]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </>
  );
}
