// Favoritos (P6): HU-04.
(async () => {
  const usuario = await MC.cargarUsuario();
  MC.pintarNavegacion("favoritos");
  const cont = document.getElementById("contenido");
  const vacio = `<div class="superficie vacio">${MC.icono("star", 48)}<h2>Todavía no tienes rutas favoritas</h2>
    <p class="secundario">Busca una ruta y toca la estrella para guardarla aquí.</p><a class="boton boton-primario" href="index.html">Buscar rutas</a></div>`;

  if (!usuario) {
    cont.innerHTML = `<div class="aviso aviso-info">${MC.icono("info")}<div><p><strong>Inicia sesión para ver tus favoritas</strong>Tus rutas guardadas quedan en tu cuenta.</p>
      <a class="boton boton-primario" href="login.html?volver=favoritos.html">Iniciar sesión</a></div></div>`;
    return;
  }
  try {
    const { rutas } = await MC.api("/api/favoritos");
    if (!rutas.length) { cont.innerHTML = vacio; return; }
    cont.innerHTML = `<ul class="lista-rutas" id="lista-favoritos">${rutas.map((r) => MC.tarjetaRuta(r, { quitar: true })).join("")}</ul>`;
  } catch (e) { MC.errorEnPagina(cont, e.message); return; }

  cont.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-quitar]");
    if (!b) return;
    b.disabled = true;
    try {
      await MC.api(`/api/favoritos/${b.dataset.quitar}`, { method: "DELETE" });
      b.closest("li").remove();
      MC.aviso("Ruta quitada de favoritos.", "exito");
      if (!cont.querySelector("li.ruta")) cont.innerHTML = vacio;
    } catch (e) { MC.aviso(e.message, "error"); b.disabled = false; }
  });
})();
