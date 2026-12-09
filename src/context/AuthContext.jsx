import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  supabase,
  isOfflineMode,
  syncProfile,
  fetchProfile,
  ensureProfileExists,
  getUserScopeKey,
  isProfileCalibrated,
  isGuestProfile,
  clearUserScopedStorageCache,
  clearLegacyUnscopedKeys,
} from '../lib/supabase';
import {
  RESEND_COOLDOWN_SECONDS,
  validateAuthEmail,
  isEmailRateLimitError,
  isEmailNotConfirmedError,
  formatAuthErrorMessage,
  getResendCooldownRemaining,
  parseOAuthCallbackState,
  stripOAuthParamsFromUrl,
  formatOAuthErrorMessage,
} from '../utils/authValidation';

export const OAUTH_PENDING_STORAGE_KEY = 'ironration_oauth_pending';

export const DEFAULT_GUEST_PROFILE = {
  name: 'Cadet Rex',
  email: 'rex.cadet@ironration.org',
  avatarUrl: null,
  mobile: '+91 98765 43210',
  location: 'Hostel Block B, Room 304',
  tier: 'Iron Shield: Bronze',
  xp: 680,
  nextTierXp: 1000,
  streakDays: 7,
  height: 178,
  weight: 72.5,
  goalWeight: 78.0,
  goal: 'bulk', // 'cut' | 'bulk'
  activityLevel: 'moderate',
  dietaryPreference: 'all',
  onboardingCompleted: true,
  isGuest: true,
};

export function createIncompleteUserProfile(email, fullName, id = null, avatarUrl = null) {
  const trimmedName = typeof fullName === 'string' && fullName.trim() ? fullName.trim() : null;
  const trimmedAvatar = typeof avatarUrl === 'string' && avatarUrl.trim() ? avatarUrl.trim() : null;
  return {
    ...(id ? { id } : {}),
    name: trimmedName,
    email: email ? email.trim().toLowerCase() : null,
    avatarUrl: trimmedAvatar,
    mobile: '',
    location: '',
    tier: null,
    xp: null,
    nextTierXp: 1000,
    streakDays: null,
    height: null,
    weight: null,
    goalWeight: null,
    goal: null,
    activityLevel: null,
    dietaryPreference: null,
    onboardingCompleted: false,
    isGuest: false,
  };
}

export const createFreshCadetProfile = createIncompleteUserProfile;

/**
 * Resolve initial user state from localStorage safely:
 * - Explicit logout ('ironration_logged_out' === 'true') always returns null.
 * - Guest mode ('isGuest: true') is local/offline by design and restored directly.
 * - Registered cached profiles are NEVER treated as authenticated in online mode
 *   until supabase.auth.getSession() verifies an active JWT session.
 */
export function resolveInitialAuthUser({ offlineMode = isOfflineMode, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}) {
  if (!storage) return DEFAULT_GUEST_PROFILE;
  if (storage.getItem('ironration_logged_out') === 'true') return null;

  const activeScope = storage.getItem('ironration_active_user_scope');
  if (activeScope) {
    const saved = storage.getItem(activeScope);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (parsed.isGuest === true || (!parsed.id && activeScope.endsWith('_guest'))) {
            return { ...DEFAULT_GUEST_PROFILE, ...parsed, isGuest: true };
          }
          return offlineMode ? parsed : null;
        }
      } catch {
        // Ignore malformed storage
      }
    }
  }

  const legacySaved = storage.getItem('ironration_user_profile') || storage.getItem('ironration_user');
  if (legacySaved) {
    try {
      const parsed = JSON.parse(legacySaved);
      if (parsed && typeof parsed === 'object') {
        if (parsed.isGuest === true || !parsed.id) {
          return { ...DEFAULT_GUEST_PROFILE, ...parsed, isGuest: true };
        }
        return offlineMode ? parsed : null;
      }
    } catch {
      // Ignore malformed storage
    }
  }

  // Default baseline for fresh guest cadet
  return DEFAULT_GUEST_PROFILE;
}

/**
 * Reconcile auth state when a Supabase session check finishes (initial mount or auth change).
 * Clears stale registered cache when session is missing/expired while preserving guest mode.
 */
