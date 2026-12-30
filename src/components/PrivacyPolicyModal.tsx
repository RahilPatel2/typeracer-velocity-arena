import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, X } from 'lucide-react';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-policy-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="panel relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00e5ff]/15 text-[#00e5ff]">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="privacy-policy-title" className="font-display text-lg font-bold text-white">
                    Privacy Policy
                  </h2>
                  <p className="text-xs font-mono-telemetry text-zinc-500">
                    TypeRacer: Velocity Arena
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close privacy policy"
                className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs sm:text-sm leading-relaxed text-zinc-300">
              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  1. Information We Collect
                </h3>
                <p className="mt-1 text-zinc-400">
                  When you register, we collect only your full name, email address, country code, and
                  international mobile number, along with your registration and last-login timestamps.
                  We do not collect passwords, payment details, or location tracking data.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  2. How Your Information Is Used
                </h3>
                <p className="mt-1 text-zinc-400">
                  Your full name is used to personalize your dashboard and identify you during typing
                  races. Your email address and mobile number are stored strictly for account
                  identification, duplicate prevention, and future verification workflows if OTP
                  providers are enabled.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  3. Persistent Sessions &amp; Cookies
                </h3>
                <p className="mt-1 text-zinc-400">
                  After registration, our server issues a secure HttpOnly session cookie (with SameSite
                  protection and Secure flag on HTTPS) valid for seven days so you can reopen the
                  website without registering again. Authentication tokens are hashed server-side and
                  are never stored in localStorage.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  4. Private Details Stay Private
                </h3>
                <p className="mt-1 text-zinc-400">
                  Your email address and mobile number are never exposed in public endpoints,
                  leaderboards, search engine previews, or Socket.IO multiplayer rooms. Only your
                  display name and vehicle styling are shared with other racers in a room you join.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  5. Local Typing Telemetry
                </h3>
                <p className="mt-1 text-zinc-400">
                  Your typing speed history, personal best WPM, sound preferences, garage settings,
                  and non-repeating DSA paragraph history are stored locally inside your browser
                  storage.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-semibold text-white">
                  6. Data Retention, Protection &amp; Deletion
                </h3>
                <p className="mt-1 text-zinc-400">
                  Your account details remain stored until you delete your account. Server sessions
                  expire automatically after seven days of inactivity or immediately upon logout.
                  Session tokens are hashed with SHA-256, database queries use parameterized SQLite
                  statements, and state-changing API endpoints enforce rate limits, security
                  headers, and same-origin CSRF checks. You can update your display name, sign out,
                  or permanently delete your account and all associated sessions at any time from
                  the profile menu in the top-right corner.
                </p>
              </section>
            </div>

            <div className="mt-6 flex justify-end border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#00e5ff] px-4 py-2 text-xs font-bold text-[#08090c] transition hover:bg-cyan-300"
              >
                Got it
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
