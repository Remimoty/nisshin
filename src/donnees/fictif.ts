import { aujourdhui, decaler, moisDe, moisPrecedent } from "../outils/dates";
import {
  A_VOIR,
  type Depense,
  type Journal,
  type Oeuvre,
  type Personne,
  type Planner,
  type Reponses,
} from "../outils/journal";
import { SERIES } from "./series";

/* Un an de journal inventé, pour voir l'app remplie. Personne ici n'existe. Le hasard est toujours le même. */

/** « Au début », « À six mois », « À un an » : ce qu'on voit change avec le temps. */
export const AGES = { debut: 14, sixMois: 183, unAn: 400 };
export type Age = keyof typeof AGES;

export function inventer(age: Age = "unAn"): Journal {
  const JOURS = AGES[age];
  let graine = 7;
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647,
    entre = (a: number, b: number) => Math.round(a + alea() * (b - a)),
    un = <T>(liste: T[]): T => liste[Math.floor(alea() * liste.length)],
    note = (x: number) => Math.max(1, Math.min(10, Math.round(x + (alea() - 0.5) * 2))),
    heure = (minutes: number) => {
      const m = (minutes + 1440) % 1440;
      return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
    },
    fin = aujourdhui();
  const j: Journal = {
    ...{ d: {}, w: {}, name: "", meet: {}, told: {}, why: {}, end: {}, hd: {}, dec: {} },
    // Un anniversaire dans trois jours, pour le voir partout.
    moi: { parents: ["Hélène", "Bernard"] },
    people: PERSONNES.map(p => (p.name == "Julie" ? { ...p, anniv: "1998-" + decaler(fin, 3).slice(5) } : p)),
    lib: bibliotheque(fin),
    hab: [
      { id: "f1", ico: "lotus", nom: "Méditer", fois: 7 },
      { id: "f2", ico: "eau", nom: "Boire de l'eau", fois: 7, but: 2, unite: "L", pas: 0.25 },
      { id: "f3", ico: "guitare", nom: "Jouer de la guitare", fois: 3 },
      { id: "f4", ico: "film", nom: "Créer quelque chose", fois: 3 },
      { id: "f5", ico: "lune", nom: "Pas d'écran au lit", fois: 5 },
      // Commencée, puis oubliée : l'app finit par demander si on la garde.
      ...(age == "unAn" ? [{ id: "f6", ico: "marche", nom: "Marcher", fois: 3 }] : []),
    ],
    plan: age == "debut" ? { ...planner(fin), bingo: undefined } : planner(fin),
    quetes: {},
    appris: {},
  };
  for (let n = JOURS; n >= 0; n--) {
    // Une petite journée oubliée de temps en temps, et une semaine de vacances sans rien noter.
    if (n && (alea() < 0.07 || (n > 150 && n < 158))) continue;
    const jour = decaler(fin, -n),
      progres = 1 - n / JOURS,
      vague = Math.sin(n / 11),
      travail = n % 7 < 4,
      coucher = 1440 - entre(-70, 75),
      lever = travail ? entre(345, 400) : entre(440, 550),
      nuit = (lever + 1440 - coucher) / 60,
      bouge = alea() < 0.45 + 0.2 * progres,
      ecran = entre(110, 300) - Math.round(60 * progres),
      forme = 5 + 1.5 * progres + (nuit >= 7 ? 1.2 : -0.8) + (bouge ? 0.6 : -0.3) + vague * 0.6,
      reveuse = alea() > 0.55,
      sortie = !travail && alea() > 0.4;
    if (n) (j.jours ??= {})[jour] = travail ? "e" : "l";
    j.d[jour] = {
      som: {
        "État au réveil": un(nuit >= 7 ? ["En forme", "Normal", "Énergie débordante"] : ["Fatigué", "Normal"]),
        "Énergie au réveil": note(forme),
        "Heure du coucher": heure(coucher),
        "Heure du réveil": heure(lever),
        "Qualité du sommeil": note(forme),
        "Souvenir d'un rêve": reveuse ? "Oui" : "Non",
        ...(reveuse && { "Type de rêve": [un(["Agréable", "Étrange", "Lucide"])], "Description du rêve": un(REVES) }),
      },
      san: { "État physique": [un(["En forme", "Normal", "Léger", "Fatigué"])], "Médicament pris": "Non" },
      spo: {
        ...(bouge && { "Séance de sport": true, "Type de séance": un(["Haut du corps", "Jambes", "Tout le corps"]) }),
        ...(bouge && { "Durée séance": entre(35, 75), Intensité: note(6) }),
        ...(alea() > 0.4 && { Marche: true, "Durée marche": entre(12, 28), Pas: entre(4200, 12500) }),
        ...(alea() > 0.8 && { Étirements: true, "Durée étirements": entre(8, 15) }),
      },
      men: {
        Émotions: un(forme > 6 ? BONNES : MOINS_BONNES),
        Esprit: [un(["Libre", "Pensif", "Encombré"])],
        "Petit bonheur du jour": un(BONHEURS),
        Concentration: note(forme),
        "Charge mentale": note(11 - forme),
        Anxiété: note(10.4 - forme),
        "Événement émotionnel": "Non",
      },
      ali: {
        "Quantité mangée": un(["Normal", "Normal", "Léger", "Trop"]),
        Repas: [un(["Fait maison", "Fait maison", "Restaurant", "Livré"])],
        ...(alea() < 0.45 + 0.3 * progres && { "Respect de mon objectif": true }),
      },
      tra: {
        "Ressenti au travail": [travail ? un(["Bonne journée", "Normal", "Envie de changer"]) : "Pas travaillé"],
        ...(!travail && { Activités: [un(["Montage", "Tournage", "Photo"])], "Temps travaillé": entre(60, 240) }),
        Productivité: note(forme),
      },
      bil: {
        "Note de la journée": note(forme + (sortie ? 0.8 : 0) - (ecran > 180 ? 0.9 : 0)),
        Journée: un(forme > 6 ? ["Bonne", "Bonne", "Moyenne"] : ["Moyenne", "Difficile"]),
        "Meilleur moment": un(BONHEURS),
      },
      soc: {
        "Ressenti des relations": [un(["Joie", "Normal", "Amour"])],
        Interactions: [un(["Appel", "Messages", "Rencontre"]), un(["Amis", "Famille"])],
        "Qualité du moment": note(7),
        "Moment marquant": "Non",
      },
      sor: {
        "Cadre de la journée": [travail ? "Travail" : un(["Sortie", "Chez moi", "Amis"])],
        "Sortie dehors": sortie ? "Oui" : "Non",
        ...(sortie && { "Type de sortie": [un(["Cinéma", "Musée", "Karting", "Nature", "Concert"])] }),
        ...(sortie && {
          "Durée sortie": entre(60, 260),
          Appréciation: note(8),
          "Activité, lieu, ville, personnes": un(LIEUX),
        }),
      },
      loi: {
        ...(alea() > 0.5 && { Lecture: ["Livre"], Pages: entre(8, 45) }),
        ...(alea() > 0.45 && { Musique: ["Pratique"] }),
        ...(alea() > 0.4 && { Créativité: [un(["Vidéo", "Photo", "Écriture"]), "Nouvelle idée"] }),
      },
      dev: { Découvertes: ["Podcast", "Idée", "Nouveau mot"].slice(0, entre(1, 3)) },
      tec: { "Temps d'écran total": Math.max(40, ecran) },
      fin: alea() > 0.4 ? { Opérations: ["Dépense"], "Dépense (€)": entre(4, travail ? 18 : 60) } : {},
      ...(alea() > 0.75 && {
        obj: { "Avancée sur un objectif": "Oui", "Projet, domaine, action": un(PROJETS) } as Reponses,
      }),
    };
    j.w[moisDe(jour)] = +(79 - 3 * progres + vague * 0.3).toFixed(1);
    j.meet![jour] = Array.from({ length: entre(0, 2) }, () => ({
      ...{ name: un(PERSONNES).name, how: un(["En vrai", "Appel", "Message"]), at: heure(entre(600, 1300)), ok: true },
    }));
    if (alea() > 0.6) j.told![jour] = [{ t: un(["men", "soc", "loi"]), x: un(RECITS) }];
    const assidu = 0.5 + 0.35 * progres,
      fait: Record<string, number> = {};
    if (alea() < assidu + 0.05) fait.f1 = 1;
    if (alea() < assidu + 0.1) fait.f2 = 2;
    else fait.f2 = un([0.5, 1, 1.25, 1.5]);
    if (alea() < 0.48) fait.f3 = 1;
    if (alea() < 0.42) fait.f4 = 1;
    if (alea() < assidu) fait.f5 = 1;
    if (age == "unAn" && n > 60 && alea() < 0.4) fait.f6 = 1;
    j.hd![jour] = fait;
    if (n && !travail) {
      const e = alea() < 0.55 ? "fait" : alea() < 0.5 ? "non" : "oui";
      j.quetes![jour] = { q: String(1 + ((Object.keys(j.quetes!).length * 7) % 110)), e };
    }
    if (n % 3 == 0) j.appris![jour] = QUESTIONS.slice(n % 9, (n % 9) + 2).map(([c, r, ok]) => ({ c, r, ok }));
    if (fait.f1 && fait.f2 == 2) j.dec![jour] = String((Object.keys(j.dec!).length % 46) + 1);
  }
  // Aujourd'hui est commencé, pas fini : il reste de quoi essayer.
  for (const id of ["tec", "ali", "tra", "bil", "loi", "dev"]) delete j.d[fin][id];
  j.d[fin].men["Émotions"] = ["Joie", "Motivation"];
  j.why![fin] = { men: { Joie: "Premier plan du court-métrage dans la boîte" } };
  j.told![fin] = [{ t: "loi", x: "J'ai eu une idée de plan-séquence au lever du soleil" }];
  j.hd![fin] = { f2: 1.25, f3: 1 };
  delete j.dec![fin];
  // Deux semaines : ni podium, ni longue liste de titres.
  if (age == "debut") j.lib = j.lib!.filter((_, i) => i % 5 == 0);
  return j;
}

