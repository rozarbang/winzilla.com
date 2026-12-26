import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Ban,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Gift,
  LayoutDashboard,
  Menu,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useDoubleFingerBack } from '../hooks/useDoubleFingerBack';
import type {
  AccountPublic,
  BonusConfig,
  DepositWithdrawRequest,
  PaymentAccountDetails,
  RefillBonusRecord,
} from '../types';
import { ChangePasswordModal, ProfileSettingsModal, TopRightUserMenu } from './SecurityModals';
import type { ProfileModalTab } from './UserProfileModal';
import { WinzillLogo } from './WinzillLogo';

export type DashSectionView =
  | 'dashboard'
  | 'global_search'
  | 'clients_add'
  | 'clients_list'
  | 'deposit_list'
  | 'deposit_history'
  | 'deposit_utr_form'
  | 'deposit_utr_pending'
  | 'deposit_utr_removed'
  | 'deposit_cash_settlement'
  | 'withdraw_list'
  | 'withdraw_history'
  | 'withdraw_manual'
  | 'withdraw_cash_settlement'
  | 'account_add'
  | 'account_list'
  | 'multi_login'
  | 'bonus_list';

interface DashboardDeskPortalProps {
  token: string;
  caller: AccountPublic;
  ownerMaster: AccountPublic;
  primaryDashboard?: AccountPublic;
  accounts: AccountPublic[];
  dwRequests: DepositWithdrawRequest[];
  bonusConfig?: BonusConfig;
  refillBonusRecords?: RefillBonusRecord[];
  sessionExpiresAt: number | null;
  loadingOverview: boolean;
  adminToast: string | null;
  onDismissToast: () => void;
  onShowToast: (msg: string) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onOpenTwoFaModal: () => void;
  onOpenSelfResetModal: () => void;
  onOpenProfileModal: (user: AccountPublic, tab: ProfileModalTab) => void;
  onOpenDwActionModal: (req: DepositWithdrawRequest, decision: 'APPROVE' | 'REJECT') => void;
  onOpenSlipPreview: (preview: { username: string; amount: number; reference: string; slipImage: string }) => void;
  onOpenResetPwTarget: (user: AccountPublic) => void;
  onOpenStatusTarget: (user: AccountPublic) => void;
  onOpenMultiLoginCreate: () => void;
  onDeleteMultiLogin: (user: AccountPublic) => void;
}

