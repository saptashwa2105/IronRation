/**
 * Dynamic No-Cook Hostel Recipes Engine
 * Filtered strictly by checked room inventory items
 */

export const HOSTEL_STAPLE_INVENTORY = [
  { id: 'oats', name: 'Rolled / Instant Oats', defaultChecked: true, category: 'Carbs & Fiber' },
  { id: 'peanut_butter', name: 'Natural Peanut Butter', defaultChecked: true, category: 'Healthy Fats & Protein' },
  { id: 'whey_protein', name: 'Whey / Plant Protein Powder', defaultChecked: true, category: 'Pure Protein' },
  { id: 'milk_powder', name: 'Instant Milk Powder', defaultChecked: true, category: 'Dairy / Protein' },
  { id: 'raw_honey', name: 'Raw Natural Honey', defaultChecked: true, category: 'Fast Glycogen' },
  { id: 'roasted_chana', name: 'Roasted Black Chana', defaultChecked: true, category: 'Crunch & Protein' },
  { id: 'almonds', name: 'Raw Almonds', defaultChecked: false, category: 'Nuts & Micronutrients' },
  { id: 'cashews', name: 'Cashew Nuts', defaultChecked: false, category: 'Calorie Booster' },
  { id: 'curd', name: 'Curd / Dahi from Canteen', defaultChecked: true, category: 'Probiotic Protein' },
  { id: 'soya_chunks', name: 'Raw Soya Chunks', defaultChecked: true, category: 'High Protein Staple' },
  { id: 'bread', name: 'Whole Wheat Bread', defaultChecked: false, category: 'Carb Base' },
  { id: 'bananas', name: 'Fresh Bananas', defaultChecked: true, category: 'Energy & Potassium' },
  { id: 'chia_seeds', name: 'Chia Seeds', defaultChecked: false, category: 'Omega-3 & Soluble Fiber' },
];

