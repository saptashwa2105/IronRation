import { createClient } from '@supabase/supabase-js';
import { getLocalDateKey } from '../utils/chartMath.js';
import { STANDARD_HOSTEL_WEEKLY_PRESET } from '../data/messMenuPresets.js';
import { HOSTEL_STAPLE_INVENTORY } from '../data/hostelRecipes.js';

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};
const supabaseUrl = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || 
  env.VITE_SUPABASE_PUBLISHABLE_KEY || 
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Check if credentials are valid
const isConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('placeholder')
);

export const isOfflineMode = !isConfigured;

// Initialize real client singleton if configured, otherwise null
export const supabase = isConfigured 
  ? (globalThis._ironration_supabase || (globalThis._ironration_supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      }
    })))
  : null;

const SCOPED_CACHE_PREFIXES = [
  'ironration_user_profile',
  'ironration_weekly_menu',
  'ironration_inventory',
  'ironration_weighins',
  'ironration_custom_workout',
  'ironration_workout_preferences',
  'ironration_custom_exercises',
  'ironration_dietary_filter',
  'ironration_notifications_state',
  'ironration_rationai_history',
  'ironration_rationai_threads',
  'ironration_theme_mode',
  'ironration_hostel_preferences',
  'ironration_calorie_target_override',
  'ironration_workout_completions',
  'ironration_food_preferences',
  'ironration_notification_preferences',
  'ironration_rationai_pending_action',
];

const VALID_ACTIVITY_LEVELS = new Set(['sedentary', 'light', 'moderate', 'active', 'athlete']);
const VALID_DIETARY_PREFS = new Set(['all', 'pure_veg']);

/**
 * Tactical Storage & Supabase Sync Layer
 * Transparently isolates each user's profile, mess menu, inventory, workouts,
 * custom exercises, preferences, weigh-ins, and RationAI chat history.
 */

