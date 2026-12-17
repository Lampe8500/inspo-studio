import { defaultMotion, type MotionSettings } from "./motion";

// Delte typer mellem server (capture/generate) og klient (lærred/moodboard).

export type Rect = { x: number; y: number; w: number; h: number };

export type ElementStyles = {
  color: string;
  backgroundColor: string;
  backgroundImage: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  letterSpacing: string;
  textTransform: string;
  padding: string;
  borderRadius: string;
  border: string;
  boxShadow: string;
  display: string;
  flexDirection: string;
  gridTemplateColumns: string;
  gap: string;
  textAlign: string;
};

export type Role =
  | "header"
  | "nav"
  | "hero"
  | "section"
  | "card"
  | "button"
  | "heading"
  | "image"
  | "form"
  | "list"
  | "footer"
  | "text"
  | "block";

export type CapturedElement = {
  i: number;
  tag: string;
  role: Role;
  rect: Rect;
  depth: number;
  text: string;
  children: string;
  styles: ElementStyles;
};

export type Token = { value: string; weight: number };

export type CaptureMeta = {
  id: string;
  url: string;
  host: string;
  title: string;
  description: string;
  capturedAt: string;
  width: number;
  height: number;
  /** true hvis siden var længere end vi tager screenshot af */
  truncated: boolean;
  colors: Token[];
  fonts: Token[];
  /** Sidens grundfarve (body/html). Mangler på sider hentet før feltet fandtes. */
  pageBackground?: string;
  elements: CapturedElement[];
};

export type Aspect = "layout" | "farver" | "typografi";

export type PickRole =
  | "Menu"
  | "Hero"
  | "Sektion"
  | "Kort"
  | "Knap"
  | "Footer"
  | "Formular"
  | "Typografi"
  | "Farver"
  | "Andet";

export type Pick = {
  id: string;
  captureId: string;
  elementIndex: number;
  rect: Rect;
  role: PickRole;
  aspects: Aspect[];
  note: string;
};

export type BoardPlacement = { captureId: string; x: number; y: number };

export type PageVersion = {
  id: string;
  createdAt: string;
  instruction: string;
  html: string;
};

export type SavedColor = { id: string; hex: string; role: string; from: string };
export type SavedFont = { id: string; family: string; role: string; size: string; weight: string; from: string };
export type Palette = { colors: SavedColor[]; fonts: SavedFont[] };

/** Alt, du har gemt på tværs af projekter. Hver farve/font husker, hvilken side den kom fra. */
export type Library = { colors: SavedColor[]; fonts: SavedFont[] };

export type GoalId =
  | "landing"
  | "lokal"
  | "saas"
  | "webshop"
  | "portfolio"
  | "restaurant"
  | "event"
  | "blog"
  | "fri";

export type Project = {
  id: string;
  name: string;
  goal: GoalId;
  createdAt: string;
  updatedAt: string;
  boards: BoardPlacement[];
  picks: Pick[];
  brief: string;
  language: "da" | "en";
  followOrder: boolean;
  versions: PageVersion[];
  palette: Palette;
  motion: MotionSettings;
};

export const emptyProject = (): Project => ({
  id: "",
  name: "Uden navn",
  goal: "fri",
  createdAt: "",
  updatedAt: "",
  boards: [],
  picks: [],
  brief: "",
  language: "da",
  followOrder: true,
  versions: [],
  palette: { colors: [], fonts: [] },
  motion: defaultMotion(),
});

/** Kort udgave af et projekt til projektlisten */
export type ProjectSummary = {
  id: string;
  name: string;
  goal: GoalId;
  updatedAt: string;
  picks: number;
  versions: number;
  colors: string[];
};

/** Det klienten sender til /api/generate for hver valgt bid */
export type GeneratePick = {
  role: PickRole;
  aspects: Aspect[];
  note: string;
  host: string;
  tag: string;
  text: string;
  children: string;
  styles: ElementStyles;
  size: { w: number; h: number };
  /** JPEG som base64 (uden data:-præfiks) */
  image: string;
};

export type GenerateRequest = {
  goal: GoalId;
  brief: string;
  language: "da" | "en";
  followOrder: boolean;
  picks: GeneratePick[];
  sites: { host: string; colors: Token[]; fonts: Token[] }[];
  /** Brugerens gemte farver og fonte – skal bruges, hvis de findes */
  palette?: {
    colors: { hex: string; role: string; from: string }[];
    fonts: { family: string; role: string; size: string; weight: string; from: string }[];
  };
  /** Valgte bevægelses-effekter (id'er) – Claude sætter hooks, effekterne lægges på bagefter */
  motion?: string[];
  /** Ved rettelser: den nuværende side og hvad der skal ændres. Med section rettes kun den sektion. */
  refine?: { html: string; instruction: string; section?: { index: number; html: string } };
};

/** Linjer i NDJSON-strømmen fra /api/generate */
export type GenerateEvent =
  | { t: "delta"; v: string }
  | { t: "done"; stop: string | null; model: string }
  | { t: "error"; message: string };
