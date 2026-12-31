// How a line is said. Lines carry a few marks that Kitten TTS 2 understands:
//   [excited] at the start: the mood of the whole line
//   <laugh> anywhere: a sound, right there
//   (((this))): lean on a word
// Older voices would read those out, so they get the line without them, and so do captions.
export const MOODS = ['angry', 'contemplative', 'excited', 'joyful', 'mundane', 'nervous', 'sad', 'stern', 'surprised', 'tender'];
export const SOUNDS = ['gasp', 'giggle', 'growl', 'gulp', 'laugh', 'pause', 'scoff', 'sigh', 'sob', 'um'];
// how fast, against the voice's own reading speed, which is closer to an audiobook than a race
export const SPEEDS = { slow: 1, normal: 1.12, fast: 1.24, rapid: 1.36 };
export const paceOf = (energy) => 1.04 + energy * 0.28;

const MOOD = new RegExp(`\\s*\\[(${MOODS.join('|')})\\]\\s*`, 'gi'), SOUND = new RegExp(`\\s*<(${SOUNDS.join('|')})>`, 'gi'), LEAN = /\(\(\(([^()]{1,80})\)\)\)/g;
const upper = (t) => t.replace(/^((?:\s*(?:\[[a-z]+\]|<[a-z]+>|\(\(\()\s*)*)(\p{Ll})/u, (_, lead, c) => lead + c.toUpperCase());
const neat = (t) => t.replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').replace(/([,;:])(?=[,.!?;:])/g, '').replace(/^[\s,.;:]+/, '').trim();
// "Jess's off" is a mouthful: after a name ending in s, say "Jess is off", "Jess has got it", "Jess' shield"
const HAS = /^(got|been|gone|come|dropped|found|landed|lost|not used|used|woken|stopped|swapped|scrambled|tipped|put|had|sent|picked|noticed|never|done)\b/i, OWNS = /^(shield|doing|problem|face|mate|marble)\b/i;
const fill = (t, vars, by = (v) => v) => t.replace(/\{(\w+)\}(?:'s\s+((?:<\w+>\s*|\(\(\()*)(?=(\w+(?: \w+)?)))?/g, (all, k, marks, next) => {
  const v = by(String(vars[k] ?? '')); if (next === undefined) return v; return v + (/[sxz]$/i.test(v) ? (OWNS.test(next) ? "' " : HAS.test(next) ? ' has ' : ' is ') : "'s ") + marks;
});

export const plain = (t) => neat(t.replace(MOOD, ' ').replace(SOUND, ' ').replace(LEAN, '$1'));
// A name as somebody would say it: no emoji, nothing that looks like a mark, and "PRIYA" isn't spelled out
export const sayable = (v) => { const t = v.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu, ' ').replace(/[[\]<>{}*_~|\\^`"]|\({2,}|\){2,}/g, ' ').replace(/\s+/g, ' ').trim(); return /^[A-Z]{3,}$/.test(t) && /[AEIOUY]/.test(t) ? t[0] + t.slice(1).toLowerCase() : t; };

// A line ready to go: what the caption shows, and what's said with and without the marks.
export function deliver(line, vars = {}, mood = '') {
  const own = MOODS.find((m) => new RegExp(`\\[${m}\\]`, 'i').test(line)), body = line.replace(MOOD, ' '), said = upper(neat(fill(body, vars, sayable)));
  return { text: upper(fill(plain(line), vars)), bare: upper(neat(fill(plain(line), vars, sayable))), acted: `${own || mood ? `[${own || mood}] ` : ''}${said}` };
}

// What a commentator is called: the name of the voice. Older Kitten voices only have a code, so
// they get the name the same voice has in later versions.
const CODES = { 'expr-voice-2-f': 'Bella', 'expr-voice-2-m': 'Jasper', 'expr-voice-3-f': 'Luna', 'expr-voice-3-m': 'Bruno', 'expr-voice-4-f': 'Rosie', 'expr-voice-4-m': 'Hugo', 'expr-voice-5-f': 'Kiki', 'expr-voice-5-m': 'Leo' };
export function voiceName(id, label) {
  if (CODES[id]) return CODES[id];
  const raw = String(label && label !== id ? label : id || '').replace(/\.(wav|mp3|npz|pt)$/i, '').replace(/\(.*?\)/g, ' ').replace(/^(en|us|gb|af|am|bf|bm)[-_]/, '');
  const t = raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_./\\]+/g, ' ').replace(/\s+/g, ' ').trim(); return t ? (/^[A-Z]{3,}$/.test(t) ? t[0] + t.slice(1).toLowerCase() : t.replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase())).slice(0, 28) : '';
}
export function boothNames(voices, picked) {
  const label = new Map(voices), [a, b] = [0, 1].map((i) => voiceName(picked[i], label.get(picked[i])) || ['Jasper', 'Bruno'][i]);
  return [a, a === b ? `${b} Two` : b];
}

// Whatever the AI wrote, as a line we can use: the marks we know, however it laid them out, and nothing else.
export function readAi(raw) {
  const sound = (w) => { w = w.toLowerCase(); return SOUNDS.find((s) => w.startsWith(s) && s !== 'um' || w === s) || (/^(chuckl|snigger|snort|cackl)/.test(w) ? 'giggle' : ''); };
  let t = String(raw || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\*\*|#+|`/g, ' ').replace(/\*([^*\n]{2,40})\*/g, (_, w) => { const q = sound(w.trim()); return q ? ` <${q}> ` : / /.test(w.trim()) ? ' ' : ` (((${w.trim()}))) `; }).replace(/\*/g, ' ').split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 3).join(' ');
  let mood = '', speed = ''; const word = (w) => { w = w.toLowerCase().trim(); if (!mood && MOODS.includes(w)) mood = w; else if (!speed && SPEEDS[w]) speed = w; };
  t = t.replace(/"?\b(mood|emotion|tone|speed|pace)"?\s*[:=]\s*"?([a-z]+)"?\s*[,;|]?/gi, (_, k, w) => { word(w); return ' '; }).replace(/"?\bline"?\s*[:=]\s*/gi, ' ').replace(/[[(]([a-z ,/|]{3,40})[\])](?!\))/gi, (all, inner) => { const w = inner.split(/[\s,/|]+/).filter(Boolean); if (all[0] === '(' && !w.every((x) => MOODS.includes(x.toLowerCase()) || SPEEDS[x.toLowerCase()] || sound(x))) return all; w.forEach(word); const s = w.length < 3 && w.map(sound).find(Boolean); return s && !w.some((x) => MOODS.includes(x.toLowerCase())) ? ` <${s}> ` : ' '; });
  // a bare "excited, fast:" or "excited | fast |" at the front
  t = t.replace(/^\s*"?\s*((?:[a-z]+\s*[,|/-]?\s*){1,2})[|:]\s*/i, (all, w) => { const l = w.split(/[\s,|/-]+/).filter(Boolean); if (!l.every((x) => MOODS.includes(x.toLowerCase()) || SPEEDS[x.toLowerCase()])) return all; l.forEach(word); return ''; });
  let sounds = 0, leans = 0;
  t = t.replace(/<\/?\s*([a-z]+)\s*\/?>/gi, (_, w) => (sound(w) && sounds++ < 2 ? ` <${sound(w)}> ` : ' ')).replace(LEAN, (_, w) => (leans++ ? w : `\u0001${w}\u0002`)).replace(/\({2,}|\){2,}/g, ' ').replace(/\u0001/g, '(((').replace(/\u0002/g, ')))');
  t = t.replace(/[[\]{}|"]/g, ' ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, ' ').replace(/^\s*[\p{L}]{2,14}\s*:\s+/u, '').replace(/\s+/g, ' ').trim();
  // two short sentences at the most
  const parts = t.split(/(?<=[.!?])\s+(?=[^.!?\s])/); let out = ''; for (const p of parts) { if (out && (plain(`${out} ${p}`).length > 120 || plain(out).split(/\s+/).length > 13)) break; out += (out ? ' ' : '') + p; }
  out = neat(out); const words = plain(out); if (words.length < 6 || words.length > 170 || !/\p{L}{2}/u.test(words)) return null;
  if (!/[.!?]$/.test(words)) out += '.';
  if (!mood) mood = /!$/.test(words) ? 'excited' : ''; return { line: out, mood, speed: speed || (/!/.test(words) ? 'fast' : 'normal') };
}
