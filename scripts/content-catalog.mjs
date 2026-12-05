#!/usr/bin/env node
// Catalogue serveur du contenu (migration 0008) : sans lui, une nouvelle leçon ne rapporte pas de gemmes
// (claim_gems refuse les identifiants inconnus). À lancer après chaque ajout de module, leçon ou mini-jeu,
// puis coller la sortie dans le SQL Editor de Supabase (rejouable : « on conflict do nothing »).
// Usage : node scripts/content-catalog.mjs > /tmp/catalogue.sql
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "content", "modules");
const rows = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const module = JSON.parse(readFileSync(join(dir, file), "utf8"));
  rows.push(["module", module.id]);
  for (const lesson of module.lessons ?? []) rows.push(["lesson", lesson.id]);
  for (const game of module.games ?? []) rows.push(["game", game.id]);
}
const sql = (s) => `'${s.replaceAll("'", "''")}'`;
console.log(`insert into public.content_catalog (kind, id) values\n${rows.map(([k, id]) => `  (${sql(k)}, ${sql(id)})`).join(",\n")}\non conflict do nothing;`);