/** Déjà posées par les notifications : la clé, la réponse donnée, et si c'était la bonne. Voir outils/questions.ts. */
const QUESTIONS: [string, string, boolean][] = [
  ["mot:Quintessence", "Quintessence", true],
  ["peintre:nuit-etoilee", "Van Gogh", true],
  ["film:Orange mécanique", "Kubrick", true],
  ["mot:Kaléidoscope", "Diatribe", false],
  ["album:Master of Puppets|Metallica", "Master of Puppets", true],
  ["peintre:canotiers", "Cassatt", false],
  ["morceau:War Pigs|Black Sabbath", "Black Sabbath", true],
  ["artiste:From Mars to Sirius|Gojira", "Mastodon", false],
  ["film:Akira", "Tornatore", false],
  ["artiste:Master of Puppets|Metallica", "Metallica", true],
];
/** Cinq cases restent vides : c'est permis. */
const BINGO = [
  ...[
    "Voir un lever de soleil",
    "Aller voir la mer en hiver",
    "Un jour entier sans écran",
    "Apprendre un morceau en entier",
  ],
  ...[
    "Revoir un vieil ami",
    "Finir un court-métrage",
    "Dormir à la belle étoile",
    "Lire dix livres",
    "",
    "Prendre un train au hasard",
  ],
  ...[
    "Faire une photo argentique",
    "Aller au cinéma seul",
    "",
    "Nager dans un lac",
    "Visiter un château, ou une ruine",
  ],
  ...["", "Exposer ou montrer mon travail", "Goûter un plat d'un pays inconnu", "Faire mon pain", ""],
  ...[
    "Monter en haut d'une montagne",
    "Lire un livre de plus de 500 pages",
    "",
    "Passer un week-end en famille",
    "Camper une nuit",
  ],
];

