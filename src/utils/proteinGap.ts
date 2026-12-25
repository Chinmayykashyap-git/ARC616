import { IndianMealPreset } from '../data/indianMealPresets';

export interface ProteinGapSuggestion {
  id: string;
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  efficiencyLabel: string;
}

/**
 * Matches 2-3 high protein-to-calorie suggestions strictly from existing Indian meal presets
 * + user's custom presets to help close remainingProtein within remainingCalories.
 * Falls back gracefully to the highest protein-density light options if calories are tight.
 */
export function getProteinGapSuggestions(
  presets: IndianMealPreset[],
  remainingCalories: number,
  remainingProtein: number
): ProteinGapSuggestion[] {
  if (remainingProtein <= 0 || presets.length === 0) return [];

  // Only consider meaningful protein contributors (>= 6g protein)
  const proteinCandidates = presets.filter((p) => p.proteinG >= 6 && p.calories > 0);
  if (proteinCandidates.length === 0) return [];

  const efficiency = (p: { proteinG: number; calories: number }) =>
    (p.proteinG * 4) / Math.max(1, p.calories);

  // Build single-item and smart 2-item combos from the top protein-dense items
  const sortedByDensity = [...proteinCandidates].sort((a, b) => efficiency(b) - efficiency(a));
  const topDense = sortedByDensity.slice(0, 8);

  const pool: ProteinGapSuggestion[] = proteinCandidates.map((item) => ({
    id: item.id,
    name: item.name,
    calories: item.calories,
    proteinG: item.proteinG,
    carbsG: item.carbsG,
    fatsG: item.fatsG,
    efficiencyLabel: `${Math.round(efficiency(item) * 100)}% cal from P`,
  }));

  // Add compact 2-item combos when protein gap is >= 28g
  if (remainingProtein >= 28) {
    for (let i = 0; i < Math.min(5, topDense.length); i++) {
      for (let j = i + 1; j < Math.min(6, topDense.length); j++) {
        const a = topDense[i];
        const b = topDense[j];
        const combinedCal = a.calories + b.calories;
        const combinedProt = a.proteinG + b.proteinG;
        if (combinedCal <= Math.max(remainingCalories, 450) && combinedProt >= 26) {
          pool.push({
            id: `combo-${a.id}-${b.id}`,
            name: `${a.name} + ${b.name}`,
            calories: combinedCal,
            proteinG: combinedProt,
            carbsG: a.carbsG + b.carbsG,
            fatsG: a.fatsG + b.fatsG,
            efficiencyLabel: `${Math.round(efficiency({ proteinG: combinedProt, calories: combinedCal }) * 100)}% cal from P`,
          });
        }
      }
    }
  }

  const budget = Math.max(0, remainingCalories);
  const fitting = budget >= 60 ? pool.filter((item) => item.calories <= budget + 25) : [];

  const scoreCandidate = (item: ProteinGapSuggestion) => {
    const dens = efficiency(item); // 0..1
    const coverage = Math.min(1.1, item.proteinG / Math.max(12, remainingProtein));
    const overPenalty = item.calories > budget ? (item.calories - budget) / 400 : 0;
    return dens * 1.4 + coverage * 0.9 - overPenalty;
  };

  if (fitting.length > 0) {
    const ranked = [...fitting].sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
    const picked: ProteinGapSuggestion[] = [];
    const seenNames = new Set<string>();
    for (const item of ranked) {
      if (seenNames.has(item.name)) continue;
      picked.push(item);
      seenNames.add(item.name);
      if (picked.length >= 3) break;
    }
    return picked;
  }

  // Tight-calorie fallback: highest protein-per-calorie light items (<= 200 kcal preferred)
  const lightFallback = [...sortedByDensity]
    .sort((a, b) => {
      const aLight = a.calories <= 200 ? 1 : 0;
      const bLight = b.calories <= 200 ? 1 : 0;
      if (aLight !== bLight) return bLight - aLight;
      return efficiency(b) - efficiency(a);
    })
    .slice(0, 3)
    .map((item) => ({
      id: item.id,
      name: item.name,
      calories: item.calories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatsG: item.fatsG,
      efficiencyLabel: `${Math.round(efficiency(item) * 100)}% cal from P`,
    }));

  return lightFallback;
}