export function toPositiveNumber(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function isGuestProfile(user) {
  return Boolean(user && (user.isGuest === true || !user.id));
}

export function isProfileCalibrated(profile) {
  if (!profile) return false;
  const hasHeight = toPositiveNumber(profile.height) !== null;
  const hasWeight = toPositiveNumber(profile.weight) !== null;
  const hasGoalWeight = toPositiveNumber(profile.goalWeight) !== null;
  const hasGoal = profile.goal === 'cut' || profile.goal === 'bulk';
  return hasHeight && hasWeight && hasGoalWeight && hasGoal;
}

export function normalizeActivityLevel(val) {
  if (typeof val !== 'string') return null;
  const clean = val.trim().toLowerCase();
  return VALID_ACTIVITY_LEVELS.has(clean) ? clean : null;
}

export function normalizeDietaryPreference(val) {
  if (typeof val !== 'string') return null;
  const clean = val.trim().toLowerCase();
  return VALID_DIETARY_PREFS.has(clean) ? clean : null;
}

export function normalizeAgeYears(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num >= 13 && num <= 100 ? Math.round(num) : null;
}

export function mapProfileRowToUser(data) {
  if (!data) return null;
  const goalDirective = data.goal_directive === 'LEAN_CUT'
    ? 'cut'
    : data.goal_directive === 'MASS_BULK'
      ? 'bulk'
      : null;

  const mapped = {
    id: data.id,
    name: data.full_name || null,
    email: data.email || null,
    avatarUrl: data.avatar_url || null,
    mobile: data.mobile_no || '',
    location: data.location || '',
    age: normalizeAgeYears(data.age),
    height: toPositiveNumber(data.height_cm),
    weight: toPositiveNumber(data.current_weight_kg),
    goalWeight: toPositiveNumber(data.target_weight_kg),
    goal: goalDirective,
    activityLevel: normalizeActivityLevel(data.activity_level),
    dietaryPreference: normalizeDietaryPreference(data.dietary_preference),
    tier: data.rank_tier || null,
    xp: data.xp !== null && data.xp !== undefined ? Number(data.xp) : null,
    streakDays: data.streak_days !== null && data.streak_days !== undefined ? Number(data.streak_days) : null,
    nextTierXp: 1000,
    isGuest: false,
  };
  mapped.onboardingCompleted = Boolean(data.onboarding_completed) && isProfileCalibrated(mapped);
  return mapped;
}

export function buildProfileUpsertPayload(userProfile, authUser) {
  const height = toPositiveNumber(userProfile?.height);
  const weight = toPositiveNumber(userProfile?.weight);
  const goalWeight = toPositiveNumber(userProfile?.goalWeight);
  const goalDirective = userProfile?.goal === 'cut'
    ? 'LEAN_CUT'
    : userProfile?.goal === 'bulk'
      ? 'MASS_BULK'
      : null;

  const metaAvatar =
    authUser?.user_metadata?.avatar_url ||
    authUser?.user_metadata?.picture ||
    null;

  return {
    id: authUser.id,
    full_name: typeof userProfile?.name === 'string' && userProfile.name.trim()
      ? userProfile.name.trim().slice(0, 120)
      : null,
    email: (typeof userProfile?.email === 'string' && userProfile.email.trim()) || authUser.email || null,
    avatar_url: (typeof userProfile?.avatarUrl === 'string' && userProfile.avatarUrl.trim())
      ? userProfile.avatarUrl.trim().slice(0, 2048)
      : (typeof metaAvatar === 'string' && metaAvatar.trim() ? metaAvatar.trim().slice(0, 2048) : null),
    mobile_no: typeof userProfile?.mobile === 'string' && userProfile.mobile.trim()
      ? userProfile.mobile.trim().slice(0, 32)
      : null,
    location: typeof userProfile?.location === 'string' && userProfile.location.trim()
      ? userProfile.location.trim().slice(0, 160)
      : null,
    age: normalizeAgeYears(userProfile?.age),
    height_cm: height,
    current_weight_kg: weight,
    target_weight_kg: goalWeight,
    goal_directive: goalDirective,
    activity_level: normalizeActivityLevel(userProfile?.activityLevel),
    dietary_preference: normalizeDietaryPreference(userProfile?.dietaryPreference),
    rank_tier: userProfile?.tier || null,
    xp: userProfile?.xp !== null && userProfile?.xp !== undefined && Number.isFinite(Number(userProfile.xp))
      ? Number(userProfile.xp)
      : null,
    streak_days: userProfile?.streakDays !== null && userProfile?.streakDays !== undefined && Number.isFinite(Number(userProfile.streakDays))
      ? Number(userProfile.streakDays)
      : null,
    onboarding_completed: isProfileCalibrated({ height, weight, goalWeight, goal: userProfile?.goal }),
    updated_at: new Date().toISOString(),
  };
}

export function normalizeLogDate(dateValue) {
  if (!dateValue) return getLocalDateKey();
  const str = String(dateValue).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : str;
}

export function deduplicateWeightLogsByDate(logs) {
  if (!Array.isArray(logs)) return [];
  const seen = new Map();
  logs.forEach((log) => {
    if (!log) return;
    const weight = toPositiveNumber(log.weight);
    if (weight === null) return;
    const dateKey = normalizeLogDate(log.date);
    if (!seen.has(dateKey)) {
      seen.set(dateKey, { ...log, date: dateKey, weight });
    }
  });
  return Array.from(seen.values());
}

export function upsertWeighInEntry(history, newEntry) {
  const safeList = Array.isArray(history) ? history : [];
  if (!newEntry) return safeList;
  const dateKey = normalizeLogDate(newEntry.date);
  const weight = toPositiveNumber(newEntry.weight);
  if (weight === null) return safeList;

  const existingIndex = safeList.findIndex(item => normalizeLogDate(item?.date) === dateKey);
  if (existingIndex >= 0) {
    const existing = safeList[existingIndex];
    const updated = {
      ...existing,
      ...newEntry,
      id: existing.id || newEntry.id,
      date: dateKey,
      weight,
    };
    const next = [...safeList];
    next[existingIndex] = updated;
    return deduplicateWeightLogsByDate(next);
  }

  return deduplicateWeightLogsByDate([{ ...newEntry, date: dateKey, weight }, ...safeList]);
}

/**
 * Get user-scoped storage key
 */
export function getUserScopeKey(prefix, user) {
  if (!user) return `${prefix}_anonymous`;
  if (user.isGuest && !user.id) return `${prefix}_guest`;
  const identifier = user.id || (user.email ? user.email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_') : 'guest');
  return `${prefix}_${identifier}`;
}

/**
 * Clear cached localStorage keys for a specific registered user (or anonymous) without touching guest keys.
 */
export function clearUserScopedStorageCache(userIdOrUser, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !userIdOrUser) return;
  const fakeUser = typeof userIdOrUser === 'string' ? { id: userIdOrUser, isGuest: false } : userIdOrUser;
  if (isGuestProfile(fakeUser)) return;
  SCOPED_CACHE_PREFIXES.forEach((prefix) => {
    try {
      storage.removeItem(getUserScopeKey(prefix, fakeUser));
    } catch {
      // Ignore storage restrictions
    }
  });
}

/**
 * Clear legacy unscoped global keys so registered accounts never accidentally read guest/legacy data.
 */
export function clearLegacyUnscopedKeys(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.removeItem('ironration_user_profile');
    storage.removeItem('ironration_user');
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Generate fresh baseline weigh-in records ONLY for guest demo mode.
 * Registered users with unknown/NULL weight start with an empty [] log list.
 */
export function getFreshWeighInHistory(user) {
  if (!user) return [];
  const baselineWeight = toPositiveNumber(user.weight);
  if (baselineWeight === null) return [];
  if (!isGuestProfile(user)) return [];

  const today = getLocalDateKey();
  return [
    {
      id: `w_init_${Date.now()}`,
      date: today,
      weight: baselineWeight,
      emaWeight: baselineWeight,
      notes: 'Initial baseline calibration enlistment'
    }
  ];
}

async function getVerifiedSessionUser(client, expectedUserId = null) {
  if (!client) return null;
  const { data: sessionData, error } = await client.auth.getSession();
  if (error) return null;
  const sessionUser = sessionData?.session?.user || null;
  if (!sessionUser?.id) return null;
  if (expectedUserId && sessionUser.id !== expectedUserId) return null;
  return sessionUser;
}

/**
 * Safely insert a missing profile row without ever overwriting existing profile data.
 */
export async function ensureProfileExists(authUser, options = {}) {
  const client = options.client !== undefined ? options.client : supabase;
  if (!authUser?.id || !client) return null;

  const insertPayload = {
    id: authUser.id,
    full_name: typeof authUser.full_name === 'string' && authUser.full_name.trim()
      ? authUser.full_name.trim().slice(0, 120)
      : null,
    email: authUser.email || null,
    avatar_url: typeof authUser.avatar_url === 'string' && authUser.avatar_url.trim()
      ? authUser.avatar_url.trim().slice(0, 2048)
      : null,
    onboarding_completed: false,
  };

  try {
    await client
      .from('profiles')
      .upsert(insertPayload, { onConflict: 'id', ignoreDuplicates: true });

    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (data && !error) {
      return mapProfileRowToUser(data);
    }
  } catch (err) {
    console.warn('[IronRation DB] ensureProfileExists warning:', err);
  }
  return null;
}

/**
 * Sync user profile to scoped localStorage & Supabase DB.
 * Never writes guest profiles or unauthenticated sessions to Supabase.
 */
export async function syncProfile(userProfile, options = {}) {
  if (!userProfile) return null;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_user_profile', userProfile);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(userProfile));
    localStorage.setItem('ironration_active_user_scope', scopeKey);
  }

  if (isGuestProfile(userProfile)) {
    return userProfile;
  }

  if ((!isOfflineMode || options.client) && client) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, userProfile.id || null);
      if (sessionUser?.id) {
        const payload = buildProfileUpsertPayload(userProfile, sessionUser);
        const { error } = await client.from('profiles').upsert(payload, { onConflict: 'id' });
        if (error) console.warn('[IronRation DB] Profile sync warning:', error.message);
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase profile sync exception:', err);
    }
  }

  return userProfile;
}

