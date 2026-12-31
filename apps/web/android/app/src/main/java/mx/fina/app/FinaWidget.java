package mx.fina.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Widget de la pantalla de inicio: cuánto tienes disponible hoy y un botón "+"
 * para anotar. El texto lo calcula la app (WidgetPlugin.update) y aquí solo se pinta.
 */
public class FinaWidget extends AppWidgetProvider {
    static final String PREFS = "fina_widget";
    static final String EXTRA_ACTION = "fina_action";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static RemoteViews build(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_fina);
        v.setTextViewText(R.id.widget_title, p.getString("title", "Fina"));
        v.setTextViewText(R.id.widget_amount, p.getString("amount", "Abre la app"));
        v.setTextViewText(R.id.widget_subtitle, p.getString("subtitle", "para ver cuánto tienes disponible"));
        v.setOnClickPendingIntent(R.id.widget_root, open(ctx, null, 1));
        v.setOnClickPendingIntent(R.id.widget_add, open(ctx, "capture", 2));
        return v;
    }

    static PendingIntent open(Context ctx, String action, int requestCode) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (action != null) i.putExtra(EXTRA_ACTION, action);
        return PendingIntent.getActivity(
            ctx, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Vuelve a pintar todos los widgets con el último texto guardado. */
    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, FinaWidget.class));
        if (ids == null) return;
        RemoteViews v = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, v);
    }
}