export function clearStaleRegisteredScope(
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  previousUserId = null,
  { purgeScopedCache = false } = {}
) {
  if (!storage) return;
  const activeScope = storage.getItem('ironration_active_user_scope');
  const scopeUserId =
    activeScope && activeScope.startsWith('ironration_user_profile_') && !activeScope.endsWith('_guest')
      ? activeScope.slice('ironration_user_profile_'.length)
      : null;
  if (activeScope && !activeScope.endsWith('_guest')) {
    storage.removeItem('ironration_active_user_scope');
  }
  clearLegacyUnscopedKeys(storage);
  const purgeTargetId = previousUserId || scopeUserId;
  if (purgeScopedCache && purgeTargetId) {
    clearUserScopedStorageCache(purgeTargetId, storage);
  }
}

const AuthContext = createContext({
  user: null,
  session: null,
  loading: true,
  isOfflineMode: true,
  oauthError: null,
  oauthRedirectReady: false,
  clearOAuthError: () => {},
  consumeOAuthRedirect: () => {},
  signInWithPassword: async () => {},
  signUpWithPassword: async () => {},
  signInWithGoogle: async () => {},
  resendConfirmationEmail: async () => {},
  continueAsGuest: () => {},
  signOut: async () => {},
  updateProfile: async () => {},
});

function buildNormalizedAuthError(error, fallbackMessage) {
  const err = new Error(formatAuthErrorMessage(error, fallbackMessage));
  err.code = error?.code || null;
  err.status = error?.status ?? null;
  err.isRateLimit = isEmailRateLimitError(error);
  err.isEmailNotConfirmed = isEmailNotConfirmedError(error);
  return err;
}

function extractAuthMeta(authUser, fallbackEmail = null, fallbackName = null) {
  const meta = authUser?.user_metadata || {};
  return {
    email: authUser?.email || fallbackEmail || null,
    full_name: meta.full_name || meta.name || fallbackName || null,
    avatar_url: meta.avatar_url || meta.picture || null,
  };
}

/**
 * Create guarded authentication action handlers with email validation,
 * synchronous duplicate-request locking, 60-second resend cooldown, and 429 handling.
 */
