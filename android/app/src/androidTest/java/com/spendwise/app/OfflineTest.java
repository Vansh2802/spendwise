package com.spendwise.app;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.view.WindowManager;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.*;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class OfflineTest {
    final Context app=InstrumentationRegistry.getInstrumentation().getTargetContext();
    static class Call extends PluginCall {
        JSObject result; String error;
        Call(JSObject data){super(null,"PrivateLedger","0","test",data);}
        @Override public void resolve(JSObject data){result=data;}
        @Override public void resolve(){result=new JSObject();}
        @Override public void reject(String msg){error=msg;}
    }
    class Sandbox extends LedgerPlugin {
        @Override protected String alias(){return "SpendWise.Instrumentation";}
        @Override public Context getContext(){
            return new ContextWrapper(app){
                @Override public File getDatabasePath(String name){return new File(getCacheDir(),"test-"+name);}
            };
        }
    }
    @Test public void atomicAndPersistent() throws Exception {
        Sandbox ledger=new Sandbox();
        try{
            JSArray rows=new JSArray();
            rows.put(new JSObject().put("id","test").put("time","2031-01-05T12:00").put("kind","Expense").put("ref","general"));
            Call call=new Call(new JSObject().put("key","sample").put("value","initial").put("entries",rows));
            ledger.commit(call);assertNull(call.error);
            ledger.handleOnDestroy();
            ledger=new Sandbox();
            Call bad=new Call(new JSObject().put("key","sample").put("value","invalid").put("replace",true).put("entries",new JSArray("[{}]")));
            ledger.commit(bad);assertNotNull(bad.error);
            Call read=new Call(new JSObject().put("key","sample"));ledger.read(read);
            assertEquals("initial",read.result.getString("value"));
            Call page=new Call(new JSObject().put("kind","Expense"));ledger.page(page);
            assertEquals(1,page.result.getJSONArray("items").length());
            try(Cursor c=ledger.database().rawQuery("pragma cipher_version",new String[0])){assertTrue(c.moveToFirst());assertFalse(c.getString(0).isEmpty());}
            ledger.database().setVersion(99);ledger.handleOnDestroy();
            ledger=new Sandbox();
            Call newer=new Call(new JSObject().put("key","sample"));ledger.read(newer);assertNotNull(newer.error);
        }finally{
            ledger.handleOnDestroy();
            android.database.sqlite.SQLiteDatabase.deleteDatabase(ledger.getContext().getDatabasePath("spendwise.db"));
        }
    }
    private String evaluate(ActivityScenario<MainActivity> activity,String query)throws Exception{
        CountDownLatch latch=new CountDownLatch(1);AtomicReference<String> value=new AtomicReference<>();
        activity.onActivity(a->a.getBridge().getWebView().evaluateJavascript(query,s->{value.set(s);latch.countDown();}));
        assertTrue(latch.await(8,TimeUnit.SECONDS));return value.get();
    }
    private void waitFor(ActivityScenario<MainActivity> activity,String condition)throws Exception{
        for(int i=0;i<75;i++){if("true".equals(evaluate(activity,condition)))return;Thread.sleep(200);}
        fail("UI condition not met: "+condition);
    }
    @Test public void offlineShell()throws Exception{
        assertEquals("com.spendwise.app",app.getPackageName());
        assertEquals(PackageManager.PERMISSION_DENIED,app.checkSelfPermission("android.permission.INTERNET"));
        try(ActivityScenario<MainActivity> activity=ActivityScenario.launch(MainActivity.class)){
            activity.onActivity(a->assertTrue((a.getWindow().getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE)!=0));
            waitFor(activity,"!!document.querySelector('#root button')");
            assertEquals("true",evaluate(activity,"performance.getEntriesByType('resource').every(r=>new URL(r.name).origin===location.origin||r.name.startsWith('data:'))"));
        }
    }
}
