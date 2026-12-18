"""Render the game's original instrumental score, soundscapes and Foley.

Offline only: Python 3, NumPy, SciPy and FFmpeg with libmp3lame (or
imageio-ffmpeg). No external samples or recordings. Run from any directory:
    python scripts/build-jade-valley-audio.py [--out DIRECTORY]
"""

import argparse
import math
from pathlib import Path
import shutil
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
TAU = 2 * np.pi
RNG = np.random.default_rng(781403)
DEFAULT = Path(__file__).resolve().parents[1] / "public" / "assets" / "audio"


def tt(d):
    return np.arange(round(SR * d), dtype=float) / SR


def envelope(t, attack, release):
    # Raised cosine fades, with both end samples at zero.
    a = np.sin(.5 * np.pi * np.clip(t / attack, 0, 1)) ** 2
    r = np.sin(.5 * np.pi * np.clip((t[-1] - t) / release, 0, 1)) ** 2
    return a * r


def stereo(d):
    return np.zeros((len(tt(d)), 2), dtype=float)


def place(track, mono, pos, amp, pan, loop=False):
    p = np.clip((pan + 1) * np.pi / 4, 0, np.pi / 2)
    s = mono[:, None] * np.array([np.cos(p), np.sin(p)]) * amp
    start = round(pos * SR)
    n = len(track)
    if loop:
        start %= n
        h = min(n - start, len(s))
        track[start:start+h] += s[:h]
        if h < len(s):
            track[:len(s)-h] += s[h:]
    elif start < n:
        h = min(n - start, len(s))
        track[start:start+h] += s[:h]


