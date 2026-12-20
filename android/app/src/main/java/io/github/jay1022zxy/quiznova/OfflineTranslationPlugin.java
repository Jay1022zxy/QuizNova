package io.github.jay1022zxy.quiznova;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "OfflineTranslation")
public class OfflineTranslationPlugin extends Plugin {
    private Translator translator;

    @PluginMethod
    public void translate(PluginCall call) {
        JSArray texts = call.getArray("texts");
        if (texts == null || texts.length() == 0) {
            call.reject("没有可翻译的文字。");
            return;
        }
        if (translator == null) {
            translator = Translation.getClient(new TranslatorOptions.Builder()
                .setSourceLanguage(TranslateLanguage.ENGLISH)
                .setTargetLanguage(TranslateLanguage.CHINESE)
                .build());
        }
        Translator client = translator;
        client.downloadModelIfNeeded(new DownloadConditions.Builder().build())
            .addOnSuccessListener(ignored -> translateAll(client, texts, call))
            .addOnFailureListener(error -> call.reject("离线语言包尚未就绪，请联网后重试。", error));
    }

    private void translateAll(Translator client, JSArray texts, PluginCall call) {
        List<Task<String>> tasks = new ArrayList<>();
        for (int index = 0; index < texts.length(); index++) {
            tasks.add(client.translate(texts.optString(index)));
        }
        Tasks.<String>whenAllSuccess(tasks)
            .addOnSuccessListener(translated -> call.resolve(new JSObject().put("translations", new JSArray(translated))))
            .addOnFailureListener(error -> call.reject("暂时无法在本机翻译这道题。", error));
    }

    @Override
    protected void handleOnDestroy() {
        if (translator != null) translator.close();
        super.handleOnDestroy();
    }
}
