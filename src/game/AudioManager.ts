


/**
 * SECTION: AUDIO CONSTANTS
 * Defines music tracks and conceptual themes for different game phases.
 */
export const ThemeType = {
  MENU: 'MENU',
  PHASE_1: 'PHASE_1',
  PHASE_2: 'PHASE_2',
  PHASE_3: 'PHASE_3',
  PHASE_4: 'PHASE_4',
  PHASE_5: 'PHASE_5',
  BOSS_1: 'BOSS_1',
  BOSS_2: 'BOSS_2',
  DEFEAT: 'DEFEAT',
  VICTORY: 'VICTORY'
} as const;
export type ThemeType = typeof ThemeType[keyof typeof ThemeType];

const THEME_PATHS: Record<ThemeType, string> = {
  [ThemeType.MENU]: '/music/mainTheme.ogg',
  [ThemeType.PHASE_1]: '/music/phaseOneTheme.ogg',
  [ThemeType.PHASE_2]: '/music/phaseTwoTheme.ogg',
  [ThemeType.PHASE_3]: '/music/phaseThreeTheme.ogg',
  [ThemeType.PHASE_4]: '/music/phaseFourTheme.ogg',
  [ThemeType.PHASE_5]: '/music/phaseFiveTheme.ogg',
  [ThemeType.BOSS_1]: '/music/bossOneTheme.ogg',
  [ThemeType.BOSS_2]: '/music/bossTwoTheme.ogg',
  [ThemeType.DEFEAT]: '/music/defeatTheme.ogg',
  [ThemeType.VICTORY]: '/music/victoryTheme.ogg',
};

/**
 * SECTION: AUDIO MANAGER
 * Summary: Controls all sound in the game. It uses the Web Audio API to handle 
 * streaming background music and playing immediate SFX (both synth and OGG).
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume: number = 0.4;
  private musicMuted: boolean = false;

  private currentTheme: ThemeType | null = null;
  private music: HTMLAudioElement | null = null;
  private pendingPlay: Promise<void> | null = null;
  
  private buffers: Map<string, AudioBuffer> = new Map();
  private loadingMap: Map<string, Promise<AudioBuffer | null>> = new Map();
  private trackOffsets: Map<ThemeType, number> = new Map();


  constructor() {}

  /**
   * Initializes the AudioContext on first user interaction.
   */
  public async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch (e) {
          console.warn("AudioManager: Failed to resume AudioContext", e);
        }
      }
      return;
    }
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.setVolume(this.volume);
      
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
    } catch (e) {
      console.error("AudioManager: Could not initialize AudioContext", e);
    }
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.music) this.music.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.1);
    }
  }

  setMusicMute(muted: boolean) {
    this.musicMuted = muted;
    if (this.music) this.music.muted = muted;
  }

  /**
   * SECTION: BUFFER LOADING
   * Summary: Fetches and decodes audio files into usable RAM buffers.
   */
  private async getBuffer(path: string): Promise<AudioBuffer | null> {
    if (!this.ctx) await this.init();
    if (this.buffers.has(path)) return this.buffers.get(path)!;
    if (this.loadingMap.has(path)) return this.loadingMap.get(path)!;

    const loadPromise = (async () => {
      try {
        const response = await fetch(encodeURI(path));
        if (!response.ok) throw new Error("File not found");
        const arrayBuffer = await response.arrayBuffer();
        const decoded = await this.ctx!.decodeAudioData(arrayBuffer);
        this.buffers.set(path, decoded);
        return decoded;
      } catch (e) {
        console.warn(`AudioManager: Failed to load ${path}.`);
        return null;
      } finally {
        this.loadingMap.delete(path);
      }
    })();

    this.loadingMap.set(path, loadPromise);
    return loadPromise;
  }

  // Call directly in a trusted touch/click, before requesting fullscreen.
  public unlock(type: ThemeType) {
    void this.init();
    this.playTheme(type, true);
  }

  public pauseMusic() { this.music?.pause(); }

  public playTheme(type: ThemeType, resume = false) {
    if (this.currentTheme !== type || !this.music) {
      if (this.music && this.currentTheme) {
        this.trackOffsets.set(this.currentTheme, this.music.currentTime);
        this.music.pause();
        this.music.removeAttribute('src');
        this.music.load();
      }
      const music = new Audio(THEME_PATHS[type]);
      music.preload = 'auto';
      music.loop = true;
      music.volume = this.volume;
      music.muted = this.musicMuted;
      const offset = resume ? this.trackOffsets.get(type) || 0 : 0;
      if (offset > 0) music.addEventListener('loadedmetadata', () => {
        if (this.music === music && Number.isFinite(music.duration)) music.currentTime = offset % music.duration;
      }, { once: true });
      this.music = music;
      this.currentTheme = type;
      this.pendingPlay = null;
    }
    if (document.hidden || !this.music.paused || this.pendingPlay) return;
    const music = this.music;
    // A blocked/failed attempt must be retryable from the next gesture.
    this.pendingPlay = music.play().catch(() => {}).finally(() => {
      if (this.music === music) this.pendingPlay = null;
    });
  }

  /**
   * SECTION: OGG SFX PLAYER
   * Summary: Helper function to play a recorded sound clip (e.g., .ogg or .wav).
   */
  public preloadSfx(paths:string[]) {
    if(this.ctx)for(const path of paths)void this.getBuffer(path);
  }

  public async playSfxBuffer(path: string, volume: number = 0.5) {
    if (!this.ctx || !this.masterGain || this.ctx.state === 'suspended') return;
    
    const buffer = await this.getBuffer(path);
    if (!buffer) return;

    const source = this.ctx.createBufferSource();
    const gainNode = this.ctx.createGain();
    
    source.buffer = buffer;
    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    
    source.connect(gainNode);
    gainNode.connect(this.masterGain);
    
    source.start(0);
  }

  /**
   * SECTION: PROCEDURAL SFX
   * Summary: Generates sounds mathematically using oscillators. 
   * Useful for hits and UI feedback without needing assets.
   */
  playSFX(freq: number, type: 'square' | 'sawtooth' | 'triangle' = 'square', duration: number = 0.1) {
    if (!this.ctx || !this.masterGain || this.ctx.state === 'suspended') return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    g.gain.setValueAtTime(0.15, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playHit() {
    if (!this.ctx || !this.masterGain || this.ctx.state === 'suspended') return;
    const bufferSize = this.ctx.sampleRate * 0.1;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
    noise.connect(g);
    g.connect(this.masterGain);
    noise.start();
  }
}

export const audioManager = new AudioManager();
