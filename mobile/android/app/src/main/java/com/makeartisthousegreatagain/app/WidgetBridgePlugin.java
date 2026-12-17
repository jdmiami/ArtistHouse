package com.makeartisthousegreatagain.app;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** The web app hands the home screen widget a small snapshot (and a read-only token) through this. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.length() > 8000) {
            call.reject("bad snapshot");
            return;
        }
        try {
            new JSONObject(json); // must parse
        } catch (Exception e) {
            call.reject("bad snapshot");
            return;
        }
        Context c = getContext();
        HouseWidgetProvider.save(c, json);
        HouseWidgetProvider.refreshAll(c);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context c = getContext();
        HouseWidgetProvider.clear(c);
        HouseWidgetProvider.refreshAll(c);
        call.resolve();
    }
}