export const NO_COOK_HOSTEL_RECIPES = [
  {
    id: 'overnight_protein_oats',
    name: 'Overnight Iron Power Oats',
    prepTime: '3 mins (No Heat)',
    goalType: 'cut',
    goal: 'cut',
    goalLabel: 'Lean Cut & Energy',
    targetProtein: 34,
    carbs: 48,
    fats: 9,
    calories: 409,
    requiredIngredients: ['oats', 'whey_protein', 'milk_powder'],
    requiredItems: ['oats', 'whey_protein', 'milk_powder'],
    optionalIngredients: ['raw_honey', 'bananas', 'almonds'],
    instructions: [
      'In a shaker or coffee mug, mix 50g oats with 2 tbsp milk powder and 1 scoop Whey Protein.',
      'Add 200ml regular water or canteen milk. Stir vigorously with a spoon until creamy.',
      'Leave on your study desk for 15 mins (or overnight in your mini-fridge/window ledge).',
      'Top with sliced banana or a drizzle of raw honey before crushing your workout.'
    ]
  },
  {
    id: 'dorm_mass_gainer_shake',
    name: 'Hostel Mass Gainer Rocket Shake',
    prepTime: '2 mins (Shaker only)',
    goalType: 'bulk',
    goal: 'bulk',
    goalLabel: 'Mass Bulk Heavy',
    targetProtein: 42,
    carbs: 85,
    fats: 22,
    calories: 706,
    requiredIngredients: ['oats', 'peanut_butter', 'milk_powder', 'bananas'],
    requiredItems: ['oats', 'peanut_butter', 'milk_powder', 'bananas'],
    optionalIngredients: ['whey_protein', 'raw_honey', 'cashews'],
    instructions: [
      'Crush 60g oats inside a dry protein shaker with a blunt fork or shake aggressively.',
      'Add 2 heaping tbsp Peanut Butter, 3 tbsp milk powder, and 1 mashed ripe banana.',
      'Pour 300ml lukewarm water. Seal shaker lid tightly.',
      'Shake violently for 45 seconds. Yields an ultra-dense 700+ kcal survival mass fuel.'
    ]
  },
  {
    id: 'soya_curd_chaat',
    name: 'Kettle-Soaked Spiced Soya Chaat',
    prepTime: '5 mins (Kettle / Warm Soak)',
    goalType: 'cut',
    goal: 'cut',
    goalLabel: 'Lean Cut / Zero Fat',
    targetProtein: 32,
    carbs: 18,
    fats: 4,
    calories: 236,
    requiredIngredients: ['soya_chunks', 'curd'],
    requiredItems: ['soya_chunks', 'curd'],
    optionalIngredients: ['roasted_chana'],
    instructions: [
      'Boil water in your hostel electric kettle (or take hot water from the water cooler).',
      'Pour over 60g raw soya chunks in a stainless steel bowl with a pinch of salt. Soak 5 mins.',
      'Squeeze out the excess water firmly using a clean spoon.',
      'Mix with 4 tbsp cold Curd, chaat masala, and crushed roasted chana for instant crunch.'
    ]
  },
  {
    id: 'honey_nut_energy_ration',
    name: 'Spartan Honey-Nut Crunch Bowl',
    prepTime: '1 min (Instant)',
    goalType: 'cut',
    goal: 'cut',
    goalLabel: 'Pre-Workout Rush',
    targetProtein: 18,
    carbs: 45,
    fats: 14,
    calories: 378,
    requiredIngredients: ['roasted_chana', 'peanut_butter', 'raw_honey'],
    requiredItems: ['roasted_chana', 'peanut_butter', 'raw_honey'],
    optionalIngredients: ['almonds', 'cashews'],
    instructions: [
      'Pour 50g roasted chana into a bowl or mug.',
      'Add 1 tbsp peanut butter and 1 tsp raw natural honey.',
      'Toss with a spoon until every roasted chickpea is glazed.',
      'Consume 30 mins before gym training for steady sustained nitric oxide & glycogen pump.'
    ]
  },
  {
    id: 'peanut_butter_banana_stack',
    name: 'High-Calorie Dorm Stack',
    prepTime: '2 mins (Zero Cook)',
    goalType: 'bulk',
    goal: 'bulk',
    goalLabel: 'Mass Bulk Booster',
    targetProtein: 16,
    carbs: 62,
    fats: 18,
    calories: 474,
    requiredIngredients: ['peanut_butter', 'bananas', 'bread'],
    requiredItems: ['peanut_butter', 'bananas', 'bread'],
    optionalIngredients: ['raw_honey', 'chia_seeds'],
    instructions: [
      'Spread 2 thick tablespoons of peanut butter across 2 whole wheat bread slices.',
      'Slice 1 whole banana and place on top.',
      'Drizzle a touch of raw honey and fold into a sandwich.',
      'Pair with black coffee or a scoop of protein for a complete 40g+ protein snack.'
    ]
  },
  {
    id: 'midnight_curd_chana_bowl',
    name: 'Midnight Curd & Chana Bowl',
    prepTime: '2 mins',
    goalType: 'cut',
    goal: 'cut',
    goalLabel: 'Night Recovery',
    targetProtein: 20,
    carbs: 34,
    fats: 6,
    calories: 270,
    requiredIngredients: ['roasted_chana', 'curd'],
    requiredItems: ['roasted_chana', 'curd'],
    optionalIngredients: ['almonds', 'chia_seeds'],
    instructions: [
      'Take 1 bowl (150g) cold fresh curd from the mess/canteen.',
      'Add 40g roasted chana directly on top.',
      'Season with black pepper and roasted cumin (jeera) powder.',
      'Slow-digesting casein protein and complex fiber promote overnight muscle repair.'
    ]
  },
  {
    id: 'high_protein_whey_pudding',
    name: 'Tactical Probiotic Whey Pudding',
    prepTime: '1 min (Instant)',
    goalType: 'cut',
    goal: 'cut',
    goalLabel: 'Pure Anabolic Dessert',
    targetProtein: 30,
    carbs: 12,
    fats: 4,
    calories: 204,
    requiredIngredients: ['whey_protein', 'curd'],
    requiredItems: ['whey_protein', 'curd'],
    optionalIngredients: ['raw_honey', 'chia_seeds'],
    instructions: [
      'Scoop 150g cold thick curd into your dorm mug.',
      'Add 1 scoop chocolate or vanilla Whey Protein.',
      'Stir smoothly with a fork until thick mousse-like consistency forms.',
      'Zero cooking required; delivers 30g pure biological value protein.'
    ]
  },
  {
    id: 'chia_oat_power_pudding',
    name: 'Omega-3 Supercharged Chia Oat Bowl',
    prepTime: '4 mins (No Heat)',
    goalType: 'bulk',
    goal: 'bulk',
    goalLabel: 'Micronutrient & Mass Fuel',
    targetProtein: 28,
    carbs: 65,
    fats: 16,
    calories: 516,
    requiredIngredients: ['oats', 'chia_seeds', 'curd', 'raw_honey'],
    requiredItems: ['oats', 'chia_seeds', 'curd', 'raw_honey'],
    optionalIngredients: ['almonds', 'cashews', 'bananas'],
    instructions: [
      'In a bowl, mix 50g oats with 2 tbsp chia seeds.',
      'Stir in 150g cold canteen curd and 1 tbsp raw honey.',
      'Let sit for 10 minutes to allow chia seeds to expand into a rich gel.',
      'Top with sliced banana and crushed nuts for an omega-3 powerhouse mass ration.'
    ]
  },
  {
    id: 'spartan_trail_ration',
    name: 'Spartan Dry Nut & Chana Trail Mix',
    prepTime: '1 min (Instant Stash)',
    goalType: 'bulk',
    goal: 'bulk',
    goalLabel: 'Calorie Booster',
    targetProtein: 22,
    carbs: 48,
    fats: 28,
    calories: 532,
    requiredIngredients: ['roasted_chana', 'almonds', 'cashews'],
    requiredItems: ['roasted_chana', 'almonds', 'cashews'],
    optionalIngredients: ['peanut_butter', 'raw_honey'],
    instructions: [
      'Combine 40g roasted chana, 15 raw almonds, and 10 cashews.',
      'Mix in a zip-lock pouch or shaker cup.',
      'Carry to lecture halls or study libraries for sustained dense micronutrient fuel.'
    ]
  }
];