const LIEUX = [
  "Le lac au petit matin",
  "Une expo de photo à Montpellier",
  "Karting avec Inès",
  "Le vieux port, au coucher du soleil",
];

const PERSONNES: Personne[] = [
  {
    name: "Hélène",
    rel: "Famille proche",
    role: "Mère",
    ico: "personne",
    prio: 3,
    since: "Toujours",
    anniv: "1962-04-18",
    couples: [{ avec: "Bernard", de: 1986 }],
    parents: ["Jeanne"],
  },
  { name: "Bernard", rel: "Famille proche", role: "Père", ico: "personne", prio: 3, anniv: "1960-09-02" },
  { name: "Julie", rel: "Famille proche", role: "Sœur", parents: ["Hélène", "Bernard"] },
  { name: "Marc", rel: "Famille éloignée", role: "Oncle", prio: 1, parents: ["Jeanne"], ne: 1968 },
  { name: "Jeanne", rel: "Famille proche", role: "Grand-mère", prio: 1, anniv: "1938-06-30" },
  {
    name: "Karim",
    rel: "Meilleurs amis",
    role: "Ami d'enfance",
    ico: "guitare",
    prio: 3,
    marks: "Le concert sous la pluie",
  },
  { name: "Sarah", rel: "Meilleurs amis", ico: "photo" },
  { name: "Théo", rel: "Amis proches", role: "Batteur" },
  { name: "Inès", rel: "Amis proches", role: "Karting", ico: "voiture" },
  { name: "Lucas", rel: "Amis", role: "Cadreur", ico: "film" },
  { name: "Nadia", rel: "Connaissances", role: "Collègue", prio: 1 },
  { name: "Camille", rel: "Relations spéciales", ico: "lune" },
];
const BONNES = [["Joie", "Motivation"], ["Sérénité"], ["Fierté", "Joie"], ["Reconnaissance"], ["Bonheur"]],
  MOINS_BONNES = [["Neutre"], ["Stress"], ["Nostalgie"], ["Ennui"], ["Frustration", "Stress"]],
  BONHEURS = [
    "Un café face à la mer",
    "Un riff trouvé par hasard",
    "La lumière du soir sur les toits",
    "Un fou rire au téléphone",
    "Marcher sans musique",
    "Un plan qui marche du premier coup",
    "La première page d'un nouveau livre",
  ],
  REVES = [
    "Une gare vide, au Japon, et un train qui arrive sans bruit.",
    "Je marchais sur un lac gelé, le ciel était vert.",
    "Une maison dont les pièces changeaient de place.",
    "Je tournais un film dans une ville sous l'eau.",
  ],
  RECITS = [
    "J'ai marché une heure au bord de l'eau",
    "On a refait le monde jusqu'à minuit",
    "J'ai enfin rangé mes rushs",
    "J'ai trouvé la fin de mon scénario sous la douche",
  ],
  PROJETS = [
    "Court-métrage, repérages",
    "Court-métrage, découpage",
    "Voyage au Japon, budget",
    "Portfolio, tri des images",
  ];

