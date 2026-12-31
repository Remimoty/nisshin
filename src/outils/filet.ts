import { lireDeLaBase, mettreDansLaBase } from "./base";

/* Le filet. Android écrit la mémoire de la page sur le disque quand il veut, parfois une minute plus tard : une app tuée d'un coup
   perdait la dernière saisie. Le journal est donc aussi posé dans la base, qui, elle, écrit aussitôt. Un numéro monte à chaque
   enregistrement, et dit au démarrage laquelle des deux copies est la plus récente. */

interface Filet {
  n: number;
  texte: string;
}
const CLE = "filet",
  /** Une phrase tapée ne s'écrit qu'une fois, pas à chaque lettre. */
  ATTENTE = 700;

let enAttente: Filet | null = null,
  minuterie: ReturnType<typeof setTimeout> | undefined;

function poser() {
  clearTimeout(minuterie);
  if (!enAttente) return;
  const filet = enAttente;
  enAttente = null;
  // Un vieux navigateur sans base : la mémoire de la page reste seule, comme avant.
  mettreDansLaBase(CLE, filet, true).catch(() => {});
}
export function tendreLeFilet(texte: string, n: number) {
  enAttente = { texte, n };
  clearTimeout(minuterie);
  minuterie = setTimeout(poser, ATTENTE);
}
/** Avant de tout effacer : rien ne doit se réécrire derrière. */
export function lacherLeFilet() {
  clearTimeout(minuterie);
  enAttente = null;
}
document.addEventListener("visibilitychange", () => document.hidden && poser());

/** Le journal du filet, s'il est plus récent que celui de la page. */
export async function rattraper(n: number): Promise<string | null> {
  const filet = await lireDeLaBase<Filet>(CLE).catch(() => undefined);
  return filet && filet.n > n && typeof filet.texte == "string" ? filet.texte : null;
}
