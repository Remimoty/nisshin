import { useEffect, useEffectEvent, useState } from "react";
import { aujourdhui, jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { ouvrirJour } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { lireLaGrande, usePhotos } from "../outils/photos";
import { lireLaSeconde, useSecondes } from "../outils/secondes";
import { ASSEZ, banque, ecouterLesSecousses, peutSecouer, tirerUnSouvenir, type SouvenirTire } from "../outils/secouer";
import { lireLaVoix, useSouvenirs } from "../outils/souvenirs";
import { Bouton, teinte } from "./Base";
import { LecteurDeVoix } from "./LecteurDeVoix";
import { Volet } from "./Volet";

/** Combien de jours ont quelque chose à montrer. */
export const useBanque = () => banque(useJournal(), usePhotos(), useSouvenirs());
/** Le souvenir à l'écran. Les réglages en font tomber un aussi, pour essayer. */
const useTombe = () => useGarde<SouvenirTire | null>("souvenir tombé", null);
export function useFaireTomber() {
  const j = useJournal(),
    photos = usePhotos(),
    jours = useBanque(),
    [tombe, setTombe] = useTombe();
  return () => jours.length >= ASSEZ && setTombe(tirerUnSouvenir(j, jours, photos, tombe?.jour));
}

/** « Il y a cinq mois » : le mois suffit, la date est en dessous. */
function ilYA(jour: string) {
  const jours = Math.round((Date.parse(aujourdhui()) - Date.parse(jour)) / 86_400_000),
    mois = Math.round(jours / 30.4),
    ans = Math.floor(mois / 12);
  if (ans) return frEn(`Il y a ${ans > 1 ? ans + " ans" : "un an"}`, ans > 1 ? ans + " years ago" : "A year ago");
  if (mois > 1) return frEn(`Il y a ${mois} mois`, mois + " months ago");
  const semaines = Math.round(jours / 7);
  return frEn(`Il y a ${semaines} semaines`, semaines + " weeks ago");
}

/** Secouer le téléphone fait tomber un souvenir. N'écoute que si l'app est à l'écran, et qu'aucune fenêtre n'est ouverte. */
export function SouvenirTombe() {
  const j = useJournal(),
    [tombe, setTombe] = useTombe(),
    faire = useFaireTomber(),
    actif = montre(j, "secouer") && peutSecouer;
  const secoue = useEffectEvent(() => {
    const pris = document.querySelector(".fond-de-fiche, .phrase, .ouverture, :focus:is(input, textarea)");
    if (document.hidden || (pris && !tombe)) return;
    navigator.vibrate?.(30);
    faire();
  });
  useEffect(() => (actif ? ecouterLesSecousses(() => secoue()) : undefined), [actif]);
  return tombe && <Souvenir key={tombe.jour} {...tombe} fermer={() => setTombe(null)} autre={faire} />;
}

function Souvenir({ jour, phrases, fermer, autre }: SouvenirTire & { fermer: () => void; autre: () => void }) {
  const vignette = usePhotos()[jour],
    filmee = useSecondes().includes(jour),
    voix = useSouvenirs()[jour],
    [photo, setPhoto] = useState(vignette),
    [video, setVideo] = useState("");
  useEffect(() => void lireLaGrande(jour).then(p => p && setPhoto(p)), [jour]);
  useEffect(() => {
    if (!filmee) return;
    let lien = "",
      parti = false;
    void lireLaSeconde(jour).then(v => {
      if (!v || parti) return;
      lien = URL.createObjectURL(v);
      setVideo(lien);
    });
    return () => {
      parti = true;
      if (lien) URL.revokeObjectURL(lien);
    };
  }, [jour, filmee]);
  return (
    <Volet fermer={fermer} style={teinte("#e08a5b")}>
      <h3>{ilYA(jour)}</h3>
      <small>{`${jourEcrit(jour)} ${jour.slice(0, 4)}`}</small>
      {video ? (
        <video className="photo-ouverte" src={video} poster={photo} muted playsInline autoPlay loop />
      ) : (
        photo && <img className="photo-ouverte" src={photo} alt={tr("Ma photo du jour")} />
      )}
      {phrases.map(p => (
        <p key={p} className="phrase-du-souvenir">
          {p}
        </p>
      ))}
      {voix && <LecteurDeVoix grand charger={() => lireLaVoix(jour)} {...voix} />}
      <div className="chips fin">
        <Bouton onClick={autre}>{tr("Un autre")}</Bouton>
        <Bouton
          onClick={() => {
            fermer();
            ouvrirJour(jour);
          }}
        >
          {tr("Voir ce jour")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}
