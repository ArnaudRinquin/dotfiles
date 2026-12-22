# Narrates a demo in French with Chatterbox Multilingual (MIT, local).
#
#   ~/.local/share/feature-demo-tts/bin/python ~/.claude/skills/feature-demo/scripts/voice.py \
#       demos/<name>/voice.json demos/<name>/voice [--ref ~/.claude/skills/feature-demo/voice/arnaud-ref.wav]
#
# voice.json: [{"id": "a1", "text": "…"}, …]. Writes <out>/<id>.wav and <out>/durations.json.
import argparse, json, os, sys

import torch
import torchaudio as ta
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

p = argparse.ArgumentParser()
p.add_argument('script')
p.add_argument('out')
p.add_argument('--ref', default=os.path.expanduser('~/.claude/skills/feature-demo/voice/arnaud-ref.wav'))
p.add_argument('--only', nargs='*')
p.add_argument('--exaggeration', type=float, default=0.5)
p.add_argument('--cfg', type=float, default=0.5)
a = p.parse_args()
if not os.path.exists(a.ref):
    sys.exit(f'voice reference not found: {a.ref}')

device = 'mps' if torch.backends.mps.is_available() else 'cpu'
model = ChatterboxMultilingualTTS.from_pretrained(device=device)
ref = a.ref

os.makedirs(a.out, exist_ok=True)
durations_path = os.path.join(a.out, 'durations.json')
durations = json.load(open(durations_path)) if os.path.exists(durations_path) else {}
for line in json.load(open(a.script)):
    if a.only and line['id'] not in a.only:
        continue
    wav = model.generate(line['text'], language_id='fr', audio_prompt_path=ref,
                         exaggeration=a.exaggeration, cfg_weight=a.cfg)
    path = os.path.join(a.out, f"{line['id']}.wav")
    ta.save(path, wav, model.sr)
    durations[line['id']] = round(wav.shape[-1] / model.sr, 2)
    print(line['id'], durations[line['id']], flush=True)
json.dump(durations, open(durations_path, 'w'), indent=2)
