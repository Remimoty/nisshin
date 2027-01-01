import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { Dessin } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { activerLesAffiches, afficheDe, chercherLesAffiches, connue, detailsDe, useAffiches } from "../outils/affiches";
import { dateEnBref, dateEnNombre, FAITE, nue } from "../outils/bibliotheque";
import { BarreDeChoix } from "../composants/BarreDeChoix";
import { aFaire } from "./Fiches";
import type { Oeuvre } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { retenir, seRappeler } from "../outils/memoire";
import { simplifier } from "../outils/recit";
import { Piece, useUnivers } from "../univers";
import { Etagere, type Gestes, type Rangee } from "./Etagere";
import { combienDePersonnes, ParAnnee, ParPersonne, regrouper } from "./ParPersonne";
import { Bascule } from "./reglages/Menu";

/* Ce qui est lu ou vu, ou ce qu'on veut lire ou voir, avec de quoi filtrer et trier. */

const NOTES: [string, string, (note?: number) => boolean][] = [
  ["", "Toutes", () => true],
  ["5", "★ 5", n => n == 5],
  ["4", "★ 4 et plus", n => !!n && n >= 4],
  ["3", "★ 3 et plus", n => !!n && n >= 3],
  ["moins", "Moins de 3", n => !!n && n < 3],
  ["sans", "Sans note", n => !n],
];
const comparer = (a: string, b: string) => a.localeCompare(b, langue());

interface Tri {
  cle: string;
  nom: string;
  /** Le nom de chaque sens ; le premier est celui de départ. */
  sens: [string, string];
  /** Ce qu'on compare, du plus grand au plus petit au départ. Ce qui n'a pas de valeur va toujours à la fin. */
  valeur?: (oeuvre: Oeuvre, an?: string) => number | undefined;
}
/** Le tri qui regroupe ; celui de départ pour les albums, seul de ces rayons où l'on cherche d'abord qui. */
const QUI_LA_FAIT = "qui",
  SE_REGROUPENT = ["Album", "Film", "Livre"];
const DECROISSANT: [string, string] = ["Décroissant", "Croissant"],
  TRIS: Tri[] = [
    // Son nom change avec le rayon : artiste, réalisateur, auteur.
    { cle: QUI_LA_FAIT, nom: "", sens: ["De A à Z", "De Z à A"] },
    { cle: "", nom: "Ajout", sens: ["Récent d'abord", "Ancien d'abord"] },
    { cle: "note", nom: "Note", sens: DECROISSANT, valeur: o => o.note },
    { cle: "an", nom: "Année", sens: DECROISSANT, valeur: (_, an) => +(an || 0) || undefined },
    { cle: "vu", nom: "Date", sens: ["Récent d'abord", "Ancien d'abord"], valeur: dateEnNombre },
    { cle: "titre", nom: "Titre", sens: ["De A à Z", "De Z à A"] },
  ];

/** Façon de voir la bibliothèque ; propre à ce téléphone, donc rangée hors du journal. */
interface Vue {
  grille: boolean;
  colonnes: number;
  note: string;
  tri: string;
  /** L'autre sens du tri choisi. */
  inverse: boolean;
  /** Le tri propre à un rayon ; sans lui, celui d'avant, commun à tous. */
  tris?: Record<string, { tri: string; inverse: boolean }>;
}
const DEPART: Vue = { grille: false, colonnes: 3, note: "", tri: "", inverse: false };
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

/** Le nom de la date, selon le rayon. */
const QUAND: Record<string, string> = {
  ...{ Film: "Date de visionnage", Série: "Date de visionnage", Animé: "Date de visionnage" },
  ...{ Livre: "Date de lecture", Jeu: "Date de jeu", Album: "Date d'écoute" },
};
const PAR_PAGE = 48;
/** Au-dessous, la recherche est trop courte pour bloquer les filtres. */
const PEU = 5;
/** Noms proposés d'un coup : au-delà, on les cherche. */
const NOMS = 8;
const QUI: Record<string, [string, string]> = {
  Film: ["Réalisateur", "Chercher un réalisateur"],
  Série: ["Créateur", "Chercher un créateur"],
  Animé: ["Créateur", "Chercher un créateur"],
  Jeu: ["Studio", "Chercher un studio"],
  Livre: ["Auteur", "Chercher un auteur"],
  Album: ["Artiste", "Chercher un artiste"],
};

