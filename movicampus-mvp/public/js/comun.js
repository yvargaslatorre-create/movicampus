// Funciones compartidas por todas las páginas de MoviCampus.
const MC = (() => {
  const P = {
    home: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M10 20v-6h4v6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    alert: '<path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    x: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    logout: '<path d="M15 4h4v16h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const icono = (n, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
  const LOGO = '<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#FFFFFF"/><path d="M9 23c0-7 14-4 14-13" fill="none" stroke="#1E5AA8" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="23" r="3.5" fill="#163F75"/><circle cx="23" cy="10" r="3.5" fill="#15805A"/></svg>';

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const params = () => new URLSearchParams(location.search);

  async function api(url, opciones = {}) {
    const init = { credentials: "same-origin", headers: {}, ...opciones };
    if (init.body && typeof init.body !== "string") {
      init.body = JSON.stringify(init.body);
      init.headers["Content-Type"] = "application/json";
    }
    let res;
    try { res = await fetch(url, init); } catch {
      throw Object.assign(new Error("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo."), { estado: 0 });
    }
    const datos = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(datos.error || "Ocurrió un error inesperado."), { estado: res.status, campo: datos.campo });
    return datos;
  }

  let usuario = null;
  async function cargarUsuario() {
    try { usuario = (await api("/api/auth/yo")).usuario; } catch { usuario = null; }
    document.body.classList.toggle("invitado", !usuario);
    return usuario;
  }
  const iniciales = (n) => n.split(/\s+/).filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || n.trim().charAt(0).toUpperCase();

  async function salir() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    location.href = "login.html";
  }

  // Encabezado y navegación inferior según el tipo de usuario.
  function pintarNavegacion(activo, { admin = false } = {}) {
    const cur = (k) => (k === activo ? ' aria-current="page"' : "");
    const enlaces = admin
      ? [["admin.html", "Panel", "panel", "grid"], ["admin-rutas.html", "Rutas y horarios", "rutas", "route"]]
      : [["index.html", "Inicio", "inicio", "home"], ["favoritos.html", "Favoritos", "favoritos", "star"]];
    const cuenta = usuario
      ? `<div class="cuenta"><span class="nombre">${esc(usuario.nombre)}</span><span class="avatar" aria-hidden="true">${esc(iniciales(usuario.nombre))}</span>
         <button class="boton boton-salir" type="button" data-salir>Salir</button></div>`
      : `<a class="boton boton-secundario" href="login.html">Iniciar sesión</a>`;
    const marca = admin ? `${LOGO}MoviCampus <span class="etiqueta-rol">Administración</span>` : `${LOGO}MoviCampus`;
    document.getElementById("encabezado").innerHTML = `<header class="encabezado"><div class="contenedor">
      <a class="marca" href="${admin ? "admin.html" : "index.html"}">${marca}</a>
      <nav class="nav" aria-label="Principal">${enlaces.map(([h, t, k]) => `<a href="${h}"${cur(k)}>${t}</a>`).join("")}</nav>
      ${cuenta}</div></header>`;
    const tercero = usuario ? `<button type="button" data-salir>${icono("logout", 22)}Salir</button>` : `<a href="login.html"${cur("cuenta")}>${icono("user", 22)}Ingresar</a>`;
    const inf = document.createElement("nav");
    inf.className = "nav-inferior";
    inf.setAttribute("aria-label", "Principal en celular");
    inf.innerHTML = enlaces.map(([h, t, k, i]) => `<a href="${h}"${cur(k)}>${icono(i, 22)}${t.split(" ")[0]}</a>`).join("") + tercero;
    document.body.appendChild(inf);
    document.querySelectorAll("[data-salir]").forEach((b) => b.addEventListener("click", salir));
  }

  // Tarjeta de ruta: la hora de la próxima salida es el dato principal.
  function tarjetaRuta(r, { quitar = false } = {}) {
    const legible = r.proxima ? r.proxima.legible : "—";
    const corte = legible.indexOf(" ");
    const hhmm = corte > 0 ? legible.slice(0, corte) : legible;
    const periodo = corte > 0 ? legible.slice(corte + 1) : "";
    const dia = r.proxima && r.proxima.dia !== "hoy" ? `<span class="dia">${esc(r.proxima.dia)}</span>` : "";
    const ins = [
      r.nocturna ? `<span class="insignia insignia-nocturna">${icono("moon", 12)} Nocturna</span>` : "",
      r.aviso ? `<span class="insignia insignia-cambio">Cambio de horario</span>` : "",
      r.activa ? `<span class="insignia insignia-activa">Activa</span>` : `<span class="insignia insignia-inactiva">Inactiva</span>`,
    ].join("");
    const accion = quitar
      ? `<button class="boton boton-texto boton-icono" type="button" data-quitar="${r.id}" aria-label="Quitar ${esc(r.codigo)} de favoritos">${icono("trash")}</button>`
      : `<button class="boton boton-texto boton-icono boton-favorito" type="button" data-favorito="${r.id}" aria-pressed="${r.favorito}" aria-label="${r.favorito ? "Quitar" : "Guardar"} ${esc(r.codigo)} ${r.favorito ? "de" : "en"} favoritos">${icono("star", 22)}</button>`;
    return `<li class="ruta${r.nocturna ? " nocturna" : ""}" data-ruta="${r.id}">
      <div class="ruta-hora"><span class="leyenda">Próxima</span><span class="hora">${esc(hhmm)}</span><span class="periodo">${esc(periodo)}</span>${dia}</div>
      <div class="ruta-cuerpo">
        <h3><a href="detalle.html?id=${r.id}">${esc(r.codigo)} ${esc(r.nombre)}</a></h3>
        <p class="trayecto">${esc(r.desde)} ${icono("arrow", 14)} ${esc(r.hasta)} · ${r.duracion_min} min</p>
        <div class="insignias">${ins}</div>
      </div>
      <div class="acciones">${accion}</div></li>`;
  }

  // Botón de favorito: guarda o quita en el servidor. Sin sesión muestra el aviso junto al botón.
  function activarFavoritos(contenedor) {
    contenedor.addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-favorito]");
      if (!b) return;
      const id = b.dataset.favorito;
      if (!usuario) { mostrarAvisoSesion(b); return; }
      const guardada = b.getAttribute("aria-pressed") === "true";
      b.disabled = true;
      try {
        await api(`/api/favoritos/${id}`, { method: guardada ? "DELETE" : "POST" });
        document.querySelectorAll(`[data-favorito="${id}"]`).forEach((x) => {
          x.setAttribute("aria-pressed", String(!guardada));
          const t = x.querySelector("[data-texto]");
          if (t) t.textContent = guardada ? "Guardar en favoritos" : "Guardada en favoritos";
        });
        aviso(guardada ? "Ruta quitada de favoritos." : "Ruta guardada en favoritos.", "exito");
      } catch (e) { aviso(e.message, "error"); } finally { b.disabled = false; }
    });
  }

  function mostrarAvisoSesion(boton) {
    document.querySelectorAll(".aviso-sesion").forEach((a) => a.remove());
    const a = document.createElement("div");
    a.className = "aviso aviso-info aviso-sesion";
    a.setAttribute("role", "alert");
    a.innerHTML = `${icono("info")}<div><p><strong>Inicia sesión para guardar esta ruta</strong>Así la tendrás a mano la próxima vez.</p>
      <a class="boton boton-primario" href="login.html?volver=${encodeURIComponent(location.pathname.slice(1) + location.search)}">Iniciar sesión</a></div>`;
    const ancla = boton.closest("li.ruta") || boton.closest("[data-ancla-aviso]") || boton.parentElement;
    ancla.insertAdjacentElement("afterend", a);
  }

  // Mensaje breve de confirmación, anunciado por lectores de pantalla.
  function aviso(texto, tipo = "info") {
    let caja = document.getElementById("notificacion");
    if (!caja) {
      caja = document.createElement("div");
      caja.id = "notificacion";
      caja.setAttribute("role", "status");
      document.body.appendChild(caja);
    }
    caja.className = `notificacion notificacion-${tipo}`;
    caja.innerHTML = `${icono(tipo === "error" ? "x" : "check")}<span>${esc(texto)}</span>`;
    caja.hidden = false;
    clearTimeout(caja._t);
    caja._t = setTimeout(() => { caja.hidden = true; }, 3200);
  }

  function errorEnPagina(cont, mensaje) {
    cont.innerHTML = `<div class="aviso aviso-error" role="alert">${icono("x")}<p><strong>No pudimos cargar la información</strong>${esc(mensaje)}</p></div>`;
  }

  // "Volver" regresa a la página anterior del sitio; si se entró directo, va al inicio.
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-volver]");
    if (a && document.referrer.startsWith(location.origin)) { ev.preventDefault(); history.back(); }
  });

  return { icono, esc, params, api, cargarUsuario, usuario: () => usuario, pintarNavegacion, tarjetaRuta, activarFavoritos, mostrarAvisoSesion, aviso, errorEnPagina };
})();
