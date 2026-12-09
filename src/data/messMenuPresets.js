/**
 * Standard Indian Hostel Mess Menu Preset (7 Days x 4 Meals)
 * Complete with live macro breakdowns: Protein, Carbs, Fats, Calories, Fiber
 */

export const FOOD_DATABASE_CATALOG = [
  { id: 'paneer_sabzi', name: 'Paneer Butter Masala (1 Bowl)', protein: 14, carbs: 8, fats: 16, calories: 232, fiber: 2, isVeg: true },
  { id: 'soya_curry', name: 'Soya Chunks Curry (1 Bowl)', protein: 22, carbs: 12, fats: 4, calories: 172, fiber: 6, isVeg: true },
  { id: 'boiled_eggs_2', name: 'Boiled Eggs (2 Whole)', protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true },
  { id: 'egg_bhurji', name: 'Egg Bhurji (2 Eggs + Veggies)', protein: 14, carbs: 4, fats: 12, calories: 180, fiber: 1, isVeg: false, isEgg: true },
  { id: 'chicken_curry', name: 'Mess Chicken Curry (2 Pcs in Gravy)', protein: 26, carbs: 5, fats: 12, calories: 232, fiber: 1, isVeg: false },
  { id: 'yellow_dal', name: 'Moong / Toor Dal (2 Bowls)', protein: 12, carbs: 28, fats: 4, calories: 196, fiber: 7, isVeg: true },
  { id: 'rajma_masala', name: 'Rajma / Kidney Beans Curry (1.5 Bowls)', protein: 15, carbs: 38, fats: 5, calories: 257, fiber: 11, isVeg: true },
  { id: 'chole_curry', name: 'Chole / Chickpeas Masala (1.5 Bowls)', protein: 14, carbs: 42, fats: 6, calories: 278, fiber: 10, isVeg: true },
  { id: 'kala_chana', name: 'Black Chickpeas / Chana Sabzi', protein: 15, carbs: 36, fats: 4, calories: 240, fiber: 9, isVeg: true },
  { id: 'roti_3', name: 'Whole Wheat Roti (3 Rotis)', protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true },
  { id: 'steamed_rice', name: 'Steamed White Rice (1 Bowl)', protein: 4, carbs: 45, fats: 1, calories: 205, fiber: 1, isVeg: true },
  { id: 'curd_dahi', name: 'Fresh Dahi / Curd (1 Bowl 150g)', protein: 6, carbs: 8, fats: 5, calories: 101, fiber: 0, isVeg: true },
  { id: 'aloo_paratha', name: 'Aloo Paratha with Curd (2 Units)', protein: 8, carbs: 54, fats: 14, calories: 374, fiber: 5, isVeg: true },
  { id: 'poha_peanuts', name: 'Poha with Roasted Peanuts (1 Plate)', protein: 7, carbs: 42, fats: 8, calories: 268, fiber: 3, isVeg: true },
  { id: 'idli_sambar', name: 'Idli (3 Pcs) + Dal Sambar', protein: 9, carbs: 48, fats: 3, calories: 255, fiber: 5, isVeg: true },
  { id: 'oats_milk', name: 'Dorm Oats with Milk (60g + 200ml)', protein: 14, carbs: 48, fats: 8, calories: 320, fiber: 6, isVeg: true },
  { id: 'sprouted_moong', name: 'Sprouted Moong Chaat (1 Bowl)', protein: 12, carbs: 26, fats: 1, calories: 161, fiber: 8, isVeg: true },
  { id: 'whey_scoop', name: 'Whey Protein (1 Scoop in Water)', protein: 24, carbs: 2, fats: 1.5, calories: 118, fiber: 0, isVeg: true },
  { id: 'peanut_butter_toast', name: 'Peanut Butter on Bread (2 Slices)', protein: 11, carbs: 28, fats: 16, calories: 300, fiber: 4, isVeg: true },
  { id: 'samosa_chai', name: 'Canteen Samosa (1) + Milk Tea', protein: 4, carbs: 36, fats: 14, calories: 286, fiber: 2, isVeg: true },
  { id: 'bhuna_chana', name: 'Roasted Black Chana (50g)', protein: 11, carbs: 29, fats: 3, calories: 187, fiber: 8, isVeg: true },
  { id: 'tofu_scramble', name: 'Soya Tofu / Paneer Salad (150g)', protein: 18, carbs: 6, fats: 10, calories: 186, fiber: 3, isVeg: true },
  { id: 'sattu_drink', name: 'Chana Sattu Sharbat (40g powder in water)', protein: 10, carbs: 25, fats: 2, calories: 158, fiber: 5, isVeg: true },
];

