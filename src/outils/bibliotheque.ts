import { A_VOIR, journal, modifier, type Journal, type Oeuvre } from "./journal";
import { aujourdhui, decaler } from "./dates";
import { frEn, langue, tr } from "./langue";

/* Ce que « Loisirs » écrit dans la bibliothèque. Une œuvre du jour porte la date dans son « log ». */

/** Ce qui se finit en une fois : jamais « en cours ». */
export const seFinitEnUneFois = (type: string) => type == "Film" || type == "Album";
/** Ce qui se partage : on peut dire avec qui. */
export const seVoitAPlusieurs = (type: string) => ["Film", "Série", "Animé", "Jeu"].includes(type);
export const FAITE: Record<string, string> = {
  Livre: "Lu",
  Film: "Vu",
  Série: "Vue",
  Animé: "Vu",
  Jeu: "Joué",
  Album: "Écouté",
};

/** Rien d'écrit dessus : elle peut partir, ou changer d'état, d'un simple toucher. */
export const nue = (o: Oeuvre) =>
  ["Terminé", A_VOIR].includes(o.status) &&
  !Object.keys(o.log).length &&
  !Object.keys(o.vu ?? {}).length &&
  ![o.img, o.note, o.avis, o.emo, o.top, o.quand].some(Boolean);

export const statutDuJour = (place: number, jour: string, etat: string) =>
  modifier(j => {
    const o = j.lib![place];
    o.log[jour] = etat;
    o.status = etat == "Terminé" ? "Terminé" : "En cours";
    if (etat == "Terminé") {
      o.le = jour;
      // Revue : c'est cette fois-ci qui compte.
      delete o.quand;
    }
  });

/** Regardée, jouée, lue ou écoutée ce jour-là. Inconnue, elle entre dans la bibliothèque. */
export function choisirAujourdhui(
  type: string,
  voulue: Partial<Oeuvre> & { title: string },
  jour: string,
  place?: number,
  k?: string,
): Oeuvre {
  const etat = seFinitEnUneFois(type) ? "Terminé" : "Continué";
  if (place == null) {
    const { an, par, ref, title } = voulue,
      nouvelle: Oeuvre = {
        ...{ type, title, status: "En cours", log: {}, le: aujourdhui(), cree: jour },
        ...(an && { an }),
        ...(par && { par }),
        ...(ref && { ref }),
        ...(k && { k }),
      };
    modifier(j => void (j.lib ??= []).unshift(nouvelle));
    statutDuJour(0, jour, etat);
  } else {
    // Un livre rangé avant que les BD aient leur champ : la réponse d'aujourd'hui le dit mieux.
    if (k) modifier(j => void (j.lib![place].k = k));
    statutDuJour(place, jour, etat);
  }
  return journal().lib![place ?? 0];
}

/** Sans jour connu, où et avec qui se rangent ici ; les relations d'aucun jour n'en savent rien. */
const SANS_DATE = "0000-00-00";
/** La dernière fois : celle dont la fiche parle. */
export const derniereFois = (o: Oeuvre) =>
  [...Object.keys(o.log), ...Object.keys(o.vu ?? {})]
    .filter(d => d != SANS_DATE)
    .sort()
    .at(-1) ?? SANS_DATE;

/** La rencontre née de cette œuvre s'efface, sauf si une autre du même jour la porte aussi. */
function quitter(j: Journal, jour: string, nom: string, sauf: Oeuvre) {
  if (j.lib!.some(o => o != sauf && o.vu?.[jour]?.avec?.includes(nom)) || !j.meet?.[jour]) return;
  j.meet[jour] = j.meet[jour].filter(v => v.name != nom || !v.o);
}

/** Avec qui je l'ai vue : la personne compte aussi parmi celles vues ce jour-là. */
export const voirAvec = (place: number, jour: string, nom: string) =>
  modifier(j => {
    const o = j.lib![place],
      { avec = [], ...reste } = o.vu?.[jour] ?? {},
      deja = avec.includes(nom);
    (o.vu ??= {})[jour] = { ...reste, avec: deja ? avec.filter(n => n != nom) : [...avec, nom] };
    if (jour == SANS_DATE) return;
    if (deja) return quitter(j, jour, nom, o);
    const vues = ((j.meet ??= {})[jour] ??= []);
    if (!vues.some(v => v.name == nom)) vues.push({ name: nom, how: "En vrai", ok: true, o: true });
  });