def pitch(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def band(n, lo, hi):
    x = RNG.normal(0, 1, n)
    sig = sosfilt(butter(2, [lo, hi], btype="bandpass", fs=SR, output="sos"), x)
    return sig / max(np.std(sig), 1e-9)


def pluck(note, dur, vel=1, slide=0):
    t = tt(dur)
    freq = pitch(note)
    # Two detuned string courses, pluck position, slight dispersion, finger release.
    bend = .0016 * np.exp(-t * 18) + slide * np.exp(-t * 6)
    ph = TAU * np.cumsum(freq * (1 + bend)) / SR
    s = np.zeros_like(t)
    loc = RNG.uniform(.14, .22)
    for h in range(1, 13):
        v = np.sin(h * np.pi * loc) * np.exp(-.11*h) / h**.8
        tau = (.98 + (60-note)*.009) / (1 + .18*(h-1))
        a = ph * h * (1 + .000013*h*h)
        s += v * (np.sin(a) + .42*np.sin(a*(1.0011 + h*.000018))) * np.exp(-t/tau)
    s += .075 * band(len(t), 1100, 4700) * np.exp(-65*t)
    return vel * s * envelope(t, .004, .17)


def flute(note, dur, scoop=0):
    t = tt(dur)
    f = pitch(note)
    br = band(len(t), 800, 3500)
    jitter = .0008*np.sin(TAU*2.1*t+.2)
    shape = 1 - scoop*np.exp(-t*9) + jitter + .0028*(1-np.exp(-4*t))*np.sin(TAU*4.65*t)
    ph = TAU*np.cumsum(f*shape)/SR
    s = .65*np.sin(ph) + .095*np.sin(2*ph) + .041*np.sin(3*ph+.2) + .011*br
    return s * envelope(t, min(.19,dur/3), min(.29,dur/2)) * (.86+.12*np.sin(t*3.2))


def bell(f, dur, partials=(1, 2.02, 2.71, 4.13)):
    t = tt(dur)
    s = np.zeros_like(t)
    for i, ratio in enumerate(partials):
        s += np.sin(TAU*f*ratio*t+.08*i)*np.exp(-(1.7+i*2)*t)/(1+i*1.65)
    return s*envelope(t,.005,min(.22,dur/3))


def echo(x, loop=False, scale=1):
    y = x.copy()
    for delay, gain in [(43,.12),(91,.105),(137,.078),(231,.063),(337,.046),(498,.032),(654,.022),(811,.013)]:
        off = round(SR*delay/1000)
        wet = x[:, ::-1] if delay % 2 else x
        if loop:
            y += scale*gain*np.roll(wet,off,axis=0)
        elif off < len(y):
            y[off:] += scale*gain*wet[:-off]
    return y


def loop_band(dur, low, high):
    # Periodic spectral noise: the seam is an ordinary waveform transition.
    n = len(tt(dur)); f = np.fft.rfftfreq(n,1/SR)
    tap = np.exp(-.5*((np.log(np.maximum(f,1))-np.log(np.sqrt(low*high)))/(.38*np.log(high/low)))**2)
    spec = np.fft.rfft(RNG.normal(0,1,n))*tap
    spec[0] = 0
    sig = np.fft.irfft(spec,n)
    return sig/np.std(sig)


def music():
    x = stereo(32); beat = 2/3
    # 12-bar original response phrase for seven-string zither and low bamboo flute.
    bass = [50,45,47,43,50,47,52,45,43,47,45,50]
    ost = [(0,62,1),(.9,69,.46),(1.55,71,.58),(2.95,66,.63),
           (4.4,64,.87),(5.55,62,.47),(6.2,57,.6),(7.3,59,.57),
           (8,64,.86),(9,66,.43),(9.7,69,.6),(11.1,71,.87),
           (12.3,69,.56),(13.45,66,.63),(15,64,.65),
           (16,62,.95),(17.55,66,.6),(18.25,69,.72),(19.55,74,.73),
           (20.5,71,.6),(21,69,.43),(22.1,66,.68),(23.4,64,.58),
           (24.3,71,.80),(25.15,74,.55),(26.1,76,.78),(27.65,74,.55),
           (28.4,69,.73),(29.9,66,.58),(31.2,64,.53),
           (32,59,.83),(33.4,62,.69),(34.7,64,.53),(35.4,66,.5),
           (36.55,71,.83),(37.2,69,.47),(38,66,.62),(39.4,64,.52),
           (40.1,57,.85),(41.45,64,.62),(42.25,66,.64),(43.45,64,.55),
           (44,62,.99),(45.7,57,.44),(46.5,54,.45)]
    for bar,n in enumerate(bass):
        place(x,pluck(n,2.5),bar*4*beat+.09,.47,-.29,True)
        if bar in (1,3,5,7,9): place(x,pluck(n+7,1.48),(bar*4+2.65)*beat,.18,-.09,True)
    for b,n,amp in ost:
        place(x,pluck(n,1.95,slide=RNG.uniform(-.007,.003)),b*beat+.12,.52*amp,RNG.uniform(-.35,.20),True)
    airs = [(4.1,69,1.48),(5.78,71,.72),(6.70,69,1.3),(9.1,66,1.85),(11.2,64,1.65),
            (17.0,66,1.5),(19.0,69,1.7),(21.05,71,1.22),(22.45,74,1.75),
            (27.0,71,1.6),(29.0,69,1.25),(30.4,66,1.5),
            (35.4,64,1.42),(37.1,66,1.75),(39.2,69,1.4),(41.1,66,1.55),(43.1,64,.72),(44.2,62,2.2)]
    for b,n,d in airs:
        place(x,flute(n,d*beat,.012),b*beat,.205,.33,True)
    for b,n in [(0.03,81),(16.15,78),(32.1,76)]:
        place(x,bell(pitch(n),1.6),b*beat,.043,.07,True)
    return echo(x,True,.98)


def ambient(hall=False):
    dur = 20 if not hall else 18
    x = stereo(dur); t = tt(dur); ph = TAU*t/dur
    for side in range(2):
        ofs = side*.4
        air = loop_band(dur,100 if hall else 135, 510 if hall else 1260)
        water = loop_band(dur,460 if hall else 670, 1310 if hall else 4200)
        x[:,side] += (.054 if hall else .115)*air*(.76+.17*np.sin(2*ph+ofs)+.06*np.sin(5*ph+.4))
        x[:,side] += (.009 if hall else .065)*water*(.75+.18*np.sin(3*ph+2.4+ofs))
    if hall:
        for at,f,g,p in [(2.65,193,.077,-.48),(3.08,127,.042,-.45),(9.9,171,.05,.54),(15.15,148,.06,-.28)]:
            q = tt(.52)
            knock = (np.sin(TAU*f*q)*np.exp(-q*17)+.37*np.sin(TAU*f*1.65*q)*np.exp(-q*30)) * envelope(q,.012,.12)
            place(x,knock,at,g,p,True)
        place(x,bell(397,2),12.05,.019,.25,True)
    else:
        for at,f,to,d,p in [(2.62,1920,2380,.19,-.45),(2.91,2350,1950,.24,-.46),(8.8,1460,1940,.29,.57),(9.27,1680,1320,.13,.60),(15.4,2030,2320,.22,-.1)]:
            q=tt(d)
            contour=f+(to-f)*q/d + 65*np.sin(np.pi*q/d)
            s=np.sin(TAU*np.cumsum(contour)/SR)*envelope(q,.048,.075)
            place(x,s,at,.027,p,True)
    return echo(x,True,.62 if hall else .31)


def effects(name):
    durations = {"button":.18,"roll":1.70,"open-hall":1.40,"break-start":2.40,"break-finish":1.12,"realm-advance":2.64}
    x=stereo(durations[name]); dur=durations[name]
    def add(sig, at, gain, pan=0): place(x,sig,at,gain,pan)
    def rush(length,lo,hi):
        t=tt(length); return band(len(t),lo,hi) * np.sin(np.pi*t/(t[-1]+1/SR))**2
    if name == "button":
        t=tt(.105); s=np.sin(TAU*685*t)*np.exp(-t*112) + .27*np.sin(TAU*1088*t)*np.exp(-t*137)+ .23*band(len(t),1200,3100)*np.exp(-t*210)
        add(s*envelope(t,.002,.045),.002,.74); add(bell(410,.09),.019,.09,-.08)
    elif name == "roll":
        add(rush(.82,390,1730),.023,.068,-.13)
        for i,(at,f) in enumerate([(0.06,310),(.21,367),(.38,415),(.60,490),(.82,553),(1.13,659)]):
            add(bell(f,.63,(1,2.09,3.71)),at,.23+.022*i,(-.38 if i%2==0 else .38)*(1-i/8))
        add(pluck(69,.90,slide=-.01),.725,.26,-.1)
    elif name == "open-hall":
        t=tt(.89); panel=band(len(t),100,660)*(.45+.18*np.sin(104*t)+.15*np.sin(156*t))*.28
        panel += .078*np.sin(TAU*(130*t+8*t*t)+.25*np.sin(31*t))
        add(panel*envelope(t,.07,.27),.08,.53,-.35)
        add(pluck(42,.59),.02,.62,-.17);add(bell(127,.43,(1,1.54,2.71)),.68,.60,.13)
        add(bell(863,.49),.76,.08,.28)
    elif name == "break-start":
        t=tt(1.99)
        add((np.sin(TAU*(67*t+10*t*t))+.35*np.sin(TAU*149*t))*envelope(t,.40,.73),.06,.34)
        add(rush(1.54,160,1300),.11,.105,-.14)
        for at,n,g in [(0,38,.55),(.52,45,.27),(1.34,50,.29)]:
            add(pluck(n,1.07),at,g,(-.19 if n==45 else .13))
    elif name == "break-finish":
        add(rush(.48,320,1630),.04,.14)
        add(bell(242,.92,(1,1.45,2.36)),.005,.49,-.06)
        add(bell(364,.66,(1,2.11)),.21,.13,.12)
    else:
        for at,n,g,p in [(0,62,.57,-.23),(.30,69,.53,.19),(.67,71,.47,-.1),(1.11,74,.62,.12)]:
            add(pluck(n,1.28),at,g,p)
        add(bell(587,1.31,(1,2.01,3.03)),1.15,.25,.21)
        add(flute(74,1.04,.015),1.14,.19,-.11)
    return echo(x,False,.46 if name=="button" else .84)


def write(name,x,peak,ffmpeg,out,loop=False):
    # DC removal and linear peak gain preserve the transient structure.
    x-=x.mean(axis=0)
    if loop:
        # Put the coding boundary at a locally quiet crossing, then taper just
        # 1.8 ms: MP3 analysis padding cannot turn a loop seam into a click.
        k=min(SR//20,len(x)-2)
        hot=np.max(np.abs(x[:k]),axis=1) + np.max(np.abs(x[1:k+1]-x[:k]),axis=1)
        shift=int(np.argmin(hot))
        x=np.roll(x,-shift,axis=0)
        x*=envelope(np.arange(len(x))/SR,.0018,.0018)[:,None]
    else:
        x*=envelope(np.arange(len(x))/SR,.002,min(.16,len(x)/SR*.27))[:,None]
    x*=peak/max(abs(x).max(),1e-10)
    kbps = 88 if name=="music" else (72 if name.startswith("ambient") else 96)
    cmd=[ffmpeg,"-y","-hide_banner","-loglevel","error","-f","f32le","-ar",str(SR),"-ac","2","-i","pipe:0","-map_metadata","-1","-c:a","libmp3lame","-b:a",f"{kbps}k","-write_xing","1","-id3v2_version","0",str(out/(name+".mp3"))]
    subprocess.run(cmd,input=x.astype("<f4").tobytes(),check=True)
    print(f"{name}: {len(x)/SR:.3f} s, {abs(x).max():.3f} peak, {np.sqrt(np.mean(x*x)):.4f} RMS")


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--out",type=Path,default=DEFAULT)
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    ffmpeg=shutil.which("ffmpeg")
    if not ffmpeg:
        import imageio_ffmpeg
        ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    write("music",music(),.46,ffmpeg,args.out,True)
    write("ambient-valley",ambient(False),.27,ffmpeg,args.out,True)
    write("ambient-hall",ambient(True),.24,ffmpeg,args.out,True)
    for name,peak in [("button",.50),("roll",.57),("open-hall",.58),("break-start",.67),("break-finish",.55),("realm-advance",.66)]:
        write(name,effects(name),peak,ffmpeg,args.out)


if __name__ == "__main__":
    main()
