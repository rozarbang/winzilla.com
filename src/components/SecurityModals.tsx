import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type { AccountPublic } from '../types';

export function generateStrongPasswordValue(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const nums = '23456789';
  const spec = '@#$!%';
  const all = upper + lower + nums + spec;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(nums), pick(spec)];
  for (let i = 0; i < 6; i++) chars.push(pick(all));
  return chars.sort(() => Math.random() - 0.5).join('');
}

export function getStrongPasswordChecks(pw: string) {
  return {
    min8: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    digit: /[0-9]/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
    ok:
      pw.length >= 8 &&
      /[A-Z]/.test(pw) &&
      /[a-z]/.test(pw) &&
      /[0-9]/.test(pw) &&
      /[^A-Za-z0-9]/.test(pw),
  };
}

interface TopRightUserMenuProps {
  account: AccountPublic;
  onOpenProfileSettings: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
  extraItems?: React.ReactNode;
  variant?: 'dark' | 'teal' | 'client';
}

/**
 * Top-right corner dropdown matching reference menu:
 * Profile Settings / Change password / Logout + explicit top-right Logout button.
 */
export const TopRightUserMenu: React.FC<TopRightUserMenuProps> = ({
  account,
  onOpenProfileSettings,
  onOpenChangePassword,
  onLogout,
  extraItems,
  variant = 'dark',
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Profile Settings & Security Menu"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-bold transition-colors ${
          variant === 'teal'
            ? 'bg-black/25 hover:bg-black/35 text-white border border-white/15'
            : variant === 'client'
            ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
            : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
        }`}
      >
        {account.twoFactorEnabled ? (
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ) : (
          <UserCheck className="w-3.5 h-3.5 text-[#f5cc2e] shrink-0" />
        )}
        <span className="max-w-[130px] truncate">{account.username}</span>
        <ChevronDown className="w-4 h-4 text-[#e59b35] shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-60 rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 py-1.5 z-50">
          <div className="absolute -top-1.5 right-4 w-3 h-3 bg-white border-l border-t border-slate-200 rotate-45" />
          <div className="px-4 py-2 border-b border-slate-100">
            <div className="text-xs font-bold text-slate-900 truncate">{account.displayName}</div>
            <div className="text-[11px] text-slate-500">
              {account.isMultiLogin ? 'MULTI-LOGIN' : account.role} · {account.branchCode}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenProfileSettings();
            }}
            className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 flex items-center gap-2.5"
          >
            <UserCheck className="w-4 h-4 text-slate-600" />
            <span>Profile Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenChangePassword();
            }}
            className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 flex items-center gap-2.5"
          >
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>Change password</span>
          </button>

          {extraItems}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 border-t border-slate-100 mt-1"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
};

interface ChangePasswordModalProps {
  open: boolean;
  token: string;
  username: string;
  onClose: () => void;
  onSuccess: (msg: string, updatedAccount?: AccountPublic) => void;
}

/**
 * Change Password Modal matching the amber-header / cream-body theme:
 * Old Password | New Password + ? help + Generate | Confirm Password | Save
 */
export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  token,
  username,
  onClose,
  onSuccess,
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [generatedNotice, setGeneratedNotice] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowOldPw(false);
      setShowNewPw(false);
      setShowConfirmPw(false);
      setHelpOpen(false);
      setGeneratedNotice(false);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const checks = getStrongPasswordChecks(newPassword);

  const handleGenerate = () => {
    const gen = generateStrongPasswordValue();
    setNewPassword(gen);
    setConfirmPassword(gen);
    setError('');
    setGeneratedNotice(true);
    navigator.clipboard?.writeText(gen).catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!oldPassword) {
      setError('Please enter your old password.');
      return;
    }
    if (!checks.ok) {
      setError('Strong password required: min 8 chars with A-Z, a-z, 0-9 & @#$!%.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and Confirm password do not match.');
      return;
    }
    if (newPassword === oldPassword) {
      setError('New password must be different from your old password.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-my-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: oldPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to change password.');
      } else {
        onClose();
        onSuccess(
          `Password changed successfully for ${data.username || username}.`,
          data.account as AccountPublic | undefined
        );
      }
    } catch {
      setError('Network error while updating password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] max-h-[90vh] flex flex-col rounded-2xl bg-[#f5f0e8] text-slate-900 shadow-2xl overflow-hidden border border-black/10">
        {/* Amber Header Bar */}
        <div className="bg-[#f2ab3f] px-5 py-3.5 flex items-center justify-between text-[#1c160b] shrink-0">
          <h3 className="font-display font-bold text-base">Change Password</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Change Password"
            className="p-1 rounded-full hover:bg-black/10 text-[#1c160b]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
          <div>
            <label className="block font-bold text-slate-800 mb-1.5">Old Password</label>
            <div className="relative">
              <input
                type={showOldPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Enter old password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#e2dfda] border border-black/5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
              />
              <button
                type="button"
                onClick={() => setShowOldPw((v) => !v)}
                aria-label={showOldPw ? 'Hide old password' : 'Show old password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
              >
                {showOldPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="font-bold text-slate-800">New Password</label>
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                title="Strong password requirements"
                className="text-slate-700 hover:text-slate-950"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>

            {helpOpen && (
              <div className="mb-2 p-2.5 rounded-lg bg-amber-100/90 border border-amber-300 text-[11px] text-amber-950">
                Use 8+ characters with uppercase (A-Z), lowercase (a-z), digit (0-9), and symbol (@#$!%).
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <input
                  type={showNewPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setGeneratedNotice(false);
                  }}
                  placeholder="Enter new strong password"
                  className="w-full pl-3.5 pr-9 py-2.5 rounded-lg bg-[#e2dfda] border border-black/5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  title={showNewPw ? 'Hide password' : 'Show password'}
                  aria-label={showNewPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
                >
                  {showNewPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleGenerate}
                className="px-4 py-2.5 rounded-lg bg-[#f2ab3f] hover:bg-[#e59b2c] text-[#1c160b] font-bold text-xs shadow-sm shrink-0 transition-colors"
              >
                Generate
              </button>
            </div>

            {generatedNotice && (
              <div className="mt-1.5 text-[11px] font-semibold text-emerald-800">
                Strong password generated and copied to clipboard (filled into Confirm Password too).
              </div>
            )}

            {newPassword.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-semibold">
                <span className={`px-1.5 py-0.5 rounded ${checks.min8 ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>8+</span>
                <span className={`px-1.5 py-0.5 rounded ${checks.upper ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>A-Z</span>
                <span className={`px-1.5 py-0.5 rounded ${checks.lower ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>a-z</span>
                <span className={`px-1.5 py-0.5 rounded ${checks.digit ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>0-9</span>
                <span className={`px-1.5 py-0.5 rounded ${checks.special ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>@#$!%</span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1.5">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#e2dfda] border border-black/5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
              >
                {showConfirmPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && confirmPassword !== newPassword && (
              <div className="mt-1 text-[11px] font-semibold text-rose-700">Passwords do not match.</div>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 py-2.5 rounded-lg bg-[#d59337] hover:bg-[#c38228] text-[#1c160b] font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ForcedPasswordChangeScreenProps {
  token: string;
  account: AccountPublic;
  onUnlocked: (updatedAccount: AccountPublic, msg: string) => void;
  onLogout: () => void;
}

/**
 * Mandatory blocking password-change gate shown before any dashboard or client exchange UI
 * whenever an account was newly created or had its password reset via the P button.
 */
export const ForcedPasswordChangeScreen: React.FC<ForcedPasswordChangeScreenProps> = ({
  token,
  account,
  onUnlocked,
  onLogout,
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [generatedNotice, setGeneratedNotice] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const checks = getStrongPasswordChecks(newPassword);

  const handleGenerate = () => {
    const gen = generateStrongPasswordValue();
    setNewPassword(gen);
    setConfirmPassword(gen);
    setError('');
    setGeneratedNotice(true);
    navigator.clipboard?.writeText(gen).catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!oldPassword) {
      setError('Please enter the old / temporary password.');
      return;
    }
    if (!checks.ok) {
      setError('Strong password required: min 8 chars with A-Z, a-z, 0-9 & @#$!%.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and Confirm password must match.');
      return;
    }
    if (newPassword === oldPassword) {
      setError('Please choose a new password different from the old password.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-my-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: oldPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save new password.');
      } else {
        const updatedAcc: AccountPublic = data.account || {
          ...account,
          mustChangePassword: false,
        };
        onUnlocked(updatedAcc, `New password saved for ${updatedAcc.username}. Account unlocked.`);
      }
    } catch {
      setError('Network error while saving password.');
    } finally {
      setBusy(false);
    }
  };

  const portalLabel =
    account.role === 'CLIENT'
      ? 'Client Exchange'
      : account.role === 'DASHBOARD'
      ? account.isMultiLogin
        ? 'Dashboard Multi-Login'
        : 'Dashboard Desk'
      : account.role === 'SDM'
      ? 'SDM Admin'
      : `Master (${account.role})`;

  return (
    <div className="min-h-screen bg-[#0c1210] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-[440px] rounded-2xl bg-[#f5f0e8] text-slate-900 shadow-2xl overflow-hidden border border-[#f5cc2e]/40">
        <div className="bg-[#f2ab3f] px-5 py-4 flex items-center justify-between text-[#1c160b]">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 shrink-0" />
            <div>
              <h2 className="font-display font-extrabold text-base leading-tight">
                Change Password Required
              </h2>
              <div className="text-[11px] font-semibold opacity-85">
                {account.username} · {portalLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/15 hover:bg-black/25 text-xs font-bold text-[#1c160b]"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-medium leading-relaxed">
            Security step: Save your own password using Old Password, New Password, and Confirm Password before entering the {portalLabel}.
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1.5">Old Password</label>
            <div className="relative">
              <input
                type={showOldPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Enter old / temporary password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#e2dfda] border border-black/10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
              />
              <button
                type="button"
                onClick={() => setShowOldPw((v) => !v)}
                aria-label={showOldPw ? 'Hide old password' : 'Show old password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
              >
                {showOldPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-800">New Password</label>
              <button
                type="button"
                onClick={handleGenerate}
                className="px-2.5 py-1 rounded bg-[#f2ab3f] hover:bg-[#e59b2c] text-[#1c160b] font-bold text-[11px]"
              >
                Generate Strong
              </button>
            </div>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setGeneratedNotice(false);
                }}
                placeholder="Enter new strong password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#e2dfda] border border-black/10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
              >
                {showNewPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>

            {generatedNotice && (
              <div className="mt-1.5 text-[11px] font-semibold text-emerald-800">
                Strong password generated and copied to clipboard.
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-semibold">
              <span className={`px-1.5 py-0.5 rounded ${checks.min8 ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>8+ chars</span>
              <span className={`px-1.5 py-0.5 rounded ${checks.upper ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>A-Z</span>
              <span className={`px-1.5 py-0.5 rounded ${checks.lower ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>a-z</span>
              <span className={`px-1.5 py-0.5 rounded ${checks.digit ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>0-9</span>
              <span className={`px-1.5 py-0.5 rounded ${checks.special ? 'bg-emerald-200 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>@#$!%</span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1.5">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#e2dfda] border border-black/10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2ab3f]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
              >
                {showConfirmPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && confirmPassword !== newPassword && (
              <div className="mt-1 text-[11px] font-semibold text-rose-700">Passwords do not match.</div>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-lg bg-[#d59337] hover:bg-[#c38228] text-[#1c160b] font-extrabold text-sm shadow-sm transition-colors disabled:opacity-60"
          >
            {busy ? 'Saving New Password...' : 'Save Password & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface ProfileSettingsModalProps {
  open: boolean;
  account: AccountPublic;
  token?: string;
  sessionExpiresAt?: number | null;
  supports2fa?: boolean;
  onClose: () => void;
  onOpenChangePassword: () => void;
  onOpenTwoFaModal?: () => void;
  onOpenSdmPolicyModal?: () => void;
  onAccountUpdated?: (updatedAccount: AccountPublic, msg?: string) => void;
}

/**
 * Profile Settings modal matching screenshot:
 * Top header "Profile Settings" + X close, pill tabs [ SECURITY | 2FA ], Password / 2FA controls, and sticky Close footer.
 */
export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  open,
  account,
  token = '',
  sessionExpiresAt,
  supports2fa = true,
  onClose,
  onOpenChangePassword,
  onOpenTwoFaModal,
  onOpenSdmPolicyModal,
  onAccountUpdated,
}) => {
  const [tab, setTab] = useState<'SECURITY' | '2FA'>('SECURITY');
  const [disablePanelOpen, setDisablePanelOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [disableError, setDisableError] = useState('');
  const [disableBusy, setDisableBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTab('SECURITY');
      setDisablePanelOpen(false);
      setDisablePassword('');
      setDisableCode('');
      setDisableError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSelfDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setDisableError('');
    setDisableBusy(true);
    try {
      const res = await fetch('/api/admin/2fa/disable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          callerPassword: disablePassword,
          totpCode: disableCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDisableError(data.error || 'Could not remove 2FA.');
      } else {
        setDisablePanelOpen(false);
        setDisablePassword('');
        setDisableCode('');
        onAccountUpdated?.(
          data.account as AccountPublic,
          `Google Authenticator (2FA) removed for ${account.username}.`
        );
      }
    } catch {
      setDisableError('Network error while disabling 2FA.');
    } finally {
      setDisableBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-[#f7f7f7] text-slate-900 shadow-2xl overflow-hidden border border-slate-200">
        {/* Dark Profile Settings Top Band */}
        <div className="bg-[#111214] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display font-bold text-xl tracking-tight">Profile Settings</h2>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {account.username} · {account.isMultiLogin ? 'MULTI-LOGIN' : account.role} · {account.branchName}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Profile Settings"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs overflow-y-auto flex-1">
          {/* Segmented Pill Toggle [ SECURITY | 2FA ] */}
          <div className="inline-flex rounded-full bg-[#0f2e64] p-0.5 shadow-inner">
            <button
              type="button"
              onClick={() => setTab('SECURITY')}
              className={`px-6 py-2 rounded-full font-extrabold text-[11px] tracking-wider uppercase transition-colors ${
                tab === 'SECURITY'
                  ? 'bg-[#e5a93c] text-[#14120a]'
                  : 'text-white hover:text-amber-200'
              }`}
            >
              SECURITY
            </button>
            {supports2fa && (
              <button
                type="button"
                onClick={() => setTab('2FA')}
                className={`px-7 py-2 rounded-full font-extrabold text-[11px] tracking-wider uppercase transition-colors ${
                  tab === '2FA'
                    ? 'bg-[#e5a93c] text-[#14120a]'
                    : 'text-white hover:text-amber-200'
                }`}
              >
                2FA
              </button>
            )}
          </div>

          {tab === 'SECURITY' ? (
            <div className="space-y-3">
              {/* Password Row matching screenshot */}
              <div className="rounded-lg bg-white border border-slate-200 px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Password</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Update your login password anytime (strong password required).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChangePassword();
                  }}
                  className="px-4 py-2 rounded-lg bg-[#f2ab3f] hover:bg-[#e59b2c] text-[#1c160b] font-bold text-xs shrink-0"
                >
                  Change Password
                </button>
              </div>

              {sessionExpiresAt && (
                <div className="rounded-lg bg-white border border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-semibold">
                    <Clock className="w-4 h-4 text-sky-600" />
                    Current Session Expires
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {new Date(sessionExpiresAt).toLocaleString()}
                  </span>
                </div>
              )}

              {account.role === 'SDM' && onOpenSdmPolicyModal && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-amber-950">SDM Security, 2FA Removal &amp; Recovery Key</div>
                    <div className="text-[11px] text-amber-800">
                      Remove lost 2FA from any Master or Dashboard, manage session expiry, and backup server data.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSdmPolicyModal();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 text-[#f5cc2e] font-bold text-xs shrink-0"
                  >
                    Manage
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-slate-900">Google Authenticator (2FA)</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        account.twoFactorEnabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {account.twoFactorEnabled ? 'ACTIVE' : 'NOT ENABLED'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {account.twoFactorEnabled
                      ? 'Your account is protected with Google Authenticator 6-digit OTP.'
                      : 'Scan a QR code with Google Authenticator app to protect logins with 6-digit OTP.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onOpenTwoFaModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTwoFaModal();
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      {account.twoFactorEnabled ? 'Reconfigure 2FA' : 'Enable 2FA'}
                    </button>
                  )}
                  {account.twoFactorEnabled && token && (
                    <button
                      type="button"
                      onClick={() => {
                        setDisablePanelOpen((v) => !v);
                        setDisableError('');
                      }}
                      className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                    >
                      Remove 2FA
                    </button>
                  )}
                </div>
              </div>

              {disablePanelOpen && account.twoFactorEnabled && (
                <form
                  onSubmit={handleSelfDisable2fa}
                  className="rounded-lg bg-rose-50 border border-rose-200 p-4 space-y-3"
                >
                  <div className="font-bold text-rose-900">
                    Confirm Removing Google Authenticator (2FA) from {account.username}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="Current login password"
                      className="px-3 py-2 rounded border border-rose-300 bg-white text-slate-900"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={disableCode}
                      onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit 2FA code"
                      className="px-3 py-2 rounded border border-rose-300 bg-white font-mono text-slate-900"
                    />
                  </div>
                  {disableError && (
                    <div className="text-[11px] font-bold text-rose-700">{disableError}</div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDisablePanelOpen(false)}
                      className="px-3 py-1.5 rounded bg-white border border-slate-300 text-slate-700 font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={disableBusy}
                      className="px-4 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      {disableBusy ? 'Removing...' : 'Confirm Remove 2FA'}
                    </button>
                  </div>
                </form>
              )}

              <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
                Note: If your authenticator phone is lost, Super Duper Master (SDM) can remove 2FA from your Master or Dashboard ID directly in the SDM Security Panel.
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Close Bar */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
