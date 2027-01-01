import { Bouton, Choix, teinte } from "../../composants/Base";
import { useBanque, useFaireTomber } from "../../composants/SouvenirTombe";
import { themeDe, TUILES } from "../../donnees/themes";
import { couleurDeTuile } from "../../outils/couleurs";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { MURS, mursChoisis } from "../../outils/mur";
import {
  appliquerFormule,
  formuleActive,
  montre,
  niveau,
  type Formule,
  type Morceau,
  type Niveau,
} from "../../outils/panneaux";
import { rythmeDesQuetes } from "../../outils/quetes";
import { ASSEZ, peutSecouer } from "../../outils/secouer";
import { PARTIES } from "../../outils/planner";
import { AuReveil } from "../planner/Affirmations";
import { Ia } from "./Ia";
import { Bascule, Famille, Rangee, Segment } from "./Menu";

const PAGES: [Morceau, string][] = [
    ["habitudes", "Habitudes"],
    ["raconte", "Raconte"],
    ["cercle", "Cercle"],
    ["biblio", "Bibliothèque"],
    ["question", "La question du jour"],
    ["voix", "Garder ma voix"],
    ["capsule", "Capsule temporelle"],
    ["annee", "Mot de l'année"],
    ["voyages", "Mes voyages"],
    ["essai", "Mes expériences"],
  ],
  ACCUEIL: [Morceau, string][] = [
    ["meteo", "Météo"],
    ["agenda", "Agenda"],
    ["oeuvre", "L’œuvre du jour"],
    ["mot", "Mot du jour"],
  ];

const regler = (cle: string, valeur: Niveau) =>
  modifier(j => {
    (j.pan ??= {})[cle] = valeur;
  });

/** Ce que l'app montre, du plus simple au plus complet. */
export function Contenu() {
  const j = useJournal();
  return (
    <>
      <Famille nom="Mon Nisshin">
        <ChoixDeLaFormule />
        <p>
          <small>{tr("Cacher n'efface rien : tes réponses reviennent avec le panneau.")}</small>
        </p>
        <Bascule
          nom="Jours de travail"
          aide="Ces jours-là, trois questions suffisent. La mallette ou la montagne, en haut, dit quel jour c'est."
          actif={montre(j, "jours")}
          basculer={oui => regler("jours", oui ? "2" : "0")}
        />
        {montre(j, "biblio") && (
          <Bascule
            nom="Morceaux"
            aide="Dans la bibliothèque : ceux que tu adores écouter, et ceux que tu joues, avec tes instruments."
            actif={montre(j, "morceaux")}
            basculer={oui => regler("morceaux", oui ? "2" : "0")}
          />
        )}
        <Bascule
          nom="Cacher les questions jamais remplies"
          aide="Après trente jours où un thème a été rempli. Elles reviennent dès que tu coupes ce réglage."
          actif={j.pan?.vides == "0"}
          basculer={oui => regler("vides", oui ? "0" : "2")}
        />
      </Famille>
      <Famille nom="Chaque jour, me proposer">
        <Rangee nom="Une quête">
          <Segment
            options={[
              ["2", "Chaque jour"],
              ["1", "Par semaine"],
              ["0", "Jamais"],
            ]}
            valeur={rythmeDesQuetes(j)}
            choisir={rythme => regler("quetes", rythme)}
          />
          <small>
            {tr("Une petite chose à faire, cachée tant que tu ne l'as pas touchée. Aucune les jours de travail.")}
          </small>
        </Rangee>
        <Morceaux
          liste={[
            ["photo", "Une photo ou une seconde filmée"],
            ["idee", "L'idée du jour"],
          ]}
        />
        {peutSecouer && <Secouer />}
        <Bascule
          nom="Alléger ce qui ne sert plus"
          aide="Une question de temps en temps : garder, mettre en pause ou cacher. Une par semaine au plus, et rien ne s'efface."
          actif={montre(j, "alleger")}
          basculer={oui => regler("alleger", oui ? "2" : "0")}
        />
      </Famille>
      <Famille nom="Mes thèmes">
        <Themes />
      </Famille>
      <Famille nom="Mes pages">
        <Morceaux liste={PAGES} />
        {montre(j, "cercle") && (
          <Rangee nom="Prénoms sur la carte du Cercle">
            <Segment
              options={[
                ["", "Selon le zoom"],
                ["1", "Toujours tous"],
              ]}
              valeur={j.noms ?? ""}
              choisir={noms =>
                modifier(j => {
                  j.noms = noms;
                })
              }
            />
          </Rangee>
        )}
      </Famille>
      <Famille nom="Planner">
        <Bascule
          nom="Afficher le Planner"
          aide="Objectifs, roue de la vie, carte du monde… Coupé, l'onglet disparaît, et ce que tu y as mis t'attend."
          actif={montre(j, "planner")}
          basculer={oui => regler("planner", oui ? "2" : "0")}
        />
        {montre(j, "planner") && (
          <>
            <Rangee nom="Dedans, garder">
              <div className="chips">
                {PARTIES.map(([cle, nom]) => (
                  <Bouton
                    key={cle}
                    classe="chip"
                    actif={montre(j, cle)}
                    onClick={() => regler(cle, montre(j, cle) ? "0" : "2")}
                  >
                    {tr(nom)}
                  </Bouton>
                ))}
              </div>
            </Rangee>
            {montre(j, "plMots") && (
              <Rangee nom="Le matin, me dire">
                <AuReveil />
              </Rangee>
            )}
          </>
        )}
      </Famille>
      <Ia />
      <Famille nom="Page d’accueil">
        <Morceaux liste={ACCUEIL} />
        {montre(j, "oeuvre") && <AuMur />}
      </Famille>
      <Famille nom="Calendrier">
        <Rangee nom="Dans les cases du journal">
          <Choix
            options={CASES.map(([cle, nom]) => [cle, tr(nom)] as const)}
            valeur={j.cases ?? ""}
            choisir={cases =>
              modifier(j => {
                j.cases = cases;
              })
            }
          />
        </Rangee>
      </Famille>
    </>
  );
}