const FILMS =
  "Interstellar|2014|5,Perfect Days|2023|4.5,Dune|2021|4.5,Le Voyage de Chihiro|2001|5,Blade Runner 2049|2017|4.5,Stalker|1979|4,Oppenheimer|2023|4.5,In the Mood for Love|2000|5,Le Samouraï|1967|4,Paris, Texas|1984|4.5,Whiplash|2014|4,Mad Max: Fury Road|2015|4,Princesse Mononoké|1997|5,Memento|2000|4.5,Premier Contact|2016|4.5,Le Prestige|2006|4.5,Drive|2011|3.5,The Revenant|2015|4,Inception|2010|4.5,Gravity|2013|3.5";

function planner(fin: string): Planner {
  const mois = moisDe(fin),
    avant = moisPrecedent(fin),
    depense = (i: number, x: string, n: number, c: string): Depense => ({
      ...{ id: "d" + i, j: mois + "-01", x, n, c },
    });
  return {
    obj: [
      {
        ...{ id: "o1", nom: "Exposer mes photos", quand: "au printemps", senti: "fier, et libre" },
        pourquoi: "Pour qu'elles vivent ailleurs que sur un disque dur.",
        etapes: ["Choisir un thème", "Trier les images", "En garder douze", "Trouver un lieu", "Imprimer"].map(
          (x, i) => ({
            x,
            ...(i < 3 && { ok: true }),
          }),
        ),
      },
      { id: "o2", nom: "Jouer un morceau entier", etapes: [{ x: "Le début", ok: true }, { x: "Le pont" }] },
    ],
    roue: {
      [avant]: { a: [6, 4, 5, 7, 3, 7, 6, 8], b: [5, 6, 5, 8, 5, 7, 7, 8] },
      ...(+fin.slice(8) < 28 && { [mois]: { a: [6, 5, 6, 7, 5, 7, 6, 8] } }),
    },
    // France, Espagne, Italie ; Japon, Norvège, Islande.
    pays: { 250: "v", 724: "v", 380: "v", 392: "r", 578: "r", 352: "r" },
    mot: "Je finis ce que je commence.",
    bingo: {
      [fin.slice(0, 4)]: Array.from({ length: 25 }, (_, i) => ({
        t: BINGO[i] ?? "",
        ...([0, 1, 2, 3, 4, 7, 11, 18].includes(i) && { ok: true }),
      })),
    },
    ne: { j: "1988-11-04", h: "14:20", v: "Lyon", la: 45.76, lo: 4.84, f: "Europe/Paris" },
    env: [
      { nom: "Courses", max: 320 },
      { nom: "Sorties", max: 150 },
      { nom: "Matériel vidéo", max: 100 },
    ],
    fixes: [
      { id: "f1", x: "Salaire", n: 1480, c: "", g: true, jour: 1, depuis: avant },
      { id: "f2", x: "Musique", n: 11, c: "Sorties", jour: 1, depuis: avant },
    ],
    ops: [
      depense(1, "Marché", 32.5, "Courses"),
      depense(2, "Cinéma", 9, "Sorties"),
      depense(3, "Micro cravate", 45, "Matériel vidéo"),
    ],
  };
}