/**
 * Fetch profile for a specific user ID or email.
 * Safely creates a missing profile row via ignoreDuplicates without overwriting existing rows.
 */
export async function fetchProfile(userIdOrEmail, authUserMeta = null, options = {}) {
  if (!userIdOrEmail) return null;
  const client = options.client !== undefined ? options.client : supabase;

  if ((!isOfflineMode || options.client) && client && typeof userIdOrEmail === 'string' && userIdOrEmail.length > 20 && !userIdOrEmail.includes('@')) {
    try {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userIdOrEmail)
        .maybeSingle();

      if (data && !error) {
        const mapped = mapProfileRowToUser(data);
        // Backfill avatar/name from OAuth metadata only if DB fields are null (never overwrite existing values)
        const metaAvatar = authUserMeta?.avatar_url || null;
        const metaName = authUserMeta?.full_name || null;
        const needsSafeMetaBackfill =
          (!mapped.avatarUrl && metaAvatar) ||
          (!mapped.name && metaName);

        if (needsSafeMetaBackfill) {
          const patch = {
            ...( !mapped.avatarUrl && metaAvatar ? { avatar_url: metaAvatar } : {} ),
            ...( !mapped.name && metaName ? { full_name: metaName } : {} ),
          };
          if (Object.keys(patch).length > 0) {
            await client.from('profiles').update(patch).eq('id', userIdOrEmail);
            if (!mapped.avatarUrl && metaAvatar) mapped.avatarUrl = metaAvatar;
            if (!mapped.name && metaName) mapped.name = metaName;
          }
        }

        const scopeKey = getUserScopeKey('ironration_user_profile', mapped);
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(mapped));
          localStorage.setItem('ironration_active_user_scope', scopeKey);
        }
        return mapped;
      }

      if (!data && !error) {
        // Row truly does not exist yet — create safely using ignoreDuplicates
        const created = await ensureProfileExists({
          id: userIdOrEmail,
          email: authUserMeta?.email || null,
          full_name: authUserMeta?.full_name || authUserMeta?.name || null,
          avatar_url: authUserMeta?.avatar_url || null,
        }, { client });

        if (created) {
          const scopeKey = getUserScopeKey('ironration_user_profile', created);
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(scopeKey, JSON.stringify(created));
            localStorage.setItem('ironration_active_user_scope', scopeKey);
          }
          return created;
        }

        const fallbackMeta = authUserMeta || {};
        const emptyProfile = {
          id: userIdOrEmail,
          name: fallbackMeta.full_name || fallbackMeta.name || null,
          email: fallbackMeta.email || null,
          avatarUrl: fallbackMeta.avatar_url || null,
          mobile: '',
          location: '',
          height: null,
          weight: null,
          goalWeight: null,
          goal: null,
          activityLevel: null,
          dietaryPreference: null,
          tier: null,
          xp: null,
          streakDays: null,
          nextTierXp: 1000,
          onboardingCompleted: false,
          isGuest: false,
          profileMissing: true,
        };
        const scopeKey = getUserScopeKey('ironration_user_profile', emptyProfile);
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(emptyProfile));
          localStorage.setItem('ironration_active_user_scope', scopeKey);
        }
        return emptyProfile;
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase fetch profile fallback:', err);
    }
  }

  // Fallback ONLY to strictly user-scoped localStorage (never global legacy keys)
  const mockUserObj = typeof userIdOrEmail === 'object' 
    ? userIdOrEmail 
    : { id: userIdOrEmail, email: userIdOrEmail };
  const scopeKey = getUserScopeKey('ironration_user_profile', mockUserObj);
  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }

  return null;
}

