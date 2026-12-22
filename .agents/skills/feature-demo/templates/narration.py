import os, subprocess

os.chdir(os.path.dirname(os.path.abspath(__file__)))

# Absolute start of each line in the composition (seconds).
CUES = [
    ('intro', 0.4), ('b1', 5.0), ('a1', 15.4), ('a2', 22.4), ('a3', 28.4), ('m1', 34.9), ('m2', 38.8), ('outro', 47.0),
]
TEMPO = 1.05
FILTER = (
    'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB'
    ':stop_duration=0.3:stop_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-45dB,'
    f'areverse,atempo={TEMPO},loudnorm=I=-16:TP=-1.5:LRA=11'
)

os.makedirs('voice-final', exist_ok=True)
for name, _ in CUES:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'voice/{name}.wav', '-af', FILTER,
                    '-ar', '48000', f'voice-final/{name}.wav'], check=True)

end = 0
inputs, chains = [], []
for i, (name, t) in enumerate(CUES):
    path = f'voice-final/{name}.wav'
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                       '-of', 'csv=p=0', path]))
    print(f'{name:6} {t:6.2f} → {t + d:6.2f}')
    end = max(end, t + d)
    inputs += ['-i', path]
    ms = int(t * 1000)
    chains.append(f'[{i}:a]adelay={ms}|{ms}[d{i}]')
mix = ''.join(f'[d{i}]' for i in range(len(CUES)))
graph = ';'.join(chains) + f';{mix}amix=inputs={len(CUES)}:normalize=0,apad=whole_dur={end + 2:.2f}[a]'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-filter_complex', graph, '-map', '[a]',
                '-ar', '48000', '-ac', '2', 'narration.wav'], check=True)
print('narration.wav', round(end + 2, 2))