/** Les valeurs présentes, chacune avec son nombre d'œuvres, la plus fréquente d'abord. */
function compter(valeurs: string[]) {
  const nombres = new Map<string, number>();
  for (const v of valeurs) nombres.set(v, (nombres.get(v) ?? 0) + 1);
  return [...nombres].sort((a, b) => b[1] - a[1] || comparer(a[0], b[0]));
}

export function Finies({
  titre,
  type,
  aVoir,
  liste,
  autres,
  choisis,
  setChoisis,
  jeter,
  deplacer,
  ouvrir,
  tenir,
  entete,
}: Gestes & {
  /** La musique a le sien, avec la loupe et ses vues. */
  entete?: (combien: ReactNode, outils: ReactNode) => ReactNode;
  /** Les places choisies ; rien : on ne choisit pas. */
  choisis?: Set<number>;
  setChoisis: (choisis: Set<number> | undefined) => void;
  jeter: (places: number[]) => void;
  /** Passe de « vus » à « à voir », ou l'inverse. */
  deplacer: (places: number[]) => void;
  titre: string;
  type: string;
  /** Pas encore vues : ni note, ni tri par note. */
  aVoir: boolean;
  liste: Rangee[];
  /** Les autres œuvres du même rayon : leurs affiches se cherchent ensuite. */
  autres: Oeuvre[];
}) {
  const [vue, changer] = useVue(),
    duRayon = vue.tris?.[type] ?? (type == "Album" ? { tri: QUI_LA_FAIT, inverse: false } : vue),
    { inverse } = duRayon,
    trier = (tri: string, inverse: boolean) => changer({ tris: { ...vue.tris, [type]: { tri, inverse } } }),
    univers = useUnivers(),
    basculer = (places: number[]) => {
      const suite = new Set(choisis),
        tous = places.every(p => suite.has(p));
      for (const p of places)
        if (tous) suite.delete(p);
        else suite.add(p);
      setChoisis(suite);
    },
    gestes: Gestes = choisis ? { ouvrir: p => basculer([p]), tenir: p => basculer([p]) } : { ouvrir, tenir },
    [combien, setCombien] = useState(PAR_PAGE),
    [reglages, setReglages] = useState(false),
    [genre, setGenre] = useState(""),
    [par, setPar] = useState(""),
    [nomCherche, setNomCherche] = useState(""),
    { actives, details, trouvees, etat } = useAffiches(),
    aTrouver = actives ? liste.filter(({ oeuvre }) => !connue(details, oeuvre)).length : 0,
    /** Le gros du travail est en cours : les genres et les noms attendent d'être tous là, sans quoi leur liste scintille. */
    enTravaux = aTrouver > PEU && etat != "horsLigne";
  const connus = useMemo(() => {
    if (enTravaux) return { genres: [], noms: [] };
    const tous = liste.map(({ oeuvre }) => detailsDe(details, oeuvre));
    return {
      genres: compter(tous.flatMap(d => d?.genres ?? [])),
      // Seulement ceux du genre choisi : aucun choix ne mène à une liste vide.
      noms: compter(tous.flatMap(d => (!genre || d?.genres.includes(genre) ? (d?.par ?? []) : []))),
    };
  }, [liste, details, genre, enTravaux]);
  const tris = TRIS.filter(
      ({ cle }) => (!aVoir || (cle != "note" && cle != "vu")) && (cle != QUI_LA_FAIT || SE_REGROUPENT.includes(type)),
    ),
    tri = tris.find(({ cle }) => cle == duRayon.tri) ?? tris.find(({ cle }) => !cle)!,
    bonneNote = (!aVoir && NOTES.find(([cle]) => cle == vue.note)?.[2]) || NOTES[0][2],
    enPlace = [!aVoir && vue.note, genre, par].filter(Boolean).length,
    signe = inverse ? -1 : 1,
    anDe = (oeuvre: Oeuvre) => oeuvre.an ?? detailsDe(details, oeuvre)?.an,
    ranger = (a: Oeuvre, b: Oeuvre) => {
      if (tri.cle == "titre") return signe * comparer(a.title, b.title);
      const [x, y] = [a, b].map(o => tri.valeur!(o, anDe(o)));
      if (x == null || y == null) return +(x == null) - +(y == null) || comparer(a.title, b.title);
      return signe * (y - x) || comparer(a.title, b.title);
    },
    retenues = liste.filter(({ oeuvre }) => {
      const d = detailsDe(details, oeuvre);
      return bonneNote(oeuvre.note) && (!genre || d?.genres.includes(genre)) && (!par || d?.par.includes(par));
    });
  if (tri.valeur || tri.cle == "titre") retenues.sort((a, b) => ranger(a.oeuvre, b.oeuvre));
  else if (!tri.cle && inverse) retenues.reverse();
  // Trop de noms manquent encore : les artistes attendent d'être là, sans quoi les lignes sauteraient une à une.
  const sansNom = liste.filter(({ oeuvre }) => !detailsDe(details, oeuvre)?.par[0]).length,
    personnes =
      tri.cle == QUI_LA_FAIT && !(enTravaux && sansNom > PEU) ? regrouper(retenues, details, inverse) : undefined,
    personnesMontrees = personnes?.slice(0, combien),
    reste = (personnes ?? retenues).length - combien,
    parAnnee = tri.cle == "an",
    montrees = personnesMontrees?.flatMap(p => p.rangees) ?? retenues.slice(0, combien),
    aLEcran = montrees.map(r => r.place).join();
  // Ce qui est à l'écran d'abord, puis tout le reste : les filtres en ont besoin.
  useEffect(
    () => void chercherLesAffiches([...[...montrees, ...liste].map(r => r.oeuvre), ...autres]),
    [aLEcran, liste.length + autres.length, actives],
  );
  const voulu = simplifier(nomCherche).trim(),
    // Le nom choisi reste toujours en tête, même quand on en cherche un autre.
    noms = [
      ...connus.noms.filter(([nom]) => nom == par),
      ...connus.noms.filter(([nom]) => nom != par && simplifier(nom).includes(voulu)),
    ],
    [qui, chercherQui] = QUI[type];

  const outils = (
    <>
      <Dessin
        nom={tr(vue.grille ? "Voir en liste" : "Voir en grille")}
        picto={vue.grille ? "rangs" : "grille"}
        onClick={() => changer({ grille: !vue.grille })}
      />
      <Dessin nom={tr("Filtrer et trier")} picto="filtres" actif={reglages} onClick={() => setReglages(!reglages)}>
        {enPlace > 0 && <i>{enPlace}</i>}
      </Dessin>
    </>
  );
  return (
    <div className="g panel" style={teinte("#8a6d4b", { marginTop: 12 })}>
      {entete ? (
        entete(
          retenues.length < liste.length ? retenues.length + "/" + liste.length : liste.length,
          <>
            <Dessin
              nom={tr("En choisir plusieurs")}
              picto="choisir"
              actif={!!choisis}
              onClick={() => setChoisis(choisis ? undefined : new Set())}
            />
            {outils}
          </>,
        )
      ) : (
        <div className="entete-de-liste">
          <h3>
            {tr(titre)} · {retenues.length < liste.length && retenues.length + "/"}
            {liste.length}
            {personnes && " · " + combienDePersonnes(type, personnes.filter(p => p.nom).length)}
          </h3>
          {outils}
        </div>
      )}
      {enTravaux && <Travaux fait={liste.length - aTrouver} total={liste.length} pause={etat == "pause"} />}
      {actives && etat == "horsLigne" && (
        <small role="status">{tr("Pas de réseau : les affiches viendront plus tard.")}</small>
      )}
      {reglages && (
        <div className="filtres">
          <span className="lab">{tr("Trier par")}</span>
          <div className="tri">
            <Choix
              options={tris.map(
                ({ cle, nom }) => [cle, tr(cle == "vu" ? QUAND[type] : cle == QUI_LA_FAIT ? qui : nom)] as const,
              )}
              valeur={tri.cle}
              choisir={tri => trier(tri, false)}
            />
            <Dessin
              nom={tr(tri.sens[+inverse])}
              // « De A à Z » part du plus petit ; les autres tris, du plus grand.
              picto={inverse == (tri.sens[0] == "De A à Z") ? "descend" : "monte"}
              onClick={() => trier(tri.cle, !inverse)}
            />
          </div>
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
          {enTravaux && <p>{tr("Les genres et les noms arrivent dès que ta bibliothèque est rangée.")}</p>}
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
              <span className="lab">{tr(qui)}</span>
              {connus.noms.length > NOMS && (
                <div className="recherche">
                  <Saisie
                    valeur={nomCherche}
                    saisir={setNomCherche}
                    placeholder={tr(chercherQui)}
                    aria-label={tr(chercherQui)}
                  />
                </div>
              )}
              <Choix
                options={[
                  ["", tr("Tous")] as const,
                  ...noms.slice(0, NOMS).map(([nom, n]) => [nom, nom + " " + n] as const),
                ]}
                valeur={par}
                choisir={setPar}
              />
            </>
          )}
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
          <Bascule
            nom="Afficher les affiches"
            aide={
              actives
                ? undefined
                : "Et de quoi filtrer par genre ou par nom. Les titres sont envoyés à des bibliothèques publiques, rien d'autre."
            }
            actif={actives}
            basculer={activerLesAffiches}
          />
        </div>
      )}
      {!retenues.length && <p>{tr("Rien avec ces filtres.")}</p>}
      {personnesMontrees ? (
        <ParPersonne
          personnes={personnesMontrees}
          type={type}
          colonnes={vue.grille ? vue.colonnes : undefined}
          choisis={choisis}
          choisir={basculer}
          {...gestes}
        />
      ) : parAnnee && (vue.grille || !univers || choisis) ? (
        <ParAnnee
          rangees={montrees}
          toutes={retenues}
          anDe={({ oeuvre }) => anDe(oeuvre)}
          type={type}
          colonnes={vue.grille ? vue.colonnes : undefined}
          choisis={choisis}
          {...gestes}
        />
      ) : vue.grille || choisis ? (
        <Etagere rangees={montrees} colonnes={vue.grille ? vue.colonnes : undefined} choisis={choisis} {...gestes} />
      ) : (
        <Piece
          nom="Etagere"
          oeuvres={montrees.map(({ oeuvre, place }) => {
            const d = detailsDe(details, oeuvre);
            return {
              ...{ place, titre: oeuvre.title, type: oeuvre.type, note: oeuvre.note, quand: dateEnBref(oeuvre) ?? "" },
              ...{ par: d?.par[0] ?? oeuvre.an ?? d?.an ?? "", enCours: oeuvre.status == "En cours" },
              image: oeuvre.img ?? (actives ? afficheDe(trouvees, oeuvre) : undefined),
              ouvrir: () => gestes.ouvrir(place),
              tenir: () => gestes.tenir(place),
            };
          })}
          sinon={<Etagere rangees={montrees} {...gestes} />}
        />
      )}
      {actives && (
        <small className="credits">
          {tr(
            "Images : TMDB, TVmaze, Open Library, MusicBrainz et Wikipédia. Cette app utilise TMDB sans être approuvée par TMDB.",
          )}
        </small>
      )}
      {reste > 0 && (
        <Bouton classe="btn wide" style={{ marginTop: 12 }} onClick={() => setCombien(combien + PAR_PAGE)}>
          {frEn(`Voir la suite (${reste})`, `Show more (${reste})`)}
        </Bouton>
      )}
      {choisis && (
        <ChoixDeTitres
          choisis={choisis}
          lib={liste}
          tous={retenues.map(r => r.place)}
          setChoisis={setChoisis}
          ailleurs={tr(aVoir ? FAITE[type] : aFaire(type))}
          jeter={jeter}
          deplacer={deplacer}
        />
      )}
    </div>
  );
}

