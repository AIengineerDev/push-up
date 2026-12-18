package app.repsbeforeapps;

import android.accessibilityservice.AccessibilityService;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.view.accessibility.AccessibilityEvent;
import android.widget.*;
import java.util.HashSet;

public class BootyAccessibilityService extends AccessibilityService {
 private final Handler handler=new Handler(Looper.getMainLooper());
 private String foreground="";private long lastTick=0;private LinearLayout overlay;private WindowManager windows;
 private android.content.SharedPreferences prefs(){return getSharedPreferences(ProtectionPlugin.PREFS,0);}
 private final Runnable tick=new Runnable(){public void run(){long now=SystemClock.elapsedRealtime();long delta=lastTick==0?0:Math.min(1500,now-lastTick);lastTick=now;boolean chosen=prefs().getStringSet("packages",new HashSet<>()).contains(foreground);PowerManager power=(PowerManager)getSystemService(POWER_SERVICE);android.app.KeyguardManager keyguard=(android.app.KeyguardManager)getSystemService(KEYGUARD_SERVICE);boolean awake=power.isInteractive()&&!keyguard.isKeyguardLocked();boolean pass=prefs().getLong("passUntil",0)>System.currentTimeMillis()&&prefs().getLong("remainingMs",0)>0;
  if(pass&&chosen&&awake&&prefs().getBoolean("enabled",false)){long remaining=Math.max(0,prefs().getLong("remainingMs",0)-delta);prefs().edit().putLong("remainingMs",remaining).apply();pass=remaining>0;}
  if(prefs().getBoolean("enabled",false)&&chosen&&awake&&!pass)showBlock();else hideBlock();handler.postDelayed(this,1000);}};
 @Override protected void onServiceConnected(){windows=(WindowManager)getSystemService(WINDOW_SERVICE);handler.removeCallbacks(tick);handler.post(tick);}
 @Override public void onAccessibilityEvent(AccessibilityEvent event){if(event.getEventType()!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED||event.getPackageName()==null)return;String pkg=event.getPackageName().toString();if(pkg.equals(getPackageName())&&overlay!=null)return;foreground=pkg;lastTick=SystemClock.elapsedRealtime();}
 private void showBlock(){if(overlay!=null||windows==null)return;overlay=new LinearLayout(this);overlay.setOrientation(LinearLayout.VERTICAL);overlay.setGravity(Gravity.CENTER);overlay.setPadding(60,60,60,60);overlay.setBackgroundColor(Color.rgb(248,247,239));
  TextView title=new TextView(this);title.setText("A little move\nbefore you scroll?");title.setTextSize(30);title.setTextColor(Color.rgb(48,59,49));title.setGravity(Gravity.CENTER);overlay.addView(title);
  TextView detail=new TextView(this);detail.setText("Choose a movement in Reps Before Apps.\nEarn minutes at your own pace.");detail.setTextSize(16);detail.setGravity(Gravity.CENTER);detail.setPadding(0,35,0,45);overlay.addView(detail);
  Button earn=new Button(this);earn.setText("Choose an exercise");earn.setOnClickListener(v->{foreground=getPackageName();hideBlock();Intent launch=getPackageManager().getLaunchIntentForPackage(getPackageName());if(launch!=null){launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);launch.putExtra("booty_choose_exercise",true);startActivity(launch);}});overlay.addView(earn);
  Button stop=new Button(this);stop.setText("I need access now — stop protection");stop.setOnClickListener(v->{prefs().edit().putBoolean("enabled",false).commit();hideBlock();});overlay.addView(stop);
  WindowManager.LayoutParams params=new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT,WindowManager.LayoutParams.MATCH_PARENT,WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,android.graphics.PixelFormat.OPAQUE);
  try{windows.addView(overlay,params);}catch(Exception e){overlay=null;}
 }
 private void hideBlock(){if(overlay!=null&&windows!=null){try{windows.removeView(overlay);}catch(Exception ignored){}overlay=null;}}
 @Override public void onInterrupt(){hideBlock();}
 @Override public void onDestroy(){handler.removeCallbacks(tick);hideBlock();super.onDestroy();}
}