function bibliotheque(fin: string): Oeuvre[] {
  const finie = (type: string, title: string, reste: Partial<Oeuvre>, i: number): Oeuvre => ({
      ...{ type, title, status: "Terminé", log: { [decaler(fin, -6 * i - 2)]: "Terminé" } },
      ...reste,
    }),
    enCours = (type: string, title: string): Oeuvre => ({
      ...{ type, title, status: "En cours", log: { [decaler(fin, -1)]: "Continué" } },
    });
  // « Paris, Texas » contient une virgule : on coupe seulement après la note.
  const films = FILMS.match(/[^|]+\|\d+\|[\d.]+/g)!.map(f => f.replace(/^,/, "").split("|"));
  return [
    enCours("Livre", "Shōgun"),
    enCours("Livre", "Éloge de l'ombre"),
    enCours("Série", "Dark"),
    ...[
      ["Master of Puppets", "Metallica"],
      ["Lateralus", "Tool"],
      ["From Mars to Sirius", "Gojira"],
      ["The Dark Side of the Moon", "Pink Floyd"],
    ].map(([titre, par], i) => finie("Album", titre, { par, note: 5 - i / 2, top: i + 1 }, i)),
    ...["Mishima", "Le Miroir", "Kagemusha"].map((title): Oeuvre => ({ type: "Film", title, status: A_VOIR, log: {} })),
    ...films.map(([titre, an, note], i) => finie("Film", titre, { an, note: +note }, i)),
    ...["Dune", "Le Petit Prince", "L'Étranger", "Kafka sur le rivage", "Fondation"].map((t, i) =>
      finie("Livre", t, { note: 4 + (i % 2) }, i),
    ),
    ...[...SERIES.keys()].slice(0, 9).map((t, i) => finie("Série", t, { note: 3.5 + (i % 4) / 2 }, i)),
  ];
}
