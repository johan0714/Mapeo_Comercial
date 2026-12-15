/**
 * Construye el enlace oficial multiplataforma de Google Maps Directions.
 * - En Android (APK Capacitor y Chrome) abre la app nativa de Google Maps con la ruta lista.
 * - En iPhone abre Google Maps (si está instalado) o la vista web de rutas.
 * - En computador abre Google Maps en una pestaña nueva.
 */
export function buildGoogleMapsDirectionsUrl(
  latitude: number,
  longitude: number,
  travelMode: 'driving' | 'two-wheeler' | 'walking' = 'driving',
): string {
  const lat = Number(latitude).toFixed(6);
  const lng = Number(longitude).toFixed(6);
  const params = new URLSearchParams({
    api: '1',
    destination: `${lat},${lng}`,
    travelmode: travelMode,
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function openGoogleMapsRoute(
  latitude: number,
  longitude: number,
): void {
  const url = buildGoogleMapsDirectionsUrl(latitude, longitude, 'driving');
  window.open(url, '_blank', 'noopener,noreferrer');
}
