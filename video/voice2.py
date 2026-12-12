# Generates timed ElevenLabs narration for each scene, then builds the timeline and subtitle cues.
# The API key is read from the environment and never written to disk.
import base64, json, os, re, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'voice2')
os.makedirs(OUT, exist_ok=True)

KEY = os.environ.get('ELEVENLABS_API_KEY')
if not KEY:
    raise SystemExit('ELEVENLABS_API_KEY is not set')
VOICE = 'hpp4J3VqNfWAUOO0d1Us'  # Bella: professional, bright, warm

SCENES = [
    ('s1', 'Meet Lyra. Your PC assistant, built with Claude, now in beta.'),
    ('s2', 'Slow computer? Hot fans? A strange internet connection? Where do you even start? Lyra starts by listening, not guessing.'),
    ('s3', 'First, Lyra reads. It checks your Windows version and activation status, your processor, memory, graphics card, disks, network, antivirus and startup programs. It only reads. It changes nothing.'),
    ('s4', 'Then it turns the report into a ready prompt. Paste it into any AI agent, and the agent analyses your PC, ranks the problems, and explains each fix in plain words.'),
    ('s5', 'Every change waits for your yes. Each fix shows the exact command first. Some things are refused, like turning off your antivirus, or activating Windows through unofficial tools.'),
    ('s6', 'Lyra also keeps a journal and tracks progress as a percentage. Small tasks add a few percent, big work adds five. Mistakes become lessons, and they never lower the level.'),
    ('s7', 'Read-only by default. Nothing changes without your yes. Lyra, the beta, built with Claude.'),
]

def synth(text):
    body = json.dumps({
        'text': text,
        'model_id': 'eleven_multilingual_v2',
        'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True},
    }).encode('utf-8')
    req = urllib.request.Request(
        'https://api.elevenlabs.io/v1/text-to-speech/%s/with-timestamps?output_format=mp3_44100_128' % VOICE,
        data=body, method='POST',
        headers={'xi-api-key': KEY, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode('utf-8'))

def cues_from(alignment):
    chars = alignment['characters']
    starts = alignment['character_start_times_seconds']
    ends = alignment['character_end_times_seconds']
    # Split into phrases at sentence or clause punctuation, and never more than 42 characters per cue.
    cues, buf, bstart, bend = [], '', None, None
    for c, s, e in zip(chars, starts, ends):
        if bstart is None:
            bstart = s
        buf += c
        bend = e
        cut = (c in '.?!' ) or (c == ',' and len(buf) > 24) or (c == ' ' and len(buf) > 42)
        if cut and buf.strip():
            cues.append({'start': bstart, 'end': bend, 'text': buf.strip()})
            buf, bstart = '', None
    if buf.strip():
        cues.append({'start': bstart, 'end': bend, 'text': buf.strip()})
    # Keep each cue on a sensible length.
    for cu in cues:
        cu['text'] = re.sub(r'\s+', ' ', cu['text'])
    return cues

GAP = 1.0      # pause between scenes
LEAD = 0.4     # narration starts this long after the scene starts
TAIL = 1.2     # time to read after the narration ends

timeline = {'scenes': [], 'cues': []}
t = 0.0
for sid, text in SCENES:
    res = synth(text)
    audio = base64.b64decode(res['audio_base64'])
    with open(os.path.join(OUT, sid + '.mp3'), 'wb') as f:
        f.write(audio)
    al = res['alignment']
    speech_end = al['character_end_times_seconds'][-1]
    dur = LEAD + speech_end + TAIL
    cues = cues_from(al)
    timeline['scenes'].append({'id': sid, 'start': round(t, 3), 'dur': round(dur, 3), 'audio_start': round(t + LEAD, 3), 'speech': round(speech_end, 3)})
    for cu in cues:
        timeline['cues'].append({'start': round(t + LEAD + cu['start'], 3), 'end': round(t + LEAD + cu['end'], 3), 'text': cu['text']})
    print(sid, 'speech', round(speech_end, 2), 's, scene', round(dur, 2), 's, cues', len(cues))
    t += dur + GAP

timeline['total'] = round(t - GAP, 3)
with open(os.path.join(HERE, 'timeline.json'), 'w', encoding='utf-8') as f:
    json.dump(timeline, f, ensure_ascii=False, indent=1)
with open(os.path.join(HERE, 'timeline.js'), 'w', encoding='utf-8') as f:
    f.write('window.TL = ' + json.dumps(timeline, ensure_ascii=False) + ';\n')

def srt_time(x):
    ms = int(round(x * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return '%02d:%02d:%02d,%03d' % (h, m, s, ms)

with open(os.path.join(HERE, 'lyra_intro_subtitles.srt'), 'w', encoding='utf-8') as f:
    for i, cu in enumerate(timeline['cues'], 1):
        f.write('%d\n%s --> %s\n%s\n\n' % (i, srt_time(cu['start']), srt_time(cu['end']), cu['text']))
print('total', timeline['total'], 's, cues', len(timeline['cues']))
