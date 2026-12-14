// Punto de entrada: abre la base de datos y arranca el servidor.
const { abrir } = require("./src/db");
const { crearApp } = require("./src/app");

const db = abrir();
const app = crearApp(db);
const puerto = Number(process.env.PORT) || 3000;

app.listen(puerto, () => {
  console.log(`MoviCampus escuchando en http://localhost:${puerto}`);
});
