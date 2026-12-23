# Seguridad de Fina

Principio: **cerrado por defecto, mínimo privilegio y nada de contraseñas bancarias.**

## Inicio de sesión
- Firebase Authentication con **Google** o **correo y contraseña**.
- Contraseña mínima de **8 caracteres**, con medidor de fuerza y rechazo de contraseñas comunes.
- **Verificación de correo obligatoria**: con correo y contraseña no se abre ningún dato hasta confirmar el correo (pantalla “Confirma tu correo”, reenviar con espera de 60 s). Las reglas de Firestore también lo exigen (`email_verified`). Las cuentas de Google ya vienen confirmadas.
- **Cambiar contraseña** pide la actual (re-autenticación) y avisa por correo. **Cambiar correo** pide la contraseña y manda un enlace al correo nuevo; el cambio solo se aplica al abrirlo y Firebase avisa al correo anterior para poder deshacerlo.
- **Aviso de inicio de sesión**: la primera vez que tu cuenta entra en un dispositivo nuevo te llega un correo (“Entraste desde Chrome en Android…”).
- Recuperación de contraseña por correo; mensajes de error que no revelan si un correo existe (activar *protección contra enumeración* en Firebase).
- Firebase limita intentos fallidos automáticamente.
- Modo “sin cuenta” opcional: los datos se quedan solo en el dispositivo.

## Reiniciar desde cero y borrar la cuenta
Ajustes → Tus datos. Son acciones que no se pueden deshacer, así que tienen varios candados:
1. Muestra exactamente qué se borra (“1 cuenta, 25 movimientos…”) y ofrece **bajar un respaldo** primero.
2. Hay que **escribir REINICIAR** (o BORRAR).
3. **PIN** del dispositivo, si lo tienes.
4. **Contraseña** (o confirmar con **Google**) para cuentas en la nube.
5. **Código de 6 dígitos al correo** (si el servidor tiene correo configurado): se guarda solo como hash, vence en 10 min, es de un solo uso, se bloquea tras 5 intentos, máx. 5 por hora y 1 por minuto. El servidor lo exige también, no solo la app.
6. **5 segundos para arrepentirte** con botón “Cancelar”.
7. Al reiniciar, una **copia de rescate por 7 días** solo en ese dispositivo (se puede desactivar) para “Recuperar lo que borré”. Se conservan tu cuenta, tu PIN y la apariencia; lo compartido con tu pareja no se toca.
8. Te llega un **correo de aviso** (“Se reinició tu Fina” / “Tu cuenta fue borrada”).

### Activar los correos de seguridad (gratis, sin tarjeta)
Usa una cuenta de Gmail para la app (p. ej. `fina.avisos@gmail.com`):
1. En esa cuenta activa la **verificación en 2 pasos** (myaccount.google.com → Seguridad).
2. Crea una **contraseña de aplicación** (myaccount.google.com/apppasswords) llamada “Fina”.
3. Agrega en GitHub → Settings → Secrets → Actions: `SMTP_USER` (el correo) y `SMTP_PASS` (la contraseña de aplicación de 16 letras). **Nunca** la pegues en el chat ni en el código.
4. Al publicar el Worker se suben solos. `GET /health` mostrará `"mail": true`.
Sin estos secretos todo funciona igual, pero los candados 5 y 8 se omiten (siguen PIN, contraseña o Google, la palabra y la cuenta regresiva). Gmail permite unos 500 correos al día.

## En el dispositivo
- **Bloqueo con PIN**: se guarda solo una huella **PBKDF2-SHA256 con 210,000 vueltas y sal aleatoria** (los PINs de versiones anteriores, con SHA-256, se actualizan solos al entrar). Comparación sin atajos de tiempo. **Huella / Face ID** vía WebAuthn. Se vuelve a pedir tras 1 minuto en segundo plano.
- **Límite de intentos**: tras 5 PINs incorrectos hay que esperar 30 s, luego 1, 5 y 15 min, y después 1 hora por intento. Aplica en la pantalla de bloqueo, en “Reiniciar/Borrar” y al quitar el PIN.
- **Quitar el PIN pide el PIN actual.**
- **Modo discreto** para ocultar montos. Con PIN o modo discreto, el **widget** de Android no muestra montos.
- **Cerrar sesión limpia el dispositivo**: borra la caché sin internet de Firestore (IndexedDB), limpia el widget, cancela los avisos programados (llevan nombres y montos), da de baja el token de notificaciones de esa cuenta y recarga la app.

## Base de datos (`firebase/firestore.rules`)
- Cada usuario solo lee y escribe `users/{su uid}`, y solo con el **correo confirmado**.
- Hogares (pareja): solo integrantes; unirse exige un **código de invitación vigente**; nadie puede expulsar a otro; máx. 8 integrantes.
- `linkCodes` (WhatsApp): el cliente solo puede **crear** su código (vence ≤ 15 min); no puede leerlo ni sobrescribir uno ajeno.
- `waLinks`: inaccesible desde el cliente; solo el servidor.
- Validación de esquema: montos **enteros** en centavos y no negativos, tipos de movimiento permitidos, fechas `YYYY-MM-DD`, tamaños máximos de texto y de documento.
- Todo lo demás: **denegado**.
- **Pruebas automáticas** con el emulador (`pnpm --filter @fina/firebase test:rules`) en cada push.

