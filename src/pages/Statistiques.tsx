import type { CSSProperties, PointerEvent } from "react";
import { Choix } from "../composants/Base";
import { Evolution } from "../composants/Evolution";
import { MESURES, type Mesure } from "../donnees/statistiques";
import type { Theme } from "../donnees/themes";
import { moyenne as moyenneDe, parMorceaux } from "../outils/bilan";
import { arrondi, decaler, jourEtMois, moisPlusTot } from "../outils/dates";
import { reponses, useJournal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { useNavigation } from "../outils/navigation";
import { direLaDuree } from "./Tendances";

interface Point {
  date: string;
  valeur: number | null;
  /** Matin, puis après-midi. */
  moities?: (number | null)[];
}
type Rempli = Point & { valeur: number };
const estRempli = (p: Point): p is Rempli => p.valeur != null;

const moyenne = (points: Point[]) => moyenneDe(points.map(p => p.valeur));

/** Au-delà d'un mois, chaque point du dessin réunit une semaine, puis un mois. */
const reunir = (points: Point[], duree: number): Point[] =>
  duree <= 30
    ? points
    : parMorceaux(points, duree == 90 ? 7 : 30).map(morceau => ({ date: morceau[0].date, valeur: moyenne(morceau) }));

/** Un thème de 14 jours à un an : chiffre clé, dessin, puis le détail en tableau. */
export function Statistiques({
  theme,
  suite,
}: {
  theme: Theme;
  /** Une courbe de plus, sous la première. */ suite?: Mesure;
}) {
  const j = useJournal(),
    { jour } = useNavigation(),
    mesure = suite ?? MESURES[theme.id],
    // Le poids se note une fois par mois : sa courbe compte en mois, pas en jours.
    enMois = mesure.forme == "poids",
    [duree, setDuree] = useGarde(enMois ? "mois du poids" : "duree des courbes", enMois ? 12 : 14),
    [choisi, setChoisi] = useGarde<string | null>(enMois ? "mois lu" : "jour lu", null),
    enPart = mesure.forme == "ouiNon",
    // Une part de jours réussis se dessine en colonnes, pas en points.
    ouiNon = enPart && duree <= 30;
  // La période, précédée d'une autre de même longueur pour comparer.
  const tous: Point[] = Array.from({ length: duree * 2 }, (_, i) => {
      if (enMois) {
        const mois = moisPlusTot(jour, duree * 2 - 1 - i);
        return { date: mois + "-01", valeur: j.w[mois] ?? null };
      }
      const date = decaler(jour, i - duree * 2 + 1);
      const moities = duree <= 30 ? mesure.moities?.(date, j) : undefined;
      return { date, valeur: mesure.lire(reponses(j, date, theme.id), date, j), ...(moities && { moities }) };
    }),
    jours = tous.slice(duree),
    points = enMois ? jours : reunir(jours, duree),
    remplis = points.filter(estRempli),
    reussis = jours.filter(p => p.valeur).length,
    enMoyenne = moyenne(jours),
    pesees = enMois ? tous.filter(estRempli) : [],
    ecrire = (date: string) => (enMois ? date.slice(5, 7) + "/" + date.slice(0, 4) : jourEtMois(date));
  const dire = (v: number) =>
    ouiNon ? tr(v ? "Oui" : "Non") : enPart ? Math.round(v * 100) + " %" : arrondi(v).toLocaleString(langue());
  if (
    mesure.minimum &&
    Array.from({ length: 30 }, (_, i) => decaler(jour, -i)).filter(
      d => mesure.lire(reponses(j, d, theme.id), d, j) != null,
    ).length < mesure.minimum
  )
    return null;
  const changerDuree = (n: number) => {
    setDuree(n);
    setChoisi(null);
  };
  return (
    <>
      <h3>{tr(mesure.titre)}</h3>
      {mesure.aide && <small>{tr(mesure.aide)}</small>}
      {(!suite || MESURES[theme.id].forme == "poids") && (
        <Choix
          options={
            enMois
              ? [6, 12, 24].map(n => [n, n == 12 ? tr("1 an") : n == 24 ? tr("2 ans") : tr("6 mois")] as const)
              : [14, 30, 90, 365].map(n => [n, direLaDuree(n)] as const)
          }
          valeur={duree}
          choisir={changerDuree}
        />
      )}
      {enMoyenne == null ? (
        <p>
          {tr(
            enMois
              ? "Aucun poids noté sur cette période. Une fois par mois suffit."
              : "Rien à afficher. Remplis une journée et reviens.",
          )}
        </p>
      ) : (
        <>
          <div className="figure">
            <b>
              {enPart
                ? `${reussis}/${jours.filter(estRempli).length}`
                : dire(enMois ? pesees.at(-1)!.valeur : enMoyenne)}
            </b>
            <div>
              <small>
                {tr(
                  enMois
                    ? "la dernière fois"
                    : enPart
                      ? "jours réussis, parmi les jours remplis"
                      : "en moyenne, sur les jours remplis",
                )}
              </small>
              {!enPart && (
                <Evolution
                  valeur={enMois ? pesees.at(-1)!.valeur : arrondi(enMoyenne)}
                  avant={enMois ? pesees.at(-2)?.valeur : moyenne(tous.slice(0, duree))}
                  sens={mesure.sens ?? 1}
                  afficher={dire}
                  suite={
                    enMois
                      ? frEn(" vs la fois d'avant", " vs the time before")
                      : frEn(" vs la période d'avant", " vs previous period")
                  }
                />
              )}
            </div>
          </div>
          <Dessin
            mesure={mesure}
            ouiNon={ouiNon}
            points={points}
            choisi={points.find(p => p.date == choisi) ?? remplis.at(-1)!}
            choisir={setChoisi}
            enMoyenne={enMoyenne}
            dire={dire}
            ecrire={ecrire}
            quand={date => (enMois || duree <= 30 ? "" : frEn("à partir du ", "from ")) + ecrire(date)}
          />
          <details>
            <summary>{tr("Voir les chiffres")}</summary>
            <table>
              <tbody>
                {remplis.toReversed().map(p => (
                  <tr key={p.date}>
                    <td>{ecrire(p.date)}</td>
                    <td>{dire(p.valeur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  );
}

// Repère du dessin : 320 de large, 170 de haut.
const LARGEUR = 320,
  HAUT = 22,
  BAS = 142;

/** Bornes de l'axe vertical. */
function bornes({ forme }: Mesure, valeurs: number[]) {
  if (forme == "note") return [0, 10];
  if (forme == "ouiNon") return [0, 1];
  if (forme == "poids") return [Math.floor(Math.min(...valeurs)) - 1, Math.ceil(Math.max(...valeurs)) + 1];
  return [0, Math.max(1, ...valeurs) * 1.1];
}

interface ProprietesDuDessin {
  mesure: Mesure;
  /** Un point réussi ou non par jour. */
  ouiNon: boolean;
  points: Point[];
  choisi: Point;
  choisir: (date: string) => void;
  enMoyenne: number;
  dire: (v: number) => string;
  ecrire: (date: string) => string;
  /** Le jour du point, ou le début de la période qu'il réunit. */
  quand: (date: string) => string;
}
function Dessin({ mesure, ouiNon, points, choisi, choisir, enMoyenne, dire, ecrire, quand }: ProprietesDuDessin) {
  const { forme, titre } = mesure,
    courbe = forme == "note" || forme == "poids",
    remplis = points.filter(estRempli),
    pas = LARGEUR / points.length,
    [bas, haut] = bornes(
      mesure,
      remplis.map(p => p.valeur),
    ),
    x = (i: number) => (i + 0.5) * pas,
    y = (v: number) => BAS - ((v - bas) / (haut - bas)) * (BAS - HAUT),
    hautDuCurseur = ouiNon ? 98 : HAUT - 8,
    yMoyenne = y(enMoyenne);
  // Toucher ou glisser sur le dessin lit la valeur du jour.
  const viser = (e: PointerEvent<SVGSVGElement>) => {
    const cadre = e.currentTarget.getBoundingClientRect(),
      i = Math.floor(((e.clientX - cadre.left) / cadre.width) * points.length);
    choisir(points[Math.max(0, Math.min(points.length - 1, i))].date);
  };
  return (
    <>
      <svg
        className="stats"
        viewBox={ouiNon ? `0 92 ${LARGEUR} 78` : `0 0 ${LARGEUR} 170`}
        role="img"
        aria-label={tr(titre)}
        onPointerDown={viser}
        onPointerMove={viser}
      >
        <path d={`M0 ${BAS}H${LARGEUR}`} className="axis" />
        {forme == "note" && <path d={`M0 ${y(5)}H${LARGEUR}M0 ${y(10)}H${LARGEUR}`} className="axis" />}
        <rect
          className="cursor"
          x={points.indexOf(choisi) * pas}
          y={hautDuCurseur}
          width={pas}
          height={BAS - hautDuCurseur}
          rx="6"
        />
        {points.map((point, i) => {
          const actif = point == choisi ? " on" : "";
          if (!estRempli(point))
            return <circle key={point.date} cx={x(i)} cy={BAS - 4} r="1.4" className={"none" + actif} />;
          if (courbe) return null;
          return ouiNon ? (
            <circle
              key={point.date}
              cx={x(i)}
              cy={BAS - 24}
              r={Math.min(8, pas * 0.38)}
              className={(point.valeur ? "dot" : "miss") + actif}
            />
          ) : (
            <path
              key={point.date}
              className={"column" + actif}
              style={{ "--i": i } as CSSProperties}
              d={colonne(x(i), Math.max(2, BAS - y(point.valeur)), Math.min(24, pas - 4))}
            />
          );
        })}
        {courbe && (
          <Courbe
            points={points.flatMap((p, i) =>
              p.moities
                ? p.moities.flatMap((v, k) => (v == null ? [] : [[x(i) + (k - 0.5) * pas * 0.5, y(v)] as const]))
                : estRempli(p)
                  ? [[x(i), y(p.valeur)] as const]
                  : [],
            )}
            petits={points.length > 14}
          />
        )}
        {!ouiNon && remplis.length > 1 && (
          <>
            <path d={`M0 ${yMoyenne}H${LARGEUR}`} className="mean" />
            <text x={LARGEUR} y="9" textAnchor="end">
              {frEn("- - moyenne ", "- - average ") + dire(enMoyenne)}
            </text>
          </>
        )}
        <text x="0" y="161" textAnchor="start">
          {ecrire(points[0].date)}
        </text>
        <text x={x(Math.floor(points.length / 2))} y="161" textAnchor="middle">
          {ecrire(points[Math.floor(points.length / 2)].date)}
        </text>
        <text x={LARGEUR} y="161" textAnchor="end">
          {ecrire(points.at(-1)!.date)}
        </text>
      </svg>
      <p className="readout">
        <span>{quand(choisi.date)}</span>
        <b>
          {choisi.valeur == null
            ? frEn("non rempli", "not filled in")
            : choisi.moities?.every(v => v != null)
              ? choisi.moities.map(v => dire(v!)).join(" → ")
              : dire(choisi.valeur)}
        </b>
      </p>
    </>
  );
}

/** Tracé d'une colonne aux coins du haut arrondis, posée sur l'axe. */
function colonne(centre: number, hauteur: number, largeur: number) {
  const coin = Math.min(4, hauteur, largeur / 2);
  return (
    `M${centre - largeur / 2} ${BAS}v${coin - hauteur}q0 ${-coin} ${coin} ${-coin}` +
    `h${largeur - 2 * coin}q${coin} 0 ${coin} ${coin}v${hauteur - coin}z`
  );
}

function Courbe({ points, petits }: { points: (readonly [number, number])[]; petits: boolean }) {
  const trace = "M" + points.map(p => p.map(n => n.toFixed(1)).join(" ")).join("L");
  return (
    <>
      <path className="area" d={`${trace}L${points.at(-1)![0]} ${BAS}L${points[0][0]} ${BAS}z`} />
      <path className="curve" d={trace} pathLength={1} />
      {points.map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={petits ? 2 : 4.5} className={petits ? "dot small" : "dot"} />
      ))}
    </>
  );
}
