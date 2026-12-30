import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { Saisie } from "../composants/Saisie";
import { activerLesAffiches, afficheDe, chercherLesAffiches, detailsDe, useAffiches } from "../outils/affiches";
import type { Oeuvre } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { retenir, seRappeler } from "../outils/memoire";
import { simplifier } from "../outils/recit";
import { Bascule, Segment } from "./reglages/Menu";

/* Ce qui est lu ou vu, ou ce qu'on veut lire ou voir, en liste ou en grille d'affiches,
   avec de quoi filtrer et trier. */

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
  cherche: "Je cherche les affiches et les genres…",
  pause: "Une bibliothèque demande une petite pause. Je réessaie tout seul.",
  horsLigne: "Pas de réseau : les affiches viendront plus tard.",
};

const QUI: Record<string, string> = { Film: "Réalisateur", Série: "Créateur", Livre: "Auteur" };

/** Les valeurs présentes, chacune avec son nombre d'œuvres. */
function compter(valeurs: string[]) {
  const nombres = new Map<string, number>();
  for (const v of valeurs) nombres.set(v, (nombres.get(v) ?? 0) + 1);
  return [...nombres];
}

export function Finies({
  titre,
  type,
  aVoir,
  liste,
  ouvrir,
}: {
  titre: string;
  type: string;
  /** Pas encore vues : ni note, ni tri par note. */
  aVoir: boolean;
  liste: Rangee[];
  ouvrir: (place: number) => void;
}) {
  const [vue, changer] = useVue(),
    [cherche, setCherche] = useState(""),
    [combien, setCombien] = useState(PAR_PAGE),
    [reglages, setReglages] = useState(false),
    [genre, setGenre] = useState(""),
    [par, setPar] = useState(""),
    { actives, trouvees, details, etat } = useAffiches(),
    connus = useMemo(() => {
      const tous = liste.map(({ oeuvre }) => detailsDe(details, oeuvre));
      return {
        genres: compter(tous.flatMap(d => d?.genres ?? [])).sort((a, b) => b[1] - a[1]),
        // Seulement ceux du genre choisi : aucun choix ne mène à une liste vide.
        noms: compter(tous.flatMap(d => (!genre || d?.genres.includes(genre) ? (d?.par ?? []) : []))).sort((a, b) =>
          comparer(a[0], b[0]),
        ),
      };
    }, [liste, details, genre]),
    voulu = simplifier(cherche).trim(),
    tris = TRIS.filter(([cle]) => !aVoir || cle != "note"),
    bonneNote = (!aVoir && NOTES.find(([cle]) => cle == vue.note)?.[2]) || NOTES[0][2],
    ordre = (tris.find(([cle]) => cle == vue.tri) ?? TRIS[0])[2],
    enPlace = [!aVoir && vue.note, genre, par].filter(Boolean).length,
    retenues = liste
      .filter(({ oeuvre }) => {
        const d = detailsDe(details, oeuvre);
        return (
          bonneNote(oeuvre.note) &&
          (!genre || d?.genres.includes(genre)) &&
          (!par || d?.par.includes(par)) &&
          (!voulu || [oeuvre.title, ...(d?.par ?? [])].some(texte => simplifier(texte).includes(voulu)))
        );
      })
      .sort((a, b) => ordre(a.oeuvre, b.oeuvre)),
    montrees = retenues.slice(0, combien),
    aLEcran = montrees.map(r => r.place).join();
  // Ce qui est à l'écran d'abord, puis tout le reste : les filtres en ont besoin.
  useEffect(
    () => void chercherLesAffiches([...montrees, ...liste].map(r => r.oeuvre)),
    [aLEcran, liste.length, actives],
  );

  const legende = ({ an, note, status }: Oeuvre) =>
    [an, note && "★ " + note.toLocaleString(langue()), status == "Arrêté" && tr("Arrêté")].filter(Boolean).join(" · ");
  const image = (oeuvre: Oeuvre) => oeuvre.img ?? (actives ? afficheDe(trouvees, oeuvre) : undefined);

  // Bien en vue tant que les affiches sont coupées ; rangé avec les filtres ensuite.
  const interrupteur = (
    <Bascule
      nom="Afficher les affiches"
      aide="Et de quoi filtrer par genre ou par nom. Les titres sont envoyés à des bibliothèques publiques, rien d'autre."
      actif={actives}
      basculer={activerLesAffiches}
    />
  );

  return (
    <div className="g panel" style={teinte("#8a6d4b", { marginTop: 12 })}>
      <h3>
        {tr(titre)} · {retenues.length < liste.length && retenues.length + "/"}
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
          {enPlace > 0 && " · " + enPlace}
        </Bouton>
      </div>
      {reglages && (
        <div className="filtres">
          {!aVoir && (
            <>
              <span className="lab">{tr("Note")}</span>
              <Choix
                options={NOTES.map(([cle, nom]) => [cle, tr(nom)] as const)}
                valeur={vue.note}
                choisir={note => changer({ note })}
              />
            </>
          )}
          {connus.genres.length > 0 && (
            <>
              <span className="lab">{tr("Genre")}</span>
              <Choix
                options={[
                  ["", tr("Tous")] as const,
                  ...connus.genres.map(([nom, n]) => [nom, tr(nom) + " " + n] as const),
                ]}
                valeur={genre}
                choisir={g => {
                  setGenre(g);
                  setPar("");
                }}
              />
            </>
          )}
          {connus.noms.length > 0 && (
            <>
              <span className="lab">{tr(QUI[type])}</span>
              <select className="chip" aria-label={tr(QUI[type])} value={par} onChange={e => setPar(e.target.value)}>
                <option value="">{tr("Tous")}</option>
                {connus.noms.map(([nom, n]) => (
                  <option key={nom} value={nom}>
                    {nom} ({n})
                  </option>
                ))}
              </select>
            </>
          )}
          <span className="lab">{tr("Trier par")}</span>
          <Choix
            options={tris.map(([cle, nom]) => [cle, tr(nom)] as const)}
            valeur={tris.some(([cle]) => cle == vue.tri) ? vue.tri : ""}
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
        <small className="credits">
          {tr("Images : TMDB, TVmaze, Open Library et Wikipédia. Cette app utilise TMDB sans être approuvée par TMDB.")}
        </small>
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
