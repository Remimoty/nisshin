import { lireDeLaBase, mettreDansLaBase, oterDeLaBase } from "../outils/base";
import { brancherLEchange, changerLEtat, CleDemandee, echanger, type Transport } from "../outils/echange";
import { creerMagasin } from "../outils/magasin";
import { oublier, retenir } from "../outils/memoire";
import { envoyerAutrement } from "../outils/copie";
import { oublierLesEchanges } from "../outils/synchro";

/* Sur l'ordinateur, la copie est un fichier comme un autre : celui que « Google Drive pour ordinateur » tient à jour dans le dossier Mon
   Drive. Le navigateur retient lequel, et rien ne passe par un autre chemin. Même chiffrement que Coffre.java. */

interface Cle {
  sel: string;
  cle: CryptoKey;
}
interface Chiffre {
  nisshin: "chiffre";
  version: 1;
  sel: string;
  iv: string;
  donnees: string;
}
/** Pas encore dans les types du navigateur. */
type Poignee = FileSystemFileHandle & {
  queryPermission(x: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(x: { mode: "readwrite" }): Promise<PermissionState>;
};
type AvecChoix = Window & { showOpenFilePicker?(x: object): Promise<Poignee[]> };

const FICHIER = "synchro:fichier",
  CLE = "synchro:cle",
  TOURS = 600_000,
  LECTURE = { mode: "readwrite" } as const;

/** Chrome et Edge savent garder un fichier ; Firefox et Safari, non. */
export const fichierPossible = "showOpenFilePicker" in window;

const lien = creerMagasin({ nom: "" });
/** Le nom du fichier relié ; vide : aucun. */
export const useLien = () => lien.utiliser().nom;

const enOctets = (texte: string) => Uint8Array.from(atob(texte), c => c.charCodeAt(0));
function enTexte(octets: Uint8Array) {
  let binaire = "";
  for (let i = 0; i < octets.length; i += 8192) binaire += String.fromCharCode(...octets.subarray(i, i + 8192));
  return btoa(binaire);
}
async function deriver(motDePasse: string, sel: string): Promise<Cle> {
  const brute = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, [
      "deriveKey",
    ]),
    // Le navigateur la garde sans jamais pouvoir la montrer ; le mot de passe, lui, n'est pas retenu.
    cle = await crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: enOctets(sel), iterations: TOURS },
      brute,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  return { sel, cle };
}
const chiffrer = async (texte: string, { sel, cle }: Cle) => {
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    donnees = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, new TextEncoder().encode(texte));
  return JSON.stringify({
    ...{ nisshin: "chiffre", version: 1, sel },
    ...{ iv: enTexte(iv), donnees: enTexte(new Uint8Array(donnees)) },
  } satisfies Chiffre);
};
const dechiffrer = async ({ iv, donnees }: Chiffre, { cle }: Cle) =>
  new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: enOctets(iv) }, cle, enOctets(donnees)));

function parFichier(poignee: Poignee): Transport {
  let vuLe = 0,
    /** La clé du fichier tel qu'on l'a lu ; rien s'il est en clair. */
    cle: Cle | undefined;
  return {
    async lire(motDePasse) {
      const fichier = await poignee.getFile();
      if (fichier.lastModified == vuLe && !motDePasse) return null;
      let texte = await fichier.text();
      // Drive est en train de le remplacer : on repassera.
      if (!texte) return null;
      const lu = JSON.parse(texte) as Partial<Chiffre>;
      cle = undefined;
      if (lu.nisshin == "chiffre") {
        const gardee = motDePasse ? await deriver(motDePasse, lu.sel!) : await lireDeLaBase<Cle>(CLE);
        if (gardee?.sel != lu.sel) throw new CleDemandee();
        texte = await dechiffrer(lu as Chiffre, gardee!).catch(() => {
          throw new CleDemandee();
        });
        cle = gardee;
        if (motDePasse) await mettreDansLaBase(CLE, cle);
      }
      vuLe = fichier.lastModified;
      return texte;
    },
    async ecrire(texte) {
      // Jamais lu : on ne sait pas s'il est chiffré, et il ne faut pas l'écrire en clair par-dessus.
      if (!vuLe) throw Error("pas encore lu");
      const flux = await poignee.createWritable();
      await flux.write(cle ? await chiffrer(texte, cle) : texte);
      await flux.close();
      vuLe = (await poignee.getFile()).lastModified;
    },
  };
}

function relier(poignee: Poignee) {
  lien.changer({ nom: poignee.name });
  brancherLEchange(parFichier(poignee));
}

/** La fenêtre du navigateur s'ouvre ; la personne y prend sa copie. */
export async function choisirLeFichier() {
  const [poignee] = await (window as AvecChoix).showOpenFilePicker!({
    types: [{ description: "Nisshin", accept: { "application/json": [".json"] } }],
  }).catch(() => []);
  if (!poignee || (await poignee.requestPermission(LECTURE)) != "granted") return;
  await mettreDansLaBase(FICHIER, poignee);
  retenir("ordinateur", 1);
  relier(poignee);
  await echanger(true);
}
export async function delier() {
  lien.changer({ nom: "" });
  envoyerAutrement(null);
  oublier("ordinateur");
  for (const cle of [FICHIER, CLE]) await oterDeLaBase(cle);
  await oublierLesEchanges();
  location.reload();
}

/** À l'ouverture : le même fichier. Le navigateur peut redemander la permission, mais seulement après un geste. */
export async function retrouverLeFichier() {
  const poignee = await lireDeLaBase<Poignee>(FICHIER).catch(() => undefined);
  if (!poignee) return;
  lien.changer({ nom: poignee.name });
  if ((await poignee.queryPermission(LECTURE)) == "granted") {
    relier(poignee);
    return echanger();
  }
  changerLEtat({ quoi: "permission" });
  redonner = async () => {
    if ((await poignee.requestPermission(LECTURE)) != "granted") return;
    changerLEtat({ quoi: "" });
    relier(poignee);
    await echanger(true);
  };
}
let redonner = async () => {};
export const redonnerLaPermission = () => redonner();
