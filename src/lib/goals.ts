// Typiske mål for en side. Bruges når et projekt oprettes, og i prompten til Claude,
// så siden får de sektioner, den slags side normalt har.

import type { GoalId } from "./types";

export type Goal = {
  id: GoalId;
  label: string;
  /** Én linje til kortet i "Nyt projekt" */
  hint: string;
  /** Eksempel til feltet "Hvad skal siden bruges til?" */
  example: string;
  /** Sektioner, den slags side typisk har, i rækkefølge */
  sections: string[];
  /** Hvad siden skal få den besøgende til at gøre */
  action: string;
};

export const GOALS: Goal[] = [
  {
    id: "landing",
    label: "Landingsside",
    hint: "Ét produkt eller tilbud, én knap",
    example: "Lancering af en app, der hjælper forældre med at dele madplaner",
    sections: ["Menu", "Hero med tydelig fordel og knap", "Problem og løsning", "3 fordele", "Sådan virker det", "Udtalelser", "Pris eller tilbud", "Ofte stillede spørgsmål", "Afsluttende opfordring", "Footer"],
    action: "skrive sig op eller købe",
  },
  {
    id: "lokal",
    label: "Lokal virksomhed",
    hint: "Håndværker, klinik, frisør, butik",
    example: "Tømrerfirma i Thisted med to svende, der laver tage og tilbygninger",
    sections: ["Menu med telefonnummer", "Hero med hvad, hvor og knap til at ringe/booke", "Ydelser", "Hvorfor os (erfaring, garanti)", "Udvalgte opgaver", "Anmeldelser", "Område og åbningstider", "Kontaktformular", "Footer med CVR og adresse"],
    action: "ringe, booke eller bede om et tilbud",
  },
  {
    id: "saas",
    label: "Software / SaaS",
    hint: "Forside for et digitalt produkt",
    example: "Bogføringsværktøj til danske freelancere",
    sections: ["Menu med log ind og prøv gratis", "Hero med produktbillede", "Logoer fra kunder", "Funktioner", "Produktet i brug", "Integrationer", "Priser", "Ofte stillede spørgsmål", "Afsluttende opfordring", "Footer"],
    action: "prøve gratis eller booke en demo",
  },
  {
    id: "webshop",
    label: "Webshop-forside",
    hint: "Produkter, kategorier, kampagne",
    example: "Webshop med håndlavet keramik og køkkenting",
    sections: ["Topbjælke med fragt-info", "Menu med søg og kurv", "Kampagne-hero", "Kategorier", "Udvalgte produkter", "Historien bag", "Anmeldelser", "Nyhedsbrev", "Footer med betaling og levering"],
    action: "se produkter og lægge i kurven",
  },
  {
    id: "portfolio",
    label: "Portfolio",
    hint: "Fotograf, designer, freelancer",
    example: "Portfolio for en freelance illustrator",
    sections: ["Minimal menu", "Hero med navn og hvad man laver", "Udvalgte projekter", "Om mig", "Kunder", "Kontakt", "Footer"],
    action: "se arbejdet og tage kontakt",
  },
  {
    id: "restaurant",
    label: "Café / restaurant",
    hint: "Menukort, åbningstider, bord",
    example: "Lille vinbar ved havnen i Aarhus",
    sections: ["Menu med book bord", "Hero med stemningsbillede", "Om stedet", "Menukort i uddrag", "Galleri", "Åbningstider og adresse", "Book bord", "Footer"],
    action: "booke et bord",
  },
  {
    id: "event",
    label: "Event",
    hint: "Konference, festival, kursus",
    example: "Endagskonference om AI for kommuner i Vejle",
    sections: ["Menu med billetknap", "Hero med dato, sted og nedtælling", "Hvorfor deltage", "Talere", "Program", "Billetter", "Praktisk info", "Footer"],
    action: "købe billet eller tilmelde sig",
  },
  {
    id: "blog",
    label: "Blog / magasin",
    hint: "Artikler og nyhedsbrev",
    example: "Magasin om bæredygtigt byggeri",
    sections: ["Menu med emner", "Fremhævet artikel", "Seneste artikler", "Emner", "Nyhedsbrev", "Om redaktionen", "Footer"],
    action: "læse og tilmelde sig nyhedsbrevet",
  },
  {
    id: "fri",
    label: "Noget andet",
    hint: "Du beskriver det selv",
    example: "Forside for en forening, et projekt eller noget helt tredje",
    sections: [],
    action: "",
  },
];

export const goalById = (id: GoalId | undefined) => GOALS.find((g) => g.id === id) ?? GOALS[GOALS.length - 1];
