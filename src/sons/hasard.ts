/* Le hasard des musiciens : aucune mesure n'est jouée deux fois pareil. */
export const entre = (a: number, b: number) => a + Math.random() * (b - a);
export const auHasard = <T>(liste: readonly T[]) => liste[Math.floor(Math.random() * liste.length)];
export const parfois = (chance: number) => Math.random() < chance;
