// Search of the destination chooser. A term matches from the start of a word only (spaces may be left out:
// "dalat"), marks that were typed are respected ("Ý" is not "yên"), and every hit is ranked so that Enter
// goes to the place or the country whose name was typed, not to one whose description mentions the letters.

// lower case without Vietnamese (or any other) diacritics: "Đà Lạt" -> "da lat"
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

const plain = (s) => String(s ?? '').normalize('NFC').toLowerCase();
const words = (s) => plain(s).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
// tone or vowel marks; the bar of "đ" alone does not count
const hasMarks = (t) => /[\u0300-\u036f]/.test(t.normalize('NFD'));

// every word of a field with all that follows it, spaces removed, with marks (m) and without (f)
function field(texts) {
  const m = [];
  for (const text of texts) {
    const list = words(text);
    for (let i = 0; i < list.length; i++) m.push(list.slice(i).join(''));
  }
  return { m, f: m.map(fold) };
}

// one destination: its name, its country, other words about it (continent, kind, tags) and its description
export const searchEntry = ({ name, country, extra = [], blurb = '' }) => ({
  name: field([name]), country: field([country]), extra: field(extra), blurb: field([blurb]),
});

const starts = (f, term) => f[term.key].some((tail) => tail.startsWith(term.t));

// -> { terms, rank }: rank[i] is how well entries[i] matches (0 is best), Infinity when it does not at all
export function searchEntries(entries, query) {
  const terms = words(query).map((t) => {
    // marks are held to if any place has that very word; if none does (another spelling), they are ignored
    const exact = hasMarks(t) && entries.some((e) => Object.values(e).some((f) => f.m.some((tail) => tail.startsWith(t))));
    return exact ? { t, key: 'm' } : { t: fold(t), key: 'f' };
  });
  if (!terms.length) return { terms, rank: entries.map(() => 0) };
  const key = terms.every((x) => x.key === 'm') ? 'm' : 'f';
  const whole = terms.map((x) => (key === 'm' ? x.t : fold(x.t))).join('');
  const all = (e, groups) => terms.every((x) => groups.some((g) => starts(e[g], x)));
  const rank = entries.map((e) => {
    if (!all(e, ['name', 'country', 'extra', 'blurb'])) return Infinity;
    const name = e.name[key][0] ?? '', country = e.country[key][0] ?? '';
    const tiers = [
      name === whole, country === whole,
      name.startsWith(whole), country.startsWith(whole),
      e.name[key].some((tail) => tail.startsWith(whole)),
      all(e, ['name']), all(e, ['name', 'country']), all(e, ['name', 'country', 'extra']),
    ];
    const tier = tiers.indexOf(true);
    return tier < 0 ? tiers.length : tier;
  });
  return { terms, rank };
}

// the parts of `text` (NFC) that the terms matched, as [from, to) pairs in order
export function matchedRanges(text, terms) {
  const chars = [...String(text).normalize('NFC')];
  const at = [0];
  for (const c of chars) at.push(at[at.length - 1] + c.length);
  const letter = (c) => /[\p{L}\p{M}\p{N}]/u.test(c);
  const out = [];
  for (let i = 0; i < chars.length; i++) {
    if (!letter(chars[i]) || (i && letter(chars[i - 1]))) continue; // not the start of a word
    let end = -1;
    for (const { t, key } of terms) {
      let got = '', j = i;
      for (; j < chars.length && got.length < t.length; j++) {
        if (letter(chars[j])) got += key === 'm' ? plain(chars[j]) : fold(chars[j]);
      }
      if (got.startsWith(t)) end = Math.max(end, j);
    }
    if (end > 0) out.push([at[i], at[end]]);
  }
  return out;
}
