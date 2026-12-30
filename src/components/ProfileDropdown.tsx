import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Clock,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  validateFullNameClient,
  type AuthSessionInfo,
  type AuthUser,
} from '../utils/authValidation';

interface ProfileDropdownProps {
  user: AuthUser;
  session: AuthSessionInfo | null;
  accentColor: string;
  onUpdateName: (fullName: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onOpenPrivacy: () => void;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({
  user,
  session,
  accentColor,
  onUpdateName,
  onLogout,
  onDeleteAccount,
  onOpenPrivacy,
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(user.fullName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftName(user.fullName);
  }, [user.fullName]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
        setConfirmDelete(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditing(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleSaveName = async () => {
    const err = validateFullNameClient(draftName);
    if (err) {
      setNameError(err);
      return;
    }
    setSaving(true);
    setNameError(null);
    const res = await onUpdateName(draftName.trim());
    setSaving(false);
    if (!res.ok) {
      setNameError(res.error || 'Could not update name.');
      return;
    }
    setEditing(false);
  };

  const expiresLabel = session?.expiresAt
    ? new Date(session.expiresAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '7 days';

  const verificationLabel =
    user.emailVerified && user.phoneVerified
      ? 'Verified'
      : user.emailVerified
      ? 'Email verified · Phone pending'
      : user.phoneVerified
      ? 'Phone verified · Email pending'
      : 'Unverified (OTP not configured)';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="group flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs transition hover:border-[#00e5ff]/40"
        title={user.fullName}
      >
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: accentColor }}
        />
        <span className="max-w-[104px] truncate font-medium text-zinc-100 sm:max-w-[155px]">
          {user.fullName}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="panel absolute right-0 mt-2 w-[min(19rem,calc(100vw-24px))] sm:w-80 rounded-2xl p-4 shadow-2xl z-50 border border-white/10 bg-[#0d1118]/98"
          >
            {/* Header & Name Edit */}
            <div className="border-b border-white/[0.07] pb-3">
              {editing ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      maxLength={80}
                      autoFocus
                      aria-label="Edit full name"
                      onChange={(e) => {
                        setDraftName(e.target.value);
                        setNameError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveName();
                        if (e.key === 'Escape') {
                          setDraftName(user.fullName);
                          setEditing(false);
                          setNameError(null);
                        }
                      }}
                      className="w-full rounded-lg border border-[#00e5ff]/40 bg-[#080b10] px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveName}
                      aria-label="Save name"
                      className="rounded-lg bg-[#00e5ff] p-1.5 text-[#08090c] hover:bg-cyan-300 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(user.fullName);
                        setEditing(false);
                        setNameError(null);
                      }}
                      aria-label="Cancel name edit"
                      className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {nameError && <p className="text-[11px] text-red-400">{nameError}</p>}
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-white">
                      {user.fullName}
                    </div>
                    <div className="mt-0.5 text-[10px] font-mono-telemetry uppercase tracking-wider text-emerald-400">
                      {user.accountStatus} · {verificationLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label="Edit display name"
                    className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:border-[#00e5ff]/40 hover:text-white shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Private Account Details (visible only to signed-in owner) */}
            <div className="space-y-2 py-3 text-xs text-zinc-300 border-b border-white/[0.07]">
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span className="truncate">{user.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span className="font-mono-telemetry">{user.phoneE164}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Session valid until {expiresLabel}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenPrivacy();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-zinc-300 transition hover:bg-white/[0.05] hover:text-white"
              >
                <Shield className="h-3.5 w-3.5 text-[#00e5ff]" />
                Privacy Policy
              </button>

              {confirmDelete ? (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 space-y-2">
                  <p className="text-[11px] text-red-200">
                    Permanently delete your account and end all sessions?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setOpen(false);
                        await onDeleteAccount();
                      }}
                      className="flex-1 rounded-md bg-red-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-400"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-white/[0.05]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-red-300 transition hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Account &amp; Data
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-left text-xs font-semibold text-zinc-100 transition hover:bg-white/[0.08]"
              >
                <LogOut className="h-3.5 w-3.5 text-amber-400" />
                Log Out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
