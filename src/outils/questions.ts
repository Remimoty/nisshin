import albums from "../donnees/albums.txt?raw";
import filmsATrouver from "../donnees/films-a-trouver.txt?raw";
import morceaux from "../donnees/morceaux.txt?raw";
import motsAnglais from "../donnees/mots-anglais.txt?raw";
import motsATrouver from "../donnees/mots-a-trouver.txt?raw";
import motsATrouverAnglais from "../donnees/mots-a-trouver-anglais.txt?raw";
import motsFrancais from "../donnees/mots-francais.txt?raw";
import plans from "../donnees/plans.txt?raw";
import pochettes from "../donnees/pochettes.txt?raw";
import vraiFaux from "../donnees/vrai-faux.txt?raw";
import { hasard, lignes, motDuJour, oeuvreDuJour, tableauDe, TABLEAUX } from "./duJour";
import type { Journal } from "./journal";
import { anglais, frEn } from "./langue";

/* Les questions des notifications ludiques. Chacune a une clé qui ne change pas (« mot:Laconique ») : c'est tout ce que le journal
   retient, avec la réponse donnée. Le reste se refait d'après les listes. Les boutons d'une notification sont étroits : ce qui est
   trop long n'est pas proposé. */

export const SORTES = {
  mot: ["Un mot", "Quel est ce mot ?"],
  peintre: ["Un peintre", "Qui a peint ce tableau ?"],
  vrai: ["Vrai ou faux", "Vrai ou faux ?"],
  film: ["Un film", "Qui a réalisé ce film ?"],
  album: ["Un album", "Quel est cet album ?"],
  artiste: ["Un artiste", "Qui a sorti cet album ?"],
  morceau: ["Un morceau", "De qui est ce morceau ?"],
} as const;
export type Sorte = keyof typeof SORTES;
export const TOUTES = Object.keys(SORTES) as Sorte[];

export interface Question {
  cle: string;
  sorte: Sorte;
  /** Ce qui est demandé. */
  texte: string;
  choix: string[];
  bonne: number;
  /** Ce qu'on en retient : un nom, et une phrase. */
  nom: string;
  dit: string;
  /** Le tableau dont il s'agit. */
  img?: string;
}

/** Ce qui tient dans un tiers de la largeur d'une notification. */
const PLACE = 18;
const tient = (x: string) => x.length <= PLACE;
const mots = () =>
  anglais()
    ? [...lignes(motsAnglais), ...lignes(motsATrouverAnglais)]
    : [...lignes(motsFrancais), ...lignes(motsATrouver)];

interface Film {
  titre: string;
  par: string;
  an: string;
  dit?: string;
}
const FILMS = (): Film[] => [
  ...lignes(plans).map(([fr, en, par, an, dit, said]) => ({ titre: frEn(fr, en), par, an, dit: frEn(dit, said) })),
  ...lignes(filmsATrouver).map(([fr, en, par, an]) => ({ titre: frEn(fr, en || fr), par, an })),
];
interface Album {
  titre: string;
  par: string;
  an: string;
  dit?: string;
}
const ALBUMS = (): Album[] => {
  const dits = new Map(lignes(pochettes).map(([titre, par, , fr, en]) => [titre + "|" + par, frEn(fr, en)]));
  return lignes(albums).map(([titre, par, an]) => ({ titre, par, an, dit: dits.get(titre + "|" + par) }));
};

/** « Nolan » suffit, et tient sur un bouton. */
const COURTS: Record<string, string> = {
  ...{
    "Léonard de Vinci": "De Vinci",
    "Vincent van Gogh": "Van Gogh",
    "Jan van Eyck": "Van Eyck",
    Rembrandt: "Rembrandt",
  },
  ...{ "Pieter Bruegel l’Ancien": "Bruegel", "Hans Holbein le Jeune": "Holbein", "Le Caravage": "Le Caravage" },
  ...{ "Pieter Bruegel the Elder": "Bruegel", "Hans Holbein the Younger": "Holbein", "Leonardo da Vinci": "Da Vinci" },
  ...{
    "Henri de Toulouse-Lautrec": "Toulouse-Lautrec",
    "Wong Kar-wai": "Wong Kar-wai",
    "Bong Joon-ho": "Bong Joon-ho",
  },
  ...{ "Park Chan-wook": "Park Chan-wook", "Joel et Ethan Coen": "Coen", "Lana et Lilly Wachowski": "Wachowski" },
  ...{ "Guillermo del Toro": "Del Toro", "Lars von Trier": "Von Trier", "Brian De Palma": "De Palma" },
  "Alejandro González Iñárritu": "Iñárritu",
};
const court = (nom: string) => COURTS[nom] ?? nom.split(" ").at(-1)!;

