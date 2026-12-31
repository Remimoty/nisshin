/** Entre mes comptes : ni une dépense, ni une rentrée. Ces lignes n'entrent pas dans le budget. */
export const NEUTRE = "Entre mes comptes";

/** Les catégories proposées pour un relevé : nom, dessin, et ce qui s'y range tout seul. L'ordre compte : la première qui
    reconnaît l'intitulé l'emporte. Le nom sert de nom de rangement : ne pas le changer. */
export const CATEGORIES: [string, string, RegExp][] = [
  ["Livraison", "sac", /uber ?eats|deliveroo|just ?eat|too good to go/],
  [
    "Péage",
    "peage",
    /autoroute|\bvinci\b|\basf\b|\bescota\b|\bcofiroute\b|\bpeage|\bsanef\b|\baprr\b|ulys|bip ?and ?go/,
  ],
  [
    "Essence",
    "pompe",
    /\btotal(?!ement|energies elec)|\besso\b|\bshell\b|\bbp\b|\bavia\b|station service|carburant|\bagip\b|\belan\b|\bdac\b|recharge electrique/,
  ],
  ["Parking", "parking", /parking|stationnement|indigo|\beffia\b|\bq-?park\b|paybyphone|easypark|\bflowbird\b/],
  ["Garage", "outil", /garage|norauto|feu vert|speedy|midas|euromaster|oscaro|controle technique|pneu|carrosserie/],
  [
    "Transports",
    "train",
    /\bsncf\b|\bratp\b|trainline|flixbus|blablacar|tisseo|\btam\b|\btbm\b|keolis|\buber\b|\btaxi|navigo|ouigo/,
  ],
  [
    "Voyage",
    "avion",
    /airbnb|booking|ryanair|easyjet|air france|volotea|transavia|\bhotel|\bibis\b|agoda|expedia|aeroport/,
  ],
  [
    "Courses",
    "panier",
    /carrefour|leclerc|\blidl\b|\baldi\b|auchan|intermarche|super u|hyper u|u express|monoprix|casino|picard|biocoop|\bmarche\b|boulangerie|franprix|netto|grand frais|primeur|boucherie|\bspar\b|epicerie|\bcora\b/,
  ],
  [
    "Restaurant",
    "repas",
    /resto|restaurant|bistro|brasserie|mcdo|mc ?donald|burger|kebab|pizz|sushi|\bkfc\b|\bquick\b|\bsubway\b|autogrill|creperie|flunch|traiteur/,
  ],
  ["Café, bar", "the", /\bcafe\b|starbucks|columbus|\bbar\b|\bpub\b|salon de the/],
  [
    "Logement",
    "maison",
    /loyer|syndic|copropriete|foncia|ikea|leroy merlin|castorama|brico|conforama|\bbut\b|habitation/,
  ],
  ["Énergie", "eclair", /\bedf\b|engie|totalenergies elec|eni\b|veolia|\bsaur\b|ekwateur|octopus energy|\beau\b/],
  ["Téléphone", "telephone", /\borange\b|\bfree\b|\bsfr\b|bouygues tel|\bsosh\b|\bred by\b|\bprixtel\b/],
  [
    "Abonnements",
    "boucle",
    /netflix|spotify|disney|\bprime\b|\bgoogle\b|\bapple\b|adobe|\bcanal\b|deezer|youtube|icloud|audible|basic ?fit|openai|anthropic|\bcrunchyroll\b/,
  ],
  [
    "Santé",
    "medicament",
    /pharmaci|docteur|\bdr\b|medecin|doctolib|mutuelle|dentiste|laboratoire|opticien|\bkine|osteo|hopital|clinique/,
  ],
  [
    "Vêtements",
    "cintre",
    /\bzara\b|\bh ?& ?m\b|kiabi|celio|vinted|zalando|uniqlo|primark|decathlon|foot ?locker|\bnike\b|adidas/,
  ],
  [
    "Matériel",
    "photo",
    /digit ?photo|\bfnac\b|darty|boulanger|\bldlc\b|thomann|camera|\bsony\b|materiel\.?net|woodbrass|miss numerique/,
  ],
  [
    "Loisirs",
    "ballon",
    /cinema|pathe|\bugc\b|cgr\b|karting|musee|theatre|concert|ticketmaster|steam|playstation|nintendo|cultura|librairie|bowling/,
  ],
  ["Achats perso", "coeur", /coiffeur|barber|sephora|\btabac\b|\baction\b|\bhema\b|\bgifi\b/],
  ["Cadeaux", "paquet", /fleuriste|interflora|cadeau/],
  ["Épargne", "trefle", /epargne|\blivret\b|\bldds?\b|assurance vie|\bpea\b/],
  ["Retraits", "billets", /retrait|\bdab\b|distributeur/],
  [
    "Frais, impôts",
    "banque",
    /cotisation|frais bancaire|commission|\bagios\b|dgfip|impot|urssaf|tresor public|amende|assurance|\bmaif\b|\bmacif\b|\baxa\b/,
  ],
];
