import { clesDeLaFamille, lireDeLaBase, lireLaFamille, mettreDansLaBase, oterDeLaBase } from "./base";
import { aujourdhui, decaler } from "./dates";
import { donnerUnFichier } from "./fichiers";
import { FICTIF, reponses, type Journal } from "./journal";
import { frEn } from "./langue";
import { creerMagasin } from "./magasin";
import { climat } from "../donnees/statistiques";

/* Une voix par jour, gardée telle quelle. Trop lourde pour le journal et pour la copie qui part à chaque changement : elle vit dans la
   base de ce téléphone, et s'emporte à la main dans un fichier. */

export interface Souvenir {
  /** Durée, en secondes. */
  s: number;
  /** La forme de la voix : un chiffre de 0 à 9 par trait. */
  onde: string;
  /** Les retours déjà écoutés ou refusés : « m » au bout d'un mois, « 2027 » pour chaque anniversaire. */
  vu?: string[];
}
const FICHE = "fiche-voix:",
  SON = "son-voix:",
  /** Avec les données fictives, rien ne va dans la base. */
  fictifs: Record<string, Blob> = {},
  souvenirs = creerMagasin<{ tous: Record<string, Souvenir> }>({ tous: {} });
export const useSouvenirs = () => souvenirs.utiliser().tous;

export async function chargerLesSouvenirs() {
  if (FICTIF) return;
  const [fiches, sons] = await Promise.all([lireLaFamille<Souvenir>(FICHE), clesDeLaFamille(SON)]).catch(
    () => [{}, []] as [Record<string, Souvenir>, string[]],
  );
  souvenirs.ecrire({ tous: Object.fromEntries(Object.entries(fiches).filter(([jour]) => sons.includes(jour))) });
}

/** Le son d'abord : une fiche sans lui montrerait un bouton muet. */
export async function garderLaVoix(jour: string, son: Blob, fiche: Souvenir) {
  if (FICTIF) fictifs[jour] = son;
  else {
    await mettreDansLaBase(SON + jour, son, true);
    await mettreDansLaBase(FICHE + jour, fiche, true);
  }
  souvenirs.ecrire({ tous: { ...souvenirs.lire().tous, [jour]: fiche } });
}
export const lireLaVoix = async (jour: string) =>
  FICTIF ? fictifs[jour] : lireDeLaBase<Blob>(SON + jour).catch(() => undefined);

export async function oterLaVoix(jour: string) {
  const { [jour]: _, ...reste } = souvenirs.lire().tous;
  souvenirs.ecrire({ tous: reste });
  if (FICTIF) return;
  await oterDeLaBase(FICHE + jour);
  await oterDeLaBase(SON + jour);
}

/** Un retour se propose une semaine : on n'ouvre pas l'app pile le bon jour. */
const FENETRE = 6;
/** La note et les émotions disent si le jour se réécoute volontiers. Rien d'écrit : on fait confiance à la voix. */
export function bonJour(j: Journal, jour: string) {
  const note = reponses(j, jour, "bil")["Note de la journée"] as number | undefined,
    humeur = climat(reponses(j, jour, "men").Émotions);
  return (note == null || note >= 6) && (humeur == null || humeur >= 5);
}
export interface Retour {
  jour: string;
  /** Ce qu'il faudra noter comme vu. */
  cle: string;
  dit: string;
}
/** La voix d'il y a un mois ou d'il y a un an, si c'était un bon jour. La plus ancienne passe devant. */
export function voixQuiRevient(j: Journal, tous: Record<string, Souvenir>, ceJour = aujourdhui()): Retour | undefined {
  const an = +ceJour.slice(0, 4);
  return Object.entries(tous)
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([jour, { vu = [] }]): Retour[] => {
      const dans = (retour: string) => ceJour >= retour && ceJour <= decaler(retour, FENETRE),
        // Fin décembre, la semaine déborde sur l'année suivante.
        annee = [an, an - 1].find(a => a > +jour.slice(0, 4) && dans(decaler(a + jour.slice(4), 0))),
        ans = annee ? annee - +jour.slice(0, 4) : 0;
      if (!bonJour(j, jour)) return [];
      if (ans && !vu.includes(String(annee)))
        return [
          {
            jour,
            cle: String(annee),
            dit: frEn(
              `Il y a ${ans > 1 ? ans + " ans" : "un an"}, tu disais`,
              `${ans > 1 ? ans + " years" : "A year"} ago, you said`,
            ),
          },
        ];
      if (dans(decaler(jour, 30)) && !vu.includes("m"))
        return [{ jour, cle: "m", dit: frEn("Il y a un mois, tu disais", "A month ago, you said") }];
      return [];
    })[0];
}
export function marquerEntendu({ jour, cle }: Retour) {
  const { tous } = souvenirs.lire(),
    fiche = tous[jour] && { ...tous[jour], vu: [...(tous[jour].vu ?? []), cle] };
  if (!fiche) return;
  souvenirs.ecrire({ tous: { ...tous, [jour]: fiche } });
  if (!FICTIF) void mettreDansLaBase(FICHE + jour, fiche).catch(() => {});
}

/* Les emporter dans un fichier, et les reprendre : après une réinstallation, ou sur un autre téléphone. */

const enTexte = (son: Blob) =>
  new Promise<string>((bien, mal) => {
    const lecteur = new FileReader();
    lecteur.onload = () => bien(String(lecteur.result));
    lecteur.onerror = () => mal(lecteur.error);
    lecteur.readAsDataURL(son);
  });
export async function emporterLesVoix() {
  const voix: Record<string, Souvenir & { son: string }> = {};
  for (const [jour, fiche] of Object.entries(souvenirs.lire().tous)) {
    const son = await lireLaVoix(jour);
    if (son) voix[jour] = { ...fiche, son: await enTexte(son) };
  }
  await donnerUnFichier(
    `nisshin-voix-${aujourdhui()}.json`,
    JSON.stringify({ app: "nisshin-voix", voix }),
    "application/json",
  );
}
const UN_SON = /^data:(audio\/[\w+.-]+)(?:;codecs=[\w.",-]+)?;base64,([\w+/=]+)$/;
/** Le fichier a pu être abîmé : seulement de vrais sons, à de vrais jours. Ceux d'ici ne sont jamais remplacés. Rend leur nombre. */
export async function reprendreLesVoix(fichier: File): Promise<number> {
  const lu = JSON.parse(await fichier.text());
  if (lu?.app != "nisshin-voix" || typeof lu.voix != "object") throw Error("autre fichier");
  let n = 0;
  for (const [jour, v] of Object.entries(lu.voix as Record<string, Souvenir & { son: string }>)) {
    const son = UN_SON.exec(String(v?.son));
    if (!/^\d{4}-\d\d-\d\d$/.test(jour) || !son || !(v.s > 0) || souvenirs.lire().tous[jour]) continue;
    await garderLaVoix(jour, new Blob([Uint8Array.from(atob(son[2]), c => c.charCodeAt(0))], { type: son[1] }), {
      s: v.s,
      onde: String(v.onde).replace(/\D/g, "").slice(0, 60),
      ...(Array.isArray(v.vu) && { vu: v.vu.map(String) }),
    });
    n++;
  }
  return n;
}
