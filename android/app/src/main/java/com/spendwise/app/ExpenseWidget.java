package com.spendwise.app;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
public class ExpenseWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager manager,int[] ids){
        Intent add=new Intent(c,MainActivity.class).setAction("com.spendwise.app.ADD");
        RemoteViews views=new RemoteViews(c.getPackageName(),R.layout.widget);
        views.setOnClickPendingIntent(R.id.quick_add,PendingIntent.getActivity(c,0,add,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
        for(int id:ids)manager.updateAppWidget(id,views);
    }
}
