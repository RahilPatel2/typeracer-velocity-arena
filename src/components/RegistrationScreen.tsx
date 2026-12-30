import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Gauge,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  COUNTRY_OPTIONS,
  getCountryByIso,
  validateEmailClient,
  validateFullNameClient,
  validatePhoneClient,
  validateRegistrationClient,
  type AuthSessionInfo,
  type AuthUser,
  type RegistrationErrors,
} from '../utils/authValidation';
import { apiUrl } from '../utils/api';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { PublicModesOverview } from './PublicModesOverview';

interface RegistrationScreenProps {
  onRegistered: (user: AuthUser, session: AuthSessionInfo) => void;
}

export const RegistrationScreen: React.FC<RegistrationScreenProps> = ({ onRegistered }) => {
  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const selectedCountry = useMemo(() => getCountryByIso(countryCode), [countryCode]);

  const clearFieldError = (field: keyof RegistrationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (serverError) setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const validationErrors = validateRegistrationClient({
      fullName,
      countryCode,
      mobileNumber,
      email,
      privacyAccepted,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fullName: fullName.trim(),
          countryCode,
          mobileNumber: mobileNumber.trim(),
          email: email.trim(),
          privacyAccepted,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          setErrors(data.errors as RegistrationErrors);
        }
        setServerError(data?.error || 'Could not complete registration. Please check your details.');
        return;
      }

      if (data?.user && data?.session) {
        onRegistered(data.user as AuthUser, data.session as AuthSessionInfo);
      } else {
        setServerError('Unexpected server response. Please try again.');
      }
    } catch {
      setServerError(
        'Unable to reach the server. Please make sure the backend server is running and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="carbon-bg min-h-[100dvh] flex flex-col">
      <header className="safe-top border-b border-white/[0.06] bg-[#08090c]/95 md:bg-[#08090c]/88 md:backdrop-blur-xl">
        <div className="mx-auto flex h-12 sm:h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg sm:rounded-xl bg-gradient-to-br from-[#00e5ff] to-[#0284c7] shadow-[0_0_16px_rgba(0,229,255,0.25)]">
              <Gauge className="h-4 w-4 sm:h-5 sm:w-5 text-[#08090c]" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-sm sm:text-base font-bold tracking-tight text-white">
                TYPE<span className="text-[#00e5ff]">RACER</span>
              </div>
              <div className="text-[9px] font-mono-telemetry uppercase tracking-[0.22em] text-zinc-500">
                Velocity Arena
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="min-h-[34px] rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#00e5ff]/40 hover:text-white"
          >
            Privacy Policy
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-12 space-y-8 sm:space-y-12 min-w-0">
        <div className="grid items-center gap-5 sm:gap-8 lg:grid-cols-12">
          {/* Brand Value Panel */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-3 sm:space-y-6 min-w-0"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00e5ff]/25 bg-[#00e5ff]/10 px-2.5 py-1 text-[10px] sm:text-[11px] font-mono-telemetry uppercase tracking-[0.14em] text-[#00e5ff]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00e5ff] animate-pulse" />
              Velocity Arena · 7-Day Session
            </div>

            <h1 className="font-display text-[26px] sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
              Type Faster. <br />
              <span className="bg-gradient-to-r from-[#00e5ff] via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                Own Every Lane.
              </span>
            </h1>

            <p className="max-w-xl text-xs sm:text-base leading-relaxed text-zinc-400">
              Register once to unlock TypeRacer: Velocity Arena — free online typing speed tests,
              plain-English DSA typing practice, single-word sprints, letter reflex drills, AI bot
              races, and private multiplayer rooms.
            </p>

            <div className="hidden sm:grid gap-3 sm:grid-cols-3">
              {[
                { label: '7-Day Session', desc: 'Secure HttpOnly cookie stays active across restarts.' },
                { label: 'Private by Default', desc: 'Email and mobile are never shared publicly.' },
                { label: 'All Modes Ready', desc: 'Paragraph, word, reflex, bots & private rooms.' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                >
                  <div className="font-display text-xs font-semibold text-white">{item.label}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{item.desc}</p>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Registration Card */}
          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 min-w-0"
          >
            <div className="panel relative overflow-hidden rounded-xl sm:rounded-3xl p-4 sm:p-8 shadow-2xl">
              <div className="pointer-events-none hidden sm:block absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#00e5ff]/10 blur-3xl" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
                      Driver Registration
                    </h2>
                    <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-400">
                      Complete your profile once to enter Velocity Arena.
                    </p>
                  </div>
                  <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#00e5ff]/25 bg-[#00e5ff]/10 text-[#00e5ff] shrink-0">
                    <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span>{serverError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="mt-4 sm:mt-6 space-y-3 sm:space-y-4">
                  {/* Full Name */}
                  <div>
                    <label
                      htmlFor="reg-full-name"
                      className="mb-1.5 block text-xs font-medium text-zinc-300"
                    >
                      Full Name <span className="text-[#00e5ff]">*</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        id="reg-full-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Rahil Patel"
                        value={fullName}
                        maxLength={80}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearFieldError('fullName');
                        }}
                        onBlur={() => {
                          const err = validateFullNameClient(fullName);
                          if (fullName && err) setErrors((p) => ({ ...p, fullName: err }));
                        }}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'err-full-name' : undefined}
                        className={`h-11 w-full rounded-xl border bg-[#0b0e14] pl-10 pr-3.5 text-[16px] sm:text-sm text-white placeholder-zinc-600 outline-none transition focus:border-[#00e5ff] ${
                          errors.fullName ? 'border-red-500/60' : 'border-white/10'
                        }`}
                      />
                    </div>
                    {errors.fullName && (
                      <p id="err-full-name" className="mt-1 text-[11px] text-red-400">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Country Code & Mobile Number */}
                  <div className="grid grid-cols-12 gap-2.5 sm:gap-3">
                    <div className="col-span-5 min-w-0">
                      <label
                        htmlFor="reg-country-code"
                        className="mb-1.5 block text-xs font-medium text-zinc-300"
                      >
                        Code <span className="text-[#00e5ff]">*</span>
                      </label>
                      <select
                        id="reg-country-code"
                        name="countryCode"
                        value={countryCode}
                        onChange={(e) => {
                          setCountryCode(e.target.value);
                          clearFieldError('mobileNumber');
                        }}
                        className="h-11 w-full rounded-xl border border-white/10 bg-[#0b0e14] px-2.5 text-[16px] sm:text-sm text-white outline-none transition focus:border-[#00e5ff]"
                      >
                        {COUNTRY_OPTIONS.map((c) => (
                          <option key={c.iso} value={c.iso} className="bg-[#0b0e14] text-white">
                            {c.flag} {c.callingCode} · {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-7 min-w-0">
                      <label
                        htmlFor="reg-mobile"
                        className="mb-1.5 block text-xs font-medium text-zinc-300"
                      >
                        Mobile Number <span className="text-[#00e5ff]">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                        <input
                          id="reg-mobile"
                          name="mobileNumber"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder={selectedCountry.example}
                          value={mobileNumber}
                          onChange={(e) => {
                            setMobileNumber(e.target.value);
                            clearFieldError('mobileNumber');
                          }}
                          onBlur={() => {
                            const err = validatePhoneClient(mobileNumber, countryCode);
                            if (mobileNumber && err) setErrors((p) => ({ ...p, mobileNumber: err }));
                          }}
                          aria-invalid={Boolean(errors.mobileNumber)}
                          aria-describedby={errors.mobileNumber ? 'err-mobile' : undefined}
                          className={`h-11 w-full rounded-xl border bg-[#0b0e14] pl-9 pr-3 text-[16px] sm:text-sm text-white placeholder-zinc-600 outline-none transition focus:border-[#00e5ff] ${
                            errors.mobileNumber ? 'border-red-500/60' : 'border-white/10'
                          }`}
                        />
                      </div>
                      {errors.mobileNumber && (
                        <p id="err-mobile" className="mt-1 text-[11px] text-red-400">
                          {errors.mobileNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="reg-email"
                      className="mb-1.5 block text-xs font-medium text-zinc-300"
                    >
                      Email Address <span className="text-[#00e5ff]">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        id="reg-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        enterKeyHint="go"
                        placeholder="you@example.com"
                        value={email}
                        maxLength={254}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError('email');
                        }}
                        onBlur={() => {
                          const err = validateEmailClient(email);
                          if (email && err) setErrors((p) => ({ ...p, email: err }));
                        }}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'err-email' : undefined}
                        className={`h-11 w-full rounded-xl border bg-[#0b0e14] pl-10 pr-3.5 text-[16px] sm:text-sm text-white placeholder-zinc-600 outline-none transition focus:border-[#00e5ff] ${
                          errors.email ? 'border-red-500/60' : 'border-white/10'
                        }`}
                      />
                    </div>
                    {errors.email && (
                      <p id="err-email" className="mt-1 text-[11px] text-red-400">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  {/* Privacy Consent */}
                  <div className="pt-1">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-zinc-400">
                      <input
                        type="checkbox"
                        checked={privacyAccepted}
                        onChange={(e) => {
                          setPrivacyAccepted(e.target.checked);
                          clearFieldError('privacyAccepted');
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#0b0e14] accent-[#00e5ff]"
                      />
                      <span>
                        I agree to the{' '}
                        <button
                          type="button"
                          onClick={() => setPrivacyOpen(true)}
                          className="font-medium text-[#00e5ff] underline-offset-2 hover:underline"
                        >
                          Privacy Policy
                        </button>{' '}
                        and consent to storing my registration details to maintain my 7-day session.
                      </span>
                    </label>
                    {errors.privacyAccepted && (
                      <p className="mt-1 text-[11px] text-red-400">{errors.privacyAccepted}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#00e5ff] px-5 text-sm font-semibold text-[#08090c] shadow-[0_0_20px_rgba(0,229,255,0.22)] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating your session...
                      </>
                    ) : (
                      <>
                        Register &amp; Enter Arena
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-zinc-500">
                    <Lock className="h-3 w-3 text-zinc-500" />
                    Email &amp; phone remain unverified until OTP providers are configured.
                  </p>
                </form>
              </div>
            </div>
          </motion.section>
        </div>

        <PublicModesOverview />
      </main>

      <footer className="safe-bottom border-t border-white/[0.05] py-4 text-center text-[10px] sm:text-[11px] font-mono-telemetry text-zinc-600">
        TYPERACER · VELOCITY ARENA · SECURE 7-DAY SESSION · PRIVATE DATA PROTECTED
      </footer>

      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};
