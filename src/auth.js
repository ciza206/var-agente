// Login por senha única. Na primeira visita, quem abrir o site cria a senha.
import crypto from "node:crypto";
import * as config from "./config.js";

const COOKIE = "va_session";

function hash(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString("hex");
}

function token() {
  return crypto.createHmac("sha256", config.get("SESSION_SECRET")).update("va:" + config.get("PASSWORD_HASH")).digest("hex");
}

export function hasPassword() {
  return Boolean(process.env.APP_PASSWORD || config.get("PASSWORD_HASH"));
}

export function passwordFromEnv() {
  return Boolean(process.env.APP_PASSWORD);
}

export function clearPassword() {
  config.set({ PASSWORD_SALT: "", PASSWORD_HASH: "" });
}

export function setPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  config.set({ PASSWORD_SALT: salt, PASSWORD_HASH: hash(password, salt) });
}

export function checkPassword(password) {
  if (process.env.APP_PASSWORD) {
    const a = Buffer.from(password);
    const b = Buffer.from(process.env.APP_PASSWORD);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const expected = config.get("PASSWORD_HASH");
  if (!expected) return false;
  const got = hash(password, config.get("PASSWORD_SALT"));
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

function readCookie(req) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function isLogged(req) {
  // Sem senha configurada o site fica aberto (o dono pode ligar uma senha em Config).
  if (!hasPassword()) return true;
  const c = readCookie(req);
  if (!c) return false;
  const t = token();
  return c.length === t.length && crypto.timingSafeEqual(Buffer.from(c), Buffer.from(t));
}

export function login(res, secure) {
  const flags = ["Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=" + 60 * 60 * 24 * 30];
  if (secure) flags.push("Secure");
  res.setHeader("Set-Cookie", `${COOKIE}=${token()}; ${flags.join("; ")}`);
}

export function logout(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; Max-Age=0`);
}

export function requireLogin(req, res, next) {
  if (isLogged(req)) return next();
  res.status(401).json({ error: "Faça login." });
}
