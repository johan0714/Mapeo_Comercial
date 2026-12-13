# Guía de Despliegue y Pruebas Multiplataforma (Web, Android e iOS)

---

## 1. Control de versiones con GitHub

Desde la raíz del proyecto (`GPS_Comercial/`):

```powershell
git init
git add .
git commit -m "feat: completar fases 1-11 de Mapa Comercial de Repuestos para Motos"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/<tu-repositorio>.git
git push -u origin main
```

Verifica con `git status` que **nunca** se incluyan archivos `.env`, `backend/.venv/`, `frontend/node_modules/` ni `backend/uploads/`.

---

## 2. Base de datos MySQL 8 en producción y respaldos

1. Provisionar una instancia **MySQL 8** con soporte `utf8mb4` (por ejemplo, servicio administrado MySQL 8 accesible por SSL/TLS) y crear la base `mapa_moto`.
2. Configurar la cadena de conexión en `DATABASE_URL`:
   ```env
   DATABASE_URL=mysql+pymysql://<usuario>:<clave>@<host>:3306/mapa_moto?charset=utf8mb4
   ```
3. Aplicar el esquema (automáticamente en Render vía `preDeployCommand: flask --app run:app db upgrade`, o manualmente con [database/schema.sql](../database/schema.sql)).
4. **Respaldos recomendados:** programar respaldo diario automatizado con `mysqldump --single-transaction --default-character-set=utf8mb4` y retención externa mínima de 30 días.

> **Nota sobre fotografías en Render:** Si se utilizan archivos locales en `UPLOAD_FOLDER`, adjuntar un **Persistent Disk** en Render montado en `backend/uploads` para que las imágenes sobrevivan a nuevos despliegues, o conectar un bucket S3 compatible en el futuro.

---

## 3. Despliegue en Render bajo HTTPS

El repositorio incluye [render.yaml](../render.yaml) para desplegar ambos servicios automáticamente:

1. En **Render Dashboard → New → Blueprint**, conecta tu repositorio de GitHub.
2. Completa las variables marcadas `sync: false`:
   - En `mapa-moto-api`:
     - `DATABASE_URL`: URL MySQL 8 de producción.
     - `API_AUTH_TOKEN`: token aleatorio largo (mínimo 32 caracteres).
     - `CORS_ORIGINS`: URL HTTPS del frontend en Render (ej. `https://mapa-moto-web.onrender.com`) más `capacitor://localhost,https://localhost` para Android e iOS.
   - En `mapa-moto-web`:
     - `VITE_API_BASE_URL`: URL HTTPS del backend (ej. `https://mapa-moto-api.onrender.com`).
     - `VITE_API_AUTH_TOKEN`: el mismo token configurado en el backend.
3. Render provisiona certificados **HTTPS** automáticamente y verifica el despliegue con `GET /api/v1/health`.

---

## 4. Empaquetado y pruebas en Android (Capacitor)

### Requisitos
- Node.js + npm
- **Android Studio** con Android SDK (API 34+ recomendado) y Java 17+

### Pasos desde `frontend/`

```powershell
# 1. Configurar frontend/.env apuntando a tu API HTTPS en Render
Copy-Item .env.example .env

# 2. Instalar plataforma Android (una sola vez)
npm.cmd install @capacitor/android
npx.cmd cap add android

# 3. Compilar web y sincronizar plugins nativos
npm.cmd run cap:sync

# 4. Abrir proyecto en Android Studio para configurar permisos y compilar APK/AAB
npm.cmd run cap:open:android
```

Antes de compilar, agrega los permisos de [docs/mobile-gps.md](mobile-gps.md) en `frontend/android/app/src/main/AndroidManifest.xml` y desactiva la optimización de batería en el teléfono de pruebas.

---

## 5. Empaquetado y pruebas en iOS / iPhone (Capacitor)

### Requisitos
- Computador **macOS** con **Xcode** y **CocoaPods** (o Swift Package Manager) y cuenta Apple Developer.

### Pasos desde `frontend/` (en macOS)

```bash
# 1. Instalar plataforma iOS (una sola vez)
npm install @capacitor/ios
npx cap add ios

# 2. Compilar web y sincronizar
npm run cap:sync

# 3. Abrir en Xcode para configurar Info.plist y firma
npm run cap:open:ios
```

Antes de ejecutar en iPhone físico, agrega las claves `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription` y `UIBackgroundModes: [location]` documentadas en [docs/mobile-gps.md](mobile-gps.md).

---

## 6. Checklist final de pruebas multiplataforma

### Computador (Web)
- [ ] Mapa de Barrancabermeja carga mosaicos OpenStreetMap y controles sin superposiciones.
- [ ] Alta, edición, búsqueda, filtros por estado y borrado lógico de establecimientos funcionan y persisten tras `F5` (IndexedDB).
- [ ] Registro múltiple de visitas con cambio opcional a `Visitado`.
- [ ] Recorrido manual (iniciar, pausar, reanudar, finalizar) con recuperación automática tras recargar.
- [ ] Capa de cobertura de sectores, filtros por fecha y listado de negocios por comuna.
- [ ] Sincronización Outbox (`POST /api/v1/sync` + fotos multipart) sin duplicados.

### Android e iOS (Capacitor)
- [ ] Instalación y arranque bajo esquema HTTPS sin errores CORS contra Render.
- [ ] Captura de fotografías desde cámara y galería guardadas localmente como `Blob`.
- [ ] Modo avión activado: registro de negocio, foto, visita y puntos GPS sin conexión; al desactivar modo avión, sincronización automática de la cola Outbox.
- [ ] Seguimiento automático en segundo plano con pantalla bloqueada durante al menos 15 minutos en recorrido real por Barrancabermeja (notificación persistente visible en Android / indicador azul en iOS).
