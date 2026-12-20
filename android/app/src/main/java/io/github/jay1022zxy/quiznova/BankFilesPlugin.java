package io.github.jay1022zxy.quiznova;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "BankFiles")
public class BankFilesPlugin extends Plugin {
    private static final String JSON = "application/json";

    @PluginMethod
    public void save(PluginCall call) {
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(JSON)
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "题境题库.json"));
        try {
            startActivityForResult(call, picker, "saveResult");
        } catch (ActivityNotFoundException error) {
            call.reject("系统文件选择器不可用。", error);
        }
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri location = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || location == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        try (OutputStream stream = getContext().getContentResolver().openOutputStream(location)) {
            if (stream == null) throw new IOException("Cannot open selected document");
            stream.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | SecurityException error) {
            call.reject("无法写入选择的位置。", error);
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            File directory = new File(getContext().getCacheDir(), "shared-banks");
            if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Cannot open share directory");
            String name = new File(call.getString("name", "题境题库.json")).getName();
            File file = new File(directory, name);
            try (OutputStream stream = new FileOutputStream(file)) {
                stream.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND).setType(JSON)
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri(name, uri));
            getActivity().startActivity(Intent.createChooser(intent, "发送题库文件"));
            call.resolve();
        } catch (IOException | IllegalArgumentException | ActivityNotFoundException error) {
            call.reject("无法发送题库文件。", error);
        }
    }
}
