// Validates content/modules/*.json against the rules in content/SCHEMA.md.
// Usage: node scripts/validate-content.mjs [module-id ...]
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const curriculum = JSON.parse(readFileSync(join(root, "content/curriculum.json"), "utf8"));
const modulesDir = join(root, "content/modules");

const CARD_TYPES = ["concept", "example", "tip", "warning"];
const LIMITS = { body: 450, prompt: 200, explanation: 280, choice: 90, context: 350, description: 160 };
const MIN_EXERCISES_PER_LESSON = 8;
const MIN_TYPES_PER_LESSON = 4;
const FINAL_QUIZ_SIZE = 10;

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

const checkLength = (errors, path, value, max) => {
  if (isNonEmptyString(value) && value.length > max) errors.push(`${path}: ${value.length} caractères (max ${max})`);
};

const checkChoices = (errors, path, exercise) => {
  const { choices, answer } = exercise;
  if (!Array.isArray(choices) || choices.length < 3 || choices.length > 4) {
    errors.push(`${path}: choices doit contenir 3 ou 4 éléments`);
    return;
  }
  choices.forEach((choice, index) => {
    if (!isNonEmptyString(choice)) errors.push(`${path}.choices[${index}] vide`);
    checkLength(errors, `${path}.choices[${index}]`, choice, LIMITS.choice);
  });
  if (new Set(choices).size !== choices.length) errors.push(`${path}: choix en double`);
  if (!Number.isInteger(answer) || answer < 0 || answer >= choices.length) errors.push(`${path}: answer hors limites`);
};

const checkExercise = (errors, path, exercise) => {
  if (!isNonEmptyString(exercise.id)) errors.push(`${path}: id manquant`);
  if (!isNonEmptyString(exercise.explanation)) errors.push(`${path}: explanation manquante`);
  checkLength(errors, `${path}.explanation`, exercise.explanation, LIMITS.explanation);
  checkLength(errors, `${path}.prompt`, exercise.prompt, LIMITS.prompt);
  checkLength(errors, `${path}.context`, exercise.context, LIMITS.context);

  switch (exercise.type) {
    case "mcq":
      if (!isNonEmptyString(exercise.prompt)) errors.push(`${path}: prompt manquant`);
      checkChoices(errors, path, exercise);
      break;
    case "true_false":
      if (!isNonEmptyString(exercise.statement)) errors.push(`${path}: statement manquant`);
      if (typeof exercise.answer !== "boolean") errors.push(`${path}: answer doit être true/false`);
      break;
    case "fill_blank":
      if (!isNonEmptyString(exercise.prompt) || exercise.prompt.split("___").length !== 2) {
        errors.push(`${path}: prompt doit contenir exactement un ___`);
      }
      checkChoices(errors, path, exercise);
      break;
    case "order":
      if (!isNonEmptyString(exercise.prompt)) errors.push(`${path}: prompt manquant`);
      if (!Array.isArray(exercise.items) || exercise.items.length < 3 || exercise.items.length > 6) {
        errors.push(`${path}: items doit contenir 3 à 6 éléments`);
      }
      break;
    case "match":
      if (!isNonEmptyString(exercise.prompt)) errors.push(`${path}: prompt manquant`);
      if (!Array.isArray(exercise.pairs) || exercise.pairs.length < 3 || exercise.pairs.length > 5) {
        errors.push(`${path}: pairs doit contenir 3 à 5 paires`);
      } else if (exercise.pairs.some((pair) => !Array.isArray(pair) || pair.length !== 2 || !pair.every(isNonEmptyString))) {
        errors.push(`${path}: chaque paire doit être [gauche, droite]`);
      }
      break;
    case "scenario":
      if (!isNonEmptyString(exercise.context)) errors.push(`${path}: context manquant`);
      if (!isNonEmptyString(exercise.prompt)) errors.push(`${path}: prompt manquant`);
      checkChoices(errors, path, exercise);
      break;
    case "calc":
      if (!isNonEmptyString(exercise.context)) errors.push(`${path}: context manquant`);
      if (!isNonEmptyString(exercise.prompt)) errors.push(`${path}: prompt manquant`);
      if (typeof exercise.answer !== "number") errors.push(`${path}: answer doit être un nombre`);
      if (typeof exercise.tolerance !== "number" || exercise.tolerance < 0) errors.push(`${path}: tolerance invalide`);
      if (typeof exercise.unit !== "string") errors.push(`${path}: unit doit être une chaîne`);
      break;
    default:
      errors.push(`${path}: type inconnu "${exercise.type}"`);
  }
};