/** Le nom d'un groupe, comme on le dit quand il est trop long pour un bouton. */
const GROUPES: Record<string, string> = {
    "The Jimi Hendrix Experience": "Jimi Hendrix",
    "Rage Against the Machine": "RATM",
    "Queens of the Stone Age": "QOTSA",
    "The Velvet Underground": "Velvet Underground",
  },
  groupe = (nom: string) => GROUPES[nom] ?? nom;

/** La bonne et deux autres, mêlées toujours de la même façon pour une même question. proches : les meilleures d'abord. */
function melanger(cle: string, bonne: string, proches: string[]) {
  const autres = [...new Set(proches)].filter(x => x != bonne && tient(x)).slice(0, 8),
    deux = autres.sort((a, b) => hasard(cle + a) - hasard(cle + b)).slice(0, 2);
  if (!tient(bonne) || deux.length < 2) return null;
  const choix = [bonne, ...deux].sort((a, b) => hasard(a + cle) - hasard(b + cle));
  return { choix, bonne: choix.indexOf(bonne) };
}
const presDe = <T extends { an: string }>(liste: T[], an: string) =>
  liste.toSorted((a, b) => Math.abs(parseInt(a.an) - parseInt(an)) - Math.abs(parseInt(b.an) - parseInt(an)));

/** Ses films et ses albums, quand on sait qui les a faits. */
const deLaBibliotheque = (j: Journal | undefined, type: string): Album[] =>
  (Array.isArray(j?.lib) ? j.lib : [])
    .filter(o => o.type == type && o.par && o.status != "À voir")
    .map(o => ({
      titre: o.title,
      par: o.par!,
      an: o.an ?? "",
      dit: frEn("Dans ta bibliothèque.", "In your library."),
    }));

/** Avec le journal, ses propres œuvres s'ajoutent aux listes de l'app. */
function toutes<T extends Album>(liste: T[], siennes: Album[]) {
  const la = new Set(liste.map(a => a.titre.toLowerCase()));
  return [...liste, ...siennes.filter(a => !la.has(a.titre.toLowerCase()))];
}

/** « Fade to Black, de Metallica », « d'Iron Maiden », « du Caravage ». */
const de = ({ titre, par }: { titre: string; par: string }) =>
    titre +
    frEn(
      par.startsWith("Le ") ? ", du " + par.slice(3) : /^[AEIOUÉÈÆ]/.test(par) ? ", d'" + par : ", de " + par,
      ", by " + par,
    ),
  sorti = (a: Album) => a.dit ?? (a.an ? frEn(`Sorti en ${a.an}.`, `Released in ${a.an}.`) : "");

const FABRIQUES: Record<
  Sorte,
  { cles: (j?: Journal) => string[]; faire: (id: string, j?: Journal) => Omit<Question, "cle" | "sorte"> | null }
