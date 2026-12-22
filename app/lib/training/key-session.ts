const RACE_OR_TEST =
  /\b(races?|speed ?orders?|regattas?|championships?|tests?|time ?trials?|tt)\b/i;

const WARM_UP_OR_COOL_DOWN = /\b(warm(ing)?[- ]?up|cool(ing)?[- ]?down)\b/i;

// Training for the event rather than the event itself: "race pace", "test prep".
const PREPARATION = /\b(pace|prep\w*|practice)\b/i;

/** Warm-ups and cool-downs count toward the day but are never its main
 * session, however long they are. */
export function isWarmUpOrCoolDown(title: string): boolean {
  return WARM_UP_OR_COOL_DOWN.test(title);
}

/** Whether a title names a race or test. These are the day's main session,
 * however short they are. */
export function isKeySession(title: string): boolean {
  return RACE_OR_TEST.test(title) && !PREPARATION.test(title) && !isWarmUpOrCoolDown(title);
}