const GAME_TYPES = ["swipe", "simulator", "spot_error", "speed_round", "builder"];
const BLOCK_ROLES = ["title", "subtitle", "image", "price", "badge", "text", "button", "review", "meta"];
const MOCK_KINDS = ["product_page", "ad", "email", "post", "landing"];
const MAX_SAMPLES_PER_AXIS = 40;

const compileFormula = (formula, ids) => {
  const tokens = formula.match(/[a-z_]+|\d+(?:\.\d+)?|[-+*/()]|\S/g) ?? [];
  const unknown = tokens.filter((t) => !/^(\d+(\.\d+)?|[-+*/()])$/.test(t) && !ids.includes(t));
  if (unknown.length > 0) return { error: `formula : éléments interdits ${JSON.stringify(unknown)}` };
  return { evaluate: new Function(...ids, `return (${formula});`) };
};

const axisSamples = ({ min, max, step }) => {
  const count = Math.min(MAX_SAMPLES_PER_AXIS, Math.floor((max - min) / step) + 1);
  return Array.from({ length: count }, (_, i) => min + ((max - min) * i) / Math.max(1, count - 1));
};

const MAX_STEPS_PER_AXIS = 2000;

// Sweeps every slider position of one variable while the others sit at min, default or max:
// a division by zero usually appears when one variable equals a constant of the formula.
const findNonFiniteResult = (evaluate, vars) => {
  const anchors = ["min", "default", "max"];
  for (const [index, variable] of vars.entries()) {
    const steps = Math.min(MAX_STEPS_PER_AXIS, Math.round((variable.max - variable.min) / variable.step));
    for (let k = 0; k <= steps; k++) {
      const value = Number((variable.min + k * variable.step).toFixed(10));
      for (const anchor of anchors) {
        const values = vars.map((v, i) => (i === index ? value : v[anchor]));
        if (!Number.isFinite(evaluate(...values))) return Object.fromEntries(vars.map((v, i) => [v.id, values[i]]));
      }
    }
  }
  return null;
};

const checkSimulator = (errors, path, game) => {
  const errorsBefore = errors.length;
  const vars = game.variables ?? [];
  if (vars.length < 2 || vars.length > 4) errors.push(`${path}: 2 à 4 variables`);
  for (const v of vars) {
    if (!/^[a-z_]+$/.test(v.id ?? "")) errors.push(`${path}: id de variable invalide ${v.id}`);
    if (![v.min, v.max, v.step, v.default].every((n) => typeof n === "number") || v.min >= v.max || v.step <= 0) {
      errors.push(`${path}.${v.id}: min/max/step/default invalides`);
    } else if (v.default < v.min || v.default > v.max) errors.push(`${path}.${v.id}: default hors limites`);
  }
  for (const key of ["formula", "resultLabel", "successText", "hint", "context"]) {
    if (!isNonEmptyString(game[key])) errors.push(`${path}: ${key} manquant`);
  }
  const { min, max } = game.target ?? {};
  if (typeof min !== "number" || typeof max !== "number" || min > max) {
    errors.push(`${path}: target {min,max} invalide`);
    return;
  }
  if (!isNonEmptyString(game.formula) || errors.length > errorsBefore) return;
  const compiled = compileFormula(game.formula, vars.map((v) => v.id));
  if (compiled.error) return errors.push(`${path}: ${compiled.error}`);
  const inTarget = (values) => {
    const result = compiled.evaluate(...values);
    return Number.isFinite(result) && result >= min && result <= max;
  };
  if (inTarget(vars.map((v) => v.default))) errors.push(`${path}: target déjà atteinte avec les valeurs par défaut`);
  const brokenAt = findNonFiniteResult(compiled.evaluate, vars);
  if (brokenAt) errors.push(`${path}: résultat non fini (division par zéro ?) pour ${JSON.stringify(brokenAt)}`);
  const reachable = (index, values) =>
    index === vars.length ? inTarget(values) : axisSamples(vars[index]).some((x) => reachable(index + 1, [...values, x]));
  if (!reachable(0, [])) errors.push(`${path}: target impossible à atteindre`);
};

