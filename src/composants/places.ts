import { createContext, useContext, useState } from "react";
import { questionDAllegement, type Question } from "../outils/alleger";
import { aujourdhui } from "../outils/dates";
import { habitudesDe } from "../outils/habitudes";
import type { Journal } from "../outils/journal";
import { dejaVue } from "./PastilleDeDecouverte";
import { montre } from "../outils/panneaux";
import { queteDuJour } from "../outils/quetes";

/* Où se trouvent la photo, la quête et l'idée du jour : en grand sous les habitudes tant que c'est à faire, en petit dans leur coin ensuite.
   Décidé en arrivant sur la page : rien ne change de place sous le doigt. */

type Place = "case" | "coin" | "";
export interface Places {
  photo: Place;
  idee: Place;
  quete: Place;
  /** Le jour où la quête a été tirée : hier, parfois. */
  le: string;
  /** Ce qui ne sert plus, à garder ou non. */
  question?: Question;
}
export const PlacesDuJour = createContext<Places>({ photo: "coin", idee: "coin", quete: "", le: "" });
export const usePlaces = () => useContext(PlacesDuJour);

/** bref : un jour de travail, où tout reste petit et où rien ne se demande. */
export const usePlacesDuJour = (j: Journal, photos: Record<string, string>, jour: string, bref: boolean): Places =>
  useState(() => {
    const quete = jour == aujourdhui() ? queteDuJour(j) : undefined,
      grand = jour == aujourdhui() && !bref,
      placer = (voulue: boolean, faite: boolean): Place => (!voulue ? "" : faite || !grand ? "coin" : "case");
    return {
      photo: placer(montre(j, "photo") || !!photos[jour], !!photos[jour]),
      // Sans habitudes, aucune découverte ne viendra : la phrase du matin reste une petite ampoule.
      idee: placer(montre(j, "idee"), dejaVue(jour) || !montre(j, "habitudes") || !habitudesDe(j, jour).length),
      quete: placer(!!quete && (!bref || quete.e == "oui"), quete?.e == "fait" || quete?.e == "non"),
      le: quete?.le ?? jour,
      question: grand ? questionDAllegement(j, photos) : undefined,
    };
  })[0];