export function createAuthActions({
  getClient = () => supabase,
  getOfflineMode = () => isOfflineMode,
  getNow = () => Date.now(),
  getOrigin = () => (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''),
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  sessionStorageObj = typeof sessionStorage !== 'undefined' ? sessionStorage : null,
  inFlightMap = { signin: false, signup: false, resend: false, oauth: false },
  lastResendAtMap = {},
  bumpTransitionSeq = () => 0,
  getPreviousUserId = () => null,
  setSession = () => {},
  setUser = () => {},
  setActiveUserId = () => {},
  setIsGuest = () => {},
  loadProfile = fetchProfile,
  saveProfile = syncProfile,
} = {}) {
  const signInWithPassword = async (email, password) => {
    if (inFlightMap.signin) {
      return { duplicateBlocked: true };
    }
    const validation = validateAuthEmail(email, { mode: 'signin' });
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    inFlightMap.signin = true;
    try {
      const prevUid = getPreviousUserId();
      const mySeq = bumpTransitionSeq();
      const offline = getOfflineMode();

      clearStaleRegisteredScope(storage, prevUid, { purgeScopedCache: !offline });
      const normalizedEmail = validation.normalizedEmail;

      // Clear previous user's in-memory state immediately before authenticating next user
      setActiveUserId(null);
      setIsGuest(false);
      setSession(null);
      setUser(null);

      const client = getClient();

      if (!offline && client) {
        const { data, error } = await client.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) {
          throw buildNormalizedAuthError(error, 'Invalid cadet credentials');
        }
        if (data?.user && data?.session) {
          setSession(data.session);
          const authMeta = extractAuthMeta(data.user, normalizedEmail);
          let profile = await loadProfile(data.user.id, authMeta, { client });
          if (!profile) {
            profile = await ensureProfileExists({
              id: data.user.id,
              email: authMeta.email,
              full_name: authMeta.full_name,
              avatar_url: authMeta.avatar_url,
            }, { client });
          }
          if (!profile) {
            profile = createIncompleteUserProfile(authMeta.email, authMeta.full_name, data.user.id, authMeta.avatar_url);
          }
          // Only commit if no newer auth transition superseded this login
          if (mySeq === bumpTransitionSeq('peek')) {
            storage?.removeItem('ironration_logged_out');
            setActiveUserId(data.user.id);
            setIsGuest(false);
            setUser(profile);
          }
        }
        return data;
      } else {
        storage?.removeItem('ironration_logged_out');
        const existingProfile = await loadProfile({ email: normalizedEmail }, null, { client });
        const userProfile = existingProfile || createIncompleteUserProfile(normalizedEmail);
        setIsGuest(false);
        setUser(userProfile);
        await saveProfile(userProfile, { client });
        return { user: userProfile };
      }
    } finally {
      inFlightMap.signin = false;
    }
  };

  const signUpWithPassword = async (email, password, fullName) => {
    if (inFlightMap.signup) {
      return { duplicateBlocked: true };
    }
    const validation = validateAuthEmail(email, { mode: 'signup' });
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    inFlightMap.signup = true;
    try {
      const prevUid = getPreviousUserId();
      const mySeq = bumpTransitionSeq();
      const offline = getOfflineMode();

      clearStaleRegisteredScope(storage, prevUid, { purgeScopedCache: !offline });
      const normalizedEmail = validation.normalizedEmail;
      const trimmedName = typeof fullName === 'string' && fullName.trim() ? fullName.trim() : null;

      const client = getClient();

      if (!offline && client) {
        const signUpPayload = {
          email: normalizedEmail,
          password,
          ...(trimmedName ? { options: { data: { full_name: trimmedName } } } : {}),
        };
        const { data, error } = await client.auth.signUp(signUpPayload);
        if (error) {
          if (isEmailRateLimitError(error)) {
            lastResendAtMap[normalizedEmail] = getNow();
          }
          throw buildNormalizedAuthError(error, 'Failed to create cadet account');
        }

        // Detect existing confirmed account when Supabase GoTrue obfuscates duplicate signup (identities === [])
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          const dupErr = new Error('An account with this email is already registered. Please sign in instead.');
          dupErr.code = 'user_already_exists';
          throw dupErr;
        }

        // If email confirmation is pending, no authenticated session exists yet.
        if (data?.user && !data?.session) {
          lastResendAtMap[normalizedEmail] = getNow();
          setSession(null);
          setActiveUserId(null);
          setIsGuest(false);
          setUser(null);
          return {
            ...data,
            needsEmailConfirmation: true,
            email: normalizedEmail,
            cooldownSeconds: RESEND_COOLDOWN_SECONDS,
          };
        }

        if (data?.user && data?.session) {
          setSession(data.session);
          const authMeta = extractAuthMeta(data.user, normalizedEmail, trimmedName);
          let profile = await loadProfile(data.user.id, authMeta, { client });
          if (!profile) {
            profile = await ensureProfileExists({
              id: data.user.id,
              email: authMeta.email,
              full_name: authMeta.full_name,
              avatar_url: authMeta.avatar_url,
            }, { client });
          }
          if (!profile) {
            profile = createIncompleteUserProfile(normalizedEmail, trimmedName, data.user.id, authMeta.avatar_url);
          }
          if (mySeq === bumpTransitionSeq('peek')) {
            storage?.removeItem('ironration_logged_out');
            setActiveUserId(data.user.id);
            setIsGuest(false);
            setUser(profile);
          }
        }
        return { ...data, needsEmailConfirmation: false };
      } else {
        storage?.removeItem('ironration_logged_out');
        const newProfile = createIncompleteUserProfile(normalizedEmail, trimmedName);
        setIsGuest(false);
        setUser(newProfile);
        await saveProfile(newProfile, { client });
        return { user: newProfile, needsEmailConfirmation: false };
      }
    } finally {
      inFlightMap.signup = false;
    }
  };

  const resendConfirmationEmail = async (email) => {
    if (inFlightMap.resend) {
      return { duplicateBlocked: true };
    }
    const validation = validateAuthEmail(email, { mode: 'resend' });
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const normalizedEmail = validation.normalizedEmail;
    const remaining = getResendCooldownRemaining(lastResendAtMap[normalizedEmail], getNow());
    if (remaining > 0) {
      const err = new Error(`Please wait ${remaining} seconds before requesting another confirmation email.`);
      err.code = 'resend_cooldown';
      err.retryAfterSeconds = remaining;
      throw err;
    }

    inFlightMap.resend = true;
    try {
      const client = getClient();
      const offline = getOfflineMode();
      if (offline || !client) {
        return {
          offline: true,
          sent: false,
          email: normalizedEmail,
          message: 'Offline mode active — email confirmation is not required locally.',
        };
      }

      const { error } = await client.auth.resend({
        type: 'signup',
        email: normalizedEmail,
      });
      if (error) {
        if (isEmailRateLimitError(error)) {
          lastResendAtMap[normalizedEmail] = getNow();
        }
        const normalizedErr = buildNormalizedAuthError(
          error,
          'Unable to resend confirmation email right now.'
        );
        if (normalizedErr.isRateLimit) {
          normalizedErr.retryAfterSeconds = RESEND_COOLDOWN_SECONDS;
        }
        throw normalizedErr;
      }

      lastResendAtMap[normalizedEmail] = getNow();
      return {
        sent: true,
        email: normalizedEmail,
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      };
    } finally {
      inFlightMap.resend = false;
    }
  };

  const signInWithGoogle = async () => {
    if (inFlightMap.oauth) {
      return { duplicateBlocked: true };
    }
    const client = getClient();
    const offline = getOfflineMode();
    if (offline || !client) {
      throw new Error('Google sign-in requires an active Supabase connection.');
    }

    inFlightMap.oauth = true;
    try {
      const prevUid = getPreviousUserId();
      bumpTransitionSeq();
      clearStaleRegisteredScope(storage, prevUid, { purgeScopedCache: true });
      const redirectTo = getOrigin();
      sessionStorageObj?.setItem(OAUTH_PENDING_STORAGE_KEY, '1');

      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
        },
      });
      if (error) {
        sessionStorageObj?.removeItem(OAUTH_PENDING_STORAGE_KEY);
        throw buildNormalizedAuthError(
          error,
          'Google sign-in could not be started. Please try again.'
        );
      }
      return data || {};
    } catch (err) {
      sessionStorageObj?.removeItem(OAUTH_PENDING_STORAGE_KEY);
      throw err;
    } finally {
      inFlightMap.oauth = false;
    }
  };

  return {
    signInWithPassword,
    signUpWithPassword,
    signInWithGoogle,
    resendConfirmationEmail,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => resolveInitialAuthUser({ offlineMode: isOfflineMode }));

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [oauthError, setOauthError] = useState(null);
  const [oauthRedirectReady, setOauthRedirectReady] = useState(false);
  const activeUserIdRef = useRef(user?.id || null);
  const loadingUserIdRef = useRef(null);
  const isGuestRef = useRef(Boolean(user?.isGuest));
  const oauthCallbackIntentRef = useRef(false);
  const isSwitchingToGuestRef = useRef(false);
  const authTransitionSeqRef = useRef(0);
  const inFlightAuthRef = useRef({ signin: false, signup: false, resend: false, oauth: false });
  const lastResendAtRef = useRef({});

  useEffect(() => {
    activeUserIdRef.current = user?.id || null;
    isGuestRef.current = Boolean(user?.isGuest);
  }, [user]);

  const bumpTransitionSeq = (mode = 'next') => {
    if (mode === 'peek') return authTransitionSeqRef.current;
    authTransitionSeqRef.current += 1;
    return authTransitionSeqRef.current;
  };

  // Initialize Supabase auth listener and OAuth redirect callback handler
  useEffect(() => {
    let subscription = null;
    let isMounted = true;

    async function loadSessionUser(activeSession, { force = false } = {}) {
      const authUser = activeSession?.user;
      if (!authUser?.id) return;
      if (!force && loadingUserIdRef.current === authUser.id) return;

      const mySeq = bumpTransitionSeq();
      const prevUid = activeUserIdRef.current;
      loadingUserIdRef.current = authUser.id;
      try {
        if (prevUid && prevUid !== authUser.id) {
          clearUserScopedStorageCache(prevUid);
          clearLegacyUnscopedKeys();
          if (isMounted) setUser(null);
        }

        const authMeta = extractAuthMeta(authUser);
        let profile = await fetchProfile(authUser.id, authMeta);

        // Abort if logout or another account switch occurred while profile was loading
        if (!isMounted || authTransitionSeqRef.current !== mySeq) {
          return;
        }

        if (!profile) {
          profile = await ensureProfileExists({
            id: authUser.id,
            email: authMeta.email,
            full_name: authMeta.full_name,
            avatar_url: authMeta.avatar_url,
          });
        }
        if (!isMounted || authTransitionSeqRef.current !== mySeq) {
          return;
        }
        if (!profile) {
          profile = createIncompleteUserProfile(authMeta.email, authMeta.full_name, authUser.id, authMeta.avatar_url);
        }

        localStorage.removeItem('ironration_logged_out');
        clearLegacyUnscopedKeys();
        activeUserIdRef.current = profile.id || authUser.id;
        isGuestRef.current = false;
        setUser(profile);

        const hasPendingOAuth =
          oauthCallbackIntentRef.current ||
          (typeof sessionStorage !== 'undefined' &&
            sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY) === '1');
        if (hasPendingOAuth) {
          oauthCallbackIntentRef.current = false;
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
          }
          stripOAuthParamsFromUrl();
          setOauthError(null);
          setOauthRedirectReady(true);
        }
      } finally {
        if (loadingUserIdRef.current === authUser.id) {
          loadingUserIdRef.current = null;
        }
      }
    }

    async function initAuth() {
      const callbackState =
        typeof window !== 'undefined'
          ? parseOAuthCallbackState(window.location.search, window.location.hash)
          : { hasError: false, hasOAuthCallbackParams: false };

      if (callbackState.hasError) {
        oauthCallbackIntentRef.current = false;
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
        }
        stripOAuthParamsFromUrl();
        if (isMounted) {
          setOauthError(callbackState.message);
        }
      } else if (
        callbackState.hasOAuthCallbackParams ||
        (typeof sessionStorage !== 'undefined' &&
          sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY) === '1')
      ) {
        oauthCallbackIntentRef.current = true;
      }

      if (!isOfflineMode && supabase) {
        try {
          const { data: { session: initialSession }, error: sessionError } = await supabase.auth.getSession();
          if (!isMounted) return;

          if (sessionError && oauthCallbackIntentRef.current) {
            oauthCallbackIntentRef.current = false;
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
            }
            stripOAuthParamsFromUrl();
            setOauthError(formatOAuthErrorMessage(sessionError.code, sessionError.message));
          }

          setSession(initialSession || null);

          if (initialSession?.user) {
            await loadSessionUser(initialSession);
          } else {
            if (!callbackState.hasOAuthCallbackParams) {
              oauthCallbackIntentRef.current = false;
              if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
              }
            }
            // Expired or missing session: clear stale registered cache without touching guest mode
            clearStaleRegisteredScope(localStorage, activeUserIdRef.current, { purgeScopedCache: true });
            if (!isGuestRef.current) {
              activeUserIdRef.current = null;
              setUser(null);
            }
          }

          const { data: { subscription: sub } } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
            if (!isMounted) return;
            setSession(currentSession || null);

            if (currentSession?.user) {
              if (event === 'TOKEN_REFRESHED' && activeUserIdRef.current === currentSession.user.id) {
                return;
              }
              if (
                event === 'SIGNED_IN' ||
                event === 'USER_UPDATED' ||
                event === 'INITIAL_SESSION' ||
                activeUserIdRef.current !== currentSession.user.id
              ) {
                await loadSessionUser(currentSession, { force: event === 'USER_UPDATED' });
              }
            } else if (event === 'SIGNED_OUT') {
              bumpTransitionSeq();
              loadingUserIdRef.current = null;
              oauthCallbackIntentRef.current = false;
              if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
              }
              const prevUid = activeUserIdRef.current;
              clearStaleRegisteredScope(localStorage, prevUid, { purgeScopedCache: true });
              if (isSwitchingToGuestRef.current) {
                isSwitchingToGuestRef.current = false;
                return;
              }
              localStorage.setItem('ironration_logged_out', 'true');
              activeUserIdRef.current = null;
              isGuestRef.current = false;
              setUser(null);
            } else if (!isGuestRef.current && !isSwitchingToGuestRef.current) {
              bumpTransitionSeq();
              loadingUserIdRef.current = null;
              const prevUid = activeUserIdRef.current;
              clearStaleRegisteredScope(localStorage, prevUid, { purgeScopedCache: true });
              activeUserIdRef.current = null;
              setUser(null);
            }
          });
          subscription = sub;
        } catch (err) {
          console.warn('[IronRation Auth] Supabase init fallback check:', err);
          if (oauthCallbackIntentRef.current && isMounted) {
            oauthCallbackIntentRef.current = false;
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY);
            }
            stripOAuthParamsFromUrl();
            setOauthError(formatOAuthErrorMessage(err?.code, err?.message));
          }
          if (!isGuestRef.current && isMounted) {
            clearStaleRegisteredScope(localStorage, activeUserIdRef.current, { purgeScopedCache: true });
            setSession(null);
            activeUserIdRef.current = null;
            setUser(null);
          }
        }
      }
      if (isMounted) setLoading(false);
    }

    initAuth();

    return () => {
      isMounted = false;
      if (subscription) subscription.unsubscribe();
    };
  }, []);

  // Update profile helper
  const updateProfile = async (newProfileData) => {
    localStorage.removeItem('ironration_logged_out');
    const baseUser = user || createIncompleteUserProfile(null, null);
    const merged = {
      ...baseUser,
      ...newProfileData,
    };
    const isGuest = isGuestProfile(merged);
    if (!isOfflineMode && !isGuest) {
      const liveSession = supabase ? (await supabase.auth.getSession())?.data?.session : null;
      if (!liveSession?.user?.id || (merged.id && merged.id !== liveSession.user.id)) {
        throw new Error('Your session has expired. Please sign in again to save profile changes.');
      }
    }
    const updated = {
      ...merged,
      onboardingCompleted: isGuest ? true : isProfileCalibrated(merged),
    };
    setUser(updated);
    await syncProfile(updated);
    return updated;
  };

  const {
    signInWithPassword,
    signUpWithPassword,
    signInWithGoogle,
    resendConfirmationEmail,
  } = createAuthActions({
    getClient: () => supabase,
    getOfflineMode: () => isOfflineMode,
    inFlightMap: inFlightAuthRef.current,
    lastResendAtMap: lastResendAtRef.current,
    bumpTransitionSeq,
    getPreviousUserId: () => activeUserIdRef.current,
    setSession,
    setUser,
    setActiveUserId: (id) => {
      activeUserIdRef.current = id;
    },
    setIsGuest: (val) => {
      isGuestRef.current = val;
    },
    loadProfile: (uidOrEmail, meta, opts) => fetchProfile(uidOrEmail, meta, opts),
    saveProfile: (profile, opts) => syncProfile(profile, opts),
  });

  const clearOAuthError = () => setOauthError(null);
  const consumeOAuthRedirect = () => setOauthRedirectReady(false);

  // Continue as guest / demo cadet (localStorage only, never uploads to Supabase DB)
  const continueAsGuest = async () => {
    bumpTransitionSeq();
    loadingUserIdRef.current = null;
    isSwitchingToGuestRef.current = true;
    const prevUid = activeUserIdRef.current;
    if (prevUid && !isOfflineMode) {
      clearUserScopedStorageCache(prevUid);
    }
    clearLegacyUnscopedKeys();

    if (!isOfflineMode && supabase && session?.user) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn('Supabase signOut during guest switch warning:', e);
      }
    }
    setTimeout(() => {
      isSwitchingToGuestRef.current = false;
    }, 500);

    localStorage.removeItem('ironration_logged_out');
    const guestScope = getUserScopeKey('ironration_user_profile', DEFAULT_GUEST_PROFILE);
    const cachedGuest = localStorage.getItem(guestScope);
    let profile = DEFAULT_GUEST_PROFILE;
    if (cachedGuest) {
      try {
        profile = { ...DEFAULT_GUEST_PROFILE, ...JSON.parse(cachedGuest), isGuest: true };
      } catch {
        profile = DEFAULT_GUEST_PROFILE;
      }
    }
    setSession(null);
    activeUserIdRef.current = null;
    isGuestRef.current = true;
    setUser(profile);
    syncProfile(profile);
  };

  // Sign Out
  const signOut = async () => {
    bumpTransitionSeq();
    loadingUserIdRef.current = null;
    const prevUid = activeUserIdRef.current;
    localStorage.setItem('ironration_logged_out', 'true');
    clearStaleRegisteredScope(localStorage, prevUid, { purgeScopedCache: !isOfflineMode });
    activeUserIdRef.current = null;
    isGuestRef.current = false;
    setSession(null);
    setUser(null);
    if (!isOfflineMode && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn('Supabase signOut error:', e);
      }
    }
  };

  const value = {
    user,
    setUser,
    session,
    loading,
    isOfflineMode,
    oauthError,
    oauthRedirectReady,
    clearOAuthError,
    consumeOAuthRedirect,
    signInWithPassword,
    signUpWithPassword,
    signInWithGoogle,
    resendConfirmationEmail,
    continueAsGuest,
    signOut,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
