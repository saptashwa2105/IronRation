import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Shield,
  Lock,
  Mail,
  User,
  CheckCircle2,
  Zap,
  Phone,
  MapPin,
  Activity,
  Droplets,
  Scale,
  Flame,
  LogOut,
  Save,
  Sparkles,
  UserCheck,
  Sun,
  Moon,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { ACTIVITY_LEVEL_OPTIONS, calculateBMI, getBMICategory } from '../utils/macroCalculator';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { toPositiveNumber, normalizeActivityLevel } from '../lib/supabase';
import {
  RESEND_COOLDOWN_SECONDS,
  validateAuthEmail,
  getAuthEmailTypoWarning,
  isEmailRateLimitError,
  isEmailNotConfirmedError,
  formatAuthErrorMessage,
  getResendCooldownRemaining,
} from '../utils/authValidation';

export default function AuthModal({ isOpen, onClose, user: propUser, setUser: propSetUser }) {
  const { dialogRef, handleBackdropClick } = useAccessibleDialog({ isOpen, onClose });
  const auth = useAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const activeUser = auth?.user !== undefined ? auth.user : propUser;
  const setGlobalUser = auth?.setUser || propSetUser;

  const [viewTab, setViewTab] = useState(activeUser ? 'profile' : 'switch'); // 'profile' | 'switch'
  const [authTab, setAuthTab] = useState('signup'); // 'signin' | 'signup'
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState('');
  const [resendLastSentAtMs, setResendLastSentAtMs] = useState(null);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const isAuthSubmittingRef = useRef(false);
  const closeTimerRef = useRef(null);

  const clearScheduledClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleAutoClose = (delayMs = 600) => {
    clearScheduledClose();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setSuccessToast('');
      onClose();
    }, delayMs);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    clearScheduledClose();
    return () => clearScheduledClose();
  }, [isOpen]);

  // Editable Profile Form State (preserve empty/null fields for uncalibrated users)
  const [formData, setFormData] = useState({
    name: activeUser?.name ?? '',
    email: activeUser?.email ?? '',
    mobile: activeUser?.mobile ?? '',
    location: activeUser?.location ?? '',
    age: activeUser?.age ?? '',
    height: activeUser?.height ?? '',
    weight: activeUser?.weight ?? '',
    goalWeight: activeUser?.goalWeight ?? '',
    goal: activeUser?.goal ?? '',
    activityLevel: activeUser?.activityLevel ?? 'moderate',
  });

  // Auth Form State (for signing in / signing up)
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Keep form data synchronized with activeUser
  useEffect(() => {
    if (activeUser) {
      setFormData({
        name: activeUser.name ?? '',
        email: activeUser.email ?? '',
        mobile: activeUser.mobile ?? '',
        location: activeUser.location ?? '',
        age: activeUser.age ?? '',
        height: activeUser.height ?? '',
        weight: activeUser.weight ?? '',
        goalWeight: activeUser.goalWeight ?? '',
        goal: activeUser.goal ?? '',
        activityLevel: activeUser.activityLevel ?? 'moderate',
      });
      setPendingConfirmationEmail('');
      setShowPassword(false);
      setViewTab(auth?.oauthError ? 'switch' : 'profile');
    } else {
      setViewTab('switch');
    }
  }, [activeUser, isOpen, auth?.oauthError]);

  // Surface OAuth callback cancellation/failure errors inside the modal
  useEffect(() => {
    if (auth?.oauthError) {
      setErrorMessage(auth.oauthError);
      setViewTab('switch');
    }
  }, [auth?.oauthError]);

  // Countdown timer for explicit confirmation resend cooldown (60 seconds)
  useEffect(() => {
    if (!resendLastSentAtMs) {
      setResendCooldownSeconds(0);
      return undefined;
    }
    const updateRemaining = () => {
      const remaining = getResendCooldownRemaining(resendLastSentAtMs, Date.now(), RESEND_COOLDOWN_SECONDS);
      setResendCooldownSeconds(remaining);
      return remaining;
    };
    if (updateRemaining() <= 0) return undefined;
    const timerId = setInterval(() => {
      if (updateRemaining() <= 0) {
        clearInterval(timerId);
      }
    }, 1000);
    return () => clearInterval(timerId);
  }, [resendLastSentAtMs]);

  const startResendCooldown = (seconds = RESEND_COOLDOWN_SECONDS) => {
    const safeSeconds = Math.max(0, Math.min(RESEND_COOLDOWN_SECONDS, Number(seconds) || RESEND_COOLDOWN_SECONDS));
    if (safeSeconds <= 0) return;
    setResendLastSentAtMs(Date.now() - (RESEND_COOLDOWN_SECONDS - safeSeconds) * 1000);
    setResendCooldownSeconds(safeSeconds);
  };

  const emailTypo = getAuthEmailTypoWarning(authEmail);

  const renderEmailTypoWarning = () => {
    if (!emailTypo.warning) return null;
    return (
      <div
        role="status"
        className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-2 text-[11px] text-on-surface"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
          <span>{emailTypo.warning}</span>
        </span>
        <button
          type="button"
          onClick={() => setAuthEmail(emailTypo.suggestedEmail)}
          className="shrink-0 font-bold text-primary hover:underline"
        >
          Use fix
        </button>
      </div>
    );
  };

  if (!isOpen || typeof document === 'undefined') return null;


  // Live Metric Indicators (null until provided)
  const currentHeight = toPositiveNumber(formData.height);
  const currentWeight = toPositiveNumber(formData.weight);
  const currentGoalWeight = toPositiveNumber(formData.goalWeight);
  const calculatedBMI = calculateBMI(currentWeight, currentHeight);
  const bmiCategory = getBMICategory(calculatedBMI);
  // Target Daily Hydration (approx 45-50 ml per kg for active hostel trainees)
  const waterTarget = currentWeight !== null ? (currentWeight * 0.048).toFixed(1) : null;

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveProtocol = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');

    const selectedGoal = formData.goal === 'cut' || formData.goal === 'bulk' ? formData.goal : null;

    setLoading(true);
    try {
      const rawAge = formData.age !== '' && formData.age !== null && formData.age !== undefined ? Number(formData.age) : null;
      const validAge = rawAge !== null && Number.isFinite(rawAge) && rawAge >= 13 && rawAge <= 100 ? Math.round(rawAge) : null;
      const updatedProfile = {
        ...(activeUser || {}),
        name: formData.name?.trim() || activeUser?.name || null,
        email: formData.email?.trim() || activeUser?.email || null,
        mobile: formData.mobile?.trim() || '',
        location: formData.location?.trim() || '',
        age: validAge,
        height: toPositiveNumber(formData.height),
        weight: toPositiveNumber(formData.weight),
        goalWeight: toPositiveNumber(formData.goalWeight),
        goal: selectedGoal,
        activityLevel: normalizeActivityLevel(formData.activityLevel) || 'moderate',
        tier: activeUser?.tier ?? null,
        xp: activeUser?.xp !== undefined ? activeUser.xp : null,
        nextTierXp: activeUser?.nextTierXp || 1000,
        streakDays: activeUser?.streakDays !== undefined ? activeUser.streakDays : null,
      };

      if (auth?.updateProfile) {
        await auth.updateProfile(updatedProfile);
      } else {
        if (setGlobalUser) setGlobalUser(updatedProfile);
        if (propSetUser) propSetUser(updatedProfile);
      }

      setSuccessToast('Protocol changes successfully saved!');
      scheduleAutoClose(700);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to persist changes');
    } finally {
      setLoading(false);
    }
  };


  const handleSignIn = async (e) => {
    e.preventDefault();
    if (isAuthSubmittingRef.current || loading || oauthLoading) return;

    const validation = validateAuthEmail(authEmail, { mode: 'signin' });
    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }

    isAuthSubmittingRef.current = true;
    setLoading(true);
    clearDisplayedErrors();
    setSuccessToast('');
    try {
      let result = null;
      if (auth?.signInWithPassword) {
        result = await auth.signInWithPassword(validation.normalizedEmail, authPassword);
      }
      if (result?.duplicateBlocked) return;
      setPendingConfirmationEmail('');
      setSuccessToast('Authentication successful! Iron Shield active.');
      scheduleAutoClose(700);
    } catch (err) {
      if (isEmailNotConfirmedError(err)) {
        setPendingConfirmationEmail(validation.normalizedEmail);
      }
      if (isEmailRateLimitError(err)) {
        startResendCooldown(err.retryAfterSeconds || RESEND_COOLDOWN_SECONDS);
      }
      setErrorMessage(formatAuthErrorMessage(err, 'Invalid cadet credentials'));
    } finally {
      isAuthSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    if (isAuthSubmittingRef.current || loading || oauthLoading) return;

    const validation = validateAuthEmail(authEmail, { mode: 'signup' });
    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }

    isAuthSubmittingRef.current = true;
    setLoading(true);
    clearDisplayedErrors();
    setSuccessToast('');
    try {
      let result = null;
      if (auth?.signUpWithPassword) {
        result = await auth.signUpWithPassword(validation.normalizedEmail, authPassword, authFullName);
      }
      if (result?.duplicateBlocked) return;
      if (result?.needsEmailConfirmation) {
        setPendingConfirmationEmail(result.email || validation.normalizedEmail);
        startResendCooldown(result.cooldownSeconds || RESEND_COOLDOWN_SECONDS);
        setSuccessToast('Account created! Check your email to confirm your address before signing in.');
        setAuthTab('signin');
      } else {
        setPendingConfirmationEmail('');
        setSuccessToast('Account created! Complete your profile calibration to unlock targets.');
        scheduleAutoClose(700);
      }
    } catch (err) {
      if (isEmailRateLimitError(err)) {
        startResendCooldown(err.retryAfterSeconds || RESEND_COOLDOWN_SECONDS);
      }
      setErrorMessage(formatAuthErrorMessage(err, 'Failed to create cadet account'));
    } finally {
      isAuthSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (
      isAuthSubmittingRef.current ||
      loading ||
      resendCooldownSeconds > 0 ||
      !pendingConfirmationEmail
    ) {
      return;
    }

    const validation = validateAuthEmail(pendingConfirmationEmail, { mode: 'resend' });
    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }

    isAuthSubmittingRef.current = true;
    setLoading(true);
    setErrorMessage('');
    setSuccessToast('');
    try {
      if (auth?.resendConfirmationEmail) {
        const result = await auth.resendConfirmationEmail(validation.normalizedEmail);
        if (result?.duplicateBlocked) return;
        startResendCooldown(result?.cooldownSeconds || RESEND_COOLDOWN_SECONDS);
        setSuccessToast(result?.message || 'Confirmation email sent! Check your inbox and spam folder.');
      }
    } catch (err) {
      if (err?.retryAfterSeconds > 0 || isEmailRateLimitError(err)) {
        startResendCooldown(err.retryAfterSeconds || RESEND_COOLDOWN_SECONDS);
      }
      setErrorMessage(formatAuthErrorMessage(err, 'Unable to resend confirmation email right now.'));
    } finally {
      isAuthSubmittingRef.current = false;
      setLoading(false);
    }
  };

  const clearDisplayedErrors = () => {
    setErrorMessage('');
    if (auth?.clearOAuthError) {
      auth.clearOAuthError();
    }
  };

  const handleGoogleSignIn = async () => {
    if (isAuthSubmittingRef.current || loading || oauthLoading) return;
    isAuthSubmittingRef.current = true;
    setOauthLoading(true);
    clearDisplayedErrors();
    setSuccessToast('');
    try {
      if (!auth?.signInWithGoogle) {
        throw new Error('Google sign-in is currently unavailable.');
      }
      const result = await auth.signInWithGoogle();
      if (result?.duplicateBlocked) return;
    } catch (err) {
      setErrorMessage(err?.message || 'Google sign-in could not be completed. Please try again.');
    } finally {
      isAuthSubmittingRef.current = false;
      setOauthLoading(false);
    }
  };

  const handleContinueAsGuest = async () => {
    clearDisplayedErrors();
    setPendingConfirmationEmail('');
    if (auth?.continueAsGuest) {
      await auth.continueAsGuest();
    }
    setSuccessToast('Proceeding as Cadet Rex (Guest Mode)');
    scheduleAutoClose(600);
  };

  const handleSignOut = async () => {
    setPendingConfirmationEmail('');
    try {
      if (auth?.signOut) {
        await auth.signOut();
      }
    } catch (err) {
      console.warn('Sign out error:', err);
    }
    if (setGlobalUser) setGlobalUser(null);
    if (propSetUser) propSetUser(null);
    setSuccessToast('Cadet identity signed out.');
    scheduleAutoClose(500);
  };


  // Compute clean 1-2 letter initials from Cadet callsign (pure UI formatting)
  const avatarInitials = (formData.name || 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('') || 'C';

  const bmiToneClass =
    calculatedBMI === null
      ? 'text-inverse-on-surface/70'
      : calculatedBMI < 18.5
        ? 'text-amber-200'
        : calculatedBMI < 25.0
          ? 'text-primary-container'
          : calculatedBMI < 30.0
            ? 'text-amber-300'
            : 'text-error-container';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="bg-surface border border-outline-variant/65 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden relative max-h-[92vh] flex flex-col animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >

        {/* ================= 1. CHARCOAL HEADER BANNER ================= */}
        <div className="bg-inverse-surface border-b border-outline/25 px-5 py-4 sm:px-6 sm:py-5 text-inverse-on-surface relative shrink-0">
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={theme === 'light'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              data-testid="modal-header-theme-toggle"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-black/45 border border-outline/30 text-primary-container font-label-caps-sm text-[10px] uppercase tracking-wider font-semibold transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                clearDisplayedErrors();
                onClose();
              }}
              className="text-inverse-on-surface/75 hover:text-primary-container bg-black/30 hover:bg-black/45 border border-outline/25 p-2 rounded-lg transition-all"
              aria-label="Close authentication modal"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="flex items-center gap-3.5 pr-28 sm:pr-32">
            <div className="p-2.5 bg-primary-container/15 rounded-xl border border-primary-container/35 text-primary-container shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-label-caps-sm text-[10px] uppercase tracking-widest text-primary-container mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse shrink-0" />
                <span className="truncate">{activeUser ? 'Cadet Dossier // Biometric Profile' : 'Identity & Sync Gateway'}</span>
              </div>
              <h3 id="auth-modal-title" className="font-hanken text-xl sm:text-2xl font-bold tracking-tight text-inverse-on-surface leading-tight">
                {activeUser ? 'Iron Shield Protocol' : 'Cadet Tactical Authentication'}
              </h3>
              <p className="font-body-sm text-xs text-inverse-on-surface/75 mt-0.5 truncate">
                {activeUser ? 'Manage cadet identity, training directive & body metrics' : 'Sign in, enlist, or continue as guest to sync telemetry'}
              </p>
            </div>
          </div>
        </div>

        {/* Notifications */}
        {successToast && (
          <div className="px-4 py-2.5 bg-primary text-on-primary text-xs font-semibold text-center flex items-center justify-center gap-2 animate-fade-in shrink-0 border-b border-primary-container/30">
            <CheckCircle2 className="w-4 h-4 text-primary-container shrink-0" />
            <span>{successToast}</span>
          </div>
        )}
        {errorMessage && (
          <div className="px-4 py-2.5 bg-error text-on-error text-xs font-semibold text-center flex items-center justify-center gap-2 animate-fade-in shrink-0">
            <span>{errorMessage}</span>
          </div>
        )}

        {/* ================= MODAL SCROLLABLE BODY ================= */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-surface">

          {/* Top Mode Selector Tabs if User is Logged In */}
          {activeUser && (
            <div className="flex p-1 bg-surface-container rounded-xl border border-surface-variant" role="tablist" aria-label="Account management tabs">
              <button
                type="button"
                role="tab"
                aria-selected={viewTab === 'profile'}
                onClick={() => setViewTab('profile')}
                className={`flex-1 py-2 px-2 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${viewTab === 'profile'
                  ? 'bg-inverse-surface text-primary-container shadow-sm'
                  : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Cadet Profile & Biometrics</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewTab === 'switch'}
                onClick={() => setViewTab('switch')}
                className={`flex-1 py-2 px-2 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${viewTab === 'switch'
                  ? 'bg-inverse-surface text-primary-container shadow-sm'
                  : 'text-secondary hover:text-on-surface'
                  }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Switch / Enlist Account</span>
              </button>
            </div>
          )}

          {activeUser && viewTab === 'profile' ? (
            <form id="cadet-profile-form" onSubmit={handleSaveProtocol} className="space-y-5">

              {/* ================= 2. CHARCOAL CADET IDENTITY & TELEMETRY DOSSIER ================= */}
              <div className="p-4 sm:p-5 surface-charcoal space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-black/30 border-2 border-primary-container/55 text-primary-container flex items-center justify-center font-hanken font-extrabold text-xl shadow-sm shrink-0 tracking-tight overflow-hidden">
                      {activeUser?.avatarUrl ? (
                        <img
                          src={activeUser.avatarUrl}
                          alt={formData.name || 'User avatar'}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        avatarInitials
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-hanken text-lg sm:text-xl font-bold text-inverse-on-surface truncate">
                          {formData.name || (activeUser?.isGuest ? 'Cadet Rex' : 'New Cadet')}
                        </h4>
                        <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-fixed font-label-caps-sm text-[9px] uppercase font-bold tracking-wider shrink-0">
                          {formData.goal === 'cut' ? 'Lean Cut' : formData.goal === 'bulk' ? 'Mass Bulk' : 'Goal Unset'}
                        </span>
                      </div>
                      <p className="font-body-sm text-xs text-inverse-on-surface/75 truncate mt-0.5">
                        {formData.email || 'No email set'}
                        {formData.location ? ` • ${formData.location}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Rank Tier Pill */}
                  <div className="shrink-0">
                    <span className="py-1.5 px-3 rounded-lg bg-black/30 border border-outline/35 text-primary-container font-label-caps-sm text-[10px] uppercase tracking-wider font-semibold inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-primary-container" />
                      {activeUser.tier || (activeUser.isGuest ? 'Iron Shield: Bronze' : 'Onboarding Pending')}
                    </span>
                  </div>
                </div>

                {/* Live 3-Stat Biometric Summary */}
                <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                  <div className="p-2.5 sm:p-3 rounded-xl bg-black/25 border border-outline/25">
                    <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-inverse-on-surface/70 flex items-center gap-1">
                      <Activity className="w-3 h-3 text-primary-container" />
                      <span>BMI</span>
                    </div>
                    <div className="font-hanken text-base sm:text-lg font-bold text-inverse-on-surface mt-0.5">
                      {calculatedBMI !== null ? calculatedBMI : '--'}
                    </div>
                    <div className={`font-body-sm text-[10px] truncate ${bmiToneClass}`}>
                      {bmiCategory.label}
                    </div>
                  </div>

                  <div className="p-2.5 sm:p-3 rounded-xl bg-black/25 border border-outline/25">
                    <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-inverse-on-surface/70 flex items-center gap-1">
                      <Scale className="w-3 h-3 text-primary-container" />
                      <span>Scale / Goal</span>
                    </div>
                    <div className="font-hanken text-base sm:text-lg font-bold text-inverse-on-surface mt-0.5">
                      {currentWeight !== null ? currentWeight.toFixed(1) : '--'}{' '}
                      <span className="text-xs font-normal text-inverse-on-surface/70">kg</span>
                    </div>
                    <div className="font-body-sm text-[10px] text-inverse-on-surface/75 truncate">
                      Target: {currentGoalWeight !== null ? `${currentGoalWeight.toFixed(1)} kg` : '--'}
                    </div>
                  </div>

                  <div className="p-2.5 sm:p-3 rounded-xl bg-black/25 border border-outline/25">
                    <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-inverse-on-surface/70 flex items-center gap-1">
                      <Droplets className="w-3 h-3 text-primary-container" />
                      <span>Hydration</span>
                    </div>
                    <div className="font-hanken text-base sm:text-lg font-bold text-primary-container mt-0.5">
                      {waterTarget !== null ? `${waterTarget} L` : '--'}
                    </div>
                    <div className="font-body-sm text-[10px] text-inverse-on-surface/75 truncate">
                      {waterTarget !== null ? 'Daily target' : 'Weight required'}
                    </div>
                  </div>
                </div>

                {/* XP Progress Bar */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex justify-between font-label-caps-sm text-[10px] font-semibold text-inverse-on-surface/75 tabular-nums">
                    <span className="flex items-center gap-1.5 text-primary-container uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5" />
                      Rank Progression
                    </span>
                    <span className="text-inverse-on-surface font-bold">
                      {activeUser.xp !== null && activeUser.xp !== undefined
                        ? `${activeUser.xp} / ${activeUser.nextTierXp || 1000} XP`
                        : 'Not initialized'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-black/35 rounded-full overflow-hidden border border-outline/25">
                    <div
                      className="h-full bg-primary-container rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (((activeUser.xp ?? 0)) / (activeUser.nextTierXp || 1000)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* ================= 3. PERSONAL DETAILS CARD ================= */}
              <div className="p-4 sm:p-5 surface-card space-y-3.5">
                <div className="flex items-center justify-between border-b border-surface-variant pb-2.5">
                  <div className="type-label text-on-surface flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-primary" />
                    <span>Personal Details & Account Identity</span>
                  </div>
                  <span className="type-label text-[9px]">Profile Sync Ready</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">

                  {/* Full Name */}
                  <div>
                    <label className="block type-label mb-1.5">
                      FULL CALLSIGN / NAME
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        id="profile-full-name"
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => handleInputChange('name', e.target.value)}
                        placeholder="Cadet Name"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                  </div>

                  {/* Email ID */}
                  <div>
                    <label className="block type-label mb-1.5">
                      CADET EMAIL ID
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        readOnly={!activeUser?.isGuest && Boolean(activeUser?.id)}
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        placeholder="cadet@ironration.org"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors read-only:opacity-75 read-only:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label className="block type-label mb-1.5">
                      MOBILE NUMBER
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="text"
                        value={formData.mobile}
                        onChange={(e) => handleInputChange('mobile', e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                  </div>

                  {/* Campus / Dorm Location */}
                  <div>
                    <label className="block type-label mb-1.5">
                      CAMPUS / HOSTEL LOCATION
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="text"
                        value={formData.location}
                        onChange={(e) => handleInputChange('location', e.target.value)}
                        placeholder="Hostel Block B, Room 304"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                  </div>

                </div>
              </div>

              {/* ================= 4. FITNESS DIRECTIVE & BIOMETRICS CARD ================= */}
              <div className="p-4 sm:p-5 surface-card space-y-3.5">
                <div className="flex items-center justify-between border-b border-surface-variant pb-2.5">
                  <div className="type-label text-on-surface flex items-center gap-1.5">
                    <Scale className="w-3.5 h-3.5 text-primary" />
                    <span>Physical Directives & Biometrics</span>
                  </div>
                  <span className="type-label text-[9px]">Auto-Recalculates Macros</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 tabular-nums">

                  {/* Age (Years) */}
                  <div>
                    <label className="block type-label mb-1.5">
                      AGE (YEARS)
                    </label>
                    <input
                      id="profile-age"
                      type="number"
                      min="13"
                      max="100"
                      value={formData.age}
                      onChange={(e) => handleInputChange('age', e.target.value)}
                      placeholder="20"
                      className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                    />
                  </div>

                  {/* Height (cm) */}
                  <div>
                    <label className="block type-label mb-1.5">
                      HEIGHT (CM)
                    </label>
                    <input
                      type="number"
                      min="100"
                      max="250"
                      value={formData.height}
                      onChange={(e) => handleInputChange('height', e.target.value)}
                      placeholder="175"
                      className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                    />
                  </div>

                  {/* Current Weight (kg) */}
                  <div>
                    <label className="block type-label mb-1.5">
                      CURRENT WEIGHT (KG)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="300"
                      value={formData.weight}
                      onChange={(e) => handleInputChange('weight', e.target.value)}
                      placeholder="70.0"
                      className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                    />
                  </div>

                  {/* Target Goal Weight (kg) */}
                  <div>
                    <label className="block type-label mb-1.5">
                      TARGET GOAL WEIGHT (KG)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="300"
                      value={formData.goalWeight}
                      onChange={(e) => handleInputChange('goalWeight', e.target.value)}
                      placeholder="75.0"
                      className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                    />
                  </div>

                  {/* Primary Directive Selector */}
                  <div>
                    <label className="block type-label mb-1.5">
                      PRIMARY DIRECTIVE
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        aria-pressed={formData.goal === 'cut'}
                        onClick={() => handleInputChange('goal', 'cut')}
                        className={`h-10 px-3 rounded-lg text-xs font-semibold border transition-all flex items-center justify-center gap-1.5 ${formData.goal === 'cut'
                          ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                          : 'bg-surface-container-low text-secondary border-surface-variant hover:border-outline'
                          }`}
                      >
                        <Flame className={`w-3.5 h-3.5 ${formData.goal === 'cut' ? 'text-primary-container' : 'text-outline'}`} />
                        <span>Lean Cut</span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={formData.goal === 'bulk'}
                        onClick={() => handleInputChange('goal', 'bulk')}
                        className={`h-10 px-3 rounded-lg text-xs font-semibold border transition-all flex items-center justify-center gap-1.5 ${formData.goal === 'bulk'
                          ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                          : 'bg-surface-container-low text-secondary border-surface-variant hover:border-outline'
                          }`}
                      >
                        <Zap className={`w-3.5 h-3.5 ${formData.goal === 'bulk' ? 'text-primary-container' : 'text-outline'}`} />
                        <span>Mass Bulk</span>
                      </button>
                    </div>
                  </div>

                </div>

                {/* Activity Level Selector */}
                <div className="pt-1">
                  <label htmlFor="profile-activity-level" className="block type-label mb-1.5">
                    TRAINING ACTIVITY LEVEL
                  </label>
                  <select
                    id="profile-activity-level"
                    value={formData.activityLevel || 'moderate'}
                    onChange={(e) => handleInputChange('activityLevel', e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                  >
                    {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ================= 4B. INTERFACE APPEARANCE / THEME MODE ================= */}
              <div className="p-4 sm:p-5 surface-card space-y-3">
                <div className="flex items-center justify-between border-b border-surface-variant pb-2.5">
                  <div className="type-label text-on-surface flex items-center gap-1.5">
                    {theme === 'dark' ? (
                      <Moon className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    )}
                    <span>Interface Appearance</span>
                  </div>
                  <span className="type-label text-[9px]">
                    Active: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="Interface theme mode">
                  <button
                    type="button"
                    data-testid="profile-theme-dark"
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${theme === 'dark'
                      ? 'bg-inverse-surface text-inverse-on-surface border-primary-container/60 ring-1 ring-primary-container shadow-sm'
                      : 'bg-surface-container-low text-on-surface border-surface-variant hover:border-outline'
                      }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${theme === 'dark'
                        ? 'bg-primary-container/15 border-primary-container/40 text-primary-container'
                        : 'bg-surface-container-lowest border-surface-variant text-secondary'
                        }`}
                    >
                      <Moon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-hanken text-xs font-bold uppercase tracking-wider">
                        Dark Mode
                      </div>
                      <div className={`text-[11px] truncate ${theme === 'dark' ? 'text-inverse-on-surface/75' : 'text-secondary'}`}>
                        Charcoal surfaces &amp; kinetic lime
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="profile-theme-light"
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${theme === 'light'
                      ? 'bg-inverse-surface text-inverse-on-surface border-primary-container/60 ring-1 ring-primary-container shadow-sm'
                      : 'bg-surface-container-low text-on-surface border-surface-variant hover:border-outline'
                      }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${theme === 'light'
                        ? 'bg-primary-container/15 border-primary-container/40 text-primary-container'
                        : 'bg-surface-container-lowest border-surface-variant text-secondary'
                        }`}
                    >
                      <Sun className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-hanken text-xs font-bold uppercase tracking-wider">
                        Light Mode
                      </div>
                      <div className={`text-[11px] truncate ${theme === 'light' ? 'text-inverse-on-surface/75' : 'text-secondary'}`}>
                        Warm ivory &amp; olive atelier
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* ================= 5. ACTION CONTROLS ================= */}
              <div className="pt-3 border-t border-surface-variant flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full sm:w-auto px-4 py-2.5 border border-error/30 text-error hover:bg-error-container/40 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none btn-kinetic-secondary py-2.5 px-4 text-xs"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 sm:flex-none btn-kinetic-accent py-2.5 px-5 text-xs flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>{loading ? 'Saving Changes...' : 'Save Protocol Changes'}</span>
                  </button>
                </div>
              </div>

            </form>
          ) : (
            /* ================= SIGN IN / SIGN UP / CONTINUE AS GUEST ================= */
            <div className="p-4 sm:p-5 surface-card space-y-5">

              {/* Navigation Tabs */}
              <div className="flex p-1 bg-surface-container rounded-xl border border-surface-variant" role="tablist" aria-label="Sign in or registration options">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signin'}
                  onClick={() => {
                    setAuthTab('signin');
                    clearDisplayedErrors();
                  }}
                  className={`flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all ${authTab === 'signin'
                    ? 'bg-inverse-surface text-primary-container shadow-sm'
                    : 'text-secondary hover:text-on-surface'
                    }`}
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'signup'}
                  onClick={() => {
                    setAuthTab('signup');
                    clearDisplayedErrors();
                  }}
                  className={`flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all ${authTab === 'signup'
                    ? 'bg-inverse-surface text-primary-container shadow-sm'
                    : 'text-secondary hover:text-on-surface'
                    }`}
                >
                  SIGN UP / ENLIST
                </button>
              </div>

              {/* Google OAuth Login */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading || oauthLoading}
                  data-testid="google-signin-btn"
                  className="w-full py-2.5 px-4 rounded-xl bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-surface-variant hover:border-outline shadow-sm text-xs font-semibold tracking-wide transition-all flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                  <span>{oauthLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-surface-variant" />
                  <span className="shrink-0 mx-3 font-label-caps-sm text-[10px] uppercase tracking-widest text-secondary">
                    OR WITH CADET EMAIL
                  </span>
                  <div className="flex-grow border-t border-surface-variant" />
                </div>
              </div>

              {/* Email Confirmation Pending Banner & Explicit Cooldown Resend */}
              {pendingConfirmationEmail && (
                <div
                  data-testid="email-confirmation-pending"
                  className="p-3.5 rounded-xl bg-surface-container border border-primary/35 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-bold text-on-surface">
                        Email Confirmation Required
                      </p>
                      <p className="text-[11px] text-secondary leading-relaxed">
                        Open the verification link sent to{' '}
                        <span className="font-semibold text-on-surface break-all">{pendingConfirmationEmail}</span>{' '}
                        (also check spam/junk) before signing in.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleResendConfirmation}
                      disabled={loading || oauthLoading || resendCooldownSeconds > 0}
                      data-testid="resend-confirmation-btn"
                      className="btn-kinetic-secondary py-1.5 px-3 text-[11px] inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>
                        {resendCooldownSeconds > 0
                          ? `Resend available in ${resendCooldownSeconds}s`
                          : 'Resend Confirmation Email'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConfirmationEmail('')}
                      className="text-[11px] font-semibold text-secondary hover:text-on-surface underline-offset-2 hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {authTab === 'signin' ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div>
                    <label className="block type-label mb-1.5">CADET EMAIL ADDRESS</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => {
                          setAuthEmail(e.target.value);
                          if (errorMessage) setErrorMessage('');
                        }}
                        placeholder="cadet@ironration.org"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                    {renderEmailTypoWarning()}
                  </div>

                  <div>
                    <label className="block type-label mb-1.5">PASSWORD / ACCESS KEY</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-10 pl-9 pr-10 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute right-2 top-1.5 p-1.5 rounded-md text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || oauthLoading}
                    className="w-full btn-kinetic-primary py-3 text-xs flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4 text-primary-container" />
                    <span>{loading ? 'Authenticating...' : 'Sign In to Iron Shield Command'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div>
                    <label className="block type-label mb-1.5">FULL CALLSIGN / NAME</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={authFullName}
                        onChange={(e) => setAuthFullName(e.target.value)}
                        placeholder="Your Callsign (e.g. Cadet Alex)"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block type-label mb-1.5">EMAIL ADDRESS</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => {
                          setAuthEmail(e.target.value);
                          if (errorMessage) setErrorMessage('');
                        }}
                        placeholder="alex@ironration.org"
                        className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                    </div>
                    {renderEmailTypoWarning()}
                  </div>

                  <div>
                    <label className="block type-label mb-1.5">PASSWORD</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-outline absolute left-3 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-10 pl-9 pr-10 bg-surface-container-low border border-surface-variant rounded-lg text-xs font-semibold text-on-surface focus:outline-none focus:border-on-surface focus:bg-surface-container-lowest transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute right-2 top-1.5 p-1.5 rounded-md text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || oauthLoading}
                    className="w-full btn-kinetic-primary py-3 text-xs flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4 text-primary-container" />
                    <span>{loading ? 'Enlisting...' : 'Enlist & Unlock Shield Protocol'}</span>
                  </button>
                </form>
              )}

              {/* Continue as Guest & Quick Theme Selector */}
              <div className="pt-3 border-t border-surface-variant space-y-3">
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  className="w-full btn-kinetic-accent py-2.5 px-4 text-xs flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Continue as Guest (Cadet Rex Demo)</span>
                </button>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="type-label text-secondary">Interface Theme</span>
                  <div className="inline-flex p-1 bg-surface-container rounded-lg border border-surface-variant" role="group" aria-label="Interface theme mode">
                    <button
                      type="button"
                      aria-pressed={theme === 'dark'}
                      onClick={() => setTheme('dark')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors ${theme === 'dark'
                        ? 'bg-inverse-surface text-primary-container'
                        : 'text-secondary hover:text-on-surface'
                        }`}
                    >
                      <Moon className="w-3 h-3" aria-hidden="true" />
                      <span>Dark</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={theme === 'light'}
                      onClick={() => setTheme('light')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors ${theme === 'light'
                        ? 'bg-inverse-surface text-primary-container'
                        : 'text-secondary hover:text-on-surface'
                        }`}
                    >
                      <Sun className="w-3 h-3" aria-hidden="true" />
                      <span>Light</span>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>,
    document.body
  );
}

