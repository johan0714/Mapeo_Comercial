# Seguimiento GPS en Segundo Plano (Android e iOS con Capacitor)

Documento técnico sobre el funcionamiento nativo del seguimiento GPS automático, los permisos requeridos por cada sistema operativo, las notificaciones obligatorias y las restricciones de batería.

---

## 1. Principio arquitectónico: Web vs. Móvil nativo

- **Navegador web (computador / móvil sin instalar):** Los navegadores modernos suspenden JavaScript y `navigator.geolocation.watchPosition` cuando la pestaña se cierra, pasa a segundo plano o se apaga la pantalla. Por esta razón, la aplicación **nunca asume** seguimiento continuo en segundo plano en modo web: solo habilita el **Seguimiento manual (primer plano)** e informa al usuario de esta limitación.
- **Android e iOS nativo (Capacitor):** El modo **Seguimiento automático (segundo plano)** utiliza el adaptador [backgroundGpsAdapter.ts](../frontend/src/features/gps/backgroundGpsAdapter.ts) sobre `@capacitor-community/background-geolocation` y `@capacitor/geolocation`.

---

## 2. Permisos requeridos en Android (`AndroidManifest.xml`)

Cuando se genere el proyecto nativo (`npx cap add android`), verificar/añadir los siguientes permisos en `frontend/android/app/src/main/AndroidManifest.xml`:

```xml
<!-- Ubicación aproximada y precisa -->
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />

<!-- Ubicación en segundo plano (Android 10 / API 29+) -->
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />

<!-- Servicio en primer plano obligatorio para GPS continuo (Android 9+ y Android 14 / API 34+) -->
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />

<!-- Notificación persistente obligatoria (Android 13 / API 33+) -->
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

<uses-feature android:name="android.hardware.location.gps" android:required="false" />
```

### Notificación persistente obligatoria (Android)
Android exige mostrar una notificación visible en la barra de estado mientras un *Foreground Service* de ubicación esté activo. El adaptador configura automáticamente:
- **Título:** `Mapa Moto · Recorrido GPS activo`
- **Mensaje:** `Registrando tu recorrido comercial en Barrancabermeja. Toca para abrir la app.`

Si el usuario revoca `POST_NOTIFICATIONS` en Android 13+, el servicio puede ser detenido por el sistema; por ello debe concederse permiso de notificaciones al instalar la app.

### Restricciones de batería en Android (Doze Mode y fabricantes)
Incluso con *Foreground Service*, Android (y capas como MIUI/HyperOS de Xiaomi, One UI de Samsung, EMUI de Huawei y ColorOS de Oppo/Realme) pueden restringir el GPS tras varios minutos con pantalla apagada:

1. Ir a **Ajustes → Aplicaciones → Mapa Moto → Batería**.
2. Seleccionar **Sin restricciones** (*Unrestricted* / desactivar optimización de batería).
3. En Xiaomi/Huawei/Oppo, habilitar también **Inicio automático** (*Autostart*) y bloquear la app en el selector de aplicaciones recientes durante recorridos largos.
4. En **Ajustes → Ubicación → Permisos de la app → Mapa Moto**, elegir **Permitir todo el tiempo** y activar **Usar ubicación precisa**.

---

## 3. Permisos requeridos en iOS (`Info.plist`)

Cuando se genere el proyecto nativo en macOS (`npx cap add ios`), configurar en `frontend/ios/App/App/Info.plist`:

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Mapa Moto utiliza tu ubicación para mostrar tu posición en Barrancabermeja, registrar establecimientos de repuestos y guardar visitas comerciales.</string>

<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Mapa Moto necesita acceso continuo a tu ubicación para registrar tus recorridos GPS por las calles de Barrancabermeja incluso con la pantalla apagada.</string>

<key>UIBackgroundModes</key>
<array>
  <string>location</string>
</array>
```

### Flujo de permisos, indicadores y batería en iOS
1. **Escalamiento en dos pasos:** iOS primero solicita *"Permitir al usar la app"* (`When In Use`) y posteriormente solicita actualizar a *"Permitir siempre"* (`Always`). Si el usuario rechazó el permiso, la app ofrece el botón **Abrir ajustes de ubicación** (`openNativeLocationSettings()`).
2. **Indicador del sistema (equivalente a notificación en iOS):** Mientras el recorrido en segundo plano esté activo, iOS muestra automáticamente la píldora/barra azul de ubicación en la parte superior de la pantalla.
3. **Ahorro de batería (*Low Power Mode*):** Si el iPhone activa el Modo de bajo consumo, iOS puede espaciar las actualizaciones GPS en segundo plano; se recomienda mantenerlo desactivado durante recorridos comerciales extensos.
4. **Precisión exacta:** Verificar que la opción **Ubicación precisa** (*Precise Location*) esté activada en **Configuración → Mapa Moto → Ubicación** para que el filtro `≤ 50 m` no descarte las lecturas.

---

## 4. Comandos para generar y sincronizar los proyectos nativos

Desde `frontend/`:

```powershell
# Compilar web y sincronizar plugins Capacitor
npm.cmd run cap:sync

# Agregar plataformas (se ejecuta una sola vez cuando se prepare el empaquetado móvil en Fase 11)
npx.cmd cap add android
npx.cmd cap add ios

# Abrir en Android Studio o Xcode (macOS)
npm.cmd run cap:open:android
npm.cmd run cap:open:ios
```

---

## 5. Compilación automática del APK en GitHub Actions (sin instalar Android Studio)

El workflow [android-apk.yml](../.github/workflows/android-apk.yml) compila `MapaMoto-debug.apk` en la nube con Node 22, JDK 21 y Gradle 9:

1. En tu repositorio de GitHub ir a **Settings → Secrets and variables → Actions → New repository secret** y crear:
   - `VITE_API_BASE_URL`: URL pública de tu backend en Render (ej. `https://mapa-moto-api.onrender.com`, sin `/` al final).
   - `VITE_API_AUTH_TOKEN`: el mismo token configurado en `API_AUTH_TOKEN` en Render.
2. En **Render → `mapa-moto-api` → Environment → `CORS_ORIGINS`**, agregar `https://localhost` separado por coma (Capacitor Android utiliza el origen `https://localhost` por `androidScheme: 'https'`):
   ```text
   https://TU-FRONTEND.onrender.com,https://localhost
   ```
3. En GitHub ir a la pestaña **Actions → Compilar APK Android (Mapa Moto)** y ejecutar el workflow (o subir cambios en `frontend/`).
4. Al terminar (~3–4 minutos), descargar el artefacto **`MapaMoto-debug-apk`**, descomprimirlo e instalar `MapaMoto-debug.apk` en el celular Android.

