# MoviCampus — MVP funcional

Plataforma web para que estudiantes, docentes y personal administrativo consulten rutas, paradas y horarios de transporte hacia y desde la universidad. Proyecto integrador del curso **Análisis y Diseño de Sistemas**, Actividad 3.

## Qué hace

| Historia | Funcionalidad | Dónde se ve |
| --- | --- | --- |
| HU-01 | Buscar rutas por zona de origen y destino | Inicio → Buscar rutas |
| HU-02 | Filtrar por hora de salida (Ahora, Mañana, Tarde, Noche) | Chips del buscador |
| HU-03 | Registro con correo institucional e inicio de sesión | Iniciar sesión / Regístrate |
| HU-04 | Guardar y quitar rutas favoritas | Estrella en cada ruta, página Favoritos |
| HU-05 | Ver paradas con hora estimada y horarios | Detalle de ruta |
| HU-06 | Crear, editar, activar y desactivar rutas, paradas y horarios | Panel de administración |

El panel del administrador muestra indicadores reales de uso (búsquedas, rutas más consultadas) y avisa de los trayectos que la gente busca y no tienen ruta.

## Tecnología

- **Frontend:** HTML5, CSS3 y JavaScript sin frameworks. Usa la guía de estilos de la Actividad 2 (`public/css/styles.css`).
- **Backend:** Node.js 22 con Express 5 y una API REST (`src/app.js`).
- **Base de datos:** SQLite, incluido en Node.js (`node:sqlite`). Las tablas y los datos iniciales se crean solos al arrancar (`src/db.js`).
- **Seguridad:** contraseñas cifradas con scrypt, sesiones con cookie `httpOnly`, consultas parametrizadas y validación en el servidor.
- **Pruebas:** 16 pruebas automáticas con `node:test`, una o más por historia de usuario (`test/api.test.js`).

## Cómo ejecutarlo en tu computador

Requisito: [Node.js](https://nodejs.org/) 22.13 o superior.

```bash
npm install
npm start
```

Abre http://localhost:3000. Para correr las pruebas: `npm test`.

### Cuentas de prueba

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Estudiante | yeisson@universidad.edu.co | Movi2026 |
| Administrador | admin@universidad.edu.co | Admin2026 |

También puedes crear tu propia cuenta con cualquier correo que termine en `@universidad.edu.co`, o consultar rutas sin cuenta.

### Para probar

- Busca **Soacha → Campus Principal** en la mañana: aparecen 3 rutas ordenadas por salida.
- Busca desde **Usme**: no hay rutas y se muestra el estado vacío. Esa búsqueda aparece como pendiente en el panel del administrador.
- Como administrador, crea una ruta desde Usme y vuelve a buscar: ya aparece.

## Publicarlo en Render (gratis)

1. Sube este proyecto a un repositorio de GitHub.
2. En [render.com](https://render.com) crea una cuenta, elige **New → Blueprint** y selecciona el repositorio. Render lee `render.yaml` y configura todo.
3. En unos minutos queda en una dirección como `https://movicampus.onrender.com`.

En el plan gratis el servicio se duerme tras 15 minutos sin uso (la primera visita tarda unos 50 segundos en despertar) y la base de datos vuelve a los datos iniciales cuando el servicio se reinicia. Para una demostración no importa; para uso real habría que contratar un disco persistente.

## Estructura

```
server.js              Arranque del servidor
src/app.js             API REST y servidor de páginas
src/db.js              Esquema de la base de datos y datos iniciales
src/horarios.js        Franjas, próxima salida y hora de Bogotá
src/seguridad.js       Cifrado de contraseñas y tokens de sesión
public/                Páginas, estilos y scripts del navegador
test/api.test.js       Pruebas automáticas
```

## API

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/zonas` | Zonas y sedes |
| GET | `/api/rutas/buscar?origen=&destino=&franja=` | Buscar rutas (HU-01, HU-02) |
| GET | `/api/rutas/:id` | Detalle con paradas y horarios (HU-05) |
| GET | `/api/rutas/nocturnas` | Próximas salidas nocturnas |
| GET | `/api/avisos` | Avisos de cambio de horario |
| POST | `/api/auth/registro` · `/api/auth/login` · `/api/auth/logout` | Cuenta (HU-03) |
| GET | `/api/auth/yo` | Usuario con sesión |
| GET · POST · DELETE | `/api/favoritos[/:rutaId]` | Favoritos (HU-04) |
| GET | `/api/admin/resumen` | Indicadores del panel (solo administrador) |
| GET · POST · PUT | `/api/admin/rutas[/:id]` | Gestión de rutas (HU-06) |
| PATCH | `/api/admin/rutas/:id/estado` | Activar o desactivar |

Los datos de rutas y horarios son de ejemplo, creados para el proyecto académico.
