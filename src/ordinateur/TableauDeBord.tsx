import { useEffect, useState } from "react";
import { useOuverture } from "../animations/reglage";
import { Choix, teinte } from "../composants/Base";
import { CapsuleDuJour } from "../composants/Capsule";
import { CasesDuJour } from "../composants/CasesDuJour";
import { Extraits } from "../composants/Extraits";
import { HabitudesDuJour, SansHabitudes } from "../composants/HabitudesDuJour";
import { FilmTermine, GoutsDuMois, InviteALaCopie, LivreTermine } from "../composants/Invitations";
import { MotDeLAnnee } from "../composants/MotDeLAnnee";
import { Musique } from "../composants/Musique";
import { PlacesDuJour, usePlacesDuJour } from "../composants/places";
import { SorteDeJour } from "../composants/SorteDeJour";
import { VoixRevenue } from "../composants/VoixRevenue";
import { vuesDuCalendrier } from "../outils/bilan";
import { jourEcrit, moisDe } from "../outils/dates";
import { estBref } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { frEn, saluer, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { allerVoir, RACONTE, useNavigation } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { usePhotos } from "../outils/photos";
import { direLaPhrase, preparerLesTraits } from "../outils/phrases";
import { Anniversaires, Ecouter, LegendeDeLOeuvre, Meteo, MotDuJour, useOeuvre } from "../pages/Accueil";
import { Jour, Mois } from "../pages/Calendrier";
import { JourDeTravail } from "../pages/JourDeTravail";
import { Ecoute, useRecit } from "../pages/Raconte";

/* La première page sur un ordinateur : l'accueil et la page des tuiles réunis. Tout ce qui se fait chaque jour tient sur un écran : le
   récit au clavier, les habitudes, le mois et ce qui a été noté, l'œuvre et le mot du jour. Les
   tuiles, elles, restent dans la barre de gauche. */

/** La phrase du matin se dit une fois, à l'ouverture, comme après « Commencer la journée » sur le téléphone. */
let phraseDite = false;

export function TableauDeBord() {
  const j = useJournal(),
    { jour } = useNavigation(),
    { visible: ouverture } = useOuverture(),
    bref = estBref(j, jour),
    bonjour = new Date().getHours() < 18 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening");
  useEffect(() => {
    if (ouverture || phraseDite) return;
    phraseDite = true;
    void preparerLesTraits().then(direLaPhrase);
  }, [ouverture]);
  return (
    <>
      <header className="tete-de-bord">
        <h1 tabIndex={-1}>
          {saluer(bonjour)}
          <small>{jourEcrit(jour)}</small>
        </h1>
        {montre(j, "meteo") && (
          <div className="temps-qu-il-fait">
            <Meteo />
          </div>
        )}
        <Ecouter />
        <SorteDeJour jour={jour} />
        <Musique />
      </header>
      <InviteALaCopie />
      {/* Un autre jour, ou un jour qui change de sorte : tout se replace. */}
      <Colonnes key={jour + bref} jour={jour} bref={bref} />
    </>
  );
}

function Colonnes({ jour, bref }: { jour: string; bref: boolean }) {
  const j = useJournal(),
    places = usePlacesDuJour(j, usePhotos(), jour, bref),
    [question, setQuestion] = useState(places.question),
    [, setRecit] = useRecit(),
    o = useOeuvre(montre(j, "oeuvre")),
    dit = !!j.told?.[jour]?.length;
  return (
    <PlacesDuJour value={{ ...places, question }}>
      <div className="bureau">
        <div>
          {bref && <JourDeTravail jour={jour} />}
          {montre(j, "raconte") && (
            <div className="g panel au-clavier" style={teinte("#3fa9c9")}>
              <h3>{tr("Raconte-moi ta journée")}</h3>
              <Ecoute
                trier={recit => {
                  setRecit(recit);
                  allerVoir(RACONTE);
                }}
              />
              {dit && <Extraits jour={jour} />}
            </div>
          )}
          {montre(j, "habitudes") ? <HabitudesDuJour /> : <SansHabitudes />}
          <CasesDuJour question={question} repondue={() => setQuestion(undefined)} />
        </div>
        <div>
          <LeMois />
          <Jour />
        </div>
        <div>
          <VoixRevenue />
          <Anniversaires />
          <CapsuleDuJour />
          <MotDeLAnnee />
          <LivreTermine />
          <FilmTermine />
          <GoutsDuMois />
          {montre(j, "oeuvre") && <LegendeDeLOeuvre {...o} />}
          {montre(j, "mot") && <MotDuJour />}
        </div>
      </div>
    </PlacesDuJour>
  );
}

/** Le même mois que dans le calendrier ; choisir un jour change toute la page. */
function LeMois() {
  const j = useJournal(),
    { jour } = useNavigation(),
    [mois, setMois] = useState(moisDe(jour)),
    [cle, setCle] = useGarde("vue du calendrier", ""),
    vues = vuesDuCalendrier(j),
    vue = vues.find(v => v.cle == cle) ?? vues[0];
  useEffect(() => setMois(moisDe(jour)), [jour]);
  return (
    <div className="g panel" style={teinte(vue.couleur)}>
      <div className="couleurs">
        <Choix options={vues.map(v => [v.cle, v.nom] as const)} valeur={vue.cle} choisir={setCle} />
      </div>
      <Mois mois={mois} setMois={setMois} vue={vue} />
    </div>
  );
}
