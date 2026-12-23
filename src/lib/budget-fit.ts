export interface Choice { /** Cost of all pieces of this row */ cost: number; /** How much is lost by taking it: 0 for what is there now */ loss: number }

const STEPS = 600;

/**
 * Picks one choice per row so that everything together stays within the budget and as little as possible is lost.
 * This is the multiple-choice knapsack problem, solved by dynamic programming over the budget in small steps.
 * Costs are rounded up, so the result never goes over. Returns the index of each choice, or null when even the cheapest is too much.
 */
export function fitToBudget(rows: Choice[][], budget: number): number[] | null {
  if (budget < 0) return null;
  const cheapest = rows.reduce((sum, choices) => sum + Math.min(...choices.map(({ cost }) => cost)), 0);
  if (cheapest > budget) return null;
  // Rounding must not force a change when what is lost least fits as it is
  const favourite = rows.map(choices => choices.reduce((best, { loss }, i) => (loss < choices[best].loss ? i : best), 0));
  if (favourite.reduce((sum, index, row) => sum + rows[row][index].cost, 0) <= budget) return favourite;
  const unit = budget / STEPS || 1, steps = (cost: number) => Math.ceil(cost / unit - 1e-9);
  let best = new Float64Array(STEPS + 1);
  const taken: Int16Array[] = [];
  for (const choices of rows) {
    const next = new Float64Array(STEPS + 1).fill(Infinity), took = new Int16Array(STEPS + 1).fill(-1);
    choices.forEach(({ cost, loss }, index) => {
      const size = steps(cost);
      for (let left = STEPS; left >= size; left--) if (best[left - size] + loss < next[left]) { next[left] = best[left - size] + loss; took[left] = index; }
    });
    best = next;
    taken.push(took);
  }
  // Rounding up can leave no room when the cheapest only just fits
  if (!Number.isFinite(best[STEPS])) return rows.map(choices => choices.reduce((low, { cost }, i) => (cost < choices[low].cost ? i : low), 0));
  const result: number[] = [];
  for (let row = rows.length - 1, left = STEPS; row >= 0; row--) {
    const index = taken[row][left];
    result.unshift(index);
    left -= steps(rows[row][index].cost);
  }
  return result;
}
