// Detalle de ruta (P5): HU-05 y HU-04.
(async () => {
  await MC.cargarUsuario();
  MC.pintarNavegacion("");
  const cont = document.getElementById("contenido");
  const volver = cont.querySelector(".volver").outerHTML;
  const id = Number(MC.params().get("id"));

  let r;
  try {
    ({ ruta: r } = await MC.api(`/api/rutas/${id}`));
  } catch (e) {
    cont.innerHTML = `${volver}<div class="superficie vacio">${MC.icono("route", 48)}<h1 class="t2">Ruta no disponible</h1>
      <p class="secundario">${MC.esc(e.message)}</p><a class="boton boton-primario" href="index.html">Buscar rutas</a></div>`;
    return;
  }
  document.title = `${r.codigo} ${r.nombre} · MoviCampus`;

  const ins = [
    r.nocturna ? `<span class="insignia insignia-nocturna">${MC.icono("moon", 12)} Nocturna</span>` : "",
    r.aviso ? `<span class="insignia insignia-cambio">Cambio de horario</span>` : "",
    r.activa ? `<span class="insignia insignia-activa">Activa</span>` : `<span class="insignia insignia-inactiva">Inactiva</span>`,
  ].join("");
  const proxima = r.proxima
    ? `<div><span class="etiqueta">Próxima salida${r.proxima.dia !== "hoy" ? ` · ${MC.esc(r.proxima.dia)}` : ""}</span><div class="hora-grande">${MC.esc(r.proxima.legible)}</div></div>
       ${r.siguientes.length ? `<p class="siguientes" style="margin:0">Siguientes: ${r.siguientes.map((s) => MC.esc(s.legible) + (s.dia !== r.proxima.dia ? ` (${MC.esc(s.dia)})` : "")).join(" · ")}</p>` : ""}`
    : `<div><span class="etiqueta">Próxima salida</span><div class="hora-grande" style="font-size:28px">Sin salidas programadas</div></div>`;
  const llegada = r.paradas.at(-1)?.hora;

  cont.innerHTML = `${volver}
    <div class="rejilla-2">
      <div class="pila">
        <div class="cabecera-ruta">
          <div>
            <div class="insignias" style="margin-bottom:8px">${ins}</div>
            <h1 style="margin:0">${MC.esc(r.codigo)} ${MC.esc(r.nombre)}</h1>
            <p class="trayecto" style="font-size:16px">${MC.esc(r.desde)} ${MC.icono("arrow", 16)} ${MC.esc(r.hasta)} · ${r.duracion_min} min aprox.</p>
          </div>
          ${r.aviso ? `<div class="aviso aviso-advertencia">${MC.icono("alert")}<p><strong>Cambio de horario</strong>${MC.esc(r.aviso)}</p></div>` : ""}
          <div class="proxima">${proxima}</div>
          <div data-ancla-aviso>
            <button class="boton boton-primario" type="button" data-favorito="${r.id}" aria-pressed="${r.favorito}">${MC.icono("star")}<span data-texto>${r.favorito ? "Guardada en favoritos" : "Guardar en favoritos"}</span></button>
          </div>
        </div>
        <section class="superficie" aria-labelledby="titulo-paradas">
          <h2 id="titulo-paradas">Paradas</h2>
          ${llegada ? `<p class="cuerpo-pequeno secundario">Horas estimadas para la salida de las ${MC.esc(r.proxima.legible)}, con llegada al destino a las <strong>${MC.esc(llegada)}</strong></p>` : ""}
          <ol class="paradas">${r.paradas.map((p) => `<li><span class="punto"></span><span class="nombre-parada">${MC.esc(p.nombre)}</span><span class="hora-parada">${p.hora ? MC.esc(p.hora) : `+${p.minuto} min`}</span></li>`).join("")}</ol>
        </section>
      </div>
      <aside class="pila">
        <section aria-labelledby="titulo-horarios">
          <h2 id="titulo-horarios">Horarios de salida</h2>
          <div class="tabla-envoltura"><table class="tabla">
            <thead><tr><th scope="col">Días</th><th scope="col">Salidas</th></tr></thead>
            <tbody>${r.horarios.map((g) => `<tr><td>${MC.esc(g.dias)}</td><td class="num">${g.salidas.map(MC.esc).join(" · ")}</td></tr>`).join("")}</tbody>
          </table></div>
          <p class="cuerpo-pequeno secundario" style="margin-top:8px">No hay servicio los domingos ni festivos.</p>
        </section>
        ${r.observaciones ? `<section class="superficie" aria-labelledby="titulo-obs"><h2 id="titulo-obs" class="t3" style="margin-bottom:8px">Observaciones</h2><p class="cuerpo-pequeno" style="margin:0">${MC.esc(r.observaciones)}</p></section>` : ""}
      </aside>
    </div>`;
  MC.activarFavoritos(cont);
})();
