// "Last Turn Home": an original score for A Street Too Far. Eighth notes;
// -1 = rest. A question, an answer, a busy lane and a quiet turnaround.
const REST = -1;
const PHRASES = [
  [0,REST,REST,4,7,REST,REST,REST, 9,REST,7,REST,4,REST,REST,REST],
  [2,REST,REST,4,REST,REST,7,REST, 4,REST,2,REST,0,REST,REST,REST],
  [7,REST,9,REST,12,REST,REST,REST, 9,7,REST,4,REST,REST,REST,REST],
  [2,REST,REST,REST,4,REST,7,REST, 2,REST,REST,REST,0,REST,REST,REST],
] as const;
export const SCORE_LENGTH = 128;
export function scoreBeat(index: number, urgency: number, night: boolean) {
  const i = ((index % SCORE_LENGTH) + SCORE_LENGTH) % SCORE_LENGTH;
  const beat = i % 16, phrase = Math.floor(i / 16) % 4;
  const answer = i >= 64;
  let lead = PHRASES[phrase][beat] as number;
  // Variation in the second half. Night trades busy eighth notes for space.
  if (answer && beat === 12 && phrase === 1) lead = 7;
  if (answer && beat === 8 && phrase === 2) lead = 14;
  if (night && (beat === 3 || beat === 9)) lead = REST;
  const rush = urgency >= 0.65;
  return {
    lead,
    bass: beat === 0 ? [0, -5, -3, -5][phrase] : null,
    drum: beat === 0 ? 0.032 : beat === 10 ? 0.022 : rush && (beat === 6 || beat === 14) ? 0.026 : 0,
    shaker: (rush && beat % 4 === 3) || (!night && (beat === 6 || beat === 14)),
    seconds: (night ? 0.32 : rush ? 0.258 : 0.292) * (beat % 2 === 0 ? 1.045 : 0.955),
    ring: beat === 0 || beat === 8 ? 0.67 : 0.38,
    answer: answer && beat === 0,
  };
}
export function safeLevel(value: number, previous: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : previous;
}
