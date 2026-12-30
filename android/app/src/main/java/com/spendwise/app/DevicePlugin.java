package com.spendwise.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.Window;
import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="SpendDevice")
public class DevicePlugin extends Plugin {
    private static final int AUTH=BiometricManager.Authenticators.BIOMETRIC_WEAK|BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    @PluginMethod public void authenticate(PluginCall call) {
        getActivity().runOnUiThread(()->{
            if(BiometricManager.from(getContext()).canAuthenticate(AUTH)!=BiometricManager.BIOMETRIC_SUCCESS){
                call.reject("Enable a secure screen lock on your device.");return;
            }
            BiometricPrompt prompt=new BiometricPrompt(getActivity(),ContextCompat.getMainExecutor(getContext()),new BiometricPrompt.AuthenticationCallback(){
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){call.resolve();}
                @Override public void onAuthenticationError(int code,CharSequence message){call.reject(message.toString());}
            });
            prompt.authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle("Unlock SpendWise")
                .setSubtitle("Use biometrics or your device screen lock").setAllowedAuthenticators(AUTH).build());
        });
    }

    @Override protected void handleOnNewIntent(Intent intent) {
        String action=intent.getAction();
        if(action==null)return;
        switch(action){
            case "com.spendwise.app.ADD":
            case "com.spendwise.app.BUY":
            case "com.spendwise.app.PLAN":
                notifyListeners("shortcut",new JSObject().put("action",action.substring(action.lastIndexOf('.')+1)),true);
                break;
        }
    }

    @PluginMethod public void theme(PluginCall call){
        boolean dark=call.getBoolean("dark",true);
        getActivity().runOnUiThread(()->{
            Window w=getActivity().getWindow();
            int color=Color.parseColor(dark?"#121214":"#f8f7f1");
            w.getDecorView().setBackgroundColor(color);
            w.setStatusBarColor(color);
            w.setNavigationBarColor(color);
            WindowInsetsControllerCompat controller=WindowCompat.getInsetsController(w,w.getDecorView());
            controller.setAppearanceLightStatusBars(!dark);
            controller.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }

    @PluginMethod public void pick(PluginCall call){
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        startActivityForResult(call,intent,"picked");
    }
    @ActivityCallback private void picked(PluginCall call,ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){call.reject("Cancelled");return;}
        Uri uri=result.getData().getData();
        bridge.execute(()->{
            try(InputStream in=getContext().getContentResolver().openInputStream(uri);
                    ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int count;
                while((count=in.read(buffer))!=-1){
                    if(bytes.size()+count>32*1024*1024){call.reject("Backup is larger than 32 MB");return;}
                    bytes.write(buffer,0,count);
                }
                call.resolve(new JSObject().put("text",bytes.toString("UTF-8")));
            }catch(Exception e){call.reject("File read failed");}
        });
    }
    private String fileName(PluginCall call){return call.getString("name","SpendWise.json").replaceAll("[^a-zA-Z0-9._-]","_");}
    private String mime(PluginCall call){return fileName(call).endsWith(".csv")?"text/csv":fileName(call).endsWith(".png")?"image/png":"application/json";}
    private byte[] bytes(PluginCall call){
        String text=call.getString("text","");
        return fileName(call).endsWith(".png")?android.util.Base64.decode(text,android.util.Base64.DEFAULT):text.getBytes(StandardCharsets.UTF_8);
    }
    @PluginMethod public void saveDocument(PluginCall call){
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime(call)).putExtra(Intent.EXTRA_TITLE,fileName(call));
        startActivityForResult(call,intent,"saved");
    }
    @ActivityCallback private void saved(PluginCall call,ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){call.reject("Cancelled");return;}
        Uri uri=result.getData().getData();
        bridge.execute(()->{
            try{
                byte[] data=bytes(call);
                try(OutputStream out=getContext().getContentResolver().openOutputStream(uri,"wt")){out.write(data);}
                call.resolve(new JSObject().put("size",data.length));
            }catch(Exception e){call.reject("File save failed");}
        });
    }
    private File shares(){return new File(getContext().getCacheDir(),"exports");}
    @Override public void load(){clean(false);}
    private void clean(boolean all){
        File[] files=shares().listFiles();
        if(files!=null)for(File f:files)if(all||System.currentTimeMillis()-f.lastModified()>3600000)f.delete();
    }
    @PluginMethod public void clearExports(PluginCall call){clean(true);call.resolve();}
    @PluginMethod public void share(PluginCall call){
        try{
            File dir=shares();dir.mkdirs();
            File file=new File(dir,fileName(call));
            try(FileOutputStream out=new FileOutputStream(file)){out.write(bytes(call));}
            Uri uri=FileProvider.getUriForFile(getContext(),"com.spendwise.app.fileprovider",file);
            Intent send=new Intent(Intent.ACTION_SEND).setType(mime(call)).putExtra(Intent.EXTRA_STREAM,uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send,"Share SpendWise export"));
            call.resolve();
        }catch(Exception e){call.reject("Cannot open Android sharing");}
    }
}
