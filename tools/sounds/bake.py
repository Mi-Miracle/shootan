"""Збирає public/sounds з вільних записів. Запуск: python3 -I bake.py <тека з джерелами> <public/sounds>
Джерела (звідки взято: LICENSE.txt у public/sounds):
  guns/<тека зброї>/*.wav   розпакований Prepared SFX Library.7z
  cars/*.wav, *.mp3         двигуни, стартер, двері, шини
  foley/*.wav               затвори
Постріли: окремі постріли зблизька, далекий (far) узято з записів здалеку. Петлі двигунів і шин у wav: mp3 лишає на стику щілину."""
import subprocess, sys, wave
from pathlib import Path
import numpy as np

SRC, OUT, SR = Path(sys.argv[1]), Path(sys.argv[2]), 32000
# назва: файл, миті пострілів, скільки секунд лишати
SHOTS = {
    'ak': ('AK-47/C_28P', [0.61, 3.25, 6.02], 1.2), 'carbine': ('AR-15/D_32P', [0.70, 5.64], 1.2), 'rifle': ('Mosin Nagant/M_21P', [1.03, 5.01, 9.15], 1.9), 'sniper': ('1917/B_24P', [1.30, 6.73], 1.9),
    'sks': ('SKS/U_14P', [3.57, 6.75, 10.21], 1.4), 'smg': ('Carl Gustav M45/G_31P', [0.31, 3.50, 6.72], 0.9), 'ppsh': ('PPSh/P_30P', [0.96, 4.38, 8.24], 0.9), 'pistol': ('Walther PPQ/X_39P', [1.40, 6.44, 10.66], 1.1),
    'light': ('Bersa/F_47P', [0.33, 4.40], 1.0), 'heavy': ('1911/A_42P', [0.94, 5.00], 1.2), 'revolver': ('Smith & Wesson 642/V_27P', [0.80, 6.21], 1.2), 'small': ('Ruger Mark III/R_35P', [0.48, 4.48], 0.8),
    'shotgun': ('Model 12/K_22P', [0.84, 7.44], 1.5), 'pump': ('CD/H_21P', [0.46, 3.07], 1.5), 'sawn': ('Mossberg/N_30P', [1.69, 4.96], 1.5),
    'far_auto': ('AK-47/C_31P', [0.33, 4.40], 1.9), 'far_rifle': ('Mosin Nagant/M_26P', [1.13, 6.10], 2.4), 'far_pistol': ('Bersa/F_41P', [0.43, 4.80], 1.6), 'far_shotgun': ('Model 12/K_17P', [0.90, 7.05], 2.0),
}
CUTS = { # назва: файл, від, до
    'mag_out': ('foley/assaultriflereload1_0.wav', 0.13, 0.36), 'mag_in': ('foley/assaultriflereload1_0.wav', 1.00, 1.17), 'bolt': ('foley/assaultriflereload1_0.wav', 1.13, 1.52), 'slide': ('foley/gunreload1.wav', 1.22, 1.56), 'rack': ('foley/shotguncock_0.wav', 0.02, 0.47),
    'door_open': ('cars/door_opening.wav', 0.06, 0.95), 'door_shut': ('cars/door_closing.wav', 0.05, 0.42), 'starter': ('cars/engine_start_up_01.wav', 0.0, 1.78),
}
LOOPS = { # назва: файл, від, скільки, частота запису
    'petrol': ('cars/loop_0.wav', 0.0, 0.70, 22050), 'diesel': ('cars/engine_heavy_loop_0.wav', 0.2, 1.8, 22050), 'skid': ('cars/tires_squal_loop.wav', 0.2, 1.6, 32000),
}

def read(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def level(x, top=0.95): return x * (top / max(1e-6, np.abs(x).max()))
def mp3(name, x):
    raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', '-map_metadata', '-1', str(OUT / f'{name}.mp3')], input=raw, check=True)
def fade(x, k=0.35):
    n = int(len(x) * k); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; m = int(SR * 0.002); x[:m] *= np.linspace(0, 1, m); return x
def loop(x, n, sr):
    """Зшиває кінець із початком: шукає зсув, де вони найсхожіші, і зводить їх накладанням."""
    m = int(sr * 0.06); best, at = -2, n; head = x[:m]
    for k in range(int(n * 0.86), min(n, len(x) - m)):
        t = x[k:k + m]; c = float(np.dot(head, t) / (np.linalg.norm(head) * np.linalg.norm(t) + 1e-9))
        if c > best: best, at = c, k
    y = x[:at].copy(); w = np.linspace(0, 1, m); y[:m] = x[at:at + m] * (1 - w) + x[:m] * w; print(f'   стик {best:.2f}, {at / sr:.2f} с'); return y

OUT.mkdir(parents=True, exist_ok=True)
for name, (file, times, dur) in SHOTS.items():
    x = read(SRC / 'guns' / f'{file}.wav')
    for i, t in enumerate(times):
        a = int((t - 0.03) * SR); k = a + int(np.argmax(np.abs(x[a:a + int(0.09 * SR)]) > 0.15)) - int(0.002 * SR); mp3(f'{name}{i}', level(np.tanh(level(fade(x[k:k + int(dur * SR)].copy())) * 3.2)))  # tanh: тіло й відлуння пострілу ближчі до гучності самого удару
for name, (file, a, b) in CUTS.items(): mp3(name, level(fade(read(SRC / file)[int(a * SR):int(b * SR)].copy(), 0.2), 0.8))
for name, (file, a, dur, sr) in LOOPS.items():
    print(name); y = level(loop(read(SRC / file, sr)[int(a * sr):], int(dur * sr), sr), 0.8)
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y * 32767).astype('<i2').tobytes())
