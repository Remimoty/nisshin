import { TOUS_LES_CHAMPS, type TypeDeChamp } from "../donnees/themes";
import { lireNaissance } from "./anniversaires";
import { avecPrenom, CLES_DE_STYLE, type Journal } from "./journal";

/* Une sauvegarde vient d'un fichier : elle peut être abîmée ou trafiquée. On ne reprend que ce que l'app sait lire,
   sinon un seul champ de travers empêcherait l'app de s'ouvrir. Chaque convertisseur rend la valeur, ou undefined pour l'écarter. */
type Convertisseur = (valeur: unknown, cle: string) => unknown;

const estObjet = (x: unknown): x is Record<string, unknown> => !!x && typeof x == "object" && !Array.isArray(x),
  estTexte = (x: unknown) => typeof x == "string",
  estNombre = (x: unknown) => Number.isFinite(x),
  estSimple = (x: unknown) => estTexte(x) || estNombre(x) || typeof x == "boolean",
  estJour = (cle: string) => /^\d{4}-\d\d-\d\d$/.test(cle),
  estMois = (cle: string) => /^\d{4}-\d\d$/.test(cle);

const siBon =
    (test: (x: unknown) => boolean): Convertisseur =>
    x =>
      test(x) ? x : undefined,
  texte = siBon(estTexte),
  nombre = siBon(estNombre),
  textes: Convertisseur = x => (Array.isArray(x) ? x.filter(estTexte) : undefined);

/** Garde les entrées d'un objet que le convertisseur accepte. */
function trier(objet: unknown, convertir: Convertisseur, cleAcceptee: (cle: string) => boolean = () => true) {
  const garde: Record<string, unknown> = {};
  if (!estObjet(objet)) return garde;
  for (const [cle, valeur] of Object.entries(objet)) {
    if (["__proto__", "constructor", "prototype"].includes(cle) || !cleAcceptee(cle)) continue;
    const bonne = convertir(valeur, cle);
    if (bonne !== undefined) garde[cle] = bonne;
  }
  return garde;
}

const aPlat = (x: unknown) => trier(x, siBon(estSimple)),
  objet =
    (convertir: Convertisseur, cleAcceptee?: (cle: string) => boolean): Convertisseur =>
    x =>
      estObjet(x) ? trier(x, convertir, cleAcceptee) : undefined,
  objetSimple = objet(siBon(estSimple)),
  parJour = (convertir: Convertisseur) => objet(convertir, estJour),
  /** Une liste d'objets simples, où ces textes sont obligatoires. */
  liste =
    (...obligatoires: string[]): Convertisseur =>
    x =>
      Array.isArray(x)
        ? x.filter(e => estObjet(e) && obligatoires.every(cle => estTexte(e[cle]) && e[cle])).map(aPlat)
        : undefined;

const typesDuChamp = (nom: string) =>
  new Set<TypeDeChamp>(TOUS_LES_CHAMPS.filter(c => c.champ.nom == nom).map(c => c.champ.type));

/** Réponse d'un champ : une liste seulement là où l'app attend une liste. */
const reponse: Convertisseur = (valeur, nom) => {
  const types = typesDuChamp(nom);
  if (Array.isArray(valeur))
    return (["note", "nombre", "duree", "poids"] as const).some(t => types.has(t)) ? undefined : textes(valeur, nom);
  if (!estSimple(valeur)) return undefined;
  if (types.size == 1 && types.has("choixMultiple")) return estTexte(valeur) ? [valeur] : undefined;
  return valeur;
};

const reglageDeStyle: Convertisseur = (valeur, cle) => {
  if (cle == "hue") return Array.isArray(valeur) && valeur.length == 2 && valeur.every(estNombre) ? valeur : undefined;
  if (["bw", "op", "fs", "fw", "pn", "pe", "pv"].includes(cle)) return nombre(valeur, cle);
  return estTexte(valeur) && /^[a-z]*$|^[01]$/.test(valeur as string) ? valeur : undefined;
};

/** Une image contenue dans la sauvegarde, jamais une adresse. */
export const estImage = (x: unknown) => /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(String(x));

const estAnnee = (x: unknown) => Number.isInteger(x) && (x as number) > 1700 && (x as number) < 2200,
  /** Les parents et les couples d'une personne, ou les miens. */
  famille = (e: Record<string, unknown>) => ({
    ...(Array.isArray(e.freres) && { freres: textes(e.freres, "") as string[] }),
    ...(Array.isArray(e.pas) && { pas: textes(e.pas, "") as string[] }),
    ...(Array.isArray(e.parents) && { parents: (textes(e.parents, "") as string[]).slice(0, 2) }),
    ...(Array.isArray(e.couples) && {
      couples: e.couples
        .filter(c => estObjet(c) && estTexte(c.avec) && c.avec)
        .map(c => ({
          avec: c.avec,
          ...(estAnnee(c.de) && { de: c.de }),
          ...(estAnnee(c.a) && { a: c.a }),
          ...(c.fini === true && { fini: true }),
        })),
    }),
  });
