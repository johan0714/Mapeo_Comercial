import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mapamoto.barrancabermeja',
  appName: 'Mapa Moto',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    Geolocation: {
      // Las descripciones y permisos nativos de fondo se configuran en AndroidManifest.xml e Info.plist (ver docs/mobile-gps.md)
    },
  },
};

export default config;