/** Ce qu'on fait de ceux qu'on a choisis. Une note ou une date ne part jamais sans qu'on l'ait dit. */
function ChoixDeTitres({
  choisis,
  lib,
  tous,
  setChoisis,
  ailleurs,
  jeter,
  deplacer,
}: {
  choisis: Set<number>;
  lib: Rangee[];
  tous: number[];
  setChoisis: (choisis: Set<number> | undefined) => void;
  ailleurs: string;
  jeter: (places: number[]) => void;
  deplacer: (places: number[]) => void;
}) {
  const [demande, setDemande] = useState(false),
    places = [...choisis],
    n = places.length,
    ecrites = lib.filter(r => choisis.has(r.place) && !nue(r.oeuvre)).map(r => r.place),
    vides = places.filter(p => !ecrites.includes(p));
  if (demande && n)
    return (
      <BarreDeChoix>
        <b>{frEn(`Supprimer ${n} titre${n > 1 ? "s" : ""} ?`, `Delete ${n} title${n > 1 ? "s" : ""}?`)}</b>
        <p>
          {frEn(
            ecrites.length > 1
              ? `${ecrites.length} portent une note, une date ou un avis, qui partiront avec eux.`
              : "Un titre porte une note, une date ou un avis, qui partira avec lui.",
            ecrites.length > 1
              ? `${ecrites.length} have a rating, a date or a comment, which will go with them.`
              : "One title has a rating, a date or a comment, which will go with it.",
          )}
        </p>
        <div>
          {vides.length > 0 && (
            <Bouton onClick={() => jeter(vides)}>
              {frEn(`Garder ceux-là, supprimer ${vides.length}`, `Keep those, delete ${vides.length}`)}
            </Bouton>
          )}
        </div>
        <div>
          <Bouton onClick={() => setDemande(false)}>{tr("Retour")}</Bouton>
          <Bouton classe="btn danger" onClick={() => jeter(places)}>
            {tr("Tout supprimer")}
          </Bouton>
        </div>
      </BarreDeChoix>
    );
  return (
    <BarreDeChoix>
      <div>
        <Bouton onClick={() => setChoisis(new Set(n == tous.length ? [] : tous))}>
          {tr(n == tous.length ? "Ne rien choisir" : "Tout choisir")}
        </Bouton>
        <Bouton disabled={!n} onClick={() => deplacer(places)}>
          {ailleurs}
        </Bouton>
      </div>
      <div>
        <Bouton onClick={() => setChoisis(undefined)}>{tr("Annuler")}</Bouton>
        <Bouton classe="btn danger" disabled={!n} onClick={() => (ecrites.length ? setDemande(true) : jeter(places))}>
          {tr("Supprimer") + (n ? " " + n : "")}
        </Bouton>
      </div>
    </BarreDeChoix>
  );
}

/** L'avancée de la recherche des affiches et des genres. */
const Travaux = ({ fait, total, pause }: { fait: number; total: number; pause: boolean }) => (
  <div className="travaux" role="status">
    <b>{tr("Travail en cours")}</b>
    <span>
      {fait} / {total}
    </span>
    <progress value={fait} max={total} aria-label={tr("Travail en cours")} />
    <small>
      {tr(
        pause
          ? "Une bibliothèque demande une petite pause. Je réessaie tout seul."
          : "Je range ta bibliothèque : affiches, genres et noms. Tu peux continuer pendant ce temps.",
      )}
    </small>
  </div>
);
