import { useEffect } from 'react';
import { registerPlugin } from '@capacitor/core';
import { isCapacitor } from '@/lib/pwa';
import { hasPin } from '@/lib/security';
import { useData } from '@/stores/data';

/**
 * Android: con el PIN activado, Fina se ve en blanco en "apps recientes" y no
 * deja tomar capturas ni grabar la pantalla (nadie ve tus montos de reojo).
 */
interface FinaPrivacyPlugin {
  setSecure(o: { on: boolean }): Promise<void>;
}

const Privacy = registerPlugin<FinaPrivacyPlugin>('FinaPrivacy');

export function useScreenPrivacy() {
  const pinEnabled = useData((s) => s.settings.pinEnabled);
  const ready = useData((s) => s.ready);
  useEffect(() => {
    if (!isCapacitor() || !ready) return;
    void Privacy.setSecure({ on: pinEnabled && hasPin() }).catch(() => {});
  }, [pinEnabled, ready]);
}
