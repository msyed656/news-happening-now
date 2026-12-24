// QUOTE CHECK (24 Dec: a farm-bill Short credited Trump's words to a White House spokesperson). Every on-screen quote must
// be word for word in one of the articles read, said there by the person named, and at most 28 words.
const norm = (s) => String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SAY = 'said|says|told|wrote|added|stated|called|posted|warned|argued|insisted|declared';
export function quoteProblem(quote, who, articles) {
  const parts = String(quote).split(/…|\.{3}/).map(norm).filter((p) => p.split(' ').length >= 3);
  if (!parts.length) return norm(quote) ? '' : 'empty quote'; if (norm(quote).split(' ').length > 28) return 'quote is over 28 words';
  const last = norm(String(who).split(/[,(]/)[0]).split(' ').filter((w) => !/^(jr|sr|ii|iii)$/.test(w)).pop() || '';
  if (!last) return 'no speaker named'; let found = false;
  for (const a of articles) {
    const paras = a.text.split('\n');
    for (const [i, raw] of paras.entries()) { if (!parts.every((p) => norm(raw).includes(p))) continue; found = true;
      // the sentence(s) holding the quote, with the quoted words themselves taken out
      const flat = raw.replace(/[“”]/g, '"'); const first = parts[0].split(' ').slice(0, 4).join("[^a-z0-9']+"); const at = flat.toLowerCase().replace(/[‘’]/g, "'").search(new RegExp(first)); if (at < 0) continue;
      const before = flat.slice(0, at).split(/(?<=[.!?]"?)\s+(?=["A-Z])/).pop(); const rest = flat.slice(at); const close = rest.indexOf('"');
      const after = close < 0 ? rest.replace(/^.*?[.!?](\s|$)/, '') && '' : rest.slice(close + 1).split(/(?<=[.!?])\s+(?=["A-Z])/)[0];
      const near = `${before} ${after}`; if (new RegExp(`\\b${last}\\b`).test(norm(near))) return '';
      const other = near.match(new RegExp(`\\b([A-Z][\\w'’-]+)\\s+(?:${SAY})\\b|\\b(?:${SAY})\\s+(?:[a-z]+\\s+)*([A-Z][\\w'’-]+)`)); const n = other && (other[1] || other[2]);
      if (n && !/^(He|She|They|It|The|In|On)$/.test(n)) continue; // the article gives another speaker
      if (new RegExp(`\\b${last}\\b`).test(norm(`${paras[i - 1] || ''} ${flat.slice(0, at)}`))) return ''; }
  }
  return found ? `the articles do not show ${who} saying this` : 'these exact words are not in any article';
}
