import { useEffect, useState, type ChangeEvent } from "react";
import { Bouton, LienExterne, Message } from "../../composants/Base";
import { Curseur } from "../../composants/Curseur";
import { GarderMaVoix } from "../../composants/GarderMaVoix";
import { LecteurDeVoix } from "../../composants/LecteurDeVoix";
import { Picto } from "../../composants/Picto";
import { finirAvecEntree, Saisie } from "../../composants/Saisie";
import { aujourdhui, jourEcrit } from "../../outils/dates";
import { saitEnregistrer } from "../../outils/enregistreur";
import { useJournal, type Jeu, type Morceau } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import {
  ajouterLeMorceau,
  changerLeMorceau,
  cordesDe,
  direLaDerniereFois,
  familleDe,
  MORCEAU,
  nomDAccordage,
  nomDe,
  NIVEAUX,
  oterDUnCote,
  useImageDeMorceau,
} from "../../outils/morceaux";
import {
  garderLaPrise,
  garderLaTablature,
  lireLaPrise,
  lireLaTablature,
  lireLesPrises,
  oterLaPrise,
  type FicheDePrise,
} from "../../outils/prises";
import { enGrand, enVignette } from "../../outils/vignette";
import { Affiche } from "../Etagere";
import { ChoixDuRang } from "../Podium";
import { ChoixDAccordage } from "./Accordages";
import { MesInstruments } from "./Instruments";

export const Niveaux = ({ valeur, choisir }: { valeur: number; choisir: (n: number) => void }) => (
  <div className="niveaux" role="group" aria-label={tr("Où j'en suis")}>
    {NIVEAUX.map((nom, n) => (
      <button key={nom} type="button" aria-pressed={valeur == n} onClick={() => choisir(n)}>
        {tr(nom)}
      </button>
    ))}
  </div>
);

/** Une seule couche à la fois dans la fenêtre ; Retour revient à la fiche. */
type Couche = null | { accordage: number } | { instrument: number } | "prise";

