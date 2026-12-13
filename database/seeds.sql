-- =============================================================================
-- Semillas opcionales de prueba local para desarrollo (Barrancabermeja)
-- Ejecutar únicamente en entornos de prueba, no en producción.
-- =============================================================================

USE mapa_moto;

INSERT IGNORE INTO businesses (
  id,
  name,
  category,
  address,
  phone,
  description,
  latitude,
  longitude,
  location_source,
  status,
  version
) VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Ejemplo Motorepuestos Centro',
  'Repuestos generales',
  'Calle 49 # 10-25, Sector Comercial',
  '300 000 0000',
  'Registro de ejemplo para pruebas iniciales en desarrollo.',
  7.065300,
  -73.854700,
  'imported',
  'pending',
  1
);