export const STANDARD_HOSTEL_WEEKLY_PRESET = {
  Monday: {
    Breakfast: [
      { name: "Poha with Roasted Peanuts & Veggies", protein: 7, carbs: 42, fats: 8, calories: 268, fiber: 3, isVeg: true },
      { name: "Boiled Eggs (2 from canteen)", protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true },
      { name: "Hot Milk / Black Tea (1 Cup)", protein: 3, carbs: 5, fats: 3, calories: 59, fiber: 0, isVeg: true }
    ],
    Lunch: [
      { name: "Yellow Moong Dal (2 Deep Bowls)", protein: 12, carbs: 28, fats: 4, calories: 196, fiber: 7, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true },
      { name: "Steamed Jeera Rice (1 Medium Plate)", protein: 4, carbs: 45, fats: 1, calories: 205, fiber: 1, isVeg: true },
      { name: "Fresh Dahi / Curd (1 Bowl)", protein: 6, carbs: 8, fats: 5, calories: 101, fiber: 0, isVeg: true }
    ],
    Snacks: [
      { name: "Roasted Black Chana (50g Dorm Supply)", protein: 11, carbs: 29, fats: 3, calories: 187, fiber: 8, isVeg: true },
      { name: "Black Coffee / Green Tea", protein: 0, carbs: 1, fats: 0, calories: 4, fiber: 0, isVeg: true }
    ],
    Dinner: [
      { name: "Soya Chunks Curry (Special Ration)", protein: 22, carbs: 12, fats: 4, calories: 172, fiber: 6, isVeg: true },
      { name: "Mix Veg Sabzi (Beans & Carrots)", protein: 3, carbs: 14, fats: 6, calories: 122, fiber: 4, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Tuesday: {
    Breakfast: [
      { name: "Idli (3 Pcs) with Lentil Sambar & Chutney", protein: 9, carbs: 48, fats: 3, calories: 255, fiber: 5, isVeg: true },
      { name: "Boiled Eggs (2 Units)", protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true }
    ],
    Lunch: [
      { name: "Rajma Masala / Red Kidney Beans", protein: 15, carbs: 38, fats: 5, calories: 257, fiber: 11, isVeg: true },
      { name: "Steamed White Basmati Rice", protein: 4, carbs: 45, fats: 1, calories: 205, fiber: 1, isVeg: true },
      { name: "Cucumber & Onion Salad", protein: 1, carbs: 4, fats: 0, calories: 20, fiber: 2, isVeg: true },
      { name: "Whole Wheat Roti (2 Rotis)", protein: 6, carbs: 30, fats: 1.5, calories: 156, fiber: 4, isVeg: true }
    ],
    Snacks: [
      { name: "Peanut Butter on 2 Whole Wheat Breads", protein: 11, carbs: 28, fats: 16, calories: 300, fiber: 4, isVeg: true }
    ],
    Dinner: [
      { name: "Paneer Bhurji / Matar Paneer (1 Bowl)", protein: 14, carbs: 8, fats: 16, calories: 232, fiber: 2, isVeg: true },
      { name: "Toor Dal (1 Bowl)", protein: 6, carbs: 14, fats: 2, calories: 98, fiber: 4, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Wednesday: {
    Breakfast: [
      { name: "Aloo Paratha (2 Pcs) with Curd", protein: 8, carbs: 54, fats: 14, calories: 374, fiber: 5, isVeg: true },
      { name: "Egg Omelette (2 Eggs from Canteen)", protein: 13, carbs: 2, fats: 12, calories: 168, fiber: 0, isVeg: false, isEgg: true }
    ],
    Lunch: [
      { name: "Kala Chana / Black Chickpea Masala", protein: 15, carbs: 36, fats: 4, calories: 240, fiber: 9, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true },
      { name: "Steamed Rice (1 Bowl)", protein: 4, carbs: 45, fats: 1, calories: 205, fiber: 1, isVeg: true }
    ],
    Snacks: [
      { name: "Sprouted Moong Chaat with Lemon", protein: 12, carbs: 26, fats: 1, calories: 161, fiber: 8, isVeg: true }
    ],
    Dinner: [
      { name: "Egg Curry (2 Boiled Eggs in Gravy)", protein: 14, carbs: 6, fats: 13, calories: 197, fiber: 1, isVeg: false, isEgg: true },
      { name: "Moong Dal Tadka (1 Bowl)", protein: 6, carbs: 14, fats: 2, calories: 98, fiber: 3.5, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Thursday: {
    Breakfast: [
      { name: "Upma with Roasted Cashews & Veggies", protein: 6, carbs: 40, fats: 7, calories: 247, fiber: 4, isVeg: true },
      { name: "Boiled Eggs (2 Units)", protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true }
    ],
    Lunch: [
      { name: "Chole Masala (Chickpeas)", protein: 14, carbs: 42, fats: 6, calories: 278, fiber: 10, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true },
      { name: "Fresh Dahi / Curd (1 Bowl)", protein: 6, carbs: 8, fats: 5, calories: 101, fiber: 0, isVeg: true }
    ],
    Snacks: [
      { name: "Dorm Whey Protein Shake in Water", protein: 24, carbs: 2, fats: 1.5, calories: 118, fiber: 0, isVeg: true }
    ],
    Dinner: [
      { name: "Soya Chunks & Green Peas Masala", protein: 22, carbs: 16, fats: 5, calories: 197, fiber: 7, isVeg: true },
      { name: "Dal Palak (Spinach Dal)", protein: 7, carbs: 15, fats: 3, calories: 115, fiber: 5, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Friday: {
    Breakfast: [
      { name: "Besan Chilla / Lentil Pancakes (2 Units)", protein: 12, carbs: 32, fats: 6, calories: 230, fiber: 6, isVeg: true },
      { name: "Curd (1 Cup)", protein: 4, carbs: 6, fats: 3, calories: 67, fiber: 0, isVeg: true }
    ],
    Lunch: [
      { name: "Dal Makhani (Lentils in mild butter)", protein: 11, carbs: 30, fats: 9, calories: 245, fiber: 7, isVeg: true },
      { name: "Steamed Rice (1 Plate)", protein: 4, carbs: 45, fats: 1, calories: 205, fiber: 1, isVeg: true },
      { name: "Whole Wheat Roti (2 Rotis)", protein: 6, carbs: 30, fats: 1.5, calories: 156, fiber: 4, isVeg: true }
    ],
    Snacks: [
      { name: "Roasted Peanuts (40g) & Black Coffee", protein: 10, carbs: 8, fats: 20, calories: 252, fiber: 3, isVeg: true }
    ],
    Dinner: [
      { name: "Paneer Butter Masala (1.5 Bowls)", protein: 18, carbs: 10, fats: 19, calories: 283, fiber: 2.5, isVeg: true },
      { name: "Yellow Dal Tadka", protein: 6, carbs: 14, fats: 2, calories: 98, fiber: 3.5, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Saturday: {
    Breakfast: [
      { name: "Masala Dosa with Sambar & Coconut Chutney", protein: 7, carbs: 52, fats: 9, calories: 317, fiber: 4, isVeg: true },
      { name: "Boiled Eggs (2 Units)", protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true }
    ],
    Lunch: [
      { name: "Moong Dal Khichdi (2 Bowls) with Ghee", protein: 14, carbs: 55, fats: 8, calories: 348, fiber: 8, isVeg: true },
      { name: "Fresh Dahi (1 Bowl)", protein: 6, carbs: 8, fats: 5, calories: 101, fiber: 0, isVeg: true },
      { name: "Roasted Papad (2 Units)", protein: 4, carbs: 10, fats: 0.5, calories: 60, fiber: 1.5, isVeg: true }
    ],
    Snacks: [
      { name: "Dorm Oatmeal with Milk Powder & Banana", protein: 13, carbs: 56, fats: 5, calories: 321, fiber: 7, isVeg: true }
    ],
    Dinner: [
      { name: "Egg Bhurji / Scramble (3 Eggs)", protein: 19, carbs: 4, fats: 16, calories: 236, fiber: 1, isVeg: false, isEgg: true },
      { name: "Mixed Dal (1 Bowl)", protein: 6, carbs: 14, fats: 2, calories: 98, fiber: 3.5, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  },
  Sunday: {
    Breakfast: [
      { name: "Special Chole Bhature (1 Unit) or Puri", protein: 8, carbs: 48, fats: 16, calories: 368, fiber: 4, isVeg: true },
      { name: "Boiled Eggs (2 Units)", protein: 13, carbs: 1, fats: 10, calories: 146, fiber: 0, isVeg: false, isEgg: true }
    ],
    Lunch: [
      { name: "Hostel Special Biryani / Pulao with Soya", protein: 16, carbs: 62, fats: 9, calories: 393, fiber: 5, isVeg: true },
      { name: "Boondi Raita (1 Bowl)", protein: 4, carbs: 12, fats: 6, calories: 118, fiber: 1, isVeg: true },
      { name: "Fresh Salad & Lemon", protein: 1, carbs: 4, fats: 0, calories: 20, fiber: 2, isVeg: true }
    ],
    Snacks: [
      { name: "Banana Peanut Butter Sandwich", protein: 10, carbs: 42, fats: 15, calories: 343, fiber: 5, isVeg: true }
    ],
    Dinner: [
      { name: "Kadai Paneer / Shahi Soya Paneer", protein: 19, carbs: 11, fats: 17, calories: 273, fiber: 3, isVeg: true },
      { name: "Arhar Dal (1 Bowl)", protein: 6, carbs: 14, fats: 2, calories: 98, fiber: 3.5, isVeg: true },
      { name: "Whole Wheat Roti (3 Rotis)", protein: 9, carbs: 45, fats: 2, calories: 234, fiber: 6, isVeg: true }
    ]
  }
};