export function FicheDeMorceau({
  morceau: m,
  cote,
  fermer,
}: {
  morceau: Morceau;
  cote: "ecoute" | "joue";
  fermer: () => void;
}) {
  const j = useJournal(),
    { instruments = [] } = j,
    image = useImageDeMorceau(),
    [couche, setCouche] = useState<Couche>(null),
    [plus, setPlus] = useState(false),
    [aConfirmer, setAConfirmer] = useState(false),
    changer = (recette: (m: Morceau) => void) => changerLeMorceau(m.id, recette),
    jeux = m.j ?? [],
    changerLeJeu = (k: number, partie: Partial<Jeu>) =>
      changer(m => {
        Object.assign(m.j![k], partie);
        if (!m.j![k].capo) delete m.j![k].capo;
        if (!m.j![k].a) delete m.j![k].a;
      }),
    retour = () => setCouche(null);

  if (couche == "prise")
    return (
      <GarderMaVoix
        jour={aujourdhui()}
        titre="Joue, je t'enregistre"
        garder={async prise => garderLaPrise(m.id, prise)}
        fermer={retour}
      />
    );
  if (couche && "accordage" in couche) {
    const jeu = jeux[couche.accordage],
      instrument = instruments.find(i => i.id == jeu?.i),
      famille = familleDe(instrument);
    if (jeu && famille)
      return (
        <ChoixDAccordage
          famille={famille}
          cordes={cordesDe(instrument)}
          valeur={jeu.a}
          retour={retour}
          choisir={a => {
            changerLeJeu(couche.accordage, { a });
            retour();
          }}
        />
      );
  }
  if (couche && "instrument" in couche)
    return (
      <MesInstruments
        retour={retour}
        neuf={i => {
          changerLeJeu(couche.instrument, { i, a: undefined });
          retour();
        }}
      />
    );

  const sonImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    const img = await enVignette(fichier, 220, 220).catch(() => null);
    if (img) changer(m => void (m.img = img));
  };
  const ecoute = m.e && (
    <>
      <span className="lab">{tr("Ma note")}</span>
      <Curseur
        {...{ min: 0.5, max: 5, pas: 0.5, depart: 2.5, valeur: m.note, nom: tr("Ma note") }}
        afficher={v => "★ " + v.toLocaleString(langue())}
        valider={note => changer(m => void (m.note = note))}
      />
      <ChoixDuRang type={MORCEAU} id={m.id} />
      <span className="lab">{tr("Ce qu'il me rappelle")}</span>
      <Saisie
        type="zone"
        lignes={2}
        valeur={m.x}
        saisir={x =>
          changer(m => {
            if (x) m.x = x;
            else delete m.x;
          })
        }
        placeholder={tr("Un souvenir, un endroit, quelqu'un…")}
        aria-label={tr("Ce qu'il me rappelle")}
      />
    </>
  );
  const fois = Object.keys(m.log ?? {}).length,
    minutes = Object.values(m.log ?? {}).reduce((a, b) => a + b, 0),
    jour = aujourdhui();
  const joue = m.j && (
    <>
      {jeux.map((jeu, k) => {
        const instrument = instruments.find(i => i.id == jeu.i),
          famille = familleDe(instrument);
        return (
          <div key={k} className="un-jeu">
            <span className="lab">{tr("Je le joue avec")}</span>
            <div className="chips">
              {instruments.map(i => (
                <Bouton
                  key={i.id}
                  classe="chip"
                  actif={jeu.i == i.id}
                  onClick={() => changerLeJeu(k, { i: i.id, ...(familleDe(i) != famille && { a: undefined }) })}
                >
                  {nomDe(i)}
                </Bouton>
              ))}
              <Bouton
                classe="chip"
                aria-label={tr("Ajouter un instrument")}
                onClick={() => setCouche({ instrument: k })}
              >
                +
              </Bouton>
            </div>
            {famille && (
              <>
                <span className="lab">{tr("Accordage")}</span>
                <button type="button" className="accordage-choisi" onClick={() => setCouche({ accordage: k })}>
                  <span>
                    {jeu.a ? <b>{jeu.a}</b> : tr("Choisir un accordage")}
                    {jeu.a && (
                      <small>
                        {tr(nomDAccordage(jeu.a, famille))} ·{" "}
                        {frEn(`${jeu.a.split(" ").length} cordes`, `${jeu.a.split(" ").length} strings`)}
                      </small>
                    )}
                  </span>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </>
            )}
            <span className="lab">{tr("Où j'en suis")}</span>
            <Niveaux valeur={jeu.n} choisir={n => changerLeJeu(k, { n })} />
            {plus && (famille == "guitare" || famille == "ukulele") && (
              <>
                <span className="lab">{tr("Capodastre")}</span>
                <div className="chips">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map(n => (
                    <Bouton
                      key={n}
                      classe="chip"
                      actif={(jeu.capo ?? 0) == n}
                      onClick={() => changerLeJeu(k, { capo: n })}
                    >
                      {n || tr("Aucun")}
                    </Bouton>
                  ))}
                </div>
              </>
            )}
            {plus && jeux.length > 1 && (
              <Bouton classe="lien-discret" onClick={() => changer(m => void m.j!.splice(k, 1))}>
                {tr("Ne plus le jouer avec cet instrument")}
              </Bouton>
            )}
          </div>
        );
      })}
      {fois > 0 && (
        <p className="compte-de-pratique">
          {[
            frEn(`Joué ${fois} fois`, `Played ${fois} time${fois > 1 ? "s" : ""}`),
            direLaDerniereFois(m),
            minutes > 0 &&
              (minutes < 60
                ? minutes + " min"
                : Math.floor(minutes / 60) + " h " + String(minutes % 60).padStart(2, "0")),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {plus && (
        <>
          {instruments.length > jeux.length && (
            <Bouton
              classe="lien-discret"
              onClick={() =>
                changer(m => void m.j!.push({ i: instruments.find(i => !m.j!.some(x => x.i == i.id))?.id ?? "", n: 1 }))
              }
            >
              {tr("+ Aussi sur un autre instrument")}
            </Bouton>
          )}
          <Tempo morceau={m} changer={changer} />
          <span className="lab">{tr("Ce qui coince")}</span>
          <Saisie
            type="zone"
            lignes={2}
            valeur={m.coince}
            saisir={x =>
              changer(m => {
                if (x) m.coince = x;
                else delete m.coince;
              })
            }
            aria-label={tr("Ce qui coince")}
          />
          <Tablature morceau={m} changer={changer} />
          <Prises morceau={m.id} enregistrer={() => setCouche("prise")} />
        </>
      )}
    </>
  );
  const ailleurs = m.e && !m.j ? "joue" : m.j && !m.e ? "ecoute" : null;
  return (
    <>
      <div className="tete-de-morceau">
        <label>
          <input type="file" accept="image/*" hidden onChange={sonImage} />
          <Affiche image={image(m)} titre={tr("+ photo")} carree />
        </label>
        <div>
          <h3>{m.t}</h3>
          <small>{[m.par, m.an].filter(Boolean).join(" · ")}</small>
          {m.alb && <small>{m.alb}</small>}
        </div>
      </div>
      {cote == "ecoute" ? ecoute : joue}
      {cote == "ecoute" ? joue && plus && joue : ecoute && plus && ecoute}
      {ailleurs && (
        <button
          type="button"
          className="aussi-de-l-autre-cote"
          onClick={() => ajouterLeMorceau(m, ailleurs, { i: instruments[0]?.id ?? "", n: 0 })}
        >
          <Picto nom={ailleurs == "joue" ? "guitare" : "casque"} />
          <span>
            {tr(ailleurs == "joue" ? "Je veux aussi le jouer" : "J'adore aussi l'écouter")}
            <small>
              {tr(
                ailleurs == "joue"
                  ? "Il ira dans « Je joue », et restera ici"
                  : "Il ira dans « J'écoute », et restera ici",
              )}
            </small>
          </span>
          <b>+</b>
        </button>
      )}
      {plus && (
        <>
          <span className="lab">{tr("Titre et artiste")}</span>
          <Saisie
            valeur={m.t}
            saisir={t => t.trim() && changer(m => void (m.t = t.trim()))}
            aria-label={tr("Le titre")}
          />
          <Saisie
            valeur={m.par}
            saisir={par =>
              changer(m => {
                if (par.trim()) m.par = par.trim();
                else delete m.par;
              })
            }
            placeholder={tr("Artiste")}
            aria-label={tr("Artiste")}
          />
        </>
      )}
      <div className="chips fin">
        {m.j && cote == "joue" && (
          <Bouton
            actif={m.log?.[jour] != null}
            onClick={() =>
              changer(m => {
                const log = (m.log ??= {});
                if (log[jour] == null) log[jour] = 0;
                else delete log[jour];
              })
            }
          >
            {tr(m.log?.[jour] != null ? "✓ Joué aujourd'hui" : "Je l'ai joué aujourd'hui")}
          </Bouton>
        )}
        <Bouton onClick={() => setPlus(!plus)}>{tr(plus ? "Moins d’infos" : "Plus d’infos")}</Bouton>
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
        {plus && (
          <Bouton
            onClick={() => {
              if (!aConfirmer) return setAConfirmer(true);
              oterDUnCote([m.id], cote);
              fermer();
            }}
          >
            {tr(
              aConfirmer
                ? "Confirmer la suppression"
                : cote == "ecoute"
                  ? "Ôter de « J'écoute »"
                  : "Ôter de « Je joue »",
            )}
          </Bouton>
        )}
      </div>
    </>
  );
}

type Changer = (recette: (m: Morceau) => void) => void;
const Tempo = ({ morceau: m, changer }: { morceau: Morceau; changer: Changer }) => (
  <>
    <span className="lab">{tr("Tempo (bpm)")}</span>
    <div className="dur">
      {(
        [
          ["bpm", "J'y arrive à"],
          ["vise", "Je vise"],
        ] as const
      ).map(([cle, nom]) => (
        <input
          key={cle}
          type="number"
          inputMode="numeric"
          min={20}
          max={320}
          placeholder={tr(nom)}
          aria-label={tr("Tempo (bpm)") + ", " + tr(nom)}
          {...finirAvecEntree}
          value={m[cle] ?? ""}
          onChange={e =>
            changer(m => {
              const n = Math.min(999, +e.target.value);
              if (n > 0) m[cle] = n;
              else delete m[cle];
            })
          }
        />
      ))}
    </div>
  </>
);

function Tablature({ morceau: m, changer }: { morceau: Morceau; changer: Changer }) {
  const [image, setImage] = useState<string>(),
    [grande, setGrande] = useState(false),
    lien = /^https?:\/\//.test(m.tab ?? "") ? m.tab : undefined;
  useEffect(() => {
    let ici = true;
    void lireLaTablature(m.id).then(i => ici && setImage(i));
    return () => void (ici = false);
  }, [m.id]);
  const choisir = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0],
      lue = fichier && (await enGrand(fichier, 1800).catch(() => null));
    if (!lue) return;
    await garderLaTablature(m.id, lue).catch(() => {});
    setImage(lue);
  };
  return (
    <>
      <span className="lab">{tr("Ma tablature")}</span>
      <Saisie
        type="url"
        valeur={m.tab}
        saisir={x =>
          changer(m => {
            if (x.trim()) m.tab = x.trim();
            else delete m.tab;
          })
        }
        placeholder="https://"
        aria-label={tr("Lien de la tablature")}
      />
      <div className="chips">
        {lien && (
          <LienExterne className="btn" vers={lien}>
            {tr("Ouvrir le lien")}
          </LienExterne>
        )}
        {image && (
          <Bouton onClick={() => setGrande(!grande)}>{tr(grande ? "Cacher la photo" : "Voir la photo")}</Bouton>
        )}
        <label className="btn">
          <input type="file" accept="image/*" hidden onChange={choisir} />
          {tr(image ? "Changer la photo" : "Ajouter une photo")}
        </label>
      </div>
      {grande && image && <img className="photo-ouverte" src={image} alt={tr("Ma tablature")} />}
    </>
  );
}