> = {
  mot: {
    cles: () => mots().map(m => m[0]),
    faire(id) {
      const tous = mots(),
        m = tous.find(x => x[0] == id);
      if (!m) return null;
      // Même nature et même initiale : un mot qu'on pourrait vraiment confondre.
      const nature = (x: string) => x.split(" ")[0],
        pareils = tous.filter(x => x != m && nature(x[1]) == nature(m[1])),
        proches = [
          ...pareils.filter(x => x[0][0] == id[0]).slice(0, 5),
          ...pareils.toSorted((a, b) => hasard(id + a[0]) - hasard(id + b[0])),
        ],
        choix = melanger(
          id,
          id,
          proches.map(x => x[0]),
        );
      return choix && { ...choix, texte: m[2], nom: id, dit: m[2] };
    },
  },
  peintre: {
    cles: () => TABLEAUX,
    faire(id) {
      const o = tableauDe(id);
      if (!o) return null;
      const autres = TABLEAUX.map(f => tableauDe(f)!).filter(x => x.peintre != o.peintre),
        annee = (x: string) => x.replace(/\D*(\d{4}).*/, "$1"),
        proches = [
          ...autres.filter(x => x.style == o.style),
          ...presDe(
            autres.map(x => ({ ...x, an: annee(x.annee) })),
            annee(o.annee),
          ),
        ],
        choix = melanger(
          id,
          court(o.peintre),
          proches.map(x => court(x.peintre)),
        );
      return (
        choix && { ...choix, texte: o.titre, nom: de({ titre: o.titre, par: o.peintre }), dit: o.anecdote, img: id }
      );
    },
  },
  vrai: {
    cles: () => lignes(vraiFaux).map(l => hasard(l[1]).toString(36)),
    faire(id) {
      const l = lignes(vraiFaux).find(x => hasard(x[1]).toString(36) == id);
      if (!l) return null;
      const texte = frEn(l[1], l[3]);
      return {
        ...{ texte, choix: [frEn("Vrai", "True"), frEn("Faux", "False")], bonne: l[0] == "V" ? 0 : 1 },
        nom: texte,
        dit: (l[0] == "V" ? frEn("Vrai. ", "True. ") : frEn("Faux. ", "False. ")) + frEn(l[2], l[4]),
      };
    },
  },
  film: {
    cles: j => toutes(FILMS(), deLaBibliotheque(j, "Film")).map(f => f.titre),
    faire(id, j) {
      const tous = toutes(FILMS(), deLaBibliotheque(j, "Film")),
        f = tous.find(x => x.titre == id);
      if (!f) return null;
      const choix = melanger(
        id,
        court(f.par),
        presDe(
          FILMS().filter(x => x.par != f.par),
          f.an || "2000",
        ).map(x => court(x.par)),
      );
      return choix && { ...choix, texte: f.an ? `${f.titre} (${f.an})` : f.titre, nom: de(f), dit: sorti(f) };
    },
  },
  album: {
    cles: () => ALBUMS().map(a => a.titre + "|" + a.par),
    faire(id) {
      const tous = ALBUMS(),
        a = tous.find(x => x.titre + "|" + x.par == id);
      if (!a || a.titre == a.par) return null;
      // Trois albums du même groupe : c'est l'année qui tranche.
      const siens = tous.filter(x => x.par == a.par && x != a && x.an != a.an && x.titre != x.par),
        autres = presDe(
          tous.filter(x => x.par != a.par && x.titre != x.par),
          a.an,
        ),
        choix = melanger(
          id,
          a.titre,
          (siens.filter(x => tient(x.titre)).length > 1 ? siens : autres).map(x => x.titre),
        );
      return choix && { ...choix, texte: `${a.par}, ${a.an}`, nom: de(a), dit: sorti(a) };
    },
  },
  artiste: {
    cles: j => toutes(ALBUMS(), deLaBibliotheque(j, "Album")).map(a => a.titre + "|" + a.par),
    faire(id, j) {
      const tous = toutes(ALBUMS(), deLaBibliotheque(j, "Album")),
        a = tous.find(x => x.titre + "|" + x.par == id);
      if (!a || a.titre == a.par) return null;
      const choix = melanger(id, groupe(a.par), voisins(a.par, a.an).map(groupe));
      return choix && { ...choix, texte: a.an ? `${a.titre} (${a.an})` : a.titre, nom: de(a), dit: sorti(a) };
    },
  },
  morceau: {
    cles: () => lignes(morceaux).map(m => m[0] + "|" + m[1]),
    faire(id) {
      const m = lignes(morceaux).find(x => x[0] + "|" + x[1] == id);
      if (!m) return null;
      const [titre, par, album, an] = m,
        choix = melanger(id, groupe(par), voisins(par, an).map(groupe));
      return (
        choix && {
          ...choix,
          texte: `«\u00a0${titre}\u00a0»`,
          nom: de({ titre, par }),
          dit: frEn(`Sur ${album}, ${an}.`, `On ${album}, ${an}.`),
        }
      );
    },
  },
};
/** Des artistes du même monde : la liste des albums est rangée par genre, et les voisins s'y ressemblent. */
function voisins(par: string, an: string) {
  const tous = ALBUMS(),
    la = tous.findIndex(a => a.par == par);
  if (la < 0)
    return presDe(tous, an || "1990")
      .map(a => a.par)
      .filter(x => x != par);
  return tous
    .map((a, i) => ({ a, loin: Math.abs(i - la) + Math.abs(+a.an - +an) / 3 }))
    .filter(x => x.a.par != par)
    .sort((x, y) => x.loin - y.loin)
    .map(x => x.a.par);
}

/** La question d'une clé, ou rien si elle n'existe plus, ou ne tient pas sur trois boutons. */
export function questionDe(cle: string, j?: Journal): Question | null {
  const [sorte, ...reste] = cle.split(":"),
    faite = FABRIQUES[sorte as Sorte]?.faire(reste.join(":"), j);
  return faite ? { cle, sorte: sorte as Sorte, ...faite } : null;
}
export const clesDe = (sorte: Sorte, j?: Journal) => FABRIQUES[sorte].cles(j).map(id => sorte + ":" + id);

/** Ce que l'accueil montre ce jour-là donnerait la réponse. */
export const dejaDit = (cle: string, jour: string) =>
  cle == "mot:" + motDuJour(jour).mot || cle == "peintre:" + oeuvreDuJour(jour).fichier;
