import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw, X } from 'lucide-react';
import type {
  AccountPublic,
  BetRecord,
  LedgerEntry,
  UserHistoryEntry,
  UserRole,
} from '../types';

export type ProfileModalTab =
  | 'basic_detail'
  | 'balance'
  | 'chip_summary'
  | 'bet_list'
  | 'account_statement'
  | 'login_history';

interface UserProfileModalProps {
  user: AccountPublic;
  initialTab: ProfileModalTab;
  caller: AccountPublic;
  token: string;
  allAccounts: AccountPublic[];
  bets: BetRecord[];
  ledger: LedgerEntry[];
  history: UserHistoryEntry[];
  onClose: () => void;
  onRefreshData: () => Promise<void>;
  onProfileSaved: (updated: AccountPublic) => void;
}

const TABS: { key: ProfileModalTab; label: string }[] = [
  { key: 'basic_detail', label: 'BASIC DETAIL' },
  { key: 'balance', label: 'BALANCE' },
  { key: 'chip_summary', label: 'CHIP SUMMARY' },
  { key: 'bet_list', label: 'BET LIST' },
  { key: 'account_statement', label: 'ACCOUNT STATEMENT' },
  { key: 'login_history', label: 'LOGIN HISTORY' },
];

const ROLE_DISPLAY: Record<UserRole, string> = {
  SDM: 'Admin (SDM)',
  SM: 'Super-Master',
  M: 'Master',
  BR: 'Branch',
  DASHBOARD: 'Dashboard Desk',
  CLIENT: 'Client',
};

