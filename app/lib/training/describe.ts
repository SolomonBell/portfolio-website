// Turns a TrainingPeaks workout title into one that's safe to publish.
//
// Titles can carry splits, watts, distances or weight. Every number is
// removed except in time-based intervals ("3 × 20 min") and zone names
// ("UT2"). Distances go too: next to a day's total time, "10k" would let
// someone work out the pace. The remaining words are shown as written.

const SPORTS: [RegExp, string][] = [
  [/\b(strength|lift(ing)?|weights?|gym)\b/i, "Strength"],
  [/\b(ski ?erg|xc ?-?ski(ing)?|ski(ing)?)\b/i, "Ski"],
  [/\b(bike|biking|bike ?erg|cycl(e|ing)|ride|mtb|mtnbike|mountain ?bike|spin)\b/i, "Bike"],
  [/\b(on[- ]the[- ]water|otw|scull(ing)?|single|double|quad|eight)\b/i, "On the water"],
  [/\b(erg|ergs|ergo|c2|concept ?2|row ?erg|indoor row(ing)?)\b/i, "Erg"],
  [/\b(row|rowing)\b/i, "Rowing"],
  [/\b(swim|swimming)\b/i, "Swim"],
  [/\b(run|running|jog)\b/i, "Run"],
  [/\b(walk|hike|hiking)\b/i, "Walk"],
  [/\b(yoga|mobility|stretch(ing)?)\b/i, "Mobility"],
  [/\b(x-?train(ing)?|cross-?\s?train(ing)?)\b/i, "Cross-training"],
];

function match(list: [RegExp, string][], text: string): string | null {
  return list.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** TrainingPeaks can prefix the title with the workout type ("Run: ..."),
 * which beats anything mentioned later in the title. */
export function describeSport(title: string): string {
  const prefix = title.includes(":") ? title.slice(0, title.indexOf(":")) : "";
  return match(SPORTS, prefix) ?? match(SPORTS, title) ?? "Training";
}

/** Titles that name a known distance or weight without using a number.
 * These show the sport only (or "Race" / "Test"). */
const SENSITIVE = /\b(marathon|weigh\w*)\b/i;

// The word alone, not "race pace", "test prep" or "race warm-up".
const NOT_THE_EVENT = /\b(pace|prep\w*|practice|warm[- ]?up|cool[- ]?down)\b/i;

/** "Race" or "Test" if the session is one. These are the day's main session
 * however short they are. */
export function keySessionLabel(title: string): "Race" | "Test" | null {
  if (NOT_THE_EVENT.test(title)) return null;
  if (/\brace\b/i.test(title)) return "Race";
  return /\b(test|time ?trial|tt)\b/i.test(title) ? "Test" : null;
}

// "3x20min", "3 x 20'", "8 × 40 sec". A bare "m" is not accepted because it
// usually means meters, and a number right after the unit (1'45) is a split.
const TIMED_INTERVALS =
  /(?<![\d:.,])(\d{1,2})\s*[x×]\s*(\d{1,3})\s*(?:(min(?:ute)?s?\b|['’′](?!['’′]))|(?:sec(?:ond)?s?\b|["”″]|''))(?!\s*\d)/gi;
const ZONES = /\b(ut ?[12]|z(?:one)? ?[1-5])\b(?![:.,]\d)/gi;
const ANY_INTERVALS = /\d\s*[x×]\s*\(?\s*\d/i;
const UNITS =
  /\b(k|km|kms|m|mi|miles?|met(?:er|re)s?|w|watts?|kgs?|lbs?|pounds?|bpm|spm|hr|hrs?|hours?|min(?:ute)?s?|sec(?:ond)?s?|splits?|pace|rate|x)\b/gi;

const MAX_TITLE_LENGTH = 48;

/** The publishable title, or null if nothing safe is left. */
export function publicTitle(rawTitle: string): string | null {
  if (SENSITIVE.test(rawTitle)) return keySessionLabel(rawTitle);

  // Drop a leading "Rowing: " and anything after "@", where targets go.
  let title = rawTitle.normalize("NFKC").replace(/\s+/g, " ").trim();
  const colon = title.indexOf(": ");
  if (colon > 0 && match(SPORTS, title.slice(0, colon))) title = title.slice(colon + 2);
  title = title.split("@")[0];

  const hadIntervals = ANY_INTERVALS.test(title);

  // Set the safe pieces aside behind a placeholder while numbers go.
  const kept: string[] = [];
  const keep = (text: string) => ` \uE000${String.fromCharCode(0xe100 + kept.push(text) - 1)} `;
  title = title
    .replace(/[\uE000-\uF8FF]/g, "")
    .replace(TIMED_INTERVALS, (_, n: string, length: string, min?: string) =>
      keep(`${Number(n)} × ${Number(length)} ${min ? "min" : "sec"}`)
    )
    .replace(ZONES, (zone) => keep(zone.toUpperCase().replace("ZONE", "Zone")))
    .split(" ")
    .filter((word) => !/\p{N}/u.test(word))
    .join(" ")
    .replace(UNITS, " ")
    .replace(/[^\p{L}\uE000-\uF8FF&+,'’/ -]/gu, " ")
    .replace(/(^|\s)[^\p{L}\uE000-\uF8FF&+]+(?=\s|$)/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^(?:(?:at|in|for|of|on|with|and|[&+,/'’-])(?:\s+|$))+/i, "")
    .replace(/(?:(?:^|\s+)(?:at|in|for|of|on|with|and|[&+/'’-])|,)+\s*$/i, "")
    .trim()
    .replace(/\uE000([\uE100-\uF8FF])/g, (_, c: string) => kept[c.charCodeAt(0) - 0xe100]);

  if (!/\p{L}{2}/u.test(title)) return hadIntervals ? "Intervals" : null;
  title = title[0].toUpperCase() + title.slice(1);
  return title.length > MAX_TITLE_LENGTH
    ? `${title.slice(0, MAX_TITLE_LENGTH).trimEnd()}…`
    : title;
}
