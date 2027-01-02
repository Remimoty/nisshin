import { lireCsv } from "./csv";
import { aujourdhui } from "./dates";
import { A_VOIR, modifier, type Journal, type Oeuvre } from "./journal";
import { instrumentHabituel, memeMorceau } from "./morceaux";
import { simplifier } from "./recit";
import {
  LIKES,
  sansEdition,
  type Destination,
  type ListeDeReserve,
  type Reserve,
  type TitreDeReserve,
} from "./reserve";

/* Lire le fichier que TuneMyMusic tire de Tidal (ou d'un autre service : les colonnes sont les mêmes), deviner où va chaque playlist, et
   n'apporter que ce qui est nouveau. */

const cle = (x: string) => simplifier(x).trim();

/** Un titre et son artiste, quelle que soit l'édition. */
const nomDuTitre = ([t, par]: TitreDeReserve) => cle(sansEdition(t)) + "|" + cle(par);

/**
 * Un service change parfois le numéro d'un titre, et un autre service a les siens. Le même titre garde ici son ancien numéro : ce que
 * j'en avais décidé, l'ôter ou le jouer, tient toujours.
 */
export function reprendreLesNumeros(r: Reserve, avant: Reserve | null, otes: string[] = []): Reserve {
  if (!avant) return r;
  const parCode = new Map<string, string>(),
    parNom = new Map<string, string>(),
    ote = new Set(otes),
    /** Dans chaque playlist, le numéro que ce titre y portait : il passe avant un jumeau rangé ailleurs, ou que j'ai ôté. */
    parListe = new Map(
      avant.listes.map(({ n, ids }) => {
        const siens = new Map<string, string>();
        for (const id of ids) {
          const nom = nomDuTitre(avant.titres[id]),
            la = siens.get(nom);
          if (!la || ote.has(n + "|" + la)) siens.set(nom, id);
        }
        return [n, siens] as const;
      }),
    );
  for (const [id, x] of Object.entries(avant.titres)) {
    if (x[3] && !parCode.has(x[3])) parCode.set(x[3], id);
    if (!parNom.has(nomDuTitre(x))) parNom.set(nomDuTitre(x), id);
  }
  const titres: Reserve["titres"] = {},
    ancien = (id: string, n: string) => {
      const x = r.titres[id],
        nom = nomDuTitre(x),
        garde =
          parListe.get(n)?.get(nom) ??
          (id in avant.titres ? id : ((x[3] && parCode.get(x[3])) ?? parNom.get(nom) ?? id));
      titres[garde] = x;
      return garde;
    },
    parAlbum = new Map(avant.albums.map(([id, t, par]) => [nomDuTitre([t, par, ""]), id]));
  return {
    ...r,
    listes: r.listes.map(({ n, ids }) => ({ n, ids: [...new Set(ids.map(id => ancien(id, n)))] })),
    titres,
    albums: r.albums.map(([id, t, par]) => [parAlbum.get(nomDuTitre([t, par, ""])) ?? id, t, par]),
  };
}

/** Le même morceau est parfois deux fois dans une playlist, pris sur un single et sur l'album : une seule ligne suffit, celle que je n'ai pas
 *  ôtée. */
export function sansDoubles(r: Reserve, otes: string[] = []): Reserve {
  const ote = new Set(otes);
  return {
    ...r,
    listes: r.listes.map(({ n, ids }) => {
      const gardes = new Map<string, string>();
      for (const id of ids) {
        const nom = nomDuTitre(r.titres[id]),
          la = gardes.get(nom);
        if (!la || (ote.has(n + "|" + la) && !ote.has(n + "|" + id))) gardes.set(nom, id);
      }
      return { n, ids: [...gardes.values()] };
    }),
  };
}

