package io.github.chinmayykashyap.arc616;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Arc616WidgetPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Schedule zero-touch 30-minute background Health Connect step sync (06:00 - 23:00)
        StepSyncWorker.schedulePeriodicSync(getApplicationContext());
    }
}
