import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.swordforge100.app',
  appName: 'SWORD FORGE 100',
  webDir: 'dist',
  backgroundColor: '#0b0d14',
  // Production uses 100% offline local bundle (no server.url)
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      launchAutoHide: true,
      backgroundColor: '#0b0d14',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b0d14',
    },
  },
};

export default config;