## Servidor (Cloudflare Worker)
- Webhook de WhatsApp: firma **HMAC-SHA256** (`X-Hub-Signature-256`) verificada en tiempo constante; mensajes sin firma → 401.
- **Idempotencia** por id de mensaje (KV 48 h) y **límite de frecuencia** por número (20/min) y por usuario de la API (60/min).
- Teléfonos guardados como **hash SHA-256 con sal**; textos originales de WhatsApp y correos se **borran a los 30 días**.
- API de la app: exige **ID token de Firebase** verificado (firma RS256, emisor, audiencia y vigencia); **CORS** solo para los orígenes permitidos.
- Secretos solo en **Wrangler / GitHub Secrets**, nunca en el repositorio (`.env.example` sin valores).
- Borrar cuenta: elimina en cascada datos, vínculo de WhatsApp y el usuario de Auth (con código por correo si está configurado).
- Reiniciar: borra los datos de `users/{uid}` excepto dispositivos de notificaciones y ajustes de apariencia/seguridad.
- Correo saliente por **SMTP con TLS** (puerto 465) a través de `cloudflare:sockets`; direcciones validadas contra inyección de encabezados.

## Web
- **CSP** definida en un solo lugar (`apps/web/src/csp.ts`): sin scripts en línea ni `eval` (Zod corre en modo `jitless`), `object-src 'none'`, `base-uri 'self'`, solo los orígenes de Firebase/Google, el Worker, el tipo de cambio y GitHub.
  - **GitHub Pages**: va como `<meta>` en `index.html` (se compila con `WEB_CSP=1`).
  - **Firebase Hosting**: el mismo texto como encabezado, más `frame-ancestors 'none'`. Una prueba revisa que las dos copias sean iguales.
  - Las pruebas e2e de CI corren **con** la CSP y fallan si el navegador bloquea algo.
- Encabezados en Firebase Hosting: **HSTS**, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Sin dependencias de terceros en tiempo de ejecución fuera de Firebase. Las dependencias con avisos de seguridad se fijan a versiones corregidas (`pnpm.overrides` en `package.json`); lo que queda en `pnpm audit` son herramientas de desarrollo que no se incluyen en la app.

## Android
- **Solo HTTPS** (`network_security_config.xml`): tráfico sin cifrar prohibido y solo certificados del sistema (un certificado instalado por el usuario o por malware no puede interceptar).
- **Sin respaldos**: `allowBackup=false` y `data_extraction_rules.xml` excluyen todo de los respaldos en la nube y de la copia entre teléfonos (datos financieros y tokens de sesión no salen del teléfono).
- **Pantalla protegida con PIN** (`FLAG_SECURE`): en blanco en “apps recientes”, sin capturas ni grabación.
- Depuración del WebView desactivada en producción; `allowMixedContent` apagado.
- Componentes no exportados (widget, lector de notificaciones, FileProvider). El FileProvider solo comparte la **caché privada** (exportaciones y la actualización), no el almacenamiento del teléfono.
- **Actualizaciones dentro de la app** (`UpdaterPlugin.java`), sin navegador:
  1. Descarga solo por HTTPS y solo de `github.com` (y su almacenamiento de Releases), siguiendo redirecciones una por una. Límite de 200 MB.
  2. Si GitHub publica la huella SHA-256 del archivo, la compara.
  3. Antes de instalar revisa el APK: mismo paquete `mx.fina.app`, versión **más nueva** y **certificado de firma igual** al de la app instalada. Si algo no cuadra, borra el archivo.
  4. Abre el instalador del sistema; Android vuelve a exigir la misma firma.
  - Si la app vino de **Google Play**, no busca actualizaciones en GitHub. El `.aab` para Play se compila **sin** el permiso `REQUEST_INSTALL_PACKAGES`.
- Lector de notificaciones **opcional**, con pantalla de privacidad previa y **lista blanca** de apps bancarias; procesa en el teléfono.
- APK firmado con llave guardada en GitHub Secrets.
- **Tarjetas por NFC** (opcional, solo cuando tú tocas “Acercar tarjeta”): se leen únicamente los datos públicos que la tarjeta da a cualquier terminal, con una consulta de $0 y sin PIN. El número completo se usa solo en memoria del código nativo (`EmvReader.java`) para sacar los **últimos 4 dígitos** y se borra al instante; nunca llega a la app web, ni se guarda, ni se envía. No se lee el nombre del titular y el CVV no viaja por NFC. Probado con tarjetas simuladas (`EmvReaderTest.java`).

## Recomendado (gratis) al activar Firebase
- Pasos detallados para el dueño en [GUIA-DUENO.md → Seguridad](GUIA-DUENO.md#seguridad): verificación en 2 pasos, reglas de rama, Dependabot y escaneo de secretos, política de contraseñas y protección contra enumeración, restricción de la clave web.
- **App Check** con reCAPTCHA (Firebase → App Check): bloquea clientes que no sean tu app.
- Alertas de presupuesto en Google Cloud (aunque el plan Spark no cobra).
- Revisar mensualmente Authentication → Usuarios y los registros del Worker.

## Pendiente / mejoras de seguridad
- Autenticación de dos factores (requiere Identity Platform, que pide tarjeta para activarse).
- Revisión legal del aviso de privacidad (LFPDPPP).
