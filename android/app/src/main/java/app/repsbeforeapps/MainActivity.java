package app.repsbeforeapps;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle state){registerPlugin(ProtectionPlugin.class);super.onCreate(state);}
}
