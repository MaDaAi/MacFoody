/**
 * Confidence-aware rating helpers.
 *
 * A Bayesian average pulls ratings with few reviews toward a campus-wide prior
 * so that a single 5-star review does not outrank a dish with hundreds of
 * consistently positive reviews.
 */

export const PRIOR_MEAN = 3.5;
export const PRIOR_WEIGHT = 5;

export function bayesianRating(avg: number | null, count: number, prior = PRIOR_MEAN, weight = PRIOR_WEIGHT): number | null {
  if (avg == null || count <= 0) return null;
  return (prior * weight + avg * count) / (weight + count);
}

/** Wilson lower bound (95%) for "helpful" votes on reviews. */
export function wilsonLowerBound(positive: number, total: number, z = 1.96): number {
  if (total <= 0) return 0;
  const p = positive / total;
  const denom = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total);
  return (centre - margin) / denom;
}

export function summarize(ratings: number[]): {
  count: number;
  average: number | null;
  distribution: [number, number, number, number, number];
} {
  const distribution: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of ratings) {
    const s = Math.round(r);
    if (s < 1 || s > 5) continue;
    distribution[s - 1] += 1;
    sum += s;
  }
  const count = distribution.reduce((a, b) => a + b, 0);
  return { count, average: count ? sum / count : null, distribution };
}
