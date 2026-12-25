import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.chinmayykashyap.arc616',
  appName: 'ARC 616',
  webDir: 'dist',
  backgroundColor: '#0B0D0F',
  server: {
    url: 'https://chinmayykashyap-git.github.io/ARC616/',
    androidScheme: 'https',
    allowNavigation: [
      'chinmayykashyap-git.github.io',
      '*.supabase.co',
      'accounts.google.com',
    ],
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#0B0D0F',
    },
  },
};

export default config;
