// Types du format de contenu décrit dans content/SCHEMA.md.

export type ParcoursId = "demarrer" | "trouver" | "construire" | "vendre" | "ia";

export interface Parcours {
  id: ParcoursId;
  title: string;
  emoji: string;
  order: number;
}

export interface CurriculumModule {
  id: string;
  order: number;
  parcours: ParcoursId;
  title: string;
  emoji: string;
  lessons: number;
  topics: string[];
}

export interface Curriculum {
  version: number;
  language: string;
  parcours: Parcours[];
  modules: CurriculumModule[];
}

export type CardType = "concept" | "example" | "tip" | "warning";

export interface Card {
  type: CardType;
  title?: string;
  /** Markdown léger : **gras** et listes « - ». */
  body: string;
}

interface ExerciseBase {
  id: string;
  /** Markdown léger. */
  explanation: string;
}

export interface McqExercise extends ExerciseBase {
  type: "mcq";
  prompt: string;
  choices: string[];
  /** Index (0-based) dans `choices`, tel qu'écrit dans le contenu (avant mélange). */
  answer: number;
}

export interface TrueFalseExercise extends ExerciseBase {
  type: "true_false";
  statement: string;
  answer: boolean;
}

export interface FillBlankExercise extends ExerciseBase {
  type: "fill_blank";
  /** Contient exactement un « ___ ». */
  prompt: string;
  choices: string[];
  answer: number;
}

export interface OrderExercise extends ExerciseBase {
  type: "order";
  prompt: string;
  /** Dans le bon ordre. */
  items: string[];
}

export interface MatchExercise extends ExerciseBase {
  type: "match";
  prompt: string;
  /** Paires [gauche, droite]. Une même valeur de droite peut apparaître plusieurs fois. */
  pairs: [string, string][];
}

export interface ScenarioExercise extends ExerciseBase {
  type: "scenario";
  context: string;
  prompt: string;
  choices: string[];
  answer: number;
}

export interface CalcExercise extends ExerciseBase {
  type: "calc";
  context: string;
  prompt: string;
  answer: number;
  tolerance: number;
  unit: string;
}

export type Exercise =
  | McqExercise
  | TrueFalseExercise
  | FillBlankExercise
  | OrderExercise
  | MatchExercise
  | ScenarioExercise
  | CalcExercise;

export type ExerciseType = Exercise["type"];

export type ChoiceExercise = McqExercise | FillBlankExercise | ScenarioExercise;

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  xp: number;
  cards: Card[];
  exercises: Exercise[];
}

export interface Badge {
  name: string;
  description: string;
}

// --- Mini-jeux (section « Mini-jeux » de SCHEMA.md) ---------------------------

interface GameBase {
  id: string;
  title: string;
  intro: string;
  /** Numéro (1-based) de la leçon après laquelle le jeu apparaît. */
  afterLesson: number;
  xp: number;
}

export interface SwipeCard {
  text: string;
  side: "left" | "right";
  why: string;
}

export interface SwipeGame extends GameBase {
  type: "swipe";
  leftLabel: string;
  rightLabel: string;
  cards: SwipeCard[];
}

export interface SimulatorVariable {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit: string;
}

export interface SimulatorGame extends GameBase {
  type: "simulator";
  context: string;
  variables: SimulatorVariable[];
  formula: string;
  resultLabel: string;
  resultUnit: string;
  target: { min: number; max: number };
  successText: string;
  hint: string;
}

export type MockKind = "product_page" | "ad" | "email" | "post" | "landing";
export type BlockRole = "title" | "subtitle" | "image" | "price" | "badge" | "text" | "button" | "review" | "meta";

export interface MockBlock {
  id: string;
  role: BlockRole;
  text: string;
}

export interface SpotErrorGame extends GameBase {
  type: "spot_error";
  context: string;
  mock: MockKind;
  blocks: MockBlock[];
  errors: { blockId: string; why: string }[];
}

export interface SpeedRoundGame extends GameBase {
  type: "speed_round";
  durationSec: number;
  statements: { text: string; answer: boolean }[];
}

export interface BuilderSlot {
  label: string;
  options: string[];
  answer: number;
  why: string;
}

export interface BuilderGame extends GameBase {
  type: "builder";
  context: string;
  slots: BuilderSlot[];
}

export type Game = SwipeGame | SimulatorGame | SpotErrorGame | SpeedRoundGame | BuilderGame;
export type GameType = Game["type"];

export interface Module {
  id: string;
  order: number;
  parcours: ParcoursId;
  title: string;
  emoji: string;
  description: string;
  objectives: string[];
  lessons: Lesson[];
  finalQuiz: { exercises: Exercise[] };
  badge: Badge;
  /** Absent tant que les mini-jeux ne sont pas rédigés. */
  games?: Game[];
  toVerify?: string[];
  lastReviewed?: string;
}
