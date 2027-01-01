import test from 'node:test';
import assert from 'node:assert/strict';
import {audioManager, ThemeType} from '../src/game/AudioManager.ts';
const instances=[];
let rejectNext=true;
class FakeAudio {
  constructor(src){this.src=src;this.paused=true;this.currentTime=0;this.duration=60;this.attempts=0;instances.push(this);}
  play(){this.attempts++;if(rejectNext){rejectNext=false;return Promise.reject(new Error('gesture required'));}this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
  removeAttribute(){this.src='';}
  load(){}
  addEventListener(){}
}
test('music retries after autoplay denial, switches tracks, and responds to mute/visibility',async()=>{
  globalThis.Audio=FakeAudio;
  globalThis.document={hidden:false};
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  audioManager.playTheme(ThemeType.MENU,true);
  await settle();
  assert.equal(instances[0].attempts,1);
  assert.equal(instances[0].paused,true);
  audioManager.playTheme(ThemeType.MENU,true);
  await settle();
  assert.equal(instances[0].attempts,2);
  assert.equal(instances[0].paused,false);
  audioManager.setVolume(.2);
  audioManager.setMusicMute(true);
  assert.equal(instances[0].volume,.2);
  assert.equal(instances[0].muted,true);
  audioManager.playTheme(ThemeType.PHASE_1,true);
  await settle();
  assert.equal(instances[0].paused,true);
  assert.equal(instances[1].src,'/music/phaseOneTheme.ogg');
  assert.equal(instances[1].muted,true);
  audioManager.setMusicMute(false);
  assert.equal(instances[1].muted,false);
  globalThis.document.hidden=true;
  audioManager.pauseMusic();
  audioManager.playTheme(ThemeType.PHASE_1,true);
  assert.equal(instances[1].paused,true);
  globalThis.document.hidden=false;
  audioManager.playTheme(ThemeType.PHASE_1,true);
  await settle();
  assert.equal(instances[1].paused,false);
});