/** Rien si ce n'est pas un tel fichier. */
export function lireLeFichier(texte: string): Reserve | null {
  const [entetes = [], ...lignes] = lireCsv(texte),
    noms = entetes.map(e => cle(e)),
    place = (motif: RegExp) => noms.findIndex(n => motif.test(n)),
    [T, P, A, L, G, I, C] = [
      ...[place(/^track name$/), place(/^artist name$/), place(/^album$/), place(/^playlist name$/), place(/^type$/)],
      place(/ id$/),
      place(/^isrc$/),
    ];
  if ([T, P, L, G].some(i => i < 0)) return null;
  const r: Reserve = { le: aujourdhui(), titres: {}, listes: [], albums: [], artistes: [] },
    listes = new Map<string, Set<string>>();
  for (const l of lignes) {
    const t = l[T]?.trim(),
      par = l[P]?.trim() ?? "",
      alb = l[A]?.trim() ?? "",
      // Sans numéro, le titre et l'artiste en tiennent lieu.
      id = l[I]?.trim() || cle(t + " " + par);
    if (!t) continue;
    if (l[G] == "Artist") r.artistes.push(t);
    else if (l[G] == "Album") r.albums.push([id, t, par]);
    else {
      const n = l[G] == "Favorite" ? LIKES : l[L]?.trim() || "?";
      const code = l[C]?.trim().toUpperCase() ?? "";
      r.titres[id] = /^[A-Z0-9]{12}$/.test(code) ? [t, par, alb, code] : [t, par, alb];
      if (!listes.has(n)) listes.set(n, new Set());
      listes.get(n)!.add(id);
    }
  }
  r.listes = [...listes].map(([n, ids]) => ({ n, ids: [...ids] }));
  return r.listes.length || r.albums.length || r.artistes.length ? r : null;
}

/** La part d'un même artiste à partir de laquelle une playlist est « la sienne ». */
const PART = 0.8;
/** L'artiste à qui une playlist est consacrée, même sous un surnom : « A7X », « NBT ». */
export function artisteDe(r: Reserve, { n, ids }: ListeDeReserve): string | undefined {
  if (n == LIKES) return;
  const fois = new Map<string, number>();
  for (const id of ids) {
    const par = r.titres[id]?.[1];
    if (par) fois.set(par, (fois.get(par) ?? 0) + 1);
  }
  const [premier] = [...fois].sort((a, b) => b[1] - a[1]);
  if (!premier || premier[1] / ids.length < PART) return;
  // Un ou deux titres ne prouvent rien : il faut aussi que le nom le dise.
  const initiales = cle(premier[0])
      .split(" ")
      .map(m => m[0])
      .join(""),
    dit = cle(n) == cle(premier[0]) || cle(n) == initiales;
  return ids.length > 2 || dit ? premier[0] : undefined;
}
const A_APPRENDRE = /\b(?:riffs?|guitare?|learn|learning|apprendre|a apprendre|practice|tabs?|solos?)\b/;
/** Une première idée, à confirmer. */
export const deviner = (r: Reserve, liste: ListeDeReserve): Destination =>
  artisteDe(r, liste) ? "pref" : A_APPRENDRE.test(cle(liste.n)) ? "apprendre" : "ambiance";

export type SortDUnAlbum = "fait" | "envie" | "non";
/** Un album dont j'aime des titres, je l'ai sans doute écouté ; sinon, il attend. */
export function devinerLAlbum(r: Reserve, [, titre, par]: Reserve["albums"][number]): SortDUnAlbum {
  const la = cle(sansEdition(titre)),
    lui = cle(par);
  return Object.values(r.titres).some(([, p, a]) => cle(p) == lui && cle(sansEdition(a)) == la) ? "fait" : "envie";
}
const memeAlbum = (o: Oeuvre, titre: string, par: string) =>
  o.type == "Album" &&
  cle(sansEdition(o.title)) == cle(sansEdition(titre)) &&
  (!o.par || !par || cle(o.par) == cle(par));