function Prises({ morceau, enregistrer }: { morceau: string; enregistrer: () => void }) {
  const [prises, setPrises] = useState<FicheDePrise[]>([]),
    [sure, setSure] = useState("");
  useEffect(() => {
    let ici = true;
    void lireLesPrises(morceau).then(l => ici && setPrises(l));
    return () => void (ici = false);
  }, [morceau]);
  return (
    <>
      <span className="lab">{tr("Mes prises")}</span>
      {prises.map(p => (
        <div key={p.cle} className="une-prise">
          <small>{jourEcrit(p.jour)}</small>
          <LecteurDeVoix charger={() => lireLaPrise(p.cle)} s={p.s} onde={p.onde} />
          <Bouton
            classe="lien-discret"
            onClick={() => {
              if (sure != p.cle) return setSure(p.cle);
              void oterLaPrise(p.cle).then(() => setPrises(l => l.filter(x => x.cle != p.cle)));
            }}
          >
            {tr(sure == p.cle ? "Confirmer la suppression" : "Effacer cette prise")}
          </Bouton>
        </div>
      ))}
      {saitEnregistrer() ? (
        <Bouton onClick={enregistrer}>{tr("+ M'enregistrer")}</Bouton>
      ) : (
        <Message>{tr("Ce navigateur ne sait pas enregistrer.")}</Message>
      )}
      <p>
        <small>{tr("Tes prises et la photo restent sur ce téléphone, hors de la copie.")}</small>
      </p>
    </>
  );
}