function fmtNum(val: number): string {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtPlain(val: number): string {
  return Number(val || 0).toFixed(2);
}

function defaultDateRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function inDateRange(isoDate: string, fromStr: string, toStr: string): boolean {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return true;
  if (fromStr) {
    const start = new Date(`${fromStr}T00:00:00`).getTime();
    if (!Number.isNaN(start) && ts < start) return false;
  }
  if (toStr) {
    const end = new Date(`${toStr}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && ts > end) return false;
  }
  return true;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  initialTab,
  caller,
  token,
  allAccounts,
  bets,
  ledger,
  history,
  onClose,
  onRefreshData,
  onProfileSaved,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileModalTab>(initialTab);
  const defaults = useMemo(() => defaultDateRange(), []);

  // Basic Detail state
  const [displayName, setDisplayName] = useState(user.displayName || user.username);
  const [partnershipPct, setPartnershipPct] = useState<number>(user.partnershipPct ?? 0);
  const [vipLevel, setVipLevel] = useState(user.vipLevel || '');
  const [notes, setNotes] = useState(user.notes || user.branchCode || '');
  const [savingBasic, setSavingBasic] = useState(false);
  const [basicStatus, setBasicStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  // Bet List filters
  const [betSportFilter, setBetSportFilter] = useState<string>('ALL');
  const [betStatusFilter, setBetStatusFilter] = useState<'ALL' | 'OPEN' | 'SETTLED' | 'VOID'>('OPEN');
  const [betFromDate, setBetFromDate] = useState(defaults.from);
  const [betToDate, setBetToDate] = useState(defaults.to);
  const [refreshingBets, setRefreshingBets] = useState(false);

  // Account Statement filters
  const [stmtFromDate, setStmtFromDate] = useState(defaults.from);
  const [stmtToDate, setStmtToDate] = useState(defaults.to);
  const [stmtTypeFilter, setStmtTypeFilter] = useState<string>('ALL');

  // Login History filters
  const [loginFromDate, setLoginFromDate] = useState(defaults.from);
  const [loginToDate, setLoginToDate] = useState(defaults.to);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, user.id]);

  useEffect(() => {
    if (activeTab === 'account_statement') {
      void onRefreshData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user.id]);

  useEffect(() => {
    setDisplayName(user.displayName || user.username);
    setPartnershipPct(user.partnershipPct ?? 0);
    setVipLevel(user.vipLevel || '');
    setNotes(user.notes || user.branchCode || '');
    setBasicStatus(null);
  }, [user]);

  // Subtree IDs when viewing a Master/SM/BR (so Bet List shows their branch's client bets too)
  const subtreeUserIds = useMemo(() => {
    const ids = new Set<string>([user.id]);
    if (user.role === 'CLIENT') return ids;
    let added = true;
    while (added) {
      added = false;
      for (const acc of allAccounts) {
        if (acc.parentId && ids.has(acc.parentId) && !ids.has(acc.id)) {
          ids.add(acc.id);
          added = true;
        }
      }
    }
    return ids;
  }, [user.id, user.role, allAccounts]);

  const mySharePct = useMemo(() => {
    if (caller.role === 'SDM') {
      return user.role === 'CLIENT' ? 100 : Math.max(0, Math.round((100 - partnershipPct) * 100) / 100);
    }
    return caller.partnershipPct ?? 0;
  }, [caller.role, caller.partnershipPct, user.role, partnershipPct]);

  // Filtered Bet List
  const filteredBets = useMemo(() => {
    return bets.filter((b) => {
      if (!subtreeUserIds.has(b.userId)) return false;
      if (betSportFilter !== 'ALL' && b.sport !== betSportFilter) return false;
      if (betStatusFilter === 'OPEN' && b.status !== 'MATCHED') return false;
      if (
        betStatusFilter === 'SETTLED' &&
        b.status !== 'SETTLED_WON' &&
        b.status !== 'SETTLED_LOST'
      ) {
        return false;
      }
      if (betStatusFilter === 'VOID' && b.status !== 'VOID') return false;
      if (!inDateRange(b.placedAt, betFromDate, betToDate)) return false;
      return true;
    });
  }, [bets, subtreeUserIds, betSportFilter, betStatusFilter, betFromDate, betToDate]);

  // Account Statement entries & lifetime stats
  const userAllLedger = useMemo(
    () => ledger.filter((l) => l.accountId === user.id),
    [ledger, user.id]
  );

  const betStatusById = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of bets) {
      if (b.id) map.set(b.id, b.status);
    }
    return map;
  }, [bets]);

  const getLedgerBetId = (entryId: string): string => {
    const m = String(entryId || '').match(/-bet-(.+)$/);
    return m ? m[1] : '';
  };

  const isEscrowHoldRow = (l: LedgerEntry): boolean => {
    const t = String(l.type || '').toUpperCase();
    const cp = String(l.counterparty || '').toUpperCase();
    return t === 'BET_PLACED' || cp === 'EXCHANGE_ESCROW';
  };

  const lifetimeStats = useMemo(() => {
    const isRealCashOrSettlement = (l: LedgerEntry): boolean => {
      if (isEscrowHoldRow(l)) return false;
      const cp = String(l.counterparty || '').toUpperCase();
      const t = String(l.type || '').toUpperCase();
      const remark = String(l.remark || '');
      if (cp === 'EXCHANGE_CASHOUT' && t !== 'BET_SETTLED') return false;
      if (
        remark.startsWith('Unmatched Order ') ||
        remark.startsWith('Pending Exposure Cleared (VOID)') ||
        remark.startsWith('Hedge Bet (') ||
        remark.startsWith('Cashout Auto-Hedge (')
      ) {
        return false;
      }
      return true;
    };
    const realized = userAllLedger.filter(isRealCashOrSettlement);
    const totalCredit = realized.reduce((s, l) => s + (l.credit || 0), 0);
    const totalDebit = realized.reduce((s, l) => s + (l.debit || 0), 0);
    const totalProfit = user.role === 'CLIENT' ? user.myPL : user.uplinkPL;
    return { totalCredit, totalDebit, totalProfit };
  }, [userAllLedger, user.role, user.myPL, user.uplinkPL]);

  const filteredLedger = useMemo(() => {
    return userAllLedger.filter((l) => {
      if (stmtTypeFilter !== 'ALL' && l.type !== stmtTypeFilter) return false;
      if (!inDateRange(l.createdAt, stmtFromDate, stmtToDate)) return false;
      return true;
    });
  }, [userAllLedger, stmtTypeFilter, stmtFromDate, stmtToDate]);

  // Login History rows
  const filteredLogins = useMemo(() => {
    const userLogs = history.filter(
      (h) => (h.accountId === user.id || h.username === user.username) && h.action === 'LOGIN'
    );
    const sourceLogs =
      userLogs.length > 0
        ? userLogs
        : history.filter((h) => h.accountId === user.id || h.username === user.username);
    return sourceLogs.filter((h) => inDateRange(h.createdAt, loginFromDate, loginToDate));
  }, [history, user.id, user.username, loginFromDate, loginToDate]);

  async function handleSaveBasicDetail(e: React.FormEvent) {
    e.preventDefault();
    setSavingBasic(true);
    setBasicStatus(null);
    try {
      const res = await fetch(`/api/admin/accounts/${user.id}/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          displayName,
          vipLevel,
          notes,
          ...(caller.role === 'SDM' && user.role !== 'CLIENT' ? { partnershipPct } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBasicStatus({ ok: false, msg: data.error || 'Could not update profile.' });
      } else {
        setBasicStatus({ ok: true, msg: 'Profile updated successfully.' });
        if (data.account) onProfileSaved(data.account);
      }
    } catch {
      setBasicStatus({ ok: false, msg: 'Network error while saving profile.' });
    } finally {
      setSavingBasic(false);
    }
  }

  async function handleRefreshBets() {
    setRefreshingBets(true);
    try {
      await onRefreshData();
    } finally {
      setRefreshingBets(false);
    }
  }

  function handleExportLoginExcel() {
    const header = ['Date', 'Username', 'Action', 'IP'];
    const rows = filteredLogins.map((h) => [
      new Date(h.createdAt).toLocaleString('en-IN'),
      h.username,
      h.action,
      h.ip,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    downloadFile(`winzilla-login-history-${user.username}.csv`, csv, 'text/csv;charset=utf-8;');
  }

  function handleExportLoginPdf() {
    const rowsHtml = filteredLogins
      .map(
        (h) =>
          `<tr><td style="padding:8px;border:1px solid #ddd;">${new Date(h.createdAt).toLocaleString('en-IN')}</td><td style="padding:8px;border:1px solid #ddd;font-family:monospace;">${h.ip}</td><td style="padding:8px;border:1px solid #ddd;">${h.action}</td></tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Login History - ${user.username}</title></head><body style="font-family:Arial,sans-serif;padding:24px;"><h2>Winzilla Book — Login History (${user.username})</h2><p>Range: ${loginFromDate} to ${loginToDate}</p><table style="width:100%;border-collapse:collapse;margin-top:12px;"><thead><tr style="background:#0b0b0b;color:#fff;"><th style="padding:8px;text-align:left;">Date</th><th style="padding:8px;text-align:left;">IP</th><th style="padding:8px;text-align:left;">Event</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="3" style="padding:12px;text-align:center;">No login entries in range</td></tr>'}</tbody></table></body></html>`;
    downloadFile(`winzilla-login-history-${user.username}.html`, html, 'text/html;charset=utf-8;');
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-lg overflow-hidden bg-white shadow-2xl border border-slate-700 my-auto">
        {/* Top Dark Navigation Tab Bar */}
        <div className="bg-[#0b0b0b] px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0 rounded-full border border-[#2a4b82] bg-[#06080c] p-1 flex items-center gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-wide whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#4d82e3] text-white shadow'
                      : 'text-neutral-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close User Profile Inspector"
            className="p-1.5 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6 bg-white min-h-[340px] max-h-[80vh] overflow-y-auto">
          {/* TAB 1: BASIC DETAIL */}
          {activeTab === 'basic_detail' && (
            <form onSubmit={handleSaveBasicDetail} className="space-y-4">
              {caller.role !== 'SDM' && (
                <div className="px-3 py-2 rounded bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600">
                  Read-only view: Only Super Duper Master (SDM) can update account details.
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">Name</label>
                  <input
                    type="text"
                    readOnly={caller.role !== 'SDM'}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#4d82e3] read-only:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">UserId</label>
                  <input
                    type="text"
                    value={user.username}
                    readOnly
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">User Role</label>
                  <input
                    type="text"
                    value={ROLE_DISPLAY[user.role] || user.role}
                    readOnly
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-700 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Share{' '}
                    <span className="text-[#4d82e3] font-bold">
                      {partnershipPct} ({partnershipPct > 0 ? 'Sharing' : 'Non Sharing'})
                    </span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={partnershipPct}
                    disabled={caller.role !== 'SDM' || user.role === 'CLIENT'}
                    onChange={(e) => setPartnershipPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 font-mono disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">My Share</label>
                  <input
                    type="text"
                    value={String(mySharePct)}
                    readOnly
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">VIP Level</label>
                  <input
                    type="text"
                    readOnly={caller.role !== 'SDM'}
                    value={vipLevel}
                    onChange={(e) => setVipLevel(e.target.value)}
                    placeholder="e.g. Standard / Gold / Platinum"
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3] read-only:cursor-not-allowed"
                  />
                </div>
                {caller.role === 'SDM' && user.role === 'CLIENT' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Registered Mobile Number (Admin Only)
                    </label>
                    <input
                      type="text"
                      value={user.phone || 'Not recorded'}
                      readOnly
                      className="w-full px-3 py-2.5 rounded bg-sky-50 border border-sky-200 text-sky-900 font-mono font-semibold cursor-not-allowed"
                    />
                  </div>
                )}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">Notes</label>
                  <input
                    type="text"
                    readOnly={caller.role !== 'SDM'}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Account notes or branch tag"
                    className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3] read-only:cursor-not-allowed"
                  />
                </div>
              </div>

              {basicStatus && (
                <div
                  className={`px-3 py-2 rounded text-xs font-semibold border ${
                    basicStatus.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {basicStatus.msg}
                </div>
              )}

              {caller.role === 'SDM' && (
                <button
                  type="submit"
                  disabled={savingBasic}
                  className="w-full py-2.5 rounded bg-[#4d82e3] hover:bg-[#3b70d4] disabled:opacity-60 text-white font-bold text-xs tracking-wider uppercase transition-colors"
                >
                  {savingBasic ? 'SAVING...' : 'SAVE'}
                </button>
              )}
            </form>
          )}

          {/* TAB 2: BALANCE */}
          {activeTab === 'balance' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
              {[
                {
                  label: 'Available Bal',
                  value: fmtPlain(user.chips),
                  color: user.chips >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]',
                },
                {
                  label: 'Net Exposure',
                  value: fmtPlain(user.exposure),
                  color: 'text-[#ef4444]',
                },
                {
                  label: 'Downlevel Bal',
                  value: fmtPlain(user.downlevelBalance ?? 0),
                  color: (user.downlevelBalance ?? 0) >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]',
                },
                {
                  label: 'Upline P/L',
                  value: fmtPlain(user.role === 'CLIENT' ? user.myPL : user.uplinkPL),
                  color:
                    (user.role === 'CLIENT' ? user.myPL : user.uplinkPL) >= 0
                      ? 'text-[#22c55e]'
                      : 'text-[#ef4444]',
                },
                {
                  label: 'Bonus Redeemed',
                  value: fmtPlain(user.bonusRedeemed ?? 0),
                  color: 'text-[#ef4444]',
                },
                {
                  label: 'Aff Comm',
                  value: fmtPlain(user.affComm ?? 0),
                  color: (user.affComm ?? 0) > 0 ? 'text-[#22c55e]' : 'text-[#ef4444]',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-[#0b0b0b] rounded-md px-4 py-3.5 flex items-center justify-between shadow-sm border border-neutral-800"
                >
                  <span className="text-xs font-semibold text-white">{card.label}</span>
                  <span className={`text-sm font-mono font-bold tabular-nums ${card.color}`}>
                    {card.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: CHIP SUMMARY */}
          {activeTab === 'chip_summary' && (
            <div className="max-w-3xl rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm">
              {[
                { label: 'User:', value: user.username },
                { label: 'Current Balance:', value: fmtNum(user.chips) },
                { label: 'Down-Line Credit Remaining:', value: fmtNum(user.downlevelBalance ?? 0) },
                {
                  label: 'Client Total Wallet:',
                  value: fmtNum(user.clientDownlineChips ?? (user.role === 'CLIENT' ? user.chips : 0)),
                },
                {
                  label: 'Up-line PL:',
                  value: fmtNum(user.role === 'CLIENT' ? user.myPL : -user.uplinkPL),
                },
                {
                  label: 'Total Clients:',
                  value: String(user.clientCount ?? (user.role === 'CLIENT' ? 1 : 0)),
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                >
                  <span className="text-slate-700 font-medium">{row.label}</span>
                  <span className="font-mono font-bold text-slate-950 tabular-nums">{row.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: BET LIST */}
          {activeTab === 'bet_list' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    SELECT GAMES
                  </label>
                  <select
                    value={betSportFilter}
                    onChange={(e) => setBetSportFilter(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md bg-[#0b0b0b] text-white text-xs font-semibold border border-neutral-800"
                  >
                    <option value="ALL">All</option>
                    <option value="cricket">Cricket</option>
                    <option value="football">Football</option>
                    <option value="tennis">Tennis</option>
                    <option value="casino">Casino</option>
                    <option value="horserace">Horserace</option>
                    <option value="greyhound">Greyhound</option>
                    <option value="baseball">Baseball</option>
                    <option value="basketball">Basketball</option>
                    <option value="binary">Binary</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    FILTER BETS
                  </label>
                  <select
                    value={betStatusFilter}
                    onChange={(e) =>
                      setBetStatusFilter(e.target.value as 'ALL' | 'OPEN' | 'SETTLED' | 'VOID')
                    }
                    className="w-full px-3 py-2.5 rounded-md bg-[#0b0b0b] text-white text-xs font-semibold border border-neutral-800"
                  >
                    <option value="OPEN">Open</option>
                    <option value="SETTLED">Settled</option>
                    <option value="VOID">Void</option>
                    <option value="ALL">All</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    FROM
                  </label>
                  <input
                    type="date"
                    value={betFromDate}
                    onChange={(e) => setBetFromDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    TO
                  </label>
                  <input
                    type="date"
                    value={betToDate}
                    onChange={(e) => setBetToDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleRefreshBets}
                  disabled={refreshingBets}
                  className="px-6 py-2 rounded bg-[#4d82e3] hover:bg-[#3b70d4] text-white text-xs font-bold uppercase inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingBets ? 'animate-spin' : ''}`} />
                  REFRESH
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0b0b0b] text-white whitespace-nowrap">
                      <th className="px-3 py-3">User Name</th>
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Match</th>
                      <th className="px-3 py-3">Market</th>
                      <th className="px-3 py-3">Bet On</th>
                      <th className="px-3 py-3">Bet Type</th>
                      <th className="px-3 py-3 text-right">Odds</th>
                      <th className="px-3 py-3 text-right">Stake</th>
                      <th className="px-3 py-3 text-right">Returns</th>
                      <th className="px-3 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {filteredBets.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-slate-500">
                          There are no bets.
                        </td>
                      </tr>
                    ) : (
                      filteredBets.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-bold text-slate-900">{b.username}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                            {new Date(b.placedAt).toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{b.matchTitle}</td>
                          <td className="px-3 py-2.5 text-slate-700">{b.marketType}</td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">{b.runnerName}</td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                b.side === 'BACK'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {b.side}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">{b.odds.toFixed(2)}</td>
                          <td className="px-3 py-2.5 text-right font-mono">{fmtPlain(b.stake)}</td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono font-bold ${
                              b.status === 'MATCHED'
                                ? b.cashoutLocked
                                  ? Number(b.cashoutPnl ?? 0) >= 0
                                    ? 'text-amber-700'
                                    : 'text-rose-600'
                                  : 'text-slate-700'
                                : b.pnl >= 0
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {b.status === 'MATCHED'
                              ? b.cashoutLocked
                                ? `${Number(b.cashoutPnl ?? 0) >= 0 ? '+' : ''}${fmtPlain(Number(b.cashoutPnl ?? 0))}`
                                : fmtPlain(b.potentialProfit)
                              : fmtPlain(b.pnl)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {b.status === 'MATCHED' && b.cashoutLocked ? 'CASHOUT LOCKED' : b.status}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: ACCOUNT STATEMENT */}
          {activeTab === 'account_statement' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    FROM
                  </label>
                  <input
                    type="date"
                    value={stmtFromDate}
                    onChange={(e) => setStmtFromDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    TO
                  </label>
                  <input
                    type="date"
                    value={stmtToDate}
                    onChange={(e) => setStmtToDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    TRANSACTION TYPE
                  </label>
                  <select
                    value={stmtTypeFilter}
                    onChange={(e) => setStmtTypeFilter(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-md bg-[#0b0b0b] text-white text-xs font-semibold border border-neutral-800"
                  >
                    <option value="ALL">All</option>
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAW">Withdraw</option>
                    <option value="SETTLEMENT">Settlement</option>
                    <option value="BET_PLACED">Bet Placed (Escrow)</option>
                    <option value="BET_SETTLED">Bet Settled</option>
                    <option value="COMMISSION">Commission</option>
                    <option value="MINT">Mint</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setRefreshingBets(true);
                    await onRefreshData();
                    setRefreshingBets(false);
                  }}
                  className="px-4 py-2.5 rounded-md bg-[#0b0b0b] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingBets ? 'animate-spin' : ''}`} />
                  REFRESH
                </button>
              </div>

              {/* Live Wallet Breakdown (Available + Exposure = Total Wallet) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-600">Available Bal</span>
                  <span className="text-sm font-mono font-bold text-emerald-700 tabular-nums">{fmtNum(user.chips)}</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-600">Locked Exposure</span>
                  <span className="text-sm font-mono font-bold text-rose-600 tabular-nums">{fmtNum(user.exposure)}</span>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-600">Total Wallet (Bal + Exp)</span>
                  <span className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                    {fmtNum((Number(user.chips) || 0) + Math.max(0, Number(user.exposure) || 0))}
                  </span>
                </div>
              </div>

              {/* 3 Blue-Header Lifetime Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Lifetime credit', value: fmtNum(lifetimeStats.totalCredit) },
                  { label: 'Lifetime debit', value: fmtNum(lifetimeStats.totalDebit) },
                  { label: 'Lifetime profit', value: fmtNum(lifetimeStats.totalProfit) },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-lg overflow-hidden border border-slate-200 bg-white text-center shadow-sm"
                  >
                    <div className="bg-[#4d82e3] text-white text-xs font-bold py-2 px-3">
                      {c.label}
                    </div>
                    <div className="py-2.5 px-3 text-base font-mono font-bold text-slate-900 tabular-nums">
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0b0b0b] text-white whitespace-nowrap">
                      <th className="px-3 py-3">Date & Time</th>
                      <th className="px-3 py-3">Tx Type</th>
                      <th className="px-3 py-3">Event</th>
                      <th className="px-3 py-3">Market Type</th>
                      <th className="px-3 py-3 text-right">Credit</th>
                      <th className="px-3 py-3 text-right">Debit</th>
                      <th className="px-3 py-3 text-right">Balance</th>
                      <th className="px-3 py-3">Market ID</th>
                      <th className="px-3 py-3">Bet ID</th>
                      <th className="px-3 py-3">Transaction ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {filteredLedger.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-slate-500">
                          No statement transactions found in selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredLedger.map((l) => {
                        const betId = getLedgerBetId(l.id);
                        const escrow = isEscrowHoldRow(l);
                        const linkedStatus = betId ? betStatusById.get(betId) : undefined;
                        const escrowLabel = escrow
                          ? linkedStatus && linkedStatus !== 'MATCHED' && linkedStatus !== 'OPEN'
                            ? 'SETTLED · ESCROW'
                            : 'PENDING ESCROW'
                          : '';
                        return (
                          <tr key={l.id} className={`hover:bg-slate-50 ${escrow && linkedStatus && linkedStatus !== 'MATCHED' && linkedStatus !== 'OPEN' ? 'opacity-60' : ''}`}>
                            <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-slate-800">
                              {new Date(l.createdAt).toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                              <div>{l.type.replace('_', ' ')}</div>
                              {escrowLabel && (
                                <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  escrowLabel === 'PENDING ESCROW'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {escrowLabel}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-slate-700 max-w-[240px] truncate" title={l.remark}>
                              {l.remark || '-'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{l.counterparty || '-'}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-600">
                              {l.credit > 0 ? fmtPlain(l.credit) : '0'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-rose-500">
                              {l.debit > 0 ? fmtPlain(l.debit) : '0'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              {fmtPlain(l.balanceAfter)}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-500">-</td>
                            <td className="px-3 py-2.5 font-mono text-slate-500">{betId || '-'}</td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                              {l.id}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: LOGIN HISTORY */}
          {activeTab === 'login_history' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    FROM
                  </label>
                  <input
                    type="date"
                    value={loginFromDate}
                    onChange={(e) => setLoginFromDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    TO
                  </label>
                  <input
                    type="date"
                    value={loginToDate}
                    onChange={(e) => setLoginToDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#0b0b0b] text-white text-xs font-mono border border-neutral-800 [color-scheme:dark]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportLoginExcel}
                  className="px-4 py-2.5 rounded-md bg-[#0b0b0b] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  EXCEL
                </button>
                <button
                  type="button"
                  onClick={handleExportLoginPdf}
                  className="px-4 py-2.5 rounded-md bg-[#0b0b0b] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  PDF
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0b0b0b] text-white">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {filteredLogins.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-8 text-center text-slate-500">
                          No login history records found in selected date range.
                        </td>
                      </tr>
                    ) : (
                      filteredLogins.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {new Date(h.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-900">{h.ip}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
