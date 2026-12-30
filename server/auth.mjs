import crypto from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const SESSION_COOKIE_NAME = 'tr_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
export const SESSION_REFRESH_THRESHOLD_MS = 4 * 24 * 60 * 60 * 1000; // refresh when <4 days remain

const EMAIL_FORMAT_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const NAME_ALLOWED_RE = /^[\p{L}\p{M}]+(?:\.?(?:[ '\-])[\p{L}\p{M}]+)*\.?$/u;

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function shouldUseSecureCookie(req) {
  if (process.env.NODE_ENV === 'production') return true;
  if (req?.secure) return true;
  const proto = req?.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return false;
}

export function getCookieSameSite() {
  const raw = String(process.env.COOKIE_SAMESITE || '').trim().toLowerCase();
  if (raw === 'none') return 'None';
  if (raw === 'strict') return 'Strict';
  if (raw === 'lax') return 'Lax';
  // Automatically use SameSite=None when a separate HTTPS frontend origin is configured in production
  const hasCrossOrigin =
    Boolean(process.env.CLIENT_ORIGIN) &&
    process.env.CLIENT_ORIGIN !== '*' &&
    !String(process.env.CLIENT_ORIGIN).includes('localhost');
  if (process.env.NODE_ENV === 'production' && hasCrossOrigin) {
    return 'None';
  }
  return 'Lax';
}

export function buildSessionCookie(token, maxAgeSeconds, secure) {
  const sameSite = getCookieSameSite();
  const mustBeSecure = secure || sameSite === 'None';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (mustBeSecure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(secure) {
  const sameSite = getCookieSameSite();
  const mustBeSecure = secure || sameSite === 'None';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (mustBeSecure) parts.push('Secure');
  return parts.join('; ');
}

export function validateFullName(raw) {
  const collapsed = String(raw ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ');
  if (!collapsed) {
    return { valid: false, error: 'Please enter your full name.' };
  }
  if (collapsed.length < 2) {
    return { valid: false, error: 'Full name must be at least 2 characters.' };
  }
  if (collapsed.length > 80) {
    return { valid: false, error: 'Full name must be 80 characters or fewer.' };
  }
  if (!NAME_ALLOWED_RE.test(collapsed)) {
    return {
      valid: false,
      error: 'Full name may contain letters, spaces, hyphens, apostrophes, and periods only.',
    };
  }
  return {
    valid: true,
    fullName: collapsed,
    normalizedName: collapsed.toLowerCase(),
  };
}

export function validateEmailAddress(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter your email address.' };
  }
  if (trimmed.length > 254) {
    return { valid: false, error: 'Email address is too long.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'Email address cannot contain spaces.' };
  }
  if (!EMAIL_FORMAT_RE.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  const [localPart, domain] = trimmed.split('@');
  if (!localPart || localPart.length > 64 || localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return { valid: false, error: 'Email username format is invalid.' };
  }
  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  if (labels.length < 2 || !tld || tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) {
    return { valid: false, error: 'Please enter an email address with a valid domain.' };
  }
  return {
    valid: true,
    email: trimmed,
    normalizedEmail: trimmed.toLowerCase(),
  };
}

export function validateInternationalPhone(rawPhone, countryCode) {
  const cleanedPhone = String(rawPhone ?? '').trim();
  const iso = String(countryCode ?? '').trim().toUpperCase();

  if (!cleanedPhone) {
    return { valid: false, error: 'Please enter your mobile number.' };
  }
  if (!/^[A-Z]{2}$/.test(iso)) {
    return { valid: false, error: 'Please select a valid country code.' };
  }
  if (!/^[+\d\s\-().]+$/.test(cleanedPhone)) {
    return { valid: false, error: 'Mobile number contains invalid characters.' };
  }

  const parsed = parsePhoneNumberFromString(cleanedPhone, iso);
  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      error: `Please enter a valid mobile number for ${iso}.`,
    };
  }

  return {
    valid: true,
    phoneE164: parsed.number,
    countryCode: parsed.country || iso,
    callingCode: `+${parsed.countryCallingCode}`,
  };
}

export function validateRegistrationInput(payload = {}) {
  const errors = {};
  const nameResult = validateFullName(payload.fullName);
  if (!nameResult.valid) errors.fullName = nameResult.error;

  const emailResult = validateEmailAddress(payload.email);
  if (!emailResult.valid) errors.email = emailResult.error;

  const phoneResult = validateInternationalPhone(payload.mobileNumber, payload.countryCode);
  if (!phoneResult.valid) errors.mobileNumber = phoneResult.error;

  if (payload.privacyAccepted !== true) {
    errors.privacyAccepted = 'Please accept the Privacy Policy to create your account.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      fullName: nameResult.fullName,
      normalizedName: nameResult.normalizedName,
      email: emailResult.email,
      normalizedEmail: emailResult.normalizedEmail,
      phoneE164: phoneResult.phoneE164,
      countryCode: phoneResult.countryCode,
      callingCode: phoneResult.callingCode,
    },
  };
}

export function getVerificationProviderStatus() {
  return {
    emailVerificationConfigured: Boolean(process.env.SMTP_HOST),
    phoneVerificationConfigured: Boolean(process.env.SMS_PROVIDER_API_KEY),
  };
}

export function serializePrivateUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phoneE164: row.phone_e164,
    countryCode: row.country_code,
    callingCode: row.calling_code,
    emailVerified: Boolean(row.email_verified),
    phoneVerified: Boolean(row.phone_verified),
    accountStatus: row.account_status,
    registeredAt: row.registered_at,
    lastLoginAt: row.last_login_at,
    verificationProviders: getVerificationProviderStatus(),
  };
}

export function createRateLimiter({ windowMs = 60_000, max = 20 } = {}) {
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) buckets.delete(key);
    }
  }, windowMs);
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = buckets.get(ip);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    next();
  };
}

