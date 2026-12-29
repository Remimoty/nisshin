import { useEffect, useState, type CSSProperties } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { Saisie } from "../composants/Saisie";
import { activerLesAffiches, afficheDe, chercherLesAffiches, useAffiches } from "../outils/affiches";
import type { Oeuvre } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { retenir, seRappeler } from "../outils/memoire";
import { simplifier } from "../outils/recit";
import { Bascule, Segment } from "./reglages/Menu";

/* Ce qui est lu ou vu, en liste ou en grille d'affiches, avec de quoi filtrer et trier. */

interface Rangee {
  oeuvre: Oeuvre;
  /** Sa place dans la bibliothèque. */
  place: number;
}

const NOTES: [string, string, (note?: number) => boolean][] = [
  ["", "Toutes", () => true],
  ["5", "★ 5", n => n == 5],
  ["4", "★ 4 et plus", n => !!n && n >= 4],
  ["3", "★ 3 et plus", n => !!n && n >= 3],
  ["moins", "Moins de 3", n => !!n && n < 3],
  ["sans", "Sans note", n => !n],
];
const comparer = (a: string, b: string) => a.localeCompare(b, langue());
const TRIS: [string, string, (a: Oeuvre, b: Oeuvre) => number][] = [
  ["", "Ajout", () => 0],
  ["note", "Note", (a, b) => (b.note ?? 0) - (a.note ?? 0) || comparer(a.title, b.title)],
  ["an", "Année", (a, b) => +(b.an ?? 0) - +(a.an ?? 0) || comparer(a.title, b.title)],
  ["titre", "Titre", (a, b) => comparer(a.title, b.title)],
];

/** Façon de voir la bibliothèque ; propre à ce téléphone, donc rangée hors du journal. */
interface Vue {
  grille: boolean;
  colonnes: number;
  note: string;
  tri: string;
}
const DEPART: Vue = { grille: false, colonnes: 3, note: "", tri: "" };
function useVue() {
  const [vue, setVue] = useState<Vue>(() => {
    try {
      return { ...DEPART, ...JSON.parse(seRappeler("vueBibliotheque") ?? "{}") };
    } catch {
      return DEPART;
    }
  });
  const changer = (partie: Partial<Vue>) => {
    const nouvelle = { ...vue, ...partie };
    setVue(nouvelle);
    retenir("vueBibliotheque", JSON.stringify(nouvelle));
  };
  return [vue, changer] as const;
}

const PAR_PAGE = 48;
const ETATS = {
  cherche: "Je cherche les affiches…",
  pause: "Une bibliothèque demande une petite pause. Je réessaie tout seul.",
  horsLigne: "Pas de réseau : les affiches viendront plus tard.",
};

