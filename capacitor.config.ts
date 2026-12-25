import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.chinmayykashyap.arc616',
  appName: 'ARC 616',
  webDir: 'dist',
  backgroundColor: '#0B0D0F',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0B0D0F',
    },
  },
};

export default config;
