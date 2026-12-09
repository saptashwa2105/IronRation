import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  CheckSquare,
  Plus,
  Flame,
  Clock,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Check,
  RotateCcw,
  ChevronDown,
  Info,
  UtensilsCrossed,
  Search,
  X
} from 'lucide-react';
import { HOSTEL_STAPLE_INVENTORY, NO_COOK_HOSTEL_RECIPES } from '../data/hostelRecipes';
import { fetchInventory, syncInventory, fetchUserPreference, syncUserPreference, isGuestProfile } from '../lib/supabase';

export default function HostelHacksPage({ user, inventory: controlledInventory, setInventory: setControlledInventory }) {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const gapQuery = searchParams.get('gap');
  const targetGap = gapQuery && !isNaN(Number(gapQuery)) && Number(gapQuery) > 0 ? Number(gapQuery) : null;

  const isControlledInventory = typeof setControlledInventory === 'function';
  const [localInventory, setLocalInventory] = useState(HOSTEL_STAPLE_INVENTORY);
  const isSwitchingUserRef = React.useRef(false);

  const activeUserScopeId = user ? (user.id || (user.isGuest ? 'guest' : user.email?.toLowerCase() || 'guest')) : 'anonymous';

  const [customItemName, setCustomItemName] = useState('');
  const [recipeSearchQuery, setRecipeSearchQuery] = useState('');
  const [activeGoalFilter, setActiveGoalFilter] = useState(user?.goal || 'all'); // 'all' | 'cut' | 'bulk'
  const [isStashExpanded, setIsStashExpanded] = useState(true);

  // Reactive Loader: Clear previous user's inventory & filter immediately, then load isolated stash
  useEffect(() => {
    let isMounted = true;
    isSwitchingUserRef.current = true;
    if (!isControlledInventory) {
      setLocalInventory(HOSTEL_STAPLE_INVENTORY);
    }
    const defaultGoalFilter = user?.goal === 'cut' || user?.goal === 'bulk' ? user.goal : 'all';
    setActiveGoalFilter(defaultGoalFilter);
    setRecipeSearchQuery('');

    async function loadScopedState() {
      const [scopedInv, savedPrefs] = await Promise.all([
        !isControlledInventory ? fetchInventory(user, HOSTEL_STAPLE_INVENTORY) : Promise.resolve(null),
        user ? fetchUserPreference('hostel_preferences', null, user, 'ironration_hostel_preferences') : Promise.resolve(null),
      ]);
      if (!isMounted) return;
      if (!isControlledInventory && scopedInv) {
        setLocalInventory(scopedInv);
      }
      if (savedPrefs?.activeGoalFilter && ['all', 'cut', 'bulk'].includes(savedPrefs.activeGoalFilter)) {
        setActiveGoalFilter(savedPrefs.activeGoalFilter);
      }
      isSwitchingUserRef.current = false;
    }

    loadScopedState();

    return () => {
      isMounted = false;
    };
  }, [activeUserScopeId, isControlledInventory]);

  const inventory = isControlledInventory && Array.isArray(controlledInventory)
    ? controlledInventory
    : localInventory;

  // Persist inventory to user-scoped storage & Supabase
  const updateInventory = (newInventory) => {
    if (isControlledInventory) {
      setControlledInventory(newInventory);
      return;
    }
    setLocalInventory(newInventory);
    if (user && !isSwitchingUserRef.current) {
      syncInventory(newInventory, user);
    }
  };

  const handleGoalFilterChange = (nextFilter) => {
    setActiveGoalFilter(nextFilter);
    if (user && !isSwitchingUserRef.current) {
      syncUserPreference('hostel_preferences', { activeGoalFilter: nextFilter }, user, 'ironration_hostel_preferences');
    }
  };

  const toggleItem = (id) => {
    const updated = inventory.map(item => item.id === id ? { ...item, defaultChecked: !item.defaultChecked } : item);
    updateInventory(updated);
  };

  const resetInventoryDefaults = () => {
    const defaults = JSON.parse(JSON.stringify(HOSTEL_STAPLE_INVENTORY));
    updateInventory(defaults);
  };

  const addCustomInventoryItem = (e) => {
    e.preventDefault();
    const trimmed = customItemName.trim();
    if (!trimmed) return;

    const formattedId = trimmed.toLowerCase().replace(/\s+/g, '_');
    const existingIndex = inventory.findIndex(
      (item) => item.id === formattedId || item.name?.trim().toLowerCase() === trimmed.toLowerCase()
    );

    if (existingIndex >= 0) {
      const updated = inventory.map((item, idx) =>
        idx === existingIndex ? { ...item, defaultChecked: true } : item
      );
      updateInventory(updated);
      setCustomItemName('');
      return;
    }

    const newItem = {
      id: formattedId,
      name: trimmed,
      defaultChecked: true,
      category: 'Dorm Stash'
    };

    updateInventory([newItem, ...inventory]);
    setCustomItemName('');
  };

  // Active checked inventory IDs set
  const activeInventoryIds = new Set(inventory.filter(i => i.defaultChecked).map(i => i.id));

  // Strict Dynamic Filter Engine
  const allInventoryMatched = NO_COOK_HOSTEL_RECIPES.filter(recipe => {
    const reqList = recipe.requiredIngredients || recipe.requiredItems || [];
    return reqList.every(id => activeInventoryIds.has(id));
  });

  const matchedRecipes = allInventoryMatched.filter(recipe => {
    const recipeGoal = recipe.goalType || recipe.goal;
    const matchesGoal = activeGoalFilter === 'all' || recipeGoal === activeGoalFilter;
    if (!matchesGoal) return false;

    const q = recipeSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const reqList = recipe.requiredIngredients || recipe.requiredItems || [];
    return (
      recipe.name.toLowerCase().includes(q) ||
      (recipe.goalLabel || '').toLowerCase().includes(q) ||
      reqList.some(id => id.replace(/_/g, ' ').toLowerCase().includes(q))
    );
  });

  // Goal Tab Counts
  const cutCount = allInventoryMatched.filter(r => (r.goalType || r.goal) === 'cut').length;
  const bulkCount = allInventoryMatched.filter(r => (r.goalType || r.goal) === 'bulk').length;

  // Honest Protein Gap Calculations
  const fullyCoveringRecipes = targetGap
    ? matchedRecipes.filter(r => r.targetProtein >= targetGap)
    : [];
  const hasFullCoverage = fullyCoveringRecipes.length > 0;
  const closestMatch = matchedRecipes.length > 0
    ? [...matchedRecipes].sort((a, b) => b.targetProtein - a.targetProtein)[0]
    : null;

  // If gap exists, sort matched recipes by protein descending for immediate relevance
  const displayRecipes = targetGap
    ? [...matchedRecipes].sort((a, b) => b.targetProtein - a.targetProtein)
    : matchedRecipes;

  return (
    <div id="hostel-hacks-container" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-space-lg space-y-space-xl animate-fade-in overflow-x-hidden w-full">

      {/* 1. Editorial Page Header */}
      <section className="relative surface-hero p-6 sm:p-space-xl overflow-hidden">
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[180px]">local_cafe</span>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <UtensilsCrossed className="w-3.5 h-3.5 text-primary" />
              <span>Hostel Room Culinary & Survival Engine</span>
            </div>
            <h1 className="type-page-title">
              Hostel Hacks & No-Cook Prep
            </h1>
            <p className="type-body">
              Discover actionable 1–5 minute high-protein recipes made strictly from ingredients currently stocked in your dorm locker.
            </p>
          </div>

          {/* Dorm Pantry Telemetry Anchor */}
          <div className="p-4 sm:p-5 surface-charcoal shrink-0 min-w-[235px] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline-variant">
                Dorm Pantry Status
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-fixed font-label-caps-sm text-[9px] uppercase font-bold">
                {allInventoryMatched.length} Unlocked
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="type-stat-xl text-inverse-on-surface">
                {activeInventoryIds.size}/{inventory.length}
              </span>
              <span className="font-label-caps-sm text-label-caps-sm uppercase text-outline-variant">
                Items In Stock
              </span>
            </div>
            <div className="font-body-sm text-[11px] text-outline-variant tabular-nums">
              {cutCount} Lean Cut • {bulkCount} Mass Bulk Ready
            </div>
          </div>
        </div>
      </section>

      {/* 2. Honest Protein Gap Brief (If Triggered from Mess Menu) */}
      {targetGap && (
        <div data-testid="protein-gap-brief" className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-variant pb-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-tertiary">
                  Active Nutritional Deficit Protocol
                </div>
                <h2 className="font-headline-md text-headline-md text-on-surface">
                  Targeting +{targetGap}g Protein Deficit Today
                </h2>
                <div className="font-body-sm text-body-sm text-secondary mt-0.5">
                  Referred from Mess Menu daily tracking to close your macro gap.
                </div>
              </div>
            </div>

            <Link
              to="/meals"
              className="btn-kinetic-secondary py-2 px-4 text-xs whitespace-nowrap shrink-0 self-start sm:self-auto flex items-center gap-1.5"
            >
              <span>← Return to Mess Menu</span>
            </Link>
          </div>

          {/* Honest Coverage Status */}
          <div className={`p-4 rounded-xl border font-body-sm text-body-sm ${hasFullCoverage
            ? 'bg-primary/15 border-primary/40 text-on-surface'
            : matchedRecipes.length > 0
              ? 'bg-tertiary-fixed/50 border-tertiary-fixed-dim text-on-tertiary-fixed'
              : 'bg-surface-container-low border-surface-variant text-secondary'
            }`}>
            <div className="font-headline-sm text-body-sm font-bold flex items-center gap-1.5 mb-1">
              {hasFullCoverage ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  <span>Full Deficit Coverage Available</span>
                </>
              ) : (
                <>
                  <Info className="w-4 h-4 text-tertiary shrink-0" />
                  <span>Partial Deficit Coverage Available</span>
                </>
              )}
            </div>
            <p className="leading-relaxed">
              {hasFullCoverage ? (
                <>
                  Found <strong className="font-bold">{fullyCoveringRecipes.length} recipe{fullyCoveringRecipes.length > 1 ? 's' : ''}</strong> in your current stock that deliver at least <strong className="font-bold">+{targetGap}g protein</strong> in a single preparation.
                </>
              ) : closestMatch ? (
                <>
                  No single dorm recipe in your current stock delivers the full <strong className="font-bold">+{targetGap}g protein</strong> in one serving. The highest single yield available is <strong className="font-bold">{closestMatch.name}</strong> at <strong className="font-bold">{closestMatch.targetProtein}g protein</strong> ({targetGap - closestMatch.targetProtein}g remaining gap). Showing closest available matches sorted by protein density.
                </>
              ) : (
                <>
                  No recipes currently match your dorm locker inventory. Check additional ingredients in your stash below or add custom items to unlock options.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* 3. Matched Recipes Section (Matched Recipes First) */}
      <div data-testid="matched-recipes-section" className="space-y-space-md">

        {/* Section Header, Search & Goal Filter Controls */}
        <div className="surface-card p-5 sm:p-space-lg space-y-4">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div>
              <div className="type-label">
                Instant Kitchenless Fuel // Ready In 1–5 Mins
              </div>
              <h2 className="type-section-title flex flex-wrap items-center gap-2.5 mt-1">
                <Zap className="w-5 h-5 text-primary shrink-0" />
                <span>Matched No-Cook Dorm Recipes</span>
                <span className="font-label-caps-sm text-[11px] font-bold bg-primary-container text-on-primary-fixed px-2.5 py-0.5 rounded-full tabular-nums">
                  {displayRecipes.length} Ready
                </span>
              </h2>
              <p className="type-secondary mt-1">
                Zero stoves, blenders, or kitchen access required. Verified against your locker stash.
              </p>
            </div>

            {/* Goal Filter Tabs with aria-pressed */}
            <div className="flex p-1 bg-surface-container rounded-xl border border-surface-variant self-stretch lg:self-auto" role="group" aria-label="Filter recipes by fitness goal">
              {[
                { key: 'all', label: `All Goals (${allInventoryMatched.length})` },
                { key: 'cut', label: `Lean Cut (${cutCount})` },
                { key: 'bulk', label: `Mass Bulk (${bulkCount})` },
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={activeGoalFilter === tab.key}
                  onClick={() => handleGoalFilterChange(tab.key)}
                  className={`flex-1 lg:flex-initial px-3.5 py-2 rounded-lg font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all min-h-[40px] flex items-center justify-center whitespace-nowrap ${activeGoalFilter === tab.key
                    ? 'bg-inverse-surface text-inverse-on-surface ring-1 ring-primary-container shadow-sm'
                    : 'text-secondary hover:text-on-surface'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Recipe & Ingredient Search */}
          <div className="pt-3 border-t border-surface-variant flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-outline absolute left-3 top-2.5" />
              <input
                type="text"
                value={recipeSearchQuery}
                onChange={(e) => setRecipeSearchQuery(e.target.value)}
                placeholder="Filter matched recipes by name or ingredient (e.g., oats, curd, soya)..."
                aria-label="Filter matched no-cook recipes"
                className="w-full h-9 pl-9 pr-8 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors"
              />
              {recipeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setRecipeSearchQuery('')}
                  aria-label="Clear recipe filter"
                  className="absolute right-2 top-2 text-outline hover:text-on-surface p-0.5 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline tabular-nums">
              Showing {displayRecipes.length} of {allInventoryMatched.length} unlocked preparations
            </div>
          </div>
        </div>

        {/* Recipes Grid or No-Match Empty State */}
        {displayRecipes.length === 0 ? (
          <div data-testid="no-recipes-match-state" className="p-8 sm:p-12 rounded-xl bg-surface-container-lowest border border-dashed border-outline-variant text-center space-y-4 shadow-sm animate-fade-in">
            <div className="w-14 h-14 rounded-xl bg-tertiary-fixed/60 border border-tertiary-fixed-dim text-tertiary flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-headline-md text-headline-md text-on-surface">
                No Recipes Match Current Stash & Filter
              </h3>
              <p className="font-body-sm text-body-sm text-secondary max-w-md mx-auto leading-relaxed mt-1">
                {recipeSearchQuery.trim()
                  ? `No matched recipes found for "${recipeSearchQuery}". Try clearing your search or adjusting your goal filter.`
                  : activeGoalFilter !== 'all'
                    ? `No recipes matching "${activeGoalFilter === 'cut' ? 'Lean Cut' : 'Mass Bulk'}" can be made with your current checked items.`
                    : 'Your currently checked locker items do not fully satisfy any recipe’s required ingredients.'}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              {recipeSearchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setRecipeSearchQuery('')}
                  className="btn-kinetic-secondary py-2 px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <span>Clear Search Filter</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsStashExpanded(true);
                  const stashEl = document.getElementById('dorm-stash-section');
                  if (stashEl) stashEl.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn-kinetic-primary py-2 px-4 text-xs inline-flex items-center gap-1.5"
              >
                <span>Inspect & Check Locker Stash ↓</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-lg">
            {displayRecipes.map(recipe => {
              const isCut = (recipe.goalType || recipe.goal) === 'cut';
              const reqIngredients = recipe.requiredIngredients || recipe.requiredItems || [];
              const meetsGap = targetGap ? recipe.targetProtein >= targetGap : false;

              return (
                <div
                  key={recipe.id}
                  data-testid="recipe-card"
                  className="surface-card-interactive p-5 sm:p-space-lg flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">

                    {/* Header: Goal badge & prep time */}
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-label-caps-sm text-[10px] uppercase px-2.5 py-1 rounded-lg ${isCut
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-tertiary-fixed text-on-tertiary-fixed'
                        }`}>
                        {recipe.goalLabel || (isCut ? 'Lean Cut' : 'Mass Bulk')}
                      </span>

                      <span className="type-secondary font-semibold flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-outline" />
                        <span>{recipe.prepTime}</span>
                      </span>
                    </div>

                    {/* Title */}
                    <div>
                      <h3 className="type-card-title leading-snug">
                        {recipe.name}
                      </h3>
                    </div>

                    {/* Protein Gap Context Pill (If query active) */}
                    {targetGap && (
                      <div data-testid="gap-cover-pill" className={`p-2.5 rounded-xl border font-body-sm text-xs flex items-center justify-between ${meetsGap
                        ? 'bg-primary/15 border-primary/40 text-on-surface'
                        : 'bg-tertiary-fixed/50 border-tertiary-fixed-dim text-on-tertiary-fixed'
                        }`}>
                        <div className="font-semibold flex items-center gap-1.5 truncate">
                          {meetsGap ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-tertiary shrink-0" />
                          )}
                          <span className="truncate">
                            {meetsGap
                              ? `Covers Gap (${recipe.targetProtein}g / ${targetGap}g)`
                              : `Partial (${recipe.targetProtein}g / ${targetGap}g • -${targetGap - recipe.targetProtein}g)`}
                          </span>
                        </div>
                        <span className="font-label-caps-sm text-[11px] font-bold shrink-0 ml-1 tabular-nums">
                          {Math.round((recipe.targetProtein / targetGap) * 100)}%
                        </span>
                      </div>
                    )}

                    {/* Macro Breakdown Grid */}
                    <div className="grid grid-cols-4 gap-2 p-3 surface-inset text-center tabular-nums">
                      <div>
                        <div className="type-label">Protein</div>
                        <div className="type-stat-md text-primary mt-0.5">{recipe.targetProtein}g</div>
                      </div>
                      <div>
                        <div className="type-label">Carbs</div>
                        <div className="type-stat-md text-on-surface mt-0.5">{recipe.carbs}g</div>
                      </div>
                      <div>
                        <div className="type-label">Fats</div>
                        <div className="type-stat-md text-on-surface mt-0.5">{recipe.fats}g</div>
                      </div>
                      <div>
                        <div className="type-label">Calories</div>
                        <div className="type-stat-md text-tertiary mt-0.5">{recipe.calories}</div>
                      </div>
                    </div>

                    {/* Ingredients Required (All In Stock) */}
                    <div className="space-y-1.5">
                      <div className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline">
                        In-Stock Ingredients ({reqIngredients.length}):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {reqIngredients.map(reqId => (
                          <span key={reqId} className="px-2 py-0.5 bg-surface-container text-on-surface border border-surface-variant rounded-md font-body-sm text-xs font-medium flex items-center gap-1">
                            <Check className="w-3 h-3 text-primary" />
                            <span>{reqId.replace(/_/g, ' ')}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Preparation Steps */}
                    <div className="space-y-1.5 pt-1">
                      <div className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline">
                        Preparation Steps:
                      </div>
                      <ol className="list-decimal list-inside space-y-1.5 font-body-sm text-xs text-secondary leading-relaxed pl-1">
                        {recipe.instructions.map((step, sIdx) => (
                          <li key={sIdx} className="leading-snug">{step}</li>
                        ))}
                      </ol>
                    </div>

                  </div>

                  {/* Card Footer Availability Status */}
                  <div className="pt-3 border-t border-surface-variant flex items-center justify-between text-xs">
                    <span className="font-semibold text-primary flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                      <span>100% In Stock • Ready</span>
                    </span>

                    <span className="font-label-caps-sm text-[10px] text-outline uppercase tracking-wider">
                      NO-COOK
                    </span>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* 4. Inventory Controls: "My Dorm Stash" Section */}
      <div
        id="dorm-stash-section"
        data-testid="dorm-stash-section"
        className="bg-surface-container-lowest border border-surface-variant rounded-xl shadow-sm overflow-hidden"
      >
        {/* Stash Header with Stock Status & Toggle */}
        <div className="p-5 sm:p-space-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-variant">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                My Dorm Stash Inventory
              </h2>
              <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                Toggle items currently stored in your room locker or study desk to filter actionable recipes in real time.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-label-caps-sm text-label-caps-sm uppercase px-3 py-1.5 bg-secondary-container text-on-secondary-container rounded-lg tabular-nums">
              {activeInventoryIds.size} / {inventory.length} In Stock
            </span>

            <button
              type="button"
              onClick={resetInventoryDefaults}
              className="btn-kinetic-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
              aria-label="Reset inventory to default staples"
            >
              <RotateCcw className="w-3.5 h-3.5 text-primary" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              aria-expanded={isStashExpanded}
              aria-controls="dorm-stash-panel"
              onClick={() => setIsStashExpanded(!isStashExpanded)}
              className="btn-kinetic-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
            >
              <span>{isStashExpanded ? 'Collapse Stash' : 'Expand Stash'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isStashExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Expandable Stash Panel */}
        {isStashExpanded && (
          <div id="dorm-stash-panel" className="p-5 sm:p-space-lg space-y-6 bg-surface-container-low/40 animate-panel-expand">

            {/* Inventory Items Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {inventory.map(item => {
                const isChecked = item.defaultChecked;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    aria-label={`${item.name} (${item.category}): ${isChecked ? 'In Stock' : 'Not in Stock'}`}
                    onClick={() => toggleItem(item.id)}
                    className={`p-3 rounded-xl text-left border transition-all flex flex-col justify-between gap-2.5 min-h-[76px] ${isChecked
                      ? 'border-primary bg-surface-container-lowest shadow-sm ring-1 ring-primary-container'
                      : 'border-surface-variant bg-surface-container-low hover:border-outline opacity-75 hover:opacity-100'
                      }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className={`font-headline-sm text-xs font-bold leading-tight ${isChecked ? 'text-on-surface' : 'text-secondary'}`}>
                        {item.name}
                      </div>
                      <div className="font-body-sm text-[10px] text-outline truncate">
                        {item.category}
                        {item.quantity !== null && item.quantity !== undefined ? ` • Qty: ${item.quantity}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-surface-variant">
                      <span className={`font-label-caps-sm text-[10px] uppercase px-1.5 py-0.5 rounded ${isChecked ? 'bg-primary/20 text-primary font-bold' : 'bg-surface-container text-outline'
                        }`}>
                        {isChecked ? 'In Stock' : 'Missing'}
                      </span>
                      <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${isChecked ? 'bg-primary text-on-primary' : 'border border-outline-variant bg-surface-container-lowest'
                        }`}>
                        {isChecked && <Check className="w-3 h-3" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Stash-Item Addition Form */}
            <div className="pt-4 border-t border-surface-variant">
              <div className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface mb-2">
                Add Custom Stash Item:
              </div>
              <form onSubmit={addCustomInventoryItem} className="flex flex-col sm:flex-row gap-2.5 max-w-lg">
                <input
                  type="text"
                  placeholder="e.g., Sattu, Roasted Peanuts, Jaggery, Chia Seeds..."
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  className="flex-1 h-10 px-3.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-on-surface transition-colors"
                  aria-label="Add custom locker item name"
                />
                <button
                  type="submit"
                  className="btn-kinetic-primary py-2.5 px-4 text-xs flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4 text-primary-container" />
                  <span>Add To Stash</span>
                </button>
              </form>
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