const checkGame = (errors, path, game, lessonCount) => {
  if (!GAME_TYPES.includes(game.type)) return errors.push(`${path}: type de jeu inconnu "${game.type}"`);
  if (!isNonEmptyString(game.id)) errors.push(`${path}: id manquant`);
  if (!isNonEmptyString(game.title) || game.title.length > 40) errors.push(`${path}: title manquant ou > 40 car.`);
  if (!isNonEmptyString(game.intro)) errors.push(`${path}: intro manquante`);
  checkLength(errors, `${path}.intro`, game.intro, 200);
  if (!Number.isInteger(game.afterLesson) || game.afterLesson < 1 || game.afterLesson > lessonCount) {
    errors.push(`${path}: afterLesson doit être entre 1 et ${lessonCount}`);
  }
  if (!Number.isInteger(game.xp) || game.xp < 15 || game.xp > 30) errors.push(`${path}: xp entre 15 et 30`);
  checkLength(errors, `${path}.context`, game.context, LIMITS.context);

  switch (game.type) {
    case "swipe": {
      const cards = game.cards ?? [];
      if (!isNonEmptyString(game.leftLabel) || !isNonEmptyString(game.rightLabel)) errors.push(`${path}: leftLabel/rightLabel manquants`);
      if (cards.length < 6 || cards.length > 10) errors.push(`${path}: 6 à 10 cartes`);
      if (cards.some((c) => !isNonEmptyString(c.text) || !["left", "right"].includes(c.side) || !isNonEmptyString(c.why))) {
        errors.push(`${path}: chaque carte a text, side (left/right) et why`);
      }
      const lefts = cards.filter((c) => c.side === "left").length;
      if (lefts < 2 || cards.length - lefts < 2) errors.push(`${path}: au moins 2 cartes de chaque côté`);
      break;
    }
    case "simulator":
      checkSimulator(errors, path, game);
      break;
    case "spot_error": {
      const blocks = game.blocks ?? [];
      if (!MOCK_KINDS.includes(game.mock)) errors.push(`${path}: mock inconnu`);
      if (blocks.length < 4 || blocks.length > 8) errors.push(`${path}: 4 à 8 blocs`);
      if (blocks.some((b) => !isNonEmptyString(b.id) || !BLOCK_ROLES.includes(b.role) || !isNonEmptyString(b.text))) {
        errors.push(`${path}: chaque bloc a id, role valide et text`);
      }
      const blockIds = new Set(blocks.map((b) => b.id));
      const gameErrors = game.errors ?? [];
      if (gameErrors.length < 1 || gameErrors.length > 3) errors.push(`${path}: 1 à 3 erreurs`);
      if (gameErrors.some((e) => !blockIds.has(e.blockId) || !isNonEmptyString(e.why))) errors.push(`${path}: errors[].blockId inconnu ou why manquant`);
      break;
    }
    case "speed_round": {
      const statements = game.statements ?? [];
      if (!Number.isInteger(game.durationSec) || game.durationSec < 45 || game.durationSec > 90) errors.push(`${path}: durationSec entre 45 et 90`);
      if (statements.length < 10 || statements.length > 15) errors.push(`${path}: 10 à 15 affirmations`);
      if (statements.some((s) => !isNonEmptyString(s.text) || typeof s.answer !== "boolean")) errors.push(`${path}: chaque affirmation a text et answer booléen`);
      const trues = statements.filter((s) => s.answer === true).length;
      if (trues < 3 || statements.length - trues < 3) errors.push(`${path}: au moins 3 vraies et 3 fausses`);
      break;
    }
    case "builder": {
      const slots = game.slots ?? [];
      if (slots.length < 3 || slots.length > 5) errors.push(`${path}: 3 à 5 cases`);
      slots.forEach((slot, i) => {
        if (!isNonEmptyString(slot.label) || !isNonEmptyString(slot.why)) errors.push(`${path}.slots[${i}]: label/why manquants`);
        if (!Array.isArray(slot.options) || slot.options.length !== 3) errors.push(`${path}.slots[${i}]: 3 options`);
        else if (!Number.isInteger(slot.answer) || slot.answer < 0 || slot.answer > 2) errors.push(`${path}.slots[${i}]: answer hors limites`);
      });
      break;
    }
  }
};

const validateGames = (errors, mod) => {
  if (mod.games === undefined) return { missing: true };
  const games = Array.isArray(mod.games) ? mod.games : [];
  if (games.length < 3) errors.push("games : 3 mini-jeux attendus");
  if (new Set(games.map((g) => g.type)).size < Math.min(3, games.length)) errors.push("games : 3 types différents attendus");
  games.forEach((game, i) => checkGame(errors, `games[${i}]`, game, mod.lessons?.length ?? 0));
  return { count: games.length };
};

