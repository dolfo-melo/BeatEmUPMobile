import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const runCap = (...args) => execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['cap', ...args], {stdio:'inherit'});
if (!existsSync('android/gradlew')) runCap('add','android');
const manifest = 'android/app/src/main/AndroidManifest.xml';
let xml = readFileSync(manifest,'utf8');
if (!xml.includes('android:screenOrientation="sensorLandscape"')) {
  xml = xml.replace('android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="sensorLandscape"');
  writeFileSync(manifest,xml);
}
if (!xml.includes('android:screenOrientation="sensorLandscape"')) throw new Error('Unable to lock Android landscape');
const activity = 'android/app/src/main/java/br/com/dolfomelo/beatemupmobile/MainActivity.java';
writeFileSync(activity,`package br.com.dolfomelo.beatemupmobile;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    immersive();
  }
  @Override public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) immersive();
  }
  private void immersive() {
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    controller.hide(WindowInsetsCompat.Type.systemBars());
  }
}
`);
const gradle = 'android/app/build.gradle';
writeFileSync(gradle,readFileSync(gradle,'utf8').replace(/versionCode\s+\d+/, 'versionCode 12').replace(/versionName\s+"[^"]+"/,'versionName "0.7.5-alpha"'));
runCap('sync','android');
