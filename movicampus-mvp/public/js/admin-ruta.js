// Crear o editar una ruta con sus paradas y horarios (P9): HU-06.
(async () => {
  const usuario = await MC.cargarUsuario();
  if (usuario?.rol !== "admin") { location.href = "login.html"; return; }
  MC.pintarNavegacion("rutas", { admin: true });

  const form = document.getElementById("form-ruta");
  const mensaje = document.getElementById("mensaje");
  const listaParadas = document.getElementById("paradas");
  const listaHorarios = document.getElementById("horarios");
  const id = Number(MC.params().get("id")) || null;

  const filaParada = (p = { nombre: "", minuto: "" }) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="orden"></span>
      <input class="control" data-p="nombre" aria-label="Nombre de la parada" value="${MC.esc(p.nombre)}" placeholder="Nombre de la parada">
      <span class="campo-minuto"><input class="control" data-p="minuto" type="number" min="0" aria-label="Minuto desde la salida" value="${MC.esc(p.minuto)}"><span>min</span></span>
      <button class="boton boton-texto boton-icono" type="button" data-quitar-fila aria-label="Quitar parada">${MC.icono("trash")}</button>`;
    listaParadas.appendChild(li);
    numerar();
  };
  const filaHorario = (h = { dias: "LV", hora: "" }) => {
    const div = document.createElement("div");
    div.className = "fila-horario";
    div.innerHTML = `<select class="control" data-h="dias" aria-label="Días"><option value="LV"${h.dias === "LV" ? " selected" : ""}>Lunes a viernes</option><option value="S"${h.dias === "S" ? " selected" : ""}>Sábados</option></select>
      <input class="control" data-h="hora" type="time" aria-label="Hora de salida" value="${MC.esc(h.hora)}">
      <button class="boton boton-texto boton-icono" type="button" data-quitar-fila aria-label="Quitar horario">${MC.icono("trash")}</button>`;
    listaHorarios.appendChild(div);
  };
  const numerar = () => listaParadas.querySelectorAll(".orden").forEach((s, i) => { s.textContent = i + 1; });

  document.getElementById("agregar-parada").addEventListener("click", () => { filaParada(); listaParadas.lastElementChild.querySelector("input").focus(); });
  document.getElementById("agregar-horario").addEventListener("click", () => { filaHorario(); listaHorarios.lastElementChild.querySelector("input").focus(); });
  form.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-quitar-fila]");
    if (b) { b.parentElement.remove(); numerar(); }
  });

  try {
    const { zonas } = await MC.api("/api/zonas");
    const ops = zonas.map((z) => `<option>${MC.esc(z.nombre)}</option>`).join("");
    form.origen.innerHTML = ops;
    form.destino.innerHTML = ops;
    if (id) {
      const { ruta } = await MC.api(`/api/admin/rutas/${id}`);
      document.getElementById("titulo").textContent = `Editar ${ruta.codigo} ${ruta.nombre}`;
      document.title = `Editar ${ruta.codigo} · MoviCampus`;
      for (const k of ["codigo", "nombre", "origen", "destino", "duracion_min", "aviso", "observaciones"]) form[k].value = ruta[k];
      form.nocturna.checked = ruta.nocturna;
      form.activa.checked = ruta.activa;
      ruta.paradas.forEach(filaParada);
      ruta.horarios.forEach(filaHorario);
    } else {
      form.destino.value = "Campus Principal";
      filaParada(); filaParada();
      filaHorario();
    }
    form.hidden = false;
  } catch (e) {
    MC.errorEnPagina(mensaje, e.message);
    return;
  }

  function limpiar() {
    mensaje.innerHTML = "";
    form.querySelectorAll(".mensaje-error").forEach((e) => e.remove());
    form.querySelectorAll(".campo.error").forEach((c) => c.classList.remove("error"));
  }

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    limpiar();
    const datos = {
      codigo: form.codigo.value, nombre: form.nombre.value, origen: form.origen.value, destino: form.destino.value,
      duracion_min: Number(form.duracion_min.value), aviso: form.aviso.value, observaciones: form.observaciones.value,
      nocturna: form.nocturna.checked, activa: form.activa.checked,
      paradas: [...listaParadas.children].map((li) => ({ nombre: li.querySelector('[data-p="nombre"]').value, minuto: Number(li.querySelector('[data-p="minuto"]').value) })),
      horarios: [...listaHorarios.children].map((f) => ({ dias: f.querySelector('[data-h="dias"]').value, hora: f.querySelector('[data-h="hora"]').value })),
    };
    const boton = form.querySelector("[type=submit]");
    boton.disabled = true;
    try {
      await MC.api(id ? `/api/admin/rutas/${id}` : "/api/admin/rutas", { method: id ? "PUT" : "POST", body: datos });
      location.href = "admin-rutas.html";
    } catch (e) {
      boton.disabled = false;
      mensaje.innerHTML = `<div class="aviso aviso-error" role="alert">${MC.icono("x")}<p><strong>No se guardaron los cambios</strong>${MC.esc(e.message)}</p></div>`;
      const cont = e.campo && form.querySelector(`[data-campo="${e.campo}"]`);
      if (cont) {
        cont.classList.add("error");
        const p = document.createElement("p");
        p.className = "mensaje-error";
        p.innerHTML = `${MC.icono("x", 16)}${MC.esc(e.message)}`;
        cont.appendChild(p);
        cont.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        mensaje.scrollIntoView({ behavior: "smooth" });
      }
    }
  });
})();