/**
 * Sync 7x4 weekly mess menu data for a specific user
 */
export async function syncWeeklyMenu(menuData, user, options = {}) {
  if (!menuData || !user) return;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_weekly_menu', user);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(menuData));
  }

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;

      const upsertRows = [];
      for (const [day, meals] of Object.entries(menuData)) {
        for (const [slot, items] of Object.entries(meals)) {
          upsertRows.push({
            user_id: sessionUser.id,
            day_of_week: day,
            meal_slot: slot,
            food_items: items || []
          });
        }
      }
      if (upsertRows.length > 0) {
        const { error } = await client
          .from('user_mess_menus')
          .upsert(upsertRows, { onConflict: 'user_id,day_of_week,meal_slot' });
        if (error) console.warn('[IronRation DB] Menu sync warning:', error.message);
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase menu sync exception:', err);
    }
  }
}

/**
 * Fetch 7x4 weekly mess menu for a specific user
 */
export async function fetchWeeklyMenu(user, defaultPreset = STANDARD_HOSTEL_WEEKLY_PRESET, options = {}) {
  if (!user) return JSON.parse(JSON.stringify(defaultPreset));
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_weekly_menu', user);
  
  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('user_mess_menus')
        .select('*')
        .eq('user_id', user.id);

      if (data && data.length > 0 && !error) {
        const reconstructed = JSON.parse(JSON.stringify(defaultPreset));
        data.forEach(row => {
          if (row.day_of_week && row.meal_slot) {
            if (!reconstructed[row.day_of_week]) reconstructed[row.day_of_week] = {};
            reconstructed[row.day_of_week][row.meal_slot] = row.food_items || [];
          }
        });
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(reconstructed));
        }
        return reconstructed;
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase fetch menu error:', err);
    }
  }

  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }

  const freshCopy = JSON.parse(JSON.stringify(defaultPreset));
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(freshCopy));
  }
  return freshCopy;
}

/**
 * Sync room inventory for a specific user (upserts active list and prunes removed custom items).
 */
