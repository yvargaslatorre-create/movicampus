// Cálculo de franjas y próximas salidas en hora de Bogotá (UTC−5, sin horario de verano),
// para que el resultado sea el mismo aunque el servidor esté en otra zona horaria.
const FRANJAS = {
  Ahora: null,                      // cualquier salida desde este momento
  Mañana: ["05:00", "11:59"],
  Tarde: ["12:00", "17:59"],
  Noche: ["18:00", "23:59"],
};
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Fecha "de pared" en Bogotá, representada con los campos UTC de un Date.
function ahoraBogota(ahora = new Date()) {
  return new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
}

function tipoDia(fecha) {
  const d = fecha.getUTCDay();
  if (d >= 1 && d <= 5) return "LV";
  if (d === 6) return "S";
  return null; // domingo: sin servicio
}

const aMinutos = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const deMinutos = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function enFranja(hora, franja) {
  const r = FRANJAS[franja];
  if (!r) return true;
  const m = aMinutos(hora);
  return m >= aMinutos(r[0]) && m <= aMinutos(r[1]);
}

// Hora en formato colombiano: "6:10 a. m."
function horaLegible(hhmm) {
  const m = aMinutos(hhmm);
  let h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const sufijo = h < 12 ? "a. m." : "p. m.";
  h = h % 12 || 12;
  return `${h}:${mm} ${sufijo}`;
}

function etiquetaDia(offset, fecha) {
  if (offset === 0) return "hoy";
  return DIAS[fecha.getUTCDay()];
}

// Próximas salidas de una ruta a partir de "ahora", buscando hasta 7 días adelante.
// horarios: [{dias:'LV'|'S', hora:'HH:MM'}]
function proximasSalidas(horarios, { franja = "Ahora", cantidad = 3, ahora = new Date() } = {}) {
  const base = ahoraBogota(ahora);
  const minutoActual = base.getUTCHours() * 60 + base.getUTCMinutes();
  const salidas = [];
  for (let offset = 0; offset < 8 && salidas.length < cantidad; offset++) {
    const fecha = new Date(base.getTime() + offset * 86400000);
    const tipo = tipoDia(fecha);
    if (!tipo) continue;
    const horas = horarios
      .filter((h) => h.dias === tipo && enFranja(h.hora, franja))
      .map((h) => h.hora)
      .filter((h) => offset > 0 || aMinutos(h) >= minutoActual)
      .sort((a, b) => aMinutos(a) - aMinutos(b));
    for (const hora of horas) {
      if (salidas.length >= cantidad) break;
      salidas.push({ hora, legible: horaLegible(hora), dia: etiquetaDia(offset, fecha), orden: offset * 1440 + aMinutos(hora) });
    }
  }
  return salidas;
}

module.exports = { FRANJAS, proximasSalidas, horaLegible, enFranja, aMinutos, deMinutos, ahoraBogota };
