import { lireDeLaBase, mettreDansLaBase } from "./base";
import { connaitreLImage, useAffiches } from "./affiches";
import { FICTIF, journal } from "./journal";
import { creerMagasin } from "./magasin";
import { simplifier } from "./recit";
import { laReserve, sansEdition, type Reserve } from "./reserve";
import { chercherDesAlbums, pochettesParCodes } from "./sources";

/* Les pochettes des titres de ma réserve. Chaque titre porte un code international (ISRC) : on en demande soixante d'un coup, au lieu d'un
   album à la fois. Seuls ces codes partent ; l'adresse trouvée se garde, l'image se charge quand on la regarde. */

const cle = (x: string) => simplifier(x).trim();
export const cleDePochette = (par: string, alb: string) => cle(par) + "|" + cle(sansEdition(alb));

/** Son adresse ; "" : la base ne la connaît pas par son code ; "-" : ni par son nom. */
const magasin = creerMagasin<{ toutes: Record<string, string>; lue: boolean }>({ toutes: {}, lue: false });
export function usePochette() {
  const { toutes } = magasin.utiliser(),
    { actives } = useAffiches();
  return (par = "", alb = "") => {
    const p = actives && alb ? toutes[cleDePochette(par, alb)] : undefined;
    return p && p != "-" ? p : undefined;
  };
}
async function lire() {
  if (magasin.lire().lue) return;
  const gardees = FICTIF ? undefined : await lireDeLaBase<Record<string, string>>("pochettes").catch(() => undefined);
  magasin.changer({ toutes: { ...gardees, ...magasin.lire().toutes }, lue: true });
}
function ranger(neuves: Record<string, string>) {
  const toutes = { ...magasin.lire().toutes, ...neuves };
  magasin.changer({ toutes });
  if (!FICTIF) void mettreDansLaBase("pochettes", toutes).catch(() => {});
  // Les mêmes albums, dans la bibliothèque, n'ont plus à être cherchés.
  for (const o of journal().lib ?? []) {
    const p = o.type == "Album" && !o.img && neuves[cleDePochette(o.par ?? "", o.title)];
    if (p && p != "-") connaitreLImage(o, p);
  }
}

const PAR_LOT = 60,
  /** Après un refus, puis un autre, puis un autre… */
  PATIENCE = [2_000, 4_000, 8_000, 15_000, 30_000, 60_000],
  attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));
let devant: string[] = [],
  enCours = false;

/** Ce qui manque encore : ce qu'on regarde d'abord, puis le reste. Une ligne par album. */
function aDemander(r: Reserve) {
  const { toutes } = magasin.lire(),
    vues = new Set<string>();
  return [...devant, ...Object.keys(r.titres)].flatMap(id => {
    const [, par, alb, code] = r.titres[id] ?? [],
      k = alb ? cleDePochette(par, alb) : "";
    if (!k || !code || vues.has(k) || k in toutes) return [];
    vues.add(k);
    return [{ k, code, alb }];
  });
}
/** À appeler avec les titres à l'écran. Continue seule jusqu'au bout, tant que l'app est ouverte. */
export async function chercherLesPochettes(ids: string[], actives: boolean) {
  devant = ids;
  const r = laReserve();
  if (!actives || !r || enCours) return;
  enCours = true;
  try {
    await lire();
    for (let refus = 0; refus < PATIENCE.length;) {
      const lot = aDemander(r).slice(0, PAR_LOT);
      if (!lot.length) break;
      try {
        const trouvees = await pochettesParCodes(lot.map(x => [x.code, sansEdition(x.alb)] as const));
        ranger(Object.fromEntries(lot.map(x => [x.k, trouvees[x.code] ?? ""])));
        refus = 0;
      } catch {
        await attendre(PATIENCE[refus++]);
      }
    }
    // Ceux qu'on regarde, sans code ou que leur code n'a pas donnés : par leur nom, un à un.
    for (const id of [...devant]) {
      const [, par, alb, code] = r.titres[id] ?? [],
        k = alb ? cleDePochette(par, alb) : "",
        // Un fichier sans codes : rien n'a encore été demandé.
        deja = magasin.lire().toutes[k] ?? (code ? "-" : "");
      if (!k || deja) continue;
      const albums = await chercherDesAlbums(sansEdition(alb) + " " + par, 2).catch(() => null);
      if (!albums) break;
      const lui = albums.find(a => cle(a.nom) == cle(sansEdition(alb)) && (!a.par[0] || cle(a.par[0]) == cle(par)));
      ranger({ [k]: lui?.img || "-" });
    }
  } finally {
    enCours = false;
  }
}
/** Au démarrage : celles qu'on a déjà, sans rien demander. */
export const chargerLesPochettes = lire;
