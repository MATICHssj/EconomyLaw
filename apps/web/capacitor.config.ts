import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'mx.fina.app',
  appName: 'Fina',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // Entrar con Google desde la app de Android (selector de cuentas del teléfono).
    // Solo Google: Facebook, Apple y X no se incluyen en el APK.
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_fina',
      iconColor: '#4f46e5',
    },
  },
};

export default config;