export async function syncInventory(inventoryList, user, options = {}) {
  if (!inventoryList || !user) return;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_inventory', user);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(inventoryList));
  }

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;

      const rows = inventoryList.map(item => ({
        user_id: sessionUser.id,
        item_id: item.id,
        item_name: item.name,
        category: item.category || 'Dorm Stash',
        is_in_stock: Boolean(item.defaultChecked),
        ...(item.quantity !== null && item.quantity !== undefined && Number.isFinite(Number(item.quantity))
          ? { quantity: Math.max(0, Math.trunc(Number(item.quantity))) }
          : { quantity: null }),
      }));

      if (rows.length > 0) {
        await client.from('user_inventory').upsert(rows, { onConflict: 'user_id,item_id' });
      }

      // Prune stale custom rows that were removed (e.g. Reset Defaults)
      const currentItemIds = new Set(rows.map(r => r.item_id));
      const { data: existingRows } = await client
        .from('user_inventory')
        .select('item_id')
        .eq('user_id', sessionUser.id);
      if (Array.isArray(existingRows)) {
        const staleIds = existingRows.map(r => r.item_id).filter(id => !currentItemIds.has(id));
        if (staleIds.length > 0) {
          await client
            .from('user_inventory')
            .delete()
            .eq('user_id', sessionUser.id)
            .in('item_id', staleIds);
        }
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase inventory sync exception:', err);
    }
  }
}

/**
 * Fetch room inventory for a specific user
 */
export async function fetchInventory(user, defaultInventory = HOSTEL_STAPLE_INVENTORY, options = {}) {
  if (!user) return JSON.parse(JSON.stringify(defaultInventory));
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_inventory', user);

  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('user_inventory')
        .select('*')
        .eq('user_id', user.id);

      if (data && data.length > 0 && !error) {
        const defaultIds = new Set(defaultInventory.map(item => item.id));
        const customItems = data
          .filter(d => !defaultIds.has(d.item_id))
          .map(d => ({
            id: d.item_id,
            name: d.item_name,
            category: d.category || 'Dorm Stash',
            defaultChecked: Boolean(d.is_in_stock),
            quantity: d.quantity !== null && d.quantity !== undefined ? Number(d.quantity) : null,
          }));
        const mappedDefaults = defaultInventory.map(item => {
          const found = data.find(d => d.item_id === item.id);
          return found
            ? {
                ...item,
                defaultChecked: Boolean(found.is_in_stock),
                quantity: found.quantity !== null && found.quantity !== undefined ? Number(found.quantity) : null,
              }
            : item;
        });
        const merged = [...customItems, ...mappedDefaults];
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(merged));
        }
        return merged;
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase fetch inventory error:', err);
    }
  }

  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }

  const freshCopy = JSON.parse(JSON.stringify(defaultInventory));
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(freshCopy));
  }
  return freshCopy;
}

/**
 * Sync weight telemetry logs for a specific user.
 * Enforces one entry per user per calendar date via (user_id, log_date) onConflict upsert.
 */
export async function syncWeightLogs(logs, user, options = {}) {
  if (!logs || !user) return;
  const client = options.client !== undefined ? options.client : supabase;
  const dedupedLogs = deduplicateWeightLogsByDate(logs);
  const scopeKey = getUserScopeKey('ironration_weighins', user);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(dedupedLogs));
  }

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;

      if (dedupedLogs.length > 0) {
        const rows = dedupedLogs.map(log => ({
          user_id: sessionUser.id,
          log_date: log.date,
          scale_weight_kg: Number(log.weight),
          ema_weight_kg: log.emaWeight !== null && log.emaWeight !== undefined && !isNaN(Number(log.emaWeight))
            ? Number(log.emaWeight)
            : Number(log.weight),
          body_fat_pct: log.bodyFat !== null && log.bodyFat !== undefined && log.bodyFat !== '' && !isNaN(Number(log.bodyFat))
            ? Number(log.bodyFat)
            : null,
          notes: typeof log.notes === 'string' && log.notes.trim() ? log.notes.trim() : null,
        }));
        const { error } = await client
          .from('weight_logs')
          .upsert(rows, { onConflict: 'user_id,log_date' });
        if (error) console.warn('[IronRation DB] Weight logs sync warning:', error.message);
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase weight log sync exception:', err);
    }
  }
}

/**
 * Fetch weight telemetry logs for a specific user
 */
