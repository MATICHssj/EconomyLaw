package mx.fina.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Actualiza Fina desde la propia app, sin abrir el navegador.
 *
 * 1. Descarga el APK nuevo (solo por HTTPS y solo desde GitHub) a la caché privada.
 * 2. Revisa que de verdad sea Fina: mismo nombre de paquete, versión más nueva y
 *    firmado con la MISMA llave que la app instalada. Si algo no cuadra, lo borra.
 * 3. Abre el instalador de Android (el usuario confirma "Actualizar").
 *
 * Android vuelve a revisar la firma al instalar: nadie puede reemplazar la app
 * con una copia firmada con otra llave.
 */
@CapacitorPlugin(name = "FinaUpdater")
public class UpdaterPlugin extends Plugin {
    private static final String APK_MIME = "application/vnd.android.package-archive";
    private static final long MAX_BYTES = 200L * 1024 * 1024;
    private static final int MAX_REDIRECTS = 5;
    /** Solo se descarga de aquí (GitHub Releases y su almacenamiento). */
    private static final String[] ALLOWED_HOSTS = {
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com",
    };

    private volatile boolean busy = false;

    private File apkFile() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, "fina-update.apk");
    }

    private static boolean allowedUrl(URL u) {
        if (!"https".equalsIgnoreCase(u.getProtocol())) return false;
        String host = u.getHost().toLowerCase(Locale.ROOT);
        for (String h : ALLOWED_HOSTS) if (host.equals(h)) return true;
        return false;
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256", "");
        if (url == null) {
            call.reject("Falta la dirección de la actualización.", "bad-url");
            return;
        }
        if (busy) {
            call.reject("Ya se está descargando.", "busy");
            return;
        }
        busy = true;
        new Thread(() -> {
            File out = apkFile();
            try {
                fetch(url, out);
                if (sha256 != null && !sha256.isEmpty() && !sha256.equalsIgnoreCase(sha256Of(out))) {
                    throw new UpdateError("checksum", "El archivo llegó incompleto o alterado.");
                }
                JSObject r = verify(out);
                call.resolve(r);
            } catch (UpdateError e) {
                out.delete();
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                out.delete();
                call.reject("No se pudo descargar la actualización.", "network");
            } finally {
                busy = false;
            }
        }).start();
    }

    private void fetch(String start, File out) throws Exception {
        URL url = new URL(start);
        HttpURLConnection c = null;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!allowedUrl(url)) throw new UpdateError("bad-url", "Dirección de descarga no permitida.");
            c = (HttpURLConnection) url.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setRequestProperty("Accept", "application/octet-stream");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new UpdateError("network", "Respuesta inválida del servidor.");
                url = new URL(url, loc);
                continue;
            }
            if (code != 200) {
                c.disconnect();
                throw new UpdateError("network", "El servidor respondió " + code + ".");
            }
            break;
        }
        if (c == null) throw new UpdateError("network", "Demasiadas redirecciones.");
        long total = c.getContentLengthLong();
        if (total > MAX_BYTES) {
            c.disconnect();
            throw new UpdateError("too-big", "El archivo es demasiado grande.");
        }
        try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(out)) {
            byte[] buf = new byte[64 * 1024];
            long done = 0;
            int lastPct = -1;
            int n;
            while ((n = in.read(buf)) != -1) {
                done += n;
                if (done > MAX_BYTES) throw new UpdateError("too-big", "El archivo es demasiado grande.");
                os.write(buf, 0, n);
                if (total > 0) {
                    int pct = (int) (done * 100 / total);
                    if (pct != lastPct) {
                        lastPct = pct;
                        JSObject p = new JSObject();
                        p.put("percent", pct);
                        notifyListeners("progress", p);
                    }
                }
            }
        } finally {
            c.disconnect();
        }
    }

    private static String sha256Of(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new java.io.FileInputStream(f)) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) != -1) md.update(buf, 0, n);
        }
        return hex(md.digest());
    }

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    @SuppressWarnings("deprecation")
    private JSObject verify(File apk) throws Exception {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo next = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (next == null) throw new UpdateError("not-fina", "El archivo descargado no es una app válida.");
        if (!ctx.getPackageName().equals(next.packageName)) {
            throw new UpdateError("not-fina", "El archivo descargado no es Fina.");
        }
        PackageInfo current = pm.getPackageInfo(ctx.getPackageName(), flags);
        long nextCode = Build.VERSION.SDK_INT >= 28 ? next.getLongVersionCode() : next.versionCode;
        long currentCode = Build.VERSION.SDK_INT >= 28 ? current.getLongVersionCode() : current.versionCode;
        if (nextCode <= currentCode) throw new UpdateError("not-newer", "Ya tienes esta versión o una más nueva.");

        Set<String> mine = certs(current);
        Set<String> theirs = certs(next);
        if (theirs.isEmpty() && Build.VERSION.SDK_INT >= 28) {
            // Algunos Android 9–12 no dan la firma del archivo con la API nueva: se usa la anterior.
            PackageInfo legacy = pm.getPackageArchiveInfo(apk.getAbsolutePath(), PackageManager.GET_SIGNATURES);
            PackageInfo legacyMine = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
            if (legacy != null) theirs = hashes(legacy.signatures);
            mine.addAll(hashes(legacyMine.signatures));
        }
        if (theirs.isEmpty()) throw new UpdateError("other-key", "No se pudo comprobar la firma de la versión nueva.");
        boolean match = false;
        for (String t : theirs) if (mine.contains(t)) match = true;
        if (!match) {
            throw new UpdateError("other-key", "La versión nueva está firmada con otra llave.");
        }
        JSObject r = new JSObject();
        r.put("versionName", next.versionName);
        r.put("versionCode", nextCode);
        return r;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> certs(PackageInfo info) throws Exception {
        Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= 28) {
            SigningInfo si = info.signingInfo;
            if (si != null) sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
        } else {
            sigs = info.signatures;
        }
        return hashes(sigs);
    }

    private static Set<String> hashes(Signature[] sigs) throws Exception {
        Set<String> out = new HashSet<>();
        if (sigs == null) return out;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature s : sigs) out.add(hex(md.digest(s.toByteArray())));
        return out;
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject r = new JSObject();
        boolean allowed = Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
        r.put("allowed", allowed);
        r.put("supported", Build.VERSION.SDK_INT >= 24);
        r.put("fromPlay", fromPlay());
        call.resolve(r);
    }

    /** Si se instaló desde Google Play, Play se encarga de actualizarla. */
    @SuppressWarnings("deprecation")
    private boolean fromPlay() {
        try {
            PackageManager pm = getContext().getPackageManager();
            String pkg = getContext().getPackageName();
            String installer = Build.VERSION.SDK_INT >= 30
                ? pm.getInstallSourceInfo(pkg).getInstallingPackageName()
                : pm.getInstallerPackageName(pkg);
            return "com.android.vending".equals(installer);
        } catch (Exception e) {
            return false;
        }
    }

    /** Abre "Instalar apps desconocidas → Fina" para dar el permiso una sola vez. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        File apk = apkFile();
        if (!apk.exists()) {
            call.reject("Primero descarga la actualización.", "missing");
            return;
        }
        if (Build.VERSION.SDK_INT < 24) {
            call.reject("Este Android es muy antiguo para actualizar desde la app.", "unsupported");
            return;
        }
        try {
            // Se revisa otra vez justo antes de instalar (por si el archivo cambió).
            verify(apk);
            Context ctx = getContext();
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, APK_MIME);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            call.resolve();
        } catch (UpdateError e) {
            apk.delete();
            call.reject(e.getMessage(), e.code);
        } catch (Exception e) {
            call.reject("No se pudo abrir el instalador.", "install");
        }
    }

    /** Borra el APK descargado (al abrir la app ya actualizada, o si se cancela). */
    @PluginMethod
    public void cleanup(PluginCall call) {
        apkFile().delete();
        call.resolve();
    }

    private static class UpdateError extends Exception {
        final String code;

        UpdateError(String code, String message) {
            super(message);
            this.code = code;
        }
    }
}
