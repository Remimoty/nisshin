// Mots-clés de « Raconte » : ce que chaque mot remplit dans le journal.
// Les phrases sont comparées en minuscules, sans accents ni apostrophes.

interface Regle {
  theme: string;
  motif: RegExp;
  champ: string | null;
  valeur: string | boolean | string[] | null;
  /** Champs à remplir si la phrase cite aussi une durée ou une distance. */
  champDuree?: string;
  champDistance?: string;
}

const regle = (
  theme: string,
  motif: RegExp,
  champ: Regle["champ"],
  valeur: Regle["valeur"],
  champDuree?: string,
  champDistance?: string,
): Regle => ({ theme, motif, champ, valeur, champDuree, champDistance });

export const REGLES: Regle[] = [
  regle("som", /cauchemar|nightmare/, "Type de rêve", ["Cauchemar"]),
  regle("som", /\bj ai reve|\b(un|ce|mon) reve\b|\bi (dreamt|dreamed)|had a dream/, "Souvenir d'un rêve", "Oui"),
  regle("san", /mal (de tete|a la tete|au crane)|migraine|headache/, "État physique", ["Maux de tête"]),
  regle("san", /\bmal (au ventre|a l estomac)|nausee|stomach ?ache|vomi/, "État physique", ["Problème digestif"]),
  regle(
    "san",
    /\bmal (au (?!ventre|crane)|aux? |a la (?!tete)|a l (?!estomac))|douleur|courbature|\bhurts?\b|\bpain\b|\bsore\b/,
    "État physique",
    ["Douleur"],
  ),
  regle("san", /fatigue|epuise|\bcreve\b|\btired\b|exhausted/, "État physique", ["Fatigué"]),
  regle("san", /en (pleine )?forme\b/, "État physique", ["En forme"]),
  regle(
    "san",
    /medicament|doliprane|paracetamol|ibuprofene|ibuprofen|antibioti|medicine|medication/,
    "Médicament pris",
    "Oui",
  ),
  regle(
    "spo",
    /musculation|salle de sport|\bmuscu\b|seance de sport|\bworkout|\bgym\b|crossfit/,
    "Séance de sport",
    true,
    "Durée séance",
  ),
  regle(
    "spo",
    /\b(j ai|avons|a)( assez| beaucoup| bien)? marche\b|marche (de|pendant)|balad|promen|randonn|\bwalk|\bhik(e|ing)/,
    "Marche",
    true,
    "Durée marche",
    "Distance marche (km)",
  ),
  regle(
    "spo",
    /\bcour(u|ir)\b|course a pied|footing|jogging|\bnatation|\bnager?\b|\bnage\b|\bran\b|\brunning|\bswam\b|\bswimming|du velo|cycling/,
    "Cardio",
    true,
    "Durée cardio",
    "Distance cardio (km)",
  ),
  regle("spo", /etirement|\bstretch/, "Étirements", true, "Durée étirements"),
  regle("ali", /\brestau(rant)?\b|\bresto\b/, "Repas", ["Restaurant"]),
  regle("ali", /livraison|uber ?eats|deliveroo|takeaway/, "Repas", ["Livré"]),
  regle("ali", /cuisine\b|fait maison|\bcooked\b|homemade/, "Repas", ["Fait maison"]),
  regle("tra", /\bmontage\b|\bediting\b/, "Activités", ["Montage"], "Temps travaillé"),
  regle("tra", /\btourn(e|age)\b|\bfilming\b/, "Activités", ["Tournage"], "Temps travaillé"),
  regle("tra", /\bdevis\b/, "Activités", ["Devis"]),
  regle("tra", /\bfactures?\b|\binvoice/, "Activités", ["Facture"]),
  regle("tra", /prospect/, "Activités", ["Prospection"]),
  regle(
    "tra",
    /travaill|\bboulot\b|\btaff?\b|au travail|\bworked\b|\bat work\b/,
    "Activités",
    ["Travail"],
    "Temps travaillé",
  ),
  regle("soc", /telephon|\bappel(e|er|s)?\b|\bcalled\b|\bphone call/, "Interactions", ["Appel"]),
  regle("soc", /\bsms\b|\bmessages?\b|\btexted\b/, "Interactions", ["Messages"]),
  regle("soc", /\bamie?s?\b|\bpotes?\b|\bcop(ain|ine)s?\b|\bfriends?\b/, "Interactions", ["Amis"]),
  regle(
    "soc",
    /\bfamille\b|\b(mere|pere|parents?|maman|papa|freres?|soeurs?|cousine?s?|oncle|tante|grand (mere|pere)|neveu|niece)\b|\bfamily\b|\b(mother|father|mom|mum|dad|brother|sister|uncle|aunt)\b/,
    "Interactions",
    ["Famille"],
  ),
  regle("soc", /rencontre\b|\bmet\b/, "Interactions", ["Rencontre"]),
  regle("loi", /\bfilms?\b|\bmovies?\b/, "Écrans", ["Film"], "Durée visionnage"),
  regle("loi", /\bseries?\b|\bepisodes?\b/, "Écrans", ["Série"], "Durée visionnage"),
  regle("loi", /\banimes?\b|\bmangas? animes?\b/, "Écrans", ["Animé"], "Durée visionnage"),
  regle("loi", /documentaires?|documentary/, "Écrans", ["Documentaire"], "Durée visionnage"),
  regle(
    "loi",
    /\blivres?\b|\broman\b|\bj ai lu\b|\blecture\b|\bbooks?\b|\bnovel\b|\bi read\b/,
    "Lecture",
    ["Livre"],
    "Durée lecture",
  ),
  regle("loi", /guitar/, "Musique", ["Pratique"]),
  regle("loi", /\bconcerts?\b/, "Musique", ["Concert"]),
  regle(
    "loi",
    /jeux? video|\bconsole\b|playstation|\bxbox\b|nintendo|video ?games?/,
    "Écrans",
    ["Jeu vidéo"],
    "Durée visionnage",
  ),
  regle("loi", /\bdessin/, "Créativité", ["Dessin"], "Durée création"),
  regle("loi", /\bj ai ecrit\b|\bi wrote\b/, "Créativité", ["Écriture"], "Durée création"),
  regle("dev", /\bappris\b|decouvert|\blearn(ed|t)\b|discovered/, "Découvertes", ["Connaissance"]),
  regle(
    "men",
    /sudoku|mots (croises|fleches)|\bechecs\b|crossword|\bchess\b/,
    "Exercice pour le cerveau",
    ["Autre"],
    "Durée exercice cérébral",
  ),
  regle("dev", /podcast/, "Découvertes", ["Podcast"]),
  regle("tec", /scroll/, "Comportements", ["Scroll sans but"]),
  ...["TikTok", "Instagram", "Facebook", "Reddit", "YouTube"].map(n =>
    regle("tec", RegExp("\\b" + n.toLowerCase() + "\\b"), "Réseaux", [n], "Temps sur les réseaux"),
  ),
  regle("tec", /temps d ecran|screen time/, null, null, "Temps d'écran total"),
  regle("sor", /\bcinema\b/, "Type de sortie", ["Cinéma"]),
  regle("sor", /\bmusees?\b|\bmuseum/, "Type de sortie", ["Musée"]),
  regle("sor", /\bkarting\b/, "Type de sortie", ["Karting"]),
  regle("sor", /\bbowling\b/, "Type de sortie", ["Bowling"]),
  regle("sor", /\bbazars?\b|shopping|boutique/, "Type de sortie", ["Boutiques"]),
  regle("sor", /\bforet\b|\bplage\b|\bmontagne\b|\bforest\b|\bbeach\b|\bmountains?\b/, "Type de sortie", ["Nature"]),
  ...Object.entries({
    Joie: /\bjoie\b|joyeu|\bcontente?\b|heureu|\bhappy\b|\bglad\b/,
    Sérénité: /serein|\bapaise|\bpeaceful\b/,
    Reconnaissance: /reconnaissant|gratitude|\bgrateful/,
    Fierté: /\bfiere?s?\b|\bfierte\b|\bproud\b/,
    Motivation: /motive/,
    Tristesse: /\btriste|\bpleure|\bsad\b|\bcried\b/,
    Déception: /\bdecue?\b|\bdeception|disappoint/,
    Nostalgie: /nostalg/,
    Solitude: /senti seule?\b|solitude|\blonely\b/,
    Ennui: /ennuye|\bbored\b/,
    Stress: /\bstress/,
    Anxiété: /anxi|angoiss/,
    Colère: /colere|enerve|furieu|\bangry\b/,
    Frustration: /frustr/,
  }).map(([o, re]) => regle("men", re, "Émotions", [o])),
  regle("men", /medit/, "Bien-être", ["Méditation"]),
];

/** Mots qui orientent la phrase vers une catégorie sans remplir de champ. */
export const INDICES: Record<string, RegExp> = {
  som: /dormi|\bsommeil|reveille|couche\b|insomnie|\bslept\b|woke up|\bsleep\b/,
  san: /medecin|dentiste|malade|\bdoctor\b|\bsick\b|\bill\b/,
  spo: /\bsport\b|entrainement|\btraining\b/,
  ali: /\bmange|\bdejeuner\b|\bdiner?\b|\brepas\b|\blunch\b|\bdinner\b|\bate\b/,
  fin: /€|\beuros?\b|\bargent\b|\bbanque\b|\bmoney\b/,
  tra: /\bclients?\b|collegue|\breunion\b|\bmeeting\b|\bcolleague/,
  mai: /\bmenage\b|\branger?\b|vaisselle|aspirateur|bricol|\blessive\b|\bcleaned\b|\btidied\b|\blaundry\b/,
  sor: /\bsorti|\bvisite|\bvoyage\b|\btrip\b|\bvisited\b/,
  obj: /\bobjectif|\bprojet\b|\bgoal\b|\bproject\b/,
  bil: /\bjournee (difficile|moyenne|bonne|parfaite|pourrie)\b|\bdemain\b/,
};
