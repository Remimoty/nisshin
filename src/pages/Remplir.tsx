import { useState, type ChangeEvent } from "react";
import { Bouton, LienExterne, Message } from "../composants/Base";
import { ALBUMS } from "../donnees/albums";
import { ANIMES } from "../donnees/animes";
import { FILMS } from "../donnees/films";
import { JEUX } from "../donnees/jeux";
import { LIVRES } from "../donnees/livres";
import { SERIES } from "../donnees/series";
import { detailsDe, useAffiches } from "../outils/affiches";
import { lireCsv } from "../outils/csv";
import { donnerUnFichier } from "../outils/fichiers";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { anglais, frEn, tr } from "../outils/langue";
import { nomAnglaisDuPlan } from "../outils/mur";
import { sortirDuZip } from "../outils/zip";

/* Remplir la bibliothèque d'un coup : cocher les plus connus, ou importer ce qu'une autre appli sait déjà. */

interface ACocherUnTitre {
  titre: string;
  /** Autre nom sous lequel l'œuvre est peut-être déjà là. */
  autre?: string;
  an?: string;
  /** Qui l'a fait, à montrer avec le titre. */
  par?: string;
}
export const A_COCHER: Record<string, ACocherUnTitre[]> = {
  Film: FILMS.map(film => ({ titre: film.titre, autre: film.anglais, an: film.an })),
  Série: [...SERIES.keys()].map(titre => ({ titre })),
  Animé: [...ANIMES.keys()].map(titre => ({ titre })),
  Jeu: JEUX.map(({ titre, an }) => ({ titre, an })),
  Livre: LIVRES.map(({ titre, anglais }) => ({ titre, autre: anglais })),
  Album: ALBUMS.map(({ titre, artiste, an }) => ({ titre, an, par: artiste })),
};

const nomDe = (c: ACocherUnTitre) => (anglais() && c.autre) || c.titre;

/** La question posée, selon le rayon. */
export const LESQUELS: Record<string, string> = {
  Film: "Tu as vu lesquels ?",
  Série: "Tu as vu lesquelles ?",
  Animé: "Tu as vu lesquels ?",
  Jeu: "Tu as joué auxquels ?",
  Livre: "Tu as lu lesquels ?",
  Album: "Tu as écouté lesquels ?",
};

const CONSIGNES: Record<string, string> = {
  Livre: "parmi les plus connus, touche ceux que tu as lus",
  Album: "parmi les plus connus, touche ceux que tu as écoutés",
  Jeu: "parmi les plus connus, touche ceux auxquels tu as joué",
};

/** Les livres, les films, les séries ou les albums les plus connus, à cocher d'un toucher. */
export function ACocher({ type }: { type: string }) {
  const { lib = [] } = useJournal(),
    connus = A_COCHER[type],
    memeOeuvre = (o: Oeuvre, c: ACocherUnTitre) =>
      o.type == type && [c.titre, c.autre].includes(o.title) && (!o.an || !c.an || Math.abs(+o.an - +c.an) < 2),
    vue = (c: ACocherUnTitre) => lib.some(o => o.status != A_VOIR && memeOeuvre(o, c)),
    n = connus.filter(vue).length;
  const basculer = (c: ACocherUnTitre) =>
    modifier(j => {
      const liste = (j.lib ??= []),
        place = liste.findIndex(o => memeOeuvre(o, c));
      if (place < 0)
        liste.push({
          type,
          title: nomDe(c),
          status: "Terminé",
          log: {},
          ...(c.an && { an: c.an }),
          ...(c.par && { par: c.par }),
        });
      else if (liste[place].status == A_VOIR) liste[place].status = "Terminé";
      // Une œuvre suivie jour par jour, notée ou illustrée ne s'efface pas d'un simple toucher.
      else if (!Object.keys(liste[place].log).length && !liste[place].img && !liste[place].note) liste.splice(place, 1);
    });
  return (
    <>
      <h3>{tr(LESQUELS[type])}</h3>
      <small>
        {n}/{connus.length} · {tr(CONSIGNES[type] ?? "parmi les plus connus, touche ceux que tu as vus")}
      </small>
      <div className="chips" style={{ marginTop: 12 }}>
        {connus.map(c => (
          <Bouton key={c.titre} classe="chip" actif={vue(c)} onClick={() => basculer(c)}>
            {nomDe(c)}
            {c.par && <small> · {c.par}</small>}
          </Bouton>
        ))}
      </div>
    </>
  );
}