export interface Nouveautes {
  listes: ListeDeReserve[];
  albums: Reserve["albums"];
  artistes: string[];
  /** Titres ajoutés à des playlists déjà connues, et titres qui les ont quittées. */
  ajoutes: number;
  partis: number;
  /** Playlists absentes du nouveau fichier. */
  disparues: ListeDeReserve[];
}
export function comparer(avant: Reserve | null, r: Reserve, j: Journal): Nouveautes {
  const dest = j.reserve?.dest ?? {},
    vus = new Set(j.reserve?.vus),
    anciennes = new Map(avant?.listes.map(l => [l.n, new Set(l.ids)])),
    neuves = new Map(r.listes.map(l => [l.n, new Set(l.ids)]));
  let ajoutes = 0,
    partis = 0;
  for (const [n, ids] of neuves) {
    const la = anciennes.get(n);
    if (la) ajoutes += [...ids].filter(id => !la.has(id)).length;
    if (la) partis += [...la].filter(id => !ids.has(id)).length;
  }
  return {
    listes: r.listes.filter(l => l.n != LIKES && !(l.n in dest)),
    albums: r.albums.filter(([id, t, par]) => !vus.has("album|" + id) && !j.lib?.some(o => memeAlbum(o, t, par))),
    artistes: r.artistes.filter(a => !vus.has("artiste|" + cle(a))),
    ajoutes,
    partis,
    disparues: avant?.listes.filter(l => !neuves.has(l.n)) ?? [],
  };
}
/** Le nouveau fichier, avec les playlists qu'il n'a pas et qu'on veut garder. */
export function completer(r: Reserve, avant: Reserve | null, aGarder: ListeDeReserve[]): Reserve {
  if (!avant || !aGarder.length) return r;
  return {
    ...r,
    titres: { ...Object.fromEntries(aGarder.flatMap(l => l.ids).map(id => [id, avant.titres[id]])), ...r.titres },
    listes: [...r.listes, ...aGarder],
  };
}

export interface Reponses {
  dest: Record<string, Destination>;
  albums?: Record<string, SortDUnAlbum>;
  /** Ceux que je ne veux pas parmi mes artistes. */
  sansEux?: string[];
}
/** Range selon mes réponses. Ce qui a déjà été rangé, puis supprimé, ne revient pas. */
export function ranger(r: Reserve, { dest, albums = {}, sansEux = [] }: Reponses) {
  modifier(j => {
    const c = (j.reserve ??= {}),
      faits = new Set(c.faits),
      vus = new Set(c.vus),
      otes = new Set(c.ote);
    c.dest = { ...c.dest, ...dest };
    const morceaux = (j.morceaux ??= []),
      instrument = instrumentHabituel(j),
      neufs: typeof morceaux = [];
    for (const { n, ids } of r.listes) {
      const ou = c.dest[n];
      if (ou != "apprendre" && ou != "joue" && ou != "adore") continue;
      const cote = ou == "adore" ? "e" : "j";
      for (const id of ids) {
        const x = r.titres[id];
        if (!x || faits.has(cote + "|" + id) || otes.has(n + "|" + id)) continue;
        faits.add(cote + "|" + id);
        const voulu = { t: x[0], ...(x[1] && { par: x[1] }), ...(x[2] && { alb: sansEdition(x[2]) }) };
        let m = morceaux.find(m => memeMorceau(m, voulu)) ?? neufs.find(m => memeMorceau(m, voulu));
        // Son numéro vient du fichier : lu aussi sur l'ordinateur, c'est le même morceau et non un second.
        if (!m) neufs.push((m = { id: "lu-" + id, ...voulu }));
        if (cote == "e") m.e = true;
        else m.j ??= [{ i: instrument, n: ou == "joue" ? 2 : 0 }];
      }
    }
    morceaux.unshift(...neufs);
    const lib = (j.lib ??= []);
    for (const [id, titre, par] of r.albums) {
      const sort = albums[id];
      if (!sort) continue;
      vus.add("album|" + id);
      if (sort == "non" || lib.some(o => memeAlbum(o, titre, par))) continue;
      // Sans date d'entrée : sinon le mois compterait cinquante nouveautés.
      lib.push({
        ...{ type: "Album", title: sansEdition(titre), status: sort == "envie" ? A_VOIR : "Terminé", log: {} },
        ...(par && { par }),
      });
    }
    for (const a of r.artistes) vus.add("artiste|" + cle(a));
    for (const a of sansEux) otes.add("artiste|" + cle(a));
    c.faits = [...faits];
    c.vus = [...vus];
    c.ote = [...otes];
    for (const k of ["faits", "vus", "ote"] as const) if (!c[k]!.length) delete c[k];
    if (!morceaux.length) delete j.morceaux;
    if (!lib.length) delete j.lib;
  });
}
