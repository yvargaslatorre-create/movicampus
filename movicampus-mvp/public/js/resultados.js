// Resultados de búsqueda (P4): HU-01 y HU-02.
(async () => {
  await MC.cargarUsuario();
  MC.pintarNavegacion("");
  const p = MC.params();
  const origen = p.get("origen") || "";
  const destino = p.get("destino") || "";
  const franja = p.get("franja") || "Ahora";
  document.getElementById("r-origen").textContent = origen || "—";
  document.getElementById("r-destino").textContent = destino || "—";
  document.getElementById("r-franja").textContent = franja;

  const lista = document.getElementById("lista-resultados");
  const conteo = document.getElementById("conteo");
  const vacio = document.getElementById("vacio");
  MC.activarFavoritos(lista);

  try {
    const q = new URLSearchParams({ origen, destino, franja });
    const { resultados } = await MC.api(`/api/rutas/buscar?${q}`);
    if (!resultados.length) {
      lista.hidden = true;
      conteo.textContent = "0 rutas encontradas";
      vacio.hidden = false;
      return;
    }
    conteo.textContent = `${resultados.length} ${resultados.length === 1 ? "ruta encontrada" : "rutas encontradas"}, ordenadas por la salida más próxima`;
    lista.innerHTML = resultados.map((r) => MC.tarjetaRuta(r)).join("");
  } catch (e) {
    lista.hidden = true;
    conteo.textContent = "";
    vacio.hidden = false;
    document.getElementById("vacio-texto").textContent = e.message;
  }
})();
