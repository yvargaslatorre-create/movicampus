// Base de datos de MoviCampus: SQLite incluido en Node.js (node:sqlite).
// Crea las tablas si no existen y carga los datos iniciales la primera vez.
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const { hashClave } = require("./seguridad");

const ESQUEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT NOT NULL,
  correo      TEXT NOT NULL UNIQUE,
  rol         TEXT NOT NULL CHECK (rol IN ('estudiante','docente','administrativo','admin')),
  clave_hash  TEXT NOT NULL,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sesiones (
  token       TEXT PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_en   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS zonas (
  nombre      TEXT PRIMARY KEY,
  tipo        TEXT NOT NULL CHECK (tipo IN ('zona','sede'))
);

CREATE TABLE IF NOT EXISTS rutas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo        TEXT NOT NULL UNIQUE,
  nombre        TEXT NOT NULL,
  origen        TEXT NOT NULL REFERENCES zonas(nombre),
  destino       TEXT NOT NULL REFERENCES zonas(nombre),
  duracion_min  INTEGER NOT NULL CHECK (duracion_min > 0),
  observaciones TEXT NOT NULL DEFAULT '',
  aviso         TEXT NOT NULL DEFAULT '',
  nocturna      INTEGER NOT NULL DEFAULT 0,
  activa        INTEGER NOT NULL DEFAULT 1,
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS paradas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ruta_id     INTEGER NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  orden       INTEGER NOT NULL,
  nombre      TEXT NOT NULL,
  minuto      INTEGER NOT NULL  -- minutos desde la salida
);

CREATE TABLE IF NOT EXISTS horarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ruta_id     INTEGER NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  dias        TEXT NOT NULL CHECK (dias IN ('LV','S')),  -- lunes a viernes / sábado
  hora        TEXT NOT NULL                              -- HH:MM, hora de Bogotá
);

CREATE TABLE IF NOT EXISTS favoritos (
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ruta_id     INTEGER NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (usuario_id, ruta_id)
);