export function Finies({ liste, ouvrir }: { liste: Rangee[]; ouvrir: (place: number) => void }) {
  const [vue, changer] = useVue(),
    [cherche, setCherche] = useState(""),
    [combien, setCombien] = useState(PAR_PAGE),
    [reglages, setReglages] = useState(false),
    { actives, trouvees, etat } = useAffiches(),
    voulu = simplifier(cherche).trim(),
    bonneNote = NOTES.find(([cle]) => cle == vue.note)?.[2] ?? NOTES[0][2],
    ordre = TRIS.find(([cle]) => cle == vue.tri)?.[2] ?? TRIS[0][2],
    retenues = liste
      .filter(({ oeuvre }) => bonneNote(oeuvre.note) && (!voulu || simplifier(oeuvre.title).includes(voulu)))
      .sort((a, b) => ordre(a.oeuvre, b.oeuvre)),
    montrees = retenues.slice(0, combien),
    aLEcran = montrees.map(r => r.place).join();
  useEffect(() => void chercherLesAffiches(montrees.map(r => r.oeuvre)), [aLEcran, actives]);

  const legende = ({ an, note, status }: Oeuvre) =>
    [an, note && "★ " + note.toLocaleString(langue()), status == "Arrêté" && tr("Arrêté")].filter(Boolean).join(" · ");
  const image = (oeuvre: Oeuvre) => oeuvre.img ?? (actives ? afficheDe(trouvees, oeuvre) : undefined);

  // Bien en vue tant que les affiches sont coupées ; rangé avec les filtres ensuite.
  const interrupteur = (
    <Bascule
      nom="Afficher les affiches"
      aide="Les titres sont envoyés à des bibliothèques publiques pour trouver leur image. Rien d'autre."
      actif={actives}
      basculer={activerLesAffiches}
    />
  );

  return (
    <div className="g panel" style={teinte("#8a6d4b", { marginTop: 12 })}>
      <h3>
        {tr("Terminés")} · {retenues.length < liste.length && retenues.length + "/"}
        {liste.length}
      </h3>
      <Segment
        options={[
          ["liste", "Liste"],
          ["grille", "Grille"],
        ]}
        valeur={vue.grille ? "grille" : "liste"}
        choisir={v => changer({ grille: v == "grille" })}
      />
      {!actives && interrupteur}
      {actives && etat && <small role="status">{tr(ETATS[etat])}</small>}
      <div className="recherche" style={{ marginTop: 10 }}>
        <Saisie
          valeur={cherche}
          saisir={setCherche}
          placeholder={tr("Chercher un titre")}
          aria-label={tr("Chercher un titre")}
        />
        <Bouton actif={reglages} onClick={() => setReglages(!reglages)}>
          {tr("Filtrer")}
        </Bouton>
      </div>
      {reglages && (
        <div className="filtres">
          <span className="lab">{tr("Note")}</span>
          <Choix
            options={NOTES.map(([cle, nom]) => [cle, tr(nom)] as const)}
            valeur={vue.note}
            choisir={note => changer({ note })}
          />
          <span className="lab">{tr("Trier par")}</span>
          <Choix
            options={TRIS.map(([cle, nom]) => [cle, tr(nom)] as const)}
            valeur={vue.tri}
            choisir={tri => changer({ tri })}
          />
          {vue.grille && (
            <>
              <span className="lab">{tr("Affiches par ligne")}</span>
              <Curseur
                min={2}
                max={6}
                valeur={vue.colonnes}
                nom={tr("Affiches par ligne")}
                bouger={colonnes => changer({ colonnes })}
              />
            </>
          )}
          {actives && interrupteur}
        </div>
      )}
      {!retenues.length && <p>{tr("Rien avec ces filtres.")}</p>}
      {vue.grille ? (
        <div className="grille" style={{ "--colonnes": vue.colonnes } as CSSProperties}>
          {montrees.map(({ oeuvre, place }) => (
            <button key={place} type="button" onClick={() => ouvrir(place)}>
              <Affiche image={image(oeuvre)} titre={oeuvre.title} />
              <b>{oeuvre.title}</b>
              <small>{legende(oeuvre)}</small>
            </button>
          ))}
        </div>
      ) : (
        montrees.map(({ oeuvre, place }) => (
          <button key={place} type="button" className="vu" onClick={() => ouvrir(place)}>
            {image(oeuvre) && <Affiche image={image(oeuvre)} titre={oeuvre.title} />}
            <span>{oeuvre.title}</span>
            <small>{legende(oeuvre)}</small>
          </button>
        ))
      )}
      {actives && (
        <p>
          <small>
            {tr(
              "Images : TMDB, TVmaze, Open Library et Wikipédia. Cette app utilise TMDB sans être approuvée par TMDB.",
            )}
          </small>
        </p>
      )}
      {retenues.length > combien && (
        <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={() => setCombien(combien + PAR_PAGE)}>
          {frEn(`Voir la suite (${retenues.length - combien})`, `Show more (${retenues.length - combien})`)}
        </Bouton>
      )}
    </div>
  );
}

/** L'affiche, ou le titre à sa place quand il n'y en a pas ou qu'on est hors ligne. */
function Affiche({ image, titre }: { image?: string; titre: string }) {
  const [ratee, setRatee] = useState<string>();
  return image && image != ratee ? (
    <img className="affiche" src={image} alt="" loading="lazy" onError={() => setRatee(image)} />
  ) : (
    <span className="affiche" aria-hidden="true">
      {titre}
    </span>
  );
}
