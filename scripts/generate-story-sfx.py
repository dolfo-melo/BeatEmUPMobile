"""Original synthesized one-shot sound effects; no external samples or music."""
import numpy as np, shutil, subprocess, wave, tempfile
from pathlib import Path
rng=np.random.default_rng(421)
rate=22050
out=Path('public/story/sfx');out.mkdir(parents=True,exist_ok=True)
def noise(t):
    n=rng.uniform(-1,1,len(t));return np.r_[n[0],np.diff(n)]*.55
def sweep(t,f0,f1):
    k=(f1-f0)/max(t[-1],1/rate);return np.sin(2*np.pi*(f0*t+.5*k*t*t))
def envelope(t,attack,decay):
    return np.minimum(t/attack,1)*np.exp(-t/decay)
def make(name,duration,fn):
    t=np.arange(round(duration*rate))/rate
    samples=fn(t)
    samples*=np.minimum(1,(duration-t)/.012)
    samples=np.tanh(samples*1.5)*.76
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name,'wb') as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes((samples*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f.name,'-c:a','libvorbis','-q:a','4',str(out/(name+'.ogg'))],check=True)
make('jab',.19,lambda t:.7*noise(t)*envelope(t,.0016,.027)+.52*sweep(t,190,80)*envelope(t,.002,.055))
make('heavy',.32,lambda t:.48*noise(t)*envelope(t,.001,.041)+.8*sweep(t,130,44)*envelope(t,.003,.105)+.20*sweep(t,340,100)*envelope(t,.001,.045))
make('whoosh',.20,lambda t:noise(t)*np.sin(np.pi*np.minimum(t/.20,1))**2*.44)
make('dodge',.26,lambda t:.35*noise(t)*envelope(t,.025,.09)+.18*sweep(t,240,80)*envelope(t,.018,.07))
make('step',.13,lambda t:.26*noise(t)*envelope(t,.004,.022)+.35*sweep(t,110,58)*envelope(t,.002,.032))
make('ko',.42,lambda t:.64*sweep(t,108,39)*envelope(t,.005,.15)+.4*noise(t)*envelope(t,.003,.07))
make('ready',.19,lambda t:.25*noise(t)*envelope(t,.001,.02)+.28*sweep(t,550,200)*envelope(t,.004,.045))
