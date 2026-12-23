export type MealPresetCategory = 'Breakfast' | 'Staples' | 'Protein' | 'Snacks';

export interface IndianMealPreset {
  id: string;
  name: string;
  category: MealPresetCategory;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  isCustom?: boolean;
}

export const MEAL_PRESET_CATEGORIES: { id: 'All' | MealPresetCategory; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Breakfast', label: 'Breakfast' },
  { id: 'Staples', label: 'Staples' },
  { id: 'Protein', label: 'Protein' },
  { id: 'Snacks', label: 'Snacks' },
];

export const INDIAN_MEAL_PRESETS: IndianMealPreset[] = [
  // Breakfast
  { id: 'bf-aloo-paratha', name: '2 Aloo Paratha + Curd', category: 'Breakfast', calories: 490, proteinG: 11, carbsG: 68, fatsG: 19 },
  { id: 'bf-plain-paratha', name: '2 Plain Paratha + Sabzi', category: 'Breakfast', calories: 410, proteinG: 9, carbsG: 56, fatsG: 16 },
  { id: 'bf-poha', name: 'Poha (1 Bowl)', category: 'Breakfast', calories: 250, proteinG: 5, carbsG: 44, fatsG: 6 },
  { id: 'bf-upma', name: 'Upma (1 Bowl)', category: 'Breakfast', calories: 240, proteinG: 6, carbsG: 38, fatsG: 7 },
  { id: 'bf-idli-sambar', name: '2 Idli + Sambar', category: 'Breakfast', calories: 230, proteinG: 8, carbsG: 42, fatsG: 3 },
  { id: 'bf-plain-dosa', name: 'Plain Dosa + Sambar', category: 'Breakfast', calories: 280, proteinG: 7, carbsG: 48, fatsG: 6 },
  { id: 'bf-masala-dosa', name: 'Masala Dosa', category: 'Breakfast', calories: 380, proteinG: 8, carbsG: 56, fatsG: 13 },
  { id: 'bf-besan-chilla', name: '2 Besan Chilla', category: 'Breakfast', calories: 240, proteinG: 12, carbsG: 28, fatsG: 8 },
  { id: 'bf-moong-chilla', name: '2 Moong Dal Chilla', category: 'Breakfast', calories: 220, proteinG: 14, carbsG: 26, fatsG: 6 },
  { id: 'bf-oats-milk', name: 'Oats + Milk (1 Bowl)', category: 'Breakfast', calories: 290, proteinG: 12, carbsG: 42, fatsG: 8 },
  { id: 'bf-bread-omelette', name: 'Bread Omelette (2 Br + 2 Egg)', category: 'Breakfast', calories: 310, proteinG: 16, carbsG: 30, fatsG: 13 },
  { id: 'bf-puri-sabzi', name: 'Puri Sabzi (3 Puri)', category: 'Breakfast', calories: 480, proteinG: 8, carbsG: 52, fatsG: 26 },
  { id: 'bf-sattu-paratha', name: 'Sattu Paratha (2) + Curd', category: 'Breakfast', calories: 440, proteinG: 18, carbsG: 60, fatsG: 14 },
  { id: 'bf-chole-bhature', name: 'Chole Bhature (1 Plate)', category: 'Breakfast', calories: 580, proteinG: 14, carbsG: 68, fatsG: 28 },

  // Staples & Combos
  { id: 'st-rotis-dal', name: '2 Rotis + Dal', category: 'Staples', calories: 340, proteinG: 12, carbsG: 56, fatsG: 6 },
  { id: 'st-plain-roti', name: '1 Plain Roti / Chapati', category: 'Staples', calories: 85, proteinG: 3, carbsG: 17, fatsG: 1 },
  { id: 'st-steamed-rice', name: '1 Bowl Steamed Rice', category: 'Staples', calories: 200, proteinG: 4, carbsG: 44, fatsG: 1 },
  { id: 'st-dal-chawal', name: 'Dal Chawal (1 Plate)', category: 'Staples', calories: 380, proteinG: 13, carbsG: 68, fatsG: 6 },
  { id: 'st-rajma-chawal', name: 'Rajma Chawal (1 Plate)', category: 'Staples', calories: 420, proteinG: 15, carbsG: 72, fatsG: 7 },
  { id: 'st-chole-chawal', name: 'Chole Chawal (1 Plate)', category: 'Staples', calories: 430, proteinG: 14, carbsG: 74, fatsG: 8 },
  { id: 'st-kadhi-chawal', name: 'Kadhi Chawal (1 Plate)', category: 'Staples', calories: 360, proteinG: 10, carbsG: 60, fatsG: 9 },
  { id: 'st-khichdi-ghee', name: 'Khichdi (1 Bowl) + Ghee', category: 'Staples', calories: 310, proteinG: 10, carbsG: 48, fatsG: 8 },
  { id: 'st-mixed-veg', name: '1 Bowl Mixed Veg Sabzi', category: 'Staples', calories: 160, proteinG: 4, carbsG: 18, fatsG: 8 },
  { id: 'st-rotis-bhindi', name: '2 Rotis + Bhindi / Gobhi', category: 'Staples', calories: 290, proteinG: 8, carbsG: 46, fatsG: 8 },
  { id: 'st-rotis-paneer', name: '2 Rotis + Paneer Sabzi', category: 'Staples', calories: 470, proteinG: 18, carbsG: 44, fatsG: 24 },
  { id: 'st-veg-biryani', name: 'Veg Biryani / Pulao (1 Plate)', category: 'Staples', calories: 390, proteinG: 9, carbsG: 62, fatsG: 11 },
  { id: 'st-chicken-biryani', name: 'Chicken Biryani (1 Plate)', category: 'Staples', calories: 520, proteinG: 26, carbsG: 58, fatsG: 19 },
  { id: 'st-egg-biryani', name: 'Egg Biryani (1 Plate)', category: 'Staples', calories: 450, proteinG: 17, carbsG: 60, fatsG: 15 },

  // Protein
  { id: 'pr-whey-water', name: '1 Scoop Whey + Water', category: 'Protein', calories: 120, proteinG: 24, carbsG: 3, fatsG: 1 },
  { id: 'pr-whey-milk', name: '1 Scoop Whey + 250ml Milk', category: 'Protein', calories: 270, proteinG: 32, carbsG: 15, fatsG: 8 },
  { id: 'pr-4-eggs-mix', name: '4 Eggs (2 Whole + 2 Whites)', category: 'Protein', calories: 190, proteinG: 18, carbsG: 1, fatsG: 10 },
  { id: 'pr-4-egg-whites', name: '4 Boiled Egg Whites', category: 'Protein', calories: 68, proteinG: 14, carbsG: 1, fatsG: 0 },
  { id: 'pr-2-boiled-eggs', name: '2 Whole Boiled Eggs', category: 'Protein', calories: 150, proteinG: 12, carbsG: 1, fatsG: 10 },
  { id: 'pr-100g-paneer', name: '100g Paneer', category: 'Protein', calories: 265, proteinG: 18, carbsG: 3, fatsG: 20 },
  { id: 'pr-paneer-bhurji', name: '150g Paneer Bhurji', category: 'Protein', calories: 420, proteinG: 27, carbsG: 6, fatsG: 32 },
  { id: 'pr-chicken-breast', name: '200g Chicken Breast', category: 'Protein', calories: 330, proteinG: 62, carbsG: 0, fatsG: 7 },
  { id: 'pr-chicken-curry', name: 'Chicken Curry (1 Bowl)', category: 'Protein', calories: 290, proteinG: 24, carbsG: 10, fatsG: 17 },
  { id: 'pr-egg-curry', name: 'Egg Curry (2 Eggs)', category: 'Protein', calories: 240, proteinG: 14, carbsG: 10, fatsG: 16 },
  { id: 'pr-fish-curry', name: 'Fish Curry (1 Bowl)', category: 'Protein', calories: 260, proteinG: 22, carbsG: 8, fatsG: 15 },
  { id: 'pr-soya-chunks', name: '50g Soya Chunks', category: 'Protein', calories: 172, proteinG: 26, carbsG: 16, fatsG: 0 },
  { id: 'pr-sprouts-chaat', name: '1 Bowl Sprouts Chaat', category: 'Protein', calories: 130, proteinG: 9, carbsG: 22, fatsG: 1 },
  { id: 'pr-sattu-drink', name: '2 Tbsp Sattu Drink', category: 'Protein', calories: 115, proteinG: 7, carbsG: 18, fatsG: 2 },
  { id: 'pr-curd-dahi', name: '100g Curd / Dahi', category: 'Protein', calories: 60, proteinG: 4, carbsG: 5, fatsG: 3 },

  // Snacks & Drinks
  { id: 'sn-banana', name: '1 Banana', category: 'Snacks', calories: 105, proteinG: 1, carbsG: 27, fatsG: 0 },
  { id: 'sn-apple', name: '1 Apple', category: 'Snacks', calories: 95, proteinG: 0, carbsG: 25, fatsG: 0 },
  { id: 'sn-almonds-peanuts', name: 'Handful Almonds / Peanuts (20g)', category: 'Snacks', calories: 120, proteinG: 4, carbsG: 4, fatsG: 10 },
  { id: 'sn-makhana', name: '1 Bowl Roasted Makhana', category: 'Snacks', calories: 110, proteinG: 3, carbsG: 21, fatsG: 1 },
  { id: 'sn-peanut-butter', name: '2 Tbsp Peanut Butter', category: 'Snacks', calories: 190, proteinG: 8, carbsG: 6, fatsG: 16 },
  { id: 'sn-biscuits', name: '2 Marie / Digestive Biscuits', category: 'Snacks', calories: 90, proteinG: 1, carbsG: 15, fatsG: 3 },
  { id: 'sn-samosa', name: '1 Samosa', category: 'Snacks', calories: 260, proteinG: 4, carbsG: 28, fatsG: 15 },
  { id: 'sn-maggi', name: '1 Plate Maggi Noodles', category: 'Snacks', calories: 310, proteinG: 6, carbsG: 46, fatsG: 11 },
  { id: 'sn-chai', name: '1 Cup Chai (with Milk & Sugar)', category: 'Snacks', calories: 75, proteinG: 2, carbsG: 10, fatsG: 3 },
  { id: 'sn-black-coffee', name: 'Black Coffee', category: 'Snacks', calories: 5, proteinG: 0, carbsG: 0, fatsG: 0 },
  { id: 'sn-lassi-chaas', name: '1 Glass Lassi / Buttermilk (Chaas)', category: 'Snacks', calories: 60, proteinG: 3, carbsG: 6, fatsG: 2 },
  { id: 'sn-nimbu-pani', name: '1 Glass Nimbu Pani (Sweet)', category: 'Snacks', calories: 70, proteinG: 0, carbsG: 18, fatsG: 0 },
];

const CUSTOM_MEALS_STORAGE_KEY = 'arc616_custom_meal_presets_v1';

export function loadCustomMealPresets(): IndianMealPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MEALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomMealPreset(preset: Omit<IndianMealPreset, 'id' | 'isCustom'>): IndianMealPreset[] {
  const existing = loadCustomMealPresets();
  const created: IndianMealPreset = {
    ...preset,
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    isCustom: true,
  };
  const next = [created, ...existing];
  try {
    localStorage.setItem(CUSTOM_MEALS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
