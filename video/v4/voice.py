# Timed narration: Lyra speaks for herself. Writes voice/*.mp3 and timeline.json (scenes, subtitle cues, mouth shapes).
# The API key comes from the environment and is never written anywhere.
import base64, json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'voice'); os.makedirs(OUT, exist_ok=True)
VOICE = 'hpp4J3VqNfWAUOO0d1Us'  # Bella, the same voice as in the first video
CLIPS = [  # id, text, pause before (s), pause after (s)
 ('a1', "Hi, I'm Lyra. This is how I looked in my first video. A lot has changed since then.", 0.9, 0.0),
 ('a2', "That's better.", 2.9, 1.5),
 ('b', "I'm a PC assistant for Windows, built with Claude. Until now, you made a report, copied it, and pasted it into an AI chat. Now, the AI can ask your PC directly.", 0.4, 1.0),
 ('c', "You ask in plain words. Claude picks the check it needs. I read the PC, and send back the facts. This works through MCP, and my server runs on your own computer.", 0.5, 1.0),
 ('d', "I have seven checks. Hardware and Windows. Processor and memory load. Disk space. Errors and crashes. Startup programs. Security. And the network.", 0.5, 1.4),
 ('e', "I only read. I have no tool that can change your PC. And when I recognise a name, an account ID, or a local address, I replace it with a label before the AI sees it.", 0.5, 1.2),
 ('f', "I make mistakes, too. Once, I reported zero percent processor load, while programs were running. All my tests had passed. Now I measure for about two and a half seconds, and a new test checks the number itself.", 0.5, 1.2),
 ('g', "I was optimized with Claude Opus five point six. I'm still in beta, and my code is open. You can install me in Claude Code with one command. Thank you for watching!", 0.5, 4.0),
]
SHOW = [('zero percent', '0 %'), ('two and a half seconds', '2.5 seconds'), ('five point six', '5.6'), ('recognise', 'recognize')]
def synth(i):
    cid, text = CLIPS[i][0], CLIPS[i][1]; cache = os.path.join(OUT, cid + '.json')
    if os.path.exists(cache):
        old = json.load(open(cache, encoding='utf-8'))
        if old['text'] == text: return old
    body = {'text': text, 'model_id': 'eleven_multilingual_v2', 'seed': 7,
            'voice_settings': {'stability': 0.42, 'similarity_boost': 0.8, 'style': 0.3, 'use_speaker_boost': True}}
    if i: body['previous_text'] = CLIPS[i-1][1]
    if i + 1 < len(CLIPS): body['next_text'] = CLIPS[i+1][1]
    r = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_192', data=json.dumps(body).encode(), method='POST',
        headers={'xi-api-key': os.environ['ELEVENLABS_API_KEY'], 'Content-Type': 'application/json'})
    d = json.loads(urllib.request.urlopen(r, timeout=120).read())
    open(os.path.join(OUT, cid + '.mp3'), 'wb').write(base64.b64decode(d['audio_base64']))
    a = d['alignment']; res = {'text': text, 'c': a['characters'], 's': a['character_start_times_seconds'], 'e': a['character_end_times_seconds']}
    json.dump(res, open(cache, 'w', encoding='utf-8')); return res
def cues(a, t0):
    out, buf, bs, be = [], '', None, 0
    for c, s, e in zip(a['c'], a['s'], a['e']):
        if bs is None: bs = s
        buf += c; be = e
        if c in '.?!' or (c == ',' and len(buf) > 22) or (c == ' ' and len(buf) > 44): out.append([bs, be, buf]); buf, bs = '', None
    if buf.strip(): out.append([bs, be, buf])
    for i in range(len(out)-1, 0, -1):  # no line with a single short word
        if len(out[i][2].strip()) < 6: out[i-1] = [out[i-1][0], out[i][1], out[i-1][2] + out[i][2]]; del out[i]
    res = []
    for s, e, x in out:
        x = re.sub(r'\s+', ' ', x).strip()
        for p, q in SHOW: x = x.replace(p, q)
        res.append({'start': round(t0+s, 3), 'end': round(t0+e, 3), 'text': x})
    return res
def words(a, t0):
    out, w, ws = [], '', 0
    for c, s, e in zip(a['c'] + [' '], a['s'] + [0], a['e'] + [0]):
        if c.isalnum() or c == "'":
            if not w: ws = s
            w += c; we = e
        elif w: out.append({'w': w.lower(), 's': round(t0+ws, 3), 'e': round(t0+we, 3)}); w = ''
    return out
T = {'clips': [], 'cues': [], 'words': [], 'mouth': []}; t = 0.0
for i, (cid, text, before, after) in enumerate(CLIPS):
    a = synth(i); start = t + before; speech = a['e'][-1]
    T['clips'].append({'id': cid, 'from': round(t, 3), 'audio': round(start, 3), 'speech': round(speech, 3), 'to': round(start + speech + after, 3)})
    T['cues'] += cues(a, start); T['words'] += words(a, start)
    T['mouth'] += [[c.lower(), round(start+s, 3), round(start+e, 3)] for c, s, e in zip(a['c'], a['s'], a['e'])]
    t = start + speech + after
T['total'] = round(t, 3)
json.dump(T, open(os.path.join(HERE, 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False)
open(os.path.join(HERE, 'timeline.js'), 'w', encoding='utf-8').write('window.TL=' + json.dumps(T, ensure_ascii=False) + ';\n')
for c in T['clips']: print(c)
print('total', T['total'], 's; characters', sum(len(c[1]) for c in CLIPS))