/** Secouer le téléphone, et de quoi essayer sans le faire. */
function Secouer() {
  const j = useJournal(),
    n = useBanque().length,
    faire = useFaireTomber();
  return (
    <>
      <Bascule
        nom="Secouer pour un souvenir"
        aide="L'app ouverte, secoue le téléphone : un bon souvenir tombe, photo, phrase ou voix."
        actif={montre(j, "secouer")}
        basculer={oui => regler("secouer", oui ? "2" : "0")}
      />
      {montre(j, "secouer") &&
        (n >= ASSEZ ? (
          <Bouton classe="chip" onClick={faire}>
            {tr("Essayer sans secouer")}
          </Bouton>
        ) : (
          <p>
            <small>
              {frEn(
                `Il en faut ${ASSEZ} pour que ce soit une surprise. Tu en as ${n}, et ils ne comptent qu'après trois semaines.`,
                `It takes ${ASSEZ} for it to be a surprise. You have ${n}, and they only count after three weeks.`,
              )}
            </small>
          </p>
        ))}
    </>
  );
}

const CASES: [string, string][] = [
  ["", "Ma photo, sinon l'œuvre"],
  ["photo", "Mes photos"],
  ["art", "Les œuvres du jour"],
  ["couleur", "Des couleurs"],
];

/** Ce qui s'accroche chaque jour à l'accueil ; toujours au moins une sorte. */
function AuMur() {
  const choisis = mursChoisis(useJournal().mur),
    actifs: string[] = choisis.length ? choisis : ["t"];
  const basculer = (cle: string) => {
    const suivants = actifs.includes(cle) ? actifs.filter(c => c != cle) : [...actifs, cle];
    if (suivants.length)
      modifier(j => {
        j.mur = suivants.join("");
      });
  };
  return (
    <Rangee nom="L'œuvre du jour peut être">
      <div className="chips">
        {MURS.map(([cle, nom]) => (
          <Bouton key={cle} classe="chip" actif={actifs.includes(cle)} onClick={() => basculer(cle)}>
            {tr(nom)}
          </Bouton>
        ))}
      </div>
      <small>{tr("Les films et les albums se cherchent en ligne. Sans réseau, un tableau prend leur place.")}</small>
    </Rangee>
  );
}

function Themes() {
  const j = useJournal();
  return TUILES.flatMap(tuile =>
    tuile.themes.map(id => (
      <div key={id} className="theme-au-choix" style={teinte(couleurDeTuile(j, tuile.nom))}>
        <span>{tr(themeDe(id).nom)}</span>
        <Segment
          options={[
            ["0", "Caché"],
            ["1", "Rapide"],
            ["2", "Détaillé"],
          ]}
          valeur={niveau(j, id)}
          choisir={valeur => regler(id, valeur)}
        />
      </div>
    )),
  );
}

function Morceaux({ liste }: { liste: [Morceau, string][] }) {
  const j = useJournal();
  return liste.map(([cle, nom]) => (
    <Bascule key={cle} nom={nom} actif={montre(j, cle)} basculer={oui => regler(cle, oui ? "2" : "0")} />
  ));
}

const FORMULES: [Formule, string, string][] = [
  ["essentiel", "Essentiel", "Sommeil, humeur, note du jour et habitudes. Trente secondes."],
  ["complet", "Complet", "Tous les thèmes, avec tous leurs détails."],
  ["carte", "À la carte", "Tu choisis chaque panneau, et sa longueur."],
];

/** Sert aussi à la page de bienvenue. */
export function ChoixDeLaFormule({ bienvenue }: { bienvenue?: boolean }) {
  const j = useJournal(),
    [ouverte, setOuverte] = useGarde("choix à la carte", false),
    active = ouverte ? "carte" : formuleActive(j);
  const choisir = (formule: Formule) => {
    setOuverte(formule == "carte");
    if (formule != "carte") modifier(j => appliquerFormule(j, formule));
  };
  return (
    <>
      <div className="formules">
        {FORMULES.map(([cle, nom, aide]) => (
          <Bouton key={cle} classe="" actif={active == cle} onClick={() => choisir(cle)}>
            <b>{tr(nom)}</b>
            <small>{tr(aide)}</small>
          </Bouton>
        ))}
      </div>
      {active == "carte" && bienvenue && <Themes />}
    </>
  );
}
