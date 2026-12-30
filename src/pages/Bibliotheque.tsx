import { useMemo, useState } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Dessin, Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { detailsDe, useAffiches } from "../outils/affiches";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { retenir, seRappeler } from "../outils/memoire";
import { BIBLIOTHEQUE, useNavigation } from "../outils/navigation";
import { simplifier } from "../outils/recit";
import { Etagere, type Gestes, type Rangee } from "./Etagere";
import { aFaire, Fiche, Note, noter } from "./Fiches";
import { Finies } from "./Finies";
import { Galerie } from "./Galerie";
import { ChoixDuRang, Podium } from "./Podium";
import { Ressenti } from "./Ressenti";
import { A_COCHER, ACocher, EXPORTS, Importer, LESQUELS, PointsDeLetterboxd } from "./Remplir";

const COULEUR = "#8a6d4b",
  TYPES = [
    ["Livre", "Livres"],
    ["Film", "Films"],
    ["Série", "Séries"],
    ["Tableau", "Art"],
  ];

/** Ce qui est fait, et ce qui attend, avec le mot qui convient à chaque rayon. */
const FAITES: Record<string, string> = { Livre: "Lus", Film: "Vus", Série: "Vues" };
const FAITE: Record<string, string> = { Livre: "Lu", Film: "Vu", Série: "Vue" };

/** Les rayons dont la liste à cocher a déjà été ouverte : son dessin ne s'agite plus. */
const listesOuvertes = () => (seRappeler("listesOuvertes") ?? "").split(",");

/** Mes livres, films et séries. */
export function Bibliotheque() {
  const { lib = [] } = useJournal(),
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
    /** Le petit volet ouvert depuis les dessins du haut. */
    [volet, setVolet] = useState<"import" | "liste" | "podium" | null>(null),
    /** De quoi refermer le tableau ouvert dans la galerie. */
    [tableau, setTableau] = useState<{ fermer: () => void } | null>(null);
  const aVoir = rayon == "envie";
  const ajouter = () => {
    if (!titre.trim()) return;
    modifier(
      j =>
        void (j.lib ??= []).unshift({
          type,
          title: titre.trim(),
          status: aVoir ? A_VOIR : type == "Film" ? "Terminé" : "En cours",
          log: {},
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
    fermer = () => {
      setOuverte(null);
      setTenue(null);
      setMarche(null);
      setVolet(null);
      setAConfirmer(null);
    };
  return (
    <>
      <EnTete
        page={BIBLIOTHEQUE}
        retour={tableau?.fermer ?? (marche ? () => setMarche(null) : choisie || prise || volet ? fermer : undefined)}
      />
      <div className="rayons">
        <Choix
          options={TYPES.map(([t, nom]) => [t, tr(nom)] as const)}
          valeur={type}
          choisir={t => {
            setType(t);
            fermer();
          }}
          couleur={COULEUR}
        />
        {A_COCHER[type] && (
          <button
            type="button"
            className={listesOuvertes().includes(type) ? undefined : "invite"}
            aria-label={tr(LESQUELS[type])}
            onClick={() => {
              if (!listesOuvertes().includes(type)) retenir("listesOuvertes", [...listesOuvertes(), type].join());
              setVolet("liste");
            }}
          >
            <Picto nom="liste" />
          </button>
        )}
        {EXPORTS[type] && (
          <button
            type="button"
            aria-label={frEn("Remplir avec ", "Fill in from ") + EXPORTS[type].nom}
            onClick={() => setVolet("import")}
          >
            {type == "Film" ? <PointsDeLetterboxd /> : <Picto nom="importer" />}
          </button>
        )}
      </div>
      {type == "Tableau" ? (
        <Galerie fermee={f => setTableau(f && { fermer: f })} />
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
                <Dessin nom={tr("Mon top 5")} picto="podium" onClick={() => setVolet("podium")} />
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
      {volet && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          {volet == "import" && <Importer key={type} type={type} />}
          {volet == "liste" && <ACocher key={type} type={type} />}
          {volet == "podium" && (
            <Podium
              rangees={duType}
              rang={marche}
              choisir={setMarche}
              ouvrir={place => {
                setVolet(null);
                setOuverte(place);
              }}
            />
          )}
          <div className="chips fin">
            {marche ? (
              <Bouton onClick={() => setMarche(null)}>{tr("Retour")}</Bouton>
            ) : (
              <Bouton onClick={fermer}>{volet == "podium" ? tr("Fermer") : frEn("Valider", "Done")}</Bouton>
            )}
          </div>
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
          {prise.status != A_VOIR && <ChoixDuRang oeuvre={prise} place={tenue!} />}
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
                ? ["Terminé", "Arrêté", ...(choisie.type == "Film" ? [] : ["Reprendre"])]
                : choisie.type == "Film"
                  ? ["Terminé"]
                  : ["Terminé", "Commencer"]
            }
          />
          {choisie.status != A_VOIR && (
            <>
              <ChoixDuRang oeuvre={choisie} place={ouverte!} />
              <Note oeuvre={choisie} place={ouverte!} />
              <Ressenti key={ouverte} oeuvre={choisie} place={ouverte!} />
            </>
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