export async function fetchWeightLogs(user, options = {}) {
  if (!user) return [];
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_weighins', user);

  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('weight_logs')
        .select('*')
        .eq('user_id', user.id)
        .order('log_date', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map((d, i) => ({
          id: d.id || `w_${i}`,
          date: d.log_date,
          weight: Number(d.scale_weight_kg),
          emaWeight: d.ema_weight_kg !== null && d.ema_weight_kg !== undefined
            ? Number(d.ema_weight_kg)
            : Number(d.scale_weight_kg),
          bodyFat: d.body_fat_pct !== null && d.body_fat_pct !== undefined
            ? Number(d.body_fat_pct)
            : null,
          notes: d.notes || ''
        }));
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(mapped));
        }
        return mapped;
      }
    } catch (err) {
      console.warn('[IronRation DB] Supabase fetch weight logs error:', err);
    }
  }

  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (cached) {
    try { 
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return deduplicateWeightLogsByDate(parsed);
    } catch {}
  }

  const freshLogs = getFreshWeighInHistory(user);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(freshLogs));
  }
  return freshLogs;
}

/**
 * Generic user-scoped preference sync (user_preferences table + scoped localStorage)
 */
export async function syncUserPreference(preferenceKey, preferenceValue, user, storagePrefix = null, options = {}) {
  if (!preferenceKey || !user) return;
  const client = options.client !== undefined ? options.client : supabase;
  if (storagePrefix && typeof localStorage !== 'undefined') {
    localStorage.setItem(getUserScopeKey(storagePrefix, user), JSON.stringify(preferenceValue));
  }

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;

      const { error } = await client.from('user_preferences').upsert({
        user_id: sessionUser.id,
        preference_key: preferenceKey,
        preference_value: preferenceValue,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,preference_key' });
      if (error) console.warn(`[IronRation DB] Preference (${preferenceKey}) sync warning:`, error.message);
    } catch (err) {
      console.warn(`[IronRation DB] Preference (${preferenceKey}) sync exception:`, err);
    }
  }
}

export async function fetchUserPreference(preferenceKey, defaultValue, user, storagePrefix = null, options = {}) {
  if (!user) return defaultValue;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = storagePrefix ? getUserScopeKey(storagePrefix, user) : null;

  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('user_preferences')
        .select('preference_value')
        .eq('user_id', user.id)
        .eq('preference_key', preferenceKey)
        .maybeSingle();

      if (!error && data && data.preference_value !== undefined && data.preference_value !== null) {
        if (scopeKey && typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(data.preference_value));
        }
        return data.preference_value;
      }
    } catch {
      // Quiet fallback to scoped cache
    }
  }

  if (scopeKey && typeof localStorage !== 'undefined') {
    const cached = localStorage.getItem(scopeKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {}
    }
  }

  return defaultValue;
}

/**
 * Fetch and sync user-created custom exercises (user_custom_exercises table)
 */
export async function fetchCustomExercises(user, options = {}) {
  if (!user) return [];
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_custom_exercises', user);

  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('user_custom_exercises')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map(row => ({
          id: row.client_id || row.id,
          dbId: row.id,
          name: row.name,
          muscle: row.muscle_group,
          environment: row.environment || 'gym',
          equipment: row.equipment || 'Custom',
          sets: row.sets || '3',
          reps: row.reps || '8-12',
          tip: row.coaching_cue || '',
          isUserCustom: true,
        }));
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(mapped));
        }
        return mapped;
      }
    } catch (err) {
      console.warn('[IronRation DB] Fetch custom exercises fallback:', err);
    }
  }

  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      return Array.isArray(parsed) ? parsed : [];
    } catch {}
  }
  return [];
}

export async function saveCustomExercise(exercise, user, options = {}) {
  if (!exercise?.name || !user) return null;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_custom_exercises', user);

  const normalized = {
    id: exercise.id || `u_ex_${Date.now()}`,
    name: String(exercise.name).trim().slice(0, 120),
    muscle: String(exercise.muscle || 'Chest').trim().slice(0, 64),
    environment: exercise.environment === 'home' ? 'home' : 'gym',
    equipment: String(exercise.equipment || 'Custom').trim().slice(0, 64),
    sets: String(exercise.sets || '3').trim(),
    reps: String(exercise.reps || '8-12').trim(),
    tip: String(exercise.tip || '').trim(),
    isUserCustom: true,
  };

  if (typeof localStorage !== 'undefined') {
    let existing = [];
    try {
      existing = JSON.parse(localStorage.getItem(scopeKey) || '[]');
      if (!Array.isArray(existing)) existing = [];
    } catch { existing = []; }
    const filtered = existing.filter(
      item => !(item.name?.toLowerCase() === normalized.name.toLowerCase() && item.muscle === normalized.muscle)
    );
    localStorage.setItem(scopeKey, JSON.stringify([normalized, ...filtered]));
  }

  if (isGuestProfile(user)) return normalized;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return normalized;

      const { error } = await client.from('user_custom_exercises').upsert({
        user_id: sessionUser.id,
        client_id: normalized.id,
        name: normalized.name,
        muscle_group: normalized.muscle,
        environment: normalized.environment,
        equipment: normalized.equipment,
        sets: normalized.sets,
        reps: normalized.reps,
        coaching_cue: normalized.tip || null,
      }, { onConflict: 'user_id,name,muscle_group' });
      if (error) console.warn('[IronRation DB] Save custom exercise warning:', error.message);
    } catch (err) {
      console.warn('[IronRation DB] Save custom exercise exception:', err);
    }
  }
  return normalized;
}