CREATE TABLE IF NOT EXISTS busquedas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  origen      TEXT NOT NULL,
  destino     TEXT NOT NULL,
  franja      TEXT NOT NULL,
  resultados  INTEGER NOT NULL,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS consultas_ruta (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ruta_id     INTEGER NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_rutas_busqueda ON rutas(origen, destino, activa);
CREATE INDEX IF NOT EXISTS idx_horarios_ruta ON horarios(ruta_id);
CREATE INDEX IF NOT EXISTS idx_paradas_ruta ON paradas(ruta_id, orden);
`;

// Datos iniciales: rutas de ejemplo entre municipios y localidades cercanas a Bogotá.
const ZONAS = [
  ["Soacha", "zona"], ["Bosa", "zona"], ["Kennedy", "zona"], ["Usme", "zona"],
  ["Chía", "zona"], ["Funza", "zona"], ["Campus Principal", "sede"], ["Sede Norte", "sede"],
];

const RUTAS = [
  { codigo: "R1", nombre: "Soacha – Campus Principal", origen: "Soacha", destino: "Campus Principal", duracion: 70,
    obs: "Sale desde la esquina norte del Parque Principal de Soacha. Presenta el carné institucional al abordar.",
    paradas: [["Parque Principal de Soacha", 0], ["Estación San Mateo", 8], ["Portal del Sur", 25], ["Av. Boyacá con Av. Américas", 45], ["Campus Principal", 70]],
    LV: ["05:40", "06:10", "06:40", "07:10", "12:30", "13:30"], S: ["06:10", "07:10"] },
  { codigo: "R7", nombre: "Soacha Express", origen: "Soacha", destino: "Campus Principal", duracion: 55,
    obs: "Servicio directo con solo dos paradas.", aviso: "Nuevo horario: la primera salida pasa a las 6:40 a. m.",
    paradas: [["Estación San Mateo", 0], ["Portal del Sur", 15], ["Campus Principal", 55]],
    LV: ["06:40", "07:40"], S: [] },
  { codigo: "R9", nombre: "Soacha – Campus por Av. Boyacá", origen: "Soacha", destino: "Campus Principal", duracion: 75,
    obs: "",
    paradas: [["Terreros", 0], ["Bosa La Libertad", 20], ["Av. Boyacá con Calle 26", 55], ["Campus Principal", 75]],
    LV: ["07:00", "08:00", "14:00"], S: ["08:00"] },
  { codigo: "R8", nombre: "Campus Principal – Soacha", origen: "Campus Principal", destino: "Soacha", duracion: 70,
    obs: "Sale desde la portería principal del campus.",
    paradas: [["Campus Principal", 0], ["Av. Boyacá con Av. Américas", 25], ["Portal del Sur", 45], ["Parque Principal de Soacha", 70]],
    LV: ["12:45", "18:30"], S: ["12:00"] },
  { codigo: "N1", nombre: "Campus Principal – Soacha", origen: "Campus Principal", destino: "Soacha", duracion: 60, nocturna: 1,
    obs: "Última salida del día hacia Soacha. Espera a los estudiantes de la última clase.",
    paradas: [["Campus Principal", 0], ["Portal del Sur", 35], ["Parque Principal de Soacha", 60]],
    LV: ["21:45"], S: [] },
  { codigo: "R2", nombre: "Bosa – Campus Principal", origen: "Bosa", destino: "Campus Principal", duracion: 55,
    obs: "",
    paradas: [["Portal de las Américas", 0], ["Bosa Centro", 12], ["Av. Boyacá con Av. Américas", 35], ["Campus Principal", 55]],
    LV: ["06:15", "06:45", "07:15", "13:15"], S: ["07:15"] },
  { codigo: "N3", nombre: "Campus Principal – Bosa", origen: "Campus Principal", destino: "Bosa", duracion: 50, nocturna: 1,
    obs: "",
    paradas: [["Campus Principal", 0], ["Av. Boyacá con Av. Américas", 20], ["Portal de las Américas", 50]],
    LV: ["21:50"], S: [] },
  { codigo: "R3", nombre: "Kennedy – Campus Principal", origen: "Kennedy", destino: "Campus Principal", duracion: 45,
    obs: "",
    paradas: [["Portal de las Américas", 0], ["Banderas", 15], ["Campus Principal", 45]],
    LV: ["06:00", "06:30", "07:00", "13:00"], S: ["07:00"] },
  { codigo: "N2", nombre: "Campus Principal – Kennedy", origen: "Campus Principal", destino: "Kennedy", duracion: 45, nocturna: 1,
    obs: "",
    paradas: [["Campus Principal", 0], ["Banderas", 30], ["Portal de las Américas", 45]],
    LV: ["21:40"], S: [] },
  { codigo: "R4", nombre: "Chía – Sede Norte", origen: "Chía", destino: "Sede Norte", duracion: 40,
    obs: "",
    paradas: [["Parque Principal de Chía", 0], ["Centro Comercial Fontanar", 12], ["Sede Norte", 40]],
    LV: ["06:00", "06:50", "13:10"], S: ["07:00"] },
  { codigo: "S1", nombre: "Sede Norte – Campus Principal", origen: "Sede Norte", destino: "Campus Principal", duracion: 50,
    obs: "Ruta entre sedes para docentes y estudiantes con clases en ambas.",
    paradas: [["Sede Norte", 0], ["Calle 100 con Autopista Norte", 15], ["Campus Principal", 50]],
    LV: ["07:30", "10:00", "12:00", "14:00", "16:00", "18:00"], S: ["10:00"] },
  { codigo: "S2", nombre: "Campus Principal – Sede Norte", origen: "Campus Principal", destino: "Sede Norte", duracion: 50,
    obs: "Ruta entre sedes.",
    paradas: [["Campus Principal", 0], ["Calle 100 con Autopista Norte", 35], ["Sede Norte", 50]],
    LV: ["09:00", "11:00", "13:00", "15:00", "17:00"], S: [] },
  { codigo: "R5", nombre: "Funza – Campus Principal", origen: "Funza", destino: "Campus Principal", duracion: 60, activa: 0,
    obs: "Suspendida temporalmente.",
    paradas: [["Parque Principal de Funza", 0], ["Portal Calle 80", 30], ["Campus Principal", 60]],
    LV: ["06:20", "07:20"], S: [] },
];

const USUARIOS = [
  { nombre: "Oficina de Bienestar", correo: "admin@universidad.edu.co", rol: "admin", clave: "Admin2026" },
  { nombre: "Yeisson Vargas", correo: "yeisson@universidad.edu.co", rol: "estudiante", clave: "Movi2026" },
];

function sembrar(db) {
  const hay = db.prepare("SELECT COUNT(*) AS n FROM rutas").get().n;
  if (hay > 0) return;
  db.exec("BEGIN");
  try {
    const insZona = db.prepare("INSERT OR IGNORE INTO zonas (nombre, tipo) VALUES (?, ?)");
    for (const [n, t] of ZONAS) insZona.run(n, t);
    guardarRutas(db, RUTAS);
    const insU = db.prepare("INSERT OR IGNORE INTO usuarios (nombre, correo, rol, clave_hash) VALUES (?, ?, ?, ?)");
    for (const u of USUARIOS) insU.run(u.nombre, u.correo, u.rol, hashClave(u.clave));
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

function guardarRutas(db, rutas) {
  const insR = db.prepare(`INSERT INTO rutas (codigo, nombre, origen, destino, duracion_min, observaciones, aviso, nocturna, activa)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insP = db.prepare("INSERT INTO paradas (ruta_id, orden, nombre, minuto) VALUES (?, ?, ?, ?)");
  const insH = db.prepare("INSERT INTO horarios (ruta_id, dias, hora) VALUES (?, ?, ?)");
  for (const r of rutas) {
    const { lastInsertRowid: id } = insR.run(r.codigo, r.nombre, r.origen, r.destino, r.duracion, r.obs || "",
      r.aviso || "", r.nocturna || 0, r.activa === 0 ? 0 : 1);
    r.paradas.forEach(([n, m], i) => insP.run(id, i + 1, n, m));
    for (const h of r.LV) insH.run(id, "LV", h);
    for (const h of r.S) insH.run(id, "S", h);
  }
}

function abrir(archivo) {
  const ruta = archivo || process.env.DB_PATH || path.join(__dirname, "..", "data", "movicampus.db");
  if (ruta !== ":memory:") fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec(ESQUEMA);
  sembrar(db);
  return db;
}

module.exports = { abrir };
