import { useMemo, useState } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { OuEtAvecQui } from "../composants/OuEtAvecQui";
import { Dessin, Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { aujourdhui } from "../outils/dates";
import { detailsDe, useAffiches } from "../outils/affiches";
import { ASSEZ } from "../outils/aveugle";
import { derniereFois, seVoitAPlusieurs } from "../outils/bibliotheque";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useLudique } from "../outils/ludique";
import { useGarde } from "../outils/magasin";
import { useNouveau } from "../outils/nouveautes";
import { retenir, seRappeler } from "../outils/memoire";
import { allerVoir, APPRIS, BIBLIOTHEQUE, MES_TITRES, useNavigation } from "../outils/navigation";
import { simplifier } from "../outils/recit";
import { AutresOeuvres } from "./AutresOeuvres";
import { ALAveugle } from "./ALAveugle";
import { Envoyer } from "./Envoyer";
import { EnLigne } from "./EnLigne";
import { Etagere, type Gestes, type Rangee } from "./Etagere";
import { aFaire, FAITE, Fiche, Note, noter } from "./Fiches";
import { Finies } from "./Finies";
import { ActionsDuTableau, Galerie, TableauOuvert } from "./Galerie";
import { HallOfFame } from "./HallOfFame";
import { preparer, useTitres } from "./MesTitres";
import { ART, ChoixDuRang, Podium, type Candidat } from "./Podium";
import { Ressenti } from "./Ressenti";
import { A_COCHER, ACocher, Facons, LireUnFichier, mes } from "./Remplir";

const COULEUR = "#8a6d4b",
  TYPES = [
    ["Livre", "Livres"],
    ["Film", "Films"],
    ["Série", "Séries"],
    ["Animé", "Animés"],
    ["Jeu", "Jeux vidéo"],
    ["Album", "Albums"],
    [ART, "Art"],
  ];

/** Ce qui est fait, et ce qui attend, avec le mot qui convient à chaque rayon. */
const FAITES: Record<string, string> = {
  Livre: "Lus",
  Film: "Vus",
  Série: "Vues",
  Animé: "Vus",
  Jeu: "Joués",
  Album: "Écoutés",
};

/** Ce qui se finit en une fois : jamais « en cours ». */
const DUNE_TRAITE = ["Film", "Album"];

/** Une série rangée au mauvais endroit se déplace d'un toucher. */
const AUTRE_RAYON: Record<string, string> = { Série: "Animé", Animé: "Série" };

