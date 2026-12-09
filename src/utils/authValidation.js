/**
 * Email validation, typo detection, resend cooldown, and rate-limit helpers
 * for IronRation authentication workflows.
 */

export const RESEND_COOLDOWN_SECONDS = 60;

// Confirmed guest/demo placeholder addresses that must never send auth emails
const CONFIRMED_PLACEHOLDER_EMAILS = new Set([
  'rex.cadet@ironration.org',
]);

// IANA / RFC 2606 & RFC 6761 reserved or test-only domains and TLDs
const RESERVED_TEST_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'test.net',
  'localhost',
  'localhost.localdomain',
]);

const RESERVED_TEST_TLDS = new Set([
  'test',
  'invalid',
  'example',
  'localhost',
  'local',
]);

const DISPOSABLE_TEST_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'tempmail.com',
  'throwawaymail.com',
  'trashmail.com',
]);

// Common consumer webmail domain typos -> suggested correction (non-blocking warning)
const DOMAIN_TYPO_SUGGESTIONS = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yaoo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'protonmial.com': 'protonmail.com',
  'protomail.com': 'protonmail.com',
  'protonmail.con': 'protonmail.com',
  'live.con': 'live.com',
};

const LOCAL_PART_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_REGEX = /^[a-z]{2,63}$/i;

/**
 * Validate an email address syntactically and block reserved/confirmed placeholder test addresses.
 * Legitimate providers and custom domains (including non-placeholder ironration.org addresses) are allowed.
 */
export function validateAuthEmail(rawEmail, { mode = 'signup' } = {}) {
  const normalized = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!normalized) {
    return {
      valid: false,
      normalizedEmail: '',
      error: 'Please enter an email address.',
      warning: null,
      suggestedEmail: null,
    };
  }

  if (normalized.length > 254 || /\s/.test(normalized)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid email address without spaces.',
      warning: null,
      suggestedEmail: null,
    };
  }

  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0 || atIndex !== normalized.lastIndexOf('@')) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid email address (example: name@domain.com).',
      warning: null,
      suggestedEmail: null,
    };
  }

  const localPart = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);

  if (
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !LOCAL_PART_REGEX.test(localPart)
  ) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Email username contains invalid characters or dot placement.',
      warning: null,
      suggestedEmail: null,
    };
  }

  if (!domain || domain.length > 253 || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid email domain.',
      warning: null,
      suggestedEmail: null,
    };
  }

  const labels = domain.split('.');
  const tld = labels[labels.length - 1];

  // Block RFC reserved test domains & TLDs regardless of label count
  if (RESERVED_TEST_DOMAINS.has(domain) || RESERVED_TEST_TLDS.has(tld)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Reserved test/example email addresses are not supported. Please use a real inbox.',
      warning: null,
      suggestedEmail: null,
    };
  }

  if (labels.length < 2 || !labels.every((l) => DOMAIN_LABEL_REGEX.test(l)) || !TLD_REGEX.test(tld)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid domain name (for example, name@gmail.com).',
      warning: null,
      suggestedEmail: null,
    };
  }

  if (DISPOSABLE_TEST_DOMAINS.has(domain)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Disposable test email domains are blocked to protect email delivery. Please use a permanent inbox.',
      warning: null,
      suggestedEmail: null,
    };
  }

  if ((mode === 'signup' || mode === 'resend') && CONFIRMED_PLACEHOLDER_EMAILS.has(normalized)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'rex.cadet@ironration.org is the Guest Demo profile. Use "Continue as Guest" or sign up with a real email.',
      warning: null,
      suggestedEmail: null,
    };
  }

  const suggestedDomain = DOMAIN_TYPO_SUGGESTIONS[domain] || null;
  const suggestedEmail = suggestedDomain ? `${localPart}@${suggestedDomain}` : null;
  const warning = suggestedEmail
    ? `Possible domain typo detected. Did you mean ${suggestedEmail}?`
    : null;

  return {
    valid: true,
    normalizedEmail: normalized,
    error: null,
    warning,
    suggestedEmail,
  };
}

/**
 * Lightweight live typo check for UI input hints without blocking typing.
 */
export function getAuthEmailTypoWarning(rawEmail) {
  const normalized = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0 || atIndex !== normalized.lastIndexOf('@')) {
    return { warning: null, suggestedEmail: null };
  }
  const localPart = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  const suggestedDomain = DOMAIN_TYPO_SUGGESTIONS[domain];
  if (!suggestedDomain) {
    return { warning: null, suggestedEmail: null };
  }
  const suggestedEmail = `${localPart}@${suggestedDomain}`;
  return {
    warning: `Possible domain typo detected. Did you mean ${suggestedEmail}?`,
    suggestedEmail,
  };
}

