// Gestión de rutas (P8): HU-06. Lista, búsqueda y activar o desactivar.
(async () => {
  const usuario = await MC.cargarUsuario();
  if (usuario?.rol !== "admin") { location.href = "login.html"; return; }
  MC.pintarNavegacion("rutas", { admin: true });
  const filas = document.getElementById("filas");
  const buscar = document.getElementById("buscar-ruta");
  const conteo = document.getElementById("conteo");

  async function cargar() {
    try {
      const { rutas } = await MC.api(`/api/admin/rutas?q=${encodeURIComponent(buscar.value)}`);
      const activas = rutas.filter((r) => r.activa).length;
      conteo.textContent = buscar.value ? `${rutas.length} resultados para «${buscar.value}»` : `${rutas.length} rutas registradas, ${activas} activas`;
      filas.innerHTML = rutas.length ? rutas.map((r) => `<tr>
        <td><strong>${MC.esc(r.codigo)}</strong> ${MC.esc(r.nombre)}${r.nocturna ? ` <span class="insignia insignia-nocturna">${MC.icono("moon", 12)} Nocturna</span>` : ""}</td>
        <td>${MC.esc(r.origen)}</td><td>${MC.esc(r.destino)}</td><td class="num">${r.salidas_lv}</td>
        <td>${r.activa ? '<span class="insignia insignia-activa">Activa</span>' : '<span class="insignia insignia-inactiva">Inactiva</span>'}</td>
        <td><div class="acciones-fila"><a class="boton boton-texto" href="admin-ruta.html?id=${r.id}">${MC.icono("edit", 16)}Editar</a>
          <button class="boton ${r.activa ? "boton-peligro" : "boton-secundario"}" type="button" data-estado="${r.id}" data-activa="${r.activa}" data-codigo="${MC.esc(r.codigo)}">${r.activa ? "Desactivar" : "Activar"}</button></div></td>
      </tr>`).join("") : `<tr><td colspan="6" class="vacio-celda">No hay rutas que coincidan con «${MC.esc(buscar.value)}».</td></tr>`;
    } catch (e) {
      filas.innerHTML = `<tr><td colspan="6" class="vacio-celda">${MC.esc(e.message)}</td></tr>`;
    }
  }

  let espera;
  buscar.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(cargar, 250); });

  filas.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-estado]");
    if (!b) return;
    const activar = b.dataset.activa !== "true";
    b.disabled = true;
    try {
      await MC.api(`/api/admin/rutas/${b.dataset.estado}/estado`, { method: "PATCH", body: { activa: activar } });
      MC.aviso(`${b.dataset.codigo} ${activar ? "activada: ya aparece en las búsquedas." : "desactivada: ya no aparece en las búsquedas."}`, "exito");
      await cargar();
    } catch (e) { MC.aviso(e.message, "error"); b.disabled = false; }
  });

  cargar();
})();
