// Which explainer design fits a Short (operator, 25 Dec: "vary designs on the graphics from the explainer skill", "they should
// keep changing as long as it is appropriate for the topic at hand"). The topic decides; variety only breaks ties.
// The writer names a best and a second design; this file checks the story's own words agree, then avoids repeating the
// previous explainer Short's design when another one truly fits.
export const DESIGNS = {
  atlas: 'a paper globe: wars, diplomacy, borders, elections abroad, anything where WHERE it happens explains the story',
  casefile: 'an investigator\'s pinboard: crimes, courts, investigations, secret files, unexplained events',
  storm: 'a weather chart: storms, floods, quakes, fires, heat, cold, travel stopped by weather',
  circuit: 'a circuit board: AI, tech companies, hacks, chips, robots, space and physics',
  ledger: 'a shop receipt: prices, wages, taxes, markets, companies, budgets, what things cost people',
  pulse: 'a clean medical chart: illness, medicine, hospitals, health advice, biology',
  chronicle: 'an engraved page: religion, royals, ceremonies, holidays, culture, history, archaeology',
  popup: 'bright cut-paper shapes: odd, funny or happy stories where nobody was hurt',
};
const R = (s) => new RegExp(`\\b(${s})\\b`, 'gi');
const WORDS = {
  atlas: R('ceasefire|truce|wars?|troops|military|airstrikes?|strikes|missiles?|drones?|borders?|sanctions|diplomats?|embassy|invasion|kremlin|nato|airspace|frontline|navy|foreign minister|peace talks'),
  casefile: R('investigat\\w*|police|court|judge|lawsuit|sued|trial|charged|arrest\\w*|suspect\\w*|prosecutors?|documents?|files|evidence|unexplained|mystery|mysterious|detectives?|murder\\w*|stolen|theft|fraud|missing|fbi|cartel|smuggl\\w*'),
  storm: R('storms?|snow\\w*|rain\\w*|floods?|flooding|flooded|hurricane|typhoon|cyclone|tornado\\w*|earthquake|quake|aftershocks?|tsunami|wildfires?|eruption|volcano|heatwave|blizzard|winds?|forecasters?|weather|landslides?|temperatures?|drought|avalanche'),
  circuit: R('ai|artificial intelligence|openai|chatbots?|hack\\w*|cyber\\w*|software|chips?|semiconductors?|robots?|data breach|algorithm\\w*|app|apps|smartphones?|nasa|spacecraft|satellites?|rocket|asteroid|telescope|quantum|astronauts?|orbit|spacex'),
  ledger: R('prices?|costs?|inflation|tariffs?|taxe?s?|wages?|budget|billions?|economy|economic|stocks?|shares|markets?|grocery|groceries|bills?|mortgage|rent|interest rates?|fed|bank|debt|jobs|unemployment|earnings|merger|profits?|farmers|subsid\\w*'),
  pulse: R('health|hospital\\w*|virus|flu|disease|cancer|vaccin\\w*|patients?|doctors?|outbreak|infect\\w*|medical|medicine|drug|fda|cdc|symptoms?|rsv|measles|covid|surgery|brain|cells|diagnos\\w*|treatments?'),
  chronicle: R('pope|church|vatican|king|queen|royals?|prince\\w*|cathedral|bishop|christians?|mass|worship\\w*|ceremony|ancient|archaeolog\\w*|museum|century|centuries|tradition\\w*|holy|pilgrims?|mosque|temple|anniversary|medieval|palace|monarch\\w*'),
};
const PLAYFUL = new Set(['popup']); // never where people were hurt, or in a war
export const wordScores = (text) => Object.fromEntries(Object.entries(WORDS).map(([k, r]) => [k, (text.match(r) || []).length]));

/** @returns {{design:string, why:string}} */
export function pickDesign({ asked = [], title = '', texts = [], tone = 'serious', maps = 0, last = '' }) {
  const s = wordScores([title, title, ...texts].join(' ')); // the title counts twice
  const grim = ['tragedy', 'conflict'].includes(tone);
  const ok = (d) => DESIGNS[d] && !(grim && PLAYFUL.has(d)) && !(d === 'ledger' && tone === 'tragedy') && !(['storm', 'circuit', 'ledger', 'pulse'].includes(d) && !s[d]) && !(d === 'popup' && tone === 'serious' && !asked.includes('popup'));
  const list = (Array.isArray(asked) ? asked : [asked]).map((x) => String(x).toLowerCase().trim()).filter(ok);
  // the writer said nothing usable: go by the story's words (3+ hits), then by its tone
  if (!list.length) list.push(...Object.entries(s).filter(([d, n]) => n >= 3 && ok(d)).sort((a, b) => b[1] - a[1]).filter(([, n], i, a) => n >= a[0][1] * 0.7).slice(0, 2).map(([d]) => d));
  if (!list.length) list.push(tone === 'light' ? 'popup' : tone === 'science' ? (s.pulse > s.circuit ? 'pulse' : s.circuit ? 'circuit' : 'chronicle') : tone === 'history' ? 'chronicle' : grim || maps ? 'atlas' : 'casefile');
  const uniq = [...new Set(list)]; const design = uniq.find((d) => d !== last) || uniq[0];
  return { design, why: `fits: ${uniq.join(', ')}${last ? `; last: ${last}` : ''}` };
}
