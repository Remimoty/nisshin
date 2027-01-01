import { archiver } from "./archives";
import { lireDeLaBase, lireLaFamille, mettreDansLaBase, oterDeLaBase } from "./base";
import { rangerLesFois } from "./fois";
import { fusionner, pareil } from "./fusion";
import { journal, modifier, remplacer, type Journal } from "./journal";
import { creerMagasin } from "./magasin";
import { oublier, retenir, seRappeler } from "./memoire";
import { lireSauvegarde } from "./nettoyage";
import { appliquerLesPhotos, photosDuMoment } from "./photos";
import { laReserve, reprendreLaReserve, verifierLaReserve } from "./reserve";

/* Le téléphone et l'ordinateur s'échangent le même journal par la copie. Chaque appareil compte ses écritures, et dit dans le fichier
   jusqu'où il a lu l'autre. On retrouve ainsi leur dernier point commun, et chaque changement part de là : rien ne se perd, même si les
   deux ont écrit en même temps, ou si l'un a recouvert le fichier de l'autre sans le voir. */

/** Ce que le fichier porte en plus du journal. */
export interface Marque {
  /** L'appareil qui a écrit, son numéro d'écriture, et ce qu'il avait lu des autres. */
  de: string;
  n: number;
  vu: Record<string, number>;
  /** Quand sa dernière saisie a été faite. */
  le: number;
}
/** Un état complet du journal, pour comparer plus tard. Des photos et de la réserve, seulement de quoi voir qu'elles ont changé. */
interface Instant {
  n: number;
  vu: Record<string, number>;
  j: Journal;
  photos: Record<string, string>;
  reserve: string;
}

const MIENS = "synchro:moi:",
  LUS = "synchro:lu:",
  /** Assez pour retrouver ce que l'autre avait lu, même après plusieurs écritures. */
  GARDES = 4,
  ETAT = "synchro";

const magasin = creerMagasin({ autre: "", quand: +(seRappeler("echangeLe") ?? 0) });
/** Le dernier échange réussi avec l'autre appareil. */
export const useEchange = magasin.utiliser;

const moi = () => {
  let nom = seRappeler("appareil");
  if (!nom) retenir("appareil", (nom = crypto.randomUUID().slice(0, 8)));
  return nom;
};
const lireLEtat = async () => (await lireDeLaBase<{ n: number; vu: Record<string, number> }>(ETAT)) ?? { n: 0, vu: {} };

/** De quoi reconnaître une image ou une liste sans la garder deux fois. */
const empreinte = (texte: string) => {
  let h = 0;
  for (let i = 0; i < texte.length; i++) h = (h * 31 + texte.charCodeAt(i)) | 0;
  return texte ? texte.length + ":" + h : "";
};
const empreintes = (photos: Record<string, string>) =>
  Object.fromEntries(Object.entries(photos).map(([jour, image]) => [jour, empreinte(image)]));
const deLaReserve = (r: unknown) => (r ? empreinte(JSON.stringify(r)) : "");

/** Passé par le même tri que ce qui arrive : on compare ce qui est comparable. */
const propre = (j: Journal) => lireSauvegarde(JSON.stringify(j)) ?? j;

/** À joindre à ce qu'on écrit. L'état est gardé avant que le fichier ne parte. */
export async function marquer(): Promise<Marque> {
  const etat = await lireLEtat(),
    n = etat.n + 1,
    instant: Instant = {
      n,
      vu: etat.vu,
      j: propre(journal()),
      photos: empreintes(photosDuMoment()),
      reserve: deLaReserve(laReserve()),
    };
  await mettreDansLaBase(MIENS + String(n).padStart(8, "0"), instant);
  await mettreDansLaBase(ETAT, { ...etat, n });
  const anciens = Object.keys(await lireLaFamille(MIENS))
    .sort()
    .slice(0, -GARDES);
  for (const cle of anciens) await oterDeLaBase(MIENS + cle);
  return { de: moi(), n, vu: etat.vu, le: dernierChangement() };
}
const dernierChangement = () => +(seRappeler("changeLe") ?? 0);

const estUneMarque = (x: unknown): x is Marque => {
  const m = x as Marque;
  return !!m && typeof m.de == "string" && Number.isFinite(m.n) && !!m.vu && typeof m.vu == "object";
};

/** Le dernier état connu des deux côtés ; rien la première fois. */
async function pointCommun({ de, vu }: Marque): Promise<Instant | undefined> {
  const quIlAVu = vu[moi()] ?? 0,
    lu = await lireDeLaBase<Instant>(LUS + de);
  // Ce que j'ai lu de lui tenait déjà compte de tout ce qu'il sait de moi : c'est le plus récent des deux.
  if (lu && (lu.vu[moi()] ?? 0) >= quIlAVu) return lu;
  return (await lireDeLaBase<Instant>(MIENS + String(quIlAVu).padStart(8, "0"))) ?? lu;
}

