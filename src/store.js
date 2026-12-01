// Armazenamento simples em arquivos JSON (um arquivo por coleção).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR } from "./config.js";

function file(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

export function all(name) {
  try {
    return JSON.parse(fs.readFileSync(file(name), "utf8"));
  } catch {
    return [];
  }
}

function save(name, items) {
  const tmp = file(name) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2));
  fs.renameSync(tmp, file(name));
}

export function find(name, id) {
  return all(name).find((x) => x.id === id) || null;
}

export function insert(name, item) {
  const items = all(name);
  const doc = { id: crypto.randomUUID().slice(0, 8), createdAt: new Date().toISOString(), ...item };
  items.unshift(doc);
  save(name, items);
  return doc;
}

export function update(name, id, patch) {
  const items = all(name);
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return null;
  items[i] = { ...items[i], ...patch, updatedAt: new Date().toISOString() };
  save(name, items);
  return items[i];
}

export function upsert(name, match, doc) {
  const items = all(name);
  const i = items.findIndex(match);
  if (i >= 0) items[i] = { ...items[i], ...doc };
  else items.unshift({ id: crypto.randomUUID().slice(0, 8), createdAt: new Date().toISOString(), ...doc });
  save(name, items);
  return items[i >= 0 ? i : 0];
}

export function remove(name, id) {
  save(name, all(name).filter((x) => x.id !== id));
}
