# Guía del dueño de Fina

Esta guía es para ti, sin tecnicismos. Todo lo que aparece aquí es **gratis y sin tarjeta de crédito**. La primera parte (pasos 1 a 5) deja Fina **publicada con inicio de sesión de Google, datos en la nube y en el teléfono, y funcionando sin internet**. Después solo faltan las actualizaciones, que se publican solas.

| Paso | Qué activa | Tiempo |
|---|---|---|
| [1. Unir el Pull Request](#1-unir-el-pull-request-y-activar-la-página) | La app publicada en internet | 5 min |
| [2. Crear Firebase](#2-crear-firebase-cuentas-y-nube) | Inicio de sesión con Google y la base de datos en la nube | 15 min |
| [3. Conectar la app con Firebase](#3-conectar-la-app-con-firebase-variables-de-github) | Que la web y la app de Android usen tu Firebase | 10 min |
| [4. Llave de Android y huella SHA-1](#4-llave-de-android-y-huella-sha-1) | Entrar con Google dentro de la app de Android y actualizar sin desinstalar | 10 min |
| [5. Publicar y probar](#5-publicar-y-probar-en-tus-teléfonos) | Todo funcionando en web, Android y iPhone | 15 min |
| [6. Cloudflare](#6-cloudflare-servidor-gratuito) (opcional) | Recordatorios con la app cerrada, IA, correos | 15 min |
| [7. WhatsApp](#7-whatsapp-bot) (opcional) | El bot de WhatsApp | 30 min |

> Las consolas de Google pueden aparecerte en inglés. Pongo el nombre en español y, entre paréntesis, en inglés.

---

## 1. Unir el Pull Request y activar la página

1. En GitHub abre tu repositorio **MATICHssj/EconomyLaw** → pestaña **Pull requests** → abre el de Fina.
2. Baja hasta el final y toca el botón verde **“Merge pull request”** → **“Confirm merge”**. (O dime “une el PR” y lo hago yo.)
3. Ve a **Settings** (Configuración) del repositorio → menú izquierdo **Pages** → en **“Source”** elige **“GitHub Actions”**. No hay que guardar nada más.
4. Ve a la pestaña **Actions**. Verás “Publicar web” y “APK de Android” trabajando (círculo amarillo). Espera a que queden en verde ✅ (3 a 8 minutos).
5. Tu app queda en **`https://matichssj.github.io/EconomyLaw/`** y la página de descarga en **`https://matichssj.github.io/EconomyLaw/descargar/`**.

En este punto la app ya funciona, pero **sin cuenta** (cada teléfono guarda lo suyo). Los pasos 2 a 4 activan Google y la nube.

---

## 2. Crear Firebase (cuentas y nube)

Firebase es el servicio gratuito de Google que guarda las cuentas y los datos. El plan **Spark** es gratis y no pide tarjeta.

**2.1 Crear el proyecto**
1. Entra a <https://console.firebase.google.com> con tu cuenta de Google.
2. Toca **“Crear un proyecto”** (*Create a project*). Nombre: **Fina**. Debajo del nombre aparece el **ID del proyecto** (por ejemplo `fina-1a2b3`). **Anótalo**: lo vas a usar varias veces. En esta guía lo llamo `<ID>`.
3. Cuando pregunte por Gemini y Google Analytics, **desactívalos** (no hacen falta) → **Crear proyecto** → **Continuar**.

**2.2 Activar “Entrar con Google”**
1. Menú izquierdo **Compilación → Authentication** (*Build → Authentication*) → **Comenzar** (*Get started*).
2. Pestaña **Método de acceso** (*Sign-in method*) → **Google** → mueve el interruptor a **Habilitar** (*Enable*).
3. **Nombre público del proyecto** (*Public-facing name*): escribe **Fina** (es lo que verá la gente en la ventana de Google). **Correo de asistencia** (*Support email*): elige tu correo → **Guardar**.
4. Vuelve a tocar **Google** en la lista y abre **“Configuración del SDK web”** (*Web SDK configuration*). Copia el **ID de cliente web** (*Web client ID*): es un texto largo que termina en `.apps.googleusercontent.com`. **Guárdalo** para el paso 3 (no es secreto).

**2.3 Activar “Entrar con correo”** (para quien no quiera usar Google)
1. En **Método de acceso** toca **Agregar proveedor nuevo** → **Correo electrónico/contraseña** → activa solo el **primer** interruptor → **Guardar**.

**2.4 Dominios autorizados**
1. Pestaña **Configuración** (*Settings*) de Authentication → **Dominios autorizados** (*Authorized domains*) → **Agregar dominio** → escribe `matichssj.github.io` → **Agregar**.
2. Ya vienen `localhost`, `<ID>.firebaseapp.com` y `<ID>.web.app`: déjalos.

**2.5 Crear la base de datos**
1. Menú **Compilación → Firestore Database** → **Crear base de datos**.
2. Si pregunta la edición, elige **Standard**. Ubicación: **nam5 (United States)**. Modo: **producción** (*production mode*) → **Crear**.

**2.6 Registrar la app web**
1. Arriba a la izquierda toca ⚙️ → **Configuración del proyecto** (*Project settings*) → pestaña **General** → baja a **Tus apps** → ícono **`</>`** (Web).
2. Apodo: **Fina web**. Marca **“Configurar también Firebase Hosting”** → **Registrar app**.
3. Te muestra un bloque `const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." }`. **Copia esos 6 datos** (no son secretos: los protegen las reglas). Toca **Siguiente** hasta **Continuar a la consola** (no instales nada de lo que sugiere).

**2.7 Registrar la app de Android**
1. En la misma página **Tus apps** → **Agregar app** → ícono de **Android**.
2. **Nombre del paquete** (*Android package name*): `mx.fina.app` (exactamente así). Apodo: **Fina Android**. El campo **SHA-1** déjalo vacío por ahora (lo llenas en el paso 4) → **Registrar app**.
3. Te ofrece descargar `google-services.json`: **no hace falta**. Toca **Siguiente**, **Siguiente** y **Continuar a la consola**.

**2.8 Cuenta de servicio (para que GitHub publique las reglas de seguridad)**
1. ⚙️ → **Configuración del proyecto** → pestaña **Cuentas de servicio** (*Service accounts*) → **Generar nueva clave privada** → **Generar clave**. Se descarga un archivo `.json`.
2. **Este archivo SÍ es secreto.** Va solo en GitHub Secrets (paso 3). **Nunca** pegues el `.json` de la cuenta de servicio en el chat: ese va solo en GitHub Secrets.
3. Dale permiso de publicar: abre <https://console.cloud.google.com/iam-admin/iam> (arriba elige tu proyecto **Fina**). Busca la fila que dice `firebase-adminsdk-…@<ID>.iam.gserviceaccount.com` → toca el lápiz ✏️ → **Agregar otro rol** → busca y elige **“Administrador de Firebase”** (*Firebase Admin*) → **Guardar**.

---

## 3. Conectar la app con Firebase (variables de GitHub)

En GitHub: tu repositorio → **Settings** → menú **Secrets and variables → Actions**.

**3.1 Variables** (pestaña **Variables** → botón **New repository variable**; una por una, nombre exacto y valor):

| Nombre | Valor (de dónde sale) |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` del paso 2.6 |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` del paso 2.6 (`<ID>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` del paso 2.6 (`<ID>`) |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` del paso 2.6 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` del paso 2.6 |
| `VITE_FIREBASE_APP_ID` | `appId` del paso 2.6 |
| `VITE_GOOGLE_WEB_CLIENT_ID` | El **ID de cliente web** del paso 2.2 (termina en `.apps.googleusercontent.com`) |
| `VITE_FIREBASE_VAPID_KEY` | *(opcional, avisos en la web)* Firebase ⚙️ → **Cloud Messaging** → *Configuración web* → **Generar par de claves** → copia la clave |

Copia los valores **sin comillas** y sin espacios al final.

**3.2 Secreto** (pestaña **Secrets** → **New repository secret**):

| Nombre | Valor |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Abre el `.json` del paso 2.8 con el Bloc de notas, copia **todo** (desde `{` hasta `}`) y pégalo. Luego **borra el archivo** de tu computadora. |

> Atajo: los datos de los pasos 2.2 y 2.6 son públicos. Si prefieres, pégamelos en el chat y yo los pongo en `apps/web/src/app.public.json`. El `.json` de la cuenta de servicio **nunca** va en el chat.

---

## 4. Llave de Android y huella SHA-1

La **llave** firma la app de Android. Sirve para dos cosas:
- que cada versión nueva **se instale encima** de la anterior sin perder datos, y
- que **“Iniciar sesión con Google” funcione dentro de la app** (Google solo confía en apps firmadas con una llave que registraste).

Se hace **una sola vez** en tu computadora. Necesitas **Java**: si no lo tienes, instala el JDK gratis de <https://adoptium.net> (botón “Latest LTS Release”).

**4.1 Crear la llave**

*Mac o Linux* (Terminal), desde la carpeta del repositorio:
```bash
bash scripts/crear-llave-android.sh
```
Te pide una contraseña (mínimo 8 caracteres, **anótala en un lugar seguro**), crea `~/fina-llave.keystore` y te muestra al final las **huellas SHA1 y SHA256**.

*Windows* (PowerShell):
```powershell
keytool -genkeypair -v -keystore "$HOME\fina-llave.keystore" -alias fina -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Fina, O=Fina, C=MX"
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\fina-llave.keystore")) | Set-Content "$HOME\fina-llave.keystore.base64.txt"
keytool -list -v -keystore "$HOME\fina-llave.keystore" -alias fina
```
El primer comando pide la contraseña dos veces. El último muestra las líneas **SHA1:** y **SHA256:**.

**4.2 Guardar la llave en GitHub** (Settings → Secrets and variables → Actions → **Secrets** → New repository secret):

| Nombre | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Todo el contenido del archivo `fina-llave.keystore.base64.txt` |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña que elegiste |
| `ANDROID_KEY_ALIAS` | `fina` |
| `ANDROID_KEY_PASSWORD` | La misma contraseña |

Después **borra el archivo `.base64.txt`**. El archivo `fina-llave.keystore` **guárdalo en un lugar seguro** (por ejemplo tu Google Drive personal): si lo pierdes, no podrás publicar actualizaciones de la misma app. Nunca lo subas al repositorio ni lo pegues en un chat.

**4.3 Registrar la huella en Firebase**
1. Firebase ⚙️ → **Configuración del proyecto** → **General** → en **Tus apps** elige **Fina Android (mx.fina.app)**.
2. **Agregar huella digital** (*Add fingerprint*) → pega la **SHA1** (formato `7F:45:9A:…`) → **Guardar**.
3. Repite con la **SHA256**.

Las huellas **no son secretas** (puedes pegármelas si necesitas ayuda). Si algún día ya tienes la llave y solo quieres ver la huella, corre otra vez `bash scripts/crear-llave-android.sh`: detecta la llave y te la muestra.

---

## 5. Publicar y probar en tus teléfonos

**5.1 Publicar**
1. GitHub → **Actions** → a la izquierda **“Publicar web”** → botón **Run workflow** → rama `main` → **Run workflow**.
2. Igual con **“APK de Android”** → **Run workflow**.
3. Espera a que los dos queden en verde ✅. “Publicar web” también sube las **reglas de seguridad** de la base de datos.
4. Ahora la web está en dos lugares (es la misma app): `https://matichssj.github.io/EconomyLaw/` y `https://<ID>.web.app`.

**5.2 Probar en la computadora**
1. Abre `https://<ID>.web.app`. Debe aparecer **“Inicia sesión”**.
2. Toca **Continuar con Google** → se abre la ventana de Google con **todas tus cuentas** → elige una → entras a la bienvenida.
3. Anota algo (“tacos 120”).

**5.3 Probar en Android**
1. En el teléfono abre la página. Arriba aparece **“Instala la app de Android”** → **Instalar** (o entra a `…/descargar/`).
2. **Descargar Fina para Android** → abre `fina.apk` → si pregunta, **Configuración → Permitir de esta fuente** → **Instalar** → **Abrir**. (Si sale Play Protect: **Más detalles → Instalar de todas formas**.)
3. Es una **app de verdad**: tiene su ícono, abre sola y **no depende de Chrome**. No uses “Instalar app” del menú de Chrome: eso crea un acceso al navegador, no la app.
4. Toca **Continuar con Google** → aparece el **selector de cuentas del teléfono** → elige la misma cuenta → ves los “tacos 120” que anotaste en la computadora.

**5.4 Probar en iPhone**
1. Abre la página en **Safari** → **Compartir** (cuadrito con flecha; en iOS más nuevo está en el menú `···`) → **Agregar a pantalla de inicio** → deja activado **“Abrir como app web”** → **Agregar**.
2. Abre Fina desde su ícono (abre en su propia ventana, sin la barra de Safari) → **Continuar con Google**.
3. Recomendado para iPhone: usa la dirección `https://<ID>.web.app` (ver 5.6).

**5.5 Probar sin internet**
1. Con la app abierta y con sesión iniciada, pon el teléfono en **modo avión**.
2. Cierra y vuelve a abrir Fina: abre igual. Anota “elote 25”: se guarda al momento.
3. Quita el modo avión: en segundos “elote 25” aparece también en la computadora.

**5.6 Mejora para iPhone (recomendada)**
Safari protege mucho la privacidad y a veces bloquea el regreso de Google cuando la app vive en un dominio distinto al de Firebase. Para evitarlo, haz que el inicio de sesión use tu misma dirección `web.app`:
1. Abre <https://console.cloud.google.com/apis/credentials> (proyecto **Fina**) → en **IDs de clientes de OAuth 2.0** abre **“Web client (auto created by Google Service)”**.
2. En **URIs de redireccionamiento autorizados** → **Agregar URI** → `https://<ID>.web.app/__/auth/handler` → **Guardar**.
3. En GitHub cambia la variable `VITE_FIREBASE_AUTH_DOMAIN` a `<ID>.web.app` y vuelve a correr **“Publicar web”** y **“APK de Android”**.
4. Comparte con la gente la dirección `https://<ID>.web.app` (y `https://<ID>.web.app/descargar/` para instalar).

**Listo: Fina está publicada.** Lo que sigue son solo actualizaciones.

---

## Cómo se publican las actualizaciones

1. Me pides el cambio en el chat (“agrega X”, “arregla Y”).
2. Yo lo programo, lo pruebo y lo subo a una rama con su Pull Request.
3. Tú lo unes (**Merge pull request**), o me dices “únelo”.
4. GitHub publica solo:
   - **Web y iPhone**: en 3 a 5 minutos. La app muestra “Hay una versión nueva → Actualizar”.
   - **Android**: sale un `fina.apk` nuevo en Releases. La app avisa “Hay versión nueva” y se instala **encima**, sin perder nada (gracias a la llave del paso 4).
5. Los datos de la gente **no se tocan** en una actualización: viven en su cuenta (nube) y en su teléfono.

**Reiniciar desde cero** sigue disponible para cada persona en **Ajustes → Tus datos → Reiniciar desde cero**. Pide confirmación fuerte, da 5 segundos para arrepentirse y puede guardar una copia de rescate por 7 días.

---

## 6. Cloudflare (servidor gratuito)

1. Crea una cuenta en <https://dash.cloudflare.com/sign-up> (gratis, sin tarjeta).
2. **Workers & Pages → KV → Create namespace** → nombre `fina`. Copia su **ID**.
3. **Mi perfil → API Tokens → Create Token** → plantilla **“Edit Cloudflare Workers”** → Continuar → Crear. Copia el token (solo se ve una vez).
4. Tu **Account ID** está en la barra derecha de “Workers & Pages”.
5. En GitHub:
   - **Secrets**: `CLOUDFLARE_API_TOKEN` (paso 3) y `PHONE_HASH_SALT` (inventa 30 letras y números al azar).
   - **Variables**: `CLOUDFLARE_ACCOUNT_ID`, `WORKER_KV_ID` (paso 2), `FIREBASE_PROJECT_ID`, `APP_URL` (`https://<tu-proyecto>.web.app`), `ALLOWED_ORIGINS` (`https://<tu-proyecto>.web.app,https://matichssj.github.io`).
6. Actions → “Publicar servidor” → **Run workflow**. Al terminar, tu servidor queda en `https://fina-api.<tu-subdominio>.workers.dev`. Ábrelo y agrega `/health`: debe decir `"ok": true`.
7. Crea la variable `VITE_WORKER_URL` con esa dirección y vuelve a correr “Publicar web”.

Con esto se activan: recordatorios de pago con la app cerrada (9:00 a. m.), resumen semanal, IA para tickets y categorías, y borrar cuenta en cascada.

**Correos del banco (opcional, requiere un dominio):** si tienes un dominio (cuesta ~$200 MXN/año), agrégalo a Cloudflare → **Email → Email Routing** → *Catch-all* → **Send to a Worker: fina-api**. Crea la variable `VITE_EMAIL_DOMAIN` con tu dominio. Cada usuario verá su dirección única en Ajustes.

---

## 7. WhatsApp (bot)

Los mensajes que el bot **responde** dentro de 24 h de que el usuario escribió son gratis. Fina nunca manda publicidad.

1. Entra a <https://developers.facebook.com> → **Mis apps → Crear app** → tipo **“Otro” → “Empresa” (Business)**.
2. En la app, agrega el producto **WhatsApp** → **Configuración de la API**. Meta te da un **número de prueba** y su **Phone Number ID**.
3. **Token permanente**: en <https://business.facebook.com> → Configuración del negocio → **Usuarios del sistema** → Agregar (rol Admin) → **Generar token** → elige tu app → permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
4. **App Secret**: en la app de Meta → Configuración → Básica → **Clave secreta de la app** → Mostrar.
5. En GitHub **Secrets**: `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_PHONE_NUMBER_ID` y `WHATSAPP_VERIFY_TOKEN` (inventa una palabra larga). Corre “Publicar servidor”.
6. En Meta → WhatsApp → **Configuración → Webhook → Editar**: URL `https://fina-api.<tu-subdominio>.workers.dev/whatsapp/webhook` y el mismo `WHATSAPP_VERIFY_TOKEN`. Luego **Suscribirse** al campo `messages`.
7. Variable `VITE_WHATSAPP_NUMBER` con el número del bot (con lada, sin +, ej. `5215512345678`) y vuelve a publicar la web.
8. Prueba: en la app → Más → WhatsApp → Vincular.

Para usar tu propio número en lugar del de prueba, agrégalo en Meta → WhatsApp → Números de teléfono (requiere verificar el negocio).

---

## 8. Publicar en las tiendas (cuando quieras)

La app ya funciona instalada desde el APK (Android, app de verdad) y desde Safari (iPhone, “Agregar a pantalla de inicio”). Las tiendas son opcionales y **tienen costo**.

Sobre iPhone: Apple no deja instalar apps fuera de su tienda. La forma gratis es la de Safari (paso 5.4): queda con su ícono, abre en su propia ventana y funciona sin internet. Para que aparezca en el App Store como app nativa hace falta la cuenta de Apple Developer (99 USD al año) y compilarla en una Mac (o en GitHub Actions con macOS); cuando la tengas, me dices y preparo esa versión.

| | Google Play | App Store (iPhone) |
|---|---|---|
| Cuenta | Pago único de 25 USD | 99 USD al año (Apple Developer Program) |
| Qué se sube | Archivo `.aab` (`./gradlew bundleRelease`, firmado con tu llave del paso 4) | Proyecto iOS de Capacitor (`npx cap add ios`), compilado en una Mac con Xcode o en un servicio en la nube con Mac |
| Revisión | Horas a pocos días | 1 a 3 días |
| Requisitos | Ficha con capturas, aviso de privacidad (ya hay borrador) | Lo mismo + revisión más estricta |

Cuando la app esté publicada, pon los enlaces en `apps/web/src/app.public.json` (`appStoreUrl`, `playStoreUrl`) o pídemelo: la página **Instalar** de la app mandará a cada quien a su tienda en lugar del APK.

---

## Cambiar nombre, colores o textos

- Nombre, eslogan y paletas: `packages/core/src/brand.ts` (y `name`/`short_name` en `apps/web/vite.config.ts`).
- Ícono de la app: `apps/web/scripts/icons.mjs` y `apps/web/scripts/android-icons.mjs`.
- Íconos dentro de la app (líneas sencillas): `apps/web/src/components/icons.tsx`. En Ajustes → Apariencia → Íconos se puede volver a los emojis.
- Lecciones de “Aprende”: `apps/web/src/features/academy/lessons.ts`.
- Categorías por defecto y palabras clave: `packages/core/src/categories.ts` y `packages/parser/src/dictionary.ts`.

Pídemelo y lo cambio yo.

---

## Costos y límites (todo $0)

| Servicio | Plan gratis | Límite que importa |
|---|---|---|
| GitHub (código, Actions, Pages, Releases) | Gratis (repo público) | 2,000 min/mes de Actions en repos privados; ilimitado en públicos |
| Firebase Spark | Gratis, sin tarjeta | Firestore: 50,000 lecturas y 20,000 escrituras **por día**, 1 GB. Auth: ilimitado con correo/Google |
| Firebase Cloud Messaging | Gratis | Sin límite práctico |
| Cloudflare Workers | Gratis | 100,000 solicitudes/día, 10 ms de CPU por solicitud |
| Workers KV | Gratis | 100,000 lecturas y 1,000 escrituras por día |
| Workers AI | Gratis | ~10,000 “neuronas”/día (cientos de notas de voz o tickets) |
| WhatsApp Cloud API | Gratis | Respuestas dentro de 24 h gratis; mensajes iniciados por el negocio se cobran (Fina no los usa) |
| Dominio para correos | **Opcional, de pago** | ~$200 MXN/año |
| Agregador bancario (Belvo) | **De pago, apagado** | Contrato empresarial; ver `packages/bank-profiles/src/connectors.ts` |

Con unos cientos de usuarios activos todo sigue en $0. Si algún día creces, el primer límite será Firestore (lecturas diarias).

---

## Si algo falla

| Síntoma | Qué revisar |
|---|---|
| “Este dominio no está autorizado” al entrar con Google | Firebase → Authentication → Configuración → Dominios autorizados (paso 2.4). |
| En la app de Android: “Google no reconoce esta versión de la app” | Falta la huella SHA-1 de tu llave en Firebase (paso 4.3), o el APK se compiló antes de crear la llave: vuelve a correr “APK de Android” e instala el nuevo. |
| En la app de Android: “Entrar con Google en la app aún no está listo” | Falta la variable `VITE_GOOGLE_WEB_CLIENT_ID` (paso 3.1). Agrégala y vuelve a correr “APK de Android”. |
| En la app de Android: “No hay una cuenta de Google en este teléfono” | En el teléfono: Ajustes → Cuentas → Agregar cuenta → Google. O entra con tu correo. |
| Google dice “redirect_uri_mismatch” | Hiciste el paso 5.6 a medias: revisa que la URI `https://<ID>.web.app/__/auth/handler` esté guardada en el cliente web. |
| Google dice “Acceso bloqueado: esta app está en modo de prueba” | <https://console.cloud.google.com/auth/audience> → **Publicar app** (*Publish app*). Con correo y perfil no hace falta verificación. |
| Entras pero sale “No tienes permiso para esa acción” | Las reglas de la base de datos no se publicaron. Revisa en Actions que “Publicar web” → *Publicar reglas* esté en verde (paso 2.8, rol “Administrador de Firebase”). Atajo: Firebase → Firestore Database → **Reglas**, pega el contenido de `firebase/firestore.rules` y toca **Publicar**. |
| “Publicar en Firebase Hosting” sale en rojo | No pasa nada grave: la web sigue en GitHub Pages. Revisa el rol del paso 2.8. |
| El APK no se instala encima del anterior | El anterior era de prueba (sin llave). Desinstálalo una vez e instala el nuevo; desde ahí ya se instalan encima. |
| La web no cambia después de unir cambios | Actions → “Publicar web” en verde; en el celular, cierra y abre la app (se actualiza sola). |
| El bot no contesta | `…workers.dev/health` debe decir `whatsapp: true`; en Meta, el webhook suscrito a `messages`; revisa los registros en Cloudflare → Workers → fina-api → Logs. |
| No llegan notificaciones | Ajustes → Notificaciones → Activar; en iPhone la app debe estar instalada en la pantalla de inicio. |
| Algo raro con los datos | Ajustes → Exportar (JSON) y mándamelo. |

Siempre puedes escribirme: “Claude, X no funciona” con una captura, y lo arreglo.
