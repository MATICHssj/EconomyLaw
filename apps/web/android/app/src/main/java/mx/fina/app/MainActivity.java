package mx.fina.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BankNotificationsPlugin.class);
        registerPlugin(CardNfcPlugin.class);
        registerPlugin(WidgetPlugin.class);
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(PrivacyPlugin.class);
        super.onCreate(savedInstanceState);
        handleWidget(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleWidget(intent);
    }

    /** Si se abrió desde el "+" del widget, pide abrir "anotar" (una sola vez). */
    private void handleWidget(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(FinaWidget.EXTRA_ACTION);
        if (action == null) return;
        intent.removeExtra(FinaWidget.EXTRA_ACTION);
        WidgetPlugin.onLaunchAction(action);
    }
}
