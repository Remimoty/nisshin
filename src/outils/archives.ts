import { lireDeLaBase, mettreDansLaBase } from "./base";
import { aujourdhui, moisDe } from "./dates";
import { FICTIF, journal, remplacer, type Journal } from "./journal";
import { creerMagasin } from "./magasin";
import { lireSauvegarde } from "./nettoyage";

/* Des états anciens du journal, pour revenir en arrière après une erreur : la copie de Google Drive, elle, suit chaque
   changement, même un effacement. Une archive par semaine, compressée et sans les images, rangée hors du journal. */

interface Archive {
  /** Le journal compressé, écrit en base 64. */
  z: string;
  /** Nombre de jours qu'il contient. */
  n: number;
}
/** Par date, « AAAA-MM-JJ HH:MM ». */
export type Archives = Record<string, Archive>;

const archives = creerMagasin<{ toutes: Archives }>({ toutes: {} });
export const useArchives = () => archives.utiliser().toutes;

const SEMAINE = 7 * 86_400_000,
  /** Les dernières, puis la première de chaque mois pendant un an. */
  RECENTES = 4,
  MOIS = 12,
  /** Celles qui partent avec la copie : elle doit rester légère. */
  DANS_LA_COPIE = 3;

/** La première archive de chaque mois, de la plus récente à la plus ancienne. */
const mensuelles = (dates: string[]) => dates.filter((d, i) => !i || moisDe(dates[i - 1]) != moisDe(d)).reverse();

function trier(toutes: Archives): Archives {
  const dates = Object.keys(toutes).sort(),
    gardees = new Set([...dates.slice(-RECENTES), ...mensuelles(dates).slice(0, MOIS)]);
  return Object.fromEntries(Object.entries(toutes).filter(([date]) => gardees.has(date)));
}

export function archivesAJoindre(): { archives?: Archives } {
  const { toutes } = archives.lire(),
    dates = mensuelles(Object.keys(toutes).sort()).slice(0, DANS_LA_COPIE);
  return dates.length ? { archives: Object.fromEntries(dates.map(d => [d, toutes[d]])) } : {};
}

async function ranger(nouvelles: Archives) {
  const toutes = trier({ ...archives.lire().toutes, ...nouvelles });
  archives.changer({ toutes });
  await mettreDansLaBase("archives", toutes);
}

const passer = (contenu: Blob, par: ReadableWritablePair<Uint8Array<ArrayBuffer>, BufferSource>) =>
  new Response(contenu.stream().pipeThrough(par));
async function compresser(texte: string) {
  const octets = new Uint8Array(await passer(new Blob([texte]), new CompressionStream("gzip")).arrayBuffer());
  let binaire = "";
  // Par morceaux : le navigateur refuse trop d'arguments d'un coup.
  for (let i = 0; i < octets.length; i += 8192) binaire += String.fromCharCode(...octets.subarray(i, i + 8192));
  return btoa(binaire);
}
const decompresser = (z: string) =>
  passer(new Blob([Uint8Array.from(atob(z), c => c.charCodeAt(0))]), new DecompressionStream("gzip")).text();

const sansImages = (j: Journal): Journal => ({
  ...j,
  lib: j.lib?.map(({ img: _, ...reste }) => reste),
  people: j.people?.map(({ img: _, ...reste }) => reste),
  morceaux: j.morceaux?.map(({ img: _, ...reste }) => reste),
  instruments: j.instruments?.map(({ img: _, ...reste }) => reste),
});

/** Garde l'état actuel. À appeler avant tout remplacement. */
export async function archiver() {
  const j = journal(),
    n = Object.keys(j.d).length;
  if (FICTIF || !n) return;
  const date = aujourdhui() + " " + new Date().toTimeString().slice(0, 5);
  await ranger({ [date]: { z: await compresser(JSON.stringify(sansImages(j))), n } });
}

/** Au démarrage : relit les archives, et en ajoute une chaque semaine. */
export async function archiverLaSemaine() {
  if (FICTIF) return;
  try {
    archives.changer({ toutes: (await lireDeLaBase<Archives>("archives")) ?? {} });
    const derniere = Object.keys(archives.lire().toutes).sort().at(-1);
    if (!derniere || Date.now() - Date.parse(derniere.replace(" ", "T")) > SEMAINE) await archiver();
  } catch {
    // Un vieux navigateur sans base ni compression : la copie complète, elle, marche toujours.
  }
}

/** Les archives d'une copie qu'on restaure. Le fichier a pu être trafiqué : on ne prend que ce qui y ressemble. */
export async function reprendreLesArchives(lues: unknown) {
  if (!lues || typeof lues != "object") return;
  const bonnes = Object.entries(lues as Archives).filter(
    ([date, a]) =>
      /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(date) && typeof a?.z == "string" && /^[\w+/=]+$/.test(a.z) && +a.n > 0,
  );
  await ranger(Object.fromEntries(bonnes.map(([date, { z, n }]) => [date, { z, n: +n }])));
}

/** Revient à une archive. L'état d'aujourd'hui en devient une à son tour : on peut toujours changer d'avis. */
export async function revenirA(date: string) {
  const ancien = lireSauvegarde(await decompresser(archives.lire().toutes[date].z));
  if (!ancien) throw Error("illisible");
  const { lib, people, morceaux, instruments } = journal();
  await archiver();
  // Les images n'ont pas été archivées : on reprend celles d'aujourd'hui.
  ancien.lib?.forEach(o => {
    const img = lib?.find(x => x.type == o.type && x.title == o.title)?.img;
    if (img) o.img = img;
  });
  ancien.people?.forEach(p => {
    const img = people?.find(x => x.name == p.name)?.img;
    if (img) p.img = img;
  });
  for (const [vieux, neufs] of [
    [ancien.morceaux, morceaux],
    [ancien.instruments, instruments],
  ] as const)
    vieux?.forEach(m => {
      const img = neufs?.find(x => x.id == m.id)?.img;
      if (img) m.img = img;
    });
  remplacer(ancien);
}