const personnes: Convertisseur = x =>
  Array.isArray(x)
    ? x
        .filter(e => estObjet(e) && estTexte(e.name) && e.name)
        .map(e => {
          const { img, ico, prio, tait, anniv, ne, g, cache, ...reste } = aPlat(e);
          return {
            ...trier(reste, texte),
            ...famille(e),
            ...(estAnnee(ne) && { ne }),
            ...((g == "f" || g == "h") && { g }),
            ...(cache === true && { cache }),
            ...(estImage(img) && { img }),
            ...(estTexte(ico) && String(ico).length < 12 && { ico }),
            ...(estNombre(prio) && { prio }),
            ...(tait === true && { tait }),
            ...(estTexte(anniv) && lireNaissance(anniv as string).jour && { anniv }),
          };
        })
    : undefined;

const bibliotheque: Convertisseur = x =>
  Array.isArray(x)
    ? x
        .filter(e => estObjet(e) && estTexte(e.title) && estTexte(e.type) && estTexte(e.status))
        .map(e => {
          const { img, ...reste } = aPlat(e);
          return {
            ...reste,
            ...(estImage(img) && { img }),
            log: aPlat(e.log),
            ...(estObjet(e.vu) && {
              vu: trier(
                e.vu,
                v =>
                  estObjet(v)
                    ? {
                        ...(estTexte(v.ou) && { ou: v.ou }),
                        ...(Array.isArray(v.avec) && { avec: textes(v.avec, "") }),
                      }
                    : undefined,
                estJour,
              ),
            }),
          };
        })
    : undefined;

const habitudes: Convertisseur = x =>
  Array.isArray(x)
    ? x
        .filter(e => estObjet(e) && estTexte(e.id) && e.id && estTexte(e.nom) && estTexte(e.ico) && estNombre(e.fois))
        .map(e => {
          const { fois, but, pas, ...reste } = aPlat(e);
          return {
            ...trier(reste, texte),
            fois: Math.max(1, Math.min(7, Math.round(fois as number))),
            ...((but as number) > 0 && { but, pas: (pas as number) > 0 ? pas : 1 }),
          };
        })
    : undefined;

const ville: Convertisseur = x =>
  estObjet(x) && estTexte(x.name) && estNombre(x.lat) && estNombre(x.lon)
    ? { name: x.name, lat: x.lat, lon: x.lon }
    : undefined;

