import { useState } from "react";
import { direHeure } from "../outils/heures";
import { modifier, useJournal, type Rencontre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { lienDe, LIENS, nomDuLien } from "../outils/liens";
import { memeNom } from "../outils/recit";
import { Bouton, BoutonIcone, Choix } from "./Base";
import { Replie } from "./Complements";
import { Heure } from "./Heure";
import { Saisie } from "./Saisie";

const COMMENT = ["En vrai", "Appel", "Message"];

/** « Avec qui ? » : les personnes vues ce jour-là, comment et à quelle heure. */
export function AvecQui({ jour }: { jour: string }) {
  const j = useJournal(),
    [nouvelle, setNouvelle] = useState(""),
    connues = j.people ?? [],
    vues = j.meet?.[jour] ?? [];

  const changerLesVues = (recette: (vues: Rencontre[]) => void) =>
    modifier(j => recette(((j.meet ??= {})[jour] ??= [])));
  const basculer = (nom: string) =>
    changerLesVues(vues => {
      const i = vues.findIndex(v => v.name == nom);
      if (i < 0) vues.push({ name: nom });
      else vues.splice(i, 1);
    });
  const ajouter = (lien: string) => {
    const nom = nouvelle.trim();
    if (!nom) return;
    modifier(j => {
      const connue = (j.people ??= []).find(p => memeNom(p.name, nom)),
        vues = ((j.meet ??= {})[jour] ??= []);
      if (!connue) j.people.push({ name: nom, rel: lien });
      if (!vues.some(v => v.name == (connue?.name ?? nom))) vues.push({ name: connue?.name ?? nom });
    });
    setNouvelle("");
  };

  return (
    <>
      <label className="lab">{tr("Avec qui ?")}</label>
      <div className="chips">
        {connues.map(({ name }) => (
          <Bouton key={name} classe="chip" actif={vues.some(v => v.name == name)} onClick={() => basculer(name)}>
            {name}
          </Bouton>
        ))}
      </div>
      <Saisie
        valeur={nouvelle}
        placeholder={tr("Nouvelle personne")}
        aria-label={tr("Nouvelle personne")}
        saisir={setNouvelle}
      />
      <div className="chips">
        {LIENS.map(lien => (
          <Bouton key={lien} classe="chip" onClick={() => ajouter(lien)}>
            + {nomDuLien(lien)}
          </Bouton>
        ))}
      </div>
      {vues.map((vue, i) => {
        const changer = (partie: Partial<Rencontre>) => changerLesVues(vues => Object.assign(vues[i], partie));
        if (vue.ok)
          return (
            <Replie
              key={vue.name}
              texte={[vue.name, vue.how && tr(vue.how), vue.at && direHeure(vue.at)].filter(Boolean).join(" · ")}
              ouvrir={() => changer({ ok: false })}
            />
          );
        const personne = connues.find(p => p.name == vue.name);
        return (
          <DetailDeRencontre
            key={vue.name}
            vue={vue}
            lien={personne && nomDuLien(lienDe(personne))}
            changer={changer}
          />
        );
      })}
    </>
  );
}

function DetailDeRencontre({
  vue,
  lien,
  changer,
}: {
  vue: Rencontre;
  lien: string | undefined;
  changer: (partie: Partial<Rencontre>) => void;
}) {
  return (
    <>
      <label className="lab">
        {vue.name + (lien ? " · " + lien : "") + frEn(", comment et quand ?", ", how and when?")}
      </label>
      <Choix options={COMMENT.map(c => [c, tr(c)] as const)} valeur={vue.how} choisir={how => changer({ how })} />
      <Heure nom={vue.name} valeur={vue.at} saisir={at => changer({ at })} />
      <BoutonIcone icone="Terminer" nom={tr("Replier")} onClick={() => changer({ ok: true })} />
    </>
  );
}