export const voirOu = (place: number, jour: string, ou: string) =>
  modifier(j => {
    const vu = ((j.lib![place].vu ??= {})[jour] ??= {});
    if (vu.ou == ou) delete vu.ou;
    else vu.ou = ou;
  });

/** Elle quitte la journée ; entrée ici ce jour-là, et jamais reprise depuis, elle quitte aussi la bibliothèque. */
export const oublierAujourdhui = (place: number, jour: string) =>
  modifier(j => {
    const o = j.lib![place];
    delete o.log[jour];
    for (const nom of o.vu?.[jour]?.avec ?? []) quitter(j, jour, nom, o);
    delete o.vu?.[jour];
    const seule = !Object.keys(o.log).length;
    if (seule && o.cree == jour && !o.img && !o.top) j.lib!.splice(place, 1);
    else if (o.status == "En cours" && seule) o.status = A_VOIR;
  });

/* La date où je l'ai vue. L'année suffit ; le mois et le jour si l'on s'en souvient. */

const UNE_DATE = /^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/;
/** « 2019 », « 2019-03 » ou « 2019-03-12 » : celle qu'on a dite, sinon le dernier jour où on l'a finie. */
export function dateDe(o: Oeuvre): string | undefined {
  if (o.status != "Terminé") return undefined;
  if (UNE_DATE.test(o.quand ?? "")) return o.quand;
  return Object.keys(o.log)
    .filter(jour => o.log[jour] == "Terminé")
    .sort()
    .at(-1);
}
/** Pour trier : une année seule passe avant ses mois. */
export const dateEnNombre = (o: Oeuvre) => {
  const [, a, m = 0, d = 0] = dateDe(o)?.match(UNE_DATE) ?? [];
  return a ? +a * 10_000 + +m * 100 + +d : undefined;
};

/** « 28 déc. 2026 », « mars 2019 » ou « 2019 » ; en entier, « le 28 décembre 2026 », « aujourd'hui », « en 2019 ». */
export function direLaDate(date: string, court = false) {
  const [, a, m, d] = date.match(UNE_DATE)!;
  if (!court && date == aujourdhui()) return frEn("aujourd'hui", "today");
  if (!court && date == decaler(aujourdhui(), -1)) return frEn("hier", "yesterday");
  const nom = !m
    ? a
    : new Date(`${a}-${m}-${d ?? "15"}T12:00`).toLocaleDateString(langue(), {
        ...{ year: "numeric", month: court ? "short" : "long" },
        ...(d && { day: "numeric" }),
      });
  return court ? nom : (d ? frEn("le ", "on ") : frEn("en ", "in ")) + nom;
}
/** « vu 28 déc. 2026 » : rien si la date n'est pas connue. */
export const dateEnBref = (o: Oeuvre) => {
  const date = dateDe(o);
  return date && tr(FAITE[o.type] ?? "Vu").toLowerCase() + " " + direLaDate(date, true);
};

/** Range l'année, le mois et le jour donnés, aussi loin qu'ils ont un sens ; rien d'avenir. */
export function composerLaDate(an?: number, mois?: number, jour?: number): string | undefined {
  const maintenant = aujourdhui(),
    deux = (n: number) => String(n).padStart(2, "0");
  if (!an || an < 1900 || String(an) > maintenant.slice(0, 4)) return undefined;
  const avecMois = mois && mois <= 12 ? `${an}-${deux(mois)}` : "";
  if (!avecMois || avecMois > maintenant.slice(0, 7)) return String(an);
  const complete = jour ? `${avecMois}-${deux(jour)}` : "";
  return complete && complete <= maintenant && new Date(complete + "T12:00").getDate() == jour && jour <= 31
    ? complete
    : avecMois;
}
export const dater = (place: number, quand: string | undefined) =>
  modifier(j => {
    if (quand) j.lib![place].quand = quand;
    else delete j.lib![place].quand;
  });