/** Les nombres bornés d'une roue : huit notes de 0 à 10. */
const huitNotes = siBon(x => Array.isArray(x) && x.length == 8 && x.every(n => estNombre(n) && n >= 0 && n <= 10));
const PLANNER: Record<string, Convertisseur> = {
  obj: x =>
    Array.isArray(x)
      ? x
          .filter(o => estObjet(o) && [o.id, o.nom].every(estTexte) && Array.isArray(o.etapes))
          .map(o => ({
            ...trier(o, texte),
            ...(estObjet(o.log) && { log: trier(o.log, texte, estJour) }),
            etapes: liste("x")(o.etapes, ""),
          }))
      : undefined,
  roue: objet(x => trier(x, huitNotes, cle => cle == "a" || cle == "b"), estMois),
  pays: objet(siBon(x => x == "r" || x == "v")),
  regions: objet(siBon(x => x == "r" || x == "v")),
  mots: textes,
  mot: texte,
  reveil: siBon(x => x === true),
  ja: objet(texte),
  regles: objet(texte),
  releves: x =>
    Array.isArray(x)
      ? x
          .filter(r => estObjet(r) && [r.id, r.le].every(estTexte) && estJour(r.le as string))
          .map(r => ({
            ...{ id: r.id, le: r.le },
            mois: (Array.isArray(r.mois) ? r.mois : []).filter((m: unknown) => estTexte(m) && estMois(m as string)),
            louches: (Array.isArray(r.louches) ? r.louches : []).filter(
              (l: unknown) => Array.isArray(l) && estTexte(l[0]) && estMois(l[0]) && estTexte(l[1]) && estNombre(l[2]),
            ),
            avoirs: estObjet(r.avoirs) ? trier(r.avoirs, nombre, estMois) : {},
          }))
      : undefined,
  ne: x =>
    estObjet(x) && estTexte(x.j) && estJour(x.j as string)
      ? {
          ...trier(x, texte, cle => ["j", "h", "v", "f"].includes(cle)),
          ...(estNombre(x.la) && estNombre(x.lo) && { la: x.la, lo: x.lo }),
        }
      : undefined,
  sans: textes,
  env: x =>
    Array.isArray(x)
      ? x
          .filter(e => estObjet(e) && estTexte(e.nom) && e.nom && (e.max as number) >= 0)
          .map(({ nom, max, ico }) => ({ nom, max, ...(estTexte(ico) && String(ico).length < 12 && { ico }) }))
      : undefined,
  suivis: textes,
  avoirs: objet(
    siBon(n => (n as number) >= 0 && estNombre(n)),
    estMois,
  ),
  fixes: x =>
    Array.isArray(x)
      ? x
          .filter(f => estObjet(f) && [f.id, f.x, f.c].every(estTexte) && [f.n, f.jour].every(estNombre))
          .filter(
            f => estTexte(f.depuis) && estMois(f.depuis) && (f.fin == null || (estTexte(f.fin) && estMois(f.fin))),
          )
          .map(aPlat)
      : undefined,
  pasSoins: textes,
  bingo: objet(
    x =>
      Array.isArray(x)
        ? x
            .slice(0, 25)
            .map(c => (estObjet(c) && estTexte(c.t) ? { t: c.t, ...(c.ok === true && { ok: true }) } : { t: "" }))
        : undefined,
    cle => /^\d{4}$/.test(cle),
  ),
  soins: x =>
    Array.isArray(x)
      ? x
          .filter(s => estObjet(s) && [s.id, s.d].every(c => estTexte(c) && c) && estTexte(s.j) && estJour(s.j))
          .map(s => {
            const { n, r, dans, b, h, ...reste } = aPlat(s);
            return {
              ...trier(reste, texte, cle => ["id", "j", "d", "p", "x", "a"].includes(cle)),
              ...(/^\d\d:\d\d$/.test(String(h)) && { h }),
              ...((n as number) > 0 && { n }),
              ...((r as number) > 0 && { r }),
              ...((dans as number) > 0 && { dans: Math.round(dans as number) }),
              ...(b === true && { b }),
            };
          })
      : undefined,
  ops: x =>
    Array.isArray(x)
      ? x
          .filter(o => estObjet(o) && [o.id, o.x, o.c].every(estTexte) && estNombre(o.n))
          .filter(o => estTexte(o.j) && estJour(o.j))
          .map(aPlat)
      : undefined,
};

