/** Lowercase, diacritic-free, single-spaced — the lookup key for names. */
export function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

// Words that precede a street name in listing copy but are never part of one.
const STOP = new Set(['near', 'on', 'at', 'off', 'located', 'main', 'front', 'the', 'a',
  'big', 'quiet', 'beach', 'walking', 'private', 'frontage', 'facing', 'busy', 'wide',
  'from', 'to', 'in', 'of', 'and', 'price', 'alley', 'lane', 'beautiful', 'new', 'house',
  'villa', 'apartment', 'via', 'close']);

const TOKEN = String.raw`(?:\p{Lu}\p{Ll}*|\d{1,3})`;
// "Nguyen Van Thoai Street", "Tran Cao Van St.", "An Thuong 2 Road"
const EN = new RegExp(String.raw`((?:${TOKEN}\s+){1,5})(?:[Ss]treet|[Ss]t\.?|[Rr]oad|[Rr]d\.?)(?!\p{L})`, 'gu');
// "đường Lê Duẩn" — only the accented word: "Duong" alone is a common surname/street start.
// A number may be followed by punctuation ("đường Mỹ Khê 1, Sơn Trà").
const VI = new RegExp(String.raw`[đĐ]ường\s+((?:(?:\p{Lu}\p{Ll}*(?:\s+|$)|\d{1,3}(?:\s+|(?=[,.;)])|$))){2,5})`, 'gu');

function clean(raw: string): string | null {
  const tokens = raw.trim().split(/\s+/);
  while (tokens.length && STOP.has(tokens[0].toLowerCase())) tokens.shift();
  if (tokens.length < 2 || /^\d/.test(tokens[0])) return null;
  if (tokens.some(t => STOP.has(t.toLowerCase()))) return null;
  return tokens.join(' ');
}

/** First street name mentioned in a listing's text (by position), or null. */
export function extractStreet(text: string): { name: string; key: string } | null {
  const first = extractStreets(text)[0];
  return first ? { name: first.name, key: first.key } : null;
}

/** Every street mentioned, in order of position; index = start of the street name. */
export function extractStreets(text: string): { name: string; key: string; index: number }[] {
  const out: { name: string; key: string; index: number }[] = [];
  for (const re of [EN, VI]) {
    for (const m of text.matchAll(re)) {
      const name = clean(m[1]);
      if (!name) continue;
      // m[1] may carry leading stop-words that clean() dropped; point at the real name.
      const at = m[0].indexOf(m[1]) + m[1].indexOf(name.split(' ')[0]);
      out.push({ name, key: normalizeName(name), index: m.index! + at });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

/** Words that mark the next place as nearby rather than the property's own address. */
export const NEAR_BEFORE = /(?<![a-z])(?:near|close to|next to|opposite|across from|behind|within\s+\d+(?:\.\d+)?\s*(?:m|km|meters?|min(?:ute)?s?)(?:\s+(?:of|from|to))?|access to|parallel to|connects? to|connecting to|leading to|drive (?:to|from)|driving (?:to|from)|ride (?:to|from)|by (?:motor)?bike to|away from|walk(?:ing)?(?: distance)? (?:to|from)|minutes? (?:walk )?(?:to|from)|steps (?:to|from)|\d+\s*(?:m|km|meters?|min(?:ute)?s?)\s*(?:from|to)|gần|cạnh|đối diện)\s*(?:the\s+)?$/i;
// Same phrases with diacritics folded, for text already run through normalizeName.
const NEAR_BEFORE_FOLDED = /(?<![a-z])(?:gan|canh|doi dien)\s*$/;

/** True when the text just before `index` marks the mention as "near X". */
export function isNearMention(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 40), index);
  return NEAR_BEFORE.test(before) || NEAR_BEFORE_FOLDED.test(before);
}

/** Words that mark a place as something seen or faced, not where the property is ("view of the Hyatt"). */
export const VIEW_BEFORE = /(?<![a-z])(?:view(?:s)?\s+(?:of|to|toward|towards|over)|overlook(?:s|ing)?|facing|toward(?:s)?|in front of|across|from|view|nhìn ra|hướng)\s*(?:the\s+)?$/i;