/** Mes livres, films, séries et albums, la galerie, et le Hall of Fame. */
export function Bibliotheque() {
  const { lib = [], appris = {} } = useJournal(),
    [type, setType] = useGarde("onglet", "Livre"),
    [rayon, setRayon] = useGarde<"fait" | "envie">("rayon", "fait"),
    [titre, setTitre] = useState(""),
    [aConfirmer, setAConfirmer] = useState<number | null>(null),
    /** Place de l'œuvre dont la fiche est ouverte. */
    [ouverte, setOuverte] = useState<number | null>(null),
    /** Place de l'œuvre tenue d'un appui long. */
    [tenue, setTenue] = useState<number | null>(null),
    /** La marche du podium à remplir. */
    [marche, setMarche] = useState<number | null>(null),
    { jour } = useNavigation(),
    [, setTitres] = useTitres(),
    [ampouleNeuve, ampouleVue] = useNouveau("appris"),
    ludiques = useLudique(),
    // Coupées, et rien d'appris : l'ampoule s'en va, une fois vue.
    avecAmpoule = ampouleNeuve || ludiques.actifs || !!Object.keys(appris).length,
    /** Le petit volet ouvert depuis les dessins du haut. */
    [volet, setVolet] = useState<"facons" | "fichier" | "liste" | "podium" | "aveugle" | "envoyer" | null>(null),
    /** Le rayon dont on voit le podium, et s'il s'est ouvert droit sur une place vide de la vitrine. */
    [podium, setPodium] = useState("Film"),
    [direct, setDirect] = useState(false),
    [vitrine, setVitrine] = useState(false),
    /** Le tableau décroché du mur. */
    [tableau, setTableau] = useState<string | null>(null),
    /** Celui qu'on tient d'un appui long. */
    [tableauTenu, setTableauTenu] = useState<string | null>(null);
  const aVoir = rayon == "envie";
  const ajouter = () => {
    if (!titre.trim()) return;
    modifier(
      j =>
        void (j.lib ??= []).unshift({
          type,
          title: titre.trim(),
          status: aVoir ? A_VOIR : DUNE_TRAITE.includes(type) ? "Terminé" : "En cours",
          log: {},
          le: aujourdhui(),
        }),
    );
    setTitre("");
    setAConfirmer(null);
  };
  const supprimer = (place: number) => {
    if (aConfirmer != place) return setAConfirmer(place);
    setAConfirmer(null);
    modifier(j => void j.lib!.splice(place, 1));
  };
  const gestes: Gestes = { ouvrir: setOuverte, tenir: setTenue },
    voulu = titre.trim(),
    duType = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre }) => oeuvre.type == type),
    enCours = aVoir ? [] : duType.filter(({ oeuvre }) => oeuvre.status == "En cours"),
    rangees = duType.filter(({ oeuvre }) =>
      aVoir ? oeuvre.status == A_VOIR : oeuvre.status != "En cours" && oeuvre.status != A_VOIR,
    ),
    choisie = ouverte == null ? undefined : lib[ouverte],
    prise = tenue == null ? undefined : lib[tenue],
    /** Referme la fiche ou les actions rapides ; ce qui était dessous réapparaît. */
    fermer = () => {
      setOuverte(null);
      setTenue(null);
      setAConfirmer(null);
    },
    fermerLeVolet = () => {
      setVolet(null);
      setMarche(null);
    };
  const montrer = (c: Candidat) => (c.type == ART ? setTableau(c.id) : setOuverte(+c.id)),
    choisirPour = (rayon: string, rang: number | null) => {
      setPodium(rayon);
      setMarche(rang);
      setDirect(rang != null);
      setVolet("podium");
    },
    // Venu d'une place vide de la vitrine, on y retourne aussitôt le titre choisi.
    choisirLaMarche = (rang: number | null) => (rang == null && direct ? fermerLeVolet() : setMarche(rang));
  /** Retour enlève une couche à la fois, et ne quitte la bibliothèque qu'à la dernière. */
  const reculer =
    tableau || tableauTenu
      ? () => {
          setTableau(null);
          setTableauTenu(null);
        }
      : choisie || prise
        ? fermer
        : marche
          ? () => choisirLaMarche(null)
          : volet == "fichier" || volet == "liste" || volet == "envoyer"
            ? () => setVolet("facons")
            : volet
              ? fermerLeVolet
              : vitrine
                ? () => setVitrine(false)
                : undefined;
  return (
    <>
      <EnTete page={BIBLIOTHEQUE} titre={vitrine ? "Hall of Fame" : BIBLIOTHEQUE} retour={reculer}>
        {!vitrine && (
          <>
            {A_COCHER[type] && (
              <button
                type="button"
                className={"outil" + (seRappeler("tiroirOuvert") ? "" : " invite")}
                aria-label={frEn("Remplir ", "Fill in ") + mes(type)}
                onClick={() => {
                  retenir("tiroirOuvert", 1);
                  setVolet("facons");
                }}
              >
                <Picto nom="tiroir" />
              </button>
            )}
            {avecAmpoule && (
              <button
                type="button"
                className={"outil" + (ampouleNeuve ? " invite" : "")}
                aria-label={tr("Ce que j'ai appris")}
                onClick={() => {
                  ampouleVue();
                  allerVoir(APPRIS);
                }}
              >
                <Picto nom="idee" />
              </button>
            )}
            <Bouton classe="btn semis trophee" aria-label="Hall of Fame" onClick={() => setVitrine(true)}>
              <Picto nom="podium" />
            </Bouton>
          </>
        )}
      </EnTete>
      {vitrine ? (
        <HallOfFame ouvrir={montrer} choisir={choisirPour} />
      ) : (
        <div className="rayons">
          <Choix
            options={TYPES.map(([t, nom]) => [t, tr(nom)] as const)}
            valeur={type}
            choisir={t => {
              setType(t);
              setTitre("");
              fermer();
            }}
            couleur={COULEUR}
          />
        </div>
      )}
      {vitrine ? null : type == ART ? (
        <>
          <div className="outils">
            <Saisie
              valeur={titre}
              saisir={setTitre}
              placeholder={tr("Chercher un titre, un peintre, un style")}
              aria-label={tr("Chercher un titre, un peintre, un style")}
              enterKeyHint="search"
              onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
            />
          </div>
          <Galerie voulu={titre} ouvrir={setTableau} tenir={setTableauTenu} />
        </>
      ) : (
        <>
          <div className="outils" style={teinte(COULEUR)}>
            <Saisie
              valeur={titre}
              saisir={setTitre}
              placeholder={tr("Chercher ou ajouter")}
              aria-label={tr("Chercher ou ajouter")}
              enterKeyHint="search"
              onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
            />
            {voulu ? (
              <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
            ) : (
              <>
                <Dessin nom={tr(FAITES[type])} picto="vu" actif={!aVoir} onClick={() => setRayon("fait")} />
                <Dessin nom={tr(aFaire(type))} picto="envie" actif={aVoir} onClick={() => setRayon("envie")} />
              </>
            )}
          </div>
          {voulu && (
            <small>
              {tr("Titre, nom ou année, dans tous les rayons. « Ajouter » le range dans")}{" "}
              {tr(TYPES.find(([t]) => t == type)![1])} · {tr(aVoir ? aFaire(type) : FAITES[type])}.
            </small>
          )}
          {!voulu && enCours.length > 0 && (
            <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
              <h3>{tr("En cours")}</h3>
              {enCours.map(({ oeuvre, place }) => (
                <Fiche key={place} oeuvre={oeuvre} place={place} options={["Terminé", "Arrêté", A_VOIR]}>
                  <Bouton onClick={() => supprimer(place)}>
                    {tr(aConfirmer == place ? "Confirmer la suppression" : "Supprimer")}
                  </Bouton>
                </Fiche>
              ))}
            </div>
          )}
          {!voulu && !rangees.length && !enCours.length && (
            <p className="vide">
              {tr(aVoir ? aFaire(type) : FAITES[type])} :{" "}
              {tr("rien ici pour l'instant. Ajoute un titre juste au-dessus.")}
            </p>
          )}
          {voulu && <Trouvees lib={lib} voulu={voulu} {...gestes} />}
          {voulu && <EnLigne key={type} type={type} nom={TYPES.find(([t]) => t == type)![1]} voulu={voulu} />}
          {!voulu && aVoir && rangees.length >= ASSEZ && (
            <Bouton classe="btn au-hasard" style={teinte(COULEUR)} onClick={() => setVolet("aveugle")}>
              <Picto nom="des" /> {tr("Choisir à l'aveugle")}
            </Bouton>
          )}
          {!voulu && rangees.length > 0 && (
            <Finies
              key={type + rayon}
              titre={aVoir ? aFaire(type) : FAITES[type]}
              type={type}
              aVoir={aVoir}
              liste={rangees}
              autres={duType.map(r => r.oeuvre)}
              {...gestes}
            />
          )}
        </>
      )}
      {/* Un seul volet à la fois : refermer une fiche ramène au podium d'où elle a été ouverte. */}
      {volet && !choisie && !prise && !tableau && (
        <Volet fermer={fermerLeVolet} style={teinte(COULEUR)}>
          {volet == "facons" && (
            <Facons
              type={type}
              raconter={() => {
                setTitres(null);
                allerVoir(MES_TITRES);
              }}
              cocher={() => setVolet("liste")}
              lire={() => setVolet("fichier")}
              envoyer={() => setVolet("envoyer")}
            />
          )}
          {volet == "fichier" && (
            <LireUnFichier
              type={type}
              lu={lues => {
                setTitres(preparer(lues, lib));
                allerVoir(MES_TITRES);
              }}
            />
          )}
          {volet == "envoyer" && <Envoyer key={type} type={type} />}
          {volet == "liste" && <ACocher key={type} type={type} />}
          {volet == "podium" && <Podium type={podium} ouvrir={montrer} rang={marche} choisir={choisirLaMarche} />}
          {volet == "aveugle" ? (
            <ALAveugle type={type} fermer={fermerLeVolet} />
          ) : (
            <div className="chips fin">
              {marche ? (
                <Bouton onClick={() => choisirLaMarche(null)}>{tr("Retour")}</Bouton>
              ) : volet == "fichier" || volet == "envoyer" ? (
                <Bouton onClick={() => setVolet("facons")}>{tr("Retour")}</Bouton>
              ) : (
                <Bouton onClick={fermerLeVolet}>{volet == "liste" ? frEn("Valider", "Done") : tr("Fermer")}</Bouton>
              )}
            </div>
          )}
        </Volet>
      )}
      {tableauTenu && (
        <Volet fermer={() => setTableauTenu(null)} style={teinte("#ee5a3f")}>
          <ActionsDuTableau fichier={tableauTenu} fermer={() => setTableauTenu(null)} />
        </Volet>
      )}
      {tableau && (
        <Volet fermer={() => setTableau(null)} style={teinte("#ee5a3f")}>
          <TableauOuvert fichier={tableau} fermer={() => setTableau(null)} />
        </Volet>
      )}
      {prise && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <h3>{prise.title}</h3>
          <Bouton
            classe="btn wide"
            onClick={() => {
              noter(tenue!, jour, prise.status == A_VOIR ? "Terminé" : A_VOIR);
              fermer();
            }}
          >
            {prise.status == A_VOIR
              ? tr("Marquer comme") + " " + tr(FAITE[prise.type]).toLowerCase()
              : tr("Remettre dans") + " « " + tr(aFaire(prise.type)) + " »"}
          </Bouton>
          {prise.status != A_VOIR && <ChoixDuRang type={prise.type} id={String(tenue)} />}
          <Bouton
            classe="btn wide"
            style={{ marginTop: 10 }}
            onClick={() => {
              supprimer(tenue!);
              if (aConfirmer == tenue) fermer();
            }}
          >
            {tr(aConfirmer == tenue ? "Confirmer la suppression" : "Supprimer")}
          </Bouton>
          <div className="chips fin">
            <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
          </div>
        </Volet>
      )}
      {choisie && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <Fiche
            oeuvre={choisie}
            place={ouverte!}
            valeur={choisie.status}
            options={
              choisie.status != A_VOIR
                ? ["Terminé", "Arrêté", ...(DUNE_TRAITE.includes(choisie.type) ? [] : ["Reprendre"])]
                : DUNE_TRAITE.includes(choisie.type)
                  ? ["Terminé"]
                  : ["Terminé", "Commencer"]
            }
          />
          <AutresOeuvres oeuvre={choisie} place={ouverte!} deplacer={setOuverte} />
          {choisie.status != A_VOIR && (
            <>
              {seVoitAPlusieurs(choisie.type) && (
                <OuEtAvecQui key={"ou" + ouverte} oeuvre={choisie} place={ouverte!} jour={derniereFois(choisie)} />
              )}
              <ChoixDuRang type={choisie.type} id={String(ouverte)} />
              <Note oeuvre={choisie} place={ouverte!} />
              <Ressenti key={ouverte} oeuvre={choisie} place={ouverte!} />
            </>
          )}
          {AUTRE_RAYON[choisie.type] && (
            <Bouton
              classe="lien-discret"
              onClick={() => modifier(j => void (j.lib![ouverte!].type = AUTRE_RAYON[choisie.type]))}
            >
              {tr(choisie.type == "Série" ? "Ranger dans les animés" : "Ranger dans les séries")}
            </Bouton>
          )}
          <div className="chips">
            <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
            <Bouton
              onClick={() => {
                supprimer(ouverte!);
                if (aConfirmer == ouverte) setOuverte(null);
              }}
            >
              {tr(aConfirmer == ouverte ? "Confirmer la suppression" : "Supprimer")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}

/** Ce qui répond à la recherche, tous rayons confondus : par titre, par nom ou par année. */
function Trouvees({ lib, voulu, ...gestes }: Gestes & { lib: Oeuvre[]; voulu: string }) {
  const { details } = useAffiches(),
    trouvees = useMemo(() => {
      const mots = simplifier(voulu).trim().split(/\s+/);
      return lib
        .map((oeuvre, place): Rangee => ({ oeuvre, place }))
        .filter(({ oeuvre }) => {
          const d = detailsDe(details, oeuvre),
            texte = simplifier([oeuvre.title, oeuvre.an ?? d?.an, ...(d?.par ?? [])].join(" "));
          return mots.every(mot => texte.includes(mot));
        });
    }, [lib, voulu, details]);
  return (
    <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
      {!trouvees.length && <p>{tr("Rien de ce nom dans ta bibliothèque.")}</p>}
      {TYPES.map(([type, nom]) => {
        const duType = trouvees.filter(({ oeuvre }) => oeuvre.type == type);
        return (
          duType.length > 0 && (
            <div key={type}>
              <h3>
                {tr(nom)} · {duType.length}
              </h3>
              <Etagere
                rangees={duType.slice(0, 30)}
                legende={o => [
                  o.status == A_VOIR ? tr(aFaire(type)) : o.status == "En cours" ? tr(o.status) : undefined,
                  detailsDe(details, o)?.par[0],
                ]}
                {...gestes}
              />
            </div>
          )
        );
      })}
    </div>
  );
}
