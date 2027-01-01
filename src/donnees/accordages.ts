/* Les accordages courants, de la corde la plus grave à la plus aiguë. */

export interface Accordage {
  nom: string;
  notes: string;
}
const lire = (liste: string) =>
  liste
    .trim()
    .split("\n")
    .map(ligne => ligne.trim().split("|"))
    .map(([nom, notes]): Accordage => ({ nom, notes }));

/** Par famille d'instrument, puis par nombre de cordes. Le premier de chaque liste est le standard. */
export const ACCORDAGES: Record<string, Record<number, Accordage[]>> = {
  guitare: {
    6: lire(`Standard|E A D G B E
      Drop D|D A D G B E
      Mi♭ standard|E♭ A♭ D♭ G♭ B♭ E♭
      Drop D♭|D♭ A♭ D♭ G♭ B♭ E♭
      Ré standard|D G C F A D
      Drop C|C G C F A D
      Do♯ standard|C♯ F♯ B E G♯ C♯
      Drop B|B F♯ B E G♯ C♯
      Do standard|C F B♭ E♭ G C
      Drop B♭|B♭ F B♭ E♭ G C
      Si standard|B E A D F♯ B
      Drop A|A E A D F♯ B
      DADGAD|D A D G A D
      Open G|D G D G B D
      Open D|D A D F♯ A D
      Open E|E B E G♯ B E
      Open C|C G C G C E`),
    7: lire(`Standard|B E A D G B E
      Drop A|A E A D G B E
      Si♭ standard|B♭ E♭ A♭ D♭ G♭ B♭ E♭
      Drop A♭|A♭ E♭ A♭ D♭ G♭ B♭ E♭
      La standard|A D G C F A D
      Drop G|G D G C F A D
      Sol♯ standard|G♯ C♯ F♯ B E G♯ C♯
      Drop F♯|F♯ C♯ F♯ B E G♯ C♯`),
    8: lire(`Standard|F♯ B E A D G B E
      Drop E|E B E A D G B E
      Fa standard|F B♭ E♭ A♭ D♭ G♭ B♭ E♭
      Drop E♭|E♭ B♭ E♭ A♭ D♭ G♭ B♭ E♭
      Mi standard|E A D G C F A D`),
  },
  basse: {
    4: lire(`Standard|E A D G
      Drop D|D A D G
      Mi♭ standard|E♭ A♭ D♭ G♭
      Ré standard|D G C F
      Drop C|C G C F
      Do standard|C F B♭ E♭
      Si standard|B E A D`),
    5: lire(`Standard|B E A D G
      Drop A|A E A D G
      Si♭ standard|B♭ E♭ A♭ D♭ G♭
      La standard|A D G C F
      Do aigu|E A D G C`),
    6: lire(`Standard|B E A D G C
      Si♭ standard|B♭ E♭ A♭ D♭ G♭ B`),
  },
  ukulele: {
    4: lire(`Standard|G C E A
      Ré|A D F♯ B
      Baryton|D G B E`),
  },
  violon: { 4: lire("Standard|G D A E") },
};

const DIESES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],
  BEMOLS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"],
  /** Ce qu'on tape : « la », « si b », « f# ». */
  EN_FRANCAIS: Record<string, string> = {
    do: "C",
    ut: "C",
    ré: "D",
    re: "D",
    mi: "E",
    fa: "F",
    sol: "G",
    la: "A",
    si: "B",
  };
const demiTon = (note: string) => Math.max(DIESES.indexOf(note), BEMOLS.indexOf(note));
/** La note un demi-ton plus haut, ou plus bas. */
export const decalerLaNote = (note: string, n: 1 | -1) => (n > 0 ? DIESES : BEMOLS)[(demiTon(note) + n + 12) % 12];

/** « c g c f a d », « CGCFAD », « do sol do fa la ré » : les notes, ou rien si ce n'en est pas une suite. */
export function lireLesNotes(texte: string): string[] | undefined {
  const net = texte.trim().toLowerCase().replace(/#/g, "♯"),
    mots = /[\s,-]/.test(net) ? net.split(/[\s,-]+/) : (net.match(/[a-g][♯♭]?/g) ?? []),
    notes = mots.map(mot => {
      const lu = /^(do|ut|r[ée]|mi|fa|sol|la|si|[a-g])(♯|♭|b)?$/.exec(mot);
      return lu ? (EN_FRANCAIS[lu[1]] ?? lu[1].toUpperCase()) + (lu[2] == "b" ? "♭" : (lu[2] ?? "")) : "";
    });
  return notes.length > 2 && notes.every(n => demiTon(n) >= 0) ? notes : undefined;
}
/** Le même accordage, qu'il soit écrit en dièses ou en bémols. */
export const pareils = (a: string, b: string) => {
  const [x, y] = [a, b].map(t => t.split(" ").map(demiTon).join());
  return x == y;
};
