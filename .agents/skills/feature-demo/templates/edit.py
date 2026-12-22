import json, os, subprocess, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))

def ramp(a, b, n):
    return [(a, a + .5, 2), (a + .5, b - .5, n), (b - .5, b, 2)]

# Each clip: the recording, then its segments, in source seconds (rec/marks.json).
#   (a, b, speed) plays a stretch, ramp(a, b, N) speeds up a wait, (t, 'hold', seconds) freezes the frame at t.
CLIPS = {
    'before': ('before/rec/app.mp4', [(.5, 4, 1), *ramp(4, 12, 6), (12, 15, 1), (14.95, 'hold', 3)]),
    'after': ('rec/app.mp4', [(.5, 6, 1), *ramp(6, 12, 5), (12, 14, 1), (13.95, 'hold', 4), (14, 20, 1)]),
    'mbefore': ('before-mobile/rec/app.mp4', [(.5, 5, 1)]),
    'mafter': ('mobile/rec/app.mp4', [(.5, 4, 1), *ramp(4, 10, 6), (10, 12, 1), (11.95, 'hold', 1.5)]),
}
XF = .35

def seg_dur(seg):
    a, b, s = seg
    return s if b == 'hold' else (b - a) / s

def dur(segs):
    return sum(seg_dur(x) for x in segs)

def to_edit(segs, t):
    out = 0
    for a, b, s in segs:
        if b == 'hold':
            if t > a:
                out += s
            continue
        if t <= b:
            return out + max(t - a, 0) / s
        out += (b - a) / s
    return out

def render(first, second, out):
    f_src, f_segs = CLIPS[first]
    s_src, s_segs = CLIPS[second]
    parts = []
    for tag, segs in (('f', f_segs), ('s', s_segs)):
        idx = 0 if tag == 'f' else 1
        labels = []
        for i, (a, b, sp) in enumerate(segs):
            if b == 'hold':
                parts.append(f'[{idx}:v]trim=start={a}:duration=0.05,setpts=PTS-STARTPTS,fps=30,trim=end_frame=1,tpad=stop_mode=clone:stop_duration={sp}[{tag}{i}]')
            else:
                parts.append(f'[{idx}:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{sp}[{tag}{i}]')
            labels.append(f'[{tag}{i}]')
        parts.append(f"{''.join(labels)}concat=n={len(labels)}:v=1:a=0,fps=30,format=yuv420p[{tag}]")
    off = dur(f_segs) - XF
    parts.append(f'[f][s]xfade=transition=fade:duration={XF}:offset={off:.3f}[v]')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f_src, '-i', s_src,
                    '-filter_complex', ';'.join(parts), '-map', '[v]', '-c:v', 'libx264', '-crf', '14', out], check=True)
    return off

def marks(name, base):
    src, segs = CLIPS[name]
    m = json.load(open(src.replace('app.mp4', 'marks.json')))
    return {x['label']: round(base + to_edit(segs, x['t']), 2) for x in m['marks']}

off = render('before', 'after', 'desk.mp4')
print('desk', round(off + dur(CLIPS['after'][1]), 2), 'switch', round(off, 2))
print(' before', marks('before', 0))
print(' after', marks('after', off))
off = render('mbefore', 'mafter', 'mob.mp4')
print('mob', round(off + dur(CLIPS['mafter'][1]), 2), 'switch', round(off, 2))
print(' mbefore', marks('mbefore', 0))
print(' mafter', marks('mafter', off))
for n in ('before', 'after', 'mafter'):
    src, segs = CLIPS[n]
    print(n, 'fast', [(round(to_edit(segs, a), 2), round(to_edit(segs, b), 2), s) for a, b, s in segs if b != 'hold' and s > 2])
