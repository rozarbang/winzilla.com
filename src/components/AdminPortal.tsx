import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AccountPublic,
  AutoSettlementSummary,
  BetnexIntegrationStatus,
  BetRecord,
  BonusConfig,
  BucketStatus,
  DepositWithdrawRequest,
  DiamondIntegrationStatus,
  DomainConfig,
  GameApiConfigPublic,
  LedgerEntry,
  MatchMarket,
  NexxIntegrationStatus,
  PLTrends30d,
  RefillBonusRecord,
  SdmMultiPermission,
  SettlementRecord,
  ShortLinkItem,
  SportKey,
  UserHistoryEntry,
  UserRole,
} from '../types';
import type { PortalRoute } from '../App';
import type { CloudSyncController } from '../hooks/useCloudBackup';
import { useDoubleFingerBack } from '../hooks/useDoubleFingerBack';
import { BranchPLChart } from './BranchPLChart';
import { DashboardDeskPortal } from './DashboardDeskPortal';
import {
  ChangePasswordModal,
  ForcedPasswordChangeScreen,
  ProfileSettingsModal,
  TopRightUserMenu,
} from './SecurityModals';
import { SportArtwork } from './SportArtwork';
import { UplineDownlineTree } from './UplineDownlineTree';
import { UserProfileModal, type ProfileModalTab } from './UserProfileModal';
import { WinzillLogo } from './WinzillLogo';

type AdminView =
  | 'dashboard'
  | 'user_management'
  | 'upline_tree'
  | 'branch_hierarchy'
  | 'dw_requests'
  | 'settlement_page'
  | 'settlement_report'
  | 'bet_list'
  | 'my_statement'
  | 'user_history'
  | 'admin_statement'
  | 'user_statement'
  | 'pl_statement'
  | 'affiliate_report'
  | 'market_analysis'
  | 'game_apis'
  | 'whatsapp_link'
  | 'bonus';

interface AdminPortalProps {
  token: string | null;
  account: AccountPublic | null;
  portalRoute?: PortalRoute;
  onAuthSuccess: (token: string, account: AccountPublic) => void;
  onLogout: () => void;
  onBackToClient: () => void;
  onSwitchPortalRoute?: (target: PortalRoute) => void;
  onBootstrapRefresh: () => Promise<void>;
  cloudSync?: CloudSyncController;
  isDedicatedMasterBuild?: boolean;
}

const DASHBOARD_SPORTS: { sport: SportKey; title: string }[] = [
  { sport: 'cricket', title: 'Cricket' },
  { sport: 'football', title: 'Football' },
  { sport: 'tennis', title: 'Tennis' },
  { sport: 'horserace', title: 'Horserace' },
  { sport: 'greyhound', title: 'Greyhound' },
  { sport: 'baseball', title: 'Baseball' },
  { sport: 'basketball', title: 'Basketball' },
  { sport: 'binary', title: 'Binary' },
];

const ALL_SPORTS_META: { sport: SportKey; label: string }[] = [
  { sport: 'cricket', label: 'Cricket' },
  { sport: 'football', label: 'Football' },
  { sport: 'tennis', label: 'Tennis' },
  { sport: 'horserace', label: 'Horserace' },
  { sport: 'greyhound', label: 'Greyhound' },
  { sport: 'baseball', label: 'Baseball' },
  { sport: 'basketball', label: 'Basketball' },
  { sport: 'binary', label: 'Binary' },
  { sport: 'casino', label: 'Live Casino' },
  { sport: 'fantasy', label: 'Fantasy Sports' },
];

const ROLE_LABEL: Record<UserRole, string> = {
  SDM: 'Admin (Super Duper Master)',
  SM: 'Super Master',
  M: 'Master',
  BR: 'Branch',
  DASHBOARD: 'Dashboard Desk',
  CLIENT: 'Client',
};

const SDM_MULTI_PERMISSION_OPTIONS: { key: SdmMultiPermission; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard Page' },
  { key: 'branch_dw_monitor', label: 'All Created Dashboards · Branch Deposit & Withdraw Monitor (View-Only)' },
  { key: 'user_management', label: 'User Management' },
  { key: 'dw_queue', label: 'Deposit / Withdraw Queue & Monitor (View Only)' },
  { key: 'upline_downline', label: 'Upline / Downline Hierarchy' },
  { key: 'reports', label: 'Reports (Bet List, Statements, P/L)' },
  { key: 'risk_management', label: 'Risk Management (Market Analysis)' },
  { key: 'deposit_withdraw', label: 'Deposit / Withdraw (D/W)' },
  { key: 'password_reset', label: 'Password Reset (P)' },
  { key: 'settlement', label: 'Settling (S)' },
  { key: 'chip_summary', label: 'Chip Summary' },
  { key: 'settlement_report', label: 'Settlement Report' },
  { key: 'settlement_page', label: 'Settlement Page' },
  { key: 'auth_remove', label: 'Authenticator (2FA) Remove' },
  { key: 'client_withdraw_pw_reset', label: 'Client Withdraw Password Reset' },
  { key: 'dashboard_pw_reset', label: 'Dashboard Password Reset' },
];

const ALL_SDM_MULTI_PERMISSION_KEYS: SdmMultiPermission[] = SDM_MULTI_PERMISSION_OPTIONS.map((o) => o.key);

function generateStrongPassword(): string {
  const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowers = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const specials = '@#$!%&*';
  const all = uppers + lowers + digits + specials;
  const chars = [
    uppers[Math.floor(Math.random() * uppers.length)],
    lowers[Math.floor(Math.random() * lowers.length)],
    digits[Math.floor(Math.random() * digits.length)],
    specials[Math.floor(Math.random() * specials.length)],
  ];
  for (let i = 0; i < 6; i++) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }
  return chars.sort(() => Math.random() - 0.5).join('');
}

function getPasswordStrengthChecks(pw: string) {
  return {
    min8: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    digit: /[0-9]/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
    get ok() {
      return this.min8 && this.upper && this.lower && this.digit && this.special;
    },
  };
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  token,
  account,
  portalRoute = 'admin',
  onAuthSuccess,
  onLogout,
  onBackToClient: _onBackToClient,
  onSwitchPortalRoute,
  onBootstrapRefresh,
  cloudSync,
  isDedicatedMasterBuild: _isDedicatedMasterBuild = false,
}) => {
  const [sdmStatus, setSdmStatus] = useState<{
    loaded: boolean;
    sdmClaimed: boolean;
    envOverrideActive: boolean;
    suggestedUsername: string;
  }>({ loaded: false, sdmClaimed: true, envOverrideActive: false, suggestedUsername: 'sdmwinzilla' });

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Login Google Authenticator 2FA Challenge & Forgot SDM Password Recovery
  const [login2faChallenge, setLogin2faChallenge] = useState<{
    challengeToken: string;
    username: string;
    role: UserRole;
  } | null>(null);
  const [loginTotpCode, setLoginTotpCode] = useState('');
  const [forgotSdmOpen, setForgotSdmOpen] = useState(false);
  const [forgotSdmUsername, setForgotSdmUsername] = useState('sdmwinzilla');
  const [forgotSdmRecoveryKey, setForgotSdmRecoveryKey] = useState('');
  const [forgotSdmNewPw, setForgotSdmNewPw] = useState('');
  const [forgotSdmConfirmPw, setForgotSdmConfirmPw] = useState('');
  const [forgotSdmError, setForgotSdmError] = useState('');
  const [forgotSdmSuccess, setForgotSdmSuccess] = useState('');
  const [forgotSdmBusy, setForgotSdmBusy] = useState(false);

  // Self Change Password & Profile Settings Modal (SDM, Master & Dashboard)
  const [selfResetOpen, setSelfResetOpen] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);

  const [activeView, setActiveViewState] = useState<AdminView>('dashboard');
  const [viewHistory, setViewHistory] = useState<AdminView[]>([]);
  const setActiveView = (next: AdminView) => {
    setActiveViewState((curr) => {
      if (curr !== next) {
        setViewHistory((prev) => [...prev.slice(-15), curr]);
      }
      return next;
    });
  };
  const [openDropdown, setOpenDropdown] = useState<'user' | 'reports' | 'risk' | 'profile' | null>(null);
  const [clock, setClock] = useState(() => new Date());

  const [newsTicker, setNewsTicker] = useState('');
  const [accounts, setAccounts] = useState<AccountPublic[]>([]);
  const [uplineNodes, setUplineNodes] = useState<AccountPublic[]>([]);
  const [ownerMaster, setOwnerMaster] = useState<AccountPublic | null>(null);
  const [primaryDashboard, setPrimaryDashboard] = useState<AccountPublic | null>(null);
  const [defaultSessionExpiryMinutes, setDefaultSessionExpiryMinutes] = useState<number>(720);
  const [hasSdmRecoveryKey, setHasSdmRecoveryKey] = useState<boolean>(false);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(null);
  const [gameApis, setGameApis] = useState<GameApiConfigPublic[]>([]);
  const [betnexStatus, setBetnexStatus] = useState<BetnexIntegrationStatus | null>(null);
  const [liveGameEnvStatus, setLiveGameEnvStatus] = useState<{
    configured: boolean;
    fullyConfigured: boolean;
    hasBaseUrl: boolean;
    baseUrlHost: string;
    hasAgentId: boolean;
    hasToken: boolean;
    hasSecretKey: boolean;
    usedFallback?: {
      baseUrl: boolean;
      agentId: boolean;
      token: boolean;
      secretKey: boolean;
    };
    variableNames: string[];
  } | null>(null);
  const [betnexSyncBusy, setBetnexSyncBusy] = useState(false);
  const [betnexSyncMessage, setBetnexSyncMessage] = useState<string>('');
  const [nexxStatus, setNexxStatus] = useState<NexxIntegrationStatus | null>(null);
  const [diamondStatus, setDiamondStatus] = useState<DiamondIntegrationStatus | null>(null);
  const [diamondBusyAction, setDiamondBusyAction] = useState<'sync' | 'clear_exp' | 'force_clear_exp' | 'check_results' | 'test_score' | 'test_tv' | 'test_casino' | null>(null);
  const [confirmForceClearExp, setConfirmForceClearExp] = useState(false);
  const [diamondActionMessage, setDiamondActionMessage] = useState('');
  const [diamondTestGmid, setDiamondTestGmid] = useState('845663588');
  const [diamondDebugJson, setDiamondDebugJson] = useState('');
  const [diamondTestGType, setDiamondTestGType] = useState('teen_poison');
  const [nexxBusyAction, setNexxBusyAction] = useState<'sync' | 'whoami' | 'ggr' | null>(null);
  const [nexxActionMessage, setNexxActionMessage] = useState<string>('');
  const [nexxWhoami, setNexxWhoami] = useState<{
    your_ip: string;
    whitelist: string[];
    whitelisted: boolean;
    note: string;
  } | null>(null);
  const [nexxGgrWallet, setNexxGgrWallet] = useState<number | null>(null);
  const [copiedCallbackPath, setCopiedCallbackPath] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchMarket[]>([]);
  const [bets, setBets] = useState<BetRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [dwRequests, setDwRequests] = useState<DepositWithdrawRequest[]>([]);
  const [refillBonusRecords, setRefillBonusRecords] = useState<RefillBonusRecord[]>([]);
  const [history, setHistory] = useState<UserHistoryEntry[]>([]);
  const [plTrends30d, setPlTrends30d] = useState<PLTrends30d>({ branches: [], series: [] });
  const [lastAutoSettlementSummary, setLastAutoSettlementSummary] = useState<AutoSettlementSummary | null>(null);
  const [weeklySettleBusy, setWeeklySettleBusy] = useState(false);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [mustChangePasswordLocked, setMustChangePasswordLocked] = useState(false);

  // Master & SDM Support Phone / WhatsApp, Social & APK URL state
  const [contactWhatsappUrlDraft, setContactWhatsappUrlDraft] = useState('');
  const [supportWhatsappDraft, setSupportWhatsappDraft] = useState('');
  const [followWhatsappUrlDraft, setFollowWhatsappUrlDraft] = useState('');
  const [needHelpWhatsappUrlDraft, setNeedHelpWhatsappUrlDraft] = useState('');
  const [instagramUrlDraft, setInstagramUrlDraft] = useState('');
  const [telegramUrlDraft, setTelegramUrlDraft] = useState('');
  const [withdrawPwResetUrlDraft, setWithdrawPwResetUrlDraft] = useState('');
  const [apkDownloadUrlDraft, setApkDownloadUrlDraft] = useState('');
  const [applySupportToAll, setApplySupportToAll] = useState(true);
  const supportDirtyRef = useRef(false);
  const [supportDirty, setSupportDirtyState] = useState(false);
  const setSupportDirty = (dirty: boolean) => {
    supportDirtyRef.current = dirty;
    setSupportDirtyState(dirty);
  };
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportError, setSupportError] = useState('');
  const [branchWhatsappDrafts, setBranchWhatsappDrafts] = useState<Record<string, string>>({});
  const [branchWhatsappBusyId, setBranchWhatsappBusyId] = useState<string | null>(null);
  const [branchWhatsappError, setBranchWhatsappError] = useState('');
  const [branchWhatsappSearch, setBranchWhatsappSearch] = useState('');

  // Main Admin (SDM) Live Bonus Campaign Editor state
  const [bonusConfigDraft, setBonusConfigDraft] = useState<BonusConfig>({
    enabled: false,
    title: '',
    subtitle: '',
    bonusCode: '',
    bonusMode: 'PERCENT_DEPOSIT',
    bonusPercent: 0,
    fixedAmount: 0,
    maxBonusAmount: 0,
    minDeposit: 0,
    wagerMultiplier: 1,
    refillBonusEnabled: false,
    refillBonusPercent: 0,
  });
  const bonusDirtyRef = useRef(false);
  const [, setBonusDirtyState] = useState(false);
  const setBonusDirty = (dirty: boolean) => {
    bonusDirtyRef.current = dirty;
    setBonusDirtyState(dirty);
  };
  const [bonusBusy, setBonusBusy] = useState(false);
  const [bonusError, setBonusError] = useState('');
  const [bonusListSearch, setBonusListSearch] = useState('');
  const [bonusDateFrom, setBonusDateFrom] = useState('');
  const [bonusDateTo, setBonusDateTo] = useState('');
  const [bonusStatusFilter, setBonusStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SETTLED'>('ALL');
  const [bonusBranchFilter, setBonusBranchFilter] = useState('ALL');
  const [bonusSettleNote, setBonusSettleNote] = useState('');
  const [bonusSettleConfirmOpen, setBonusSettleConfirmOpen] = useState(false);
  const [bonusSettleBusyKey, setBonusSettleBusyKey] = useState<string | null>(null);
  const [bonusRedeemedEnabled, setBonusRedeemedEnabled] = useState(false);
  const [affCommEnabled, setAffCommEnabled] = useState(false);
  const [metricsToggleBusy, setMetricsToggleBusy] = useState<'bonus' | 'aff' | null>(null);

  // Main Admin (SDM) Live Domain, Backup Mirrors & Short Link Manager state
  const [domainConfigDraft, setDomainConfigDraft] = useState<DomainConfig>({
    primaryClientUrl: '',
    primaryMasterUrl: '',
    backupDomains: [],
    activeDomainNote: '',
    shortLinks: [],
  });
  const domainDirtyRef = useRef(false);
  const [domainDirty, setDomainDirtyState] = useState(false);
  const setDomainDirty = (dirty: boolean) => {
    domainDirtyRef.current = dirty;
    setDomainDirtyState(dirty);
  };
  const [domainBusy, setDomainBusy] = useState(false);
  const [domainError, setDomainError] = useState('');
  const [newBackupDomainInput, setNewBackupDomainInput] = useState('');
  const [newShortSlug, setNewShortSlug] = useState('');
  const [newShortLabel, setNewShortLabel] = useState('');
  const [newShortTargetType, setNewShortTargetType] = useState<'INTERNAL' | 'URL'>('INTERNAL');
  const [newShortTarget, setNewShortTarget] = useState('/c');
  const [copiedDomainKey, setCopiedDomainKey] = useState<string | null>(null);

  // Manage Sport / Game API Drawer
  const [managingSport, setManagingSport] = useState<SportKey | null>(null);
  const [apiForm, setApiForm] = useState({
    enabled: true,
    endpointUrl: '',
    authType: 'bearer' as 'none' | 'bearer' | 'header' | 'query',
    authHeaderName: 'Authorization',
    apiKey: '',
    pollIntervalSec: 5,
    dataPath: 'data',
  });
  const [apiTestResult, setApiTestResult] = useState<{ ok: boolean; text: string; preview?: string } | null>(null);
  const [apiSaving, setApiSaving] = useState(false);
  const [apiTesting, setApiTesting] = useState(false);

  // Add Match quick form inside Manage Sport
  const [newMatchTitle, setNewMatchTitle] = useState('');
  const [newMatchLeague, setNewMatchLeague] = useState('');
  const [newMatchRunnerA, setNewMatchRunnerA] = useState('');
  const [newMatchRunnerB, setNewMatchRunnerB] = useState('');

  // Create Account / Master / Dashboard Desk / Multi-Login Modal
  const [createAccountOpen, setCreateAccountOpen] = useState(false);
  const [createMultiParentId, setCreateMultiParentId] = useState<string>('');
  const [createSdmMultiMode, setCreateSdmMultiMode] = useState(false);
  const [newAccForm, setNewAccForm] = useState({
    username: '',
    displayName: '',
    password: '',
    role: 'M' as UserRole,
    parentId: '',
    branchName: '',
    branchCode: '',
    bucketStatus: 'OPEN' as BucketStatus,
    chips: 500000,
    creditLimit: 500000,
    commissionPct: 2,
    partnershipPct: 50,
    enabledSports: ALL_SPORTS_META.map((s) => s.sport) as SportKey[],
  });
  const [createMasterConnectMode, setCreateMasterConnectMode] = useState<'NONE' | 'CREATE_NEW' | 'CONNECT_EXISTING'>('NONE');
  const [connectDashUsername, setConnectDashUsername] = useState('');
  const [connectDashPassword, setConnectDashPassword] = useState('');
  const [createShowPw, setCreateShowPw] = useState(false);
  const [createDashShowPw, setCreateDashShowPw] = useState(false);
  const [connectExistingDashId, setConnectExistingDashId] = useState('');
  const [createAccError, setCreateAccError] = useState('');

  // SDM Connect / Switch Master Modal for any Primary Dashboard Desk
  const [connectMasterModalTarget, setConnectMasterModalTarget] = useState<AccountPublic | null>(null);
  const [connectMasterSelectedId, setConnectMasterSelectedId] = useState('');
  const [connectMasterBusy, setConnectMasterBusy] = useState(false);
  const [connectMasterError, setConnectMasterError] = useState('');

  // Unlimited Chips Mint Modal (Admin SDM Only)
  const [mintOpen, setMintOpen] = useState(false);
  const [mintTargetId, setMintTargetId] = useState('');
  const [mintAmount, setMintAmount] = useState(10000000);
  const [mintError, setMintError] = useState('');

  // Chip Transfer Modal (D / W)
  const [chipModalTarget, setChipModalTarget] = useState<AccountPublic | null>(null);
  const [chipAction, setChipAction] = useState<'DEPOSIT' | 'WITHDRAW'>('DEPOSIT');
  const [chipWithdrawTo, setChipWithdrawTo] = useState<'OWNER' | 'SDM'>('OWNER');
  const [chipAmount, setChipAmount] = useState(0);
  const [chipRemark, setChipRemark] = useState('');
  const [chipCallerPw, setChipCallerPw] = useState('');
  const [chipShowPw, setChipShowPw] = useState(false);
  const [chipError, setChipError] = useState('');

  // Settlement Modal (S)
  const [settleTarget, setSettleTarget] = useState<AccountPublic | null>(null);
  const [settleAmount, setSettleAmount] = useState(0);
  const [settleMethod, setSettleMethod] = useState<'CASH' | 'BANK' | 'CHIP_ADJUSTMENT'>('CHIP_ADJUSTMENT');
  const [settleRemark, setSettleRemark] = useState('');
  const [settleCallerPw, setSettleCallerPw] = useState('');
  const [settleShowPw, setSettleShowPw] = useState(false);
  const [settleError, setSettleError] = useState('');

  // Match-level settlement selection & panel-isolated auto-hiding toast
  const [matchWinnerMap, setMatchWinnerMap] = useState<Record<string, string>>({});
  const [maSportFilter, setMaSportFilter] = useState<'all' | SportKey>('all');
  const [maSelectedMatchId, setMaSelectedMatchId] = useState<string | null>(null);
  const [maDetailTab, setMaDetailTab] = useState<'BOOK' | 'BETS'>('BOOK');
  const [maExpandedPanel, setMaExpandedPanel] = useState<
    Record<string, 'USER_BOOK' | 'BOOK' | 'BETS' | null>
  >({});
  const [maStreamOpen, setMaStreamOpen] = useState(false);
  const [userBookModalMarket, setUserBookModalMarket] = useState<{
    match: MatchMarket;
    title: string;
    bets: BetRecord[];
    runners: string[];
  } | null>(null);
  const [userBookSearch, setUserBookSearch] = useState('');
  const [betsModalMarket, setBetsModalMarket] = useState<{
    match: MatchMarket;
    title: string;
    bets: BetRecord[];
  } | null>(null);
  const [modalSettleSessionKey, setModalSettleSessionKey] = useState('');
  const [modalSettleInput, setModalSettleInput] = useState('');
  const [modalSettleWinner, setModalSettleWinner] = useState('');
  const [modalSettleBusy, setModalSettleBusy] = useState(false);
  const [modalSettleError, setModalSettleError] = useState('');

  const currentPanelScope: 'SDM' | 'MASTER' | 'DASHBOARD' =
    account?.role === 'DASHBOARD' ? 'DASHBOARD' : account?.role === 'SDM' ? 'SDM' : 'MASTER';
  const [scopedToast, setScopedToast] = useState<{
    text: string;
    scope: 'SDM' | 'MASTER' | 'DASHBOARD';
    id: number;
  } | null>(null);
  const setAdminToast = (msg: string | null) => {
    if (!msg) {
      setScopedToast(null);
      return;
    }
    setScopedToast({ text: msg, scope: currentPanelScope, id: Date.now() + Math.random() });
  };
  const adminToast =
    scopedToast && scopedToast.scope === currentPanelScope ? scopedToast.text : null;

  useEffect(() => {
    if (!scopedToast) return;
    const timer = setTimeout(() => {
      setScopedToast((prev) => (prev && prev.id === scopedToast.id ? null : prev));
    }, 2200);
    return () => clearTimeout(timer);
  }, [scopedToast]);

  useEffect(() => {
    setScopedToast(null);
  }, [account?.id, currentPanelScope]);

  // History Modal for Settlement row
  const [historyModalUser, setHistoryModalUser] = useState<AccountPublic | null>(null);

  // Settlement Report Date Range Filter
  const [settlementDateFrom, setSettlementDateFrom] = useState('');
  const [settlementDateTo, setSettlementDateTo] = useState('');

  // Edit News Modal
  const [editNewsOpen, setEditNewsOpen] = useState(false);
  const [newsDraft, setNewsDraft] = useState('');

  // Password Reset Modal (P button)
  const [resetPwTarget, setResetPwTarget] = useState<AccountPublic | null>(null);
  const [resetPwValue, setResetPwValue] = useState('');
  const [resetPwShowNew, setResetPwShowNew] = useState(false);
  const [resetPwCallerPw, setResetPwCallerPw] = useState('');
  const [resetPwError, setResetPwError] = useState('');

  // Client Withdraw Password Reset Modal (SDM / Authorized Multi-Login)
  const [resetWdrPwTarget, setResetWdrPwTarget] = useState<AccountPublic | null>(null);
  const [resetWdrPwMode, setResetWdrPwMode] = useState<'CLEAR' | 'SET'>('SET');
  const [resetWdrPwNew, setResetWdrPwNew] = useState('');
  const [resetWdrPwShowNew, setResetWdrPwShowNew] = useState(false);
  const [resetWdrPwCallerPw, setResetWdrPwCallerPw] = useState('');
  const [resetWdrPwError, setResetWdrPwError] = useState('');
  const [resetWdrPwBusy, setResetWdrPwBusy] = useState(false);

  // SDM Multi-Login Permissions (Create & Edit Access)
  const [createSdmMultiPerms, setCreateSdmMultiPerms] = useState<SdmMultiPermission[]>([...ALL_SDM_MULTI_PERMISSION_KEYS]);
  const [editPermsTarget, setEditPermsTarget] = useState<AccountPublic | null>(null);
  const [editPermsDraft, setEditPermsDraft] = useState<SdmMultiPermission[]>([]);
  const [editPermsBusy, setEditPermsBusy] = useState(false);
  const [editPermsError, setEditPermsError] = useState('');

  // Change Status Modal (CS button)
  const [lockModalTarget, setLockModalTarget] = useState<AccountPublic | null>(null);
  const [statusSelectValue, setStatusSelectValue] = useState<
    'ACTIVE' | 'USER_LOCKED' | 'BET_LOCKED' | 'BOTH_LOCKED'
  >('ACTIVE');
  const [statusCallerPw, setStatusCallerPw] = useState('');
  const [statusRemark, setStatusRemark] = useState('');
  const [statusError, setStatusError] = useState('');

  // User Profile Inspector Modal (Eye button)
  const [profileInspector, setProfileInspector] = useState<{
    user: AccountPublic;
    tab: ProfileModalTab;
  } | null>(null);

  // Delete User Modal
  const [deleteTarget, setDeleteTarget] = useState<AccountPublic | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Drilldown inspection in User Management
  const [inspectParentId, setInspectParentId] = useState<string | null>(null);

  // Filters in User Management & Reports
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [clientSignupFilter, setClientSignupFilter] = useState<'ALL' | 'SIGNUP' | 'MANUAL'>('ALL');
  const [betStatusFilter, setBetStatusFilter] = useState<'ALL' | BetRecord['status']>('ALL');
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('ALL');
  const [userSortField, setUserSortField] = useState<
    | 'username'
    | 'chips'
    | 'downlevelBalance'
    | 'clientDownlineChips'
    | 'myPL'
    | 'uplinkPL'
    | 'settlementBalance'
    | 'bonusRedeemed'
    | 'affComm'
    | 'exposure'
  >('chips');
  const [userSortDir, setUserSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleUserSort = (
    field:
      | 'username'
      | 'chips'
      | 'downlevelBalance'
      | 'clientDownlineChips'
      | 'myPL'
      | 'uplinkPL'
      | 'settlementBalance'
      | 'bonusRedeemed'
      | 'affComm'
      | 'exposure'
  ) => {
    if (userSortField === field) {
      setUserSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setUserSortField(field);
      setUserSortDir(field === 'username' ? 'asc' : 'desc');
    }
  };

  // Google Authenticator (2FA) Setup Modal & SDM Session / Recovery Modals
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [twoFaSetup, setTwoFaSetup] = useState<{
    secret: string;
    otpauthUri: string;
    qrDataUrl: string;
  } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaPassword, setTwoFaPassword] = useState('');
  const [twoFaError, setTwoFaError] = useState('');
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [twoFaCopied, setTwoFaCopied] = useState(false);

  const [sessionModalTarget, setSessionModalTarget] = useState<AccountPublic | null>(null);
  const [sessionExpiryDraft, setSessionExpiryDraft] = useState<string>('');
  const [sessionForceExpire, setSessionForceExpire] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionError, setSessionError] = useState('');

  const [sdmPolicyOpen, setSdmPolicyOpen] = useState(false);
  const [sdmGlobalExpiryDraft, setSdmGlobalExpiryDraft] = useState<number>(720);
  const [sdmRecoveryPw, setSdmRecoveryPw] = useState('');
  const [sdmGeneratedRecoveryKey, setSdmGeneratedRecoveryKey] = useState('');
  const [sdmPolicyBusy, setSdmPolicyBusy] = useState(false);
  const [sdmPolicyError, setSdmPolicyError] = useState('');
  const [sdm2faSearch, setSdm2faSearch] = useState('');
  const [sdm2faFilter, setSdm2faFilter] = useState<'ALL' | 'MASTERS' | 'DASHBOARDS' | 'ACTIVE_ONLY'>('ALL');
  const [sdmRemoveAllBusy, setSdmRemoveAllBusy] = useState(false);
  const [sdmRemoveAllConfirm, setSdmRemoveAllConfirm] = useState<
    'ALL_MASTERS_DASHBOARDS' | 'MASTERS' | 'DASHBOARDS' | null
  >(null);

  const isAdminRoot = account?.role === 'SDM';
  const isDashboardDesk = account?.role === 'DASHBOARD';
  const isMultiLoginStaff = Boolean(account?.isMultiLogin);
  const isPrimarySdm = Boolean(account?.role === 'SDM' && !account?.isMultiLogin);
  const hasSdmPerm = (perm: SdmMultiPermission): boolean => {
    if (!account || account.role !== 'SDM') return false;
    if (!account.isMultiLogin) return true;
    if (!Array.isArray(account.sdmPermissions)) return true;
    return account.sdmPermissions.includes(perm);
  };
  const isMasterRole = Boolean(
    account && account.role !== 'SDM' && account.role !== 'DASHBOARD' && account.role !== 'CLIENT'
  );

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const isViewAllowedForSdmMulti = (view: AdminView): boolean => {
    if (!isAdminRoot || !isMultiLoginStaff) return true;
    switch (view) {
      case 'dashboard':
        return hasSdmPerm('dashboard');
      case 'user_management':
        return hasSdmPerm('user_management');
      case 'upline_tree':
        return hasSdmPerm('upline_downline');
      case 'dw_requests':
        return hasSdmPerm('dw_queue') || hasSdmPerm('branch_dw_monitor');
      case 'settlement_page':
        return hasSdmPerm('settlement_page') || hasSdmPerm('settlement');
      case 'settlement_report':
        return hasSdmPerm('settlement_report') || hasSdmPerm('reports');
      case 'bet_list':
      case 'my_statement':
      case 'user_history':
      case 'admin_statement':
      case 'user_statement':
      case 'pl_statement':
      case 'affiliate_report':
        return hasSdmPerm('reports');
      case 'market_analysis':
        return hasSdmPerm('risk_management');
      case 'bonus':
        return hasSdmPerm('dashboard');
      case 'branch_hierarchy':
      case 'game_apis':
      case 'whatsapp_link':
        return isPrimarySdm;
      default:
        return false;
    }
  };

  const firstAllowedSdmMultiView = useMemo<AdminView | null>(() => {
    const order: AdminView[] = [
      'dashboard',
      'user_management',
      'dw_requests',
      'upline_tree',
      'settlement_page',
      'settlement_report',
      'bet_list',
      'market_analysis',
    ];
    for (const v of order) {
      if (isViewAllowedForSdmMulti(v)) return v;
    }
    return null;
  }, [account, isAdminRoot, isMultiLoginStaff, isPrimarySdm]);

  useEffect(() => {
    if (!account) return;
    if (isDashboardDesk) {
      if (activeView !== 'dashboard' && activeView !== 'dw_requests') {
        setActiveView('dashboard');
      }
    } else if (!isAdminRoot) {
      if (activeView === 'settlement_page') {
        setActiveView('settlement_report');
      } else if (
        activeView === 'branch_hierarchy' ||
        activeView === 'game_apis' ||
        activeView === 'dw_requests' ||
        activeView === 'whatsapp_link'
      ) {
        setActiveView('dashboard');
      }
    } else if (isMultiLoginStaff) {
      if (!isViewAllowedForSdmMulti(activeView) && firstAllowedSdmMultiView && firstAllowedSdmMultiView !== activeView) {
        setActiveView(firstAllowedSdmMultiView);
      }
    }
  }, [account, isAdminRoot, isDashboardDesk, isMultiLoginStaff, activeView, firstAllowedSdmMultiView]);

  useEffect(() => {
    if (!token) {
      fetch('/api/auth/sdm-status')
        .then((r) => r.json())
        .then((d) => {
          setSdmStatus({
            loaded: true,
            sdmClaimed: Boolean(d.sdmClaimed),
            envOverrideActive: Boolean(d.envOverrideActive),
            suggestedUsername: d.suggestedUsername || 'sdmwinzilla',
          });
          if (!d.sdmClaimed && !d.envOverrideActive) {
            setLoginUsername(d.suggestedUsername || 'sdmwinzilla');
          }
        })
        .catch(() => {
          setSdmStatus((prev) => ({ ...prev, loaded: true }));
        });
    }
  }, [token]);

  // Mass-Settle Branch Modal (Quick-Action on Branch Summary Cards)
  const [massSettleBranch, setMassSettleBranch] = useState<{
    branch: AccountPublic;
    activeUsers: number;
    totalUsers: number;
    currentBalance: number;
    totalExposure: number;
    openBetsCount: number;
    unsettledCount: number;
    totalUnsettled: number;
  } | null>(null);
  const [massSettleMethod, setMassSettleMethod] = useState<'CASH' | 'BANK' | 'CHIP_ADJUSTMENT'>('CASH');
  const [massSettleRemark, setMassSettleRemark] = useState('');
  const [massSettleVoidOpen, setMassSettleVoidOpen] = useState(false);
  const [massSettleError, setMassSettleError] = useState('');
  const [massSettleBusy, setMassSettleBusy] = useState(false);

  const [processingDwId, setProcessingDwId] = useState<string | null>(null);
  const [dashDwFilter, setDashDwFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [dashDwTypeFilter, setDashDwTypeFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW'>('ALL');
  const [dwQueueTypeFilter, setDwQueueTypeFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW'>('ALL');
  const [dwQueueStatusFilter, setDwQueueStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [dwBranchFilter, setDwBranchFilter] = useState<string>('ALL');
  const [dwFromDate, setDwFromDate] = useState('');
  const [dwToDate, setDwToDate] = useState('');
  const [dwActionModal, setDwActionModal] = useState<{
    req: DepositWithdrawRequest;
    decision: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [dwActionReason, setDwActionReason] = useState('');
  const [dwActionPayoutUtr, setDwActionPayoutUtr] = useState('');
  const [dwActionError, setDwActionError] = useState('');
  const [dwSlipPreview, setDwSlipPreview] = useState<{
    username: string;
    amount: number;
    reference: string;
    slipImage: string;
  } | null>(null);

  const loadOverview = async (authTok: string, silent = false) => {
    if (!silent) setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${authTok}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setMustChangePasswordLocked(Boolean(data.mustChangePasswordLocked || data.caller?.mustChangePassword));
        setNewsTicker(data.newsTicker || '');
        if (!silent) {
          setNewsDraft(data.newsTicker || '');
        }
        if (!supportDirtyRef.current) {
          if (data.caller?.role === 'SDM') {
            setContactWhatsappUrlDraft(data.siteSupport?.contactWhatsappUrl || '');
            setSupportWhatsappDraft(data.siteSupport?.supportWhatsapp || '');
            setFollowWhatsappUrlDraft(data.siteSupport?.followWhatsappUrl || '');
            setNeedHelpWhatsappUrlDraft(data.siteSupport?.needHelpWhatsappUrl || '');
            setInstagramUrlDraft(data.siteSupport?.instagramUrl || '');
            setTelegramUrlDraft(data.siteSupport?.telegramUrl || '');
            setWithdrawPwResetUrlDraft(data.siteSupport?.withdrawPasswordResetUrl || '');
            setApkDownloadUrlDraft(data.siteSupport?.apkDownloadUrl || '');
          } else if (data.caller) {
            setContactWhatsappUrlDraft(
              data.siteSupport?.contactWhatsappUrl || data.caller.supportPhone || data.siteSupport?.supportPhone || ''
            );
            setSupportWhatsappDraft(data.caller.supportWhatsapp || data.siteSupport?.supportWhatsapp || '');
          }
        }
        if (data.bonusConfig && !bonusDirtyRef.current) {
          setBonusConfigDraft(data.bonusConfig);
        }
        setBonusRedeemedEnabled(Boolean(data.bonusRedeemedEnabled));
        setAffCommEnabled(Boolean(data.affCommEnabled));
        if (data.domainConfig && !domainDirtyRef.current) {
          setDomainConfigDraft(data.domainConfig);
        }
        setAccounts(data.accounts || []);
        setUplineNodes(data.uplineNodes || []);
        setOwnerMaster(data.ownerMaster || null);
        setPrimaryDashboard(data.primaryDashboard || null);
        if (typeof data.defaultSessionExpiryMinutes === 'number') {
          setDefaultSessionExpiryMinutes(data.defaultSessionExpiryMinutes);
        }
        if (typeof data.hasSdmRecoveryKey === 'boolean') {
          setHasSdmRecoveryKey(data.hasSdmRecoveryKey);
        }
        if (typeof data.sessionExpiresAt === 'number') {
          setSessionExpiresAt(data.sessionExpiresAt);
        }
        setGameApis(data.gameApis || []);
        setMatches(data.matches || []);
        setBets(data.bets || []);
        setLedger(data.ledger || []);
        setSettlements(data.settlements || []);
        setDwRequests(data.dwRequests || []);
        setRefillBonusRecords(data.refillBonusRecords || []);
        setHistory(data.history || []);
        if (Array.isArray(data.accounts)) {
          setBranchWhatsappDrafts((prev) => {
            const next = { ...prev };
            for (const acc of data.accounts as AccountPublic[]) {
              if ((acc.role === 'SM' || acc.role === 'M' || acc.role === 'BR') && next[acc.id] === undefined) {
                next[acc.id] = acc.supportWhatsapp || '';
              }
            }
            return next;
          });
        }
        if (data.plTrends30d) {
          setPlTrends30d(data.plTrends30d);
        }
        if (data.lastAutoSettlementSummary) {
          setLastAutoSettlementSummary(data.lastAutoSettlementSummary);
        }
        if (typeof data.dbRevision === 'number') {
          cloudSync?.notifyRevision(data.dbRevision);
        }
        if (data.caller?.role === 'SDM') {
          fetch('/api/admin/betnex/status', {
            headers: { Authorization: `Bearer ${authTok}` },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((st) => {
              if (st) setBetnexStatus(st);
            })
            .catch(() => {});
          fetch('/api/admin/game-api-env/status', {
            headers: { Authorization: `Bearer ${authTok}` },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((st) => {
              if (st) setLiveGameEnvStatus(st);
            })
            .catch(() => {});
          fetch('/api/admin/nexx/status', {
            headers: { Authorization: `Bearer ${authTok}` },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((st) => {
              if (st) setNexxStatus(st);
            })
            .catch(() => {});
          fetch('/api/admin/diamond/status', {
            headers: { Authorization: `Bearer ${authTok}` },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((st) => {
              if (st) setDiamondStatus(st);
            })
            .catch(() => {});
        }
      }
    } finally {
      if (!silent) setLoadingOverview(false);
    }
  };

  const handleSyncNexxCatalog = async () => {
    if (!token) return;
    setNexxBusyAction('sync');
    setNexxActionMessage('');
    try {
      const res = await fetch('/api/admin/nexx/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        providersCount?: number;
        gamesCount?: number;
        error?: string;
      } | null;
      if (!res.ok || (data?.error && !data?.providersCount && !data?.gamesCount)) {
        setNexxActionMessage(data?.error || 'Failed to sync Nexx providers & games.');
      } else {
        setNexxActionMessage(
          `Synced ${data?.providersCount ?? 0} providers and ${data?.gamesCount ?? 0} live games.`
        );
      }
      const stRes = await fetch('/api/admin/nexx/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (stRes.ok) {
        setNexxStatus((await stRes.json()) as NexxIntegrationStatus);
      }
    } finally {
      setNexxBusyAction(null);
    }
  };

  const handleCheckNexxWhoami = async () => {
    if (!token) return;
    setNexxBusyAction('whoami');
    setNexxActionMessage('');
    try {
      const res = await fetch('/api/admin/nexx/whoami', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        your_ip?: string;
        whitelist?: string[];
        whitelisted?: boolean;
        note?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setNexxActionMessage(data?.error || 'Could not check server IP.');
        return;
      }
      setNexxWhoami({
        your_ip: data.your_ip || '',
        whitelist: data.whitelist || [],
        whitelisted: Boolean(data.whitelisted),
        note: data.note || '',
      });
      setNexxActionMessage(
        `Server IP: ${data.your_ip || 'unknown'} · ${data.whitelisted ? 'Whitelisted' : 'Not whitelisted yet'}`
      );
    } finally {
      setNexxBusyAction(null);
    }
  };

  const handleCheckNexxGgr = async () => {
    if (!token) return;
    setNexxBusyAction('ggr');
    setNexxActionMessage('');
    try {
      const res = await fetch('/api/admin/nexx/ggr-balance', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        wallet?: number;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setNexxActionMessage(data?.error || 'Could not fetch GGR wallet balance.');
        return;
      }
      setNexxGgrWallet(Number(data.wallet ?? 0));
      setNexxActionMessage(`GGR Prepaid Wallet Balance: ${Number(data.wallet ?? 0).toLocaleString('en-IN')}`);
    } finally {
      setNexxBusyAction(null);
    }
  };

  const handleSyncBetnexProviders = async () => {
    if (!token) return;
    setBetnexSyncBusy(true);
    setBetnexSyncMessage('');
    try {
      const res = await fetch('/api/admin/betnex/sync-providers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        count?: number;
        error?: string;
      } | null;
      if (data?.error && !data?.count) {
        setBetnexSyncMessage(data.error);
      } else {
        setBetnexSyncMessage(`Synced ${data?.count ?? 0} active providers from BETNEX.`);
      }
    } finally {
      setBetnexSyncBusy(false);
    }
  };

  const handleSaveSupportSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSupportError('');
    setSupportBusy(true);
    try {
      const res = await fetch('/api/admin/support-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contactWhatsappUrl: contactWhatsappUrlDraft.trim(),
          supportWhatsapp: supportWhatsappDraft.trim(),
          ...(isAdminRoot
            ? {
                followWhatsappUrl: followWhatsappUrlDraft.trim(),
                needHelpWhatsappUrl: needHelpWhatsappUrlDraft.trim(),
                instagramUrl: instagramUrlDraft.trim(),
                telegramUrl: telegramUrlDraft.trim(),
                withdrawPasswordResetUrl: withdrawPwResetUrlDraft.trim(),
                apkDownloadUrl: apkDownloadUrlDraft.trim(),
                applyToAllClients: applySupportToAll,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSupportError(data.error || 'Unable to save support settings.');
      } else {
        setSupportDirty(false);
        if (data.siteSupport) {
          setContactWhatsappUrlDraft(data.siteSupport.contactWhatsappUrl || '');
          setSupportWhatsappDraft(data.siteSupport.supportWhatsapp || '');
          if (isAdminRoot) {
            setFollowWhatsappUrlDraft(data.siteSupport.followWhatsappUrl || '');
            setNeedHelpWhatsappUrlDraft(data.siteSupport.needHelpWhatsappUrl || '');
            setInstagramUrlDraft(data.siteSupport.instagramUrl || '');
            setTelegramUrlDraft(data.siteSupport.telegramUrl || '');
            setWithdrawPwResetUrlDraft(data.siteSupport.withdrawPasswordResetUrl || '');
            setApkDownloadUrlDraft(data.siteSupport.apkDownloadUrl || '');
          }
        }
        if (data.account) {
          onAuthSuccess(token, data.account);
        }
        await loadOverview(token);
        await onBootstrapRefresh();
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            const ch = new BroadcastChannel('winzilla-bootstrap');
            ch.postMessage('refresh');
            ch.close();
          }
        } catch {
          // Ignore BroadcastChannel unavailability
        }
        cloudSync?.syncNow();
        setAdminToast(
          isAdminRoot
            ? 'All WhatsApp, Social & Withdraw PW Reset links are LIVE now on the Client page!'
            : 'Branch Customer Support Link updated for your clients.'
        );
      }
    } catch {
      setSupportError('Network error while saving support settings.');
    } finally {
      setSupportBusy(false);
    }
  };

  const handleSaveBranchWhatsapp = async (branch: AccountPublic) => {
    if (!token || !isAdminRoot) return;
    setBranchWhatsappError('');
    setBranchWhatsappBusyId(branch.id);
    const linkVal = (branchWhatsappDrafts[branch.id] ?? branch.supportWhatsapp ?? '').trim();
    try {
      const res = await fetch(`/api/admin/branches/${encodeURIComponent(branch.id)}/whatsapp-support`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          supportWhatsapp: linkVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBranchWhatsappError(data.error || `Unable to update WhatsApp link for ${branch.username}.`);
      } else {
        const updatedWa = data.branch?.supportWhatsapp || '';
        setBranchWhatsappDrafts((prev) => ({ ...prev, [branch.id]: updatedWa }));
        await loadOverview(token);
        await onBootstrapRefresh();
        cloudSync?.syncNow();
        setAdminToast(
          updatedWa
            ? `${branch.username} WhatsApp Support ACTIVE! All clients under ${branch.username} now see this link.`
            : `${branch.username} WhatsApp Support cleared (clients will use Site Default).`
        );
      }
    } catch {
      setBranchWhatsappError('Network error while updating branch WhatsApp link.');
    } finally {
      setBranchWhatsappBusyId(null);
    }
  };

  const handleSaveBonusConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdminRoot) return;
    setBonusError('');
    setBonusBusy(true);
    try {
      const res = await fetch('/api/admin/bonus-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bonusConfigDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        setBonusError(data.error || 'Unable to save bonus settings.');
      } else {
        setBonusDirty(false);
        if (data.bonusConfig) setBonusConfigDraft(data.bonusConfig);
        await loadOverview(token);
        await onBootstrapRefresh();
        cloudSync?.syncNow();
        setAdminToast(
          `Bonus settings saved (${data.bonusConfig?.enabled ? 'ON' : 'CLOSED'} · Refill ${data.bonusConfig?.refillBonusEnabled ? `ON ${data.bonusConfig?.refillBonusPercent}%` : 'OFF'}).`
        );
      }
    } catch {
      setBonusError('Network error while saving bonus campaign.');
    } finally {
      setBonusBusy(false);
    }
  };

  const handleSettleRefillBonus = async (opts: { recordId?: string; recordIds?: string[]; key: string }) => {
    if (!token || !isAdminRoot) return;
    setBonusError('');
    setBonusSettleBusyKey(opts.key);
    try {
      const res = await fetch('/api/admin/bonus/settle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(opts.recordId ? { recordId: opts.recordId } : {}),
          ...(opts.recordIds ? { recordIds: opts.recordIds } : {}),
          note: bonusSettleNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBonusError(data.error || 'Unable to settle active bonus.');
      } else {
        setBonusSettleConfirmOpen(false);
        setBonusSettleNote('');
        if (Array.isArray(data.refillBonusRecords)) {
          setRefillBonusRecords(data.refillBonusRecords);
        }
        await loadOverview(token);
        cloudSync?.syncNow();
        setAdminToast(
          `Settled ${Number(data.settledCount || 0)} active bonus(es) totaling ₹${Number(data.settledAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
        );
      }
    } catch {
      setBonusError('Network error while settling bonus.');
    } finally {
      setBonusSettleBusyKey(null);
    }
  };

  const handleSettlePromoBonus = async (accountId?: string) => {
    if (!token || !isAdminRoot) return;
    setBonusError('');
    setBonusSettleBusyKey(accountId ? `promo:${accountId}` : 'promo:ALL');
    try {
      const res = await fetch('/api/admin/bonus/settle-promo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(accountId ? { accountId } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setBonusError(data.error || 'Unable to settle active promo bonus.');
      } else {
        await loadOverview(token);
        cloudSync?.syncNow();
        setAdminToast(
          `Manually settled ${Number(data.settledCount || 0)} active promo bonus(es) (₹${Number(data.settledAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} credited).`
        );
      }
    } catch {
      setBonusError('Network error while settling promo bonus.');
    } finally {
      setBonusSettleBusyKey(null);
    }
  };

  const handleToggleMetricCounter = async (
    metric: 'bonusRedeemedEnabled' | 'affCommEnabled',
    nextVal: boolean
  ) => {
    if (!token || !isAdminRoot) return;
    setMetricsToggleBusy(metric === 'bonusRedeemedEnabled' ? 'bonus' : 'aff');
    try {
      const res = await fetch('/api/admin/metrics-toggles', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ [metric]: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminToast(data.error || 'Unable to update counter status.');
      } else {
        setBonusRedeemedEnabled(Boolean(data.bonusRedeemedEnabled));
        setAffCommEnabled(Boolean(data.affCommEnabled));
        await loadOverview(token);
        cloudSync?.syncNow();
        setAdminToast(
          metric === 'bonusRedeemedEnabled'
            ? `Bonus Redeemed ${data.bonusRedeemedEnabled ? 'ON (Active · Counting Started)' : 'OFF (Reset to 0.00)'}.`
            : `Aff Comm ${data.affCommEnabled ? 'ON (Active · Counting Started)' : 'OFF (Reset to 0.00)'}.`
        );
      }
    } catch {
      setAdminToast('Network error while toggling counter.');
    } finally {
      setMetricsToggleBusy(null);
    }
  };

  const handleCopyDomainLink = (text: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && text) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          setCopiedDomainKey(key);
          setTimeout(() => setCopiedDomainKey(null), 1800);
        })
        .catch(() => {});
    }
  };

  const saveDomainConfigToServer = async (nextConfig: DomainConfig, toastMsg: string): Promise<boolean> => {
    if (!token || !isAdminRoot) return false;
    setDomainError('');
    setDomainBusy(true);
    try {
      const res = await fetch('/api/admin/domain-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(nextConfig),
      });
      const data = await res.json();
      if (!res.ok) {
        setDomainError(data.error || 'Unable to save domain & short link settings.');
        return false;
      }
      setDomainDirty(false);
      if (data.domainConfig) setDomainConfigDraft(data.domainConfig);
      await loadOverview(token);
      await onBootstrapRefresh();
      cloudSync?.syncNow();
      setAdminToast(toastMsg);
      return true;
    } catch {
      setDomainError('Network error while saving domain settings.');
      return false;
    } finally {
      setDomainBusy(false);
    }
  };

  const handleSaveDomainConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDomainConfigToServer(
      domainConfigDraft,
      'Live Domain, Backup Mirrors & Short Links saved and published across the site!'
    );
  };

  const handleAddBackupMirror = async () => {
    const raw = newBackupDomainInput.trim();
    if (!raw) return;
    const nextBackups = [...domainConfigDraft.backupDomains, raw];
    const ok = await saveDomainConfigToServer(
      { ...domainConfigDraft, backupDomains: nextBackups },
      `Backup mirror "${raw}" added.`
    );
    if (ok) setNewBackupDomainInput('');
  };

  const handleActivateBackupMirror = async (mirrorUrl: string) => {
    const prevPrimary = domainConfigDraft.primaryClientUrl.trim();
    const filteredBackups = domainConfigDraft.backupDomains.filter((d) => d !== mirrorUrl);
    if (prevPrimary && prevPrimary !== mirrorUrl && !filteredBackups.includes(prevPrimary)) {
      filteredBackups.unshift(prevPrimary);
    }
    await saveDomainConfigToServer(
      {
        ...domainConfigDraft,
        primaryClientUrl: mirrorUrl,
        backupDomains: filteredBackups,
      },
      `Switched active Primary Client URL to ${mirrorUrl}!`
    );
  };

  const handleRemoveBackupMirror = async (mirrorUrl: string) => {
    const filtered = domainConfigDraft.backupDomains.filter((d) => d !== mirrorUrl);
    await saveDomainConfigToServer(
      { ...domainConfigDraft, backupDomains: filtered },
      `Removed backup mirror ${mirrorUrl}.`
    );
  };

  const handleAddShortLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = newShortSlug.trim().toLowerCase().replace(/^\/+|\/+$/g, '').replace(/^go\//, '');
    const target = newShortTarget.trim();
    if (!slug || !target) {
      setDomainError('Enter both a short slug (e.g. vip) and target destination.');
      return;
    }
    const nextItem: ShortLinkItem = {
      id: `sl-${Date.now()}`,
      slug,
      label: newShortLabel.trim() || slug,
      targetType: newShortTargetType,
      target,
      enabled: true,
      clicks: 0,
      createdAt: new Date().toISOString(),
    };
    const ok = await saveDomainConfigToServer(
      {
        ...domainConfigDraft,
        shortLinks: [nextItem, ...domainConfigDraft.shortLinks],
      },
      `Short link /go/${slug} created & active!`
    );
    if (ok) {
      setNewShortSlug('');
      setNewShortLabel('');
      setNewShortTarget(newShortTargetType === 'INTERNAL' ? '/c' : '');
    }
  };

  const handleToggleShortLink = async (id: string) => {
    const nextLinks = domainConfigDraft.shortLinks.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item
    );
    await saveDomainConfigToServer(
      { ...domainConfigDraft, shortLinks: nextLinks },
      'Short link status updated.'
    );
  };

  const handleDeleteShortLink = async (id: string, slug: string) => {
    const nextLinks = domainConfigDraft.shortLinks.filter((item) => item.id !== id);
    await saveDomainConfigToServer(
      { ...domainConfigDraft, shortLinks: nextLinks },
      `Deleted short link /go/${slug}.`
    );
  };

  const loadOverviewRef = useRef(loadOverview);
  loadOverviewRef.current = loadOverview;

  useEffect(() => {
    if (token && account && account.role !== 'CLIENT') {
      loadOverviewRef.current(token);
      setNewAccForm((prev) => ({ ...prev, parentId: account.id }));
      setMintTargetId(account.id);
      const pollId = setInterval(() => {
        loadOverviewRef.current(token, true);
      }, 5000);
      return () => clearInterval(pollId);
    }
  }, [token, account]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const attemptLogin = async () => {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: loginUsername,
            password: loginPassword,
            portal: portalRoute,
          }),
        });
        const data = await res.json();
        return { res, data };
      };

      let { res, data } = await attemptLogin();

      if (res.status === 401 && cloudSync?.isConnected) {
        const restored = await cloudSync.restoreFromCloud('auto_if_seed');
        if (restored.restored) {
          ({ res, data } = await attemptLogin());
        }
      }

      if (!res.ok) {
        setAuthError(data.error || 'Invalid credentials.');
      } else if (data.requires2fa && data.challengeToken) {
        setLogin2faChallenge({
          challengeToken: data.challengeToken,
          username: data.username,
          role: data.role,
        });
        setLoginTotpCode('');
      } else {
        if (typeof data.expiresAt === 'number') setSessionExpiresAt(data.expiresAt);
        setLogin2faChallenge(null);
        setLoginTotpCode('');
        onAuthSuccess(data.token, data.account);
      }
    } catch {
      setAuthError('Network error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerify2faLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!login2faChallenge) return;
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/verify-2fa-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: login2faChallenge.challengeToken,
          totpCode: loginTotpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid Google Authenticator code.');
      } else {
        if (typeof data.expiresAt === 'number') setSessionExpiresAt(data.expiresAt);
        setLogin2faChallenge(null);
        setLoginTotpCode('');
        onAuthSuccess(data.token, data.account);
      }
    } catch {
      setAuthError('Network error while verifying 2FA.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotSdmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSdmError('');
    setForgotSdmSuccess('');
    const strength = getPasswordStrengthChecks(forgotSdmNewPw);
    if (!strength.ok) {
      setForgotSdmError('Strong password required: min 8 chars with A-Z, a-z, 0-9 & @#$!%.');
      return;
    }
    if (forgotSdmNewPw !== forgotSdmConfirmPw) {
      setForgotSdmError('New password and confirm password do not match.');
      return;
    }
    setForgotSdmBusy(true);
    try {
      const res = await fetch('/api/auth/sdm-forgot-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: forgotSdmUsername.trim(),
          recoveryKey: forgotSdmRecoveryKey.trim(),
          newPassword: forgotSdmNewPw,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setForgotSdmError(data.error || 'Failed to reset SDM password.');
      } else {
        setForgotSdmSuccess(`Password reset successful for ${data.username}. Please login with your new strong password.`);
        setLoginUsername(data.username || forgotSdmUsername);
        setLoginPassword('');
        setForgotSdmRecoveryKey('');
        setForgotSdmNewPw('');
        setForgotSdmConfirmPw('');
      }
    } catch {
      setForgotSdmError('Network error resetting SDM password.');
    } finally {
      setForgotSdmBusy(false);
    }
  };

  const openTwoFaSetupModal = async () => {
    if (!token) return;
    setTwoFaModalOpen(true);
    setTwoFaSetup(null);
    setTwoFaCode('');
    setTwoFaPassword('');
    setTwoFaError('');
    setTwoFaCopied(false);
    setTwoFaBusy(true);
    try {
      const res = await fetch('/api/admin/2fa/setup', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setTwoFaError(data.error || 'Unable to generate 2FA QR.');
      } else {
        setTwoFaSetup(data);
      }
    } catch {
      setTwoFaError('Network error initializing Google Authenticator.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleEnableTwoFa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setTwoFaError('');
    setTwoFaBusy(true);
    try {
      const res = await fetch('/api/admin/2fa/verify-enable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          totpCode: twoFaCode.trim(),
          callerPassword: twoFaPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTwoFaError(data.error || '2FA verification failed.');
      } else {
        setTwoFaModalOpen(false);
        setAdminToast(`Google Authenticator (2FA) enabled for ${account?.username}!`);
        await loadOverview(token);
      }
    } catch {
      setTwoFaError('Network error enabling 2FA.');
    } finally {
      setTwoFaBusy(false);
    }
  };

  const handleSdmRemove2fa = async (target: AccountPublic) => {
    if (!token || !isAdminRoot) return;
    try {
      const res = await fetch(`/api/admin/accounts/${target.id}/remove-2fa`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminToast(data.error || 'Failed to remove 2FA.');
      } else {
        setAdminToast(`Removed Google Authenticator (2FA) from ${target.username} (${target.role}).`);
        await loadOverview(token);
      }
    } catch {
      setAdminToast('Network error removing 2FA.');
    }
  };

  const handleSdmRemoveAll2fa = async (scope: 'ALL_MASTERS_DASHBOARDS' | 'MASTERS' | 'DASHBOARDS') => {
    if (!token || !isAdminRoot) return;
    setSdmRemoveAllBusy(true);
    try {
      const res = await fetch('/api/admin/remove-all-2fa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ scope }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminToast(data.error || 'Failed to remove 2FA.');
      } else {
        const count = Number(data.removedCount || 0);
        setSdmRemoveAllConfirm(null);
        setAdminToast(
          count > 0
            ? `Removed Google Authenticator (2FA) from ${count} Master/Dashboard account(s).`
            : 'No matching Masters or Dashboards currently had 2FA active.'
        );
        await loadOverview(token);
      }
    } catch {
      setAdminToast('Network error removing 2FA.');
    } finally {
      setSdmRemoveAllBusy(false);
    }
  };

  const handleSaveTargetSessionSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !sessionModalTarget || !isAdminRoot) return;
    setSessionError('');
    setSessionBusy(true);
    try {
      const trimmed = sessionExpiryDraft.trim();
      const res = await fetch(`/api/admin/accounts/${sessionModalTarget.id}/session-settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionExpiryMinutes: trimmed === '' ? null : Number(trimmed),
          forceExpireNow: sessionForceExpire,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSessionError(data.error || 'Failed to update session settings.');
      } else {
        setAdminToast(
          `Session policy updated for ${sessionModalTarget.username}${sessionForceExpire ? ' · Active session expired immediately!' : '.'}`
        );
        setSessionModalTarget(null);
        await loadOverview(token);
      }
    } catch {
      setSessionError('Network error updating session.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSaveGlobalSdmSessionPolicy = async (forceExpireAllNonSdm = false) => {
    if (!token || !isAdminRoot) return;
    setSdmPolicyError('');
    setSdmPolicyBusy(true);
    try {
      const res = await fetch('/api/admin/sdm/session-policy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          defaultSessionExpiryMinutes: sdmGlobalExpiryDraft,
          forceExpireAllNonSdm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSdmPolicyError(data.error || 'Failed to save global session expiry.');
      } else {
        setDefaultSessionExpiryMinutes(data.defaultSessionExpiryMinutes);
        setAdminToast(
          `Global session expiry set to ${data.defaultSessionExpiryMinutes} mins${
            data.expiredCount ? ` · Force-expired ${data.expiredCount} Master/Dashboard/Client session(s)` : '.'
          }`
        );
        await loadOverview(token);
      }
    } finally {
      setSdmPolicyBusy(false);
    }
  };

  const handleGenerateSdmRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdminRoot) return;
    setSdmPolicyError('');
    setSdmPolicyBusy(true);
    try {
      const res = await fetch('/api/admin/sdm/recovery-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword: sdmRecoveryPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSdmPolicyError(data.error || 'Unable to generate SDM Recovery Key.');
      } else {
        setSdmGeneratedRecoveryKey(data.recoveryKey || '');
        setSdmRecoveryPw('');
        setHasSdmRecoveryKey(true);
        setAdminToast('New SDM Recovery Key generated. Save it safely in an offline password manager.');
      }
    } finally {
      setSdmPolicyBusy(false);
    }
  };

  const handleDownloadDbBackup = async () => {
    if (!token || !isAdminRoot) return;
    setSdmPolicyError('');
    setSdmPolicyBusy(true);
    try {
      const res = await fetch('/api/admin/sdm/export-db', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setSdmPolicyError(d.error || 'Unable to download server backup.');
        return;
      }
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `winzilla-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setAdminToast('Full server backup downloaded (Masters, Dashboards, Clients & Balances).');
    } catch {
      setSdmPolicyError('Network error downloading server backup.');
    } finally {
      setSdmPolicyBusy(false);
    }
  };

  const handleRestoreDbBackup = async (e: React.ChangeEvent<HTMLInputElement>, mode: 'merge' | 'replace') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token || !isAdminRoot) return;
    setSdmPolicyError('');
    setSdmPolicyBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/admin/sdm/import-db', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode, database: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSdmPolicyError(data.error || 'Failed to restore backup file.');
      } else {
        setAdminToast(
          mode === 'merge'
            ? `Merged ${data.addedAccounts} account(s) into server (Total: ${data.totalAccounts}).`
            : `Full server backup restored (${data.totalAccounts} accounts active).`
        );
        await loadOverview(token);
      }
    } catch {
      setSdmPolicyError('Invalid JSON backup file selected.');
    } finally {
      setSdmPolicyBusy(false);
    }
  };

  const openManageSport = (_sport: SportKey) => {
    // Manage modal is locked across SDM & Master panels
    return;
  };

  const handleSaveGameApi = async () => {
    if (!managingSport || !token) return;
    setApiSaving(true);
    setApiTestResult(null);
    try {
      const res = await fetch(`/api/admin/game-apis/${managingSport}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(apiForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiTestResult({ ok: false, text: data.error || 'Failed to save API config.' });
      } else {
        if (apiForm.endpointUrl.trim()) {
          const syncRes = await fetch(`/api/admin/game-apis/${managingSport}/test`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ ...apiForm, syncToExchange: true }),
          });
          const syncData = await syncRes.json();
          if (syncRes.ok) {
            setApiTestResult({
              ok: true,
              text: `Saved & Auto-Polling Started · ${syncData.importedCount} live ${
                managingSport === 'casino' ? 'table(s)' : 'market(s)'
              } synced to Client Exchange.`,
              preview: syncData.preview,
            });
          } else {
            setApiTestResult({
              ok: false,
              text: `Saved config, but upstream sync failed: ${syncData.error || 'Check URL/Key'}`,
              preview: syncData.preview,
            });
          }
        } else {
          setApiTestResult({ ok: true, text: 'Game API configuration saved on server.' });
        }
        await loadOverview(token);
        await onBootstrapRefresh();
      }
    } finally {
      setApiSaving(false);
    }
  };

  const handleTestAndSyncApi = async (syncToExchange: boolean) => {
    if (!managingSport || !token) return;
    setApiTesting(true);
    setApiTestResult(null);
    try {
      const res = await fetch(`/api/admin/game-apis/${managingSport}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...apiForm,
          syncToExchange,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiTestResult({
          ok: false,
          text: data.error || 'API connection test failed.',
          preview: data.preview,
        });
      } else {
        setApiTestResult({
          ok: true,
          text: `HTTP ${data.status} OK · ${data.importedCount} market(s) parsed${
            syncToExchange ? ' & synced to Client Exchange' : ''
          }.`,
          preview: data.preview,
        });
        await loadOverview(token);
        await onBootstrapRefresh();
      }
    } finally {
      setApiTesting(false);
    }
  };

  const handleAddMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingSport || !token || !newMatchTitle.trim()) return;
    const res = await fetch('/api/admin/matches', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        sport: managingSport,
        title: newMatchTitle.trim(),
        league: newMatchLeague.trim() || `${managingSport.toUpperCase()} Exchange`,
        runnerA: newMatchRunnerA.trim() || 'Runner A',
        runnerB: newMatchRunnerB.trim() || 'Runner B',
        isLive: true,
      }),
    });
    if (res.ok) {
      setNewMatchTitle('');
      setNewMatchLeague('');
      setNewMatchRunnerA('');
      setNewMatchRunnerB('');
      await loadOverview(token);
      await onBootstrapRefresh();
    }
  };

  const handleToggleMatchLock = async (m: MatchMarket) => {
    if (!token) return;
    await fetch(`/api/admin/matches/${m.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ betLocked: !m.betLocked }),
    });
    await loadOverview(token);
    await onBootstrapRefresh();
  };

  const handleToggleAccountLock = async (target: AccountPublic, field: 'betLocked' | 'userLocked') => {
    if (!token) return;
    await fetch(`/api/admin/accounts/${target.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ [field]: !target[field] }),
    });
    await loadOverview(token);
  };

  const handleToggleBucketStatus = async (target: AccountPublic) => {
    if (!token || !isAdminRoot) return;
    const nextBucket: BucketStatus = target.bucketStatus === 'OPEN' ? 'CLOSED' : 'OPEN';
    await fetch(`/api/admin/accounts/${target.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bucketStatus: nextBucket }),
    });
    await loadOverview(token);
  };

  const handleToggleBranchSport = async (target: AccountPublic, sport: SportKey) => {
    if (!token) return;
    const exists = target.enabledSports.includes(sport);
    const updated = exists
      ? target.enabledSports.filter((s) => s !== sport)
      : [...target.enabledSports, sport];
    await fetch(`/api/admin/accounts/${target.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ enabledSports: updated }),
    });
    await loadOverview(token);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreateAccError('');
    const strength = getPasswordStrengthChecks(newAccForm.password);
    if (!strength.ok) {
      setCreateAccError(
        'Strong password required: min 8 chars with uppercase, lowercase, number, and special character (@#$!%).'
      );
      return;
    }
    const isSdmMultiMode = isAdminRoot && createSdmMultiMode;
    const isMultiMode = !isSdmMultiMode && (Boolean(createMultiParentId) || isDashboardDesk);
    const isMasterCreation = isAdminRoot && !isSdmMultiMode && ['SM', 'M', 'BR'].includes(newAccForm.role);
    if (isMasterCreation && createMasterConnectMode === 'CREATE_NEW') {
      const dashChk = getPasswordStrengthChecks(connectDashPassword);
      if (!dashChk.ok) {
        setCreateAccError('Connected Dashboard requires a strong password (8+ chars, A-Z, a-z, 0-9, @#$!%).');
        return;
      }
    }
    const payload = isAdminRoot
      ? isSdmMultiMode
        ? {
            ...newAccForm,
            role: 'SDM' as UserRole,
            isMultiLogin: true,
            multiLoginParentId: createMultiParentId || account?.id,
            chips: 0,
            creditLimit: 0,
            commissionPct: 0,
            partnershipPct: 100,
            bucketStatus: 'CLOSED' as BucketStatus,
            sdmPermissions: createSdmMultiPerms,
          }
        : isMultiMode
        ? {
            ...newAccForm,
            role: 'DASHBOARD' as UserRole,
            isMultiLogin: true,
            multiLoginParentId: createMultiParentId,
          }
        : {
            ...newAccForm,
            ...(newAccForm.role === 'DASHBOARD' ? { ownerMasterId: newAccForm.parentId } : {}),
            ...(isMasterCreation && createMasterConnectMode === 'CREATE_NEW'
              ? {
                  connectDashboardUsername: connectDashUsername.trim().toLowerCase(),
                  connectDashboardPassword: connectDashPassword,
                }
              : {}),
            ...(isMasterCreation && createMasterConnectMode === 'CONNECT_EXISTING' && connectExistingDashId
              ? { connectExistingDashboardId: connectExistingDashId }
              : {}),
          }
      : {
          ...newAccForm,
          role: 'DASHBOARD' as UserRole,
          isMultiLogin: true,
          multiLoginParentId: account?.id,
          parentId: account?.id,
          branchName: account?.branchName || newAccForm.branchName,
          branchCode: account?.branchCode || newAccForm.branchCode,
        };
    const res = await fetch('/api/admin/accounts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setCreateAccError(data.error || 'Failed to create account.');
    } else {
      setCreateAccountOpen(false);
      setCreateMultiParentId('');
      setCreateSdmMultiMode(false);
      setCreateMasterConnectMode('NONE');
      setConnectDashUsername('');
      setConnectDashPassword('');
      setConnectExistingDashId('');
      setNewAccForm((prev) => ({
        ...prev,
        username: '',
        displayName: '',
        password: '',
        branchName: isAdminRoot ? '' : account?.branchName || '',
        branchCode: isAdminRoot ? '' : account?.branchCode || '',
      }));
      const createdAcc = data.account as AccountPublic | undefined;
      const linkedDash = data.linkedDashboard as AccountPublic | undefined;
      if (!isDashboardDesk) {
        if (createdAcc?.role === 'CLIENT') {
          setInspectParentId(isAdminRoot ? createdAcc.parentId || null : null);
          setRoleFilter('CLIENT');
        } else if (createdAcc?.role === 'SDM' && createdAcc?.isMultiLogin) {
          setInspectParentId(null);
          setRoleFilter('SDM');
        } else {
          setInspectParentId(null);
          setRoleFilter('ALL');
        }
        setSelectedBranchFilter('ALL');
        setUserSearch('');
        if (createdAcc?.role !== 'DASHBOARD' && !(createdAcc?.role === 'SDM' && createdAcc?.isMultiLogin)) {
          setActiveView('user_management');
        }
      }
      setAdminToast(
        `Created ${
          createdAcc?.role === 'SDM' && createdAcc?.isMultiLogin
            ? 'Main Admin Multi-Login'
            : createdAcc?.isMultiLogin
            ? 'Dashboard Multi-Login'
            : createdAcc?.role || payload.role
        } "${createdAcc?.username || payload.username}"${
          linkedDash ? ` & connected Dashboard "${linkedDash.username}"` : ''
        }.`
      );
      await loadOverview(token);
      if (isAdminRoot && cloudSync?.isConnected) {
        void cloudSync.syncNow(true);
      }
    }
  };

  const handleConfirmConnectMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !connectMasterModalTarget || !connectMasterSelectedId || connectMasterBusy) return;
    setConnectMasterBusy(true);
    setConnectMasterError('');
    try {
      const res = await fetch(`/api/admin/accounts/${connectMasterModalTarget.id}/connect-master`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ masterId: connectMasterSelectedId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConnectMasterError(data.error || 'Failed to connect Dashboard to Master.');
      } else {
        setAdminToast(
          `Connected Dashboard "${connectMasterModalTarget.username}" to Master "${data.master?.username}" (${data.updatedMultiLogins || 0} Multi-Login synced).`
        );
        setConnectMasterModalTarget(null);
        await loadOverview(token);
      }
    } finally {
      setConnectMasterBusy(false);
    }
  };

  const handleMintUnlimitedChips = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdminRoot) return;
    setMintError('');
    const res = await fetch('/api/admin/sdm/mint-chips', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        targetId: mintTargetId || account?.id,
        amount: mintAmount,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMintError(data.error || 'Failed to add chips.');
    } else {
      setMintOpen(false);
      await loadOverview(token);
    }
  };

  const openDwActionModal = (req: DepositWithdrawRequest, decision: 'APPROVE' | 'REJECT') => {
    setDwActionModal({ req, decision });
    setDwActionReason(
      decision === 'APPROVE'
        ? req.type === 'DEPOSIT'
          ? 'Payment & slip verified'
          : 'Payout processed'
        : ''
    );
    setDwActionPayoutUtr('');
    setDwActionError('');
  };

  const handleConfirmDwAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !dwActionModal || processingDwId) return;
    const { req: targetReq, decision } = dwActionModal;
    if (decision === 'REJECT' && !dwActionReason.trim()) {
      setDwActionError('Please enter why this request is rejected (Kyu reject hua).');
      return;
    }
    setProcessingDwId(targetReq.id);
    setDwActionError('');
    try {
      const res = await fetch(`/api/admin/dw-requests/${targetReq.id}/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          decision,
          reason: dwActionReason.trim(),
          ...(decision === 'APPROVE' && targetReq.type === 'WITHDRAW' && dwActionPayoutUtr.trim()
            ? { payoutUtr: dwActionPayoutUtr.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDwActionError(data.error || 'Failed to process Deposit/Withdraw request.');
      } else {
        const r = data.request as DepositWithdrawRequest;
        setDwActionModal(null);
        setDwActionReason('');
        setDwActionPayoutUtr('');
        const rb = data.refillBonus;
        const bonusNote = rb?.applied
          ? ` · Bonus +${Number(rb.bonusAmount).toLocaleString()} (${rb.bonusPercent}%) added & cut from Dashboard`
          : rb?.warning
          ? ` · Note: ${rb.warning}`
          : '';
        setAdminToast(
          `${r.status}: ${r.type} of ${r.amount.toLocaleString()} for ${r.username} (${r.decisionReason || 'Updated'}) — by ${r.processedBy}${bonusNote}.`
        );
        await loadOverview(token);
      }
    } finally {
      setProcessingDwId(null);
    }
  };

  const handleChipTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !chipModalTarget) return;
    setChipError('');
    if (!chipAmount || chipAmount <= 0) {
      setChipError('Points must be greater than zero.');
      return;
    }
    if (!chipCallerPw) {
      setChipError('Please enter your password to confirm.');
      return;
    }
    const res = await fetch(`/api/admin/accounts/${chipModalTarget.id}/chips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: chipAction,
        amount: chipAmount,
        remark: chipRemark,
        callerPassword: chipCallerPw,
        ...(isAdminRoot && chipModalTarget.role === 'DASHBOARD' && chipAction === 'WITHDRAW'
          ? { withdrawTo: chipWithdrawTo }
          : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setChipError(data.error || 'Chip transfer failed.');
    } else {
      const poolName = data.poolAccount?.username || account?.username;
      setAdminToast(
        `${chipAction === 'DEPOSIT' ? 'Added' : 'Withdrew'} ${chipAmount.toLocaleString('en-IN')} points (${chipModalTarget.username}${poolName ? ` · ${chipAction === 'DEPOSIT' ? 'cut from' : 'returned to'} ${poolName}` : ''}).`
      );
      setChipModalTarget(null);
      setChipRemark('');
      setChipCallerPw('');
      await loadOverview(token);
    }
  };

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !settleTarget || !isAdminRoot) return;
    setSettleError('');
    const pendingUpline = Math.abs(settleTarget.settlementBalance);
    if (pendingUpline < 0.01) {
      setSettleError('No pending Upline P/L balance. Regular points cannot be settled.');
      return;
    }
    if (!settleAmount || settleAmount <= 0) {
      setSettleError('Settlement points must be greater than zero.');
      return;
    }
    if (settleAmount > pendingUpline + 0.001) {
      setSettleError(
        `Settlement amount (${settleAmount.toLocaleString('en-IN')}) cannot exceed pending Upline balance (${pendingUpline.toLocaleString('en-IN')}).`
      );
      return;
    }
    if (!settleCallerPw) {
      setSettleError('Please enter your password to confirm.');
      return;
    }
    const res = await fetch(`/api/admin/accounts/${settleTarget.id}/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        amount: settleAmount,
        method: settleMethod,
        remark: settleRemark || 'Master settlement cleared by Admin',
        callerPassword: settleCallerPw,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const isMinus = data.settlement?.reportSign === 'MINUS';
      setAdminToast(
        `Settled ${settleTarget.username}: ${
          isMinus
            ? `+${settleAmount.toLocaleString('en-IN')} pts added to account · logged -${settleAmount.toLocaleString('en-IN')} in Settlement Report.`
            : `${settleAmount.toLocaleString('en-IN')} pts withdrawn/cut from account · logged +${settleAmount.toLocaleString('en-IN')} in Settlement Report.`
        }`
      );
      setSettleTarget(null);
      setSettleRemark('');
      setSettleCallerPw('');
      await loadOverview(token);
    } else {
      setSettleError(data.error || 'Settlement failed.');
    }
  };

  const handleRunWeeklySettlement = async () => {
    if (!token || !isAdminRoot || weeklySettleBusy) return;
    setWeeklySettleBusy(true);
    try {
      const res = await fetch('/api/admin/settlement/run-weekly', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.summary) {
        const s = data.summary as AutoSettlementSummary;
        setLastAutoSettlementSummary(s);
        setAdminToast(
          `Weekly Settlement (${s.runDate}): ${s.settledCount} settled (+${s.totalAddedPoints.toLocaleString('en-IN')} added / -${s.totalCutPoints.toLocaleString('en-IN')} cut)${
            s.skippedInsufficient.length
              ? ` · ${s.skippedInsufficient.length} skipped (insufficient points)`
              : ''
          }.`
        );
        await loadOverview(token);
      } else {
        setAdminToast(data.error || 'Weekly settlement failed.');
      }
    } finally {
      setWeeklySettleBusy(false);
    }
  };

  const handleSettleBet = async (betId: string, outcome: 'WON' | 'LOST' | 'VOID') => {
    if (!token) return;
    const res = await fetch(`/api/admin/bets/${betId}/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ outcome }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setAdminToast(`Bet settled as ${outcome}. Client ID & Upline P/L updated.`);
      await loadOverview(token);
      await onBootstrapRefresh();
    } else {
      setAdminToast(data?.error || 'Bet settlement failed.');
    }
  };

  const handleSettleMatchAll = async (match: MatchMarket) => {
    if (!token || !isAdminRoot) return;
    const chosenWinner = matchWinnerMap[match.id] || match.runners[0]?.name || '__VOID__';
    const res = await fetch(`/api/admin/matches/${match.id}/settle-all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ winnerRunner: chosenWinner }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setAdminToast(
        `Settled ${data.settledCount ?? 0} bet(s) on ${match.title} (${
          chosenWinner === '__VOID__' ? 'VOID' : `Winner: ${chosenWinner}`
        }).`
      );
      await loadOverview(token);
      await onBootstrapRefresh();
    } else {
      setAdminToast(data?.error || 'Match settlement failed.');
    }
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/news', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newsTicker: newsDraft }),
    });
    if (res.ok) {
      setEditNewsOpen(false);
      await loadOverview(token);
      await onBootstrapRefresh();
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !resetPwTarget) return;
    setResetPwError('');
    const strength = getPasswordStrengthChecks(resetPwValue);
    if (!strength.ok) {
      setResetPwError(
        'Strong password required: min 8 chars with uppercase, lowercase, number, and special character (@#$!%).'
      );
      return;
    }
    if (!resetPwCallerPw) {
      setResetPwError('Please enter your password to confirm.');
      return;
    }
    const res = await fetch(`/api/admin/accounts/${resetPwTarget.id}/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        newPassword: resetPwValue,
        callerPassword: resetPwCallerPw,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setResetPwError(data.error || 'Failed to reset password.');
    } else {
      setAdminToast(`Password updated for ${resetPwTarget.username}.`);
      setResetPwTarget(null);
      setResetPwValue('');
      setResetPwCallerPw('');
      await loadOverview(token);
    }
  };

  const handleConfirmChangeStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !lockModalTarget) return;
    setStatusError('');
    if (!statusCallerPw) {
      setStatusError('Please enter your password to confirm.');
      return;
    }
    const userLocked = statusSelectValue === 'USER_LOCKED' || statusSelectValue === 'BOTH_LOCKED';
    const betLocked = statusSelectValue === 'BET_LOCKED' || statusSelectValue === 'BOTH_LOCKED';
    const res = await fetch(`/api/admin/accounts/${lockModalTarget.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userLocked,
        betLocked,
        callerPassword: statusCallerPw,
        remark: statusRemark,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusError(data.error || 'Failed to update account status.');
    } else {
      setAdminToast(`Account status updated for ${lockModalTarget.username}.`);
      setLockModalTarget(null);
      setStatusCallerPw('');
      setStatusRemark('');
      await loadOverview(token);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!token || !deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/admin/accounts/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || 'Failed to delete user.');
      } else {
        setAdminToast(
          `Deleted ${data.deletedUsername} (${data.deletedCount} account(s) & records removed).`
        );
        setDeleteTarget(null);
        await loadOverview(token);
      }
    } catch {
      setDeleteError('Network error deleting account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleClaimCommission = async () => {
    if (!token) return;
    const res = await fetch('/api/admin/claim-commission', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setAdminToast(
        data.claimed > 0
          ? `Claimed ${Number(data.claimed).toLocaleString()} commission into Available Balance.`
          : 'No pending affiliate commission to claim right now.'
      );
      await loadOverview(token);
    }
  };

  const handleConfirmMassSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !massSettleBranch || !isAdminRoot) return;
    setMassSettleError('');
    setMassSettleBusy(true);
    try {
      const res = await fetch(`/api/admin/branches/${massSettleBranch.branch.id}/mass-settle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          method: massSettleMethod,
          remark: massSettleRemark || `Mass-settled branch ${massSettleBranch.branch.branchName}`,
          voidOpenBets: massSettleVoidOpen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMassSettleError(data.error || 'Branch mass-settlement failed.');
      } else {
        setAdminToast(
          `Mass-settled ${data.branchName}: ${data.settledAccountsCount} account(s) cleared (${Number(
            data.totalClearedAmount || 0
          ).toLocaleString()})${data.voidedBetsCount ? `, ${data.voidedBetsCount} bet(s) voided` : ''}.`
        );
        setMassSettleBranch(null);
        setMassSettleRemark('');
        setMassSettleVoidOpen(false);
        await loadOverview(token);
      }
    } finally {
      setMassSettleBusy(false);
    }
  };

  const liveCaller = useMemo(
    () => (account ? accounts.find((a) => a.id === account.id) || account : null),
    [accounts, account]
  );

  const downlineAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.id !== account?.id &&
          !(account?.role === 'DASHBOARD' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD') &&
          !(account?.role === 'SDM' && account?.isMultiLogin && a.role === 'SDM' && !a.isMultiLogin)
      ),
    [accounts, account]
  );

  const branchSummaryCards = useMemo(() => {
    const branchNodes = downlineAccounts.filter(
      (a) => a.role !== 'CLIENT' && a.role !== 'DASHBOARD' && a.role !== 'SDM'
    );

    const getBranchSubtreeIds = (rootId: string): Set<string> => {
      const ids = new Set<string>([rootId]);
      let added = true;
      while (added) {
        added = false;
        for (const acc of accounts) {
          if (acc.parentId && ids.has(acc.parentId) && !ids.has(acc.id)) {
            ids.add(acc.id);
            added = true;
          }
        }
      }
      return ids;
    };

    return branchNodes.map((branch) => {
      const subtreeIds = getBranchSubtreeIds(branch.id);
      const subtreeAccounts = accounts.filter((a) => subtreeIds.has(a.id));
      const clientAccounts = subtreeAccounts.filter((a) => a.role === 'CLIENT');
      const activeUsers = clientAccounts.filter((a) => !a.userLocked).length;
      const openBranchBets = bets.filter((b) => subtreeIds.has(b.userId) && b.status === 'MATCHED');
      const liveBetExposure = openBranchBets.reduce(
        (sum, b) =>
          sum + (b.cashoutLocked && typeof b.cashoutHeldExposure === 'number' ? b.cashoutHeldExposure : b.liability),
        0
      );
      const clientAccountExposure = clientAccounts.reduce((sum, u) => sum + u.exposure, 0);
      const totalExposure = Math.max(liveBetExposure, clientAccountExposure);
      const unsettledAccounts = subtreeAccounts.filter(
        (a) => a.role !== 'CLIENT' && a.role !== 'DASHBOARD' && a.settlementBalance !== 0
      );
      const totalUnsettled = unsettledAccounts.reduce((sum, a) => sum + Math.abs(a.settlementBalance), 0);

      return {
        branch,
        activeUsers,
        totalUsers: clientAccounts.length,
        currentBalance: branch.chips,
        downlevelClientChips: clientAccounts.reduce((sum, u) => sum + u.chips, 0),
        totalExposure: Math.round(totalExposure * 100) / 100,
        openBetsCount: openBranchBets.length,
        unsettledCount: unsettledAccounts.length,
        totalUnsettled: Math.round(totalUnsettled * 100) / 100,
      };
    });
  }, [accounts, downlineAccounts, bets]);

  // Global Search Map & Upline Hierarchy Path Helper for Dual 3D Cards
  const allKnownAccountsMap = useMemo(() => {
    const map = new Map<string, AccountPublic>();
    uplineNodes.forEach((a) => map.set(a.id, a));
    accounts.forEach((a) => map.set(a.id, a));
    return map;
  }, [accounts, uplineNodes]);

  const inspectedAccount = useMemo(
    () => (inspectParentId ? allKnownAccountsMap.get(inspectParentId) || null : null),
    [inspectParentId, allKnownAccountsMap]
  );

  const scopedDownlineAccounts = useMemo(() => {
    if (!inspectParentId || !inspectedAccount) {
      return downlineAccounts;
    }
    if (inspectedAccount.role === 'DASHBOARD') {
      const targetOwnerMasterId = inspectedAccount.ownerMasterId || inspectedAccount.parentId;
      return downlineAccounts.filter(
        (u) =>
          u.role === 'CLIENT' &&
          (u.parentId === targetOwnerMasterId || u.parentId === inspectedAccount.id)
      );
    }
    const subtreeIds = new Set<string>([inspectedAccount.id]);
    let added = true;
    while (added) {
      added = false;
      for (const acc of downlineAccounts) {
        if (subtreeIds.has(acc.id)) continue;
        const belongsByParent = Boolean(acc.parentId && subtreeIds.has(acc.parentId));
        const belongsByOwner = Boolean(
          acc.role === 'DASHBOARD' && acc.ownerMasterId && subtreeIds.has(acc.ownerMasterId)
        );
        if (belongsByParent || belongsByOwner) {
          subtreeIds.add(acc.id);
          added = true;
        }
      }
    }
    subtreeIds.delete(inspectedAccount.id);
    return downlineAccounts.filter((u) => subtreeIds.has(u.id));
  }, [inspectParentId, inspectedAccount, downlineAccounts]);

  const filteredUsers = useMemo(() => {
    const filtered = downlineAccounts.filter((u) => {
      if (inspectParentId) {
        if (inspectedAccount?.role === 'DASHBOARD') {
          const targetOwnerMasterId = inspectedAccount.ownerMasterId || inspectedAccount.parentId;
          if (
            u.role !== 'CLIENT' ||
            (u.parentId !== targetOwnerMasterId && u.parentId !== inspectedAccount.id)
          ) {
            return false;
          }
        } else if (
          u.parentId !== inspectParentId &&
          !(u.role === 'DASHBOARD' && u.ownerMasterId === inspectParentId)
        ) {
          return false;
        }
      }
      if (roleFilter === 'ALL') {
        if (!inspectParentId) {
          // Main Admin (SDM): show ONLY Masters/Branches created in Main Admin by default
          if (isAdminRoot && (u.role === 'CLIENT' || u.role === 'DASHBOARD' || u.role === 'SDM')) return false;
          // Master (SM/M/BR): show Connected Dashboard User(s) first; clicking Dashboard drills down to Clients
          if (!isAdminRoot && u.role !== 'DASHBOARD') return false;
        }
      } else if (u.role !== roleFilter) {
        return false;
      }
      if (u.role === 'CLIENT' && clientSignupFilter !== 'ALL') {
        const st = u.signupType || 'MANUAL';
        if (st !== clientSignupFilter) return false;
      }
      if (selectedBranchFilter !== 'ALL' && u.branchCode !== selectedBranchFilter) return false;
      if (
        userSearch.trim() &&
        !u.username.toLowerCase().includes(userSearch.toLowerCase()) &&
        !u.branchName.toLowerCase().includes(userSearch.toLowerCase()) &&
        !u.branchCode.toLowerCase().includes(userSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const dir = userSortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (userSortField === 'username') {
        return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' }) * dir;
      }
      const getNumericValue = (u: AccountPublic): number => {
        switch (userSortField) {
          case 'chips':
            return Number(u.chips) || 0;
          case 'downlevelBalance':
            return Number(u.downlevelBalance) || 0;
          case 'clientDownlineChips':
            return u.role === 'CLIENT'
              ? (Number(u.chips) || 0) + Math.max(0, Number(u.exposure) || 0) + Math.max(0, Number(u.pendingCasinoExposure) || 0)
              : Number(u.clientDownlineChips) || 0;
          case 'myPL':
            return Number(u.myPL) || 0;
          case 'uplinkPL':
            return Number(u.uplinkPL) || 0;
          case 'settlementBalance':
            return Number(u.settlementBalance) || 0;
          case 'bonusRedeemed':
            return bonusRedeemedEnabled ? Number(u.bonusRedeemed) || 0 : 0;
          case 'affComm':
            return affCommEnabled ? Number(u.affComm) || 0 : 0;
          case 'exposure':
            return Number(u.exposure) || 0;
          default:
            return 0;
        }
      };
      const diff = getNumericValue(a) - getNumericValue(b);
      if (diff !== 0) return diff * dir;
      return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [
    downlineAccounts,
    inspectParentId,
    inspectedAccount,
    roleFilter,
    clientSignupFilter,
    selectedBranchFilter,
    userSearch,
    isAdminRoot,
    userSortField,
    userSortDir,
    bonusRedeemedEnabled,
    affCommEnabled,
  ]);

  const handleExportUserCsv = () => {
    const headers = [
      'Username',
      'Type',
      'Branch',
      'Available Bal',
      'Downlevel Bal',
      ...(isAdminRoot ? ['Client Bal / CB'] : []),
      'Points W/L',
      'Upline P/L',
      'Settlement Bal',
      'Bonus Redeemed',
      'Aff Comm',
      'Exposure',
      'Status',
    ];
    const rows = filteredUsers.map((u) => [
      u.username,
      u.role,
      u.branchName,
      u.chips.toFixed(2),
      (u.downlevelBalance ?? 0).toFixed(2),
      ...(isAdminRoot
        ? [
            (u.role === 'CLIENT'
              ? u.chips + Math.max(0, u.exposure || 0) + Math.max(0, u.pendingCasinoExposure || 0)
              : u.clientDownlineChips ?? 0
            ).toFixed(2),
          ]
        : []),
      u.myPL.toFixed(2),
      u.uplinkPL.toFixed(2),
      u.settlementBalance.toFixed(2),
      (u.bonusRedeemed ?? 0).toFixed(2),
      (u.affComm ?? 0).toFixed(2),
      u.exposure.toFixed(2),
      u.userLocked ? 'SUSPENDED' : 'ACTIVE',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `winzilla-users-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const branchChoices = useMemo(() => {
    const map = new Map<string, string>();
    accounts.forEach((a) => {
      if (a.branchCode) map.set(a.branchCode, a.branchName);
    });
    return Array.from(map.entries());
  }, [accounts]);

  const receivableAccounts = useMemo(
    () => downlineAccounts.filter((a) => a.settlementBalance > 0 && a.role !== 'CLIENT'),
    [downlineAccounts]
  );
  const payableAccounts = useMemo(
    () => downlineAccounts.filter((a) => a.settlementBalance < 0 && a.role !== 'CLIENT'),
    [downlineAccounts]
  );
  const receivableTotal = useMemo(
    () => receivableAccounts.reduce((sum, a) => sum + a.settlementBalance, 0),
    [receivableAccounts]
  );
  const payableTotal = useMemo(
    () => payableAccounts.reduce((sum, a) => sum + Math.abs(a.settlementBalance), 0),
    [payableAccounts]
  );

  const pendingDwCount = useMemo(
    () => dwRequests.filter((r) => r.status === 'PENDING').length,
    [dwRequests]
  );
  const pendingDepositCount = useMemo(
    () => dwRequests.filter((r) => r.status === 'PENDING' && r.type === 'DEPOSIT').length,
    [dwRequests]
  );
  const pendingWithdrawCount = useMemo(
    () => dwRequests.filter((r) => r.status === 'PENDING' && r.type === 'WITHDRAW').length,
    [dwRequests]
  );
  const approvedDwCount = useMemo(
    () => dwRequests.filter((r) => r.status === 'APPROVED').length,
    [dwRequests]
  );
  const rejectedDwCount = useMemo(
    () => dwRequests.filter((r) => r.status === 'REJECTED').length,
    [dwRequests]
  );

  // Main Admin (SDM): Per-Dashboard & Per-Branch Live Monitoring Breakdown (View-Only)
  const dashboardMonitorSummary = useMemo(() => {
    const primaryDashboards = downlineAccounts.filter((a) => a.role === 'DASHBOARD' && !a.isMultiLogin);
    const allMasters = downlineAccounts.filter(
      (a) => a.role !== 'CLIENT' && a.role !== 'DASHBOARD' && a.role !== 'SDM'
    );

    const buildSubtreeIds = (rootId: string): Set<string> => {
      const ids = new Set<string>([rootId]);
      let added = true;
      while (added) {
        added = false;
        for (const acc of accounts) {
          if (acc.parentId && ids.has(acc.parentId) && !ids.has(acc.id)) {
            ids.add(acc.id);
            added = true;
          }
        }
      }
      return ids;
    };

    const usedReqIds = new Set<string>();
    const rows: Array<{
      key: string;
      dash?: AccountPublic;
      branch?: AccountPublic;
      label: string;
      branchLabel: string;
      poolChips: number;
      pendingDepCount: number;
      pendingDepAmount: number;
      approvedDepCount: number;
      approvedDepAmount: number;
      pendingWdrlCount: number;
      pendingWdrlAmount: number;
      approvedWdrlCount: number;
      approvedWdrlAmount: number;
      rejectedCount: number;
      matchReq: (r: DepositWithdrawRequest) => boolean;
    }> = [];

    const summarizeReqs = (matched: DepositWithdrawRequest[]) => {
      let pendingDepCount = 0;
      let pendingDepAmount = 0;
      let approvedDepCount = 0;
      let approvedDepAmount = 0;
      let pendingWdrlCount = 0;
      let pendingWdrlAmount = 0;
      let approvedWdrlCount = 0;
      let approvedWdrlAmount = 0;
      let rejectedCount = 0;
      for (const r of matched) {
        if (r.type === 'DEPOSIT') {
          if (r.status === 'PENDING') {
            pendingDepCount += 1;
            pendingDepAmount += r.amount;
          } else if (r.status === 'APPROVED') {
            approvedDepCount += 1;
            approvedDepAmount += r.amount;
          } else {
            rejectedCount += 1;
          }
        } else {
          if (r.status === 'PENDING') {
            pendingWdrlCount += 1;
            pendingWdrlAmount += r.amount;
          } else if (r.status === 'APPROVED') {
            approvedWdrlCount += 1;
            approvedWdrlAmount += r.amount;
          } else {
            rejectedCount += 1;
          }
        }
      }
      return {
        pendingDepCount,
        pendingDepAmount,
        approvedDepCount,
        approvedDepAmount,
        pendingWdrlCount,
        pendingWdrlAmount,
        approvedWdrlCount,
        approvedWdrlAmount,
        rejectedCount,
      };
    };

    for (const dash of primaryDashboards) {
      const ownerBranch = allMasters.find((m) => m.id === dash.ownerMasterId);
      const staffIds = new Set<string>([
        dash.id,
        ...downlineAccounts
          .filter((ml) => ml.role === 'DASHBOARD' && ml.multiLoginParentId === dash.id)
          .map((ml) => ml.id),
      ]);
      const subtree = ownerBranch ? buildSubtreeIds(ownerBranch.id) : new Set<string>();
      const matchReq = (r: DepositWithdrawRequest) =>
        staffIds.has(r.branchId) ||
        (ownerBranch ? r.branchId === ownerBranch.id || subtree.has(r.userId) || subtree.has(r.branchId) : false);
      const matched = dwRequests.filter((r) => !usedReqIds.has(r.id) && matchReq(r));
      matched.forEach((r) => usedReqIds.add(r.id));
      rows.push({
        key: dash.id,
        dash,
        branch: ownerBranch,
        label: `${dash.username} (${dash.displayName})`,
        branchLabel: ownerBranch ? `${ownerBranch.branchName} · ${ownerBranch.branchCode}` : dash.branchName,
        poolChips: ownerBranch ? ownerBranch.chips : dash.chips,
        ...summarizeReqs(matched),
        matchReq,
      });
    }

    // Include any branches without a connected Dashboard desk that still have clients or D/W requests
    for (const br of allMasters) {
      if (primaryDashboards.some((d) => d.ownerMasterId === br.id)) continue;
      const subtree = buildSubtreeIds(br.id);
      const matchReq = (r: DepositWithdrawRequest) =>
        r.branchId === br.id || subtree.has(r.userId) || subtree.has(r.branchId);
      const matched = dwRequests.filter((r) => !usedReqIds.has(r.id) && matchReq(r));
      if (matched.length === 0 && !accounts.some((a) => a.parentId === br.id && a.role === 'CLIENT')) continue;
      matched.forEach((r) => usedReqIds.add(r.id));
      rows.push({
        key: br.id,
        branch: br,
        label: `${br.username} (No Desk Linked)`,
        branchLabel: `${br.branchName} · ${br.branchCode}`,
        poolChips: br.chips,
        ...summarizeReqs(matched),
        matchReq,
      });
    }

    const totals = summarizeReqs(dwRequests);
    return {
      rows,
      totals,
      totalDashboards: primaryDashboards.length,
    };
  }, [accounts, downlineAccounts, dwRequests]);

  const filteredDwQueue = useMemo(() => {
    const selectedMonitorRow =
      dwBranchFilter !== 'ALL'
        ? dashboardMonitorSummary.rows.find((row) => row.key === dwBranchFilter)
        : undefined;
    return dwRequests.filter((r) => {
      if (selectedMonitorRow && !selectedMonitorRow.matchReq(r)) return false;
      if (dwQueueTypeFilter !== 'ALL' && r.type !== dwQueueTypeFilter) return false;
      if (dwQueueStatusFilter !== 'ALL' && r.status !== dwQueueStatusFilter) return false;
      const dateStr = new Date(r.createdAt).toISOString().slice(0, 10);
      if (dwFromDate && dateStr < dwFromDate) return false;
      if (dwToDate && dateStr > dwToDate) return false;
      return true;
    });
  }, [dwRequests, dwQueueTypeFilter, dwQueueStatusFilter, dwBranchFilter, dashboardMonitorSummary, dwFromDate, dwToDate]);

  const handleExportDwCsv = () => {
    const headers = [
      'Requested At',
      'Client ID',
      'Branch',
      'Type',
      'Method',
      'Reference / UTR',
      'Amount',
      'Status',
      'Reason (Kyu Hua)',
      'Processed By',
      'Processed At',
    ];
    const rows = filteredDwQueue.map((r) => [
      new Date(r.createdAt).toLocaleString(),
      r.username,
      r.branchName,
      r.type,
      r.method,
      r.reference,
      r.amount.toFixed(2),
      r.status,
      r.decisionReason || '',
      r.processedBy || '',
      r.processedAt ? new Date(r.processedAt).toLocaleString() : '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `winzilla-dw-${dwQueueStatusFilter.toLowerCase()}-${dwFromDate || 'all'}-${dwToDate || 'today'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const masterBranchClients = useMemo(
    () =>
      downlineAccounts.filter((u) => {
        if (u.role !== 'CLIENT') return false;
        if (clientSignupFilter !== 'ALL') {
          return (u.signupType || 'MANUAL') === clientSignupFilter;
        }
        return true;
      }),
    [downlineAccounts, clientSignupFilter]
  );

  const allBranchClientsCount = useMemo(
    () => downlineAccounts.filter((u) => u.role === 'CLIENT').length,
    [downlineAccounts]
  );
  const signupBranchClientsCount = useMemo(
    () => downlineAccounts.filter((u) => u.role === 'CLIENT' && u.signupType === 'SIGNUP').length,
    [downlineAccounts]
  );
  const manualBranchClientsCount = useMemo(
    () => downlineAccounts.filter((u) => u.role === 'CLIENT' && (u.signupType || 'MANUAL') === 'MANUAL').length,
    [downlineAccounts]
  );

  const myDashboardDesks = useMemo(
    () => downlineAccounts.filter((u) => u.role === 'DASHBOARD'),
    [downlineAccounts]
  );

  const myMultiLogins = useMemo(
    () =>
      downlineAccounts.filter(
        (u) => u.role === 'DASHBOARD' && u.isMultiLogin && u.multiLoginParentId === account?.id
      ),
    [downlineAccounts, account]
  );

  const sdmMultiLogins = useMemo(
    () => downlineAccounts.filter((u) => u.role === 'SDM' && u.isMultiLogin),
    [downlineAccounts]
  );

  const openCreateDashboardDesk = (multiParentId = '') => {
    setCreateAccError('');
    setCreateSdmMultiMode(false);
    setCreateMultiParentId(multiParentId);
    setNewAccForm((prev) => ({
      ...prev,
      username: '',
      displayName: '',
      password: '',
      role: 'DASHBOARD',
      parentId: account?.id || prev.parentId,
      branchName: account?.branchName || prev.branchName,
      branchCode: account?.branchCode || prev.branchCode,
      bucketStatus: 'CLOSED',
      chips: 0,
      creditLimit: 0,
      commissionPct: 0,
      partnershipPct: 0,
    }));
    setCreateAccountOpen(true);
  };

  const openCreateSdmMultiLogin = () => {
    if (!account) return;
    setCreateAccError('');
    setCreateSdmMultiMode(true);
    setCreateMultiParentId(account.id);
    setCreateMasterConnectMode('NONE');
    setCreateSdmMultiPerms([...ALL_SDM_MULTI_PERMISSION_KEYS]);
    setConnectDashUsername('');
    setConnectDashPassword('');
    setConnectExistingDashId('');
    setNewAccForm((prev) => ({
      ...prev,
      username: '',
      displayName: '',
      password: '',
      role: 'SDM',
      parentId: account.id,
      branchName: account.branchName,
      branchCode: account.branchCode,
      bucketStatus: 'CLOSED',
      chips: 0,
      creditLimit: 0,
      commissionPct: 0,
      partnershipPct: 100,
      enabledSports: [...account.enabledSports],
    }));
    setCreateAccountOpen(true);
  };

  const handleSaveEditSdmPerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editPermsTarget || editPermsBusy) return;
    setEditPermsBusy(true);
    setEditPermsError('');
    try {
      const res = await fetch(`/api/admin/accounts/${editPermsTarget.id}/sdm-permissions`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sdmPermissions: editPermsDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditPermsError(data.error || 'Failed to update access permissions.');
      } else {
        setAdminToast(`Updated Multi-Login access permissions for ${editPermsTarget.username}.`);
        setEditPermsTarget(null);
        await loadOverview(token);
      }
    } catch {
      setEditPermsError('Network error updating permissions.');
    } finally {
      setEditPermsBusy(false);
    }
  };

  const handleConfirmResetWithdrawPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !resetWdrPwTarget || resetWdrPwBusy) return;
    setResetWdrPwError('');
    if (resetWdrPwMode === 'SET' && resetWdrPwNew.length < 6) {
      setResetWdrPwError('New Withdraw Password must be at least 6 characters.');
      return;
    }
    if (!resetWdrPwCallerPw) {
      setResetWdrPwError('Enter your password to confirm.');
      return;
    }
    setResetWdrPwBusy(true);
    try {
      const res = await fetch(`/api/admin/accounts/${resetWdrPwTarget.id}/reset-withdraw-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: resetWdrPwMode,
          newWithdrawPassword: resetWdrPwMode === 'SET' ? resetWdrPwNew : undefined,
          callerPassword: resetWdrPwCallerPw,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetWdrPwError(data.error || 'Failed to reset withdraw password.');
      } else {
        setAdminToast(
          resetWdrPwMode === 'SET'
            ? `Withdraw Password reset for ${resetWdrPwTarget.username}. Client will see the one-time Old & New Update popup automatically.`
            : `Withdraw Password cleared for ${resetWdrPwTarget.username}. Client can create a new password inside Withdraw.`
        );
        setResetWdrPwTarget(null);
        setResetWdrPwNew('');
        setResetWdrPwCallerPw('');
        await loadOverview(token);
      }
    } catch {
      setResetWdrPwError('Network error resetting withdraw password.');
    } finally {
      setResetWdrPwBusy(false);
    }
  };

  // Global Double-Finger Back Handler across Login + Admin/Master Views
  const handleAdminBack = () => {
    if (!token || !account || account.role === 'CLIENT') {
      if (forgotSdmOpen) {
        setForgotSdmOpen(false);
        return true;
      }
      if (login2faChallenge) {
        setLogin2faChallenge(null);
        setLoginTotpCode('');
        return true;
      }
      return false;
    }
    if (isDashboardDesk) return false;

    if (dwSlipPreview) {
      setDwSlipPreview(null);
      return true;
    }
    if (dwActionModal) {
      setDwActionModal(null);
      return true;
    }
    if (profileInspector) {
      setProfileInspector(null);
      return true;
    }
    if (connectMasterModalTarget) {
      setConnectMasterModalTarget(null);
      return true;
    }
    if (sdmPolicyOpen) {
      setSdmPolicyOpen(false);
      return true;
    }
    if (sessionModalTarget) {
      setSessionModalTarget(null);
      return true;
    }
    if (twoFaModalOpen) {
      setTwoFaModalOpen(false);
      return true;
    }
    if (profileSettingsOpen) {
      setProfileSettingsOpen(false);
      return true;
    }
    if (selfResetOpen) {
      setSelfResetOpen(false);
      return true;
    }
    if (massSettleBranch) {
      setMassSettleBranch(null);
      return true;
    }
    if (deleteTarget) {
      setDeleteTarget(null);
      return true;
    }
    if (resetPwTarget) {
      setResetPwTarget(null);
      return true;
    }
    if (lockModalTarget) {
      setLockModalTarget(null);
      return true;
    }
    if (editNewsOpen) {
      setEditNewsOpen(false);
      return true;
    }
    if (historyModalUser) {
      setHistoryModalUser(null);
      return true;
    }
    if (settleTarget) {
      setSettleTarget(null);
      return true;
    }
    if (chipModalTarget) {
      setChipModalTarget(null);
      return true;
    }
    if (mintOpen) {
      setMintOpen(false);
      return true;
    }
    if (createAccountOpen) {
      setCreateAccountOpen(false);
      return true;
    }
    if (managingSport) {
      setManagingSport(null);
      return true;
    }
    if (openDropdown) {
      setOpenDropdown(null);
      return true;
    }
    if (inspectParentId) {
      setInspectParentId(null);
      setRoleFilter('ALL');
      return true;
    }
    if (viewHistory.length > 0) {
      const prev = viewHistory[viewHistory.length - 1];
      setViewHistory((h) => h.slice(0, -1));
      setActiveViewState(prev);
      return true;
    }
    if (activeView !== 'dashboard') {
      setActiveViewState('dashboard');
      return true;
    }
    return false;
  };

  const hasAdminBackTarget = Boolean(
    dwSlipPreview ||
      dwActionModal ||
      profileInspector ||
      connectMasterModalTarget ||
      sdmPolicyOpen ||
      sessionModalTarget ||
      twoFaModalOpen ||
      profileSettingsOpen ||
      selfResetOpen ||
      massSettleBranch ||
      deleteTarget ||
      resetPwTarget ||
      lockModalTarget ||
      editNewsOpen ||
      historyModalUser ||
      settleTarget ||
      chipModalTarget ||
      mintOpen ||
      createAccountOpen ||
      managingSport ||
      openDropdown ||
      inspectParentId ||
      viewHistory.length > 0 ||
      activeView !== 'dashboard'
  );

  useDoubleFingerBack(handleAdminBack, !isDashboardDesk, hasAdminBackTarget);

  if (!token || !account || account.role === 'CLIENT') {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#134e3e_0%,#08241d_48%,#04130f_100%)] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-[440px] space-y-6">
          {/* Top Centered Brand Mark matching Admin Login UI */}
          <div className="flex items-center justify-center select-none">
            <img
              src="/assets/winzilla-logo-transparent.png"
              alt="WINZILLA BOOK"
              className="h-20 sm:h-24 w-auto object-contain bg-transparent drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
            />
          </div>

          {/* Cream / Off-White Rounded Admin Login Card (SDM, Master, Dashboard & Multi-Login) */}
          <div className="rounded-2xl bg-[#f5f0e8] text-slate-900 shadow-[0_24px_60px_rgba(0,0,0,0.55)] px-6 sm:px-8 py-7 sm:py-8 space-y-5">
            {forgotSdmOpen ? (
              <form onSubmit={handleForgotSdmReset} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="font-display font-extrabold text-xl text-slate-950">
                      Reset SDM Password
                    </h1>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Use your SDM Recovery Key to reset forgotten password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotSdmOpen(false);
                      setForgotSdmError('');
                      setForgotSdmSuccess('');
                    }}
                    className="px-2.5 py-1 rounded bg-black/10 text-xs font-bold text-slate-800 hover:bg-black/15"
                  >
                    Back
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">SDM Username*</label>
                  <input
                    type="text"
                    required
                    value={forgotSdmUsername}
                    onChange={(e) => setForgotSdmUsername(e.target.value)}
                    placeholder="sdmwinzilla"
                    className="w-full px-3.5 py-2 rounded-lg bg-[#e2dfda] border border-black/5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">SDM Recovery Key*</label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      value={forgotSdmRecoveryKey}
                      onChange={(e) => setForgotSdmRecoveryKey(e.target.value)}
                      placeholder="WZ-SDM-XXXXXX-XXXXXX-XXXXXX"
                      className="w-full pl-3.5 pr-10 py-2 rounded-lg bg-[#e2dfda] border border-black/5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                    />
                    <span
                      title="Recovery Key hidden"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 pointer-events-none"
                    >
                      <EyeOff className="w-4 h-4" />
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-900">New Strong Password*</label>
                    <button
                      type="button"
                      onClick={() => {
                        const gen = generateStrongPassword();
                        setForgotSdmNewPw(gen);
                        setForgotSdmConfirmPw(gen);
                      }}
                      className="text-[11px] font-bold text-[#9a6215] hover:underline"
                    >
                      Generate Strong
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={forgotSdmNewPw}
                      onChange={(e) => setForgotSdmNewPw(e.target.value)}
                      placeholder="Min 8 chars (A-Z, a-z, 0-9, @#$!)"
                      className="w-full pl-3.5 pr-10 py-2 rounded-lg bg-[#e2dfda] border border-black/5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 pointer-events-none">
                      <EyeOff className="w-4 h-4" />
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1">Confirm Strong Password*</label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={forgotSdmConfirmPw}
                      onChange={(e) => setForgotSdmConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full pl-3.5 pr-10 py-2 rounded-lg bg-[#e2dfda] border border-black/5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 pointer-events-none">
                      <EyeOff className="w-4 h-4" />
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-100/80 border border-amber-300 text-[11px] text-amber-950">
                  <strong>Recovery Key nahi hai?</strong> Server terminal me run karein:{' '}
                  <code className="font-mono font-bold">npm run reset-sdm -- NewStrong@2026</code>
                </div>

                {forgotSdmError && (
                  <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-xs font-semibold text-rose-800">
                    {forgotSdmError}
                  </div>
                )}
                {forgotSdmSuccess && (
                  <div className="p-2.5 rounded-lg bg-emerald-100 border border-emerald-300 text-xs font-semibold text-emerald-900">
                    {forgotSdmSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={forgotSdmBusy}
                  className="w-full py-2.5 rounded-lg bg-[#d59337] hover:bg-[#c38228] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
                >
                  {forgotSdmBusy ? 'Resetting SDM Password...' : 'Reset SDM Password Now'}
                </button>
              </form>
            ) : login2faChallenge ? (
              <form onSubmit={handleVerify2faLogin} className="space-y-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 text-[11px] font-bold mb-2">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Google Authenticator 2FA Required
                  </div>
                  <h1 className="font-display font-extrabold text-xl text-slate-950">
                    Verify 6-Digit OTP
                  </h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Account: <strong>{login2faChallenge.username}</strong> ({ROLE_LABEL[login2faChallenge.role]})
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">
                    Google Authenticator 6-Digit Code*
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={loginTotpCode}
                    onChange={(e) => setLoginTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full px-3.5 py-3 rounded-lg bg-[#e2dfda] border border-black/5 text-center font-mono text-xl tracking-[0.4em] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                  />
                </div>

                {authError && (
                  <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-xs font-semibold text-rose-800">
                    {authError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLogin2faChallenge(null);
                      setLoginTotpCode('');
                      setAuthError('');
                    }}
                    className="px-4 py-2.5 rounded-lg bg-black/10 hover:bg-black/15 text-slate-800 font-bold text-xs"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="flex-1 py-2.5 rounded-lg bg-[#d59337] hover:bg-[#c38228] text-white font-bold text-sm shadow-sm disabled:opacity-60"
                  >
                    {authLoading ? 'Verifying...' : 'Verify & Login'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div>
                  <h1 className="font-display font-extrabold text-2xl sm:text-[26px] text-slate-950 tracking-tight">
                    {portalRoute === 'admin'
                      ? 'Welcome to Admin'
                      : portalRoute === 'sdm'
                      ? 'Super Duper Master Login'
                      : portalRoute === 'master'
                      ? 'Master Login'
                      : 'Dashboard Desk Login'}
                  </h1>
                  <p className="text-sm font-medium text-slate-700 mt-0.5">
                    {portalRoute === 'admin'
                      ? 'Login to your account!'
                      : portalRoute === 'sdm'
                      ? 'Login to your Super Duper Master account!'
                      : portalRoute === 'master'
                      ? 'Login to your Master / Super Master / Branch account!'
                      : 'Login to your Dashboard / Multi-Login Desk account!'}
                  </p>
                </div>

                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1.5">
                      Email / Username*
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder={
                        portalRoute === 'admin'
                          ? 'Enter Username'
                          : portalRoute === 'sdm'
                          ? 'Enter Super Duper Master ID'
                          : portalRoute === 'master'
                          ? 'Enter Master / SM / Branch ID'
                          : 'Enter Dashboard / Multi-Login ID'
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#e2dfda] border border-black/5 text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1.5">Password*</label>
                    <div className="relative">
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#e2dfda] border border-black/5 text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#d59337]"
                      />
                      <span
                        title="Password hidden (always closed)"
                        aria-label="Password masked"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-800 pointer-events-none select-none"
                      >
                        <EyeOff className="w-4 h-4" />
                      </span>
                    </div>
                  </div>

                  {authError && (
                    <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-xs font-semibold text-rose-800">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 rounded-lg bg-[#d59337] hover:bg-[#c38228] active:bg-[#b57620] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
                  >
                    {authLoading ? 'Logging in...' : 'Login'}
                  </button>
                </form>

                {portalRoute === 'sdm' || portalRoute === 'admin' ? (
                  <div className="pt-1 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotSdmOpen(true);
                        setForgotSdmError('');
                        setForgotSdmSuccess('');
                      }}
                      className="font-bold text-[#9a6215] hover:underline"
                    >
                      Forgot SDM Password?
                    </button>
                    <span className="text-[11px] text-slate-500">
                      {portalRoute === 'admin' ? 'Admin Panel' : 'SDM Root Panel'}
                    </span>
                  </div>
                ) : (
                  <div className="pt-1 text-center text-[11px] text-slate-500 font-medium">
                    {portalRoute === 'master'
                      ? 'Master Panel · Contact SDM if password reset is required'
                      : 'Dashboard Desk · Contact SDM / Master if password reset is required'}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if ((liveCaller || account).mustChangePassword || mustChangePasswordLocked) {
    return (
      <ForcedPasswordChangeScreen
        token={token}
        account={liveCaller || account}
        onLogout={() => {
          setMustChangePasswordLocked(false);
          onLogout();
        }}
        onUnlocked={async (updatedAcc, msg) => {
          setMustChangePasswordLocked(false);
          onAuthSuccess(token, updatedAcc);
          setAdminToast(msg);
          await loadOverview(token);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-slate-900 flex flex-col font-bold">
      {isDashboardDesk ? (
        <DashboardDeskPortal
          token={token}
          caller={liveCaller || account}
          ownerMaster={ownerMaster || liveCaller || account}
          primaryDashboard={primaryDashboard || undefined}
          accounts={accounts}
          dwRequests={dwRequests}
          bonusConfig={bonusConfigDraft}
          refillBonusRecords={refillBonusRecords}
          sessionExpiresAt={sessionExpiresAt}
          loadingOverview={loadingOverview}
          adminToast={adminToast}
          onDismissToast={() => setAdminToast(null)}
          onShowToast={(msg) => setAdminToast(msg)}
          onRefresh={async () => {
            await loadOverview(token);
          }}
          onLogout={onLogout}
          onOpenTwoFaModal={openTwoFaSetupModal}
          onOpenSelfResetModal={() => setSelfResetOpen(true)}
          onOpenProfileModal={(u, tab) => setProfileInspector({ user: u, tab })}
          onOpenDwActionModal={openDwActionModal}
          onOpenSlipPreview={(preview) => setDwSlipPreview(preview)}
          onOpenResetPwTarget={(u) => {
            setResetPwTarget(u);
            setResetPwValue('');
            setResetPwCallerPw('');
            setResetPwError('');
          }}
          onOpenStatusTarget={(u) => {
            setLockModalTarget(u);
            setStatusSelectValue(
              u.userLocked && u.betLocked
                ? 'BOTH_LOCKED'
                : u.userLocked
                ? 'USER_LOCKED'
                : u.betLocked
                ? 'BET_LOCKED'
                : 'ACTIVE'
            );
            setStatusCallerPw('');
            setStatusRemark('');
            setStatusError('');
          }}
          onOpenMultiLoginCreate={() => openCreateDashboardDesk(account.id)}
          onDeleteMultiLogin={(u) => {
            setDeleteTarget(u);
            setDeleteError('');
          }}
        />
      ) : (
        <>
      {/* Top Gold News Banner */}
      <div className="bg-[#f5cc2e] text-[#111827] text-xs font-semibold border-b border-black/15">
        <div className="max-w-[1440px] mx-auto px-4 h-9 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 font-bold shrink-0">
              <Bell className="w-3.5 h-3.5 fill-current" />
              News
            </span>
            <span className="truncate">{newsTicker}</span>
          </div>
          {isAdminRoot && (
            <button
              type="button"
              onClick={() => setEditNewsOpen(true)}
              className="px-2.5 py-1 rounded bg-[#14120a] text-[#f5cc2e] text-[11px] font-bold shrink-0 hover:bg-black"
            >
              Edit News
            </button>
          )}
        </div>
      </div>

      {/* Dark Admin Header: Logo + Inline Menu (Dashboard, User Management, Reports, Risk Management) + Top-Right User Menu */}
      <header className="bg-[#0b0b0b] text-white border-b border-white/10 relative z-30">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveView('dashboard');
                setOpenDropdown(null);
              }}
              className="shrink-0"
            >
              <WinzillLogo />
            </button>
            {isAdminRoot && (
              <span className="hidden xl:inline-flex px-2 py-0.5 rounded bg-white/10 text-[#f5cc2e] font-mono text-[10px] font-bold uppercase tracking-wider shrink-0">
                {isMultiLoginStaff ? 'Main Admin Multi-Login' : 'Super Duper Master'}
              </span>
            )}

            <nav className="flex items-center gap-2 flex-wrap">
              {(!isAdminRoot || !isMultiLoginStaff || hasSdmPerm('dashboard')) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('dashboard');
                    setOpenDropdown(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    activeView === 'dashboard'
                      ? 'border-[#f5cc2e] bg-[#f5cc2e]/15 text-[#f5cc2e]'
                      : 'border-[#f5cc2e]/50 text-white hover:border-[#f5cc2e]'
                  }`}
                >
                  Dashboard
                </button>
              )}

              {isDashboardDesk ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('dw_requests');
                    setOpenDropdown(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    activeView === 'dw_requests'
                      ? 'border-[#f5cc2e] bg-[#f5cc2e]/15 text-[#f5cc2e]'
                      : 'border-[#f5cc2e]/50 text-white hover:border-[#f5cc2e]'
                  }`}
                >
                  <span>Pending Deposit &amp; Withdraw</span>
                  {pendingDwCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[11px] font-bold">
                      {pendingDwCount}
                    </span>
                  )}
                </button>
              ) : (
                <>
                  {/* User Management Dropdown */}
                  {(() => {
                    const showUserMgmt = !isAdminRoot || !isMultiLoginStaff || hasSdmPerm('user_management');
                    const showUpline = !isAdminRoot || !isMultiLoginStaff || hasSdmPerm('upline_downline');
                    const showBuckets = isPrimarySdm;
                    const showDwQueue =
                      isAdminRoot &&
                      (!isMultiLoginStaff || hasSdmPerm('dw_queue') || hasSdmPerm('branch_dw_monitor'));
                    const showSettlePage = isAdminRoot && (hasSdmPerm('settlement_page') || hasSdmPerm('settlement'));
                    const showSettleReport = !isAdminRoot || hasSdmPerm('settlement_report');
                    if (!showUserMgmt && !showUpline && !showBuckets && !showDwQueue && !showSettlePage && !showSettleReport) {
                      return null;
                    }
                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdown(openDropdown === 'user' ? null : 'user')}
                          className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                            [
                              'user_management',
                              'upline_tree',
                              'branch_hierarchy',
                              'dw_requests',
                              'settlement_page',
                              'settlement_report',
                            ].includes(activeView)
                              ? 'border-[#f5cc2e] bg-[#f5cc2e]/15 text-[#f5cc2e]'
                              : 'border-[#f5cc2e]/50 text-white hover:border-[#f5cc2e]'
                          }`}
                        >
                          <span>User Management</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        {openDropdown === 'user' && (
                          <div className="absolute left-0 mt-2 w-64 rounded-lg bg-white text-slate-900 shadow-xl border border-slate-200 py-1.5 z-40">
                            {showUserMgmt && (
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectParentId(null);
                                  setRoleFilter('ALL');
                                  setActiveView('user_management');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100"
                              >
                                {isAdminRoot ? 'User Management (Masters & Dashboards)' : 'User Management (Clients)'}
                              </button>
                            )}
                            {showUpline && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('upline_tree');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm font-semibold text-sky-800 hover:bg-sky-50"
                              >
                                Upline–Downline Hierarchy Tree
                              </button>
                            )}
                            {showBuckets && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('branch_hierarchy');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50"
                              >
                                Branch Open / Closed Buckets
                              </button>
                            )}
                            {showDwQueue && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('dw_requests');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100 flex items-center justify-between"
                              >
                                <span>Deposit / Withdraw Queue (View Only)</span>
                                {pendingDwCount > 0 && (
                                  <span className="font-mono font-bold text-rose-600">{pendingDwCount}</span>
                                )}
                              </button>
                            )}
                            {showSettlePage && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('settlement_page');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100"
                              >
                                Settlement Page
                              </button>
                            )}
                            {showSettleReport && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveView('settlement_report');
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100"
                              >
                                Settlement Report
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Reports Dropdown */}
                  {(() => {
                    const showReportsGroup =
                      !isAdminRoot || !isMultiLoginStaff || hasSdmPerm('reports') || hasSdmPerm('settlement_report');
                    if (!showReportsGroup) return null;
                    const reportItems = [
                      ...(hasSdmPerm('reports') || !isAdminRoot
                        ? [{ view: 'bet_list' as AdminView, label: 'Bet List' }]
                        : []),
                      ...(hasSdmPerm('settlement_report') || hasSdmPerm('reports') || !isAdminRoot
                        ? [{ view: 'settlement_report' as AdminView, label: 'Settlement Report' }]
                        : []),
                      ...(hasSdmPerm('reports') || !isAdminRoot
                        ? [
                            { view: 'my_statement' as AdminView, label: 'My Account Statement' },
                            { view: 'user_history' as AdminView, label: 'User History' },
                            { view: 'admin_statement' as AdminView, label: 'Admin Account Statement' },
                            { view: 'user_statement' as AdminView, label: 'User Account Statement' },
                            { view: 'pl_statement' as AdminView, label: 'P/L Statement' },
                            { view: 'affiliate_report' as AdminView, label: 'Affiliate Daily Report' },
                          ]
                        : []),
                    ];
                    if (reportItems.length === 0) return null;
                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdown(openDropdown === 'reports' ? null : 'reports')}
                          className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                            [
                              'bet_list',
                              'my_statement',
                              'user_history',
                              'admin_statement',
                              'user_statement',
                              'pl_statement',
                              'affiliate_report',
                              'settlement_report',
                            ].includes(activeView)
                              ? 'border-[#f5cc2e] bg-[#f5cc2e]/15 text-[#f5cc2e]'
                              : 'border-[#f5cc2e]/50 text-white hover:border-[#f5cc2e]'
                          }`}
                        >
                          <span>Reports</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        {openDropdown === 'reports' && (
                          <div className="absolute left-0 mt-2 w-60 rounded-lg bg-white text-slate-900 shadow-xl border border-slate-200 py-1.5 z-40">
                            {reportItems.map((item) => (
                              <button
                                key={item.view}
                                type="button"
                                onClick={() => {
                                  setActiveView(item.view);
                                  setOpenDropdown(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm font-bold hover:bg-slate-100"
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Risk Management Dropdown */}
                  {(!isAdminRoot || !isMultiLoginStaff || hasSdmPerm('risk_management')) && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenDropdown(openDropdown === 'risk' ? null : 'risk')}
                        className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          activeView === 'market_analysis'
                            ? 'border-[#f5cc2e] bg-[#f5cc2e]/15 text-[#f5cc2e]'
                            : 'border-[#f5cc2e]/50 text-white hover:border-[#f5cc2e]'
                        }`}
                      >
                        <span>Risk Management</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      {openDropdown === 'risk' && (
                        <div className="absolute left-0 mt-2 w-52 rounded-lg bg-white text-slate-900 shadow-xl border border-slate-200 py-1.5 z-40">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveView('market_analysis');
                              setOpenDropdown(null);
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100"
                          >
                            Market Analysis
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {isPrimarySdm && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('game_apis');
                        setOpenDropdown(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        activeView === 'game_apis'
                          ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-[#38bdf8]'
                          : 'border-[#38bdf8]/50 text-[#7dd3fc] hover:border-[#38bdf8]'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Game APIs &amp; Casino</span>
                    </button>
                  )}

                  {isAdminRoot && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('whatsapp_link');
                        setOpenDropdown(null);
                      }}
                      className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        activeView === 'whatsapp_link'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-emerald-400/50 text-emerald-300 hover:border-emerald-300'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Link</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('bonus');
                      setOpenDropdown(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-md border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      activeView === 'bonus'
                        ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                        : 'border-violet-400/50 text-violet-200 hover:border-violet-300'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Bonus</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        bonusConfigDraft.refillBonusEnabled ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                  </button>
                </>
              )}
            </nav>
          </div>

          <div className="relative flex items-center gap-2 shrink-0 ml-auto flex-nowrap">
            {isAdminRoot && (() => {
              const activeMasterDash2faCount = accounts.filter(
                (u) =>
                  u.twoFactorEnabled &&
                  (u.role === 'SM' ||
                    u.role === 'M' ||
                    u.role === 'BR' ||
                    u.role === 'DASHBOARD' ||
                    (isPrimarySdm && u.role === 'SDM' && u.isMultiLogin))
              ).length;
              return (
                <button
                  type="button"
                  onClick={() => {
                    setSdmGlobalExpiryDraft(defaultSessionExpiryMinutes);
                    setSdmGeneratedRecoveryKey('');
                    setSdmPolicyError('');
                    setSdm2faSearch('');
                    setSdm2faFilter('ALL');
                    setSdmRemoveAllConfirm(null);
                    setSdmPolicyOpen(true);
                  }}
                  title="SDM: Remove Google Authenticator (2FA) for any Master or Dashboard"
                  className={`px-2.5 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                    activeMasterDash2faCount > 0
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-400'
                      : 'bg-white/10 hover:bg-white/20 text-[#f5cc2e] border-[#f5cc2e]/40'
                  }`}
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">2FA Reset</span>
                  {activeMasterDash2faCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-white text-rose-700 text-[10px] font-extrabold">
                      {activeMasterDash2faCount}
                    </span>
                  )}
                </button>
              );
            })()}
            {isAdminRoot && cloudSync && (
              <button
                type="button"
                disabled={cloudSync.busy}
                onClick={async () => {
                  if (!cloudSync.isConnected) {
                    const ok = await cloudSync.connectGoogle();
                    if (ok && token) {
                      setAdminToast('Cloud backup connected & synced.');
                      await loadOverview(token);
                    }
                  } else {
                    const ok = await cloudSync.syncNow(false);
                    if (ok) {
                      setAdminToast('Cloud backup saved.');
                    }
                  }
                }}
                title={
                  cloudSync.isConnected
                    ? `Cloud Connected (${cloudSync.connectedEmail}) · Click to Sync Now`
                    : 'Connect Google Cloud Save (SDM Only)'
                }
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  cloudSync.isConnected
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40'
                    : 'bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a]'
                }`}
              >
                {cloudSync.isConnected ? (
                  <Cloud className={`w-3.5 h-3.5 ${cloudSync.busy ? 'animate-pulse' : ''}`} />
                ) : (
                  <CloudOff className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {cloudSync.busy
                    ? 'Syncing...'
                    : cloudSync.isConnected
                    ? 'Cloud Saved'
                    : 'Cloud Save'}
                </span>
              </button>
            )}
            <TopRightUserMenu
              account={liveCaller || account}
              onOpenProfileSettings={() => setProfileSettingsOpen(true)}
              onOpenChangePassword={() => setSelfResetOpen(true)}
              onLogout={onLogout}
              variant="dark"
              extraItems={
                isAdminRoot ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSdmGlobalExpiryDraft(defaultSessionExpiryMinutes);
                      setSdmGeneratedRecoveryKey('');
                      setSdmPolicyError('');
                      setSdm2faSearch('');
                      setSdmPolicyOpen(true);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 flex items-center gap-2.5"
                  >
                    <ShieldOff className="w-4 h-4 text-amber-600" />
                    <span>SDM Security, 2FA Reset &amp; Backup</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        </div>
      </header>

      {/* Dark Sub-Header Band */}
      <div className="bg-[#0b0b0b] text-white pb-16 pt-2">
        <div className="max-w-[1440px] mx-auto px-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            {(activeView !== 'dashboard' || inspectParentId) && (
              <button
                type="button"
                onClick={() => {
                  void handleAdminBack();
                }}
                title="Back (or use Two-Finger Tap / Swipe)"
                className="mb-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[#f5cc2e] text-xs font-bold transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              {activeView === 'dashboard' &&
                (isDashboardDesk
                  ? isMultiLoginStaff
                    ? 'Pending D/W Desk (Multi-Login)'
                    : 'Pending D/W Desk & Multi-Login'
                  : 'Dashboard')}
              {activeView === 'user_management' && 'User Management'}
              {activeView === 'upline_tree' && 'Upline–Downline Hierarchy & P/L Flow'}
              {activeView === 'branch_hierarchy' && 'Open / Closed Bucket & Branch Control'}
              {activeView === 'dw_requests' && 'Client Deposit & Withdraw Queue'}
              {activeView === 'settlement_page' && 'Settlement Page'}
              {activeView === 'settlement_report' && 'Settlement Report'}
              {activeView === 'bet_list' && 'Bet List'}
              {activeView === 'my_statement' && 'My Account Statement'}
              {activeView === 'user_history' && 'User History'}
              {activeView === 'admin_statement' && 'Admin Account Statement'}
              {activeView === 'user_statement' && 'User Account Statement'}
              {activeView === 'pl_statement' && 'P/L Statement'}
              {activeView === 'affiliate_report' && 'Affiliate Daily Report'}
              {activeView === 'market_analysis' && 'Market Analysis & Exposure'}
              {activeView === 'game_apis' && 'Per-Game Custom API & Casino Hub'}
              {activeView === 'whatsapp_link' && 'WhatsApp Link & Branch Customer Support'}
              {activeView === 'bonus' && 'Bonus Management & History'}
            </h1>
            <div className="text-xs text-neutral-300 mt-1 tabular-nums flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                {clock.toLocaleDateString('en-US', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <span className="font-mono text-[#f5cc2e]">{clock.toLocaleTimeString()}</span>
              {sessionExpiresAt && (
                <span className="px-2 py-0.5 rounded bg-white/10 text-sky-300 font-mono text-[11px] inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Session ends {new Date(sessionExpiresAt).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isAdminRoot && (
              <>
                {isPrimarySdm && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMintTargetId(account.id);
                        setMintAmount(10000000);
                        setMintError('');
                        setMintOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-md bg-emerald-500 text-[#09140d] text-xs font-bold hover:bg-emerald-400 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      Add Unlimited Chips
                    </button>
                    <button
                      type="button"
                      onClick={openCreateSdmMultiLogin}
                      className="px-3.5 py-2 rounded-md bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      Main Admin Multi-Login
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCreateAccError('');
                    setCreateSdmMultiMode(false);
                    setCreateMultiParentId('');
                    setCreateMasterConnectMode('NONE');
                    setConnectDashUsername('');
                    setConnectDashPassword('');
                    setConnectExistingDashId('');
                    setNewAccForm((prev) => ({
                      ...prev,
                      parentId: account.id,
                      role: 'M',
                      password: '',
                    }));
                    setCreateAccountOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-md bg-[#f5cc2e] text-[#14120a] text-xs font-bold hover:bg-[#ffd94a] transition-colors inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  {isPrimarySdm ? 'Create SDM / Master / Dash / User' : 'Create Master / Dash / User'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => token && loadOverview(token)}
              className="px-3 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-[1440px] w-full mx-auto px-4 -mt-10 pb-12 space-y-6 flex-1">
        {adminToast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] max-w-md w-[calc(100%-2rem)] rounded-lg bg-emerald-950 text-emerald-100 border border-emerald-500/50 px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 shadow-xl pointer-events-auto">
            <span className="truncate">{adminToast}</span>
            <button
              type="button"
              onClick={() => setAdminToast(null)}
              className="p-1 rounded hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {isAdminRoot && cloudSync && !cloudSync.isConnected && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-amber-950">
              <CloudOff className="w-4 h-4 text-amber-700 shrink-0" />
              <div>
                <div className="font-bold">Cloud Auto-Backup Disconnected (SDM Only)</div>
                <div className="text-[11px] font-medium text-amber-800">
                  Connect Google Cloud once so created Masters, Dashboards &amp; Clients survive every update and publish automatically.
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={cloudSync.busy}
              onClick={async () => {
                const ok = await cloudSync.connectGoogle();
                if (ok && token) {
                  await loadOverview(token);
                  setAdminToast('Cloud backup connected & synced.');
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5" />
              {cloudSync.busy ? 'Connecting...' : 'Connect & Restore / Sync Cloud'}
            </button>
          </div>
        )}
        {isAdminRoot && cloudSync?.isConnected && accounts.length <= 1 && (
          <div className="rounded-xl bg-sky-50 border border-sky-300 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-sky-950">
              <Cloud className="w-4 h-4 text-sky-700 shrink-0" />
              <div>
                <div className="font-bold">Fresh Server State Detected</div>
                <div className="text-[11px] font-medium text-sky-800">
                  Connected as {cloudSync.connectedEmail}. Click Restore if you want to pull previously saved Masters, Dashboards &amp; Clients from Cloud.
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={cloudSync.busy}
              onClick={async () => {
                const r = await cloudSync.restoreFromCloud('force');
                if (r.restored && token) {
                  await loadOverview(token);
                  setAdminToast(`Restored ${r.count || 0} accounts from Cloud.`);
                } else {
                  setAdminToast(cloudSync.statusText || 'No saved cloud snapshot found yet.');
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {cloudSync.busy ? 'Restoring...' : 'Restore From Cloud'}
            </button>
          </div>
        )}
        {isAdminRoot && isMultiLoginStaff && !firstAllowedSdmMultiView && (
          <div className="rounded-lg bg-white border border-slate-200 p-8 text-center space-y-2">
            <div className="font-display font-bold text-lg text-slate-900">
              No Modules Assigned
            </div>
            <p className="text-xs text-slate-500">
              This Multi-Login account currently has no enabled pages. Contact Primary Main Admin (SDM) to update Access Permissions.
            </p>
          </div>
        )}
        {/* 1. DASHBOARD VIEW */}
        {activeView === 'dashboard' && (!isAdminRoot || !isMultiLoginStaff || hasSdmPerm('dashboard')) && (
          <>
            {/* Top Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-white border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Available Chips Pool</div>
                <div className="text-xl font-mono font-bold text-slate-900 tabular-nums mt-1">
                  {(
                    (isAdminRoot && isMultiLoginStaff
                      ? accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin)?.chips
                      : undefined) ??
                    liveCaller?.chips ??
                    account.chips
                  ).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {isAdminRoot && isMultiLoginStaff
                    ? 'Main Admin Multi-Login (Shared SDM Pool)'
                    : ROLE_LABEL[account.role]}
                </div>
              </div>
              {isAdminRoot ? (
                <>
                  <div className="p-4 rounded-lg bg-white border border-emerald-200">
                    <div className="text-xs text-slate-500 font-medium">Pending Client Deposits</div>
                    <div className="text-xl font-mono font-bold text-emerald-700 tabular-nums mt-1">
                      {pendingDepositCount} Requests
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDashDwFilter('PENDING');
                        setDashDwTypeFilter('DEPOSIT');
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline mt-1"
                    >
                      Filter Deposits Only →
                    </button>
                  </div>
                  <div className="p-4 rounded-lg bg-white border border-orange-200">
                    <div className="text-xs text-slate-500 font-medium">Pending Client Withdrawals</div>
                    <div className="text-xl font-mono font-bold text-orange-600 tabular-nums mt-1">
                      {pendingWithdrawCount} Requests
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDashDwFilter('PENDING');
                        setDashDwTypeFilter('WITHDRAW');
                      }}
                      className="text-[11px] font-bold text-orange-600 hover:underline mt-1"
                    >
                      Filter Withdrawals Only →
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-4 rounded-lg bg-white border border-teal-200">
                    <div className="text-xs text-slate-500 font-medium">Client Wallet (Downline)</div>
                    <div className="text-xl font-mono font-bold text-teal-700 tabular-nums mt-1">
                      {(
                        liveCaller?.clientDownlineChips ??
                        downlineAccounts
                          .filter((u) => u.role === 'CLIENT')
                          .reduce((sum, u) => sum + u.chips, 0)
                      ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Live synced with connected Dashboard
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-white border border-sky-200">
                    <div className="text-xs text-slate-500 font-medium">Branch Clients</div>
                    <div className="text-xl font-mono font-bold text-sky-700 tabular-nums mt-1">
                      {allBranchClientsCount} Clients
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Manual: {manualBranchClientsCount} · Auto Signup: {signupBranchClientsCount}
                    </div>
                  </div>
                </>
              )}
              <div className="p-4 rounded-lg bg-white border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Upline Net P/L</div>
                {(() => {
                  const unifiedUplinePL = isAdminRoot
                    ? downlineAccounts
                        .filter(
                          (a) =>
                            a.parentId === (liveCaller?.id ?? account.id) &&
                            (a.role === 'SM' || a.role === 'M' || a.role === 'BR')
                        )
                        .reduce((s, a) => s + a.uplinkPL, 0)
                    : account.role === 'DASHBOARD'
                    ? ownerMaster?.uplinkPL ?? 0
                    : liveCaller?.uplinkPL ?? account.uplinkPL;
                  return (
                    <div
                      className={`text-xl font-mono font-bold tabular-nums mt-1 ${
                        unifiedUplinePL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {unifiedUplinePL >= 0
                        ? `+${unifiedUplinePL.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : unifiedUplinePL.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setActiveView(isAdminRoot ? 'settlement_page' : 'settlement_report')}
                  className="text-[11px] font-bold text-slate-700 hover:underline mt-1"
                >
                  {isAdminRoot ? 'Settlement Page →' : 'Settlement Report →'}
                </button>
              </div>
            </section>

            {/* All Created Dashboards & Branches · Live Deposit / Withdraw Monitor (SDM ONLY · View-Only) */}
            {isAdminRoot && (!isMultiLoginStaff || hasSdmPerm('branch_dw_monitor')) && (
            <>
            <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-[#0f172a] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[#f5cc2e] flex flex-wrap items-center gap-2">
                    <Layers className="w-4 h-4" />
                    <span>All Created Dashboards · Branch Deposit &amp; Withdraw Monitor</span>
                    <span className="px-2 py-0.5 rounded bg-white/15 text-neutral-100 text-[10px] font-mono">
                      VIEW ONLY · NO APPROVE / REJECT
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Live totals for every created Dashboard Desk &amp; Branch (Pending Deposit, Approved Deposit, Pending Withdraw, Approved Withdraw). Approvals &amp; rejections stay locked inside each Dashboard Desk.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="px-2.5 py-1 rounded bg-white/10 font-mono">
                    Dashboards: <strong>{dashboardMonitorSummary.totalDashboards}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded bg-emerald-600/85 font-mono">
                    App. Dep: <strong>{dashboardMonitorSummary.totals.approvedDepCount}</strong> ({dashboardMonitorSummary.totals.approvedDepAmount.toLocaleString()})
                  </span>
                  <span className="px-2.5 py-1 rounded bg-sky-600/85 font-mono">
                    App. Wdrl: <strong>{dashboardMonitorSummary.totals.approvedWdrlCount}</strong> ({dashboardMonitorSummary.totals.approvedWdrlAmount.toLocaleString()})
                  </span>
                  {isAdminRoot && hasSdmPerm('auth_remove') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSdm2faSearch('');
                        setSdm2faFilter('DASHBOARDS');
                        setSdmRemoveAllConfirm(null);
                        setSdmPolicyOpen(true);
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-[#14120a] font-bold inline-flex items-center gap-1"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>Dashboard 2FA Reset</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                      <th className="px-4 py-2.5">Dashboard Desk</th>
                      <th className="px-4 py-2.5">Branch / Master</th>
                      <th className="px-4 py-2.5 text-center">2FA Auth</th>
                      <th className="px-4 py-2.5 text-right">Pool Chips</th>
                      <th className="px-4 py-2.5 text-right text-amber-800">Pending Deposit</th>
                      <th className="px-4 py-2.5 text-right text-emerald-800">Approved Deposit</th>
                      <th className="px-4 py-2.5 text-right text-orange-800">Pending Withdraw</th>
                      <th className="px-4 py-2.5 text-right text-sky-800">Approved Withdraw</th>
                      <th className="px-4 py-2.5 text-right text-rose-700">Rejected</th>
                      <th className="px-4 py-2.5 text-right">Monitor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {dashboardMonitorSummary.rows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-500">
                          No Dashboards or Branches created yet. Create a Dashboard Desk in User Management to monitor branch activity here.
                        </td>
                      </tr>
                    ) : (
                      dashboardMonitorSummary.rows.map((row) => (
                        <tr
                          key={row.key}
                          className={`hover:bg-slate-50 ${
                            dwBranchFilter === row.key ? 'bg-amber-50/80' : ''
                          }`}
                        >
                          <td className="px-4 py-2.5 font-bold text-slate-900">{row.label}</td>
                          <td className="px-4 py-2.5 text-slate-700">{row.branchLabel}</td>
                          <td className="px-4 py-2.5 text-center whitespace-nowrap">
                            {row.dash ? (
                              row.dash.twoFactorEnabled ? (
                                isAdminRoot && hasSdmPerm('auth_remove') ? (
                                  <button
                                    type="button"
                                    onClick={() => row.dash && void handleSdmRemove2fa(row.dash)}
                                    title={`Remove 2FA Authenticator from ${row.dash.username}`}
                                    className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] inline-flex items-center gap-1"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Remove 2FA</span>
                                  </button>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    2FA ON
                                  </span>
                                )
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-bold">
                                  2FA OFF
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                            {row.poolChips.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            <span className="font-bold text-amber-700">{row.pendingDepCount}</span>
                            <span className="text-slate-500"> · {row.pendingDepAmount.toLocaleString()}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            <span className="font-bold text-emerald-700">{row.approvedDepCount}</span>
                            <span className="text-slate-500"> · {row.approvedDepAmount.toLocaleString()}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            <span className="font-bold text-orange-700">{row.pendingWdrlCount}</span>
                            <span className="text-slate-500"> · {row.pendingWdrlAmount.toLocaleString()}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            <span className="font-bold text-sky-700">{row.approvedWdrlCount}</span>
                            <span className="text-slate-500"> · {row.approvedWdrlAmount.toLocaleString()}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold text-rose-600">
                            {row.rejectedCount}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setDwBranchFilter(row.key);
                                setDashDwFilter('ALL');
                                setDashDwTypeFilter('ALL');
                              }}
                              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-black text-[#f5cc2e] font-bold text-[11px]"
                            >
                              Filter Logs
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-[#0b0b0b] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[#f5cc2e] flex flex-wrap items-center gap-2">
                    <span>Live Client Deposit &amp; Withdraw Log (View-Only)</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                        pendingDwCount > 0 ? 'bg-rose-600 text-white' : 'bg-white/15 text-neutral-200'
                      }`}
                    >
                      {pendingDwCount} Pending
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-mono font-bold">
                      {pendingDepositCount} Dep
                    </span>
                    <span className="px-2 py-0.5 rounded bg-orange-600/90 text-white text-[10px] font-mono font-bold">
                      {pendingWithdrawCount} Wdrl
                    </span>
                  </h2>
                  <p className="text-[11px] text-neutral-300">
                    All branch Pending, Approved, and Rejected requests appear live every 5 seconds. Main Admin monitoring only — approvals are disabled here.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={dwBranchFilter}
                    onChange={(e) => setDwBranchFilter(e.target.value)}
                    className="px-2.5 py-1 rounded bg-white/10 border border-white/20 text-xs text-white focus:outline-none"
                  >
                    <option value="ALL" className="text-slate-900">
                      All Dashboards &amp; Branches
                    </option>
                    {dashboardMonitorSummary.rows.map((row) => (
                      <option key={row.key} value={row.key} className="text-slate-900">
                        {row.label} · {row.branchLabel}
                      </option>
                    ))}
                  </select>
                  <div className="inline-flex rounded-md bg-white/10 p-0.5 border border-white/15 text-xs">
                    <button
                      type="button"
                      onClick={() => setDashDwTypeFilter('ALL')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dashDwTypeFilter === 'ALL' ? 'bg-white text-[#14120a]' : 'text-neutral-200'
                      }`}
                    >
                      All Types
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashDwTypeFilter('DEPOSIT')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dashDwTypeFilter === 'DEPOSIT' ? 'bg-emerald-500 text-white' : 'text-neutral-200'
                      }`}
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashDwTypeFilter('WITHDRAW')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dashDwTypeFilter === 'WITHDRAW' ? 'bg-orange-500 text-white' : 'text-neutral-200'
                      }`}
                    >
                      Withdraw
                    </button>
                  </div>
                  <div className="inline-flex rounded-md bg-white/10 p-0.5 border border-white/15 text-xs">
                    <button
                      type="button"
                      onClick={() => setDashDwFilter('PENDING')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dashDwFilter === 'PENDING' ? 'bg-[#f5cc2e] text-[#14120a]' : 'text-neutral-200'
                      }`}
                    >
                      Pending ({pendingDwCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashDwFilter('ALL')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dashDwFilter === 'ALL' ? 'bg-[#f5cc2e] text-[#14120a]' : 'text-neutral-200'
                      }`}
                    >
                      All ({dwRequests.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('dw_requests')}
                    className="text-xs font-bold text-[#f5cc2e] hover:underline"
                  >
                    Full Queue →
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                      <th className="px-4 py-2.5">Requested</th>
                      <th className="px-4 py-2.5">Client ID</th>
                      <th className="px-4 py-2.5">Branch / Desk</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Method / Ref</th>
                      <th className="px-4 py-2.5">Slip</th>
                      <th className="px-4 py-2.5 text-right">Amount (Pts)</th>
                      <th className="px-4 py-2.5">Status / Reason</th>
                      <th className="px-4 py-2.5 text-right">Desk Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {(() => {
                      const branchRow =
                        dwBranchFilter !== 'ALL'
                          ? dashboardMonitorSummary.rows.find((row) => row.key === dwBranchFilter)
                          : undefined;
                      const branchScoped = branchRow
                        ? dwRequests.filter((r) => branchRow.matchReq(r))
                        : dwRequests;
                      const byStatus =
                        dashDwFilter === 'PENDING'
                          ? branchScoped.filter((r) => r.status === 'PENDING')
                          : branchScoped.slice(0, 30);
                      const list =
                        dashDwTypeFilter === 'ALL'
                          ? byStatus
                          : byStatus.filter((r) => r.type === dashDwTypeFilter);
                      if (list.length === 0) {
                        return (
                          <tr>
                            <td colSpan={9} className="py-7 text-center text-slate-500">
                              {dashDwFilter === 'PENDING'
                                ? 'No pending client deposit or withdrawal requests right now.'
                                : 'No deposit or withdrawal requests logged yet.'}
                            </td>
                          </tr>
                        );
                      }
                      return list.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{req.username}</td>
                          <td className="px-4 py-2.5 text-slate-700">{req.branchName}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                                req.type === 'DEPOSIT'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-orange-100 text-orange-900'
                              }`}
                            >
                              {req.type}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            {req.method} · <span className="font-mono text-slate-700">{req.reference}</span>
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {req.slipImage ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDwSlipPreview({
                                    username: req.username,
                                    amount: req.amount,
                                    reference: req.reference,
                                    slipImage: req.slipImage!,
                                  })
                                }
                                className="px-2 py-1 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-[11px] inline-flex items-center gap-1"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                View Slip
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">No slip</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                            {req.amount.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                req.status === 'PENDING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : req.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {req.status}
                            </span>
                            {req.decisionReason && (
                              <div className="text-[11px] text-slate-600 mt-1 max-w-[200px] truncate" title={req.decisionReason}>
                                {req.decisionReason}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {req.status === 'PENDING' ? (
                              <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-600 font-semibold text-[11px]">
                                View Only · Desk Approves
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px]">
                                By {req.processedBy || 'Dashboard Desk'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </section>
            </>
            )}

            {/* Read-Only Branch Clients (Signup + Manual) & Connected Dashboard Desks on Master Panel */}
            {isMasterRole && (
              <>
                <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
                  <div className="bg-[#111827] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#f5cc2e] flex flex-wrap items-center gap-2">
                        <Users className="w-4 h-4" />
                        <span>My Branch Clients (Manual &amp; Auto Signup)</span>
                        <span className="px-2 py-0.5 rounded bg-white/15 text-white text-[11px] font-mono">
                          {allBranchClientsCount} Total
                        </span>
                      </h2>
                      <p className="text-[11px] text-neutral-300">
                        Live view of all self-signup and Dashboard-created manual clients under {account.branchName}. Pending D/W and Manual Client creation run inside your connected Dashboard.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-md bg-white/10 p-0.5 border border-white/15 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setClientSignupFilter('ALL')}
                          className={`px-2 py-1 rounded font-bold ${
                            clientSignupFilter === 'ALL' ? 'bg-[#f5cc2e] text-[#14120a]' : 'text-neutral-200'
                          }`}
                        >
                          All ({allBranchClientsCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientSignupFilter('SIGNUP')}
                          className={`px-2 py-1 rounded font-bold ${
                            clientSignupFilter === 'SIGNUP' ? 'bg-sky-500 text-white' : 'text-neutral-200'
                          }`}
                        >
                          Self-Signup ({signupBranchClientsCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientSignupFilter('MANUAL')}
                          className={`px-2 py-1 rounded font-bold ${
                            clientSignupFilter === 'MANUAL' ? 'bg-amber-500 text-slate-900' : 'text-neutral-200'
                          }`}
                        >
                          Manual ({manualBranchClientsCount})
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveView('bonus')}
                        className="px-2.5 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>Bonus by Date →</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectParentId(null);
                          setRoleFilter('CLIENT');
                          setActiveView('user_management');
                        }}
                        className="text-xs font-bold text-[#f5cc2e] hover:underline"
                      >
                        User Management →
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                          <th className="px-4 py-2.5">#</th>
                          <th className="px-4 py-2.5">Client Username</th>
                          <th className="px-4 py-2.5">Source</th>
                          <th className="px-4 py-2.5">Display Name</th>
                          <th className="px-4 py-2.5 text-right">Available Chips</th>
                          <th className="px-4 py-2.5 text-right">Exposure</th>
                          <th className="px-4 py-2.5 text-right">P/L</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5 text-center">Inspect</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 tabular-nums">
                        {masterBranchClients.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-7 text-center text-slate-500">
                              No clients under this branch yet. Manual clients added from your connected Dashboard or client self-signups will appear here.
                            </td>
                          </tr>
                        ) : (
                          masterBranchClients.slice(0, 15).map((u, idx) => (
                            <tr key={u.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                              <td className="px-4 py-2.5 font-bold text-slate-900">{u.username}</td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    u.signupType === 'SIGNUP'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {u.signupType === 'SIGNUP' ? 'SIGNUP' : 'MANUAL'}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-slate-700">{u.displayName}</td>
                              <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                                {u.chips.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                                {u.exposure.toFixed(2)}
                              </td>
                              <td
                                className={`px-4 py-2.5 text-right font-mono font-bold ${
                                  u.myPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {u.myPL.toFixed(2)}
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                    u.userLocked ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {u.userLocked ? 'LOCKED' : 'ACTIVE'}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    title="Inspect Client Profile"
                                    onClick={() => setProfileInspector({ user: u, tab: 'basic_detail' })}
                                    className="w-7 h-7 rounded bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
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
              </>
            )}

            {/* Site Support & Bonus editors moved to dedicated WhatsApp Link & Bonus tabs */}

            {/* SDM Live Domains, Backup Mirrors & Short Link Manager (/c, /m, /go/:slug) */}
            {isAdminRoot && (() => {
              const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
              const activeClientBase = (domainConfigDraft.primaryClientUrl || currentOrigin).replace(/\/+$/, '');
              const activeMasterBase = (domainConfigDraft.primaryMasterUrl || `${currentOrigin}/m`).replace(/\/+$/, '');
              const quickLinks = [
                { key: 'short-client', title: 'Short Client Link', url: `${activeClientBase}/c` },
                { key: 'short-signup', title: 'Short Signup Link', url: `${activeClientBase}/c/signup` },
                { key: 'short-master', title: 'Short Master / Admin Link', url: activeMasterBase },
                { key: 'short-cb', title: 'BETNEX Callback URL', url: `${activeClientBase}/api/betnex/callback` },
                { key: 'short-dm-cb', title: 'Diamond Callback URL', url: `${activeClientBase}/api/v1/diamond-callback` },
              ];

              return (
                <section className="rounded-lg bg-white border border-sky-300 shadow-sm overflow-hidden">
                  <div className="bg-[#0c1b2a] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
                        <Globe className="w-4 h-4 text-sky-400" />
                        <span>Live Domains, Backup Mirrors &amp; Short Links (/c, /m, /go/...)</span>
                      </h2>
                      <p className="text-[11px] text-sky-100/80">
                        Agar link block ho toh yahan se naya domain ya backup mirror 1 click mein live karein — code change ki zaroorat nahi.
                      </p>
                    </div>
                    {domainDirty && (
                      <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold">
                        Unsaved Changes
                      </span>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 space-y-5 text-xs">
                    {/* Quick Copy Active Short Links */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {quickLinks.map((ql) => (
                        <div
                          key={ql.key}
                          className="p-2.5 rounded-md border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-700">{ql.title}</div>
                            <div className="font-mono text-[11px] text-sky-800 break-all mt-0.5">{ql.url}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyDomainLink(ql.url, ql.key)}
                              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1 text-[11px]"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedDomainKey === ql.key ? 'Copied!' : 'Copy'}</span>
                            </button>
                            {ql.key !== 'short-cb' && ql.key !== 'short-dm-cb' && (
                              <a
                                href={ql.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 text-[11px]"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Open</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Primary Domain Configuration Form */}
                    <form onSubmit={handleSaveDomainConfigForm} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Active Primary Client URL
                        </label>
                        <input
                          type="text"
                          value={domainConfigDraft.primaryClientUrl}
                          onChange={(e) => {
                            setDomainDirty(true);
                            setDomainConfigDraft((prev) => ({ ...prev, primaryClientUrl: e.target.value }));
                          }}
                          placeholder="https://wz99.in (blank = current host)"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Active Master / Admin URL (Optional)
                        </label>
                        <input
                          type="text"
                          value={domainConfigDraft.primaryMasterUrl}
                          onChange={(e) => {
                            setDomainDirty(true);
                            setDomainConfigDraft((prev) => ({ ...prev, primaryMasterUrl: e.target.value }));
                          }}
                          placeholder="https://admin.wz99.in or https://wz99.in/m"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Active Mirror Note
                        </label>
                        <input
                          type="text"
                          value={domainConfigDraft.activeDomainNote || ''}
                          onChange={(e) => {
                            setDomainDirty(true);
                            setDomainConfigDraft((prev) => ({ ...prev, activeDomainNote: e.target.value }));
                          }}
                          placeholder="e.g. Mirror #2 Live for India"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <div>
                        <button
                          type="submit"
                          disabled={domainBusy}
                          className="w-full px-4 py-2.5 rounded-md bg-sky-700 hover:bg-sky-800 text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                        >
                          {domainBusy ? 'Saving...' : 'Save Domain Settings'}
                        </button>
                      </div>
                    </form>

                    {/* Backup Mirrors Pool */}
                    <div className="rounded-md border border-slate-200 p-3.5 bg-slate-50/70 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <RefreshCw className="w-3.5 h-3.5 text-sky-700" />
                            <span>Backup Mirror Domains (1-Click Switch if Blocked)</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Railway Custom Domains mein backup domains lagayein aur yahan save rakhein. Block hone par 1 click mein Activate karein.
                          </div>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <input
                            type="text"
                            value={newBackupDomainInput}
                            onChange={(e) => setNewBackupDomainInput(e.target.value)}
                            placeholder="e.g. wz88.in or play.wz77.com"
                            className="flex-1 sm:w-56 px-3 py-1.5 rounded border border-slate-300 bg-white font-mono text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            disabled={domainBusy || !newBackupDomainInput.trim()}
                            onClick={handleAddBackupMirror}
                            className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Mirror</span>
                          </button>
                        </div>
                      </div>

                      {domainConfigDraft.backupDomains.length === 0 ? (
                        <div className="text-[11px] text-slate-500 italic">
                          No backup mirror domains added yet. Add 1-2 extra short domains above so switching takes 1 second if your main URL is blocked.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {domainConfigDraft.backupDomains.map((mirror) => (
                            <div
                              key={mirror}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-slate-200 bg-white"
                            >
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-slate-900 truncate">{mirror}</div>
                                <div className="font-mono text-[10px] text-slate-500 truncate">{mirror}/c</div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={domainBusy}
                                  onClick={() => handleActivateBackupMirror(mirror)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                                >
                                  Activate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyDomainLink(`${mirror}/c`, `mir-${mirror}`)}
                                  className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                                >
                                  {copiedDomainKey === `mir-${mirror}` ? 'Copied' : 'Copy /c'}
                                </button>
                                <button
                                  type="button"
                                  disabled={domainBusy}
                                  onClick={() => handleRemoveBackupMirror(mirror)}
                                  className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                  title="Remove mirror"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Custom Short Links (/go/:slug) Builder & Table */}
                    <div className="rounded-md border border-slate-200 p-3.5 space-y-3">
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-sky-700" />
                          <span>Custom Short Links (/go/slug)</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Short links clients ko share karein. Agar domain ya WhatsApp/APK badle, bas destination update karein — purana short link automatic naye URL par redirect karega.
                        </div>
                      </div>

                      <form onSubmit={handleAddShortLink} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Short Slug (/go/...)</label>
                          <input
                            type="text"
                            value={newShortSlug}
                            onChange={(e) => setNewShortSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                            placeholder="vip / app / wa"
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Label</label>
                          <input
                            type="text"
                            value={newShortLabel}
                            onChange={(e) => setNewShortLabel(e.target.value)}
                            placeholder="VIP Play Link"
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Type</label>
                          <select
                            value={newShortTargetType}
                            onChange={(e) => {
                              const nextType = e.target.value === 'URL' ? 'URL' : 'INTERNAL';
                              setNewShortTargetType(nextType);
                              setNewShortTarget(nextType === 'INTERNAL' ? '/c' : 'https://');
                            }}
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs text-slate-900 bg-white"
                          >
                            <option value="INTERNAL">Site Page (/c, /c/signup, /m)</option>
                            <option value="URL">External / Mirror URL (https://)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Destination Target</label>
                          <input
                            type="text"
                            value={newShortTarget}
                            onChange={(e) => setNewShortTarget(e.target.value)}
                            placeholder={newShortTargetType === 'INTERNAL' ? '/c' : 'https://newmirror.com/c'}
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono text-xs text-slate-900"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={domainBusy}
                          className="px-3 py-1.5 rounded bg-sky-700 hover:bg-sky-800 text-white font-bold inline-flex items-center justify-center gap-1 h-[30px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Short Link</span>
                        </button>
                      </form>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                              <th className="px-3 py-2">Short URL</th>
                              <th className="px-3 py-2">Label</th>
                              <th className="px-3 py-2">Destination</th>
                              <th className="px-3 py-2 text-center">Clicks</th>
                              <th className="px-3 py-2 text-center">Status</th>
                              <th className="px-3 py-2 text-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {domainConfigDraft.shortLinks.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-4 text-center text-slate-500">
                                  No short links configured yet.
                                </td>
                              </tr>
                            ) : (
                              domainConfigDraft.shortLinks.map((item) => {
                                const fullShortUrl = `${activeClientBase}/go/${item.slug}`;
                                return (
                                  <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-3 py-2 font-mono font-bold text-sky-800">
                                      /go/{item.slug}
                                    </td>
                                    <td className="px-3 py-2 text-slate-800 font-medium">{item.label}</td>
                                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600 max-w-[260px] truncate">
                                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 mr-1.5 text-[10px]">
                                        {item.targetType}
                                      </span>
                                      {item.target}
                                    </td>
                                    <td className="px-3 py-2 text-center font-mono font-bold text-slate-700">
                                      {item.clicks ?? 0}
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                      <button
                                        type="button"
                                        disabled={domainBusy}
                                        onClick={() => handleToggleShortLink(item.id)}
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                          item.enabled
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-slate-200 text-slate-600'
                                        }`}
                                      >
                                        {item.enabled ? 'ACTIVE' : 'PAUSED'}
                                      </button>
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleCopyDomainLink(fullShortUrl, `sl-${item.id}`)}
                                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1 text-[10px]"
                                        >
                                          <Copy className="w-3 h-3" />
                                          <span>{copiedDomainKey === `sl-${item.id}` ? 'Copied' : 'Copy'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={domainBusy}
                                          onClick={() => handleDeleteShortLink(item.id, item.slug)}
                                          className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                          title="Delete short link"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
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
                    </div>

                    <div className="p-3 rounded bg-sky-50 border border-sky-200 text-[11px] text-sky-900 space-y-1">
                      <div className="font-bold">Domain Setup Steps:</div>
                      <div>1. Add custom domain in hosting settings.</div>
                      <div>2. Add it to Backup Mirrors and click <span className="font-bold">Activate</span>.</div>
                      <div>3. <span className="font-mono font-bold">/c</span> (Client), <span className="font-mono font-bold">/m</span> (Master/Admin), <span className="font-mono font-bold">/go/play</span>.</div>
                    </div>

                    {domainError && (
                      <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                        {domainError}
                      </div>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* Main Admin Multi-Login Staff Panel (Primary SDM Only) */}
            {isPrimarySdm && (
              <section className="rounded-lg bg-white border border-purple-200 shadow-sm overflow-hidden">
                <div className="bg-[#1b112c] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
                      <Users className="w-4 h-4 text-purple-300" />
                      <span>Main Admin Multi-Login Staff</span>
                      <span className="px-2 py-0.5 rounded bg-white/15 text-white text-[11px] font-mono">
                        {sdmMultiLogins.length} Login(s)
                      </span>
                    </h2>
                    <p className="text-[11px] text-purple-200">
                      Create &amp; manage Main Admin staff logins for shared branch monitoring, Master setup, bonus control, and reporting (cannot mint chips or delete accounts).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateSdmMultiLogin}
                    className="px-3.5 py-2 rounded-md bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Main Admin Multi-Login</span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                        <th className="px-4 py-2.5">Username</th>
                        <th className="px-4 py-2.5">Display Name</th>
                        <th className="px-4 py-2.5">Access Permissions</th>
                        <th className="px-4 py-2.5">2FA Status</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Created</th>
                        <th className="px-4 py-2.5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {sdmMultiLogins.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-5 text-center text-slate-500">
                            No Main Admin Multi-Login staff added yet. Click &quot;Add Main Admin Multi-Login&quot; above to create one.
                          </td>
                        </tr>
                      ) : (
                        sdmMultiLogins.map((ml) => {
                          const mlPerms = Array.isArray(ml.sdmPermissions)
                            ? ml.sdmPermissions
                            : ALL_SDM_MULTI_PERMISSION_KEYS;
                          return (
                          <tr key={ml.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-bold text-slate-900">
                              <div className="flex items-center gap-1.5">
                                <span>{ml.username}</span>
                                <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                                  SDM MULTI
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">{ml.displayName}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap gap-1 max-w-[260px]">
                                {mlPerms.length === 0 ? (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                    View Only
                                  </span>
                                ) : mlPerms.length === ALL_SDM_MULTI_PERMISSION_KEYS.length ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    All Access ({mlPerms.length})
                                  </span>
                                ) : (
                                  mlPerms.slice(0, 3).map((pk) => {
                                    const meta = SDM_MULTI_PERMISSION_OPTIONS.find((o) => o.key === pk);
                                    return (
                                      <span
                                        key={pk}
                                        className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9.5px] font-semibold"
                                      >
                                        {meta?.label || pk}
                                      </span>
                                    );
                                  })
                                )}
                                {mlPerms.length > 3 && mlPerms.length < ALL_SDM_MULTI_PERMISSION_KEYS.length && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[9.5px] font-bold">
                                    +{mlPerms.length - 3} more
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  ml.twoFactorEnabled
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {ml.twoFactorEnabled ? '2FA ACTIVE' : '2FA OFF'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  ml.userLocked ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {ml.userLocked ? 'LOCKED' : 'ACTIVE'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                              {new Date(ml.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  title="Edit Access Permissions"
                                  onClick={() => {
                                    setEditPermsTarget(ml);
                                    setEditPermsDraft(
                                      Array.isArray(ml.sdmPermissions)
                                        ? [...ml.sdmPermissions]
                                        : [...ALL_SDM_MULTI_PERMISSION_KEYS]
                                    );
                                    setEditPermsError('');
                                  }}
                                  className="px-2 h-7 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  <span>Access</span>
                                </button>
                                <button
                                  type="button"
                                  title="P - Reset Password"
                                  onClick={() => {
                                    setResetPwTarget(ml);
                                    setResetPwValue('');
                                    setResetPwCallerPw('');
                                    setResetPwError('');
                                  }}
                                  className="px-2 h-7 rounded bg-[#0e7490] hover:bg-[#0891b2] text-white font-bold text-[10px] inline-flex items-center gap-1"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>Reset PW</span>
                                </button>
                                <button
                                  type="button"
                                  title="CS - Lock / Unlock"
                                  onClick={() => {
                                    setLockModalTarget(ml);
                                    setStatusSelectValue(ml.userLocked ? 'USER_LOCKED' : 'ACTIVE');
                                    setStatusCallerPw('');
                                    setStatusRemark('');
                                    setStatusError('');
                                  }}
                                  className={`w-7 h-7 rounded font-bold text-xs flex items-center justify-center ${
                                    ml.userLocked ? 'bg-rose-600 text-white' : 'bg-[#ec6b98] hover:bg-[#db5483] text-white'
                                  }`}
                                >
                                  CS
                                </button>
                                {isAdminRoot && ml.twoFactorEnabled && (
                                  <button
                                    type="button"
                                    title="Remove Google Authenticator (2FA)"
                                    onClick={() => handleSdmRemove2fa(ml)}
                                    className="px-2 h-7 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] inline-flex items-center gap-1"
                                  >
                                    <ShieldOff className="w-3 h-3" />
                                    <span>Remove 2FA</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Session Expiry & Force Logout"
                                  onClick={() => {
                                    setSessionModalTarget(ml);
                                    setSessionExpiryDraft(
                                      ml.sessionExpiryMinutes !== undefined ? String(ml.sessionExpiryMinutes) : ''
                                    );
                                    setSessionForceExpire(false);
                                    setSessionError('');
                                  }}
                                  className="w-7 h-7 rounded bg-purple-700 hover:bg-purple-800 text-white flex items-center justify-center"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete Main Admin Multi-Login"
                                  onClick={() => {
                                    setDeleteTarget(ml);
                                    setDeleteError('');
                                  }}
                                  className="w-7 h-7 rounded bg-rose-700 hover:bg-rose-800 text-white flex items-center justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
            )}

            {/* Sports & Game API Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {DASHBOARD_SPORTS.map((item) => {
                const apiCfg = gameApis.find((g) => g.sport === item.sport);
                const matchCount = matches.filter((m) => m.sport === item.sport).length;
                return (
                  <div
                    key={item.sport}
                    className="group rounded-lg overflow-hidden bg-white shadow-sm border border-slate-200 flex flex-col"
                  >
                    <div className="relative h-36 overflow-hidden">
                      <SportArtwork sport={item.sport} title={item.title} className="w-full h-full" />
                      <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between">
                        <span className="font-display font-bold text-xl text-white drop-shadow">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            apiCfg?.lastStatus === 'connected'
                              ? 'bg-emerald-600 text-white'
                              : apiCfg?.enabled === false
                              ? 'bg-rose-600 text-white'
                              : 'bg-black/65 text-[#f5cc2e]'
                          }`}
                        >
                          {apiCfg?.lastStatus === 'connected'
                            ? 'API Live'
                            : apiCfg?.enabled === false
                            ? 'Disabled'
                            : `${matchCount} Markets`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title="Manage option is locked"
                      className="w-full py-2.5 bg-[#f5cc2e]/60 text-[#111827]/70 text-sm font-bold cursor-not-allowed inline-flex items-center justify-center gap-1.5 select-none"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Manage</span>
                    </button>
                  </div>
                );
              })}
            </section>

            {/* Real-Time Per-Branch Summary Cards & Open/Closed Buckets (Main Admin SDM Only) */}
            {isAdminRoot && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-lg text-slate-900">
                      Branch Summary · Real-Time Exposure & Mass-Settle
                    </h2>
                    <p className="text-xs text-slate-500">
                      Live branch metrics refreshed automatically every 5 seconds.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('branch_hierarchy')}
                    className="text-xs font-bold text-amber-700 hover:underline"
                  >
                    Open / Closed Bucket Table →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {branchSummaryCards.map((item) => (
                    <div
                      key={item.branch.id}
                      className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                    >
                      <div className="bg-[#0b0b0b] text-white px-4 py-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#f5cc2e] truncate">
                            {item.branch.branchName}
                          </div>
                          <div className="text-[11px] text-neutral-300 font-mono truncate">
                            {item.branch.username} · {item.branch.branchCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBucketStatus(item.branch)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            item.branch.bucketStatus === 'OPEN'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {item.branch.bucketStatus} BUCKET
                        </button>
                      </div>

                      <div className="p-4 grid grid-cols-3 gap-2 text-center border-b border-slate-100 tabular-nums">
                        <div className="p-2 rounded bg-slate-50 border border-slate-100">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Active Users
                          </div>
                          <div className="text-base font-mono font-bold text-slate-900 mt-0.5">
                            {item.activeUsers}
                            <span className="text-[11px] font-normal text-slate-500">/{item.totalUsers}</span>
                          </div>
                        </div>
                        <div className="p-2 rounded bg-slate-50 border border-slate-100">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Current Balance
                          </div>
                          <div className="text-sm font-mono font-bold text-emerald-700 mt-0.5 truncate">
                            {item.currentBalance.toLocaleString()}
                          </div>
                        </div>
                        <div className="p-2 rounded bg-slate-50 border border-slate-100">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 flex items-center justify-center gap-1">
                            {item.totalExposure > 0 && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                            )}
                            Total Exposure
                          </div>
                          <div
                            className={`text-sm font-mono font-bold mt-0.5 truncate ${
                              item.totalExposure > 0 ? 'text-rose-600' : 'text-slate-700'
                            }`}
                          >
                            {item.totalExposure.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="px-4 py-2.5 bg-slate-50/70 flex items-center justify-between gap-2 text-xs">
                        <div className="tabular-nums">
                          <span className="text-slate-500">Pending Settle: </span>
                          <span
                            className={`font-mono font-bold ${
                              item.branch.settlementBalance > 0
                                ? 'text-[#008000]'
                                : item.branch.settlementBalance < 0
                                ? 'text-[#cc0000]'
                                : 'text-slate-500'
                            }`}
                          >
                            {item.branch.settlementBalance.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectParentId(item.branch.id);
                              setRoleFilter('ALL');
                              setActiveView('user_management');
                            }}
                            className="px-2.5 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-[11px]"
                          >
                            Users
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMassSettleBranch(item);
                              setMassSettleMethod('CASH');
                              setMassSettleRemark(`Mass-settled ${item.branch.branchName}`);
                              setMassSettleVoidOpen(false);
                              setMassSettleError('');
                            }}
                            disabled={item.unsettledCount === 0 && item.openBetsCount === 0}
                            className={`px-3 py-1 rounded font-bold text-[11px] transition-colors ${
                              item.unsettledCount > 0 || item.openBetsCount > 0
                                ? 'bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a]'
                                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Mass-Settle
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {!isDashboardDesk && (
              <>
                {/* 30-Day Daily Profit/Loss Trends Across All Branches */}
                <div className="mt-6">
                  <BranchPLChart trends={plTrends30d} />
                </div>

                {/* Interactive Hierarchical Upline–Downline P/L Flow Tree */}
                <div className="mt-6">
                  <UplineDownlineTree
                    accounts={accounts}
                    currentAccountId={account.id}
                    onInspectNode={(nodeAcc) => {
                      if (nodeAcc.role === 'CLIENT') {
                        setInspectParentId(nodeAcc.parentId || null);
                        setUserSearch(nodeAcc.username);
                      } else {
                        setInspectParentId(nodeAcc.id);
                        setUserSearch('');
                      }
                      setRoleFilter('ALL');
                      setActiveView('user_management');
                    }}
                  />
                </div>
              </>
            )}
          </>
        )}

        {/* 1A. DEDICATED WHATSAPP LINK TAB (SDM ONLY: Site Support + Per-Master/Branch WhatsApp List) */}
        {activeView === 'whatsapp_link' && isAdminRoot && (() => {
          const branchList = accounts
            .filter((u) => (u.role === 'SM' || u.role === 'M' || u.role === 'BR') && !u.isMultiLogin)
            .filter((u) => {
              const q = branchWhatsappSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                u.username.toLowerCase().includes(q) ||
                (u.branchName || '').toLowerCase().includes(q) ||
                (u.displayName || '').toLowerCase().includes(q)
              );
            })
            .sort((a, b) => a.username.localeCompare(b.username));
          const toSafeWaHref = (raw: string, platform?: 'instagram' | 'telegram') => {
            const v = raw.trim();
            if (!v) return '';
            let candidate = '';
            if (/^(https?:\/\/)/i.test(v)) {
              candidate = v;
            } else if (
              /^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|walink\.me|wa\.link|t\.me|telegram\.me|telegram\.dog|instagram\.com|www\.instagram\.com|bit\.ly|www\.)\//i.test(
                v
              )
            ) {
              candidate = `https://${v}`;
            } else if (/^[+\d\s()-]{8,24}$/.test(v) && !platform) {
              const digits = v.replace(/\D/g, '');
              candidate = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
            } else if (platform && /^@?[a-zA-Z0-9._]{2,64}$/.test(v)) {
              const handle = v.replace(/^@+/, '');
              candidate = platform === 'instagram' ? `https://instagram.com/${handle}` : `https://t.me/${handle}`;
            }
            if (!candidate) return '';
            try {
              const p = new URL(candidate);
              return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : '';
            } catch {
              return '';
            }
          };
          return (
            <div className="space-y-5">
              {/* Site Support (WhatsApp / Social Links) & Android APK Download */}
              <section className="rounded-lg bg-white border border-amber-300 shadow-sm overflow-hidden">
                <div className="bg-[#14120a] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#f5cc2e]" />
                      <span>Manual WhatsApp, Instagram, Telegram &amp; APK Links (SDM)</span>
                    </h2>
                    <p className="text-[11px] text-neutral-300">
                      Update manual links for Contact On WhatsApp, Follow On WhatsApp, 24/7 Need Help (WhatsApp / Instagram / Telegram), Withdraw Password Reset &amp; APK Download.
                    </p>
                  </div>
                </div>
                <form onSubmit={handleSaveSupportSettings} className="p-4 sm:p-5 space-y-3 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-amber-700" />
                        Contact On WhatsApp Link
                      </label>
                      <input
                        type="text"
                        value={contactWhatsappUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setContactWhatsappUrlDraft(e.target.value);
                        }}
                        placeholder="https://walink.me/... or https://wa.me/91..."
                        className="w-full px-3 py-2 rounded-md border border-amber-300 bg-amber-50/40 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        Site WhatsApp Link or Number
                      </label>
                      <input
                        type="text"
                        value={supportWhatsappDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setSupportWhatsappDraft(e.target.value);
                        }}
                        placeholder="https://wa.me/919876543210"
                        className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-amber-700" />
                        Withdraw Password Reset Link
                      </label>
                      <input
                        type="text"
                        value={withdrawPwResetUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setWithdrawPwResetUrlDraft(e.target.value);
                        }}
                        placeholder="https://walink.me/... (blank = Site WhatsApp)"
                        className="w-full px-3 py-2 rounded-md border border-amber-300 bg-amber-50/40 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5 text-sky-700" />
                        Android APK Download URL (Optional)
                      </label>
                      <input
                        type="text"
                        value={apkDownloadUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setApkDownloadUrlDraft(e.target.value);
                        }}
                        placeholder="https://.../winzilla.apk (or blank for WebAPK)"
                        className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        Contact For Manual New ID / Follow WA Link
                      </label>
                      <input
                        type="text"
                        value={followWhatsappUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setFollowWhatsappUrlDraft(e.target.value);
                        }}
                        placeholder="https://walink.me/... (CONTACT FOR MANUAL NEW ID)"
                        className="w-full px-3 py-2 rounded-md border border-emerald-300 bg-emerald-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        Need Help (24/7 Banner) WhatsApp Link
                      </label>
                      <input
                        type="text"
                        value={needHelpWhatsappUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setNeedHelpWhatsappUrlDraft(e.target.value);
                        }}
                        placeholder="https://walink.me/... (24/7 support banner)"
                        className="w-full px-3 py-2 rounded-md border border-emerald-300 bg-emerald-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-pink-600" />
                        Instagram Link (24/7 Banner)
                      </label>
                      <input
                        type="text"
                        value={instagramUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setInstagramUrlDraft(e.target.value);
                        }}
                        placeholder="https://instagram.com/yourhandle"
                        className="w-full px-3 py-2 rounded-md border border-pink-300 bg-pink-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-pink-500"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-sky-600" />
                        Telegram Link (24/7 Banner)
                      </label>
                      <input
                        type="text"
                        value={telegramUrlDraft}
                        onChange={(e) => {
                          setSupportDirty(true);
                          setTelegramUrlDraft(e.target.value);
                        }}
                        placeholder="https://t.me/yourchannel"
                        className="w-full px-3 py-2 rounded-md border border-sky-300 bg-sky-50/30 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer mr-2">
                        <input
                          type="checkbox"
                          checked={applySupportToAll}
                          onChange={(e) => setApplySupportToAll(e.target.checked)}
                          className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <span>Apply to all Masters &amp; Clients right now (uncheck to keep custom per-branch links)</span>
                      </label>
                      {toSafeWaHref(contactWhatsappUrlDraft) && (
                        <a
                          href={toSafeWaHref(contactWhatsappUrlDraft)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-bold hover:bg-amber-200"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Test Contact WA</span>
                        </a>
                      )}
                      {toSafeWaHref(followWhatsappUrlDraft) && (
                        <a
                          href={toSafeWaHref(followWhatsappUrlDraft)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Test Follow WA</span>
                        </a>
                      )}
                      {toSafeWaHref(needHelpWhatsappUrlDraft || supportWhatsappDraft) && (
                        <a
                          href={toSafeWaHref(needHelpWhatsappUrlDraft || supportWhatsappDraft)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Test 24/7 WA</span>
                        </a>
                      )}
                      {toSafeWaHref(instagramUrlDraft, 'instagram') && (
                        <a
                          href={toSafeWaHref(instagramUrlDraft, 'instagram')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-pink-100 text-pink-800 font-bold hover:bg-pink-200"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Test Instagram</span>
                        </a>
                      )}
                      {toSafeWaHref(telegramUrlDraft, 'telegram') && (
                        <a
                          href={toSafeWaHref(telegramUrlDraft, 'telegram')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-100 text-sky-800 font-bold hover:bg-sky-200"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Test Telegram</span>
                        </a>
                      )}
                      {toSafeWaHref(withdrawPwResetUrlDraft) && (
                        <a
                          href={toSafeWaHref(withdrawPwResetUrlDraft)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-bold hover:bg-amber-200"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Test W-PW Reset</span>
                        </a>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={supportBusy}
                      className="px-5 py-2.5 rounded-md bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] font-extrabold text-xs shadow-sm disabled:opacity-60"
                    >
                      {supportBusy ? 'Updating Site...' : 'Save & Activate Live Now'}
                    </button>
                  </div>
                  {supportError && (
                    <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                      {supportError}
                    </div>
                  )}
                </form>
              </section>

              {/* Master / Branch Individual WhatsApp Support List */}
              <section className="rounded-lg bg-white border border-emerald-300 shadow-sm overflow-hidden">
                <div className="bg-[#064e3b] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-emerald-100 flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-emerald-300" />
                      <span>Master / Branch WhatsApp Support List ({branchList.length})</span>
                    </h2>
                    <p className="text-[11px] text-emerald-200">
                      Update WhatsApp support link for each Master / Branch.
                    </p>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-200" />
                    <input
                      type="text"
                      value={branchWhatsappSearch}
                      onChange={(e) => setBranchWhatsappSearch(e.target.value)}
                      placeholder="Search branch..."
                      className="pl-8 pr-3 py-1.5 rounded-md bg-white/10 border border-emerald-300/40 text-xs text-white placeholder-emerald-200/70 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                    />
                  </div>
                </div>
                {branchWhatsappError && (
                  <div className="mx-5 mt-3 p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {branchWhatsappError}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-emerald-50 border-b border-emerald-200 text-emerald-950 uppercase text-[11px]">
                        <th className="px-4 py-3">Master / Branch</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3 min-w-[280px]">WhatsApp Support Link / Number</th>
                        <th className="px-4 py-3 text-center">Action</th>
                        <th className="px-4 py-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {branchList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500 font-semibold">
                            No Master / Branch accounts found.
                          </td>
                        </tr>
                      ) : (
                        branchList.map((branch) => {
                          const draftVal = branchWhatsappDrafts[branch.id] ?? branch.supportWhatsapp ?? '';
                          const savedWa = (branch.supportWhatsapp || '').trim();
                          const isBusy = branchWhatsappBusyId === branch.id;
                          const testHref = toSafeWaHref(draftVal || savedWa);
                          return (
                            <tr key={branch.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-mono font-extrabold text-slate-900">{branch.username}</div>
                                <div className="text-[11px] text-slate-500">{branch.branchName || branch.displayName}</div>
                              </td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-bold text-[10px] text-slate-700">
                                  {branch.role}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={draftVal}
                                    onChange={(e) =>
                                      setBranchWhatsappDrafts((prev) => ({
                                        ...prev,
                                        [branch.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="https://wa.me/919876543210 or 9876543210"
                                    className="w-full px-3 py-1.5 rounded border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                  />
                                  {testHref && (
                                    <a
                                      href={testHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 shrink-0"
                                      title="Test WhatsApp Link"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleSaveBranchWhatsapp(branch)}
                                  className="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                                >
                                  {isBusy ? 'Updating...' : 'Update'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-center whitespace-nowrap">
                                {savedWa ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    ACTIVE
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 text-[11px] font-bold">
                                    Site Default
                                  </span>
                                )}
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
          );
        })()}

        {/* 1B. DEDICATED BONUS TAB (SDM: Settings + Manual Bonus Settle · Master: Date-wise Read-Only Bonus View) */}
        {activeView === 'bonus' && (() => {
          const canSdmSettleBonus =
            isAdminRoot && (hasSdmPerm('settlement') || hasSdmPerm('settlement_page'));
          const toIstDateKey = (iso: string) => {
            const d = new Date(iso);
            if (Number.isNaN(d.getTime())) return '';
            return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
          };
          const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
          const yesterdayIst = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA', {
            timeZone: 'Asia/Kolkata',
          });

          const branchOptions = Array.from(
            new Map(
              refillBonusRecords.map((r) => [
                r.branchId,
                { id: r.branchId, label: `${r.branchUsername}${r.branchName ? ` (${r.branchName})` : ''}` },
              ])
            ).values()
          );

          const dateAndSearchMatched = refillBonusRecords.filter((r) => {
            const dKey = toIstDateKey(r.createdAt);
            if (bonusDateFrom && dKey && dKey < bonusDateFrom) return false;
            if (bonusDateTo && dKey && dKey > bonusDateTo) return false;
            if (isAdminRoot && bonusBranchFilter !== 'ALL' && r.branchId !== bonusBranchFilter) return false;
            const q = bonusListSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              r.clientUsername.toLowerCase().includes(q) ||
              r.branchUsername.toLowerCase().includes(q) ||
              r.dashboardUsername.toLowerCase().includes(q) ||
              (r.reference || '').toLowerCase().includes(q)
            );
          });

          const activeMatched = dateAndSearchMatched.filter((r) => (r.status || 'ACTIVE') === 'ACTIVE');
          const settledMatched = dateAndSearchMatched.filter((r) => r.status === 'SETTLED');
          const filteredBonus = dateAndSearchMatched.filter((r) => {
            if (bonusStatusFilter === 'ACTIVE') return (r.status || 'ACTIVE') === 'ACTIVE';
            if (bonusStatusFilter === 'SETTLED') return r.status === 'SETTLED';
            return true;
          });

          const totalBonusGiven = dateAndSearchMatched.reduce((s, r) => s + Number(r.bonusAmount || 0), 0);
          const activeBonusTotal = activeMatched.reduce((s, r) => s + Number(r.bonusAmount || 0), 0);
          const settledBonusTotal = settledMatched.reduce((s, r) => s + Number(r.bonusAmount || 0), 0);
          const totalRefillVolume = dateAndSearchMatched.reduce((s, r) => s + Number(r.refillAmount || 0), 0);
          const uniqueClients = new Set(dateAndSearchMatched.map((r) => r.clientId)).size;
          const activePct = Number(bonusConfigDraft.refillBonusPercent ?? 0);
          const activePromoClients = accounts.filter(
            (u) => u.role === 'CLIENT' && (u.bonusLocked ?? 0) > 0
          );
          const isSingleDateSelected = Boolean(bonusDateFrom && bonusDateFrom === bonusDateTo);
          const hasDateFilter = Boolean(bonusDateFrom || bonusDateTo);
          const periodLabel = isSingleDateSelected
            ? `Bonus on ${bonusDateFrom}`
            : hasDateFilter
              ? `Bonus (${bonusDateFrom || '...'} to ${bonusDateTo || '...'})`
              : 'Total Bonus Given';

          return (
            <div className="space-y-5">
              {/* Every-Refill Bonus Control Card (Manual ON/OFF — SDM controls, Master sees live status) */}
              <section className="rounded-lg bg-white border border-emerald-300 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-[#064e3b] to-[#1e1b4b] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
                      <Gift className="w-4 h-4 text-emerald-300" />
                      <span>
                        {bonusConfigDraft.refillBonusEnabled
                          ? `Every-Refill Bonus (${activePct}% ON)`
                          : 'Every-Refill Bonus (Closed)'}
                      </span>
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isAdminRoot && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 text-amber-200 border border-white/20">
                        View Only · Bonus Settled by SDM Only
                      </span>
                    )}
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                        bonusConfigDraft.refillBonusEnabled
                          ? 'bg-emerald-500 text-white border-emerald-300'
                          : 'bg-slate-700 text-slate-200 border-slate-500'
                      }`}
                    >
                      {bonusConfigDraft.refillBonusEnabled ? `BONUS ON (${activePct}%)` : 'BONUS OFF'}
                    </span>
                  </div>
                </div>

                {isAdminRoot && (
                  <form onSubmit={handleSaveBonusConfig} className="p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4 text-xs">
                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Every-Refill Bonus Toggle</label>
                        <button
                          type="button"
                          onClick={() => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({
                              ...prev,
                              refillBonusEnabled: !prev.refillBonusEnabled,
                            }));
                          }}
                          className={`px-4 py-2 rounded-md font-extrabold text-xs border transition-colors ${
                            bonusConfigDraft.refillBonusEnabled
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300'
                          }`}
                        >
                          {bonusConfigDraft.refillBonusEnabled ? '● ON (Click to Turn OFF)' : '○ OFF (Click to Turn ON)'}
                        </button>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Refill Bonus %</label>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={bonusConfigDraft.refillBonusPercent ?? 0}
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({
                              ...prev,
                              refillBonusPercent: Number(e.target.value),
                            }));
                          }}
                          className="w-32 px-3 py-2 rounded-md border border-slate-300 font-mono text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={bonusBusy}
                      className="px-5 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                    >
                      {bonusBusy ? 'Saving...' : 'Save Bonus ON/OFF & %'}
                    </button>
                  </form>
                )}
              </section>

              {/* SDM Bonus Redeemed & Aff Comm Counter ON/OFF Controls */}
              {isAdminRoot && (
                <section className="rounded-lg bg-white border border-amber-300 shadow-sm overflow-hidden">
                  <div className="bg-[#1a1508] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-sm text-[#f5cc2e]">
                        Bonus Redeemed &amp; Aff Comm Counting Control (SDM Only)
                      </h2>
                      <p className="text-[11px] text-amber-100/80">
                        Keep OFF for 0.00 display; turn ON whenever you want live counting to start.
                      </p>
                    </div>
                  </div>
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-md border border-slate-200 bg-slate-50">
                        <span className="font-bold text-slate-800">Bonus Redeemed:</span>
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold text-[11px] ${
                            bonusRedeemedEnabled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {bonusRedeemedEnabled ? 'ON · ACTIVE' : 'OFF · 0.00'}
                        </span>
                        <button
                          type="button"
                          disabled={metricsToggleBusy === 'bonus'}
                          onClick={() => handleToggleMetricCounter('bonusRedeemedEnabled', !bonusRedeemedEnabled)}
                          className={`px-3 py-1 rounded font-bold text-[11px] transition-colors disabled:opacity-60 ${
                            bonusRedeemedEnabled
                              ? 'bg-rose-600 hover:bg-rose-700 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {metricsToggleBusy === 'bonus'
                            ? 'Saving...'
                            : bonusRedeemedEnabled
                            ? 'Turn OFF & Zero'
                            : 'Activate ON'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-md border border-slate-200 bg-slate-50">
                        <span className="font-bold text-slate-800">Aff Comm:</span>
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold text-[11px] ${
                            affCommEnabled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {affCommEnabled ? 'ON · ACTIVE' : 'OFF · 0.00'}
                        </span>
                        <button
                          type="button"
                          disabled={metricsToggleBusy === 'aff'}
                          onClick={() => handleToggleMetricCounter('affCommEnabled', !affCommEnabled)}
                          className={`px-3 py-1 rounded font-bold text-[11px] transition-colors disabled:opacity-60 ${
                            affCommEnabled
                              ? 'bg-rose-600 hover:bg-rose-700 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {metricsToggleBusy === 'aff'
                            ? 'Saving...'
                            : affCommEnabled
                            ? 'Turn OFF & Zero'
                            : 'Activate ON'}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Date Selector & Filter Bar (Works for both Master & SDM to see date-wise bonus total) */}
              <section className="rounded-lg bg-white border border-slate-200 p-4 shadow-sm space-y-3 text-xs">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Select Date (Single Day)
                      </label>
                      <input
                        type="date"
                        value={isSingleDateSelected ? bonusDateFrom : ''}
                        onChange={(e) => {
                          const d = e.target.value;
                          setBonusDateFrom(d);
                          setBonusDateTo(d);
                        }}
                        className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">From Date</label>
                      <input
                        type="date"
                        value={bonusDateFrom}
                        onChange={(e) => setBonusDateFrom(e.target.value)}
                        className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">To Date</label>
                      <input
                        type="date"
                        value={bonusDateTo}
                        onChange={(e) => setBonusDateTo(e.target.value)}
                        className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBonusDateFrom(todayIst);
                          setBonusDateTo(todayIst);
                        }}
                        className={`px-3 py-1.5 rounded font-bold border ${
                          bonusDateFrom === todayIst && bonusDateTo === todayIst
                            ? 'bg-violet-700 text-white border-violet-700'
                            : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBonusDateFrom(yesterdayIst);
                          setBonusDateTo(yesterdayIst);
                        }}
                        className={`px-3 py-1.5 rounded font-bold border ${
                          bonusDateFrom === yesterdayIst && bonusDateTo === yesterdayIst
                            ? 'bg-violet-700 text-white border-violet-700'
                            : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        Yesterday
                      </button>
                      {hasDateFilter && (
                        <button
                          type="button"
                          onClick={() => {
                            setBonusDateFrom('');
                            setBonusDateTo('');
                          }}
                          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold"
                        >
                          All Dates
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-2.5">
                    {isAdminRoot && branchOptions.length > 0 && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Master / Branch</label>
                        <select
                          value={bonusBranchFilter}
                          onChange={(e) => setBonusBranchFilter(e.target.value)}
                          className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-semibold"
                        >
                          <option value="ALL">All Masters / Branches</option>
                          {branchOptions.map((br) => (
                            <option key={br.id} value={br.id}>
                              {br.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Bonus Status</label>
                      <div className="inline-flex rounded border border-slate-300 bg-slate-100 p-0.5">
                        {(['ALL', 'ACTIVE', 'SETTLED'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setBonusStatusFilter(st)}
                            className={`px-2.5 py-1 rounded text-[11px] font-extrabold ${
                              bonusStatusFilter === st
                                ? st === 'ACTIVE'
                                  ? 'bg-amber-500 text-slate-950'
                                  : st === 'SETTLED'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-900 text-white'
                                : 'text-slate-700 hover:bg-white'
                            }`}
                          >
                            {st === 'ALL' ? 'All' : st === 'ACTIVE' ? `Active (${activeMatched.length})` : `Settled (${settledMatched.length})`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-lg bg-white border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">{periodLabel}</div>
                  <div className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">
                    ₹{totalBonusGiven.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{dateAndSearchMatched.length} refill bonuses</div>
                </div>
                <div className="rounded-lg bg-amber-50/70 border border-amber-300 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-amber-800 uppercase">Active Bonus (Unsettled)</div>
                  <div className="text-2xl font-extrabold font-mono text-amber-700 mt-1">
                    ₹{activeBonusTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] text-amber-700 font-semibold mt-0.5">
                    {activeMatched.length} active record(s)
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50/60 border border-emerald-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-emerald-800 uppercase">Settled Bonus</div>
                  <div className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">
                    ₹{settledBonusTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                    {settledMatched.length} settled record(s)
                  </div>
                </div>
                <div className="rounded-lg bg-white border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Qualifying Refills &amp; Clients</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                    ₹{totalRefillVolume.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] font-semibold text-violet-700 mt-0.5">
                    {uniqueClients} unique clients
                  </div>
                </div>
              </div>

              {/* SDM-ONLY Manual Bonus Settlement Bar */}
              {canSdmSettleBonus && (
                <section className="rounded-lg bg-amber-50 border border-amber-300 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-extrabold text-amber-950 text-sm">
                      SDM Manual Bonus Settlement
                    </div>
                    <div className="text-amber-800 mt-0.5">
                      Only Main Admin (SDM) can settle active bonuses manually. Select date/branch above or settle any active row individually below.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={bonusSettleNote}
                      onChange={(e) => setBonusSettleNote(e.target.value)}
                      placeholder="Optional settlement note..."
                      className="px-3 py-2 rounded border border-amber-300 bg-white text-slate-900 text-xs w-48 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    {!bonusSettleConfirmOpen ? (
                      <button
                        type="button"
                        disabled={activeMatched.length === 0 || bonusSettleBusyKey !== null}
                        onClick={() => setBonusSettleConfirmOpen(true)}
                        className="px-4 py-2 rounded-md bg-[#f5cc2e] hover:bg-[#eab308] text-slate-950 font-extrabold text-xs shadow-sm border border-amber-500 disabled:opacity-50"
                      >
                        Settle Active Bonus ({activeMatched.length} · ₹
                        {activeBonusTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 bg-white border border-amber-400 rounded-md px-3 py-1.5 shadow-sm">
                        <span className="font-bold text-slate-900">
                          Confirm settle {activeMatched.length} active (₹
                          {activeBonusTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})?
                        </span>
                        <button
                          type="button"
                          disabled={bonusSettleBusyKey !== null}
                          onClick={() =>
                            handleSettleRefillBonus({
                              recordIds: activeMatched.map((r) => r.id),
                              key: 'BATCH',
                            })
                          }
                          className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs disabled:opacity-60"
                        >
                          {bonusSettleBusyKey === 'BATCH' ? 'Settling...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={bonusSettleBusyKey !== null}
                          onClick={() => setBonusSettleConfirmOpen(false)}
                          className="px-2.5 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {bonusError && (
                <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {bonusError}
                </div>
              )}

              {/* Refill Bonus History Table */}
              <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display font-bold text-sm text-[#f5cc2e]">
                    Refill Bonus List ({filteredBonus.length})
                  </h3>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={bonusListSearch}
                      onChange={(e) => setBonusListSearch(e.target.value)}
                      placeholder="Search client / branch / UTR..."
                      className="pl-8 pr-3 py-1.5 rounded bg-white/10 border border-white/20 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase text-[11px]">
                        <th className="px-4 py-3">Date &amp; Time</th>
                        <th className="px-4 py-3">Client</th>
                        <th className="px-4 py-3">Branch / Master</th>
                        <th className="px-4 py-3 text-right">Refill Amount</th>
                        <th className="px-4 py-3 text-center">Bonus %</th>
                        <th className="px-4 py-3 text-right">Bonus Amount</th>
                        <th className="px-4 py-3">Deducted From Dashboard</th>
                        <th className="px-4 py-3">Ref / UTR</th>
                        <th className="px-4 py-3 text-center">Status</th>
                        {canSdmSettleBonus && <th className="px-4 py-3 text-center">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {filteredBonus.length === 0 ? (
                        <tr>
                          <td colSpan={canSdmSettleBonus ? 10 : 9} className="py-10 text-center text-slate-500 font-semibold">
                            No bonus records match the selected date or filter.
                          </td>
                        </tr>
                      ) : (
                        filteredBonus.map((rec) => {
                          const isSettled = rec.status === 'SETTLED';
                          return (
                            <tr key={rec.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                {new Date(rec.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                              </td>
                              <td className="px-4 py-3 font-mono font-bold text-slate-900">{rec.clientUsername}</td>
                              <td className="px-4 py-3 font-mono text-slate-700">{rec.branchUsername}</td>
                              <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                                ₹{Number(rec.refillAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-800 font-extrabold text-[11px]">
                                  {rec.bonusPercent}%
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-extrabold text-emerald-700">
                                +₹{Number(rec.bonusAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 font-mono text-rose-700 font-bold">{rec.dashboardUsername}</td>
                              <td className="px-4 py-3 font-mono text-slate-600">{rec.reference || rec.method}</td>
                              <td className="px-4 py-3 text-center whitespace-nowrap">
                                {isSettled ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                                      SETTLED
                                    </span>
                                    {rec.settledAt && (
                                      <span className="text-[10px] text-slate-500 mt-0.5">
                                        {new Date(rec.settledAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                                        {rec.settledBy ? ` · ${rec.settledBy}` : ''}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold text-[11px]">
                                    ACTIVE
                                  </span>
                                )}
                              </td>
                              {canSdmSettleBonus && (
                                <td className="px-4 py-3 text-center whitespace-nowrap">
                                  {isSettled ? (
                                    <span className="text-[11px] font-bold text-emerald-700">Settled</span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={bonusSettleBusyKey !== null}
                                      onClick={() => handleSettleRefillBonus({ recordId: rec.id, key: rec.id })}
                                      className="px-3 py-1 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-950 font-extrabold text-[11px] shadow-sm border border-amber-500 disabled:opacity-50"
                                    >
                                      {bonusSettleBusyKey === rec.id ? 'Settling...' : 'Settle Bonus'}
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* SDM-ONLY Active Locked Client Promo Bonuses (if any client holds locked wager bonus) */}
              {canSdmSettleBonus && activePromoClients.length > 0 && (
                <section className="rounded-lg bg-white border border-amber-300 shadow-sm overflow-hidden">
                  <div className="bg-amber-950 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#f5cc2e]">
                        Active Client Locked Promo Bonuses ({activePromoClients.length})
                      </h3>
                      <p className="text-[11px] text-amber-200">
                        Manually settle/unlock active client promo bonuses into playable balance (SDM only).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={bonusSettleBusyKey !== null}
                      onClick={() => handleSettlePromoBonus()}
                      className="px-3.5 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-950 font-extrabold text-xs disabled:opacity-50"
                    >
                      {bonusSettleBusyKey === 'promo:ALL' ? 'Settling All...' : 'Settle All Active Promo'}
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase text-[11px]">
                          <th className="px-4 py-2.5">Client</th>
                          <th className="px-4 py-2.5">Branch / Master</th>
                          <th className="px-4 py-2.5">Promo Code</th>
                          <th className="px-4 py-2.5 text-right">Active Locked Bonus</th>
                          <th className="px-4 py-2.5 text-right">Wager Progress</th>
                          <th className="px-4 py-2.5 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 tabular-nums">
                        {activePromoClients.map((cl) => (
                          <tr key={cl.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{cl.username}</td>
                            <td className="px-4 py-2.5 text-slate-700">{cl.branchName || cl.branchCode || '-'}</td>
                            <td className="px-4 py-2.5 font-mono font-bold text-violet-700">
                              {cl.activeBonusCode || 'BONUS'}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-extrabold text-amber-700">
                              ₹{(cl.bonusLocked ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                              {(cl.bonusWagerProgress ?? 0).toLocaleString('en-IN')} /{' '}
                              {(cl.bonusWagerRequired ?? 0).toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              <button
                                type="button"
                                disabled={bonusSettleBusyKey !== null}
                                onClick={() => handleSettlePromoBonus(cl.id)}
                                className="px-3 py-1 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-950 font-extrabold text-[11px] border border-amber-500 disabled:opacity-50"
                              >
                                {bonusSettleBusyKey === `promo:${cl.id}` ? 'Settling...' : 'Settle Bonus'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* SDM Promo Code Campaign Editor */}
              {isAdminRoot && (
                <section className="rounded-lg bg-white border border-violet-300 shadow-sm overflow-hidden">
                  <div className="bg-[#1b112c] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
                        <Gift className="w-4 h-4 text-violet-300" />
                        <span>Client Bonus Code &amp; Wagering Campaign</span>
                      </h2>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-bold bg-white/10 px-3 py-1.5 rounded-md cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bonusConfigDraft.enabled}
                        onChange={(e) => {
                          setBonusDirty(true);
                          setBonusConfigDraft((prev) => ({ ...prev, enabled: e.target.checked }));
                        }}
                        className="rounded border-white/30 text-violet-500"
                      />
                      <span>{bonusConfigDraft.enabled ? 'Bonus ON' : 'Bonus CLOSED'}</span>
                    </label>
                  </div>
                  <form onSubmit={handleSaveBonusConfig} className="p-4 sm:p-5 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Bonus Code</label>
                        <input
                          type="text"
                          value={bonusConfigDraft.bonusCode}
                          placeholder="Enter code"
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, bonusCode: e.target.value.toUpperCase() }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono uppercase text-sm font-bold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Bonus Type</label>
                        <select
                          value={bonusConfigDraft.bonusMode}
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({
                              ...prev,
                              bonusMode: e.target.value === 'FIXED' ? 'FIXED' : 'PERCENT_DEPOSIT',
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm text-slate-900 bg-white"
                        >
                          <option value="PERCENT_DEPOSIT">% on Deposit Amount</option>
                          <option value="FIXED">Fixed Bonus Amount</option>
                        </select>
                      </div>
                      {bonusConfigDraft.bonusMode === 'FIXED' ? (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Fixed Bonus Amount</label>
                          <input
                            type="number"
                            min={0}
                            value={bonusConfigDraft.fixedAmount}
                            onChange={(e) => {
                              setBonusDirty(true);
                              setBonusConfigDraft((prev) => ({ ...prev, fixedAmount: Number(e.target.value) }));
                            }}
                            className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-sm text-slate-900"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Bonus Percentage (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={1000}
                            value={bonusConfigDraft.bonusPercent}
                            onChange={(e) => {
                              setBonusDirty(true);
                              setBonusConfigDraft((prev) => ({ ...prev, bonusPercent: Number(e.target.value) }));
                            }}
                            className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-sm text-slate-900"
                          />
                        </div>
                      )}
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Wager Multiplier (x)</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={bonusConfigDraft.wagerMultiplier}
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, wagerMultiplier: Number(e.target.value) }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-sm font-bold text-slate-900"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Max Bonus Cap (0 = No Cap)</label>
                        <input
                          type="number"
                          min={0}
                          value={bonusConfigDraft.maxBonusAmount}
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, maxBonusAmount: Number(e.target.value) }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Min Qualifying Deposit</label>
                        <input
                          type="number"
                          min={0}
                          value={bonusConfigDraft.minDeposit}
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, minDeposit: Number(e.target.value) }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Banner Title</label>
                        <input
                          type="text"
                          value={bonusConfigDraft.title}
                          placeholder="Enter title"
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, title: e.target.value }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Subtitle / Terms Note</label>
                        <input
                          type="text"
                          value={bonusConfigDraft.subtitle}
                          placeholder="Enter terms"
                          onChange={(e) => {
                            setBonusDirty(true);
                            setBonusConfigDraft((prev) => ({ ...prev, subtitle: e.target.value }));
                          }}
                          className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm text-slate-900"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={bonusBusy}
                        className="px-5 py-2.5 rounded-md bg-violet-700 hover:bg-violet-800 text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                      >
                        {bonusBusy ? 'Saving...' : 'Save Bonus Settings'}
                      </button>
                    </div>
                    {bonusError && (
                      <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                        {bonusError}
                      </div>
                    )}
                  </form>
                </section>
              )}
            </div>
          );
        })()}

        {/* 1B. DEDICATED UPLINE–DOWNLINE HIERARCHY TREE VIEW */}
        {activeView === 'upline_tree' && isViewAllowedForSdmMulti('upline_tree') && (
          <UplineDownlineTree
            accounts={accounts}
            currentAccountId={account.id}
            onInspectNode={(nodeAcc) => {
              if (nodeAcc.role === 'CLIENT') {
                setInspectParentId(nodeAcc.parentId || null);
                setUserSearch(nodeAcc.username);
              } else {
                setInspectParentId(nodeAcc.id);
                setUserSearch('');
              }
              setRoleFilter('ALL');
              setActiveView('user_management');
            }}
          />
        )}

        {/* 2A. USER MANAGEMENT (Screenshot layout: 5 Summary Cards + Full Downline Table with D / W / S / S / P) */}
        {activeView === 'user_management' && isViewAllowedForSdmMulti('user_management') && (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="rounded-lg bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Select User..."
                    className="pl-3 pr-8 py-1.5 rounded-md border border-slate-300 text-xs focus:border-[#f5cc2e] focus:outline-none bg-white w-48"
                  />
                  <Search className="w-3.5 h-3.5 text-amber-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {isAdminRoot && !inspectParentId && (
                  <div className="inline-flex rounded-md bg-slate-100 p-0.5 border border-slate-200 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRoleFilter('ALL')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        roleFilter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Masters
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleFilter('DASHBOARD')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        roleFilter === 'DASHBOARD' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      Dashboards
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleFilter('CLIENT')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        roleFilter === 'CLIENT' ? 'bg-emerald-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      Clients
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoleFilter('SDM')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        roleFilter === 'SDM' ? 'bg-purple-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      Main Admin Multi
                    </button>
                  </div>
                )}
                {(roleFilter === 'CLIENT' ||
                  (!isAdminRoot && roleFilter === 'ALL') ||
                  Boolean(inspectParentId && inspectedAccount?.role === 'DASHBOARD')) && (
                  <div className="inline-flex rounded-md bg-slate-100 p-0.5 border border-slate-200 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setClientSignupFilter('ALL')}
                      className={`px-2 py-1 rounded font-bold ${
                        clientSignupFilter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientSignupFilter('SIGNUP')}
                      className={`px-2 py-1 rounded font-bold ${
                        clientSignupFilter === 'SIGNUP' ? 'bg-sky-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      Signup
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientSignupFilter('MANUAL')}
                      className={`px-2 py-1 rounded font-bold ${
                        clientSignupFilter === 'MANUAL' ? 'bg-amber-500 text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => token && loadOverview(token)}
                  className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                {affCommEnabled && (
                  <button
                    type="button"
                    onClick={handleClaimCommission}
                    className="px-3 py-1.5 rounded-md bg-[#b78828] hover:bg-[#a07620] text-white text-xs font-bold"
                  >
                    Claim Commission ({(account.affComm ?? 0).toFixed(2)})
                  </button>
                )}
                {isAdminRoot && (
                  <>
                    {isPrimarySdm && (
                      <button
                        type="button"
                        onClick={openCreateSdmMultiLogin}
                        className="px-3 py-1.5 rounded-md bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Main Admin Multi-Login
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCreateAccError('');
                        setCreateSdmMultiMode(false);
                        setCreateMultiParentId('');
                        setCreateMasterConnectMode('NONE');
                        setConnectDashUsername('');
                        setConnectDashPassword('');
                        setConnectExistingDashId('');
                        setNewAccForm((prev) => ({
                          ...prev,
                          parentId: inspectParentId || account.id,
                          role: 'M',
                          password: '',
                        }));
                        setCreateAccountOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isPrimarySdm ? 'Add SDM / Master / Dash / User' : 'Add Master / Dash / User'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSdm2faSearch('');
                        setSdm2faFilter('ALL');
                        setSdmRemoveAllConfirm(null);
                        setSdmPolicyOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      Remove 2FA (Masters &amp; Dashboards)
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {inspectParentId && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectParentId(null);
                      setRoleFilter('ALL');
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-bold"
                  >
                    ← {isAdminRoot ? 'Back to Masters & Dashboards' : 'Back to Dashboard Users'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportUserCsv}
                  className="px-3 py-1.5 rounded-md bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Excel CSV
                </button>
              </div>
            </div>

            {/* Gold-Header Summary KPI Cards (SDM gets dedicated 6th Client Balance card) */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdminRoot ? 'lg:grid-cols-6' : 'lg:grid-cols-5'} gap-3`}>
              {[
                {
                  label: 'Available Balance',
                  value: (
                    (isAdminRoot && isMultiLoginStaff
                      ? accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin)?.chips
                      : undefined) ??
                    liveCaller?.chips ??
                    account.chips
                  ).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                  sub: `${liveCaller?.username || account.username} (${
                    isAdminRoot && isMultiLoginStaff ? 'SDM MULTI' : liveCaller?.role || account.role
                  })`,
                  color: 'text-slate-900',
                },
                {
                  label: 'Down Level Balance',
                  value: scopedDownlineAccounts
                    .reduce(
                      (s, a) =>
                        s +
                        a.chips +
                        (a.role === 'CLIENT'
                          ? Math.max(0, a.exposure || 0) + Math.max(0, a.pendingCasinoExposure || 0)
                          : 0),
                      0
                    )
                    .toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                  sub: isAdminRoot
                    ? `${inspectedAccount ? `${inspectedAccount.username} · ` : ''}Total Downline Pool`
                    : `${
                        inspectedAccount ? `${inspectedAccount.username} · ` : ''
                      }Client IDs: ${scopedDownlineAccounts
                        .filter((a) => a.role === 'CLIENT')
                        .reduce(
                          (s, a) =>
                            s + a.chips + Math.max(0, a.exposure || 0) + Math.max(0, a.pendingCasinoExposure || 0),
                          0
                        )
                        .toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                  color: 'text-slate-900',
                },
                ...(isAdminRoot
                  ? [
                      {
                        label: 'Client Balance',
                        value: scopedDownlineAccounts
                          .filter((a) => a.role === 'CLIENT')
                          .reduce(
                            (s, a) =>
                              s + a.chips + Math.max(0, a.exposure || 0) + Math.max(0, a.pendingCasinoExposure || 0),
                            0
                          )
                          .toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        sub: `${inspectedAccount ? `${inspectedAccount.username} · ` : ''}Clients: ${
                          scopedDownlineAccounts.filter((a) => a.role === 'CLIENT').length
                        }`,
                        color: 'text-emerald-700',
                      },
                    ]
                  : []),
                (() => {
                  const sdmRootId = liveCaller?.id ?? account.id;
                  const directUplineSum = isAdminRoot
                    ? downlineAccounts
                        .filter(
                          (a) =>
                            a.parentId === sdmRootId &&
                            (a.role === 'SM' || a.role === 'M' || a.role === 'BR')
                        )
                        .reduce((s, a) => s + a.uplinkPL, 0)
                    : account.role === 'DASHBOARD'
                    ? ownerMaster?.uplinkPL ?? 0
                    : liveCaller?.uplinkPL ?? account.uplinkPL;
                  const settleBalDisplay = isAdminRoot
                    ? downlineAccounts
                        .filter(
                          (a) =>
                            a.parentId === sdmRootId &&
                            (a.role === 'SM' || a.role === 'M' || a.role === 'BR')
                        )
                        .reduce((s, a) => s + a.settlementBalance, 0)
                    : account.role === 'DASHBOARD'
                    ? ownerMaster?.settlementBalance ?? 0
                    : liveCaller?.settlementBalance ?? account.settlementBalance;
                  return {
                    label: 'Upline P/L',
                    value: directUplineSum.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                    sub: isAdminRoot
                      ? `Pending Settle Bal: ${(settleBalDisplay >= 0 ? '+' : '') + settleBalDisplay.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : `Settlement Bal: ${(settleBalDisplay >= 0 ? '+' : '') + settleBalDisplay.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    color: directUplineSum >= 0 ? 'text-emerald-700' : 'text-rose-600',
                  };
                })(),
                {
                  label: 'Bonus Redeemed',
                  value: bonusRedeemedEnabled
                    ? scopedDownlineAccounts
                        .reduce((s, a) => s + (a.bonusRedeemed ?? 0), 0)
                        .toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : '0.00',
                  sub: bonusRedeemedEnabled
                    ? 'Welcome / Promo Credits (ACTIVE)'
                    : 'Welcome / Promo Credits (OFF)',
                  color: bonusRedeemedEnabled ? 'text-slate-900' : 'text-slate-400',
                  toggleKey: 'bonusRedeemedEnabled' as const,
                  toggleActive: bonusRedeemedEnabled,
                  toggleBusy: metricsToggleBusy === 'bonus',
                },
                {
                  label: 'Aff Comm',
                  value: affCommEnabled
                    ? (
                        (inspectedAccount
                          ? inspectedAccount.affComm ?? 0
                          : liveCaller?.affComm ?? account.affComm ?? 0) +
                        scopedDownlineAccounts.reduce((s, a) => s + (a.affComm ?? 0), 0)
                      ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : '0.00',
                  sub: affCommEnabled ? 'Commission Pool (ACTIVE)' : 'Commission Pool (OFF)',
                  color: affCommEnabled ? 'text-slate-900' : 'text-slate-400',
                  toggleKey: 'affCommEnabled' as const,
                  toggleActive: affCommEnabled,
                  toggleBusy: metricsToggleBusy === 'aff',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm text-center flex flex-col justify-between"
                >
                  <div className="bg-gradient-to-r from-[#d49617] to-[#f5cc2e] px-3 py-2 text-xs font-bold text-[#14120a] flex items-center justify-center gap-1.5">
                    <span>{card.label}</span>
                    {'toggleKey' in card && card.toggleKey && (
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                          card.toggleActive
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-800/80 text-white'
                        }`}
                      >
                        {card.toggleActive ? 'ON' : 'OFF'}
                      </span>
                    )}
                  </div>
                  <div className={`px-3 pt-2.5 pb-1 text-base sm:text-lg font-mono font-bold tabular-nums ${card.color}`}>
                    {card.value}
                  </div>
                  <div className="pb-2 px-2 text-[10px] font-semibold text-slate-500 flex flex-col items-center gap-1">
                    <span>{card.sub}</span>
                    {'toggleKey' in card && card.toggleKey && isAdminRoot && (
                      <button
                        type="button"
                        disabled={card.toggleBusy}
                        onClick={() => handleToggleMetricCounter(card.toggleKey!, !card.toggleActive)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-60 ${
                          card.toggleActive
                            ? 'bg-rose-100 hover:bg-rose-200 text-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {card.toggleBusy
                          ? 'Updating...'
                          : card.toggleActive
                          ? 'Turn OFF (Zero)'
                          : 'Activate ON'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Count Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                Action Legend:{' '}
                <span className="font-bold text-emerald-700">D</span> = Deposit ·{' '}
                <span className="font-bold text-rose-600">W</span> = Withdraw ·{' '}
                {isAdminRoot && (
                  <>
                    <span className="font-bold text-[#4d82e3]">S</span> = Settlement ·{' '}
                  </>
                )}
                <span className="font-bold text-cyan-700">P</span> = Reset Password ·{' '}
                <span className="font-bold text-pink-600">CS</span> = Change Status ·{' '}
                <span className="font-bold text-slate-900">👁️</span> = View Details & Chip Summary
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded bg-[#0f172a] text-white text-xs font-bold tabular-nums">
                  {isAdminRoot && !inspectParentId && roleFilter === 'ALL'
                    ? `Created Masters : ${filteredUsers.length}`
                    : !isAdminRoot && !inspectParentId && roleFilter === 'ALL'
                    ? `Dashboard Users : ${filteredUsers.length}`
                    : !isAdminRoot && inspectParentId
                    ? `Dashboard Clients : ${filteredUsers.length}`
                    : `User count : ${filteredUsers.length}`}
                </span>
                {isAdminRoot ? (
                  <span className="px-3 py-1 rounded bg-emerald-900 text-emerald-100 text-xs font-bold tabular-nums">
                    New ID Bucket ON : {filteredUsers.filter((u) => u.role !== 'CLIENT' && u.bucketStatus === 'OPEN').length}
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded bg-[#0f172a] text-white text-xs font-bold tabular-nums">
                    Total Branch Clients : {downlineAccounts.filter((u) => u.role === 'CLIENT').length}
                  </span>
                )}
              </div>
            </div>

            {/* User Financial & Actions Table */}
            <section className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#0b0b0b] text-white whitespace-nowrap select-none">
                      <th className="px-3 py-3">#</th>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => toggleUserSort('username')}
                          title="Sort by Username (A-Z / Z-A)"
                          className="inline-flex items-center gap-1 font-bold hover:text-[#f5cc2e] transition-colors cursor-pointer"
                        >
                          <span>Username</span>
                          {userSortField === 'username' && userSortDir === 'desc' ? (
                            <ArrowDown className="w-3.5 h-3.5 text-[#f5cc2e]" />
                          ) : (
                            <ArrowUp
                              className={`w-3.5 h-3.5 ${
                                userSortField === 'username' ? 'text-[#f5cc2e]' : 'text-white/75'
                              }`}
                            />
                          )}
                        </button>
                      </th>
                      <th className="px-3 py-3">Type</th>
                      {isAdminRoot && (
                        <th className="px-3 py-3 text-center">Client New ID Bucket</th>
                      )}
                      {(
                        [
                          { key: 'chips' as const, label: 'Available Bal' },
                          { key: 'downlevelBalance' as const, label: 'Downlevel Bal' },
                          ...(isAdminRoot
                            ? [{ key: 'clientDownlineChips' as const, label: 'Client Bal / CB' }]
                            : []),
                          { key: 'myPL' as const, label: 'Points W/L' },
                          { key: 'uplinkPL' as const, label: 'Upline P/L' },
                          { key: 'settlementBalance' as const, label: 'Settlement Bal' },
                          { key: 'bonusRedeemed' as const, label: 'Bonus Redeemed' },
                          { key: 'affComm' as const, label: 'Aff Comm' },
                          { key: 'exposure' as const, label: 'Exposure' },
                        ]
                      ).map((col) => {
                        const isActive = userSortField === col.key;
                        return (
                          <th key={col.key} className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => toggleUserSort(col.key)}
                              title={`Sort by ${col.label} (Highest / Smallest)`}
                              className="inline-flex items-center justify-end gap-1 font-bold hover:text-[#f5cc2e] transition-colors cursor-pointer"
                            >
                              <span>{col.label}</span>
                              {isActive && userSortDir === 'desc' ? (
                                <ArrowDown className="w-3.5 h-3.5 text-[#f5cc2e]" />
                              ) : (
                                <ArrowUp
                                  className={`w-3.5 h-3.5 ${
                                    isActive ? 'text-[#f5cc2e]' : 'text-white/75'
                                  }`}
                                />
                              )}
                            </button>
                          </th>
                        );
                      })}
                      <th className="px-3 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={isAdminRoot ? 14 : 12} className="py-8 text-center text-slate-500">
                          {isAdminRoot
                            ? 'No Masters or users found for the selected filter.'
                            : 'No client IDs assigned to your branch yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u, idx) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-3 py-3 font-mono text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {u.role !== 'CLIENT' && u.role !== 'SDM' ? (
                                <button
                                  type="button"
                                  onClick={() => setInspectParentId(u.id)}
                                  title="Click to inspect this Master's Clients & Downline"
                                  className="font-bold text-slate-900 hover:text-amber-700 hover:underline"
                                >
                                  {u.username}
                                </button>
                              ) : (
                                <span className="font-bold text-slate-900">{u.username}</span>
                              )}
                              <span
                                title={u.userLocked ? 'User Locked' : 'Active'}
                                className={`inline-block w-2 h-2 rounded-full ${
                                  u.userLocked ? 'bg-rose-600' : 'bg-emerald-500'
                                }`}
                              />
                              {u.twoFactorEnabled && (
                                <span
                                  title="Google Authenticator 2FA Enabled"
                                  className="px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold inline-flex items-center gap-0.5"
                                >
                                  <ShieldCheck className="w-2.5 h-2.5" />
                                  2FA
                                </span>
                              )}
                              {u.betLocked && (
                                <span className="text-[10px] font-bold text-rose-600">BetLock</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {u.role === 'DASHBOARD'
                                ? `Connected Master: ${
                                    allKnownAccountsMap.get(u.ownerMasterId || u.parentId || '')?.username || u.branchName
                                  } · ${u.branchCode}`
                                : `${u.branchName} · ${u.branchCode}`}
                            </div>
                            {isAdminRoot && u.role === 'CLIENT' && u.phone && (
                              <div className="text-[11px] font-mono font-semibold text-sky-700 flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3" />
                                <span>{u.phone}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                                  u.role === 'SDM'
                                    ? 'bg-purple-100 text-purple-800'
                                    : u.role === 'DASHBOARD'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-[#d1fae5] text-[#065f46]'
                                }`}
                              >
                                {u.role === 'SDM' && u.isMultiLogin
                                  ? 'SDM MULTI-LOGIN'
                                  : u.isMultiLogin
                                  ? 'MULTI-LOGIN'
                                  : u.role}
                              </span>
                              {u.role === 'CLIENT' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                    u.signupType === 'SIGNUP'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {u.signupType === 'SIGNUP' ? 'SIGNUP' : 'MANUAL'}
                                </span>
                              )}
                            </div>
                          </td>
                          {isAdminRoot && (
                            <td className="px-3 py-3 text-center whitespace-nowrap">
                              {u.role === 'DASHBOARD' || u.role === 'SDM' ? (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                                  {u.role === 'SDM'
                                    ? u.isMultiLogin
                                      ? 'Main Admin Staff'
                                      : 'Primary Main Admin'
                                    : u.isMultiLogin
                                    ? 'Multi-Login Desk'
                                    : 'Pending D/W Desk'}
                                </span>
                              ) : u.role !== 'CLIENT' ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleBucketStatus(u)}
                                  title="Admin Only: Toggle Client New ID Request Bucket ON/OFF"
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                                    u.bucketStatus === 'OPEN'
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      u.bucketStatus === 'OPEN' ? 'bg-emerald-200' : 'bg-rose-200'
                                    }`}
                                  />
                                  {u.bucketStatus === 'OPEN' ? 'ON · OPEN BUCKET' : 'OFF · CLOSED'}
                                </button>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                  Client ID
                                </span>
                              )}
                            </td>
                          )}
                          <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                            <div>
                              {u.chips.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                            {u.role === 'CLIENT' && (u.exposure || 0) >= 0.01 && (
                              <div className="text-[10px] font-bold text-rose-600 whitespace-nowrap">
                                Exp: {(u.exposure || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                {' · '}
                                <span className="text-slate-600">
                                  Total: {(u.chips + (u.exposure || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                            <div>
                              {(u.downlevelBalance ?? 0).toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                            {!isAdminRoot && u.role !== 'CLIENT' && (
                              <div className="text-[10px] font-bold text-slate-600">
                                Clients ({u.clientCount ?? 0}): {(u.clientDownlineChips ?? 0).toLocaleString('en-IN')}
                              </div>
                            )}
                          </td>
                          {isAdminRoot && (
                            <td className="px-3 py-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {u.role === 'CLIENT' ? (
                                <span className="text-slate-800">
                                  {(
                                    u.chips +
                                    Math.max(0, u.exposure || 0) +
                                    Math.max(0, u.pendingCasinoExposure || 0)
                                  ).toLocaleString('en-IN', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              ) : (
                                <>
                                  <div>
                                    {(u.clientDownlineChips ?? 0).toLocaleString('en-IN', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </div>
                                  <div className="text-[10px] font-semibold text-slate-500">
                                    Clients: {u.clientCount ?? 0}
                                  </div>
                                </>
                              )}
                            </td>
                          )}
                          <td
                            className={`px-3 py-3 text-right font-mono font-bold ${
                              u.myPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {u.myPL.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono font-bold ${
                              u.uplinkPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {u.uplinkPL.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono font-bold ${
                              u.settlementBalance > 0
                                ? 'text-[#008000]'
                                : u.settlementBalance < 0
                                ? 'text-[#cc0000]'
                                : 'text-slate-900'
                            }`}
                          >
                            {u.settlementBalance > 0 ? '+' : ''}
                            {u.settlementBalance.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                            {(bonusRedeemedEnabled ? (u.bonusRedeemed ?? 0) : 0).toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                            {(affCommEnabled ? (u.affComm ?? 0) : 0).toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                            {u.exposure.toFixed(2)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {((isAdminRoot && hasSdmPerm('deposit_withdraw') && u.role !== 'DASHBOARD' && u.role !== 'SDM') ||
                                (!isAdminRoot && u.role === 'DASHBOARD' && !u.isMultiLogin)) && (
                                <>
                                  <button
                                    type="button"
                                    title="D - Deposit Points"
                                    onClick={() => {
                                      setChipModalTarget(u);
                                      setChipAction('DEPOSIT');
                                      setChipWithdrawTo('OWNER');
                                      setChipAmount(0);
                                      setChipRemark(u.branchCode || '');
                                      setChipCallerPw('');
                                      setChipShowPw(false);
                                      setChipError('');
                                    }}
                                    className="w-7 h-7 rounded bg-[#22c55e] hover:bg-[#16a34a] text-white font-bold text-xs flex items-center justify-center"
                                  >
                                    D
                                  </button>
                                  <button
                                    type="button"
                                    title="W - Withdraw Points"
                                    onClick={() => {
                                      setChipModalTarget(u);
                                      setChipAction('WITHDRAW');
                                      setChipWithdrawTo('OWNER');
                                      setChipAmount(0);
                                      setChipRemark(u.branchCode || '');
                                      setChipCallerPw('');
                                      setChipShowPw(false);
                                      setChipError('');
                                    }}
                                    className="w-7 h-7 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white font-bold text-xs flex items-center justify-center"
                                  >
                                    W
                                  </button>
                                </>
                              )}
                              {isAdminRoot && hasSdmPerm('deposit_withdraw') && u.role === 'DASHBOARD' && !u.isMultiLogin && (
                                <button
                                  type="button"
                                  title="W - Withdraw Dashboard Available Points"
                                  onClick={() => {
                                    setChipModalTarget(u);
                                    setChipAction('WITHDRAW');
                                    setChipWithdrawTo('OWNER');
                                    setChipAmount(0);
                                    setChipRemark(u.branchCode || '');
                                    setChipCallerPw('');
                                    setChipShowPw(false);
                                    setChipError('');
                                  }}
                                  className="w-7 h-7 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white font-bold text-xs flex items-center justify-center"
                                >
                                  W
                                </button>
                              )}
                              {!isAdminRoot && u.role === 'DASHBOARD' && (
                                <button
                                  type="button"
                                  title="Click to View Connected Clients"
                                  onClick={() => setInspectParentId(u.id)}
                                  className="px-2 h-7 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] inline-flex items-center gap-1"
                                >
                                  <Users className="w-3 h-3" />
                                  Clients ({u.clientCount ?? 0})
                                </button>
                              )}
                              {isAdminRoot && u.role === 'DASHBOARD' && !u.isMultiLogin && (
                                <>
                                  <button
                                    type="button"
                                    title="SDM: Connect / Reset Master"
                                    onClick={() => {
                                      setConnectMasterModalTarget(u);
                                      setConnectMasterSelectedId(u.ownerMasterId || u.parentId || '');
                                      setConnectMasterError('');
                                    }}
                                    className="px-2 h-7 rounded bg-teal-700 hover:bg-teal-800 text-white font-bold text-[10px] inline-flex items-center gap-1"
                                  >
                                    <Link2 className="w-3 h-3" />
                                    Reset Master
                                  </button>
                                  <button
                                    type="button"
                                    title="Add Multi-Login Operator inside this Dashboard"
                                    onClick={() => openCreateDashboardDesk(u.id)}
                                    className="px-2 h-7 rounded bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] flex items-center justify-center"
                                  >
                                    +Multi
                                  </button>
                                </>
                              )}
                              {isAdminRoot &&
                                (hasSdmPerm('settlement') || hasSdmPerm('settlement_page')) &&
                                u.role !== 'CLIENT' &&
                                u.role !== 'DASHBOARD' &&
                                u.role !== 'SDM' && (
                                <button
                                  type="button"
                                  disabled={Math.abs(u.settlementBalance) < 0.01}
                                  title={
                                    Math.abs(u.settlementBalance) < 0.01
                                      ? 'No Upline P/L to settle (Points cannot be settled)'
                                      : 'S - Settlement'
                                  }
                                  onClick={() => {
                                    if (Math.abs(u.settlementBalance) < 0.01) return;
                                    setSettleTarget(u);
                                    setSettleAmount(Math.round(Math.abs(u.settlementBalance) * 100) / 100);
                                    setSettleMethod('CHIP_ADJUSTMENT');
                                    setSettleRemark(u.branchCode || '');
                                    setSettleCallerPw('');
                                    setSettleShowPw(false);
                                    setSettleError('');
                                  }}
                                  className="w-7 h-7 rounded bg-[#4d82e3] hover:bg-[#3b70d4] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center"
                                >
                                  S
                                </button>
                              )}
                              {isAdminRoot &&
                                (u.role === 'DASHBOARD'
                                  ? hasSdmPerm('dashboard_pw_reset')
                                  : hasSdmPerm('password_reset')) &&
                                (u.role !== 'SDM' || (isPrimarySdm && u.isMultiLogin)) && (
                                  <button
                                  type="button"
                                  title="P - Reset User Password"
                                  onClick={() => {
                                    setResetPwTarget(u);
                                    setResetPwValue('');
                                    setResetPwCallerPw('');
                                    setResetPwError('');
                                  }}
                                  className={`${
                                    u.role === 'DASHBOARD' ? 'px-2 gap-1' : 'w-7'
                                  } h-7 rounded bg-[#0e7490] hover:bg-[#0891b2] text-white font-bold text-xs flex items-center justify-center`}
                                >
                                  {u.role === 'DASHBOARD' ? (
                                    <>
                                      <KeyRound className="w-3 h-3" />
                                      <span className="text-[10px]">Reset PW</span>
                                    </>
                                  ) : (
                                    'P'
                                  )}
                                </button>
                              )}
                              {isAdminRoot &&
                                hasSdmPerm('client_withdraw_pw_reset') &&
                                u.role === 'CLIENT' && (
                                  <button
                                    type="button"
                                    title="Reset Client Withdraw Password"
                                    onClick={() => {
                                      setResetWdrPwTarget(u);
                                      setResetWdrPwMode('CLEAR');
                                      setResetWdrPwNew('');
                                      setResetWdrPwShowNew(false);
                                      setResetWdrPwCallerPw('');
                                      setResetWdrPwError('');
                                    }}
                                    className="px-2 h-7 rounded bg-[#9a6308] hover:bg-[#b2740a] text-white font-bold text-[10px] inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>Reset W-PW</span>
                                  </button>
                                )}
                              {isAdminRoot && (u.role !== 'SDM' || (isPrimarySdm && u.isMultiLogin)) && (
                                <button
                                  type="button"
                                  title="CS - Change Status"
                                  onClick={() => {
                                    setLockModalTarget(u);
                                    setStatusSelectValue(
                                      u.userLocked && u.betLocked
                                        ? 'BOTH_LOCKED'
                                        : u.userLocked
                                        ? 'USER_LOCKED'
                                        : u.betLocked
                                        ? 'BET_LOCKED'
                                        : 'ACTIVE'
                                    );
                                    setStatusCallerPw('');
                                    setStatusRemark('');
                                    setStatusError('');
                                  }}
                                  className={`w-7 h-7 rounded font-bold text-xs flex items-center justify-center ${
                                    u.userLocked || u.betLocked
                                      ? 'bg-rose-600 hover:bg-rose-700 text-white ring-2 ring-rose-300'
                                      : 'bg-[#ec6b98] hover:bg-[#db5483] text-white'
                                  }`}
                                >
                                  CS
                                </button>
                              )}
                              {isAdminRoot &&
                                hasSdmPerm('auth_remove') &&
                                u.twoFactorEnabled &&
                                (u.role !== 'SDM' || (isPrimarySdm && u.isMultiLogin)) && (
                                <button
                                  type="button"
                                  title="SDM: Remove Google Authenticator (2FA)"
                                  onClick={() => handleSdmRemove2fa(u)}
                                  className="px-2 h-7 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <ShieldOff className="w-3 h-3" />
                                  <span>Remove 2FA</span>
                                </button>
                              )}
                              {isAdminRoot && u.role !== 'CLIENT' && (u.role !== 'SDM' || (isPrimarySdm && u.isMultiLogin)) && (
                                <button
                                  type="button"
                                  title="SDM: Session Expiry & Force Logout"
                                  onClick={() => {
                                    setSessionModalTarget(u);
                                    setSessionExpiryDraft(
                                      u.sessionExpiryMinutes !== undefined ? String(u.sessionExpiryMinutes) : ''
                                    );
                                    setSessionForceExpire(false);
                                    setSessionError('');
                                  }}
                                  className="w-7 h-7 rounded bg-purple-700 hover:bg-purple-800 text-white flex items-center justify-center"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {(!isAdminRoot || hasSdmPerm('chip_summary')) && (
                                <button
                                  type="button"
                                  title="View Basic Detail, Balance, Chip Summary, Bets, Statement & Login History"
                                  onClick={() => setProfileInspector({ user: u, tab: 'basic_detail' })}
                                  className="w-7 h-7 rounded bg-[#1f2937] hover:bg-[#0b0b0b] text-white flex items-center justify-center"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isPrimarySdm && (u.role !== 'SDM' || u.isMultiLogin) && u.id !== account?.id && (
                                <button
                                  type="button"
                                  title="Delete User Account"
                                  onClick={() => {
                                    setDeleteTarget(u);
                                    setDeleteError('');
                                  }}
                                  className="w-7 h-7 rounded bg-rose-700 hover:bg-rose-800 text-white flex items-center justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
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

        {/* 2B. BRANCH OPEN / CLOSED BUCKETS & GAME CONTROLS (MAIN ADMIN SDM ONLY) */}
        {activeView === 'branch_hierarchy' && isAdminRoot && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {branchSummaryCards.map((item) => (
                <div
                  key={item.branch.id}
                  className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div className="bg-[#0b0b0b] text-white px-4 py-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#f5cc2e] truncate">
                        {item.branch.branchName}
                      </div>
                      <div className="text-[11px] text-neutral-300 font-mono truncate">
                        {item.branch.username} · {item.branch.branchCode}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        item.branch.bucketStatus === 'OPEN'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {item.branch.bucketStatus} BUCKET
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-3 gap-2 text-center border-b border-slate-100 tabular-nums">
                    <div className="p-2 rounded bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Active Users</div>
                      <div className="text-base font-mono font-bold text-slate-900 mt-0.5">
                        {item.activeUsers}
                        <span className="text-[11px] font-normal text-slate-500">/{item.totalUsers}</span>
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Balance</div>
                      <div className="text-sm font-mono font-bold text-emerald-700 mt-0.5 truncate">
                        {item.currentBalance.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold uppercase text-slate-500">Exposure</div>
                      <div
                        className={`text-sm font-mono font-bold mt-0.5 truncate ${
                          item.totalExposure > 0 ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {item.totalExposure.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 bg-slate-50/70 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-600">
                      Open Bets: <strong>{item.openBetsCount}</strong>
                    </span>
                    {isAdminRoot && (
                      <button
                        type="button"
                        onClick={() => {
                          setMassSettleBranch(item);
                          setMassSettleMethod('CASH');
                          setMassSettleRemark(`Mass-settled ${item.branch.branchName}`);
                          setMassSettleVoidOpen(false);
                          setMassSettleError('');
                        }}
                        disabled={item.unsettledCount === 0 && item.openBetsCount === 0}
                        className={`px-3 py-1 rounded font-bold text-[11px] ${
                          item.unsettledCount > 0 || item.openBetsCount > 0
                            ? 'bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a]'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Mass-Settle
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

          <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900">
                  Open Bucket & Closed Bucket Branch Routing
                </h2>
                <p className="text-xs text-slate-500">
                  {isAdminRoot
                    ? 'Toggle branches between OPEN BUCKET (accepting new Client IDs automatically) and CLOSED BUCKET (blocked from new IDs). Only Admin can create Masters/Branches.'
                    : 'View branch Open/Closed buckets and manage downline locks.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search username or branch..."
                  className="px-3 py-1.5 rounded-md border border-slate-300 text-xs focus:border-slate-900 focus:outline-none"
                />
                <select
                  value={selectedBranchFilter}
                  onChange={(e) => setSelectedBranchFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-md border border-slate-300 text-xs bg-white"
                >
                  <option value="ALL">All Branches</option>
                  {branchChoices.map(([code, name]) => (
                    <option key={code} value={code}>
                      {code} · {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5">UT</th>
                    <th className="px-3 py-2.5">Username</th>
                    <th className="px-3 py-2.5">Branch / Code</th>
                    <th className="px-3 py-2.5">New ID Bucket</th>
                    <th className="px-3 py-2.5 text-right">Chips</th>
                    <th className="px-3 py-2.5 text-right">Downlevel Bal</th>
                    <th className="px-3 py-2.5">Enabled Games</th>
                    <th className="px-3 py-2.5">Locks</th>
                    <th className="px-3 py-2.5 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold text-[11px]">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        <div>{u.username}</div>
                        <div className="text-[11px] font-normal text-slate-500">{u.displayName}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800">{u.branchName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{u.branchCode}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        {u.role === 'CLIENT' ? (
                          <span className="text-[11px] text-slate-400">Player ID</span>
                        ) : isAdminRoot ? (
                          <button
                            type="button"
                            onClick={() => handleToggleBucketStatus(u)}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                              u.bucketStatus === 'OPEN'
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                            }`}
                          >
                            {u.bucketStatus === 'OPEN' ? 'OPEN BUCKET' : 'CLOSED BUCKET'}
                          </button>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              u.bucketStatus === 'OPEN'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {u.bucketStatus}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                        {u.chips.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-700">
                        {(u.downlevelBalance ?? 0).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {ALL_SPORTS_META.slice(0, 6).map((sp) => {
                            const active = u.enabledSports.includes(sp.sport);
                            return (
                              <button
                                key={sp.sport}
                                type="button"
                                onClick={() => handleToggleBranchSport(u, sp.sport)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                  active
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                }`}
                              >
                                {sp.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleAccountLock(u, 'betLocked')}
                            className={`px-2 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                              u.betLocked
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {u.betLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            Bet
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAccountLock(u, 'userLocked')}
                            className={`px-2 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 ${
                              u.userLocked
                                ? 'bg-rose-700 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {u.userLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            User
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setChipModalTarget(u);
                              setChipAction('DEPOSIT');
                              setChipAmount(50000);
                              setChipError('');
                            }}
                            className="w-6 h-6 rounded bg-[#16a34a] text-white font-bold text-[11px]"
                            title="D - Deposit"
                          >
                            D
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setChipModalTarget(u);
                              setChipAction('WITHDRAW');
                              setChipAmount(0);
                              setChipRemark(u.branchCode || '');
                              setChipCallerPw('');
                              setChipShowPw(false);
                              setChipError('');
                            }}
                            className="w-6 h-6 rounded bg-[#ef4444] text-white font-bold text-[11px]"
                            title="W - Withdraw"
                          >
                            W
                          </button>
                          {(isAdminRoot
                            ? u.role === 'DASHBOARD'
                              ? hasSdmPerm('dashboard_pw_reset')
                              : hasSdmPerm('password_reset')
                            : u.role !== 'DASHBOARD' && u.role !== 'CLIENT' && u.role !== 'SDM') && (
                            <button
                              type="button"
                              onClick={() => {
                                setResetPwTarget(u);
                                setResetPwValue('');
                                setResetPwCallerPw('');
                                setResetPwError('');
                              }}
                              className="w-6 h-6 rounded bg-[#0e7490] text-white font-bold text-[11px]"
                              title="P - Password Reset"
                            >
                              P
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          </div>
        )}

        {/* 3. DEPOSIT & WITHDRAW QUEUE (SDM View-Only & Dashboard Desk) */}
        {activeView === 'dw_requests' && (isDashboardDesk || (isAdminRoot && isViewAllowedForSdmMulti('dw_requests'))) && (
          <div className="space-y-4">
            {isAdminRoot && (!isMultiLoginStaff || hasSdmPerm('branch_dw_monitor')) && (
              <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-[#0f172a] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#f5cc2e] flex flex-wrap items-center gap-2">
                      <Layers className="w-4 h-4" />
                      <span>All Created Dashboards · Branch Deposit &amp; Withdraw Monitor</span>
                      <span className="px-2 py-0.5 rounded bg-white/15 text-neutral-100 text-[10px] font-mono">
                        VIEW ONLY · NO APPROVE / REJECT
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Live totals for every created Dashboard Desk &amp; Branch. Approvals &amp; rejections happen strictly inside each Dashboard Desk.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="px-2.5 py-1 rounded bg-white/10 font-mono">
                      Dashboards: <strong>{dashboardMonitorSummary.totalDashboards}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded bg-amber-600/85 font-mono">
                      Pend. Dep: <strong>{dashboardMonitorSummary.totals.pendingDepCount}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded bg-orange-600/85 font-mono">
                      Pend. Wdrl: <strong>{dashboardMonitorSummary.totals.pendingWdrlCount}</strong>
                    </span>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                        <th className="px-4 py-2.5">Dashboard Desk</th>
                        <th className="px-4 py-2.5">Branch / Master</th>
                        <th className="px-4 py-2.5 text-right">Pool Chips</th>
                        <th className="px-4 py-2.5 text-right text-amber-800">Pending Deposit</th>
                        <th className="px-4 py-2.5 text-right text-emerald-800">Approved Deposit</th>
                        <th className="px-4 py-2.5 text-right text-orange-800">Pending Withdraw</th>
                        <th className="px-4 py-2.5 text-right text-sky-800">Approved Withdraw</th>
                        <th className="px-4 py-2.5 text-right text-rose-700">Rejected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      {dashboardMonitorSummary.rows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-5 text-center text-slate-500">
                            No Dashboards or Branches created yet.
                          </td>
                        </tr>
                      ) : (
                        dashboardMonitorSummary.rows.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-bold text-slate-900">{row.label}</td>
                            <td className="px-4 py-2.5 text-slate-700">{row.branchLabel}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                              {row.poolChips.toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-amber-700">{row.pendingDepCount}</span>
                              <span className="text-slate-500"> · {row.pendingDepAmount.toLocaleString()}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-emerald-700">{row.approvedDepCount}</span>
                              <span className="text-slate-500"> · {row.approvedDepAmount.toLocaleString()}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-orange-700">{row.pendingWdrlCount}</span>
                              <span className="text-slate-500"> · {row.pendingWdrlAmount.toLocaleString()}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              <span className="font-bold text-sky-700">{row.approvedWdrlCount}</span>
                              <span className="text-slate-500"> · {row.approvedWdrlAmount.toLocaleString()}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-rose-600">
                              {row.rejectedCount}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {/* Dashboard Payment Account Info Banner (Managed in Dashboard Desk Only) */}
            <section className="rounded-lg bg-[#0b0b0b] text-white border border-amber-400/30 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wide text-[#f5cc2e]">
                  Dashboard Desk Bank, UPI &amp; QR Scanner Accounts
                </div>
                <div className="text-xs text-neutral-300 font-bold">
                  Bank / UPI accounts &amp; QR scanners are added and managed exclusively inside each Master&apos;s connected Dashboard Desk (Account → Add / List).
                </div>
                <div className="text-[11px] text-emerald-300 font-bold">
                  When a Master&apos;s bucket is Open, clients automatically see Active accounts from that Master&apos;s Dashboard Desk and requests route straight to Dashboard.
                </div>
              </div>
            </section>

            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">
                    All Branches Deposit &amp; Withdraw Queue {!isDashboardDesk ? '(View-Only Monitor)' : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {!isDashboardDesk
                      ? 'Monitor Pending, Approved, and Rejected requests across Dashboards & Branches. Approvals & rejections happen strictly inside each connected Dashboard Desk.'
                      : 'Filter Pending / Approved / Rejected requests, check uploaded deposit slips, filter by date range, enter approval/rejection reason, or download CSV.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-xs font-mono font-bold px-3 py-1.5 rounded bg-slate-100 text-slate-800">
                    {isDashboardDesk ? 'Master Pool: ' : 'My Available Chips: '}
                    {(isDashboardDesk
                      ? ownerMaster?.chips ?? 0
                      : liveCaller?.chips ?? account.chips
                    ).toLocaleString()}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportDwCsv}
                    className="px-3 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Date-wise CSV
                  </button>
                </div>
              </div>

              {/* Filter Toolbar: Type, Status, Date-wise Range */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-md bg-white p-0.5 border border-slate-200 text-xs">
                    <button
                      type="button"
                      onClick={() => setDwQueueTypeFilter('ALL')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueTypeFilter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-700'
                      }`}
                    >
                      All Types ({dwRequests.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDwQueueTypeFilter('DEPOSIT')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueTypeFilter === 'DEPOSIT' ? 'bg-emerald-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      Deposits ({dwRequests.filter((r) => r.type === 'DEPOSIT').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDwQueueTypeFilter('WITHDRAW')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueTypeFilter === 'WITHDRAW' ? 'bg-orange-500 text-white' : 'text-slate-700'
                      }`}
                    >
                      Withdrawals ({dwRequests.filter((r) => r.type === 'WITHDRAW').length})
                    </button>
                  </div>

                  <div className="inline-flex rounded-md bg-white p-0.5 border border-slate-200 text-xs">
                    <button
                      type="button"
                      onClick={() => setDwQueueStatusFilter('ALL')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueStatusFilter === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-700'
                      }`}
                    >
                      All ({dwRequests.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDwQueueStatusFilter('PENDING')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueStatusFilter === 'PENDING' ? 'bg-amber-500 text-white' : 'text-slate-700'
                      }`}
                    >
                      Pending ({pendingDwCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDwQueueStatusFilter('APPROVED')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueStatusFilter === 'APPROVED' ? 'bg-emerald-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      Approved ({approvedDwCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDwQueueStatusFilter('REJECTED')}
                      className={`px-2.5 py-1 rounded font-bold ${
                        dwQueueStatusFilter === 'REJECTED' ? 'bg-rose-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      Rejected ({rejectedDwCount})
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {!isDashboardDesk && (
                    <select
                      value={dwBranchFilter}
                      onChange={(e) => setDwBranchFilter(e.target.value)}
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 font-semibold"
                    >
                      <option value="ALL">All Dashboards / Branches</option>
                      {dashboardMonitorSummary.rows.map((row) => (
                        <option key={row.key} value={row.key}>
                          {row.label} ({row.branchLabel})
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <Calendar className="w-3.5 h-3.5" />
                    From:
                  </span>
                  <input
                    type="date"
                    value={dwFromDate}
                    onChange={(e) => setDwFromDate(e.target.value)}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-900"
                  />
                  <span className="font-semibold text-slate-700">To:</span>
                  <input
                    type="date"
                    value={dwToDate}
                    onChange={(e) => setDwToDate(e.target.value)}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-900"
                  />
                  {(dwFromDate || dwToDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDwFromDate('');
                        setDwToDate('');
                      }}
                      className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold"
                    >
                      Clear Dates
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Client ID</th>
                      <th className="px-3 py-2.5">Branch</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Method / Ref</th>
                      <th className="px-3 py-2.5">Slip</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Reason (Kyu Hua)</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {filteredDwQueue.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-500">
                          No deposit or withdraw requests match the selected status or date filter.
                        </td>
                      </tr>
                    ) : (
                      filteredDwQueue.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">{req.username}</td>
                          <td className="px-3 py-2.5 text-slate-700">{req.branchName}</td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                req.type === 'DEPOSIT'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-orange-100 text-orange-900'
                              }`}
                            >
                              {req.type}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            {req.method} · <span className="font-mono">{req.reference}</span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {req.slipImage ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setDwSlipPreview({
                                    username: req.username,
                                    amount: req.amount,
                                    reference: req.reference,
                                    slipImage: req.slipImage!,
                                  })
                                }
                                className="px-2 py-1 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-[11px] inline-flex items-center gap-1"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                View Slip
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold">
                            {req.amount.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                                req.status === 'PENDING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : req.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 max-w-[220px]">
                            {req.decisionReason || (req.status === 'PENDING' ? 'Awaiting review' : '-')}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {req.status === 'PENDING' ? (
                              !isDashboardDesk ? (
                                <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-600 font-semibold text-[11px]">
                                  View Only · Desk Approves
                                </span>
                              ) : (
                                <div className="inline-flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={processingDwId === req.id}
                                    onClick={() => openDwActionModal(req, 'APPROVE')}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={processingDwId === req.id}
                                    onClick={() => openDwActionModal(req, 'REJECT')}
                                    className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px]"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )
                            ) : (
                              <span className="text-slate-500">By {req.processedBy || 'Dashboard Desk'}</span>
                            )}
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

        {/* 4. SETTLEMENT PAGE (Green Receivable & Red Payable - MAIN ADMIN SDM ONLY) */}
        {activeView === 'settlement_page' && isAdminRoot && isViewAllowedForSdmMulti('settlement_page') && (
          <div className="space-y-4">
            <section className="rounded-lg bg-white border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-900 text-amber-300 text-xs font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    Auto Weekly Settlement: Every Monday 12:01 AM IST
                  </span>
                  {lastAutoSettlementSummary && (
                    <span className="text-xs font-semibold text-slate-600">
                      Last Run: {lastAutoSettlementSummary.runDate} · {lastAutoSettlementSummary.settledCount} Settled (+
                      {lastAutoSettlementSummary.totalAddedPoints.toLocaleString('en-IN')} pts / -
                      {lastAutoSettlementSummary.totalCutPoints.toLocaleString('en-IN')} pts)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Book (+) Client Loss:</strong> Settle adds points to Master &amp; logs{' '}
                  <strong className="text-rose-600">-amount</strong> in Settlement Report.{' '}
                  <strong>Book (-) Client Win:</strong> Settle cuts points from Master (if available; skips if low points) &amp; logs{' '}
                  <strong className="text-emerald-700">+amount</strong> in Settlement Report.
                </p>
                {lastAutoSettlementSummary && lastAutoSettlementSummary.skippedInsufficient.length > 0 && (
                  <div className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded px-2.5 py-1.5">
                    Skipped (Insufficient Points):{' '}
                    {lastAutoSettlementSummary.skippedInsufficient
                      .map(
                        (sk) =>
                          `${sk.username} (needs ${sk.required.toLocaleString('en-IN')} pts, has ${sk.available.toLocaleString('en-IN')} pts)`
                      )
                      .join(' · ')}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={weeklySettleBusy}
                onClick={handleRunWeeklySettlement}
                className="px-4 py-2 rounded bg-[#4d82e3] hover:bg-[#3b70d4] disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${weeklySettleBusy ? 'animate-spin' : ''}`} />
                {weeklySettleBusy ? 'Running Settlement...' : 'Run Weekly Settlement Now'}
              </button>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm">
                <div className="bg-emerald-50 border-b border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900">
                  Book (+) Client Loss · Settle Adds Points to Master &amp; Logs (-) in Report
                </div>
                <table className="w-full text-center text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#008000] text-white">
                      <th className="px-3 py-3 font-semibold">UT</th>
                      <th className="px-3 py-3 font-semibold">Username</th>
                      <th className="px-3 py-3 font-semibold">Book (+)</th>
                      <th className="px-3 py-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {receivableAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-slate-500">
                          No receivable (+) branch balances pending.
                        </td>
                      </tr>
                    ) : (
                      receivableAccounts.map((acc) => (
                        <tr key={acc.id}>
                          <td className="px-3 py-3">
                            <span className="px-2 py-0.5 rounded bg-[#d7f3f7] text-slate-800 font-bold text-xs">
                              {acc.role}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-800">{acc.username}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              Avail: {acc.chips.toLocaleString('en-IN')} pts
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-[#008000]">
                            +{acc.settlementBalance.toFixed(2)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="inline-flex items-center gap-2">
                              {isAdminRoot ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettleTarget(acc);
                                    setSettleAmount(Math.round(acc.settlementBalance * 100) / 100);
                                    setSettleMethod('CHIP_ADJUSTMENT');
                                    setSettleRemark(acc.branchCode || '');
                                    setSettleCallerPw('');
                                    setSettleShowPw(false);
                                    setSettleError('');
                                  }}
                                  className="px-3 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-900 font-bold text-xs shadow-sm"
                                >
                                  SETTLEMENT
                                </button>
                              ) : (
                                <span className="text-[11px] font-semibold text-slate-400">
                                  Admin Settled Only
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setHistoryModalUser(acc)}
                                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-sm"
                              >
                                HISTORY
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                    <tr>
                      <td className="px-3 py-2.5 text-slate-600">#</td>
                      <td className="px-3 py-2.5 text-slate-700 font-medium">Up-Line P/L</td>
                      <td className="px-3 py-2.5 font-mono text-[#008000]">
                        {receivableAccounts.reduce((s, a) => s + a.uplinkPL, 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">-</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 text-slate-600">#</td>
                      <td className="px-3 py-2.5 text-slate-700 font-medium">My P/L</td>
                      <td className="px-3 py-2.5 font-mono text-[#008000]">
                        {receivableAccounts.reduce((s, a) => s + a.myPL, 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400">-</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#008000] text-white font-bold tabular-nums">
                      <td className="px-3 py-3" />
                      <td className="px-3 py-3">Total</td>
                      <td className="px-3 py-3 font-mono">+{receivableTotal.toFixed(2)}</td>
                      <td className="px-3 py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm">
                <div className="bg-rose-50 border-b border-rose-200 px-3 py-2 text-xs font-bold text-rose-900">
                  Book (-) Client Win · Settle Cuts Points from Master (If Available) &amp; Logs (+) in Report
                </div>
                <table className="w-full text-center text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#cc0000] text-white">
                      <th className="px-3 py-3 font-semibold">UT</th>
                      <th className="px-3 py-3 font-semibold">Username</th>
                      <th className="px-3 py-3 font-semibold">Book (-)</th>
                      <th className="px-3 py-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {payableAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-5 text-slate-500">
                          No payable (-) balances.
                        </td>
                      </tr>
                    ) : (
                      payableAccounts.map((acc) => {
                        const needAmt = Math.abs(acc.settlementBalance);
                        const hasLowPoints = acc.chips < needAmt;
                        return (
                          <tr key={acc.id}>
                            <td className="px-3 py-3">
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-bold text-xs">
                                {acc.role}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-medium text-slate-800">{acc.username}</div>
                              <div
                                className={`text-[11px] font-mono ${
                                  hasLowPoints ? 'text-rose-600 font-bold' : 'text-slate-500'
                                }`}
                              >
                                Avail: {acc.chips.toLocaleString('en-IN')} pts
                                {hasLowPoints ? ' (Low Pts)' : ''}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono font-semibold text-[#cc0000]">
                              -{needAmt.toFixed(2)}
                            </td>
                            <td className="px-3 py-3">
                              <div className="inline-flex items-center gap-2">
                                {isAdminRoot ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSettleTarget(acc);
                                      setSettleAmount(Math.round(needAmt * 100) / 100);
                                      setSettleMethod('CHIP_ADJUSTMENT');
                                      setSettleRemark(acc.branchCode || '');
                                      setSettleCallerPw('');
                                      setSettleShowPw(false);
                                      setSettleError('');
                                    }}
                                    className="px-3 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-slate-900 font-bold text-xs shadow-sm"
                                  >
                                    SETTLEMENT
                                  </button>
                                ) : (
                                  <span className="text-[11px] font-semibold text-slate-400">
                                    Admin Settled Only
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setHistoryModalUser(acc)}
                                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-sm"
                                >
                                  HISTORY
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#cc0000] text-white font-bold tabular-nums">
                      <td className="px-3 py-3" />
                      <td className="px-3 py-3">Total</td>
                      <td className="px-3 py-3 font-mono">-{payableTotal.toFixed(2)}</td>
                      <td className="px-3 py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* 5. GAME APIS & FREE CASINO HUB */}
        {activeView === 'game_apis' && isPrimarySdm && (
          <div className="space-y-6">
            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <div className="pb-3 border-b border-slate-200">
                <h2 className="font-display font-bold text-lg text-slate-900">
                  Per-Game Custom API Hub
                </h2>
                <p className="text-xs text-slate-500">
                  Connect your own API endpoint and key for each sport or casino game. Credentials remain strictly server-side.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {gameApis.map((cfg) => (
                  <div
                    key={cfg.sport}
                    className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-base text-slate-900">
                          {cfg.label}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            cfg.lastStatus === 'connected'
                              ? 'bg-emerald-100 text-emerald-800'
                              : cfg.lastStatus === 'error'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {cfg.lastStatus === 'connected'
                            ? 'Connected'
                            : cfg.lastStatus === 'error'
                            ? 'Error'
                            : 'Unconfigured'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-600 truncate">
                        {cfg.endpointUrl || 'No endpoint URL added yet'}
                      </div>
                      <div className="text-[11px] text-slate-500">{cfg.lastMessage}</div>
                    </div>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title="Manage option is locked"
                      className="w-full py-2 rounded bg-[#f5cc2e]/60 text-slate-900/70 text-xs font-bold cursor-not-allowed inline-flex items-center justify-center gap-1.5 select-none"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Manage Locked</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Live Sports & Casino Feed (Auto-Synced Server Feed) */}
            <section className="rounded-lg bg-white border border-sky-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">
                    Live Sports &amp; Casino Feed
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cricket, Football, Tennis live matches, odds aur Live Casino tables automatically server se sync hote hain.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded ${
                      diamondStatus?.configured
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {diamondStatus?.configured
                      ? `Live · ${diamondStatus.cachedSportsMatchesCount ?? 0} Matches · ${diamondStatus.cachedCasinoGamesCount} Casino`
                      : 'Waiting for Server Setup'}
                  </span>
                  <button
                    type="button"
                    disabled={diamondBusyAction !== null}
                    onClick={async () => {
                      if (!token) return;
                      setDiamondBusyAction('sync');
                      setDiamondActionMessage('');
                      try {
                        const res = await fetch('/api/admin/diamond/sync', {
                          method: 'POST',
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setDiamondActionMessage(
                            data?.sportsError || data?.error || 'Live feed sync failed. Please try again.'
                          );
                        } else {
                          const bc = data?.bySport;
                          const breakdown = bc
                            ? ` (Cricket: ${bc.cricket ?? 0}, Football: ${bc.football ?? 0}, Tennis: ${bc.tennis ?? 0})`
                            : '';
                          const warn = data?.sportsError ? ` · ${data.sportsError}` : '';
                          setDiamondActionMessage(
                            `Synced ${data?.sportsMatchesCount ?? 0} live matches${breakdown} & ${data?.count ?? 0} casino tables.${warn}`
                          );
                        }
                        const stRes = await fetch('/api/admin/diamond/status', {
                          headers: { Authorization: `Bearer ${token}` },
                        });
                        if (stRes.ok) setDiamondStatus(await stRes.json());
                      } finally {
                        setDiamondBusyAction(null);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    {diamondBusyAction === 'sync' ? 'Refreshing...' : 'Refresh Live Matches'}
                  </button>
                  <button
                    type="button"
                    disabled={diamondBusyAction !== null}
                    onClick={async () => {
                      if (!token) return;
                      setDiamondBusyAction('clear_exp');
                      setConfirmForceClearExp(false);
                      setDiamondActionMessage('');
                      try {
                        const res = await fetch('/api/admin/diamond/clear-pending-exposures', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ forceVoidStale: false }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setDiamondActionMessage(data?.error || 'Unable to clear pending exposures.');
                        } else {
                          const rem = Number(data?.remainingPendingClients ?? 0);
                          const remExp = Number(data?.remainingTotalExposure ?? 0);
                          setDiamondActionMessage(
                            `Checked ${data?.checked ?? 0} match(es), settled ${data?.settledBets ?? 0} bet(s), voided ${data?.voidedStaleBets ?? 0} stale order(s), reconciled ${data?.reconciledAccounts ?? 0} account(s).${
                              rem > 0
                                ? ` ${rem} client(s) still have ${remExp.toLocaleString('en-IN')} live/unresolved exposure.`
                                : ' All pending client exposures cleared (0 remaining).'
                            }`
                          );
                          await loadOverview(token);
                          await onBootstrapRefresh();
                        }
                      } finally {
                        setDiamondBusyAction(null);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    {diamondBusyAction === 'clear_exp' ? 'Clearing Exposures...' : 'Clear Pending Exposures'}
                  </button>
                  {isAdminRoot && accounts.some((a) => a.role === 'CLIENT' && (a.exposure || 0) >= 0.01) && (
                    confirmForceClearExp ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={diamondBusyAction !== null}
                          onClick={async () => {
                            if (!token) return;
                            setDiamondBusyAction('force_clear_exp');
                            setConfirmForceClearExp(false);
                            setDiamondActionMessage('');
                            try {
                              const res = await fetch('/api/admin/diamond/clear-pending-exposures', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({ forceVoidStale: true }),
                              });
                              const data = await res.json().catch(() => ({}));
                              if (!res.ok) {
                                setDiamondActionMessage(data?.error || 'Force clear failed.');
                              } else {
                                setDiamondActionMessage(
                                  `Cleared ${data?.voidedStaleBets ?? 0} stale bet(s), released ${Number(data?.totalExposureReleased ?? 0).toLocaleString('en-IN')} exposure back to client chips. Remaining pending clients: ${data?.remainingPendingClients ?? 0}.`
                                );
                                await loadOverview(token);
                                await onBootstrapRefresh();
                              }
                            } finally {
                              setDiamondBusyAction(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          Confirm Force Void Stale
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmForceClearExp(false)}
                          className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={diamondBusyAction !== null}
                        onClick={() => setConfirmForceClearExp(true)}
                        className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        Force Clear Stale ({accounts.filter((a) => a.role === 'CLIENT' && (a.exposure || 0) >= 0.01).length})
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded border border-slate-200 bg-slate-50 space-y-1">
                  <div className="font-semibold text-[11px] text-slate-600">Live Sports Matches</div>
                  <div className="font-bold text-emerald-700 text-sm">
                    {diamondStatus?.cachedSportsMatchesCount ?? 0} Matches
                  </div>
                </div>
                <div className="p-3 rounded border border-slate-200 bg-slate-50 space-y-1">
                  <div className="font-semibold text-[11px] text-slate-600">By Sport</div>
                  <div className="font-bold text-slate-800 text-xs">
                    Cricket: {diamondStatus?.sportsCounts?.cricket ?? 0} · Football: {diamondStatus?.sportsCounts?.football ?? 0} · Tennis: {diamondStatus?.sportsCounts?.tennis ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded border border-slate-200 bg-slate-50 space-y-1">
                  <div className="font-semibold text-[11px] text-slate-600">Live Casino Tables</div>
                  <div className="font-bold text-sky-700 text-sm">
                    {diamondStatus?.cachedCasinoGamesCount ?? 0} Tables
                  </div>
                </div>
              </div>

              {isAdminRoot && (() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const dmCbUrl = `${origin}/api/v1/diamond-callback`;
                const cbLogs = diamondStatus?.recentCallbacks || [];
                return (
                  <div className="space-y-3">
                    <div className="p-3 rounded bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">
                            Diamond Settlement Callback URL (POST / GET · Auto-Exposure Release)
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              diamondStatus?.hasCallbackSecret
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {diamondStatus?.hasCallbackSecret
                              ? 'Secret Active'
                              : 'Set DIAMOND_CALLBACK_SECRET in Railway for strict verification'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 break-all">POST {dmCbUrl}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={diamondBusyAction !== null}
                          onClick={async () => {
                            if (!token) return;
                            setDiamondBusyAction('check_results');
                            setDiamondActionMessage('');
                            try {
                              const r = await fetch('/api/admin/diamond/check-results', {
                                method: 'POST',
                                headers: { Authorization: `Bearer ${token}` },
                              });
                              const j = await r.json().catch(() => ({}));
                              setDiamondActionMessage(
                                r.ok
                                  ? `Checked ${j.checked ?? 0} live match(es) · Settled ${j.settledMatches ?? 0} match(es) / ${j.settledBets ?? 0} bet(s).`
                                  : j.error || 'Result check failed.'
                              );
                              await loadOverview(token);
                            } finally {
                              setDiamondBusyAction(null);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-60"
                        >
                          {diamondBusyAction === 'check_results' ? 'Checking...' : 'Check Results Now'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              navigator.clipboard.writeText(dmCbUrl).then(() => {
                                setCopiedCallbackPath('diamond-cb');
                                setTimeout(() => setCopiedCallbackPath(null), 1800);
                              }).catch(() => {});
                            }
                          }}
                          className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedCallbackPath === 'diamond-cb' ? 'Copied' : 'Copy Callback URL'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="rounded border border-slate-200 bg-white overflow-hidden">
                      <div className="px-3 py-2 bg-slate-900 text-white flex items-center justify-between text-xs font-bold">
                        <span>Recent Diamond Settlement Callbacks ({cbLogs.length})</span>
                        <span className="text-[10px] font-normal text-slate-300">Auto-refreshes every 5s</span>
                      </div>
                      {cbLogs.length === 0 ? (
                        <div className="px-3 py-4 text-xs text-slate-500">
                          No outbound webhook callbacks received at <span className="font-mono">/api/v1/diamond-callback</span> yet. Note: Diamond Sports feeds are pull-based and auto-checked every 10s (or immediately via <strong>Check Results Now</strong> / <strong>Clear Pending Exposures</strong>), while webhook payloads also log here whenever pushed.
                        </div>
                      ) : (
                        <div className="overflow-x-auto max-h-60 overflow-y-auto">
                          <table className="w-full text-left text-[11px] border-collapse">
                            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0">
                              <tr>
                                <th className="px-2.5 py-1.5">Time</th>
                                <th className="px-2.5 py-1.5">Market / GMID / Type</th>
                                <th className="px-2.5 py-1.5">Status &amp; Result</th>
                                <th className="px-2.5 py-1.5">Auth</th>
                                <th className="px-2.5 py-1.5 text-right">Matched / Settled</th>
                                <th className="px-2.5 py-1.5">Outcome &amp; Payload</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 tabular-nums">
                              {cbLogs.slice(0, 20).map((cb) => (
                                <tr key={cb.id} className="hover:bg-slate-50 align-top">
                                  <td className="px-2.5 py-1.5 text-slate-500 whitespace-nowrap">
                                    {new Date(cb.receivedAt).toLocaleString('en-GB', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      second: '2-digit',
                                      hour12: true,
                                    })}
                                  </td>
                                  <td className="px-2.5 py-1.5">
                                    <div className="font-mono font-semibold text-slate-900">{cb.marketId}</div>
                                    {(cb.gmid || cb.marketType) && (
                                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                        {cb.gmid && (
                                          <span className="font-mono text-[10px] text-slate-500">GMID: {cb.gmid}</span>
                                        )}
                                        {cb.marketType && (
                                          <span className="px-1 py-0.2 rounded bg-slate-200 text-slate-700 text-[9px] font-bold uppercase">
                                            {cb.marketType}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {cb.marketName && (
                                      <div className="text-[10px] text-slate-600 truncate max-w-[180px]">{cb.marketName}</div>
                                    )}
                                  </td>
                                  <td className="px-2.5 py-1.5 font-mono font-bold text-slate-800">
                                    {cb.statusRaw && (
                                      <span className="inline-block mr-1 px-1 py-0.2 rounded bg-slate-100 border border-slate-300 text-[9px] text-slate-700 uppercase">
                                        {cb.statusRaw}
                                      </span>
                                    )}
                                    <span>{cb.winnerOrScore || (!cb.statusRaw ? '-' : '')}</span>
                                  </td>
                                  <td className="px-2.5 py-1.5">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        cb.verifiedBy === 'REJECTED' || cb.verifiedBy === 'UNVERIFIED'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {cb.verifiedBy}
                                    </span>
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right font-mono">
                                    <span className="text-slate-700">{cb.matchedBets}</span>
                                    {' / '}
                                    <span className={cb.settledCount > 0 ? 'font-bold text-emerald-700' : 'text-slate-500'}>
                                      {cb.settledCount}
                                    </span>
                                  </td>
                                  <td className="px-2.5 py-1.5 max-w-[260px]">
                                    <div className="font-medium text-slate-800">{cb.outcome}</div>
                                    <div className="font-mono text-[10px] text-slate-500 truncate" title={cb.payloadSummary}>
                                      {cb.payloadSummary}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {(diamondActionMessage || diamondStatus?.sportsError || diamondStatus?.lastError) && (
                <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs text-slate-800 break-words">
                  {diamondActionMessage || diamondStatus?.sportsError || diamondStatus?.lastError}
                </div>
              )}

              {isAdminRoot && (
                <div className="p-3 rounded border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-700">Live GMID Feed Inspector:</span>
                    <input
                      type="text"
                      value={diamondTestGmid}
                      onChange={(e) => setDiamondTestGmid(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                      placeholder="GMID (e.g. 845663588)"
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-mono text-slate-900 w-40"
                    />
                    <button
                      type="button"
                      disabled={diamondBusyAction !== null || !diamondTestGmid.trim()}
                      onClick={async () => {
                        if (!token || !diamondTestGmid.trim()) return;
                        setDiamondBusyAction('test_score');
                        setDiamondDebugJson('');
                        try {
                          const r = await fetch(
                            `/api/admin/diamond/debug-scoreboard/${encodeURIComponent(diamondTestGmid.trim())}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          const j = await r.json().catch(() => ({ error: 'Invalid response' }));
                          setDiamondDebugJson(JSON.stringify(j, null, 2));
                        } catch {
                          setDiamondDebugJson('Failed to query scoreboard debug endpoint.');
                        } finally {
                          setDiamondBusyAction(null);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold disabled:opacity-60"
                    >
                      {diamondBusyAction === 'test_score' ? 'Scanning All Endpoints...' : 'Check Scoreboard JSON'}
                    </button>
                    <button
                      type="button"
                      disabled={diamondBusyAction !== null || !diamondTestGmid.trim()}
                      onClick={async () => {
                        if (!token || !diamondTestGmid.trim()) return;
                        setDiamondBusyAction('test_tv');
                        setDiamondDebugJson('');
                        try {
                          const r = await fetch(
                            `/api/admin/diamond/debug-tv/${encodeURIComponent(diamondTestGmid.trim())}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          const j = await r.json().catch(() => ({ error: 'Invalid response' }));
                          setDiamondDebugJson(JSON.stringify(j, null, 2));
                        } catch {
                          setDiamondDebugJson('Failed to query TV debug endpoint.');
                        } finally {
                          setDiamondBusyAction(null);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold disabled:opacity-60"
                    >
                      {diamondBusyAction === 'test_tv' ? 'Checking...' : 'Check TV JSON'}
                    </button>
                    {diamondDebugJson && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(diamondDebugJson);
                          setDiamondActionMessage('Copied redacted feed JSON to clipboard.');
                        }}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-bold"
                      >
                        Copy JSON
                      </button>
                    )}
                  </div>
                  {diamondDebugJson && (
                    <pre className="max-h-72 overflow-auto rounded bg-slate-900 text-emerald-200 p-3 text-[10.5px] leading-relaxed font-mono whitespace-pre-wrap break-all">
                      {diamondDebugJson}
                    </pre>
                  )}
                </div>
              )}
            </section>

            {/* Ashtrinox / Nexx Games API v1 (Read-Only Server Variables + Sync + IP Check) */}
            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">
                    Ashtrinox / Nexx Games API v1 (Live Catalog &amp; Settlements)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Base URL: <span className="font-mono text-slate-700">https://intapi.nexx.games/api/v1</span> · Set <span className="font-mono">NEXX_TOKEN</span> &amp; 32-char <span className="font-mono">NEXX_SECRET</span> in <span className="font-semibold text-slate-700">Railway → Service → Variables</span>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded ${
                      nexxStatus?.configured
                        ? 'bg-emerald-100 text-emerald-800'
                        : nexxStatus?.hasSecret && !nexxStatus?.secretLengthValid
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {nexxStatus?.configured
                      ? `Connected · ${nexxStatus.cachedProvidersCount} Providers · ${nexxStatus.cachedGamesCount} Games`
                      : nexxStatus?.hasSecret && !nexxStatus?.secretLengthValid
                        ? 'NEXX_SECRET must be 32 chars'
                        : 'Set NEXX_TOKEN & NEXX_SECRET'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const template = [
                        'NEXX_BASE_URL=https://intapi.nexx.games/api/v1',
                        'NEXX_TOKEN=',
                        'NEXX_SECRET=',
                        'NEXX_CURRENCY=INR',
                        'NEXX_LANGUAGE=en',
                      ].join('\n');
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(template).then(() => {
                          setCopiedCallbackPath('nexx-env');
                          setTimeout(() => setCopiedCallbackPath(null), 1800);
                        }).catch(() => {});
                      }
                    }}
                    className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedCallbackPath === 'nexx-env' ? 'Copied Template' : 'Copy Variable Names'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                {[
                  {
                    name: 'NEXX_BASE_URL',
                    ok: Boolean(nexxStatus?.hasBaseUrl),
                    detail: nexxStatus?.baseUrlHost || 'Missing',
                  },
                  {
                    name: 'NEXX_TOKEN',
                    ok: Boolean(nexxStatus?.hasToken),
                    detail: nexxStatus?.hasToken ? 'Configured' : 'Missing',
                  },
                  {
                    name: 'NEXX_SECRET (32 ch)',
                    ok: Boolean(nexxStatus?.hasSecret && nexxStatus?.secretLengthValid),
                    detail: nexxStatus?.hasSecret
                      ? nexxStatus.secretLengthValid
                        ? 'Configured (32 chars)'
                        : 'Invalid Length'
                      : 'Missing',
                  },
                  {
                    name: 'Synced Games',
                    ok: Boolean((nexxStatus?.cachedGamesCount || 0) > 0),
                    detail: `${nexxStatus?.cachedProvidersCount || 0} Prov · ${nexxStatus?.cachedGamesCount || 0} Games`,
                  },
                  {
                    name: 'Settled Rounds',
                    ok: Boolean((nexxStatus?.roundCount || 0) > 0),
                    detail: `${nexxStatus?.roundCount || 0} Rounds · ${nexxStatus?.currency || 'INR'}`,
                  },
                ].map((item) => (
                  <div key={item.name} className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-1">
                    <div className="font-mono font-semibold text-[11px] text-slate-800 break-all">{item.name}</div>
                    <div className={`font-bold ${item.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {item.detail}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={nexxBusyAction !== null}
                  onClick={handleSyncNexxCatalog}
                  className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${nexxBusyAction === 'sync' ? 'animate-spin' : ''}`} />
                  <span>{nexxBusyAction === 'sync' ? 'Syncing All Games...' : 'Sync All Providers & Games'}</span>
                </button>
                <button
                  type="button"
                  disabled={nexxBusyAction !== null}
                  onClick={handleCheckNexxWhoami}
                  className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-900 border border-slate-300 text-xs font-bold"
                >
                  {nexxBusyAction === 'whoami' ? 'Checking IP...' : 'Check Server IP (Whitelist)'}
                </button>
                <button
                  type="button"
                  disabled={nexxBusyAction !== null}
                  onClick={handleCheckNexxGgr}
                  className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-900 border border-slate-300 text-xs font-bold"
                >
                  {nexxBusyAction === 'ggr' ? 'Checking GGR...' : 'Check GGR Balance'}
                </button>
                {nexxGgrWallet !== null && (
                  <span className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                    GGR Wallet: {nexxGgrWallet.toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              {nexxActionMessage && (
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50 text-xs text-slate-800">
                  {nexxActionMessage}
                </div>
              )}

              {nexxWhoami && (
                <div className="p-3 rounded border border-slate-200 bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      Outgoing Server IP: <span className="font-mono">{nexxWhoami.your_ip}</span>{' '}
                      <span className={nexxWhoami.whitelisted ? 'text-emerald-700' : 'text-amber-700'}>
                        ({nexxWhoami.whitelisted ? 'Whitelisted' : 'Not Whitelisted'})
                      </span>
                    </div>
                    {nexxWhoami.note && <div className="text-slate-600 mt-0.5">{nexxWhoami.note}</div>}
                  </div>
                  {nexxWhoami.your_ip && (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(nexxWhoami.your_ip).then(() => {
                            setCopiedCallbackPath('nexx-ip');
                            setTimeout(() => setCopiedCallbackPath(null), 1800);
                          }).catch(() => {});
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-slate-900 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedCallbackPath === 'nexx-ip' ? 'Copied IP' : 'Copy IP'}</span>
                    </button>
                  )}
                </div>
              )}

              {(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const cbUrl = `${origin}${nexxStatus?.callbackPath || '/api/nexx/callback'}`;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-slate-200 bg-slate-50 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900">Ashtrinox / Nexx Settlement Callback URL</div>
                      <div className="font-mono text-[11px] text-slate-600 break-all">POST {cbUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(cbUrl).then(() => {
                            setCopiedCallbackPath('nexx-cb');
                            setTimeout(() => setCopiedCallbackPath(null), 1800);
                          }).catch(() => {});
                        }
                      }}
                      className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedCallbackPath === 'nexx-cb' ? 'Copied' : 'Copy Callback URL'}</span>
                    </button>
                  </div>
                );
              })()}

              {nexxStatus && nexxStatus.providers.length > 0 && (
                <div className="overflow-x-auto border border-slate-200 rounded">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold">
                      <tr>
                        <th className="px-3 py-2">Provider Name</th>
                        <th className="px-3 py-2">Brand ID</th>
                        <th className="px-3 py-2 text-right">Games</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {nexxStatus.providers.map((p) => (
                        <tr key={p.brand_id} className="hover:bg-slate-50">
                          <td className="px-3 py-1.5 font-semibold text-slate-900 flex items-center gap-2">
                            {p.logo && (
                              <img src={p.logo} alt={p.name} className="w-5 h-5 rounded object-contain bg-slate-100" loading="lazy" />
                            )}
                            <span>{p.name}</span>
                          </td>
                          <td className="px-3 py-1.5 font-mono text-slate-600">{p.brand_id}</td>
                          <td className="px-3 py-1.5 text-right font-bold text-slate-900">{p.game_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {liveGameEnvStatus && !nexxStatus?.configured && (
                <div className="text-[11px] text-slate-500">
                  Fallback env names <span className="font-mono">GAME_API_BASE_URL</span>, <span className="font-mono">GAME_API_TOKEN</span>, and <span className="font-mono">GAME_API_SECRET_KEY</span> are also accepted automatically.
                </div>
              )}
            </section>

            {/* BETNEX API v1 Live Casino Integration & System Callback */}
            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">
                    BETNEX Live Casino API (Test &amp; Production)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Set <span className="font-mono">BETNEX_API_KEY</span> and <span className="font-mono">BETNEX_MODE</span> (<span className="font-mono">test</span> or <span className="font-mono">production</span>) in server environment variables.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded ${
                      betnexStatus?.configured
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {betnexStatus?.configured
                      ? `Ready (${betnexStatus.mode.toUpperCase()} · ${betnexStatus.currency}) · ${betnexStatus.roundCount} Rounds`
                      : 'Set BETNEX_API_KEY on Server'}
                  </span>
                  <button
                    type="button"
                    disabled={betnexSyncBusy}
                    onClick={handleSyncBetnexProviders}
                    className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-[11px] font-bold"
                  >
                    {betnexSyncBusy ? 'Syncing Providers...' : 'Sync BETNEX Providers'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                  <div className="text-slate-500">Environment</div>
                  <div className="font-bold text-slate-900 uppercase">{betnexStatus?.mode || 'test'}</div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                  <div className="text-slate-500">API Key (`x-betnex-key`)</div>
                  <div className={`font-bold ${betnexStatus?.hasApiKey ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {betnexStatus?.hasApiKey ? 'Configured' : 'Missing'}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                  <div className="text-slate-500">Username Prefix</div>
                  <div className="font-mono font-bold text-slate-900">{betnexStatus?.userPrefix || 'wz'}</div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                  <div className="text-slate-500">Payload Encryption</div>
                  <div className="font-bold text-slate-900">
                    {betnexStatus?.hasEncryptionKey ? 'AES Enabled' : 'Plain JSON (Test)'}
                  </div>
                </div>
              </div>

              {betnexSyncMessage && (
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50 text-xs text-slate-700">
                  {betnexSyncMessage}
                </div>
              )}

              {(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const cbUrl = `${origin}${betnexStatus?.callbackPath || '/api/betnex/callback'}`;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-slate-200 bg-slate-50 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900">BETNEX System Callback URL (HTTP 200 / 400 / 500)</div>
                      <div className="font-mono text-[11px] text-slate-600 break-all">POST {cbUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(cbUrl).then(() => {
                            setCopiedCallbackPath('betnex-cb');
                            setTimeout(() => setCopiedCallbackPath(null), 1800);
                          }).catch(() => {});
                        }
                      }}
                      className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedCallbackPath === 'betnex-cb' ? 'Copied' : 'Copy Callback URL'}</span>
                    </button>
                  </div>
                );
              })()}
            </section>
          </div>
        )}

        {/* 6. BET LIST */}
        {activeView === 'bet_list' && isViewAllowedForSdmMulti('bet_list') && (
          <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-slate-900">Exchange & Casino Bet List</h2>
              <select
                value={betStatusFilter}
                onChange={(e) => setBetStatusFilter(e.target.value as 'ALL' | BetRecord['status'])}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="MATCHED">Matched (Open)</option>
                <option value="SETTLED_WON">Settled Won</option>
                <option value="SETTLED_LOST">Settled Lost</option>
                <option value="VOID">Void</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5">Placed</th>
                    <th className="px-3 py-2.5">Client / Branch</th>
                    <th className="px-3 py-2.5">Match / Game</th>
                    <th className="px-3 py-2.5">Runner</th>
                    <th className="px-3 py-2.5">Side</th>
                    <th className="px-3 py-2.5 text-right">Odds</th>
                    <th className="px-3 py-2.5 text-right">Stake</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Settle / Client P/L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {bets
                    .filter((b) => betStatusFilter === 'ALL' || b.status === betStatusFilter)
                    .map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 text-slate-500">
                          {new Date(b.placedAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{b.username}</div>
                          <div className="text-[11px] text-slate-500">{b.branchName}</div>
                        </td>
                        <td className="px-3 py-2.5">{b.matchTitle}</td>
                        <td className="px-3 py-2.5 font-medium">{b.runnerName}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              b.side === 'BACK'
                                ? 'bg-[#a8d4f0] text-slate-900'
                                : 'bg-[#f4c7d0] text-slate-900'
                            }`}
                          >
                            {b.side}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{b.odds.toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{b.stake.toLocaleString()}</td>
                        <td className="px-3 py-2.5 font-semibold">
                          {b.status === 'MATCHED' && b.cashoutLocked ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                              CASHOUT LOCKED ({Number(b.cashoutPnl ?? 0) >= 0 ? `+${Number(b.cashoutPnl ?? 0)}` : Number(b.cashoutPnl ?? 0)}
                              {typeof b.cashoutHeldExposure === 'number' ? ` · Exp ${b.cashoutHeldExposure}` : ''})
                            </span>
                          ) : (
                            b.status
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <span className={`font-mono font-bold ${b.pnl >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {b.status === 'MATCHED' || b.status === 'OPEN' ? '-' : b.pnl >= 0 ? `+${b.pnl.toLocaleString()}` : b.pnl.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 7. SETTLEMENT REPORT */}
        {activeView === 'settlement_report' && isViewAllowedForSdmMulti('settlement_report') && (() => {
          const isAutoRecord = (s: SettlementRecord) =>
            s.transactionType === 'AUTO' ||
            s.method === 'AUTO' ||
            String(s.settledBy || '').toUpperCase().includes('AUTO') ||
            String(s.remark || '').toLowerCase().includes('auto settlement') ||
            String(s.remark || '').toLowerCase().includes('auto-generated') ||
            String(s.remark || '').toLowerCase().includes('auto monday');

          const getDeterministicSerial = (s: SettlementRecord, isAuto: boolean) => {
            if (s.serialNumber) return s.serialNumber;
            const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
            const seed = `${s.id}|${s.username}|${s.createdAt}`;
            let h1 = 2166136261;
            let h2 = 3735928559;
            for (let i = 0; i < seed.length; i += 1) {
              const ch = seed.charCodeAt(i);
              h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
              h2 = Math.imul(h2 ^ (ch + i), 2246822507) >>> 0;
            }
            let out = '';
            for (let i = 0; i < 14; i += 1) {
              h1 = Math.imul(h1 ^ (h1 >>> 13), 1274126177) >>> 0;
              h2 = Math.imul(h2 ^ (h2 >>> 11), 2654435761) >>> 0;
              out += chars[(((h1 ^ h2) >>> 0) + i) % chars.length];
            }
            return `${isAuto ? 'auto' : 'txn'}/${out}`;
          };

          const toLocalDateKey = (iso: string) => {
            const d = new Date(iso);
            if (Number.isNaN(d.getTime())) return '';
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}`;
          };

          const filteredSettlements = settlements.filter((s) => {
            const dKey = toLocalDateKey(s.createdAt);
            if (settlementDateFrom && dKey && dKey < settlementDateFrom) return false;
            if (settlementDateTo && dKey && dKey > settlementDateTo) return false;
            return true;
          });

          const hasDateFilter = Boolean(settlementDateFrom || settlementDateTo);

          return (
            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900">Settlement Report</h2>
                  <p className="text-xs text-slate-500">
                    Select a date range to view settlement transactions. Each user receives a unique auto-generated transaction serial number.
                  </p>
                </div>
                {!isAdminRoot && (
                  <div className="flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-700">Pending Settlement Balance:</span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold ${
                        (liveCaller?.settlementBalance ?? account.settlementBalance) >= 0
                          ? 'bg-emerald-100 text-[#008000]'
                          : 'bg-rose-100 text-[#cc0000]'
                      }`}
                    >
                      {(liveCaller?.settlementBalance ?? account.settlementBalance) > 0 ? '+' : ''}
                      {(liveCaller?.settlementBalance ?? account.settlementBalance).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>

              {/* Date Range Selector Only */}
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-end gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
                  <input
                    type="date"
                    value={settlementDateFrom}
                    onChange={(e) => setSettlementDateFrom(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
                  <input
                    type="date"
                    value={settlementDateTo}
                    onChange={(e) => setSettlementDateTo(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                  />
                </div>
                {hasDateFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettlementDateFrom('');
                      setSettlementDateTo('');
                    }}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">UT</th>
                      <th className="px-3 py-2.5">Username</th>
                      <th className="px-3 py-2.5">Type / Transaction</th>
                      <th className="px-3 py-2.5">Method</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Remark</th>
                      <th className="px-3 py-2.5">Settled By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {filteredSettlements.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-500">
                          {hasDateFilter
                            ? 'No settlements found for the selected date.'
                            : 'No settlements recorded yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredSettlements.map((s) => {
                        const isMinus = s.reportSign ? s.reportSign === 'MINUS' : s.direction === 'RECEIVABLE_CLEARED';
                        const isAuto = isAutoRecord(s);
                        const serialLabel = getDeterministicSerial(s, isAuto);
                        return (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                              {new Date(s.createdAt).toLocaleString()}
                            </td>
                            <td className="px-3 py-2.5 font-bold">{s.role}</td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">{s.username}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded font-mono font-semibold text-[11px] border ${
                                  isAuto
                                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                    : 'bg-slate-100 text-slate-800 border-slate-200'
                                }`}
                              >
                                {serialLabel}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  isAuto ? 'text-indigo-700' : 'text-slate-700'
                                }`}
                              >
                                {isAuto ? 'auto /monday settling' : s.method}
                              </span>
                            </td>
                            <td
                              className={`px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap ${
                                isMinus ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {isMinus ? `-${s.amount.toLocaleString()}` : `+${s.amount.toLocaleString()}`}
                            </td>
                            <td className="px-3 py-2.5">{s.remark}</td>
                            <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                              {s.settledBy}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })()}

        {/* 8. STATEMENTS */}
        {(activeView === 'my_statement' ||
          activeView === 'admin_statement' ||
          activeView === 'user_statement') &&
          isViewAllowedForSdmMulti('my_statement') && (
          <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900">
              {activeView === 'my_statement' && 'My Account Statement'}
              {activeView === 'admin_statement' && 'Admin & Master Account Statement'}
              {activeView === 'user_statement' && 'Client / User Account Statement'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Account</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">Credit</th>
                    <th className="px-3 py-2.5 text-right">Debit</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Remark</th>
                    <th className="px-3 py-2.5">Counterparty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {ledger
                    .filter((l) => {
                      if (activeView === 'my_statement') return l.accountId === account.id;
                      const acc = accounts.find((a) => a.id === l.accountId);
                      if (activeView === 'user_statement') return acc?.role === 'CLIENT';
                      if (activeView === 'admin_statement') return acc?.role !== 'CLIENT';
                      return true;
                    })
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 text-slate-500">
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">{l.username}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {l.type === 'SETTLEMENT' &&
                          (l.remark.toUpperCase().includes('AUTO (AUTO-GENERATED') ||
                            l.remark.toLowerCase().includes('auto settlement') ||
                            String(l.counterparty || '').toUpperCase().includes('AUTO')) ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[10px]">
                                AUTO
                              </span>
                              <span className="font-semibold text-slate-800">SETTLEMENT</span>
                            </span>
                          ) : (
                            l.type
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                          {l.credit > 0 ? `+${l.credit.toLocaleString()}` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-rose-600">
                          {l.debit > 0 ? `-${l.debit.toLocaleString()}` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">
                          {l.balanceAfter.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5">{l.remark}</td>
                        <td className="px-3 py-2.5 text-slate-500">{l.counterparty}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 9. USER HISTORY */}
        {activeView === 'user_history' && isViewAllowedForSdmMulti('user_history') && (
          <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900">User & Branch Audit History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">Username</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Detail</th>
                    <th className="px-3 py-2.5">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {history.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 text-slate-500">{new Date(h.createdAt).toLocaleString()}</td>
                      <td className="px-3 py-2.5 font-semibold">{h.username}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">{h.action}</td>
                      <td className="px-3 py-2.5">{h.detail}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-500">{h.ip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 10. P/L STATEMENT & AFFILIATE DAILY REPORT */}
        {(activeView === 'pl_statement' || activeView === 'affiliate_report') &&
          isViewAllowedForSdmMulti('pl_statement') && (
          <div className="space-y-6">
            {activeView === 'pl_statement' && <BranchPLChart trends={plTrends30d} />}
            <section className="rounded-lg bg-white border border-slate-200 p-5 space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900">
                {activeView === 'pl_statement'
                  ? 'Upline & Branch Profit/Loss Statement'
                  : 'Affiliate & Branch Daily Commission Report'}
              </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Branch Name</th>
                    <th className="px-3 py-2.5">Username</th>
                    <th className="px-3 py-2.5 text-right">Available Bal</th>
                    <th className="px-3 py-2.5 text-right">Client Downline (IDs)</th>
                    <th className="px-3 py-2.5 text-right">Total Downlevel</th>
                    <th className="px-3 py-2.5 text-right">Up-Line P/L</th>
                    <th className="px-3 py-2.5 text-right">My P/L</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {downlineAccounts
                    .filter((a) => a.role !== 'CLIENT')
                    .map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-bold">{a.role}</td>
                        <td className="px-3 py-2.5">{a.branchName}</td>
                        <td className="px-3 py-2.5 font-semibold">{a.username}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{a.chips.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-sky-700">
                          {(a.clientDownlineChips ?? 0).toLocaleString()} ({a.clientCount ?? 0})
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {(a.downlevelBalance ?? 0).toLocaleString()}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            a.uplinkPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {a.uplinkPL.toLocaleString()}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            a.myPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {a.myPL.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectParentId(a.id);
                              setRoleFilter('ALL');
                              setActiveView('user_management');
                            }}
                            className="px-2.5 py-1 rounded bg-slate-900 text-[#f5cc2e] font-bold text-[11px]"
                          >
                            Clients
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
          {activeView === 'pl_statement' && (
            <UplineDownlineTree
              accounts={accounts}
              currentAccountId={account.id}
              onInspectNode={(nodeAcc) => {
                if (nodeAcc.role === 'CLIENT') {
                  setInspectParentId(nodeAcc.parentId || null);
                  setUserSearch(nodeAcc.username);
                } else {
                  setInspectParentId(nodeAcc.id);
                  setUserSearch('');
                }
                setRoleFilter('ALL');
                setActiveView('user_management');
              }}
            />
          )}
          </div>
        )}

        {/* 11. MARKET ANALYSIS (Read-Only for SDM & Master — Betting Disabled) */}
        {activeView === 'market_analysis' && isViewAllowedForSdmMulti('market_analysis') && (() => {
          const filteredMaMatches =
            maSportFilter === 'all'
              ? matches
              : matches.filter((m) => m.sport === maSportFilter);
          const detailMatch = maSelectedMatchId
            ? matches.find((m) => m.id === maSelectedMatchId) || null
            : null;

          const togglePanel = (key: string, mode: 'USER_BOOK' | 'BOOK' | 'BETS') => {
            setMaExpandedPanel((prev) => ({
              ...prev,
              [key]: prev[key] === mode ? null : mode,
            }));
          };

          const computeRunnerExposure = (targetBets: BetRecord[], runnerName: string) => {
            const norm = runnerName.replace(/\s+/g, ' ').trim().toLowerCase();
            const matched = targetBets.filter(
              (b) => b.status === 'MATCHED' && b.runnerName.replace(/\s+/g, ' ').trim().toLowerCase() === norm
            );
            return matched.reduce((sum, b) => sum + (b.liability || 0), 0);
          };

          if (detailMatch) {
            const matchBets = bets.filter((b) => b.matchId === detailMatch.id);
            const openBets = matchBets.filter((b) => b.status === 'MATCHED');
            const moBets = matchBets.filter((b) => b.marketType === 'MO');
            const bmBets = matchBets.filter((b) => b.marketType === 'BM');
            const fancyBets = matchBets.filter((b) => b.marketType === 'FANCY');

            const renderMarketSection = (
              sectionKey: string,
              title: string,
              marketBets: BetRecord[],
              rows: Array<{
                name: string;
                backPrice?: number;
                backSize?: string;
                layPrice?: number;
                laySize?: string;
                exposure: number;
                isFancy?: boolean;
                locked?: boolean;
              }>
            ) => {
              const expanded = maExpandedPanel[sectionKey] || null;
              const openMarketBets = marketBets.filter((b) => b.status === 'MATCHED');
              return (
                <div className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
                  <div className="bg-[#0b0b0b] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm uppercase tracking-wide">
                      {title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(['USER_BOOK', 'BOOK', 'BETS'] as const).map((mode) =>
                        mode === 'BOOK' ? (
                          <button
                            key={mode}
                            type="button"
                            disabled
                            aria-disabled="true"
                            title="Book option is locked"
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#f59e0b]/55 text-slate-900/70 cursor-not-allowed inline-flex items-center gap-1 select-none"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Book</span>
                          </button>
                        ) : (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => togglePanel(sectionKey, mode)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                              expanded === mode
                                ? 'bg-amber-300 text-slate-950'
                                : 'bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950'
                            }`}
                          >
                            {mode === 'USER_BOOK' ? 'User Book' : `Bets (${marketBets.length})`}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="divide-y divide-slate-200">
                    <div className="grid grid-cols-12 px-4 py-1.5 text-[11px] font-bold uppercase text-slate-500 bg-slate-50">
                      <div className="col-span-6">Market</div>
                      <div className="col-span-3 text-center">Back</div>
                      <div className="col-span-3 text-center">Lay</div>
                    </div>
                    {rows.map((r, idx) => (
                      <div
                        key={`${sectionKey}-${r.name}-${idx}`}
                        className="grid grid-cols-12 items-center px-4 py-2.5 gap-2 text-xs select-none"
                      >
                        <div className="col-span-6 min-w-0">
                          <div className="font-bold text-slate-900 truncate">{r.name}</div>
                          <div
                            className={`text-[11px] font-mono font-bold ${
                              r.exposure > 0 ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {r.exposure.toFixed(2)}
                          </div>
                        </div>
                        <div className="col-span-3">
                          <div
                            className="w-full py-2 rounded bg-[#cfe6fb] text-slate-900 text-center font-mono tabular-nums cursor-default"
                            title="Read-only market view — betting disabled"
                          >
                            {r.locked || !r.backPrice || r.backPrice <= 0 ? (
                              <Lock className="w-3.5 h-3.5 mx-auto text-slate-500" />
                            ) : (
                              <>
                                <div className="text-xs font-extrabold">{r.backPrice}</div>
                                <div className="text-[9px] text-slate-600">{r.backSize || '0'}</div>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="col-span-3">
                          <div
                            className="w-full py-2 rounded bg-[#f9d5dd] text-slate-900 text-center font-mono tabular-nums cursor-default"
                            title="Read-only market view — betting disabled"
                          >
                            {r.locked || !r.layPrice || r.layPrice <= 0 ? (
                              <Lock className="w-3.5 h-3.5 mx-auto text-slate-500" />
                            ) : (
                              <>
                                <div className="text-xs font-extrabold">{r.layPrice}</div>
                                <div className="text-[9px] text-slate-600">{r.laySize || '0'}</div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {expanded === 'USER_BOOK' && (
                    <div className="border-t border-slate-200 bg-slate-50 p-3 text-xs space-y-2 overflow-x-auto">
                      <div className="font-bold text-slate-700">User Book · User Bets Breakdown</div>
                      {openMarketBets.length === 0 ? (
                        <div className="text-slate-500">No open user bets on this market.</div>
                      ) : (
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                              <th className="py-1.5 pr-2">User</th>
                              <th className="py-1.5 pr-2">Runner</th>
                              <th className="py-1.5 pr-2">Side</th>
                              <th className="py-1.5 pr-2 text-right">Odds</th>
                              <th className="py-1.5 pr-2 text-right">Amount</th>
                              <th className="py-1.5 text-right">Exposure</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70">
                            {openMarketBets.map((b) => (
                              <tr key={b.id}>
                                <td className="py-1.5 pr-2 font-bold text-slate-900">{b.username}</td>
                                <td className="py-1.5 pr-2 text-slate-700">{b.runnerName}</td>
                                <td className={`py-1.5 pr-2 font-bold ${b.side === 'BACK' ? 'text-sky-700' : 'text-rose-700'}`}>{b.side}</td>
                                <td className="py-1.5 pr-2 text-right font-mono">{b.odds}</td>
                                <td className="py-1.5 pr-2 text-right font-mono font-bold text-slate-900">{b.stake}</td>
                                <td className="py-1.5 text-right font-mono font-bold text-rose-700">{(b.liability || 0).toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                  {expanded === 'BETS' && (
                    <div className="border-t border-slate-200 bg-slate-50 p-3 text-xs overflow-x-auto">
                      {marketBets.length === 0 ? (
                        <div className="text-slate-500">No bets placed on this market.</div>
                      ) : (
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="text-[10px] uppercase text-slate-500 border-b border-slate-200">
                              <th className="py-1.5 pr-2">User</th>
                              <th className="py-1.5 pr-2">Runner</th>
                              <th className="py-1.5 pr-2">Side</th>
                              <th className="py-1.5 pr-2 text-right">Odds</th>
                              <th className="py-1.5 pr-2 text-right">Stake</th>
                              <th className="py-1.5 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/60">
                            {marketBets.slice(0, 40).map((b) => (
                              <tr key={b.id}>
                                <td className="py-1.5 pr-2 font-bold text-slate-800">{b.username}</td>
                                <td className="py-1.5 pr-2 text-slate-700">{b.runnerName}</td>
                                <td className={`py-1.5 pr-2 font-bold ${b.side === 'BACK' ? 'text-sky-700' : 'text-rose-700'}`}>{b.side}</td>
                                <td className="py-1.5 pr-2 text-right font-mono">{b.odds}</td>
                                <td className="py-1.5 pr-2 text-right font-mono">{b.stake}</td>
                                <td className="py-1.5 text-right text-[10px] font-bold">{b.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#0b0b0b] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setMaSelectedMatchId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f5cc2e] hover:underline"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Market Analysis
                    </button>
                    <h2 className="font-display font-bold text-xl text-white">
                      {account?.username} - {detailMatch.title}
                    </h2>
                    <div className="text-xs text-neutral-300 font-medium">
                      {detailMatch.league} · {detailMatch.startTime}
                    </div>
                  </div>
                </div>

                <div className="inline-flex rounded-full bg-slate-200 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setMaDetailTab('BOOK')}
                    className={`px-5 py-1.5 rounded-full transition-colors ${
                      maDetailTab === 'BOOK' ? 'bg-[#3b2f1e] text-white' : 'text-slate-700'
                    }`}
                  >
                    BOOK
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaDetailTab('BETS')}
                    className={`px-5 py-1.5 rounded-full transition-colors ${
                      maDetailTab === 'BETS' ? 'bg-[#173068] text-white' : 'text-slate-700'
                    }`}
                  >
                    BETS ({matchBets.length})
                  </button>
                </div>

                {maDetailTab === 'BOOK' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-8 space-y-4">
                      {renderMarketSection(
                        `${detailMatch.id}-mo`,
                        'MATCH ODDS',
                        moBets,
                        detailMatch.runners.map((r) => ({
                          name: r.name,
                          backPrice: r.backPrice,
                          backSize: r.backSize,
                          layPrice: r.layPrice,
                          laySize: r.laySize,
                          exposure: computeRunnerExposure(moBets, r.name),
                          locked: detailMatch.betLocked || (r.backPrice <= 1 && r.layPrice <= 1),
                        }))
                      )}

                      {(detailMatch.hasBM || (detailMatch.bmRunners && detailMatch.bmRunners.length > 0)) &&
                        renderMarketSection(
                          `${detailMatch.id}-bm`,
                          'BOOKMAKER',
                          bmBets,
                          (detailMatch.bmRunners && detailMatch.bmRunners.length > 0
                            ? detailMatch.bmRunners
                            : detailMatch.runners
                          ).map((r) => ({
                            name: r.name,
                            backPrice: r.backPrice,
                            backSize: r.backSize,
                            layPrice: r.layPrice,
                            laySize: r.laySize,
                            exposure: computeRunnerExposure(bmBets, r.name),
                            locked: detailMatch.betLocked || (r.backPrice <= 1 && r.layPrice <= 1),
                          }))
                        )}

                      {detailMatch.miniBmRunners && detailMatch.miniBmRunners.length > 0 &&
                        renderMarketSection(
                          `${detailMatch.id}-minibm`,
                          (detailMatch.miniBmTitle || 'MINI BOOKMAKER').toUpperCase(),
                          bmBets,
                          detailMatch.miniBmRunners.map((r) => ({
                            name: r.name,
                            backPrice: r.backPrice,
                            backSize: r.backSize,
                            layPrice: r.layPrice,
                            laySize: r.laySize,
                            exposure: computeRunnerExposure(bmBets, r.name),
                            locked: detailMatch.betLocked || (r.backPrice <= 1 && r.layPrice <= 1),
                          }))
                        )}

                      {detailMatch.fancyLines && detailMatch.fancyLines.length > 0 &&
                        renderMarketSection(
                          `${detailMatch.id}-fancy`,
                          'FANCY / SESSION',
                          fancyBets,
                          detailMatch.fancyLines.map((fl) => ({
                            name: fl.title,
                            backPrice: fl.yesRun,
                            backSize: String(fl.yesPrice),
                            layPrice: fl.noRun,
                            laySize: String(fl.noPrice),
                            exposure: fancyBets
                              .filter((b) => b.status === 'MATCHED' && b.runnerName.includes(fl.title))
                              .reduce((s, b) => s + (b.liability || 0), 0),
                            isFancy: true,
                            locked: Boolean(fl.locked) || detailMatch.betLocked,
                          }))
                        )}
                    </div>

                    <div className="lg:col-span-4 space-y-3">
                      <div className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-sm">
                        <button
                          type="button"
                          onClick={() => setMaStreamOpen((v) => !v)}
                          className="w-full bg-[#0b0b0b] text-white px-4 py-2.5 flex items-center justify-between text-sm font-bold"
                        >
                          <span>Live Stream</span>
                          <ChevronDown className={`w-4 h-4 transition-transform ${maStreamOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {maStreamOpen && (
                          <div className="p-4 text-xs text-slate-600 bg-slate-50">
                            Live stream preview is read-only inside Market Analysis. Betting is disabled in SDM and Master panels.
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-sm">
                        <div className="bg-[#0b0b0b] text-white px-4 py-2.5 text-sm font-bold">
                          Open Bets ({openBets.length})
                        </div>
                        <div className="p-3 bg-slate-100 min-h-[140px] max-h-[360px] overflow-y-auto space-y-2 text-xs">
                          {openBets.length === 0 ? (
                            <div className="text-center text-slate-500 py-8">No open bets on this match.</div>
                          ) : (
                            openBets.map((b) => (
                              <div key={b.id} className="p-2.5 rounded bg-white border border-slate-200 space-y-0.5">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-slate-900">{b.username}</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${b.side === 'BACK' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'}`}>
                                    {b.side} · {b.marketType}
                                  </span>
                                </div>
                                <div className="text-slate-700 font-semibold truncate">{b.runnerName}</div>
                                <div className="flex items-center justify-between font-mono text-[11px] text-slate-600">
                                  <span>Odds: {b.odds} · Stake: {b.stake}</span>
                                  <span className="text-rose-700 font-bold">Exp: {b.liability}</span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#0b0b0b] text-white text-[11px] uppercase">
                            <th className="px-3 py-2.5">User</th>
                            <th className="px-3 py-2.5">Market</th>
                            <th className="px-3 py-2.5">Runner</th>
                            <th className="px-3 py-2.5">Side</th>
                            <th className="px-3 py-2.5 text-right">Odds</th>
                            <th className="px-3 py-2.5 text-right">Stake</th>
                            <th className="px-3 py-2.5 text-right">Exposure</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {matchBets.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                                No bets found for this match.
                              </td>
                            </tr>
                          ) : (
                            matchBets.map((b) => (
                              <tr key={b.id} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-bold text-slate-900">{b.username}</td>
                                <td className="px-3 py-2 font-semibold text-slate-600">{b.marketType}</td>
                                <td className="px-3 py-2 text-slate-800">{b.runnerName}</td>
                                <td className={`px-3 py-2 font-bold ${b.side === 'BACK' ? 'text-sky-700' : 'text-rose-700'}`}>{b.side}</td>
                                <td className="px-3 py-2 text-right font-mono">{b.odds}</td>
                                <td className="px-3 py-2 text-right font-mono">{b.stake}</td>
                                <td className="px-3 py-2 text-right font-mono text-rose-700 font-bold">{b.liability}</td>
                                <td className="px-3 py-2 text-right font-bold">{b.status}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          }

          return (
            <section className="space-y-4">
              {/* Sport Filter Strip (Manage locked — analysis only) */}
              <div className="rounded-xl bg-[#0b0b0b] p-3 space-y-2.5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="text-white font-display font-bold text-sm uppercase tracking-wide flex items-center gap-2">
                    <span>Market Analysis</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMaSportFilter('all')}
                    className={`px-3 py-1 rounded text-xs font-bold ${
                      maSportFilter === 'all'
                        ? 'bg-[#f5cc2e] text-slate-950'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    All Sports ({matches.length})
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {DASHBOARD_SPORTS.map((item) => {
                    const isActive = maSportFilter === item.sport;
                    const cnt = matches.filter((m) => m.sport === item.sport).length;
                    return (
                      <button
                        key={item.sport}
                        type="button"
                        onClick={() => setMaSportFilter(isActive ? 'all' : item.sport)}
                        className={`relative shrink-0 w-44 h-24 rounded-lg overflow-hidden border-2 transition-all ${
                          isActive ? 'border-[#f5cc2e]' : 'border-transparent hover:border-white/40'
                        }`}
                      >
                        <SportArtwork sport={item.sport} title={item.title} className="w-full h-full" />
                        <div className="absolute inset-0 bg-black/35 flex flex-col justify-between p-2 text-left">
                          <span className="self-end px-1.5 py-0.5 rounded bg-black/65 text-[#f5cc2e] text-[10px] font-mono font-bold">
                            {cnt}
                          </span>
                          <span className="font-display font-bold text-sm text-white drop-shadow">
                            {item.title}
                          </span>
                        </div>
                        {isActive && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                            <span className="w-9 h-9 rounded-full bg-[#3b2f1e]/90 border-2 border-white flex items-center justify-center text-white">
                              <CheckCircle2 className="w-5 h-5" />
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredMaMatches.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
                  <div className="font-display font-bold text-base text-slate-800">
                    No live markets found for this sport
                  </div>
                  <p className="text-xs text-slate-500">
                    Select another sport above or wait for the live feed to sync matches.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredMaMatches.map((m) => {
                    const matchBets = bets.filter((b) => b.matchId === m.id);
                    const openBets = matchBets.filter((b) => b.status === 'MATCHED' || b.status === 'OPEN');
                    const totalExposure = openBets.reduce((s, b) => s + (b.liability || 0), 0);
                    const selectedWinner = matchWinnerMap[m.id] || m.runners[0]?.name || '__VOID__';
                    const moOpen = openBets.filter((b) => b.marketType === 'MO');
                    const bmOpen = openBets.filter((b) => b.marketType === 'BM');
                    const fancyOpen = openBets.filter((b) => b.marketType === 'FANCY');
                    const normRunner = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
                    const knownMoNames = new Set(m.runners.map((r) => normRunner(r.name)));
                    const extraMoNames: string[] = [];
                    const seenExtra = new Set<string>();
                    for (const b of moOpen) {
                      const clean = b.runnerName.replace(/\s+/g, ' ').trim();
                      const key = normRunner(clean);
                      if (!knownMoNames.has(key) && !seenExtra.has(key)) {
                        seenExtra.add(key);
                        extraMoNames.push(clean);
                      }
                    }
                    const moRows: string[] = [];
                    const seenMoRows = new Set<string>();
                    for (const rawName of [...m.runners.map((r) => r.name.replace(/\s+/g, ' ').trim()), ...extraMoNames]) {
                      const key = normRunner(rawName);
                      if (!seenMoRows.has(key)) {
                        seenMoRows.add(key);
                        moRows.push(rawName);
                      }
                    }
                    const bmRunnerGroups = Array.from(new Set(bmOpen.map((b) => b.runnerName)));
                    const fancyRunnerGroups = Array.from(new Set(fancyOpen.map((b) => b.runnerName)));
                    return (
                      <div key={m.id} className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-sm">
                        <div className="bg-[#0b0b0b] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="font-display font-bold text-sm sm:text-base">
                            {m.title} <span className="text-neutral-300 font-normal">- {m.startTime}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMaSelectedMatchId(m.id);
                              setMaDetailTab('BOOK');
                            }}
                            className="text-xs font-bold text-[#f5cc2e] hover:underline whitespace-nowrap"
                          >
                            View Details &gt;
                          </button>
                        </div>

                        <div className="p-3 overflow-x-auto space-y-2.5">
                          <div className="rounded border border-slate-200 overflow-hidden">
                            <div className="bg-[#0b0b0b] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase text-white tracking-wide">
                                MATCH ODDS
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUserBookModalMarket({
                                      match: m,
                                      title: 'Match Odds',
                                      bets: moOpen,
                                      runners: moRows,
                                    });
                                    setUserBookSearch('');
                                  }}
                                  className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950 shadow-sm transition-colors"
                                >
                                  User Book
                                </button>
                                <button
                                  type="button"
                                  disabled
                                  className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b]/50 text-slate-950/60 cursor-not-allowed select-none"
                                >
                                  Book
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBetsModalMarket({
                                      match: m,
                                      title: 'Match Odds',
                                      bets: moOpen,
                                    });
                                  }}
                                  className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950 shadow-sm transition-colors"
                                >
                                  Bets ({moOpen.length})
                                </button>
                              </div>
                            </div>
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-[11px] text-slate-500 border-b border-slate-200 bg-slate-50">
                                  <th className="px-3 py-1.5 font-semibold">Runner</th>
                                  <th className="px-3 py-1.5 font-semibold text-right">Exposure</th>
                                  <th className="px-3 py-1.5 font-semibold text-right">Total Bets</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {moRows.map((runnerName) => {
                                  const rKey = normRunner(runnerName);
                                  const rBets = moOpen.filter((b) => normRunner(b.runnerName) === rKey);
                                  const rExp = rBets.reduce((s, b) => s + (b.liability || 0), 0);
                                  return (
                                    <tr key={runnerName}>
                                      <td className="px-3 py-1.5 font-bold text-slate-900">{runnerName}</td>
                                      <td className="px-3 py-1.5 text-right font-mono text-slate-700">{rExp.toFixed(2)}</td>
                                      <td className="px-3 py-1.5 text-right font-mono font-bold text-slate-900">{rBets.length}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {bmRunnerGroups.length > 0 && (
                            <div className="rounded border border-slate-200 overflow-hidden">
                              <div className="bg-[#0b0b0b] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase text-white tracking-wide">
                                  BOOKMAKER
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUserBookModalMarket({
                                        match: m,
                                        title: 'Bookmaker',
                                        bets: bmOpen,
                                        runners: bmRunnerGroups,
                                      });
                                      setUserBookSearch('');
                                    }}
                                    className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950 shadow-sm transition-colors"
                                  >
                                    User Book
                                  </button>
                                  <button
                                    type="button"
                                    disabled
                                    className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b]/50 text-slate-950/60 cursor-not-allowed select-none"
                                  >
                                    Book
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBetsModalMarket({
                                        match: m,
                                        title: 'Bookmaker',
                                        bets: bmOpen,
                                      });
                                    }}
                                    className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950 shadow-sm transition-colors"
                                  >
                                    Bets ({bmOpen.length})
                                  </button>
                                </div>
                              </div>
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="text-[11px] text-slate-500 border-b border-slate-200 bg-slate-50">
                                    <th className="px-3 py-1.5 font-semibold">Runner</th>
                                    <th className="px-3 py-1.5 font-semibold text-right">Exposure</th>
                                    <th className="px-3 py-1.5 font-semibold text-right">Total Bets</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {bmRunnerGroups.map((runnerName) => {
                                    const rBets = bmOpen.filter((b) => b.runnerName === runnerName);
                                    const rExp = rBets.reduce((s, b) => s + (b.liability || 0), 0);
                                    return (
                                      <tr key={runnerName}>
                                        <td className="px-3 py-1.5 font-bold text-slate-900">{runnerName}</td>
                                        <td className="px-3 py-1.5 text-right font-mono text-rose-700">{rExp.toFixed(2)}</td>
                                        <td className="px-3 py-1.5 text-right font-mono font-bold text-slate-900">{rBets.length}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {fancyRunnerGroups.length > 0 && (
                            <div className="rounded border border-slate-200 overflow-hidden">
                              <div className="bg-[#0b0b0b] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase text-white tracking-wide">
                                  FANCY / SESSION
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBetsModalMarket({
                                        match: m,
                                        title: 'Fancy / Session',
                                        bets: fancyOpen,
                                      });
                                    }}
                                    className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-[#f59e0b] hover:bg-[#fbbf24] text-slate-950 shadow-sm transition-colors"
                                  >
                                    Bets ({fancyOpen.length})
                                  </button>
                                </div>
                              </div>
                              <table className="w-full text-left text-xs">
                                <tbody className="divide-y divide-slate-100">
                                  {fancyRunnerGroups.map((runnerName) => {
                                    const rBets = fancyOpen.filter((b) => b.runnerName === runnerName);
                                    const rExp = rBets.reduce((s, b) => s + (b.liability || 0), 0);
                                    return (
                                      <tr key={runnerName}>
                                        <td className="px-3 py-1.5 font-bold text-slate-900">{runnerName}</td>
                                        <td className="px-3 py-1.5 text-right font-mono text-rose-700">{rExp.toFixed(2)}</td>
                                        <td className="px-3 py-1.5 text-right font-mono font-bold text-slate-900">{rBets.length}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-slate-600">
                              Open Bets: <strong>{openBets.length}</strong> / Total: {matchBets.length}
                            </span>
                            <span className="text-rose-700 font-mono font-bold">
                              Exposure: {totalExposure.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              title="Locked in Market Analysis"
                              className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-600/55 text-white/90 cursor-not-allowed inline-flex items-center gap-1 select-none"
                            >
                              <Lock className="w-3 h-3" />
                              <span>{m.betLocked ? 'Locked' : 'Active (Lock)'}</span>
                            </button>
                            {isAdminRoot && openBets.length === 0 && (
                              <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                title="Locked in Market Analysis"
                                className="p-1 rounded bg-rose-100/60 text-rose-500/70 cursor-not-allowed select-none"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isAdminRoot && (
                              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded border border-emerald-200 inline-flex items-center gap-1.5 select-none">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span>Auto-Settled via Callback (No Admin Approval)</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()}
      </main>
        </>
      )}

      {/* MANAGE SPORT & CUSTOM GAME API MODAL */}
      {managingSport && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-[#0b0b0b] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-[#f5cc2e] uppercase">
                  Manage {managingSport}
                </h3>
                <p className="text-xs text-neutral-300">
                  {isAdminRoot
                    ? `Connect your custom API for ${managingSport} or publish live matches.`
                    : `Publish or lock ${managingSport} markets.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingSport(null)}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              {isAdminRoot && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Client Site Visibility
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={apiForm.enabled}
                        onChange={(e) => setApiForm({ ...apiForm, enabled: e.target.checked })}
                        className="rounded border-slate-300"
                      />
                      Enabled on Client Exchange
                    </label>
                  </div>

                  <p className="text-xs text-slate-600">
                    Live matches aur odds server se automatically connect hote hain — yahan koi API key ya URL dalne ki zaroorat nahi hai.
                  </p>

                  {apiTestResult && (
                    <div
                      className={`p-3 rounded text-xs font-semibold ${
                        apiTestResult.ok
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border border-rose-200 text-rose-900'
                      }`}
                    >
                      {apiTestResult.text}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={apiSaving}
                      onClick={handleSaveGameApi}
                      className="px-4 py-2 rounded bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                    >
                      {apiSaving ? 'Saving...' : 'Save Visibility Setting'}
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleAddMatch} className="p-4 rounded-lg border border-slate-200 space-y-3">
                <div className="text-sm font-bold text-slate-900">Publish Manual Match / Market</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newMatchTitle}
                    onChange={(e) => setNewMatchTitle(e.target.value)}
                    placeholder="Match Title (e.g. India V Australia)"
                    className="px-3 py-2 rounded border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={newMatchLeague}
                    onChange={(e) => setNewMatchLeague(e.target.value)}
                    placeholder="League / Series"
                    className="px-3 py-2 rounded border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={newMatchRunnerA}
                    onChange={(e) => setNewMatchRunnerA(e.target.value)}
                    placeholder="Runner 1 (e.g. India)"
                    className="px-3 py-2 rounded border border-slate-300 text-xs"
                  />
                  <input
                    type="text"
                    value={newMatchRunnerB}
                    onChange={(e) => setNewMatchRunnerB(e.target.value)}
                    placeholder="Runner 2 (e.g. Australia)"
                    className="px-3 py-2 rounded border border-slate-300 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  Add Match to Client Exchange
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* CREATE ACCOUNT MODAL (SDM, Master -> Manual Client or Dashboard Desk, Dashboard -> Multi-Login) */}
      {createAccountOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden my-8">
            <div className="bg-[#0b0b0b] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#f5cc2e]" />
                <h3 className="font-display font-bold text-base">
                  {createSdmMultiMode
                    ? `Add Main Admin Multi-Login inside ${account.username}`
                    : createMultiParentId || isDashboardDesk
                    ? `Add Multi-Login Staff inside ${
                        accounts.find((a) => a.id === (createMultiParentId || account.id))?.username || account.username
                      }`
                    : isAdminRoot
                    ? isPrimarySdm
                      ? 'Create SDM / Master / Dashboard / Client'
                      : 'Create Master / Dashboard / Client'
                    : newAccForm.role === 'DASHBOARD'
                    ? `Create Dashboard Desk · ${account.branchName}`
                    : `Create Client (Manual) · ${account.branchName}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateAccountOpen(false);
                  setCreateMultiParentId('');
                  setCreateSdmMultiMode(false);
                }}
                className="p-1 rounded bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-5 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Role</label>
                  {(createMultiParentId && !createSdmMultiMode) || isDashboardDesk ? (
                    <div className="px-3 py-2 rounded border border-purple-200 bg-purple-50 text-purple-900 font-bold">
                      Dashboard Multi-Login Staff
                    </div>
                  ) : isAdminRoot ? (
                    <select
                      value={createSdmMultiMode ? 'SDM_MULTI' : newAccForm.role}
                      onChange={(e) => {
                        const rawVal = e.target.value;
                        if (rawVal === 'SDM_MULTI') {
                          setCreateSdmMultiMode(true);
                          setCreateMultiParentId(account.id);
                          setNewAccForm({
                            ...newAccForm,
                            role: 'SDM',
                            parentId: account.id,
                            branchName: account.branchName,
                            branchCode: account.branchCode,
                            bucketStatus: 'CLOSED',
                            chips: 0,
                          });
                          return;
                        }
                        setCreateSdmMultiMode(false);
                        setCreateMultiParentId('');
                        const nextRole = rawVal as UserRole;
                        if (nextRole === 'CLIENT' || nextRole === 'DASHBOARD') {
                          const firstMaster =
                            accounts.find(
                              (a) =>
                                a.id === newAccForm.parentId &&
                                a.role !== 'SDM' &&
                                a.role !== 'CLIENT' &&
                                a.role !== 'DASHBOARD'
                            ) ||
                            accounts.find(
                              (a) => a.role !== 'SDM' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD'
                            ) ||
                            accounts.find((a) => a.id === newAccForm.parentId);
                          setNewAccForm({
                            ...newAccForm,
                            role: nextRole,
                            parentId: firstMaster ? firstMaster.id : newAccForm.parentId,
                            branchName: firstMaster?.branchName || newAccForm.branchName,
                            branchCode: firstMaster?.branchCode || newAccForm.branchCode,
                            bucketStatus: 'CLOSED',
                            chips: nextRole === 'DASHBOARD' ? 0 : newAccForm.chips,
                          });
                        } else {
                          setNewAccForm({
                            ...newAccForm,
                            role: nextRole,
                            parentId: nextRole === 'SDM' ? account.id : newAccForm.parentId,
                            bucketStatus: newAccForm.bucketStatus || 'OPEN',
                          });
                        }
                      }}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    >
                      {isPrimarySdm && (
                        <>
                          <option value="SDM_MULTI">Main Admin Multi-Login (SDM Staff)</option>
                          <option value="SDM">Super Duper Master (SDM)</option>
                        </>
                      )}
                      <option value="SM">Super Master (SM)</option>
                      <option value="M">Master (M)</option>
                      <option value="BR">Branch (BR)</option>
                      <option value="DASHBOARD">Dashboard Desk (Pending D/W Only)</option>
                      <option value="CLIENT">Client / Player (Manual)</option>
                    </select>
                  ) : (
                    <select
                      value={newAccForm.role === 'DASHBOARD' ? 'DASHBOARD' : 'CLIENT'}
                      onChange={(e) => {
                        const nextRole = e.target.value as UserRole;
                        setNewAccForm({
                          ...newAccForm,
                          role: nextRole,
                          parentId: account.id,
                          branchName: account.branchName,
                          branchCode: account.branchCode,
                          chips: nextRole === 'DASHBOARD' ? 0 : newAccForm.chips,
                        });
                      }}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white font-semibold"
                    >
                      <option value="CLIENT">Client / Player (Manual ID)</option>
                      <option value="DASHBOARD">Dashboard Desk (Pending D/W Only)</option>
                    </select>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {createSdmMultiMode
                      ? 'Primary Main Admin'
                      : newAccForm.role === 'DASHBOARD'
                      ? 'Connect to Master'
                      : 'Parent Upline / Master'}
                  </label>
                  {createSdmMultiMode || (createMultiParentId && !createSdmMultiMode) || isDashboardDesk ? (
                    <div className="px-3 py-2 rounded border border-slate-200 bg-slate-100 text-slate-800 font-semibold truncate">
                      {accounts.find((a) => a.id === (createMultiParentId || account.id))?.username || account.username}
                    </div>
                  ) : isAdminRoot ? (
                    <select
                      value={newAccForm.parentId}
                      disabled={newAccForm.role === 'SDM'}
                      onChange={(e) => {
                        const nextParentId = e.target.value;
                        const parentAcc = accounts.find((a) => a.id === nextParentId);
                        setNewAccForm({
                          ...newAccForm,
                          parentId: nextParentId,
                          ...((newAccForm.role === 'CLIENT' || newAccForm.role === 'DASHBOARD') && parentAcc
                            ? { branchName: parentAcc.branchName, branchCode: parentAcc.branchCode }
                            : {}),
                        });
                      }}
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white disabled:bg-slate-100"
                    >
                      {accounts
                        .filter((a) => {
                          if (newAccForm.role === 'DASHBOARD' || newAccForm.role === 'CLIENT') {
                            return a.role !== 'SDM' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD';
                          }
                          return a.role !== 'CLIENT' && a.role !== 'DASHBOARD' && !a.isMultiLogin;
                        })
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.username} ({a.role} · {a.branchName})
                          </option>
                        ))}
                    </select>
                  ) : (
                    <div className="px-3 py-2 rounded border border-slate-200 bg-slate-100 text-slate-800 font-semibold truncate">
                      {account.username} ({account.branchName})
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={newAccForm.username}
                    onChange={(e) => setNewAccForm({ ...newAccForm, username: e.target.value })}
                    placeholder={
                      createSdmMultiMode
                        ? 'e.g. admin_staff01'
                        : createMultiParentId || isDashboardDesk
                        ? 'e.g. desk_op01'
                        : newAccForm.role === 'DASHBOARD'
                        ? 'e.g. desk_mumbai'
                        : isAdminRoot
                        ? 'e.g. brpune01'
                        : 'e.g. client001'
                    }
                    className="w-full px-3 py-2 rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Display Name</label>
                  <input
                    type="text"
                    value={newAccForm.displayName}
                    onChange={(e) => setNewAccForm({ ...newAccForm, displayName: e.target.value })}
                    placeholder="Full / Display Name"
                    className="w-full px-3 py-2 rounded border border-slate-300"
                  />
                </div>
              </div>

              {/* Strong Password with eye open/closed toggle + Generate Strong button */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-slate-800">Strong Password*</label>
                  <button
                    type="button"
                    onClick={() => setNewAccForm({ ...newAccForm, password: generateStrongPassword() })}
                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-[#f5cc2e] font-bold text-[11px]"
                  >
                    Generate Strong
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={createShowPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newAccForm.password}
                    onChange={(e) => setNewAccForm({ ...newAccForm, password: e.target.value })}
                    placeholder="Min 8 chars (A-Z, a-z, 0-9, @#$!)"
                    className="w-full px-3 py-2 pr-9 rounded border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setCreateShowPw((v) => !v)}
                    title={createShowPw ? 'Hide password' : 'Show password'}
                    aria-label={createShowPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-950"
                  >
                    {createShowPw ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                {(() => {
                  const chk = getPasswordStrengthChecks(newAccForm.password);
                  return (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                      <span className={`px-1.5 py-0.5 rounded ${chk.min8 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>8+ chars</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.upper ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>A-Z</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.lower ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>a-z</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.digit ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>0-9</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.special ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>@#$!%</span>
                    </div>
                  );
                })()}
              </div>

              {createSdmMultiMode ? (
                <div className="p-3.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-950 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-xs">Main Admin Multi-Login Access Permissions</div>
                      <p className="text-[11px] text-purple-800">
                        Select which actions this Multi-Login operator can perform:
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setCreateSdmMultiPerms([...ALL_SDM_MULTI_PERMISSION_KEYS])}
                        className="px-2 py-1 rounded bg-purple-700 hover:bg-purple-800 text-white font-bold"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateSdmMultiPerms([])}
                        className="px-2 py-1 rounded bg-white hover:bg-purple-100 text-purple-900 border border-purple-300 font-bold"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SDM_MULTI_PERMISSION_OPTIONS.map((opt) => {
                      const checked = createSdmMultiPerms.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded border text-[11px] font-semibold cursor-pointer ${
                            checked
                              ? 'bg-white border-purple-500 text-purple-950 shadow-sm'
                              : 'bg-white/60 border-purple-200 text-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setCreateSdmMultiPerms((prev) =>
                                e.target.checked
                                  ? prev.includes(opt.key)
                                    ? prev
                                    : [...prev, opt.key]
                                  : prev.filter((k) => k !== opt.key)
                              );
                            }}
                            className="accent-purple-700 rounded"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-[10.5px] text-purple-800 leading-snug">
                    Cannot mint chips, create/delete SDM logins, or modify Primary Main Admin security.
                  </p>
                </div>
              ) : newAccForm.role === 'DASHBOARD' || createMultiParentId || isDashboardDesk ? (
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 space-y-1">
                  <div className="font-bold">Dashboard Desk &amp; Multi-Login Permissions</div>
                  <p className="text-[11px] leading-relaxed">
                    This login handles ONLY Pending Client Deposit &amp; Withdraw work using the Owning Master&apos;s chip pool. It cannot create Masters, Clients, or separate standalone Dashboards.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
                      <input
                        type="text"
                        required
                        readOnly={!isAdminRoot || newAccForm.role === 'CLIENT'}
                        value={newAccForm.branchName}
                        onChange={(e) => setNewAccForm({ ...newAccForm, branchName: e.target.value })}
                        placeholder="Pune West"
                        className="w-full px-3 py-2 rounded border border-slate-300 read-only:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Branch Code</label>
                      <input
                        type="text"
                        readOnly={!isAdminRoot || newAccForm.role === 'CLIENT'}
                        value={newAccForm.branchCode}
                        onChange={(e) => setNewAccForm({ ...newAccForm, branchCode: e.target.value })}
                        placeholder="BR-PUN-01"
                        className="w-full px-3 py-2 rounded border border-slate-300 font-mono read-only:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Client New ID Bucket</label>
                      {newAccForm.role === 'CLIENT' || newAccForm.role === 'SDM' || !isAdminRoot ? (
                        <div className="px-3 py-2 rounded border border-slate-200 bg-slate-100 text-slate-600 text-[11px] font-semibold">
                          {newAccForm.role === 'SDM' ? 'Root Super Duper Master' : 'Managed on Parent Master'}
                        </div>
                      ) : (
                        <select
                          value={newAccForm.bucketStatus}
                          onChange={(e) =>
                            setNewAccForm({ ...newAccForm, bucketStatus: e.target.value as BucketStatus })
                          }
                          className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                        >
                          <option value="OPEN">ON · OPEN BUCKET (Accept New IDs)</option>
                          <option value="CLOSED">OFF · CLOSED BUCKET (Block New IDs)</option>
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Initial Chips</label>
                      <input
                        type="number"
                        min={0}
                        value={newAccForm.chips}
                        onChange={(e) => setNewAccForm({ ...newAccForm, chips: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Partnership %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!isAdminRoot || newAccForm.role === 'CLIENT'}
                        value={newAccForm.partnershipPct}
                        onChange={(e) => setNewAccForm({ ...newAccForm, partnershipPct: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded border border-slate-300 font-mono disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Commission %</label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        step={0.5}
                        disabled={!isAdminRoot || newAccForm.role === 'CLIENT'}
                        value={newAccForm.commissionPct}
                        onChange={(e) => setNewAccForm({ ...newAccForm, commissionPct: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded border border-slate-300 font-mono disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Enabled Games
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_SPORTS_META.map((sp) => {
                        const checked = newAccForm.enabledSports.includes(sp.sport);
                        return (
                          <button
                            key={sp.sport}
                            type="button"
                            onClick={() =>
                              setNewAccForm((prev) => ({
                                ...prev,
                                enabledSports: checked
                                  ? prev.enabledSports.filter((s) => s !== sp.sport)
                                  : [...prev.enabledSports, sp.sport],
                              }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                              checked
                                ? 'bg-slate-900 text-[#f5cc2e] border-slate-900'
                                : 'bg-slate-50 text-slate-600 border-slate-300'
                            }`}
                          >
                            {sp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isAdminRoot && ['SM', 'M', 'BR'].includes(newAccForm.role) && !createMultiParentId && (
                    <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 space-y-2.5">
                      <div className="font-bold text-teal-900 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5" />
                        Connect Dashboard Desk (SDM Only)
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'NONE', label: 'Connect Later' },
                            { id: 'CREATE_NEW', label: 'Create & Connect' },
                            { id: 'CONNECT_EXISTING', label: 'Link Existing' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCreateMasterConnectMode(opt.id)}
                            className={`px-2 py-1.5 rounded font-bold text-[11px] border transition-colors ${
                              createMasterConnectMode === opt.id
                                ? 'bg-[#007a6e] text-white border-[#007a6e]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {createMasterConnectMode === 'CREATE_NEW' && (
                        <div className="space-y-2 pt-1">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-semibold text-teal-900 mb-1">Dashboard Username*</label>
                              <input
                                type="text"
                                required
                                value={connectDashUsername}
                                onChange={(e) => setConnectDashUsername(e.target.value)}
                                placeholder="e.g. desk_mumbai"
                                className="w-full px-2.5 py-1.5 rounded border border-teal-300 bg-white"
                              />
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="font-semibold text-teal-900">Strong Password*</label>
                                <button
                                  type="button"
                                  onClick={() => setConnectDashPassword(generateStrongPassword())}
                                  className="text-[10px] font-bold text-[#007a6e] hover:underline"
                                >
                                  Generate
                                </button>
                              </div>
                              <div className="relative">
                                <input
                                  type={createDashShowPw ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  value={connectDashPassword}
                                  onChange={(e) => setConnectDashPassword(e.target.value)}
                                  placeholder="8+ strong password"
                                  className="w-full px-2.5 py-1.5 pr-8 rounded border border-teal-300 bg-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => setCreateDashShowPw((v) => !v)}
                                  title={createDashShowPw ? 'Hide password' : 'Show password'}
                                  aria-label={createDashShowPw ? 'Hide password' : 'Show password'}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
                                >
                                  {createDashShowPw ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      {createMasterConnectMode === 'CONNECT_EXISTING' && (
                        <div>
                          <label className="block font-semibold text-teal-900 mb-1">
                            Select Primary Dashboard to Connect
                          </label>
                          <select
                            required
                            value={connectExistingDashId}
                            onChange={(e) => setConnectExistingDashId(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded border border-teal-300 bg-white"
                          >
                            <option value="">-- Select Primary Dashboard --</option>
                            {accounts
                              .filter((a) => a.role === 'DASHBOARD' && !a.isMultiLogin)
                              .map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.username} ({d.branchName} · current Master: {allKnownAccountsMap.get(d.ownerMasterId || d.parentId || '')?.username || d.branchName})
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {createAccError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700">
                  {createAccError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateAccountOpen(false);
                    setCreateMultiParentId('');
                    setCreateSdmMultiMode(false);
                  }}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#f5cc2e] text-slate-900 font-bold hover:bg-[#eab308]"
                >
                  {createSdmMultiMode
                    ? 'Create Main Admin Multi-Login'
                    : createMultiParentId || isDashboardDesk
                    ? 'Create Multi-Login'
                    : newAccForm.role === 'DASHBOARD'
                    ? 'Create Dashboard Desk'
                    : isAdminRoot
                    ? 'Create Account'
                    : 'Create Manual Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNLIMITED CHIPS MINT MODAL (ADMIN SDM ONLY) */}
      {mintOpen && isAdminRoot && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Add Unlimited Chips (Admin Root)</h3>
              <button type="button" onClick={() => setMintOpen(false)} className="p-1 rounded bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleMintUnlimitedChips} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Account / Branch</label>
                <select
                  value={mintTargetId}
                  onChange={(e) => setMintTargetId(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.username} ({a.role} · {a.chips.toLocaleString()} chips)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chips to Add (Unlimited)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={mintAmount}
                  onChange={(e) => setMintAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                />
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  {[1000000, 10000000, 100000000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMintAmount(val)}
                      className="py-1.5 rounded bg-slate-100 hover:bg-emerald-100 font-mono font-bold text-[11px]"
                    >
                      +{val.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
              {mintError && (
                <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700">{mintError}</div>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded bg-emerald-600 text-white font-bold hover:bg-emerald-700"
              >
                Add Unlimited Chips Now
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DEPOSIT / WITHDRAW MODAL (D & W buttons) */}
      {chipModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-lg overflow-hidden bg-white text-slate-900 shadow-2xl border border-slate-200">
            <div className="bg-[#4d82e3] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                {chipAction === 'DEPOSIT' ? 'Deposit' : 'Withdraw'}
              </h3>
              <button
                type="button"
                onClick={() => setChipModalTarget(null)}
                className="p-1 rounded hover:bg-white/15 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(() => {
              const callerUser = liveCaller || account;
              const primarySdmAcc =
                accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin) || callerUser;
              const parentMaster =
                callerUser.role === 'SDM' && chipModalTarget.role === 'DASHBOARD'
                  ? accounts.find(
                      (a) => a.id === (chipModalTarget.ownerMasterId || chipModalTarget.parentId)
                    )
                  : callerUser.role === 'SDM' &&
                    chipModalTarget.parentId &&
                    chipModalTarget.parentId !== callerUser.id
                  ? accounts.find((a) => a.id === chipModalTarget.parentId)
                  : undefined;
              const connectedDashForClient =
                chipModalTarget.role === 'CLIENT' && parentMaster
                  ? accounts.find(
                      (a) =>
                        a.role === 'DASHBOARD' &&
                        !a.isMultiLogin &&
                        (a.ownerMasterId === parentMaster.id || a.parentId === parentMaster.id)
                    )
                  : undefined;
              const canPickSdmDest =
                callerUser.role === 'SDM' &&
                chipModalTarget.role === 'DASHBOARD' &&
                chipAction === 'WITHDRAW' &&
                Boolean(parentMaster && parentMaster.role !== 'SDM');
              const poolUser =
                canPickSdmDest && chipWithdrawTo === 'SDM'
                  ? primarySdmAcc
                  : connectedDashForClient ||
                    (parentMaster && parentMaster.role !== 'SDM'
                      ? parentMaster
                      : callerUser.role === 'SDM'
                      ? primarySdmAcc
                      : callerUser);
              const poolCurr = poolUser?.chips ?? 0;
              const targetCurr = chipModalTarget.chips;
              const amt = Number.isFinite(chipAmount) && chipAmount > 0 ? chipAmount : 0;
              const isDep = chipAction === 'DEPOSIT';
              const fromUser = isDep ? poolUser.username : chipModalTarget.username;
              const fromCurr = isDep ? poolCurr : targetCurr;
              const fromAfter = Math.max(0, fromCurr - amt);
              const toUser = isDep ? chipModalTarget.username : poolUser.username;
              const toCurr = isDep ? targetCurr : poolCurr;
              const toAfter = toCurr + amt;

              return (
                <form onSubmit={handleChipTransfer} className="p-5 space-y-3.5 text-sm">
                  {canPickSdmDest && parentMaster && (
                    <div className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">
                        Return Dashboard Available Points To
                      </label>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setChipWithdrawTo('OWNER')}
                          className={`px-2.5 py-2 rounded border font-bold text-left transition-colors ${
                            chipWithdrawTo === 'OWNER'
                              ? 'bg-[#4d82e3] text-white border-[#4d82e3]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          Connected Master ({parentMaster.username})
                        </button>
                        <button
                          type="button"
                          onClick={() => setChipWithdrawTo('SDM')}
                          className={`px-2.5 py-2 rounded border font-bold text-left transition-colors ${
                            chipWithdrawTo === 'SDM'
                              ? 'bg-[#4d82e3] text-white border-[#4d82e3]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          Main Admin SDM ({primarySdmAcc.username})
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">From User</label>
                      <input
                        type="text"
                        readOnly
                        value={fromUser}
                        className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-medium cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">Curr Points</label>
                      <input
                        type="text"
                        readOnly
                        value={fromCurr.toFixed(2)}
                        className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-mono cursor-not-allowed"
                      />
                      <div className="text-right text-xs font-bold text-[#4d82e3] font-mono mt-1">
                        {fromAfter.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">To User</label>
                      <input
                        type="text"
                        readOnly
                        value={toUser}
                        className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-medium cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">Curr Points</label>
                      <input
                        type="text"
                        readOnly
                        value={toCurr.toFixed(2)}
                        className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-mono cursor-not-allowed"
                      />
                      <div className="text-right text-xs font-bold text-[#4d82e3] font-mono mt-1">
                        {toAfter.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-800">Points</label>
                      {!isDep && targetCurr > 0 && (
                        <button
                          type="button"
                          onClick={() => setChipAmount(Math.round(targetCurr * 100) / 100)}
                          className="text-[11px] font-bold text-[#4d82e3] hover:underline"
                        >
                          Fill All Available ({targetCurr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      required
                      value={chipAmount || ''}
                      placeholder="0"
                      onChange={(e) => setChipAmount(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                    />
                    <div className="text-right text-xs font-bold text-[#4d82e3] font-mono mt-1">
                      {(isDep ? targetCurr + amt : Math.max(0, targetCurr - amt)).toFixed(2)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1">Remarks</label>
                      <input
                        type="text"
                        value={chipRemark}
                        onChange={(e) => setChipRemark(e.target.value)}
                        placeholder="Remarks"
                        className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#4d82e3] mb-1">Password</label>
                      <div className="relative">
                        <input
                          type={chipShowPw ? 'text' : 'password'}
                          required
                          value={chipCallerPw}
                          onChange={(e) => setChipCallerPw(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full px-3 py-2.5 pr-9 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                        />
                        <button
                          type="button"
                          onClick={() => setChipShowPw((s) => !s)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
                        >
                          {chipShowPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {chipError && (
                    <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                      {chipError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded bg-[#4d82e3] hover:bg-[#3b70d4] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {isDep ? 'Add Funds' : 'Withdraw'}
                    <LogIn className="w-4 h-4" />
                  </button>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* SETTLEMENT MODAL (S button - ADMIN SDM ONLY) */}
      {settleTarget && isAdminRoot && (() => {
        const primarySdmAcc =
          accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin) || liveCaller || account;
        const maxUplineSettle = Math.round(Math.abs(settleTarget.settlementBalance) * 100) / 100;
        const hasUplineBalance = maxUplineSettle >= 0.01;
        const isBookPlus = settleTarget.settlementBalance >= 0;
        const exceedsUpline = (settleAmount || 0) > maxUplineSettle + 0.001;
        const insufficientMinusPoints = !isBookPlus && (settleAmount || 0) > settleTarget.chips;
        const remainingPreview = Math.max(0, maxUplineSettle - (settleAmount || 0));
        return (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-lg overflow-hidden bg-white text-slate-900 shadow-2xl border border-slate-200">
              <div className="bg-[#4d82e3] text-white px-5 py-3.5 flex items-center justify-between">
                <h3 className="font-display font-bold text-lg">Settlement</h3>
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="p-1 rounded hover:bg-white/15 text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleConfirmSettlement} className="p-5 space-y-3.5 text-sm">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">From User</label>
                    <input
                      type="text"
                      readOnly
                      value={primarySdmAcc.username}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Profit/Loss</label>
                    <input
                      type="text"
                      readOnly
                      value={primarySdmAcc.settlementBalance.toFixed(2)}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-mono cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Bonus Redeemed</label>
                    <input
                      type="text"
                      readOnly
                      value={(settleTarget.bonusRedeemed ?? 0).toFixed(2)}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-mono cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Aff Comm</label>
                    <input
                      type="text"
                      readOnly
                      value={(settleTarget.affComm ?? 0).toFixed(2)}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-mono cursor-not-allowed"
                    />
                    <div className="text-right text-xs font-bold text-[#4d82e3] font-mono mt-1">0.00</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">To User</label>
                    <input
                      type="text"
                      readOnly
                      value={settleTarget.username}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Profit/Loss</label>
                    <input
                      type="text"
                      readOnly
                      value={`${settleTarget.settlementBalance > 0 ? '+' : ''}${settleTarget.settlementBalance.toFixed(2)}`}
                      className={`w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 font-mono font-bold cursor-not-allowed ${
                        isBookPlus ? 'text-[#008000]' : 'text-[#cc0000]'
                      }`}
                    />
                    <div className="text-right text-xs font-bold text-[#4d82e3] font-mono mt-1">
                      {remainingPreview.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-800 mb-1">Points</label>
                    <input
                      type="number"
                      min={0.01}
                      max={maxUplineSettle > 0 ? maxUplineSettle : undefined}
                      step="any"
                      required
                      value={settleAmount || ''}
                      onChange={(e) => setSettleAmount(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Method</label>
                    <select
                      value={settleMethod}
                      onChange={(e) =>
                        setSettleMethod(e.target.value as 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT')
                      }
                      className="w-full px-2.5 py-2.5 rounded bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900"
                    >
                      <option value="CHIP_ADJUSTMENT">Chips</option>
                      <option value="CASH">Cash</option>
                      <option value="BANK">Bank</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">Remarks</label>
                    <input
                      type="text"
                      value={settleRemark}
                      onChange={(e) => setSettleRemark(e.target.value)}
                      placeholder="Remarks"
                      className="w-full px-3 py-2.5 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4d82e3] mb-1">Password</label>
                    <div className="relative">
                      <input
                        type={settleShowPw ? 'text' : 'password'}
                        required
                        value={settleCallerPw}
                        onChange={(e) => setSettleCallerPw(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full px-3 py-2.5 pr-9 rounded bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                      />
                      <button
                        type="button"
                        onClick={() => setSettleShowPw((s) => !s)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
                      >
                        {settleShowPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {(!hasUplineBalance || exceedsUpline || insufficientMinusPoints) && (
                  <div className="p-2.5 rounded bg-amber-50 border border-amber-300 text-xs text-amber-900 font-semibold">
                    {!hasUplineBalance
                      ? 'No pending Upline P/L balance. Points cannot be settled.'
                      : exceedsUpline
                      ? `Amount cannot exceed pending Upline balance (${maxUplineSettle.toLocaleString('en-IN')}).`
                      : `Insufficient points: ${settleTarget.username} only has ${settleTarget.chips.toLocaleString('en-IN')} available points.`}
                  </div>
                )}

                {settleError && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                    {settleError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!hasUplineBalance || exceedsUpline || insufficientMinusPoints}
                  className={`w-full py-2.5 rounded font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-white ${
                    isBookPlus ? 'bg-[#16a34a] hover:bg-[#15803d]' : 'bg-[#cc0000] hover:bg-[#b91c1c]'
                  }`}
                >
                  {isBookPlus ? 'Add' : 'Wdrl'}
                  <LogIn className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* HISTORY MODAL */}
      {historyModalUser && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Ledger History · {historyModalUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModalUser(null)}
                className="p-1 rounded bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 text-xs tabular-nums">
              {ledger.filter((l) => l.accountId === historyModalUser.id).length === 0 ? (
                <p className="py-4 text-slate-500">No ledger entries recorded for this account yet.</p>
              ) : (
                ledger
                  .filter((l) => l.accountId === historyModalUser.id)
                  .map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{l.remark}</div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(l.createdAt).toLocaleString()} · {l.type}
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold">
                        {l.credit > 0 ? (
                          <span className="text-emerald-700">+{l.credit.toLocaleString()}</span>
                        ) : (
                          <span className="text-rose-600">-{l.debit.toLocaleString()}</span>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT NEWS TICKER MODAL */}
      {editNewsOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Update Exchange News Ticker</h3>
              <button
                type="button"
                onClick={() => setEditNewsOpen(false)}
                className="p-1 rounded bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveNews} className="space-y-3">
              <textarea
                rows={3}
                value={newsDraft}
                onChange={(e) => setNewsDraft(e.target.value)}
                className="w-full px-3 py-2 rounded border border-slate-300 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditNewsOpen(false)}
                  className="px-4 py-2 rounded bg-slate-100 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#f5cc2e] text-slate-900 text-xs font-bold"
                >
                  Save News
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE STATUS MODAL (CS button) */}
      {lockModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg overflow-hidden bg-white text-slate-900 shadow-2xl border border-slate-200">
            <div className="bg-[#4d82e3] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Change status</h3>
              <button
                type="button"
                onClick={() => setLockModalTarget(null)}
                className="p-1 rounded hover:bg-white/15 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmChangeStatus} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Account status
                </label>
                <select
                  value={statusSelectValue}
                  onChange={(e) =>
                    setStatusSelectValue(
                      e.target.value as 'ACTIVE' | 'USER_LOCKED' | 'BET_LOCKED' | 'BOTH_LOCKED'
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-md bg-slate-100 border border-slate-200 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="USER_LOCKED">Suspend (User Lock)</option>
                  <option value="BET_LOCKED">Bet Lock</option>
                  <option value="BOTH_LOCKED">Suspended + Bet Locked</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
                  Enter your password
                  <span title="Enter your current Admin/Master password to authorize status change">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  </span>
                </label>
                <input
                  type="password"
                  required
                  value={statusCallerPw}
                  onChange={(e) => setStatusCallerPw(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3 py-2.5 rounded-md bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
                  Remarks
                  <span title="Optional note logged in user history">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  </span>
                </label>
                <input
                  type="text"
                  value={statusRemark}
                  onChange={(e) => setStatusRemark(e.target.value)}
                  placeholder="Optional remark"
                  className="w-full px-3 py-2.5 rounded-md bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                />
              </div>

              {statusError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {statusError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-md bg-[#4d82e3] hover:bg-[#3b70d4] text-white font-bold text-sm transition-colors"
              >
                Confirm
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RESET USER PASSWORD MODAL (P button) */}
      {resetPwTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-lg overflow-hidden bg-white text-slate-900 shadow-2xl border border-slate-200">
            <div className="bg-[#4d82e3] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Reset User Password</h3>
              <button
                type="button"
                onClick={() => setResetPwTarget(null)}
                className="p-1 rounded hover:bg-white/15 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="p-5 space-y-4 text-sm">
              <div>
                <div className="font-bold text-base text-slate-950 flex flex-wrap items-center gap-2">
                  <span>Reset password for {resetPwTarget.username}</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 text-[10px] font-bold uppercase">
                    {resetPwTarget.role === 'DASHBOARD'
                      ? resetPwTarget.isMultiLogin
                        ? 'Multi-Login Staff'
                        : 'Dashboard Desk'
                      : resetPwTarget.role}
                  </span>
                </div>
                <div className="text-xs font-bold text-rose-600 mt-0.5">
                  * User will be forced to change the password on login.
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
                  Enter New Strong Password
                  <span title="Min 8 chars with Uppercase, Lowercase, Number, Special char">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type={resetPwShowNew ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={resetPwValue}
                      onChange={(e) => setResetPwValue(e.target.value)}
                      placeholder="Min 8 chars (A-Z, a-z, 0-9, @#$!)"
                      className="w-full px-3 py-2.5 pr-9 rounded-md bg-slate-100 border border-slate-200 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                    />
                    <button
                      type="button"
                      onClick={() => setResetPwShowNew((v) => !v)}
                      title={resetPwShowNew ? 'Hide password' : 'Show password'}
                      aria-label={resetPwShowNew ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-950"
                    >
                      {resetPwShowNew ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetPwValue(generateStrongPassword())}
                    className="px-4 py-2.5 rounded-md bg-[#4d82e3] hover:bg-[#3b70d4] text-white text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    Generate Strong
                  </button>
                </div>
                {(() => {
                  const chk = getPasswordStrengthChecks(resetPwValue);
                  return (
                    <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-semibold">
                      <span className={`px-1.5 py-0.5 rounded ${chk.min8 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>8+ chars</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.upper ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>A-Z</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.lower ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>a-z</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.digit ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>0-9</span>
                      <span className={`px-1.5 py-0.5 rounded ${chk.special ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>@#$!%</span>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Enter Your Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={resetPwCallerPw}
                    onChange={(e) => setResetPwCallerPw(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3 py-2.5 pr-9 rounded-md bg-slate-100 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4d82e3]"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none"
                  >
                    <EyeOff className="w-4 h-4" />
                  </span>
                </div>
              </div>

              {resetPwError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {resetPwError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#4d82e3] hover:bg-[#3b70d4] text-white font-bold text-sm transition-colors"
              >
                Confirm
              </button>
            </form>
          </div>
        </div>
      )}
      {/* MASS-SETTLE BRANCH MODAL (ADMIN SDM ONLY) */}
      {massSettleBranch && isAdminRoot && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Mass-Settle Branch · {massSettleBranch.branch.branchName}
              </h3>
              <button
                type="button"
                onClick={() => setMassSettleBranch(null)}
                className="p-1 rounded bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmMassSettle} className="space-y-3 text-xs">
              <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-600">Active / Total Users:</span>
                  <strong>
                    {massSettleBranch.activeUsers} / {massSettleBranch.totalUsers}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Branch Balance:</span>
                  <strong className="font-mono text-emerald-700">
                    {massSettleBranch.currentBalance.toLocaleString()}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Real-Time Total Exposure:</span>
                  <strong className="font-mono text-rose-600">
                    {massSettleBranch.totalExposure.toLocaleString()} ({massSettleBranch.openBetsCount} open)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Unsettled Branch Balances:</span>
                  <strong className="font-mono">
                    {massSettleBranch.totalUnsettled.toLocaleString()} ({massSettleBranch.unsettledCount} acct)
                  </strong>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Settlement Method</label>
                <select
                  value={massSettleMethod}
                  onChange={(e) =>
                    setMassSettleMethod(e.target.value as 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT')
                  }
                  className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                >
                  <option value="CASH">Cash Settlement</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="CHIP_ADJUSTMENT">Chip Adjustment</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remark</label>
                <input
                  type="text"
                  value={massSettleRemark}
                  onChange={(e) => setMassSettleRemark(e.target.value)}
                  placeholder="Branch closing mass-settlement"
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
              </div>

              {massSettleBranch.openBetsCount > 0 && (
                <label className="flex items-start gap-2 p-2.5 rounded bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={massSettleVoidOpen}
                    onChange={(e) => setMassSettleVoidOpen(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-amber-950 font-medium">
                    Also void & refund {massSettleBranch.openBetsCount} open matched bet(s) to clear all
                    branch exposure ({massSettleBranch.totalExposure.toLocaleString()}).
                  </span>
                </label>
              )}

              {massSettleError && (
                <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700">
                  {massSettleError}
                </div>
              )}

              <button
                type="submit"
                disabled={massSettleBusy}
                className="w-full py-2.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] font-bold"
              >
                {massSettleBusy ? 'Mass-Settling Branch...' : 'Confirm Branch Mass-Settle'}
              </button>
            </form>
          </div>
        </div>
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Delete User Account</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-sm text-slate-700">
                Delete <strong className="text-slate-950">{deleteTarget.username}</strong> ({deleteTarget.role})?
              </p>
              <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                This will permanently remove this user, any downline clients under it, and all associated bets, deposit/withdraw requests, and ledger entries.
              </div>
              {deleteError && (
                <div className="p-2.5 rounded bg-rose-100 border border-rose-300 text-rose-800 font-semibold">
                  {deleteError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleteBusy}
                  className="px-4 py-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteAccount}
                  disabled={deleteBusy}
                  className="px-4 py-2 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-bold"
                >
                  {deleteBusy ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {profileInspector && token && account && (
        <UserProfileModal
          user={
            accounts.find((a) => a.id === profileInspector.user.id) || profileInspector.user
          }
          initialTab={profileInspector.tab}
          caller={liveCaller || account}
          token={token}
          allAccounts={accounts}
          bets={bets}
          ledger={ledger}
          history={history}
          onClose={() => setProfileInspector(null)}
          onRefreshData={() => loadOverview(token)}
          onProfileSaved={(updated) => {
            setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setProfileInspector((prev) => (prev ? { ...prev, user: updated } : null));
            setAdminToast(`Profile saved for ${updated.username}`);
          }}
        />
      )}

      <ProfileSettingsModal
        open={profileSettingsOpen}
        account={liveCaller || account}
        token={token || ''}
        sessionExpiresAt={sessionExpiresAt}
        supports2fa={true}
        onClose={() => setProfileSettingsOpen(false)}
        onOpenChangePassword={() => setSelfResetOpen(true)}
        onOpenTwoFaModal={openTwoFaSetupModal}
        onAccountUpdated={async (updatedAcc, msg) => {
          if (msg) setAdminToast(msg);
          if (token) {
            onAuthSuccess(token, updatedAcc);
            await loadOverview(token);
          }
        }}
        onOpenSdmPolicyModal={
          isAdminRoot
            ? () => {
                setSdmGlobalExpiryDraft(defaultSessionExpiryMinutes);
                setSdmGeneratedRecoveryKey('');
                setSdmPolicyError('');
                setSdm2faSearch('');
                setSdmPolicyOpen(true);
              }
            : undefined
        }
      />

      <ChangePasswordModal
        open={selfResetOpen}
        token={token || ''}
        username={account.username}
        onClose={() => setSelfResetOpen(false)}
        onSuccess={async (msg, updatedAcc) => {
          setAdminToast(msg);
          if (updatedAcc && token) {
            onAuthSuccess(token, updatedAcc);
          }
          if (token) await loadOverview(token);
        }}
      />

      {/* DW APPROVE / REJECT WITH REASON MODAL */}
      {dwActionModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div
              className={`px-5 py-3.5 text-white flex items-center justify-between ${
                dwActionModal.decision === 'APPROVE' ? 'bg-emerald-700' : 'bg-rose-700'
              }`}
            >
              <h3 className="font-display font-bold text-base">
                {dwActionModal.decision === 'APPROVE' ? 'Approve / Process' : 'Reject'}{' '}
                {dwActionModal.req.type} Request
              </h3>
              <button
                type="button"
                onClick={() => setDwActionModal(null)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmDwAction} className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Client ID:</span>
                  <strong className="text-slate-900">{dwActionModal.req.username}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount:</span>
                  <strong className="font-mono text-slate-900">
                    {dwActionModal.req.amount.toLocaleString()} Pts
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Method / Ref:</span>
                  <strong className="font-mono">
                    {dwActionModal.req.method} · {dwActionModal.req.reference}
                  </strong>
                </div>
              </div>

              {dwActionModal.req.slipImage && (
                <div className="p-2 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-700 mb-1.5">Attached Payment Slip:</div>
                  <img
                    src={dwActionModal.req.slipImage}
                    alt="Client Payment Slip"
                    className="max-h-44 w-full object-contain rounded border border-slate-200 bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  {dwActionModal.decision === 'REJECT'
                    ? 'Reason for Rejection (Kyu Reject Hua)*'
                    : 'Approval / Processing Note'}
                </label>
                <input
                  type="text"
                  required={dwActionModal.decision === 'REJECT'}
                  value={dwActionReason}
                  onChange={(e) => setDwActionReason(e.target.value)}
                  placeholder={
                    dwActionModal.decision === 'REJECT'
                      ? 'e.g. Slip mismatch / UTR not found in bank'
                      : 'e.g. Payment & slip verified'
                  }
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(dwActionModal.decision === 'REJECT'
                    ? ['Slip mismatch', 'UTR not received', 'Wrong payment details', 'Duplicate request']
                    : ['Payment & slip verified', 'Payout processed to UPI/Bank']
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDwActionReason(preset)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {dwActionModal.decision === 'APPROVE' && dwActionModal.req.type === 'WITHDRAW' && (
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Payout UTR Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={dwActionPayoutUtr}
                    onChange={(e) => setDwActionPayoutUtr(e.target.value)}
                    placeholder="Enter payout UTR / bank reference"
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </div>
              )}

              {dwActionError && (
                <div className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {dwActionError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDwActionModal(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingDwId === dwActionModal.req.id}
                  className={`px-5 py-2 rounded text-white font-bold ${
                    dwActionModal.decision === 'APPROVE'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {processingDwId === dwActionModal.req.id
                    ? 'Processing...'
                    : dwActionModal.decision === 'APPROVE'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEPOSIT SLIP LIGHTBOX PREVIEW MODAL */}
      {dwSlipPreview && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white text-slate-900 shadow-2xl overflow-hidden">
            <div className="bg-[#0b0b0b] text-white px-5 py-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-sm text-[#f5cc2e]">
                  Deposit Payment Slip · {dwSlipPreview.username}
                </div>
                <div className="text-neutral-300 font-mono">
                  {dwSlipPreview.amount.toLocaleString()} Pts · Ref: {dwSlipPreview.reference}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDwSlipPreview(null)}
                className="p-1.5 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex flex-col items-center gap-3">
              <img
                src={dwSlipPreview.slipImage}
                alt="Client Deposit Slip"
                className="max-h-[70vh] w-full object-contain rounded border border-slate-300 bg-white"
              />
              <button
                type="button"
                onClick={() => setDwSlipPreview(null)}
                className="px-5 py-2 rounded bg-slate-900 text-white text-xs font-bold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GOOGLE AUTHENTICATOR (2FA) SETUP MODAL */}
      {twoFaModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTwoFaModalOpen(false);
          }}
        >
          <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0b0b0b] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display font-bold text-base">
                  Google Authenticator (2FA) · {account.username}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTwoFaModalOpen(false)}
                aria-label="Close 2FA Modal"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>
            <form onSubmit={handleEnableTwoFa} className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {(liveCaller?.twoFactorEnabled ?? account.twoFactorEnabled) && (
                <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                  Google Authenticator is currently ACTIVE on this account. Scanning a new QR will replace your previous authenticator key.
                </div>
              )}

              {twoFaSetup ? (
                <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <img
                    src={twoFaSetup.qrDataUrl}
                    alt="Google Authenticator 2FA QR Code"
                    className="w-44 h-44 rounded-lg border border-slate-300 bg-white p-2"
                  />
                  <div className="w-full text-center space-y-1">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Scan with Google Authenticator or enter manual Base32 key:
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <code className="px-2.5 py-1 rounded bg-slate-900 text-[#f5cc2e] font-mono text-xs tracking-wider">
                        {twoFaSetup.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(twoFaSetup.secret).catch(() => {});
                          setTwoFaCopied(true);
                          setTimeout(() => setTwoFaCopied(false), 1500);
                        }}
                        className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[10px]"
                      >
                        {twoFaCopied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-slate-500">Generating Google Authenticator QR...</div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  6-Digit Google Authenticator OTP*
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code from app"
                  className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono text-center text-base tracking-[0.35em]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">Current Password*</label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={twoFaPassword}
                    onChange={(e) => setTwoFaPassword(e.target.value)}
                    placeholder="Confirm your login password"
                    className="w-full px-3 py-2.5 pr-9 rounded border border-slate-300 bg-slate-50"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none">
                    <EyeOff className="w-4 h-4" />
                  </span>
                </div>
              </div>

              {twoFaError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {twoFaError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTwoFaModalOpen(false)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={twoFaBusy || !twoFaSetup}
                  className="px-5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold"
                >
                  {twoFaBusy ? 'Verifying...' : 'Verify & Enable 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SDM PER-ACCOUNT SESSION EXPIRY & FORCE EXPIRE MODAL */}
      {sessionModalTarget && isAdminRoot && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-purple-900 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#f5cc2e]" />
                <h3 className="font-display font-bold text-base">
                  Session Expiry Control · {sessionModalTarget.username}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSessionModalTarget(null)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTargetSessionSettings} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Session Timeout (Minutes — leave blank for Global Default {defaultSessionExpiryMinutes}m)
                </label>
                <input
                  type="number"
                  min={5}
                  max={10080}
                  value={sessionExpiryDraft}
                  onChange={(e) => setSessionExpiryDraft(e.target.value)}
                  placeholder={`Global default (${defaultSessionExpiryMinutes} mins)`}
                  className="w-full px-3 py-2.5 rounded border border-slate-300 font-mono"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    { label: '15m', val: '15' },
                    { label: '1h', val: '60' },
                    { label: '6h', val: '360' },
                    { label: '12h', val: '720' },
                    { label: '24h', val: '1440' },
                    { label: 'Global', val: '' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setSessionExpiryDraft(p.val)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-purple-100 text-slate-800 font-bold"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sessionForceExpire}
                  onChange={(e) => setSessionForceExpire(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="text-rose-900 font-semibold">
                  Force-Expire active session immediately (kicks out currently logged-in token with 401).
                </span>
              </label>

              {sessionError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {sessionError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSessionModalTarget(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sessionBusy}
                  className="px-5 py-2 rounded bg-purple-700 hover:bg-purple-800 text-white font-bold"
                >
                  {sessionBusy ? 'Saving...' : 'Apply Session Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SDM GLOBAL SESSION EXPIRY, 2FA REMOVAL & RECOVERY KEY MODAL */}
      {sdmPolicyOpen && isAdminRoot && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSdmPolicyOpen(false);
          }}
        >
          <div className="w-full max-w-lg max-h-[90vh] rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="bg-[#0b0b0b] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-5 h-5 text-[#f5cc2e] shrink-0" />
                <h3 className="font-display font-bold text-sm sm:text-base truncate">
                  SDM Security, 2FA Reset &amp; Recovery Panel
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSdmPolicyOpen(false)}
                aria-label="Close SDM Security Panel"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-bold shrink-0"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs overflow-y-auto flex-1">
              {/* Section 0: Google Authenticator (2FA) Reset / Remove Manager (All Masters & Dashboards) */}
              {(() => {
                const q2fa = sdm2faSearch.trim().toLowerCase();
                const allManageableAccounts = accounts.filter((u) => {
                  const isMaster = u.role === 'SM' || u.role === 'M' || u.role === 'BR';
                  const isDash = u.role === 'DASHBOARD';
                  const isSdmMulti = isPrimarySdm && u.role === 'SDM' && Boolean(u.isMultiLogin);
                  return isMaster || isDash || isSdmMulti;
                });
                const totalActive2fa = allManageableAccounts.filter((u) => u.twoFactorEnabled).length;
                const activeMastersCount = allManageableAccounts.filter(
                  (u) => (u.role === 'SM' || u.role === 'M' || u.role === 'BR') && u.twoFactorEnabled
                ).length;
                const activeDashCount = allManageableAccounts.filter(
                  (u) => u.role === 'DASHBOARD' && u.twoFactorEnabled
                ).length;

                const filtered2faAccounts = allManageableAccounts
                  .filter((u) => {
                    if (sdm2faFilter === 'MASTERS') {
                      if (u.role !== 'SM' && u.role !== 'M' && u.role !== 'BR') return false;
                    } else if (sdm2faFilter === 'DASHBOARDS') {
                      if (u.role !== 'DASHBOARD') return false;
                    } else if (sdm2faFilter === 'ACTIVE_ONLY') {
                      if (!u.twoFactorEnabled) return false;
                    }
                    if (!q2fa) return true;
                    return (
                      u.username.toLowerCase().includes(q2fa) ||
                      u.displayName.toLowerCase().includes(q2fa) ||
                      u.branchName.toLowerCase().includes(q2fa) ||
                      u.role.toLowerCase().includes(q2fa)
                    );
                  })
                  .sort((a, b) => Number(Boolean(b.twoFactorEnabled)) - Number(Boolean(a.twoFactorEnabled)));

                return (
                  <div className="p-4 rounded-lg bg-rose-50/75 border border-rose-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-rose-950 text-sm flex items-center gap-1.5">
                        <ShieldOff className="w-4 h-4 text-rose-600" />
                        <span>Remove Google Authenticator (2FA) — All Masters &amp; Dashboards</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                        {totalActive2fa} Active / {allManageableAccounts.length} Total
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-900 leading-relaxed">
                      Jitne bhi Master (SM/M/BR), Dashboard Desk (Primary &amp; Multi-Login Staff) bane hain sab yahaan dikhenge. Kisi ka bhi 2FA ek-ek karke ya sabka ek saath remove kar sakte hain.
                    </p>

                    {/* Bulk Remove All 2FA Actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sdmRemoveAllBusy || totalActive2fa === 0}
                        onClick={() => setSdmRemoveAllConfirm('ALL_MASTERS_DASHBOARDS')}
                        className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>Remove All 2FA ({totalActive2fa})</span>
                      </button>
                      <button
                        type="button"
                        disabled={sdmRemoveAllBusy || activeMastersCount === 0}
                        onClick={() => setSdmRemoveAllConfirm('MASTERS')}
                        className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white font-bold text-[11px]"
                      >
                        All Masters 2FA ({activeMastersCount})
                      </button>
                      <button
                        type="button"
                        disabled={sdmRemoveAllBusy || activeDashCount === 0}
                        onClick={() => setSdmRemoveAllConfirm('DASHBOARDS')}
                        className="px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white font-bold text-[11px]"
                      >
                        All Dashboards 2FA ({activeDashCount})
                      </button>
                    </div>

                    {sdmRemoveAllConfirm && (
                      <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-950">
                        <span className="font-bold">
                          Confirm: Remove 2FA for{' '}
                          {sdmRemoveAllConfirm === 'MASTERS'
                            ? 'ALL Masters'
                            : sdmRemoveAllConfirm === 'DASHBOARDS'
                            ? 'ALL Dashboards'
                            : 'ALL Masters & Dashboards'}
                          ?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={sdmRemoveAllBusy}
                            onClick={() => void handleSdmRemoveAll2fa(sdmRemoveAllConfirm)}
                            className="px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-800 text-white font-bold"
                          >
                            {sdmRemoveAllBusy ? 'Removing...' : 'Yes, Remove All'}
                          </button>
                          <button
                            type="button"
                            disabled={sdmRemoveAllBusy}
                            onClick={() => setSdmRemoveAllConfirm(null)}
                            className="px-2.5 py-1 rounded bg-white border border-rose-300 text-slate-700 font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Filter tabs + search */}
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'ALL', label: `All (${allManageableAccounts.length})` },
                          { id: 'MASTERS', label: 'Masters' },
                          { id: 'DASHBOARDS', label: 'Dashboards' },
                          { id: 'ACTIVE_ONLY', label: `2FA Active (${totalActive2fa})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSdm2faFilter(tab.id)}
                          className={`px-2.5 py-1 rounded text-[10px] font-bold border ${
                            sdm2faFilter === tab.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-rose-200 hover:bg-rose-100/50'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={sdm2faSearch}
                      onChange={(e) => setSdm2faSearch(e.target.value)}
                      placeholder="Search Master / Dashboard username or branch..."
                      className="w-full px-3 py-1.5 rounded border border-rose-200 bg-white text-xs"
                    />

                    {filtered2faAccounts.length === 0 ? (
                      <div className="p-2.5 rounded bg-white border border-rose-100 text-center text-[11px] text-slate-500 font-semibold">
                        No matching Master or Dashboard accounts found.
                      </div>
                    ) : (
                      <div className="max-h-56 overflow-y-auto divide-y divide-rose-100 rounded border border-rose-200 bg-white">
                        {filtered2faAccounts.map((u) => (
                          <div key={u.id} className="px-3 py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                                <span>{u.username}</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                  {u.isMultiLogin ? `${u.role} MULTI` : u.role}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    u.twoFactorEnabled
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {u.twoFactorEnabled ? '2FA ACTIVE' : '2FA OFF'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {u.displayName} · {u.branchName}
                              </div>
                            </div>
                            {u.twoFactorEnabled ? (
                              <button
                                type="button"
                                onClick={() => void handleSdmRemove2fa(u)}
                                className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] inline-flex items-center gap-1 shrink-0"
                              >
                                <ShieldOff className="w-3.5 h-3.5" />
                                <span>Remove 2FA</span>
                              </button>
                            ) : (
                              <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-400 font-bold text-[10px] shrink-0">
                                2FA Off
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* Section 1: Global Session Timeout */}
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900 text-sm">
                  Global Default Session Expiry (Masters, Dashboards &amp; SDM)
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={10080}
                    value={sdmGlobalExpiryDraft}
                    onChange={(e) => setSdmGlobalExpiryDraft(Number(e.target.value))}
                    className="w-32 px-3 py-2 rounded border border-slate-300 font-mono bg-white"
                  />
                  <span className="text-slate-600 font-semibold">minutes</span>
                  <button
                    type="button"
                    disabled={sdmPolicyBusy}
                    onClick={() => handleSaveGlobalSdmSessionPolicy(false)}
                    className="ml-auto px-4 py-2 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] font-bold"
                  >
                    Save Global Timeout
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[30, 60, 240, 720, 1440].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSdmGlobalExpiryDraft(m)}
                      className="px-2.5 py-1 rounded bg-white border border-slate-300 hover:bg-amber-50 font-mono font-bold"
                    >
                      {m}m
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={sdmPolicyBusy}
                  onClick={() => handleSaveGlobalSdmSessionPolicy(true)}
                  className="w-full py-2 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  Force-Expire All Master &amp; Dashboard Sessions Now
                </button>
              </div>

              {/* Section 2: SDM Forgot-Password Recovery Key */}
              <form
                onSubmit={handleGenerateSdmRecoveryKey}
                className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-amber-950 text-sm">
                    SDM Forgot-Password Recovery Key
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      hasSdmRecoveryKey
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {hasSdmRecoveryKey ? 'Key Active' : 'Not Generated'}
                  </span>
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  If you ever forget your SDM password, use this Recovery Key on the Login screen (&quot;Forgot SDM Password?&quot;) or run{' '}
                  <code className="px-1 py-0.5 rounded bg-white font-mono">
                    npm run reset-sdm -- &quot;NewStrong@2026&quot;
                  </code>{' '}
                  on the server.
                </p>

                {sdmGeneratedRecoveryKey && (
                  <div className="p-3 rounded-lg bg-slate-900 text-[#f5cc2e] space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-300">
                      Copy &amp; Save This One-Time SDM Recovery Key Now:
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono font-bold text-sm select-all">
                        {sdmGeneratedRecoveryKey}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          navigator.clipboard?.writeText(sdmGeneratedRecoveryKey).catch(() => {})
                        }
                        className="px-2.5 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[11px]"
                      >
                        Copy Key
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="password"
                      required
                      value={sdmRecoveryPw}
                      onChange={(e) => setSdmRecoveryPw(e.target.value)}
                      placeholder="Enter current SDM password"
                      className="w-full px-3 py-2 pr-9 rounded border border-amber-300 bg-white"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none">
                      <EyeOff className="w-4 h-4" />
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={sdmPolicyBusy}
                    className="px-4 py-2 rounded bg-slate-900 hover:bg-black text-[#f5cc2e] font-bold whitespace-nowrap"
                  >
                    Generate New Key
                  </button>
                </div>
              </form>

              {/* Section 3: Server Database Backup & Restore (Preserves All Users Across Updates) */}
              <div className="p-4 rounded-lg bg-sky-50 border border-sky-200 space-y-3">
                <div className="font-bold text-sky-950 text-sm">
                  Server Users &amp; Data Backup (Update-Safe Persistence)
                </div>
                <p className="text-[11px] text-sky-900 leading-relaxed">
                  All Masters, Dashboards, Clients, and balances are saved automatically on the server. Download a backup snapshot anytime or merge/restore it after server updates.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sdmPolicyBusy}
                    onClick={handleDownloadDbBackup}
                    className="px-3.5 py-2 rounded bg-sky-700 hover:bg-sky-800 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Backup
                  </button>
                  <label className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Merge Backup
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => void handleRestoreDbBackup(e, 'merge')}
                    />
                  </label>
                  <label className="px-3.5 py-2 rounded bg-slate-800 hover:bg-black text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <RotateCcw className="w-3.5 h-3.5" />
                    Full Restore
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => void handleRestoreDbBackup(e, 'replace')}
                    />
                  </label>
                </div>

                {cloudSync && (
                  <div className="pt-3 border-t border-sky-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sky-950 text-xs inline-flex items-center gap-1.5">
                        <Cloud className="w-4 h-4 text-emerald-700" />
                        Cloud Auto-Sync (Free Storage Across Publishes)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          cloudSync.isConnected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {cloudSync.isConnected ? 'CONNECTED' : 'NOT CONNECTED'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!cloudSync.isConnected ? (
                        <button
                          type="button"
                          disabled={cloudSync.busy}
                          onClick={async () => {
                            const ok = await cloudSync.connectGoogle();
                            if (ok && token) {
                              await loadOverview(token);
                              setAdminToast('Cloud backup connected & synced.');
                            }
                          }}
                          className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                        >
                          <Cloud className="w-3.5 h-3.5" />
                          Connect Google Cloud Sync
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={cloudSync.busy}
                            onClick={async () => {
                              const ok = await cloudSync.syncNow(false);
                              if (ok) setAdminToast('Synced all data to cloud storage.');
                            }}
                            className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                          >
                            <Cloud className="w-3.5 h-3.5" />
                            Sync To Cloud Now
                          </button>
                          <button
                            type="button"
                            disabled={cloudSync.busy}
                            onClick={async () => {
                              const r = await cloudSync.restoreFromCloud('force');
                              if (r.restored && token) {
                                await loadOverview(token);
                                setAdminToast(`Restored ${r.count || 0} accounts from cloud.`);
                              }
                            }}
                            className="px-3.5 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore From Cloud
                          </button>
                          <button
                            type="button"
                            disabled={cloudSync.busy}
                            onClick={() => void cloudSync.disconnectGoogle()}
                            className="px-3 py-2 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold"
                          >
                            Disconnect
                          </button>
                        </>
                      )}
                    </div>
                    {cloudSync.lastSyncedAt && (
                      <div className="text-[11px] font-bold text-emerald-800">
                        Last synced: {cloudSync.lastSyncedAt} ({cloudSync.connectedEmail})
                      </div>
                    )}
                  </div>
                )}
              </div>

              {sdmPolicyError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {sdmPolicyError}
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSdmPolicyOpen(false)}
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white font-bold text-xs"
              >
                Close Panel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SDM CONNECT / SWITCH MASTER FOR DASHBOARD DESK MODAL */}
      {connectMasterModalTarget && isAdminRoot && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#007a6e] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4" />
                <h3 className="font-display font-bold text-base">
                  Connect Dashboard to Master
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConnectMasterModalTarget(null)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmConnectMaster} className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1">
                <div>
                  Dashboard Desk: <strong className="text-slate-900">{connectMasterModalTarget.username}</strong>
                </div>
                <div className="text-slate-500">
                  Current Master:{' '}
                  <strong className="text-slate-800">
                    {allKnownAccountsMap.get(
                      connectMasterModalTarget.ownerMasterId || connectMasterModalTarget.parentId || ''
                    )?.username || connectMasterModalTarget.branchName}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Select Master Account*
                </label>
                <select
                  required
                  value={connectMasterSelectedId}
                  onChange={(e) => setConnectMasterSelectedId(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-slate-300 bg-white font-semibold"
                >
                  <option value="">-- Choose Master (SM / M / BR) --</option>
                  {accounts
                    .filter((a) => a.role !== 'SDM' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.username} ({m.role} · {m.branchName} · Bal: {m.chips.toLocaleString()} · Client Wallet: {(m.clientDownlineChips ?? 0).toLocaleString()})
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-2.5 rounded bg-teal-50 border border-teal-200 text-teal-900 text-[11px]">
                All connected Multi-Login staff inside this Dashboard will also sync automatically to the selected Master&apos;s balance, P/L, client wallet, and client list.
              </div>

              {connectMasterError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {connectMasterError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConnectMasterModalTarget(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connectMasterBusy}
                  className="px-5 py-2 rounded bg-[#007a6e] hover:bg-[#00695f] text-white font-bold"
                >
                  {connectMasterBusy ? 'Connecting...' : 'Save Connection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SDM MULTI-LOGIN ACCESS PERMISSIONS MODAL */}
      {editPermsTarget && isPrimarySdm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white text-slate-900 shadow-2xl border border-purple-200 overflow-hidden">
            <div className="bg-[#1b112c] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-[#f5cc2e]">
                  Edit Multi-Login Access · {editPermsTarget.username}
                </h3>
                <p className="text-[11px] text-purple-200">
                  Choose which panels and actions this SDM Multi-Login staff can use.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditPermsTarget(null)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditSdmPerms} className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  Selected: {editPermsDraft.length} / {ALL_SDM_MULTI_PERMISSION_KEYS.length}
                </span>
                <div className="flex items-center gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setEditPermsDraft([...ALL_SDM_MULTI_PERMISSION_KEYS])}
                    className="px-2.5 py-1 rounded bg-purple-700 hover:bg-purple-800 text-white font-bold"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPermsDraft([])}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SDM_MULTI_PERMISSION_OPTIONS.map((opt) => {
                  const checked = editPermsDraft.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border font-semibold cursor-pointer ${
                        checked
                          ? 'bg-purple-50 border-purple-500 text-purple-950'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setEditPermsDraft((prev) =>
                            e.target.checked
                              ? prev.includes(opt.key)
                                ? prev
                                : [...prev, opt.key]
                              : prev.filter((k) => k !== opt.key)
                          );
                        }}
                        className="accent-purple-700 rounded"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              {editPermsError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {editPermsError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditPermsTarget(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editPermsBusy}
                  className="px-5 py-2 rounded bg-purple-700 hover:bg-purple-800 text-white font-bold disabled:opacity-60"
                >
                  {editPermsBusy ? 'Saving...' : 'Save Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET CLIENT WITHDRAW PASSWORD MODAL (SDM / AUTHORIZED MULTI-LOGIN) */}
      {resetWdrPwTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white text-slate-900 shadow-2xl border border-amber-200 overflow-hidden">
            <div className="bg-[#9a6308] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">Reset Client Withdraw Password</h3>
                <p className="text-[11px] text-amber-100">
                  Client: <strong>{resetWdrPwTarget.username}</strong> ({resetWdrPwTarget.hasWithdrawPassword ? 'Password Set' : 'Not Set Yet'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetWdrPwTarget(null)}
                className="p-1 rounded bg-white/15 hover:bg-white/25 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmResetWithdrawPw} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setResetWdrPwMode('CLEAR')}
                  className={`py-2 px-3 rounded-lg border font-bold ${
                    resetWdrPwMode === 'CLEAR'
                      ? 'bg-amber-50 border-amber-600 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Clear (Client Creates New)
                </button>
                <button
                  type="button"
                  onClick={() => setResetWdrPwMode('SET')}
                  className={`py-2 px-3 rounded-lg border font-bold ${
                    resetWdrPwMode === 'SET'
                      ? 'bg-amber-50 border-amber-600 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Set New Password
                </button>
              </div>

              {resetWdrPwMode === 'CLEAR' ? (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 leading-snug">
                  Existing Withdraw Password remove ho jayega. Client apna naya Withdraw Password Add Account / Withdraw form se khud bana sakta hai.
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Withdraw Password (Min 6 chars)</label>
                  <div className="relative">
                    <input
                      type={resetWdrPwShowNew ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      value={resetWdrPwNew}
                      onChange={(e) => setResetWdrPwNew(e.target.value)}
                      placeholder="Enter new withdraw password"
                      className="w-full px-3 py-2 pr-9 rounded border border-slate-300 bg-slate-50 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setResetWdrPwShowNew((v) => !v)}
                      aria-label={resetWdrPwShowNew ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600"
                    >
                      {resetWdrPwShowNew ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enter Your Password</label>
                <input
                  type="password"
                  required
                  value={resetWdrPwCallerPw}
                  onChange={(e) => setResetWdrPwCallerPw(e.target.value)}
                  placeholder="Confirm with your login password"
                  className="w-full px-3 py-2 rounded border border-slate-300 bg-slate-50 text-slate-900"
                />
              </div>

              {resetWdrPwError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {resetWdrPwError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetWdrPwTarget(null)}
                  className="px-4 py-2 rounded bg-slate-100 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetWdrPwBusy}
                  className="px-5 py-2 rounded bg-[#9a6308] hover:bg-[#b2740a] text-white font-bold disabled:opacity-60"
                >
                  {resetWdrPwBusy ? 'Updating...' : 'Confirm Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* USER BOOK MODAL (Matches user screenshot image_1cb2c44b.png) */}
      {userBookModalMarket && (() => {
        const { match, title: marketTitle, bets: marketBets, runners } = userBookModalMarket;
        const distinctUsers = Array.from(new Set(marketBets.map((b) => b.username))).filter(Boolean);
        const filteredUsers = distinctUsers.filter((u) => {
          if (!userBookSearch.trim()) return true;
          return u.toLowerCase().includes(userBookSearch.trim().toLowerCase());
        });

        const computeUserRunnerPnl = (uname: string, runner: string): number => {
          const uBets = marketBets.filter((b) => b.username === uname);
          let pnl = 0;
          for (const b of uBets) {
            const isMatch = b.runnerName.toLowerCase().trim() === runner.toLowerCase().trim();
            if (b.side === 'BACK') {
              pnl += isMatch ? (b.stake * (b.odds - 1)) : -b.stake;
            } else if (b.side === 'LAY') {
              pnl += isMatch ? -(b.stake * (b.odds - 1)) : b.stake;
            }
          }
          return Math.round(pnl * 100) / 100;
        };

        const totalsPerRunner = runners.map((r) => {
          return distinctUsers.reduce((sum, u) => sum + computeUserRunnerPnl(u, r), 0);
        });

        return (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
              <div className="p-4 sm:p-5 text-center border-b border-slate-100">
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-slate-900 tracking-wide">
                  User Book
                </h3>
                <p className="text-xs text-slate-500 mt-1 font-medium truncate">
                  {match.title} · {marketTitle}
                </p>
              </div>

              <div className="px-4 pt-3 pb-2">
                <div className="relative">
                  <input
                    type="text"
                    value={userBookSearch}
                    onChange={(e) => setUserBookSearch(e.target.value)}
                    placeholder="Select User"
                    className="w-full pl-3 pr-9 py-2 rounded border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-400 bg-white shadow-inner placeholder:text-slate-400 font-sans"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
                </div>
              </div>

              <div className="px-4 pb-3 overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-black text-white font-bold">
                      <th className="px-3 py-2 text-left font-bold">User Name</th>
                      {runners.map((r) => (
                        <th key={r} className="px-3 py-2 text-center font-bold">
                          {r}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans font-bold">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={runners.length + 1} className="px-3 py-6 text-center text-slate-400 font-normal">
                          {distinctUsers.length === 0 ? 'No user bets placed on this market.' : 'No users match your search.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((uname) => (
                        <tr key={uname} className="hover:bg-slate-50 transition-colors">
                          <td className="px-3 py-2 text-slate-900 font-bold">{uname}</td>
                          {runners.map((r) => {
                            const val = computeUserRunnerPnl(uname, r);
                            return (
                              <td
                                key={r}
                                className={`px-3 py-2 text-center font-mono font-bold ${
                                  val >= 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'
                                }`}
                              >
                                {val.toFixed(2)}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                  {distinctUsers.length > 0 && (
                    <tfoot>
                      <tr className="bg-black text-white font-bold">
                        <td className="px-3 py-2 text-left font-bold">Total</td>
                        {totalsPerRunner.map((tot, idx) => (
                          <td
                            key={idx}
                            className={`px-3 py-2 text-center font-mono font-bold ${
                              tot >= 0 ? 'text-[#4ade80]' : 'text-white'
                            }`}
                          >
                            {tot.toFixed(2)}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setUserBookModalMarket(null)}
                  className="w-full py-2.5 rounded bg-[#3b2d24] hover:bg-[#2c221b] text-white font-bold text-xs uppercase tracking-widest transition-colors shadow-md active:scale-[0.99]"
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* BETS MODAL (Matches user screenshot image_36cae5f4.png) */}
      {betsModalMarket && (() => {
        const { match, title: marketTitle, bets: marketBets } = betsModalMarket;
        const openModalBets = marketBets.filter((b) => b.status === 'MATCHED' || b.status === 'OPEN');
        const isFancyModal =
          marketTitle.toLowerCase().includes('fancy') ||
          (openModalBets.length > 0 && openModalBets.every((b) => b.marketType === 'FANCY'));
        const extractSessionKeyClient = (runnerName: string) => {
          const raw = String(runnerName || '').replace(/\s+/g, ' ').trim();
          const parenMatch = raw.match(/^(.*?)\s*[\(\[]\s*(YES|NO)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*[\)\]]\s*$/i);
          if (parenMatch) return parenMatch[1].trim().toUpperCase();
          const trailMatch = raw.match(/^(.*?)\s*[\(\[]\s*(YES|NO)\s*[\)\]]\s*$/i);
          if (trailMatch) return trailMatch[1].trim().toUpperCase();
          return raw.toUpperCase();
        };
        const fancySessionKeys = isFancyModal
          ? Array.from(new Set(openModalBets.map((b) => extractSessionKeyClient(b.runnerName)).filter(Boolean)))
          : [];
        const activeSessionKey =
          fancySessionKeys.includes(modalSettleSessionKey) ? modalSettleSessionKey : fancySessionKeys[0] || '';
        const moRunnerChoices = Array.from(
          new Set([
            ...(match.runners || []).map((r) => r.name),
            ...(match.bmRunners || []).map((r) => r.name),
            ...openModalBets.map((b) => b.runnerName),
          ].filter(Boolean))
        );
        const activeWinner =
          modalSettleWinner && (modalSettleWinner === '__VOID__' || moRunnerChoices.includes(modalSettleWinner))
            ? modalSettleWinner
            : moRunnerChoices[0] || '__VOID__';

        const closeModalClean = () => {
          setBetsModalMarket(null);
          setModalSettleError('');
          setModalSettleInput('');
          setModalSettleSessionKey('');
          setModalSettleWinner('');
        };

        const runAutoCheckForMarket = async () => {
          if (!token || modalSettleBusy) return;
          setModalSettleBusy(true);
          setModalSettleError('');
          try {
            const r = await fetch('/api/admin/diamond/check-results', {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
            });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) {
              setModalSettleError(j.error || 'Auto result check failed.');
            } else {
              setAdminToast(
                `Checked ${j.checked ?? 0} match(es) · Settled ${j.settledBets ?? 0} bet(s).`
              );
              await loadOverview(token);
              await onBootstrapRefresh();
              if ((j.settledBets ?? 0) > 0) closeModalClean();
            }
          } finally {
            setModalSettleBusy(false);
          }
        };

        const runFancySettleForSession = async (outcomeValue: string) => {
          if (!token || !activeSessionKey || modalSettleBusy) return;
          setModalSettleBusy(true);
          setModalSettleError('');
          try {
            const res = await fetch(`/api/admin/matches/${match.id}/settle-fancy`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                sessionKey: activeSessionKey,
                outcome: outcomeValue,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setModalSettleError(data.error || 'Fancy settlement failed.');
            } else {
              setAdminToast(
                `Settled ${data.settledCount ?? 0} Fancy bet(s) on ${activeSessionKey} (${data.result}).`
              );
              await loadOverview(token);
              await onBootstrapRefresh();
              closeModalClean();
            }
          } finally {
            setModalSettleBusy(false);
          }
        };

        const runMoBmSettle = async (winnerValue: string) => {
          if (!token || !winnerValue || modalSettleBusy) return;
          setModalSettleBusy(true);
          setModalSettleError('');
          try {
            const res = await fetch(`/api/admin/matches/${match.id}/settle-all`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ winnerRunner: winnerValue }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setModalSettleError(data.error || 'Market settlement failed.');
            } else {
              setAdminToast(
                `Settled ${data.settledCount ?? 0} bet(s) on ${match.title} (${
                  winnerValue === '__VOID__' ? 'VOID' : winnerValue
                }).`
              );
              await loadOverview(token);
              await onBootstrapRefresh();
              closeModalClean();
            }
          } finally {
            setModalSettleBusy(false);
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
              <div className="bg-[#0b0b0b] text-white px-4 py-3 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-white">
                    Market Bets Breakdown · {marketTitle}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-xl">
                    {match.title} · {marketBets.length} bet(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModalClean}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-black text-white font-bold select-none text-[11px]">
                      <th className="px-3 py-2.5">Username</th>
                      <th className="px-3 py-2.5">Place Date</th>
                      <th className="px-3 py-2.5">Market Type</th>
                      <th className="px-3 py-2.5">Market</th>
                      <th className="px-3 py-2.5">Bet Type</th>
                      <th className="px-3 py-2.5 text-right">Odds</th>
                      <th className="px-3 py-2.5 text-right">Stake</th>
                      <th className="px-3 py-2.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/40 text-xs">
                    {marketBets.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-3 py-8 text-center text-slate-500 font-medium">
                          No bets found for this market.
                        </td>
                      </tr>
                    ) : (
                      marketBets.map((b) => {
                        const isBack = b.side === 'BACK';
                        const rowBg = isBack ? 'bg-[#cfe8ff] text-slate-900' : 'bg-[#ffccd5] text-slate-900';
                        const placeDateFormatted = b.placedAt
                          ? new Date(b.placedAt).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true,
                            })
                          : '-';
                        return (
                          <tr key={b.id} className={`${rowBg} font-medium`}>
                            <td className="px-3 py-2 font-bold text-slate-900">{b.username}</td>
                            <td className="px-3 py-2 text-slate-800 whitespace-nowrap">{placeDateFormatted}</td>
                            <td className="px-3 py-2 font-mono font-bold uppercase text-[11px]">{b.marketType}</td>
                            <td className="px-3 py-2 font-bold truncate max-w-[200px]" title={b.runnerName}>
                              {b.runnerName}
                            </td>
                            <td className="px-3 py-2 font-bold">{isBack ? 'Back' : 'Lay'}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold">{b.odds.toFixed(2)}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold">{b.stake.toFixed(2)}</td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminToast(`Bet ${b.id} on ${b.runnerName} flagged: Stake ${b.stake} @ ${b.odds} (${b.username})`);
                                }}
                                className="px-2.5 py-1 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-bold tracking-wide shadow-sm transition-colors uppercase"
                              >
                                ALERT
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {isAdminRoot && openModalBets.length > 0 && (
                <div className="px-3 py-2.5 bg-slate-100 border-t border-slate-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      Settle Market Exposure ({openModalBets.length} open)
                    </span>
                    <button
                      type="button"
                      disabled={modalSettleBusy}
                      onClick={() => { void runAutoCheckForMarket(); }}
                      className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-60"
                    >
                      {modalSettleBusy ? 'Processing...' : 'Check Diamond Result'}
                    </button>
                  </div>
                  {isFancyModal ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {fancySessionKeys.length > 1 && (
                        <select
                          value={activeSessionKey}
                          onChange={(e) => setModalSettleSessionKey(e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-900 font-semibold text-[11px]"
                        >
                          {fancySessionKeys.map((sk) => (
                            <option key={sk} value={sk}>{sk}</option>
                          ))}
                        </select>
                      )}
                      {fancySessionKeys.length === 1 && (
                        <span className="px-2 py-1 rounded bg-white border border-slate-300 font-mono text-[11px] font-bold text-slate-800">
                          {activeSessionKey}
                        </span>
                      )}
                      <input
                        type="text"
                        value={modalSettleInput}
                        onChange={(e) => setModalSettleInput(e.target.value)}
                        placeholder="Final score (e.g. 4)"
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 font-mono text-[11px] w-36"
                      />
                      <button
                        type="button"
                        disabled={modalSettleBusy || !modalSettleInput.trim()}
                        onClick={() => { void runFancySettleForSession(modalSettleInput.trim()); }}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-60"
                      >
                        Settle Score
                      </button>
                      <button
                        type="button"
                        disabled={modalSettleBusy}
                        onClick={() => { void runFancySettleForSession('YES'); }}
                        className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold disabled:opacity-60"
                      >
                        YES
                      </button>
                      <button
                        type="button"
                        disabled={modalSettleBusy}
                        onClick={() => { void runFancySettleForSession('NO'); }}
                        className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold disabled:opacity-60"
                      >
                        NO
                      </button>
                      <button
                        type="button"
                        disabled={modalSettleBusy}
                        onClick={() => { void runFancySettleForSession('__VOID__'); }}
                        className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold disabled:opacity-60"
                      >
                        VOID Session
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={activeWinner}
                        onChange={(e) => setModalSettleWinner(e.target.value)}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-900 font-semibold text-[11px]"
                      >
                        {moRunnerChoices.map((rn) => (
                          <option key={rn} value={rn}>{rn}</option>
                        ))}
                        <option value="__VOID__">VOID / Cancel Market</option>
                      </select>
                      <button
                        type="button"
                        disabled={modalSettleBusy || !activeWinner}
                        onClick={() => { void runMoBmSettle(activeWinner); }}
                        className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-60"
                      >
                        Settle Market
                      </button>
                    </div>
                  )}
                  {modalSettleError && (
                    <div className="text-[11px] font-semibold text-rose-700">{modalSettleError}</div>
                  )}
                </div>
              )}

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={closeModalClean}
                  className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
