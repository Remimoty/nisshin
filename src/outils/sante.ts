import { aujourdhui, decaler, enJour, heureEtMinute } from "./dates";
import { FICTIF, journal, modifier, reponses, type Journal } from "./journal";
import { creerMagasin } from "./magasin";
import { montre } from "./panneaux";
import { brancher, relireLeTelephone, telephone } from "./telephone";

/* Le sommeil et les pas que la montre range dans Health Connect, versés dans les cases du journal prévues pour eux.
   Ce que la personne écrit, corrige ou efface n'est jamais repris : la montre ne touche qu'aux cases vides et aux siennes. */

interface Lu {
  /** Les sommeils : début et fin, en instants. */
  nuits?: { d: number; f: number }[];
  /** Le total de chaque jour. */
  pas?: Record<string, number>;
  erreur?: string;
}
const COUCHER = "Heure du coucher",
  REVEIL = "Heure du réveil",
  PAS = "Pas",
  THEME: Record<string, string> = { [COUCHER]: "som", [REVEIL]: "som", [PAS]: "spo" },
  /** Une semaine sans ouvrir l'app se rattrape. */
  JOURS = 7,
  MINUTE = 60_000,
  /** Se lever un moment ne coupe pas la nuit en deux ; une sieste n'est pas une nuit. */
  PAUSE = 60 * MINUTE,
  SIESTE = 120 * MINUTE;

const sante = creerMagasin({ lu: null as Lu | null });
export const useSante = () => sante.utiliser().lu;
export const etatDeLaSante = () => telephone?.santeEtat?.() ?? "absent";

/** Le plus long sommeil terminé chaque jour. */
function nuitsParJour(nuits: { d: number; f: number }[]) {
  const suites: { d: number; f: number }[] = [];
  for (const { d, f } of nuits.toSorted((a, b) => a.d - b.d)) {
    const avant = suites.at(-1);
    if (avant && d - avant.f <= PAUSE) avant.f = Math.max(avant.f, f);
    else suites.push({ d, f });
  }
  const parJour: Record<string, { d: number; f: number }> = {};
  for (const n of suites) {
    const jour = enJour(new Date(n.f));
    if (n.f - n.d >= SIESTE && !(parJour[jour] && parJour[jour].f - parJour[jour].d >= n.f - n.d)) parJour[jour] = n;
  }
  return parJour;
}

function valeursDe({ nuits = [], pas = {} }: Lu) {
  const parJour = nuitsParJour(nuits),
    valeurs: [jour: string, champ: string, valeur: string | number][] = [];
  for (let i = 0; i < JOURS; i++) {
    const jour = decaler(aujourdhui(), -i),
      nuit = parJour[jour];
    if (nuit) valeurs.push([jour, COUCHER, heureEtMinute(nuit.d)], [jour, REVEIL, heureEtMinute(nuit.f)]);
    if (pas[jour] > 0) valeurs.push([jour, PAS, pas[jour]]);
  }
  return valeurs;
}

/** Case jamais remplie, ou qui contient encore ce que la montre y avait mis. */
function libre(j: Journal, jour: string, champ: string) {
  const ecrit = reponses(j, jour, THEME[champ])[champ],
    donne = j.montre?.[jour]?.[champ];
  return ecrit === donne;
}

function verser(lu: Lu) {
  const j = journal(),
    nouvelles = valeursDe(lu).filter(
      ([jour, champ, valeur]) => libre(j, jour, champ) && j.montre?.[jour]?.[champ] !== valeur,
    );
  if (!nouvelles.length) return;
  modifier(j => {
    for (const [jour, champ, valeur] of nouvelles) {
      ((j.d[jour] ??= {})[THEME[champ]] ??= {})[champ] = valeur;
      ((j.montre ??= {})[jour] ??= {})[champ] = valeur;
    }
  });
}

brancher("sante", texte => {
  const lu = JSON.parse(texte) as Lu;
  sante.ecrire({ lu });
  // Les réglages ont pu changer pendant la lecture.
  if (!FICTIF && montre(journal(), "sante")) verser(lu);
});

/** À l'ouverture, à chaque retour dans l'app, et dès que l'accès est donné. La réponse arrive par sante(). */
export function lireLaSante() {
  if (!FICTIF && montre(journal(), "sante") && etatDeLaSante() == "ok") telephone!.santeLire!();
}

export function autoriserLaSante() {
  telephone!.santeAutoriser!();
  relireLeTelephone();
}

/** La dernière nuit et les pas reçus, pour voir d'un coup d'œil si la montre transmet. */
export function dernierRecu({ nuits = [], pas = {} }: Lu) {
  const parJour = nuitsParJour(nuits),
    nuit = Object.keys(parJour).sort().at(-1),
    jourDesPas = Object.keys(pas).sort().at(-1);
  return {
    nuit: nuit && { jour: nuit, d: parJour[nuit].d, f: parJour[nuit].f },
    pas: jourDesPas && { jour: jourDesPas, n: pas[jourDesPas] },
  };
}