/** Les trois points de Letterboxd, pour reconnaître son import d'un coup d'œil. */
export const PointsDeLetterboxd = () => (
  <svg viewBox="0 0 36 24" aria-hidden="true">
    <circle cx="9" cy="12" r="7" fill="#ff8000" />
    <circle cx="27" cy="12" r="7" fill="#40bcf4" />
    <circle cx="18" cy="12" r="7" fill="#00e054" />
  </svg>
);

/** Où trouver l'export de chaque appli, et ce qu'il faut toucher. */
export const EXPORTS: Record<string, { nom: string; appli: string; page?: string; etapes: string }> = {
  Film: {
    nom: "Letterboxd",
    appli: "https://letterboxd.com/",
    page: "https://letterboxd.com/settings/data/",
    etapes:
      "Ouvre la page d'export, connecte-toi, puis touche « Export your data ». Reviens ici avec le fichier ZIP téléchargé, sans l'ouvrir.",
  },
  Livre: {
    nom: "Lexu",
    appli: "https://lexu.fr/app/",
    etapes: "Dans Lexu, exporte ta bibliothèque en CSV, puis reviens ici avec le fichier.",
  },
};

/** Les films vus, leurs notes et ceux à voir, ou les livres lus. Le ZIP de Letterboxd se lit tel quel. */
async function lireLExport(fichier: File) {
  const zip = /\.zip$/i.test(fichier.name) || (await fichier.slice(0, 2).text()) == "PK",
    texte = zip ? await sortirDuZip(fichier, "watched.csv") : await fichier.text(),
    notes = zip ? await sortirDuZip(fichier, "ratings.csv") : null,
    envies = zip ? await sortirDuZip(fichier, "watchlist.csv") : null;
  if (!texte) return null;
  const lire = (csv: string) => {
    const [entete, ...lignes] = lireCsv(csv),
      colonne = (noms: RegExp) => entete.findIndex(titre => noms.test(titre.trim())),
      [titre, an, note] = [/^(name|title|titre)$/i, /^(year|année|annee)$/i, /^(rating|note)$/i].map(colonne);
    if (titre < 0) return null;
    return lignes
      .map(l => ({ title: (l[titre] ?? "").trim(), an: l[an]?.trim() || undefined, note: +l[note] || undefined }))
      .filter(o => o.title);
  };
  const oeuvres = lire(texte);
  if (notes) {
    const parFilm = new Map(lire(notes)?.map(o => [o.title + "|" + o.an, o.note]));
    oeuvres?.forEach(o => (o.note = parFilm.get(o.title + "|" + o.an)));
  }
  return oeuvres && { vues: oeuvres, envies: (envies && lire(envies)) || [] };
}

/** Letterboxd ne connaît que le nom d'origine ; nos listes, elles, sont en français. */
const nomDOrigine = ({ type, title }: Oeuvre) =>
  (type == "Film" && (FILMS.find(f => f.titre == title)?.anglais ?? nomAnglaisDuPlan(title))) || title;

