// Pruebas de la API de MoviCampus, ligadas a los criterios de aceptación de las historias de usuario.
// Ejecutar con: npm test
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { abrir } = require("../src/db");
const { crearApp } = require("../src/app");
const { proximasSalidas, horaLegible } = require("../src/horarios");

let servidor, base;

before(async () => {
  const app = crearApp(abrir(":memory:"));
  await new Promise((ok) => { servidor = app.listen(0, ok); });
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

// Cliente que conserva la cookie de sesión, como un navegador.
function cliente() {
  let cookie = "";
  return async (metodo, ruta, cuerpo) => {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { ...(cuerpo ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { estado: res.status, datos: await res.json().catch(() => null) };
  };
}
const buscar = (c, origen, destino, franja) =>
  c("GET", `/api/rutas/buscar?${new URLSearchParams({ origen, destino, franja })}`);

// ---------- Horarios ----------
test("la hora se muestra en formato colombiano", () => {
  assert.equal(horaLegible("06:10"), "6:10 a. m.");
  assert.equal(horaLegible("21:45"), "9:45 p. m.");
  assert.equal(horaLegible("12:30"), "12:30 p. m.");
});

test("la próxima salida usa la hora de Bogotá y salta el domingo", () => {
  const horarios = [{ dias: "LV", hora: "06:10" }, { dias: "LV", hora: "18:30" }, { dias: "S", hora: "07:00" }];
  // Lunes 14 de diciembre de 2026, 10:00 en Bogotá = 15:00 UTC
  const lunes = proximasSalidas(horarios, { ahora: new Date("2026-12-14T15:00:00Z") });
  assert.equal(lunes[0].hora, "18:30");
  assert.equal(lunes[0].dia, "hoy");
  // Sábado 19 a las 20:00 en Bogotá: no hay más salidas el sábado ni el domingo, la siguiente es el lunes
  const sabado = proximasSalidas(horarios, { ahora: new Date("2026-12-20T01:00:00Z") });
  assert.equal(sabado[0].hora, "06:10");
  assert.equal(sabado[0].dia, "lunes");
});

// ---------- HU-01 y HU-02: buscar rutas ----------
test("HU-01: buscar por zona devuelve las rutas que van de Soacha al campus, ordenadas por salida", async () => {
  const { estado, datos } = await buscar(cliente(), "Soacha", "Campus Principal", "Mañana");
  assert.equal(estado, 200);
  assert.deepEqual(datos.resultados.map((r) => r.codigo).sort(), ["R1", "R7", "R9"]);
  const ordenes = datos.resultados.map((r) => r.proxima.orden);
  assert.deepEqual(ordenes, [...ordenes].sort((a, b) => a - b));
});

test("HU-01: una zona sin rutas devuelve una lista vacía", async () => {
  const { estado, datos } = await buscar(cliente(), "Usme", "Campus Principal", "Mañana");
  assert.equal(estado, 200);
  assert.equal(datos.resultados.length, 0);
});

test("HU-02: la franja Noche solo trae rutas con salidas en la noche", async () => {
  const { datos } = await buscar(cliente(), "Campus Principal", "Soacha", "Noche");
  assert.ok(datos.resultados.length > 0);
  for (const r of datos.resultados) assert.ok(r.proxima.hora >= "18:00", `${r.codigo} sale a las ${r.proxima.hora}`);
});

test("la búsqueda rechaza origen y destino iguales", async () => {
  const { estado } = await buscar(cliente(), "Soacha", "Soacha", "Mañana");
  assert.equal(estado, 400);
});

// ---------- HU-05: detalle ----------
test("HU-05: el detalle trae paradas en orden con hora estimada y los horarios", async () => {
  const { estado, datos } = await cliente()("GET", "/api/rutas/1");
  assert.equal(estado, 200);
  assert.equal(datos.ruta.codigo, "R1");
  assert.deepEqual(datos.ruta.paradas.map((p) => p.orden), [1, 2, 3, 4, 5]);
  assert.ok(datos.ruta.paradas.every((p) => p.hora));
  assert.ok(datos.ruta.horarios.length >= 1);
});

// ---------- HU-03: registro e inicio de sesión ----------
test("HU-03: el registro rechaza correos que no son institucionales", async () => {
  const { estado, datos } = await cliente()("POST", "/api/auth/registro",
    { nombre: "Ana Torres", correo: "ana@gmail.com", rol: "estudiante", clave: "Clave2026", autoriza: true });
  assert.equal(estado, 400);
  assert.equal(datos.campo, "correo");
});

test("HU-03: un registro válido abre sesión y no permite repetir el correo", async () => {
  const c = cliente();
  const cuerpo = { nombre: "Ana Torres", correo: "ana@universidad.edu.co", rol: "estudiante", clave: "Clave2026", autoriza: true };
  assert.equal((await c("POST", "/api/auth/registro", cuerpo)).estado, 201);
  assert.equal((await c("GET", "/api/auth/yo")).datos.usuario.correo, "ana@universidad.edu.co");
  assert.equal((await cliente()("POST", "/api/auth/registro", cuerpo)).estado, 409);
});

test("HU-03: el inicio de sesión rechaza una contraseña incorrecta", async () => {
  const { estado } = await cliente()("POST", "/api/auth/login", { correo: "yeisson@universidad.edu.co", clave: "otra" });
  assert.equal(estado, 401);
});

// ---------- HU-04: favoritos ----------
test("HU-04: sin sesión no se puede guardar una ruta", async () => {
  assert.equal((await cliente()("POST", "/api/favoritos/1")).estado, 401);
});

test("HU-04: con sesión se guarda y se quita una ruta de favoritos", async () => {
  const c = cliente();
  await c("POST", "/api/auth/login", { correo: "yeisson@universidad.edu.co", clave: "Movi2026" });
  assert.equal((await c("POST", "/api/favoritos/1")).estado, 201);
  let { datos } = await c("GET", "/api/favoritos");
  assert.deepEqual(datos.rutas.map((r) => r.codigo), ["R1"]);
  assert.equal((await c("GET", "/api/rutas/1")).datos.ruta.favorito, true);
  await c("DELETE", "/api/favoritos/1");
  ({ datos } = await c("GET", "/api/favoritos"));
  assert.equal(datos.rutas.length, 0);
});

// ---------- HU-06: administración ----------
test("HU-06: un estudiante no puede entrar a la administración", async () => {
  const c = cliente();
  await c("POST", "/api/auth/login", { correo: "yeisson@universidad.edu.co", clave: "Movi2026" });
  assert.equal((await c("GET", "/api/admin/resumen")).estado, 403);
});

test("HU-06: al desactivar una ruta deja de aparecer en las búsquedas", async () => {
  const adm = cliente();
  await adm("POST", "/api/auth/login", { correo: "admin@universidad.edu.co", clave: "Admin2026" });
  const r7 = (await adm("GET", "/api/admin/rutas?q=R7")).datos.rutas[0];
  assert.equal((await adm("PATCH", `/api/admin/rutas/${r7.id}/estado`, { activa: false })).estado, 200);
  const { datos } = await buscar(cliente(), "Soacha", "Campus Principal", "Mañana");
  assert.ok(!datos.resultados.some((r) => r.codigo === "R7"));
  await adm("PATCH", `/api/admin/rutas/${r7.id}/estado`, { activa: true });
});

test("HU-06: crear una ruta la hace visible en las búsquedas", async () => {
  const adm = cliente();
  await adm("POST", "/api/auth/login", { correo: "admin@universidad.edu.co", clave: "Admin2026" });
  const nueva = {
    codigo: "R10", nombre: "Usme – Campus Principal", origen: "Usme", destino: "Campus Principal", duracion_min: 65,
    paradas: [{ nombre: "Portal Usme", minuto: 0 }, { nombre: "Campus Principal", minuto: 65 }],
    horarios: [{ dias: "LV", hora: "06:20" }],
  };
  assert.equal((await adm("POST", "/api/admin/rutas", nueva)).estado, 201);
  const { datos } = await buscar(cliente(), "Usme", "Campus Principal", "Mañana");
  assert.deepEqual(datos.resultados.map((r) => r.codigo), ["R10"]);
  assert.equal((await adm("POST", "/api/admin/rutas", nueva)).datos.campo, "codigo", "el código no se puede repetir");
});

test("HU-06: el formulario rechaza horas inválidas y paradas fuera de orden", async () => {
  const adm = cliente();
  await adm("POST", "/api/auth/login", { correo: "admin@universidad.edu.co", clave: "Admin2026" });
  const base = { codigo: "R11", nombre: "Prueba", origen: "Bosa", destino: "Sede Norte", duracion_min: 60,
    paradas: [{ nombre: "A", minuto: 0 }, { nombre: "B", minuto: 60 }] };
  let r = await adm("POST", "/api/admin/rutas", { ...base, horarios: [{ dias: "LV", hora: "25:00" }] });
  assert.equal(r.datos.campo, "horarios");
  r = await adm("POST", "/api/admin/rutas", { ...base, horarios: [{ dias: "LV", hora: "07:00" }],
    paradas: [{ nombre: "A", minuto: 30 }, { nombre: "B", minuto: 10 }] });
  assert.equal(r.datos.campo, "paradas");
});
