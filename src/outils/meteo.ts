import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { journal, type Ville } from "./journal";
import { langue } from "./langue";

/* Météo réelle (Open-Meteo) pour la ville choisie. Seuls le nom cherché et la position de la ville sont envoyés. */
export interface Releve {
  ville: string;
  a: number;
  degres: number;
  code: number;
  ilFaitJour: boolean;
  vent: number;
  max: number;
  min: number;
}

const MINUTE = 60_000;
/** Codes météo internationaux, icône, texte. */
const CIELS: [number[], string, string][] = [
  [[0, 1], "Soleil", "Ciel dégagé"],
  [[2], "Nuage", "Éclaircies"],
  [[3], "Nuage", "Couvert"],
  [[45, 48], "Brouillard", "Brouillard"],
  [[51, 53, 55, 56, 57], "Pluie", "Bruine"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "Pluie", "Pluie"],
  [[71, 73, 75, 77, 85, 86], "Neige", "Neige"],
  [[95, 96, 99], "Orage", "Orage"],
];

function charger(): Releve | null {
  try {
    return JSON.parse(seRappeler("meteo") ?? "null");
  } catch {
    return null;
  }
}

const meteo = creerMagasin({ releve: charger(), echec: 0 });
export const useMeteo = meteo.utiliser;
let enCours = false;

const cleDe = (ville?: Ville) => ville && ville.lat + "," + ville.lon;

async function lireJson(adresse: string) {
  const reponse = await fetch(adresse, { signal: AbortSignal.timeout(12_000) });
  if (!reponse.ok) throw Error(String(reponse.status));
  return reponse.json();
}

/** Le relevé de la ville choisie, s'il a moins de six heures. */
export const releveUtile = (releve: Releve | null, ville?: Ville) =>
  releve && releve.ville == cleDe(ville) && Date.now() - releve.a < 360 * MINUTE ? releve : null;

/** Demande un relevé s'il n'y en a pas de moins d'une demi-heure. Après un échec, attend une minute. */
export async function rafraichirMeteo() {
  const { city } = journal(),
    { releve, echec } = meteo.lire(),
    cle = cleDe(city);
  if (!city || !cle || enCours || Date.now() - echec < MINUTE) return;
  if (releve?.ville == cle && Date.now() - releve.a < 30 * MINUTE) return;
  enCours = true;
  try {
    const { current, daily } = await lireJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
        "&current=temperature_2m,weather_code,is_day,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1",
    );
    const nouveau: Releve = {
      ville: cle,
      a: Date.now(),
      degres: Math.round(current.temperature_2m),
      code: current.weather_code,
      ilFaitJour: !!current.is_day,
      vent: current.wind_speed_10m,
      max: Math.round(daily.temperature_2m_max[0]),
      min: Math.round(daily.temperature_2m_min[0]),
    };
    retenir("meteo", JSON.stringify(nouveau));
    meteo.changer({ releve: nouveau });
  } catch {
    meteo.changer({ echec: Date.now() });
  }
  enCours = false;
  // La ville a changé pendant la demande.
  if (cleDe(journal().city) != cle) void rafraichirMeteo();
}

export function choisirVille(ville: Ville, enregistrer: (ville: Ville) => void) {
  meteo.changer({ echec: 0 });
  enregistrer(ville);
  void rafraichirMeteo();
}

/** Icône et texte du ciel. Un vent fort passe devant un ciel sans pluie. */
export function ciel(releve: Releve): { icone: string; texte: string } {
  if (releve.vent >= 40 && releve.code < 4) return { icone: "Vent", texte: "Vent" };
  const [, icone, texte] = CIELS.find(([codes]) => codes.includes(releve.code)) ?? CIELS[2];
  return { icone: icone == "Soleil" && !releve.ilFaitJour ? "Sommeil" : icone, texte };
}

export interface VilleTrouvee {
  name: string;
  admin1?: string;
  admin2?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}
export async function chercherVilles(nom: string): Promise<VilleTrouvee[]> {
  const { results } = await lireJson(
    `https://geocoding-api.open-meteo.com/v1/search?count=6&format=json&language=${langue()}&name=${encodeURIComponent(nom)}`,
  );
  return results ?? [];
}
