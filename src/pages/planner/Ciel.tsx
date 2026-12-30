import { useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Dessin } from "../../composants/Picto";
import * as astres from "../../outils/astres";
import { couleurUnique } from "../../outils/couleurs";
import { aujourdhui, nomDuMois } from "../../outils/dates";
import { useJournal, type Planner } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

/** Des repères pour l'ascendant : une ville proche suffit. */
const VILLES: Record<string, [number, number]> = {
  Toulouse: [43.6, 1.44],
  Bordeaux: [44.84, -0.58],
  Pau: [43.3, -0.37],
  Montpellier: [43.61, 3.88],
  Marseille: [43.3, 5.37],
  Nice: [43.7, 7.27],
  Lyon: [45.76, 4.84],
  Limoges: [45.83, 1.26],
  Nantes: [47.22, -1.55],
  Rennes: [48.11, -1.68],
  Paris: [48.86, 2.35],
  Lille: [50.63, 3.06],
  Strasbourg: [48.58, 7.75],
};
const CARTES = [
  ["ce", "Le ciel ce soir"],
  ["mois", "Thème du mois"],
  ["signe", "Mon signe"],
  ["lune", "Signe lunaire"],
  ["asc", "Ascendant"],
  ["animal", "Animal japonais"],
  ["chemin", "Chemin de vie"],
  ["annee", "Mon année"],
] as const;

/** Un miroir pour le plaisir : les signes et les nombres se calculent, les textes sont écrits d'avance. */
export function Ciel() {
  const j = useJournal(),
    { ne, sans = [] } = j.plan ?? {},
    [regle, setRegle] = useState(!ne),
    voir = (cle: string) => !sans.includes(cle),
    maintenant = Date.now(),
    jour = aujourdhui(),
    mois = jour.slice(0, 7),
    leMois = ne && astres.PERIODES[astres.moisPersonnel(ne.j, mois)];
  return (
    <>
      <EnTeteDePartie titre="Ciel et nombres">
        <Dessin
          nom={tr("Ma naissance, et ce que je veux voir")}
          picto="ecrire"
          actif={regle}
          onClick={() => setRegle(!regle)}
        />
      </EnTeteDePartie>
      {regle && <Reglages ne={ne} sans={sans} />}
      {voir("ce") && (
        <div className="g panel" style={teinte(couleurUnique(j) ?? "#8fd3f4")}>
          <small>{tr("Ce soir")}</small>
          <h3>{tr(astres.phase(maintenant))}</h3>
          <small>{frEn("en ", "in ") + tr(astres.SIGNES[astres.signe(astres.lune(maintenant))][0])}</small>
        </div>
      )}
      {leMois && voir("mois") && (
        <div className="g panel" style={teinte(couleurUnique(j) ?? "#c25b9c")}>
          <small>{nomDuMois(mois) + frEn(", ton mois pour", ", your month to")}</small>
          <h3>{tr(leMois[0]).toLowerCase()}</h3>
          <p>{tr(leMois[1])}</p>
        </div>
      )}
      {ne && <Cartes ne={ne} voir={voir} annee={+jour.slice(0, 4)} />}
      <p>
        <small>{tr("Pour le plaisir : un miroir, pas une prédiction. Les textes sont écrits d'avance.")}</small>
      </p>
    </>
  );
}

/** Sans l'heure, un signe a pu changer dans la journée : on montre alors les deux. */
function signesPossibles(ne: NonNullable<Planner["ne"]>, longitude: (instant: number) => number) {
  const heures = ne.h ? [ne.h] : ["00:00", "23:59"],
    numeros = new Set(heures.map(h => astres.signe(longitude(astres.instantDe(ne.j, h, ne.f)))));
  return [...numeros].map(n => astres.SIGNES[n]);
}

