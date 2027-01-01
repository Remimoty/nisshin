import { useState, type ChangeEvent } from "react";
import { Bouton, LienExterne, Message } from "../composants/Base";
import { Picto } from "../composants/Picto";
import { ALBUMS } from "../donnees/albums";
import { ANIMES } from "../donnees/animes";
import { FILMS } from "../donnees/films";
import { JEUX } from "../donnees/jeux";
import { LIVRES } from "../donnees/livres";
import { SERIES } from "../donnees/series";
import { detailsDe, useAffiches } from "../outils/affiches";
import { donnerUnFichier } from "../outils/fichiers";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { anglais, frEn, tr } from "../outils/langue";
import { lireUneListe, type Lu, type Rate } from "../outils/listes";
import { nomAnglaisDuPlan } from "../outils/mur";
import type { TitreConnu } from "../outils/titres";

/* Remplir la bibliothèque d'un coup : cocher les plus connus, ou lire ce qu'une autre appli sait déjà. Raconter est dans MesTitres.tsx. */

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

/** Les titres que l'app connaît pour ce rayon. Une série et un animé se confondent souvent : on cherche dans les deux. */
export const connusDe = (type: string): TitreConnu[] => {
  const autre = { Série: "Animé", Animé: "Série" }[type];
  return [...A_COCHER[type], ...(autre ? A_COCHER[autre].map(c => ({ ...c, type: autre })) : [])];
};

/** Le nom d'un rayon dans une phrase : en français au singulier et au pluriel, puis en anglais. */
const NOMS: Record<string, [string, string, string, string]> = {
  Livre: ["livre", "livres", "book", "books"],
  Film: ["film", "films", "movie", "movies"],
  Série: ["série", "séries", "series", "series"],
  Animé: ["animé", "animés", "anime", "anime"],
  Jeu: ["jeu", "jeux", "game", "games"],
  Album: ["album", "albums", "album", "albums"],
};
export const combienDe = (type: string, n: number) =>
  n + " " + frEn(NOMS[type][n > 1 ? 1 : 0], NOMS[type][n == 1 ? 2 : 3]);
export const mes = (type: string) => frEn("mes " + NOMS[type][1], "my " + NOMS[type][3]);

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
  Série: "parmi les plus connues, touche celles que tu as vues",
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

/** Letterboxd ne connaît que le nom d'origine ; nos listes, elles, sont en français. */
export const nomDOrigine = ({ type, title }: Oeuvre) =>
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

type Ailleurs = { nom: string; page?: string; etapes: string };
const NETFLIX: Ailleurs = {
    nom: "Netflix",
    page: "https://www.netflix.com/settings/viewing-history",
    etapes:
      "Dans un navigateur : ton compte, ton profil, puis l'historique de visionnage. Tout en bas, « Télécharger tout ». Il y a un fichier par profil.",
  },
  DISNEY: Ailleurs = {
    nom: "Disney+",
    page: "https://privacy.thewaltdisneycompany.com/",
    etapes:
      "Disney+ n'a pas de bouton pour exporter. Il faut demander tes données à Disney, et ça peut prendre un mois. Plus rapide : raconter, ou coller une liste.",
  },
  PRIME: Ailleurs = {
    nom: "Prime Video",
    page: "https://www.amazon.fr/gp/privacycentral/dsar/preview.html",
    etapes:
      "Prime Video n'a pas de bouton pour exporter. Il faut demander tes données à Amazon, et ça prend quelques jours. Plus rapide : raconter, ou coller une liste.",
  },
  TRAKT: Ailleurs = {
    nom: "Trakt",
    page: "https://trakt.tv/settings/data",
    etapes: "Dans les réglages de Trakt, demande l'export de tes données. Le fichier ZIP se lit tel quel.",
  },
  AUTRE: Ailleurs = {
    nom: "Autre",
    etapes:
      "Une note, un tableur enregistré en CSV, ou le fichier d'une autre appli : choisis-le. Un PDF ne se lit pas : copie son texte, et colle-le dans « Raconter ».",
  },
  LETTERBOXD: Ailleurs = {
    nom: "Letterboxd",
    page: "https://letterboxd.com/settings/data/",
    etapes:
      "Ouvre la page d'export, connecte-toi, puis touche « Export your data ». Reviens ici avec le fichier ZIP téléchargé, sans l'ouvrir.",
  },
  ECRANS = [NETFLIX, DISNEY, PRIME, TRAKT, AUTRE];
