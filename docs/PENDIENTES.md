# Pendientes y mejoras futuras

## Para activar (solo el dueño puede)
Pasos detallados en [GUIA-DUENO.md](GUIA-DUENO.md):
- [ ] §1 Unir el Pull Request y activar GitHub Pages.
- [ ] §2 Crear el proyecto de Firebase: Google + correo, Firestore, app web, app Android (`mx.fina.app`), cuenta de servicio con rol “Administrador de Firebase”.
- [ ] §3 Variables de GitHub (`VITE_FIREBASE_*`, `VITE_GOOGLE_WEB_CLIENT_ID`) y secreto `FIREBASE_SERVICE_ACCOUNT`.
- [ ] §4 Llave de firma del APK y huellas SHA-1/SHA-256 en Firebase.
- [ ] §5 Correr “Publicar web” y “APK de Android”, probar en web, Android, iPhone y sin internet; mejora de iPhone (dominio `web.app`).
- [ ] Seguridad (S.1–S.5): verificación en 2 pasos en Google y GitHub, proteger la rama `main`, avisos de Dependabot y de secretos, política de contraseñas en Firebase, respaldo de la llave de Android.
- [ ] §6 Cuenta de Cloudflare + token (opcional).
- [ ] §7 App de Meta para WhatsApp (opcional).
- [ ] Revisar con un abogado el aviso de privacidad y los términos.

## Siguientes mejoras sugeridas
- Atajo de iPhone (Shortcuts) para anotar desde la pantalla de inicio.
- **App Check** de Firebase (Play Integrity + reCAPTCHA) cuando haya más usuarios.
- Importar estados de cuenta en **PDF** (pdf.js en el navegador).
- Precios automáticos de CETES/acciones/cripto en Inversiones.
- Reto de ahorro de 52 semanas y logros con insignias.
- Planeador de aguinaldo/PTU interactivo.
- Modo negocio pequeño con reporte separado (#negocio ya existe).
- Pruebas e2e automáticas en CI con Playwright y Lighthouse ≥ 90.
- Traducción a inglés (los textos ya están centralizados por pantalla).

## Crecimiento (de pago, decisión del dueño)
- **Agregador bancario** (Belvo u otro): conexión automática con bancos. Interfaz lista en `packages/bank-profiles/src/connectors.ts`.
- **Google Play** (pago único de 25 USD) y **App Store** (99 USD/año).
- **Versión Pro**: asistente IA ilimitado, modo familia y CFDI; interruptor `PRO_ENFORCED` en `packages/core/src/features.ts`.
- Dominio propio para la web y los correos del banco (~$200 MXN/año).
