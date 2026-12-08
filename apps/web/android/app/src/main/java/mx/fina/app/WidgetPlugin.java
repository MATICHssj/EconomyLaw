package mx.fina.app;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Puente JS ↔ Android para el widget de la pantalla de inicio. */
@CapacitorPlugin(name = "FinaWidget")
public class WidgetPlugin extends Plugin {
    private static WidgetPlugin instance;
    /** Lo que se tocó en el widget antes de que la app estuviera lista. */
    private static String pendingAction;

    @Override
    public void load() {
        instance = this;
    }

    /** Se tocó el widget: si la app ya escucha, avisa; si no, lo guarda para después. */
    static void onLaunchAction(String action) {
        if (action == null) return;
        if (instance != null && instance.hasListeners("launchAction")) {
            JSObject d = new JSObject();
            d.put("action", action);
            instance.notifyListeners("launchAction", d);
        } else {
            pendingAction = action;
        }
    }

    @PluginMethod
    public void update(PluginCall call) {
        getContext()
            .getSharedPreferences(FinaWidget.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString("title", call.getString("title", "Fina"))
            .putString("amount", call.getString("amount", ""))
            .putString("subtitle", call.getString("subtitle", ""))
            .apply();
        FinaWidget.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject r = new JSObject();
        if (pendingAction != null) r.put("action", pendingAction);
        pendingAction = null;
        call.resolve(r);
    }
}