/** Où trouver le fichier, selon le rayon. */
const OU_LE_TROUVER: Record<string, Ailleurs[]> = {
  Film: [LETTERBOXD, ...ECRANS],
  Série: ECRANS,
  Animé: ECRANS,
  Livre: [
    {
      nom: "Lexu",
      page: "https://lexu.fr/app/",
      etapes: "Dans Lexu, exporte ta bibliothèque en CSV, puis reviens ici avec le fichier.",
    },
    {
      nom: "Goodreads",
      page: "https://www.goodreads.com/review/import",
      etapes: "Depuis un ordinateur, touche « Export Library », attends le lien, puis reviens ici avec le fichier.",
    },
    AUTRE,
  ],
};
const PAS_LU: Record<Rate, string> = {
  pdf: "Un PDF ne se lit pas. Ouvre-le, copie son texte, et colle-le dans « Raconter ».",
  tableur: "Ce tableur ne se lit pas tel quel. Enregistre-le en CSV, puis reviens.",
  vide: "Je ne trouve pas de liste de titres dans ce fichier.",
};

/** Un fichier de n'importe où, et où le trouver. Rien n'entre ici : la liste s'ouvre d'abord, à vérifier. */
export function LireUnFichier({ type, lu }: { type: string; lu: (lues: Lu[]) => void }) {
  const [message, setMessage] = useState(""),
    sources = OU_LE_TROUVER[type] ?? [],
    [choix, setChoix] = useState<Ailleurs>();
  const lire = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    setMessage("Je lis…");
    const lues = await lireUneListe(fichier, type, connusDe(type), [...ANIMES.keys()]).catch(() => "vide" as const);
    // Le même fichier doit pouvoir être choisi deux fois de suite.
    champ.value = "";
    if (typeof lues == "string") return setMessage(PAS_LU[lues]);
    lu(lues);
  };
  return (
    <>
      <h3>{tr("Lire un fichier")}</h3>
      <p>{tr("N'importe quelle liste de titres. Les dates et les notes sont lues aussi, s'il y en a.")}</p>
      <label className="btn wide start">
        <input type="file" hidden aria-label={tr("Choisir mon fichier")} onChange={lire} />
        {tr("Choisir mon fichier")}
      </label>
      <Message>{tr(message)}</Message>
      {!sources.length && <p>{tr(AUTRE.etapes)}</p>}
      {sources.length > 0 && (
        <>
          <h3 className="ou-le-trouver">{tr("Où le trouver")}</h3>
          <div className="chips">
            {sources.map(s => (
              <Bouton key={s.nom} classe="chip" actif={choix == s} onClick={() => setChoix(s)}>
                {s == AUTRE ? tr(s.nom) : s.nom}
              </Bouton>
            ))}
          </div>
        </>
      )}
      {choix && (
        <>
          <p>{tr(choix.etapes)}</p>
          {choix.page && (
            <div className="chips">
              <LienExterne className="btn" vers={choix.page}>
                {frEn("Ouvrir ", "Open ") + choix.nom}
              </LienExterne>
            </div>
          )}
          {choix == LETTERBOXD && <Exporter />}
        </>
      )}
    </>
  );
}

/** Les trois façons de remplir un rayon d'un coup. */
export const Facons = ({
  type,
  raconter,
  cocher,
  lire,
}: {
  type: string;
  raconter: () => void;
  cocher: () => void;
  lire: () => void;
}) => (
  <>
    <h3>
      {frEn("Remplir ", "Fill in ")}
      {mes(type)}
    </h3>
    {(
      [
        ["micro", "Raconter, ou coller une liste", tr("À la voix, au clavier, ou copiée de n'importe où"), raconter],
        [
          "liste",
          type == "Série" ? "Choisir parmi les plus connues" : "Choisir parmi les plus connus",
          combienDe(type, A_COCHER[type].length) + frEn(", à toucher", ", to tap"),
          cocher,
        ],
        ["fichier", "Lire un fichier", tr("Exporté d'une plateforme ou d'une appli"), lire],
      ] as const
    ).map(([picto, nom, detail, faire]) => (
      <button key={nom} type="button" className="facon" onClick={faire}>
        <Picto nom={picto} />
        <span>
          {tr(nom)}
          <small>{detail}</small>
        </span>
      </button>
    ))}
  </>
);
