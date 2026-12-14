// API REST de MoviCampus y servidor de las páginas.
const path = require("node:path");
const express = require("express");
const cookieParser = require("cookie-parser");
const { verificarClave, hashClave, nuevoToken } = require("./seguridad");
const { FRANJAS, proximasSalidas, horaLegible, deMinutos, aMinutos } = require("./horarios");

const DOMINIO = "@universidad.edu.co";
const DURACION_SESION_DIAS = 7;
const ROLES_REGISTRO = ["estudiante", "docente", "administrativo"];
const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

function crearApp(db) {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "same-origin");
    next();
  });

  // ---------- Utilidades ----------
  const q = (sql) => db.prepare(sql);
  const error = (res, estado, mensaje, campo) => res.status(estado).json({ error: mensaje, ...(campo ? { campo } : {}) });

  function horariosDe(rutaId) {
    return q("SELECT dias, hora FROM horarios WHERE ruta_id = ? ORDER BY dias, hora").all(rutaId);
  }

  function resumenRuta(r, { franja = "Ahora", usuario } = {}) {
    const salidas = proximasSalidas(horariosDe(r.id), { franja, cantidad: 3 });
    const proxima = salidas[0] || null;
    const favorito = usuario
      ? !!q("SELECT 1 FROM favoritos WHERE usuario_id = ? AND ruta_id = ?").get(usuario.id, r.id)
      : false;
    const paradas = q("SELECT nombre FROM paradas WHERE ruta_id = ? ORDER BY orden").all(r.id);
    return {
      id: r.id, codigo: r.codigo, nombre: r.nombre, origen: r.origen, destino: r.destino,
      desde: paradas[0]?.nombre || r.origen, hasta: paradas.at(-1)?.nombre || r.destino,
      duracion_min: r.duracion_min, nocturna: !!r.nocturna, activa: !!r.activa, aviso: r.aviso,
      proxima, siguientes: salidas.slice(1), favorito,
    };
  }

  // ---------- Sesión ----------
  function usuarioActual(req) {
    const token = req.cookies?.sesion;
    if (!token) return null;
    const fila = q(`SELECT u.id, u.nombre, u.correo, u.rol FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
                    WHERE s.token = ? AND s.expira_en > datetime('now')`).get(token);
    return fila || null;
  }
  app.use((req, _res, next) => { req.usuario = usuarioActual(req); next(); });

  const requiereSesion = (req, res, next) => (req.usuario ? next() : error(res, 401, "Inicia sesión para continuar."));
  const requiereAdmin = (req, res, next) => {
    if (!req.usuario) return error(res, 401, "Inicia sesión para continuar.");
    if (req.usuario.rol !== "admin") return error(res, 403, "Esta sección es solo para administradores.");
    next();
  };

  function abrirSesion(res, usuarioId) {
    const token = nuevoToken();
    q(`INSERT INTO sesiones (token, usuario_id, expira_en) VALUES (?, ?, datetime('now', '+${DURACION_SESION_DIAS} days'))`).run(token, usuarioId);
    res.cookie("sesion", token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
      maxAge: DURACION_SESION_DIAS * 86400000, path: "/",
    });
  }

  // ---------- Autenticación (HU-03) ----------
  app.post("/api/auth/registro", (req, res) => {
    const nombre = String(req.body?.nombre || "").trim();
    const correo = String(req.body?.correo || "").trim().toLowerCase();
    const rol = String(req.body?.rol || "").trim();
    const clave = String(req.body?.clave || "");
    if (nombre.length < 3) return error(res, 400, "Escribe tu nombre completo.", "nombre");
    if (!/^[^\s@]+@universidad\.edu\.co$/.test(correo)) return error(res, 400, `Usa un correo que termine en ${DOMINIO}.`, "correo");
    if (!ROLES_REGISTRO.includes(rol)) return error(res, 400, "Elige si eres estudiante, docente o personal administrativo.", "rol");
    if (clave.length < 8 || !/\d/.test(clave)) return error(res, 400, "La contraseña necesita mínimo 8 caracteres y al menos un número.", "clave");
    if (req.body?.autoriza !== true) return error(res, 400, "Debes autorizar el tratamiento de tus datos para crear la cuenta.", "autoriza");
    if (q("SELECT 1 FROM usuarios WHERE correo = ?").get(correo)) return error(res, 409, "Ya existe una cuenta con ese correo. Inicia sesión.", "correo");
    const { lastInsertRowid } = q("INSERT INTO usuarios (nombre, correo, rol, clave_hash) VALUES (?, ?, ?, ?)").run(nombre, correo, rol, hashClave(clave));
    abrirSesion(res, lastInsertRowid);
    res.status(201).json({ usuario: { id: Number(lastInsertRowid), nombre, correo, rol } });
  });

  app.post("/api/auth/login", (req, res) => {
    const correo = String(req.body?.correo || "").trim().toLowerCase();
    const clave = String(req.body?.clave || "");
    const u = q("SELECT * FROM usuarios WHERE correo = ?").get(correo);
    if (!u || !verificarClave(clave, u.clave_hash)) return error(res, 401, "El correo o la contraseña no coinciden.");
    q("DELETE FROM sesiones WHERE expira_en <= datetime('now')").run();
    abrirSesion(res, u.id);
    res.json({ usuario: { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol } });
  });

  app.post("/api/auth/logout", (req, res) => {
    if (req.cookies?.sesion) q("DELETE FROM sesiones WHERE token = ?").run(req.cookies.sesion);
    res.clearCookie("sesion", { path: "/" });
    res.json({ ok: true });
  });

  app.get("/api/auth/yo", (req, res) => res.json({ usuario: req.usuario }));

  // ---------- Consulta de rutas (HU-01, HU-02, HU-05) ----------
  app.get("/api/zonas", (_req, res) => {
    res.json({ zonas: q("SELECT nombre, tipo FROM zonas ORDER BY tipo DESC, nombre").all() });
  });

  app.get("/api/rutas/buscar", (req, res) => {
    const origen = String(req.query.origen || "");
    const destino = String(req.query.destino || "");
    const franja = String(req.query.franja || "Ahora");
    if (!origen || !destino) return error(res, 400, "Elige desde dónde y hacia dónde vas.");
    if (origen === destino) return error(res, 400, "El origen y el destino deben ser distintos.");
    if (!(franja in FRANJAS)) return error(res, 400, "Hora de salida no válida.");
    const rutas = q("SELECT * FROM rutas WHERE origen = ? AND destino = ? AND activa = 1").all(origen, destino);
    const resultados = rutas
      .map((r) => resumenRuta(r, { franja, usuario: req.usuario }))
      .filter((r) => r.proxima)
      .sort((a, b) => a.proxima.orden - b.proxima.orden);
    q("INSERT INTO busquedas (origen, destino, franja, resultados) VALUES (?, ?, ?, ?)").run(origen, destino, franja, resultados.length);
    res.json({ origen, destino, franja, resultados });
  });

  app.get("/api/rutas/nocturnas", (req, res) => {
    const rutas = q("SELECT * FROM rutas WHERE nocturna = 1 AND activa = 1 ORDER BY codigo").all();
    const lista = rutas.map((r) => resumenRuta(r, { usuario: req.usuario })).filter((r) => r.proxima)
      .sort((a, b) => a.proxima.orden - b.proxima.orden);
    res.json({ rutas: lista });
  });

  app.get("/api/avisos", (_req, res) => {
    res.json({ avisos: q("SELECT id, codigo, nombre, aviso FROM rutas WHERE activa = 1 AND aviso <> '' ORDER BY codigo").all() });
  });

  app.get("/api/rutas/:id", (req, res) => {
    const r = q("SELECT * FROM rutas WHERE id = ?").get(Number(req.params.id));
    if (!r || (!r.activa && req.usuario?.rol !== "admin")) return error(res, 404, "Esta ruta no existe o ya no está disponible.");
    const resumen = resumenRuta(r, { usuario: req.usuario });
    const salidaBase = resumen.proxima ? aMinutos(resumen.proxima.hora) : null;
    const paradas = q("SELECT orden, nombre, minuto FROM paradas WHERE ruta_id = ? ORDER BY orden").all(r.id).map((p) => ({
      ...p, hora: salidaBase === null ? null : horaLegible(deMinutos(salidaBase + p.minuto)),
    }));
    const hs = horariosDe(r.id);
    const horarios = [
      { dias: "Lunes a viernes", salidas: hs.filter((h) => h.dias === "LV").map((h) => horaLegible(h.hora)) },
      { dias: "Sábados", salidas: hs.filter((h) => h.dias === "S").map((h) => horaLegible(h.hora)) },
    ].filter((g) => g.salidas.length);
    q("INSERT INTO consultas_ruta (ruta_id) VALUES (?)").run(r.id);
    res.json({ ruta: { ...resumen, observaciones: r.observaciones, paradas, horarios } });
  });

  // ---------- Favoritos (HU-04) ----------
  app.get("/api/favoritos", requiereSesion, (req, res) => {
    const rutas = q(`SELECT r.* FROM favoritos f JOIN rutas r ON r.id = f.ruta_id
                     WHERE f.usuario_id = ? ORDER BY f.creado_en DESC`).all(req.usuario.id);
    res.json({ rutas: rutas.map((r) => resumenRuta(r, { usuario: req.usuario })) });
  });

  app.post("/api/favoritos/:rutaId", requiereSesion, (req, res) => {
    const id = Number(req.params.rutaId);
    if (!q("SELECT 1 FROM rutas WHERE id = ? AND activa = 1").get(id)) return error(res, 404, "Esta ruta no existe o ya no está disponible.");
    q("INSERT OR IGNORE INTO favoritos (usuario_id, ruta_id) VALUES (?, ?)").run(req.usuario.id, id);
    res.status(201).json({ favorito: true });
  });

  app.delete("/api/favoritos/:rutaId", requiereSesion, (req, res) => {
    q("DELETE FROM favoritos WHERE usuario_id = ? AND ruta_id = ?").run(req.usuario.id, Number(req.params.rutaId));
    res.json({ favorito: false });
  });

  // ---------- Administración (HU-06) ----------
  app.get("/api/admin/resumen", requiereAdmin, (_req, res) => {
    const uno = (sql) => q(sql).get().n;
    res.json({
      rutas_activas: uno("SELECT COUNT(*) n FROM rutas WHERE activa = 1"),
      rutas_inactivas: uno("SELECT COUNT(*) n FROM rutas WHERE activa = 0"),
      horarios: uno("SELECT COUNT(*) n FROM horarios h JOIN rutas r ON r.id = h.ruta_id WHERE r.activa = 1"),
      busquedas_semana: uno("SELECT COUNT(*) n FROM busquedas WHERE creado_en >= datetime('now', '-7 days')"),
      busquedas_sin_resultado: uno("SELECT COUNT(*) n FROM busquedas WHERE resultados = 0 AND creado_en >= datetime('now', '-7 days')"),
      usuarios: uno("SELECT COUNT(*) n FROM usuarios WHERE rol <> 'admin'"),
      mas_consultadas: q(`SELECT r.id, r.codigo, r.nombre, COUNT(*) AS consultas FROM consultas_ruta c JOIN rutas r ON r.id = c.ruta_id
                          WHERE c.creado_en >= datetime('now', '-7 days') GROUP BY r.id ORDER BY consultas DESC, r.codigo LIMIT 5`).all(),
      // Trayectos buscados sin resultado que todavía no tienen una ruta activa.
      sin_resultado: q(`SELECT b.origen, b.destino, COUNT(*) AS veces FROM busquedas b
                        WHERE b.resultados = 0 AND b.creado_en >= datetime('now', '-7 days')
                          AND NOT EXISTS (SELECT 1 FROM rutas r WHERE r.origen = b.origen AND r.destino = b.destino AND r.activa = 1)
                        GROUP BY b.origen, b.destino ORDER BY veces DESC LIMIT 5`).all(),
      inactivas: q("SELECT id, codigo, nombre FROM rutas WHERE activa = 0 ORDER BY codigo").all(),
    });
  });

  app.get("/api/admin/rutas", requiereAdmin, (req, res) => {
    const texto = `%${String(req.query.q || "").trim().toLowerCase()}%`;
    const rutas = q(`SELECT r.*, (SELECT COUNT(*) FROM horarios h WHERE h.ruta_id = r.id AND h.dias = 'LV') AS salidas_lv
                     FROM rutas r WHERE lower(r.codigo || ' ' || r.nombre || ' ' || r.origen || ' ' || r.destino) LIKE ?
                     ORDER BY r.activa DESC, r.codigo`).all(texto);
    res.json({ rutas: rutas.map((r) => ({ id: r.id, codigo: r.codigo, nombre: r.nombre, origen: r.origen, destino: r.destino,
      activa: !!r.activa, nocturna: !!r.nocturna, salidas_lv: r.salidas_lv, actualizado_en: r.actualizado_en })) });
  });

  app.get("/api/admin/rutas/:id", requiereAdmin, (req, res) => {
    const r = q("SELECT * FROM rutas WHERE id = ?").get(Number(req.params.id));
    if (!r) return error(res, 404, "Esta ruta no existe.");
    res.json({ ruta: {
      id: r.id, codigo: r.codigo, nombre: r.nombre, origen: r.origen, destino: r.destino, duracion_min: r.duracion_min,
      observaciones: r.observaciones, aviso: r.aviso, nocturna: !!r.nocturna, activa: !!r.activa,
      paradas: q("SELECT nombre, minuto FROM paradas WHERE ruta_id = ? ORDER BY orden").all(r.id),
      horarios: horariosDe(r.id),
    } });
  });

  function validarRuta(b, idActual) {
    const d = {
      codigo: String(b?.codigo || "").trim().toUpperCase(),
      nombre: String(b?.nombre || "").trim(),
      origen: String(b?.origen || ""),
      destino: String(b?.destino || ""),
      duracion_min: Number(b?.duracion_min),
      observaciones: String(b?.observaciones || "").trim().slice(0, 500),
      aviso: String(b?.aviso || "").trim().slice(0, 200),
      nocturna: b?.nocturna ? 1 : 0,
      activa: b?.activa === false ? 0 : 1,
      paradas: Array.isArray(b?.paradas) ? b.paradas : [],
      horarios: Array.isArray(b?.horarios) ? b.horarios : [],
    };
    if (!/^[A-Z0-9]{1,6}$/.test(d.codigo)) return { error: "El código debe tener de 1 a 6 letras o números, por ejemplo R10.", campo: "codigo" };
    const otra = q("SELECT id FROM rutas WHERE codigo = ?").get(d.codigo);
    if (otra && otra.id !== idActual) return { error: `Ya existe una ruta con el código ${d.codigo}.`, campo: "codigo" };
    if (d.nombre.length < 3) return { error: "Escribe el nombre de la ruta.", campo: "nombre" };
    const zonas = q("SELECT nombre FROM zonas").all().map((z) => z.nombre);
    if (!zonas.includes(d.origen)) return { error: "Elige el origen.", campo: "origen" };
    if (!zonas.includes(d.destino)) return { error: "Elige el destino.", campo: "destino" };
    if (d.origen === d.destino) return { error: "El origen y el destino deben ser distintos.", campo: "destino" };
    if (!Number.isInteger(d.duracion_min) || d.duracion_min < 5 || d.duracion_min > 300) return { error: "La duración debe estar entre 5 y 300 minutos.", campo: "duracion_min" };
    d.paradas = d.paradas.map((p) => ({ nombre: String(p?.nombre || "").trim(), minuto: Number(p?.minuto) }));
    if (d.paradas.length < 2) return { error: "La ruta necesita al menos dos paradas: la salida y la llegada.", campo: "paradas" };
    for (const [i, p] of d.paradas.entries()) {
      if (!p.nombre) return { error: `Escribe el nombre de la parada ${i + 1}.`, campo: "paradas" };
      if (!Number.isInteger(p.minuto) || p.minuto < 0 || p.minuto > d.duracion_min) return { error: `El minuto de la parada ${i + 1} debe estar entre 0 y ${d.duracion_min}.`, campo: "paradas" };
      if (i > 0 && p.minuto < d.paradas[i - 1].minuto) return { error: "Las paradas deben estar en orden de llegada.", campo: "paradas" };
    }
    d.horarios = d.horarios.map((h) => ({ dias: h?.dias === "S" ? "S" : "LV", hora: String(h?.hora || "").trim() }));
    if (!d.horarios.length) return { error: "Agrega al menos un horario de salida.", campo: "horarios" };
    for (const h of d.horarios) {
      if (!h.hora) return { error: "Escribe la hora de cada salida o quita la fila vacía.", campo: "horarios" };
      if (!HORA_VALIDA.test(h.hora)) return { error: `«${h.hora}» no es una hora válida. Usa el formato de 24 horas, por ejemplo 06:40.`, campo: "horarios" };
    }
    const vistas = new Set();
    d.horarios = d.horarios.filter((h) => { const k = h.dias + h.hora; if (vistas.has(k)) return false; vistas.add(k); return true; });
    return { datos: d };
  }

  function escribirDetalle(id, d) {
    q("DELETE FROM paradas WHERE ruta_id = ?").run(id);
    q("DELETE FROM horarios WHERE ruta_id = ?").run(id);
    const insP = q("INSERT INTO paradas (ruta_id, orden, nombre, minuto) VALUES (?, ?, ?, ?)");
    d.paradas.forEach((p, i) => insP.run(id, i + 1, p.nombre, p.minuto));
    const insH = q("INSERT INTO horarios (ruta_id, dias, hora) VALUES (?, ?, ?)");
    for (const h of d.horarios) insH.run(id, h.dias, h.hora);
  }

  function enTransaccion(fn) {
    db.exec("BEGIN");
    try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
  }

  app.post("/api/admin/rutas", requiereAdmin, (req, res) => {
    const v = validarRuta(req.body, null);
    if (v.error) return error(res, 400, v.error, v.campo);
    const d = v.datos;
    const id = enTransaccion(() => {
      const { lastInsertRowid } = q(`INSERT INTO rutas (codigo, nombre, origen, destino, duracion_min, observaciones, aviso, nocturna, activa)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.codigo, d.nombre, d.origen, d.destino, d.duracion_min, d.observaciones, d.aviso, d.nocturna, d.activa);
      escribirDetalle(lastInsertRowid, d);
      return Number(lastInsertRowid);
    });
    res.status(201).json({ id });
  });

  app.put("/api/admin/rutas/:id", requiereAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!q("SELECT 1 FROM rutas WHERE id = ?").get(id)) return error(res, 404, "Esta ruta no existe.");
    const v = validarRuta(req.body, id);
    if (v.error) return error(res, 400, v.error, v.campo);
    const d = v.datos;
    enTransaccion(() => {
      q(`UPDATE rutas SET codigo = ?, nombre = ?, origen = ?, destino = ?, duracion_min = ?, observaciones = ?, aviso = ?,
         nocturna = ?, activa = ?, actualizado_en = datetime('now') WHERE id = ?`)
        .run(d.codigo, d.nombre, d.origen, d.destino, d.duracion_min, d.observaciones, d.aviso, d.nocturna, d.activa, id);
      escribirDetalle(id, d);
    });
    res.json({ id });
  });

  app.patch("/api/admin/rutas/:id/estado", requiereAdmin, (req, res) => {
    const id = Number(req.params.id);
    const activa = req.body?.activa ? 1 : 0;
    const { changes } = q("UPDATE rutas SET activa = ?, actualizado_en = datetime('now') WHERE id = ?").run(activa, id);
    if (!changes) return error(res, 404, "Esta ruta no existe.");
    res.json({ id, activa: !!activa });
  });

  // ---------- Páginas ----------
  app.use("/api", (_req, res) => error(res, 404, "Recurso no encontrado."));
  app.use(express.static(path.join(__dirname, "..", "public"), { extensions: ["html"] }));
  app.use((_req, res) => res.status(404).sendFile(path.join(__dirname, "..", "public", "404.html")));

  // Errores inesperados: respuesta genérica, detalle solo en el registro del servidor.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === "entity.parse.failed") return error(res, 400, "La solicitud no tiene un formato válido.");
    console.error(err);
    error(res, 500, "Ocurrió un error inesperado. Intenta de nuevo.");
  });

  return app;
}

module.exports = { crearApp };