export async function deleteCustomExercise(exerciseName, muscleGroup, user, options = {}) {
  if (!exerciseName || !user) return;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_custom_exercises', user);

  if (typeof localStorage !== 'undefined') {
    try {
      const existing = JSON.parse(localStorage.getItem(scopeKey) || '[]');
      if (Array.isArray(existing)) {
        const next = existing.filter(
          item => !(item.name === exerciseName && (!muscleGroup || item.muscle === muscleGroup))
        );
        localStorage.setItem(scopeKey, JSON.stringify(next));
      }
    } catch {}
  }

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;
      let query = client
        .from('user_custom_exercises')
        .delete()
        .eq('user_id', sessionUser.id)
        .eq('name', exerciseName);
      if (muscleGroup) query = query.eq('muscle_group', muscleGroup);
      await query;
    } catch (err) {
      console.warn('[IronRation DB] Delete custom exercise exception:', err);
    }
  }
}

/**
 * RationAI per-user persisted chat history (rationai_chat_messages table)
 */
export async function fetchRationAIChatMessages(user, options = {}) {
  if (!user || isGuestProfile(user)) return null;
  const client = options.client !== undefined ? options.client : supabase;
  if ((isOfflineMode && !options.client) || !client || !user?.id) return null;

  try {
    const { data, error } = await client
      .from('rationai_chat_messages')
      .select('client_msg_id, role, content, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(30);

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(row => ({
        id: row.client_msg_id,
        sender: row.role === 'assistant' ? 'assistant' : 'user',
        senderName: row.role === 'assistant' ? 'RationAI' : (user.name || 'User'),
        text: row.content,
        timestamp: row.created_at
          ? new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '',
      }));
    }
    if (!error && Array.isArray(data) && data.length === 0) {
      return [];
    }
  } catch (err) {
    console.warn('[IronRation DB] Fetch RationAI history warning:', err);
  }
  return null;
}

export async function syncRationAIChatMessages(messages, user, options = {}) {
  if (!Array.isArray(messages) || !user || isGuestProfile(user)) return;
  const client = options.client !== undefined ? options.client : supabase;
  if ((isOfflineMode && !options.client) || !client || !user?.id) return;

  try {
    const sessionUser = await getVerifiedSessionUser(client, user.id);
    if (!sessionUser) return;

    const persistable = messages
      .filter(m => m && m.id && m.id !== 'msg_0' && !m.isError && typeof m.text === 'string' && m.text.trim())
      .slice(-30);

    if (persistable.length === 0) return;

    const rows = persistable.map((m, idx) => ({
      user_id: sessionUser.id,
      client_msg_id: String(m.id).slice(0, 120),
      role: m.sender === 'assistant' ? 'assistant' : 'user',
      content: m.text.trim().slice(0, 4000),
      created_at: new Date(Date.now() + idx).toISOString(),
    }));

    const { error } = await client
      .from('rationai_chat_messages')
      .upsert(rows, { onConflict: 'user_id,client_msg_id', ignoreDuplicates: true });
    if (error) console.warn('[IronRation DB] Sync RationAI history warning:', error.message);
  } catch (err) {
    console.warn('[IronRation DB] Sync RationAI history exception:', err);
  }
}

export async function clearRationAIChatMessages(user, options = {}) {
  if (!user || isGuestProfile(user)) return;
  const client = options.client !== undefined ? options.client : supabase;
  if ((isOfflineMode && !options.client) || !client || !user?.id) return;

  try {
    const sessionUser = await getVerifiedSessionUser(client, user.id);
    if (!sessionUser) return;
    await client.from('rationai_chat_messages').delete().eq('user_id', sessionUser.id);
  } catch (err) {
    console.warn('[IronRation DB] Clear RationAI history exception:', err);
  }
}

/**
 * Browser event emitted whenever a user's custom workout schedule updates
 */
export const CUSTOM_WORKOUT_UPDATED_EVENT = 'ironration:custom-workout-updated';

