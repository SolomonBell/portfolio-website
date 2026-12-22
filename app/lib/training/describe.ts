// Turns a free-text workout title into safe public wording.
//
// Titles can carry splits ("4x2k @ 1:45"), watts or personal notes. Rather
// than trying to strip those out, this only ever RETURNS words from the
// fixed lists below, plus time-based intervals ("3 × 20 min"). Anything
// it doesn't recognize is dropped.
//
// Distances are dropped as well: next to a session time, "10k" or "4x2k"
// would let someone work out the pace.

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

// No label for tests or time trials: "Test" next to "6 min" says too much.
const LABELS: [RegExp, string][] = [
  [/\brace\b/i, "Race"],
  [/\bthreshold\b/i, "Threshold"],
  [/\btempo\b/i, "Tempo"],
  [/\b(fartlek)\b/i, "Fartlek"],
  [/\bsprints?\b/i, "Sprints"],
  [/\bintervals?\b/i, "Intervals"],
  [/\but ?2\b/i, "UT2"],
  [/\but ?1\b/i, "UT1"],
  [/\b(steady( state)?|ss)\b/i, "Steady state"],
  [/\bendurance\b/i, "Endurance"],
  [/\b(recovery|easy)\b/i, "Recovery"],
  [/\b(technique|technical|drills?)\b/i, "Technique"],
  [/\bwarm[- ]?up\b/i, "Warm-up"],
  [/\bcool[- ]?down\b/i, "Cool-down"],
  [/\bcore\b/i, "Core"],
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

// "3x20min", "3 x 20'", "8 × 40 sec". A bare "m" is not accepted because it
// usually means meters, and a number right after the unit (1'45) is a split.
const TIMED_INTERVALS =
  /(?<![\d:.,])(\d{1,2})\s*[x×]\s*(\d{1,3})\s*(?:(min(?:ute)?s?\b|['’′](?!['’′]))|(sec(?:ond)?s?\b|["”″]|''))(?!\s*\d)/i;
const ANY_INTERVALS = /\d\s*[x×]\s*\(?\s*\d/i;

export function describeWorkout(title: string): string | null {
  const timed = TIMED_INTERVALS.exec(title);
  const label = match(LABELS, title);

  if (timed && Number(timed[1]) > 1 && Number(timed[2]) > 0) {
    const structure = `${Number(timed[1])} × ${Number(timed[2])} ${timed[3] ? "min" : "sec"}`;
    return label && label !== "Intervals" ? `${structure} · ${label}` : structure;
  }
  if (ANY_INTERVALS.test(title)) return label ?? "Intervals";
  return label;
}
