import { useMemo, useState, type CSSProperties } from "react";
import { Bouton, teinte } from "../../composants/Base";
import { ChercherVille } from "../../composants/ChercherVille";
import { ASTRES, CarteDuCiel, Trace } from "../../composants/CarteDuCiel";
import { Dessin, Picto } from "../../composants/Picto";
import { Pinceau } from "../../composants/Pinceau";
import * as astres from "../../outils/astres";
import { couleurUnique } from "../../outils/couleurs";
import { aujourdhui, moisDe, nomDuMois } from "../../outils/dates";
import { useJournal, type Planner } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

type Naissance = NonNullable<Planner["ne"]>;
const CARTES = [
  ["ce", "Le ciel ce soir"],
  ["carte", "Ma carte du ciel"],
  ["elements", "Mes éléments"],
  ["nombres", "Mes nombres"],
  ["animal", "Animal japonais"],
] as const;

/** Un miroir pour le plaisir : les signes et les nombres se calculent, les textes sont écrits d'avance. */
export function Ciel() {
  const j = useJournal(),
    { ne, sans = [] } = j.plan ?? {},
    [regle, setRegle] = useState(!ne),
    voir = (cle: string) => !sans.includes(cle),
    unique = couleurUnique(j),
    natale = useMemo(() => (ne ? maCarte(ne) : null), [ne]);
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
      {voir("ce") && <CeSoir />}
      {ne && natale && voir("carte") && <Natale natale={natale} ne={ne} unique={unique} />}
      {natale && voir("elements") && <Elements natale={natale} unique={unique} />}
      {ne && voir("nombres") && <Nombres ne={ne} nom={j.name} unique={unique} />}
      {ne && voir("animal") && <Animal annee={+ne.j.slice(0, 4)} />}
      <p>
        <small>
          {tr(
            "Pour le plaisir : un miroir, pas une prédiction. Les positions sont calculées, les textes sont écrits d'avance.",
          )}
        </small>
      </p>
    </>
  );
}

/** La lune telle qu'on la verra, et des étoiles qui scintillent. */
function CeSoir() {
  const [maintenant] = useState(Date.now),
    age = astres.age(maintenant),
    jours = Math.round(astres.avantLaPleineLune(maintenant));
  return (
    <div className="g panel nuit">
      <svg className="etoiles" viewBox="0 0 400 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {ETOILES.map(([x, y, r, clarte], i) => (
          <circle key={i} cx={x} cy={y} r={r} opacity={clarte} style={{ animationDelay: -(i % 11) * 0.4 + "s" }} />
        ))}
      </svg>
      <Lune age={age} />
      <div>
        <small>{tr("Ce soir")}</small>
        <h3>{tr(astres.phase(maintenant))}</h3>
        <small>
          {frEn("en ", "in ") + tr(astres.SIGNES[astres.signe(astres.lune(maintenant))][0])}
          {" · "}
          {frEn("éclairée à ", "lit at ") + Math.round((1 - Math.cos((age * Math.PI) / 180)) * 50) + " %"}
        </small>
        <small>
          {jours
            ? frEn(
                `pleine lune dans ${jours} jour${jours > 1 ? "s" : ""}`,
                `full moon in ${jours} day${jours > 1 ? "s" : ""}`,
              )
            : tr("pleine lune aujourd'hui")}
        </small>
      </div>
    </div>
  );
}
/** Toujours les mêmes, semées sans ordre : x, y, taille, clarté. */
const ETOILES = Array.from({ length: 44 }, (_, i) => {
  const hasard = (n: number) => Math.abs(Math.sin(i * n) * 43_758.5) % 1;
  return [hasard(12.9898) * 400, hasard(78.233) * 130, 0.6 + hasard(3.7) * 1.1, 0.15 + hasard(9.1) * 0.5];
});

function Lune({ age }: { age: number }) {
  const croit = age < 180,
    large = Math.cos((age * Math.PI) / 180),
    r = 44;
  return (
    <svg className="lune" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={r} className="nuit-de-la-lune" />
      {/* Un bord rond, et l'ombre qui se creuse ou se gonfle. */}
      <path
        d={`M50 ${50 - r}A${r} ${r} 0 0 ${croit ? 1 : 0} 50 ${50 + r}A${Math.abs(large) * r} ${r} 0 0 ${croit == large > 0 ? 0 : 1} 50 ${50 - r}Z`}
      />
      <g>
        <circle cx="38" cy="38" r="8" />
        <circle cx="58" cy="60" r="11" />
        <circle cx="62" cy="34" r="5" />
      </g>
    </svg>
  );
}