/** Les films au format que Letterboxd sait relire (letterboxd.com/about/importing-data). */
function pourLetterboxd(films: Oeuvre[], details: Parameters<typeof detailsDe>[0]) {
  const champ = (texte: string) => (/[",\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte);
  return [
    // Le numéro TMDB, quand on l'a, évite toute confusion entre deux films du même nom.
    "tmdbID,Title,Year,Rating",
    ...films.map(o =>
      [o.ref ?? "", nomDOrigine(o), o.an ?? detailsDe(details, o)?.an ?? "", String(o.note ?? "")].map(champ).join(),
    ),
  ].join("\n");
}

/** Repartir vers Letterboxd avec ce qui a été ajouté ou noté ici. */
function Exporter() {
  const { lib = [] } = useJournal(),
    { details } = useAffiches(),
    films = lib.filter(o => o.type == "Film"),
    donner = (nom: string, liste: Oeuvre[]) =>
      // Feuille de partage refermée sans choisir : rien à dire.
      void donnerUnFichier(nom, pourLetterboxd(liste, details), "text/csv").catch(() => {}),
    vus = films.filter(o => o.status != A_VOIR),
    envies = films.filter(o => o.status == A_VOIR);
  return (
    <>
      <h3 style={{ marginTop: 22 }}>{tr("Renvoyer vers Letterboxd")}</h3>
      <p>
        {tr(
          "Deux fichiers : tes films vus avec leurs notes, et ceux à voir. Donne-les ensuite à Letterboxd sur sa page d'import, et vérifie sa liste avant de valider.",
        )}
      </p>
      <div className="chips">
        <Bouton onClick={() => donner("letterboxd-vus.csv", vus)}>
          {tr("Vus")} · {vus.length}
        </Bouton>
        <Bouton onClick={() => donner("letterboxd-a-voir.csv", envies)}>
          {tr("À voir")} · {envies.length}
        </Bouton>
        <LienExterne className="btn" vers="https://letterboxd.com/import/">
          {tr("Page d'import")}
        </LienExterne>
      </div>
    </>
  );
}

export function Importer({ type }: { type: string }) {
  const [message, setMessage] = useState(""),
    { nom, appli, page, etapes } = EXPORTS[type];
  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    const lues = await lireLExport(fichier).catch(() => null);
    // Le même fichier doit pouvoir être choisi deux fois de suite.
    champ.value = "";
    if (!lues) return setMessage(tr("Je ne trouve pas de liste de titres dans ce fichier."));
    let ajoutes = 0,
      enviesAjoutees = 0;
    modifier(j => {
      const lib = (j.lib ??= []),
        connus = new Map(
          // Un film coché sous son nom français est le même que celui de l'export, sous son nom d'origine.
          lib.filter(o => o.type == type).flatMap(o => [o.title, nomDOrigine(o)].map(t => [t + "|" + (o.an ?? ""), o])),
        );
      for (const { title, an, note } of lues.vues) {
        // Déjà là, peut-être ajouté à la main sans son année : on complète.
        const connu = connus.get(title + "|" + (an ?? "")) ?? connus.get(title + "|");
        if (connu) {
          Object.assign(connu, an && { an }, note && { note }, connu.status == A_VOIR && { status: "Terminé" });
          continue;
        }
        const nouveau: Oeuvre = { type, title, status: "Terminé", log: {}, ...(an && { an }), ...(note && { note }) };
        connus.set(title + "|" + (an ?? ""), nouveau);
        lib.push(nouveau);
        ajoutes++;
      }
      for (const { title, an } of lues.envies) {
        if (connus.has(title + "|" + (an ?? "")) || connus.has(title + "|")) continue;
        lib.push({ type, title, status: A_VOIR, log: {}, ...(an && { an }) });
        enviesAjoutees++;
      }
    });
    setMessage(
      ajoutes +
        frEn(" titre(s) importé(s).", " title(s) imported.") +
        (enviesAjoutees ? frEn(` Et ${enviesAjoutees} à voir.`, ` And ${enviesAjoutees} to watch.`) : ""),
    );
  };
  return (
    <>
      <h3>{frEn("Remplir avec ", "Fill in from ") + nom}</h3>
      <p>{tr(etapes)}</p>
      <div className="chips">
        <LienExterne className="btn" vers={page ?? appli}>
          {page ? tr("Page d'export") : frEn("Ouvrir ", "Open ") + nom}
        </LienExterne>
        <label className="btn">
          <input type="file" accept=".zip,.csv" hidden aria-label={tr("Importer mon fichier")} onChange={importer} />
          {tr("Importer mon fichier")}
        </label>
        {page && (
          <LienExterne className="btn" vers={appli}>
            {frEn("Ouvrir ", "Open ") + nom}
          </LienExterne>
        )}
      </div>
      <Message>{message}</Message>
      {type == "Film" && <Exporter />}
    </>
  );
}
