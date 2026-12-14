// Inicio de sesión (HU-03). Si se llegó desde "Guardar en favoritos", vuelve a esa página.
(() => {
  const form = document.getElementById("form-sesion");
  const mensaje = document.getElementById("mensaje");
  const volver = MC.params().get("volver");
  const destinoSeguro = (v) => (v && /^[a-z-]+\.html(\?[\w=&%.-]*)?$/i.test(v) ? v : null);

  if (volver) document.getElementById("enlace-registro").href = `registro.html?volver=${encodeURIComponent(volver)}`;

  document.querySelectorAll("[data-ver-clave]").forEach((b) => b.addEventListener("click", () => {
    const i = document.getElementById(b.dataset.verClave);
    const ver = i.type === "password";
    i.type = ver ? "text" : "password";
    b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
  }));

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    mensaje.innerHTML = "";
    const correo = form.correo.value.trim();
    const clave = form.clave.value;
    if (!correo || !clave) {
      mensaje.innerHTML = `<div class="aviso aviso-error" role="alert">${MC.icono("x")}<p>Escribe tu correo y tu contraseña.</p></div>`;
      return;
    }
    const boton = form.querySelector("[type=submit]");
    boton.disabled = true;
    boton.textContent = "Ingresando…";
    try {
      const { usuario } = await MC.api("/api/auth/login", { method: "POST", body: { correo, clave } });
      location.href = usuario.rol === "admin" ? "admin.html" : destinoSeguro(volver) || "index.html";
    } catch (e) {
      mensaje.innerHTML = `<div class="aviso aviso-error" role="alert">${MC.icono("x")}<p>${MC.esc(e.message)}</p></div>`;
      boton.disabled = false;
      boton.textContent = "Ingresar";
    }
  });
})();
