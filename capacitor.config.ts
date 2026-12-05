import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vanguard.safetyshoe',
  appName: 'Vanguard Safety',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#142544',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#142544',
    },
  },
};

export default config;
