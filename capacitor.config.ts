import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.org.galaxyrootexplore',
  appName: 'Galaxy Root Explore',
  webDir: 'dist',
  backgroundColor: '#07101f',
  android: {
    allowMixedContent: false,
  },
};

export default config;