const FORME: Record<string, Convertisseur> = {
  d: parJour(objet(objet(reponse))),
  w: x => trier(x, nombre, estMois),
  o: parJour(textes),
  demi: parJour(objet(x => (Array.isArray(x) && x.length == 2 ? x.map(m => textes(m, "") ?? []) : undefined))),
  fois: parJour(
    objet(x =>
      Array.isArray(x)
        ? x
            .filter(f => estObjet(f) && estTexte(f.id) && f.id && estObjet(f.r))
            .map(f => ({
              ...trier(f, texte, cle => ["id", "o", "w", "h", "c"].includes(cle)),
              ...(Array.isArray(f.avec) && { avec: textes(f.avec, "") }),
              r: trier(f.r, reponse),
            }))
        : undefined,
    ),
  ),
  told: parJour(liste("t", "x")),
  meet: parJour(liste("name")),
  why: parJour(objet(objetSimple)),
  end: parJour(objetSimple),
  quiz: parJour(objetSimple),
  appris: parJour(liste("c", "r")),
  quetes: parJour(x =>
    estObjet(x) && estTexte(x.q) && ["vue", "oui", "fait", "non"].includes(x.e as string)
      ? { q: x.q, e: x.e, ...((x.n as number) > 0 && { n: x.n }) }
      : undefined,
  ),
  nfc: liste("id", "nom", "s"),
  nfcLu: nombre,
  like: objetSimple,
  mem: objet(textes),
  people: personnes,
  moi: x => (estObjet(x) ? { ...famille(x), ...((x.g == "f" || x.g == "h") && { g: x.g }) } : undefined),
  artistes: objet(x =>
    estObjet(x) && estTexte(x.n) && x.n
      ? {
          n: x.n,
          ...(estNombre(x.note) && { note: x.note }),
          ...(estNombre(x.top) && { top: x.top }),
          ...(x.s === true && { s: true }),
        }
      : undefined,
  ),
  reserve: x =>
    estObjet(x)
      ? {
          ...(estObjet(x.dest) && {
            dest: trier(x.dest, d =>
              ["pref", "apprendre", "joue", "adore", "ambiance", "non"].includes(d as string) ? d : undefined,
            ),
          }),
          ...Object.fromEntries(
            ["ote", "vus", "faits"].flatMap(c => (Array.isArray(x[c]) ? [[c, textes(x[c], c)]] : [])),
          ),
        }
      : undefined,
  vitrine: textes,
  morceaux: x =>
    Array.isArray(x)
      ? x
          .filter(m => estObjet(m) && [m.id, m.t].every(c => estTexte(c) && c))
          .map(m => ({
            ...trier(m, texte, cle => ["id", "t", "par", "alb", "an", "x", "coince", "tab"].includes(cle)),
            ...trier(m, nombre, cle => ["note", "top", "bpm", "vise"].includes(cle)),
            ...(m.e === true && { e: true }),
            ...(estImage(m.img) && { img: m.img }),
            ...(estObjet(m.log) && { log: trier(m.log, nombre, estJour) }),
            ...(Array.isArray(m.j) && {
              j: m.j
                .filter(
                  (k: unknown): k is Record<string, unknown> =>
                    estObjet(k) && estTexte(k.i) && [0, 1, 2, 3].includes(k.n as number),
                )
                .map((k: Record<string, unknown>) => ({
                  ...{ i: k.i, n: k.n },
                  ...(estTexte(k.a) && k.a && { a: k.a }),
                  ...((k.capo as number) > 0 && { capo: k.capo }),
                })),
            }),
          }))
      : undefined,
  instruments: x =>
    Array.isArray(x)
      ? x
          .filter(i => estObjet(i) && [i.id, i.s].every(c => estTexte(c) && c))
          .map(i => ({
            ...trier(i, texte, cle => ["id", "s", "nom"].includes(cle)),
            ...((i.cordes as number) > 0 && { cordes: i.cordes }),
            ...(estImage(i.img) && { img: i.img }),
          }))
      : undefined,
  pasProches: textes,
  lib: bibliotheque,
  hab: habitudes,
  graines: liste("id", "x"),
  sortes: textes,
  autre: parJour(texte),
  tops: objet(nombre),
  hd: parJour(objet(nombre)),
  dec: parJour(texte),
  jours: parJour(siBon(x => x == "t" || x == "e" || x == "l")),
  boulot: textes,
  sem: parJour(texte),
  wid: x =>
    Array.isArray(x)
      ? x
          .filter(w => estObjet(w) && [w.id, w.forme, w.fond].every(estTexte) && Array.isArray(w.dans))
          .map(w => ({ ...trier(w, texte), dans: textes(w.dans, "") }))
          .slice(0, 6)
      : undefined,
  annees: objet(
    siBon(a => estObjet(a) && estTexte(a.x)),
    cle => /^\d{4}$/.test(cle),
  ),
  reves: objet(textes, cle => cle == "non" || cle == "mots"),
  capsule: siBon(x => estObjet(x) && estTexte(x.x) && [x.le, x.ouvre].every(d => estTexte(d) && estJour(d as string))),
  essai: siBon(
    x =>
      estObjet(x) &&
      [x.h, x.m].every(estTexte) &&
      estTexte(x.debut) &&
      estJour(x.debut as string) &&
      (x.n as number) > 0 &&
      (x.n as number) < 400,
  ),
  voyages: x =>
    Array.isArray(x)
      ? x
          .filter(v => estObjet(v) && [v.id, v.nom, v.du, v.au].every(estTexte) && estJour(v.du as string))
          .filter(v => estJour(v.au) && v.du <= v.au)
          .map(({ id, nom, du, au }) => ({ id, nom, du, au }))
      : undefined,
  plan: x =>
    trier(
      x,
      (valeur, cle) => PLANNER[cle](valeur, cle),
      cle => Object.hasOwn(PLANNER, cle),
    ),
  montre: parJour(objet(siBon(x => estTexte(x) || estNombre(x)))),
  pan: objet(siBon(x => x == "0" || x == "1" || x == "2")),
  city: ville,
  lang: siBon(x => x == "fr" || x == "en"),
  preset: objet(reglageDeStyle, cle => (CLES_DE_STYLE as string[]).includes(cle)),
  ...Object.fromEntries(
    [
      "name",
      "draft",
      "presente",
      "titres",
      "mur",
      "cases",
      "playlist",
      "mus",
      "air",
      "clic",
      "intro",
      "hr",
      "noms",
      "univ",
      "univOn",
    ].map(cle => [cle, texte]),
  ),
  ...Object.fromEntries(CLES_DE_STYLE.map(cle => [cle, reglageDeStyle])),
};

/** Lit une sauvegarde de la version 1 ou 2. null si ce n'en est pas une. */
export function lireSauvegarde(contenu: string): Journal | null {
  try {
    const lu: unknown = JSON.parse(contenu);
    if (!estObjet(lu) || !estObjet(lu.d)) return null;
    const propre = trier(
      lu,
      (valeur, cle) => FORME[cle](valeur, cle),
      cle => Object.hasOwn(FORME, cle),
    );
    return avecPrenom({ w: {}, ...propre } as unknown as Journal);
  } catch {
    return null;
  }
}
