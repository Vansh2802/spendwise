package com.spendwise.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import net.zetetic.database.sqlcipher.SQLiteDatabase;
import org.json.JSONArray;
import org.json.JSONObject;

/** All calls run on the Capacitor plugin thread. No arbitrary SQL crosses the bridge. */
@CapacitorPlugin(name="PrivateLedger")
public class LedgerPlugin extends Plugin {
    protected String alias(){return "SpendWise.wrap.1";}
    private SQLiteDatabase db;

    private byte[] secret(File file) throws Exception {
        SharedPreferences prefs=getContext().getSharedPreferences(alias(),Context.MODE_PRIVATE);
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        if (prefs.contains("wrapped")) {
            SecretKey key=(SecretKey)store.getKey(alias(),null);
            cipher.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),Base64.NO_WRAP)));
            return cipher.doFinal(Base64.decode(prefs.getString("wrapped",""),Base64.NO_WRAP));
        }
        if(file.exists()) throw new IllegalStateException("Missing local key");
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(alias(),KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        cipher.init(Cipher.ENCRYPT_MODE,gen.generateKey());
        byte[] material=new byte[32];
        new SecureRandom().nextBytes(material);
        if(!prefs.edit().putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
            .putString("wrapped",Base64.encodeToString(cipher.doFinal(material),Base64.NO_WRAP)).commit())
            throw new IllegalStateException("Could not store key");
        return material;
    }

    protected SQLiteDatabase database() throws Exception {
        if(db!=null) return db;
        System.loadLibrary("sqlcipher");
        File file=getContext().getDatabasePath("spendwise.db");
        byte[] key=secret(file);
        SQLiteDatabase candidate;
        try {
            candidate=SQLiteDatabase.openDatabase(file.getPath(),key,null,SQLiteDatabase.CREATE_IF_NECESSARY,
                (broken,error)->{throw error;},null);
        } finally {Arrays.fill(key,(byte)0);}
        try {
            candidate.beginTransaction();
            try {
                int v=candidate.getVersion();
                if(v>2) throw new IllegalStateException("Newer database");
                if(v<1){
                    candidate.execSQL("CREATE TABLE meta (name TEXT PRIMARY KEY, data TEXT NOT NULL)");
                    candidate.execSQL("CREATE TABLE ledger (id TEXT PRIMARY KEY, stamp TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, payload TEXT NOT NULL)");
                    candidate.execSQL("CREATE INDEX ledger_time ON ledger(stamp,id)");
                }
                if(v<2){
                    candidate.execSQL("CREATE INDEX ledger_kind ON ledger(kind,stamp)");
                    candidate.execSQL("CREATE INDEX ledger_ref ON ledger(ref,stamp)");
                    candidate.setVersion(2);
                }
                candidate.setTransactionSuccessful();
            } finally {candidate.endTransaction();}
            db=candidate;
            return db;
        } catch(Exception err){ candidate.close();throw err; }
    }

    @PluginMethod public void read(PluginCall call){
        try {
            SQLiteDatabase sql=database();
            JSObject result=new JSObject();
            // Segment large archives to fit Android's cursor window.
            StringBuilder data=new StringBuilder();
            int offset=1;
            while(true){
                try(Cursor c=sql.rawQuery("SELECT substr(data,?,65536) FROM meta WHERE name=?",new String[]{Integer.toString(offset),call.getString("key")})){
                    if(!c.moveToFirst()||c.getString(0).isEmpty()) break;
                    data.append(c.getString(0));
                }
                offset+=65536;
            }
            if(data.length()>0)result.put("value",data.toString());
            call.resolve(result);
        }catch(Exception err){call.reject("Cannot read the protected database. Existing files were retained.");}
    }

    @PluginMethod public void page(PluginCall call){
        try {
            JSArray items=new JSArray();
            String kind=call.getString("kind","");
            String query="SELECT payload FROM ledger WHERE stamp>=? AND stamp<? "+
              (kind.isEmpty()?"":"AND kind=? ")+"ORDER BY stamp,id LIMIT 200 OFFSET ?";
            String from=call.getString("start",""),end=call.getString("end","9999-12-31Z");
            String offset=Integer.toString(Math.max(0,call.getInt("offset",0)));
            String[] args=kind.isEmpty()?new String[]{from,end,offset}:new String[]{from,end,kind,offset};
            try(Cursor c=database().rawQuery(query,args)){
                while(c.moveToNext())items.put(new JSONObject(c.getString(0)));
            }
            call.resolve(new JSObject().put("items",items));
        }catch(Exception e){call.reject("Unable to load transaction page");}
    }

    @PluginMethod public void commit(PluginCall call){
        try {
            SQLiteDatabase sql=database();
            sql.beginTransaction();
            try {
                if(call.getBoolean("wipe",false)){
                    sql.execSQL("DELETE FROM meta");
                    sql.execSQL("DELETE FROM ledger");
                } else {
                    String name=call.getString("key"),value=call.getString("value");
                    if(value==null)sql.execSQL("DELETE FROM meta WHERE name=?",new Object[]{name});
                    else sql.execSQL("INSERT OR REPLACE INTO meta VALUES (?,?)",new Object[]{name,value});
                    JSONArray removed=call.getArray("removed",new JSArray()),entries=call.getArray("entries",new JSArray());
                    if(call.getBoolean("replace",false))sql.execSQL("DELETE FROM ledger");
                    for(int i=0;i<removed.length();i++)sql.execSQL("DELETE FROM ledger WHERE id=?",new Object[]{removed.getString(i)});
                    for(int i=0;i<entries.length();i++){
                        JSONObject t=entries.getJSONObject(i);
                        sql.execSQL("INSERT OR REPLACE INTO ledger VALUES (?,?,?,?,?)",new Object[]{
                            t.getString("id"),t.getString("time"),t.getString("kind"),t.getString("ref"),t.toString()
                        });
                    }
                }
                sql.setTransactionSuccessful();
            }finally{sql.endTransaction();}
            call.resolve();
        }catch(Exception err){call.reject("Database transaction failed");}
    }
    @Override protected void handleOnDestroy(){if(db!=null)db.close();}
}
