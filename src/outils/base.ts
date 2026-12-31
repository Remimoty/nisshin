/* La base du navigateur : bien plus de place que la mémoire où vit le journal. Elle garde les photos et les archives. */

const demander = <T>(mode: IDBTransactionMode, question: (rayon: IDBObjectStore) => IDBRequest<T>, sur = false) =>
  new Promise<T>((bien, mal) => {
    const ouverture = indexedDB.open("nisshin2", 1);
    ouverture.onupgradeneeded = () => ouverture.result.createObjectStore("rayon");
    ouverture.onerror = () => mal(ouverture.error);
    ouverture.onsuccess = () => {
      const base = ouverture.result,
        echange = base.transaction("rayon", mode, sur ? { durability: "strict" } : undefined),
        demande = question(echange.objectStore("rayon"));
      // Attendre la fin de l'échange : avant, l'écriture peut encore échouer faute de place.
      echange.oncomplete = () => {
        base.close();
        bien(demande.result);
      };
      echange.onabort = echange.onerror = () => {
        base.close();
        mal(echange.error);
      };
    };
  });

export const lireDeLaBase = <T>(cle: string) =>
  demander<T | undefined>("readonly", rayon => rayon.get(cle) as IDBRequest<T | undefined>);
/** sur : attendre que ce soit vraiment sur le disque. */
export const mettreDansLaBase = (cle: string, valeur: unknown, sur = false) =>
  demander("readwrite", rayon => rayon.put(valeur, cle), sur);
export const viderLaBase = () => demander("readwrite", rayon => rayon.clear());
export const oterDeLaBase = (cle: string) => demander("readwrite", rayon => rayon.delete(cle));

/** Tout ce dont la clé commence ainsi, sans ce début. */
export async function lireLaFamille<T>(debut: string): Promise<Record<string, T>> {
  const plage = IDBKeyRange.bound(debut, debut + "\uffff"),
    [cles, valeurs] = await Promise.all([
      demander("readonly", rayon => rayon.getAllKeys(plage)),
      demander<T[]>("readonly", rayon => rayon.getAll(plage)),
    ]);
  return Object.fromEntries(cles.map((cle, i) => [String(cle).slice(debut.length), valeurs[i]]));
}

/** Les clés seules, sans relire ce qu'elles gardent. */
export const clesDeLaFamille = async (debut: string) =>
  (await demander("readonly", rayon => rayon.getAllKeys(IDBKeyRange.bound(debut, debut + "\uffff")))).map(cle =>
    String(cle).slice(debut.length),
  );
