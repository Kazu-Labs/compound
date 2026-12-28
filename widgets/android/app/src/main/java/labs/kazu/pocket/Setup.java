package labs.kazu.pocket;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.widget.EditText;

public final class Setup extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);
        int id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID);
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID || manager.getAppWidgetInfo(id) == null) {
            finish();
            return;
        }
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("https://pocket.example.org");
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle(R.string.app)
                .setMessage(R.string.instruction).setView(input)
                .setNegativeButton(android.R.string.cancel, (d, which) -> finish())
                .setPositiveButton(R.string.save, null).setOnCancelListener(d -> finish()).show();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            String origin = input.getText().toString().trim().replaceFirst("/$", "");
            if (!origin.matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?")) {
                input.setError(getString(R.string.instruction));
                return;
            }
            getSharedPreferences("origins", 0).edit().putString(String.valueOf(id), origin).apply();
            Pocket.update(this, manager, id);
            setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
            dialog.dismiss();
            finish();
        });
    }
}
