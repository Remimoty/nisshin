import { anglais } from "./langue";
import { retenir, seRappeler } from "./memoire";
import type { Pays } from "./pays";
import { demander, Patience } from "./sources";

/* « Surprends-moi » : un article de Wikipédia tiré au sort sur un pays. La recherche se fait en anglais, où il y a le plus d'articles, et ne
   garde que ceux qui parlent vraiment du pays. En français, ceux qui existent aussi en français : ce sont les plus soignés. */

/** Ce qui surprend le plus : une sorte, et les mots à chercher. */
const SORTES: [string, string[]][] = [
  ["Légende", ["folklore", "legend", "mythical creature", "ghost"]],
  ["Fête", ["traditional festival", "festival folk", "ritual"]],
  ["À table", ["traditional dish", "dessert", "traditional drink"]],
  ["Nature", ["waterfall", "cave", "volcano", "natural phenomenon", "lake"]],
  ["Lieu", ["lighthouse", "ruins", "monument", "museum unusual", "temple"]],
  ["Coutume", ["superstition", "custom tradition", "traditional clothing"]],
  ["Musique", ["traditional instrument", "folk dance"]],
  ["Mystère", ["unsolved", "shipwreck", "archaeological site"]],
  ["Jeu", ["traditional game", "traditional sport"]],
];
/** Les gens, les clubs, les mairies et les drames : rien qui donne envie de voyager. */
const NON =
  /\bborn\b|\(\d{3,4}|\d{4}[–-]\d{4}|player|footballer|politician|singer|act(or|ress)|writer|author|king of|monarch|club|municipality|commune|district|province|county|airport|railway|station|election|company|corporation|university|season|episode|list|wikimedia|\bwar\b|battle|massacre|murder|killer|killing|attack|crash|language|surname|given name|ship class|software|newspaper/i;
/** Quand les quatre premières lettres ne suffisent pas, ou désignent aussi un voisin. */
const ADJECTIFS: Record<string, string> = {
  "250": "Fr[ae]n",
  "724": "Spa",
  "300": "Gree",
  "276": "German",
  "528": "Dutch|Nether",
  "208": "Dan|Denm",
  "246": "Finn|Finl",
  "372": "Irish|Irel",
  "756": "Swi",
  "826": "Brit|Engl|Wales|Welsh|Scot|United Kingdom",
  "840": "America|United States|U\\.S\\.",
  "554": "New Zealand|M[aā]ori",
  "410": "Korea",
  "408": "Korea",
  "608": "Phil|Filip",
  "616": "Pol(and|ish)",
  "752": "Swed",
  "203": "Czech|Bohemi",
  "036": "Austral",
  "040": "Austria",
  "566": "Nigeria",
  "562": "Niger\\b",
  "710": "South Afric",
  "784": "Emirat",
  "540": "New Caledon|Kanak",
  "703": "Slovak",
  "705": "Sloven",
  "807": "Macedon",
  "674": "San Marin|Sammarin",
};
/** Un article parle du pays si son titre ou sa description le nomme : « Scottish », « Japanese »… */
const parleDe = ([cle, , nom]: Pays) => new RegExp("\\b(" + (ADJECTIFS[cle] ?? nom.slice(0, 4)) + ")", "i");

export interface Surprise {
  sorte: string;
  titre: string;
  texte: string;
  /** Adresse de l'image, ou "". */
  img: string;
  lien: string;
}
interface Candidat {
  sorte: string;
  en: string;
  titre: string;
  img: string;
}

const auSort = <T>(liste: T[]) => liste[Math.floor(Math.random() * liste.length)];
/** Ce qui reste à montrer de chaque recherche déjà faite : un toucher sur deux ne demande rien de plus. */
const reserve = new Map<string, Candidat[]>();
const vues = () => (seRappeler("surprises") ?? "").split("|");
const noter = (titre: string) => retenir("surprises", [...vues().slice(-299), titre].join("|"));

const COMMUN = { action: "query", format: "json", formatversion: "2", origin: "*" },
  image = (adresse = "") => (adresse.startsWith("https://upload.wikimedia.org/") ? adresse : "");

async function chercher(pays: Pays): Promise<Candidat[]> {
  const [sorte, mots] = auSort(SORTES),
    question = auSort(mots) + " " + pays[2],
    cle = question + anglais();
  if (!reserve.has(cle)) {
    type Page = {
      title: string;
      description?: string;
      langlinks?: { title: string }[];
      thumbnail?: { source: string };
    };
    const lu = await demander<{ query?: { pages?: Page[] }; error?: unknown }>("https://en.wikipedia.org/w/api.php", {
      ...{ ...COMMUN, generator: "search", gsrsearch: question, gsrlimit: "50" },
      ...{ prop: "description|langlinks|pageimages", lllang: "fr", lllimit: "500" },
      ...{ piprop: "thumbnail", pithumbsize: "640", pilimit: "50" },
    });
    if (!lu || lu.error) throw new Patience(45);
    const duPays = parleDe(pays);
    reserve.set(
      cle,
      (lu.query?.pages ?? [])
        .filter(p => p.title != pays[2] && !/^(List|Index|Outline|History|Culture|Tourism) /.test(p.title))
        .filter(p => p.description && duPays.test(p.title + " " + p.description) && !NON.test(p.description))
        .flatMap(p => {
          const titre = anglais() ? p.title : p.langlinks?.[0]?.title;
          return titre ? [{ sorte, en: p.title, titre, img: image(p.thumbnail?.source) }] : [];
        }),
    );
  }
  const deja = vues();
  return reserve.get(cle)!.filter(c => !deja.includes(c.en));
}

/** Un article au hasard, ou null si rien n'a été trouvé cette fois. */
export async function surprendre(pays: Pays): Promise<Surprise | null> {
  const langue = anglais() ? "en" : "fr";
  for (let essai = 0; essai < 5; essai++) {
    const choisi = auSort(await chercher(pays));
    if (!choisi) continue;
    noter(choisi.en);
    const lu = await demander<{ query?: { pages?: { extract?: string }[] } }>(
        `https://${langue}.wikipedia.org/w/api.php`,
        {
          ...{ ...COMMUN, prop: "extracts", exintro: "1", explaintext: "1", exchars: "330", redirects: "1" },
          titles: choisi.titre,
        },
      ),
      texte = lu?.query?.pages?.[0]?.extract?.replace(/\s+/g, " ").trim() ?? "";
    if (texte.length < 60) continue;
    const { sorte, titre, img } = choisi;
    return {
      ...{ sorte, texte, img, titre: titre.replace(/ \(.*\)$/, "") },
      lien: `https://${langue}.wikipedia.org/wiki/${encodeURIComponent(titre.replaceAll(" ", "_"))}`,
    };
  }
  return null;
}