const validateModule = (spec) => {
  const errors = [];
  const file = join(modulesDir, `${spec.id}.json`);
  if (!existsSync(file)) return { missing: true, errors };

  let mod;
  try {
    mod = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return { errors: [`JSON invalide : ${error.message}`] };
  }

  for (const key of ["id", "order", "parcours", "title", "emoji"]) {
    if (mod[key] !== spec[key]) errors.push(`${key} doit valoir ${JSON.stringify(spec[key])}`);
  }
  if (!isNonEmptyString(mod.description)) errors.push("description manquante");
  checkLength(errors, "description", mod.description, LIMITS.description);
  if (!Array.isArray(mod.objectives) || mod.objectives.length < 3) errors.push("au moins 3 objectives");
  if (!mod.badge || !isNonEmptyString(mod.badge.name)) errors.push("badge manquant");
  if (!Array.isArray(mod.toVerify)) errors.push("toVerify doit être un tableau");

  const ids = new Set();
  const trackId = (path, id) => {
    if (ids.has(id)) errors.push(`${path}: id en double ${id}`);
    // La progression est indexée par id seul (leçons, exercices, jeux) : unicité entre tous les modules.
    if (globalIds.has(id)) errors.push(`${path}: id ${id} déjà utilisé dans ${globalIds.get(id)}`);
    if (id === "quiz") errors.push(`${path}: « quiz » est réservé au quiz final`);
    ids.add(id);
    globalIds.set(id, mod.id);
  };

  if (!Array.isArray(mod.lessons) || mod.lessons.length < spec.lessons) {
    errors.push(`au moins ${spec.lessons} leçons attendues (trouvé ${mod.lessons?.length ?? 0})`);
  }
  (mod.lessons ?? []).forEach((lesson, lessonIndex) => {
    const path = `lessons[${lessonIndex}]`;
    trackId(path, lesson.id);
    if (!isNonEmptyString(lesson.title)) errors.push(`${path}: title manquant`);
    if (!Array.isArray(lesson.cards) || lesson.cards.length < 2 || lesson.cards.length > 4) {
      errors.push(`${path}: 2 à 4 cartes attendues`);
    }
    (lesson.cards ?? []).forEach((card, cardIndex) => {
      if (!CARD_TYPES.includes(card.type)) errors.push(`${path}.cards[${cardIndex}]: type inconnu`);
      if (!isNonEmptyString(card.body)) errors.push(`${path}.cards[${cardIndex}]: body manquant`);
      checkLength(errors, `${path}.cards[${cardIndex}].body`, card.body, LIMITS.body);
    });
    const exercises = lesson.exercises ?? [];
    if (exercises.length < MIN_EXERCISES_PER_LESSON) errors.push(`${path}: au moins ${MIN_EXERCISES_PER_LESSON} exercices`);
    if (new Set(exercises.map((e) => e.type)).size < MIN_TYPES_PER_LESSON) {
      errors.push(`${path}: au moins ${MIN_TYPES_PER_LESSON} types d'exercices différents`);
    }
    exercises.forEach((exercise, exerciseIndex) => {
      const exercisePath = `${path}.exercises[${exerciseIndex}]`;
      trackId(exercisePath, exercise.id);
      checkExercise(errors, exercisePath, exercise);
    });
  });

  const quiz = mod.finalQuiz?.exercises ?? [];
  if (quiz.length < FINAL_QUIZ_SIZE) errors.push(`finalQuiz: au moins ${FINAL_QUIZ_SIZE} exercices`);
  quiz.forEach((exercise, index) => {
    trackId(`finalQuiz[${index}]`, exercise.id);
    checkExercise(errors, `finalQuiz[${index}]`, exercise);
  });

  const games = validateGames(errors, mod);

  const exerciseCount = (mod.lessons ?? []).reduce((sum, l) => sum + (l.exercises?.length ?? 0), 0) + quiz.length;
  return { errors, lessons: mod.lessons?.length ?? 0, exercises: exerciseCount, games: games.count ?? 0 };
};

const requested = process.argv.slice(2);
const specs = curriculum.modules.filter((m) => requested.length === 0 || requested.includes(m.id));
let failed = false;
let totals = { done: 0, lessons: 0, exercises: 0, games: 0 };

/** Identifiants vus dans les modules précédents (id -> module). */
const globalIds = new Map();

for (const spec of specs) {
  const result = validateModule(spec);
  if (result.missing) {
    console.log(`⬜ ${spec.id} — pas encore écrit`);
    continue;
  }
  if (result.errors.length > 0) {
    failed = true;
    console.log(`❌ ${spec.id} — ${result.errors.length} erreur(s)`);
    result.errors.slice(0, 30).forEach((error) => console.log(`   - ${error}`));
    continue;
  }
  totals = { done: totals.done + 1, lessons: totals.lessons + result.lessons, exercises: totals.exercises + result.exercises, games: totals.games + result.games };
  const gamesLabel = result.games > 0 ? `, ${result.games} mini-jeux` : " (mini-jeux à écrire)";
  console.log(`✅ ${spec.id} — ${result.lessons} leçons, ${result.exercises} exercices${gamesLabel}`);
}

console.log(`\n${totals.done}/${specs.length} modules valides · ${totals.lessons} leçons · ${totals.exercises} exercices · ${totals.games} mini-jeux`);
process.exit(failed ? 1 : 0);
