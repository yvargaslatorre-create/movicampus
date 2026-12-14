// Panel principal (P3): buscador, favoritas, avisos y regreso nocturno.
(async () => {
  const usuario = await MC.cargarUsuario();
  if (usuario?.rol === "admin") { location.href = "admin.html"; return; }
  MC.pintarNavegacion("inicio");
  if (usuario) document.getElementById("saludo").textContent = `Hola, ${usuario.nombre.split(" ")[0]}`;

  const form = document.getElementById("buscador");
  const origen = form.origen;
  const destino = form.destino;

  // Recuerda la última búsqueda en este navegador para no volver a elegirla.
  const leer = () => { try { return JSON.parse(localStorage.getItem("mc-ultima-busqueda") || "{}"); } catch { return {}; } };
  const ultima = leer();

  // Franja sugerida según la hora actual.
  const h = new Date().getHours();
  const sugerida = h < 12 ? "Mañana" : h < 18 ? "Tarde" : "Noche";
  const franja = ultima.franja || sugerida;
  (form.querySelector(`input[value="${franja}"]`) || form.querySelector('input[value="Ahora"]')).checked = true;

  try {
    const { zonas } = await MC.api("/api/zonas");
    const grupos = (sel) => `<optgroup label="Zonas">${zonas.filter((z) => z.tipo === "zona").map((z) => `<option${z.nombre === sel ? " selected" : ""}>${MC.esc(z.nombre)}</option>`).join("")}</optgroup>
      <optgroup label="Sedes">${zonas.filter((z) => z.tipo === "sede").map((z) => `<option${z.nombre === sel ? " selected" : ""}>${MC.esc(z.nombre)}</option>`).join("")}</optgroup>`;
    origen.innerHTML = grupos(ultima.origen || "Soacha");
    destino.innerHTML = grupos(ultima.destino || "Campus Principal");
  } catch (e) {
    MC.errorEnPagina(document.getElementById("mensaje-buscar"), e.message);
  }

  form.addEventListener("submit", (ev) => {
    const msg = document.getElementById("mensaje-buscar");
    if (origen.value === destino.value) {
      ev.preventDefault();
      msg.innerHTML = `<div class="aviso aviso-error" role="alert" style="margin-bottom:16px">${MC.icono("x")}<p>El origen y el destino deben ser distintos.</p></div>`;
      return;
    }
    try { localStorage.setItem("mc-ultima-busqueda", JSON.stringify({ origen: origen.value, destino: destino.value, franja: form.franja.value })); } catch { /* sin almacenamiento */ }
  });

  // Favoritas del usuario
  if (usuario) {
    const sec = document.getElementById("seccion-favoritos");
    const lista = document.getElementById("lista-favoritos");
    try {
      const { rutas } = await MC.api("/api/favoritos");
      sec.hidden = false;
      lista.innerHTML = rutas.length
        ? rutas.slice(0, 3).map((r) => MC.tarjetaRuta(r)).join("")
        : `<li class="superficie vacio-pequeno">Todavía no tienes rutas guardadas. Busca una ruta y toca la estrella para tenerla aquí.</li>`;
      MC.activarFavoritos(lista);
    } catch { sec.hidden = true; }
  }

  // Avisos de cambio de horario
  MC.api("/api/avisos").then(({ avisos }) => {
    document.getElementById("avisos").innerHTML = avisos.map((a) => `<div class="aviso aviso-advertencia" role="status">${MC.icono("alert")}
      <p><strong>${MC.esc(a.codigo)} ${MC.esc(a.nombre)}</strong>${MC.esc(a.aviso)} <a href="detalle.html?id=${a.id}">Ver ruta</a></p></div>`).join("");
  }).catch(() => {});

  // Regreso nocturno
  const cont = document.getElementById("nocturnas");
  MC.api("/api/rutas/nocturnas").then(({ rutas }) => {
    cont.innerHTML = rutas.length ? `<table class="tabla"><thead><tr><th scope="col">Ruta</th><th scope="col">Sale</th></tr></thead><tbody>
      ${rutas.map((r) => `<tr><td><a href="detalle.html?id=${r.id}">${MC.esc(r.codigo)} hacia ${MC.esc(r.destino)}</a></td>
        <td class="num">${MC.esc(r.proxima.legible)}${r.proxima.dia !== "hoy" ? ` <span class="secundario">(${MC.esc(r.proxima.dia)})</span>` : ""}</td></tr>`).join("")}
      </tbody></table>` : `<p class="vacio-pequeno">No hay rutas nocturnas activas.</p>`;
  }).catch((e) => MC.errorEnPagina(cont, e.message));
})();
