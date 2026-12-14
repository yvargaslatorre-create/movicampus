// Registro con correo institucional (HU-03). El servidor repite todas las validaciones.
(() => {
  const form = document.getElementById("form-registro");
  const mensaje = document.getElementById("mensaje");
  const volver = MC.params().get("volver");

  document.querySelectorAll("[data-ver-clave]").forEach((b) => b.addEventListener("click", () => {
    const i = document.getElementById(b.dataset.verClave);
    const ver = i.type === "password";
    i.type = ver ? "text" : "password";
    b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
  }));

  function limpiar() {
    mensaje.innerHTML = "";
    form.querySelectorAll(".mensaje-error").forEach((e) => e.remove());
    form.querySelectorAll(".campo.error").forEach((c) => c.classList.remove("error"));
    form.querySelectorAll("[aria-invalid]").forEach((c) => c.removeAttribute("aria-invalid"));
  }

  function marcar(campo, texto) {
    const cont = form.querySelector(`[data-campo="${campo}"]`);
    if (!cont) { mensaje.innerHTML = `<div class="aviso aviso-error" role="alert">${MC.icono("x")}<p>${MC.esc(texto)}</p></div>`; return; }
    cont.classList.add("error");
    const control = cont.querySelector("input, select");
    control.setAttribute("aria-invalid", "true");
    const p = document.createElement("p");
    p.className = "mensaje-error";
    p.id = `error-${campo}`;
    p.innerHTML = `${MC.icono("x", 16)}${MC.esc(texto)}`;
    control.setAttribute("aria-describedby", p.id);
    cont.insertAdjacentElement(campo === "clave" ? "afterend" : "beforeend", p);
    control.focus();
  }

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    limpiar();
    const datos = {
      nombre: form.nombre.value.trim(),
      correo: form.correo.value.trim(),
      rol: form.rol.value,
      clave: form.clave.value,
      autoriza: form.autoriza.checked,
    };
    if (datos.nombre.length < 3) return marcar("nombre", "Escribe tu nombre completo.");
    if (!/^[^\s@]+@universidad\.edu\.co$/i.test(datos.correo)) return marcar("correo", "Usa un correo que termine en @universidad.edu.co.");
    if (datos.clave.length < 8 || !/\d/.test(datos.clave)) return marcar("clave", "La contraseña necesita mínimo 8 caracteres y al menos un número.");
    if (datos.clave !== form.confirmar.value) return marcar("confirmar", "Las contraseñas no coinciden.");
    if (!datos.autoriza) return marcar("autoriza", "Debes autorizar el tratamiento de tus datos para crear la cuenta.");

    const boton = form.querySelector("[type=submit]");
    boton.disabled = true;
    boton.textContent = "Creando cuenta…";
    try {
      await MC.api("/api/auth/registro", { method: "POST", body: datos });
      location.href = volver && /^[a-z-]+\.html(\?[\w=&%.-]*)?$/i.test(volver) ? volver : "index.html";
    } catch (e) {
      marcar(e.campo || "", e.message);
      boton.disabled = false;
      boton.textContent = "Crear cuenta";
    }
  });
})();
