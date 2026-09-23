# Vaultify

Aplicación de finanzas personales: cuentas, movimientos, presupuestos, metas de
ahorro y movimientos recurrentes.

- **API**: FastAPI + SQLAlchemy sobre PostgreSQL (Neon), migraciones con Alembic.
- **Frontend**: React + TypeScript + Vite + Tailwind, gráficos con Recharts.

> No hay autenticación todavía. La API resuelve el dueño de los datos con el
> header `X-User-Id` a través de una única dependencia (`app/core/deps.py`),
> pensada para reemplazarse por la validación del token sin tocar los routers.

## Puesta en marcha

### 1. Base de datos

La URL se resuelve en este orden (`app/core/config.py`):

1. `VAULTIFY_DATABASE_URL`
2. `DATABASE_URL` — la que inyecta docker-compose
3. una URL de Neon por defecto

`VAULTIFY_DATABASE_URL` manda sobre `DATABASE_URL` a propósito: esta última
suele estar exportada en el shell por otros proyectos, y apuntar la API a esa
base sería silencioso y destructivo.

Copia `.env.example` a `.env` y ajusta los valores:

```bash
cp .env.example .env
```

### 2. API

```bash
python -m venv venvaultify
source venvaultify/bin/activate
pip install -r requirements.txt

alembic upgrade head          # aplica el esquema
uvicorn app.main:app --reload # http://127.0.0.1:8000
```

Documentación interactiva en `http://127.0.0.1:8000/docs`.

Con Docker (sin cambios respecto al `docker-compose.yml` existente):

```bash
docker compose up --build
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                   # http://127.0.0.1:5173
```

El dev server hace proxy de `/api` hacia `http://127.0.0.1:8000`. Para apuntar a
otro puerto: `VITE_PROXY_TARGET=http://127.0.0.1:8010 npm run dev`.

## Datos de ejemplo

Para ver la aplicación con contenido (6 meses de historial, presupuestos, metas
y recurrentes):

```bash
python scripts/seed_demo.py            # crear
python scripts/seed_demo.py --limpiar  # borrar sólo lo creado
```

Todo lo que crea lleva el prefijo `[demo]`, así que `--limpiar` no toca datos
propios.

## Estructura

```
app/
  core/        config, dependencias, enums y errores compartidos
  db/          engine y sesión de SQLAlchemy
  models/      tablas
  schemas/     entrada y salida (Pydantic)
  routers/     endpoints por dominio
  services/    saldos, recurrencia y semillas
alembic/       migraciones
frontend/src/
  api/         cliente HTTP, tipos y hooks de datos
  components/  ui/ (primitivos), charts/, forms/, layout/, domain/
  pages/       una por sección
  lib/         formato, paleta, iconos y utilidades
```

## Endpoints

| Recurso | Operaciones |
|---|---|
| `/api/users` | listar, crear, ver, editar, borrar, `/me` (perfil activo) |
| `/api/accounts` | CRUD, archivar, saldo calculado, borrado con `force` |
| `/api/categories` | CRUD, subcategorías, archivar, `/seed-defaults` |
| `/api/transactions` | CRUD, filtros, búsqueda, orden y paginación |
| `/api/budgets` | CRUD por periodo, ejecución real, `/copy` entre meses |
| `/api/goals` | CRUD, archivar, `/contribute` (aporte o retiro) |
| `/api/recurring` | CRUD, pausar, `/run` genera los vencidos |
| `/api/analytics` | `/summary`, `/by-category`, `/cashflow`, `/dashboard` |

Detalles del modelo:

- **Saldo de cuenta**: no es una columna. Se calcula como saldo inicial +
  ingresos − gastos ∓ transferencias (`app/services/balances.py`).
- **Transferencias**: una sola fila con `type="transfer"`, `account_id` como
  origen y `to_account_id` como destino. No tienen categoría y no cuentan como
  ingreso ni gasto en los reportes.
- **Recurrentes**: son plantillas; no mueven dinero solas. `POST
  /api/recurring/run` materializa las ocurrencias vencidas y avanza
  `next_run_date`, así que volver a llamarlo no duplica movimientos.

## Verificación

Con la API levantada:

```bash
python scripts/smoke_api.py     # recorre el flujo completo del backend

cd frontend
npm run lint                    # chequeo de tipos
npm run build                   # build de producción
npm run smoke                   # renderiza todas las rutas contra la API viva
```

`scripts/smoke_api.py` ejercita CRUD, validaciones, saldos calculados,
filtros, presupuestos, metas, recurrentes y analítica, y comprueba que los
saldos cuadren. Crea y borra sus propios datos (prefijo `Smoke`).

`npm run smoke` monta la aplicación real en jsdom y falla si una ruta no pinta
su contenido o si algo escribe en la consola de error.

Ambos aceptan `API_URL` para apuntar a otro puerto:
`API_URL=http://127.0.0.1:8010 npm run smoke`.

## Notas de diseño

- Los colores de los gráficos salen de una paleta validada para daltonismo y
  contraste (`frontend/src/lib/palette.ts`). Los hues se asignan en orden fijo
  y nunca se generan: pasadas ocho categorías, la cola se agrupa en «Otros».
- En los gráficos, ingresos y gastos van en azul y naranja (separación CVD
  ΔE 24.7). El verde/rojo convencional se queda en ΔE 6.9, así que se reserva
  para los montos en texto, donde el signo `+/−` y el icono ya cargan el
  significado y el color sólo refuerza.
- Tema claro y oscuro con tokens en `frontend/src/index.css`; el oscuro tiene
  sus propios pasos de color, no es una inversión automática.
