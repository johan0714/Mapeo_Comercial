# Arquitectura Técnica, Estrategia Offline y Cobertura

Documento de referencia arquitectónica para **Mapa Comercial de Repuestos para Motos** (Barrancabermeja, Santander, Colombia).

---

## 1. Separación entre datos geográficos y mapas base

Los datos geográficos propios de la operación comercial (establecimientos, coordenadas, visitas, recorridos y puntos GPS) están completamente desacoplados del proveedor de mapas base (`MapTileProvider` en `frontend/src/utils/mapConfig.ts`):

- **OpenStreetMap estándar** se utiliza únicamente para consulta en línea respetando su política de uso; **no** se realiza descarga masiva (*scraping*) de mosaicos OSM para almacenamiento offline.
- Cuando el dispositivo opera sin conexión, todos los datos propios (marcadores, fichas, fotos, visitas, recorridos y análisis de cobertura) siguen disponibles y editables localmente en IndexedDB.
- El contrato `MapTileProvider` permite incorporar en el futuro un proveedor de mapas base offline autorizado (por ejemplo, MBTiles/PMTiles locales o un proveedor comercial con licencia offline) sin modificar el esquema de datos ni la lógica de negocio.

---

## 2. Persistencia local con IndexedDB (Dexie.js)

Base de datos local: `mapa_moto_offline` (`frontend/src/db/database.ts`).

| Tabla local | Propósito | Notas clave |
| --- | --- | --- |
| `businesses` | Establecimientos comerciales | Incluye `id` (UUID v4), `version`, `syncStatus` y `deletedAt` (borrado lógico). |
| `businessPhotos` | Fotografías y metadatos | Almacena el binario (`Blob`) separado del registro del negocio junto a `fileName`, `mimeType`, `sizeBytes` y `remotePath`. |
| `visits` | Visitas realizadas a negocios | Referencia `businessId` y opcionalmente `trackId`. |
| `tracks` | Recorridos GPS | Modalidad `manual` o `automatic`, estado, duración y distancia. |
| `trackPoints` | Puntos GPS de cada recorrido | Índice compuesto `[trackId+recordedAt]`; registros estrictamente inmutables. |
| `outboxOperations` | Cola Outbox de sincronización | Cada cambio genera una operación con `operationId` (UUID v4) para idempotencia. |
| `syncLogs` | Bitácora local de auditoría | Registra operaciones locales y resultados de sincronización. |

### Atomicidad transaccional

Cada alta, edición o borrado lógico se ejecuta dentro de una transacción `rw` de Dexie que escribe simultáneamente la entidad afectada y sus operaciones correspondientes en `outboxOperations`.

---

## 3. Cola Outbox e idempotencia

1. Toda mutación offline genera un `operationId` (UUID v4) único e irrepetible.
2. El motor de sincronización (`frontend/src/features/sync/syncEngine.ts`) envía lotes JSON a `POST /api/v1/sync` y fotografías por `multipart/form-data` a `POST /api/v1/businesses/{id}/photos` con cabecera `X-Operation-Id`.
3. El backend verifica cada `operation_id` en `sync_receipts`: los reintentos por fallas de red devuelven `duplicate` sin duplicar información.
4. Al confirmar, el cliente marca `syncStatus = 'synced'` y elimina la operación confirmada de `outboxOperations`.

---

## 4. Inmutabilidad de puntos GPS (`track_points`)

Los puntos GPS capturados durante un recorrido son **registros inmutables (*append-only*)**:

- Nunca se editan ni sobrescriben una vez registrados.
- Cada punto lleva su propio `id` (UUID v4) y marca temporal `recordedAt`.
- El backend deduplica por `id` sin riesgo de conflictos.

---

## 5. Resolución de conflictos multi-dispositivo en establecimientos

Cuando un mismo establecimiento se edita offline en dos dispositivos antes de sincronizar:

1. **Control optimista por versión (`baseVersion` + `updatedAt`):** cada operación `update` incluye la versión local base y la marca temporal ISO UTC.
2. **Last-Write-Wins (LWW) determinista con auditoría:** si `baseVersion < server.version`, prevalece la edición con `updatedAt` UTC más reciente (acotado al reloj del servidor para evitar relojes adelantados) y se registra el conflicto en `sync_receipts.response_summary` con estado `conflict_resolved`.
3. **Precedencia de borrado lógico (`deletedAt`):** un borrado lógico prevalece frente a ediciones previas al instante de eliminación.
4. **Fotografías y visitas:** son aditivas por UUID propio y nunca se sobrescriben entre sí.

---

## 6. Metodología configurable de cobertura de calles y sectores

Para evitar falsos positivos (no marcar una calle o sector como completamente explorado solo porque el GPS pasó cerca una vez), el motor de cobertura (`frontend/src/features/gps/coverageAnalysis.ts`) evalúa dos niveles completamente offline:

1. **Cuadrantes de calles (malla configurable):** Cada uno de los 7 sectores urbanos de Barrancabermeja (Comunas 1 a 7) se divide en cuadrantes de tamaño configurable (por defecto `250 m × 250 m`). Un cuadrante solo pasa a **Explorado** cuando cumple simultáneamente:
   - Mínimo `minPointsPerCell` puntos GPS válidos (por defecto `3`) con precisión `≤ maxPointAccuracyMeters` (por defecto `35 m`).
   - Mínimo `minDistancePerCellMeters` metros recorridos dentro del cuadrante (por defecto `80 m`, descartando saltos GPS `> 500 m`).
   - Si registra actividad inferior a esos umbrales, se marca como **Parcialmente explorado**.
2. **Sectores de Barrancabermeja:** Un sector solo se clasifica como **Explorado** cuando el porcentaje de cuadrantes estrictamente cubiertos alcanza `sectorExploredThresholdPercent` (por defecto `60%`).
3. **Filtros por fecha y negocios por sector:** Tanto el cálculo de cobertura como las rutas superpuestas en el mapa respetan el rango de fechas elegido y agrupan automáticamente los establecimientos activos encontrados en cada sector.
