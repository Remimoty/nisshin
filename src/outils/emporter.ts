import { dateDe } from "./bibliotheque";
import { THEMES } from "../donnees/themes";
import { ecrireCsv } from "./csv";
import { aujourdhui, jourEcrit } from "./dates";
import { donnerUnFichier } from "./fichiers";
import type { Journal } from "./journal";
import { tr } from "./langue";
import { enTexte } from "./recherche";

/* Emporter son journal : un fichier que n'importe quel ordinateur sait lire, sans l'app. */

export interface Emport {
  reves: boolean;
  oeuvres: boolean;
  budget: boolean;
  cercle: boolean;
  /** Une année, ou "" : tout. */
  an: string;
  tableur: boolean;
}
export const DEPART: Emport = { reves: true, oeuvres: true, budget: false, cercle: false, an: "", tableur: false };

/** Date, thème, question, réponse : la matière des deux formes. */
function lignes(j: Journal, e: Emport): [string, string, string, string][] {
  const dedans = (jour: string) => jour.startsWith(e.an),
    nomDe = (id: string) => tr(THEMES.find(t => t.id == id)?.nom ?? ""),
    reve = /rêve|dream/i,
    prenoms = tr("Vu ou contacté");
  return [
    ...enTexte(j)
      .filter(({ jour }) => dedans(jour))
      .flatMap(({ jour, passages }) =>
        passages
          .filter(p => e.reves || !reve.test(p.question))
          .filter(p => e.budget || p.theme != "fin")
          .filter(p => e.cercle || p.question != prenoms)
          .map((p): [string, string, string, string] => [jour, nomDe(p.theme), p.question, p.texte]),
      ),
    ...(e.budget
      ? (j.plan?.ops ?? [])
          .filter(o => dedans(o.j) && !o.l)
          .map((o): [string, string, string, string] => [o.j, tr("Budget"), o.x, (o.g ? "+" : "−") + o.n + " €"])
      : []),
  ].sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
}

export function ecrireLeJournal(j: Journal, e: Emport) {
  const toutes = lignes(j, e),
    oeuvres = e.oeuvres
      ? (j.lib ?? []).filter(o => !e.an || o.le?.startsWith(e.an) || Object.keys(o.log).some(d => d.startsWith(e.an)))
      : [];
  if (e.tableur)
    return ecrireCsv([
      [tr("Date"), tr("Thème"), tr("Question"), tr("Réponse")],
      ...toutes,
      ...oeuvres.map(o => [
        dateDe(o) ?? o.le ?? "",
        tr("Bibliothèque"),
        tr(o.type),
        [o.title, o.note && o.note + "/5", o.avis].filter(Boolean).join(" · "),
      ]),
    ]);
  const texte = ["NISSHIN" + (j.name ? " · " + j.name : ""), e.an || tr("Tout mon journal"), ""];
  let jour = "",
    theme = "";
  for (const [j2, t, question, reponse] of toutes) {
    if (j2 != jour) texte.push("", "", `${jourEcrit(j2)} ${j2.slice(0, 4)}`, "—".repeat(28));
    if (j2 != jour || t != theme) texte.push("", t.toUpperCase());
    texte.push((question ? question + " : " : "") + reponse.replace(/\n/g, "\n    "));
    [jour, theme] = [j2, t];
  }
  if (oeuvres.length)
    texte.push(
      ...["", "", tr("Ma bibliothèque").toUpperCase(), "—".repeat(28)],
      ...oeuvres.map(o =>
        [
          `${tr(o.type)} : ${o.title}`,
          o.an && `(${o.an})`,
          "· " + tr(o.status),
          o.note && `· ${o.note}/5`,
          o.avis && "· " + o.avis,
        ]
          .filter(Boolean)
          .join(" "),
      ),
    );
  return texte.join("\n") + "\n";
}
export const emporterLeJournal = (j: Journal, e: Emport) =>
  donnerUnFichier(
    `nisshin-${e.an || aujourdhui()}.${e.tableur ? "csv" : "txt"}`,
    ecrireLeJournal(j, e),
    e.tableur ? "text/csv" : "text/plain",
  );
