import { voirAvec, voirOu } from "../outils/bibliotheque";
import { journal, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { Choix } from "./Base";
import { Personnes } from "./Personnes";

const OU = ["Cinéma", "Maison", "Ailleurs"];

/** Où, et avec qui, ce jour-là. Les personnes viennent du Cercle, et comptent parmi celles vues ce jour. */
export function OuEtAvecQui({ oeuvre, place, jour }: { oeuvre: Oeuvre; place: number; jour: string }) {
  const { ou, avec = [] } = oeuvre.vu?.[jour] ?? {},
    { type, title } = oeuvre;
  return (
    <>
      {type == "Film" && (
        <>
          <span className="lab">{tr("Où")}</span>
          <Choix options={OU.map(o => [o, tr(o)] as const)} valeur={ou} choisir={o => voirOu(place, jour, o)} />
        </>
      )}
      <span className="lab">{tr("Avec qui ?")}</span>
      <Personnes
        bref
        choisies={avec}
        basculer={nom => voirAvec(place, jour, nom)}
        garder={() => journal().lib?.[place]?.title == title}
      />
    </>
  );
}

/** « Cinéma, avec Léa » */
export function direOuEtAvecQui({ vu }: Oeuvre, jour: string, avecMot: string) {
  const { ou, avec } = vu?.[jour] ?? {};
  return [ou && tr(ou), avec?.length && avecMot + avec.join(", ")].filter(Boolean).join(", ");
}
