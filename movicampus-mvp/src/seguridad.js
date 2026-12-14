// Contraseñas cifradas con scrypt (incluido en Node.js) y tokens de sesión aleatorios.
const crypto = require("node:crypto");

function hashClave(clave) {
  const sal = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(clave, sal, 64).toString("hex");
  return `${sal}:${hash}`;
}

function verificarClave(clave, guardado) {
  const [sal, hash] = String(guardado).split(":");
  if (!sal || !hash) return false;
  const calculado = crypto.scryptSync(clave, sal, 64);
  const esperado = Buffer.from(hash, "hex");
  return esperado.length === calculado.length && crypto.timingSafeEqual(esperado, calculado);
}

function nuevoToken() {
  return crypto.randomBytes(32).toString("hex");
}

module.exports = { hashClave, verificarClave, nuevoToken };