function generateStrongPassword(): string {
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

function getPasswordStrengthChecks(pw: string) {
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

function fmt2(val: number): string {
  return Number(val || 0).toFixed(2);
}

function fmtDateTime(iso: string | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const t = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  return `${dd}-${mm}-${yyyy} ${t}`;
}

function inDateRange(iso: string, startStr: string, endStr: string): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return true;
  if (startStr) {
    const start = new Date(`${startStr}T00:00:00`).getTime();
    if (!Number.isNaN(start) && ts < start) return false;
  }
  if (endStr) {
    const end = new Date(`${endStr}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && ts > end) return false;
  }
  return true;
}

function shortNumericId(rawId: string): string {
  const digits = rawId.replace(/\D/g, '');
  if (digits.length >= 8) return digits.slice(-8);
  return rawId.slice(-8).toUpperCase();
}

function getLocalDateKey(input?: string | Date): string {
  const d = input ? (input instanceof Date ? input : new Date(input)) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDayLabel(dayKey: string): string {
  if (!dayKey) return '-';
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

async function compressDashImageToDataUrl(file: File, maxDim = 700, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected scanner image.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file selected.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const DashboardDeskPortal: React.FC<DashboardDeskPortalProps> = ({
  token,
  caller,
  ownerMaster,
  primaryDashboard,
  accounts,
  dwRequests,
  bonusConfig,
  refillBonusRecords = [],
  sessionExpiresAt,
  loadingOverview,
  adminToast,
  onDismissToast,
  onShowToast,
  onRefresh,
  onLogout,
  onOpenTwoFaModal,
  onOpenSelfResetModal: _onOpenSelfResetModal,
  onOpenProfileModal,
  onOpenDwActionModal,
  onOpenSlipPreview,
  onOpenResetPwTarget,
  onOpenStatusTarget,
  onOpenMultiLoginCreate,
  onDeleteMultiLogin,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSection, setActiveSectionState] = useState<DashSectionView>('global_search');
  const [sectionHistory, setSectionHistory] = useState<DashSectionView[]>([]);
  const setActiveSection = (next: DashSectionView) => {
    setActiveSectionState((curr) => {
      if (curr !== next) {
        setSectionHistory((prev) => [...prev.slice(-15), curr]);
      }
      return next;
    });
  };
  const [clientsGroupOpen, setClientsGroupOpen] = useState(false);
  const [depositGroupOpen, setDepositGroupOpen] = useState(false);
  const [withdrawGroupOpen, setWithdrawGroupOpen] = useState(false);
  const [accountGroupOpen, setAccountGroupOpen] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const [dashSelectedDate, setDashSelectedDate] = useState<string>('');

  // Auto-rollover at local midnight (12:00 AM to 12:00 AM daily cycle)
  useEffect(() => {
    const timer = setInterval(() => {
      const currentKey = getLocalDateKey();
      setTodayKey((prev) => (prev !== currentKey ? currentKey : prev));
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const isMultiLoginStaff = Boolean(caller.isMultiLogin);
  const deskAccount = primaryDashboard || caller;
  const deskBalance = deskAccount.chips;
  const deskPaymentAccounts = useMemo(
    () => (Array.isArray(deskAccount.paymentAccounts) ? deskAccount.paymentAccounts : []),
    [deskAccount.paymentAccounts]
  );

  // --- DASHBOARD ACCOUNT ADD / EDIT / LIST STATE ---
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [accountForm, setAccountForm] = useState({
    accountHolder: '',
    accountNumber: '',
    ifscCode: '',
    bankName: '',
    upiId: '',
    scannerImage: '',
    minAmount: 100,
    maxAmount: 100000,
    isActive: true,
    note: '',
  });
  const [accountFormSubmitting, setAccountFormSubmitting] = useState(false);
  const [accountFormError, setAccountFormError] = useState('');
  const [accountActionBusyId, setAccountActionBusyId] = useState<string | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<PaymentAccountDetails | null>(null);
  const [qrPreviewAccount, setQrPreviewAccount] = useState<PaymentAccountDetails | null>(null);

  // Connected clients (Manual + Auto Signup) under connected ownerMaster
  const branchClients = useMemo(
    () => accounts.filter((a) => a.role === 'CLIENT'),
    [accounts]
  );

  // Multi-Login staff inside this primary Dashboard
  const multiLoginStaffList = useMemo(
    () =>
      accounts.filter(
        (a) => a.role === 'DASHBOARD' && a.isMultiLogin && a.multiLoginParentId === caller.id
      ),
    [accounts, caller.id]
  );

  // Exact Client Wallet = downline client settled balance (chips + open exposure + pending casino stakes) synced with connected Master
  const clientWalletTotal = useMemo(() => {
    const sumFromList = branchClients.reduce(
      (s, c) => s + (c.chips || 0) + Math.max(0, c.exposure || 0) + Math.max(0, c.pendingCasinoExposure || 0),
      0
    );
    return ownerMaster.clientDownlineChips !== undefined ? ownerMaster.clientDownlineChips : sumFromList;
  }, [branchClients, ownerMaster.clientDownlineChips]);

  const pendingDepositCount = useMemo(
    () => dwRequests.filter((r) => r.type === 'DEPOSIT' && r.status === 'PENDING').length,
    [dwRequests]
  );
  const pendingWithdrawCount = useMemo(
    () => dwRequests.filter((r) => r.type === 'WITHDRAW' && r.status === 'PENDING').length,
    [dwRequests]
  );

  // --- GLOBAL SEARCH STATE ---
  const [gsUsernameInput, setGsUsernameInput] = useState('');
  const [gsQueryApplied, setGsQueryApplied] = useState('');
  const [gsShowAll, setGsShowAll] = useState(false);

  const gsResults = useMemo(() => {
    const q = gsQueryApplied.trim().toLowerCase();
    if (!q && !gsShowAll) return [];
    if (!q && gsShowAll) return branchClients;
    return branchClients.filter(
      (c) => c.username.toLowerCase().includes(q) || c.displayName.toLowerCase().includes(q)
    );
  }, [branchClients, gsQueryApplied, gsShowAll]);

  // --- CLIENTS -> ADD STATE ---
  const [addClientForm, setAddClientForm] = useState({
    referralCode: ownerMaster.branchCode || '',
    username: '',
    displayName: '',
    phone: '',
    password: '',
    chips: 0,
  });
  const [addClientShowPw, setAddClientShowPw] = useState(false);
  const [addClientSubmitting, setAddClientSubmitting] = useState(false);
  const [addClientError, setAddClientError] = useState('');

  // --- CLIENTS -> LIST FILTERS ---
  const [clUsernameInput, setClUsernameInput] = useState('');
  const [clStartDate, setClStartDate] = useState('');
  const [clEndDate, setClEndDate] = useState('');
  const [clSourceFilter, setClSourceFilter] = useState<'ALL' | 'MANUAL' | 'SIGNUP'>('ALL');
  const [clMinDepositCount, setClMinDepositCount] = useState('');
  const [clApplied, setClApplied] = useState({
    username: '',
    start: '',
    end: '',
    source: 'ALL' as 'ALL' | 'MANUAL' | 'SIGNUP',
    depositCount: '',
  });

  const filteredClientsList = useMemo(() => {
    return branchClients.filter((c) => {
      if (clApplied.username) {
        const q = clApplied.username.toLowerCase();
        if (!c.username.toLowerCase().includes(q) && !c.displayName.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (clApplied.source !== 'ALL') {
        const src = c.signupType === 'SIGNUP' ? 'SIGNUP' : 'MANUAL';
        if (src !== clApplied.source) return false;
      }
      if (!inDateRange(c.createdAt, clApplied.start, clApplied.end)) return false;
      if (clApplied.depositCount !== '') {
        const targetCount = Number(clApplied.depositCount);
        if (Number.isFinite(targetCount) && (c.depositCount ?? 0) < targetCount) return false;
      }
      return true;
    });
  }, [branchClients, clApplied]);

  // --- DEPOSIT FILTERS & FORMS ---
  const [depStatusFilter, setDepStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [depTypeFilter, setDepTypeFilter] = useState<'ALL' | 'CLIENT' | 'MANUAL' | 'UTR_FORM'>('ALL');
  const [depUsername, setDepUsername] = useState('');
  const [depUtrSearch, setDepUtrSearch] = useState('');
  const [depStartDate, setDepStartDate] = useState('');
  const [depEndDate, setDepEndDate] = useState('');
  const [removedUtrSearch, setRemovedUtrSearch] = useState('');

  // Manual UTR Form State
  const [utrForm, setUtrForm] = useState({
    username: '',
    method: 'BANK' as 'BANK' | 'UPI' | 'CASH',
    utrNumber: '',
    amount: 0,
    remark: '',
  });
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [utrError, setUtrError] = useState('');

  // Quick Deposit / Withdraw Modal from Clients List or Global Search
  const [quickDwModal, setQuickDwModal] = useState<{
    mode: 'DEPOSIT' | 'WITHDRAW';
    client: AccountPublic;
  } | null>(null);
  const [quickDwAmount, setQuickDwAmount] = useState<number>(0);
  const [quickDwMethod, setQuickDwMethod] = useState<'UPI' | 'BANK' | 'CASH'>('BANK');
  const [quickDwUtr, setQuickDwUtr] = useState('');
  const [quickDwAccountDetails, setQuickDwAccountDetails] = useState('');
  const [quickDwRemark, setQuickDwRemark] = useState('');
  const [quickDwSubmitting, setQuickDwSubmitting] = useState(false);
  const [quickDwError, setQuickDwError] = useState('');

  // Remove UTR Modal State
  const [removeUtrTarget, setRemoveUtrTarget] = useState<DepositWithdrawRequest | null>(null);
  const [removeUtrReason, setRemoveUtrReason] = useState('');
  const [removeUtrSubmitting, setRemoveUtrSubmitting] = useState(false);

  // --- WITHDRAW FILTERS & MANUAL FORM ---
  const [wdrStatusFilter, setWdrStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [wdrTypeFilter, setWdrTypeFilter] = useState<'ALL' | 'CLIENT' | 'MANUAL'>('ALL');
  const [wdrUsername, setWdrUsername] = useState('');
  const [wdrUtrSearch, setWdrUtrSearch] = useState('');
  const [wdrStartDate, setWdrStartDate] = useState('');
  const [wdrEndDate, setWdrEndDate] = useState('');

  const [manualWdrForm, setManualWdrForm] = useState({
    username: '',
    method: 'BANK' as 'BANK' | 'UPI' | 'CASH',
    accountDetails: '',
    payoutUtr: '',
    amount: 0,
    remark: '',
  });
  const [manualWdrSubmitting, setManualWdrSubmitting] = useState(false);
  const [manualWdrError, setManualWdrError] = useState('');

  const depositRequests = useMemo(
    () => dwRequests.filter((r) => r.type === 'DEPOSIT'),
    [dwRequests]
  );

  const filteredDepositHistory = useMemo(() => {
    return depositRequests.filter((r) => {
      if (depStatusFilter !== 'ALL' && r.status !== depStatusFilter) return false;
      if (depTypeFilter !== 'ALL' && (r.sourceMode || 'CLIENT') !== depTypeFilter) return false;
      if (depUsername.trim() && !r.username.toLowerCase().includes(depUsername.trim().toLowerCase())) {
        return false;
      }
      if (depUtrSearch.trim() && !r.reference.toLowerCase().includes(depUtrSearch.trim().toLowerCase())) {
        return false;
      }
      if (!inDateRange(r.createdAt, depStartDate, depEndDate)) return false;
      return true;
    });
  }, [depositRequests, depStatusFilter, depTypeFilter, depUsername, depUtrSearch, depStartDate, depEndDate]);

  const removedUtrList = useMemo(() => {
    const q = removedUtrSearch.trim().toLowerCase();
    return depositRequests.filter((r) => {
      if (r.status !== 'REJECTED') return false;
      if (q && !r.reference.toLowerCase().includes(q) && !r.username.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [depositRequests, removedUtrSearch]);

  const withdrawRequests = useMemo(
    () => dwRequests.filter((r) => r.type === 'WITHDRAW'),
    [dwRequests]
  );

  const filteredWithdrawHistory = useMemo(() => {
    return withdrawRequests.filter((r) => {
      if (wdrStatusFilter !== 'ALL' && r.status !== wdrStatusFilter) return false;
      if (wdrTypeFilter !== 'ALL' && (r.sourceMode || 'CLIENT') !== wdrTypeFilter) return false;
      if (wdrUsername.trim() && !r.username.toLowerCase().includes(wdrUsername.trim().toLowerCase())) {
        return false;
      }
      const utrText = (r.payoutUtr || r.reference || '').toLowerCase();
      if (wdrUtrSearch.trim() && !utrText.includes(wdrUtrSearch.trim().toLowerCase())) {
        return false;
      }
      if (!inDateRange(r.createdAt, wdrStartDate, wdrEndDate)) return false;
      return true;
    });
  }, [withdrawRequests, wdrStatusFilter, wdrTypeFilter, wdrUsername, wdrUtrSearch, wdrStartDate, wdrEndDate]);

  // --- DAILY MIDNIGHT-TO-MIDNIGHT (12:00 AM – 11:59 PM) DASHBOARD STATS ---
  const effectiveDashDayKey = dashSelectedDate || todayKey;

  const dailySummary = useMemo(() => {
    const day = effectiveDashDayKey;
    const totalDepList = depositRequests.filter((r) => getLocalDateKey(r.createdAt) === day);
    const totalWdrList = withdrawRequests.filter((r) => getLocalDateKey(r.createdAt) === day);

    const pendingDepList = totalDepList.filter((r) => r.status === 'PENDING');
    const pendingWdrList = totalWdrList.filter((r) => r.status === 'PENDING');

    const rejectedDepList = depositRequests.filter(
      (r) => r.status === 'REJECTED' && getLocalDateKey(r.processedAt || r.createdAt) === day
    );
    const rejectedWdrList = withdrawRequests.filter(
      (r) => r.status === 'REJECTED' && getLocalDateKey(r.processedAt || r.createdAt) === day
    );

    const approvedDepList = depositRequests.filter(
      (r) => r.status === 'APPROVED' && getLocalDateKey(r.processedAt || r.createdAt) === day
    );
    const approvedWdrList = withdrawRequests.filter(
      (r) => r.status === 'APPROVED' && getLocalDateKey(r.processedAt || r.createdAt) === day
    );

    const sumAmt = (list: DepositWithdrawRequest[]) =>
      list.reduce((s, item) => s + Number(item.amount || 0), 0);

    return {
      dayKey: day,
      isToday: day === todayKey,
      totalDepCount: totalDepList.length,
      totalDepAmount: sumAmt(totalDepList),
      pendingDepCount: pendingDepList.length,
      pendingDepAmount: sumAmt(pendingDepList),
      totalWdrCount: totalWdrList.length,
      totalWdrAmount: sumAmt(totalWdrList),
      pendingWdrCount: pendingWdrList.length,
      pendingWdrAmount: sumAmt(pendingWdrList),
      rejectedDepCount: rejectedDepList.length,
      rejectedDepAmount: sumAmt(rejectedDepList),
      rejectedWdrCount: rejectedWdrList.length,
      rejectedWdrAmount: sumAmt(rejectedWdrList),
      approvedDepCount: approvedDepList.length,
      approvedDepAmount: sumAmt(approvedDepList),
      approvedWdrCount: approvedWdrList.length,
      approvedWdrAmount: sumAmt(approvedWdrList),
    };
  }, [depositRequests, withdrawRequests, effectiveDashDayKey, todayKey]);

  const dailyHistoryRows = useMemo(() => {
    type DayBucket = {
      dayKey: string;
      totalDepCount: number;
      totalDepAmount: number;
      approvedDepCount: number;
      approvedDepAmount: number;
      rejectedDepCount: number;
      rejectedDepAmount: number;
      totalWdrCount: number;
      totalWdrAmount: number;
      approvedWdrCount: number;
      approvedWdrAmount: number;
      rejectedWdrCount: number;
      rejectedWdrAmount: number;
    };
    const map = new Map<string, DayBucket>();
    const ensure = (k: string): DayBucket => {
      let b = map.get(k);
      if (!b) {
        b = {
          dayKey: k,
          totalDepCount: 0,
          totalDepAmount: 0,
          approvedDepCount: 0,
          approvedDepAmount: 0,
          rejectedDepCount: 0,
          rejectedDepAmount: 0,
          totalWdrCount: 0,
          totalWdrAmount: 0,
          approvedWdrCount: 0,
          approvedWdrAmount: 0,
          rejectedWdrCount: 0,
          rejectedWdrAmount: 0,
        };
        map.set(k, b);
      }
      return b;
    };

    ensure(todayKey);

    for (const r of dwRequests) {
      const createdKey = getLocalDateKey(r.createdAt);
      if (createdKey) {
        const b = ensure(createdKey);
        if (r.type === 'DEPOSIT') {
          b.totalDepCount += 1;
          b.totalDepAmount += Number(r.amount || 0);
        } else {
          b.totalWdrCount += 1;
          b.totalWdrAmount += Number(r.amount || 0);
        }
      }
      if (r.status === 'APPROVED' || r.status === 'REJECTED') {
        const procKey = getLocalDateKey(r.processedAt || r.createdAt);
        if (procKey) {
          const pb = ensure(procKey);
          if (r.type === 'DEPOSIT') {
            if (r.status === 'APPROVED') {
              pb.approvedDepCount += 1;
              pb.approvedDepAmount += Number(r.amount || 0);
            } else {
              pb.rejectedDepCount += 1;
              pb.rejectedDepAmount += Number(r.amount || 0);
            }
          } else {
            if (r.status === 'APPROVED') {
              pb.approvedWdrCount += 1;
              pb.approvedWdrAmount += Number(r.amount || 0);
            } else {
              pb.rejectedWdrCount += 1;
              pb.rejectedWdrAmount += Number(r.amount || 0);
            }
          }
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.dayKey.localeCompare(a.dayKey));
  }, [dwRequests, todayKey]);

  // --- HANDLERS ---
  const handleAddClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddClientError('');
    const chk = getPasswordStrengthChecks(addClientForm.password);
    if (!chk.ok) {
      setAddClientError('Strong password required: min 8 chars with A-Z, a-z, 0-9, and @#$!%.');
      return;
    }
    setAddClientSubmitting(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role: 'CLIENT',
          username: addClientForm.username.trim().toLowerCase(),
          displayName: addClientForm.displayName.trim() || addClientForm.username.trim(),
          phone: addClientForm.phone.trim(),
          referralCode: addClientForm.referralCode.trim(),
          password: addClientForm.password,
          chips: Number(addClientForm.chips || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddClientError(data.error || 'Failed to add client.');
      } else {
        onShowToast(
          `Manual Client "${data.account?.username || addClientForm.username}" added via Dashboard ${deskAccount.username}.`
        );
        setAddClientForm({
          referralCode: ownerMaster.branchCode || '',
          username: '',
          displayName: '',
          phone: '',
          password: '',
          chips: 0,
        });
        await onRefresh();
        setActiveSection('clients_list');
      }
    } catch {
      setAddClientError('Network error adding client.');
    } finally {
      setAddClientSubmitting(false);
    }
  };

  const handleUtrFormSubmit = async (e: React.FormEvent, forceCash = false) => {
    e.preventDefault();
    setUtrError('');
    setUtrSubmitting(true);
    try {
      const res = await fetch('/api/admin/dw-requests/manual-utr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: utrForm.username.trim(),
          method: forceCash ? 'CASH' : utrForm.method,
          utrNumber: utrForm.utrNumber.trim(),
          amount: Number(utrForm.amount),
          remark: utrForm.remark.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUtrError(data.error || 'Failed to credit deposit.');
      } else {
        const rb = data.refillBonus;
        const bonusNote = rb?.applied
          ? ` · Bonus +${Number(rb.bonusAmount).toLocaleString()} (${rb.bonusPercent}%) added & cut from Dashboard`
          : rb?.warning
          ? ` · Note: ${rb.warning}`
          : '';
        onShowToast(
          `Credited ${Number(utrForm.amount).toLocaleString()} to ${data.clientAccount?.username || utrForm.username}${bonusNote}.`
        );
        setUtrForm({ username: '', method: forceCash ? 'CASH' : 'BANK', utrNumber: '', amount: 0, remark: '' });
        await onRefresh();
      }
    } catch {
      setUtrError('Network error crediting UTR deposit.');
    } finally {
      setUtrSubmitting(false);
    }
  };

  const handleManualWithdrawSubmit = async (e: React.FormEvent, forceCash = false) => {
    e.preventDefault();
    setManualWdrError('');
    setManualWdrSubmitting(true);
    try {
      const res = await fetch('/api/admin/dw-requests/manual-withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: manualWdrForm.username.trim(),
          method: forceCash ? 'CASH' : manualWdrForm.method,
          accountDetails: manualWdrForm.accountDetails.trim(),
          payoutUtr: manualWdrForm.payoutUtr.trim(),
          amount: Number(manualWdrForm.amount),
          remark: manualWdrForm.remark.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setManualWdrError(data.error || 'Failed to process manual withdrawal.');
      } else {
        onShowToast(
          `Withdrawn ${Number(manualWdrForm.amount).toLocaleString()} from ${
            data.clientAccount?.username || manualWdrForm.username
          } back to Dashboard ${deskAccount.username}.`
        );
        setManualWdrForm({
          username: '',
          method: forceCash ? 'CASH' : 'BANK',
          accountDetails: '',
          payoutUtr: '',
          amount: 0,
          remark: '',
        });
        await onRefresh();
      }
    } catch {
      setManualWdrError('Network error processing manual withdrawal.');
    } finally {
      setManualWdrSubmitting(false);
    }
  };

  const handleQuickDwSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDwModal) return;
    setQuickDwError('');
    setQuickDwSubmitting(true);
    try {
      const isDep = quickDwModal.mode === 'DEPOSIT';
      const url = isDep ? '/api/admin/dw-requests/manual-utr' : '/api/admin/dw-requests/manual-withdraw';
      const payload = isDep
        ? {
            clientId: quickDwModal.client.id,
            method: quickDwMethod,
            utrNumber: quickDwUtr.trim() || `DASH-${Date.now().toString().slice(-6)}`,
            amount: Number(quickDwAmount),
            remark: quickDwRemark.trim() || 'Dashboard Quick Deposit',
          }
        : {
            clientId: quickDwModal.client.id,
            method: quickDwMethod,
            accountDetails: quickDwAccountDetails.trim() || '-',
            payoutUtr: quickDwUtr.trim(),
            amount: Number(quickDwAmount),
            remark: quickDwRemark.trim() || 'Dashboard Quick Withdraw',
          };
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuickDwError(data.error || 'Transaction failed.');
      } else {
        const rb = data.refillBonus;
        const bonusNote = rb?.applied
          ? ` · Bonus +${Number(rb.bonusAmount).toLocaleString()} (${rb.bonusPercent}%) added & cut from Dashboard`
          : rb?.warning
          ? ` · Note: ${rb.warning}`
          : '';
        onShowToast(
          `${quickDwModal.mode} of ${Number(quickDwAmount).toLocaleString()} completed for ${quickDwModal.client.username}${bonusNote}.`
        );
        setQuickDwModal(null);
        await onRefresh();
      }
    } catch {
      setQuickDwError('Network error during transaction.');
    } finally {
      setQuickDwSubmitting(false);
    }
  };

  const handleConfirmRemoveUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!removeUtrTarget) return;
    setRemoveUtrSubmitting(true);
    try {
      const res = await fetch(`/api/admin/dw-requests/${removeUtrTarget.id}/remove-utr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: removeUtrReason.trim() || 'Removed from UTR Pending list' }),
      });
      const data = await res.json();
      if (!res.ok) {
        onShowToast(data.error || 'Could not remove UTR entry.');
      } else {
        onShowToast(`UTR ${removeUtrTarget.reference} moved to UTR Removed List.`);
        setRemoveUtrTarget(null);
        setRemoveUtrReason('');
        await onRefresh();
      }
    } finally {
      setRemoveUtrSubmitting(false);
    }
  };

  const resetAccountForm = () => {
    setEditingPaymentId(null);
    setAccountForm({
      accountHolder: '',
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      upiId: '',
      scannerImage: '',
      minAmount: 100,
      maxAmount: 100000,
      isActive: true,
      note: '',
    });
    setAccountFormError('');
  };

  const startEditPaymentAccount = (pa: PaymentAccountDetails) => {
    setEditingPaymentId(pa.id || null);
    setAccountForm({
      accountHolder: pa.accountHolder || '',
      accountNumber: pa.accountNumber || '',
      ifscCode: pa.ifscCode || '',
      bankName: pa.bankName || '',
      upiId: pa.upiId || '',
      scannerImage: pa.scannerImage || '',
      minAmount: pa.minAmount ?? 100,
      maxAmount: pa.maxAmount ?? 100000,
      isActive: pa.isActive !== false,
      note: pa.note || '',
    });
    setAccountFormError('');
    setActiveSection('account_add');
  };

  const handleSavePaymentAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountFormError('');
    setAccountFormSubmitting(true);
    try {
      const url = editingPaymentId
        ? `/api/dashboard/payment-accounts/${editingPaymentId}`
        : '/api/dashboard/payment-accounts';
      const method = editingPaymentId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          accountHolder: accountForm.accountHolder.trim(),
          accountNumber: accountForm.accountNumber.trim(),
          ifscCode: accountForm.ifscCode.trim().toUpperCase(),
          bankName: accountForm.bankName.trim(),
          upiId: accountForm.upiId.trim(),
          scannerImage: accountForm.scannerImage,
          minAmount: Number(accountForm.minAmount),
          maxAmount: Number(accountForm.maxAmount),
          isActive: accountForm.isActive,
          note: accountForm.note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccountFormError(data.error || 'Failed to save account.');
      } else {
        onShowToast(
          editingPaymentId
            ? `Updated payment account "${accountForm.bankName || accountForm.upiId || accountForm.accountHolder}".`
            : `Added payment account "${accountForm.bankName || accountForm.upiId || accountForm.accountHolder}".`
        );
        resetAccountForm();
        await onRefresh();
        setActiveSection('account_list');
      }
    } catch {
      setAccountFormError('Network error saving payment account.');
    } finally {
      setAccountFormSubmitting(false);
    }
  };

  const handleTogglePaymentStatus = async (pa: PaymentAccountDetails) => {
    if (!pa.id) return;
    setAccountActionBusyId(pa.id);
    try {
      const nextActive = !(pa.isActive !== false);
      const res = await fetch(`/api/dashboard/payment-accounts/${pa.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        onShowToast(data.error || 'Could not update account status.');
      } else {
        onShowToast(
          `Account "${pa.bankName || pa.upiId || pa.accountHolder}" is now ${nextActive ? 'ACTIVE' : 'INACTIVE'}.`
        );
        await onRefresh();
      }
    } finally {
      setAccountActionBusyId(null);
    }
  };

  const handleConfirmDeletePaymentAccount = async () => {
    if (!deletePaymentTarget?.id) return;
    setAccountActionBusyId(deletePaymentTarget.id);
    try {
      const res = await fetch(`/api/dashboard/payment-accounts/${deletePaymentTarget.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        onShowToast(data.error || 'Failed to delete payment account.');
      } else {
        onShowToast(
          `Deleted payment account "${deletePaymentTarget.bankName || deletePaymentTarget.upiId || deletePaymentTarget.accountHolder}".`
        );
        if (editingPaymentId === deletePaymentTarget.id) {
          resetAccountForm();
        }
        setDeletePaymentTarget(null);
        await onRefresh();
      }
    } finally {
      setAccountActionBusyId(null);
    }
  };

  const exportCsv = (filename: string, header: string[], rows: (string | number)[][]) => {
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const pageMeta: Record<DashSectionView, { title: string; breadcrumb: string }> = {
    dashboard: { title: 'DASHBOARD', breadcrumb: 'Dashboard' },
    global_search: { title: 'GLOBAL SEARCH', breadcrumb: 'Global search' },
    clients_add: { title: 'CLIENTS', breadcrumb: 'Clients / Add' },
    clients_list: { title: 'CLIENTS', breadcrumb: 'Clients' },
    deposit_list: { title: 'PENDING DEPOSIT LIST', breadcrumb: 'Deposit List' },
    deposit_history: { title: 'DEPOSIT HISTORY', breadcrumb: 'Deposit History' },
    deposit_utr_form: { title: 'DEPOSIT UTR FORM', breadcrumb: 'Deposit / UTR Form' },
    deposit_utr_pending: { title: 'UTR PENDING LIST', breadcrumb: 'Deposit / UTR Pending' },
    deposit_utr_removed: { title: 'REMOVED UTR LIST', breadcrumb: 'Removed UTR Entries' },
    deposit_cash_settlement: { title: 'DEPOSIT CASH SETTLEMENT', breadcrumb: 'Deposit / Cash Settlement' },
    withdraw_list: { title: 'PENDING WITHDRAW LIST', breadcrumb: 'Withdraw List' },
    withdraw_history: { title: 'WITHDRAW HISTORY', breadcrumb: 'Withdraw History' },
    withdraw_manual: { title: 'MANUAL WITHDRAW', breadcrumb: 'Withdraw / Manual' },
    withdraw_cash_settlement: { title: 'WITHDRAW CASH SETTLEMENT', breadcrumb: 'Withdraw / Cash Settlement' },
    account_add: {
      title: editingPaymentId ? 'EDIT ACCOUNT' : 'ADD ACCOUNT',
      breadcrumb: editingPaymentId ? 'Account / Edit' : 'Account / Add',
    },
    account_list: { title: 'ACCOUNT LIST', breadcrumb: 'Account / List' },
    multi_login: { title: 'MULTI-LOGIN STAFF', breadcrumb: 'Multi-Login' },
    bonus_list: { title: 'REFILL BONUS LIST', breadcrumb: 'Bonus List' },
  };

  const handleDeskBack = () => {
    if (profileSettingsOpen) {
      setProfileSettingsOpen(false);
      return true;
    }
    if (changePwOpen) {
      setChangePwOpen(false);
      return true;
    }
    if (quickDwModal) {
      setQuickDwModal(null);
      return true;
    }
    if (qrPreviewAccount) {
      setQrPreviewAccount(null);
      return true;
    }
    if (deletePaymentTarget) {
      setDeletePaymentTarget(null);
      return true;
    }
    if (removeUtrTarget) {
      setRemoveUtrTarget(null);
      return true;
    }
    if (sectionHistory.length > 0) {
      const prev = sectionHistory[sectionHistory.length - 1];
      setSectionHistory((h) => h.slice(0, -1));
      setActiveSectionState(prev);
      return true;
    }
    if (activeSection !== 'global_search') {
      setActiveSectionState('global_search');
      return true;
    }
    return false;
  };

  const hasDeskBackTarget = Boolean(
    profileSettingsOpen ||
      changePwOpen ||
      quickDwModal ||
      qrPreviewAccount ||
      deletePaymentTarget ||
      removeUtrTarget ||
      sectionHistory.length > 0 ||
      activeSection !== 'global_search'
  );

  useDoubleFingerBack(handleDeskBack, true, hasDeskBackTarget);

  const renderDepositTable = (rows: DepositWithdrawRequest[], showActionsOnPending: boolean, isPendingUtrMode = false) => (
    <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
              <th className="px-3 py-3">NO</th>
              <th className="px-3 py-3">ID</th>
              <th className="px-3 py-3">SITE</th>
              <th className="px-3 py-3">USERNAME</th>
              <th className="px-3 py-3">MASTER</th>
              <th className="px-3 py-3">ADDED BY</th>
              <th className="px-3 py-3 text-right">AMOUNT</th>
              <th className="px-3 py-3">TYPE</th>
              <th className="px-3 py-3">UTR NUMBER</th>
              <th className="px-3 py-3">STATUS</th>
              <th className="px-3 py-3 text-center">ACTION</th>
              <th className="px-3 py-3">DATE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 tabular-nums">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-8 text-center text-slate-500">
                  No Data Available In Table
                </td>
              </tr>
            ) : (
              rows.map((req, idx) => (
                <tr key={req.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-slate-600">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">{shortNumericId(req.id)}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">Winzilla Book</td>
                  <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">{req.username}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">{ownerMaster.username}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{req.addedBy || req.username}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                    {req.amount.toFixed(0)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                    {req.sourceMode === 'UTR_FORM'
                      ? 'UTR Form'
                      : req.sourceMode === 'MANUAL'
                      ? 'Manual'
                      : 'Client'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-800 whitespace-nowrap">{req.reference}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        req.status === 'APPROVED'
                          ? 'bg-[#22a046] text-white'
                          : req.status === 'REJECTED'
                          ? 'bg-[#e12d39] text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {req.status === 'APPROVED' ? 'Approved' : req.status === 'REJECTED' ? 'Rejected' : 'PENDING'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      {req.slipImage && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSlipPreview({
                              username: req.username,
                              amount: req.amount,
                              reference: req.reference,
                              slipImage: req.slipImage!,
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#0099dd] hover:bg-[#0284c7] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          Proof
                        </button>
                      )}
                      {!req.slipImage && req.status !== 'PENDING' && (
                        <button
                          type="button"
                          onClick={() =>
                            onShowToast(
                              `${req.username} · Amount: ${req.amount} · UTR: ${req.reference} · Reason: ${
                                req.decisionReason || 'Processed'
                              }`
                            )
                          }
                          className="px-2.5 py-1 rounded bg-[#0099dd] hover:bg-[#0284c7] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          Proof
                        </button>
                      )}
                      {showActionsOnPending && req.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenDwActionModal(req, 'APPROVE')}
                            className="px-2.5 py-1 rounded bg-[#1d9d38] hover:bg-[#17812d] text-white font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDwActionModal(req, 'REJECT')}
                            className="px-2.5 py-1 rounded bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <Ban className="w-3 h-3" />
                            Reject
                          </button>
                          {isPendingUtrMode && (
                            <button
                              type="button"
                              onClick={() => {
                                setRemoveUtrTarget(req);
                                setRemoveUtrReason('');
                              }}
                              className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-800 text-white font-bold text-[11px]"
                            >
                              Remove UTR
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                    {fmtDateTime(req.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  const renderWithdrawTable = (rows: DepositWithdrawRequest[]) => (
    <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
              <th className="px-3 py-3">NO</th>
              <th className="px-3 py-3">ID</th>
              <th className="px-3 py-3">SITE</th>
              <th className="px-3 py-3">USERNAME</th>
              <th className="px-3 py-3">MASTER</th>
              <th className="px-3 py-3">ACCOUNT</th>
              <th className="px-3 py-3 text-right">AMOUNT</th>
              <th className="px-3 py-3">TYPE</th>
              <th className="px-3 py-3">UTR NUMBER</th>
              <th className="px-3 py-3">STATUS</th>
              <th className="px-3 py-3 text-center">ACTION</th>
              <th className="px-3 py-3">DATE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 tabular-nums">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-8 text-center text-slate-500">
                  No Data Available In Table
                </td>
              </tr>
            ) : (
              rows.map((req, idx) => (
                <tr key={req.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-slate-600">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">{shortNumericId(req.id)}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">Winzilla Book</td>
                  <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">{req.username}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">{ownerMaster.username}</td>
                  <td className="px-3 py-2.5 text-slate-800 max-w-[240px] whitespace-pre-line text-[11px] leading-snug">
                    {req.accountDetails || (req.sourceMode === 'CLIENT' ? req.reference : '-')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                    {req.amount.toFixed(0)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                    {req.sourceMode === 'MANUAL' ? 'Manual' : 'Client'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {req.payoutUtr || (req.status === 'APPROVED' && req.sourceMode === 'MANUAL' ? req.reference : '-')}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        req.status === 'PENDING'
                          ? 'bg-amber-400 text-slate-950'
                          : req.status === 'APPROVED'
                          ? 'bg-[#22a046] text-white'
                          : 'bg-[#e12d39] text-white'
                      }`}
                    >
                      {req.status === 'APPROVED' ? 'Approved' : req.status === 'REJECTED' ? 'Rejected' : 'PENDING'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-center">
                    {req.status === 'PENDING' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenDwActionModal(req, 'APPROVE')}
                          className="px-3 py-1 rounded-full bg-[#1d9d38] hover:bg-[#17812d] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDwActionModal(req, 'REJECT')}
                          className="px-3 py-1 rounded-full bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        {req.decisionReason || req.processedBy || '-'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                    {fmtDateTime(req.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f5] text-slate-900 flex flex-col font-bold">
      {/* Top Dark Teal Bar matching Reference Screenshots */}
      <header className="h-14 bg-[#007a6e] text-white px-4 flex items-center justify-between gap-3 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-label="Toggle Sidebar"
            className="p-2 rounded hover:bg-white/10 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <WinzillLogo />
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-white/25 text-xs">
              <span className="px-2 py-0.5 rounded bg-black/25 font-mono text-[11px]">
                {caller.username} · {isMultiLoginStaff ? 'MULTI-LOGIN' : 'DASHBOARD'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto flex-nowrap">
          {sessionExpiresAt && (
            <span className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-black/20 text-teal-50 font-mono text-[11px] shrink-0">
              <Clock className="w-3 h-3" />
              {new Date(sessionExpiresAt).toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <TopRightUserMenu
            account={caller}
            onOpenProfileSettings={() => setProfileSettingsOpen(true)}
            onOpenChangePassword={() => setChangePwOpen(true)}
            onLogout={onLogout}
            variant="teal"
          />
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Left Collapsible Sidebar matching attached screenshots */}
        {sidebarOpen && (
          <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between overflow-y-auto">
            <div className="py-3 px-2.5 space-y-1 text-sm">
              {/* Dashboard (Daily 12 AM - 12 AM 3D Summary) */}
              <button
                type="button"
                onClick={() => setActiveSection('dashboard')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md font-bold transition-colors ${
                  activeSection === 'dashboard'
                    ? 'bg-[#007a6e] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Dashboard</span>
              </button>

              {/* Global Search */}
              <button
                type="button"
                onClick={() => setActiveSection('global_search')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md font-bold transition-colors ${
                  activeSection === 'global_search'
                    ? 'bg-[#007a6e] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>Global Search</span>
              </button>

              {/* Clients Group */}
              <div>
                <button
                  type="button"
                  onClick={() => setClientsGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-slate-700 hover:bg-slate-100 font-bold"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-slate-500" />
                    <span>Clients</span>
                  </span>
                  {clientsGroupOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#007a6e]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {clientsGroupOpen && (
                  <div className="pl-5 pr-1 py-1 space-y-0.5">
                    {[
                      { id: 'clients_add' as DashSectionView, label: 'Add' },
                      { id: 'clients_list' as DashSectionView, label: 'List' },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveSection(sub.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                          activeSection === sub.id
                            ? 'bg-teal-50 text-[#007a6e] font-bold'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                            activeSection === sub.id ? 'border-[#007a6e] bg-[#007a6e]' : 'border-slate-400'
                          }`}
                        />
                        <span>{sub.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Deposit Group */}
              <div>
                <button
                  type="button"
                  onClick={() => setDepositGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-slate-700 hover:bg-slate-100 font-bold"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-slate-500" />
                    <span>Deposit</span>
                    {pendingDepositCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold">
                        {pendingDepositCount}
                      </span>
                    )}
                  </span>
                  {depositGroupOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#007a6e]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {depositGroupOpen && (
                  <div className="pl-5 pr-1 py-1 space-y-0.5">
                    {[
                      { id: 'deposit_list' as DashSectionView, label: 'List', badge: pendingDepositCount },
                      { id: 'deposit_history' as DashSectionView, label: 'History' },
                      { id: 'deposit_utr_form' as DashSectionView, label: 'UTR Form' },
                      { id: 'deposit_utr_pending' as DashSectionView, label: 'UTR Pending list', badge: pendingDepositCount },
                      { id: 'deposit_utr_removed' as DashSectionView, label: 'UTR Removed list' },
                      { id: 'deposit_cash_settlement' as DashSectionView, label: 'Cash settlement' },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveSection(sub.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                          activeSection === sub.id
                            ? 'bg-teal-50 text-[#007a6e] font-bold'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                              activeSection === sub.id ? 'border-[#007a6e] bg-[#007a6e]' : 'border-slate-400'
                            }`}
                          />
                          <span>{sub.label}</span>
                        </span>
                        {sub.badge !== undefined && sub.badge > 0 && (
                          <span className="font-mono text-[11px] font-bold text-rose-600">{sub.badge}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Withdraw Group */}
              <div>
                <button
                  type="button"
                  onClick={() => setWithdrawGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-slate-700 hover:bg-slate-100 font-bold"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    <span>Withdraw</span>
                    {pendingWithdrawCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-600 text-white font-mono text-[10px] font-bold">
                        {pendingWithdrawCount}
                      </span>
                    )}
                  </span>
                  {withdrawGroupOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#007a6e]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {withdrawGroupOpen && (
                  <div className="pl-5 pr-1 py-1 space-y-0.5">
                    {[
                      { id: 'withdraw_list' as DashSectionView, label: 'List', badge: pendingWithdrawCount },
                      { id: 'withdraw_history' as DashSectionView, label: 'History' },
                      { id: 'withdraw_manual' as DashSectionView, label: 'Manual' },
                      { id: 'withdraw_cash_settlement' as DashSectionView, label: 'Cash settlement' },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveSection(sub.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                          activeSection === sub.id
                            ? 'bg-teal-50 text-[#007a6e] font-bold'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span
                            className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                              activeSection === sub.id ? 'border-[#007a6e] bg-[#007a6e]' : 'border-slate-400'
                            }`}
                          />
                          <span>{sub.label}</span>
                        </span>
                        {sub.badge !== undefined && sub.badge > 0 && (
                          <span className="font-mono text-[11px] font-bold text-rose-600">{sub.badge}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Account Group (Bank / UPI / QR Scanner / Min-Max / Account List) */}
              <div>
                <button
                  type="button"
                  onClick={() => setAccountGroupOpen((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-slate-800 hover:bg-slate-100 font-bold"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-slate-600" />
                    <span>Account</span>
                    {deskPaymentAccounts.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#007a6e] text-white font-mono text-[10px] font-bold">
                        {deskPaymentAccounts.filter((p) => p.isActive !== false).length}/{deskPaymentAccounts.length}
                      </span>
                    )}
                  </span>
                  {accountGroupOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#007a6e]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {accountGroupOpen && (
                  <div className="pl-5 pr-1 py-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetAccountForm();
                        setActiveSection('account_add');
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-bold transition-colors ${
                        activeSection === 'account_add'
                          ? 'bg-teal-50 text-[#007a6e]'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                          activeSection === 'account_add' ? 'border-[#007a6e] bg-[#007a6e]' : 'border-slate-400'
                        }`}
                      />
                      <span>{editingPaymentId ? 'Edit Account' : 'Add Account'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('account_list')}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-bold transition-colors ${
                        activeSection === 'account_list'
                          ? 'bg-teal-50 text-[#007a6e]'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                            activeSection === 'account_list' ? 'border-[#007a6e] bg-[#007a6e]' : 'border-slate-400'
                          }`}
                        />
                        <span>Account List</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#007a6e]">
                        {deskPaymentAccounts.length}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Multi-Login Staff inside Primary Dashboard */}
              {!isMultiLoginStaff && (
                <button
                  type="button"
                  onClick={() => setActiveSection('multi_login')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md font-bold transition-colors ${
                    activeSection === 'multi_login'
                      ? 'bg-[#007a6e] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Multi-Login Staff</span>
                  </span>
                  <span className="font-mono text-xs opacity-80">{multiLoginStaffList.length}</span>
                </button>
              )}

              {/* Refill Bonus List (5% bonus cut from this Dashboard Desk) */}
              <button
                type="button"
                onClick={() => setActiveSection('bonus_list')}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md font-bold transition-colors ${
                  activeSection === 'bonus_list'
                    ? 'bg-[#007a6e] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>Bonus List</span>
                </span>
                <span className="font-mono text-xs opacity-80">{refillBonusRecords.length}</span>
              </button>
            </div>
          </aside>
        )}

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-5 overflow-x-hidden">
          {adminToast && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] max-w-md w-[calc(100%-2rem)] rounded-md bg-emerald-900 text-emerald-50 border border-emerald-500/50 px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 shadow-xl pointer-events-auto">
              <span className="truncate">{adminToast}</span>
              <button type="button" onClick={onDismissToast} className="p-1 rounded hover:bg-white/10 shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Page Title & Breadcrumb */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {activeSection !== 'global_search' && (
                <button
                  type="button"
                  onClick={() => void handleDeskBack()}
                  title="Back (or Two-Finger Tap / Swipe)"
                  className="px-2.5 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {pageMeta[activeSection].title}
              </h1>
            </div>
            <div className="text-xs font-bold text-slate-600">
              <button
                type="button"
                onClick={() => setActiveSection('global_search')}
                className="text-slate-800 hover:text-[#007a6e] font-bold"
              >
                Home
              </button>
              {' / '}
              <span>{pageMeta[activeSection].breadcrumb}</span>
            </div>
          </div>

          {/* 0. DASHBOARD (6 SEPARATE 3D CARDS WITH DAILY AUTO-RESET) */}
          {activeSection === 'dashboard' && (
            <div className="space-y-6">
              {/* Daily Summary Toolbar */}
              <section className="rounded-lg bg-white border border-slate-200 shadow-sm px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#007a6e]/10 border border-[#007a6e]/30 flex items-center justify-center text-[#007a6e]">
                    <LayoutDashboard className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <span>
                        {dailySummary.isToday
                          ? `Today's Live Summary (${formatDayLabel(dailySummary.dayKey)})`
                          : `Day Summary (${formatDayLabel(dailySummary.dayKey)})`}
                      </span>
                      {dailySummary.isToday && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          LIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Daily Deposit &amp; Withdraw counts · New day starts fresh automatically.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#007a6e]" />
                    <span>Date:</span>
                    <input
                      type="date"
                      value={effectiveDashDayKey}
                      max={todayKey}
                      onChange={(e) => setDashSelectedDate(e.target.value === todayKey ? '' : e.target.value)}
                      className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-mono text-xs"
                    />
                  </label>
                  {!dailySummary.isToday && (
                    <button
                      type="button"
                      onClick={() => setDashSelectedDate('')}
                      className="px-3 py-1.5 rounded bg-[#007a6e] hover:bg-[#00645a] text-white font-bold text-xs"
                    >
                      Today (Live)
                    </button>
                  )}
                </div>
              </section>

              {/* 8 SEPARATE UNIQUE 3D LAYERED VAULT-SLAB CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 [perspective:1400px]">
                {[
                  {
                    key: 'total_dep',
                    eyebrow: 'Deposit Flow',
                    title: 'Total Deposit',
                    count: dailySummary.totalDepCount,
                    amount: dailySummary.totalDepAmount,
                    icon: <ArrowDownCircle className="w-5 h-5" />,
                    onClick: () => {
                      setDepStatusFilter('ALL');
                      setActiveSection('deposit_history');
                    },
                    baseColor: 'bg-[#032622]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(20,184,166,0.55)]',
                    faceBg: 'from-[#0d3b36] via-[#072220] to-[#031110]',
                    borderColor: 'border-teal-400/60',
                    topBeam: 'from-teal-300 via-cyan-300 to-emerald-400',
                    eyebrowColor: 'text-teal-300',
                    amountColor: 'text-teal-200',
                    barColor: 'bg-teal-400',
                    cubeBg: 'from-teal-400/35 to-cyan-600/20 border-teal-300/60 text-teal-100',
                    extraTag: `Pending: ${dailySummary.pendingDepCount}`,
                  },
                  {
                    key: 'total_wdr',
                    eyebrow: 'Withdraw Flow',
                    title: 'Total Withdraw',
                    count: dailySummary.totalWdrCount,
                    amount: dailySummary.totalWdrAmount,
                    icon: <ArrowUpCircle className="w-5 h-5" />,
                    onClick: () => {
                      setWdrStatusFilter('ALL');
                      setActiveSection('withdraw_history');
                    },
                    baseColor: 'bg-[#041d38]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(56,189,248,0.52)]',
                    faceBg: 'from-[#0c355c] via-[#071f38] to-[#03101e]',
                    borderColor: 'border-sky-400/60',
                    topBeam: 'from-sky-300 via-blue-400 to-cyan-300',
                    eyebrowColor: 'text-sky-300',
                    amountColor: 'text-sky-200',
                    barColor: 'bg-sky-400',
                    cubeBg: 'from-sky-400/35 to-blue-600/20 border-sky-300/60 text-sky-100',
                    extraTag: `Pending: ${dailySummary.pendingWdrCount}`,
                  },
                  {
                    key: 'reject_wdr',
                    eyebrow: 'Declined Payout',
                    title: 'Total Reject Withdraw',
                    count: dailySummary.rejectedWdrCount,
                    amount: dailySummary.rejectedWdrAmount,
                    icon: <XCircle className="w-5 h-5" />,
                    onClick: () => {
                      setWdrStatusFilter('REJECTED');
                      setActiveSection('withdraw_history');
                    },
                    baseColor: 'bg-[#360713]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(244,63,94,0.52)]',
                    faceBg: 'from-[#5b1024] via-[#340915] to-[#17040a]',
                    borderColor: 'border-rose-400/60',
                    topBeam: 'from-rose-300 via-pink-400 to-red-400',
                    eyebrowColor: 'text-rose-300',
                    amountColor: 'text-rose-200',
                    barColor: 'bg-rose-400',
                    cubeBg: 'from-rose-400/35 to-pink-600/20 border-rose-300/60 text-rose-100',
                  },
                  {
                    key: 'reject_dep',
                    eyebrow: 'Declined Credit',
                    title: 'Total Reject Deposit',
                    count: dailySummary.rejectedDepCount,
                    amount: dailySummary.rejectedDepAmount,
                    icon: <Ban className="w-5 h-5" />,
                    onClick: () => {
                      setDepStatusFilter('REJECTED');
                      setActiveSection('deposit_history');
                    },
                    baseColor: 'bg-[#380808]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(239,68,68,0.52)]',
                    faceBg: 'from-[#631212] via-[#390909] to-[#1a0404]',
                    borderColor: 'border-red-400/60',
                    topBeam: 'from-red-300 via-orange-400 to-rose-400',
                    eyebrowColor: 'text-red-300',
                    amountColor: 'text-red-200',
                    barColor: 'bg-red-400',
                    cubeBg: 'from-red-400/35 to-rose-700/20 border-red-300/60 text-red-100',
                  },
                  {
                    key: 'approved_wdr',
                    eyebrow: 'Paid Out',
                    title: 'Total Approved Withdraw',
                    count: dailySummary.approvedWdrCount,
                    amount: dailySummary.approvedWdrAmount,
                    icon: <CheckCircle2 className="w-5 h-5" />,
                    onClick: () => {
                      setWdrStatusFilter('APPROVED');
                      setActiveSection('withdraw_history');
                    },
                    baseColor: 'bg-[#03291e]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(16,185,129,0.52)]',
                    faceBg: 'from-[#084d3a] via-[#052c21] to-[#02140f]',
                    borderColor: 'border-emerald-400/60',
                    topBeam: 'from-emerald-300 via-teal-300 to-green-400',
                    eyebrowColor: 'text-emerald-300',
                    amountColor: 'text-emerald-200',
                    barColor: 'bg-emerald-400',
                    cubeBg: 'from-emerald-400/35 to-teal-600/20 border-emerald-300/60 text-emerald-100',
                  },
                  {
                    key: 'approved_dep',
                    eyebrow: 'Verified Credit',
                    title: 'Total Approved Deposit',
                    count: dailySummary.approvedDepCount,
                    amount: dailySummary.approvedDepAmount,
                    icon: <Wallet className="w-5 h-5" />,
                    onClick: () => {
                      setDepStatusFilter('APPROVED');
                      setActiveSection('deposit_history');
                    },
                    baseColor: 'bg-[#072b13]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(34,197,94,0.52)]',
                    faceBg: 'from-[#125229] via-[#092f17] to-[#04150a]',
                    borderColor: 'border-green-400/60',
                    topBeam: 'from-lime-300 via-green-400 to-emerald-400',
                    eyebrowColor: 'text-green-300',
                    amountColor: 'text-green-200',
                    barColor: 'bg-green-400',
                    cubeBg: 'from-green-400/35 to-lime-600/20 border-green-300/60 text-green-100',
                  },
                  {
                    key: 'pending_dep',
                    eyebrow: 'Queue Review',
                    title: 'Total Pending Deposit',
                    count: dailySummary.pendingDepCount,
                    amount: dailySummary.pendingDepAmount,
                    icon: <Clock className="w-5 h-5" />,
                    onClick: () => setActiveSection('deposit_list'),
                    baseColor: 'bg-[#362003]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(245,158,11,0.52)]',
                    faceBg: 'from-[#5e3a06] via-[#382204] to-[#1a0f02]',
                    borderColor: 'border-amber-400/60',
                    topBeam: 'from-yellow-300 via-amber-400 to-orange-400',
                    eyebrowColor: 'text-amber-300',
                    amountColor: 'text-amber-200',
                    barColor: 'bg-amber-400',
                    cubeBg: 'from-amber-400/35 to-yellow-600/20 border-amber-300/60 text-amber-100',
                  },
                  {
                    key: 'pending_wdr',
                    eyebrow: 'Payout Queue',
                    title: 'Total Pending Withdraw',
                    count: dailySummary.pendingWdrCount,
                    amount: dailySummary.pendingWdrAmount,
                    icon: <Clock className="w-5 h-5" />,
                    onClick: () => setActiveSection('withdraw_list'),
                    baseColor: 'bg-[#381404]',
                    edgeGlow: 'shadow-[0_22px_34px_-12px_rgba(249,115,22,0.52)]',
                    faceBg: 'from-[#632609] via-[#3a1605] to-[#1a0902]',
                    borderColor: 'border-orange-400/60',
                    topBeam: 'from-amber-300 via-orange-400 to-rose-400',
                    eyebrowColor: 'text-orange-300',
                    amountColor: 'text-orange-200',
                    barColor: 'bg-orange-400',
                    cubeBg: 'from-orange-400/35 to-red-600/20 border-orange-300/60 text-orange-100',
                  },
                ].map((card) => (
                  <button
                    key={card.key}
                    type="button"
                    onClick={card.onClick}
                    className="group relative text-left focus:outline-none [transform-style:preserve-3d]"
                  >
                    {/* 3D Extruded Bottom Slab Base */}
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 translate-y-2 translate-x-1 rounded-2xl ${card.baseColor} border border-black/80 ${card.edgeGlow} transition-transform duration-300 group-hover:translate-y-3 group-hover:translate-x-1.5`}
                    />

                    {/* Main Floating 3D Card Face */}
                    <div
                      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.faceBg} border ${card.borderColor} p-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transform-gpu transition-all duration-300 group-hover:-translate-y-1.5 group-hover:[transform:rotateX(6deg)_rotateY(-5deg)] space-y-3.5`}
                    >
                      {/* Top Glowing Bevel Accent Strip */}
                      <div
                        aria-hidden="true"
                        className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.topBeam}`}
                      />

                      {/* Subtle Diagonal Specular Sheen */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100 opacity-60"
                      />

                      {/* Card Header + 3D Floating Icon Pedestal */}
                      <div className="relative flex items-start justify-between gap-2 pt-1">
                        <div className="min-w-0">
                          <div className={`text-[10px] font-bold uppercase tracking-[0.18em] ${card.eyebrowColor}`}>
                            {card.eyebrow}
                          </div>
                          <h3 className="font-display text-[15px] font-bold text-white leading-snug mt-0.5">
                            {card.title}
                          </h3>
                        </div>

                        <div className="relative shrink-0">
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 translate-y-1 rounded-xl bg-black/60 blur-[1px]"
                          />
                          <div
                            className={`relative w-11 h-11 rounded-xl bg-gradient-to-br ${card.cubeBg} border flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transform-gpu transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-6`}
                          >
                            {card.icon}
                          </div>
                        </div>
                      </div>

                      {/* Recessed Inner Metric Vault */}
                      <div className="relative rounded-xl bg-black/45 border border-white/10 shadow-[inset_0_3px_10px_rgba(0,0,0,0.8)] px-3.5 py-2.5 flex items-center justify-between gap-2 overflow-hidden">
                        <div className={`absolute left-0 top-2 bottom-2 w-1 rounded-r ${card.barColor}`} />
                        <div className="pl-1.5 tabular-nums">
                          <div className="text-3xl font-mono font-extrabold text-white leading-none tracking-tight">
                            {card.count}
                          </div>
                          <div className={`text-xs font-mono font-bold ${card.amountColor} mt-1.5`}>
                            ₹ {fmt2(card.amount)}
                          </div>
                        </div>
                        {card.extraTag && (
                          <span className="px-2 py-1 rounded-md bg-white/10 border border-amber-300/40 text-[10px] font-bold text-amber-200 shrink-0">
                            {card.extraTag}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Day-Wise Daily Summary History */}
              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    Day-Wise Count History
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Click any date row to view its 3D Cards
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5 text-right">Total Dep</th>
                        <th className="px-4 py-2.5 text-right text-emerald-700">Approved Dep</th>
                        <th className="px-4 py-2.5 text-right text-rose-700">Reject Dep</th>
                        <th className="px-4 py-2.5 text-right">Total Wdrl</th>
                        <th className="px-4 py-2.5 text-right text-emerald-700">Approved Wdrl</th>
                        <th className="px-4 py-2.5 text-right text-rose-700">Reject Wdrl</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dailyHistoryRows.map((row) => {
                        const isSelected = row.dayKey === effectiveDashDayKey;
                        const isTodayRow = row.dayKey === todayKey;
                        return (
                          <tr
                            key={row.dayKey}
                            onClick={() => setDashSelectedDate(isTodayRow ? '' : row.dayKey)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                              {formatDayLabel(row.dayKey)}
                              {isTodayRow && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                                  TODAY
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-slate-900">{row.totalDepCount}</span>
                              <span className="text-slate-500 text-[11px] ml-1">({fmt2(row.totalDepAmount)})</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-emerald-700">
                              <span className="font-bold">{row.approvedDepCount}</span>
                              <span className="text-[11px] ml-1">({fmt2(row.approvedDepAmount)})</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-rose-700">
                              <span className="font-bold">{row.rejectedDepCount}</span>
                              <span className="text-[11px] ml-1">({fmt2(row.rejectedDepAmount)})</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-slate-900">{row.totalWdrCount}</span>
                              <span className="text-slate-500 text-[11px] ml-1">({fmt2(row.totalWdrAmount)})</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-emerald-700">
                              <span className="font-bold">{row.approvedWdrCount}</span>
                              <span className="text-[11px] ml-1">({fmt2(row.approvedWdrAmount)})</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-rose-700">
                              <span className="font-bold">{row.rejectedWdrCount}</span>
                              <span className="text-[11px] ml-1">({fmt2(row.rejectedWdrAmount)})</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 1. GLOBAL SEARCH (SINGLE SITE CARD CONNECTED TO MASTER) */}
          {activeSection === 'global_search' && (
            <div className="space-y-5">
              {/* Single Site Card (WINZILLA BOOK connected to Master) */}
              <div className="max-w-sm rounded bg-[#006a5f] text-white p-4 shadow-sm border border-[#00554c] relative">
                <button
                  type="button"
                  onClick={() => void onRefresh()}
                  title="Refresh Desk, Master & Client Wallet"
                  className="absolute right-3 top-3 w-7 h-7 rounded bg-white hover:bg-slate-100 text-slate-800 flex items-center justify-center shadow"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                </button>

                <div className="flex justify-center pt-1 pb-3">
                  <img
                    src="/assets/winzilla-logo-transparent.png"
                    alt="WINZILLA BOOK"
                    className="h-12 w-auto object-contain bg-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
                  />
                </div>

                <div className="text-xs font-bold tracking-wide text-white mb-2.5 uppercase flex items-center justify-between gap-2">
                  <span>
                    {caller.username} ({isMultiLoginStaff ? 'MULTI-LOGIN' : 'DESK'})
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center mb-2.5 tabular-nums">
                  <div className="border border-white/35 bg-white/5 px-1.5 py-2">
                    <div className="text-[10px] font-semibold text-teal-100 tracking-wide">DESK BALANCE</div>
                    <div className="text-xs sm:text-sm font-mono font-bold mt-0.5">
                      {fmt2(deskBalance)}
                    </div>
                  </div>
                  <div className="border border-white/35 bg-white/5 px-1.5 py-2">
                    <div className="text-[10px] font-semibold text-teal-100 tracking-wide">UPLINE P/L</div>
                    <div className="text-xs sm:text-sm font-mono font-bold mt-0.5">
                      {fmt2(ownerMaster.uplinkPL)}
                    </div>
                  </div>
                  <div className="border border-white/35 bg-white/5 px-1.5 py-2">
                    <div className="text-[10px] font-semibold text-teal-100 tracking-wide">CLIENT WALLET</div>
                    <div className="text-xs sm:text-sm font-mono font-bold mt-0.5">
                      {fmt2(clientWalletTotal)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setActiveSection('clients_add')}
                    className="w-full py-2 rounded border border-white/40 bg-[#007d70] hover:bg-[#008d7e] text-white text-xs font-bold tracking-wider uppercase transition-colors"
                  >
                    ADD CLIENT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGsQueryApplied(gsUsernameInput);
                      setGsShowAll(true);
                    }}
                    className="w-full py-2 rounded border border-white/50 bg-transparent hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search
                  </button>
                </div>
              </div>

              {/* Domain + Username Filter Card */}
              <section className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setGsQueryApplied(gsUsernameInput);
                    setGsShowAll(true);
                  }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-xs text-slate-600 mb-1">Domain:</label>
                    <select
                      value="WINZILLA_BOOK"
                      onChange={() => {}}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-sm text-slate-800"
                    >
                      <option value="WINZILLA_BOOK">Winzilla Book ({ownerMaster.username})</option>
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs text-slate-600 mb-1">Username:</label>
                    <input
                      type="text"
                      value={gsUsernameInput}
                      onChange={(e) => setGsUsernameInput(e.target.value)}
                      placeholder="Enter username"
                      className="w-full px-3 py-2 rounded border border-slate-300 text-sm text-slate-800"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded bg-[#007a6e] hover:bg-[#00665c] text-white text-xs font-bold tracking-wider uppercase"
                    >
                      SEARCH
                    </button>
                  </div>
                </form>
              </section>

              {/* Results Table */}
              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">NAME</th>
                        <th className="px-4 py-3 text-right">PL</th>
                        <th className="px-4 py-3 text-right">EXPOSE</th>
                        <th className="px-4 py-3 text-right">BALANCE</th>
                        <th className="px-4 py-3">LAST UPDATED</th>
                        <th className="px-4 py-3 text-center">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {gsResults.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No Data Available In Table
                          </td>
                        </tr>
                      ) : (
                        gsResults.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono text-slate-700">{shortNumericId(c.id)}</td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-900">{c.username}</div>
                              <div className="text-[11px] text-slate-500">
                                {c.displayName} · {c.signupType === 'SIGNUP' ? 'Auto Signup' : 'Manual'}
                              </div>
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono font-bold ${
                                c.myPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {fmt2(c.myPL)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-700">
                              {fmt2((c.exposure || 0) + (c.pendingCasinoExposure || 0))}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                              {fmt2((c.chips || 0) + (c.exposure || 0) + (c.pendingCasinoExposure || 0))}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                              {fmtDateTime(c.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => onOpenProfileModal(c, 'account_statement')}
                                  className="px-2.5 py-1 rounded bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold text-[11px]"
                                >
                                  A/C STATEMENT
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickDwModal({ mode: 'DEPOSIT', client: c });
                                    setQuickDwAmount(0);
                                    setQuickDwMethod('BANK');
                                    setQuickDwUtr('');
                                    setQuickDwRemark('');
                                    setQuickDwError('');
                                  }}
                                  className="px-2.5 py-1 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold text-[11px]"
                                >
                                  DEPOSIT
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickDwModal({ mode: 'WITHDRAW', client: c });
                                    setQuickDwAmount(0);
                                    setQuickDwMethod('BANK');
                                    setQuickDwAccountDetails('');
                                    setQuickDwUtr('');
                                    setQuickDwRemark('');
                                    setQuickDwError('');
                                  }}
                                  className="px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px]"
                                >
                                  WITHDRAW
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 2. CLIENTS -> ADD (MANUAL CLIENT UNDER CONNECTED MASTER) */}
          {activeSection === 'clients_add' && (
            <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-4xl">
              <div className="bg-[#007a6e] text-white px-5 py-3 text-sm font-medium">
                Add <span className="text-xs opacity-90">Clients</span>
              </div>
              <form onSubmit={handleAddClientSubmit} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Dashboard / Site:</label>
                    <div className="px-3 py-2.5 rounded border border-slate-300 bg-slate-50 text-slate-800 font-semibold">
                      {caller.username} (Winzilla Book)
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Referral code:</label>
                    <input
                      type="text"
                      value={addClientForm.referralCode}
                      onChange={(e) => setAddClientForm({ ...addClientForm, referralCode: e.target.value })}
                      placeholder="Enter Referral code"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Username*:</label>
                    <input
                      type="text"
                      required
                      value={addClientForm.username}
                      onChange={(e) => setAddClientForm({ ...addClientForm, username: e.target.value })}
                      placeholder="Enter Username"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-slate-700 font-semibold">Password*:</label>
                      <button
                        type="button"
                        onClick={() => setAddClientForm({ ...addClientForm, password: generateStrongPassword() })}
                        className="px-2 py-0.5 rounded bg-slate-900 text-[#f5cc2e] font-bold text-[10px]"
                      >
                        Generate Strong
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={addClientShowPw ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={addClientForm.password}
                        onChange={(e) => setAddClientForm({ ...addClientForm, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full px-3 py-2.5 pr-9 rounded border border-slate-300 bg-slate-50 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setAddClientShowPw((v) => !v)}
                        title={addClientShowPw ? 'Hide password' : 'Show password'}
                        aria-label={addClientShowPw ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-950"
                      >
                        {addClientShowPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Display Name:</label>
                    <input
                      type="text"
                      value={addClientForm.displayName}
                      onChange={(e) => setAddClientForm({ ...addClientForm, displayName: e.target.value })}
                      placeholder="Client full name"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Mobile:</label>
                    <input
                      type="text"
                      value={addClientForm.phone}
                      onChange={(e) => setAddClientForm({ ...addClientForm, phone: e.target.value })}
                      placeholder="Mobile number (optional)"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Initial Balance (Desk Balance: {fmt2(deskBalance)}):
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={addClientForm.chips}
                      onChange={(e) => setAddClientForm({ ...addClientForm, chips: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm font-mono"
                    />
                  </div>
                </div>

                {addClientError && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                    {addClientError}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={addClientSubmitting}
                    className="px-6 py-2 rounded bg-[#007a6e] hover:bg-[#00665c] disabled:opacity-60 text-white font-bold text-xs"
                  >
                    {addClientSubmitting ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* 3. CLIENTS -> LIST (MANUAL + AUTO SIGNUP) */}
          {activeSection === 'clients_list' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setClApplied({
                      username: clUsernameInput,
                      start: clStartDate,
                      end: clEndDate,
                      source: clSourceFilter,
                      depositCount: clMinDepositCount,
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end text-xs"
                >
                  <div>
                    <label className="block text-slate-600 mb-1">Domain:</label>
                    <select className="w-full px-3 py-2 rounded border border-slate-300 bg-white">
                      <option>Winzilla Book</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Username:</label>
                    <input
                      type="text"
                      value={clUsernameInput}
                      onChange={(e) => setClUsernameInput(e.target.value)}
                      placeholder="Enter username"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Start Date:</label>
                    <input
                      type="date"
                      value={clStartDate}
                      onChange={(e) => setClStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">End Date:</label>
                    <input
                      type="date"
                      value={clEndDate}
                      onChange={(e) => setClEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Source:</label>
                    <select
                      value={clSourceFilter}
                      onChange={(e) => setClSourceFilter(e.target.value as 'ALL' | 'MANUAL' | 'SIGNUP')}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="ALL">Select source (All)</option>
                      <option value="MANUAL">Manual</option>
                      <option value="SIGNUP">Auto Signup</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Deposit Count:</label>
                    <input
                      type="number"
                      min={0}
                      value={clMinDepositCount}
                      onChange={(e) => setClMinDepositCount(e.target.value)}
                      placeholder="Min deposits"
                      className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="flex gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold uppercase tracking-wider"
                    >
                      SEARCH
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setClUsernameInput('');
                        setClStartDate('');
                        setClEndDate('');
                        setClSourceFilter('ALL');
                        setClMinDepositCount('');
                        setClApplied({ username: '', start: '', end: '', source: 'ALL', depositCount: '' });
                      }}
                      className="flex-1 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold uppercase tracking-wider"
                    >
                      RESET
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <th className="px-3 py-3">NO</th>
                        <th className="px-3 py-3">ID</th>
                        <th className="px-3 py-3">USERNAME</th>
                        <th className="px-3 py-3">MASTER</th>
                        <th className="px-3 py-3">MOBILE</th>
                        <th className="px-3 py-3">SITE</th>
                        <th className="px-3 py-3 text-right">DEPOSIT COUNT</th>
                        <th className="px-3 py-3">SOURCE</th>
                        <th className="px-3 py-3 text-right">BALANCE</th>
                        <th className="px-3 py-3">STATUS</th>
                        <th className="px-3 py-3">CREATED ON</th>
                        <th className="px-3 py-3 text-center">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {filteredClientsList.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-8 text-center text-slate-500">
                            No Clients found under Master {ownerMaster.username}.
                          </td>
                        </tr>
                      ) : (
                        filteredClientsList.map((c, idx) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 font-mono text-slate-600">{idx + 1}</td>
                            <td className="px-3 py-2.5 font-mono text-slate-700">{shortNumericId(c.id)}</td>
                            <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">{c.username}</td>
                            <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                              {ownerMaster.username}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-600">{c.phone || '-'}</td>
                            <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">Winzilla Book</td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-800">
                              {c.depositCount ?? 0}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  c.signupType === 'SIGNUP' ? 'text-sky-700' : 'text-slate-700'
                                }`}
                              >
                                {c.signupType === 'SIGNUP' ? 'Auto Signup' : 'Manual'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              {fmt2(c.chips)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  c.userLocked ? 'bg-[#e12d39] text-white' : 'bg-[#00897b] text-white'
                                }`}
                              >
                                {c.userLocked ? 'IN-ACTIVE' : 'ACTIVE'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                              {fmtDateTime(c.createdAt)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenProfileModal(c, 'account_statement')}
                                  className="px-2.5 py-1 rounded-full bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold text-[10px]"
                                >
                                  A/C STATEMENT
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickDwModal({ mode: 'DEPOSIT', client: c });
                                    setQuickDwAmount(0);
                                    setQuickDwMethod('BANK');
                                    setQuickDwUtr('');
                                    setQuickDwRemark('');
                                    setQuickDwError('');
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#007a6e] hover:bg-[#00665c] text-white font-bold text-[10px]"
                                >
                                  DEPOSIT
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickDwModal({ mode: 'WITHDRAW', client: c });
                                    setQuickDwAmount(0);
                                    setQuickDwMethod('BANK');
                                    setQuickDwAccountDetails('');
                                    setQuickDwUtr('');
                                    setQuickDwRemark('');
                                    setQuickDwError('');
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-bold text-[10px]"
                                >
                                  WITHDRAW
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 4A. DEPOSIT -> LIST (PENDING REQUESTS) */}
          {activeSection === 'deposit_list' && (
            <div className="space-y-4">
              {renderDepositTable(
                depositRequests.filter((r) => r.status === 'PENDING'),
                true
              )}
            </div>
          )}

          {/* 4B. DEPOSIT -> HISTORY */}
          {activeSection === 'deposit_history' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 p-4 shadow-sm space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Domain:</label>
                    <select className="w-full px-3 py-2 rounded border border-slate-300 bg-white">
                      <option>Winzilla Book</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Status:</label>
                    <select
                      value={depStatusFilter}
                      onChange={(e) => setDepStatusFilter(e.target.value as typeof depStatusFilter)}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="ALL">Select status (All)</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Type:</label>
                    <select
                      value={depTypeFilter}
                      onChange={(e) => setDepTypeFilter(e.target.value as typeof depTypeFilter)}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="ALL">Select type (All)</option>
                      <option value="CLIENT">Client</option>
                      <option value="MANUAL">Manual</option>
                      <option value="UTR_FORM">UTR Form</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Username:</label>
                    <input
                      type="text"
                      value={depUsername}
                      onChange={(e) => setDepUsername(e.target.value)}
                      placeholder="Client username"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">UTR Number:</label>
                    <input
                      type="text"
                      value={depUtrSearch}
                      onChange={(e) => setDepUtrSearch(e.target.value)}
                      placeholder="UTR number"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Start Date:</label>
                    <input
                      type="date"
                      value={depStartDate}
                      onChange={(e) => setDepStartDate(e.target.value)}
                      className="px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">End Date:</label>
                    <input
                      type="date"
                      value={depEndDate}
                      onChange={(e) => setDepEndDate(e.target.value)}
                      className="px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDepStatusFilter('ALL');
                      setDepTypeFilter('ALL');
                      setDepUsername('');
                      setDepUtrSearch('');
                      setDepStartDate('');
                      setDepEndDate('');
                    }}
                    className="px-5 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold uppercase"
                  >
                    RESET
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportCsv(
                        `deposit-history-${ownerMaster.username}.csv`,
                        ['Date', 'ID', 'Username', 'Master', 'Added By', 'Amount', 'Type', 'UTR', 'Status', 'Reason'],
                        filteredDepositHistory.map((r) => [
                          fmtDateTime(r.createdAt),
                          shortNumericId(r.id),
                          r.username,
                          ownerMaster.username,
                          r.addedBy || r.username,
                          r.amount,
                          r.sourceMode || 'CLIENT',
                          r.reference,
                          r.status,
                          r.decisionReason || '',
                        ])
                      )
                    }
                    className="px-4 py-2.5 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </section>
              {renderDepositTable(filteredDepositHistory, true)}
            </div>
          )}

          {/* 4C. DEPOSIT -> UTR FORM */}
          {activeSection === 'deposit_utr_form' && (
            <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-3xl">
              <div className="bg-[#007a6e] text-white px-5 py-3 text-sm font-medium">
                Deposit UTR Form · Desk Pool ({fmt2(deskBalance)})
              </div>
              <form onSubmit={(e) => void handleUtrFormSubmit(e, false)} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Client Username*:</label>
                    <input
                      type="text"
                      required
                      list="dash-client-usernames"
                      value={utrForm.username}
                      onChange={(e) => setUtrForm({ ...utrForm, username: e.target.value })}
                      placeholder="Select or type client username"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Payment Method:</label>
                    <select
                      value={utrForm.method}
                      onChange={(e) => setUtrForm({ ...utrForm, method: e.target.value as 'BANK' | 'UPI' | 'CASH' })}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-sm"
                    >
                      <option value="BANK">Bank Transfer</option>
                      <option value="UPI">UPI</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">UTR Number*:</label>
                    <input
                      type="text"
                      required
                      value={utrForm.utrNumber}
                      onChange={(e) => setUtrForm({ ...utrForm, utrNumber: e.target.value })}
                      placeholder="12-digit UTR reference"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Amount*:</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={utrForm.amount || ''}
                      onChange={(e) => setUtrForm({ ...utrForm, amount: Number(e.target.value) })}
                      placeholder="Enter amount"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Remark:</label>
                    <input
                      type="text"
                      value={utrForm.remark}
                      onChange={(e) => setUtrForm({ ...utrForm, remark: e.target.value })}
                      placeholder="Optional note"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                {utrError && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                    {utrError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={utrSubmitting}
                  className="px-6 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] disabled:opacity-60 text-white font-bold"
                >
                  {utrSubmitting ? 'Crediting...' : 'Submit UTR Deposit'}
                </button>
              </form>
            </section>
          )}

          {/* 4D. DEPOSIT -> UTR PENDING LIST */}
          {activeSection === 'deposit_utr_pending' && (
            <div className="space-y-4">
              {renderDepositTable(
                depositRequests.filter((r) => r.status === 'PENDING'),
                true,
                true
              )}
            </div>
          )}

          {/* 4E. DEPOSIT -> UTR REMOVED LIST */}
          {activeSection === 'deposit_utr_removed' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                <div className="flex flex-wrap items-end gap-3 text-xs">
                  <div className="w-64">
                    <label className="block text-slate-600 mb-1">UTR Number:</label>
                    <input
                      type="text"
                      value={removedUtrSearch}
                      onChange={(e) => setRemovedUtrSearch(e.target.value)}
                      placeholder="UTR Number"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setRemovedUtrSearch(removedUtrSearch)}
                    className="px-6 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold uppercase"
                  >
                    SEARCH
                  </button>
                </div>
              </section>

              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                        <th className="px-4 py-3">NO</th>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">REMOVED BY</th>
                        <th className="px-4 py-3">MASTER</th>
                        <th className="px-4 py-3">UTR NUMBER</th>
                        <th className="px-4 py-3 text-right">AMOUNT</th>
                        <th className="px-4 py-3">DATE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {removedUtrList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No Removed UTR entries found.
                          </td>
                        </tr>
                      ) : (
                        removedUtrList.map((req, idx) => (
                          <tr key={req.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono text-slate-600">{idx + 1}</td>
                            <td className="px-4 py-2.5 font-mono text-slate-700">{shortNumericId(req.id)}</td>
                            <td className="px-4 py-2.5 font-semibold text-slate-800">
                              {req.removedBy || req.processedBy || ownerMaster.username}
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">{ownerMaster.username}</td>
                            <td className="px-4 py-2.5 font-mono text-slate-900">{req.reference}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                              {fmt2(req.amount)}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">
                              {fmtDateTime(req.removedAt || req.processedAt || req.createdAt)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 4F. DEPOSIT -> CASH SETTLEMENT */}
          {activeSection === 'deposit_cash_settlement' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-3xl">
                <div className="bg-[#007a6e] text-white px-5 py-3 text-sm font-medium">
                  Cash Settlement Deposit · Desk Pool ({fmt2(deskBalance)})
                </div>
                <form onSubmit={(e) => void handleUtrFormSubmit(e, true)} className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Client Username*</label>
                    <input
                      type="text"
                      required
                      list="dash-client-usernames"
                      value={utrForm.username}
                      onChange={(e) => setUtrForm({ ...utrForm, username: e.target.value })}
                      placeholder="Client ID"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Cash Amount*</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={utrForm.amount || ''}
                      onChange={(e) => setUtrForm({ ...utrForm, amount: Number(e.target.value) })}
                      placeholder="Amount"
                      className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Cash Receipt / Remark</label>
                    <input
                      type="text"
                      value={utrForm.remark}
                      onChange={(e) => setUtrForm({ ...utrForm, remark: e.target.value })}
                      placeholder="Cash handoff note"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={utrSubmitting}
                    className="py-2.5 px-4 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold"
                  >
                    {utrSubmitting ? 'Saving...' : 'Credit Cash Deposit'}
                  </button>
                </form>
              </section>
              {renderDepositTable(
                depositRequests.filter((r) => r.method === 'CASH'),
                true
              )}
            </div>
          )}

          {/* 5A. WITHDRAW -> LIST (PENDING) */}
          {activeSection === 'withdraw_list' && (
            <div className="space-y-4">
              {renderWithdrawTable(withdrawRequests.filter((r) => r.status === 'PENDING'))}
            </div>
          )}

          {/* 5B. WITHDRAW -> HISTORY */}
          {activeSection === 'withdraw_history' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 p-4 shadow-sm space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Domain:</label>
                    <select className="w-full px-3 py-2 rounded border border-slate-300 bg-white">
                      <option>Winzilla Book</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Status:</label>
                    <select
                      value={wdrStatusFilter}
                      onChange={(e) => setWdrStatusFilter(e.target.value as typeof wdrStatusFilter)}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="ALL">Select status (All)</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Type:</label>
                    <select
                      value={wdrTypeFilter}
                      onChange={(e) => setWdrTypeFilter(e.target.value as typeof wdrTypeFilter)}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="ALL">Select type (All)</option>
                      <option value="CLIENT">Client</option>
                      <option value="MANUAL">Manual</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Username:</label>
                    <input
                      type="text"
                      value={wdrUsername}
                      onChange={(e) => setWdrUsername(e.target.value)}
                      placeholder="Client username"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">UTR Number:</label>
                    <input
                      type="text"
                      value={wdrUtrSearch}
                      onChange={(e) => setWdrUtrSearch(e.target.value)}
                      placeholder="UTR number"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Start Date:</label>
                    <input
                      type="date"
                      value={wdrStartDate}
                      onChange={(e) => setWdrStartDate(e.target.value)}
                      className="px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">End Date:</label>
                    <input
                      type="date"
                      value={wdrEndDate}
                      onChange={(e) => setWdrEndDate(e.target.value)}
                      className="px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWdrStatusFilter('ALL');
                      setWdrTypeFilter('ALL');
                      setWdrUsername('');
                      setWdrUtrSearch('');
                      setWdrStartDate('');
                      setWdrEndDate('');
                    }}
                    className="px-5 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold uppercase"
                  >
                    RESET
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportCsv(
                        `withdraw-history-${ownerMaster.username}.csv`,
                        ['Date', 'ID', 'Username', 'Master', 'Account', 'Amount', 'Type', 'UTR', 'Status', 'Reason'],
                        filteredWithdrawHistory.map((r) => [
                          fmtDateTime(r.createdAt),
                          shortNumericId(r.id),
                          r.username,
                          ownerMaster.username,
                          r.accountDetails || r.reference || '-',
                          r.amount,
                          r.sourceMode || 'CLIENT',
                          r.payoutUtr || '',
                          r.status,
                          r.decisionReason || '',
                        ])
                      )
                    }
                    className="px-4 py-2.5 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </section>
              {renderWithdrawTable(filteredWithdrawHistory)}
            </div>
          )}

          {/* 5C. WITHDRAW -> MANUAL */}
          {activeSection === 'withdraw_manual' && (
            <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-3xl">
              <div className="bg-[#007a6e] text-white px-5 py-3 text-sm font-medium">
                Manual Withdraw (Returns chips to {ownerMaster.username})
              </div>
              <form onSubmit={(e) => void handleManualWithdrawSubmit(e, false)} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Client Username*:</label>
                    <input
                      type="text"
                      required
                      list="dash-client-usernames"
                      value={manualWdrForm.username}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, username: e.target.value })}
                      placeholder="Select or type client username"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Payout Method:</label>
                    <select
                      value={manualWdrForm.method}
                      onChange={(e) =>
                        setManualWdrForm({ ...manualWdrForm, method: e.target.value as 'BANK' | 'UPI' | 'CASH' })
                      }
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-sm"
                    >
                      <option value="BANK">Bank Transfer</option>
                      <option value="UPI">UPI</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Amount*:</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={manualWdrForm.amount || ''}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, amount: Number(e.target.value) })}
                      placeholder="Withdraw amount"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Payout UTR Number:</label>
                    <input
                      type="text"
                      value={manualWdrForm.payoutUtr}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, payoutUtr: e.target.value })}
                      placeholder="Optional payout UTR"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Client Account Details (Bank / UPI):</label>
                    <textarea
                      rows={2}
                      value={manualWdrForm.accountDetails}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, accountDetails: e.target.value })}
                      placeholder="A/C Name, A/C No, IFSC or UPI ID"
                      className="w-full px-3 py-2 rounded border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Remark:</label>
                    <input
                      type="text"
                      value={manualWdrForm.remark}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, remark: e.target.value })}
                      placeholder="Optional note"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                {manualWdrError && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                    {manualWdrError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={manualWdrSubmitting}
                  className="px-6 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] disabled:opacity-60 text-white font-bold"
                >
                  {manualWdrSubmitting ? 'Processing...' : 'Submit Manual Withdraw'}
                </button>
              </form>
            </section>
          )}

          {/* 5D. WITHDRAW -> CASH SETTLEMENT */}
          {activeSection === 'withdraw_cash_settlement' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-3xl">
                <div className="bg-[#007a6e] text-white px-5 py-3 text-sm font-medium">
                  Cash Settlement Withdraw · Returns to {ownerMaster.username}
                </div>
                <form onSubmit={(e) => void handleManualWithdrawSubmit(e, true)} className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Client Username*</label>
                    <input
                      type="text"
                      required
                      list="dash-client-usernames"
                      value={manualWdrForm.username}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, username: e.target.value })}
                      placeholder="Client ID"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Cash Amount*</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={manualWdrForm.amount || ''}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, amount: Number(e.target.value) })}
                      placeholder="Amount"
                      className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Cash Note</label>
                    <input
                      type="text"
                      value={manualWdrForm.remark}
                      onChange={(e) => setManualWdrForm({ ...manualWdrForm, remark: e.target.value })}
                      placeholder="Cash payout note"
                      className="w-full px-3 py-2 rounded border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={manualWdrSubmitting}
                    className="py-2.5 px-4 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold"
                  >
                    {manualWdrSubmitting ? 'Saving...' : 'Debit Cash Withdraw'}
                  </button>
                </form>
              </section>
              {renderWithdrawTable(withdrawRequests.filter((r) => r.method === 'CASH'))}
            </div>
          )}

          {/* 5E. ACCOUNT -> ADD / EDIT BANK, UPI & QR SCANNER */}
          {activeSection === 'account_add' && (
            <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden max-w-4xl">
              <div className="bg-[#007a6e] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    <span>
                      {editingPaymentId
                        ? 'Edit Payment Account & QR Scanner'
                        : 'Add New Payment Account & QR Scanner'}
                    </span>
                  </div>
                  <div className="text-[11px] text-teal-100 font-bold">
                    Active accounts show directly to clients when SDM Admin opens Master ({ownerMaster.username}) bucket.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetAccountForm();
                    setActiveSection('account_list');
                  }}
                  className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                >
                  View Account List ({deskPaymentAccounts.length})
                </button>
              </div>

              <form onSubmit={handleSavePaymentAccount} className="p-5 space-y-4 text-xs font-bold">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Account Holder Name*:</label>
                    <input
                      type="text"
                      required
                      value={accountForm.accountHolder}
                      onChange={(e) => setAccountForm((p) => ({ ...p, accountHolder: e.target.value }))}
                      placeholder="Enter account holder name"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Bank Name:</label>
                    <input
                      type="text"
                      value={accountForm.bankName}
                      onChange={(e) => setAccountForm((p) => ({ ...p, bankName: e.target.value }))}
                      placeholder="e.g. HDFC Bank, SBI, ICICI"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Account Number:</label>
                    <input
                      type="text"
                      value={accountForm.accountNumber}
                      onChange={(e) => setAccountForm((p) => ({ ...p, accountNumber: e.target.value }))}
                      placeholder="Enter bank account number"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">IFSC Code:</label>
                    <input
                      type="text"
                      value={accountForm.ifscCode}
                      onChange={(e) => setAccountForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))}
                      placeholder="e.g. HDFC0000412"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono uppercase text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">UPI ID:</label>
                    <input
                      type="text"
                      value={accountForm.upiId}
                      onChange={(e) => setAccountForm((p) => ({ ...p, upiId: e.target.value }))}
                      placeholder="e.g. desk@ybl / pay@okaxis"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Status:</label>
                    <select
                      value={accountForm.isActive ? 'ACTIVE' : 'INACTIVE'}
                      onChange={(e) => setAccountForm((p) => ({ ...p, isActive: e.target.value === 'ACTIVE' }))}
                      className="w-full px-3 py-2.5 rounded border border-slate-300 bg-white text-sm font-bold text-slate-900"
                    >
                      <option value="ACTIVE">Active (Visible to Clients)</option>
                      <option value="INACTIVE">Inactive (Hidden from Clients)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Min Amount*:</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={accountForm.minAmount}
                      onChange={(e) => setAccountForm((p) => ({ ...p, minAmount: Number(e.target.value) }))}
                      placeholder="100"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">Max Amount*:</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={accountForm.maxAmount}
                      onChange={(e) => setAccountForm((p) => ({ ...p, maxAmount: Number(e.target.value) }))}
                      placeholder="100000"
                      className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                </div>

                {/* Scanner Upload */}
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-900 font-bold inline-flex items-center gap-1.5 text-sm">
                      <QrCode className="w-4 h-4 text-[#007a6e]" />
                      <span>Scanner Upload (QR Code Image)</span>
                    </label>
                    {accountForm.scannerImage && (
                      <button
                        type="button"
                        onClick={() => setAccountForm((p) => ({ ...p, scannerImage: '' }))}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Remove Scanner
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="px-4 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                      <Upload className="w-4 h-4" />
                      <span>{accountForm.scannerImage ? 'Replace Scanner Image' : 'Upload Scanner Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const compressed = await compressDashImageToDataUrl(file, 700, 0.85);
                            setAccountForm((p) => ({ ...p, scannerImage: compressed }));
                            setAccountFormError('');
                          } catch (err) {
                            setAccountFormError(err instanceof Error ? err.message : 'Unable to read scanner image.');
                          }
                        }}
                      />
                    </label>
                    {accountForm.scannerImage ? (
                      <img
                        src={accountForm.scannerImage}
                        alt="Scanner QR Preview"
                        className="w-24 h-24 object-contain rounded border border-slate-300 bg-white p-1"
                      />
                    ) : (
                      <span className="text-xs text-slate-600 font-bold">
                        Upload PhonePe / GPay / Paytm / Bank QR scanner image.
                      </span>
                    )}
                  </div>
                </div>

                {accountFormError && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                    {accountFormError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={accountFormSubmitting}
                    className="px-6 py-2.5 rounded bg-[#007a6e] hover:bg-[#00665c] disabled:opacity-60 text-white font-bold text-sm"
                  >
                    {accountFormSubmitting
                      ? 'Saving...'
                      : editingPaymentId
                      ? 'Update Account'
                      : 'Save Account'}
                  </button>
                  {editingPaymentId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetAccountForm();
                        setActiveSection('account_list');
                      }}
                      className="px-5 py-2.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* 5F. ACCOUNT -> ACCOUNT LIST (ACTIVE/INACTIVE, EDIT, DELETE) */}
          {activeSection === 'account_list' && (
            <div className="space-y-4">
              <section className="rounded bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    All Deposit Accounts ({deskPaymentAccounts.length})
                  </div>
                  <div className="text-xs text-slate-600 font-bold">
                    Only ACTIVE accounts are visible to clients under {ownerMaster.username}.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetAccountForm();
                    setActiveSection('account_add');
                  }}
                  className="px-4 py-2 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Account</span>
                </button>
              </section>

              <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse font-bold">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase tracking-wider text-[11px]">
                        <th className="px-3 py-3">NO</th>
                        <th className="px-3 py-3">HOLDER NAME</th>
                        <th className="px-3 py-3">BANK NAME</th>
                        <th className="px-3 py-3">ACCOUNT NO</th>
                        <th className="px-3 py-3">IFSC CODE</th>
                        <th className="px-3 py-3">UPI ID</th>
                        <th className="px-3 py-3 text-center">SCANNER</th>
                        <th className="px-3 py-3 text-right">MIN / MAX</th>
                        <th className="px-3 py-3 text-center">STATUS</th>
                        <th className="px-3 py-3 text-center">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {deskPaymentAccounts.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-10 text-center text-slate-500 font-bold">
                            No accounts added yet. Click &quot;Add New Account&quot; to add Bank / UPI / QR Scanner.
                          </td>
                        </tr>
                      ) : (
                        deskPaymentAccounts.map((pa, idx) => {
                          const active = pa.isActive !== false;
                          const isBusy = accountActionBusyId === pa.id;
                          return (
                            <tr key={pa.id || idx} className="hover:bg-slate-50">
                              <td className="px-3 py-3 font-mono text-slate-700">{idx + 1}</td>
                              <td className="px-3 py-3 text-slate-900 whitespace-nowrap">{pa.accountHolder || '-'}</td>
                              <td className="px-3 py-3 text-slate-800 whitespace-nowrap">{pa.bankName || '-'}</td>
                              <td className="px-3 py-3 font-mono text-slate-900 whitespace-nowrap">
                                {pa.accountNumber || '-'}
                              </td>
                              <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap">
                                {pa.ifscCode || '-'}
                              </td>
                              <td className="px-3 py-3 font-mono text-slate-900 whitespace-nowrap">
                                {pa.upiId || '-'}
                              </td>
                              <td className="px-3 py-3 text-center">
                                {pa.scannerImage ? (
                                  <button
                                    type="button"
                                    onClick={() => setQrPreviewAccount(pa)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100"
                                    title="Preview QR Scanner"
                                  >
                                    <img
                                      src={pa.scannerImage}
                                      alt="QR"
                                      className="w-7 h-7 object-contain"
                                    />
                                    <Eye className="w-3.5 h-3.5 text-[#007a6e]" />
                                  </button>
                                ) : (
                                  <span className="text-slate-400">No QR</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-slate-900 whitespace-nowrap">
                                {Number(pa.minAmount ?? 100).toLocaleString()} -{' '}
                                {Number(pa.maxAmount ?? 100000).toLocaleString()}
                              </td>
                              <td className="px-3 py-3 text-center whitespace-nowrap">
                                <span
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                                    active
                                      ? 'bg-[#22a046] text-white'
                                      : 'bg-slate-500 text-white'
                                  }`}
                                >
                                  {active ? 'ACTIVE' : 'INACTIVE'}
                                </span>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleTogglePaymentStatus(pa)}
                                    className={`px-2.5 py-1 rounded text-white font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-60 ${
                                      active
                                        ? 'bg-amber-600 hover:bg-amber-700'
                                        : 'bg-[#22a046] hover:bg-[#198236]'
                                    }`}
                                  >
                                    <Power className="w-3 h-3" />
                                    <span>{active ? 'Inactive' : 'Active'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => startEditPaymentAccount(pa)}
                                    className="px-2.5 py-1 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-60"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setDeletePaymentTarget(pa)}
                                    className="px-2.5 py-1 rounded bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-60"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 6. MULTI-LOGIN STAFF (PRIMARY DASHBOARD ONLY) */}
          {activeSection === 'multi_login' && !isMultiLoginStaff && (
            <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-[#007a6e] text-white px-5 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">Dashboard Multi-Login Operators ({multiLoginStaffList.length})</div>
                  <div className="text-[11px] text-teal-100">
                    All staff here work inside {caller.username} on connected Master {ownerMaster.username}.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenMultiLoginCreate}
                  className="px-3.5 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-950 font-bold text-xs inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Multi-Login
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                      <th className="px-4 py-3">NO</th>
                      <th className="px-4 py-3">USERNAME</th>
                      <th className="px-4 py-3">NAME</th>
                      <th className="px-4 py-3">2FA</th>
                      <th className="px-4 py-3">STATUS</th>
                      <th className="px-4 py-3 text-center">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {multiLoginStaffList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-7 text-center text-slate-500">
                          No Multi-Login staff created yet. Click &quot;Add Multi-Login&quot; above.
                        </td>
                      </tr>
                    ) : (
                      multiLoginStaffList.map((ml, idx) => (
                        <tr key={ml.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono text-slate-600">{idx + 1}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{ml.username}</td>
                          <td className="px-4 py-2.5 text-slate-700">{ml.displayName}</td>
                          <td className="px-4 py-2.5">
                            {ml.twoFactorEnabled ? (
                              <span className="text-emerald-700 font-bold">Enabled</span>
                            ) : (
                              <span className="text-slate-400">Off</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                ml.userLocked ? 'bg-[#e12d39] text-white' : 'bg-[#00897b] text-white'
                              }`}
                            >
                              {ml.userLocked ? 'LOCKED' : 'ACTIVE'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenResetPwTarget(ml)}
                                className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-800 text-white font-bold text-[10px]"
                              >
                                P
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenStatusTarget(ml)}
                                className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white font-bold text-[10px]"
                              >
                                CS
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMultiLogin(ml)}
                                className="p-1 rounded bg-rose-600 hover:bg-rose-700 text-white"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* REFILL BONUS LIST (Cut from Dashboard Balance) */}
          {activeSection === 'bonus_list' && (() => {
            const totalBonusCut = refillBonusRecords.reduce((s, r) => s + Number(r.bonusAmount || 0), 0);
            const totalRefillVol = refillBonusRecords.reduce((s, r) => s + Number(r.refillAmount || 0), 0);
            const uniqueClients = new Set(refillBonusRecords.map((r) => r.clientId)).size;
            const bonusOn = Boolean(bonusConfig?.refillBonusEnabled);
            const bonusPct = Number(bonusConfig?.refillBonusPercent ?? 5);
            return (
              <div className="space-y-4">
                <section className="rounded bg-white border border-emerald-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Gift className="w-4 h-4 text-[#007a6e]" />
                      <span>Every-Refill Bonus History (Deducted From Dashboard)</span>
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Jab client refill approve hota hai to bonus balance is Dashboard Desk se cut hoke client ID me credit hota hai.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                      bonusOn
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {bonusOn ? `BONUS ON (${bonusPct}%)` : 'BONUS OFF'}
                  </span>
                </section>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">Total Bonus Deducted</div>
                    <div className="text-xl font-extrabold font-mono text-rose-700 mt-1">
                      -₹{totalBonusCut.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">Total Refill Volume</div>
                    <div className="text-xl font-extrabold font-mono text-slate-900 mt-1">
                      ₹{totalRefillVol.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="rounded bg-white border border-slate-200 p-4 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">Clients Received Bonus</div>
                    <div className="text-xl font-extrabold font-mono text-[#007a6e] mt-1">
                      {uniqueClients} <span className="text-xs font-semibold text-slate-500">({refillBonusRecords.length} refills)</span>
                    </div>
                  </div>
                </div>

                <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse font-bold">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase tracking-wider text-[11px]">
                          <th className="px-3 py-3">DATE &amp; TIME</th>
                          <th className="px-3 py-3">CLIENT</th>
                          <th className="px-3 py-3">BRANCH</th>
                          <th className="px-3 py-3 text-right">REFILL</th>
                          <th className="px-3 py-3 text-center">BONUS %</th>
                          <th className="px-3 py-3 text-right">BONUS CUT</th>
                          <th className="px-3 py-3">REF / UTR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 tabular-nums">
                        {refillBonusRecords.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-500 font-bold">
                              Abhi tak koi refill bonus cut nahi hua hai.
                            </td>
                          </tr>
                        ) : (
                          refillBonusRecords.map((rec) => (
                            <tr key={rec.id} className="hover:bg-slate-50">
                              <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                                {new Date(rec.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                              </td>
                              <td className="px-3 py-3 font-mono text-slate-900">{rec.clientUsername}</td>
                              <td className="px-3 py-3 font-mono text-slate-700">{rec.branchUsername}</td>
                              <td className="px-3 py-3 text-right font-mono text-slate-900">
                                ₹{Number(rec.refillAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px]">
                                  {rec.bonusPercent}%
                                </span>
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-rose-700">
                                -₹{Number(rec.bonusAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-3 py-3 font-mono text-slate-600">{rec.reference || rec.method}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            );
          })()}
        </main>
      </div>

      {/* Autocomplete datalist for connected client usernames */}
      <datalist id="dash-client-usernames">
        {branchClients.map((c) => (
          <option key={c.id} value={c.username} />
        ))}
      </datalist>

      {/* Quick Deposit / Withdraw Modal */}
      {quickDwModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#007a6e] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-bold text-sm">
                {quickDwModal.mode === 'DEPOSIT' ? 'Deposit to' : 'Withdraw from'} {quickDwModal.client.username}
              </div>
              <button type="button" onClick={() => setQuickDwModal(null)} className="p-1 rounded hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickDwSubmit} className="p-5 space-y-3 text-xs">
              <div className="p-2.5 rounded bg-slate-50 border border-slate-200 flex justify-between">
                <span>
                  Client Bal: <strong className="font-mono">{fmt2(quickDwModal.client.chips)}</strong>
                </span>
                <span>
                  Desk Pool: <strong className="font-mono">{fmt2(deskBalance)}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount*</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={quickDwAmount || ''}
                    onChange={(e) => setQuickDwAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Method</label>
                  <select
                    value={quickDwMethod}
                    onChange={(e) => setQuickDwMethod(e.target.value as 'BANK' | 'UPI' | 'CASH')}
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                  >
                    <option value="BANK">Bank</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash Settlement</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {quickDwModal.mode === 'DEPOSIT' ? 'UTR / Reference*' : 'Payout UTR (Optional)'}
                </label>
                <input
                  type="text"
                  required={quickDwModal.mode === 'DEPOSIT' && quickDwMethod !== 'CASH'}
                  value={quickDwUtr}
                  onChange={(e) => setQuickDwUtr(e.target.value)}
                  placeholder="Enter UTR reference"
                  className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                />
              </div>
              {quickDwModal.mode === 'WITHDRAW' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Details</label>
                  <input
                    type="text"
                    value={quickDwAccountDetails}
                    onChange={(e) => setQuickDwAccountDetails(e.target.value)}
                    placeholder="Bank A/C or UPI ID"
                    className="w-full px-3 py-2 rounded border border-slate-300"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remark</label>
                <input
                  type="text"
                  value={quickDwRemark}
                  onChange={(e) => setQuickDwRemark(e.target.value)}
                  placeholder="Optional remark"
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
              </div>
              {quickDwError && (
                <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {quickDwError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickDwModal(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickDwSubmitting}
                  className="px-5 py-2 rounded bg-[#007a6e] hover:bg-[#00665c] text-white font-bold"
                >
                  {quickDwSubmitting ? 'Processing...' : `Confirm ${quickDwModal.mode}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove UTR Modal */}
      {removeUtrTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-rose-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                Remove UTR from Pending List
              </div>
              <button type="button" onClick={() => setRemoveUtrTarget(null)} className="p-1 rounded bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              Client: <strong>{removeUtrTarget.username}</strong> · UTR:{' '}
              <strong className="font-mono">{removeUtrTarget.reference}</strong> · Amount:{' '}
              <strong className="font-mono">{fmt2(removeUtrTarget.amount)}</strong>
            </div>
            <form onSubmit={handleConfirmRemoveUtr} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason</label>
                <input
                  type="text"
                  required
                  value={removeUtrReason}
                  onChange={(e) => setRemoveUtrReason(e.target.value)}
                  placeholder="Why removing this UTR?"
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRemoveUtrTarget(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={removeUtrSubmitting}
                  className="px-4 py-2 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  {removeUtrSubmitting ? 'Removing...' : 'Remove UTR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Payment Account Confirmation Modal */}
      {deletePaymentTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-3 text-xs font-bold">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-rose-700 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4" />
                <span>Delete Payment Account</span>
              </div>
              <button
                type="button"
                onClick={() => setDeletePaymentTarget(null)}
                className="p-1 rounded bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1">
              <div>Holder: {deletePaymentTarget.accountHolder || '-'}</div>
              <div>
                Bank / UPI: {deletePaymentTarget.bankName || '-'} · {deletePaymentTarget.accountNumber || deletePaymentTarget.upiId || '-'}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletePaymentTarget(null)}
                className="px-4 py-2 rounded bg-slate-100 text-slate-800 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={accountActionBusyId === deletePaymentTarget.id}
                onClick={() => void handleConfirmDeletePaymentAccount()}
                className="px-4 py-2 rounded bg-[#e11d2a] hover:bg-[#c81722] text-white font-bold"
              >
                {accountActionBusyId === deletePaymentTarget.id ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Scanner Preview Modal */}
      {qrPreviewAccount && qrPreviewAccount.scannerImage && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-3 text-xs font-bold">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#007a6e]" />
                <span>{qrPreviewAccount.accountHolder || qrPreviewAccount.bankName || 'QR Scanner'}</span>
              </div>
              <button
                type="button"
                onClick={() => setQrPreviewAccount(null)}
                className="p-1 rounded bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200 flex justify-center">
              <img
                src={qrPreviewAccount.scannerImage}
                alt="QR Scanner"
                className="w-64 h-64 object-contain bg-white rounded p-2"
              />
            </div>
            <div className="text-center font-mono text-slate-700">
              {qrPreviewAccount.upiId || qrPreviewAccount.accountNumber || '-'}
            </div>
          </div>
        </div>
      )}

      <ProfileSettingsModal
        open={profileSettingsOpen}
        account={caller}
        token={token}
        sessionExpiresAt={sessionExpiresAt}
        supports2fa={true}
        onClose={() => setProfileSettingsOpen(false)}
        onOpenChangePassword={() => setChangePwOpen(true)}
        onOpenTwoFaModal={onOpenTwoFaModal}
        onAccountUpdated={async (_acc, msg) => {
          if (msg) onShowToast(msg);
          await onRefresh();
        }}
      />

      <ChangePasswordModal
        open={changePwOpen}
        token={token}
        username={caller.username}
        onClose={() => setChangePwOpen(false)}
        onSuccess={async (msg) => {
          onShowToast(msg);
          await onRefresh();
        }}
      />
    </div>
  );
};