/**
 * Réunit ce qu'un fichier apporte avec ce qui est ici.
 * « rien » : ce fichier est de moi, ou déjà lu ; « seul » : il ne vient pas d'un échange ; « lu » : c'est fait.
 * ecrire : il y a ici des choses que l'autre n'a pas encore.
 */
export async function recevoir(texte: string): Promise<{ quoi: "rien" | "seul" | "lu"; ecrire: boolean }> {
  const brut = JSON.parse(texte) as { synchro?: unknown; photos?: unknown; maReserve?: unknown },
    la = lireSauvegarde(texte);
  if (!la) return { quoi: "rien", ecrire: false };
  const marque: Marque = estUneMarque(brut.synchro) ? brut.synchro : { de: "sans", n: Date.now(), vu: {}, le: 0 };
  if (marque.de == moi()) return { quoi: "rien", ecrire: false };
  const etat = await lireLEtat();
  if (marque.n <= (etat.vu[marque.de] ?? 0)) return { quoi: "rien", ecrire: false };

  const commun = await pointCommun(marque),
    leMien = dernierChangement(),
    laGagne = marque.le > leMien,
    photosLa = imagesDe(brut.photos),
    reserveLa = verifierLaReserve(brut.maReserve),
    lu: Instant = {
      n: marque.n,
      vu: marque.vu,
      j: la,
      photos: empreintes(photosLa),
      reserve: deLaReserve(reserveLa),
    };

  // Le journal. Ici, il reste tel qu'il est écrit : ce que le tri ne connaît pas encore ne doit pas s'effacer.
  const ici = journal(),
    vide = !Object.keys(ici.d).length && !ici.lib?.length && !ici.people?.length,
    tout = vide && !commun ? la : (fusionner(commun?.j, ici, la, laGagne) as Journal);
  const attendait = seRappeler("aCopier");
  if (!pareil(tout, ici)) {
    // Première rencontre de deux journaux déjà remplis : l'état d'avant se retrouve dans « Revenir en arrière ».
    if (!commun && !vide) await archiver().catch(() => {});
    remplacer(tout);
    recompterLesFois(ici, la);
  }

  // Les photos : jour par jour, celle qui a changé.
  const miennes = photosDuMoment(),
    voulues = fusionner(commun?.photos, empreintes(miennes), lu.photos, laGagne) as Record<string, string>,
    mesEmpreintes = empreintes(miennes);
  await appliquerLesPhotos(
    Object.fromEntries(
      Object.keys(voulues)
        .filter(jour => voulues[jour] != mesEmpreintes[jour] && photosLa[jour])
        .map(jour => [jour, photosLa[jour]]),
    ),
    Object.keys(miennes).filter(jour => !(jour in voulues)),
  );
  const reserve = fusionner(commun?.reserve, deLaReserve(laReserve()), lu.reserve, laGagne);
  if (reserve && reserve == lu.reserve && reserve != deLaReserve(laReserve())) await reprendreLaReserve(reserveLa);

  const apres = journal();
  await mettreDansLaBase(LUS + marque.de, lu);
  const vu = { ...etat.vu };
  for (const [qui, n] of Object.entries(marque.vu)) if (qui != moi()) vu[qui] = Math.max(vu[qui] ?? 0, n);
  vu[marque.de] = marque.n;
  await mettreDansLaBase(ETAT, { ...(await lireLEtat()), vu });
  retenir("echangeLe", Date.now());
  magasin.changer({ autre: marque.de, quand: Date.now() });
  const ecrire =
    !pareil(propre(apres), la) ||
    !pareil(empreintes(photosDuMoment()), lu.photos) ||
    deLaReserve(laReserve()) != lu.reserve;
  // Recevoir n'est pas saisir : sans cela, les deux appareils se renverraient le même journal sans fin.
  if (!attendait && !ecrire && journal() == apres) oublier("aCopier");
  retenir("changeLe", Math.max(marque.le, leMien));
  return { quoi: marque.de == "sans" ? "seul" : "lu", ecrire };
}

const imagesDe = (x: unknown) => (x && typeof x == "object" ? (x as Record<string, string>) : {});

/** Deux appels le même jour, un noté ici et l'autre là-bas : la réponse du jour est leur somme, elle se refait. */
function recompterLesFois(ici: Journal, la: Journal) {
  const aRefaire = Object.entries(journal().fois ?? {}).flatMap(([jour, questions]) =>
    Object.entries(questions)
      .filter(([cle, liste]) => [ici, la].every(j => !pareil(j.fois?.[jour]?.[cle], liste)))
      .map(([cle, liste]) => [jour, cle, liste] as const),
  );
  if (aRefaire.length) modifier(j => aRefaire.forEach(([jour, cle, liste]) => rangerLesFois(j, jour, cle, liste)));
}

/** Plus d'échange : on oublie où l'on en était. Le journal, lui, reste. */
export async function oublierLesEchanges() {
  for (const debut of [MIENS, LUS])
    for (const cle of Object.keys(await lireLaFamille(debut))) await oterDeLaBase(debut + cle);
  await oterDeLaBase(ETAT);
}