function Cartes({
  ne,
  voir,
  annee,
}: {
  ne: NonNullable<Planner["ne"]>;
  voir: (cle: string) => boolean;
  annee: number;
}) {
  const unique = couleurUnique(useJournal()),
    ou = (signes: [string, string][]) => signes.map(s => tr(s[0])).join(frEn(" ou ", " or ")),
    quoi = (signes: [string, string][]) => (signes.length > 1 ? tr("ajoute ton heure pour savoir") : tr(signes[0][1])),
    solaire = signesPossibles(ne, astres.soleil),
    lunaire = signesPossibles(ne, astres.lune),
    levant =
      ne.h && ne.la != null && ne.lo != null
        ? astres.SIGNES[astres.signe(astres.ascendant(astres.instantDe(ne.j, ne.h, ne.f), ne.la, ne.lo))]
        : null,
    [bete, signe] = astres.animal(+ne.j.slice(0, 4)),
    [betePresente, signePresent] = astres.animal(annee),
    chemin = astres.cheminDeVie(ne.j),
    cette = astres.anneePersonnelle(ne.j, annee);
  const cartes: [string, string, string, string, React.ReactNode, string][] = [
    ["signe", "Mon signe", "#f2a541", ou(solaire), null, quoi(solaire)],
    ["lune", "Signe lunaire", "#5b7fd6", ou(lunaire), null, quoi(lunaire)],
    [
      "asc",
      "Ascendant",
      "#2a9d8f",
      levant ? tr(levant[0]) : "?",
      null,
      tr(levant?.[1] ?? "il faut l'heure et la ville"),
    ],
    [
      "animal",
      "Né l'année du",
      "#ee5a3f",
      tr(bete),
      <i>{signe}</i>,
      `${annee} : ${tr(betePresente).toLowerCase()} ${signePresent}`,
    ],
    ["chemin", "Chemin de vie", "#c25b9c", String(chemin), null, tr(astres.CHEMINS[chemin])],
    ["annee", frEn("Mon année ", "My year ") + annee, "#8b6fc0", String(cette), null, tr(astres.PERIODES[cette][0])],
  ];
  return (
    <div className="grid cartes-du-ciel">
      {cartes
        .filter(([cle]) => voir(cle))
        .map(([cle, nom, couleur, titre, dessin, texte]) => (
          <div key={cle} className="g panel" style={teinte(unique ?? couleur)}>
            <small>{tr(nom)}</small>
            <h3>
              {titre} {dessin}
            </h3>
            <small>{texte}</small>
          </div>
        ))}
    </div>
  );
}

function Reglages({ ne, sans }: { ne: Planner["ne"]; sans: string[] }) {
  const { city } = useJournal(),
    // La ville de la météo, si elle n'est pas déjà dans la liste.
    villes = {
      ...VILLES,
      ...(city && !VILLES[city.name] ? { [city.name]: [city.lat, city.lon] as [number, number] } : {}),
    },
    changer = (partie: Partial<NonNullable<Planner["ne"]>>) =>
      planifier(p => {
        if (partie.j) p.ne = { ...p.ne, ...partie, j: partie.j };
        else if (p.ne) Object.assign(p.ne, partie);
        // Une naissance est à l'heure de son pays, même si l'on voyage ensuite.
        if (p.ne) p.ne.f ??= Intl.DateTimeFormat().resolvedOptions().timeZone;
      });
  return (
    <div className="g panel">
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Ma naissance")}</span>
          <input
            type="date"
            value={ne?.j ?? ""}
            max={aujourdhui()}
            onChange={e => /^[12]\d{3}-/.test(e.target.value) && changer({ j: e.target.value })}
          />
        </label>
        <label>
          <span className="lab">{tr("Heure (facultatif)")}</span>
          <input
            type="time"
            value={ne?.h ?? ""}
            disabled={!ne}
            onChange={e =>
              e.target.value ? changer({ h: e.target.value }) : planifier(p => void (p.ne && delete p.ne.h))
            }
          />
        </label>
      </div>
      {ne?.h && (
        <>
          <span className="lab">{tr("Près de quelle ville ? Sert seulement à l'ascendant.")}</span>
          <Choix
            options={Object.keys(villes).map(v => [v, v] as const)}
            valeur={ne.v}
            choisir={v => changer({ v, la: villes[v][0], lo: villes[v][1] })}
          />
        </>
      )}
      <span className="lab">{tr("Ce que je veux voir")}</span>
      <div className="chips">
        {CARTES.map(([cle, nom]) => (
          <Bouton
            key={cle}
            classe="chip"
            actif={!sans.includes(cle)}
            onClick={() =>
              planifier(p => {
                p.sans = sans.includes(cle) ? sans.filter(s => s != cle) : [...sans, cle];
              })
            }
          >
            {tr(nom)}
          </Bouton>
        ))}
      </div>
    </div>
  );
}
