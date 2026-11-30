import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lac.crimecity',
  appName: 'Los Angeles Crimes',
  webDir: 'dist',
  backgroundColor: '#0b0e14',
  android: {
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