export function isEmailRateLimitError(error) {
  if (!error) return false;
  if (Number(error.status) === 429) return true;
  const code = String(error.code || '').toLowerCase();
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'over_email_send_rate_limit' ||
    msg.includes('over_email_send_rate_limit') ||
    msg.includes('email rate limit exceeded') ||
    msg.includes('429')
  );
}

export function isEmailNotConfirmedError(error) {
  if (!error) return false;
  const code = String(error.code || '').toLowerCase();
  const msg = String(error.message || '').toLowerCase();
  return code === 'email_not_confirmed' || msg.includes('email not confirmed');
}

export function formatAuthErrorMessage(error, fallbackMessage = 'Authentication failed. Please try again.') {
  if (!error) return fallbackMessage;
  if (isEmailRateLimitError(error)) {
    return `Too many confirmation email requests right now (429 rate limit). Please wait ${RESEND_COOLDOWN_SECONDS} seconds and check your inbox or spam folder before retrying.`;
  }
  if (isEmailNotConfirmedError(error)) {
    return 'Your email address is not confirmed yet. Check your inbox or click "Resend Confirmation Email" below.';
  }
  const code = String(error.code || '').toLowerCase();
  const msg = String(error.message || '').toLowerCase();
  if (code === 'user_already_exists' || msg.includes('already registered') || msg.includes('already exists')) {
    return 'An account with this email is already registered. Please sign in or reset your password.';
  }
  return error.message || fallbackMessage;
}

/**
 * Compute remaining integer seconds in a resend cooldown window.
 */
export function getResendCooldownRemaining(
  lastSentAtMs,
  nowMs = Date.now(),
  cooldownSeconds = RESEND_COOLDOWN_SECONDS
) {
  if (!lastSentAtMs || !Number.isFinite(lastSentAtMs)) return 0;
  const elapsedMs = nowMs - lastSentAtMs;
  if (elapsedMs < 0) return cooldownSeconds;
  const remainingMs = cooldownSeconds * 1000 - elapsedMs;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

/**
 * Normalize OAuth provider callback errors (cancellation vs technical failure).
 */
export function formatOAuthErrorMessage(errorCode, errorDescription = '') {
  const code = String(errorCode || '').toLowerCase();
  const desc = String(errorDescription || '').trim();
  if (
    code === 'access_denied' ||
    /access_denied|user denied|cancel/i.test(desc)
  ) {
    return 'Google sign-in was cancelled. You can try again, sign in with email, or continue as guest.';
  }
  if (desc) {
    return `Google sign-in failed: ${desc}`;
  }
  return 'Google sign-in could not be completed. Please try again.';
}

/**
 * Inspect URL search and hash parameters from an OAuth redirect callback.
 */
export function parseOAuthCallbackState(search = '', hash = '') {
  const searchParams = new URLSearchParams(typeof search === 'string' ? search : '');
  const cleanHash = typeof hash === 'string' && hash.startsWith('#') ? hash.slice(1) : (typeof hash === 'string' ? hash : '');
  const hashParams = new URLSearchParams(cleanHash);

  const errorCode = searchParams.get('error') || hashParams.get('error') || '';
  const errorSubCode = searchParams.get('error_code') || hashParams.get('error_code') || '';
  const errorDescription = searchParams.get('error_description') || hashParams.get('error_description') || '';

  if (errorCode || errorSubCode || errorDescription) {
    const isCancelled =
      errorCode.toLowerCase() === 'access_denied' ||
      /access_denied|user denied|cancel/i.test(errorDescription);
    return {
      hasError: true,
      isCancelled,
      code: errorSubCode || errorCode || 'oauth_error',
      message: formatOAuthErrorMessage(errorCode || errorSubCode, errorDescription),
      hasOAuthCallbackParams: false,
    };
  }

  const hasOAuthCallbackParams = Boolean(
    searchParams.get('code') ||
    hashParams.get('access_token') ||
    hashParams.get('refresh_token')
  );

  return {
    hasError: false,
    isCancelled: false,
    code: null,
    message: null,
    hasOAuthCallbackParams,
  };
}

/**
 * Remove OAuth callback parameters from the browser address bar without reloading.
 */
export function stripOAuthParamsFromUrl(win = typeof window !== 'undefined' ? window : null) {
  if (!win?.location || !win?.history?.replaceState) return;
  try {
    const url = new URL(win.location.href);
    let changed = false;
    for (const param of ['error', 'error_code', 'error_description', 'code', 'state']) {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param);
        changed = true;
      }
    }
    const rawHash = url.hash && url.hash.startsWith('#') ? url.hash.slice(1) : '';
    if (rawHash && /(access_token|refresh_token|expires_in|token_type|error|error_code|error_description)=/.test(rawHash)) {
      url.hash = '';
      changed = true;
    }
    if (changed) {
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      win.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore invalid URL environments
  }
}
