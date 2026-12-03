import { curriculum } from "../content";
import { MODULES } from "./content";
import { buildSearchIndex } from "./search";

/** Index construit une seule fois (26 modules : quelques centaines d'entrées). */
export const SEARCH_INDEX = buildSearchIndex(MODULES, curriculum.modules);
