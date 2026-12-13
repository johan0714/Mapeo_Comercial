# Mapa Comercial de Repuestos para Motos

Aplicación multiplataforma (Web, Android e iOS) para registrar, visualizar y administrar los establecimientos de repuestos para motos en **Barrancabermeja, Santander, Colombia**, incluyendo registro de visitas, seguimiento de recorridos GPS, control de calles y sectores explorados, y funcionamiento offline con sincronización automática.

## Estado del proyecto

- **Estado:** Todas las fases implementadas y verificadas (**11 / 11 completadas**).
- **Documentación técnica:**
  - [Arquitectura offline, conflictos y cobertura](docs/architecture.md)
  - [Base de datos MySQL 8 (`mapa_moto`)](docs/database.md)
  - [API REST (`/api/v1`) y sincronización](docs/api.md)
  - [GPS en segundo plano Android/iOS (Capacitor)](docs/mobile-gps.md)
  - [Despliegue en Render y pruebas multiplataforma](docs/deployment.md)

## Arquitectura tecnológica

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Leaflet, OpenStreetMap, Zustand, React Hook Form, Zod, Dexie.js (IndexedDB) y Capacitor.
- **Backend:** Python, Flask, Flask-Smorest, SQLAlchemy, Alembic y MySQL 8.
- **Infraestructura:** GitHub, Render y API REST bajo HTTPS.

> Las dependencias se instalan progresivamente en la fase correspondiente para mantener el proyecto limpio y verificable en cada etapa.

## Estructura del proyecto

```text
GPS_Comercial/
├── frontend/                  # Aplicación web y base móvil (React + TypeScript + Vite)
│   ├── public/                # Activos estáticos públicos
│   ├── src/
│   │   ├── app/               # Componente raíz y configuración de aplicación
│   │   ├── components/        # Componentes reutilizables (map, businesses, tracking, common)
│   │   ├── pages/             # Vistas principales
│   │   ├── features/          # Módulos de dominio (gps, offline, sync, visits)
│   │   ├── services/          # Clientes API y servicios externos
│   │   ├── db/                # Persistencia local con Dexie.js / IndexedDB
│   │   ├── hooks/             # Hooks personalizados
│   │   ├── stores/            # Estado global con Zustand
│   │   ├── types/             # Definiciones de tipos TypeScript
│   │   └── utils/             # Utilidades puras y helpers geográficos
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── backend/                   # API REST en Flask + SQLAlchemy (Fase 5 en adelante)
│   ├── app/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── utils/
│   ├── migrations/
│   └── tests/
├── database/                  # Esquema SQL y semillas para MySQL 8 (mapa_moto)
├── docs/                      # Documentación técnica (arquitectura, BD y API)
├── .gitignore
└── README.md
```

## Cómo ejecutar el frontend

### Requisitos previos
- Node.js (verificado con `v26.13.1`)
- npm (verificado con `11.20.0`)

### Comandos

Desde la raíz del proyecto:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Abrir en el navegador: `http://localhost:5173`

> **Nota para Windows PowerShell:** Si PowerShell bloquea `npm` por la política de ejecución de scripts (`npm.ps1`), usa `npm.cmd` como se indica arriba o habilita scripts locales para tu usuario con:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### Scripts disponibles en `frontend/`

| Comando | Descripción |
| --- | --- |
| `npm.cmd run dev` | Inicia el servidor de desarrollo de Vite con recarga rápida (HMR). |
| `npm.cmd run typecheck` | Ejecuta verificación estricta de tipos con TypeScript (`tsc -b --noEmit`). |
| `npm.cmd run build` | Verifica tipos y genera el paquete optimizado de producción en `frontend/dist/`. |
| `npm.cmd run preview` | Sirve localmente la compilación de producción para pruebas. |

## Cómo ejecutar el backend (Flask + MySQL 8)

### Requisitos previos
- Python `3.12+`
- MySQL `8.0+` (local o administrado en la nube)

### Configuración inicial

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
```

Edita `backend/.env` y configura tu `DATABASE_URL` real de MySQL 8, por ejemplo:

```env
DATABASE_URL=mysql+pymysql://usuario:clave@127.0.0.1:3306/mapa_moto?charset=utf8mb4
```

Crea la base `mapa_moto` en MySQL 8 (puedes importar `database/schema.sql` o aplicar migraciones con Alembic):

```powershell
# Opción A: Migraciones con Alembic (tras crear la base vacía `mapa_moto` en MySQL 8)
$env:FLASK_APP = "run:app"
.\.venv\Scripts\flask.exe db upgrade

# Iniciar el servidor backend
.\.venv\Scripts\python.exe run.py
```

Endpoints iniciales disponibles:
- Diagnóstico y estado de MySQL: `http://127.0.0.1:5000/api/v1/health`
- Documentación OpenAPI (Swagger UI): `http://127.0.0.1:5000/api/v1/docs`

### Ejecutar pruebas del backend

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

## Plan de desarrollo por fases

1. [x] **Fase 1:** Estructura del proyecto y configuración de React, TypeScript y Vite.
2. [x] **Fase 2:** Interfaz principal y mapa interactivo de Barrancabermeja.
3. [x] **Fase 3:** Registro, edición y consulta de establecimientos.
4. [x] **Fase 4:** IndexedDB (Dexie.js) y persistencia offline.
5. [x] **Fase 5:** Backend Flask y conexión con MySQL 8.
6. [x] **Fase 6:** API REST y sincronización offline (Outbox + idempotencia).
7. [x] **Fase 7:** Registro de visitas.
8. [x] **Fase 8:** Seguimiento GPS manual.
9. [x] **Fase 9:** Seguimiento GPS automático en segundo plano con Capacitor.
10. [x] **Fase 10:** Historial y análisis de cobertura de calles y sectores.
11. [x] **Fase 11:** Despliegue y pruebas en Android, iOS y computador.