export interface MaCarte {
  positions: Record<string, number>;
  /** L'autre signe où la Lune a pu être, quand l'heure manque. */
  autreLune?: number;
}
function maCarte(ne: Naissance): MaCarte {
  const a = (heure: string) => astres.instantDe(ne.j, heure, ne.f),
    instant = a(ne.h ?? "12:00"),
    positions = astres.carteDuCiel(instant);
  if (ne.h && ne.la != null && ne.lo != null) positions.Ascendant = astres.ascendant(instant, ne.la, ne.lo);
  // Sans l'heure, la Lune a pu changer de signe dans la journée.
  const signes = ne.h ? [] : ["00:00", "23:59"].map(h => astres.signe(astres.lune(a(h)))),
    autreLune = signes.find(s => s != astres.signe(positions.Lune));
  return { positions, autreLune };
}

function Natale({ natale, ne, unique }: { natale: MaCarte; ne: Naissance; unique: string | null }) {
  const [astre, setAstre] = useState("Soleil"),
    choisi = natale.positions[astre] == null ? "Soleil" : astre,
    { couleur, role } = ASTRES[choisi],
    signe = astres.signe(natale.positions[choisi]),
    nom = tr(astres.SIGNES[signe][0]);
  return (
    <div className="g panel natale" style={teinte(unique ?? couleur)}>
      <h3>{tr("Ma carte du ciel")}</h3>
      <small>{tr("Touche un astre.")}</small>
      <CarteDuCiel positions={natale.positions} choisi={choisi} choisir={setAstre} unique={unique} />
      <div className="lecture" aria-live="polite">
        <Trace nom={choisi} />
        <div>
          <b>
            {choisi == "Lune" && natale.autreLune != null
              ? `${tr("Lune")}${frEn(" en ", " in ")}${nom}${frEn(" ou ", " or ")}${tr(astres.SIGNES[natale.autreLune][0])}`
              : `${tr(choisi)}${frEn(" en ", " in ")}${nom}`}
          </b>
          <p>{tr(role) + frEn(" : ", ": ") + tr(astres.MANIERES[signe])}</p>
        </div>
      </div>
      {natale.positions.Ascendant == null && (
        <small>
          {tr(
            ne.h
              ? "Ajoute ta ville de naissance pour voir ton ascendant."
              : "Ajoute ton heure et ta ville de naissance pour voir ton ascendant.",
          )}
        </small>
      )}
    </div>
  );
}

const ELEMENTS = [
  ["Feu", "#ee5a3f", "flamme"],
  ["Terre", "#2a9d8f", "montagne"],
  ["Air", "#f2a541", "etoile"],
  ["Eau", "#3fa9c9", "eau"],
] as const;
/** Combien d'astres dans chaque élément. */
function Elements({ natale, unique }: { natale: MaCarte; unique: string | null }) {
  const signes = Object.values(natale.positions).map(astres.signe),
    combien = ELEMENTS.map((_, i) => signes.filter(s => s % 4 == i).length),
    fort = combien.indexOf(Math.max(...combien)),
    // Deux éléments à égalité : aucun ne mène.
    seul = combien.lastIndexOf(combien[fort]) == fort;
  return (
    <div className="g panel" style={teinte(unique ?? ELEMENTS[fort][1])}>
      <h3>{tr("Mes éléments")}</h3>
      <div className="elements">
        {ELEMENTS.map(([nom, couleur, picto], i) => (
          <div key={nom} style={teinte(unique ?? couleur, { "--part": combien[i] / signes.length } as CSSProperties)}>
            <Picto nom={picto} />
            <span>{tr(nom)}</span>
            <i />
            <small>{frEn(`${combien[i]} sur ${signes.length}`, `${combien[i]} of ${signes.length}`)}</small>
          </div>
        ))}
      </div>
      <p>{tr(seul ? astres.TEMPERAMENTS[fort] : astres.EQUILIBRE)}</p>
    </div>
  );
}

