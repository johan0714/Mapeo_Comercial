-- =============================================================================
-- Mapa Comercial de Repuestos para Motos — Barrancabermeja, Santander
-- Esquema oficial de base de datos MySQL 8 (utf8mb4)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS mapa_moto
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mapa_moto;

-- -----------------------------------------------------------------------------
-- 1. businesses: Establecimientos comerciales de repuestos y talleres de motos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS businesses (
  id CHAR(36) NOT NULL COMMENT 'UUID v4 generado por el cliente o backend',
  name VARCHAR(120) NOT NULL COMMENT 'Nombre comercial del establecimiento',
  category VARCHAR(80) NOT NULL COMMENT 'Categoría comercial',
  address VARCHAR(200) NOT NULL DEFAULT '' COMMENT 'Dirección física o referencia',
  phone VARCHAR(30) NOT NULL DEFAULT '' COMMENT 'Teléfono de contacto',
  description TEXT NULL COMMENT 'Observaciones y detalles comerciales',
  latitude DECIMAL(9,6) NOT NULL COMMENT 'Latitud WGS84',
  longitude DECIMAL(9,6) NOT NULL COMMENT 'Longitud WGS84',
  location_source ENUM('gps', 'manual', 'imported') NOT NULL DEFAULT 'manual'
    COMMENT 'Origen de captura de coordenadas',
  status ENUM('pending', 'visited', 'verified', 'to_verify') NOT NULL DEFAULT 'pending'
    COMMENT 'Estado comercial del establecimiento',
  version INT UNSIGNED NOT NULL DEFAULT 1
    COMMENT 'Versión optimista para resolución de conflictos multi-dispositivo',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL COMMENT 'Marca de borrado lógico',

  PRIMARY KEY (id),
  CONSTRAINT chk_businesses_latitude CHECK (latitude BETWEEN -90.000000 AND 90.000000),
  CONSTRAINT chk_businesses_longitude CHECK (longitude BETWEEN -180.000000 AND 180.000000),
  CONSTRAINT chk_businesses_version CHECK (version >= 1),

  INDEX idx_businesses_status_deleted (status, deleted_at),
  INDEX idx_businesses_coords (latitude, longitude),
  INDEX idx_businesses_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. business_photos: Metadatos y rutas de fotografías (archivos fuera de MySQL)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS business_photos (
  id CHAR(36) NOT NULL COMMENT 'UUID v4 de la fotografía',
  business_id CHAR(36) NOT NULL COMMENT 'Establecimiento propietario',
  file_path VARCHAR(512) NOT NULL COMMENT 'Ruta o URL relativa del archivo almacenado',
  original_filename VARCHAR(255) NOT NULL COMMENT 'Nombre original del archivo',
  mime_type VARCHAR(100) NOT NULL COMMENT 'Tipo MIME (ej. image/jpeg, image/webp)',
  size_bytes INT UNSIGNED NOT NULL COMMENT 'Tamaño del archivo en bytes',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL COMMENT 'Marca de borrado lógico',

  PRIMARY KEY (id),
  CONSTRAINT fk_business_photos_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_business_photos_size CHECK (size_bytes > 0),

  INDEX idx_business_photos_business_deleted (business_id, deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. tracks: Recorridos GPS manuales y automáticos en Barrancabermeja
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tracks (
  id CHAR(36) NOT NULL COMMENT 'UUID v4 del recorrido',
  mode ENUM('manual', 'automatic') NOT NULL DEFAULT 'manual'
    COMMENT 'Modalidad de captura GPS',
  status ENUM('recording', 'paused', 'completed') NOT NULL DEFAULT 'recording'
    COMMENT 'Estado del ciclo de vida del recorrido',
  started_at DATETIME(3) NOT NULL COMMENT 'Fecha y hora de inicio UTC',
  ended_at DATETIME(3) NULL COMMENT 'Fecha y hora de finalización UTC',
  duration_seconds INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Duración acumulada en segundos',
  distance_meters DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Distancia aproximada en metros',
  point_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Cantidad de puntos GPS válidos',
  color VARCHAR(16) NULL COMMENT 'Color hexadecimal opcional (#RRGGBB) para destacar el tramo en el mapa',
  notes TEXT NULL COMMENT 'Notas del recorrido o sector explorado',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL COMMENT 'Marca de borrado lógico',

  PRIMARY KEY (id),
  CONSTRAINT chk_tracks_distance CHECK (distance_meters >= 0.00),

  INDEX idx_tracks_status_started (status, started_at),
  INDEX idx_tracks_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. track_points: Puntos GPS inmutables (solo inserción) asociados a un recorrido
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS track_points (
  id CHAR(36) NOT NULL COMMENT 'UUID v4 único del punto GPS (clave de deduplicación)',
  track_id CHAR(36) NOT NULL COMMENT 'Recorrido al que pertenece el punto',
  latitude DECIMAL(9,6) NOT NULL COMMENT 'Latitud WGS84',
  longitude DECIMAL(9,6) NOT NULL COMMENT 'Longitud WGS84',
  accuracy_meters DECIMAL(8,2) NULL COMMENT 'Precisión horizontal estimada en metros',
  speed_mps DECIMAL(8,2) NULL COMMENT 'Velocidad en metros por segundo',
  altitude_meters DECIMAL(8,2) NULL COMMENT 'Altitud en metros sobre el nivel del mar',
  heading_degrees DECIMAL(6,2) NULL COMMENT 'Rumbo/dirección en grados (0-360)',
  recorded_at DATETIME(3) NOT NULL COMMENT 'Fecha y hora de captura GPS en el dispositivo',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  CONSTRAINT fk_track_points_track
    FOREIGN KEY (track_id) REFERENCES tracks (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_track_points_latitude CHECK (latitude BETWEEN -90.000000 AND 90.000000),
  CONSTRAINT chk_track_points_longitude CHECK (longitude BETWEEN -180.000000 AND 180.000000),
  CONSTRAINT chk_track_points_accuracy CHECK (accuracy_meters IS NULL OR accuracy_meters >= 0),
  CONSTRAINT chk_track_points_speed CHECK (speed_mps IS NULL OR speed_mps >= 0),
  CONSTRAINT chk_track_points_heading CHECK (
    heading_degrees IS NULL OR (heading_degrees >= 0 AND heading_degrees <= 360)
  ),

  INDEX idx_track_points_track_recorded (track_id, recorded_at),
  INDEX idx_track_points_coords (latitude, longitude)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. visits: Historial de visitas comerciales a establecimientos
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS visits (
  id CHAR(36) NOT NULL COMMENT 'UUID v4 de la visita',
  business_id CHAR(36) NOT NULL COMMENT 'Establecimiento visitado',
  track_id CHAR(36) NULL COMMENT 'Recorrido asociado cuando corresponda',
  visited_at DATETIME(3) NOT NULL COMMENT 'Fecha y hora de la visita UTC',
  latitude DECIMAL(9,6) NULL COMMENT 'Latitud GPS registrada en la visita',
  longitude DECIMAL(9,6) NULL COMMENT 'Longitud GPS registrada en la visita',
  notes TEXT NULL COMMENT 'Observaciones de la visita',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL COMMENT 'Marca de borrado lógico',

  PRIMARY KEY (id),
  CONSTRAINT fk_visits_business
    FOREIGN KEY (business_id) REFERENCES businesses (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_visits_track
    FOREIGN KEY (track_id) REFERENCES tracks (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_visits_latitude CHECK (
    latitude IS NULL OR latitude BETWEEN -90.000000 AND 90.000000
  ),
  CONSTRAINT chk_visits_longitude CHECK (
    longitude IS NULL OR longitude BETWEEN -180.000000 AND 180.000000
  ),

  INDEX idx_visits_business_date (business_id, visited_at),
  INDEX idx_visits_track (track_id),
  INDEX idx_visits_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. sync_receipts: Registro de idempotencia y auditoría de sincronización offline
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sync_receipts (
  operation_id CHAR(36) NOT NULL COMMENT 'UUID v4 de la operación Outbox',
  entity_type ENUM('business', 'business_photo', 'visit', 'track', 'track_point') NOT NULL,
  entity_id CHAR(36) NOT NULL COMMENT 'UUID de la entidad afectada',
  action ENUM('create', 'update', 'delete', 'upload_photo') NOT NULL,
  status ENUM('applied', 'duplicate', 'conflict_resolved', 'rejected') NOT NULL DEFAULT 'applied',
  response_summary JSON NULL COMMENT 'Resumen estructurado del resultado o resolución de conflicto',
  processed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (operation_id),
  INDEX idx_sync_receipts_entity (entity_type, entity_id),
  INDEX idx_sync_receipts_processed (processed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
