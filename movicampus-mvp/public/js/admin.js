// Panel del administrador (P7): indicadores y reportes con datos reales de uso.
(async () => {
  const usuario = await MC.cargarUsuario();
  if (usuario?.rol !== "admin") { location.href = "login.html"; return; }
  MC.pintarNavegacion("panel", { admin: true });
  const cont = document.getElementById("contenido");

  let d;
  try { d = await MC.api("/api/admin/resumen"); } catch (e) { MC.errorEnPagina(cont, e.message); return; }

  const max = Math.max(1, ...d.mas_consultadas.map((r) => r.consultas));
  const consultadas = d.mas_consultadas.length
    ? d.mas_consultadas.map((r) => `<tr><td><a href="admin-ruta.html?id=${r.id}">${MC.esc(r.codigo)} ${MC.esc(r.nombre)}</a></td><td class="num">${r.consultas}</td>
        <td style="width:40%"><div class="barra" role="img" aria-label="${Math.round((r.consultas / max) * 100)} % de la ruta más consultada"><span style="width:${(r.consultas / max) * 100}%"></span></div></td></tr>`).join("")
    : `<tr><td colspan="3" class="vacio-celda">Aún no hay consultas de rutas esta semana.</td></tr>`;

  const pendientes = [
    ...d.sin_resultado.map((b) => `<div class="aviso aviso-advertencia">${MC.icono("alert")}<p><strong>Búsqueda sin rutas: ${MC.esc(b.origen)} → ${MC.esc(b.destino)}</strong>
      ${b.veces} ${b.veces === 1 ? "persona buscó" : "personas buscaron"} este trayecto y no encontraron rutas. Considera crear una.</p></div>`),
    ...d.inactivas.map((r) => `<div class="aviso aviso-info">${MC.icono("info")}<p><strong>${MC.esc(r.codigo)} ${MC.esc(r.nombre)}</strong>
      Está inactiva y no aparece en las búsquedas. <a href="admin-ruta.html?id=${r.id}">Revisar ruta</a></p></div>`),
  ];

  cont.innerHTML = `<div class="pila">
    <div class="indicadores">
      <div class="indicador"><div class="valor">${d.rutas_activas}</div><div class="nombre-ind">Rutas activas</div></div>
      <div class="indicador"><div class="valor">${d.horarios}</div><div class="nombre-ind">Horarios cargados</div></div>
      <div class="indicador"><div class="valor">${d.busquedas_semana.toLocaleString("es-CO")}</div><div class="nombre-ind">Búsquedas de la semana</div></div>
      <div class="indicador"><div class="valor">${d.usuarios}</div><div class="nombre-ind">Usuarios registrados</div></div>
    </div>
    <div class="rejilla-2">
      <section aria-labelledby="titulo-consultadas">
        <h2 id="titulo-consultadas">Rutas más consultadas</h2>
        <div class="tabla-envoltura"><table class="tabla">
          <thead><tr><th scope="col">Ruta</th><th scope="col">Consultas</th><th scope="col"><span class="sr-only">Comparación</span></th></tr></thead>
          <tbody>${consultadas}</tbody></table></div>
      </section>
      <section class="pila" aria-labelledby="titulo-pendientes">
        <h2 id="titulo-pendientes" style="margin-bottom:0">Pendientes</h2>
        ${pendientes.join("") || `<p class="vacio-pequeno superficie">No hay pendientes. Todas las búsquedas encontraron rutas.</p>`}
        <a class="boton boton-secundario" href="admin-rutas.html">Ir a rutas y horarios</a>
      </section>
    </div></div>`;
})();
