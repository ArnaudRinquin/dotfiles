import json, os, subprocess, sys, urllib.error, urllib.request

KEY_FILE = os.path.expanduser('~/.config/feature-demo/elevenlabs.key')
VOICE = 'F9KUTOne5xOKqAbIU7yg'
MODEL = 'eleven_multilingual_v2'
SETTINGS = {'stability': 0.4, 'similarity_boost': 0.75, 'style': 0.3, 'use_speaker_boost': True}

args = sys.argv[1:]
if len(args) < 2:
    sys.exit('usage: eleven.py <voice.json> <outdir> [--voice id] [--only id …]')
script, out = args[0], args[1]
voice = args[args.index('--voice') + 1] if '--voice' in args else VOICE
only = set(args[args.index('--only') + 1:]) if '--only' in args else None
if not os.path.exists(KEY_FILE):
    sys.exit(f'missing {KEY_FILE}')
key = open(KEY_FILE).read().strip()
os.makedirs(out, exist_ok=True)

lines = [l for l in json.load(open(script)) if not only or l['id'] in only]
print(sum(len(l['text']) for l in lines), 'chars ≈ credits')
for l in lines:
    body = json.dumps({'text': l['text'], 'model_id': MODEL, 'language_code': 'fr', 'voice_settings': SETTINGS}).encode()
    req = urllib.request.Request(
        f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128',
        data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    try:
        mp3 = urllib.request.urlopen(req).read()
    except urllib.error.HTTPError as e:
        sys.exit(f'{l["id"]}: {e.code} {e.read()[:300]}')
    open(f'{out}/{l["id"]}.mp3', 'wb').write(mp3)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{out}/{l["id"]}.mp3', f'{out}/{l["id"]}.wav'], check=True)
    print('ok', l['id'])
