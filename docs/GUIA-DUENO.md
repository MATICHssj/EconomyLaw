# Guía del dueño de Fina

Esta guía es para ti, sin tecnicismos. Todo lo que aparece aquí es **gratis y sin tarjeta de crédito**. La primera parte (pasos 1 a 5) deja Fina **publicada con inicio de sesión de Google, datos en la nube y en el teléfono, y funcionando sin internet**. Después solo faltan las actualizaciones, que se publican solas.

| Paso | Qué activa | Tiempo |
|---|---|---|
| [1. Unir el Pull Request](#1-unir-el-pull-request-y-activar-la-página) | La app publicada en internet | 5 min |
| [2. Crear Firebase](#2-crear-firebase-cuentas-y-nube) | Inicio de sesión con Google y la base de datos en la nube | 15 min |
| [3. Conectar la app con Firebase](#3-conectar-la-app-con-firebase-variables-de-github) | Que la web y la app de Android usen tu Firebase | 10 min |
| [4. Llave de Android y huella SHA-1](#4-llave-de-android-y-huella-sha-1) | Entrar con Google dentro de la app de Android y actualizar sin desinstalar | 10 min |
| [5. Publicar y probar](#5-publicar-y-probar-en-tus-teléfonos) | Todo funcionando en web, Android y iPhone | 15 min |
| [Seguridad de tus cuentas](#seguridad) (muy recomendado) | Que nadie más pueda entrar a tu GitHub, Google o Firebase | 15 min |
| [6. Cloudflare](#6-cloudflare-servidor-gratuito) (opcional) | Recordatorios con la app cerrada, IA, correos | 15 min |
| [7. WhatsApp](#7-whatsapp-bot) (opcional) | El bot de WhatsApp | 30 min |

> Las consolas de Google pueden aparecerte en inglés. Pongo el nombre en español y, entre paréntesis, en inglés.

---

> **Solo la web (lo más rápido para compartir Fina):** basta el paso 1. Se instala desde el navegador en Android y iPhone, y los datos quedan en cada dispositivo. Los pasos 2 y 3 agregan cuentas y nube. El APK (paso 4) está en pausa: se compila solo a mano y, cuando esté publicado con tu llave, pon `"androidApp": true` en `apps/web/src/app.public.json` para ofrecerlo en Instalar.

## 1. Unir el Pull Request y activar la página

1. En GitHub abre tu repositorio **MATICHssj/EconomyLaw** → pestaña **Pull requests** → abre el de Fina.
2. Baja hasta el final y toca el botón verde **“Merge pull request”** → **“Confirm merge”**. (O dime “une el PR” y lo hago yo.)
3. Ve a **Settings** (Configuración) del repositorio → menú izquierdo **Pages** → en **“Source”** elige **“GitHub Actions”**. No hay que guardar nada más.
4. Ve a la pestaña **Actions**. Verás “Publicar web” trabajando (círculo amarillo). Espera a que quede en verde ✅ (3 a 8 minutos).
5. Tu app queda en **`https://matichssj.github.io/EconomyLaw/`** y la página de descarga en **`https://matichssj.github.io/EconomyLaw/descargar/`**.

En este punto la app ya funciona, pero **sin cuenta** (cada teléfono guarda lo suyo). Los pasos 2 a 4 activan Google y la nube.

---

## 2. Crear Firebase (cuentas y nube)

> **Camino corto (solo la web, sin secretos):** haz 2.1, 2.2, 2.4, 2.5 y 2.6. Luego, en **Firestore Database → Reglas** (*Rules*), borra lo que haya, pega completo el archivo [`firebase/firestore.rules`](../firebase/firestore.rules) y toca **Publicar**. Por último pon los 6 datos de `firebaseConfig` en `apps/web/src/app.public.json` (son públicos). Con eso ya se puede entrar con Google en el celular y en la computadora. Los pasos 2.7, 2.8 y 4 son para la app de Android y para que las reglas se publiquen solas; mientras no los hagas, cada vez que cambien las reglas hay que volver a pegarlas.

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
   - **Android**: sale un `fina.apk` nuevo en Releases. La app avisa **“Hay una versión nueva → Actualizar”** y hace todo **ella misma, sin abrir Chrome**:
     1. La descarga dentro de la app (se ve el avance).
     2. Revisa que de verdad sea Fina y que esté **firmada con tu llave** del paso 4. Si no, la borra y no la instala.
     3. Abre el instalador de Android → la persona toca **Actualizar**. Se instala **encima**, sin perder nada.
     - La **primera vez**, Android pide permiso: **Permitir de esta fuente** para Fina (solo una vez). Al regresar, sigue sola.
     - También se puede buscar a mano: **Ajustes → (abajo) Buscar actualización**.
5. Los datos de la gente **no se tocan** en una actualización: viven en su cuenta (nube) y en su teléfono.

**Reiniciar desde cero** sigue disponible para cada persona en **Ajustes → Tus datos → Reiniciar desde cero**. Pide confirmación fuerte, da 5 segundos para arrepentirse y puede guardar una copia de rescate por 7 días.

---

## Seguridad

### Lo que Fina ya hace sola

**Tus datos en la nube**
- Cada persona solo puede leer y escribir **sus propios datos**, y solo con el **correo confirmado** (Google ya viene confirmado). Lo revisan las reglas de la base de datos en el servidor de Google, no la app; las prueba GitHub en cada cambio.
- En pareja, el hogar compartido solo lo ven sus integrantes. Para unirse hace falta un código que vence.
- La base de datos revisa cada dato: montos enteros, fechas válidas y tamaños máximos.
- Fina **nunca** pide ni guarda contraseñas del banco. Del recibo de nómina no guarda RFC, CURP ni número de seguro social.

**La app de Android**
- Solo se conecta por **HTTPS** y solo confía en los certificados del sistema. Aunque alguien instale un certificado “espía” en el teléfono, no puede leer lo que manda Fina.
- **No** se copia a respaldos de Google ni al pasar a otro teléfono: tus datos y tu sesión no salen por ahí. En un teléfono nuevo inicias sesión y todo regresa de tu cuenta.
- Las **actualizaciones** se descargan dentro de la app, sin Chrome. Solo se aceptan desde las Releases de tu repositorio, y solo si están **firmadas con tu llave**: si alguien te manda un APK falso, Fina no lo instala.
- Con **PIN**: Fina sale en blanco en “apps recientes”, no deja tomar capturas y el widget oculta los montos.
- El modo de depuración está apagado en la versión publicada. Los componentes internos (widget, lector de notificaciones) no están abiertos a otras apps.

**El PIN**
- Nunca se guarda el PIN, solo una “huella” lenta de calcular (PBKDF2 con 210,000 vueltas y sal aleatoria). Así no se puede adivinar probando millones de PINs.
- Tras 5 errores hay que esperar, y la espera crece (30 s, 1, 5 y 15 minutos, y luego 1 hora).
- Para **quitar** el PIN hay que escribirlo. Así nadie lo quita si dejas el teléfono abierto.

**Al cerrar sesión**
- Se borra del dispositivo la copia sin internet de tus datos y se limpian el widget y los avisos programados.
- El dispositivo deja de recibir notificaciones de esa cuenta. Tus datos siguen en tu cuenta.

**La página web**
- Tiene una **política de seguridad (CSP)**: el navegador solo carga código de Fina y de Google. No ejecuta scripts de otros sitios, aunque alguien lograra meter texto raro.
- En Firebase Hosting, además, nadie puede meter Fina dentro de otra página para engañarte.
- Las dependencias con fallos de seguridad conocidos se actualizaron. Lo que queda son herramientas que solo corren en GitHub para compilar; no van dentro de la app.

### Lo que haces tú (una sola vez)

**S.1 Verificación en 2 pasos** (lo más importante)
Si alguien entra a tu cuenta de Google o de GitHub, podría publicar una versión falsa. Actívala en las cuentas que usaste en esta guía:
1. Google: <https://myaccount.google.com/signinoptions/twosv> → **Comenzar** → sigue los pasos (lo más cómodo es la app de Google en tu teléfono).
2. GitHub: <https://github.com/settings/security> → **Two-factor authentication** → **Enable** → usa una app de códigos (Google Authenticator, por ejemplo). **Guarda los códigos de recuperación** en un lugar seguro.
3. Cloudflare (si hiciste el paso 6): **Mi perfil → Autenticación → Autenticación de dos factores**.

**S.2 Proteger la rama principal**
Así nada llega a la app publicada sin pasar por un Pull Request con las pruebas en verde.
1. En el repositorio: **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
2. **Ruleset name**: `main`. **Enforcement status**: **Active**.
3. **Target branches → Add target → Include default branch**.
4. Marca: **Restrict deletions**, **Require a pull request before merging** (deja *Required approvals* en 0, porque eres tú solo), **Require status checks to pass** → **Add checks** → agrega `Pruebas, tipos y compilación`, `Recorrido de la app (Playwright)` y `Reglas de seguridad (emulador de Firestore)`, y **Block force pushes**.
5. **Create**.

**S.3 Avisos de seguridad de GitHub** (gratis)
1. **Settings → Advanced Security** (o **Code security**).
2. Activa **Dependabot alerts** y **Dependabot security updates**: te avisa si una pieza que usa Fina tiene un fallo y propone el arreglo.
3. Activa **Secret Protection** (*Secret scanning*) y **Push protection**: si alguien intenta subir una contraseña o llave al repositorio por error, GitHub lo bloquea.

**S.4 Firebase: cuentas más seguras**
1. Firebase → **Authentication → Configuración** (*Settings*) → **Política de contraseñas** (*Password policy*) → **Aplicar** (*Enforce*). Mínimo **8** caracteres; marca **exigir número** → **Guardar**. (Solo aplica a quien entra con correo.)
2. Misma pestaña → **Acciones del usuario** (*User actions*) → que esté activada **Protección contra la enumeración de correos** (*Email enumeration protection*). Así nadie puede averiguar qué correos tienen cuenta en Fina.
3. ⚙️ → **Usuarios y permisos** (*Users and permissions*): que solo aparezcas **tú**.
4. **No pongas tarjeta en Firebase** (quédate en el plan **Spark**). Así nadie puede generarte cobros aunque abuse de la app.

**S.5 Tu llave de Android**
1. Guarda `fina-llave.keystore` en **dos** lugares (por ejemplo tu Google Drive y una memoria USB) y su contraseña en un gestor de contraseñas.
2. Si alguien más la consigue, podría firmar una “actualización” falsa. Nunca la mandes por chat ni la subas al repositorio.

**S.6 (Avanzado, opcional) Limitar la clave de la web**
La clave `VITE_FIREBASE_API_KEY` no es secreta, pero puedes hacer que solo funcione desde tus direcciones:
1. <https://console.cloud.google.com/apis/credentials> (proyecto **Fina**) → **Claves de API** → **Browser key (auto created by Firebase)**.
2. **Restricciones de aplicaciones** → **Sitios web** → agrega estas 4, cada una con **Agregar**:
   - `https://matichssj.github.io/*`
   - `https://<ID>.web.app/*`
   - `https://<ID>.firebaseapp.com/*`
   - `https://localhost/*` (es la app de Android; **sin esta, la app deja de funcionar**)
3. **Guardar**. Espera 5 minutos y prueba entrar en la web **y** en la app de Android. Si algo falla, vuelve aquí y elige **Ninguna** para regresar como estaba.

**Más adelante (cuando haya más gente usándola):** activar **App Check** en Firebase. Revisa que las peticiones vengan de tu app real y no de un programa que imita a Fina. Cuando quieras, me dices y lo preparo.

---

## 6. Cloudflare (servidor gratuito)

1. Crea una cuenta en <https://dash.cloudflare.com/sign-up> (gratis, sin tarjeta).
2. **Workers & Pages → KV → Create namespace** → nombre `fina`. Copia su **ID**.
3. **Mi perfil → API Tokens → Create Token** → plantilla **“Edit Cloudflare Workers”** → Continuar → Crear. Copia el token (solo se ve una vez).
4. Tu **Account ID** está en la barra derecha de “Workers & Pages”.
5. En GitHub:
   - **Secrets**: `CLOUDFLARE_API_TOKEN` (paso 3) y `PHONE_HASH_SALT` (inventa 30 letras y números al azar).
   - **Variables**: `CLOUDFLARE_ACCOUNT_ID`, `WORKER_KV_ID` (paso 2), `FIREBASE_PROJECT_ID`, `APP_URL` (`https://<tu-proyecto>.web.app`), `ALLOWED_ORIGINS` (`https://<tu-proyecto>.web.app,https://<tu-proyecto>.firebaseapp.com,https://matichssj.github.io,https://localhost`). El último, `https://localhost`, es la app de Android: sin él, la app no puede hablar con el servidor.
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
| Qué se sube | Archivo `fina.aab`: sale solo en cada Release (Actions → “APK de Android”), firmado con tu llave del paso 4 y sin el permiso de autoactualizarse (en Play, la tienda la actualiza) | Proyecto iOS de Capacitor (`npx cap add ios`), compilado en una Mac con Xcode o en un servicio en la nube con Mac |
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
| Al actualizar desde la app: “Esta versión de Fina se instaló de otro lado” | Es lo mismo: la que tienes es de prueba (firmada con otra llave) y Fina se niega a instalar algo con firma distinta. Si usas la app **sin cuenta**, primero Ajustes → Tus datos → **Exportar respaldo**. Luego desinstala, instala desde la página de descarga y entra con tu cuenta (o restaura el respaldo). |
| Al actualizar pide “Permitir de esta fuente” | Normal, solo la primera vez: es Android pidiendo que Fina pueda instalar **su propia** actualización. Actívalo y regresa a Fina. |
| No puedo tomar capturas de pantalla de Fina | Es a propósito cuando tienes **PIN**: así nadie ve tus montos en “apps recientes”. Para tomar capturas, quita el PIN en Ajustes → Seguridad. |
| “Demasiados intentos. Espera…” en el PIN | Tras 5 PINs incorrectos hay que esperar (30 s, luego 1, 5, 15 minutos y 1 hora). Con huella entras sin esperar. Si olvidaste el PIN y tienes cuenta: borra los datos de la app en Ajustes del teléfono y vuelve a entrar con Google; tus datos regresan de la nube. |
| La web no cambia después de unir cambios | Actions → “Publicar web” en verde; en el celular, cierra y abre la app (se actualiza sola). |
| El bot no contesta | `…workers.dev/health` debe decir `whatsapp: true`; en Meta, el webhook suscrito a `messages`; revisa los registros en Cloudflare → Workers → fina-api → Logs. |
| No llegan notificaciones | Ajustes → Notificaciones → Activar; en iPhone la app debe estar instalada en la pantalla de inicio. |
| Algo raro con los datos | Ajustes → Exportar (JSON) y mándamelo. |

Siempre puedes escribirme: “Claude, X no funciona” con una captura, y lo arreglo.