/** Trois nombres pour toujours, et trois pour maintenant. */
function Nombres({ ne, nom, unique }: { ne: Naissance; nom: string; unique: string | null }) {
  const [choisi, setChoisi] = useState(0),
    jour = aujourdhui(),
    prenom = astres.nombreDuPrenom(nom),
    nombres: [string, number, string, string, boolean][] = [
      [tr("Chemin de vie"), astres.cheminDeVie(ne.j), "#c25b9c", "Le fil de toute une vie", false],
      ...(prenom
        ? [
            [tr("Mon prénom"), prenom, "#f2a541", "Ce que ton prénom met en avant", false] as [
              string,
              number,
              string,
              string,
              boolean,
            ],
          ]
        : []),
      [tr("Ma naissance"), astres.jourDeNaissance(ne.j), "#2a9d8f", "Ce qui te vient sans effort", false],
      [jour.slice(0, 4), astres.anneePersonnelle(ne.j, +jour.slice(0, 4)), "#8b6fc0", "L'humeur de ton année", true],
      [
        nomDuMois(moisDe(jour), true),
        astres.moisPersonnel(ne.j, moisDe(jour)),
        "#3fa9c9",
        "L'humeur de ton mois",
        true,
      ],
      [tr("Aujourd'hui"), astres.jourPersonnel(ne.j, jour), "#ee5a3f", "L'humeur du jour", true],
    ],
    [, n, couleur, quoi, passe] = nombres[choisi] ?? nombres[0];
  return (
    <div className="g panel" style={teinte(unique ?? couleur)}>
      <h3>{tr("Mes nombres")}</h3>
      <div className="nombres">
        {nombres.map(([titre, n, couleur], i) => (
          <button
            key={titre}
            type="button"
            aria-pressed={i == choisi}
            style={teinte(unique ?? couleur)}
            onClick={() => setChoisi(i)}
          >
            <b>{n}</b>
            <small>{titre}</small>
          </button>
        ))}
      </div>
      <p aria-live="polite">
        <small>{tr(quoi)}</small>
        <br />
        {tr(passe ? astres.PERIODES[n][0] : astres.CHEMINS[n]) +
          ". " +
          tr(passe ? astres.PERIODES[n][1] : astres.VOIES[n])}
      </p>
    </div>
  );
}

function Animal({ annee }: { annee: number }) {
  const cette = +aujourdhui().slice(0, 4),
    [nom, signe] = astres.animal(annee),
    [nomPresent, signePresent] = astres.animal(cette),
    dire = (nom: string, annee: number) => {
      const element = tr(astres.elementDeLAnnee(annee));
      return frEn(`${nom} de ${element}`, `${element} ${nom}`).replace("de eau", "d'eau");
    };
  return (
    <div className="g panel" style={teinte("#ee5a3f")}>
      <h3>{tr("Mon animal japonais")}</h3>
      <div className="lecture animal">
        <Pinceau mots={signe} />
        <div>
          <b>{dire(tr(nom), annee)}</b>
          <p>{tr(astres.CARACTERES[signe])}</p>
          <small>
            {`${cette} : `}
            {dire(tr(nomPresent).toLowerCase(), cette)} {signePresent}
          </small>
        </div>
      </div>
    </div>
  );
}

function Reglages({ ne, sans }: { ne: Planner["ne"]; sans: string[] }) {
  const [cherche, setCherche] = useState(false),
    changer = (partie: Partial<Naissance>) =>
      planifier(p => {
        if (partie.j) p.ne = { ...p.ne, ...partie, j: partie.j };
        else if (p.ne) Object.assign(p.ne, partie);
        // Une naissance est à l'heure de son pays : celle de la ville, dès qu'on la connaît.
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
          <span className="lab">{tr("Ville de naissance, pour l'ascendant")}</span>
          {ne.v && !cherche ? (
            <div className="ajout">
              <span>{ne.v}</span>
              <Bouton classe="chip" onClick={() => setCherche(true)}>
                {tr("Changer")}
              </Bouton>
            </div>
          ) : (
            <ChercherVille
              choisir={({ name, latitude, longitude, timezone }) => {
                changer({
                  ...{ v: name, la: +latitude.toFixed(2), lo: +longitude.toFixed(2) },
                  ...(timezone && { f: timezone }),
                });
                setCherche(false);
              }}
            />
          )}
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
