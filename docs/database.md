# Diseño de Base de Datos (`mapa_moto`)

Motor objetivo: **MySQL 8** con almacenamiento `InnoDB` y codificación `utf8mb4` (`utf8mb4_unicode_ci`).
Archivo fuente del esquema: [database/schema.sql](../database/schema.sql).

---

## Convenciones generales

- **Identificadores UUID (`CHAR(36)`):** Todas las entidades principales (`businesses`, `business_photos`, `tracks`, `track_points`, `visits`) y los recibos de sincronización (`sync_receipts.operation_id`) usan UUID v4 para permitir creación offline sin colisiones.
- **Precisión temporal (`DATETIME(3)` en UTC):** Se almacenan fechas en UTC con precisión de milisegundos para ordenar eventos GPS y resolver conflictos determinísticamente.
- **Borrado lógico (`deleted_at`):** Disponible en `businesses`, `business_photos`, `tracks` y `visits`. Los registros eliminados no se borran físicamente para preservar auditoría y propagar el borrado entre dispositivos.
- **Fotografías fuera de MySQL:** En `business_photos` solo se guardan rutas/URLs (`file_path`) y metadatos (`original_filename`, `mime_type`, `size_bytes`).
- **Puntos GPS inmutables:** `track_points` es una tabla de solo inserción (*append-only*), sin `updated_at` ni `deleted_at`.

---

## Descripción de tablas

### 1. `businesses`
Almacena los establecimientos de repuestos y talleres de motos registrados en Barrancabermeja.

- **PK:** `id` (`CHAR(36)`).
- **Campos clave:** `name`, `category`, `address`, `phone`, `description`, `latitude`, `longitude`, `location_source` (`gps` | `manual` | `imported`), `status` (`pending` | `visited` | `verified` | `to_verify`), `version`, `created_at`, `updated_at`, `deleted_at`.
- **Restricciones:** `latitude` en `[-90, 90]`, `longitude` en `[-180, 180]`, `version >= 1`.
- **Índices:** `(status, deleted_at)`, `(latitude, longitude)`, `(updated_at)`.

### 2. `business_photos`
Metadatos y rutas de archivo de las fotografías asociadas a cada establecimiento.

- **PK:** `id` (`CHAR(36)`).
- **FK:** `business_id -> businesses.id` (`ON DELETE CASCADE`).
- **Campos clave:** `file_path`, `original_filename`, `mime_type`, `size_bytes`, `created_at`, `updated_at`, `deleted_at`.
- **Restricciones:** `size_bytes > 0`.
- **Índices:** `(business_id, deleted_at)`.

### 3. `tracks`
Cabecera de cada recorrido GPS realizado por la ciudad (manual o automático).

- **PK:** `id` (`CHAR(36)`).
- **Campos clave:** `mode` (`manual` | `automatic`), `status` (`recording` | `paused` | `completed`), `started_at`, `ended_at`, `duration_seconds`, `distance_meters`, `point_count`, `notes`, `created_at`, `updated_at`, `deleted_at`.
- **Restricciones:** `distance_meters >= 0`.
- **Índices:** `(status, started_at)`, `(deleted_at)`.

### 4. `track_points`
Puntos GPS inmutables pertenecientes a un recorrido.

- **PK:** `id` (`CHAR(36)`).
- **FK:** `track_id -> tracks.id` (`ON DELETE CASCADE`).
- **Campos clave:** `latitude`, `longitude`, `accuracy_meters`, `speed_mps`, `altitude_meters`, `heading_degrees`, `recorded_at`, `created_at`.
- **Restricciones:** rangos válidos de latitud, longitud, precisión `>= 0`, velocidad `>= 0` y rumbo `[0, 360]`.
- **Índices:** `(track_id, recorded_at)` para reconstrucción cronológica rápida del trayecto y `(latitude, longitude)` para consultas espaciales.

### 5. `visits`
Historial de visitas realizadas a cada negocio, opcionalmente vinculadas a un recorrido GPS.

- **PK:** `id` (`CHAR(36)`).
- **FKs:** `business_id -> businesses.id` (`ON DELETE CASCADE`), `track_id -> tracks.id` (`ON DELETE SET NULL`).
- **Campos clave:** `visited_at`, `latitude`, `longitude`, `notes`, `created_at`, `updated_at`, `deleted_at`.
- **Índices:** `(business_id, visited_at)`, `(track_id)`, `(deleted_at)`.

### 6. `sync_receipts`
Control de idempotencia y auditoría para operaciones recibidas desde la cola Outbox del dispositivo.

- **PK:** `operation_id` (`CHAR(36)`).
- **Campos clave:** `entity_type`, `entity_id`, `action`, `status` (`applied` | `duplicate` | `conflict_resolved` | `rejected`), `response_summary` (`JSON`), `processed_at`, `created_at`.
- **Índices:** `(entity_type, entity_id)`, `(processed_at)`.

---

## Estrategia de respaldos recomendada

Para producción en MySQL 8:
```bash
mysqldump --single-transaction --routines --triggers --default-character-set=utf8mb4 -u <usuario> -p mapa_moto > respaldo_mapa_moto_$(date +%Y%m%d_%H%M%S).sql
```
Programar respaldos automáticos diarios antes de ventanas de mantenimiento y almacenar copias cifradas fuera del servidor de aplicación.
