import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { LE_TEMPS_DE_REPRENDRE, Repris } from "../composants/BarreDeChoix";
import { FicheDArtiste, MonArtiste } from "../composants/MonArtiste";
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
import { ARTISTE } from "../outils/artistes";
import { useLudique } from "../outils/ludique";
import { MORCEAU } from "../outils/morceaux";
import { montre } from "../outils/panneaux";
import { useGarde } from "../outils/magasin";
import { useNouveau } from "../outils/nouveautes";
import { retenir, seRappeler } from "../outils/memoire";
import { allerVoir, APPRIS, BIBLIOTHEQUE, MES_TITRES, useNavigation } from "../outils/navigation";
import { simplifier } from "../outils/recit";
import { AutresOeuvres } from "./AutresOeuvres";
import { Morceaux } from "./morceaux/Morceaux";
import { Artistes } from "./musique/Artistes";
import { EnTeteDeMusique } from "./musique/EnTeteDeMusique";
import { Importer } from "./musique/Importer";
import { useReserve } from "../outils/reserve";
import { ALAveugle } from "./ALAveugle";
import { Envoyer } from "./Envoyer";
import { EnLigne } from "./EnLigne";
import { Etagere, type Gestes, type Rangee } from "./Etagere";
import { aFaire, FAITE, Fiche, Note, noter } from "./Fiches";
import { Finies } from "./Finies";
import { ActionsDuTableau, Galerie, TableauOuvert } from "./Galerie";
import { HallOfFame, OutilsDeVitrine } from "./HallOfFame";
import { preparer, useTitres } from "./MesTitres";
import { ART, ChoixDuRang, Podium, type Candidat } from "./Podium";
import { Ressenti } from "./Ressenti";
import { A_COCHER, ACocher, Facons, LireUnFichier, mes } from "./Remplir";

