const RACE_OR_TEST =
  /\b(races?|speed ?orders?|regattas?|championships?|tests?|time ?trials?|tt)\b/i;

// Sessions around the event, or training for it: "race pace", "test prep",
// "speed order warm-up".
const NOT_THE_EVENT = /\b(pace|prep\w*|practice|warm[- ]?up|cool[- ]?down)\b/i;

/** Whether a title names a race or test. These are the day's main session,
 * however short they are. */
export function isKeySession(title: string): boolean {
  return RACE_OR_TEST.test(title) && !NOT_THE_EVENT.test(title);
}
