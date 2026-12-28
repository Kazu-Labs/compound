package labs.kazu.pocket;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

public final class Pocket extends AppWidgetProvider {
    static void update(Context context, AppWidgetManager manager, int id) {
        String origin = context.getSharedPreferences("origins", 0).getString(String.valueOf(id), "");
        if (origin.isEmpty()) return;
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.actions);
        for (int view : new int[] {R.id.write, R.id.task, R.id.search}) {
            String command = context.getResources().getResourceEntryName(view);
            Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(origin + "/#" + command));
            views.setOnClickPendingIntent(view, PendingIntent.getActivity(context, id, open,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        manager.updateAppWidget(id, views);
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    @Override public void onDeleted(Context context, int[] ids) {
        for (int id : ids)
            context.getSharedPreferences("origins", 0).edit().remove(String.valueOf(id)).apply();
    }
}