export function createAuthHandlers(store) {
  const { repo } = store;

  async function resolveAuthenticatedSession(req) {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken || rawToken.length < 20) return null;

    const sessionId = hashSessionToken(rawToken);
    const row = await repo.findSessionWithUser(sessionId);
    if (!row) return null;

    const now = Date.now();
    if (row.session_revoked_at !== null || row.session_expires_at <= now || row.account_status !== 'active') {
      await repo.revokeSession(sessionId, now);
      return null;
    }

    let expiresAt = row.session_expires_at;
    let refreshed = false;
    if (expiresAt - now < SESSION_REFRESH_THRESHOLD_MS) {
      expiresAt = now + SESSION_TTL_MS;
      await repo.refreshSession(sessionId, now, expiresAt);
      refreshed = true;
    } else {
      await repo.touchSession(sessionId, now);
    }

    return {
      rawToken,
      sessionId,
      refreshed,
      createdAt: row.session_created_at,
      lastSeenAt: now,
      expiresAt,
      user: serializePrivateUser(row),
    };
  }

  async function register(req, res) {
    try {
      const validation = validateRegistrationInput(req.body);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Please correct the highlighted fields.',
          errors: validation.errors,
        });
        return;
      }

      const { fullName, normalizedName, email, normalizedEmail, phoneE164, countryCode, callingCode } =
        validation.value;

      const existingEmail = await repo.findUserByEmail(normalizedEmail);
      if (existingEmail) {
        res.status(409).json({
          error: 'An account with this email address already exists.',
          errors: { email: 'This email address is already registered.' },
        });
        return;
      }

      const existingPhone = await repo.findUserByPhone(phoneE164);
      if (existingPhone) {
        res.status(409).json({
          error: 'An account with this mobile number already exists.',
          errors: { mobileNumber: 'This mobile number is already registered.' },
        });
        return;
      }

      const now = Date.now();
      const userId = crypto.randomUUID();

      try {
        await repo.insertUser({
          id: userId,
          fullName,
          normalizedName,
          email,
          normalizedEmail,
          phoneE164,
          countryCode,
          callingCode,
          emailVerified: false, // honestly unverified until real email OTP provider verifies
          phoneVerified: false, // honestly unverified until real SMS OTP provider verifies
          accountStatus: 'active',
          privacyConsentAt: now,
          registeredAt: now,
          lastLoginAt: now,
        });
      } catch (err) {
        if (err?.code === 11000 || String(err?.message || '').includes('UNIQUE')) {
          res.status(409).json({
            error: 'An account with this email address or mobile number already exists.',
          });
          return;
        }
        throw err;
      }

      const rawToken = generateSessionToken();
      const sessionId = hashSessionToken(rawToken);
      const expiresAt = now + SESSION_TTL_MS;
      const userAgent = String(req.headers['user-agent'] || '').slice(0, 240);

      await repo.insertSession({
        id: sessionId,
        userId,
        createdAt: now,
        lastSeenAt: now,
        expiresAt,
        userAgent,
      });

      const secure = shouldUseSecureCookie(req);
      res.setHeader('Set-Cookie', buildSessionCookie(rawToken, SESSION_TTL_SECONDS, secure));

      const userRow = await repo.findUserById(userId);
      res.status(201).json({
        authenticated: true,
        user: serializePrivateUser(userRow),
        session: {
          createdAt: now,
          expiresAt,
          ttlDays: 7,
        },
      });
    } catch (err) {
      console.error('[auth:register]', err);
      res.status(500).json({ error: 'Could not complete registration. Please try again.' });
    }
  }

  async function getSession(req, res) {
    try {
      const resolved = await resolveAuthenticatedSession(req);
      if (!resolved) {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies[SESSION_COOKIE_NAME]) {
          res.setHeader('Set-Cookie', buildClearSessionCookie(shouldUseSecureCookie(req)));
        }
        res.status(401).json({ authenticated: false, error: 'Authentication required.' });
        return;
      }

      if (resolved.refreshed) {
        const remainingSec = Math.max(1, Math.floor((resolved.expiresAt - Date.now()) / 1000));
        res.setHeader(
          'Set-Cookie',
          buildSessionCookie(resolved.rawToken, remainingSec, shouldUseSecureCookie(req))
        );
      }

      res.json({
        authenticated: true,
        user: resolved.user,
        session: {
          createdAt: resolved.createdAt,
          lastSeenAt: resolved.lastSeenAt,
          expiresAt: resolved.expiresAt,
          ttlDays: 7,
        },
      });
    } catch (err) {
      console.error('[auth:session]', err);
      res.status(500).json({ error: 'Could not verify session.' });
    }
  }

  async function logout(req, res) {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const rawToken = cookies[SESSION_COOKIE_NAME];
      if (rawToken) {
        await repo.deleteSession(hashSessionToken(rawToken));
      }
      res.setHeader('Set-Cookie', buildClearSessionCookie(shouldUseSecureCookie(req)));
      res.json({ authenticated: false, message: 'Signed out successfully.' });
    } catch (err) {
      console.error('[auth:logout]', err);
      res.status(500).json({ error: 'Could not sign out.' });
    }
  }

  async function updateProfile(req, res) {
    try {
      const resolved = await resolveAuthenticatedSession(req);
      if (!resolved) {
        res.status(401).json({ authenticated: false, error: 'Authentication required.' });
        return;
      }

      const nameResult = validateFullName(req.body?.fullName);
      if (!nameResult.valid) {
        res.status(400).json({ error: nameResult.error, errors: { fullName: nameResult.error } });
        return;
      }

      await repo.updateUserName(resolved.user.id, nameResult.fullName, nameResult.normalizedName);
      const updatedRow = await repo.findUserById(resolved.user.id);
      res.json({
        user: serializePrivateUser(updatedRow),
      });
    } catch (err) {
      console.error('[auth:updateProfile]', err);
      res.status(500).json({ error: 'Could not update profile.' });
    }
  }

  async function deleteAccount(req, res) {
    try {
      const resolved = await resolveAuthenticatedSession(req);
      if (!resolved) {
        res.status(401).json({ authenticated: false, error: 'Authentication required.' });
        return;
      }

      await repo.deleteUserById(resolved.user.id);
      res.setHeader('Set-Cookie', buildClearSessionCookie(shouldUseSecureCookie(req)));
      res.json({ deleted: true, message: 'Your account and sessions have been permanently deleted.' });
    } catch (err) {
      console.error('[auth:deleteAccount]', err);
      res.status(500).json({ error: 'Could not delete account.' });
    }
  }

  return {
    register,
    getSession,
    logout,
    updateProfile,
    deleteAccount,
    resolveAuthenticatedSession,
  };
}