/**
 * Derive today's workout label and exercise count from a 7-day custom schedule
 */
export function deriveTodayWorkoutFromSchedule(schedule, weekdayName) {
  if (!Array.isArray(schedule) || !weekdayName) return null;
  const todayEntry = schedule.find(
    (entry) => entry?.day?.toLowerCase() === weekdayName.toLowerCase()
  );
  if (!todayEntry) return null;
  const exerciseCount = Array.isArray(todayEntry.exercises) ? todayEntry.exercises.length : 0;
  const isRest = Boolean(todayEntry.isRest) || exerciseCount === 0;
  return {
    label: isRest
      ? 'Recovery Day'
      : (todayEntry.name || todayEntry.tabLabel || `${weekdayName} Split`),
    exerciseCount,
  };
}

/**
 * Read cached custom workout schedule strictly scoped to the active user
 */
export function readCachedCustomWorkout(user) {
  if (typeof window === 'undefined' || !user) return null;
  try {
    const scopeKey = getUserScopeKey('ironration_custom_workout', user);
    const raw =
      window.localStorage.getItem(scopeKey) ||
      (isGuestProfile(user) ? window.localStorage.getItem('ironration_custom_workout') : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function emitCustomWorkoutUpdated(schedule, user) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function' || !user) return;
  const scopeKey = getUserScopeKey('ironration_custom_workout', user);
  const CustomEventCtor = window.CustomEvent || globalThis.CustomEvent;
  if (typeof CustomEventCtor === 'function') {
    window.dispatchEvent(new CustomEventCtor(CUSTOM_WORKOUT_UPDATED_EVENT, {
      detail: {
        scopeKey,
        userId: user?.id || null,
        isGuest: isGuestProfile(user),
        schedule,
      },
    }));
  }
}

/**
 * Sync custom workout routine schedule for a user
 */
export async function syncCustomWorkout(customSchedule, user, options = {}) {
  if (!customSchedule) return;
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_custom_workout', user);
  const serialized = JSON.stringify(customSchedule);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, serialized);
    if (!user || isGuestProfile(user)) {
      localStorage.setItem('ironration_custom_workout', serialized);
    }
  }
  emitCustomWorkoutUpdated(customSchedule, user);

  if (isGuestProfile(user)) return;

  if ((!isOfflineMode || options.client) && client && user?.id) {
    try {
      const sessionUser = await getVerifiedSessionUser(client, user.id);
      if (!sessionUser) return;

      await client.from('user_preferences').upsert({
        user_id: sessionUser.id,
        preference_key: 'custom_workout_routine',
        preference_value: customSchedule,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,preference_key' });
    } catch (err) {
      console.warn('[IronRation DB] Supabase custom workout sync exception:', err);
    }
  }
}

/**
 * Fetch custom workout routine schedule for a user
 */
export async function fetchCustomWorkout(user, defaultSchedule = [], options = {}) {
  const client = options.client !== undefined ? options.client : supabase;
  const scopeKey = getUserScopeKey('ironration_custom_workout', user);

  if (!isGuestProfile(user) && (!isOfflineMode || options.client) && client && user?.id) {
    try {
      const { data, error } = await client
        .from('user_preferences')
        .select('preference_value')
        .eq('user_id', user.id)
        .eq('preference_key', 'custom_workout_routine')
        .maybeSingle();

      if (data?.preference_value && Array.isArray(data.preference_value) && !error) {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(scopeKey, JSON.stringify(data.preference_value));
        }
        emitCustomWorkoutUpdated(data.preference_value, user);
        return data.preference_value;
      }
    } catch {
      // Quiet fallback
    }
  }

  // Check user-scoped localStorage
  const scopedCached = typeof localStorage !== 'undefined' ? localStorage.getItem(scopeKey) : null;
  if (scopedCached) {
    try {
      const parsed = JSON.parse(scopedCached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
  }

  // Only guest/anonymous sessions fall back to unscoped legacy key
  if (!user || isGuestProfile(user)) {
    const genericCached = typeof localStorage !== 'undefined' ? localStorage.getItem('ironration_custom_workout') : null;
    if (genericCached) {
      try {
        const parsed = JSON.parse(genericCached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
  }

  const fresh = JSON.parse(JSON.stringify(defaultSchedule));
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(scopeKey, JSON.stringify(fresh));
    if (!user || isGuestProfile(user)) {
      localStorage.setItem('ironration_custom_workout', JSON.stringify(fresh));
    }
  }
  if (user) {
    emitCustomWorkoutUpdated(fresh, user);
  }
  return fresh;
}