/** Un seul rayon, et quatre vues : artistes, albums, titres, et ce que je joue. */
const MUSIQUE = "Musique",
  COULEUR = "#8a6d4b",
  TYPES = [
    ["Livre", "Livres"],
    ["Film", "Films"],
    ["Série", "Séries"],
    ["Animé", "Animés"],
    ["Jeu", "Jeux vidéo"],
    [MUSIQUE, MUSIQUE],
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

const nomDuRayon = (type: string) => (type == "Album" ? "Albums" : (TYPES.find(([t]) => t == type)?.[1] ?? type));

/** Une série rangée au mauvais endroit se déplace d'un toucher. */
const AUTRE_RAYON: Record<string, string> = { Série: "Animé", Animé: "Série" };

/** Mes livres, films, séries et albums, la galerie, et le Hall of Fame. */
export function Bibliotheque() {
  const j = useJournal(),
    { lib = [], appris = {} } = j,
    [onglet, setType] = useGarde("onglet", "Livre"),
    avecMorceaux = montre(j, "morceaux"),
    musicaux = [ARTISTE, "Album", ...(avecMorceaux ? [MORCEAU] : [])],
    [cote] = useGarde<"ecoute" | "joue">("côté des morceaux", "ecoute"),
    enMusique = musicaux.includes(onglet),
    type = enMusique || TYPES.some(([t]) => t == onglet && t != MUSIQUE) ? onglet : "Livre",
    /** On apporte ses playlists, ou l'on revoit où elles vont. */
    [importe, setImporte] = useState<"" | "fichier" | "revoir">(""),
    reserve = useReserve(),
    [rayon, setRayon] = useGarde<"fait" | "envie">("rayon", "fait"),
    [titre, setTitre] = useState(""),
    /** Dans la musique, le champ se cache derrière une loupe. */
    [loupe, setLoupe] = useState(false),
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
    [vitrineQuittee, oublierLaVitrine] = useGarde("vitrine quittée", false),
    [vitrine, setVitrine] = useState(vitrineQuittee),
    [musicale] = useGarde("vue de la musique", ARTISTE),
    /** Le tableau décroché du mur. */
    [tableau, setTableau] = useState<string | null>(null),
    /** Celui qu'on tient d'un appui long. */
    [tableauTenu, setTableauTenu] = useState<string | null>(null),
    [reglagesVitrine, setReglagesVitrine] = useState(false),
    /** L'artiste ouvert depuis le Hall of Fame. */
    [artiste, setArtiste] = useState<string | null>(null),
    /** Le morceau à ouvrir en arrivant dans son rayon. */
    [morceau, setMorceau] = useState<string | null>(null),
    /** Les places choisies, quand on en choisit plusieurs. */
    [choisis, setChoisis] = useState<Set<number>>(),
    /** Ce qui vient d'être supprimé, avec sa place, le temps de changer d'avis. */
    [jetees, setJetees] = useState<[Oeuvre, number][] | null>(null);
  useEffect(() => oublierLaVitrine(false), []);
  // D'une vue de la musique à l'autre, rien ne reste ouvert ni à moitié tapé.
  useEffect(() => {
    setTitre("");
    setLoupe(false);
    setChoisis(undefined);
  }, [onglet, rayon]);
  useEffect(() => {
    if (!jetees) return;
    const minuterie = setTimeout(() => setJetees(null), LE_TEMPS_DE_REPRENDRE);
    return () => clearTimeout(minuterie);
  }, [jetees]);
  const jeter = (places: number[]) => {
      const prises = new Set(places);
      setJetees(places.toSorted((a, b) => a - b).map(p => [lib[p], p]));
      setChoisis(undefined);
      modifier(j => void (j.lib = j.lib!.filter((_, i) => !prises.has(i))));
    },
    reprendre = () => {
      modifier(j => {
        for (const [o, place] of jetees!) j.lib!.splice(Math.min(place, j.lib!.length), 0, o);
      });
      setJetees(null);
    },
    deplacer = (places: number[]) => {
      modifier(j => {
        for (const p of places) j.lib![p].status = aVoir ? "Terminé" : A_VOIR;
      });
      setChoisis(undefined);
    };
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
  const montrer = (c: Candidat) => {
      if (c.type == ART) setTableau(c.id);
      else if (c.type == ARTISTE) setArtiste(c.id);
      else if (c.type == MORCEAU) {
        setVitrine(false);
        setVolet(null);
        setImporte("");
        setType(MORCEAU);
        setMorceau(c.id);
      } else setOuverte(+c.id);
    },
    choisirPour = (rayon: string, rang: number | null) => {
      setPodium(rayon);
      setMarche(rang);
      setDirect(rang != null);
      setVolet("podium");
    },
    // Venu d'une place vide de la vitrine, on y retourne aussitôt le titre choisi.
    choisirLaMarche = (rang: number | null) => (rang == null && direct ? fermerLeVolet() : setMarche(rang));
  const aLAveugle = !voulu && aVoir && !choisis && rangees.length >= ASSEZ && (
    <Bouton classe="btn au-hasard" style={teinte(COULEUR)} onClick={() => setVolet("aveugle")}>
      <Picto nom="des" /> {tr("Choisir à l'aveugle")}
    </Bouton>
  );
  /** Écoutés ou à écouter : dans la musique, c'est le titre qui s'ouvre. */
  const enTeteDesAlbums = (combien: ReactNode, outils?: ReactNode) => (
    <>
      <EnTeteDeMusique
        titre={choisis ? frEn("Choix", "Selected") : tr(aVoir ? aFaire(type) : FAITES[type])}
        combien={choisis?.size ?? combien}
        choix={
          choisis
            ? undefined
            : (["fait", "envie"] as const).map(
                cle =>
                  [
                    cle,
                    tr(cle == "envie" ? aFaire(type) : FAITES[type]),
                    duType.filter(({ oeuvre }) => (oeuvre.status == A_VOIR) == (cle == "envie")).length,
                  ] as const,
              )
        }
        valeur={rayon}
        choisir={cle => setRayon(cle as "fait" | "envie")}
        cherche={loupe ? titre : null}
        chercher={texte => {
          setLoupe(texte != null);
          setTitre(texte ?? "");
        }}
        ajouter={ajouter}
      >
        {outils}
      </EnTeteDeMusique>
      {aLAveugle}
    </>
  );
  /** Retour enlève une couche à la fois, et ne quitte la bibliothèque qu'à la dernière. */
  const reculer =
    tableau || tableauTenu
      ? () => {
          setTableau(null);
          setTableauTenu(null);
        }
      : choisie || prise
        ? fermer
        : artiste
          ? () => setArtiste(null)
          : choisis
            ? () => setChoisis(undefined)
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
      <EnTete
        page={BIBLIOTHEQUE}
        titre={
          choisis
            ? frEn(`Choix : ${choisis.size}`, `Selected: ${choisis.size}`)
            : vitrine
              ? "Hall of Fame"
              : BIBLIOTHEQUE
        }
        retour={reculer}
      >
        {vitrine && !choisis && <OutilsDeVitrine reglages={reglagesVitrine} regler={setReglagesVitrine} />}
        {!vitrine && !choisis && (
          <>
            {(A_COCHER[type] || enMusique) && (
              <button
                type="button"
                className={"outil" + (seRappeler("tiroirOuvert") ? "" : " invite")}
                aria-label={
                  frEn("Remplir ", "Fill in ") + (A_COCHER[type] ? mes(type) : frEn("ma musique", "my music"))
                }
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
        <HallOfFame reglages={reglagesVitrine} ouvrir={montrer} choisir={choisirPour} />
      ) : (
        <div className="rayons">
          <Choix
            options={TYPES.map(([t, nom]) => [t, tr(nom)] as const)}
            valeur={enMusique ? MUSIQUE : type}
            choisir={t => {
              setType(t == MUSIQUE ? (enMusique ? type : musicale) : t);
              setImporte("");
              setTitre("");
              setChoisis(undefined);
              fermer();
            }}
            couleur={COULEUR}
          />
        </div>
      )}
      {vitrine ? null : importe ? (
        <Importer key={importe} revoir={importe == "revoir"} fermer={() => setImporte("")} />
      ) : type == ARTISTE ? (
        <Artistes ouvrir={setArtiste} importer={reserve ? undefined : () => setImporte("fichier")} />
      ) : type == MORCEAU ? (
        <Morceaux
          key={cote}
          cote={cote}
          ouvert={morceau}
          ouvrir={setMorceau}
          importer={reserve ? undefined : () => setImporte("fichier")}
        />
      ) : type == ART ? (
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
          {type == "Album" ? (
            (voulu || !rangees.length) && (
              <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
                {enTeteDesAlbums(rangees.length)}
              </div>
            )
          ) : (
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
          )}
          {voulu && (
            <small>
              {tr("Titre, nom ou année, dans tous les rayons. « Ajouter » le range dans")} {tr(nomDuRayon(type))} ·{" "}
              {tr(aVoir ? aFaire(type) : FAITES[type])}.
            </small>
          )}
          {!voulu && !choisis && enCours.length > 0 && (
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
          {!voulu &&
            !rangees.length &&
            !enCours.length &&
            (type == "Album" ? (
              <p className="vide">{tr("Rien ici pour l'instant. Touche la loupe pour ajouter un titre.")}</p>
            ) : (
              <p className="vide">
                {tr(aVoir ? aFaire(type) : FAITES[type])} :{" "}
                {tr("rien ici pour l'instant. Ajoute un titre juste au-dessus.")}
              </p>
            ))}
          {voulu && <Trouvees lib={lib} voulu={voulu} {...gestes} />}
          {voulu && <EnLigne key={type} type={type} nom={nomDuRayon(type)} voulu={voulu} />}
          {type != "Album" && aLAveugle}
          {!voulu && rangees.length > 0 && (
            <Finies
              key={type + rayon}
              titre={aVoir ? aFaire(type) : FAITES[type]}
              type={type}
              aVoir={aVoir}
              liste={rangees}
              autres={duType.map(r => r.oeuvre)}
              entete={type == "Album" ? enTeteDesAlbums : undefined}
              {...{ choisis, setChoisis, jeter, deplacer }}
              {...gestes}
            />
          )}
        </>
      )}
      {/* Un seul volet à la fois : refermer une fiche ramène au podium d'où elle a été ouverte. */}
      {volet && !choisie && !prise && !tableau && !artiste && (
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
              importer={
                enMusique
                  ? () => {
                      fermerLeVolet();
                      setImporte("fichier");
                    }
                  : undefined
              }
              revoir={
                enMusique && reserve
                  ? () => {
                      fermerLeVolet();
                      setImporte("revoir");
                    }
                  : undefined
              }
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
          {prise.status != "En cours" && (
            <Bouton
              classe="btn wide"
              style={{ marginTop: 10 }}
              onClick={() => {
                setChoisis(new Set([tenue!]));
                fermer();
              }}
            >
              {tr("En choisir plusieurs")}
            </Bouton>
          )}
          <div className="chips fin">
            <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
          </div>
        </Volet>
      )}
      {jetees && (
        <Repris
          dit={frEn(
            jetees.length > 1 ? `${jetees.length} titres supprimés.` : "1 titre supprimé.",
            jetees.length > 1 ? `${jetees.length} titles deleted.` : "1 title deleted.",
          )}
          annuler={reprendre}
        />
      )}
      {artiste && !choisie && (
        <Volet fermer={() => setArtiste(null)} style={teinte("#c25b9c")}>
          <FicheDArtiste cle={artiste} ouvrir={setOuverte} />
          <div className="chips fin">
            <Bouton onClick={() => setArtiste(null)}>{tr("Fermer")}</Bouton>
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
              {choisie.type == "Album" && <MonArtiste key={"artiste" + ouverte} oeuvre={choisie} />}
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
