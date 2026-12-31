import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Compass,
  Copy,
  Crown,
  Dice5,
  Download,
  Eye,
  EyeOff,
  FileText,
  Gamepad2,
  Gift,
  HandCoins,
  History,
  Home,
  Image as ImageIcon,
  Info,
  KeyRound,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Monitor,
  Phone,
  PiggyBank,
  Pin,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type {
  AccountPublic,
  BetnexCatalogGame,
  BetnexProviderItem,
  BetRecord,
  ClientExchangeBootstrap,
  DepositWithdrawRequest,
  DiamondCasinoGameItem,
  ExtraExchangeMarket,
  FancyLine,
  LedgerEntry,
  MatchMarket,
  OddsRunner,
  PaymentAccountDetails,
  SportKey,
} from '../types';
import { useDoubleFingerBack } from '../hooks/useDoubleFingerBack';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ChangePasswordModal, ForcedPasswordChangeScreen, ProfileSettingsModal } from './SecurityModals';
import { PROMO_IMAGES } from './SportArtwork';
import { WinzillLogo } from './WinzillLogo';

const DEFAULT_BUTTON_VALUES = [100, 500, 1000, 2000, 5000, 10000, 25000, 50000];

function sanitizeExternalHref(raw?: string | null, allowRelative = false): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (allowRelative && val.startsWith('/') && !val.startsWith('//')) return val;
  if (/^https?:\/\//i.test(val)) return val;
  if (
    /^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|walink\.me|wa\.link|t\.me|telegram\.me|telegram\.dog|instagram\.com|www\.instagram\.com|bit\.ly|www\.)\//i.test(
      val
    )
  ) {
    return `https://${val}`;
  }
  return '';
}

function sanitizeTelHref(phone?: string | null): string {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (cleaned.replace(/\D/g, '').length < 6) return '';
  return `tel:${cleaned}`;
}

function renderTeamFlagBadge(name?: string, fallback = 'T1') {
  const raw = String(name || '').trim();
  const up = raw.toUpperCase();
  const code = (() => {
    if (/SOUTH\s*AFRICA|\bRSA\b|\bSA\s*W\b|\bSA\b/.test(up)) return 'SA';
    if (/\bINDIA\b|\bIND\b/.test(up)) return 'IND';
    if (/\bAUSTRALIA\b|\bAUS\b/.test(up)) return 'AUS';
    if (/\bENGLAND\b|\bENG\b/.test(up)) return 'ENG';
    if (/\bPAKISTAN\b|\bPAK\b/.test(up)) return 'PAK';
    if (/SRI\s*LANKA|\bSL\b/.test(up)) return 'SL';
    if (/NEW\s*ZEALAND|\bNZ\b/.test(up)) return 'NZ';
    if (/BANGLADESH|\bBAN\b/.test(up)) return 'BAN';
    if (/AFGHANISTAN|\bAFG\b/.test(up)) return 'AFG';
    if (/WEST\s*INDIES|\bWI\b/.test(up)) return 'WI';
    if (/IRELAND|\bIRE\b/.test(up)) return 'IRE';
    if (/ZIMBABWE|\bZIM\b/.test(up)) return 'ZIM';
    if (/NETHERLAND|\bNED\b/.test(up)) return 'NED';
    if (/SCOTLAND|\bSCO\b/.test(up)) return 'SCO';
    if (/NEPAL|\bNEP\b/.test(up)) return 'NEP';
    if (/\bUAE\b/.test(up)) return 'UAE';
    return '';
  })();

  if (code === 'SA') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="12" fill="#e03c31" />
        <rect y="12" width="36" height="12" fill="#001489" />
        <path d="M0,0 L16,12 L0,24 Z" fill="#ffb81c" />
        <path d="M0,3 L12,12 L0,21 Z" fill="#000" />
        <path d="M0,0 L4,0 L18,10 L36,10 L36,14 L18,14 L4,24 L0,24 L13,12 Z" fill="#007749" stroke="#fff" strokeWidth="1.2" />
      </svg>
    );
  }
  if (code === 'IND') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="8" fill="#ff9933" />
        <rect y="8" width="36" height="8" fill="#ffffff" />
        <rect y="16" width="36" height="8" fill="#138808" />
        <circle cx="18" cy="12" r="2.7" fill="none" stroke="#000080" strokeWidth="0.9" />
        <circle cx="18" cy="12" r="0.8" fill="#000080" />
      </svg>
    );
  }
  if (code === 'PAK') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#01411c" />
        <rect width="9" height="24" fill="#ffffff" />
        <circle cx="22.5" cy="12" r="5.5" fill="#ffffff" />
        <circle cx="24.5" cy="11" r="4.8" fill="#01411c" />
      </svg>
    );
  }
  if (code === 'AUS') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#00008b" />
        <rect width="16" height="12" fill="#012169" />
        <path d="M0,6 H16 M8,0 V12" stroke="#fff" strokeWidth="2.4" />
        <path d="M0,6 H16 M8,0 V12" stroke="#e4002b" strokeWidth="1.2" />
        <circle cx="27" cy="6" r="1.4" fill="#fff" />
        <circle cx="24" cy="14" r="1.4" fill="#fff" />
        <circle cx="30" cy="17" r="1.4" fill="#fff" />
        <circle cx="9" cy="18" r="1.8" fill="#fff" />
      </svg>
    );
  }
  if (code === 'ENG') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#ffffff" />
        <path d="M0,12 H36 M18,0 V24" stroke="#cf142b" strokeWidth="4" />
      </svg>
    );
  }
  if (code === 'BAN') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#006a4e" />
        <circle cx="16" cy="12" r="6" fill="#f42a41" />
      </svg>
    );
  }
  if (code === 'NZ') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#00247d" />
        <rect width="16" height="12" fill="#012169" />
        <path d="M0,6 H16 M8,0 V12" stroke="#fff" strokeWidth="2.2" />
        <path d="M0,6 H16 M8,0 V12" stroke="#cc142b" strokeWidth="1.1" />
        <circle cx="27" cy="6" r="1.4" fill="#cc142b" stroke="#fff" strokeWidth="0.6" />
        <circle cx="25" cy="15" r="1.4" fill="#cc142b" stroke="#fff" strokeWidth="0.6" />
        <circle cx="30" cy="12" r="1.4" fill="#cc142b" stroke="#fff" strokeWidth="0.6" />
      </svg>
    );
  }
  if (code === 'SL') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="36" height="24" fill="#ffbe29" />
        <rect x="2" y="2" width="6" height="20" fill="#00534e" />
        <rect x="8" y="2" width="6" height="20" fill="#eb7400" />
        <rect x="16" y="2" width="18" height="20" fill="#8d153a" />
      </svg>
    );
  }
  if (code === 'WI') {
    return (
      <span className="w-8 h-5 rounded-[2px] bg-[#7b0041] border border-amber-300/60 text-amber-200 text-[9px] font-extrabold flex items-center justify-center shrink-0">
        WI
      </span>
    );
  }
  if (code === 'AFG') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="12" height="24" fill="#000000" />
        <rect x="12" width="12" height="24" fill="#bf0000" />
        <rect x="24" width="12" height="24" fill="#009900" />
      </svg>
    );
  }
  if (code === 'IRE') {
    return (
      <svg viewBox="0 0 36 24" className="w-8 h-5 rounded-[2px] shadow-sm shrink-0 border border-white/15" aria-hidden="true">
        <rect width="12" height="24" fill="#169b62" />
        <rect x="12" width="12" height="24" fill="#ffffff" />
        <rect x="24" width="12" height="24" fill="#ff883e" />
      </svg>
    );
  }
  const letters = (code || raw.replace(/[^a-zA-Z]/g, '').slice(0, 3) || fallback).toUpperCase();
  return (
    <span className="w-8 h-5 rounded-[2px] bg-gradient-to-br from-[#0284c7] to-[#0f3d56] border border-sky-300/40 text-white text-[9px] font-extrabold flex items-center justify-center tracking-tight shrink-0">
      {letters}
    </span>
  );
}

interface ClientExchangeProps {
  bootstrap: ClientExchangeBootstrap;
  clientAccount: AccountPublic | null;
  clientBets: BetRecord[];
  clientLedger: LedgerEntry[];
  clientDwRequests: DepositWithdrawRequest[];
  branchPaymentDetails: PaymentAccountDetails | null;
  branchPaymentAccounts?: PaymentAccountDetails[];
  supportContact?: { phone: string; whatsappUrl: string } | null;
  onClientAuthSuccess: (token: string, account: AccountPublic) => void;
  onClientAccountPatched?: (account: AccountPublic) => void;
  onRefreshClientData: () => Promise<void>;
  onRefreshBootstrap?: (forceRefresh?: boolean) => Promise<void> | void;
  onClientLogout: () => void;
  authToken: string | null;
  initialAuthModal?: 'login' | 'signup' | null;
}

interface BetSlipSelection {
  match: MatchMarket;
  runner: OddsRunner;
  side: 'BACK' | 'LAY';
  odds: number;
  initialOdds: number;
  marketType: 'MO' | 'BM' | 'FANCY';
  marketId?: string;
  selectionId?: string;
  marketTitle?: string;
  marketRunners?: OddsRunner[];
  minStake?: number;
  maxStake?: number;
}

type BottomNavTab = 'sportsbook' | 'inplay' | 'home' | 'casino' | 'preferences';

const SPORT_LABELS: Record<SportKey, string> = {
  cricket: 'Cricket',
  football: 'Football',
  tennis: 'Tennis',
  horserace: 'Horserace',
  greyhound: 'Greyhound',
  baseball: 'Baseball',
  basketball: 'Basketball',
  binary: 'Binary',
  casino: 'Live Casino',
  fantasy: 'Fantasy Sports',
};

export const ClientExchange: React.FC<ClientExchangeProps> = ({
  bootstrap,
  clientAccount,
  clientBets,
  clientLedger,
  clientDwRequests,
  branchPaymentDetails,
  branchPaymentAccounts = [],
  supportContact = null,
  onClientAuthSuccess,
  onClientAccountPatched,
  onRefreshClientData,
  onRefreshBootstrap,
  onClientLogout,
  authToken,
  initialAuthModal = null,
}) => {
  const pwa = usePWAInstall();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeBottomTab, setActiveBottomTabState] = useState<BottomNavTab>('home');
  const [tabHistory, setTabHistory] = useState<BottomNavTab[]>([]);
  const setActiveBottomTab = (next: BottomNavTab) => {
    if (activeBottomTab !== next) {
      setTabHistory((prev) => [...prev.slice(-15), activeBottomTab]);
      setActiveBottomTabState(next);
    }
  };
  const [selectedSport, setSelectedSport] = useState<'all' | 'inplay' | SportKey>('all');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'betslip' | 'openbets'>('betslip');
  const [oneClickEnabled, setOneClickEnabled] = useState(false);
  const [oneClickStake, setOneClickStake] = useState<number>(1000);
  const [cashoutBusyId, setCashoutBusyId] = useState<string | null>(null);
  const [betSlip, setBetSlip] = useState<BetSlipSelection | null>(null);
  const [stake, setStake] = useState<number>(1000);
  const [betSubmitting, setBetSubmitting] = useState(false);
  const [betFeedback, setBetFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Client Login / New ID Signup Modal
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(initialAuthModal);
  const [authUsername, setAuthUsername] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPassword, setAuthShowPassword] = useState(false);
  const [loginForgotOpen, setLoginForgotOpen] = useState(false);
  const [authBranchCode, setAuthBranchCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('ref') || params.get('code') || '').trim().toUpperCase().slice(0, 32);
  });
  const [copiedAffiliateUrl, setCopiedAffiliateUrl] = useState(false);
  const [authCountryCode, setAuthCountryCode] = useState('+91');
  const [authPhone, setAuthPhone] = useState('');
  const [authOtpCode, setAuthOtpCode] = useState('');
  const [authOtpSent, setAuthOtpSent] = useState(false);
  const [authOtpBusy, setAuthOtpBusy] = useState(false);
  const [authOtpStatus, setAuthOtpStatus] = useState('');
  const [authUsernameCheck, setAuthUsernameCheck] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken' | 'invalid';
    message?: string;
  }>({ status: 'idle' });
  const [authPhoneCheck, setAuthPhoneCheck] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken' | 'invalid';
    message?: string;
  }>({ status: 'idle' });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (authModalMode !== 'signup') {
      setAuthUsernameCheck({ status: 'idle' });
      return;
    }
    const clean = authUsername.trim().toLowerCase();
    if (!clean) {
      setAuthUsernameCheck({ status: 'idle' });
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      setAuthUsernameCheck({
        status: 'invalid',
        message: 'Username must be 3-24 lowercase letters, numbers, or underscores.',
      });
      return;
    }
    const controller = new AbortController();
    setAuthUsernameCheck({ status: 'checking' });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/client/auth/check-username?username=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { available?: boolean; error?: string };
        if (!res.ok || !data.available) {
          setAuthUsernameCheck({
            status: 'taken',
            message:
              data.error ||
              'This username is already taken. Once an ID is created with a username, it cannot be used again.',
          });
        } else {
          setAuthUsernameCheck({ status: 'available', message: 'Username available' });
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setAuthUsernameCheck({ status: 'idle' });
        }
      }
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [authModalMode, authUsername]);

  useEffect(() => {
    if (authModalMode !== 'signup') {
      setAuthPhoneCheck({ status: 'idle' });
      return;
    }
    const digits = authPhone.replace(/\D/g, '');
    if (!digits) {
      setAuthPhoneCheck({ status: 'idle' });
      return;
    }
    const isComplete =
      authCountryCode === '+91' ? /^[6-9]\d{9}$/.test(digits) : digits.length >= 8 && digits.length <= 15;
    if (!isComplete) {
      setAuthPhoneCheck({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setAuthPhoneCheck({ status: 'checking' });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/client/auth/check-availability?countryCode=${encodeURIComponent(authCountryCode)}&phone=${encodeURIComponent(digits)}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as { phoneAvailable?: boolean; phoneError?: string };
        if (!res.ok || data.phoneAvailable === false) {
          setAuthPhoneCheck({
            status: 'taken',
            message:
              data.phoneError ||
              'This mobile number is already registered with another ID and cannot be used again.',
          });
        } else {
          setAuthPhoneCheck({ status: 'available', message: 'Mobile number available' });
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setAuthPhoneCheck({ status: 'idle' });
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [authModalMode, authCountryCode, authPhone]);

  // Deposit / Withdraw Modal & Saved Withdraw Bank Accounts (IMPS/NEFT)
  const [dwModalOpen, setDwModalOpen] = useState<'DEPOSIT' | 'WITHDRAW' | null>(null);
  const [dwAmount, setDwAmount] = useState<number>(5000);
  const [dwMethod, setDwMethod] = useState<'UPI' | 'BANK' | 'CASH'>('UPI');
  const [dwReference, setDwReference] = useState('');
  const [dwSlipImage, setDwSlipImage] = useState('');
  const [dwStatusMsg, setDwStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dwSubmitting, setDwSubmitting] = useState(false);
  const [copiedPaymentField, setCopiedPaymentField] = useState<string | null>(null);
  const [clientSlipPreview, setClientSlipPreview] = useState<{ reference: string; slipImage: string } | null>(null);
  const [selectedPaymentIdx, setSelectedPaymentIdx] = useState<number>(0);

  const savedWithdrawAccounts = useMemo(
    () => (Array.isArray(clientAccount?.savedWithdrawAccounts) ? clientAccount.savedWithdrawAccounts : []),
    [clientAccount?.savedWithdrawAccounts]
  );
  const [selectedWithdrawBankId, setSelectedWithdrawBankId] = useState<string>('');
  const [wdrBankFormMode, setWdrBankFormMode] = useState<'saved' | 'new'>('new');
  const [wdrAccountNumber, setWdrAccountNumber] = useState('');
  const [wdrIfscCode, setWdrIfscCode] = useState('');
  const [wdrAccountHolder, setWdrAccountHolder] = useState('');
  const [wdrBankName, setWdrBankName] = useState('');
  const [wdrSaveToAccountList, setWdrSaveToAccountList] = useState(true);
  const [wdrBankSaving, setWdrBankSaving] = useState(false);
  const [wdrBankBusyId, setWdrBankBusyId] = useState<string | null>(null);
  const [wdrCreatePassword, setWdrCreatePassword] = useState('');
  const [wdrCreatePasswordShow, setWdrCreatePasswordShow] = useState(false);
  const [wdrSubmitPassword, setWdrSubmitPassword] = useState('');
  const [wdrSubmitPasswordShow, setWdrSubmitPasswordShow] = useState(false);
  const [matchDetailTab, setMatchDetailTab] = useState<'ODDS' | 'BETS'>('ODDS');
  const [matchFancyMode, setMatchFancyMode] = useState<'FANCY' | 'PREMIUM'>('FANCY');
  const [matchFancyCat, setMatchFancyCat] = useState<string>('ALL');
  const [changeWdrPwOpen, setChangeWdrPwOpen] = useState(false);
  const [wdrOldPw, setWdrOldPw] = useState('');
  const [wdrNewPw, setWdrNewPw] = useState('');
  const [wdrConfirmPw, setWdrConfirmPw] = useState('');
  const [wdrPwShow, setWdrPwShow] = useState(false);
  const [wdrPwBusy, setWdrPwBusy] = useState(false);
  const [wdrPwError, setWdrPwError] = useState('');
  const prevOddsTickRef = useRef<Map<string, string>>(new Map());
  const [flashedOddsKeys, setFlashedOddsKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (savedWithdrawAccounts.length === 0) {
      setSelectedWithdrawBankId('');
      setWdrBankFormMode('new');
    } else if (!selectedWithdrawBankId || !savedWithdrawAccounts.some((a) => a.id === selectedWithdrawBankId)) {
      setSelectedWithdrawBankId(savedWithdrawAccounts[0].id);
    }
  }, [savedWithdrawAccounts, selectedWithdrawBankId]);

  useEffect(() => {
    if (dwModalOpen === 'WITHDRAW') {
      setWdrBankFormMode(savedWithdrawAccounts.length > 0 ? 'saved' : 'new');
    }
  }, [dwModalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePaymentAccounts = useMemo(
    () =>
      branchPaymentAccounts.length > 0
        ? branchPaymentAccounts
        : branchPaymentDetails
        ? [branchPaymentDetails]
        : [],
    [branchPaymentAccounts, branchPaymentDetails]
  );
  const activePayment =
    activePaymentAccounts[Math.min(selectedPaymentIdx, Math.max(0, activePaymentAccounts.length - 1))] || null;
  const depositMinAmount =
    activePayment?.minAmount && activePayment.minAmount > 0 ? activePayment.minAmount : 100;
  const depositMaxAmount =
    activePayment?.maxAmount && activePayment.maxAmount > 0 ? activePayment.maxAmount : undefined;

  const compressClientSlipImage = (file: File, maxDim = 900, quality = 0.78): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read payment slip file.'));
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

  const copyPaymentField = (label: string, val: string) => {
    if (!val || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedPaymentField(label);
      setTimeout(() => setCopiedPaymentField(null), 1800);
    }).catch(() => {});
  };

  const [demoLoginLoading, setDemoLoginLoading] = useState(false);

  // BETNEX Live Casino State (Category-wise Catalog & Embedded Game Session)
  const [activeBetnexSession, setActiveBetnexSession] = useState<{
    url: string;
    providerName: string;
    gameID: number | string;
    gameName?: string;
  } | null>(null);
  const [pendingBetnexGame, setPendingBetnexGame] = useState<BetnexCatalogGame | null>(null);
  const [betnexConfigured, setBetnexConfigured] = useState<boolean>(false);
  const [betnexProviders, setBetnexProviders] = useState<BetnexProviderItem[]>([]);
  const [betnexSelectedProvider, setBetnexSelectedProvider] = useState<string>('ALL');
  const [betnexSelectedCategory, setBetnexSelectedCategory] = useState<string>('ALL');
  const [betnexCategories, setBetnexCategories] = useState<Array<{ key: string; label: string; count: number }>>([]);
  const [betnexGames, setBetnexGames] = useState<BetnexCatalogGame[]>([]);
  const [betnexGamesLoading, setBetnexGamesLoading] = useState<boolean>(false);
  const [betnexSearch, setBetnexSearch] = useState<string>('');
  const [betnexVisibleCount, setBetnexVisibleCount] = useState<number>(36);
  const [betnexLaunching, setBetnexLaunching] = useState<boolean>(false);
  const [betnexLaunchError, setBetnexLaunchError] = useState<string>('');
  const [recentCasinoGames, setRecentCasinoGames] = useState<BetnexCatalogGame[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('wz_recent_casino_games');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 18) : [];
    } catch {
      return [];
    }
  });
  const [featuredHomeGames, setFeaturedHomeGames] = useState<BetnexCatalogGame[]>([]);
  const [featuredHomeLoading, setFeaturedHomeLoading] = useState<boolean>(false);
  const [featuredTotalGames, setFeaturedTotalGames] = useState<number>(0);

  useEffect(() => {
    if (!authToken || !activeBetnexSession) return;
    void onRefreshClientData();
    const timer = window.setInterval(() => {
      void onRefreshClientData();
    }, 2500);
    const handleFocusRefresh = () => {
      if (document.visibilityState === 'visible') {
        void onRefreshClientData();
      }
    };
    const handleIframeMessage = (ev: MessageEvent) => {
      const d = ev.data;
      const action =
        typeof d === 'string'
          ? d.toLowerCase()
          : d && typeof d === 'object'
          ? String((d as Record<string, unknown>).action || (d as Record<string, unknown>).type || '').toLowerCase()
          : '';
      if (
        action === 'close' ||
        action === 'exit' ||
        action === 'exit_game' ||
        action === 'gohome' ||
        action === 'home' ||
        action === 'backtolobby'
      ) {
        setActiveBetnexSession(null);
        void onRefreshClientData();
      }
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    window.addEventListener('message', handleIframeMessage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
      window.removeEventListener('message', handleIframeMessage);
    };
  }, [authToken, activeBetnexSession, onRefreshClientData]);

  useEffect(() => {
    let active = true;
    fetch('/api/client/betnex/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            providers?: BetnexProviderItem[];
            error?: string;
          } | null
        ) => {
          if (!active || !data) return;
          setBetnexConfigured(Boolean(data.configured));
          setBetnexProviders(Array.isArray(data.providers) ? data.providers : []);
          if (data.error && (!Array.isArray(data.providers) || data.providers.length === 0)) {
            setBetnexLaunchError(data.error);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBottomTab]);

  useEffect(() => {
    let active = true;
    setFeaturedHomeLoading(true);
    fetch('/api/client/betnex/featured')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            totalGames?: number;
            games?: BetnexCatalogGame[];
            error?: string;
          } | null
        ) => {
          if (!active || !data) return;
          if (data.configured) setBetnexConfigured(true);
          if (typeof data.totalGames === 'number') setFeaturedTotalGames(data.totalGames);
          const list = Array.isArray(data.games) ? data.games : [];
          setFeaturedHomeGames(list);
          if (data.error && list.length === 0) setBetnexLaunchError(data.error);
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setFeaturedHomeLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!betnexConfigured) return;
    if (activeBottomTab !== 'casino' && !(activeBottomTab === 'home' && betnexGames.length === 0)) {
      return;
    }
    if (activeBottomTab === 'casino' && (betnexSelectedProvider === 'RECENT' || betnexSelectedProvider === 'DIAMOND_LIVE')) {
      setBetnexGamesLoading(false);
      return;
    }
    let active = true;
    setBetnexGamesLoading(true);
    setBetnexLaunchError('');
    const targetProv = activeBottomTab === 'casino' ? (betnexSelectedProvider || 'ALL') : 'ALL';
    fetch(`/api/client/betnex/games?provider=${encodeURIComponent(targetProv)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            games?: BetnexCatalogGame[];
            categories?: Array<{ key: string; label: string; count: number }>;
            error?: string;
          } | null
        ) => {
          if (!active || !data) return;
          const loadedGames = Array.isArray(data.games) ? data.games : [];
          setBetnexGames(loadedGames);
          setBetnexCategories(Array.isArray(data.categories) ? data.categories : []);
          if (data.error && loadedGames.length === 0) {
            setBetnexLaunchError(data.error);
          }
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setBetnexGamesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [betnexConfigured, betnexSelectedProvider, activeBottomTab]);

  const betnexSearchedGames = useMemo(() => {
    const q = betnexSearch.trim().toLowerCase();
    const filtered = !q
      ? betnexGames
      : betnexGames.filter(
          (g) =>
            g.name.toLowerCase().includes(q) ||
            g.type.toLowerCase().includes(q) ||
            (g.category || '').toLowerCase().includes(q) ||
            (g.providerName || g.provider).toLowerCase().includes(q)
        );
    const seenNames = new Set<string>();
    const unique: BetnexCatalogGame[] = [];
    for (const g of filtered) {
      const canon = (g.name || '')
        .toLowerCase()
        .replace(/\bmac\s*88\b/g, '')
        .replace(/\blive\b/g, '')
        .replace(/[^a-z0-9]/g, '');
      const key = canon || `${g.provider}-${g.id}`;
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      unique.push(g);
    }
    return unique;
  }, [betnexGames, betnexSearch]);

  const betnexActiveCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of betnexSearchedGames) {
      const cat = g.category || g.type || 'Slots';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    const orderedKeys = [
      'Live Casino',
      'Crash & Instant',
      'Slots',
      'Table & Cards',
      'Fishing & Arcade',
      'Bingo & Lottery',
      'Sports & Virtual',
    ];
    const extras = Array.from(counts.keys()).filter((k) => !orderedKeys.includes(k));
    const list: Array<{ key: string; label: string; count: number }> = [];
    for (const key of [...orderedKeys, ...extras]) {
      const count = counts.get(key) || 0;
      if (count > 0) list.push({ key, label: key, count });
    }
    if (list.length === 0 && betnexCategories.length > 0 && !betnexSearch.trim()) {
      return betnexCategories;
    }
    return list;
  }, [betnexSearchedGames, betnexCategories, betnexSearch]);

  const filteredBetnexGames = useMemo(() => {
    if (!betnexSelectedCategory || betnexSelectedCategory === 'ALL') {
      return betnexSearchedGames;
    }
    return betnexSearchedGames.filter(
      (g) => (g.category || g.type || 'Slots').toLowerCase() === betnexSelectedCategory.toLowerCase()
    );
  }, [betnexSearchedGames, betnexSelectedCategory]);

  const groupedBetnexCategories = useMemo(() => {
    return betnexActiveCategories.map((cat) => ({
      ...cat,
      games: betnexSearchedGames.filter(
        (g) => (g.category || g.type || 'Slots').toLowerCase() === cat.key.toLowerCase()
      ),
    }));
  }, [betnexActiveCategories, betnexSearchedGames]);

  const popularHomeGames = useMemo(() => {
    const sourceList = featuredHomeGames.length > 0 ? featuredHomeGames : betnexGames;
    if (sourceList.length === 0) return [];
    if (featuredHomeGames.length > 0) return featuredHomeGames.slice(0, 16);
    const buckets: Array<{ match: (n: string) => boolean; limit: number }> = [
      { match: (n) => n.includes('teen patti') || n.includes('teenpatti') || n.includes('3 patti'), limit: 3 },
      { match: (n) => n.includes('dragon tiger') || n.includes('dragontiger'), limit: 3 },
      { match: (n) => n.includes('andar bahar') || n.includes('andarbahar'), limit: 3 },
      { match: (n) => n.includes('aviator') || n.includes('air jet') || n.includes('jetx'), limit: 2 },
      { match: (n) => n.includes('lucky 7') || n.includes('lucky7'), limit: 2 },
      { match: (n) => n.includes('roulette'), limit: 2 },
      { match: (n) => n.includes('baccarat'), limit: 1 },
      { match: (n) => n.includes('blackjack'), limit: 1 },
      { match: (n) => n.includes('mines') || n.includes('plinko'), limit: 1 },
      { match: (n) => n.includes('poker'), limit: 1 },
    ];
    const picked: BetnexCatalogGame[] = [];
    const usedIds = new Set<string>();
    const add = (g: BetnexCatalogGame) => {
      if (usedIds.has(g.id) || picked.length >= 16) return;
      usedIds.add(g.id);
      picked.push(g);
    };
    for (const bucket of buckets) {
      let count = 0;
      for (const g of sourceList) {
        if (count >= bucket.limit || picked.length >= 16) break;
        const lower = (g.name || '').toLowerCase();
        if (!usedIds.has(g.id) && bucket.match(lower)) {
          add(g);
          count += 1;
        }
      }
    }
    for (const g of sourceList) {
      if (picked.length >= 16) break;
      const cat = (g.category || '').toLowerCase();
      if (cat.includes('live') || cat.includes('crash')) add(g);
    }
    for (const g of sourceList) {
      if (picked.length >= 16) break;
      add(g);
    }
    return picked;
  }, [featuredHomeGames, betnexGames]);

  const homeCasinoShowcase = useMemo(() => {
    const source = betnexGames.length > 0 ? betnexGames : featuredHomeGames;
    if (source.length === 0) return [];
    const scoreGame = (g: BetnexCatalogGame): number => {
      const n = (g.name || '').toLowerCase();
      const p = (g.providerName || g.provider || '').toLowerCase();
      const c = (g.category || g.type || '').toLowerCase();
      let s = 0;
      if (p.includes('mac88') || p.includes('mac 88') || n.includes('mac88')) s += 100;
      if (n.includes('teen patti') || n.includes('teenpatti') || n.includes('3 patti')) s += 80;
      if (n.includes('dragon tiger') || n.includes('dragontiger') || n.includes('dtl')) s += 78;
      if (n.includes('andar bahar') || n.includes('andarbahar')) s += 70;
      if (n.includes('lucky 7') || n.includes('lucky7') || n.includes('7up')) s += 65;
      if (n.includes('aviator') || n.includes('jetx') || n.includes('mines')) s += 60;
      if (n.includes('roulette') || n.includes('baccarat') || n.includes('blackjack')) s += 55;
      if (c.includes('live') || c.includes('table') || c.includes('card')) s += 20;
      return s;
    };
    const canonName = (raw: string): string =>
      raw
        .toLowerCase()
        .replace(/\bmac\s*88\b/g, '')
        .replace(/\blive\b/g, '')
        .replace(/[^a-z0-9]/g, '');

    // Sort first so the highest-priority version (e.g. MAC88) wins when deduplicating by name
    const sorted = [...source].sort((a, b) => scoreGame(b) - scoreGame(a));
    const seenKeys = new Set<string>();
    const deduped: BetnexCatalogGame[] = [];
    for (const g of sorted) {
      const ck = canonName(g.name || '') || `${g.provider}-${g.id}`;
      if (seenKeys.has(ck)) continue;
      seenKeys.add(ck);
      deduped.push(g);
    }
    return deduped;
  }, [betnexGames, featuredHomeGames]);

  const isVirtualMatch = (m: MatchMarket): boolean => {
    const hay = `${m.title} ${m.league}`.toLowerCase();
    return (
      hay.includes('virtual') ||
      hay.includes(' srl') ||
      hay.includes('simulated') ||
      hay.includes('e-cricket') ||
      hay.includes('efootball') ||
      hay.includes('cyber') ||
      /\bt10\s+vs\.?\s+/.test(hay) ||
      /\bt10\s+xi\b|\bt5\s+xi\b|\bdim\s+cricket\b|\b\(e\)\b/.test(hay) ||
      /\bso\s+v\b/.test(hay)
    );
  };

  const getBetnexCategoryIcon = (catKey: string): React.ComponentType<{ className?: string }> => {
    const k = catKey.toLowerCase();
    if (k.includes('live')) return Crown;
    if (k.includes('crash')) return Zap;
    if (k.includes('slot')) return Sparkles;
    if (k.includes('table') || k.includes('card')) return Dice5;
    if (k.includes('fish') || k.includes('arcade')) return CircleDot;
    return Trophy;
  };

  const handleLaunchBetnexGame = async (game: BetnexCatalogGame, tokenOverride?: string) => {
    setBetnexLaunchError('');
    const effectiveToken = tokenOverride || authToken;
    if (!effectiveToken || (!clientAccount && !tokenOverride)) {
      setPendingBetnexGame(game);
      setAuthModalMode('login');
      return;
    }
    setBetnexLaunching(true);
    try {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const resp = await fetch('/api/client/betnex/launch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({
          gameId: game.id,
          provider: game.provider,
          platform: isMobile ? 2 : 1,
          homeUrl:
            typeof window !== 'undefined'
              ? `${window.location.origin}${window.location.pathname}`
              : undefined,
          lang: 'en',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        gameName?: string;
        provider?: string;
        error?: string;
      };
      if (!resp.ok || !data.url) {
        setBetnexLaunchError(data.error || 'Could not launch game.');
        return;
      }
      const safeLaunchUrl = sanitizeExternalHref(data.url, false);
      if (!safeLaunchUrl) {
        setBetnexLaunchError('Provider returned an invalid game URL.');
        return;
      }
      setDrawerOpen(false);
      setAuthModalMode(null);
      setActiveBetnexSession({
        url: safeLaunchUrl,
        providerName: data.provider || game.providerName || game.provider,
        gameID: game.id,
        gameName: data.gameName || game.name,
      });
      setRecentCasinoGames((prev) => {
        const next = [game, ...prev.filter((g) => !(String(g.id) === String(game.id) && g.provider === game.provider))].slice(0, 18);
        try {
          window.localStorage.setItem('wz_recent_casino_games', JSON.stringify(next));
        } catch {}
        return next;
      });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    } catch {
      setBetnexLaunchError('Network error while connecting to live game server.');
    } finally {
      setBetnexLaunching(false);
    }
  };

  useEffect(() => {
    if (!authToken || !clientAccount) {
      setActiveBetnexSession(null);
      return;
    }
    if (pendingBetnexGame && !clientAccount.mustChangePassword) {
      const queued = pendingBetnexGame;
      setPendingBetnexGame(null);
      void handleLaunchBetnexGame(queued, authToken);
    }
  }, [authToken, clientAccount, pendingBetnexGame]); // eslint-disable-line react-hooks/exhaustive-deps

  // Affiliate, Bonus, Security, APK & Profile Tool Modals
  const [affiliateModalOpen, setAffiliateModalOpen] = useState(false);
  const [bonusModalOpen, setBonusModalOpen] = useState(false);
  const [supportBubbleOpen, setSupportBubbleOpen] = useState(true);
  const [supportPopoverOpen, setSupportPopoverOpen] = useState(false);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [securityToast, setSecurityToast] = useState<string | null>(null);
  const [apkBannerDismissed, setApkBannerDismissed] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [apkInstallStatus, setApkInstallStatus] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [clientToolModal, setClientToolModal] = useState<
    'statement' | 'betHistory' | 'unsettled' | 'buttonValues' | 'rule' | null
  >(null);
  const [myMarketModalOpen, setMyMarketModalOpen] = useState(false);
  const pendingScrollMarketRef = useRef<string | null>(null);
  type StatementCategory = 'ALL' | 'SPORTS' | 'CASINO' | 'DEPOSIT' | 'WITHDRAW';
  const toLocalDateInput = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const defaultStmtDates = useMemo(() => {
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { from: toLocalDateInput(start), to: toLocalDateInput(end) };
  }, []);
  const [statementDraftFrom, setStatementDraftFrom] = useState<string>(() => defaultStmtDates.from);
  const [statementDraftTo, setStatementDraftTo] = useState<string>(() => defaultStmtDates.to);
  const [statementDraftCategory, setStatementDraftCategory] = useState<StatementCategory>('ALL');
  const [statementAppliedFrom, setStatementAppliedFrom] = useState<string>(() => defaultStmtDates.from);
  const [statementAppliedTo, setStatementAppliedTo] = useState<string>(() => defaultStmtDates.to);
  const [statementAppliedCategory, setStatementAppliedCategory] = useState<StatementCategory>('ALL');
  const [statementPageSize, setStatementPageSize] = useState<10 | 25 | 50 | 100>(10);
  const [statementPage, setStatementPage] = useState<number>(1);
  const [statementSearch, setStatementSearch] = useState<string>('');
  const [betHistoryFilter, setBetHistoryFilter] = useState<'ALL' | 'MATCHED' | 'SETTLED_WON' | 'SETTLED_LOST' | 'VOID'>('ALL');

  const classifyStatementEntry = (entry: LedgerEntry): 'SPORTS' | 'CASINO' | 'DEPOSIT' | 'WITHDRAW' => {
    const t = String(entry.type || '').toUpperCase();
    const r = String(entry.remark || '');
    const cp = String(entry.counterparty || '').toUpperCase();
    if (
      t.includes('DEPOSIT') ||
      t.includes('BONUS') ||
      t === 'MINT' ||
      /deposit\s+approved|utr\s+form\s+deposit|cash\s+settlement\s+deposit|refill\s+bonus|welcome\s+bonus|coupon/i.test(r)
    ) {
      return 'DEPOSIT';
    }
    if (t.includes('WITHDRAW') || /\bwithdraw\b|\bwdrl\b/i.test(r)) {
      return 'WITHDRAW';
    }
    if (
      t.includes('CASINO') ||
      cp === 'BETNEX' ||
      cp === 'NEXX' ||
      cp === 'APILX' ||
      /casino|betnex|nexx|apilx|teen\s*patti|teenpatti|roulette|baccarat|andar\s*bahar|dragon\s*tiger|aviator|jetx|mines|plinko|lucky\s*7|wheel|poker|blackjack|slot/i.test(
        r
      )
    ) {
      return 'CASINO';
    }
    return 'SPORTS';
  };

  const formatDiamondDateTime = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
  };

  const formatStmtNum = (val: number): string => {
    const rounded = Math.round(val * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  };

  const formatBookmakerBhav = (decimalPrice: number): string => {
    if (!Number.isFinite(decimalPrice) || decimalPrice <= 1) return '-';
    const bhav = Math.round((decimalPrice - 1) * 1000) / 10;
    return Number.isInteger(bhav) ? String(bhav) : bhav.toFixed(1);
  };

  const isBmBhavMarket = (marketType?: string, cardKey?: string, marketTitle?: string): boolean => {
    if (marketType !== 'BM') return false;
    if (cardKey === 'toss') return false;
    if (String(marketTitle || '').toUpperCase().includes('TOSS')) return false;
    return true;
  };

  const statementTableData = useMemo(() => {
    const settledBetsByTime = [...clientBets].filter(
      (b) =>
        b.marketType !== 'CASINO' &&
        (b.status === 'SETTLED_WON' || b.status === 'SETTLED_LOST' || b.status === 'VOID')
    );

    const findPlayedSummary = (entry: LedgerEntry, remarkText: string): string => {
      if (remarkText.includes(' | ')) return '';
      const entryMs = new Date(entry.createdAt).getTime();
      const remarkLow = remarkText.toLowerCase();
      const nearBets = settledBetsByTime.filter((b) => {
        if (!b.matchTitle || !remarkLow.includes(b.matchTitle.toLowerCase())) return false;
        const settledMs = new Date(b.settledAt || b.placedAt).getTime();
        if (!Number.isFinite(entryMs) || !Number.isFinite(settledMs)) return true;
        return Math.abs(settledMs - entryMs) <= 15_000;
      });
      const isFancyRemark = /\/ Fancy \/|Fancy Auto-Settled|Score:/i.test(remarkText);
      const isBmRemark = /\/ Bookmaker \/|\bBookmaker\b/i.test(remarkText);
      const scoped = nearBets.filter((b) => {
        if (isFancyRemark) return b.marketType === 'FANCY';
        if (isBmRemark) return b.marketType === 'BM';
        return b.marketType === 'MO' || b.marketType === 'BM';
      });
      const active = (scoped.length > 0 ? scoped : nearBets).filter((b) => b.status !== 'VOID');
      if (active.length === 0) return '';
      if (active.length === 1) {
        const b = active[0];
        const isToss = String(b.marketTitle || '').toUpperCase().includes('TOSS');
        const rateStr =
          b.marketType === 'BM' && !isToss && b.odds > 1
            ? formatBookmakerBhav(b.odds)
            : String(Math.round(b.odds * 100) / 100);
        if (b.marketType === 'FANCY') {
          const lineMatch = b.runnerName.match(/\((YES|NO)\s+(\d+(?:\.\d+)?)\)/i);
          const lineTag = lineMatch ? ` ${lineMatch[1].toUpperCase()} ${lineMatch[2]}` : '';
          return ` | ${b.side} ${b.stake} @ ${rateStr}${lineTag}`;
        }
        return ` | ${b.side} ${b.stake} @ ${rateStr} on ${b.runnerName}`;
      }
      const totalStake = Math.round(active.reduce((s, b) => s + (Number(b.stake) || 0), 0) * 100) / 100;
      return ` | ${active.length} bets, Stake: ${totalStake}`;
    };

    const betStatusById = new Map<string, string>();
    for (const b of clientBets) {
      if (b.id) betStatusById.set(b.id, b.status);
    }

    const normalizeEntry = (
      entry: LedgerEntry
    ): { entry: LedgerEntry; credit: number; debit: number; remark: string } | null => {
      const t = String(entry.type || '').toUpperCase();
      const cp = String(entry.counterparty || '').toUpperCase();
      const rawRemark = String(entry.remark || entry.type || '');
      const remarkUp = rawRemark.toUpperCase();

      if (t === 'BET_PLACED' || cp === 'EXCHANGE_ESCROW') {
        const betIdMatch = String(entry.id || '').match(/-bet-(.+)$/);
        const matchedBetId = betIdMatch ? betIdMatch[1] : '';
        const betStatus = matchedBetId ? betStatusById.get(matchedBetId) : undefined;
        // Once the bet is settled/voided, exclude the temporary escrow hold so BET_SETTLED isn't double-debited
        if (betStatus && betStatus !== 'MATCHED' && betStatus !== 'OPEN') {
          return null;
        }
        // If betId is unknown (legacy row without betId), avoid double-counting against BET_SETTLED
        if (!betStatus && matchedBetId) {
          return null;
        }
        const debit = Math.max(0, Math.round((Number(entry.debit) || 0) * 100) / 100);
        const credit = Math.max(0, Math.round((Number(entry.credit) || 0) * 100) / 100);
        const pendingLabel = rawRemark.includes('[Escrow]') || rawRemark.includes('Pending')
          ? rawRemark
          : `${rawRemark} (Pending Exposure)`;
        return { entry, credit, debit, remark: pendingLabel };
      }
      if (cp === 'EXCHANGE_CASHOUT' && t !== 'BET_SETTLED') {
        return null;
      }
      if (
        rawRemark.startsWith('Hedge Bet (') ||
        rawRemark.startsWith('Cashout Auto-Hedge (') ||
        rawRemark.startsWith('Unmatched Order ') ||
        rawRemark.startsWith('Pending Exposure Cleared (VOID)')
      ) {
        return null;
      }

      let credit = Math.max(0, Math.round((Number(entry.credit) || 0) * 100) / 100);
      let debit = Math.max(0, Math.round((Number(entry.debit) || 0) * 100) / 100);
      let remark = rawRemark;

      // Normalize legacy BET_SETTLED rows that logged escrow return (expDelta + netPL) instead of realized Net P/L
      if (t === 'BET_SETTLED') {
        const isVoidLegacy =
          /\bVOID\b/.test(remarkUp) && !/NET P\/L:\s*[+-]?[1-9]/.test(remarkUp);
        if (isVoidLegacy && (debit === 0 || credit > 0)) {
          return null;
        }
        const netPlMatch = rawRemark.match(/Net P\/L:\s*([+-]?\d+(?:\.\d+)?)/i);
        if (netPlMatch) {
          const netPl = Math.round(Number(netPlMatch[1]) * 100) / 100;
          credit = netPl > 0 ? netPl : 0;
          debit = netPl < 0 ? Math.abs(netPl) : 0;
        }
        // Format legacy Fancy settlement remarks in clean Diamond slash style
        const legacyFancyMatch = rawRemark.match(
          /^([^(]+?)\s*\(([^)]*Score:\s*[^)]+)\):\s*(.+?)\s*\((.+)\)\s*$/i
        );
        if (legacyFancyMatch && !rawRemark.includes(' / ')) {
          const [, reason, meta, sess, matchTitle] = legacyFancyMatch;
          const played = findPlayedSummary(entry, rawRemark);
          remark = `Cricket / ${matchTitle.trim()} / Fancy / ${sess.trim()}${played} (${reason.trim()}, ${meta.trim()})`;
        } else {
          const played = findPlayedSummary(entry, rawRemark);
          if (played) {
            const parenIdx = rawRemark.indexOf(' (');
            remark =
              parenIdx > 0
                ? `${rawRemark.slice(0, parenIdx)}${played}${rawRemark.slice(parenIdx)}`
                : `${rawRemark}${played}`;
          }
        }
      }

      return { entry, credit, debit, remark };
    };

    const sortedAsc = [...clientLedger]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map(normalizeEntry)
      .filter((x): x is { entry: LedgerEntry; credit: number; debit: number; remark: string } => x !== null);

    const fromMs = statementAppliedFrom ? new Date(`${statementAppliedFrom}T00:00:00`).getTime() : 0;
    const toMs = statementAppliedTo
      ? new Date(`${statementAppliedTo}T23:59:59.999`).getTime()
      : Number.MAX_SAFE_INTEGER;

    const priorAll = sortedAsc.filter((x) => new Date(x.entry.createdAt).getTime() < fromMs);
    const inRangeAll = sortedAsc.filter((x) => {
      const ms = new Date(x.entry.createdAt).getTime();
      return ms >= fromMs && ms <= toMs;
    });

    const isFiltered = statementAppliedCategory !== 'ALL';
    const openingPts = isFiltered
      ? 0
      : Math.round(priorAll.reduce((sum, x) => sum + x.credit - x.debit, 0) * 100) / 100;

    const categoryFiltered = isFiltered
      ? inRangeAll.filter((x) => classifyStatementEntry(x.entry) === statementAppliedCategory)
      : inRangeAll;

    const openingDateStr = statementAppliedFrom
      ? formatDiamondDateTime(`${statementAppliedFrom}T00:00:00`)
      : formatDiamondDateTime(new Date().toISOString());

    const rows: Array<{
      id: string;
      srNo: number;
      dateLabel: string;
      credit: number;
      debit: number;
      pts: number;
      remark: string;
      isOpening?: boolean;
    }> = [];

    if (sortedAsc.length > 0 || categoryFiltered.length > 0) {
      rows.push({
        id: 'opening-pts',
        srNo: 1,
        dateLabel: openingDateStr,
        credit: openingPts >= 0 ? openingPts : 0,
        debit: openingPts < 0 ? Math.abs(openingPts) : 0,
        pts: openingPts,
        remark: 'Opening Pts',
        isOpening: true,
      });
    }

    let runningPts = openingPts;
    const startSr = rows.length + 1;
    categoryFiltered.forEach((item, idx) => {
      runningPts = Math.round((runningPts + item.credit - item.debit) * 100) / 100;
      rows.push({
        id: item.entry.id,
        srNo: startSr + idx,
        dateLabel: formatDiamondDateTime(item.entry.createdAt),
        credit: item.credit,
        debit: item.debit,
        pts: runningPts,
        remark: item.remark,
      });
    });

    const q = statementSearch.trim().toLowerCase();
    const searched = q
      ? rows.filter(
          (r) =>
            r.remark.toLowerCase().includes(q) ||
            r.dateLabel.toLowerCase().includes(q) ||
            String(r.srNo).includes(q) ||
            String(r.credit).includes(q) ||
            String(r.debit).includes(q) ||
            String(r.pts).includes(q)
        )
      : rows;

    const totalPages = Math.max(1, Math.ceil(searched.length / statementPageSize));
    const safePage = Math.min(Math.max(1, statementPage), totalPages);
    const startIdx = (safePage - 1) * statementPageSize;
    const pagedRows = searched.slice(startIdx, startIdx + statementPageSize);

    return {
      totalRecords: searched.length,
      totalPages,
      safePage,
      startIdx,
      pagedRows,
    };
  }, [
    clientLedger,
    clientBets,
    statementAppliedFrom,
    statementAppliedTo,
    statementAppliedCategory,
    statementSearch,
    statementPageSize,
    statementPage,
  ]);

  const handleStatementSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStatementAppliedFrom(statementDraftFrom);
    setStatementAppliedTo(statementDraftTo);
    setStatementAppliedCategory(statementDraftCategory);
    setStatementPage(1);
  };

  const renderDiamondAccountStatement = (inModal = false) => (
    <div
      className={
        inModal
          ? 'bg-white text-[#2c333a]'
          : 'bg-white text-[#2c333a] rounded-lg border border-slate-200 shadow-sm overflow-hidden'
      }
    >
      {!inModal && (
        <div className="bg-[#233346] text-white px-4 py-2.5 flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-medium tracking-wide">Account Statement</h3>
        </div>
      )}
      <div className="p-3 sm:p-4 space-y-3 bg-white">
        {/* Date & Category Filter Row */}
        <form onSubmit={handleStatementSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="From Date"
              value={statementDraftFrom}
              max={statementDraftTo || undefined}
              onChange={(e) => setStatementDraftFrom(e.target.value)}
              className="w-full h-9 px-3 rounded border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-[#0088cc]"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="To Date"
              value={statementDraftTo}
              min={statementDraftFrom || undefined}
              onChange={(e) => setStatementDraftTo(e.target.value)}
              className="w-full h-9 px-3 rounded border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-[#0088cc]"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              aria-label="Statement Category"
              value={statementDraftCategory}
              onChange={(e) => {
                const nextCat = e.target.value as StatementCategory;
                setStatementDraftCategory(nextCat);
                setStatementAppliedCategory(nextCat);
                setStatementPage(1);
              }}
              className="w-full h-9 px-3 rounded border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-[#0088cc]"
            >
              <option value="ALL">All</option>
              <option value="SPORTS">Sports</option>
              <option value="CASINO">Casino</option>
              <option value="DEPOSIT">Deposit</option>
              <option value="WITHDRAW">Withdraw</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full sm:w-auto min-w-[140px] h-9 px-6 rounded bg-[#0088cc] hover:bg-[#0077b5] text-white text-xs sm:text-sm font-medium transition-colors"
            >
              Submit
            </button>
          </div>
        </form>

        {/* Show Entries + Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs sm:text-sm text-slate-700">
          <div className="flex items-center gap-1.5">
            <span>Show</span>
            <select
              aria-label="Show entries"
              value={statementPageSize}
              onChange={(e) => {
                setStatementPageSize(Number(e.target.value) as 10 | 25 | 50 | 100);
                setStatementPage(1);
              }}
              className="h-8 px-2 rounded border border-slate-300 bg-white text-slate-800 text-xs focus:outline-none focus:border-[#0088cc]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>Entries</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={inModal ? 'stmt-search-modal' : 'stmt-search-tab'}>Search:</label>
            <input
              id={inModal ? 'stmt-search-modal' : 'stmt-search-tab'}
              type="text"
              value={statementSearch}
              onChange={(e) => {
                setStatementSearch(e.target.value);
                setStatementPage(1);
              }}
              placeholder={`${statementTableData.totalRecords} records...`}
              className="h-8 w-44 sm:w-52 px-2.5 rounded border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 text-xs focus:outline-none focus:border-[#0088cc]"
            />
          </div>
        </div>

        {/* Statement Table */}
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-white border-b border-slate-200 text-slate-800 font-bold">
                <th className="px-3 py-2 border-r border-slate-200 whitespace-nowrap">Date</th>
                <th className="px-3 py-2 border-r border-slate-200 text-right whitespace-nowrap w-16">Sr no</th>
                <th className="px-3 py-2 border-r border-slate-200 text-right whitespace-nowrap w-24">Credit</th>
                <th className="px-3 py-2 border-r border-slate-200 text-right whitespace-nowrap w-24">Debit</th>
                <th className="px-3 py-2 border-r border-slate-200 text-right whitespace-nowrap w-24">Pts</th>
                <th className="px-3 py-2">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 tabular-nums">
              {statementTableData.pagedRows.length === 0 ? (
                <tr className="bg-[#f2f2f2]">
                  <td colSpan={6} className="px-3 py-6 text-center text-slate-500 font-medium">
                    No data available in table
                  </td>
                </tr>
              ) : (
                statementTableData.pagedRows.map((row, idx) => (
                  <tr key={row.id} className={idx % 2 === 0 ? 'bg-[#f2f2f2]' : 'bg-white'}>
                    <td className="px-3 py-2 border-r border-slate-200 text-slate-800 whitespace-nowrap">
                      {row.dateLabel}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-right text-slate-800">
                      {row.srNo}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-right text-slate-800">
                      {row.isOpening || row.credit > 0 ? formatStmtNum(row.credit) : ''}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-200 text-right text-[#dc2626] font-medium">
                      {row.debit > 0 ? `-${formatStmtNum(row.debit)}` : ''}
                    </td>
                    <td
                      className={`px-3 py-2 border-r border-slate-200 text-right font-medium ${
                        row.pts < 0 ? 'text-[#dc2626]' : 'text-slate-800'
                      }`}
                    >
                      {formatStmtNum(row.pts)}
                    </td>
                    <td className="px-3 py-2 text-slate-800 leading-snug">{row.remark}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {statementTableData.totalRecords > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
            <span>
              Showing {statementTableData.startIdx + 1} to{' '}
              {Math.min(statementTableData.startIdx + statementPageSize, statementTableData.totalRecords)} of{' '}
              {statementTableData.totalRecords} entries
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={statementTableData.safePage <= 1}
                onClick={() => setStatementPage(1)}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100"
              >
                First
              </button>
              <button
                type="button"
                disabled={statementTableData.safePage <= 1}
                onClick={() => setStatementPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100"
              >
                Previous
              </button>
              <span className="px-2.5 py-1 rounded bg-[#0088cc] text-white font-semibold">
                {statementTableData.safePage} / {statementTableData.totalPages}
              </span>
              <button
                type="button"
                disabled={statementTableData.safePage >= statementTableData.totalPages}
                onClick={() => setStatementPage((p) => Math.min(statementTableData.totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-100"
              >
                Next
              </button>
              <button
                type="button"
                disabled={statementTableData.safePage >= statementTableData.totalPages}
                onClick={() => setStatementPage(statementTableData.totalPages)}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold disabled:opacity-40 hover:bg-slate-100"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
  const [buttonValuesDraft, setButtonValuesDraft] = useState<number[]>(DEFAULT_BUTTON_VALUES);
  const [buttonValuesSaving, setButtonValuesSaving] = useState(false);
  const [buttonValuesMsg, setButtonValuesMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponStatus, setCouponStatus] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const liveBonusConfig = useMemo(
    () =>
      bootstrap.bonusConfig || {
        enabled: false,
        bonusCode: '',
        bonusMode: 'PERCENT_DEPOSIT' as const,
        bonusPercent: 0,
        fixedAmount: 0,
        maxBonusAmount: 0,
        minDeposit: 0,
        wagerMultiplier: 1,
        title: '',
        subtitle: '',
      },
    [bootstrap.bonusConfig]
  );

  const handleClaimBonusCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponStatus(null);
    setCouponError(null);
    if (!liveBonusConfig.enabled || !liveBonusConfig.bonusCode) {
      setCouponError('Bonus is currently closed by Admin.');
      return;
    }
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError(`Please enter a bonus code (Live code: ${liveBonusConfig.bonusCode}).`);
      return;
    }
    if (!clientAccount || !authToken) {
      setCouponError('Please Login or Sign Up with a Player ID first to apply a bonus code.');
      return;
    }
    setCouponBusy(true);
    try {
      const res = await fetch('/api/client/bonus/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || 'Unable to apply bonus code.');
        return;
      }
      setCouponStatus(
        data.message ||
          `Bonus ${code} applied! Complete ${liveBonusConfig.wagerMultiplier}x bets from real money first to unlock.`
      );
      if (data.account && onClientAccountPatched) {
        onClientAccountPatched(data.account);
      }
      await onRefreshClientData();
    } catch {
      setCouponError('Network error while applying bonus code.');
    } finally {
      setCouponBusy(false);
    }
  };

  useEffect(() => {
    const onDocMouseDown = (ev: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(ev.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const effectiveButtonValues = useMemo(() => {
    const custom = clientAccount?.buttonValues;
    if (Array.isArray(custom) && custom.length >= 4) return custom;
    return DEFAULT_BUTTON_VALUES;
  }, [clientAccount?.buttonValues]);

  const effectiveSupportPhone = useMemo(
    () => (supportContact?.phone || bootstrap.supportPhone || '').trim(),
    [supportContact?.phone, bootstrap.supportPhone]
  );
  const effectiveSupportWhatsappHref = useMemo(() => {
    const raw = supportContact?.whatsappUrl || bootstrap.supportWhatsapp || '';
    const safeUrl = sanitizeExternalHref(raw, false);
    if (safeUrl) return safeUrl;
    const digits = effectiveSupportPhone.replace(/\D/g, '');
    if (digits.length >= 8) {
      return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
    }
    return 'https://whatsapp.com';
  }, [supportContact?.whatsappUrl, bootstrap.supportWhatsapp, effectiveSupportPhone]);
  const effectiveContactWhatsappHref = useMemo(() => {
    const custom = sanitizeExternalHref(bootstrap.contactWhatsappUrl, false);
    if (custom) return custom;
    return effectiveSupportWhatsappHref;
  }, [bootstrap.contactWhatsappUrl, effectiveSupportWhatsappHref]);
  const effectiveFollowWhatsappHref = useMemo(() => {
    const custom = sanitizeExternalHref(bootstrap.followWhatsappUrl, false);
    if (custom) return custom;
    return effectiveSupportWhatsappHref;
  }, [bootstrap.followWhatsappUrl, effectiveSupportWhatsappHref]);
  const effectiveNeedHelpWhatsappHref = useMemo(() => {
    const custom = sanitizeExternalHref(bootstrap.needHelpWhatsappUrl, false);
    if (custom) return custom;
    return effectiveSupportWhatsappHref;
  }, [bootstrap.needHelpWhatsappUrl, effectiveSupportWhatsappHref]);
  const effectiveInstagramHref = useMemo(() => {
    const custom = sanitizeExternalHref(bootstrap.instagramUrl, false);
    return custom || 'https://instagram.com';
  }, [bootstrap.instagramUrl]);
  const effectiveTelegramHref = useMemo(() => {
    const custom = sanitizeExternalHref(bootstrap.telegramUrl, false);
    return custom || 'https://t.me';
  }, [bootstrap.telegramUrl]);
  const effectiveSupportTelHref = useMemo(
    () => sanitizeTelHref(effectiveSupportPhone),
    [effectiveSupportPhone]
  );
  const safeApkHref = useMemo(
    () => sanitizeExternalHref(bootstrap.apkDownloadUrl, true),
    [bootstrap.apkDownloadUrl]
  );
  const effectiveWithdrawPwResetHref = useMemo(() => {
    const safeCustom = sanitizeExternalHref(bootstrap.withdrawPasswordResetUrl, false);
    if (safeCustom) return safeCustom;
    return effectiveSupportWhatsappHref;
  }, [bootstrap.withdrawPasswordResetUrl, effectiveSupportWhatsappHref]);
  const activeShareOrigin = useMemo(() => {
    const configured = sanitizeExternalHref(bootstrap.domainConfig?.primaryClientUrl, false);
    if (configured) return configured.replace(/\/+$/, '');
    return typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : '';
  }, [bootstrap.domainConfig?.primaryClientUrl]);

  useEffect(() => {
    if (dwModalOpen || authModalMode) {
      void onRefreshBootstrap?.();
    }
  }, [dwModalOpen, authModalMode, onRefreshBootstrap]);

  // Global Double-Finger Back Handler across Client Exchange
  const handleClientBack = () => {
    if (clientSlipPreview) {
      setClientSlipPreview(null);
      return true;
    }
    if (profileMenuOpen) {
      setProfileMenuOpen(false);
      return true;
    }
    if (supportPopoverOpen) {
      setSupportPopoverOpen(false);
      return true;
    }
    if (apkModalOpen) {
      setApkModalOpen(false);
      return true;
    }
    if (clientToolModal) {
      setClientToolModal(null);
      return true;
    }
    if (changePwOpen) {
      setChangePwOpen(false);
      return true;
    }
    if (profileSettingsOpen) {
      setProfileSettingsOpen(false);
      return true;
    }
    if (activeBetnexSession) {
      setActiveBetnexSession(null);
      void onRefreshClientData();
      return true;
    }
    if (dwModalOpen) {
      setDwModalOpen(null);
      return true;
    }
    if (authModalMode) {
      setAuthModalMode(null);
      setPendingBetnexGame(null);
      return true;
    }
    if (bonusModalOpen) {
      setBonusModalOpen(false);
      return true;
    }
    if (affiliateModalOpen) {
      setAffiliateModalOpen(false);
      return true;
    }
    if (drawerOpen) {
      setDrawerOpen(false);
      return true;
    }
    if (betSlip) {
      setBetSlip(null);
      return true;
    }
    if (selectedMatchId) {
      setSelectedMatchId(null);
      return true;
    }
    if (expandedMatchId) {
      setExpandedMatchId(null);
      return true;
    }
    if (
      activeBottomTab === 'casino' &&
      (betnexSelectedCategory !== 'ALL' || betnexSelectedProvider !== 'ALL' || betnexSearch.trim() !== '')
    ) {
      if (betnexSearch.trim() !== '') {
        setBetnexSearch('');
        return true;
      }
      if (betnexSelectedCategory !== 'ALL') {
        setBetnexSelectedCategory('ALL');
        return true;
      }
      if (betnexSelectedProvider !== 'ALL') {
        setBetnexSelectedProvider('ALL');
        return true;
      }
    }
    if (tabHistory.length > 0) {
      const prev = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setActiveBottomTabState(prev);
      if (prev === 'home') setSelectedSport('all');
      return true;
    }
    if (activeBottomTab !== 'home') {
      setActiveBottomTabState('home');
      setSelectedSport('all');
      return true;
    }
    if (selectedSport !== 'all') {
      setSelectedSport('all');
      return true;
    }
    return false;
  };

  const hasClientBackTarget = Boolean(
    clientSlipPreview ||
      profileMenuOpen ||
      supportPopoverOpen ||
      apkModalOpen ||
      clientToolModal ||
      changePwOpen ||
      profileSettingsOpen ||
      activeBetnexSession ||
      dwModalOpen ||
      authModalMode ||
      bonusModalOpen ||
      affiliateModalOpen ||
      drawerOpen ||
      betSlip ||
      selectedMatchId ||
      expandedMatchId ||
      (activeBottomTab === 'casino' &&
        (betnexSelectedCategory !== 'ALL' ||
          betnexSelectedProvider !== 'ALL' ||
          betnexSearch.trim() !== '')) ||
      tabHistory.length > 0 ||
      activeBottomTab !== 'home' ||
      selectedSport !== 'all'
  );

  useDoubleFingerBack(handleClientBack, true, hasClientBackTarget);

  const handleTriggerApkDownload = async () => {
    setApkInstallStatus('');
    if (safeApkHref) {
      setApkModalOpen(true);
      return;
    }
    if (pwa.isInstallable) {
      const accepted = await pwa.install();
      if (accepted) {
        setSecurityToast('WINZILLA BOOK App installed! Check your Android / Tablet home screen.');
        setTimeout(() => setSecurityToast(null), 5000);
        return;
      }
    }
    setApkModalOpen(true);
  };

  const handleSaveButtonValues = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setAuthModalMode('login');
      return;
    }
    const clean = buttonValuesDraft
      .map((n) => Math.round(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 50 && n <= 10_000_000);
    if (clean.length < 4) {
      setButtonValuesMsg({ ok: false, text: 'Enter at least 4 valid amounts (min 50).' });
      return;
    }
    setButtonValuesSaving(true);
    setButtonValuesMsg(null);
    try {
      const res = await fetch('/api/client/button-values', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ buttonValues: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setButtonValuesMsg({ ok: false, text: data.error || 'Could not save button values.' });
      } else {
        setButtonValuesMsg({ ok: true, text: 'Button values saved across Desktop, Mobile & Tablet!' });
        if (data.account && onClientAccountPatched) {
          onClientAccountPatched(data.account);
        }
        await onRefreshClientData();
      }
    } catch {
      setButtonValuesMsg({ ok: false, text: 'Network error saving button values.' });
    } finally {
      setButtonValuesSaving(false);
    }
  };

  const enabledSports = useMemo(
    () => bootstrap.sports.filter((s) => s.enabled),
    [bootstrap.sports]
  );

  const filteredMatches = useMemo(() => {
    let list = bootstrap.matches;
    if (activeBottomTab === 'inplay' || selectedSport === 'inplay') {
      list = list.filter((m) => m.isLive);
    } else if (selectedSport !== 'all') {
      list = list.filter((m) => m.sport === selectedSport);
    }
    return list;
  }, [bootstrap.matches, activeBottomTab, selectedSport]);

  const [refreshingSports, setRefreshingSports] = useState(false);
  const [liveEventsExpanded, setLiveEventsExpanded] = useState(true);
  const [upcomingEventsExpanded, setUpcomingEventsExpanded] = useState(true);
  const [sportsbookFavOnly, setSportsbookFavOnly] = useState(false);
  const [homeFilterMode, setHomeFilterMode] = useState<'ALL' | 'LIVE' | 'VIRTUAL' | 'PREMIUM'>('ALL');
  const [homeSortBy, setHomeSortBy] = useState<'TIME' | 'COMPETITION'>('TIME');
  const [homeSearchOpen, setHomeSearchOpen] = useState(false);
  const [homeSearchQuery, setHomeSearchQuery] = useState('');
  const [favoriteMatchIds, setFavoriteMatchIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('wz_fav_matches');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const toggleFavoriteMatch = (id: string) => {
    setFavoriteMatchIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem('wz_fav_matches', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [matchTvOpen, setMatchTvOpen] = useState(false);
  const [matchTvLoading, setMatchTvLoading] = useState(false);
  const [matchTvUrl, setMatchTvUrl] = useState<string | null>(null);
  const [matchTvAltUrl, setMatchTvAltUrl] = useState<string | null>(null);
  const [matchTvMode, setMatchTvMode] = useState<'direct' | 'proxy' | ''>('');
  const [matchTvStreamType, setMatchTvStreamType] = useState<'hls' | 'mp4' | 'iframe' | ''>('');
  const [matchTvStreamUrl, setMatchTvStreamUrl] = useState<string | null>(null);
  const [matchTvProxyStreamUrl, setMatchTvProxyStreamUrl] = useState<string | null>(null);
  const [matchTvSourceHost, setMatchTvSourceHost] = useState('');
  const [matchTvDiag, setMatchTvDiag] = useState('');
  const [matchTvMuted, setMatchTvMuted] = useState(true);
  const [matchTvVideoReady, setMatchTvVideoReady] = useState(false);
  const [matchTvVideoError, setMatchTvVideoError] = useState('');
  const [matchTvError, setMatchTvError] = useState('');
  const [matchTvFrameReady, setMatchTvFrameReady] = useState(false);
  const [matchTvStalled, setMatchTvStalled] = useState(false);
  const matchTvAutoSwitchedRef = useRef(false);
  const matchTvTriedProxyStreamRef = useRef(false);
  const matchTvVideoRef = useRef<HTMLVideoElement | null>(null);
  const matchTvHlsRef = useRef<Hls | null>(null);
  const [scorecardExpanded, setScorecardExpanded] = useState(false);
  const scorecardUserToggledRef = useRef(false);
  const inlineMatchPanelRef = useRef<HTMLElement | null>(null);
  const openMatchInline = (matchIdToOpen: string) => {
    setSelectedMatchId(matchIdToOpen);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        inlineMatchPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };
  const [scorecardMiniTab, setScorecardMiniTab] = useState<'summary' | 'ball' | 'card' | 'rates' | 'players' | 'info'>('summary');
  const [liveBallLog, setLiveBallLog] = useState<
    Array<{ score?: string; over?: string; text: string; isWicket?: boolean; isBoundary?: boolean; isDivider?: boolean }>
  >([]);
  const [liveRunHistory, setLiveRunHistory] = useState<
    Array<{ over: number; runs: number; wicket?: boolean }>
  >([]);
  const lastScoreSnapRef = useRef<{ matchId: string; battingSide: 1 | 2; runs: number; wkts: number; overs: string; ball: string } | null>(null);
  const [countdownNowMs, setCountdownNowMs] = useState(() => Date.now());
  const [diamondCasinoGames, setDiamondCasinoGames] = useState<DiamondCasinoGameItem[]>([]);
  const [diamondCasinoLoaded, setDiamondCasinoLoaded] = useState(false);
  const [activeDiamondTable, setActiveDiamondTable] = useState<DiamondCasinoGameItem | null>(null);
  const [diamondTableData, setDiamondTableData] = useState<{
    mid?: string;
    autotime?: string;
    runners: { name: string; back: number; lay: number; status: string }[];
    results: string[];
    error?: string;
  } | null>(null);
  const [diamondMatchOverlay, setDiamondMatchOverlay] = useState<{
    matchId: string;
    scoreText?: string;
    scorecard?: {
      team1?: string;
      team2?: string;
      score1?: string;
      score2?: string;
      battingSide?: 1 | 2;
      activeTeam?: string;
      activeScore?: string;
      crr?: string;
      crr1?: string;
      crr2?: string;
      rrr?: string;
      target?: string;
      statusText?: string;
      ballStatus?: string;
      ballRunning?: boolean;
      ballDecision?: string;
      ballEventLabel?: string;
      ballEventKind?: string;
      toss?: string;
      venue?: string;
      matchFormat?: string;
      totalOvers?: string;
      legalBalls?: string;
      extras?: string;
      partnership?: string;
      lastWicket?: string;
      overGroups?: Array<{ over: string; runs?: number; balls: string[]; completed?: boolean }>;
      lastBalls?: string[];
      batsmen?: Array<{
        name: string;
        runs: string;
        balls: string;
        fours: string;
        sixes: string;
        sr: string;
        isStriker?: boolean;
        dismissal?: string;
        isCaptain?: boolean;
        isWk?: boolean;
      }>;
      bowlers?: Array<{
        name: string;
        overs: string;
        runs: string;
        maidens?: string;
        wickets: string;
        econ: string;
      }>;
      playingXI?: Array<{
        name: string;
        team?: string;
        battingStyle?: string;
        bowlingStyle?: string;
        isCaptain?: boolean;
        isWk?: boolean;
        role?: string;
      }>;
      partnerships?: Array<{
        label: string;
        runs: string;
        balls: string;
        extras?: string;
        bat1Name: string;
        bat1Runs: string;
        bat1Balls: string;
        bat1Fours?: string;
        bat1Sixes?: string;
        bat2Name: string;
        bat2Runs: string;
        bat2Balls: string;
        bat2Fours?: string;
        bat2Sixes?: string;
      }>;
      wormPoints?: Array<{ over: number; runs: number; wicket?: boolean }>;
      commentary?: Array<{
        score?: string;
        over?: string;
        text: string;
        isWicket?: boolean;
        isBoundary?: boolean;
        isDivider?: boolean;
      }>;
      summaryText?: string;
      liveScoreFeed?: boolean;
      isVirtual?: boolean;
      derivedHint?: {
        label: string;
        detail?: string;
        badge?: string;
        totalGoals?: number;
        currentSet?: number;
        currentGame?: number;
        period?: string;
        sessionLine?: string;
        activeOver?: string;
        activeTeam?: string;
        isBallRunning?: boolean;
      };
      iframeUrl?: string;
    } | null;
    runners?: OddsRunner[];
    bmRunners?: OddsRunner[];
    miniBmRunners?: OddsRunner[];
    miniBmTitle?: string;
    tossRunners?: OddsRunner[];
    moMarketId?: string;
    bmMarketId?: string;
    miniBmMarketId?: string;
    tossMarketId?: string;
    moMin?: number;
    moMax?: number;
    bmMin?: number;
    bmMax?: number;
    miniBmMin?: number;
    miniBmMax?: number;
    tossMin?: number;
    tossMax?: number;
    extraMarkets?: ExtraExchangeMarket[];
    fancyLines?: FancyLine[];
    hasMarketData?: boolean;
    hasMO?: boolean;
    hasBM?: boolean;
    marketBallRunning?: boolean;
    marketStatusLabel?: string;
    marketRemark?: string;
  } | null>(null);
  const autoTvMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    autoTvMatchIdRef.current = null;
    setMatchTvOpen(false);
    setMatchTvUrl(null);
    setMatchTvAltUrl(null);
    setMatchTvMode('');
    setMatchTvStreamType('');
    setMatchTvStreamUrl(null);
    setMatchTvProxyStreamUrl(null);
    setMatchTvSourceHost('');
    setMatchTvDiag('');
    setMatchTvMuted(true);
    setMatchTvVideoReady(false);
    setMatchTvVideoError('');
    setMatchTvError('');
    setMatchTvLoading(false);
    setMatchTvFrameReady(false);
    setMatchTvStalled(false);
    matchTvTriedProxyStreamRef.current = false;
    if (matchTvHlsRef.current) {
      try {
        matchTvHlsRef.current.destroy();
      } catch {}
      matchTvHlsRef.current = null;
    }
    scorecardUserToggledRef.current = false;
    setScorecardExpanded(false);
    setScorecardMiniTab('summary');
    setLiveBallLog([]);
    setLiveRunHistory([]);
    lastScoreSnapRef.current = null;
    setMatchDetailTab('ODDS');
    setMatchFancyMode('FANCY');
    setMatchFancyCat('ALL');
  }, [selectedMatchId]);

  useEffect(() => {
    if (matchTvHlsRef.current) {
      try {
        matchTvHlsRef.current.destroy();
      } catch {}
      matchTvHlsRef.current = null;
    }
    if (!matchTvOpen || (matchTvStreamType !== 'hls' && matchTvStreamType !== 'mp4') || !matchTvStreamUrl) {
      return;
    }
    const videoEl = matchTvVideoRef.current;
    if (!videoEl) return;
    setMatchTvVideoReady(false);
    setMatchTvVideoError('');
    videoEl.muted = matchTvMuted;
    videoEl.playsInline = true;

    const fallbackToProxyStream = (errMsg: string) => {
      if (
        matchTvProxyStreamUrl &&
        matchTvStreamUrl !== matchTvProxyStreamUrl &&
        !matchTvTriedProxyStreamRef.current
      ) {
        matchTvTriedProxyStreamRef.current = true;
        setMatchTvMode('proxy');
        setMatchTvDiag('direct-failed-switching-to-proxy');
        setMatchTvStreamUrl(matchTvProxyStreamUrl);
        return true;
      }
      window.clearTimeout(armStallTimer);
      setMatchTvVideoError(errMsg);
      return false;
    };

    const armStallTimer = window.setTimeout(() => {
      if (videoEl.readyState < 2) {
        fallbackToProxyStream(
          'No video frames received yet. Match may be off-air or provider domain/IP blocked. Try Alt Player or reload.'
        );
      }
    }, 8500);

    const onReady = () => {
      window.clearTimeout(armStallTimer);
      setMatchTvVideoReady(true);
      setMatchTvVideoError('');
    };
    const onNativeErr = () => {
      fallbackToProxyStream('Live stream failed to load. Try Alt Player or reload.');
    };

    videoEl.addEventListener('loadeddata', onReady);
    videoEl.addEventListener('playing', onReady);
    videoEl.addEventListener('error', onNativeErr);

    if (matchTvStreamType === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          manifestLoadingMaxRetry: 2,
          levelLoadingMaxRetry: 2,
          fragLoadingMaxRetry: 3,
        });
        matchTvHlsRef.current = hls;
        hls.loadSource(matchTvStreamUrl);
        hls.attachMedia(videoEl);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          videoEl.muted = true;
          setMatchTvMuted(true);
          videoEl.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (!data?.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            if (
              matchTvProxyStreamUrl &&
              matchTvStreamUrl !== matchTvProxyStreamUrl &&
              !matchTvTriedProxyStreamRef.current
            ) {
              fallbackToProxyStream('HLS stream blocked or CORS error. Switching to server proxy...');
            } else {
              hls.startLoad();
            }
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            fallbackToProxyStream('HLS stream offline or blocked. Try Alt Player or reload.');
          }
        });
      } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = matchTvStreamUrl;
        videoEl.addEventListener('loadedmetadata', () => {
          videoEl.muted = true;
          setMatchTvMuted(true);
          videoEl.play().catch(() => {});
        });
      } else {
        window.clearTimeout(armStallTimer);
        setMatchTvVideoError('HLS playback is not supported in this browser. Try Alt Player.');
      }
    } else {
      videoEl.src = matchTvStreamUrl;
      videoEl.muted = true;
      setMatchTvMuted(true);
      videoEl.play().catch(() => {});
    }

    return () => {
      window.clearTimeout(armStallTimer);
      videoEl.removeEventListener('loadeddata', onReady);
      videoEl.removeEventListener('playing', onReady);
      videoEl.removeEventListener('error', onNativeErr);
      if (matchTvHlsRef.current) {
        try {
          matchTvHlsRef.current.destroy();
        } catch {}
        matchTvHlsRef.current = null;
      }
    };
  }, [matchTvOpen, matchTvStreamType, matchTvStreamUrl, matchTvProxyStreamUrl]);

  useEffect(() => {
    const videoEl = matchTvVideoRef.current;
    if (videoEl) {
      videoEl.muted = matchTvMuted;
      if (!matchTvMuted) videoEl.volume = 1;
    }
  }, [matchTvMuted]);

  useEffect(() => {
    if (!matchTvOpen) return;
    const onTvMsg = (ev: MessageEvent) => {
      if (ev?.data && (ev.data.type === 'wz-tv-ready' || ev.data.type === 'wz-tv-video-playing')) {
        setMatchTvFrameReady(true);
        setMatchTvStalled(false);
      }
    };
    window.addEventListener('message', onTvMsg);
    return () => window.removeEventListener('message', onTvMsg);
  }, [matchTvOpen]);

  useEffect(() => {
    if (!matchTvOpen || matchTvStreamType === 'hls' || matchTvStreamType === 'mp4' || !matchTvUrl || matchTvFrameReady) {
      setMatchTvStalled(false);
      return;
    }
    // Same-origin proxy player handles its own loading/notice UI; reveal it promptly so slow nested
    // third-party assets can never keep the black React spinner covering the actual video/diagnostic card.
    const revealTimer =
      matchTvMode === 'proxy'
        ? window.setTimeout(() => {
            setMatchTvFrameReady(true);
            setMatchTvStalled(false);
          }, 2500)
        : null;
    const timer = window.setTimeout(() => {
      // Auto-switch from direct embed to server proxy once if direct framing stalled/blocked
      if (matchTvMode === 'direct' && matchTvAltUrl && !matchTvAutoSwitchedRef.current) {
        matchTvAutoSwitchedRef.current = true;
        const next = matchTvAltUrl;
        setMatchTvAltUrl(matchTvUrl);
        setMatchTvUrl(next);
        setMatchTvMode('proxy');
        setMatchTvFrameReady(false);
        setMatchTvStalled(false);
        return;
      }
      setMatchTvStalled(true);
    }, 8000);
    return () => {
      if (revealTimer) window.clearTimeout(revealTimer);
      window.clearTimeout(timer);
    };
  }, [matchTvOpen, matchTvStreamType, matchTvUrl, matchTvFrameReady, matchTvMode, matchTvAltUrl]);

  useEffect(() => {
    if (!selectedMatchId) return;
    const m = bootstrap.matches.find((x) => x.id === selectedMatchId);
    if (!m || m.isLive) return;
    const targetMs = m.startTimeIso ? Date.parse(m.startTimeIso) : NaN;
    if (!Number.isFinite(targetMs) || targetMs <= Date.now()) return;
    setCountdownNowMs(Date.now());
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      setCountdownNowMs(now);
      if (now >= targetMs) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [selectedMatchId, bootstrap.matches]);

  useEffect(() => {
    if (activeBottomTab !== 'casino' || diamondCasinoLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/diamond/casino/games');
        const json = await res.json().catch(() => null);
        if (!cancelled && json && Array.isArray(json.games)) {
          const seen = new Set<string>();
          const unique: DiamondCasinoGameItem[] = [];
          for (const g of json.games as DiamondCasinoGameItem[]) {
            const ck = (g.name || '')
              .toLowerCase()
              .replace(/\bmac\s*88\b/g, '')
              .replace(/\blive\b/g, '')
              .replace(/[^a-z0-9]/g, '');
            const key = ck || `${g.gType}-${g.gmid}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(g);
          }
          setDiamondCasinoGames(unique);
        }
      } catch {
        // Ignore if Diamond casino isn't configured on this server
      } finally {
        if (!cancelled) setDiamondCasinoLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeBottomTab, diamondCasinoLoaded]);

  useEffect(() => {
    if (!activeDiamondTable) {
      setDiamondTableData(null);
      return;
    }
    let cancelled = false;
    const gType = activeDiamondTable.gType;
    const poll = async () => {
      try {
        const res = await fetch(`/api/diamond/casino/table/${encodeURIComponent(gType)}`);
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json) {
          setDiamondTableData({
            runners: [],
            results: [],
            error: json?.error || 'Live table feed unavailable right now.',
          });
          return;
        }
        const rawT1 = Array.isArray(json?.data?.t1)
          ? json.data.t1
          : Array.isArray(json?.t1)
            ? json.t1
            : [];
        const rawT2 = Array.isArray(json?.data?.t2)
          ? json.data.t2
          : Array.isArray(json?.t2)
            ? json.t2
            : [];
        const firstT1 = rawT1[0] || {};
        const runners = rawT1.slice(0, 12).map((r: any, idx: number) => ({
          name: String(r?.nat || r?.name || r?.runnerName || `Runner ${idx + 1}`),
          back: Number(r?.b1 ?? r?.back ?? r?.rate ?? r?.odds ?? 0) || 0,
          lay: Number(r?.l1 ?? r?.lay ?? 0) || 0,
          status: String(r?.gstatus || r?.status || ''),
        }));
        const results = rawT2
          .slice(0, 12)
          .map((x: any) => String(x?.win || x?.result || x?.nat || '').trim())
          .filter(Boolean);
        setDiamondTableData({
          mid: firstT1?.mid ? String(firstT1.mid) : json?.data?.mid ? String(json.data.mid) : undefined,
          autotime:
            firstT1?.autotime !== undefined
              ? String(firstT1.autotime)
              : json?.data?.autotime !== undefined
                ? String(json.data.autotime)
                : undefined,
          runners,
          results,
        });
      } catch {
        if (!cancelled) {
          setDiamondTableData({
            runners: [],
            results: [],
            error: 'Network error loading live table odds.',
          });
        }
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeDiamondTable]);

  const handleRefreshSports = async () => {
    setRefreshingSports(true);
    try {
      if (onRefreshBootstrap) {
        await onRefreshBootstrap(true);
      } else {
        await fetch('/api/client/bootstrap?refresh=1');
      }
    } finally {
      setRefreshingSports(false);
    }
  };

  const baseSelectedMatch = useMemo(() => {
    if (!selectedMatchId) return null;
    const found = bootstrap.matches.find((m) => m.id === selectedMatchId);
    if (found) return found;
    const fallbackBet =
      clientBets.find(
        (b) => b.matchId === selectedMatchId && (b.status === 'MATCHED' || b.status === 'OPEN')
      ) || clientBets.find((b) => b.matchId === selectedMatchId);
    if (!fallbackBet) return null;
    return {
      id: fallbackBet.matchId,
      sport: fallbackBet.sport,
      league: 'Diamond Live Exchange',
      title: fallbackBet.matchTitle,
      startTime: 'Live',
      isLive: true,
      hasMO: fallbackBet.marketType === 'MO',
      hasBM: fallbackBet.marketType === 'BM',
      hasFancy: fallbackBet.marketType === 'FANCY',
      betLocked: false,
      source: 'api' as const,
      runners: [],
    };
  }, [bootstrap.matches, selectedMatchId, clientBets]);

  useEffect(() => {
    if (!baseSelectedMatch || !baseSelectedMatch.id.startsWith('dm-')) {
      setDiamondMatchOverlay(null);
      return;
    }
    const sportToEtid: Record<string, string> = {
      cricket: '4',
      football: '1',
      tennis: '2',
      horserace: '7',
      greyhound: '4339',
      basketball: '7522',
      baseball: '7511',
    };
    const etId = sportToEtid[baseSelectedMatch.sport];
    const prefix = `dm-${baseSelectedMatch.sport}-`;
    const gmid = baseSelectedMatch.id.startsWith(prefix)
      ? baseSelectedMatch.id.slice(prefix.length)
      : '';
    if (!etId || !gmid) return;

    let cancelled = false;
    const matchId = baseSelectedMatch.id;

    const extractScoreText = (payload: any): string | undefined => {
      const root = payload?.data?.t1?.[0] || payload?.data?.t1 || payload?.data || payload;
      if (!root || typeof root !== 'object') return undefined;
      if (typeof root.score === 'string' && root.score.trim()) return root.score.trim();
      if (typeof root.spnnation1 === 'string' || typeof root.score1 === 'string') {
        const s1 = [root.spnnation1 || root.team1, root.score1].filter(Boolean).join(' ');
        const s2 = [root.spnnation2 || root.team2, root.score2].filter(Boolean).join(' ');
        const combined = [s1, s2, root.spnmessage].filter(Boolean).join(' · ');
        if (combined.trim()) return combined.trim();
      }
      if (
        typeof root.status === 'string' &&
        root.status.trim() &&
        root.status.length < 80 &&
        !/^\d+$/.test(root.status.trim()) &&
        !/^(open|active|suspended|true|false|ok|success|live|fancy|bookmaker)$/i.test(root.status.trim())
      ) {
        return root.status.trim();
      }
      return undefined;
    };

    const formatOddsSize = (raw: unknown): string => {
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) {
        const s = String(raw ?? '').trim();
        return s && s !== '0' ? s : '';
      }
      if (n >= 1000000) return `${Math.round((n / 1000000) * 10) / 10}M`;
      if (n >= 1000) return `${n >= 100000 ? Math.round(n / 1000) : Math.round((n / 1000) * 10) / 10}K`;
      return n % 1 === 0 ? `${Math.round(n)}` : `${Math.round(n * 100) / 100}`;
    };

    const extractNum = (raw: unknown): number | undefined => {
      if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : undefined;
      const cleaned = String(raw ?? '').replace(/,/g, '').trim();
      if (!cleaned || cleaned === '-') return undefined;
      const n = Number(cleaned);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
    };

    const extractDiamondMinMax = (mkt: any, fallbackSec?: any): { min?: number; max?: number } => {
      if (!mkt && !fallbackSec) return {};
      const firstSec =
        fallbackSec ||
        (Array.isArray(mkt?.section) && mkt.section[0]
          ? mkt.section[0]
          : Array.isArray(mkt?.runners) && mkt.runners[0]
            ? mkt.runners[0]
            : undefined);
      const rawMin =
        extractNum(mkt?.min) ??
        extractNum(mkt?.minbet) ??
        extractNum(mkt?.minBet) ??
        extractNum(mkt?.smin) ??
        extractNum(firstSec?.min) ??
        extractNum(firstSec?.minbet) ??
        extractNum(firstSec?.minBet) ??
        extractNum(firstSec?.smin);
      const maxbVal = extractNum(mkt?.maxb) ?? extractNum(firstSec?.maxb);
      const maxVal =
        extractNum(mkt?.max) ??
        extractNum(mkt?.maxbet) ??
        extractNum(mkt?.maxBet) ??
        extractNum(mkt?.smax) ??
        extractNum(firstSec?.max) ??
        extractNum(firstSec?.maxbet) ??
        extractNum(firstSec?.maxBet) ??
        extractNum(firstSec?.smax);
      const umaxVal = extractNum(mkt?.umaxbof) ?? extractNum(firstSec?.umaxbof);
      const resolvedMax =
        (maxbVal && maxbVal >= 100 ? maxbVal : undefined) ??
        (maxVal && maxVal >= 100 ? maxVal : undefined) ??
        (umaxVal && umaxVal >= 100 ? umaxVal : undefined) ??
        maxVal ??
        maxbVal;
      const resolvedMin =
        (rawMin && rawMin >= 100 ? rawMin : undefined) ??
        (rawMin && rawMin > 0 ? rawMin : undefined) ??
        (resolvedMax ? 100 : undefined);
      return {
        ...(resolvedMin !== undefined ? { min: resolvedMin } : {}),
        ...(resolvedMax !== undefined ? { max: resolvedMax } : {}),
      };
    };

    const isCricketMatch = baseSelectedMatch.sport === 'cricket';
    const parseOddsLadder = (
      oddsList: any[],
      side: 'back' | 'lay',
      fallbackPrice: unknown,
      fallbackSize: unknown,
      suspended: boolean,
      isBookmakerBhav = false
    ): { levels: Array<{ price: number; size: string }>; bestPrice: number; bestSize: string } => {
      if (suspended) {
        return { levels: [], bestPrice: 0, bestSize: '' };
      }
      const toValidPrice = (rawVal: unknown): number => {
        const rawP = Number(rawVal ?? 0);
        if (!Number.isFinite(rawP) || rawP <= 0) return 0;
        if (isBookmakerBhav) {
          return Math.round((1 + rawP / 100) * 1000) / 1000;
        }
        return rawP > 1 ? Math.round(rawP * 100) / 100 : 0;
      };
      const sideItems = oddsList.filter((o: any) => {
        const t = String(o?.otype || o?.oname || o?.type || '').toLowerCase();
        return t.includes(side);
      });
      const getRank = (o: any): number => {
        const on = String(o?.oname || '').toLowerCase();
        const m = on.match(/(\d+)$/);
        if (m) return Number(m[1]);
        const tno = Number(o?.tno);
        if (Number.isFinite(tno)) return tno + 1;
        return 99;
      };
      const byRank = new Map<number, { price: number; size: string }>();
      for (const o of sideItems) {
        const rk = getRank(o);
        const price = toValidPrice(o?.odds ?? o?.price ?? 0);
        const size = price > 1 ? formatOddsSize(o?.size ?? o?.amount) : '';
        if (rk >= 1 && rk <= 3) {
          if (!byRank.has(rk) || (byRank.get(rk)!.price <= 1 && price > 1)) {
            byRank.set(rk, { price, size });
          }
        }
      }
      let levels: Array<{ price: number; size: string }> = [];
      if (byRank.size >= 2 || sideItems.length >= 2) {
        const r1 = byRank.get(1) || { price: 0, size: '' };
        const r2 = byRank.get(2) || { price: 0, size: '' };
        const r3 = byRank.get(3) || { price: 0, size: '' };
        levels = side === 'back' ? [r3, r2, r1] : [r1, r2, r3];
      } else if (byRank.has(1)) {
        levels = [byRank.get(1)!];
      } else if (sideItems[0]) {
        const price = toValidPrice(sideItems[0]?.odds ?? sideItems[0]?.price ?? 0);
        levels = [{ price, size: price > 1 ? formatOddsSize(sideItems[0]?.size ?? sideItems[0]?.amount) : '' }];
      } else {
        const price = toValidPrice(fallbackPrice);
        levels = [{ price, size: price > 1 ? formatOddsSize(fallbackSize) : '' }];
      }
      const bestObj =
        byRank.get(1)?.price && byRank.get(1)!.price > 1
          ? byRank.get(1)!
          : levels.find((l) => l.price > 1) || { price: 0, size: '' };
      return { levels, bestPrice: bestObj.price, bestSize: bestObj.size };
    };

    const parseSections = (marketObj: any, maxRunners = 4, isBookmakerBhav = false): OddsRunner[] | undefined => {
      const secs = Array.isArray(marketObj?.section)
        ? marketObj.section
        : Array.isArray(marketObj?.runners)
          ? marketObj.runners
          : [];
      if (secs.length === 0) return undefined;
      const detectBmBhav =
        isBookmakerBhav ||
        String(marketObj?.gtype || '').toLowerCase().trim() === 'match1' ||
        String(marketObj?.mname || '').toUpperCase().includes('BOOKMAKER');
      const mSt = String(marketObj?.gstatus || marketObj?.status || marketObj?.marketStatus || '').trim().toUpperCase();
      const mHardLock =
        mSt.includes('BALL') ||
        mSt.includes('CLOSED') ||
        mSt.includes('SETTLED') ||
        mSt.includes('VOID') ||
        mSt.includes('STARTING');
      const mSoftLock =
        mHardLock ||
        mSt.includes('SUSP') ||
        mSt.includes('INACTIVE') ||
        mSt.includes('LOCK') ||
        mSt === '0' ||
        mSt === 'FALSE';
      const hasAnyActiveSec = secs.slice(0, maxRunners).some((sec: any) => {
        const sSt = String(sec?.gstatus || sec?.GameStatus || sec?.status || sec?.bstatus || '').trim().toUpperCase();
        return (
          sSt === 'ACTIVE' ||
          sSt === 'OPEN' ||
          sSt === 'LIVE' ||
          sSt === 'MATCH_OPEN' ||
          Number(sec?.gscode) === 1
        );
      });
      const enforceMarketLock = mSoftLock && (mHardLock || !hasAnyActiveSec);

      return secs.slice(0, maxRunners).map((sec: any, idx: number) => {
        const sSt = String(sec?.gstatus || sec?.GameStatus || sec?.status || sec?.bstatus || '').trim().toUpperCase();
        const sSusp =
          sSt.includes('BALL') ||
          sSt.includes('SUSP') ||
          sSt.includes('CLOSED') ||
          sSt.includes('INACTIVE') ||
          sSt.includes('LOCK') ||
          sSt.includes('STARTING') ||
          sSt.includes('SETTLED') ||
          sSt.includes('VOID') ||
          sSt === '0' ||
          sSt === 'FALSE';
        const sActive =
          sSt === 'ACTIVE' ||
          sSt === 'OPEN' ||
          sSt === 'LIVE' ||
          sSt === 'MATCH_OPEN';
        const suspended = enforceMarketLock || sSusp || (mSoftLock && !sActive);
        const effSt = enforceMarketLock ? mSt : (sSusp ? sSt : mSt);
        const isBall = isCricketMatch && effSt.includes('BALL');
        const statusLabel = isBall
          ? 'BALL RUNNING'
          : suspended
          ? (effSt === '0' || effSt === 'FALSE' || effSt.includes('BALL') ? 'SUSPENDED' : effSt || 'SUSPENDED')
          : undefined;
        const oddsList = Array.isArray(sec?.odds) ? sec.odds : [];
        const backInfo = parseOddsLadder(oddsList, 'back', sec?.backPrice ?? sec?.b1, sec?.backSize ?? sec?.bs1, suspended, detectBmBhav);
        const layInfo = parseOddsLadder(oddsList, 'lay', sec?.layPrice ?? sec?.l1, sec?.laySize ?? sec?.ls1, suspended, detectBmBhav);
        const selId = String(sec?.sid ?? sec?.selectionId ?? sec?.SelectionId ?? sec?.id ?? '').trim();
        return {
          name: String(sec?.nat || sec?.name || sec?.rname || `Runner ${idx + 1}`),
          ...(selId ? { selectionId: selId } : {}),
          backPrice: backInfo.bestPrice,
          backSize: backInfo.bestSize,
          layPrice: layInfo.bestPrice,
          laySize: layInfo.bestSize,
          ...(backInfo.levels.length > 0 ? { backLevels: backInfo.levels } : {}),
          ...(layInfo.levels.length > 0 ? { layLevels: layInfo.levels } : {}),
          ...(suspended ? { suspended: true, statusLabel: statusLabel || 'SUSPENDED' } : {}),
        };
      });
    };

    const unwrapDiamondMarkets = (json: any): { root: any; markets: any[] } => {
      let cur = json?.data ?? json;
      let guard = 0;
      while (
        cur &&
        !Array.isArray(cur) &&
        typeof cur === 'object' &&
        'data' in cur &&
        cur.data &&
        typeof cur.data === 'object' &&
        guard < 4
      ) {
        cur = cur.data;
        guard++;
      }
      const root = cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : {};
      const toArr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
      const markets = Array.isArray(cur)
        ? cur
        : [
            ...toArr(root?.t1),
            ...toArr(root?.markets),
            ...toArr(json?.t1),
          ];
      return { root, markets };
    };

    const buildRunnersSig = (list?: OddsRunner[]): string =>
      list
        ? list
            .map(
              (r) =>
                `${r.name}:${r.backPrice}:${r.backSize}:${r.layPrice}:${r.laySize}:${r.suspended ? 1 : 0}:${r.statusLabel || ''}:${(r.backLevels || []).map((l) => `${l.price}/${l.size}`).join(',')}:${(r.layLevels || []).map((l) => `${l.price}/${l.size}`).join(',')}`
            )
            .join('|')
        : '';

    let lastOddsSig = '';
    let lastScoreSig = '';
    let oddsInFlight = false;
    const fetchLiveOdds = async () => {
      if (oddsInFlight) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      oddsInFlight = true;
      const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const abortTimer = abortCtrl ? window.setTimeout(() => abortCtrl.abort(), 4500) : null;
      try {
        const res = await fetch(
          `/api/diamond/sports/gamedata/${encodeURIComponent(etId)}/${encodeURIComponent(gmid)}`,
          abortCtrl ? { signal: abortCtrl.signal } : undefined
        );
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (cancelled) return;

        const serverParsed = json?._parsed && typeof json._parsed === 'object' ? json._parsed : null;

        let runners: OddsRunner[] | undefined;
        let bmRunners: OddsRunner[] | undefined;
        let miniBmRunners: OddsRunner[] | undefined;
        let miniBmTitle: string | undefined;
        let tossRunners: OddsRunner[] | undefined;
        let extraMarkets: ExtraExchangeMarket[] = [];
        let fancyLines: FancyLine[] = [];
        let moMarketId: string | undefined;
        let bmMarketId: string | undefined;
        let miniBmMarketId: string | undefined;
        let tossMarketId: string | undefined;
        let moMin: number | undefined;
        let moMax: number | undefined;
        let bmMin: number | undefined;
        let bmMax: number | undefined;
        let miniBmMin: number | undefined;
        let miniBmMax: number | undefined;
        let tossMin: number | undefined;
        let tossMax: number | undefined;
        let hasMarketData = false;
        let marketBallRunning = false;
        let marketStatusLabel: string | undefined;
        let marketRemark: string | undefined;

        if (serverParsed) {
          hasMarketData = Boolean(serverParsed.hasMarketData);
          runners = Array.isArray(serverParsed.runners) ? serverParsed.runners : undefined;
          bmRunners = Array.isArray(serverParsed.bmRunners) ? serverParsed.bmRunners : undefined;
          miniBmRunners = Array.isArray(serverParsed.miniBmRunners) ? serverParsed.miniBmRunners : undefined;
          miniBmTitle = typeof serverParsed.miniBmTitle === 'string' && serverParsed.miniBmTitle.trim() ? serverParsed.miniBmTitle.trim() : undefined;
          tossRunners = Array.isArray(serverParsed.tossRunners) ? serverParsed.tossRunners : undefined;
          extraMarkets = Array.isArray(serverParsed.extraMarkets) ? serverParsed.extraMarkets : [];
          fancyLines = Array.isArray(serverParsed.fancyLines) ? serverParsed.fancyLines : [];
          moMarketId = typeof serverParsed.moMarketId === 'string' ? serverParsed.moMarketId : undefined;
          bmMarketId = typeof serverParsed.bmMarketId === 'string' ? serverParsed.bmMarketId : undefined;
          miniBmMarketId = typeof serverParsed.miniBmMarketId === 'string' ? serverParsed.miniBmMarketId : undefined;
          tossMarketId = typeof serverParsed.tossMarketId === 'string' ? serverParsed.tossMarketId : undefined;
          moMin = extractNum(serverParsed.moMin);
          moMax = extractNum(serverParsed.moMax);
          bmMin = extractNum(serverParsed.bmMin);
          bmMax = extractNum(serverParsed.bmMax);
          miniBmMin = extractNum(serverParsed.miniBmMin);
          miniBmMax = extractNum(serverParsed.miniBmMax);
          tossMin = extractNum(serverParsed.tossMin);
          tossMax = extractNum(serverParsed.tossMax);
          const anyRunnerBall = isCricketMatch && (
            (runners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL')) ||
            (bmRunners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL'))
          );
          marketBallRunning = isCricketMatch && Boolean(serverParsed.marketBallRunning || anyRunnerBall);
          const rawMktStatus =
            typeof serverParsed.marketStatusLabel === 'string' && serverParsed.marketStatusLabel.trim()
              ? serverParsed.marketStatusLabel.trim()
              : marketBallRunning
                ? 'BALL RUNNING'
                : undefined;
          marketStatusLabel =
            !isCricketMatch && rawMktStatus && rawMktStatus.toUpperCase().includes('BALL')
              ? 'SUSPENDED'
              : rawMktStatus;
          marketRemark =
            typeof serverParsed.marketRemark === 'string' && serverParsed.marketRemark.trim()
              ? serverParsed.marketRemark.trim()
              : undefined;
        } else {
          const { root: rawRoot, markets: rawMarkets } = unwrapDiamondMarkets(json);
          const toArr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
          const isPrimaryMo = (m: any) => {
            const mn = String(m?.mname || '').toUpperCase().trim();
            const gt = String(m?.gtype || '').toLowerCase().trim();
            return (
              (mn === 'MATCH_ODDS' || mn === 'MATCH ODDS' || mn === 'ODDS' || mn === 'MATCH RESULT' || mn === '1X2') &&
              (gt === 'match' || gt === '' || !gt.includes('fancy'))
            );
          };
          const isPrimaryBm = (m: any) => {
            const mn = String(m?.mname || '').toUpperCase().trim();
            return (
              (mn.includes('BOOKMAKER') || mn === 'BM') &&
              !mn.includes('MINI') &&
              !mn.includes('BOOKMAKER 2') &&
              !mn.includes('BOOKMAKER2') &&
              !mn.includes('SET') &&
              !mn.includes('OVER') &&
              !mn.includes('TIED') &&
              !mn.includes('TOSS') &&
              !mn.includes('HALF') &&
              !mn.includes('HANDICAP')
            );
          };
          const isMiniBmMkt = (m: any) => {
            const mn = String(m?.mname || '').toUpperCase().trim();
            return mn.includes('MINIBM') || mn.includes('MINI BM') || mn.includes('MINI BOOKMAKER') || mn === 'BM2' || mn.includes('BOOKMAKER 2');
          };
          const isTossMkt = (m: any) => {
            const mn = String(m?.mname || '').toUpperCase().trim();
            return mn.includes('TOSS');
          };
          const isExchangeExtraMkt = (m: any) => {
            if (!m || typeof m !== 'object') return false;
            if (isPrimaryMo(m) || isPrimaryBm(m) || isMiniBmMkt(m) || isTossMkt(m)) return false;
            const gt = String(m?.gtype || '').toLowerCase().trim();
            const mn = String(m?.mname || '').toUpperCase().trim();
            if (gt === 'fancy' || gt === 'fancy1' || gt === 'fancy2' || gt === 'meter' || gt === 'khado' || gt === 'oddeven') {
              return false;
            }
            if (mn === 'NORMAL' || mn === 'OVER BY OVER' || mn === 'W/P MARKET' || mn === 'METER' || mn === 'KHADO' || mn === 'ODD/EVEN' || mn === 'ODD EVEN' || mn === 'BALL BY BALL') {
              return false;
            }
            const secs = toArr(m?.section).length > 0 ? toArr(m?.section) : toArr(m?.runners);
            if (secs.length === 0) return false;
            return (
              gt === 'match' ||
              gt === 'match1' ||
              mn.includes('TIED') ||
              mn.includes('SUPER OVER') ||
              mn.includes('OVER_UNDER') ||
              mn.includes('BM_') ||
              mn.includes('NEXT GOAL') ||
              mn.includes('BOTH TEAMS TO SCORE') ||
              mn.includes('SET WINNER') ||
              mn.includes('GAME WINNER') ||
              mn.includes('GAME TO DEUCE') ||
              mn.includes('POINT WINNER') ||
              mn.includes('HALF') ||
              mn.includes('HANDICAP') ||
              mn.includes('DRAW NO BET') ||
              mn.includes('DOUBLE CHANCE') ||
              mn.includes('CORRECT SCORE')
            );
          };

          const rawMo = rawMarkets.find(isPrimaryMo);
          const rawBm = rawMarkets.find(isPrimaryBm) || toArr(rawRoot?.t2)[0];
          const rawMiniBm = rawMarkets.find(isMiniBmMkt);
          const rawToss = rawMarkets.find(isTossMkt);

          const moLimits = extractDiamondMinMax(rawMo);
          const bmLimits = extractDiamondMinMax(rawBm);
          const miniBmLimits = extractDiamondMinMax(rawMiniBm);
          const tossLimits = extractDiamondMinMax(rawToss);
          moMin = moLimits.min;
          moMax = moLimits.max;
          bmMin = bmLimits.min;
          bmMax = bmLimits.max;
          miniBmMin = miniBmLimits.min;
          miniBmMax = miniBmLimits.max;
          tossMin = tossLimits.min;
          tossMax = tossLimits.max;

          runners = rawMo ? parseSections(rawMo, 4, false) : undefined;
          bmRunners = rawBm ? parseSections(rawBm, 4, true) : undefined;
          miniBmRunners = rawMiniBm ? parseSections(rawMiniBm, 4, true) : undefined;
          miniBmTitle = typeof rawMiniBm?.mname === 'string' && rawMiniBm.mname.trim() ? rawMiniBm.mname.trim() : undefined;
          tossRunners = rawToss ? parseSections(rawToss, 4, false) : undefined;

          const pickMid = (rawObj: any): string | undefined => {
            const val = String(rawObj?.mid ?? rawObj?.marketId ?? rawObj?.market_id ?? '').trim();
            return val || undefined;
          };
          moMarketId = pickMid(rawMo);
          bmMarketId = pickMid(rawBm);
          miniBmMarketId = pickMid(rawMiniBm);
          tossMarketId = pickMid(rawToss);

          const extraRunnerTitles = new Set<string>();
          for (let i = 0; i < rawMarkets.length && extraMarkets.length < 24; i++) {
            const mk = rawMarkets[i];
            if (!isExchangeExtraMkt(mk)) continue;
            const mkTitle = String(mk?.mname || '').trim();
            if (!mkTitle) continue;
            const gt = String(mk?.gtype || '').toLowerCase();
            const up = mkTitle.toUpperCase();
            const isBm = gt === 'match1' || up.startsWith('BM ') || up.startsWith('BM_') || up.includes('BOOKMAKER');
            const parsedRunners = parseSections(mk, 6, isBm);
            if (!parsedRunners || parsedRunners.length === 0) continue;
            const hasDepth = parsedRunners.some(
              (r) => (r.backLevels && r.backLevels.length > 1) || (r.layLevels && r.layLevels.length > 1)
            );
            const mkLimits = extractDiamondMinMax(mk);
            const snoNum = Number(mk?.sno);
            extraMarkets.push({
              id: String(mk?.mid || `ex-${i}-${mkTitle}`),
              title: mkTitle.replace(/_/g, ' '),
              marketType: isBm ? 'BM' : 'MO',
              ...(mkLimits.min ? { min: mkLimits.min } : {}),
              ...(mkLimits.max ? { max: mkLimits.max } : {}),
              hasDepth,
              sortOrder: Number.isFinite(snoNum) && snoNum > 0 ? snoNum : 900 + i,
              runners: parsedRunners,
            });
            const mkLow = mkTitle.toLowerCase();
            const mkNorm = mkLow.replace(/_/g, ' ');
            extraRunnerTitles.add(mkLow);
            extraRunnerTitles.add(mkNorm);
            for (const pr of parsedRunners) {
              extraRunnerTitles.add(`${mkLow}:${pr.name}`.toLowerCase());
              extraRunnerTitles.add(`${mkNorm}:${pr.name}`.toLowerCase());
              if (!isCricketMatch) extraRunnerTitles.add(pr.name.toLowerCase());
            }
          }
          extraMarkets.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

          const isFancyLabel = (raw: string): boolean => {
            const mn = raw.toUpperCase();
            return (
              mn.includes('FANCY') ||
              mn.includes('SESSION') ||
              mn.includes('NORMAL') ||
              mn.includes('METER') ||
              mn.includes('ODDEVEN') ||
              mn.includes('ODD EVEN') ||
              mn.includes('ODD/EVEN') ||
              mn.includes('ODD_EVEN') ||
              mn.includes('KHADO') ||
              mn.includes('OVER') ||
              mn.includes('BALL') ||
              mn.includes('LINE') ||
              mn.includes('WICKET') ||
              mn.includes('RUN') ||
              mn.includes('BOUNDARY') ||
              mn.includes('INNINGS') ||
              mn.includes('PARTNERSHIP') ||
              mn.includes('PLAYER')
            );
          };
          const collected: FancyLine[] = [];
          const seen = new Set<string>();
          const pushFancyRow = (s: any, fallbackCat: string, parentStatus?: unknown, parentGtype?: string) => {
            if (!s || typeof s !== 'object' || collected.length >= 400) return;
            const title = String(
              s?.nat ||
                s?.nation ||
                s?.name ||
                s?.RunnerName ||
                s?.runnerName ||
                s?.rname ||
                s?.fancyName ||
                s?.fancy_name ||
                s?.question ||
                s?.title ||
                s?.mname ||
                ''
            ).trim();
            if (!title) return;
            const id = String(s?.sid || s?.mid || s?.SelectionId || `dm-f-${collected.length}`);
            const key = `${id}:${title.toLowerCase()}`;
            if (seen.has(key)) return;
            seen.add(key);
            const oddsList = Array.isArray(s?.odds) ? s.odds : Array.isArray(s?.oddDatas) ? s.oddDatas : [];
            const pick = (side: 'back' | 'lay') => {
              const alt = side === 'back' ? 'yes' : 'no';
              const match = oddsList.filter((o: any) => {
                const t = String(o?.otype || o?.oname || o?.type || '').toLowerCase();
                return t.includes(side) || t.includes(alt);
              });
              const best =
                match.find((o: any) => {
                  const on = String(o?.oname || '').toLowerCase();
                  return (on.endsWith('1') || Number(o?.tno) === 0 || Number(o?.tno) === 1) && Number(o?.odds ?? o?.price ?? 0) > 0;
                }) ||
                match.find((o: any) => Number(o?.odds ?? o?.price ?? 0) > 0) ||
                match[0];
              if (best) {
                const run = Number(best?.odds ?? best?.price ?? 0);
                const rate = Number(best?.size ?? 100);
                return {
                  run: Number.isFinite(run) && run > 0 ? run : 0,
                  rate: Number.isFinite(rate) && rate > 0 ? rate : 100,
                };
              }
              const rawRun =
                side === 'back'
                  ? s?.yesRun ?? s?.BackPrice1 ?? s?.b1 ?? s?.back1 ?? s?.b
                  : s?.noRun ?? s?.LayPrice1 ?? s?.l1 ?? s?.lay1 ?? s?.l;
              const rawRate =
                side === 'back'
                  ? s?.yesPrice ?? s?.BackSize1 ?? s?.bs1 ?? s?.backSize ?? 100
                  : s?.noPrice ?? s?.LaySize1 ?? s?.ls1 ?? s?.laySize ?? 100;
              const run = Number(rawRun ?? 0);
              const rate = Number(rawRate ?? 100);
              return {
                run: Number.isFinite(run) && run > 0 ? run : 0,
                rate: Number.isFinite(rate) && rate > 0 ? rate : 100,
              };
            };
            const lay = pick('lay');
            const back = pick('back');
            const stRaw = String(s?.gstatus ?? s?.GameStatus ?? s?.status ?? parentStatus ?? '').trim().toUpperCase();
            const isZeroCode = s?.gscode !== undefined && Number(s.gscode) === 0;
            const isSusp = isZeroCode || stRaw.includes('SUSP') || stRaw.includes('BALL') || stRaw.includes('CLOSED') || stRaw.includes('LOCK') || stRaw.includes('STARTING');
            const cat = String(fallbackCat || s?.mname || s?.gtype || 'FANCY')
              .replace(/_/g, ' ')
              .trim()
              .toUpperCase();
            const gtLow = String(s?.gtype || parentGtype || '').toLowerCase().trim();
            const oddsMode: 'DECIMAL' | 'SESSION' =
              gtLow === 'fancy1' ||
              gtLow === 'fancy2' ||
              gtLow === 'oddeven' ||
              cat.includes('FANCY1') ||
              cat.includes('FANCY2') ||
              cat.includes('ODD')
                ? 'DECIMAL'
                : 'SESSION';
            const fLimits = extractDiamondMinMax(s);
            collected.push({
              id,
              title,
              noRun: lay.run,
              noPrice: lay.rate,
              yesRun: back.run,
              yesPrice: back.rate,
              oddsMode,
              ...(fLimits.min ? { min: fLimits.min } : {}),
              ...(fLimits.max ? { max: fLimits.max } : {}),
              locked: isSusp || (lay.run <= 0 && back.run <= 0),
              ...(cat && cat !== 'FANCY' ? { category: cat } : {}),
              ...(isSusp ? { statusLabel: stRaw.includes('STARTING') ? 'STARTING SOON' : isCricketMatch && stRaw.includes('BALL') ? 'BALL RUNNING' : 'SUSPENDED' } : {}),
            });
          };
          const fancyContainers = [
            ...rawMarkets.filter((m) => {
              if (isExchangeExtraMkt(m)) return false;
              const mn = String(m?.mname || m?.gtype || '').toUpperCase();
              return !mn.includes('BOOKMAKER') && !mn.includes('MATCH_ODDS') && !mn.includes('TOSS') && isFancyLabel(mn);
            }),
            ...toArr(rawRoot?.t3),
            ...toArr(rawRoot?.t4),
            ...toArr(rawRoot?.fancy),
            ...toArr(rawRoot?.fancy1),
            ...toArr(rawRoot?.normal),
            ...toArr(rawRoot?.sessions),
            ...toArr(rawRoot?.session),
            ...toArr(rawRoot?.meter),
            ...toArr(rawRoot?.khado),
            ...toArr(rawRoot?.oddeven),
            ...toArr(json?.t3),
            ...toArr(json?.fancy),
          ];
          for (const fc of fancyContainers) {
            if (!fc || typeof fc !== 'object') continue;
            const cat = String(fc?.mname || fc?.gtype || 'FANCY');
            const fcStatus = fc?.gstatus ?? fc?.status ?? fc?.marketStatus;
            const fcGtype = String(fc?.gtype || '').toLowerCase();
            const secs = Array.isArray(fc?.section) ? fc.section : Array.isArray(fc?.runners) ? fc.runners : [];
            if (secs.length > 0) {
              for (const s of secs) pushFancyRow(s, cat, fcStatus, fcGtype);
            } else {
              pushFancyRow(fc, cat, fcStatus, fcGtype);
            }
          }
          fancyLines =
            extraRunnerTitles.size > 0
              ? collected.filter((fl) => {
                  const catLow = String(fl.category || '').trim().toLowerCase().replace(/_/g, ' ');
                  const titleLow = String(fl.title || '').trim().toLowerCase();
                  if (extraRunnerTitles.has(catLow)) return false;
                  if (extraRunnerTitles.has(`${catLow}:${titleLow}`)) return false;
                  if (!isCricketMatch && extraRunnerTitles.has(titleLow)) return false;
                  return true;
                })
              : collected;

          hasMarketData = Boolean(rawMarkets.length > 0 || rawBm || rawMiniBm || rawToss || fancyLines.length > 0);
          const anyRunnerBallRunning = isCricketMatch && (
            (runners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL')) ||
            (bmRunners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL'))
          );
          marketBallRunning = isCricketMatch && anyRunnerBallRunning;
          marketStatusLabel = marketBallRunning ? 'BALL RUNNING' : undefined;
        }

        const hasMO = Boolean(runners && runners.length > 0);
        const hasBM = Boolean(bmRunners && bmRunners.length > 0);

        if (
          !cancelled &&
          (hasMarketData || hasMO || hasBM || miniBmRunners || tossRunners || extraMarkets.length > 0 || fancyLines.length > 0 || marketBallRunning || marketStatusLabel)
        ) {
          const prevBallRun = prevMarketBallRunningRef;
          const ballJustEnded = prevBallRun && !marketBallRunning;
          prevMarketBallRunningRef = marketBallRunning;
          if (ballJustEnded) {
            void fetchLiveScore();
          }
          const changed = new Set<string>();
          const track = (group: string, list?: OddsRunner[]) => {
            if (!list) return;
            for (const r of list) {
              const bKey = `${matchId}:${group}:${r.name}:B`;
              const lKey = `${matchId}:${group}:${r.name}:L`;
              const bVal = `${r.backPrice}:${r.backSize}`;
              const lVal = `${r.layPrice}:${r.laySize}`;
              const prevB = prevOddsTickRef.current.get(bKey);
              const prevL = prevOddsTickRef.current.get(lKey);
              if (prevB !== undefined && prevB !== bVal && r.backPrice > 1) changed.add(`${group}:${r.name}:B`);
              if (prevL !== undefined && prevL !== lVal && r.layPrice > 1) changed.add(`${group}:${r.name}:L`);
              prevOddsTickRef.current.set(bKey, bVal);
              prevOddsTickRef.current.set(lKey, lVal);
            }
          };
          track('mo', runners);
          track('bm', bmRunners);
          track('minibm', miniBmRunners);
          track('toss', tossRunners);
          if (changed.size > 0) {
            setFlashedOddsKeys(changed);
            setTimeout(() => {
              if (!cancelled) setFlashedOddsKeys(new Set());
            }, 450);
          }

          const extraSig = extraMarkets
            .map((em) => `${em.id}:${em.title}:${em.min || 0}-${em.max || 0}:${buildRunnersSig(em.runners)}`)
            .join('||');
          const fancySig = fancyLines
            .map((fl) => `${fl.id}:${fl.noRun}:${fl.noPrice}:${fl.yesRun}:${fl.yesPrice}:${fl.locked ? 1 : 0}:${fl.statusLabel || ''}`)
            .join('|');
          const oddsSig = [
            hasMarketData ? 1 : 0,
            hasMO ? 1 : 0,
            hasBM ? 1 : 0,
            buildRunnersSig(runners),
            buildRunnersSig(bmRunners),
            buildRunnersSig(miniBmRunners),
            buildRunnersSig(tossRunners),
            extraSig,
            fancySig,
            `${moMin || 0}-${moMax || 0}/${bmMin || 0}-${bmMax || 0}/${miniBmMin || 0}-${miniBmMax || 0}/${tossMin || 0}-${tossMax || 0}`,
            marketBallRunning ? 1 : 0,
            marketStatusLabel || '',
            marketRemark || '',
          ].join('###');

          if (oddsSig === lastOddsSig) {
            return;
          }
          lastOddsSig = oddsSig;

          setDiamondMatchOverlay((prev) => {
            const sameMatch = prev?.matchId === matchId;
            return {
              matchId,
              scoreText: sameMatch ? prev.scoreText : undefined,
              scorecard: sameMatch ? prev.scorecard : undefined,
              hasMarketData,
              hasMO,
              hasBM,
              runners: hasMarketData ? (runners || []) : (runners || (sameMatch ? prev.runners : undefined)),
              bmRunners: hasMarketData ? (bmRunners || []) : (bmRunners || (sameMatch ? prev.bmRunners : undefined)),
              miniBmRunners: miniBmRunners || (sameMatch ? prev.miniBmRunners : undefined),
              miniBmTitle: miniBmTitle || (sameMatch ? prev.miniBmTitle : undefined),
              tossRunners: tossRunners || (sameMatch ? prev.tossRunners : undefined),
              moMarketId: moMarketId || (sameMatch ? prev.moMarketId : undefined),
              bmMarketId: bmMarketId || (sameMatch ? prev.bmMarketId : undefined),
              miniBmMarketId: miniBmMarketId || (sameMatch ? prev.miniBmMarketId : undefined),
              tossMarketId: tossMarketId || (sameMatch ? prev.tossMarketId : undefined),
              moMin: moMin ?? (sameMatch ? prev.moMin : undefined),
              moMax: moMax ?? (sameMatch ? prev.moMax : undefined),
              bmMin: bmMin ?? (sameMatch ? prev.bmMin : undefined),
              bmMax: bmMax ?? (sameMatch ? prev.bmMax : undefined),
              miniBmMin: miniBmMin ?? (sameMatch ? prev.miniBmMin : undefined),
              miniBmMax: miniBmMax ?? (sameMatch ? prev.miniBmMax : undefined),
              tossMin: tossMin ?? (sameMatch ? prev.tossMin : undefined),
              tossMax: tossMax ?? (sameMatch ? prev.tossMax : undefined),
              extraMarkets: hasMarketData
                ? extraMarkets
                : extraMarkets.length > 0
                ? extraMarkets
                : sameMatch
                ? prev.extraMarkets
                : undefined,
              fancyLines: hasMarketData
                ? fancyLines
                : fancyLines.length > 0
                ? fancyLines
                : sameMatch
                ? prev.fancyLines
                : undefined,
              marketBallRunning,
              marketStatusLabel,
              marketRemark,
            };
          });
        }
      } catch {
        // Ignore transient live feed polling failures
      } finally {
        if (abortTimer !== null) window.clearTimeout(abortTimer);
        oddsInFlight = false;
      }
    };

    let prevMarketBallRunningRef = false;
    let scoreInFlight = false;
    let scoreReqSeq = 0;
    const fetchLiveScore = async (force = false) => {
      if (scoreInFlight && !force) return;
      if (!force && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      scoreInFlight = true;
      const mySeq = ++scoreReqSeq;
      const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const abortTimer = abortCtrl ? window.setTimeout(() => abortCtrl.abort(), 3500) : null;
      try {
        const scQs = new URLSearchParams();
        if (force) scQs.set('refresh', '1');
        if (etId) scQs.set('etId', etId);
        if (baseSelectedMatch.runners?.[0]?.name) scQs.set('t1', baseSelectedMatch.runners[0].name);
        if (baseSelectedMatch.runners?.[1]?.name) scQs.set('t2', baseSelectedMatch.runners[1].name);
        const res = await fetch(
          `/api/diamond/sports/scoreboard/${encodeURIComponent(gmid)}${scQs.toString() ? `?${scQs.toString()}` : ''}`,
          abortCtrl ? { signal: abortCtrl.signal } : undefined
        );
        if (!res.ok || cancelled || mySeq !== scoreReqSeq) return;
        const json = await res.json();
        if (cancelled || mySeq !== scoreReqSeq) return;
        const sc = json?.scorecard || null;
        const score = sc?.summaryText || extractScoreText(json);
        if (!cancelled && (score || sc)) {
          // Auto-record live ball-by-ball transitions for the ACTIVE batting team/innings
          const curBatSide: 1 | 2 = sc?.battingSide === 2 ? 2 : 1;
          const rawActive = String(
            sc?.activeScore || (curBatSide === 2 ? sc?.score2 : sc?.score1) || sc?.score2 || sc?.score1 || ''
          ).trim();
          const m = rawActive.match(/(\d+)\s*\/\s*(\d+)(?:\s*\(([^)/]+))?/);
          if (m) {
            const runs = Number(m[1]);
            const wkts = Number(m[2]);
            const ov = String(m[3] || '').trim();
            const newestOverTok =
              Array.isArray(sc?.overGroups) && sc.overGroups[0]?.balls?.length > 0
                ? sc.overGroups[0].balls[sc.overGroups[0].balls.length - 1]
                : '';
            const lastTok = String(
              sc?.ballEventLabel ||
                sc?.ballDecision ||
                newestOverTok ||
                sc?.lastBalls?.[sc.lastBalls.length - 1] ||
                ''
            )
              .trim()
              .toUpperCase();
            const ovNum = (() => {
              const p = ov.split('.');
              const whole = Number(p[0]);
              const balls = Number(p[1] || 0);
              return Number.isFinite(whole) ? whole + Math.min(5, Math.max(0, balls)) / 6 : NaN;
            })();
            const prevSnap = lastScoreSnapRef.current;
            if (!prevSnap || prevSnap.matchId !== matchId || prevSnap.battingSide !== curBatSide) {
              if (prevSnap && prevSnap.matchId === matchId && prevSnap.battingSide !== curBatSide) {
                setLiveBallLog([
                  {
                    text: `${curBatSide === 2 ? (sc?.team2 || '2ND INNINGS') : (sc?.team1 || '1ST INNINGS')} INNINGS STARTED`,
                    isDivider: true,
                  },
                ]);
              }
              lastScoreSnapRef.current = { matchId, battingSide: curBatSide, runs, wkts, overs: ov, ball: lastTok };
              if (Number.isFinite(ovNum)) {
                setLiveRunHistory([{ over: Number(ovNum.toFixed(2)), runs, wicket: false }]);
              }
            } else if (prevSnap.runs !== runs || prevSnap.wkts !== wkts || prevSnap.overs !== ov || (lastTok && prevSnap.ball !== lastTok)) {
              const dRuns = runs - prevSnap.runs;
              const dWkts = wkts - prevSnap.wkts;
              const striker = sc?.batsmen?.find((b: any) => b.isStriker)?.name || sc?.batsmen?.[0]?.name || '';
              const bowler = sc?.bowlers?.[0]?.name || '';
              const actor = bowler && striker ? `${bowler.toUpperCase()} TO ${striker.toUpperCase()}, ` : '';
              let desc = '';
              if (dWkts > 0 || sc?.ballEventKind === 'wicket') {
                desc = `${actor}${sc?.ballEventLabel || 'WICKET! OUT'}`;
              } else if (sc?.ballEventKind === 'third_umpire' || lastTok.includes('THIRD UMPIRE')) {
                desc = `${actor}THIRD UMPIRE`;
              } else if (sc?.ballEventKind === 'free_hit' || lastTok.includes('FREE HIT')) {
                desc = `${actor}FREE HIT`;
              } else if (sc?.ballEventKind === 'noball' || lastTok === 'NB' || lastTok.startsWith('NB')) {
                desc = `${actor}NO BALL${dRuns > 1 ? ` +${dRuns - 1}` : ''}`;
              } else if (sc?.ballEventKind === 'wide' || lastTok === 'WD' || lastTok.startsWith('WD')) {
                desc = `${actor}WIDE${dRuns > 1 ? ` +${dRuns - 1}` : ''}`;
              } else if (dRuns === 6) desc = `${actor}SIX! 6 RUNS`;
              else if (dRuns === 4) desc = `${actor}FOUR! 4 RUNS`;
              else if (dRuns > 0) desc = `${actor}${dRuns} ${dRuns === 1 ? 'RUN' : 'RUNS'}`;
              else if (ov !== prevSnap.overs) desc = `${actor}NO RUN`;
              if (desc) {
                setLiveBallLog((old) => [
                  {
                    score: `${runs}/${wkts}`,
                    over: ov || undefined,
                    text: desc,
                    isWicket: dWkts > 0 || sc?.ballEventKind === 'wicket',
                    isBoundary: dRuns === 4 || dRuns === 6,
                  },
                  ...old.slice(0, 29),
                ]);
              }
              if (Number.isFinite(ovNum)) {
                const roundedOv = Number(ovNum.toFixed(2));
                setLiveRunHistory((old) => {
                  const next = [...old];
                  const lastPt = next[next.length - 1];
                  if (lastPt && Math.abs(lastPt.over - roundedOv) < 0.01) {
                    next[next.length - 1] = { over: roundedOv, runs, wicket: Boolean(lastPt.wicket || dWkts > 0) };
                  } else if (!lastPt || roundedOv >= lastPt.over) {
                    next.push({ over: roundedOv, runs, wicket: dWkts > 0 });
                  }
                  return next.slice(-120);
                });
              }
              lastScoreSnapRef.current = { matchId, battingSide: curBatSide, runs, wkts, overs: ov, ball: lastTok };
            }
          }
          const hasCreaseFeed = Boolean(
            (sc?.batsmen && sc.batsmen.length > 0) ||
              (sc?.bowlers && sc.bowlers.length > 0) ||
              sc?.extras ||
              sc?.lastWicket ||
              sc?.partnership
          );
          if (hasCreaseFeed && !scorecardUserToggledRef.current) {
            setScorecardExpanded(true);
          }

          const scoreSig = [
            score || '',
            sc?.score1 || '',
            sc?.score2 || '',
            sc?.statusText || '',
            sc?.ballEventLabel || '',
            sc?.ballRunning ? 1 : 0,
            sc?.battingSide || 0,
            (sc?.batsmen || []).map((b: any) => `${b.name}:${b.runs}/${b.balls}`).join(','),
            (sc?.bowlers || []).map((b: any) => `${b.name}:${b.overs}/${b.runs}/${b.wickets}`).join(','),
            (sc?.overGroups || []).slice(0, 2).map((o: any) => `${o.over}:${(o.balls || []).join(',')}`).join('|'),
            sc?.commentary?.length || 0,
            sc?.iframeUrl || '',
          ].join('::');

          if (scoreSig === lastScoreSig) {
            return;
          }
          lastScoreSig = scoreSig;

          setDiamondMatchOverlay((prev) => {
            const base = prev?.matchId === matchId ? prev : { matchId };
            return {
              ...base,
              matchId,
              scoreText: score || base.scoreText,
              scorecard: sc || base.scorecard,
            };
          });
        }
      } catch {
        // Ignore transient scoreboard polling failures
      } finally {
        if (abortTimer !== null) window.clearTimeout(abortTimer);
        if (mySeq === scoreReqSeq) scoreInFlight = false;
      }
    };

    void fetchLiveOdds();
    void fetchLiveScore();
    const oddsTimer = setInterval(() => void fetchLiveOdds(), 1000);
    const scoreTimer = setInterval(() => void fetchLiveScore(), 2500);
    return () => {
      cancelled = true;
      clearInterval(oddsTimer);
      clearInterval(scoreTimer);
    };
  }, [baseSelectedMatch?.id, baseSelectedMatch?.sport]);

  const selectedMatch = useMemo(() => {
    if (!baseSelectedMatch) return null;
    if (!diamondMatchOverlay || diamondMatchOverlay.matchId !== baseSelectedMatch.id) {
      return baseSelectedMatch;
    }
    const liveDataLoaded = Boolean(diamondMatchOverlay.hasMarketData);
    return {
      ...baseSelectedMatch,
      ...(diamondMatchOverlay.scoreText ? { scoreText: diamondMatchOverlay.scoreText } : {}),
      ...(liveDataLoaded
        ? {
            hasMO: Boolean(diamondMatchOverlay.hasMO),
            runners: diamondMatchOverlay.runners ?? [],
            hasBM: Boolean(diamondMatchOverlay.bmRunners && diamondMatchOverlay.bmRunners.length > 0),
            bmRunners: diamondMatchOverlay.bmRunners ?? [],
            extraMarkets: diamondMatchOverlay.extraMarkets ?? [],
            fancyLines: diamondMatchOverlay.fancyLines ?? [],
            hasFancy: Boolean(diamondMatchOverlay.fancyLines && diamondMatchOverlay.fancyLines.length > 0),
          }
        : {
            ...(diamondMatchOverlay.runners ? { runners: diamondMatchOverlay.runners } : {}),
            ...(diamondMatchOverlay.bmRunners ? { bmRunners: diamondMatchOverlay.bmRunners } : {}),
            ...(diamondMatchOverlay.extraMarkets ? { extraMarkets: diamondMatchOverlay.extraMarkets } : {}),
            ...(diamondMatchOverlay.fancyLines ? { fancyLines: diamondMatchOverlay.fancyLines, hasFancy: true } : {}),
          }),
      ...(diamondMatchOverlay.miniBmRunners
        ? {
            miniBmRunners: diamondMatchOverlay.miniBmRunners,
            miniBmTitle: diamondMatchOverlay.miniBmTitle || 'Mini Bookmaker',
          }
        : {}),
      ...(diamondMatchOverlay.tossRunners ? { tossRunners: diamondMatchOverlay.tossRunners } : {}),
      ...(diamondMatchOverlay.moMarketId ? { moMarketId: diamondMatchOverlay.moMarketId } : {}),
      ...(diamondMatchOverlay.bmMarketId ? { bmMarketId: diamondMatchOverlay.bmMarketId } : {}),
      ...(diamondMatchOverlay.miniBmMarketId ? { miniBmMarketId: diamondMatchOverlay.miniBmMarketId } : {}),
      ...(diamondMatchOverlay.tossMarketId ? { tossMarketId: diamondMatchOverlay.tossMarketId } : {}),
      ...(diamondMatchOverlay.moMin ? { moMin: diamondMatchOverlay.moMin } : {}),
      ...(diamondMatchOverlay.moMax ? { moMax: diamondMatchOverlay.moMax } : {}),
      ...(diamondMatchOverlay.bmMin ? { bmMin: diamondMatchOverlay.bmMin } : {}),
      ...(diamondMatchOverlay.bmMax ? { bmMax: diamondMatchOverlay.bmMax } : {}),
      ...(diamondMatchOverlay.miniBmMin ? { miniBmMin: diamondMatchOverlay.miniBmMin } : {}),
      ...(diamondMatchOverlay.miniBmMax ? { miniBmMax: diamondMatchOverlay.miniBmMax } : {}),
      ...(diamondMatchOverlay.tossMin ? { tossMin: diamondMatchOverlay.tossMin } : {}),
      ...(diamondMatchOverlay.tossMax ? { tossMax: diamondMatchOverlay.tossMax } : {}),
    };
  }, [baseSelectedMatch, diamondMatchOverlay]);

  const openMatchedBets = useMemo(
    () => clientBets.filter((b) => b.status === 'MATCHED' || b.status === 'OPEN'),
    [clientBets]
  );

  const myMarketRows = useMemo(() => {
    const matchLookup = new Map(bootstrap.matches.map((m) => [m.id, m]));
    const rows = new Map<
      string,
      {
        key: string;
        matchId: string;
        sport: SportKey;
        marketType: BetRecord['marketType'];
        eventType: string;
        eventName: string;
        marketName: string;
        scrollTargetId: string;
        tradeCount: number;
      }
    >();

    for (const b of openMatchedBets) {
      const mObj = matchLookup.get(b.matchId);
      const eventType =
        SPORT_LABELS[b.sport] ||
        (b.sport ? b.sport.charAt(0).toUpperCase() + b.sport.slice(1) : 'Sports');
      const eventName = mObj?.title || b.matchTitle || b.matchId;

      let marketName = '';
      let scrollTargetId = 'mkt-mo';
      const rawTitle = String(b.marketTitle || '').trim();
      const rawTitleUp = rawTitle.toUpperCase();

      if (b.marketType === 'FANCY') {
        marketName = 'Fancy';
        scrollTargetId = 'mkt-fancy';
      } else if (b.marketType === 'CASINO') {
        marketName = 'Casino';
        scrollTargetId = '';
      } else if (b.marketId && mObj?.tossMarketId && b.marketId === mObj.tossMarketId) {
        marketName = 'Toss';
        scrollTargetId = 'mkt-toss';
      } else if (b.marketId && mObj?.miniBmMarketId && b.marketId === mObj.miniBmMarketId) {
        marketName = mObj.miniBmTitle || 'Mini Bookmaker';
        scrollTargetId = 'mkt-minibm';
      } else {
        const extraMatch =
          b.marketId && mObj?.extraMarkets
            ? mObj.extraMarkets.find((em) => String(em.id || '') === String(b.marketId))
            : undefined;
        if (extraMatch) {
          marketName = extraMatch.title;
          scrollTargetId = 'mkt-extra';
        } else if (rawTitle) {
          if (rawTitleUp === 'MATCH_ODDS' || rawTitleUp === 'MATCH ODDS' || rawTitleUp === 'MATCH_ODDS (1X2)') {
            marketName = 'Match Odds';
            scrollTargetId = 'mkt-mo';
          } else if (rawTitleUp === 'BOOKMAKER') {
            marketName = 'Bookmaker';
            scrollTargetId = 'mkt-bm';
          } else if (rawTitleUp.includes('MINI')) {
            marketName = rawTitle;
            scrollTargetId = 'mkt-minibm';
          } else if (rawTitleUp.includes('TOSS')) {
            marketName = 'Toss';
            scrollTargetId = 'mkt-toss';
          } else {
            marketName = rawTitle;
            scrollTargetId = b.marketType === 'BM' ? 'mkt-bm' : 'mkt-extra';
          }
        } else if (b.marketType === 'BM') {
          marketName = 'Bookmaker';
          scrollTargetId = 'mkt-bm';
        } else {
          marketName = 'Match Odds';
          scrollTargetId = 'mkt-mo';
        }
      }

      const key = `${b.matchId}::${marketName.toLowerCase()}`;
      const existing = rows.get(key);
      if (existing) {
        existing.tradeCount += 1;
      } else {
        rows.set(key, {
          key,
          matchId: b.matchId,
          sport: b.sport,
          marketType: b.marketType,
          eventType,
          eventName,
          marketName,
          scrollTargetId,
          tradeCount: 1,
        });
      }
    }

    return Array.from(rows.values());
  }, [openMatchedBets, bootstrap.matches]);

  const handleOpenMyMarketEvent = (row: {
    matchId: string;
    sport: SportKey;
    marketType: BetRecord['marketType'];
    scrollTargetId: string;
  }) => {
    setMyMarketModalOpen(false);
    setClientToolModal(null);
    if (activeBetnexSession) {
      setActiveBetnexSession(null);
      void onRefreshClientData();
    }
    if (row.marketType === 'CASINO') {
      setActiveBottomTab('casino');
      setSelectedMatchId(null);
      return;
    }
    setActiveBottomTab('sportsbook');
    if (
      row.sport === 'cricket' ||
      row.sport === 'football' ||
      row.sport === 'tennis' ||
      row.sport === 'horserace' ||
      row.sport === 'greyhound' ||
      row.sport === 'basketball' ||
      row.sport === 'baseball'
    ) {
      setSelectedSport(row.sport);
    } else {
      setSelectedSport('all');
    }
    pendingScrollMarketRef.current = row.scrollTargetId || null;
    openMatchInline(row.matchId);
    if (typeof window !== 'undefined' && row.scrollTargetId) {
      window.setTimeout(() => {
        const targetId = pendingScrollMarketRef.current;
        if (!targetId) return;
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          pendingScrollMarketRef.current = null;
        }
      }, 350);
    }
  };

  useEffect(() => {
    const targetId = pendingScrollMarketRef.current;
    if (!targetId || !selectedMatchId || !diamondMatchOverlay || diamondMatchOverlay.matchId !== selectedMatchId) {
      return;
    }
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        pendingScrollMarketRef.current = null;
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [selectedMatchId, diamondMatchOverlay?.matchId, diamondMatchOverlay?.hasMarketData]);

  // Auto-open live video stream on Virtual Cricket matches (matching Virtual exchange layout)
  useEffect(() => {
    if (!baseSelectedMatch || activeBottomTab === 'casino') return;
    if (clientAccount && clientAccount.username.toLowerCase() === 'demouser') return;
    if (!isVirtualMatch(baseSelectedMatch) || !baseSelectedMatch.id.startsWith('dm-')) return;
    if (autoTvMatchIdRef.current === baseSelectedMatch.id) return;
    autoTvMatchIdRef.current = baseSelectedMatch.id;
    const prefix = `dm-${baseSelectedMatch.sport}-`;
    const gmid = baseSelectedMatch.id.startsWith(prefix)
      ? baseSelectedMatch.id.slice(prefix.length)
      : '';
    if (!gmid) return;
    let cancelled = false;
    setMatchTvOpen(true);
    setMatchTvLoading(true);
    setMatchTvFrameReady(false);
    setMatchTvStalled(false);
    setMatchTvVideoReady(false);
    setMatchTvVideoError('');
    setMatchTvMuted(true);
    setMatchTvError('');
    const sportEtMap: Record<string, string> = {
      cricket: '4',
      football: '1',
      tennis: '2',
      horserace: '7',
      greyhound: '4339',
      basketball: '7522',
      baseball: '7511',
    };
    const tvEtId = sportEtMap[baseSelectedMatch.sport] || '';
    const tvQs = new URLSearchParams();
    if (tvEtId) tvQs.set('etId', tvEtId);
    fetch(`/api/diamond/sports/tv/${encodeURIComponent(gmid)}${tvQs.toString() ? `?${tvQs.toString()}` : ''}`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })).catch(() => ({ ok: false, json: null })))
      .then(({ ok, json }) => {
        if (cancelled) return;
        const rawStreamType =
          json?.streamType === 'hls' || json?.streamType === 'mp4' ? json.streamType : 'iframe';
        const safeProxyStreamUrl = sanitizeExternalHref(json?.streamUrl, true);
        const safeDirectStreamUrl = sanitizeExternalHref(json?.directStreamUrl, false);
        const safeUrl = sanitizeExternalHref(
          json?.playerUrl || json?.iframeUrl || json?.tvUrl,
          true
        );
        const safeAlt = sanitizeExternalHref(
          json?.altPlayerUrl || (json?.proxyUrl !== safeUrl ? json?.proxyUrl : ''),
          true
        );
        if (ok && (safeDirectStreamUrl || safeProxyStreamUrl || safeUrl)) {
          setMatchTvSourceHost(String(json?.sourceHost || '').trim());
          setMatchTvDiag(String(json?.diag || '').trim());
          if ((rawStreamType === 'hls' || rawStreamType === 'mp4') && (safeDirectStreamUrl || safeProxyStreamUrl)) {
            const preferredStream = safeDirectStreamUrl || safeProxyStreamUrl;
            setMatchTvStreamType(rawStreamType);
            setMatchTvProxyStreamUrl(safeProxyStreamUrl || null);
            setMatchTvStreamUrl(preferredStream || null);
            setMatchTvUrl(safeUrl || null);
            setMatchTvAltUrl(safeAlt || safeUrl || null);
            setMatchTvMode(safeDirectStreamUrl ? 'direct' : 'proxy');
          } else {
            setMatchTvStreamType('iframe');
            setMatchTvProxyStreamUrl(null);
            setMatchTvStreamUrl(null);
            setMatchTvUrl(safeUrl || null);
            setMatchTvAltUrl(safeAlt || null);
            setMatchTvMode(json?.mode === 'direct' ? 'direct' : 'proxy');
          }
        } else {
          setMatchTvError(json?.error || 'Live / Virtual TV stream unavailable right now.');
        }
      })
      .catch(() => {
        if (!cancelled) setMatchTvError('Unable to load TV player right now.');
      })
      .finally(() => {
        if (!cancelled) setMatchTvLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [baseSelectedMatch?.id, activeBottomTab]);

  const getBookmakerRunners = (match: MatchMarket): OddsRunner[] => {
    if (match.bmRunners && match.bmRunners.length > 0) return match.bmRunners;
    if (match.id.startsWith('dm-')) return [];
    return match.runners.map((r) => {
      const bmBack = Math.max(1.02, Math.round((r.backPrice - 0.02) * 100) / 100);
      const bmLay = Math.max(bmBack + 0.02, Math.round((r.layPrice - 0.01) * 100) / 100);
      return {
        name: r.name,
        backPrice: bmBack,
        backSize: '100K',
        layPrice: bmLay,
        laySize: '100K',
      };
    });
  };

  const computeMatchRunnerBook = (
    match: MatchMarket,
    marketType: 'MO' | 'BM',
    includePreviewSlip: boolean,
    customRunners?: OddsRunner[],
    marketId?: string
  ): Record<string, { current: number; projected: number }> => {
    const targetRunners =
      customRunners && customRunners.length > 0
        ? customRunners
        : marketType === 'BM'
        ? getBookmakerRunners(match)
        : match.runners;
    const map: Record<string, { current: number; projected: number }> = {};
    for (const r of targetRunners) {
      map[r.name] = { current: 0, projected: 0 };
    }
    const primaryId = marketType === 'MO' ? match.moMarketId : match.bmMarketId;
    const matchesMarketScope = (betMarketId?: string): boolean => {
      if (marketId) {
        if (betMarketId) return betMarketId === marketId;
        return !primaryId || primaryId === marketId;
      }
      if (!betMarketId) return true;
      return primaryId ? betMarketId === primaryId : true;
    };
    const matchOpenBets = openMatchedBets.filter(
      (b) =>
        b.matchId === match.id &&
        b.marketType === marketType &&
        !b.cashoutLocked &&
        matchesMarketScope(b.marketId)
    );
    for (const b of matchOpenBets) {
      for (const r of targetRunners) {
        const isRunner = r.name === b.runnerName;
        const delta =
          b.side === 'BACK'
            ? isRunner
              ? b.potentialProfit
              : -b.liability
            : isRunner
            ? -b.liability
            : b.potentialProfit;
        map[r.name].current = Math.round((map[r.name].current + delta) * 100) / 100;
        map[r.name].projected = map[r.name].current;
      }
    }
    if (
      includePreviewSlip &&
      betSlip &&
      betSlip.match.id === match.id &&
      betSlip.marketType === marketType &&
      matchesMarketScope(betSlip.marketId) &&
      Number.isFinite(stake) &&
      stake > 0
    ) {
      const pProfit =
        betSlip.side === 'BACK'
          ? Math.round((betSlip.odds - 1) * stake * 100) / 100
          : stake;
      const pLiab =
        betSlip.side === 'BACK'
          ? stake
          : Math.round((betSlip.odds - 1) * stake * 100) / 100;
      for (const r of targetRunners) {
        const isRunner = r.name === betSlip.runner.name;
        const delta =
          betSlip.side === 'BACK'
            ? isRunner
              ? pProfit
              : -pLiab
            : isRunner
            ? -pLiab
            : pProfit;
        map[r.name].projected = Math.round((map[r.name].current + delta) * 100) / 100;
      }
    }
    return map;
  };

  /**
   * Diamond Exchange Style Multi-Bet Cashout Calculator
   */
  const calculateDiamondCashout = (
    profitIfTeamAWins: number,
    profitIfTeamBWins: number,
    liveBackOdds: number,
    liveLayOdds: number,
    minBetLimit = 100
  ): {
    available: boolean;
    reason?: string;
    belowMinLimit?: boolean;
    noOdds?: boolean;
    action?: 'LAY_TEAM_A' | 'BACK_TEAM_A';
    odds?: number;
    stake?: number;
    cashoutValue?: number;
  } => {
    const diff = profitIfTeamAWins - profitIfTeamBWins;
    if (Math.abs(diff) < 1) {
      return { available: false, reason: 'Book is already balanced' };
    }

    let action: 'LAY_TEAM_A' | 'BACK_TEAM_A';
    let hedgeStake = 0;
    let oddsUsed = 0;
    let finalEqualProfitLoss = 0;

    if (diff > 0) {
      if (!liveLayOdds || liveLayOdds <= 1) {
        return { available: false, noOdds: true, reason: 'No Lay odds' };
      }
      action = 'LAY_TEAM_A';
      oddsUsed = liveLayOdds;
      hedgeStake = diff / liveLayOdds;
      finalEqualProfitLoss = profitIfTeamAWins - hedgeStake * (liveLayOdds - 1);
    } else {
      if (!liveBackOdds || liveBackOdds <= 1) {
        return { available: false, noOdds: true, reason: 'No Back odds' };
      }
      action = 'BACK_TEAM_A';
      oddsUsed = liveBackOdds;
      hedgeStake = Math.abs(diff) / liveBackOdds;
      finalEqualProfitLoss = profitIfTeamAWins + hedgeStake * (liveBackOdds - 1);
    }

    const roundedStake = Math.round(hedgeStake * 100) / 100;
    const roundedCashout = Math.round(finalEqualProfitLoss * 100) / 100;

    if (roundedStake < minBetLimit) {
      return {
        available: false,
        belowMinLimit: true,
        action,
        odds: oddsUsed,
        stake: roundedStake,
        cashoutValue: roundedCashout,
        reason: `Invalid Stake Error: Hedge stake (${roundedStake.toFixed(2)}) is below minimum limit (${minBetLimit})`,
      };
    }

    return {
      available: true,
      action,
      odds: oddsUsed,
      stake: roundedStake,
      cashoutValue: roundedCashout,
    };
  };

  const createClientRequestId = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  /**
   * 3-Way Market Cashout Calculator (Team A, Team B, Draw)
   */
  const calculateThreeWayCashout = (
    outcomes: Array<{ id: string; currentPL: number; liveLayOdds: number }>,
    minBetLimit = 100
  ): {
    available: boolean;
    reason?: string;
    belowMinLimit?: boolean;
    noOdds?: boolean;
    balanced?: boolean;
    cashoutValue?: number;
    betsToPlace?: Array<{ selectionId: string; type: 'LAY'; odds: number; stake: number }>;
  } => {
    if (!Array.isArray(outcomes) || outcomes.length === 0) {
      return { available: false, reason: 'No market outcomes available' };
    }
    const minPL = Math.min(...outcomes.map((o) => o.currentPL));
    let totalHedgeStakes = 0;
    const requiredBets: Array<{ selectionId: string; type: 'LAY'; odds: number; stake: number }> = [];

    for (const item of outcomes) {
      const diff = item.currentPL - minPL;
      if (diff <= 0.5) continue;
      if (!item.liveLayOdds || item.liveLayOdds <= 1) {
        return { available: false, noOdds: true, reason: `Missing Lay odds for ${item.id}` };
      }
      const layStake = diff / item.liveLayOdds;
      const roundedLayStake = Number(layStake.toFixed(2));
      if (roundedLayStake < minBetLimit) {
        return {
          available: false,
          belowMinLimit: true,
          reason: `Invalid Stake Error: Hedge stake (${roundedLayStake.toFixed(2)}) for ${item.id} is below min limit (${minBetLimit})`,
        };
      }
      totalHedgeStakes += roundedLayStake;
      requiredBets.push({
        selectionId: item.id,
        type: 'LAY',
        odds: item.liveLayOdds,
        stake: roundedLayStake,
      });
    }

    if (requiredBets.length === 0) {
      return { available: false, balanced: true, reason: 'Book is already balanced across all 3 outcomes' };
    }

    const finalCashoutValue = minPL + totalHedgeStakes;
    return {
      available: true,
      cashoutValue: Number(finalCashoutValue.toFixed(2)),
      betsToPlace: requiredBets,
    };
  };

  const getMarketDiamondCashoutState = (
    marketBets: BetRecord[],
    marketType: 'MO' | 'BM',
    customRunners?: OddsRunner[],
    minBetLimit = 100
  ): {
    showButton: boolean;
    isBalanced: boolean;
    balancedValue: number;
    available: boolean;
    belowMinLimit: boolean;
    noOdds: boolean;
    reason?: string;
    cashoutValue: number;
    stake: number;
    action?: string;
    betsToPlace?: Array<{ selectionId: string; type: 'BACK' | 'LAY'; odds: number; stake: number }>;
  } => {
    const emptyState = {
      showButton: false,
      isBalanced: false,
      balancedValue: 0,
      available: false,
      belowMinLimit: false,
      noOdds: false,
      cashoutValue: 0,
      stake: 0,
    };
    const activeBets = marketBets.filter((b) => !b.cashoutLocked);
    if (activeBets.length === 0) return emptyState;

    const matchId = activeBets[0].matchId;
    const match =
      selectedMatch && selectedMatch.id === matchId
        ? selectedMatch
        : bootstrap.matches.find((m) => m.id === matchId);
    const sourceRunners =
      customRunners && customRunners.length > 0
        ? customRunners
        : marketType === 'BM' && match
        ? getBookmakerRunners(match)
        : match?.runners || [];

    const runnerNames: string[] = [];
    const seen = new Set<string>();
    for (const r of sourceRunners) {
      if (r.name && !seen.has(r.name)) {
        seen.add(r.name);
        runnerNames.push(r.name);
      }
    }
    for (const b of activeBets) {
      if (b.runnerName && !seen.has(b.runnerName)) {
        seen.add(b.runnerName);
        runnerNames.push(b.runnerName);
      }
    }
    if (runnerNames.length < 2) return emptyState;

    const pnlByRunner = runnerNames.map((rName) => {
      let pnl = 0;
      for (const b of activeBets) {
        const won =
          (b.side === 'BACK' && b.runnerName === rName) ||
          (b.side === 'LAY' && b.runnerName !== rName);
        pnl += won ? b.potentialProfit : -b.liability;
      }
      return { name: rName, pnl: Math.round(pnl * 100) / 100 };
    });

    const vals = pnlByRunner.map((x) => x.pnl);
    const minP = Math.min(...vals);
    const maxP = Math.max(...vals);

    // Visibility Rule: Hide Cashout button when all outcomes are balanced
    if (Math.abs(maxP - minP) < 1) {
      return {
        showButton: false,
        isBalanced: true,
        balancedValue: Math.round(minP * 100) / 100,
        available: false,
        belowMinLimit: false,
        noOdds: false,
        reason: 'Book is already balanced',
        cashoutValue: Math.round(minP * 100) / 100,
        stake: 0,
      };
    }

    if (runnerNames.length === 2) {
      const teamAName = runnerNames[0];
      const profitA = pnlByRunner[0].pnl;
      const profitB = pnlByRunner[1].pnl;
      const runnerA = sourceRunners.find((r) => r.name === teamAName);
      const liveBackA = runnerA && runnerA.backPrice > 1 ? runnerA.backPrice : 0;
      const liveLayA = runnerA && runnerA.layPrice > 1 ? runnerA.layPrice : 0;
      const calc = calculateDiamondCashout(profitA, profitB, liveBackA, liveLayA, minBetLimit);
      if (calc.available) {
        return {
          showButton: true,
          isBalanced: false,
          balancedValue: calc.cashoutValue ?? 0,
          available: true,
          belowMinLimit: false,
          noOdds: false,
          cashoutValue: calc.cashoutValue ?? 0,
          stake: calc.stake ?? 0,
          action: calc.action,
          betsToPlace: [
            {
              selectionId: teamAName,
              type: calc.action === 'LAY_TEAM_A' ? 'LAY' : 'BACK',
              odds: calc.odds!,
              stake: calc.stake!,
            },
          ],
        };
      }
      if (calc.belowMinLimit) {
        return {
          showButton: true,
          isBalanced: false,
          balancedValue: calc.cashoutValue ?? 0,
          available: false,
          belowMinLimit: true,
          noOdds: false,
          reason: calc.reason,
          cashoutValue: calc.cashoutValue ?? 0,
          stake: calc.stake ?? 0,
          action: calc.action,
        };
      }
      return {
        showButton: true,
        isBalanced: false,
        balancedValue: Math.round(minP * 100) / 100,
        available: false,
        belowMinLimit: false,
        noOdds: true,
        reason: calc.reason || 'Live odds unavailable',
        cashoutValue: Math.round(minP * 100) / 100,
        stake: 0,
      };
    }

    // 3-Way (or N-Way) Market Cashout (Team A, Team B, Draw)
    const outcomes = pnlByRunner.map((item) => {
      const rObj = sourceRunners.find((r) => r.name === item.name);
      return {
        id: item.name,
        currentPL: item.pnl,
        liveLayOdds: rObj && rObj.layPrice > 1 ? rObj.layPrice : 0,
      };
    });
    const calc3 = calculateThreeWayCashout(outcomes, minBetLimit);
    if (calc3.available && calc3.betsToPlace) {
      const totalStake = calc3.betsToPlace.reduce((s, b) => s + b.stake, 0);
      return {
        showButton: true,
        isBalanced: false,
        balancedValue: calc3.cashoutValue ?? 0,
        available: true,
        belowMinLimit: false,
        noOdds: false,
        cashoutValue: calc3.cashoutValue ?? 0,
        stake: Math.round(totalStake * 100) / 100,
        action: calc3.betsToPlace.length > 1 ? 'THREE_WAY_LAY' : 'LAY_HEDGE',
        betsToPlace: calc3.betsToPlace,
      };
    }
    if (calc3.belowMinLimit) {
      return {
        showButton: true,
        isBalanced: false,
        balancedValue: Math.round(minP * 100) / 100,
        available: false,
        belowMinLimit: true,
        noOdds: false,
        reason: calc3.reason,
        cashoutValue: Math.round(minP * 100) / 100,
        stake: 0,
      };
    }
    if (calc3.balanced) {
      return {
        showButton: false,
        isBalanced: true,
        balancedValue: Math.round(minP * 100) / 100,
        available: false,
        belowMinLimit: false,
        noOdds: false,
        reason: calc3.reason,
        cashoutValue: Math.round(minP * 100) / 100,
        stake: 0,
      };
    }
    return {
      showButton: true,
      isBalanced: false,
      balancedValue: Math.round(minP * 100) / 100,
      available: false,
      belowMinLimit: false,
      noOdds: true,
      reason: calc3.reason || 'Live Lay odds unavailable',
      cashoutValue: Math.round(minP * 100) / 100,
      stake: 0,
    };
  };

  const submitDirectBet = async (
    selection: BetSlipSelection,
    betStake: number
  ) => {
    if (!clientAccount || !authToken) {
      setAuthModalMode('login');
      return;
    }
    const minReq = selection.minStake && selection.minStake >= 100 ? selection.minStake : 100;
    const maxAllowed = selection.maxStake && selection.maxStake > 0 ? selection.maxStake : 0;
    if (!Number.isFinite(betStake) || betStake < minReq) {
      setBetFeedback({ type: 'err', text: `Minimum bet limit is ${minReq.toLocaleString()}.` });
      return;
    }
    if (maxAllowed > 0 && betStake > maxAllowed) {
      setBetFeedback({ type: 'err', text: `Maximum bet limit for this market is ${maxAllowed.toLocaleString()}.` });
      return;
    }
    if (betSubmitting) return;
    setBetSubmitting(true);
    setBetFeedback(null);
    const requestId = createClientRequestId();
    try {
      const res = await fetch('/api/client/bets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          requestId,
          matchId: selection.match.id,
          runnerName: selection.runner.name,
          side: selection.side,
          marketType: selection.marketType,
          odds: selection.odds,
          stake: betStake,
          ...(selection.marketId ? { marketId: selection.marketId } : {}),
          ...(selection.marketTitle ? { marketTitle: selection.marketTitle } : {}),
          ...(selection.selectionId ? { selectionId: selection.selectionId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBetFeedback({ type: 'err', text: data.error || 'Unable to place bet.' });
      } else {
        const displayOdds = isBmBhavMarket(selection.marketType, undefined, selection.marketTitle)
          ? formatBookmakerBhav(selection.odds)
          : String(selection.odds);
        setBetFeedback({
          type: 'ok',
          text: `Bet Matched: ${selection.side} ${betStake.toLocaleString()} @ ${displayOdds} on ${selection.runner.name}`,
        });
        await onRefreshClientData();
      }
    } catch {
      setBetFeedback({ type: 'err', text: 'Network error placing bet.' });
    } finally {
      setBetSubmitting(false);
    }
  };

  const handleSelectOdds = (
    match: MatchMarket,
    runner: OddsRunner,
    side: 'BACK' | 'LAY',
    marketType: 'MO' | 'BM' | 'FANCY' = 'MO',
    customOdds?: number,
    meta?: {
      marketId?: string;
      selectionId?: string;
      marketTitle?: string;
      marketRunners?: OddsRunner[];
      minStake?: number;
      maxStake?: number;
    }
  ) => {
    if (match.betLocked) return;
    const odds = customOdds ?? (side === 'BACK' ? runner.backPrice : runner.layPrice);
    const resolvedMarketId =
      meta?.marketId ||
      (marketType === 'MO' ? match.moMarketId : marketType === 'BM' ? match.bmMarketId : undefined);
    const resolvedSelectionId = meta?.selectionId || runner.selectionId;
    const resolvedRunners =
      meta?.marketRunners ||
      (marketType === 'MO'
        ? match.runners
        : marketType === 'BM'
        ? match.bmRunners && match.bmRunners.length > 0
          ? match.bmRunners
          : getBookmakerRunners(match)
        : undefined);
    const matchedExtra = resolvedMarketId
      ? (match.extraMarkets || []).find((em) => String(em.id || '') === resolvedMarketId)
      : undefined;
    const resolvedMinStake =
      meta?.minStake ??
      matchedExtra?.min ??
      (resolvedMarketId && match.miniBmMarketId === resolvedMarketId
        ? match.miniBmMin
        : resolvedMarketId && match.tossMarketId === resolvedMarketId
        ? match.tossMin
        : marketType === 'BM'
        ? match.bmMin
        : marketType === 'MO'
        ? match.moMin
        : undefined) ??
      100;
    const resolvedMaxStake =
      meta?.maxStake ??
      matchedExtra?.max ??
      (resolvedMarketId && match.miniBmMarketId === resolvedMarketId
        ? match.miniBmMax
        : resolvedMarketId && match.tossMarketId === resolvedMarketId
        ? match.tossMax
        : marketType === 'BM'
        ? match.bmMax
        : marketType === 'MO'
        ? match.moMax
        : undefined);
    const nextSlip: BetSlipSelection = {
      match,
      runner,
      side,
      odds,
      initialOdds: odds,
      marketType,
      ...(resolvedMarketId ? { marketId: resolvedMarketId } : {}),
      ...(resolvedSelectionId ? { selectionId: resolvedSelectionId } : {}),
      ...(meta?.marketTitle ? { marketTitle: meta.marketTitle } : {}),
      ...(resolvedRunners ? { marketRunners: resolvedRunners } : {}),
      ...(resolvedMinStake ? { minStake: resolvedMinStake } : {}),
      ...(resolvedMaxStake ? { maxStake: resolvedMaxStake } : {}),
    };
    setBetSlip(nextSlip);
    setSidebarTab('betslip');
    setBetFeedback(null);
    if (oneClickEnabled && clientAccount && authToken && oneClickStake >= resolvedMinStake) {
      if (resolvedMaxStake && oneClickStake > resolvedMaxStake) {
        setStake(oneClickStake);
        setBetFeedback({
          type: 'err',
          text: `1-Click stake (${oneClickStake.toLocaleString()}) exceeds market Max (${resolvedMaxStake.toLocaleString()}).`,
        });
      } else {
        setStake(oneClickStake);
        void submitDirectBet(nextSlip, oneClickStake);
      }
    } else {
      setStake(0);
    }
  };

  const potentialProfit = useMemo(() => {
    if (!betSlip || !Number.isFinite(stake) || stake <= 0) return 0;
    return betSlip.side === 'BACK'
      ? Math.round((betSlip.odds - 1) * stake * 100) / 100
      : stake;
  }, [betSlip, stake]);

  const liability = useMemo(() => {
    if (!betSlip || !Number.isFinite(stake) || stake <= 0) return 0;
    return betSlip.side === 'BACK'
      ? stake
      : Math.round((betSlip.odds - 1) * stake * 100) / 100;
  }, [betSlip, stake]);

  const handlePlaceBet = async () => {
    if (!betSlip) return;
    await submitDirectBet(betSlip, stake);
  };

  const formatCashoutSuccessFeedback = (
    data: Record<string, unknown>,
    marketType: 'MO' | 'BM'
  ): string => {
    const pnlVal = Number(data.cashoutValue ?? data.cashoutPnl ?? 0);
    const heldExp = Number(data.heldExposure || 0);
    const released = Number(data.releasedNow || 0);
    const action = String(data.action || 'HEDGE');
    const hedgeStake = Number(data.stake || 0);
    const hedgeOdds = Number(data.odds || 0);
    const commPct = Number(data.commissionPct || 0);
    const estComm = Number(data.estimatedCommission || 0);
    const hedgeTag = hedgeStake > 0 && hedgeOdds > 0 ? `${action} ${hedgeStake} @ ${hedgeOdds}` : action;
    if (pnlVal < 0) {
      return `Cashout Done (${hedgeTag}): Book balanced at ${pnlVal.toLocaleString()} on both teams · ${released.toLocaleString()} exp released · ${heldExp.toLocaleString()} held in exposure (0% comm on Loss).`;
    }
    const commNote =
      marketType === 'MO' && commPct > 0
        ? ` · ${commPct}% MO Net Profit comm (${estComm.toLocaleString()}) at settle`
        : ' · 0% Bookmaker comm';
    return `Cashout Done (${hedgeTag}): Book balanced at +${pnlVal.toLocaleString()} on both teams · ${released.toLocaleString()} exp released${commNote}.`;
  };

  const handleCashOutMarket = async (
    marketBets: BetRecord[],
    marketType: 'MO' | 'BM' = 'MO',
    marketRunners?: OddsRunner[]
  ) => {
    if (!authToken || marketBets.length === 0 || cashoutBusyId !== null) return;
    const preCheck = getMarketDiamondCashoutState(marketBets, marketType, marketRunners, 100);
    if (preCheck.belowMinLimit) {
      setBetFeedback({
        type: 'err',
        text: preCheck.reason || 'Invalid Stake Error: Hedge stake is below minimum limit (100).',
      });
      return;
    }
    const matchId = marketBets[0].matchId;
    const requestId = createClientRequestId();
    setCashoutBusyId('market');
    setBetFeedback(null);
    try {
      const res = await fetch(`/api/client/matches/${encodeURIComponent(matchId)}/cashout-market`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          marketType,
          requestId,
          expectedBets: preCheck.betsToPlace,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBetFeedback({ type: 'err', text: data?.error || 'Cash Out failed.' });
      } else {
        setBetFeedback({
          type: 'ok',
          text: formatCashoutSuccessFeedback(data, marketType),
        });
        await onRefreshClientData();
      }
    } catch {
      setBetFeedback({ type: 'err', text: 'Network error during Cash Out.' });
    } finally {
      setCashoutBusyId(null);
    }
  };

  const handleSendSignupOtp = async () => {
    setAuthError('');
    setAuthOtpStatus('');
    const cleanUsername = authUsername.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setAuthError('Enter a valid Username (3-24 lowercase letters, numbers, or underscores) first.');
      return;
    }
    if (authUsernameCheck.status === 'taken') {
      setAuthError(
        authUsernameCheck.message ||
          'This username is already taken. Once an ID is created with a username, it cannot be used again.'
      );
      return;
    }
    if (authPhoneCheck.status === 'taken') {
      setAuthError(
        authPhoneCheck.message ||
          'This mobile number is already registered with another ID and cannot be used again.'
      );
      return;
    }
    const digits = authPhone.replace(/\D/g, '');
    if (authCountryCode === '+91' ? !/^[6-9]\d{9}$/.test(digits) : digits.length < 8 || digits.length > 15) {
      setAuthError(
        authCountryCode === '+91'
          ? 'Please enter a valid 10-digit Indian mobile number first.'
          : 'Please enter a valid mobile number (8-15 digits) first.'
      );
      return;
    }
    setAuthOtpBusy(true);
    try {
      const res = await fetch('/api/client/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUsername,
          countryCode: authCountryCode,
          phone: digits,
          channel: 'SMS',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthOtpSent(false);
        setAuthError(data.error || 'Could not send SMS OTP.');
        if (res.status === 409) {
          const msgStr = String(data.error || '');
          if (/mobile|phone/i.test(msgStr)) {
            setAuthPhoneCheck({
              status: 'taken',
              message: msgStr,
            });
          } else {
            setAuthUsernameCheck({
              status: 'taken',
              message: msgStr || 'This username is already taken.',
            });
          }
        }
      } else {
        setAuthOtpSent(true);
        setAuthOtpStatus(data.message || 'Text OTP sent via SMS.');
      }
    } catch {
      setAuthError('Unable to reach SMS OTP service.');
    } finally {
      setAuthOtpBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authModalMode === 'signup') {
      const cleanUsername = authUsername.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
        setAuthError('Username must be 3-24 lowercase letters, numbers, or underscores.');
        return;
      }
      if (authUsernameCheck.status === 'taken') {
        setAuthError(
          authUsernameCheck.message ||
            'This username is already taken. Once an ID is created with a username, it cannot be used again.'
        );
        return;
      }
      if (authPhoneCheck.status === 'taken') {
        setAuthError(
          authPhoneCheck.message ||
            'This mobile number is already registered with another ID and cannot be used again.'
        );
        return;
      }
      const digits = authPhone.replace(/\D/g, '');
      if (authCountryCode === '+91' ? !/^[6-9]\d{9}$/.test(digits) : digits.length < 8 || digits.length > 15) {
        setAuthError('Please enter a valid mobile number first.');
        return;
      }
      if (!authOtpSent) {
        setAuthError('Please click Send OTP and verify your mobile number via SMS first.');
        return;
      }
      if (!/^\d{4,6}$/.test(authOtpCode.trim())) {
        setAuthError('Please enter the 4-digit SMS OTP received on your mobile number.');
        return;
      }
    }
    setAuthLoading(true);
    try {
      const url = authModalMode === 'signup' ? '/api/client/auth/signup' : '/api/auth/login';
      const body =
        authModalMode === 'signup'
          ? {
              username: authUsername,
              displayName: authDisplayName || authUsername,
              password: authPassword,
              branchCode: authBranchCode.trim(),
              campaignCode: authBranchCode.trim(),
              countryCode: authCountryCode,
              phone: authPhone.replace(/\D/g, ''),
              otpChannel: 'SMS',
              otpCode: authOtpCode.trim(),
            }
          : {
              username: authUsername,
              password: authPassword,
              portal: 'client',
            };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        onClientAuthSuccess(data.token, data.account);
        setAuthModalMode(null);
        setAuthUsername('');
        setAuthPassword('');
        setAuthDisplayName('');
        setAuthBranchCode('');
        setAuthPhone('');
        setAuthOtpCode('');
        setAuthOtpSent(false);
        setAuthOtpStatus('');
      }
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setAuthError('');
    setDemoLoginLoading(true);
    try {
      const res = await fetch('/api/client/auth/demo-login', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to start demo session.');
      } else {
        onClientAuthSuccess(data.token, data.account);
        setMatchTvOpen(false);
        setMatchTvUrl(null);
        setAuthModalMode(null);
      }
    } catch {
      setAuthError('Unable to reach server for Demo Login.');
    } finally {
      setDemoLoginLoading(false);
    }
  };

  const handleSaveWithdrawBankAccount = async () => {
    if (!authToken) return;
    setDwStatusMsg(null);
    setWdrBankSaving(true);
    try {
      const res = await fetch('/api/client/withdraw-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          accountNumber: wdrAccountNumber,
          ifscCode: wdrIfscCode,
          accountHolder: wdrAccountHolder,
          bankName: wdrBankName,
          ...(!clientAccount?.hasWithdrawPassword ? { withdrawPassword: wdrCreatePassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDwStatusMsg({ ok: false, text: data.error || 'Could not save bank account.' });
      } else {
        if (data.account && onClientAccountPatched) {
          onClientAccountPatched(data.account);
        }
        if (data.savedAccount?.id) {
          setSelectedWithdrawBankId(data.savedAccount.id);
        }
        setWdrBankFormMode('saved');
        setWdrAccountNumber('');
        setWdrIfscCode('');
        setWdrAccountHolder('');
        setWdrBankName('');
        setWdrCreatePassword('');
        setDwStatusMsg({
          ok: true,
          text: `Bank account saved (${data.savedAccount?.bankName || ''} · ${data.savedAccount?.accountNumber || ''}). Ready for instant withdraw!`,
        });
        await onRefreshClientData();
      }
    } catch {
      setDwStatusMsg({ ok: false, text: 'Network error saving bank account.' });
    } finally {
      setWdrBankSaving(false);
    }
  };

  const handleDeleteWithdrawBankAccount = async (bankId: string) => {
    if (!authToken) return;
    setWdrBankBusyId(bankId);
    setDwStatusMsg(null);
    try {
      const res = await fetch(`/api/client/withdraw-accounts/${encodeURIComponent(bankId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setDwStatusMsg({ ok: false, text: data.error || 'Could not delete bank account.' });
      } else {
        if (data.account && onClientAccountPatched) {
          onClientAccountPatched(data.account);
        }
        if (selectedWithdrawBankId === bankId) {
          const remaining = Array.isArray(data.savedWithdrawAccounts) ? data.savedWithdrawAccounts : [];
          setSelectedWithdrawBankId(remaining[0]?.id || '');
          if (remaining.length === 0) setWdrBankFormMode('new');
        }
        await onRefreshClientData();
      }
    } catch {
      setDwStatusMsg({ ok: false, text: 'Network error deleting bank account.' });
    } finally {
      setWdrBankBusyId(null);
    }
  };

  const handleSubmitDwRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dwModalOpen || !authToken) return;
    if (dwModalOpen === 'DEPOSIT') {
      if (!Number.isFinite(dwAmount) || dwAmount <= 0) {
        setDwStatusMsg({ ok: false, text: 'Please enter a valid deposit amount.' });
        return;
      }
      if (!dwReference.trim()) {
        setDwStatusMsg({ ok: false, text: 'Please enter UTR / Transaction Reference.' });
        return;
      }
      if (!dwSlipImage) {
        setDwStatusMsg({
          ok: false,
          text: 'Payment slip screenshot is mandatory. Please upload your payment slip to submit deposit.',
        });
        return;
      }
    }
    setDwSubmitting(true);
    setDwStatusMsg(null);
    try {
      const isBankWithdraw = dwModalOpen === 'WITHDRAW' && dwMethod === 'BANK';
      const useSavedBank = isBankWithdraw && wdrBankFormMode === 'saved' && Boolean(selectedWithdrawBankId);

      const payload: Record<string, unknown> = {
        type: dwModalOpen,
        amount: dwAmount,
        method: dwMethod,
        reference: dwReference,
        slipImage: dwModalOpen === 'DEPOSIT' ? dwSlipImage : '',
        paymentAccountId: dwModalOpen === 'DEPOSIT' ? activePayment?.id : undefined,
      };

      if (dwModalOpen === 'WITHDRAW' && !useSavedBank) {
        payload.withdrawPassword = clientAccount?.hasWithdrawPassword ? wdrSubmitPassword : wdrCreatePassword;
      }

      if (isBankWithdraw) {
        if (useSavedBank) {
          payload.bankAccountId = selectedWithdrawBankId;
        } else {
          payload.accountNumber = wdrAccountNumber;
          payload.ifscCode = wdrIfscCode;
          payload.accountHolder = wdrAccountHolder;
          payload.bankName = wdrBankName;
          payload.saveAccount = wdrSaveToAccountList;
        }
      }

      const res = await fetch('/api/client/dw-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setDwStatusMsg({ ok: false, text: data.error || 'Request failed.' });
      } else {
        if (data.account && onClientAccountPatched) {
          onClientAccountPatched(data.account);
        }
        setDwStatusMsg({
          ok: true,
          text:
            dwModalOpen === 'WITHDRAW'
              ? `Withdraw request of ${dwAmount.toLocaleString()} submitted — points deducted immediately (auto-refunded if rejected).`
              : `${dwModalOpen} request of ${dwAmount.toLocaleString()} submitted (Pending Dashboard Desk approval).`,
        });
        setDwReference('');
        setDwSlipImage('');
        setWdrSubmitPassword('');
        setWdrCreatePassword('');
        if (isBankWithdraw && !useSavedBank && wdrSaveToAccountList) {
          setWdrBankFormMode('saved');
          setWdrAccountNumber('');
          setWdrIfscCode('');
          setWdrAccountHolder('');
          setWdrBankName('');
        }
        await onRefreshClientData();
      }
    } catch {
      setDwStatusMsg({ ok: false, text: 'Network error submitting request.' });
    } finally {
      setDwSubmitting(false);
    }
  };

  if (clientAccount && authToken && clientAccount.mustChangePassword) {
    return (
      <ForcedPasswordChangeScreen
        token={authToken}
        account={clientAccount}
        onUnlocked={(updated, msg) => {
          onClientAccountPatched?.(updated);
          setSecurityToast(msg || 'New password saved! Welcome to WINZILLA BOOK.');
          setTimeout(() => setSecurityToast(null), 5000);
          void onRefreshClientData();
        }}
        onLogout={onClientLogout}
      />
    );
  }

  return (
    <div
      className={
        activeBetnexSession
          ? 'min-h-[100dvh] flex flex-col bg-[#18150b] text-[#f7f4eb]'
          : 'min-h-screen bg-[#18150b] text-[#f7f4eb] pb-20 lg:pb-8'
      }
    >
      {/* Android / Tablet APK Install Top Strip (matching Download APK + (i) + X design) */}
      {!activeBetnexSession && !apkBannerDismissed && !pwa.isInstalled && (
        <div className="bg-[#110f08] border-b border-[#f5cc2e]/25">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Smartphone className="w-4 h-4 text-[#f5cc2e] shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium text-[#e5dec2] truncate">
                WINZILLA BOOK App — Android Mobile &amp; Tablet Ready
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTriggerApkDownload}
                className="px-3.5 py-1 rounded-full bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-[11px] sm:text-xs font-extrabold tracking-tight shadow transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download APK</span>
              </button>
              <button
                type="button"
                onClick={() => setApkModalOpen(true)}
                aria-label="App Download Information"
                className="w-6 h-6 rounded-full border-2 border-[#f5cc2e] text-[#f5cc2e] flex items-center justify-center hover:bg-[#f5cc2e]/15 shrink-0"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setApkBannerDismissed(true)}
                aria-label="Close APK banner"
                className="w-6 h-6 rounded bg-[#f5cc2e] text-[#14120a] flex items-center justify-center hover:bg-[#ffd94a] shrink-0"
              >
                <X className="w-3.5 h-3.5 stroke-[2.75]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Bar — Pure Client Experience */}
      <header className="sticky top-0 z-40 bg-[#403513]/95 backdrop-blur border-b border-[#f5cc2e]/25 shrink-0">
        <div className="max-w-[1440px] mx-auto px-2 sm:px-5 h-14 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-[#14120a] flex items-center justify-center hover:bg-[#f5cc2e] transition-colors shrink-0"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeBetnexSession) {
                  setActiveBetnexSession(null);
                  void onRefreshClientData();
                }
                setActiveBottomTab('home');
                setSelectedSport('all');
                setSelectedMatchId(null);
              }}
              className="text-left focus-visible:outline-none min-w-0"
            >
              <WinzillLogo mobileResponsive />
            </button>
            {clientAccount && clientAccount.username === 'demouser' && (
              <span
                title="Demo Player Session"
                className="px-2 py-0.5 rounded bg-[#16a34a] text-white text-xs font-black tracking-tight shadow shrink-0"
              >
                D
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {clientAccount ? (
              <div ref={profileMenuRef} className="relative flex items-center gap-2">
                <div className="text-right leading-tight tabular-nums flex flex-col items-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeBetnexSession) {
                        setActiveBetnexSession(null);
                        void onRefreshClientData();
                      }
                      setActiveBottomTab('preferences');
                    }}
                    className="text-[11px] sm:text-xs font-extrabold text-white flex items-center justify-end gap-1 hover:opacity-90"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>{clientAccount.chips.toFixed(2)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setMyMarketModalOpen(true);
                      void onRefreshClientData();
                    }}
                    title="Open My Market Exposure"
                    className="text-[10px] sm:text-[11px] text-[#e5dec2] hover:text-[#f5cc2e] flex items-center justify-end gap-1.5 cursor-pointer"
                  >
                    <span className="underline decoration-[#f5cc2e]/70">
                      Exp: {clientAccount.exposure.toFixed(2)}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-white hover:text-[#f5cc2e] underline underline-offset-4 decoration-white/60 py-1 px-1.5 rounded hover:bg-white/10 transition-colors"
                >
                  <span className="truncate max-w-[92px] sm:max-w-[130px]">
                    {clientAccount.username === 'demouser' ? 'Demo User' : clientAccount.username}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-lg bg-white text-slate-900 shadow-2xl border border-slate-200 z-50 overflow-hidden">
                    <div className="p-2.5 border-b border-[#7c00ff]/60">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setCouponStatus(null);
                          setBonusModalOpen(true);
                        }}
                        className="w-full py-2 px-4 rounded-full bg-[#7c00ff] hover:bg-[#6a00db] text-white font-semibold text-sm text-center shadow transition-colors"
                      >
                        Bonus Coupon
                      </button>
                    </div>
                    <div className="py-1 text-sm font-medium text-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          if (activeBetnexSession) {
                            setActiveBetnexSession(null);
                            void onRefreshClientData();
                          }
                          setActiveBottomTab('home');
                          setSelectedSport('all');
                          setSelectedMatchId(null);
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <Home className="w-4 h-4 text-slate-500" />
                        <span>Home</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setClientToolModal('statement');
                          if (clientAccount) {
                            void onRefreshClientData();
                          }
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <FileText className="w-4 h-4 text-slate-500" />
                        <span>Account Statement</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setClientToolModal('betHistory');
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <History className="w-4 h-4 text-slate-500" />
                        <span>Bet History</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setClientToolModal('unsettled');
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Zap className="w-4 h-4 text-slate-500" />
                          <span>Unsettled Bet</span>
                        </span>
                        {openMatchedBets.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {openMatchedBets.length}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setButtonValuesDraft(effectiveButtonValues);
                          setButtonValuesMsg(null);
                          setClientToolModal('buttonValues');
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                        <span>Set Button Values</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setChangePwOpen(true);
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <KeyRound className="w-4 h-4 text-slate-500" />
                        <span>Change Password</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setClientToolModal('rule');
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-slate-100 flex items-center gap-2.5"
                      >
                        <BookOpen className="w-4 h-4 text-slate-500" />
                        <span>Rule</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onClientLogout();
                        }}
                        className="w-full px-4 py-2.5 text-left text-[#c81e1e] hover:bg-rose-50 font-bold flex items-center gap-2.5 border-t border-slate-100 mt-1"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('login');
                    setAuthError('');
                    setLoginForgotOpen(false);
                  }}
                  className="px-3 sm:px-5 py-1.5 rounded-full bg-[#f5cc2e] text-[#14120a] text-xs sm:text-sm font-bold hover:bg-[#ffd94a] transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('signup');
                    setAuthError('');
                  }}
                  className="px-3 sm:px-5 py-1.5 rounded-full bg-[#6d5f24] border border-[#f5cc2e]/40 text-white text-xs sm:text-sm font-semibold hover:bg-[#7d6d2b] transition-colors whitespace-nowrap shrink-0"
                >
                  Signup
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {activeBetnexSession ? (
        <section className="flex-1 flex flex-col bg-[#0d111a] relative">
          {/* Same-Page Inline Game Bar (Home + Back + Game Switcher + Balance — No New Tab) */}
          <div className="bg-[#13213c] border-b border-[#38bdf8]/25 px-2.5 sm:px-4 h-11 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveBetnexSession(null);
                  setActiveBottomTab('home');
                  setSelectedSport('all');
                  setSelectedMatchId(null);
                  void onRefreshClientData();
                }}
                aria-label="Home"
                title="Home"
                className="w-8 h-8 rounded-lg bg-[#1d2f52] hover:bg-[#273f6d] border border-[#38bdf8]/35 text-[#38bdf8] flex items-center justify-center transition-colors shrink-0"
              >
                <Home className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveBetnexSession(null);
                  void onRefreshClientData();
                }}
                aria-label="Back to Games"
                title="Back"
                className="px-2 py-1.5 rounded-lg bg-[#1d2f52] hover:bg-[#273f6d] border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-0.5 transition-colors shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setClientToolModal('rule')}
                className="px-2 py-1.5 rounded-lg bg-[#1d2f52] hover:bg-[#273f6d] border border-white/15 text-[#f5cc2e] text-[11px] font-bold inline-flex items-center gap-1 transition-colors shrink-0"
                title="Game & Exchange Rules"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden min-[380px]:inline underline">Rules</span>
              </button>
            </div>

            <div className="flex-1 min-w-0 max-w-xs mx-auto">
              <select
                aria-label="Switch Live Game"
                value={String(activeBetnexSession.gameID)}
                disabled={betnexLaunching}
                onChange={(e) => {
                  const chosen = betnexGames.find((g) => String(g.id) === e.target.value);
                  if (chosen) void handleLaunchBetnexGame(chosen);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1628] border border-white/25 text-white text-xs font-bold truncate focus:outline-none focus:border-[#f5cc2e]"
              >
                {!betnexGames.some((g) => String(g.id) === String(activeBetnexSession.gameID)) && (
                  <option value={String(activeBetnexSession.gameID)}>
                    {activeBetnexSession.gameName || `${activeBetnexSession.providerName} #${activeBetnexSession.gameID}`}
                  </option>
                )}
                {betnexGames.slice(0, 250).map((g) => (
                  <option key={`${g.provider}-${g.id}`} value={String(g.id)}>
                    {g.name} ({g.providerName || g.provider})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void onRefreshClientData()}
                title="Refresh Balance"
                aria-label="Refresh Balance"
                className="w-7 h-7 rounded-lg bg-[#1d2f52] hover:bg-[#273f6d] text-[#f5cc2e] flex items-center justify-center transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <div className="px-2 py-1 rounded-lg bg-[#0d1628] border border-[#f5cc2e]/40 text-[11px] font-extrabold text-white font-mono tabular-nums whitespace-nowrap">
                BAL: <span className="text-[#f5cc2e]">{clientAccount ? clientAccount.chips.toFixed(0) : '0'}</span>
              </div>
            </div>
          </div>

          <div className="bg-[#0284c7] px-3 py-1 flex items-center justify-between text-[11px] font-bold text-white shrink-0">
            <span className="uppercase tracking-wide truncate">
              GAME · {activeBetnexSession.gameName || 'LIVE GAME'}
            </span>
            <span className="text-sky-100 text-[10px] uppercase shrink-0 ml-2">
              {activeBetnexSession.providerName} · Same Page
            </span>
          </div>

          {/* Left & Right Bezel Edge Touch Strips so Mobile/Tablet Finger Swipe-Back works over Iframe */}
          <div
            aria-hidden="true"
            className="fixed left-0 top-[100px] bottom-0 w-5 sm:w-6 lg:w-4 z-40 touch-pan-y"
          />
          <div
            aria-hidden="true"
            className="fixed right-0 top-[100px] bottom-0 w-5 sm:w-6 lg:w-4 z-40 touch-pan-y"
          />

          <iframe
            src={activeBetnexSession.url}
            title={`${activeBetnexSession.providerName} Game ${activeBetnexSession.gameID}`}
            allow="fullscreen; autoplay; clipboard-write; encrypted-media"
            onLoad={(e) => {
              try {
                const frameOrigin = e.currentTarget.contentWindow?.location?.origin;
                if (frameOrigin && typeof window !== 'undefined' && frameOrigin === window.location.origin) {
                  setActiveBetnexSession(null);
                  void onRefreshClientData();
                }
              } catch {
                // Cross-origin while active provider game is loaded — expected
              }
            }}
            className="w-full flex-1 min-h-[calc(100dvh-7.8rem)] bg-black border-0"
          />
        </section>
      ) : (
        <>
          {/* Gold News Ticker (hidden on Home and in full-page match view) */}
          {!(activeBottomTab === 'home' && selectedSport === 'all') && !(activeBottomTab !== 'casino' && selectedMatch) && (
            <div className="bg-[#f5cc2e] text-[#14120a] text-xs font-semibold py-1.5 overflow-hidden border-b border-black/15">
              <div className="max-w-[1440px] mx-auto px-4 flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wide shrink-0 bg-[#14120a] text-[#f5cc2e] px-2 py-0.5 rounded">
                  News
                </span>
                <div className="overflow-hidden flex-1">
                  <div className="animate-ticker">
                    <span className="pr-12">{bootstrap.newsTicker}</span>
                    <span className="pr-12">{bootstrap.newsTicker}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Prominent Full-Width DEPOSIT (Green) & WITHDRAWAL (Red) Bar (hidden in full-page match view) */}
          {(clientAccount || (activeBottomTab === 'home' && selectedSport === 'all')) && !(activeBottomTab !== 'casino' && selectedMatch) && (
            <div className="max-w-[1440px] mx-auto px-2 sm:px-4 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!clientAccount) {
                      setAuthModalMode('signup');
                      return;
                    }
                    setDwStatusMsg(null);
                    setDwSlipImage('');
                    setDwModalOpen('DEPOSIT');
                  }}
                  className="py-2 px-3 rounded-md bg-gradient-to-b from-[#1d9a2b] to-[#126b1b] hover:from-[#22ad32] hover:to-[#157c1f] border border-white/80 text-white font-display font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <PiggyBank className="w-5 h-5" />
                  <span>DEPOSIT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!clientAccount) {
                      setAuthModalMode('login');
                      return;
                    }
                    setDwStatusMsg(null);
                    setDwSlipImage('');
                    setDwModalOpen('WITHDRAW');
                  }}
                  className="py-2 px-3 rounded-md bg-gradient-to-b from-[#c41414] to-[#8f0808] hover:from-[#d91a1a] hover:to-[#a50b0b] border border-white/80 text-white font-display font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <HandCoins className="w-5 h-5" />
                  <span>WITHDRAWAL</span>
                </button>
              </div>
            </div>
          )}

          {/* Full-Width Main Content Container (Permanent right Bet Slip sidebar removed) */}
          <div className={activeBottomTab !== 'casino' && selectedMatch ? 'w-full max-w-[1440px] mx-auto px-0 sm:px-3 pt-0 sm:pt-1.5 pb-6' : 'max-w-[1440px] mx-auto px-2 sm:px-4 pt-2 pb-4'}>
        <main className="w-full space-y-3">
          {activeBottomTab === 'preferences' ? (
            <section className="rounded-xl bg-[#252110] border border-[#f5cc2e]/20 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h2 className="text-xl font-bold text-white">Player Wallet, Deposit & Withdraw</h2>
                  <p className="text-xs text-[#c7bfa2]">
                    {clientAccount
                      ? `${clientAccount.displayName} · ID: ${clientAccount.username}`
                      : 'Login or create a New ID to manage deposits, withdrawals, and bets.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTriggerApkDownload}
                    className="px-3 py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download APK</span>
                  </button>
                  {clientAccount && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setDwStatusMsg(null);
                          setDwModalOpen('DEPOSIT');
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-500 text-[#0c140f] text-xs font-bold"
                      >
                        + Deposit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDwStatusMsg(null);
                          setDwModalOpen('WITHDRAW');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs font-bold"
                      >
                        Withdraw
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveBottomTab('home')}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-semibold hover:bg-white/15 transition-colors"
                  >
                    Back to Exchange
                  </button>
                </div>
              </div>

              {/* Support Contact Card (Mobile Number & WhatsApp Link configured by Master / SDM) */}
              <div className="p-3.5 rounded-xl bg-[#1a170c] border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                    Customer Support / Branch Support
                  </div>
                  <div className="text-[11px] text-[#c7bfa2]">
                    {effectiveSupportPhone
                      ? `Helpdesk Number: ${effectiveSupportPhone}`
                      : 'Reach our support team anytime via WhatsApp'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {effectiveSupportTelHref && (
                    <a
                      href={effectiveSupportTelHref}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#f5cc2e]" />
                      <span>{effectiveSupportPhone}</span>
                    </a>
                  )}
                  <a
                    href={effectiveSupportWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Support</span>
                  </a>
                </div>
              </div>

              {clientAccount ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-lg bg-[#1a170c] border border-white/10">
                      <div className="text-xs text-[#b9b092]">Available Chips</div>
                      <div className="text-lg font-mono font-bold text-[#f5cc2e] tabular-nums mt-1">
                        {clientAccount.chips.toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMyMarketModalOpen(true);
                        void onRefreshClientData();
                      }}
                      className="p-3.5 rounded-lg bg-[#1a170c] border border-white/10 hover:border-[#f5cc2e]/50 text-left transition-colors"
                    >
                      <div className="text-xs text-[#b9b092] flex items-center justify-between gap-1">
                        <span>Current Exposure</span>
                        <span className="text-[10px] text-[#f5cc2e] font-bold underline">My Market</span>
                      </div>
                      <div className="text-lg font-mono font-bold text-rose-400 tabular-nums mt-1">
                        {clientAccount.exposure.toLocaleString()}
                      </div>
                    </button>
                    <div className="p-3.5 rounded-lg bg-[#1a170c] border border-white/10">
                      <div className="text-xs text-[#b9b092]">My Net Profit / Loss</div>
                      <div
                        className={`text-lg font-mono font-bold tabular-nums mt-1 ${
                          clientAccount.myPL >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {clientAccount.myPL >= 0
                          ? `+${clientAccount.myPL.toLocaleString()}`
                          : clientAccount.myPL.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#1a170c] border border-white/10">
                      <div className="text-xs text-[#b9b092]">Player Status</div>
                      <div className="text-sm font-semibold text-emerald-400 mt-1">Active</div>
                    </div>
                  </div>

                  {((clientAccount.bonusLocked ?? 0) > 0 ||
                    (clientAccount.bonusRedeemed ?? 0) > 0 ||
                    liveBonusConfig.enabled) && (
                    <div className="p-4 rounded-xl bg-[#161409] border border-[#a855f7]/35 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-[#f5cc2e]">
                          <Gift className="w-4 h-4 text-[#a855f7]" />
                          <span>Bonus Wallet &amp; {liveBonusConfig.wagerMultiplier}x Real-Money Rollover</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCouponError(null);
                            setCouponStatus(null);
                            setBonusModalOpen(true);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#7c00ff] hover:bg-[#6a00db] text-white font-bold text-[11px]"
                        >
                          {(clientAccount.bonusLocked ?? 0) > 0 ? 'View Bonus Progress' : 'Apply Bonus Code'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div className="p-2.5 rounded-lg bg-[#110f08] border border-white/10">
                          <div className="text-[11px] text-[#b9b092]">Usable Real Chips</div>
                          <div className="font-mono font-bold text-white tabular-nums mt-0.5">
                            {clientAccount.chips.toLocaleString()}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#110f08] border border-[#a855f7]/30">
                          <div className="text-[11px] text-[#d8b4fe]">Locked Bonus</div>
                          <div className="font-mono font-bold text-[#f5cc2e] tabular-nums mt-0.5">
                            {(clientAccount.bonusLocked ?? 0).toLocaleString()}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#110f08] border border-white/10 col-span-2 sm:col-span-1">
                          <div className="text-[11px] text-[#b9b092]">Unlocked to Wallet</div>
                          <div className="font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
                            {(clientAccount.bonusRedeemed ?? 0).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {(clientAccount.bonusLocked ?? 0) > 0 && (clientAccount.bonusWagerRequired ?? 0) > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-[#d6cfb4] tabular-nums">
                            <span>
                              Real-Money Bets Completed:{' '}
                              <strong className="text-white">
                                {(clientAccount.bonusWagerProgress ?? 0).toLocaleString()}
                              </strong>{' '}
                              / {(clientAccount.bonusWagerRequired ?? 0).toLocaleString()}
                            </span>
                            <span className="text-[#f5cc2e] font-bold">
                              {Math.min(
                                100,
                                Math.round(
                                  ((clientAccount.bonusWagerProgress ?? 0) /
                                    Math.max(1, clientAccount.bonusWagerRequired ?? 1)) *
                                    100
                                )
                              )}
                              %
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#7c00ff] to-[#f5cc2e] transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    ((clientAccount.bonusWagerProgress ?? 0) /
                                      Math.max(1, clientAccount.bonusWagerRequired ?? 1)) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="text-[11px] text-[#b9b092]">
                            Remaining real-money wager:{' '}
                            <strong className="text-white tabular-nums">
                              {Math.max(
                                0,
                                Math.round(
                                  ((clientAccount.bonusWagerRequired ?? 0) -
                                    (clientAccount.bonusWagerProgress ?? 0)) *
                                    100
                                ) / 100
                              ).toLocaleString()}
                            </strong>{' '}
                            chips. Once complete, locked bonus unlocks automatically for betting or withdrawal.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {activePayment ? (
                    <div className="p-4 rounded-xl bg-[#161409] border border-[#f5cc2e]/30 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#f5cc2e] uppercase tracking-wide inline-flex items-center gap-1.5">
                          <QrCode className="w-4 h-4" />
                          Deposit Bank, UPI &amp; QR Scanner ({clientAccount.branchName})
                        </span>
                        <span className="text-[11px] font-mono text-emerald-300 font-bold">
                          Min: {depositMinAmount.toLocaleString()}
                          {depositMaxAmount ? ` · Max: ${depositMaxAmount.toLocaleString()}` : ''}
                        </span>
                      </div>

                      {activePaymentAccounts.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activePaymentAccounts.map((accItem, i) => (
                            <button
                              key={accItem.id || i}
                              type="button"
                              onClick={() => setSelectedPaymentIdx(i)}
                              className={`px-2.5 py-1 rounded font-bold text-[11px] border transition-colors ${
                                Math.min(selectedPaymentIdx, activePaymentAccounts.length - 1) === i
                                  ? 'bg-[#f5cc2e] text-[#14120a] border-[#f5cc2e]'
                                  : 'bg-white/5 text-white border-white/15 hover:bg-white/10'
                              }`}
                            >
                              {accItem.bankName || accItem.upiId || accItem.accountHolder || `Account ${i + 1}`}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
                        {activePayment.scannerImage && (
                          <div className="p-2.5 rounded-lg bg-white text-slate-900 flex flex-col items-center justify-center gap-1">
                            <img
                              src={activePayment.scannerImage}
                              alt="Deposit Payment QR Scanner"
                              className="w-28 h-28 object-contain"
                            />
                            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-700">
                              Scan &amp; Pay QR
                            </span>
                          </div>
                        )}
                        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] text-[#b9b092] uppercase">UPI ID</div>
                            <div className="font-mono font-bold text-white truncate">{activePayment.upiId || '-'}</div>
                            <div className="text-[11px] text-[#c7bfa2] truncate">{activePayment.upiName}</div>
                          </div>
                          {activePayment.upiId && (
                            <button
                              type="button"
                              onClick={() => copyPaymentField('wallet-upi', activePayment.upiId)}
                              className="px-2 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                            >
                              {copiedPaymentField === 'wallet-upi' ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#b9b092] uppercase">Bank Account No</div>
                              <div className="font-mono font-bold text-white truncate">{activePayment.accountNumber || '-'}</div>
                            </div>
                            {activePayment.accountNumber && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('wallet-acc', activePayment.accountNumber)}
                                className="px-2 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'wallet-acc' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#b9b092] uppercase">IFSC Code</div>
                              <div className="font-mono font-bold text-[#f5cc2e] truncate">{activePayment.ifscCode || '-'}</div>
                            </div>
                            {activePayment.ifscCode && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('wallet-ifsc', activePayment.ifscCode)}
                                className="px-2 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'wallet-ifsc' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#b9b092] uppercase">Bank Name</div>
                              <div className="font-bold text-white truncate">{activePayment.bankName || '-'}</div>
                            </div>
                            {activePayment.bankName && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('wallet-bank', activePayment.bankName)}
                                className="px-2 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'wallet-bank' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#b9b092] uppercase">Account Holder Name</div>
                              <div className="font-semibold text-[#e5dec2] truncate">{activePayment.accountHolder || '-'}</div>
                            </div>
                            {activePayment.accountHolder && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('wallet-holder', activePayment.accountHolder)}
                                className="px-2 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'wallet-holder' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      {activePayment.note && (
                        <div className="text-[11px] text-emerald-300">{activePayment.note}</div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#161409] border border-amber-500/30 text-xs text-amber-200">
                      Deposit Bank / UPI details &amp; QR scanner are not active on your Deposit Desk ({clientAccount.branchName}) yet. Please contact your support desk.
                    </div>
                  )}

                  {/* Separate Deposit & Withdraw Request History */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider mb-2">
                        My Deposit Requests ({clientDwRequests.filter((r) => r.type === 'DEPOSIT').length})
                      </h3>
                      {clientDwRequests.filter((r) => r.type === 'DEPOSIT').length === 0 ? (
                        <p className="text-xs text-[#b9b092] py-2">No deposit requests submitted yet.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-emerald-500/25">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#161309] text-[#d6cfb4]">
                              <tr>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Method / UTR</th>
                                <th className="px-3 py-2">Slip</th>
                                <th className="px-3 py-2 text-right">Amount</th>
                                <th className="px-3 py-2">Status &amp; Reason</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10 tabular-nums">
                              {clientDwRequests
                                .filter((r) => r.type === 'DEPOSIT')
                                .map((req) => (
                                  <tr key={req.id} className="hover:bg-white/5">
                                    <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                      {new Date(req.createdAt).toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2 text-white">
                                      {req.method} · <span className="font-mono text-[#c7bfa2]">{req.reference}</span>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                      {req.slipImage ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setClientSlipPreview({
                                              reference: req.reference,
                                              slipImage: req.slipImage!,
                                            })
                                          }
                                          className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold text-[10px] inline-flex items-center gap-1"
                                        >
                                          <ImageIcon className="w-3 h-3" />
                                          Slip
                                        </button>
                                      ) : (
                                        <span className="text-[#787058]">-</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-300">
                                      +{req.amount.toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2">
                                      <div
                                        className={`font-bold ${
                                          req.status === 'APPROVED'
                                            ? 'text-emerald-400'
                                            : req.status === 'REJECTED'
                                            ? 'text-rose-400'
                                            : 'text-[#f5cc2e]'
                                        }`}
                                      >
                                        {req.status}
                                      </div>
                                      {req.decisionReason && (
                                        <div className="text-[10px] text-[#c7bfa2] mt-0.5">{req.decisionReason}</div>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-orange-400 uppercase tracking-wider mb-2">
                        My Withdraw Requests ({clientDwRequests.filter((r) => r.type === 'WITHDRAW').length})
                      </h3>
                      {clientDwRequests.filter((r) => r.type === 'WITHDRAW').length === 0 ? (
                        <p className="text-xs text-[#b9b092] py-2">No withdraw requests submitted yet.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-orange-500/25">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#161309] text-[#d6cfb4]">
                              <tr>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Payout To</th>
                                <th className="px-3 py-2 text-right">Amount</th>
                                <th className="px-3 py-2">Status &amp; Reason</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10 tabular-nums">
                              {clientDwRequests
                                .filter((r) => r.type === 'WITHDRAW')
                                .map((req) => (
                                  <tr key={req.id} className="hover:bg-white/5">
                                    <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                      {new Date(req.createdAt).toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2 text-white">
                                      {req.method} · <span className="font-mono text-[#c7bfa2]">{req.reference}</span>
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-bold text-orange-300">
                                      -{req.amount.toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2">
                                      <div
                                        className={`font-bold ${
                                          req.status === 'APPROVED'
                                            ? 'text-emerald-400'
                                            : req.status === 'REJECTED'
                                            ? 'text-rose-400'
                                            : 'text-[#f5cc2e]'
                                        }`}
                                      >
                                        {req.status}
                                      </div>
                                      {req.decisionReason && (
                                        <div className="text-[10px] text-[#c7bfa2] mt-0.5">{req.decisionReason}</div>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bets History */}
                  <div>
                    <h3 className="text-sm font-bold text-[#f5cc2e] uppercase tracking-wider mb-2">
                      My Open & Settled Bets ({clientBets.length})
                    </h3>
                    {clientBets.length === 0 ? (
                      <p className="text-xs text-[#b9b092] py-3">No bets placed yet.</p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-white/10">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#161309] text-[#d6cfb4]">
                            <tr>
                              <th className="px-3 py-2.5">Game / Match</th>
                              <th className="px-3 py-2.5">Selection</th>
                              <th className="px-3 py-2.5">Side</th>
                              <th className="px-3 py-2.5 text-right">Odds</th>
                              <th className="px-3 py-2.5 text-right">Stake</th>
                              <th className="px-3 py-2.5 text-right">P/L</th>
                              <th className="px-3 py-2.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10 tabular-nums">
                            {clientBets.map((bet) => (
                              <tr key={bet.id} className="hover:bg-white/5">
                                <td className="px-3 py-2 font-medium text-white">{bet.matchTitle}</td>
                                <td className="px-3 py-2 text-[#d6cfb4]">{bet.runnerName}</td>
                                <td className="px-3 py-2">
                                  <span className={bet.side === 'BACK' ? 'text-sky-300 font-bold' : 'text-rose-300 font-bold'}>
                                    {bet.side}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right font-mono">{bet.odds.toFixed(2)}</td>
                                <td className="px-3 py-2 text-right font-mono">{bet.stake.toLocaleString()}</td>
                                <td
                                  className={`px-3 py-2 text-right font-mono font-bold ${
                                    bet.pnl > 0 ? 'text-emerald-400' : bet.pnl < 0 ? 'text-rose-400' : 'text-[#c7bfa2]'
                                  }`}
                                >
                                  {bet.pnl > 0 ? `+${bet.pnl.toLocaleString()}` : bet.pnl.toLocaleString()}
                                </td>
                                <td className="px-3 py-2 font-semibold text-[#f5cc2e]">{bet.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Account Statement */}
                  <div>{renderDiamondAccountStatement(false)}</div>
                </>
              ) : (
                <div className="py-8 text-center space-y-4">
                  <p className="text-sm text-[#d6cfb4]">
                    Login or create a New Player ID to deposit, withdraw, play live casino & place sports bets.
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAuthModalMode('login')}
                      className="px-5 py-2 rounded-full bg-[#f5cc2e] text-[#14120a] text-sm font-bold"
                    >
                      Player Login
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthModalMode('signup')}
                      className="px-5 py-2 rounded-full bg-white/10 text-white text-sm font-semibold"
                    >
                      Create New ID
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <>
              {/* Main Page Single-Line Bonus Bar + Cricbet99 Header Strip (hidden in full-page match view) */}
              {activeBottomTab === 'home' && selectedSport === 'all' && !selectedMatch && (
                <>
                  {/* Single-Line Compact Bonus Strip */}
                  {(liveBonusConfig.enabled || (clientAccount?.bonusLocked ?? 0) > 0) && (
                    <div className="rounded-lg bg-[#493e12] border border-[#f5cc2e]/45 px-3 py-1.5 flex flex-nowrap items-center justify-between gap-2 overflow-hidden">
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white min-w-0 flex-1 whitespace-nowrap overflow-hidden">
                        <Gift className="w-4 h-4 text-[#f5cc2e] shrink-0" />
                        <span className="truncate whitespace-nowrap">
                          {(clientAccount?.bonusLocked ?? 0) > 0
                            ? `Bonus ${(clientAccount?.bonusLocked ?? 0).toLocaleString()} · ${(clientAccount?.bonusWagerProgress ?? 0).toLocaleString()}/${(clientAccount?.bonusWagerRequired ?? 0).toLocaleString()}`
                            : `${liveBonusConfig.bonusCode} · ${
                                liveBonusConfig.bonusMode === 'FIXED'
                                  ? `${liveBonusConfig.fixedAmount.toLocaleString()} Bonus`
                                  : `${liveBonusConfig.bonusPercent}% Bonus`
                              }`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCouponError(null);
                          setCouponStatus(null);
                          setBonusModalOpen(true);
                        }}
                        className="px-3 py-1 rounded bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors"
                      >
                        {(clientAccount?.bonusLocked ?? 0) > 0 ? 'Track Bonus' : 'Claim Now'}
                      </button>
                    </div>
                  )}

                  {/* Cricbet99 Brown-Gold Ticker + Search Icon Bar */}
                  <div className="rounded-t-md overflow-hidden border border-[#7c4d00]/50">
                    <div className="bg-[#9a5e00] text-white px-2 py-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHomeSearchOpen((v) => !v)}
                        aria-label="Search matches"
                        className="w-7 h-7 rounded-full bg-white text-[#14120a] flex items-center justify-center shrink-0 shadow"
                      >
                        {homeSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                      </button>
                      <div className="overflow-hidden flex-1 text-xs font-extrabold tracking-wide uppercase">
                        <div className="animate-ticker whitespace-nowrap">
                          <span className="pr-12">{bootstrap.newsTicker}</span>
                          <span className="pr-12">{bootstrap.newsTicker}</span>
                        </div>
                      </div>
                    </div>

                    {homeSearchOpen && (
                      <div className="bg-[#1b1608] px-2.5 py-2 border-t border-white/15">
                        <input
                          type="text"
                          value={homeSearchQuery}
                          onChange={(e) => setHomeSearchQuery(e.target.value)}
                          placeholder="Search match or league..."
                          className="w-full px-3 py-1.5 rounded bg-white text-[#14120a] text-xs font-semibold placeholder:text-gray-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Teal Upcoming/Live Match Pill Strip */}
                    {bootstrap.matches.length > 0 && (
                      <div className="bg-[#0b6959] px-1.5 py-1.5 flex items-center gap-1.5 overflow-x-auto">
                        {bootstrap.matches.slice(0, 8).map((m) => (
                          <button
                            key={`pill-${m.id}`}
                            type="button"
                            onClick={() => openMatchInline(m.id)}
                            className={`flex items-center gap-1.5 border rounded px-2 py-1 shrink-0 text-left transition-colors ${
                              selectedMatchId === m.id
                                ? 'bg-[#9a5e00] border-[#f5cc2e]'
                                : 'bg-[#084f43] hover:bg-[#063f35] border-white/15'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-white/90 text-[#0b6959] flex items-center justify-center shrink-0">
                              <CircleDot className="w-3.5 h-3.5" />
                            </span>
                            <div className="leading-tight">
                              <div className="text-[11px] font-bold text-white whitespace-nowrap max-w-[140px] truncate">
                                {m.title}
                              </div>
                              <div className="inline-block mt-0.5 px-1.5 py-[1px] rounded bg-[#16a34a] text-white text-[9.5px] font-bold tabular-nums whitespace-nowrap">
                                {m.startTime}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Crimson Featured League Banner */}
                    <div className="bg-[#b91c1c] text-white text-center py-1.5 px-2 text-xs sm:text-sm font-extrabold uppercase tracking-wider truncate">
                      {bootstrap.matches.find((m) => m.isLive)?.league ||
                        bootstrap.matches[0]?.league ||
                        'LIVE SPORTS EXCHANGE'}
                    </div>

                    {/* Brown-Gold Primary Nav Strip (INPLAY | SPORTS | CASINO | SPORTS BOOK) */}
                    <div className="bg-[#9a5e00] text-white flex items-center overflow-x-auto text-[11px] sm:text-xs font-extrabold uppercase tracking-wide">
                      <button
                        type="button"
                        onClick={() => {
                          setSportsbookFavOnly(false);
                          setSelectedSport('inplay');
                          setActiveBottomTab('inplay');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 hover:bg-black/15 transition-colors border-t-2 border-t-white"
                      >
                        INPLAY
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 hover:bg-black/15 transition-colors"
                      >
                        SPORTS
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBottomTab('casino');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 hover:bg-black/15 transition-colors"
                      >
                        CASINO
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 whitespace-nowrap shrink-0 hover:bg-black/15 transition-colors"
                      >
                        SPORTS BOOK
                      </button>
                    </div>

                    {/* Dark Teal Secondary Sport Icon Bar */}
                    <div className="bg-[#00685b] text-white flex items-center overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {enabledSports
                        .filter((s) => s.sport !== 'casino')
                        .map((s, idx) => (
                          <button
                            key={`home-sp-${s.sport}`}
                            type="button"
                            onClick={() => {
                              if (s.sport === 'fantasy') {
                                setActiveBottomTab('casino');
                                setSelectedMatchId(null);
                                return;
                              }
                              setHomeFilterMode('ALL');
                              setSportsbookFavOnly(false);
                              setSelectedSport(s.sport);
                              setActiveBottomTab('sportsbook');
                              setSelectedMatchId(null);
                            }}
                            className={`min-w-[74px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors border-r border-white/10 ${
                              idx === 0 ? 'bg-[#9a5e00]' : 'hover:bg-[#058272]'
                            }`}
                          >
                            {s.sport === 'cricket' ? (
                              <CircleDot className="w-5 h-5" />
                            ) : s.sport === 'football' ? (
                              <Trophy className="w-5 h-5" />
                            ) : s.sport === 'tennis' ? (
                              <Sparkles className="w-5 h-5" />
                            ) : (
                              <Zap className="w-5 h-5" />
                            )}
                            <span className="text-[10px] font-extrabold uppercase whitespace-nowrap leading-none">
                              {s.label}
                            </span>
                          </button>
                        ))}
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('VIRTUAL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className="min-w-[74px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors border-r border-white/10 hover:bg-[#058272]"
                      >
                        <Gamepad2 className="w-5 h-5" />
                        <span className="text-[10px] font-extrabold uppercase whitespace-nowrap leading-none">
                          VIRTUAL
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Sports / In-Play Navigation Strips (hidden in full-page match view) */}
              {activeBottomTab !== 'casino' && !selectedMatch && !(activeBottomTab === 'home' && selectedSport === 'all') && (() => {
                const sportsNavTabs = enabledSports.filter((s) => s.sport !== 'casino' && s.sport !== 'fantasy');
                return (
                  <div className="rounded-t-md overflow-hidden border border-gray-300 shadow-sm">
                    <div className="bg-[#9a5e00] text-white flex items-center overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden text-[11px] sm:text-xs font-extrabold uppercase tracking-wide">
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('ALL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('inplay');
                          setActiveBottomTab('inplay');
                          setSelectedMatchId(null);
                        }}
                        className={`px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 transition-colors ${
                          activeBottomTab === 'inplay' || selectedSport === 'inplay'
                            ? 'bg-black/20 border-t-2 border-t-white'
                            : 'hover:bg-black/15'
                        }`}
                      >
                        INPLAY
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('ALL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className={`px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 transition-colors ${
                          activeBottomTab === 'sportsbook' && selectedSport === 'all' && homeFilterMode !== 'VIRTUAL'
                            ? 'bg-black/20 border-t-2 border-t-white'
                            : 'hover:bg-black/15'
                        }`}
                      >
                        SPORTS
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBottomTab('casino');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 whitespace-nowrap shrink-0 border-r border-white/40 hover:bg-black/15 transition-colors"
                      >
                        CASINO
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('VIRTUAL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className={`px-3.5 py-2 whitespace-nowrap shrink-0 transition-colors ${
                          homeFilterMode === 'VIRTUAL'
                            ? 'bg-black/20 border-t-2 border-t-white'
                            : 'hover:bg-black/15'
                        }`}
                      >
                        VIRTUAL
                      </button>
                    </div>

                    <div className="bg-[#00685b] text-white flex items-center overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('ALL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className={`min-w-[68px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors border-r border-white/10 ${
                          !sportsbookFavOnly && selectedSport === 'all' && activeBottomTab === 'sportsbook' && homeFilterMode !== 'VIRTUAL'
                            ? 'bg-[#9a5e00]'
                            : 'hover:bg-[#058272]'
                        }`}
                      >
                        <LayoutGrid className="w-5 h-5" />
                        <span className="text-[10px] font-extrabold uppercase whitespace-nowrap leading-none">
                          ALL
                        </span>
                      </button>
                      {sportsNavTabs.map((s) => {
                        const isActive =
                          !sportsbookFavOnly &&
                          homeFilterMode !== 'VIRTUAL' &&
                          activeBottomTab !== 'inplay' &&
                          selectedSport === s.sport;
                        return (
                          <button
                            key={`sb-icon-${s.sport}`}
                            type="button"
                            onClick={() => {
                              setHomeFilterMode('ALL');
                              setSportsbookFavOnly(false);
                              setSelectedSport(s.sport);
                              setActiveBottomTab('sportsbook');
                              setSelectedMatchId(null);
                            }}
                            className={`min-w-[74px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors border-r border-white/10 ${
                              isActive ? 'bg-[#9a5e00]' : 'hover:bg-[#058272]'
                            }`}
                          >
                            {s.sport === 'cricket' ? (
                              <CircleDot className="w-5 h-5" />
                            ) : s.sport === 'football' ? (
                              <Trophy className="w-5 h-5" />
                            ) : s.sport === 'tennis' ? (
                              <Sparkles className="w-5 h-5" />
                            ) : (
                              <Zap className="w-5 h-5" />
                            )}
                            <span className="text-[10px] font-extrabold uppercase whitespace-nowrap leading-none">
                              {s.label}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setHomeFilterMode('VIRTUAL');
                          setSportsbookFavOnly(false);
                          setSelectedSport('all');
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className={`min-w-[74px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors border-r border-white/10 ${
                          homeFilterMode === 'VIRTUAL' ? 'bg-[#9a5e00]' : 'hover:bg-[#058272]'
                        }`}
                      >
                        <Gamepad2 className="w-5 h-5" />
                        <span className="text-[10px] font-extrabold uppercase whitespace-nowrap leading-none">
                          VIRTUAL
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* TOP MATCHES / INLINE EXCHANGE MARKET ARENA (opens directly on same page above match list) */}
              {activeBottomTab !== 'casino' && selectedMatch && (
                (() => {
                  const matchOpenBets = clientAccount
                    ? openMatchedBets.filter((b) => b.matchId === selectedMatch.id)
                    : [];
                  const allFancyLines = selectedMatch.fancyLines || [];
                  const fancyTabs: Array<{ key: string; label: string }> = [
                    { key: 'ALL', label: 'ALL' },
                    { key: 'SESSIONS', label: 'SESSIONS' },
                    { key: 'WP', label: 'W/P MARKET' },
                    { key: 'ODD_EVEN', label: 'ODD/EVEN' },
                    { key: 'XTRA', label: 'XTRA MARKET' },
                    { key: 'METER', label: 'METER' },
                    { key: 'KHADO', label: 'KHADDA' },
                    { key: 'OVER', label: 'OVER BY OVER' },
                  ];
                  const matchesFancyTab = (fl: FancyLine, mode: 'FANCY' | 'PREMIUM', tabKey: string) => {
                    const cat = (fl.category || '').toUpperCase();
                    const title = (fl.title || '').toUpperCase();
                    const combined = `${cat} ${title}`;
                    if (mode === 'PREMIUM') {
                      return (
                        combined.includes('EXTRA') ||
                        combined.includes('FANCY1') ||
                        combined.includes('FANCY2') ||
                        combined.includes('PREMIUM') ||
                        combined.includes('SPECIAL')
                      );
                    }
                    if (tabKey === 'ALL') return true;
                    if (tabKey === 'SESSIONS') {
                      return (
                        combined.includes('SESSION') ||
                        combined.includes('NORMAL') ||
                        combined.includes('RUN') ||
                        cat === 'FANCY' ||
                        cat === 'FANCY1' ||
                        cat === 'FANCY2' ||
                        !cat
                      );
                    }
                    if (tabKey === 'WP') return combined.includes('W/P') || combined.includes('WP') || combined.includes('WICKET') || combined.includes('FALL');
                    if (tabKey === 'ODD_EVEN') return combined.includes('ODD') || combined.includes('EVEN');
                    if (tabKey === 'XTRA') return combined.includes('EXTRA') || combined.includes('XTRA') || combined.includes('BOUNDARY');
                    if (tabKey === 'METER') return combined.includes('METER');
                    if (tabKey === 'KHADO') return combined.includes('KHADO') || combined.includes('KHADDA') || combined.includes('KHADA');
                    if (tabKey === 'OVER') return combined.includes('OVER') || combined.includes('BALL');
                    return true;
                  };
                  const premiumFancyCount = allFancyLines.filter((fl) => matchesFancyTab(fl, 'PREMIUM', 'ALL')).length;
                  const filteredFancyLines = allFancyLines.filter((fl) =>
                    matchesFancyTab(fl, matchFancyMode, matchFancyCat)
                  );

                  const formatLimitNum = (n: number): string => {
                    if (n >= 100000) {
                      const l = n / 100000;
                      return `${l % 1 === 0 ? l : Math.round(l * 10) / 10}L`;
                    }
                    if (n >= 1000) {
                      const k = n / 1000;
                      return `${k % 1 === 0 ? k : Math.round(k * 10) / 10}K`;
                    }
                    return String(Math.round(n));
                  };
                  const formatMarketLimit = (minVal?: number, maxVal?: number, fallback = 'Min: 100 Max: 50K'): string => {
                    const effectiveMin = minVal && minVal > 0 ? minVal : maxVal && maxVal > 0 ? 100 : undefined;
                    if (effectiveMin && maxVal) return `Min: ${formatLimitNum(effectiveMin)} Max: ${formatLimitNum(maxVal)}`;
                    if (maxVal) return `Max: ${formatLimitNum(maxVal)}`;
                    if (minVal) return `Min: ${formatLimitNum(minVal)}`;
                    return fallback;
                  };

                  const renderClassicMarketCard = (
                    cardKey: string,
                    title: string,
                    limitLabel: string,
                    runnersList: OddsRunner[],
                    marketType: 'MO' | 'BM',
                    showBookPos: boolean,
                    opts?: { marketId?: string; forceDepth?: boolean; allowCashout?: boolean; minStake?: number; maxStake?: number }
                  ) => {
                    const showCornerCashout =
                      opts?.allowCashout !== false &&
                      (cardKey === 'mo' || cardKey === 'bm' || cardKey === 'minibm');
                    const eligibleCashoutBets = showCornerCashout
                      ? matchOpenBets.filter((b) => b.marketType === marketType && !b.cashoutLocked)
                      : [];
                    const marketBook = showBookPos
                      ? computeMatchRunnerBook(selectedMatch, marketType, true, runnersList, opts?.marketId)
                      : null;
                    const cashoutState = showCornerCashout
                      ? getMarketDiamondCashoutState(eligibleCashoutBets, marketType, runnersList, 100)
                      : null;
                    const hasDepthData = runnersList.some(
                      (r) =>
                        (r.backLevels && r.backLevels.length > 1) ||
                        (r.layLevels && r.layLevels.length > 1)
                    );
                    const showDepth = Boolean(opts?.forceDepth || hasDepthData);
                    const displayAsBhav = isBmBhavMarket(marketType, cardKey, title);
                    const fmtCellRate = (price: number): string =>
                      price > 1 ? (displayAsBhav ? formatBookmakerBhav(price) : String(price)) : '-';
                    const padBackLevels = (runner: OddsRunner): Array<{ price: number; size: string }> => {
                      const src = runner.backLevels && runner.backLevels.length > 0 ? runner.backLevels : [];
                      if (src.length === 3) return src;
                      if (src.length === 2) return [{ price: 0, size: '' }, src[0], src[1]];
                      const best = src[0] || { price: runner.backPrice, size: runner.backSize };
                      return [{ price: 0, size: '' }, { price: 0, size: '' }, best];
                    };
                    const padLayLevels = (runner: OddsRunner): Array<{ price: number; size: string }> => {
                      const src = runner.layLevels && runner.layLevels.length > 0 ? runner.layLevels : [];
                      if (src.length === 3) return src;
                      if (src.length === 2) return [src[0], src[1], { price: 0, size: '' }];
                      const best = src[0] || { price: runner.layPrice, size: runner.laySize };
                      return [best, { price: 0, size: '' }, { price: 0, size: '' }];
                    };
                    const resolvedMeta = {
                      ...(opts?.marketId ? { marketId: opts.marketId } : {}),
                      ...(opts?.minStake ? { minStake: opts.minStake } : {}),
                      ...(opts?.maxStake ? { maxStake: opts.maxStake } : {}),
                    };
                    const backDepthBg = ['bg-[#c9e7fb] hover:bg-[#b5dcf8]', 'bg-[#a7d8f8] hover:bg-[#8fcbef]', 'bg-[#72bbef] hover:bg-[#52acee] active:bg-[#3a9ee8]'];
                    const layDepthBg = ['bg-[#faa9ba] hover:bg-[#f78da4] active:bg-[#f3728d]', 'bg-[#fbc4d0] hover:bg-[#f8aec0]', 'bg-[#fdd9e1] hover:bg-[#fac6d2]'];

                    return (
                    <div key={cardKey} className="bg-white border-b border-slate-300 overflow-hidden">
                      {/* SDM Dark Market Header with Corner Cashout Button */}
                      <div className="bg-[#252110] text-white px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-[#f5cc2e]/25">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[12.5px] sm:text-[13px] font-extrabold tracking-wide leading-none truncate text-[#f5cc2e]">
                            {title}
                          </span>
                          <span
                            className="w-4 h-4 rounded-full bg-[#f5cc2e] text-[#14120a] flex items-center justify-center text-[10px] font-black shrink-0"
                            title={limitLabel}
                          >
                            i
                          </span>
                        </div>
                        {showCornerCashout && cashoutState?.showButton && (
                          <button
                            type="button"
                            disabled={cashoutBusyId !== null || cashoutState.noOdds}
                            onClick={() => handleCashOutMarket(eligibleCashoutBets, marketType, runnersList)}
                            title={
                              cashoutState.available
                                ? `Cashout (${cashoutState.action} ${cashoutState.stake}) → ${cashoutState.cashoutValue >= 0 ? `+${cashoutState.cashoutValue}` : cashoutState.cashoutValue} equal on all runners`
                                : cashoutState.reason || 'Cashout unavailable'
                            }
                            className={`px-3 py-1 rounded text-[11px] font-extrabold tracking-wide leading-none shrink-0 transition-colors tabular-nums ${
                              cashoutState.available
                                ? 'bg-[#4f9a38] hover:bg-[#3f822b] text-white shadow-sm'
                                : cashoutState.belowMinLimit
                                ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-sm'
                                : 'bg-slate-600 text-white/80 cursor-not-allowed'
                            }`}
                          >
                            {cashoutBusyId === 'market'
                              ? 'Locking...'
                              : cashoutState.belowMinLimit
                              ? 'Cashout (<100)'
                              : cashoutState.noOdds
                              ? 'Cashout'
                              : `Cashout (${cashoutState.cashoutValue >= 0 ? `+${cashoutState.cashoutValue}` : cashoutState.cashoutValue})`}
                          </button>
                        )}
                      </div>

                      {/* Sub-Header: Min/Max + Back / Lay Columns */}
                      <div className="flex items-stretch bg-[#f5f6f7] border-b border-slate-300 text-[11px] font-extrabold text-slate-950">
                        <div className="flex-1 min-w-0 px-2.5 py-1 flex items-center text-[10.5px] font-bold text-[#14120a] truncate tabular-nums">
                          {limitLabel}
                        </div>
                        {showDepth ? (
                          <div className="w-[228px] sm:w-[342px] md:w-[432px] shrink-0 grid grid-cols-6">
                            <div className="col-span-2 hidden sm:block" />
                            <div className="col-span-3 sm:col-span-1 bg-[#72bbef] py-1 text-center border-l border-white/60">Back</div>
                            <div className="col-span-3 sm:col-span-1 bg-[#faa9ba] py-1 text-center border-l border-white/60">Lay</div>
                            <div className="col-span-2 hidden sm:block" />
                          </div>
                        ) : (
                          <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2">
                            <div className="bg-[#72bbef] py-1 text-center border-l border-white/60">Back</div>
                            <div className="bg-[#faa9ba] py-1 text-center border-l border-white/60">Lay</div>
                          </div>
                        )}
                      </div>

                      {/* Runner Rows */}
                      <div className="divide-y divide-slate-200">
                        {runnersList.map((runner) => {
                          const pos = marketBook ? marketBook[runner.name] : undefined;
                          const isSuspended =
                            selectedMatch.betLocked ||
                            Boolean(runner.suspended) ||
                            (runner.backPrice <= 1 &&
                              runner.layPrice <= 1 &&
                              !(runner.backLevels?.some((l) => l.price > 1)) &&
                              !(runner.layLevels?.some((l) => l.price > 1)));
                          const rawLockLabel = selectedMatch.betLocked
                            ? 'SUSPENDED'
                            : runner.statusLabel || 'SUSPENDED';
                          const lockLabel =
                            selectedMatch.sport !== 'cricket' && rawLockLabel.toUpperCase().includes('BALL')
                              ? 'SUSPENDED'
                              : rawLockLabel;
                          const flashBack = flashedOddsKeys.has(`${cardKey}:${runner.name}:B`);
                          const flashLay = flashedOddsKeys.has(`${cardKey}:${runner.name}:L`);
                          const backLvls = padBackLevels(runner);
                          const layLvls = padLayLevels(runner);

                          return (
                            <div
                              key={`${cardKey}-${runner.selectionId || runner.name}`}
                              className="flex items-stretch bg-white hover:bg-slate-50/70 min-h-[44px] transition-colors"
                            >
                              <div className="flex-1 min-w-0 px-2.5 py-1.5 flex flex-col justify-center">
                                <div className="text-[12px] sm:text-[13px] font-bold text-slate-900 truncate leading-tight">
                                  {runner.name}
                                </div>
                                {pos && (pos.current !== 0 || pos.projected !== pos.current) && (
                                  <div className="text-[10px] font-mono tabular-nums flex items-center gap-1.5 mt-0.5">
                                    <span className={pos.current >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                                      {pos.current >= 0 ? `+${pos.current.toLocaleString()}` : pos.current.toLocaleString()}
                                    </span>
                                    {pos.projected !== pos.current && (
                                      <span className={pos.projected >= 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                                        → {pos.projected >= 0 ? `+${pos.projected.toLocaleString()}` : pos.projected.toLocaleString()}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {isSuspended ? (
                                <div
                                  className={`relative shrink-0 grid ${
                                    showDepth
                                      ? 'w-[228px] sm:w-[342px] md:w-[432px] grid-cols-6'
                                      : 'w-[152px] sm:w-[196px] md:w-[228px] grid-cols-2'
                                  }`}
                                >
                                  {showDepth ? (
                                    <>
                                      {[0, 1, 2].map((i) => (
                                        <div key={`sb-${i}`} className="bg-[#a7d8f8]/40 border-l border-white/60 flex items-center justify-center text-slate-500 font-mono text-[11px]">-</div>
                                      ))}
                                      {[0, 1, 2].map((i) => (
                                        <div key={`sl-${i}`} className="bg-[#fbc4d0]/40 border-l border-white/60 flex items-center justify-center text-slate-500 font-mono text-[11px]">-</div>
                                      ))}
                                    </>
                                  ) : (
                                    <>
                                      <div className="bg-[#72bbef]/35 border-l border-white/60 flex items-center justify-center text-slate-500 font-mono text-[11px]">-</div>
                                      <div className="bg-[#faa9ba]/35 border-l border-white/60 flex items-center justify-center text-slate-500 font-mono text-[11px]">-</div>
                                    </>
                                  )}
                                  <div className="absolute inset-0 bg-[#2b2d30]/75 flex items-center justify-center pointer-events-none">
                                    <span className="text-[11px] sm:text-[12px] font-black tracking-wider text-[#ff2b2b] uppercase">
                                      {lockLabel}
                                    </span>
                                  </div>
                                </div>
                              ) : showDepth ? (
                                <div className="w-[228px] sm:w-[342px] md:w-[432px] shrink-0 grid grid-cols-6">
                                  {backLvls.map((lvl, idx) => {
                                    const isBest = idx === 2;
                                    return (
                                      <button
                                        key={`b-${idx}`}
                                        type="button"
                                        disabled={lvl.price <= 1}
                                        onClick={() =>
                                          handleSelectOdds(
                                            selectedMatch,
                                            runner,
                                            'BACK',
                                            marketType,
                                            lvl.price,
                                            {
                                              ...(resolvedMeta || {}),
                                              ...(runner.selectionId ? { selectionId: runner.selectionId } : {}),
                                              marketTitle: title,
                                              marketRunners: runnersList,
                                            }
                                          )
                                        }
                                        className={`border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 px-0.5 font-mono tabular-nums disabled:cursor-default transition-colors duration-150 ${
                                          isBest && flashBack ? 'bg-[#ffe066]' : backDepthBg[idx]
                                        }`}
                                      >
                                        <span className="text-[11px] sm:text-[12.5px] font-extrabold leading-tight">
                                          {fmtCellRate(lvl.price)}
                                        </span>
                                        <span className="text-[8px] sm:text-[9.5px] font-semibold text-slate-700 leading-tight truncate max-w-full">
                                          {lvl.price > 1 ? lvl.size || '' : ''}
                                        </span>
                                      </button>
                                    );
                                  })}
                                  {layLvls.map((lvl, idx) => {
                                    const isBest = idx === 0;
                                    return (
                                      <button
                                        key={`l-${idx}`}
                                        type="button"
                                        disabled={lvl.price <= 1}
                                        onClick={() =>
                                          handleSelectOdds(
                                            selectedMatch,
                                            runner,
                                            'LAY',
                                            marketType,
                                            lvl.price,
                                            {
                                              ...(resolvedMeta || {}),
                                              ...(runner.selectionId ? { selectionId: runner.selectionId } : {}),
                                              marketTitle: title,
                                              marketRunners: runnersList,
                                            }
                                          )
                                        }
                                        className={`border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 px-0.5 font-mono tabular-nums disabled:cursor-default transition-colors duration-150 ${
                                          isBest && flashLay ? 'bg-[#ffe066]' : layDepthBg[idx]
                                        }`}
                                      >
                                        <span className="text-[11px] sm:text-[12.5px] font-extrabold leading-tight">
                                          {fmtCellRate(lvl.price)}
                                        </span>
                                        <span className="text-[8px] sm:text-[9.5px] font-semibold text-slate-700 leading-tight truncate max-w-full">
                                          {lvl.price > 1 ? lvl.size || '' : ''}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2">
                                  <button
                                    type="button"
                                    disabled={runner.backPrice <= 1}
                                    onClick={() =>
                                      handleSelectOdds(
                                        selectedMatch,
                                        runner,
                                        'BACK',
                                        marketType,
                                        runner.backPrice,
                                        {
                                          ...(resolvedMeta || {}),
                                          ...(runner.selectionId ? { selectionId: runner.selectionId } : {}),
                                          marketTitle: title,
                                          marketRunners: runnersList,
                                        }
                                      )
                                    }
                                    className={`border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150 ${
                                      flashBack
                                        ? 'bg-[#ffe066]'
                                        : 'bg-[#72bbef] hover:bg-[#52acee] active:bg-[#3a9ee8]'
                                    }`}
                                  >
                                    <span className="text-[13px] font-extrabold leading-tight">
                                      {fmtCellRate(runner.backPrice)}
                                    </span>
                                    <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                      {runner.backPrice > 1 ? runner.backSize || '' : ''}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={runner.layPrice <= 1}
                                    onClick={() =>
                                      handleSelectOdds(
                                        selectedMatch,
                                        runner,
                                        'LAY',
                                        marketType,
                                        runner.layPrice,
                                        {
                                          ...(resolvedMeta || {}),
                                          ...(runner.selectionId ? { selectionId: runner.selectionId } : {}),
                                          marketTitle: title,
                                          marketRunners: runnersList,
                                        }
                                      )
                                    }
                                    className={`border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150 ${
                                      flashLay
                                        ? 'bg-[#ffe066]'
                                        : 'bg-[#faa9ba] hover:bg-[#f78da4] active:bg-[#f3728d]'
                                    }`}
                                  >
                                    <span className="text-[13px] font-extrabold leading-tight">
                                      {fmtCellRate(runner.layPrice)}
                                    </span>
                                    <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                      {runner.layPrice > 1 ? runner.laySize || '' : ''}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  };

                  const bmList =
                    selectedMatch.bmRunners && selectedMatch.bmRunners.length > 0
                      ? selectedMatch.bmRunners
                      : selectedMatch.hasBM && !selectedMatch.id.startsWith('dm-')
                      ? getBookmakerRunners(selectedMatch)
                      : [];
                  const tossList =
                    selectedMatch.tossRunners && selectedMatch.tossRunners.length > 0
                      ? selectedMatch.tossRunners
                      : [];
                  const miniBmList =
                    selectedMatch.miniBmRunners && selectedMatch.miniBmRunners.length > 0
                      ? selectedMatch.miniBmRunners
                      : [];

                  const toggleMatchLiveTv = async (forceReload = false) => {
                    if (clientAccount && clientAccount.username.toLowerCase() === 'demouser') {
                      setAuthError('Demo ID se live match TV nahi chalega. Please Real ID se login karein.');
                      setAuthModalMode('login');
                      return;
                    }
                    if (matchTvOpen && !forceReload) {
                      setMatchTvOpen(false);
                      return;
                    }
                    setMatchTvOpen(true);
                    if (!forceReload && matchTvUrl && !matchTvError) return;
                    const prefix = `dm-${selectedMatch.sport}-`;
                    const gmid = selectedMatch.id.startsWith(prefix)
                      ? selectedMatch.id.slice(prefix.length)
                      : '';
                    if (!gmid) {
                      setMatchTvError('TV stream not available for this match.');
                      return;
                    }
                    setMatchTvLoading(true);
                    setMatchTvFrameReady(false);
                    setMatchTvStalled(false);
                    setMatchTvVideoReady(false);
                    setMatchTvVideoError('');
                    setMatchTvMuted(true);
                    setMatchTvError('');
                    setMatchTvSourceHost('');
                    setMatchTvDiag('');
                    matchTvAutoSwitchedRef.current = false;
                    matchTvTriedProxyStreamRef.current = false;
                    const sportEtMap: Record<string, string> = {
                      cricket: '4',
                      football: '1',
                      tennis: '2',
                      horserace: '7',
                      greyhound: '4339',
                      basketball: '7522',
                      baseball: '7511',
                    };
                    const tvEtId = sportEtMap[selectedMatch.sport] || '';
                    try {
                      const tvQs = new URLSearchParams();
                      if (forceReload) tvQs.set('refresh', '1');
                      if (tvEtId) tvQs.set('etId', tvEtId);
                      const res = await fetch(
                        `/api/diamond/sports/tv/${encodeURIComponent(gmid)}${tvQs.toString() ? `?${tvQs.toString()}` : ''}`,
                        {
                          headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
                        }
                      );
                      const json = await res.json().catch(() => null);
                      const rawStreamType =
                        json?.streamType === 'hls' || json?.streamType === 'mp4' ? json.streamType : 'iframe';
                      const safeProxyStreamUrl = sanitizeExternalHref(json?.streamUrl, true);
                      const safeDirectStreamUrl = sanitizeExternalHref(json?.directStreamUrl, false);
                      const safeUrl = sanitizeExternalHref(
                        json?.playerUrl || json?.iframeUrl || json?.tvUrl,
                        true
                      );
                      const safeAlt = sanitizeExternalHref(
                        json?.altPlayerUrl || (json?.proxyUrl !== safeUrl ? json?.proxyUrl : ''),
                        true
                      );
                      if (res.ok && (safeDirectStreamUrl || safeProxyStreamUrl || safeUrl)) {
                        const bust = (u: string) =>
                          forceReload ? `${u}${u.includes('?') ? '&' : '?'}t=${Date.now()}` : u;
                        setMatchTvSourceHost(String(json?.sourceHost || '').trim());
                        setMatchTvDiag(String(json?.diag || '').trim());
                        if ((rawStreamType === 'hls' || rawStreamType === 'mp4') && (safeDirectStreamUrl || safeProxyStreamUrl)) {
                          const preferredStream = safeDirectStreamUrl || safeProxyStreamUrl;
                          setMatchTvStreamType(rawStreamType);
                          setMatchTvProxyStreamUrl(safeProxyStreamUrl ? bust(safeProxyStreamUrl) : null);
                          setMatchTvStreamUrl(preferredStream ? bust(preferredStream) : null);
                          setMatchTvUrl(safeUrl ? bust(safeUrl) : null);
                          setMatchTvAltUrl(safeAlt || safeUrl || null);
                          setMatchTvMode(safeDirectStreamUrl ? 'direct' : 'proxy');
                        } else {
                          setMatchTvStreamType('iframe');
                          setMatchTvProxyStreamUrl(null);
                          setMatchTvStreamUrl(null);
                          setMatchTvUrl(safeUrl ? bust(safeUrl) : null);
                          setMatchTvAltUrl(safeAlt || null);
                          setMatchTvMode(json?.mode === 'direct' ? 'direct' : 'proxy');
                        }
                      } else {
                        setMatchTvStreamType('');
                        setMatchTvProxyStreamUrl(null);
                        setMatchTvStreamUrl(null);
                        setMatchTvUrl(null);
                        setMatchTvAltUrl(null);
                        setMatchTvMode('');
                        setMatchTvError(json?.error || 'Live / Virtual TV stream unavailable right now.');
                      }
                    } catch {
                      setMatchTvError('Unable to load TV player right now.');
                    } finally {
                      setMatchTvLoading(false);
                    }
                  };

                  const matchStartMs = (() => {
                    if (selectedMatch.startTimeIso) {
                      const ms = Date.parse(selectedMatch.startTimeIso);
                      if (Number.isFinite(ms)) return ms;
                    }
                    return null;
                  })();
                  const istHeaderDate = matchStartMs
                    ? new Date(matchStartMs).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                        timeZone: 'Asia/Kolkata',
                      }).replace(',', '')
                    : selectedMatch.startTime;
                  const istShortDate = matchStartMs
                    ? (() => {
                        const d = new Date(matchStartMs);
                        const dd = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
                        const tt = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
                        return `${dd} at ${tt} IST`;
                      })()
                    : `${selectedMatch.startTime} IST`;
                  const diffMs = matchStartMs ? matchStartMs - countdownNowMs : 0;
                  const matchHasStarted = selectedMatch.isLive || (matchStartMs !== null && diffMs <= 0);
                  const formatCountdown = (ms: number) => {
                    const totalSec = Math.max(0, Math.floor(ms / 1000));
                    const hrs = Math.floor(totalSec / 3600);
                    const mins = Math.floor((totalSec % 3600) / 60);
                    const secs = totalSec % 60;
                    const pad = (n: number) => String(n).padStart(2, '0');
                    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
                  };
                  const teamShort = (name?: string, fallback = 'T1') => {
                    const cleaned = String(name || '').replace(/[^a-zA-Z0-9 ]/g, '').trim();
                    if (!cleaned) return fallback;
                    const words = cleaned.split(/\s+/);
                    if (words.length >= 2) return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
                    return cleaned.slice(0, 3).toUpperCase();
                  };
                  const teamACode = teamShort(selectedMatch.runners[0]?.name, 'T1');
                  const teamBCode = teamShort(selectedMatch.runners[1]?.name, 'T2');

                  const sc =
                    diamondMatchOverlay && diamondMatchOverlay.matchId === selectedMatch.id
                      ? diamondMatchOverlay.scorecard
                      : null;
                  const splitScoreParts = (rawScore?: string) => {
                    const s = String(rawScore || '').trim();
                    if (!s) return { main: '', ov: '' };
                    const m = s.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
                    return { main: (m?.[1] || s).trim(), ov: (m?.[2] || '').trim() };
                  };
                  const isJunkTeamStr = (t?: string) => {
                    const s = String(t || '').trim();
                    if (!s || /^\d+$/.test(s) || s.length > 48) return true;
                    return /\b(\d+\s*over|over\s*run|runs?\s+in\s+\d+|session|fancy|wicket\s+lost|boundary|odd\/even|odd\s*even|khado|khadda|meter|only\s+over)\b/i.test(
                      s
                    );
                  };
                  const cleanTeam1 = !isJunkTeamStr(sc?.team1) ? String(sc?.team1 || '').trim() : '';
                  const cleanTeam2 = !isJunkTeamStr(sc?.team2) ? String(sc?.team2 || '').trim() : '';
                  const team1Display = cleanTeam1 || selectedMatch.runners[0]?.name || teamACode;
                  const team2Display = cleanTeam2 || selectedMatch.runners[1]?.name || teamBCode;

                  // Determine active batting team accurately
                  const isTeam2Batting = ((): boolean => {
                    if (sc?.battingSide === 2) return true;
                    if (sc?.battingSide === 1) return false;
                    if (sc?.activeTeam) {
                      const act = sc.activeTeam.toLowerCase();
                      const t2 = (cleanTeam2 || selectedMatch.runners[1]?.name || '').toLowerCase();
                      const t1 = (cleanTeam1 || selectedMatch.runners[0]?.name || '').toLowerCase();
                      if (t2 && (act.includes(t2) || t2.includes(act))) return true;
                      if (t1 && (act.includes(t1) || t1.includes(act))) return false;
                    }
                    if (sc?.score2 && !sc?.score1 && !/^ytb$/i.test(sc.score2)) return true;
                    return false;
                  })();

                  // Active live innings score from feed
                  const activeLiveScoreStr = String(
                    sc?.activeScore ||
                      (isTeam2Batting ? (sc?.score2 || sc?.score1) : (sc?.score1 || sc?.score2)) ||
                      (sc as any)?.score ||
                      ''
                  ).trim();

                  const isCricketSport = selectedMatch.sport === 'cricket';
                  const isFootballSport = selectedMatch.sport === 'football';
                  const isTennisSport = selectedMatch.sport === 'tennis';
                  const isVirtualSelectedMatch = Boolean(isVirtualMatch(selectedMatch) || sc?.isVirtual);
                  const cleanJunkScoreWord = (raw: string) =>
                    /^(live|ytb|in-play|inplay|open|active|suspended|—|-)$/i.test(raw.trim()) ? '' : raw.trim();

                  const s1 = (() => {
                    if (!isCricketSport) {
                      const sc1Str = sc?.score1 !== undefined ? cleanJunkScoreWord(String(sc.score1)) : '';
                      const raw = sc1Str || (sc?.liveScoreFeed ? cleanJunkScoreWord(activeLiveScoreStr) : '');
                      return splitScoreParts(raw);
                    }
                    const cleanedLive = cleanJunkScoreWord(activeLiveScoreStr);
                    if (isTeam2Batting) {
                      const s2Tmp = splitScoreParts(cleanedLive);
                      if (sc?.target && Number(sc.target) > 0) {
                        const targetRuns = Number(sc.target);
                        const s1Candidate = cleanJunkScoreWord(String(sc?.score1 || ''));
                        if (s1Candidate && s1Candidate !== s2Tmp.main && !s1Candidate.startsWith(s2Tmp.main)) {
                          return splitScoreParts(s1Candidate);
                        }
                        return { main: `${targetRuns - 1} runs`, ov: '' };
                      }
                      const sc1Clean = cleanJunkScoreWord(String(sc?.score1 || ''));
                      if (sc1Clean && sc1Clean !== s2Tmp.main && !sc1Clean.includes(s2Tmp.main)) {
                        return splitScoreParts(sc1Clean);
                      }
                      return { main: '', ov: '' };
                    }
                    return splitScoreParts(cleanedLive);
                  })();
                  const s2 = (() => {
                    if (!isCricketSport) {
                      const sc2Str = sc?.score2 !== undefined ? cleanJunkScoreWord(String(sc.score2)) : '';
                      return splitScoreParts(sc2Str);
                    }
                    const cleanedLive = cleanJunkScoreWord(activeLiveScoreStr);
                    if (isTeam2Batting) {
                      return splitScoreParts(cleanedLive);
                    }
                    if (sc?.target && Number(sc.target) > 0) {
                      const targetRuns = Number(sc.target);
                      const s2Candidate = cleanJunkScoreWord(String(sc?.score2 || ''));
                      if (s2Candidate && s2Candidate !== s1.main && !s2Candidate.startsWith(s1.main)) {
                        return splitScoreParts(s2Candidate);
                      }
                      return { main: `${targetRuns - 1} runs`, ov: '' };
                    }
                    const sc2Clean = cleanJunkScoreWord(String(sc?.score2 || ''));
                    if (sc2Clean && sc2Clean !== s1.main && !sc2Clean.includes(s1.main)) {
                      return splitScoreParts(sc2Clean);
                    }
                    return { main: '', ov: '' };
                  })();

                  const displayScore1Ov =
                    !isTeam2Batting && s1.ov
                      ? sc?.totalOvers && !s1.ov.includes('/')
                        ? `(${s1.ov}/${sc.totalOvers})`
                        : `(${s1.ov})`
                      : isTeam2Batting && s1.ov && s1.main !== 'YTB'
                      ? `(${s1.ov})`
                      : '';
                  const displayScore2Ov =
                    isTeam2Batting && s2.ov
                      ? sc?.totalOvers && !s2.ov.includes('/')
                        ? `(${s2.ov}/${sc.totalOvers})`
                        : `(${s2.ov})`
                      : !isTeam2Batting && s2.ov && s2.main !== 'YTB'
                      ? `(${s2.ov})`
                      : '';
                  const activeTeamLabel = isTeam2Batting ? (cleanTeam2 || teamBCode) : (cleanTeam1 || teamACode);
                  const activeScoreObj = isTeam2Batting ? s2 : s1;
                  const activeScoreOvDisplay = isTeam2Batting ? displayScore2Ov : displayScore1Ov;
                  const activeInnsLabel = isTeam2Batting ? '2nd inns' : '1st inns';
                  const rawFmt = String(sc?.matchFormat || '').trim();
                  const formatLabel =
                    rawFmt &&
                    !/^\d+$/.test(rawFmt) &&
                    !/^(match|game|live|sports|sport|fancy|fancy1|fancy2|bookmaker|match_odds|session|normal|oddeven|odd_even|meter|khado|khadda|toss|mini_bookmaker|open|active|suspended)$/i.test(
                      rawFmt
                    )
                      ? rawFmt
                      : /t10/i.test(selectedMatch.league || '')
                      ? 'T10'
                      : /twenty20|t20/i.test(selectedMatch.league || '')
                      ? 'T20'
                      : selectedMatch.sport === 'cricket'
                      ? 'CRICKET'
                      : selectedMatch.sport.toUpperCase();
                  const venueLine = [formatLabel, sc?.venue || selectedMatch.league].filter(Boolean).join(' · ');

                  const ballDecisionMeta = (token?: string, isRunning?: boolean, kind?: string) => {
                    const up = String(token || '').trim().toUpperCase();
                    const k = String(kind || '').trim().toLowerCase();
                    if (k === 'third_umpire' || /\b(THIRD\s*UMPIRE|3RD\s*UMPIRE|^3RD$|TV\s*UMPIRE|REVIEW|DRS|DECISION\s*PENDING)\b/.test(up)) {
                      return {
                        label: 'THIRD UMPIRE',
                        sub: 'Decision Pending',
                        cls: 'bg-orange-500 border-amber-100 text-slate-950 animate-pulse shadow-orange-500/50',
                      };
                    }
                    if (k === 'ball_air' || /\b(BALL\s*(?:IN\s*(?:THE\s*)?)?AIR|BALLAIR|^AIR$|SKIED|LOFTED)\b/.test(up)) {
                      return {
                        label: 'BALL IN AIR',
                        sub: 'Catch?',
                        cls: 'bg-sky-400 border-white text-slate-950 animate-pulse shadow-sky-400/60',
                      };
                    }
                    if (isRunning || k === 'running' || up === 'BALL RUNNING' || up === 'BALL CHALU') {
                      return {
                        label: 'BALL RUNNING',
                        sub: 'Live Delivery...',
                        cls: 'bg-amber-500/95 border-amber-200 text-slate-950 animate-pulse shadow-amber-500/40',
                      };
                    }
                    if (k === 'play_resume' || /\b(PLAY\s*RESUMES?|MATCH\s*RESUMES?|^RESUME$)\b/.test(up)) {
                      return {
                        label: 'PLAY RESUMES',
                        sub: 'Back Live!',
                        cls: 'bg-emerald-500 border-emerald-100 text-slate-950 animate-pulse shadow-emerald-500/50',
                      };
                    }
                    if (k === 'appeal' || /\b(APPEAL|HOWZAT)\b/.test(up)) {
                      return {
                        label: 'APPEAL!',
                        sub: 'Umpire Watching',
                        cls: 'bg-rose-500 border-rose-100 text-white animate-pulse shadow-rose-500/50',
                      };
                    }
                    if (!up) return null;
                    if (k === 'not_out' || /\bNOT\s*OUT\b/.test(up)) {
                      return { label: 'NOT OUT', sub: 'Safe!', cls: 'bg-emerald-600 border-emerald-200 text-white shadow-emerald-600/40' };
                    }
                    if (k === 'free_hit' || /\bFREE\s*HIT\b|^FH$/.test(up)) {
                      return { label: 'FREE HIT', sub: 'Next Ball!', cls: 'bg-lime-400 border-lime-100 text-slate-950 animate-pulse shadow-lime-400/50' };
                    }
                    if (k === 'break' || /\b(DRINKS|TIMEOUT|INNINGS\s*BREAK|RAIN|BAD\s*LIGHT|LUNCH|TEA|STUMPS|DELAY)\b/.test(up)) {
                      return { label: up, sub: 'Match Status', cls: 'bg-indigo-600 border-indigo-200 text-white shadow-indigo-600/40' };
                    }
                    if (k === 'over' || /\bOVER\s*COMPLETE\b|^OVER$/.test(up)) {
                      return { label: 'OVER COMPLETE', sub: 'End of Over', cls: 'bg-indigo-700 border-indigo-200 text-white' };
                    }
                    if (
                      k === 'wicket' ||
                      /\b(CAUGHT|C\s*&\s*B|LBW|RUN\s*OUT|STUMPED|BOWLED|HIT\s*WICKET|WICKET|WKT|OUT)\b/.test(up) ||
                      (up.includes('W') && !up.includes('WD') && !up.includes('WIDE'))
                    ) {
                      const sub = up.includes('CAUGHT')
                        ? 'Caught!'
                        : up.includes('LBW')
                          ? 'Leg Before'
                          : up.includes('RUN OUT')
                            ? 'Run Out!'
                            : up.includes('STUMP')
                              ? 'Stumped!'
                              : up.includes('BOWLED')
                                ? 'Clean Bowled'
                                : up.includes('HIT WICKET')
                                  ? 'Hit Wicket'
                                  : 'OUT';
                      const label = up === 'W' || up === 'WKT' ? 'WICKET!' : up;
                      return { label, sub, cls: 'bg-[#dc2626] border-rose-200 text-white shadow-red-600/50' };
                    }
                    if (k === 'noball' || up.startsWith('NB') || up.includes('NO BALL')) {
                      return {
                        label: up === 'NB' ? 'NO BALL' : up,
                        sub: 'Free Hit Next',
                        cls: 'bg-orange-500 border-orange-100 text-slate-950 shadow-orange-500/40',
                      };
                    }
                    if (k === 'wide' || up.startsWith('WD') || up.includes('WIDE')) {
                      return {
                        label: up === 'WD' ? 'WIDE BALL' : up,
                        sub: '+1 Extra',
                        cls: 'bg-amber-600 border-amber-200 text-white shadow-amber-600/40',
                      };
                    }
                    if (k === 'six' || up === '6' || up.startsWith('SIX')) {
                      return { label: 'SIX • 6', sub: 'Maximum!', cls: 'bg-[#7c3aed] border-purple-200 text-white shadow-purple-600/40' };
                    }
                    if (k === 'four' || up === '4' || up.startsWith('FOUR')) {
                      return { label: 'FOUR • 4', sub: 'Boundary!', cls: 'bg-[#00b4d8] border-cyan-100 text-slate-950 shadow-cyan-500/40' };
                    }
                    if (up === 'LB' || up === 'LEG BYE') {
                      return { label: 'LEG BYE', sub: 'Extra Run', cls: 'bg-slate-600 border-slate-300 text-white' };
                    }
                    if (up === 'B' || up === 'BYE') {
                      return { label: 'BYE', sub: 'Extra Run', cls: 'bg-slate-600 border-slate-300 text-white' };
                    }
                    if (/^[1-35]$/.test(up)) {
                      return { label: `${up} ${up === '1' ? 'RUN' : 'RUNS'}`, sub: 'Ball Over', cls: 'bg-[#0284c7] border-sky-200 text-white' };
                    }
                    if (/^[1-5]\s*RUNS?$/.test(up)) {
                      return { label: up, sub: 'Ball Over', cls: 'bg-[#0284c7] border-sky-200 text-white' };
                    }
                    if (k === 'dot' || up === '0' || up === 'DOT' || up === 'DOT • 0') {
                      return { label: 'DOT • 0', sub: 'No Run', cls: 'bg-[#334155] border-slate-400 text-white' };
                    }
                    return { label: up, sub: 'Ball Event', cls: 'bg-[#334155] border-slate-300 text-white' };
                  };

                  const isJunkStatusText = (t?: string) => {
                    const s = String(t || '').trim();
                    if (!s || /^\d+$/.test(s)) return true;
                    return (
                      /^(live\s*)?match\s*data\s*feed$/i.test(s) ||
                      /^data\s*feed$/i.test(s) ||
                      /^(live|open|active|ok|success|suspended|true|false|fancy|fancy1|fancy2|bookmaker|match_odds|session|normal|oddeven|meter|khado|khadda)$/i.test(
                        s
                      )
                    );
                  };
                  const cleanStatusText = !isJunkStatusText(sc?.statusText) ? String(sc?.statusText || '').trim() : '';

                  const displayOverGroups =
                    sc?.overGroups && sc.overGroups.length > 0
                      ? sc.overGroups
                      : sc?.lastBalls && sc.lastBalls.length > 0
                      ? [{ over: 'Recent', runs: undefined, balls: sc.lastBalls.slice(-6) }]
                      : [];

                  const overlayRemarkUp =
                    diamondMatchOverlay?.matchId === selectedMatch.id
                      ? String(diamondMatchOverlay.marketRemark || '').trim().toUpperCase()
                      : '';
                  const remarkLiveEvent =
                    /\b(BALL\s*(?:IN\s*(?:THE\s*)?)?AIR|BALLAIR|SKIED|LOFTED)\b/.test(overlayRemarkUp)
                      ? { token: 'BALL IN AIR', kind: 'ball_air' }
                      : /\b(PLAY\s*RESUMES?|MATCH\s*RESUMES?)\b/.test(overlayRemarkUp)
                        ? { token: 'PLAY RESUMES', kind: 'play_resume' }
                        : /\b(3RD\s*UMPIRE|THIRD\s*UMPIRE|TV\s*UMPIRE|DECISION\s*PENDING|REVIEW|DRS)\b/.test(overlayRemarkUp)
                          ? { token: 'THIRD UMPIRE', kind: 'third_umpire' }
                          : /\bFREE\s*HIT\b/.test(overlayRemarkUp)
                            ? { token: 'FREE HIT', kind: 'free_hit' }
                            : null;
                  const isLiveBallRunning = isCricketSport && Boolean(
                    sc?.ballRunning ||
                      (diamondMatchOverlay?.matchId === selectedMatch.id && diamondMatchOverlay.marketBallRunning)
                  );
                  const isThirdUmpireEvent = isCricketSport && (
                    sc?.ballEventKind === 'third_umpire' ||
                    remarkLiveEvent?.kind === 'third_umpire' ||
                    /\b(THIRD\s*UMPIRE|3RD\s*UMPIRE|^3RD$)\b/i.test(String(sc?.ballEventLabel || sc?.ballDecision || ''))
                  );
                  const isBallAirEvent = isCricketSport && (
                    sc?.ballEventKind === 'ball_air' || remarkLiveEvent?.kind === 'ball_air'
                  );
                  const newestOverGroupBall =
                    isCricketSport && displayOverGroups[0]?.balls && displayOverGroups[0].balls.length > 0
                      ? displayOverGroups[0].balls[displayOverGroups[0].balls.length - 1]
                      : undefined;
                  const eventToken = !isCricketSport
                    ? undefined
                    : isThirdUmpireEvent
                      ? sc?.ballEventLabel || 'THIRD UMPIRE'
                      : isBallAirEvent
                        ? 'BALL IN AIR'
                        : remarkLiveEvent?.token ||
                          sc?.ballEventLabel ||
                          sc?.ballDecision ||
                          newestOverGroupBall ||
                          (sc?.lastBalls && sc.lastBalls.length > 0 ? sc.lastBalls[sc.lastBalls.length - 1] : undefined);
                  const eventKind = isCricketSport ? (remarkLiveEvent?.kind || sc?.ballEventKind) : undefined;

                  const hasRealCricketScoreData = Boolean(
                    isCricketSport &&
                      (sc?.liveScoreFeed === true ||
                        Boolean(s1.main) ||
                        Boolean(s2.main) ||
                        displayOverGroups.length > 0 ||
                        (sc?.batsmen && sc.batsmen.length > 0) ||
                        (sc?.bowlers && sc.bowlers.length > 0) ||
                        sc?.target)
                  );
                  const hasAnyCricketScoreData = hasRealCricketScoreData;
                  const activeDerivedHint = sc?.derivedHint;
                  const activeBallBadge = !matchHasStarted
                    ? null
                    : isCricketSport && hasRealCricketScoreData
                      ? ballDecisionMeta(
                          eventToken,
                          !isThirdUmpireEvent && !isBallAirEvent && isLiveBallRunning,
                          eventKind
                        ) || (isLiveBallRunning ? {
                            label: 'BALL RUNNING',
                            sub: 'Live Delivery',
                            cls: 'bg-amber-500/90 border-amber-200 text-slate-950 font-extrabold animate-pulse shadow-sm',
                          } : {
                            label: selectedMatch.isLive ? 'IN-PLAY' : 'ACTIVE',
                            sub: 'In-Play',
                            cls: 'bg-emerald-600/90 border-emerald-400 text-white font-extrabold shadow-sm',
                          })
                      : activeDerivedHint
                        ? {
                            label: activeDerivedHint.label,
                            sub: activeDerivedHint.badge || 'IN-PLAY',
                            cls: activeDerivedHint.isBallRunning
                              ? 'bg-amber-500/95 border-amber-200 text-slate-950 font-extrabold animate-pulse shadow-sm'
                              : isFootballSport
                                ? 'bg-emerald-600/95 border-emerald-300 text-white font-extrabold shadow-sm'
                                : isTennisSport
                                  ? 'bg-sky-600/95 border-sky-300 text-white font-extrabold shadow-sm'
                                  : 'bg-[#f5cc2e]/95 border-[#ffe67c] text-[#14120a] font-extrabold shadow-sm',
                          }
                        : {
                            label: isVirtualSelectedMatch ? 'LIVE VIRTUAL' : selectedMatch.isLive ? 'IN-PLAY' : 'ACTIVE',
                            sub: '',
                            cls: 'bg-emerald-600/90 border-emerald-400 text-white font-extrabold shadow-sm',
                          };

                  const ballChipCls = (tk: string) => {
                    const up = tk.toUpperCase();
                    if (up.includes('W') && !up.includes('WD')) return 'bg-[#dc2626] border-rose-300 text-white';
                    if (up === '6') return 'bg-[#16a34a] border-emerald-300 text-white';
                    if (up === '4') return 'bg-[#0284c7] border-sky-300 text-white';
                    if (up.startsWith('NB') || up.startsWith('WD')) return 'bg-[#d97706] border-amber-200 text-white';
                    if (/^[1-35]$/.test(up)) return 'bg-[#3f5562] border-slate-400/70 text-white';
                    return 'bg-[#2c3f4a] border-slate-500/70 text-slate-100';
                  };

                  const refreshScoreNow = async () => {
                    const prefix = `dm-${selectedMatch.sport}-`;
                    const gmid = selectedMatch.id.startsWith(prefix) ? selectedMatch.id.slice(prefix.length) : '';
                    if (!gmid) return;
                    const scEtMap: Record<string, string> = {
                      cricket: '4',
                      football: '1',
                      tennis: '2',
                      horserace: '7',
                      greyhound: '4339',
                      basketball: '7522',
                      baseball: '7511',
                    };
                    const scEtId = scEtMap[selectedMatch.sport] || '';
                    const scQs = new URLSearchParams({ refresh: '1' });
                    if (scEtId) scQs.set('etId', scEtId);
                    if (selectedMatch.runners?.[0]?.name) scQs.set('t1', selectedMatch.runners[0].name);
                    if (selectedMatch.runners?.[1]?.name) scQs.set('t2', selectedMatch.runners[1].name);
                    try {
                      const r = await fetch(
                        `/api/diamond/sports/scoreboard/${encodeURIComponent(gmid)}?${scQs.toString()}`
                      );
                      if (!r.ok) return;
                      const j = await r.json();
                      if (j?.scorecard) {
                        setDiamondMatchOverlay((prev) => ({
                          matchId: selectedMatch.id,
                          scoreText: j.scorecard.summaryText || prev?.scoreText,
                          scorecard: j.scorecard,
                          runners: prev?.matchId === selectedMatch.id ? prev.runners : undefined,
                          bmRunners: prev?.matchId === selectedMatch.id ? prev.bmRunners : undefined,
                          miniBmRunners: prev?.matchId === selectedMatch.id ? prev.miniBmRunners : undefined,
                          miniBmTitle: prev?.matchId === selectedMatch.id ? prev.miniBmTitle : undefined,
                          tossRunners: prev?.matchId === selectedMatch.id ? prev.tossRunners : undefined,
                          fancyLines: prev?.matchId === selectedMatch.id ? prev.fancyLines : undefined,
                          marketBallRunning: prev?.matchId === selectedMatch.id ? prev.marketBallRunning : undefined,
                          marketStatusLabel: prev?.matchId === selectedMatch.id ? prev.marketStatusLabel : undefined,
                          marketRemark: prev?.matchId === selectedMatch.id ? prev.marketRemark : undefined,
                        }));
                      }
                    } catch {
                      // Non-fatal manual refresh failure
                    }
                  };

                  return (
                    <section ref={inlineMatchPanelRef} className="sm:rounded-lg overflow-hidden bg-white text-slate-900 shadow-xl border-y sm:border border-[#f5cc2e]/40">
                      {/* SDM Obsidian Top Match Title Bar with Back button & IST Timestamp */}
                      <div className="bg-[#0b0b0b] text-white px-2.5 py-2 flex items-center justify-between gap-2 border-b border-[#f5cc2e]/25">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => setSelectedMatchId(null)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#252110] hover:bg-[#403513] border border-[#f5cc2e]/35 text-[11px] font-extrabold text-[#f5cc2e] hover:text-white whitespace-nowrap shrink-0 transition-colors"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                          </button>
                          <span className="font-extrabold text-[12px] sm:text-[13.5px] uppercase tracking-wide truncate text-white">
                            {selectedMatch.title}
                          </span>
                        </div>
                        <div className="text-[10.5px] sm:text-[11px] font-bold text-[#e5dec2] shrink-0 tabular-nums whitespace-nowrap">
                          {istHeaderDate}
                        </div>
                      </div>

                      {/* SDM Tab Bar right below header: ODDS | MATCHED BET (n) | TV Icon */}
                      <div className="bg-[#14120a] text-white grid grid-cols-12 items-stretch divide-x divide-white/10 border-b border-[#f5cc2e]/25">
                        <button
                          type="button"
                          onClick={() => setMatchDetailTab('ODDS')}
                          className={`col-span-4 py-2.5 text-[11.5px] sm:text-[12px] font-extrabold uppercase tracking-wide border-b-[3px] transition-colors whitespace-nowrap ${
                            matchDetailTab === 'ODDS'
                              ? 'border-[#f5cc2e] text-[#f5cc2e] bg-[#252110]'
                              : 'border-transparent text-[#e5dec2]/80 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          ODDS
                        </button>
                        <button
                          type="button"
                          onClick={() => setMatchDetailTab('BETS')}
                          className={`col-span-5 py-2.5 text-[11.5px] sm:text-[12px] font-extrabold uppercase tracking-wide border-b-[3px] transition-colors whitespace-nowrap ${
                            matchDetailTab === 'BETS'
                              ? 'border-[#f5cc2e] text-[#f5cc2e] bg-[#252110]'
                              : 'border-transparent text-[#e5dec2]/80 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          MATCHED BET ({matchOpenBets.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleMatchLiveTv(false)}
                          title={matchTvOpen ? 'Hide Live TV' : 'Watch Live TV'}
                          className={`col-span-3 py-2.5 flex items-center justify-center gap-1.5 border-b-[3px] transition-colors ${
                            matchTvOpen
                              ? 'border-[#f5cc2e] bg-[#f5cc2e] text-[#14120a]'
                              : 'border-transparent text-[#e5dec2] hover:text-[#f5cc2e] hover:bg-white/5'
                          }`}
                        >
                          <Monitor className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Dark SDM Broadcast Match Scorecard Panel */}
                      <div className="bg-[#18150b] text-white">
                        {/* Status / League / Venue line */}
                        <div className="px-2.5 py-1 flex items-center justify-between gap-2 text-[10.5px] sm:text-[11px] border-b border-white/10">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                matchHasStarted ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-400'
                              }`}
                            />
                            <span className="font-extrabold uppercase tracking-wide text-emerald-300 shrink-0">
                              {matchHasStarted ? 'LIVE' : 'Scheduled'}
                            </span>
                            {sc?.target && (
                              <span className="px-1.5 py-px rounded border border-[#f5cc2e]/60 bg-[#252110] text-[#f5cc2e] text-[10px] font-extrabold shrink-0 tabular-nums">
                                Target {sc.target}
                              </span>
                            )}
                            <span className="text-slate-200 truncate">{venueLine}</span>
                          </div>
                          {selectedMatch.id.startsWith('dm-') && matchHasStarted && (
                            <button
                              type="button"
                              onClick={refreshScoreNow}
                              title="Refresh Live Scorecard"
                              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold shrink-0"
                            >
                              ↻
                            </button>
                          )}
                        </div>

                        {/* Main Score & Flag Row */}
                        {matchStartMs && diffMs > 0 && !selectedMatch.isLive ? (
                          <div className="px-3 py-2.5 flex items-center justify-between gap-3">
                            <div className="flex flex-col items-start gap-1 min-w-0 w-24">
                              {renderTeamFlagBadge(team1Display, teamACode)}
                              <span className="text-[11px] font-extrabold text-white truncate max-w-full">{teamACode}</span>
                            </div>
                            <div className="text-center flex-1 min-w-0">
                              <div className="text-[10px] font-semibold text-slate-300 leading-tight">Starts in</div>
                              <div className="text-[24px] sm:text-[28px] font-extrabold font-mono tracking-wider text-[#f5cc2e] leading-tight tabular-nums">
                                {formatCountdown(diffMs)}
                              </div>
                              <div className="text-[10.5px] font-semibold text-slate-200 leading-tight">{istShortDate}</div>
                            </div>
                            <div className="flex flex-col items-end gap-1 min-w-0 w-24">
                              {renderTeamFlagBadge(team2Display, teamBCode)}
                              <span className="text-[11px] font-extrabold text-white truncate max-w-full">{teamBCode}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
                            {/* Left Team Score */}
                            <div className="flex items-center gap-2.5 min-w-0">
                              {renderTeamFlagBadge(team1Display, teamACode)}
                              <div className="min-w-0">
                                <div
                                  className={`font-extrabold font-mono leading-none tracking-tight tabular-nums ${
                                    s1.main
                                      ? !isTeam2Batting
                                        ? 'text-[22px] sm:text-[26px] text-white'
                                        : 'text-[18px] sm:text-[22px] text-slate-100'
                                      : 'text-[14px] sm:text-[16px] text-slate-200 tracking-wide'
                                  }`}
                                >
                                  {s1.main ||
                                    (isCricketSport && isTeam2Batting && sc?.target
                                      ? `${Math.max(0, Number(sc.target) - 1)} runs`
                                      : teamACode)}
                                </div>
                                {isCricketSport && (displayScore1Ov || (!isTeam2Batting && (sc?.crr1 || sc?.crr)) || (isTeam2Batting && sc?.rrr)) && (
                                  <div className="mt-0.5 flex flex-col text-[11px] sm:text-[12px] font-bold text-slate-200 leading-tight tabular-nums">
                                    {displayScore1Ov && <span>{displayScore1Ov}</span>}
                                    {isTeam2Batting && sc?.rrr && <span className="text-slate-100">RRR {sc.rrr}</span>}
                                    {!isTeam2Batting && (sc?.crr1 || sc?.crr) && <span>CRR {sc?.crr1 || sc?.crr}</span>}
                                  </div>
                                )}
                                {!s1.main && isVirtualSelectedMatch && activeDerivedHint?.activeTeam && activeDerivedHint.activeTeam.includes(teamACode.slice(0, 2).toUpperCase()) && (
                                  <div className="mt-0.5 text-[10px] font-bold text-[#f5cc2e] uppercase leading-tight">
                                    Batting
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Center Live Status / Derived Match Info / Ball Event Callout */}
                            <div className="flex flex-col items-center justify-center px-1 min-w-[100px] sm:min-w-[155px] text-center">
                              {activeBallBadge ? (
                                <div
                                  className={`px-2.5 sm:px-3 py-0.5 rounded border text-center shadow transition-all ${activeBallBadge.cls}`}
                                >
                                  <div className="text-[11px] sm:text-[12.5px] font-extrabold tracking-wide leading-tight whitespace-nowrap">
                                    {activeBallBadge.label}
                                  </div>
                                </div>
                              ) : null}
                              {(activeDerivedHint?.detail || cleanStatusText) && (
                                <div className="mt-1 text-[10px] sm:text-[11px] font-bold text-slate-100 leading-tight max-w-[190px] line-clamp-2 tabular-nums">
                                  {hasRealCricketScoreData ? cleanStatusText : (activeDerivedHint?.detail || cleanStatusText)}
                                </div>
                              )}
                              {isCricketSport && !isTeam2Batting && sc?.rrr && (
                                <div className="mt-0.5 text-[10px] font-bold text-slate-300 tabular-nums">
                                  RRR {sc.rrr}
                                </div>
                              )}
                            </div>

                            {/* Right Team Score */}
                            <div className="flex items-center gap-2.5 min-w-0 justify-end">
                              <div className="text-right min-w-0">
                                <div
                                  className={`font-extrabold font-mono leading-none tabular-nums ${
                                    s2.main
                                      ? isTeam2Batting
                                        ? 'text-[22px] sm:text-[26px] text-white'
                                        : 'text-[18px] sm:text-[22px] text-slate-200'
                                      : 'text-[14px] sm:text-[16px] text-slate-200 tracking-wide'
                                  }`}
                                >
                                  {s2.main || (isCricketSport && hasRealCricketScoreData && s1.main ? 'YTB' : teamBCode)}
                                </div>
                                {isCricketSport && (displayScore2Ov || (isTeam2Batting && (sc?.crr2 || sc?.crr))) && (
                                  <div className="mt-0.5 flex flex-col text-[11px] sm:text-[12px] font-bold text-slate-200 leading-tight tabular-nums">
                                    {displayScore2Ov && <span>{displayScore2Ov}</span>}
                                    {isTeam2Batting && (sc?.crr2 || sc?.crr) && <span>CRR {sc?.crr2 || sc?.crr}</span>}
                                  </div>
                                )}
                                {!s2.main && isVirtualSelectedMatch && activeDerivedHint?.activeTeam && activeDerivedHint.activeTeam.includes(teamBCode.slice(0, 2).toUpperCase()) && (
                                  <div className="mt-0.5 text-[10px] font-bold text-[#f5cc2e] uppercase leading-tight">
                                    Batting
                                  </div>
                                )}
                              </div>
                              {renderTeamFlagBadge(team2Display, teamBCode)}
                            </div>
                          </div>
                        )}

                        {/* Toss Announcement Banner (Cricket only) */}
                        {isCricketSport && (sc?.toss || (selectedMatch as any).toss) && (
                          <div className="mx-3 my-1.5 px-3 py-1.5 rounded bg-[#101920] border border-white/15 flex items-center justify-between text-[11.5px] font-bold text-amber-300">
                            <span className="truncate">{sc?.toss || (selectedMatch as any).toss}</span>
                            <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
                          </div>
                        )}

                        {/* Team Short Name Row */}
                        <div className="px-3 pb-1.5 flex items-center justify-between text-[11.5px] sm:text-[12px] font-extrabold text-slate-100">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isCricketSport ? (
                              !isTeam2Batting ? (
                                <span className="text-[12px]" aria-hidden="true">🏏</span>
                              ) : (
                                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-rose-400 via-red-600 to-red-900 border border-white/40 shrink-0 inline-block shadow-sm" />
                              )
                            ) : (
                              <span className="text-[12px]" aria-hidden="true">
                                {selectedMatch.sport === 'football' ? '⚽' : selectedMatch.sport === 'tennis' ? '🎾' : selectedMatch.sport === 'basketball' ? '🏀' : '●'}
                              </span>
                            )}
                            <span className={`truncate uppercase ${!isTeam2Batting ? 'text-white' : 'text-slate-300'}`}>
                              {cleanTeam1 || teamACode}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`truncate uppercase ${isTeam2Batting ? 'text-white' : 'text-slate-300'}`}>
                              {cleanTeam2 || teamBCode}
                            </span>
                            {isCricketSport ? (
                              isTeam2Batting ? (
                                <span className="text-[12px]" aria-hidden="true">🏏</span>
                              ) : (
                                <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-rose-400 via-red-600 to-red-900 border border-white/40 shrink-0 inline-block shadow-sm" />
                              )
                            ) : (
                              <span className="text-[12px]" aria-hidden="true">
                                {selectedMatch.sport === 'football' ? '⚽' : selectedMatch.sport === 'tennis' ? '🎾' : selectedMatch.sport === 'basketball' ? '🏀' : '●'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Over-by-Over Ball History Strip (Cricket) or Clean Match Status Bar (Football/Other) */}
                        {matchHasStarted ? (
                          isCricketSport ? (
                          <div className="border-y border-white/15 bg-[#112630] px-2.5 py-1.5 flex items-center gap-2">
                            <div className="flex-1 flex items-center gap-2.5 overflow-x-auto no-scrollbar min-w-0">
                              {displayOverGroups.length > 0 ? (
                                displayOverGroups.map((grp, gIdx) => (
                                  <React.Fragment key={`${grp.over}-${gIdx}`}>
                                    {gIdx > 0 && <span className="h-5 w-px bg-white/25 shrink-0" />}
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-[11.5px] font-bold text-slate-100 whitespace-nowrap tabular-nums flex items-center gap-1">
                                        <span>
                                          {grp.over}
                                          {grp.runs !== undefined ? ` (${grp.runs})` : ''}
                                        </span>
                                        {(grp as any).completed && gIdx === 0 && (
                                          <span
                                            className="px-1 py-px rounded bg-emerald-500/25 border border-emerald-400/50 text-[8.5px] font-extrabold text-emerald-200 uppercase leading-none"
                                            title="Over Complete"
                                          >
                                            END
                                          </span>
                                        )}
                                      </span>
                                      {grp.balls.length > 0 ? (
                                        grp.balls.map((b, bIdx) => (
                                          <span
                                            key={`${grp.over}-${b}-${bIdx}`}
                                            className={`min-w-[24px] h-6 px-1 rounded-full border text-[10.5px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${ballChipCls(b)}`}
                                          >
                                            {b}
                                          </span>
                                        ))
                                      ) : gIdx === 0 ? (
                                        <span
                                          className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-extrabold text-amber-200 uppercase animate-pulse"
                                          title="Current Over In Progress"
                                        >
                                          LIVE {activeScoreObj.ov ? `(${activeScoreObj.ov})` : ''}
                                        </span>
                                      ) : null}
                                      {gIdx === 0 && isLiveBallRunning && (
                                        <span
                                          className="w-6 h-6 rounded-full bg-amber-400 border border-amber-100 text-slate-950 text-[9px] font-extrabold flex items-center justify-center shrink-0 animate-pulse"
                                          title="Ball Running"
                                        >
                                          •
                                        </span>
                                      )}
                                    </div>
                                  </React.Fragment>
                                ))
                              ) : (
                                <div className="flex items-center justify-between gap-2 w-full min-w-0">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-[11px] font-extrabold text-[#f5cc2e] uppercase whitespace-nowrap shrink-0">
                                      {activeScoreObj.ov
                                        ? `Over ${activeScoreObj.ov}`
                                        : activeDerivedHint?.activeOver || (isVirtualSelectedMatch ? 'Live Broadcast' : 'Live')}
                                    </span>
                                    {sc?.lastBalls && sc.lastBalls.length > 0 ? (
                                      <div className="flex items-center gap-1">
                                        {sc.lastBalls.slice(-6).map((b, bIdx) => (
                                          <span
                                            key={`initball-${bIdx}`}
                                            className={`min-w-[22px] h-5 px-1 rounded-full border text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${ballChipCls(b)}`}
                                          >
                                            {b}
                                          </span>
                                        ))}
                                        {sc?.ballRunning && (
                                          <span className="w-5 h-5 rounded-full bg-amber-400 border border-amber-200 text-slate-950 text-[8px] font-extrabold flex items-center justify-center shrink-0 animate-pulse">
                                            •
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-[10.5px] font-semibold text-slate-200 truncate">
                                        {activeDerivedHint?.sessionLine ||
                                          (isVirtualSelectedMatch
                                            ? matchTvOpen
                                              ? 'Live scoreboard is displayed on the video stream below.'
                                              : 'Tap Live TV for the real-time virtual scoreboard stream.'
                                            : cleanStatusText || 'Live session & match markets are active.')}
                                      </span>
                                    )}
                                  </div>
                                  {isVirtualSelectedMatch && !matchTvOpen && (
                                    <button
                                      type="button"
                                      onClick={() => void toggleMatchLiveTv(false)}
                                      className="px-2 py-0.5 rounded bg-[#f5cc2e] hover:bg-[#ffe055] text-[#14120a] text-[10px] font-extrabold uppercase whitespace-nowrap shrink-0"
                                    >
                                      Watch Live TV
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                scorecardUserToggledRef.current = true;
                                setScorecardExpanded((p) => !p);
                              }}
                              className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-slate-200 shrink-0"
                              aria-label={scorecardExpanded ? 'Collapse scorecard' : 'Expand scorecard'}
                            >
                              {scorecardExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                          ) : (
                            <div className="border-y border-white/15 bg-[#112630] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-200">
                              <span className="truncate">
                                {activeDerivedHint?.detail
                                  ? `${activeDerivedHint.label} · ${activeDerivedHint.detail}`
                                  : cleanStatusText || 'Match In-Play · Live Markets Open'}
                              </span>
                              <span className="text-[10px] font-extrabold uppercase text-emerald-300 shrink-0">
                                {activeDerivedHint?.period || selectedMatch.league}
                              </span>
                            </div>
                          )
                        ) : (
                          <div className="bg-black/40 border-y border-white/10 px-3 py-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-200">
                            <span className="flex-1 text-center">Match not started</span>
                            {isCricketSport && (sc?.playingXI && sc.playingXI.length > 0) && (
                              <button
                                type="button"
                                onClick={() => {
                                  scorecardUserToggledRef.current = true;
                                  setScorecardMiniTab('info');
                                  setScorecardExpanded((p) => !p);
                                }}
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-[#f5cc2e] font-extrabold shrink-0"
                              >
                                {scorecardExpanded ? 'Hide Squad' : `Squad (${sc.playingXI.length})`}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Collapsible Batters & Bowler Table + EX/FOW/P'SHIP (Cricket only) */}
                        {isCricketSport && (matchHasStarted || (sc?.playingXI && sc.playingXI.length > 0)) && scorecardExpanded && (
                          <>
                            {Boolean(
                              (sc?.batsmen && sc.batsmen.length > 0) ||
                                (sc?.bowlers && sc.bowlers.length > 0) ||
                                sc?.extras ||
                                sc?.lastWicket ||
                                sc?.partnership
                            ) && (
                              <>
                                <div className="bg-[#0d1d24] text-[11.5px] sm:text-[12px]">
                                  <div className="grid grid-cols-12 items-center px-2.5 py-1.5 text-slate-300 font-bold border-b border-white/10">
                                    <div className="col-span-4 flex items-center gap-1 min-w-0">
                                      <span className="text-[11px]" aria-hidden="true">🏏</span>
                                      <span>Batters</span>
                                    </div>
                                    <div className="col-span-1 text-center">R</div>
                                    <div className="col-span-1 text-center">B</div>
                                    <div className="col-span-1 text-center">4</div>
                                    <div className="col-span-1 text-center">6</div>
                                    <div className="col-span-4 flex items-center justify-end gap-1.5 min-w-0">
                                      <span className="w-3 h-3 rounded-full bg-red-600 border border-white/40 inline-block shrink-0" />
                                      <span>Bowler</span>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-12 items-center divide-x divide-white/10">
                                    <div className="col-span-8 divide-y divide-white/10">
                                      {sc?.batsmen && sc.batsmen.length > 0 ? (
                                        (() => {
                                          const creaseBats = sc.batsmen.slice(0, 2);
                                          const anyExplicitStriker = creaseBats.some((b) => Boolean(b.isStriker));
                                          return creaseBats.map((bat, idx) => {
                                            const isOnStrike = anyExplicitStriker ? Boolean(bat.isStriker) : idx === 0;
                                            return (
                                              <div
                                                key={`${bat.name}-${idx}`}
                                                className="grid grid-cols-8 items-center px-2.5 py-1.5 font-bold tabular-nums"
                                              >
                                                <div className="col-span-4 flex items-center gap-1 min-w-0">
                                                  <span className="truncate text-white">{bat.name}</span>
                                                  {isOnStrike && (
                                                    <span className="text-[#f5cc2e] font-extrabold shrink-0">*</span>
                                                  )}
                                                </div>
                                                <div className="col-span-1 text-center text-white">{bat.runs}</div>
                                                <div className="col-span-1 text-center text-slate-200">{bat.balls}</div>
                                                <div className="col-span-1 text-center text-slate-200">{bat.fours}</div>
                                                <div className="col-span-1 text-center text-slate-200">{bat.sixes}</div>
                                              </div>
                                            );
                                          });
                                        })()
                                      ) : (
                                        <div className="px-2.5 py-2.5 text-[11px] text-slate-400 font-semibold">—</div>
                                      )}
                                    </div>

                                    <div className="col-span-4 px-2.5 py-1.5 flex flex-col justify-center text-right tabular-nums self-stretch">
                                      {sc?.bowlers && sc.bowlers.length > 0 ? (
                                        <>
                                          <div className="font-bold text-white truncate">
                                            {sc.bowlers[0].name}
                                          </div>
                                          <div className="mt-1 font-bold text-slate-200 text-[11.5px]">
                                            {`${sc.bowlers[0].overs}-${sc.bowlers[0].maidens ?? '0'}-${sc.bowlers[0].runs}-${sc.bowlers[0].wickets}`}
                                          </div>
                                          {sc.bowlers[0].econ && sc.bowlers[0].econ !== '0.00' && (
                                            <div className="text-[10px] font-semibold text-slate-400">
                                              EC {sc.bowlers[0].econ}
                                            </div>
                                          )}
                                        </>
                                      ) : (
                                        <div className="text-[11px] text-slate-400 font-semibold">—</div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 bg-[#14120a] px-2.5 py-2 text-[11px] sm:text-[11.5px] font-bold text-slate-100 tabular-nums">
                                  <span className="whitespace-nowrap">
                                    <span className="text-slate-400 font-semibold mr-1">EX</span>
                                    {sc?.extras || '—'}
                                  </span>
                                  <span className="whitespace-nowrap">
                                    <span className="text-slate-400 font-semibold mr-1">FOW</span>
                                    {sc?.lastWicket || '—'}
                                  </span>
                                  <span className="whitespace-nowrap">
                                    <span className="text-slate-400 font-semibold mr-1">P&apos;SHIP</span>
                                    {sc?.partnership || '—'}
                                  </span>
                                </div>
                              </>
                            )}

                            {/* 6-Icon Compact Toolbar (matching screenshot) */}
                            <div className="grid grid-cols-6 divide-x divide-white/10 border-t border-white/10 bg-[#18150b]">
                              {(
                                [
                                  { id: 'summary', icon: Trophy, label: 'Summary' },
                                  { id: 'ball', icon: MessageCircle, label: 'Ball Feed' },
                                  { id: 'card', icon: FileText, label: 'Scorecard' },
                                  { id: 'rates', icon: BarChart3, label: 'Rates' },
                                  { id: 'players', icon: Users, label: 'Players' },
                                  { id: 'info', icon: Radio, label: 'Live Info' },
                                ] as const
                              ).map(({ id, icon: Icon, label }) => {
                                const active = scorecardMiniTab === id;
                                return (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => setScorecardMiniTab(id)}
                                    title={label}
                                    className={`py-2 flex items-center justify-center transition-colors ${
                                      active
                                        ? 'text-[#f5cc2e] border-b-2 border-[#f5cc2e] bg-[#252110]'
                                        : 'text-slate-300 hover:text-white border-b-2 border-transparent'
                                    }`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </button>
                                );
                              })}
                            </div>

                            {/* Working Full Views for All 6 Toolbar Icons */}
                            {scorecardMiniTab === 'ball' && (() => {
                              const feedItems =
                                sc?.commentary && sc.commentary.length > 0 ? sc.commentary : liveBallLog;
                              const activeOverGrp = displayOverGroups[0];
                              return (
                                <div className="bg-[#14120a] border-t border-white/10 max-h-[250px] overflow-y-auto text-[11px]">
                                  {/* Over Summary Header Bar */}
                                  <div className="sticky top-0 z-10 bg-[#252110] border-b border-[#f5cc2e]/20 px-2.5 py-1.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 font-extrabold tabular-nums">
                                        <span className="text-[#f5cc2e] uppercase">
                                          {activeOverGrp?.over || (activeScoreObj.ov ? `OVER ${Math.max(1, parseInt(activeScoreObj.ov, 10) || 1)}` : 'LIVE')}
                                        </span>
                                        <span className="text-white">
                                          {activeTeamLabel} {activeScoreObj.main || '0/0'}
                                        </span>
                                        {sc?.crr && <span className="text-slate-300 font-semibold">· CRR {sc.crr}</span>}
                                      </div>
                                      <div className="text-[10px] text-slate-300 truncate mt-0.5">
                                        {sc?.batsmen && sc.batsmen.length > 0
                                          ? sc.batsmen
                                              .slice(0, 2)
                                              .map((b, i) => `${b.name.toUpperCase()} ${b.runs} (${b.balls})${b.isStriker || i === 0 ? '*' : ''}`)
                                              .join(', ')
                                          : cleanStatusText || sc?.toss || (activeScoreObj.main ? 'Crease detail not provided in live feed' : 'Match scorecard syncing')}
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      {activeOverGrp && (
                                        <div className="flex items-center justify-end gap-1 font-extrabold text-[10px]">
                                          {activeOverGrp.balls.slice(-6).map((b, idx) => (
                                            <span
                                              key={`hd-${idx}`}
                                              className={
                                                b.toUpperCase().includes('W') && !b.toUpperCase().includes('WD')
                                                  ? 'text-rose-400'
                                                  : b === '4'
                                                  ? 'text-cyan-300'
                                                  : b === '6'
                                                  ? 'text-emerald-400'
                                                  : 'text-slate-200'
                                              }
                                            >
                                              {b}
                                            </span>
                                          ))}
                                          {activeOverGrp.runs !== undefined && (
                                            <span className="text-slate-300 ml-0.5">({activeOverGrp.runs})</span>
                                          )}
                                        </div>
                                      )}
                                      {sc?.bowlers?.[0] && (
                                        <div className="text-[9.5px] text-slate-300 font-bold tabular-nums">
                                          {sc.bowlers[0].name} {`${sc.bowlers[0].overs}-${sc.bowlers[0].maidens ?? '0'}-${sc.bowlers[0].runs}-${sc.bowlers[0].wickets}`}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {sc?.ballRunning && (
                                    <div className="px-2.5 py-1.5 bg-amber-500/20 border-b border-amber-400/30 font-extrabold text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                                      BALL RUNNING — WAITING FOR DECISION
                                    </div>
                                  )}

                                  {feedItems.length > 0 ? (
                                    <div className="divide-y divide-white/10">
                                      {feedItems.map((ev, idx) => (
                                        <div
                                          key={`cm-${idx}`}
                                          className={`px-2.5 py-2 flex items-start gap-2.5 ${
                                            ev.isWicket
                                              ? 'bg-[#4b1122] text-rose-100'
                                              : ev.isDivider
                                              ? 'bg-[#252110] text-[#f5cc2e] font-extrabold uppercase tracking-wide'
                                              : ev.isBoundary
                                              ? 'bg-[#403513] text-[#f5cc2e]'
                                              : 'bg-[#14120a] text-slate-100'
                                          }`}
                                        >
                                          {(ev.score || ev.over) && (
                                            <div className="w-[68px] shrink-0 text-[10px] font-bold text-slate-300 tabular-nums leading-tight">
                                              {ev.score && <div>{ev.score}</div>}
                                              {ev.over && <div className="text-slate-400">({ev.over})</div>}
                                            </div>
                                          )}
                                          <div className="flex-1 min-w-0 font-bold leading-snug uppercase text-[10.5px]">
                                            {ev.text}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="px-3 py-4 text-center text-[11px] text-slate-400 font-semibold">
                                      Live ball-by-ball log will appear here automatically as each ball is bowled.
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {scorecardMiniTab === 'card' && (() => {
                              const computedLegalBalls =
                                sc?.legalBalls ||
                                (() => {
                                  const ovStr = activeScoreObj.ov || s1.ov || '';
                                  const mOv = ovStr.match(/(\d+)(?:\.(\d+))?/);
                                  if (!mOv) return '';
                                  return String(Number(mOv[1]) * 6 + Number(mOv[2] || 0));
                                })();
                              return (
                                <div className="bg-[#14120a] border-t border-white/10 max-h-[300px] overflow-y-auto text-[11px]">
                                  {/* Innings Pill Header */}
                                  <div className="px-2.5 pt-2 pb-1.5 flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`px-2.5 py-1 rounded font-extrabold text-[10.5px] tabular-nums border ${
                                        !isTeam2Batting
                                          ? 'bg-[#252110] border-[#f5cc2e]/60 text-[#f5cc2e]'
                                          : 'bg-[#18150b] border-white/15 text-slate-200'
                                      }`}
                                    >
                                      {sc?.team1 || teamACode} · 1st inns {s1.main || '0/0'}
                                    </span>
                                    {s2.main && (
                                      <span
                                        className={`px-2.5 py-1 rounded font-extrabold text-[10.5px] tabular-nums border ${
                                          isTeam2Batting
                                            ? 'bg-[#252110] border-[#f5cc2e]/60 text-[#f5cc2e]'
                                            : 'bg-[#18150b] border-white/15 text-slate-200'
                                        }`}
                                      >
                                        {sc?.team2 || teamBCode} · 2nd inns {s2.main}
                                      </span>
                                    )}
                                  </div>
                                  {/* Summary Bar */}
                                  <div className="mx-2.5 mb-2 px-2.5 py-1.5 rounded bg-[#18150b] border border-white/10 flex items-center justify-between gap-2 flex-wrap text-[10.5px] tabular-nums">
                                    <div className="font-extrabold text-white">
                                      {activeTeamLabel} {activeScoreObj.main || '0/0'}
                                      {activeScoreObj.ov ? ` (${activeScoreObj.ov})` : ''}
                                      {cleanStatusText && (
                                        <span className="ml-1.5 font-semibold text-slate-300">{cleanStatusText}</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2.5 text-slate-300 font-bold text-[10px]">
                                      {sc?.crr && <span>RR <span className="text-white">{sc.crr}</span></span>}
                                      {sc?.extras && <span>Extras <span className="text-white">{sc.extras}</span></span>}
                                      {computedLegalBalls && (
                                        <span>Legal balls <span className="text-white">{computedLegalBalls}</span></span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Batting Table */}
                                  <div className="px-2.5 pb-2">
                                    <div className="grid grid-cols-12 text-[9.5px] text-slate-400 font-bold uppercase border-b border-white/10 pb-1 px-1">
                                      <span className="col-span-4">Batter</span>
                                      <span className="col-span-3">Dismissal / status</span>
                                      <span className="col-span-1 text-center">R</span>
                                      <span className="col-span-1 text-center">B</span>
                                      <span className="col-span-1 text-center">4s</span>
                                      <span className="col-span-1 text-center">6s</span>
                                      <span className="col-span-1 text-right">SR</span>
                                    </div>
                                    {sc?.batsmen && sc.batsmen.length > 0 ? (
                                      <div className="divide-y divide-white/10">
                                        {sc.batsmen.map((b, i) => (
                                          <div
                                            key={`scb-${i}`}
                                            className="grid grid-cols-12 items-center py-1.5 px-1 text-[10.5px] font-semibold tabular-nums"
                                          >
                                            <div className="col-span-4 flex items-center gap-1 min-w-0 pr-1">
                                              <span className="truncate font-bold text-white">
                                                {b.name}
                                                {b.isStriker ? <span className="text-[#f5cc2e]"> *</span> : ''}
                                              </span>
                                              {b.isCaptain && (
                                                <span className="px-1 rounded bg-amber-500/25 border border-amber-400/50 text-amber-300 text-[8.5px] font-extrabold shrink-0">
                                                  C
                                                </span>
                                              )}
                                              {b.isWk && (
                                                <span className="px-1 rounded bg-indigo-500/25 border border-indigo-400/50 text-indigo-200 text-[8.5px] font-extrabold shrink-0">
                                                  WK
                                                </span>
                                              )}
                                            </div>
                                            <div className="col-span-3 text-[9.5px] text-slate-300 truncate pr-1">
                                              {b.dismissal || (b.isStriker ? 'batting' : 'not out')}
                                            </div>
                                            <span className="col-span-1 text-center font-extrabold text-white">{b.runs}</span>
                                            <span className="col-span-1 text-center text-slate-300">{b.balls}</span>
                                            <span className="col-span-1 text-center text-slate-300">{b.fours}</span>
                                            <span className="col-span-1 text-center text-slate-300">{b.sixes}</span>
                                            <span className="col-span-1 text-right text-slate-300">{b.sr}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="py-3 text-center text-[10.5px] text-slate-400 font-semibold">
                                        Full batting scorecard updating from live feed...
                                      </div>
                                    )}
                                  </div>

                                  {/* Bowling Table */}
                                  {sc?.bowlers && sc.bowlers.length > 0 && (
                                    <div className="px-2.5 pb-2.5 pt-1.5 border-t border-white/10">
                                      <div className="grid grid-cols-12 text-[9.5px] text-slate-400 font-bold uppercase border-b border-white/10 pb-1 px-1">
                                        <span className="col-span-5">Bowler</span>
                                        <span className="col-span-1 text-center">O</span>
                                        <span className="col-span-1 text-center">M</span>
                                        <span className="col-span-1 text-center">R</span>
                                        <span className="col-span-1 text-center">W</span>
                                        <span className="col-span-3 text-right">Eco</span>
                                      </div>
                                      <div className="divide-y divide-white/10">
                                        {sc.bowlers.map((bw, i) => (
                                          <div key={`scbw-${i}`} className="grid grid-cols-12 items-center py-1.5 px-1 font-semibold tabular-nums text-[10.5px]">
                                            <span className="col-span-5 truncate font-bold text-white">{bw.name}</span>
                                            <span className="col-span-1 text-center text-slate-200">{bw.overs}</span>
                                            <span className="col-span-1 text-center text-slate-300">{bw.maidens ?? '0'}</span>
                                            <span className="col-span-1 text-center text-slate-300">{bw.runs}</span>
                                            <span className="col-span-1 text-center font-extrabold text-rose-300">{bw.wickets}</span>
                                            <span className="col-span-3 text-right text-slate-300">{bw.econ}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {scorecardMiniTab === 'rates' && (() => {
                              const ptsRaw =
                                sc?.wormPoints && sc.wormPoints.length >= 2
                                  ? sc.wormPoints
                                  : liveRunHistory;
                              const chartPts =
                                ptsRaw.length > 0 && ptsRaw[0].over > 0
                                  ? [{ over: 0, runs: 0, wicket: false }, ...ptsRaw]
                                  : ptsRaw;
                              const maxOv = Math.max(
                                Number(sc?.totalOvers) || 0,
                                chartPts.reduce((m, p) => Math.max(m, p.over), 0),
                                6
                              );
                              const maxRuns = Math.max(
                                Number(sc?.target) || 0,
                                chartPts.reduce((m, p) => Math.max(m, p.runs), 0),
                                20
                              );
                              const niceMaxRuns = Math.ceil(maxRuns / 20) * 20;
                              const W = 320;
                              const H = 148;
                              const pL = 32;
                              const pR = 12;
                              const pT = 14;
                              const pB = 24;
                              const innerW = W - pL - pR;
                              const innerH = H - pT - pB;
                              const xOf = (ov: number) => pL + (Math.min(maxOv, Math.max(0, ov)) / maxOv) * innerW;
                              const yOf = (r: number) => pT + innerH - (Math.min(niceMaxRuns, Math.max(0, r)) / niceMaxRuns) * innerH;
                              const lineD = chartPts
                                .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(pt.over).toFixed(1)} ${yOf(pt.runs).toFixed(1)}`)
                                .join(' ');
                              const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMaxRuns * f));
                              const xStep = maxOv <= 10 ? 2 : maxOv <= 25 ? 5 : 10;
                              const xTicks: number[] = [];
                              for (let t = 0; t <= Math.ceil(maxOv); t += xStep) xTicks.push(t);
                              if (xTicks[xTicks.length - 1] < Math.ceil(maxOv)) xTicks.push(Math.ceil(maxOv));

                              return (
                                <div className="bg-[#14120a] border-t border-white/10 px-3 py-2.5 space-y-2 text-[11px] tabular-nums">
                                  {/* Legend */}
                                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                                    <div className="flex items-center gap-3">
                                      <span className="flex items-center gap-1.5 text-slate-200">
                                        <span className="w-3 h-0.5 bg-[#60a5fa] inline-block rounded" />
                                        {activeTeamLabel} · {activeInnsLabel} {activeScoreObj.main || '0/0'}
                                      </span>
                                      <span className="flex items-center gap-1 text-slate-300">
                                        <span className="w-2.5 h-2.5 rounded-full border-2 border-white bg-[#14120a] inline-block" />
                                        Wickets
                                      </span>
                                    </div>
                                    <span className="text-slate-400 text-[9.5px]">Runs / Overs</span>
                                  </div>

                                  {/* SVG Worm Run Graph */}
                                  <div className="rounded bg-[#09151c] border border-white/10 p-1.5">
                                    {chartPts.length >= 2 ? (
                                      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[148px] block">
                                        {yTicks.map((tv) => (
                                          <g key={`yg-${tv}`}>
                                            <line
                                              x1={pL}
                                              y1={yOf(tv)}
                                              x2={W - pR}
                                              y2={yOf(tv)}
                                              stroke="rgba(255,255,255,0.08)"
                                              strokeWidth="1"
                                            />
                                            <text
                                              x={pL - 5}
                                              y={yOf(tv) + 3}
                                              textAnchor="end"
                                              fill="#94a3b8"
                                              fontSize="8.5"
                                              fontWeight="600"
                                            >
                                              {tv}
                                            </text>
                                          </g>
                                        ))}
                                        {xTicks.map((ovT) => (
                                          <g key={`xg-${ovT}`}>
                                            <line
                                              x1={xOf(ovT)}
                                              y1={pT}
                                              x2={xOf(ovT)}
                                              y2={H - pB}
                                              stroke="rgba(255,255,255,0.05)"
                                              strokeWidth="1"
                                            />
                                            <text
                                              x={xOf(ovT)}
                                              y={H - 8}
                                              textAnchor="middle"
                                              fill="#94a3b8"
                                              fontSize="8.5"
                                              fontWeight="600"
                                            >
                                              {ovT}
                                            </text>
                                          </g>
                                        ))}
                                        <path
                                          d={lineD}
                                          fill="none"
                                          stroke="#60a5fa"
                                          strokeWidth="2.2"
                                          strokeLinejoin="round"
                                          strokeLinecap="round"
                                        />
                                        {chartPts.map((pt, idx) =>
                                          pt.wicket ? (
                                            <circle
                                              key={`wk-${idx}`}
                                              cx={xOf(pt.over)}
                                              cy={yOf(pt.runs)}
                                              r="3.8"
                                              fill="#09151c"
                                              stroke="#ffffff"
                                              strokeWidth="2"
                                            />
                                          ) : null
                                        )}
                                      </svg>
                                    ) : (
                                      <div className="h-[110px] flex items-center justify-center text-[10.5px] text-slate-400 font-semibold text-center px-4">
                                        Run graph curve will draw automatically as live overs progress.
                                      </div>
                                    )}
                                  </div>

                                  {/* Compact CRR / RRR / Target Pills */}
                                  <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-[#18150b] border border-white/10 rounded py-1.5 px-2">
                                      <div className="text-[9px] text-slate-400 uppercase font-bold">CRR</div>
                                      <div className="text-[13px] font-extrabold text-[#f5cc2e]">{sc?.crr || '0.00'}</div>
                                    </div>
                                    <div className="bg-[#18150b] border border-white/10 rounded py-1.5 px-2">
                                      <div className="text-[9px] text-slate-400 uppercase font-bold">RRR</div>
                                      <div className="text-[13px] font-extrabold text-amber-300">{sc?.rrr || '0.00'}</div>
                                    </div>
                                    <div className="bg-[#18150b] border border-white/10 rounded py-1.5 px-2">
                                      <div className="text-[9px] text-slate-400 uppercase font-bold">Target</div>
                                      <div className="text-[13px] font-extrabold text-emerald-300">{sc?.target || '—'}</div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {scorecardMiniTab === 'players' && (() => {
                              const stands = sc?.partnerships || [];
                              const maxStandRuns = Math.max(
                                1,
                                ...stands.map((st) => Number(st.runs) || 0)
                              );
                              return (
                                <div className="bg-[#14120a] border-t border-white/10 max-h-[290px] overflow-y-auto px-2.5 py-2 space-y-2 text-[10.5px]">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="px-2.5 py-1 rounded bg-[#252110] border border-[#f5cc2e]/60 text-[#f5cc2e] font-extrabold text-[10px] tabular-nums">
                                      {activeTeamLabel} · {activeInnsLabel} {activeScoreObj.main || '0/0'}
                                    </span>
                                    <span className="text-[10px] text-slate-300 font-bold tabular-nums">
                                      {activeScoreObj.ov ? `${activeScoreObj.ov} overs · ` : ''}{stands.length > 0 ? `${stands.length} stands` : 'Current stand'}
                                    </span>
                                  </div>

                                  {stands.length > 0 ? (
                                    <div className="space-y-1.5">
                                      {stands.map((st, idx) => {
                                        const stR = Number(st.runs) || 0;
                                        const pct = Math.min(100, Math.max(8, (stR / maxStandRuns) * 100));
                                        return (
                                          <div
                                            key={`ps-${idx}`}
                                            className="rounded bg-[#18150b] border border-white/10 px-2.5 py-2 grid grid-cols-12 items-center gap-2 tabular-nums"
                                          >
                                            {/* Batter 1 */}
                                            <div className="col-span-4 min-w-0">
                                              <div className="font-bold text-white truncate">{st.bat1Name}</div>
                                              <div className="text-[9.5px] text-slate-300">
                                                {st.bat1Runs} ({st.bat1Balls})
                                                {(st.bat1Fours !== undefined || st.bat1Sixes !== undefined) &&
                                                  ` · 4:${st.bat1Fours ?? '0'} 6:${st.bat1Sixes ?? '0'}`}
                                              </div>
                                            </div>
                                            {/* Center Bar */}
                                            <div className="col-span-4 text-center">
                                              <div className="font-extrabold text-[#f5cc2e] text-[11px]">
                                                {st.runs} ({st.balls})
                                              </div>
                                              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden my-1">
                                                <div
                                                  className="h-full bg-gradient-to-r from-[#f5cc2e] to-[#eab308] rounded-full"
                                                  style={{ width: `${pct}%` }}
                                                />
                                              </div>
                                              <div className="text-[9px] text-slate-400 font-semibold truncate">
                                                {st.label}{st.extras !== undefined ? ` · Ex ${st.extras}` : ''}
                                              </div>
                                            </div>
                                            {/* Batter 2 */}
                                            <div className="col-span-4 min-w-0 text-right">
                                              <div className="font-bold text-white truncate">{st.bat2Name}</div>
                                              <div className="text-[9.5px] text-slate-300">
                                                {st.bat2Runs} ({st.bat2Balls})
                                                {(st.bat2Fours !== undefined || st.bat2Sixes !== undefined) &&
                                                  ` · 4:${st.bat2Fours ?? '0'} 6:${st.bat2Sixes ?? '0'}`}
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : sc?.batsmen && sc.batsmen.length > 0 ? (
                                    <div className="rounded bg-[#18150b] border border-white/10 px-2.5 py-2 grid grid-cols-12 items-center gap-2 tabular-nums">
                                      <div className="col-span-4 min-w-0">
                                        <div className="font-bold text-white truncate">{sc.batsmen[0].name}</div>
                                        <div className="text-[9.5px] text-slate-300">
                                          {sc.batsmen[0].runs} ({sc.batsmen[0].balls}) · 4:{sc.batsmen[0].fours} 6:{sc.batsmen[0].sixes}
                                        </div>
                                      </div>
                                      <div className="col-span-4 text-center">
                                        <div className="font-extrabold text-[#f5cc2e] text-[11px]">
                                          {sc.partnership || '—'}
                                        </div>
                                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden my-1">
                                          <div className="h-full bg-[#f5cc2e] rounded-full w-2/3" />
                                        </div>
                                        <div className="text-[9px] text-slate-400 font-semibold">
                                          Current stand{sc.extras ? ` · Ex ${sc.extras}` : ''}
                                        </div>
                                      </div>
                                      <div className="col-span-4 min-w-0 text-right">
                                        <div className="font-bold text-white truncate">{sc.batsmen[1]?.name || '—'}</div>
                                        {sc.batsmen[1] && (
                                          <div className="text-[9.5px] text-slate-300">
                                            {sc.batsmen[1].runs} ({sc.batsmen[1].balls}) · 4:{sc.batsmen[1].fours} 6:{sc.batsmen[1].sixes}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="py-4 text-center text-[10.5px] text-slate-400 font-semibold">
                                      {sc?.partnership
                                        ? `Current partnership: ${sc.partnership}`
                                        : 'Partnership breakdown not provided in current feed.'}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {scorecardMiniTab === 'info' && (() => {
                              const xi = sc?.playingXI || [];
                              const hasXi = xi.length > 0;
                              const fallbackPlayers = !hasXi
                                ? [
                                    ...(sc?.batsmen || []).map((b) => ({
                                      name: b.name,
                                      battingStyle: 'RHB',
                                      bowlingStyle: '—',
                                      isCaptain: b.isCaptain,
                                      isWk: b.isWk,
                                      team: teamACode,
                                    })),
                                    ...(sc?.bowlers || [])
                                      .filter((bw) => !(sc?.batsmen || []).some((b) => b.name === bw.name))
                                      .map((bw) => ({
                                        name: bw.name,
                                        battingStyle: 'RHB',
                                        bowlingStyle: 'RM',
                                        isCaptain: false,
                                        isWk: false,
                                        team: teamBCode,
                                      })),
                                  ]
                                : xi;

                              const team1Players = fallbackPlayers.filter((p, i) => !p.team || p.team === teamACode || p.team === cleanTeam1 || i < Math.ceil(fallbackPlayers.length / 2));
                              const team2Players = fallbackPlayers.filter((p, i) => p.team === teamBCode || p.team === cleanTeam2 || i >= Math.ceil(fallbackPlayers.length / 2));

                              const renderTeamXiSection = (title: string, badgeEl: React.ReactNode, list: typeof fallbackPlayers) => (
                                <div className="space-y-1 mb-2">
                                  <div className="px-2.5 py-1.5 border-b border-white/10 flex items-center gap-2 bg-[#0f2530]">
                                    <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-white/10 border border-white/20">
                                      {badgeEl}
                                    </div>
                                    <div className="font-extrabold text-white text-[11px] uppercase tracking-wide">
                                      {title} · Playing XI
                                    </div>
                                  </div>
                                  {list.length > 0 ? (
                                    <div className="px-2.5 py-1">
                                      <div className="grid grid-cols-12 text-[9.5px] text-slate-400 font-bold uppercase border-b border-white/10 py-1">
                                        <span className="col-span-1">#</span>
                                        <span className="col-span-7">Player</span>
                                        <span className="col-span-2 text-center">Batting</span>
                                        <span className="col-span-2 text-right">Bowling</span>
                                      </div>
                                      <div className="divide-y divide-white/10">
                                        {list.map((pl, idx) => (
                                          <div key={`xi-${title}-${idx}`} className="grid grid-cols-12 items-center py-1.5 font-semibold">
                                            <span className="col-span-1 text-slate-400 tabular-nums">{idx + 1}</span>
                                            <div className="col-span-7 flex items-center gap-2 min-w-0 pr-1">
                                              <div className="w-5 h-5 rounded-full bg-slate-700/80 border border-white/20 overflow-hidden shrink-0 flex items-center justify-center text-[9px] font-extrabold text-slate-200">
                                                {pl.name.charAt(0).toUpperCase()}
                                              </div>
                                              <span className="truncate font-bold text-white">{pl.name}</span>
                                              {pl.isCaptain && (
                                                <span className="px-1 rounded bg-amber-500/25 border border-amber-400/50 text-amber-300 text-[8.5px] font-extrabold shrink-0">
                                                  C
                                                </span>
                                              )}
                                              {pl.isWk && (
                                                <span className="px-1 rounded bg-indigo-500/25 border border-indigo-400/50 text-indigo-200 text-[8.5px] font-extrabold shrink-0">
                                                  WK
                                                </span>
                                              )}
                                            </div>
                                            <span className="col-span-2 text-center text-[10px] text-slate-200">
                                              {pl.battingStyle || 'RHB'}
                                            </span>
                                            <span className="col-span-2 text-right text-[10px] text-slate-300">
                                              {pl.bowlingStyle || 'RM'}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="px-3 py-2 text-center text-[10.5px] text-slate-400 font-semibold">
                                      Squad not announced yet.
                                    </div>
                                  )}
                                </div>
                              );

                              return (
                                <div className="bg-[#14120a] border-t border-white/10 max-h-[340px] overflow-y-auto text-[10.5px]">
                                  {renderTeamXiSection(teamACode, renderTeamFlagBadge(team1Display, teamACode), team1Players)}
                                  {renderTeamXiSection(teamBCode, renderTeamFlagBadge(team2Display, teamBCode), team2Players)}

                                  {/* Match Details Footer */}
                                  <div className="px-2.5 py-2 border-t border-white/10 bg-[#18150b] space-y-1 text-[10px]">
                                    <div className="flex justify-between gap-2">
                                      <span className="text-slate-400 font-bold">Venue</span>
                                      <span className="text-right font-semibold text-slate-200 truncate">
                                        {sc?.venue || selectedMatch.league}
                                      </span>
                                    </div>
                                    {sc?.toss && (
                                      <div className="flex justify-between gap-2">
                                        <span className="text-slate-400 font-bold">Toss</span>
                                        <span className="text-right font-semibold text-slate-200 truncate">{sc.toss}</span>
                                      </div>
                                    )}
                                    <div className="flex justify-between gap-2">
                                      <span className="text-slate-400 font-bold">IST Time</span>
                                      <span className="text-right font-mono tabular-nums text-slate-200">{istHeaderDate}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </>
                        )}
                      </div>

                      {/* Expandable Live TV Player (SDM obsidian header + spinner/stall guard + Alt Player fallback) */}
                      {matchTvOpen && (
                        <div className="bg-[#0b0b0b] border-b border-[#f5cc2e]/25 overflow-hidden">
                          <div className="bg-[#18150b] text-[#f5cc2e] px-3 py-1.5 flex items-center justify-between gap-2 text-[11.5px] font-bold border-b border-[#f5cc2e]/20">
                            <span className="truncate">{selectedMatch.title}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-[10.5px] text-white/95 tabular-nums">{istHeaderDate}</span>
                              {(matchTvAltUrl || (matchTvStreamUrl && matchTvUrl)) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (matchTvStreamType === 'hls' || matchTvStreamType === 'mp4') {
                                      setMatchTvStreamType('iframe');
                                      setMatchTvStreamUrl(null);
                                      setMatchTvFrameReady(false);
                                      setMatchTvStalled(false);
                                      setMatchTvMode('proxy');
                                      return;
                                    }
                                    if (!matchTvAltUrl) return;
                                    const next = matchTvAltUrl;
                                    setMatchTvAltUrl(matchTvUrl);
                                    setMatchTvUrl(next);
                                    setMatchTvFrameReady(false);
                                    setMatchTvStalled(false);
                                    setMatchTvMode(next.startsWith('/api/') ? 'proxy' : 'direct');
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[10px] font-extrabold uppercase whitespace-nowrap"
                                  title="Switch Player Source"
                                >
                                  Alt Player
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setMatchTvOpen(false)}
                                className="px-1.5 py-0.5 rounded bg-black/25 hover:bg-black/45 text-[10px] font-extrabold"
                                title="Close TV"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                          {matchTvLoading ? (
                            <div className="w-full aspect-video min-h-[240px] max-h-[380px] bg-black flex flex-col items-center justify-center gap-2 text-xs text-slate-200">
                              <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                              <span>Connecting Live TV...</span>
                            </div>
                          ) : (matchTvStreamType === 'hls' || matchTvStreamType === 'mp4') && matchTvStreamUrl ? (
                            <div className="relative bg-black">
                              <div className="relative w-full aspect-video min-h-[240px] max-h-[380px] bg-black">
                                <video
                                  ref={matchTvVideoRef}
                                  controls
                                  autoPlay
                                  muted={matchTvMuted}
                                  playsInline
                                  className="w-full h-full object-contain bg-black block"
                                />
                                {matchTvVideoReady && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMatchTvMuted((prev) => {
                                        const next = !prev;
                                        if (matchTvVideoRef.current) {
                                          matchTvVideoRef.current.muted = next;
                                          if (!next) matchTvVideoRef.current.volume = 1;
                                          matchTvVideoRef.current.play().catch(() => {});
                                        }
                                        return next;
                                      });
                                    }}
                                    className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#18150b]/90 hover:bg-[#252110] border border-[#f5cc2e]/40 text-[#f5cc2e] text-[10.5px] font-extrabold uppercase cursor-pointer"
                                    title={matchTvMuted ? 'Unmute Live TV' : 'Mute Live TV'}
                                  >
                                    {matchTvMuted ? (
                                      <>
                                        <VolumeX className="w-3.5 h-3.5" /> Unmute
                                      </>
                                    ) : (
                                      <>
                                        <Volume2 className="w-3.5 h-3.5" /> Mute
                                      </>
                                    )}
                                  </button>
                                )}
                                {!matchTvVideoReady && (
                                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/90 text-xs text-slate-200 px-4 text-center">
                                    {!matchTvVideoError && (
                                      <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                    )}
                                    <span className={matchTvVideoError ? 'text-amber-200 max-w-xs' : ''}>
                                      {matchTvVideoError || 'Connecting live video stream...'}
                                    </span>
                                    {matchTvVideoError && (
                                      <div className="flex items-center gap-2 mt-1">
                                        <button
                                          type="button"
                                          onClick={() => void toggleMatchLiveTv(true)}
                                          className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 text-[10.5px] font-extrabold uppercase"
                                        >
                                          Reload TV
                                        </button>
                                        {matchTvUrl && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setMatchTvStreamType('iframe');
                                              setMatchTvStreamUrl(null);
                                              setMatchTvFrameReady(false);
                                              setMatchTvStalled(false);
                                              setMatchTvMode('proxy');
                                            }}
                                            className="px-2.5 py-1 rounded bg-white/20 text-white text-[10.5px] font-extrabold uppercase"
                                          >
                                            Try Alt Player
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="bg-[#14120a] text-[#e5dec2] px-3 py-1 flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate font-semibold">Live TV Stream</span>
                                <button
                                  type="button"
                                  onClick={() => void toggleMatchLiveTv(true)}
                                  className="text-sky-300 hover:text-white font-bold uppercase shrink-0"
                                >
                                  Reload TV
                                </button>
                              </div>
                            </div>
                          ) : matchTvUrl ? (
                            <div className="relative bg-black">
                              <div className="relative w-full aspect-video min-h-[240px] max-h-[380px] bg-black">
                                {!matchTvFrameReady && (
                                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/90 text-xs text-slate-200 px-4 text-center">
                                    <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                    <span className={matchTvStalled ? 'text-amber-200 max-w-xs' : ''}>
                                      {matchTvStalled
                                        ? 'Stream is taking longer than expected. Please click Reload TV or Alt Player.'
                                        : 'Loading Live TV stream...'}
                                    </span>
                                    {matchTvStalled && (
                                      <div className="flex items-center gap-2 mt-1">
                                        <button
                                          type="button"
                                          onClick={() => void toggleMatchLiveTv(true)}
                                          className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 text-[10.5px] font-extrabold uppercase"
                                        >
                                          Reload TV
                                        </button>
                                        {matchTvAltUrl && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const next = matchTvAltUrl;
                                              setMatchTvAltUrl(matchTvUrl);
                                              setMatchTvUrl(next);
                                              setMatchTvFrameReady(false);
                                              setMatchTvStalled(false);
                                              setMatchTvMode(next.startsWith('/api/') ? 'proxy' : 'direct');
                                            }}
                                            className="px-2.5 py-1 rounded bg-white/20 text-white text-[10.5px] font-extrabold uppercase"
                                          >
                                            Try Alt Player
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                                <iframe
                                  key={matchTvUrl}
                                  src={matchTvUrl}
                                  onLoad={() => {
                                    setMatchTvFrameReady(true);
                                    setMatchTvStalled(false);
                                  }}
                                  title={`${selectedMatch.title} TV`}
                                  className="w-full h-full border-0 block bg-black"
                                  allowFullScreen
                                  referrerPolicy={matchTvMode === 'direct' ? 'origin' : 'strict-origin-when-cross-origin'}
                                  allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                                />
                              </div>
                              <div className="bg-[#14120a] text-[#e5dec2] px-3 py-1 flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate font-semibold">Live TV Stream</span>
                                <button
                                  type="button"
                                  onClick={() => void toggleMatchLiveTv(true)}
                                  className="text-sky-300 hover:text-white font-bold uppercase shrink-0"
                                >
                                  Reload TV
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="py-6 px-4 text-center space-y-2">
                              <div className="text-xs text-amber-200 break-words">
                                {matchTvError || 'Live / Virtual TV stream unavailable right now.'}
                              </div>
                              <button
                                type="button"
                                onClick={() => void toggleMatchLiveTv(true)}
                                className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold uppercase"
                              >
                                Retry Live TV
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {betFeedback && (
                        <div
                          className={`px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 border-b ${
                            betFeedback.type === 'ok'
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                              : 'bg-rose-50 text-rose-900 border-rose-200'
                          }`}
                        >
                          <span>{betFeedback.text}</span>
                          <button
                            type="button"
                            onClick={() => setBetFeedback(null)}
                            className="px-1.5 py-0.5 rounded bg-black/10 hover:bg-black/20 text-[10px] font-extrabold shrink-0"
                          >
                            ✕
                          </button>
                        </div>
                      )}

                      {matchDetailTab === 'BETS' ? (
                        <div className="bg-white min-h-[160px]">
                          {matchOpenBets.length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-500 font-semibold">
                              No matched bets on this match yet.
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-200 text-xs">
                              {matchOpenBets.map((b) => {
                                const canCashout = b.marketType === 'MO' || b.marketType === 'BM';
                                const mType: 'MO' | 'BM' = b.marketType === 'BM' ? 'BM' : 'MO';
                                const mRunners =
                                  mType === 'BM'
                                    ? bmList.length > 0
                                      ? bmList
                                      : miniBmList
                                    : selectedMatch.runners;
                                const mState = canCashout
                                  ? getMarketDiamondCashoutState(
                                      matchOpenBets.filter((x) => x.marketType === mType && !x.cashoutLocked),
                                      mType,
                                      mRunners,
                                      100
                                    )
                                  : null;
                                return (
                                  <div
                                    key={b.id}
                                    className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div>
                                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                        <span className={b.side === 'BACK' ? 'text-sky-600' : 'text-rose-600'}>
                                          {b.side}
                                        </span>{' '}
                                        <span>{b.runnerName}</span>
                                        {b.isCashoutHedge && (
                                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold uppercase">
                                            Cashout Hedge
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                                        {b.marketType} · Odds {b.odds} · Stake {b.stake.toLocaleString()} · Liab {b.liability.toLocaleString()}
                                      </div>
                                    </div>
                                    {canCashout && (
                                      b.cashoutLocked ? (
                                        <span className="px-2.5 py-1.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] tabular-nums">
                                          {Number(b.cashoutPnl ?? 0) < 0
                                            ? `Cashed Out (${Number(b.cashoutPnl ?? 0)}) · ${Number(b.cashoutReleasedNow ?? 0)} Credited · ${Number(b.cashoutHeldExposure ?? 0)} in Exp`
                                            : `Cashed Out (+${Number(b.cashoutPnl ?? 0)}) · ${Number(b.cashoutReleasedNow ?? 0)} Released · +${Number(b.cashoutPendingCredit ?? Number(b.cashoutPnl ?? 0))} After Match`}
                                        </span>
                                      ) : mState?.showButton ? (
                                        <button
                                          type="button"
                                          disabled={cashoutBusyId !== null || mState.noOdds}
                                          onClick={() => handleCashOutMarket(
                                            matchOpenBets.filter((x) => x.marketType === mType && !x.cashoutLocked),
                                            mType,
                                            mRunners
                                          )}
                                          className={`px-3 py-1.5 rounded font-bold text-[11px] tabular-nums text-white ${
                                            mState.available
                                              ? 'bg-[#4f9a38] hover:bg-[#3f822b]'
                                              : mState.belowMinLimit
                                              ? 'bg-amber-600 hover:bg-amber-500'
                                              : 'bg-slate-500 cursor-not-allowed'
                                          }`}
                                        >
                                          {cashoutBusyId === 'market'
                                            ? 'Locking...'
                                            : mState.belowMinLimit
                                            ? 'Cashout (<100)'
                                            : `Cashout (${mState.cashoutValue >= 0 ? `+${mState.cashoutValue}` : mState.cashoutValue})`}
                                        </button>
                                      ) : null
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        (() => {
                          const allExtraMarkets = [...(selectedMatch.extraMarkets || [])].sort(
                            (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
                          );
                          const isPostFancyMarket = (title: string): boolean => {
                            const up = title.toUpperCase();
                            return (
                              up.includes('GAME WINNER') ||
                              up.includes('GAME TO DEUCE') ||
                              up.includes('POINT WINNER')
                            );
                          };
                          const preFancyExtraMarkets = allExtraMarkets.filter((m) => !isPostFancyMarket(m.title));
                          const postFancyExtraMarkets = allExtraMarkets.filter((m) => isPostFancyMarket(m.title));

                          const groupOrder = [
                            'Normal',
                            'Over By Over',
                            'W/P Market',
                            'Odd/Even',
                            'Meter',
                            'Khado',
                            'Extra',
                          ] as const;
                          type FancyGroupName = (typeof groupOrder)[number];
                          const classifyFancyGroup = (fl: FancyLine): FancyGroupName => {
                            const cat = (fl.category || '').toUpperCase();
                            const title = (fl.title || '').toUpperCase();
                            if (cat.includes('OVER BY OVER') || cat.includes('OVER_BY_OVER') || (title.startsWith('ONLY ') && title.includes('OVER'))) {
                              return 'Over By Over';
                            }
                            if (cat.includes('W/P') || cat === 'WP' || cat.includes('WICKET')) return 'W/P Market';
                            if (cat.includes('ODD') || cat.includes('EVEN')) return 'Odd/Even';
                            if (cat.includes('METER')) return 'Meter';
                            if (cat.includes('KHADO') || cat.includes('KHADDA') || cat.includes('KHADA')) return 'Khado';
                            if (cat.includes('EXTRA') || cat.includes('XTRA') || cat.includes('FANCY1') || cat.includes('FANCY2') || cat.includes('PREMIUM')) {
                              return 'Extra';
                            }
                            return 'Normal';
                          };
                          const groupedMap = new Map<FancyGroupName, FancyLine[]>();
                          for (const g of groupOrder) groupedMap.set(g, []);
                          for (const fl of allFancyLines) {
                            const grp = classifyFancyGroup(fl);
                            groupedMap.get(grp)!.push(fl);
                          }
                          const groupedFancySections = groupOrder
                            .map((name) => ({ name, items: groupedMap.get(name) || [] }))
                            .filter((sec) => sec.items.length > 0);
                          const visibleFancySections =
                            matchFancyCat === 'ALL'
                              ? groupedFancySections
                              : groupedFancySections.filter((sec) => sec.name === matchFancyCat);

                          const renderFancyGroupSection = (sec: { name: string; items: FancyLine[] }) => {
                            const grpMin = sec.items.find((f) => f.min && f.min > 0)?.min ?? 100;
                            const grpMax = sec.items.find((f) => f.max && f.max > 0)?.max;
                            const grpLimitText = formatMarketLimit(grpMin, grpMax, 'Min: 100 Max: 50K');
                            const isDecimalGroup =
                              sec.name === 'Odd/Even' ||
                              sec.items.some((it) => it.oddsMode === 'DECIMAL');
                            return (
                            <div key={`fg-${sec.name}`} className="bg-white border-b border-slate-300 overflow-hidden">
                              {/* SDM Section Header with aligned No/Yes OR Back/Lay columns */}
                              <div className="flex items-stretch bg-[#252110] border-b border-[#f5cc2e]/25 text-white">
                                <div className="flex-1 min-w-0 px-2.5 py-1.5 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-[12.5px] sm:text-[13px] font-extrabold tracking-wide leading-none truncate text-[#f5cc2e]">
                                      {sec.name}
                                    </span>
                                    <span className="text-[10px] font-bold text-[#e5dec2]/80 tabular-nums shrink-0">
                                      ({sec.items.length})
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold text-[#e5dec2] tabular-nums shrink-0">
                                    {grpLimitText}
                                  </span>
                                </div>
                                {isDecimalGroup ? (
                                  <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2 text-[11.5px] font-extrabold text-slate-950">
                                    <div className="bg-[#72bbef] flex items-center justify-center border-l border-white/60">Back</div>
                                    <div className="bg-[#faa9ba] flex items-center justify-center border-l border-white/60">Lay</div>
                                  </div>
                                ) : (
                                  <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2 text-[11.5px] font-extrabold text-slate-950">
                                    <div className="bg-[#faa9ba] flex items-center justify-center border-l border-white/60">No</div>
                                    <div className="bg-[#72bbef] flex items-center justify-center border-l border-white/60">Yes</div>
                                  </div>
                                )}
                              </div>
                              <div className="divide-y divide-slate-200">
                                {sec.items.map((fl) => {
                                  const isDecRow = isDecimalGroup || fl.oddsMode === 'DECIMAL';
                                  const noOdds = isDecRow
                                    ? (fl.noRun > 1 ? Math.round(fl.noRun * 100) / 100 : 0)
                                    : Math.max(1.05, Math.round((1 + fl.noPrice / 100) * 100) / 100);
                                  const yesOdds = isDecRow
                                    ? (fl.yesRun > 1 ? Math.round(fl.yesRun * 100) / 100 : 0)
                                    : Math.max(1.05, Math.round((1 + fl.yesPrice / 100) * 100) / 100);
                                  const isSusp = Boolean(fl.locked) || (fl.noRun <= 0 && fl.yesRun <= 0);
                                  const lockTxt =
                                    selectedMatch.sport !== 'cricket' && String(fl.statusLabel || '').toUpperCase().includes('BALL')
                                      ? 'SUSPENDED'
                                      : fl.statusLabel || 'SUSPENDED';
                                  const rowMin = fl.min && fl.min > 0 ? fl.min : 100;
                                  const rowMax = fl.max && fl.max > 0 ? fl.max : grpMax;
                                  const rowLimitLabel = formatMarketLimit(rowMin, rowMax, 'Min: 100 Max: 50K');
                                  return (
                                    <div
                                      key={fl.id}
                                      className="flex items-stretch min-h-[44px] bg-white hover:bg-slate-50/70 transition-colors"
                                    >
                                      <div className="flex-1 min-w-0 px-2.5 py-1.5 flex items-center justify-between gap-2">
                                        <span className="text-[12px] sm:text-[12.5px] font-bold text-slate-900 leading-tight truncate">
                                          {fl.title}
                                        </span>
                                        <span
                                          title={fl.category ? `${fl.category} · ${rowLimitLabel}` : rowLimitLabel}
                                          className="w-4 h-4 rounded-full bg-[#252110] text-[#f5cc2e] flex items-center justify-center text-[9.5px] font-extrabold shrink-0"
                                        >
                                          i
                                        </span>
                                      </div>
                                      {isSusp ? (
                                        <div className="relative w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2">
                                          <div className={`${isDecRow ? 'bg-[#72bbef]/35' : 'bg-[#faa9ba]/35'} border-l border-white/60 flex items-center justify-center text-slate-500 text-[11px]`}>-</div>
                                          <div className={`${isDecRow ? 'bg-[#faa9ba]/35' : 'bg-[#72bbef]/35'} border-l border-white/60 flex items-center justify-center text-slate-500 text-[11px]`}>-</div>
                                          <div className="absolute inset-0 bg-[#2b2d30]/75 flex items-center justify-center pointer-events-none">
                                            <span className="text-[10.5px] sm:text-[11.5px] font-black tracking-wider text-[#ff2b2b] uppercase">
                                              {lockTxt}
                                            </span>
                                          </div>
                                        </div>
                                      ) : isDecRow ? (
                                        <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2">
                                          <button
                                            type="button"
                                            disabled={yesOdds <= 1}
                                            onClick={() =>
                                              handleSelectOdds(
                                                selectedMatch,
                                                {
                                                  name: fl.title,
                                                  selectionId: fl.id,
                                                  backPrice: yesOdds,
                                                  backSize: fl.yesPrice > 0 ? formatLimitNum(fl.yesPrice) : '',
                                                  layPrice: noOdds,
                                                  laySize: fl.noPrice > 0 ? formatLimitNum(fl.noPrice) : '',
                                                },
                                                'BACK',
                                                'FANCY',
                                                yesOdds,
                                                {
                                                  marketId: fl.id,
                                                  selectionId: fl.id,
                                                  minStake: rowMin,
                                                  ...(rowMax ? { maxStake: rowMax } : {}),
                                                }
                                              )
                                            }
                                            className="bg-[#72bbef] hover:bg-[#52acee] active:bg-[#3a9ee8] border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 transition-colors"
                                          >
                                            <span className="text-[13px] font-extrabold leading-tight">
                                              {yesOdds > 1 ? yesOdds : '-'}
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                              {yesOdds > 1 && fl.yesPrice > 0 ? formatLimitNum(fl.yesPrice) : ''}
                                            </span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={noOdds <= 1}
                                            onClick={() =>
                                              handleSelectOdds(
                                                selectedMatch,
                                                {
                                                  name: fl.title,
                                                  selectionId: fl.id,
                                                  backPrice: yesOdds,
                                                  backSize: fl.yesPrice > 0 ? formatLimitNum(fl.yesPrice) : '',
                                                  layPrice: noOdds,
                                                  laySize: fl.noPrice > 0 ? formatLimitNum(fl.noPrice) : '',
                                                },
                                                'LAY',
                                                'FANCY',
                                                noOdds,
                                                {
                                                  marketId: fl.id,
                                                  selectionId: fl.id,
                                                  minStake: rowMin,
                                                  ...(rowMax ? { maxStake: rowMax } : {}),
                                                }
                                              )
                                            }
                                            className="bg-[#faa9ba] hover:bg-[#f78da4] active:bg-[#f3728d] border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 transition-colors"
                                          >
                                            <span className="text-[13px] font-extrabold leading-tight">
                                              {noOdds > 1 ? noOdds : '-'}
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                              {noOdds > 1 && fl.noPrice > 0 ? formatLimitNum(fl.noPrice) : ''}
                                            </span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="w-[152px] sm:w-[196px] md:w-[228px] shrink-0 grid grid-cols-2">
                                          <button
                                            type="button"
                                            disabled={fl.noRun <= 0}
                                            onClick={() =>
                                              handleSelectOdds(
                                                selectedMatch,
                                                {
                                                  name: `${fl.title} (NO ${fl.noRun})`,
                                                  selectionId: fl.id,
                                                  backPrice: noOdds,
                                                  backSize: String(fl.noPrice),
                                                  layPrice: noOdds,
                                                  laySize: String(fl.noPrice),
                                                },
                                                'LAY',
                                                'FANCY',
                                                noOdds,
                                                {
                                                  marketId: fl.id,
                                                  selectionId: fl.id,
                                                  minStake: rowMin,
                                                  ...(rowMax ? { maxStake: rowMax } : {}),
                                                }
                                              )
                                            }
                                            className="bg-[#faa9ba] hover:bg-[#f78da4] active:bg-[#f3728d] border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 transition-colors"
                                          >
                                            <span className="text-[13px] font-extrabold leading-tight">
                                              {fl.noRun > 0 ? fl.noRun : '-'}
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                              {fl.noRun > 0 ? fl.noPrice : ''}
                                            </span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={fl.yesRun <= 0}
                                            onClick={() =>
                                              handleSelectOdds(
                                                selectedMatch,
                                                {
                                                  name: `${fl.title} (YES ${fl.yesRun})`,
                                                  selectionId: fl.id,
                                                  backPrice: yesOdds,
                                                  backSize: String(fl.yesPrice),
                                                  layPrice: yesOdds,
                                                  laySize: String(fl.yesPrice),
                                                },
                                                'BACK',
                                                'FANCY',
                                                yesOdds,
                                                {
                                                  marketId: fl.id,
                                                  selectionId: fl.id,
                                                  minStake: rowMin,
                                                  ...(rowMax ? { maxStake: rowMax } : {}),
                                                }
                                              )
                                            }
                                            className="bg-[#72bbef] hover:bg-[#52acee] active:bg-[#3a9ee8] border-l border-white text-slate-950 flex flex-col items-center justify-center py-1 font-mono tabular-nums disabled:opacity-60 transition-colors"
                                          >
                                            <span className="text-[13px] font-extrabold leading-tight">
                                              {fl.yesRun > 0 ? fl.yesRun : '-'}
                                            </span>
                                            <span className="text-[9.5px] font-semibold text-slate-800 leading-tight">
                                              {fl.yesRun > 0 ? fl.yesPrice : ''}
                                            </span>
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            );
                          };

                          const isVirt = isVirtualMatch(selectedMatch);
                          const sportQuickTabs: Array<{ id: string; label: string }> = [];
                          if (selectedMatch.hasMO !== false && selectedMatch.runners.length > 0) {
                            sportQuickTabs.push({
                              id: 'mkt-mo',
                              label: isFootballSport ? 'Match Odds (1X2)' : 'Match Odds',
                            });
                          }
                          if (bmList.length > 0) {
                            sportQuickTabs.push({ id: 'mkt-bm', label: 'Bookmaker' });
                          }
                          if (miniBmList.length > 0) {
                            sportQuickTabs.push({
                              id: 'mkt-minibm',
                              label: selectedMatch.miniBmTitle || 'Mini BM',
                            });
                          }
                          if (tossList.length > 0) {
                            sportQuickTabs.push({ id: 'mkt-toss', label: 'Toss' });
                          }
                          if (preFancyExtraMarkets.length > 0) {
                            sportQuickTabs.push({
                              id: 'mkt-extra',
                              label: isFootballSport
                                ? `Goals / O-U (${preFancyExtraMarkets.length})`
                                : isTennisSport
                                ? `Set Winner (${preFancyExtraMarkets.length})`
                                : `Markets (${preFancyExtraMarkets.length})`,
                            });
                          }
                          if (allFancyLines.length > 0) {
                            sportQuickTabs.push({
                              id: 'mkt-fancy',
                              label: `${isCricketSport || isVirt ? 'Fancy' : 'Sessions'} (${allFancyLines.length})`,
                            });
                          }
                          if (postFancyExtraMarkets.length > 0) {
                            sportQuickTabs.push({
                              id: 'mkt-post',
                              label: isTennisSport
                                ? `Game / Point (${postFancyExtraMarkets.length})`
                                : `More (${postFancyExtraMarkets.length})`,
                            });
                          }

                          const jumpToMarket = (elId: string) => {
                            const el = document.getElementById(elId);
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          };

                          return (
                            <div className="bg-[#14120a] space-y-1.5">
                              {/* Sport-Aware Diamond Market Quick-Jump Bar */}
                              {sportQuickTabs.length > 1 && (
                                <div className="bg-[#1b180e] border-b border-[#f5cc2e]/20 px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                                  <span className="text-[10px] uppercase tracking-wider text-[#f5cc2e] shrink-0 pr-1 border-r border-[#f5cc2e]/25">
                                    {isVirt
                                      ? `Virtual ${selectedMatch.sport}`
                                      : selectedMatch.sport}
                                  </span>
                                  {sportQuickTabs.map((tab) => (
                                    <button
                                      key={tab.id}
                                      type="button"
                                      onClick={() => jumpToMarket(tab.id)}
                                      className="px-2 py-1 rounded bg-[#252110] hover:bg-[#f5cc2e] hover:text-[#14120a] text-[10.5px] uppercase text-[#f5f3ea] whitespace-nowrap shrink-0 transition-colors border border-[#f5cc2e]/20"
                                    >
                                      {tab.label}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* 1. MATCH_ODDS (3-level Back/Lay ladder) */}
                              {selectedMatch.hasMO !== false && selectedMatch.runners.length > 0 && (
                                <div id="mkt-mo">
                                  {renderClassicMarketCard(
                                    'mo',
                                    isFootballSport ? 'MATCH_ODDS (1X2)' : 'MATCH_ODDS',
                                    formatMarketLimit(selectedMatch.moMin, selectedMatch.moMax, 'Min: 100 Max: 5L'),
                                    selectedMatch.runners,
                                    'MO',
                                    true,
                                    { marketId: selectedMatch.moMarketId, forceDepth: true, minStake: selectedMatch.moMin, maxStake: selectedMatch.moMax }
                                  )}
                                </div>
                              )}

                              {/* 2. Bookmaker */}
                              {bmList.length > 0 && (
                                <div id="mkt-bm">
                                  {renderClassicMarketCard(
                                    'bm',
                                    'Bookmaker',
                                    formatMarketLimit(selectedMatch.bmMin, selectedMatch.bmMax, 'Min: 100 Max: 2L'),
                                    bmList,
                                    'BM',
                                    true,
                                    { marketId: selectedMatch.bmMarketId, minStake: selectedMatch.bmMin, maxStake: selectedMatch.bmMax }
                                  )}
                                </div>
                              )}

                              {/* 3. Mini Bookmaker */}
                              {miniBmList.length > 0 && (
                                <div id="mkt-minibm">
                                  {renderClassicMarketCard(
                                    'minibm',
                                    selectedMatch.miniBmTitle || 'Mini Bookmaker',
                                    formatMarketLimit(selectedMatch.miniBmMin, selectedMatch.miniBmMax, 'Min: 100 Max: 1L'),
                                    miniBmList,
                                    'BM',
                                    true,
                                    { marketId: selectedMatch.miniBmMarketId, allowCashout: !selectedMatch.miniBmMarketId || selectedMatch.miniBmMarketId === selectedMatch.bmMarketId, minStake: selectedMatch.miniBmMin, maxStake: selectedMatch.miniBmMax }
                                  )}
                                </div>
                              )}

                              {/* 4. TOSS */}
                              {tossList.length > 0 && (
                                <div id="mkt-toss">
                                  {renderClassicMarketCard(
                                    'toss',
                                    'TOSS',
                                    formatMarketLimit(selectedMatch.tossMin, selectedMatch.tossMax, 'Min: 100 Max: 5L'),
                                    tossList,
                                    'BM',
                                    false,
                                    { marketId: selectedMatch.tossMarketId, allowCashout: false, minStake: selectedMatch.tossMin, maxStake: selectedMatch.tossMax }
                                  )}
                                </div>
                              )}

                              {/* 5. Extra Exchange Markets (Football: OVER_UNDER, Next Goal, BTTS; Tennis: 1st/2nd Set Winner) */}
                              {preFancyExtraMarkets.length > 0 && (
                                <div id="mkt-extra" className="space-y-1.5">
                                  {preFancyExtraMarkets.map((em) =>
                                    renderClassicMarketCard(
                                      `ex-${em.id}`,
                                      em.title,
                                      formatMarketLimit(em.min, em.max, em.marketType === 'BM' ? 'Min: 100 Max: 1L' : 'Min: 100 Max: 50K'),
                                      em.runners,
                                      em.marketType,
                                      true,
                                      { marketId: em.id, forceDepth: Boolean(em.hasDepth), allowCashout: false, minStake: em.min, maxStake: em.max }
                                    )
                                  )}
                                </div>
                              )}

                              {/* 6. Grouped Fancy / Session Sections (Normal, Over By Over, W/P Market, Odd/Even, Meter, Khado, Extra) */}
                              <div id="mkt-fancy" className="space-y-1.5">
                                {groupedFancySections.length > 1 && (
                                  <div className="bg-[#14120a] px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                                    <button
                                      type="button"
                                      onClick={() => setMatchFancyCat('ALL')}
                                      className={`px-2.5 py-1 rounded text-[10.5px] font-extrabold uppercase whitespace-nowrap shrink-0 transition-colors ${
                                        matchFancyCat === 'ALL'
                                          ? 'bg-[#f5cc2e] text-[#14120a]'
                                          : 'bg-[#252110] text-[#e5dec2] hover:bg-[#403513]'
                                      }`}
                                    >
                                      All ({allFancyLines.length})
                                    </button>
                                    {groupedFancySections.map((sec) => (
                                      <button
                                        key={`chip-${sec.name}`}
                                        type="button"
                                        onClick={() => setMatchFancyCat(sec.name)}
                                        className={`px-2.5 py-1 rounded text-[10.5px] font-extrabold uppercase whitespace-nowrap shrink-0 transition-colors ${
                                          matchFancyCat === sec.name
                                            ? 'bg-[#f5cc2e] text-[#14120a]'
                                            : 'bg-[#252110] text-[#e5dec2] hover:bg-[#403513]'
                                        }`}
                                      >
                                        {sec.name} ({sec.items.length})
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {visibleFancySections.map(renderFancyGroupSection)}
                              </div>

                              {/* 7. Post-Fancy Extra Markets (Tennis: Game Winner, Game To Deuce, Point Winner) */}
                              {postFancyExtraMarkets.length > 0 && (
                                <div id="mkt-post" className="space-y-1.5">
                                  {postFancyExtraMarkets.map((em) =>
                                    renderClassicMarketCard(
                                      `ex-${em.id}`,
                                      em.title,
                                      formatMarketLimit(em.min, em.max, 'Min: 100 Max: 25K'),
                                      em.runners,
                                      em.marketType,
                                      true,
                                      { marketId: em.id, forceDepth: Boolean(em.hasDepth), allowCashout: false, minStake: em.min, maxStake: em.max }
                                    )
                                  )}
                                </div>
                              )}

                              {(selectedMatch.hasMO === false || selectedMatch.runners.length === 0) &&
                                bmList.length === 0 &&
                                miniBmList.length === 0 &&
                                tossList.length === 0 &&
                                allExtraMarkets.length === 0 &&
                                allFancyLines.length === 0 && (
                                  <div className="bg-white px-4 py-8 text-center text-xs font-semibold text-slate-500">
                                    No live markets open for this match right now.
                                  </div>
                                )}
                            </div>
                          );
                        })()
                      )}
                    </section>
                  );
                })()
              )}

              {activeBottomTab !== 'casino' && !selectedMatch && (
                (() => {
                  const isHomeThreeRowView =
                    activeBottomTab === 'home' && selectedSport === 'all';
                  const q = homeSearchQuery.trim().toLowerCase();
                  let list = isHomeThreeRowView
                    ? [...bootstrap.matches]
                    : sportsbookFavOnly
                    ? bootstrap.matches.filter((m) => favoriteMatchIds.includes(m.id))
                    : [...filteredMatches];
                  if (q) {
                    list = list.filter(
                      (m) =>
                        m.title.toLowerCase().includes(q) ||
                        m.league.toLowerCase().includes(q)
                    );
                  }
                  if (homeFilterMode === 'LIVE') {
                    list = list.filter((m) => m.isLive);
                  } else if (homeFilterMode === 'VIRTUAL') {
                    list = list.filter(isVirtualMatch);
                  } else if (homeFilterMode === 'PREMIUM') {
                    list = list.filter((m) => m.hasBM || m.hasFancy);
                  }
                  if (homeSortBy === 'COMPETITION') {
                    list.sort((a, b) => a.league.localeCompare(b.league));
                  }
                  return (
                    <section className="rounded-b-md overflow-hidden bg-white border border-gray-300 shadow-sm">
                      {/* Filter Pills + View by: Sort Row */}
                      <div className="bg-[#f7f7f7] border-b border-gray-300 px-2 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                          {(['LIVE', 'VIRTUAL', 'PREMIUM'] as const).map((mode) => {
                            const active = homeFilterMode === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setHomeFilterMode(active ? 'ALL' : mode)}
                                className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold uppercase whitespace-nowrap transition-colors ${
                                  active
                                    ? 'bg-[#9a5e00] border-[#9a5e00] text-white'
                                    : 'bg-white border-[#9a5e00] text-[#3d2a08] hover:bg-amber-50'
                                }`}
                              >
                                - {mode}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-bold text-gray-800">View by:</span>
                          <select
                            value={homeSortBy}
                            onChange={(e) => setHomeSortBy(e.target.value as 'TIME' | 'COMPETITION')}
                            className="px-2 py-1 rounded bg-[#14120a] text-white text-[11px] font-extrabold uppercase border border-[#7c4d00] focus:outline-none"
                          >
                            <option value="TIME">TIME</option>
                            <option value="COMPETITION">COMPETITION</option>
                          </select>
                        </div>
                      </div>

                      {/* Classic White Exchange Match Rows (Home capped to 3 visible rows with hidden scrollbar; Sports view shows all) */}
                      {list.length === 0 ? (
                        <div className="bg-white p-5 text-center space-y-2.5 border-b border-gray-200">
                          <div className="text-sm font-bold text-gray-900">
                            {homeFilterMode === 'VIRTUAL'
                              ? 'No virtual sports matches right now.'
                              : selectedSport === 'all' || selectedSport === 'inplay'
                              ? 'No live sports markets currently listed.'
                              : `No ${SPORT_LABELS[selectedSport]} matches are live right now.`}
                          </div>
                          <div className="text-xs text-gray-600 max-w-md mx-auto">
                            {bootstrap.sportsFeedStatus && !bootstrap.sportsFeedStatus.configured
                              ? 'Live Sports API feed is not active on this server yet.'
                              : bootstrap.sportsFeedStatus?.lastError
                                ? (() => {
                                    const errLower = bootstrap.sportsFeedStatus.lastError.toLowerCase();
                                    if (
                                      errLower.includes('401') ||
                                      errLower.includes('403') ||
                                      errLower.includes('ip') ||
                                      errLower.includes('whitelist') ||
                                      errLower.includes('unauthorized') ||
                                      errLower.includes('license')
                                    ) {
                                      return 'Live Sports API authorization failed. Please check your server IP whitelist / API license status with your provider.';
                                    }
                                    if (errLower.includes('timed out') || errLower.includes('unable to reach')) {
                                      return 'Could not reach the live Sports API server right now. Tap Refresh Markets to try again.';
                                    }
                                    return 'Live sports feed could not sync right now. Tap Refresh Markets to try again.';
                                  })()
                                : 'Live odds and upcoming fixtures sync automatically every 30 seconds.'}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRefreshSports()}
                            disabled={refreshingSports}
                            className="px-4 py-1.5 rounded bg-[#9a5e00] hover:bg-[#7c4d00] text-white text-xs font-extrabold disabled:opacity-60 transition-colors"
                          >
                            {refreshingSports ? 'Refreshing Markets...' : 'Refresh Markets'}
                          </button>
                        </div>
                      ) : (
                        <div
                          className={
                            isHomeThreeRowView
                              ? 'divide-y divide-gray-300 max-h-[296px] overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden'
                              : 'divide-y divide-gray-300'
                          }
                        >
                          {list.map((match) => {
                            const isPinned = favoriteMatchIds.includes(match.id);
                            const isVirt = isVirtualMatch(match);
                            const isActiveInlineMatch = selectedMatchId === match.id;
                            const showMoOddsRow = match.hasMO !== false && match.runners.length > 0;
                            const slotRunners: (OddsRunner | null)[] = [
                              match.runners[0] || null,
                              match.runners.length >= 3 ? match.runners[1] : null,
                              match.runners.length >= 3 ? match.runners[2] : match.runners[1] || null,
                            ];
                            return (
                              <div
                                key={match.id}
                                className={`px-2 pt-2 pb-1.5 space-y-1 transition-colors ${
                                  isActiveInlineMatch ? 'bg-amber-50/90 border-l-4 border-l-[#9a5e00]' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openMatchInline(match.id)}
                                    className="text-left min-w-0 flex-1"
                                  >
                                    <div className="flex items-center gap-1 text-[13px] sm:text-sm font-extrabold text-gray-900 leading-tight truncate hover:text-[#9a5e00]">
                                      {isVirt && (
                                        <Gamepad2 className="w-3.5 h-3.5 text-gray-700 shrink-0" />
                                      )}
                                      <span className="truncate">{match.title}</span>
                                      {isActiveInlineMatch && (
                                        <span className="px-1.5 py-[1px] rounded bg-[#9a5e00] text-white text-[9px] font-extrabold uppercase shrink-0">
                                          OPEN
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] font-bold text-[#d93025] leading-tight mt-0.5 tabular-nums">
                                      {match.startTime}
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5 text-gray-800">
                                    {match.isLive && (
                                      <span className="w-3 h-3 rounded-full bg-[#84cc16] inline-block" title="Live In-Play" />
                                    )}
                                    {(match.isLive || isVirt) && (
                                      <Monitor className="w-3.5 h-3.5 text-gray-800" />
                                    )}
                                    {match.hasFancy && (
                                      <span className="text-xs font-extrabold italic leading-none">f</span>
                                    )}
                                    {match.hasBM && (
                                      <span className="text-[11px] font-extrabold leading-none">BM</span>
                                    )}
                                    {match.hasBM && match.hasFancy && (
                                      <span className="px-1 py-[1px] rounded-sm bg-[#16a34a] text-white text-[9px] font-extrabold leading-none">
                                        P
                                      </span>
                                    )}
                                    {isVirt && (
                                      <Gamepad2 className="w-3.5 h-3.5 text-gray-800" />
                                    )}
                                    {match.isLive && !match.hasBM && !isVirt && (
                                      <span className="text-[11px] font-extrabold leading-none">T</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => toggleFavoriteMatch(match.id)}
                                      aria-label="Pin match"
                                      className="p-0.5"
                                    >
                                      <Pin
                                        className={`w-3.5 h-3.5 ${
                                          isPinned ? 'text-[#9a5e00] fill-[#9a5e00]' : 'text-gray-600'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                {showMoOddsRow ? (
                                  <>
                                    <div className="grid grid-cols-3 text-center text-[11px] font-extrabold text-gray-800">
                                      <span>1</span>
                                      <span>X</span>
                                      <span>2</span>
                                    </div>

                                    <div className="grid grid-cols-6 gap-[2px]">
                                      {slotRunners.map((runner, idx) => {
                                        const backOk = Boolean(!match.betLocked && runner && runner.backPrice > 1);
                                        const layOk = Boolean(!match.betLocked && runner && runner.layPrice > 1);
                                        return (
                                          <React.Fragment key={`${match.id}-cb-${idx}`}>
                                            {backOk && runner ? (
                                              <button
                                                type="button"
                                                onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                                className="h-8 bg-[#8ac4eb] hover:bg-[#6db3e3] text-gray-900 text-xs font-extrabold font-mono tabular-nums flex items-center justify-center transition-colors"
                                              >
                                                {runner.backPrice}
                                              </button>
                                            ) : (
                                              <div className="h-8 bg-[#8ac4eb]/75 text-gray-700 text-xs font-bold flex items-center justify-center">
                                                -
                                              </div>
                                            )}
                                            {layOk && runner ? (
                                              <button
                                                type="button"
                                                onClick={() => handleSelectOdds(match, runner, 'LAY', 'MO')}
                                                className="h-8 bg-[#f6b1c0] hover:bg-[#f093a8] text-gray-900 text-xs font-extrabold font-mono tabular-nums flex items-center justify-center transition-colors"
                                              >
                                                {runner.layPrice}
                                              </button>
                                            ) : (
                                              <div className="h-8 bg-[#f6b1c0]/75 text-gray-700 text-xs font-bold flex items-center justify-center">
                                                -
                                              </div>
                                            )}
                                          </React.Fragment>
                                        );
                                      })}
                                    </div>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openMatchInline(match.id)}
                                    className="w-full h-7 rounded bg-slate-100 hover:bg-amber-50 border border-slate-200 px-2.5 flex items-center justify-between text-[11px] font-bold text-slate-700 transition-colors"
                                  >
                                    <span>
                                      {match.hasBM && match.hasFancy
                                        ? 'Bookmaker & Fancy Open'
                                        : match.hasBM
                                        ? 'Bookmaker Open (No Match Odds)'
                                        : match.hasFancy
                                        ? 'Fancy / Session Open (No Match Odds)'
                                        : 'Live Markets Open'}
                                    </span>
                                    <span className="text-[#9a5e00] font-extrabold uppercase text-[10px]">
                                      View Markets →
                                    </span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })()
              )}

              {/* CASINO LOBBY (Clean Search + Provider Strip + Category Icon Boxes + Poster Grid) */}
              {activeBottomTab === 'casino' ? (
                <section className="space-y-2.5">
                  {/* Compact Top CASINO Search Bar */}
                  <div className="rounded-xl bg-[#11120a] border border-[#6d6b38] px-2.5 py-2 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="w-7 h-7 rounded-full bg-white text-[#14120a] flex items-center justify-center">
                        <Dice5 className="w-4 h-4" />
                      </span>
                      <h2 className="text-sm sm:text-base font-extrabold tracking-wide text-white uppercase leading-none">
                        CASINO
                      </h2>
                    </div>

                    <div className="relative flex-1 max-w-[260px] sm:max-w-xs">
                      <input
                        type="text"
                        value={betnexSearch}
                        onChange={(e) => {
                          setBetnexSearch(e.target.value);
                          setBetnexVisibleCount(36);
                        }}
                        placeholder="Search games"
                        className="w-full pl-3.5 pr-8 py-1.5 rounded-full bg-[#1a1c0f] border border-[#a8a24a]/70 text-xs text-white placeholder:text-[#a8a084] focus:outline-none focus:border-[#f5cc2e]"
                      />
                      <button
                        type="button"
                        onClick={() => setBetnexSearch('')}
                        aria-label="Clear search"
                        className="w-5 h-5 rounded-full bg-white text-[#14120a] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Solid Bordered Horizontal Provider Tab Strip */}
                  <div className="flex items-center overflow-x-auto border border-gray-300 rounded-sm bg-white">
                    <button
                      type="button"
                      onClick={() => {
                        setBetnexSelectedProvider('ALL');
                        setBetnexSelectedCategory('ALL');
                        setBetnexVisibleCount(36);
                      }}
                      className={`px-3.5 py-2 text-xs font-extrabold uppercase whitespace-nowrap shrink-0 border-r border-gray-300 transition-colors ${
                        betnexSelectedProvider === 'ALL'
                          ? 'bg-[#f5cc2e] text-[#14120a]'
                          : 'bg-white text-[#111827] hover:bg-gray-100'
                      }`}
                    >
                      ALL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBetnexSelectedProvider('RECENT');
                        setBetnexSelectedCategory('ALL');
                      }}
                      className={`px-3.5 py-2 text-xs font-extrabold uppercase whitespace-nowrap shrink-0 border-r border-gray-300 transition-colors ${
                        betnexSelectedProvider === 'RECENT'
                          ? 'bg-[#f5cc2e] text-[#14120a]'
                          : 'bg-white text-[#111827] hover:bg-gray-100'
                      }`}
                    >
                      RECENT
                    </button>
                    {diamondCasinoGames.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBetnexSelectedProvider('DIAMOND_LIVE');
                          setBetnexSelectedCategory('ALL');
                        }}
                        className={`px-3.5 py-2 text-xs font-extrabold uppercase whitespace-nowrap shrink-0 border-r border-gray-300 transition-colors ${
                          betnexSelectedProvider === 'DIAMOND_LIVE'
                            ? 'bg-[#f5cc2e] text-[#14120a]'
                            : 'bg-white text-[#111827] hover:bg-gray-100'
                        }`}
                      >
                        LIVE TABLES
                      </button>
                    )}
                    {betnexProviders.map((prov) => {
                      const active = betnexSelectedProvider === prov.code;
                      return (
                        <button
                          key={prov.code}
                          type="button"
                          onClick={() => {
                            setBetnexSelectedProvider(prov.code);
                            setBetnexSelectedCategory('ALL');
                            setBetnexVisibleCount(36);
                          }}
                          className={`px-3.5 py-2 text-xs font-extrabold uppercase whitespace-nowrap shrink-0 border-r border-gray-300 transition-colors ${
                            active
                              ? 'bg-[#f5cc2e] text-[#14120a]'
                              : 'bg-white text-[#111827] hover:bg-gray-100'
                          }`}
                        >
                          {prov.name || prov.code}
                        </button>
                      );
                    })}
                  </div>

                  {/* Horizontal Category Icon Boxes */}
                  {betnexSelectedProvider !== 'DIAMOND_LIVE' && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBetnexSelectedCategory('ALL');
                          setBetnexVisibleCount(36);
                        }}
                        className={`min-w-[86px] px-3 py-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors shrink-0 ${
                          betnexSelectedCategory === 'ALL'
                            ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                            : 'bg-[#0e0f07] border-white/80 text-white hover:border-[#f5cc2e]'
                        }`}
                      >
                        <LayoutGrid className="w-5 h-5" />
                        <span className="text-[11px] font-bold whitespace-nowrap">All</span>
                      </button>
                      {betnexActiveCategories.map((cat) => {
                        const IconComp = getBetnexCategoryIcon(cat.key);
                        const active = betnexSelectedCategory === cat.key;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => {
                              setBetnexSelectedCategory(cat.key);
                              setBetnexVisibleCount(36);
                            }}
                            className={`min-w-[92px] px-3 py-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors shrink-0 ${
                              active
                                ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                                : 'bg-[#0e0f07] border-white/80 text-white hover:border-[#f5cc2e]'
                            }`}
                          >
                            <IconComp className="w-5 h-5" />
                            <span className="text-[11px] font-bold whitespace-nowrap">
                              {cat.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {betnexLaunchError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                      {betnexLaunchError}
                    </div>
                  )}

                  {/* Clean Square Poster Grid */}
                  {(() => {
                    const q = betnexSearch.trim().toLowerCase();
                    const filteredDiamondTables = diamondCasinoGames.filter((tbl) =>
                      !q
                        ? true
                        : tbl.name.toLowerCase().includes(q) ||
                          (tbl.category || '').toLowerCase().includes(q) ||
                          (tbl.provider || '').toLowerCase().includes(q)
                    );
                    const filteredRecent = recentCasinoGames.filter((g) => {
                      const matchesSearch =
                        !q ||
                        g.name.toLowerCase().includes(q) ||
                        (g.category || '').toLowerCase().includes(q) ||
                        (g.providerName || g.provider).toLowerCase().includes(q);
                      const matchesCat =
                        betnexSelectedCategory === 'ALL' ||
                        (g.category || g.type || 'Slots').toLowerCase() ===
                          betnexSelectedCategory.toLowerCase();
                      return matchesSearch && matchesCat;
                    });

                    if (betnexSelectedProvider === 'DIAMOND_LIVE') {
                      if (filteredDiamondTables.length === 0) {
                        return (
                          <div className="rounded-xl bg-[#14120a] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                            No live tables matched your search.
                          </div>
                        );
                      }
                      return (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                          {filteredDiamondTables.map((tbl) => (
                            <button
                              key={`dm-cas-${tbl.gType}-${tbl.gmid}`}
                              type="button"
                              onClick={() => setActiveDiamondTable(tbl)}
                              className="group relative aspect-square rounded-lg overflow-hidden bg-[#1a1c0f] border border-white/15 hover:border-[#f5cc2e] transition-all"
                              title={tbl.name}
                            >
                              {tbl.thumbnail ? (
                                <img
                                  src={tbl.thumbnail}
                                  alt={tbl.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[#f5cc2e]/80">
                                  <Dice5 className="w-6 h-6" />
                                  <span className="text-[10px] font-bold text-white line-clamp-2">{tbl.name}</span>
                                </div>
                              )}
                              <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[8px] font-extrabold uppercase">
                                LIVE
                              </span>
                            </button>
                          ))}
                        </div>
                      );
                    }

                    if (betnexSelectedProvider === 'RECENT') {
                      if (filteredRecent.length === 0) {
                        return (
                          <div className="rounded-xl bg-[#14120a] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                            No recently played games yet.
                          </div>
                        );
                      }
                      return (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                          {filteredRecent.map((game) => (
                            <button
                              key={`rec-${game.provider}-${game.id}`}
                              type="button"
                              disabled={betnexLaunching}
                              onClick={() => void handleLaunchBetnexGame(game)}
                              className="group relative aspect-square rounded-lg overflow-hidden bg-[#1a1c0f] border border-white/15 hover:border-[#f5cc2e] transition-all"
                              title={game.name}
                            >
                              {game.img ? (
                                <img
                                  src={game.img}
                                  alt={game.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[#f5cc2e]/70">
                                  <Dice5 className="w-6 h-6" />
                                  <span className="text-[10px] font-bold text-white line-clamp-2">{game.name}</span>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      );
                    }

                    if (betnexGamesLoading && filteredDiamondTables.length === 0) {
                      return (
                        <div className="rounded-xl bg-[#14120a] border border-white/10 p-8 text-center text-xs text-[#c7bfa2]">
                          Loading live games...
                        </div>
                      );
                    }

                    const canonName = (raw: string) =>
                      raw
                        .toLowerCase()
                        .replace(/\bmac\s*88\b/g, '')
                        .replace(/\blive\b/g, '')
                        .replace(/[^a-z0-9]/g, '');
                    const showDiamondInline =
                      betnexSelectedProvider === 'ALL' &&
                      betnexSelectedCategory === 'ALL' &&
                      filteredDiamondTables.length > 0;
                    const diamondKeys = new Set(
                      showDiamondInline
                        ? filteredDiamondTables.map((tbl) => canonName(tbl.name || '')).filter(Boolean)
                        : []
                    );
                    const uniqueBetnexInlineGames = showDiamondInline
                      ? filteredBetnexGames.filter((g) => {
                          const ck = canonName(g.name || '');
                          return !ck || !diamondKeys.has(ck);
                        })
                      : filteredBetnexGames;
                    const showBetnexInline = betnexConfigured && uniqueBetnexInlineGames.length > 0;

                    if (!showDiamondInline && !showBetnexInline) {
                      return (
                        <div className="rounded-xl bg-[#14120a] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                          {!betnexConfigured
                            ? 'Live casino games are currently being connected. Please check back shortly.'
                            : 'No casino games matched your selected category or search.'}
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                          {showDiamondInline &&
                            filteredDiamondTables.map((tbl) => (
                              <button
                                key={`dm-all-${tbl.gType}-${tbl.gmid}`}
                                type="button"
                                onClick={() => setActiveDiamondTable(tbl)}
                                className="group relative aspect-square rounded-lg overflow-hidden bg-[#1a1c0f] border border-white/15 hover:border-[#f5cc2e] transition-all"
                                title={tbl.name}
                              >
                                {tbl.thumbnail ? (
                                  <img
                                    src={tbl.thumbnail}
                                    alt={tbl.name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[#f5cc2e]/80">
                                    <Dice5 className="w-6 h-6" />
                                    <span className="text-[10px] font-bold text-white line-clamp-2">{tbl.name}</span>
                                  </div>
                                )}
                                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[8px] font-extrabold uppercase">
                                  LIVE
                                </span>
                              </button>
                            ))}

                          {showBetnexInline &&
                            uniqueBetnexInlineGames.slice(0, betnexVisibleCount).map((game) => (
                              <button
                                key={`${game.provider}-${game.id}`}
                                type="button"
                                disabled={betnexLaunching}
                                onClick={() => void handleLaunchBetnexGame(game)}
                                className="group relative aspect-square rounded-lg overflow-hidden bg-[#1a1c0f] border border-white/15 hover:border-[#f5cc2e] transition-all"
                                title={game.name}
                              >
                                {game.img ? (
                                  <img
                                    src={game.img}
                                    alt={game.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1 text-[#f5cc2e]/70">
                                    <Dice5 className="w-6 h-6" />
                                    <span className="text-[10px] font-bold text-white line-clamp-2">{game.name}</span>
                                  </div>
                                )}
                              </button>
                            ))}
                        </div>

                        {showBetnexInline && uniqueBetnexInlineGames.length > betnexVisibleCount && (
                          <div className="flex justify-center pt-1">
                            <button
                              type="button"
                              onClick={() => setBetnexVisibleCount((c) => c + 36)}
                              className="px-5 py-2 rounded-lg bg-[#241f0c] hover:bg-[#332c11] border border-[#f5cc2e]/45 text-[#f5cc2e] text-xs font-bold"
                            >
                              Show More ({uniqueBetnexInlineGames.length - betnexVisibleCount})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </section>
              ) : activeBottomTab === 'home' && selectedSport === 'all' ? (
                <>
                  {/* BETNEX Live Casino Category Preview Sections on Home */}
                  {betnexLaunchError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-2">
                      <span>{betnexLaunchError}</span>
                      <button
                        type="button"
                        onClick={() => setBetnexLaunchError('')}
                        className="text-rose-200 hover:text-white shrink-0"
                        aria-label="Dismiss error"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  {(() => {
                    const homeCanon = (raw: string) =>
                      raw
                        .toLowerCase()
                        .replace(/\bmac\s*88\b/g, '')
                        .replace(/\blive\b/g, '')
                        .replace(/[^a-z0-9]/g, '');

                    // Strictly deduplicate games on main page so every game appears only once
                    const seenNames = new Set<string>();
                    type HomeGameItem = {
                      key: string;
                      name: string;
                      thumbnail?: string;
                      gType?: string;
                      isDiamond: boolean;
                      category?: string;
                      raw: any;
                    };
                    const dedupedGames: HomeGameItem[] = [];

                    // 1. Surface Aviator directly from provider list (Betnex / Spribe catalog)
                    const aviatorFromProvider =
                      homeCasinoShowcase.find((g) => (g.name || '').toLowerCase().includes('aviator')) ||
                      betnexGames.find((g) => (g.name || '').toLowerCase().includes('aviator'));
                    if (aviatorFromProvider) {
                      const ck = homeCanon(aviatorFromProvider.name || '');
                      seenNames.add(ck);
                      dedupedGames.push({
                        key: `bx-${aviatorFromProvider.provider}-${aviatorFromProvider.id}`,
                        name: aviatorFromProvider.name,
                        thumbnail: aviatorFromProvider.img,
                        isDiamond: false,
                        category: aviatorFromProvider.category || 'Crash',
                        raw: aviatorFromProvider,
                      });
                    }

                    // 2. Add genuine Diamond live tables from the real Diamond API
                    for (const tbl of diamondCasinoGames) {
                      const ck = homeCanon(tbl.name || '');
                      if (!ck || seenNames.has(ck)) continue;
                      seenNames.add(ck);
                      dedupedGames.push({
                        key: `dm-${tbl.gType}-${tbl.gmid}`,
                        name: tbl.name,
                        thumbnail: tbl.thumbnail,
                        gType: tbl.gType,
                        isDiamond: true,
                        category: tbl.category || 'Live Casino',
                        raw: tbl,
                      });
                    }

                    // 3. Add genuine provider games from Betnex showcase (slots, live, table)
                    if (betnexConfigured) {
                      for (const g of homeCasinoShowcase) {
                        const ck = homeCanon(g.name || '');
                        if (!ck || seenNames.has(ck)) continue;
                        seenNames.add(ck);
                        dedupedGames.push({
                          key: `bx-${g.provider}-${g.id}`,
                          name: g.name,
                          thumbnail: g.img,
                          isDiamond: false,
                          category: g.category || g.type || 'Slots',
                          raw: g,
                        });
                      }
                    }

                    // Unified click handler: if Diamond live table, open Diamond stream; else launch provider game directly!
                    const handleHomeGameClick = (item: HomeGameItem) => {
                      if (item.isDiamond) {
                        setActiveDiamondTable(item.raw);
                        return;
                      }
                      void handleLaunchBetnexGame(item.raw);
                    };

                    return (
                      <div className="space-y-2">
                        {/* POPULAR LIVE CASINO & SLOTS (SINGLE DEDUPLICATED GRID) */}
                        {dedupedGames.length > 0 && (
                          <section className="space-y-1">
                            <div className="bg-[#00685b] text-white px-2.5 py-1.5 flex items-center justify-between">
                              <span className="text-sm font-extrabold uppercase tracking-wide">
                                LIVE CASINO &amp; SLOTS
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBetnexSelectedProvider('ALL');
                                  setBetnexSelectedCategory('ALL');
                                  setBetnexSearch('');
                                  setActiveBottomTab('casino');
                                }}
                                className="text-[11px] font-bold text-[#f5cc2e] hover:underline"
                              >
                                View All ({dedupedGames.length}) →
                              </button>
                            </div>
                            <div className="grid grid-cols-4 gap-0.5 sm:gap-1">
                              {dedupedGames.slice(0, 32).map((item) => {
                                const isLive = item.isDiamond || (item.category && /live/i.test(item.category));
                                const isHot = item.name.toLowerCase().includes('aviator');
                                return (
                                  <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => handleHomeGameClick(item)}
                                    className="group flex flex-col overflow-hidden bg-[#1e1a0d]"
                                    title={item.name}
                                  >
                                    <div className="relative aspect-square w-full overflow-hidden bg-[#18150c]">
                                      {item.thumbnail ? (
                                        <img
                                          src={item.thumbnail}
                                          alt={item.name}
                                          loading="lazy"
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center text-[#f5cc2e]/80">
                                          <Dice5 className="w-6 h-6" />
                                          <span className="text-[9px] font-bold text-white line-clamp-2 mt-0.5">
                                            {item.name}
                                          </span>
                                        </div>
                                      )}
                                      {isLive ? (
                                        <span className="absolute top-1 right-1 px-1 py-[1px] rounded bg-rose-600 text-white text-[8px] font-extrabold uppercase shadow-sm">
                                          LIVE
                                        </span>
                                      ) : isHot ? (
                                        <span className="absolute top-1 right-1 px-1 py-[1px] rounded bg-emerald-600 text-white text-[8px] font-extrabold uppercase shadow-sm">
                                          HOT
                                        </span>
                                      ) : null}
                                    </div>
                                    <div className="bg-[#4b451f] text-white text-[9.5px] font-bold uppercase text-center px-1 py-1 truncate w-full">
                                      {item.name}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </section>
                        )}
                      </div>
                    );
                  })()}

                  {/* Support WhatsApp Banner + 100% Safe SSL Footer (Matching image_6489ec29.png) */}
                  <section className="space-y-4 pt-2">
                    <div className="rounded-xl bg-[#8d7622] border border-[#f5cc2e]/40 p-5 text-center space-y-3">
                      <p className="font-display font-bold text-base sm:text-lg text-white leading-snug">
                        Need help? Our 24/7 support team
                        <br />
                        is here for you anytime!
                      </p>
                      <div className="flex flex-col items-center gap-3">
                        <a
                          href={effectiveNeedHelpWhatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white text-[#15803d] shadow-md hover:scale-105 transition-transform"
                          aria-label="WhatsApp Support"
                        >
                          <MessageCircle className="w-5 h-5 fill-current" />
                        </a>
                        <div className="flex items-center justify-center gap-3">
                          <a
                            href={effectiveInstagramHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white text-[#E4405F] shadow-md hover:scale-105 transition-transform"
                            aria-label="Instagram"
                            title="Instagram"
                          >
                            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                            </svg>
                          </a>
                          <a
                            href={effectiveTelegramHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white text-[#0088cc] shadow-md hover:scale-105 transition-transform"
                            aria-label="Telegram"
                            title="Telegram"
                          >
                            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
                              <path d="M21.9 4.6a1 1 0 0 0-1.07-.17L2.68 11.6a1 1 0 0 0 .06 1.88l4.53 1.49 1.75 5.4a1 1 0 0 0 1.69.36l2.58-2.67 4.44 3.25a1 1 0 0 0 1.56-.6l2.9-14.94a1 1 0 0 0-.29-1.17ZM9.7 14.37l-.72 3.1-.95-2.94 8.92-6.5-7.25 6.34Z" />
                            </svg>
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#121008] border border-white/10 p-4 flex items-center gap-4">
                      <div className="px-3 py-2 rounded-lg bg-[#16a34a] text-white flex items-center gap-1.5 font-display font-black text-xs tracking-wider uppercase shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                        <span>SECURE</span>
                      </div>
                      <div>
                        <div className="font-display font-bold text-base text-white">100% Safe</div>
                        <p className="text-xs text-[#c7bfa2]">
                          Your data is safe with encrypted SSL protection.
                        </p>
                      </div>
                    </div>
                  </section>
                </>
              ) : null}
            </>
          )}
        </main>
      </div>
      </>
      )}

      {/* On-Demand Place Bet Panel (Classic Back/Lay layout with SDM Header & Live Runner Profit Projection) */}
      {betSlip && (() => {
        const isLay = betSlip.side === 'LAY';
        const isFancy = betSlip.marketType === 'FANCY';
        const slipRunners =
          betSlip.marketRunners && betSlip.marketRunners.length > 0
            ? betSlip.marketRunners
            : betSlip.marketType === 'BM'
            ? betSlip.match.bmRunners && betSlip.match.bmRunners.length > 0
              ? betSlip.match.bmRunners
              : getBookmakerRunners(betSlip.match)
            : betSlip.match.runners;
        const slipBook =
          !isFancy
            ? computeMatchRunnerBook(
                betSlip.match,
                betSlip.marketType === 'BM' ? 'BM' : 'MO',
                true,
                slipRunners,
                betSlip.marketId
              )
            : null;
        const getExchangeTick = (val: number, dir: 1 | -1): number => {
          const v = Number(val) || 1.01;
          const ref = dir === -1 ? v - 0.0001 : v;
          const step =
            ref < 2 ? 0.01 :
            ref < 3 ? 0.02 :
            ref < 4 ? 0.05 :
            ref < 6 ? 0.1 :
            ref < 10 ? 0.2 :
            ref < 20 ? 0.5 : 1;
          const next = Math.max(1.01, Math.round((v + dir * step) * 100) / 100);
          return next;
        };
        const isBmBhavSlip = isBmBhavMarket(betSlip.marketType, undefined, betSlip.marketTitle);
        const stepOdds = (dir: 1 | -1) => {
          if (isFancy) return;
          if (isBmBhavSlip) {
            setBetSlip((prev) => {
              if (!prev) return null;
              const nextBhav = Math.max(1, Math.round((prev.odds - 1) * 100) + dir);
              return { ...prev, odds: Math.round((1 + nextBhav / 100) * 1000) / 1000 };
            });
            return;
          }
          setBetSlip((prev) => (prev ? { ...prev, odds: getExchangeTick(prev.odds, dir) } : null));
        };

        const slipMinStake = betSlip.minStake && betSlip.minStake >= 100 ? betSlip.minStake : 100;
        const slipMaxStake = betSlip.maxStake && betSlip.maxStake > 0 ? betSlip.maxStake : 0;
        const slipLimitBad =
          stake > 0 && (stake < slipMinStake || (slipMaxStake > 0 && stake > slipMaxStake));

        return (
          <div className="fixed inset-x-0 bottom-14 lg:bottom-4 lg:inset-x-auto lg:right-5 lg:w-[420px] z-40 rounded-t-lg lg:rounded-lg overflow-hidden shadow-2xl border border-[#f5cc2e]/45 max-h-[82dvh] overflow-y-auto">
            {/* SDM Obsidian & Gold Header Bar */}
            <div className="bg-[#252110] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#f5cc2e]/30">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[14px] font-extrabold tracking-wide text-[#f5cc2e]">
                  Place Bet
                </span>
                <span className="text-[11px] font-bold text-[#e5dec2] tabular-nums truncate">
                  Min: {slipMinStake.toLocaleString()}
                  {slipMaxStake > 0 ? ` · Max: ${slipMaxStake.toLocaleString()}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBetSlip(null)}
                aria-label="Close Place Bet"
                className="p-1 rounded text-white/90 hover:text-[#f5cc2e] hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Classic Back (Blue) / Lay (Pink) Body */}
            <div className={`${isLay ? 'bg-[#faa9ba]' : 'bg-[#72bbef]'} px-2.5 pt-2 pb-2.5 space-y-2 text-[#14120a]`}>
              {/* Runner Title + Live Profit */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[13.5px] font-extrabold text-[#14120a] truncate">
                  {betSlip.runner.name}
                </span>
                <span className="text-[13px] font-bold text-[#14120a] shrink-0 tabular-nums">
                  Profit:{' '}
                  <span className="font-mono font-extrabold">
                    {potentialProfit > 0 ? potentialProfit.toLocaleString() : '0'}
                  </span>
                </span>
              </div>

              {/* Inner Controls Card: Odds / Amount + 8 Quick-Stake Buttons + 4 Action Buttons */}
              <div className="bg-white/35 rounded p-2 space-y-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="text-[12px] font-bold text-[#14120a] text-center mb-1">
                      Odds
                    </div>
                    <div className="flex items-stretch h-10">
                      <button
                        type="button"
                        disabled={isFancy}
                        onClick={() => stepOdds(-1)}
                        aria-label="Decrease odds"
                        className="w-9 bg-[#364152] hover:bg-[#252110] hover:text-[#f5cc2e] text-white font-black text-base rounded-l flex items-center justify-center disabled:opacity-45 shrink-0 transition-colors"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        step={isBmBhavSlip ? '1' : '0.01'}
                        min={isBmBhavSlip ? '1' : '1.01'}
                        readOnly={isFancy}
                        value={
                          isBmBhavSlip
                            ? Math.round((betSlip.odds - 1) * 1000) / 10
                            : betSlip.odds
                        }
                        onChange={(e) => {
                          if (isFancy) return;
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val > 0) {
                            setBetSlip((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    odds: isBmBhavSlip
                                      ? Math.round((1 + val / 100) * 1000) / 1000
                                      : Math.round(val * 100) / 100,
                                  }
                                : null
                            );
                          }
                        }}
                        className="w-full min-w-0 bg-white border-y border-slate-400 text-center font-mono font-extrabold text-[14px] text-[#14120a] tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isFancy}
                        onClick={() => stepOdds(1)}
                        aria-label="Increase odds"
                        className="w-9 bg-[#364152] hover:bg-[#252110] hover:text-[#f5cc2e] text-white font-black text-base rounded-r flex items-center justify-center disabled:opacity-45 shrink-0 transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-[#14120a] text-center mb-1">
                      Amount
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      placeholder="0"
                      value={stake > 0 ? stake : ''}
                      onChange={(e) => setStake(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full h-10 px-2.5 rounded bg-white border border-slate-400 text-center font-mono font-extrabold text-[14px] text-[#14120a] tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#252110]"
                    />
                  </div>
                </div>

                {/* 4x2 Additive Quick-Stake Buttons */}
                <div className="grid grid-cols-4 gap-1.5">
                  {effectiveButtonValues.slice(0, 8).map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setStake((prev) => (Number.isFinite(prev) ? prev : 0) + amt)}
                      className="min-h-[38px] rounded bg-[#434f63] hover:bg-[#252110] hover:text-[#f5cc2e] active:scale-[0.98] text-white text-[12.5px] font-mono font-extrabold tabular-nums transition-colors"
                    >
                      +{amt >= 1000 ? `${amt / 1000}k` : amt}
                    </button>
                  ))}
                </div>

                {slipLimitBad && (
                  <div className="text-[11px] font-extrabold text-rose-900 bg-rose-100/90 border border-rose-300 rounded px-2 py-1 text-center tabular-nums">
                    {stake < slipMinStake
                      ? `Minimum bet limit: ${slipMinStake.toLocaleString()}`
                      : `Maximum bet limit: ${slipMaxStake.toLocaleString()}`}
                  </div>
                )}

                {/* 4-Column Action Row: Clear | Edit | Reset | Place Bet */}
                <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStake(0);
                      setBetFeedback(null);
                    }}
                    className="min-h-[40px] rounded text-[#0b4fd6] hover:text-[#08389b] underline text-[13px] font-extrabold flex items-center justify-center transition-colors"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setButtonValuesDraft(effectiveButtonValues);
                      setButtonValuesMsg(null);
                      setClientToolModal('buttonValues');
                    }}
                    className="min-h-[40px] rounded bg-[#007a8c] hover:bg-[#006170] text-white text-[13px] font-extrabold flex items-center justify-center shadow-sm transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStake(0);
                      setBetSlip((prev) => (prev ? { ...prev, odds: prev.initialOdds } : null));
                      setBetFeedback(null);
                    }}
                    className="min-h-[40px] rounded bg-[#c8102e] hover:bg-[#a60c25] text-white text-[13px] font-extrabold flex items-center justify-center shadow-sm transition-colors"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={betSubmitting || stake < slipMinStake || (slipMaxStake > 0 && stake > slipMaxStake)}
                    onClick={handlePlaceBet}
                    className="min-h-[40px] rounded bg-[#4f9a38] hover:bg-[#3f822b] disabled:opacity-65 disabled:cursor-not-allowed text-white text-[13px] font-extrabold flex items-center justify-center whitespace-nowrap shadow-sm transition-colors"
                  >
                    {betSubmitting ? 'Sending...' : 'Place Bet'}
                  </button>
                </div>
              </div>

              {/* Bottom Live Runner Profit / Loss Preview Box */}
              <div className="bg-white/35 rounded px-2.5 py-2 space-y-1.5">
                {isFancy ? (
                  <>
                    <div className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#14120a] tabular-nums">
                      <span className="truncate">
                        If {isLay ? 'NO (Pass)' : 'YES (Pass)'}
                      </span>
                      <span className={stake > 0 ? 'text-emerald-800 font-mono font-extrabold' : 'text-slate-600 font-mono'}>
                        {stake > 0 ? `+${potentialProfit.toLocaleString()}` : '0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#14120a] tabular-nums">
                      <span className="truncate">
                        If {isLay ? 'YES (Loss)' : 'NO (Loss)'}
                      </span>
                      <span className={stake > 0 ? 'text-rose-800 font-mono font-extrabold' : 'text-slate-600 font-mono'}>
                        {stake > 0 ? `-${liability.toLocaleString()}` : '0'}
                      </span>
                    </div>
                  </>
                ) : (
                  slipRunners.map((r) => {
                    const pos = slipBook ? slipBook[r.name] : { current: 0, projected: 0 };
                    const hasCurr = pos.current !== 0;
                    const hasStake = stake > 0;
                    return (
                      <div
                        key={`slip-pos-${r.selectionId || r.name}`}
                        className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#14120a] tabular-nums"
                      >
                        <span className="truncate">{r.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[12px]">
                          {hasCurr && (
                            <span className={pos.current >= 0 ? 'text-emerald-800 font-extrabold' : 'text-rose-800 font-extrabold'}>
                              {pos.current >= 0 ? `+${pos.current.toLocaleString()}` : pos.current.toLocaleString()}
                            </span>
                          )}
                          {hasStake && (
                            <>
                              {hasCurr && <span className="text-[#14120a] font-bold">→</span>}
                              <span className={pos.projected >= 0 ? 'text-emerald-800 font-black' : 'text-rose-800 font-black'}>
                                {pos.projected >= 0 ? `+${pos.projected.toLocaleString()}` : pos.projected.toLocaleString()}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {betFeedback && (
                <div
                  className={`px-2.5 py-1.5 rounded text-xs font-bold ${
                    betFeedback.type === 'ok'
                      ? 'bg-emerald-900/90 text-emerald-100'
                      : 'bg-rose-900/90 text-rose-100'
                  }`}
                >
                  {betFeedback.text}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Mobile Bottom Navigation Bar */}
      {!activeBetnexSession && (
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#2c2711] border-t border-[#f5cc2e]/25 grid grid-cols-5 items-center text-[11px]">
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab('sportsbook');
            setSelectedSport('all');
            setSelectedMatchId(null);
          }}
          className={`flex flex-col items-center justify-center h-full gap-0.5 ${
            activeBottomTab === 'sportsbook' ? 'text-[#38bdf8] border-t-2 border-[#f5cc2e]' : 'text-[#e5dec2]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Sportsbook</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab('inplay');
            setSelectedSport('inplay');
            setSelectedMatchId(null);
          }}
          className={`flex flex-col items-center justify-center h-full gap-0.5 ${
            activeBottomTab === 'inplay' ? 'text-[#38bdf8] border-t-2 border-[#f5cc2e]' : 'text-[#e5dec2]'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>In-play</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab('home');
            setSelectedSport('all');
            setSelectedMatchId(null);
          }}
          className={`flex flex-col items-center justify-center h-full gap-0.5 ${
            activeBottomTab === 'home' ? 'text-[#38bdf8] border-t-2 border-[#f5cc2e]' : 'text-[#e5dec2]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab('casino');
            setSelectedMatchId(null);
          }}
          className={`flex flex-col items-center justify-center h-full gap-0.5 ${
            activeBottomTab === 'casino' ? 'text-[#38bdf8] border-t-2 border-[#f5cc2e]' : 'text-[#e5dec2]'
          }`}
        >
          <Dice5 className="w-4 h-4" />
          <span>Casino</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveBottomTab('preferences')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 ${
            activeBottomTab === 'preferences' ? 'text-[#38bdf8] border-t-2 border-[#f5cc2e]' : 'text-[#e5dec2]'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Preferences</span>
        </button>
      </nav>
      )}

      {/* Slide-out Navigation Drawer (Client Sports & Wallet Only — Zero Admin Links) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#14120a] border-r border-[#f5cc2e]/25 h-full flex flex-col justify-between p-4 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <WinzillLogo />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-bold text-[#f5cc2e] uppercase tracking-wider px-2 pb-1">
                  Sports & Casino
                </div>
                {enabledSports.map((s) => (
                  <button
                    key={s.sport}
                    type="button"
                    onClick={() => {
                      if (activeBetnexSession) {
                        setActiveBetnexSession(null);
                        void onRefreshClientData();
                      }
                      if (s.sport === 'casino' || s.sport === 'fantasy') {
                        setActiveBottomTab('casino');
                      } else {
                        setSelectedSport(s.sport);
                        setActiveBottomTab('sportsbook');
                      }
                      setDrawerOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-[#e5dec2] hover:bg-[#2a240e] hover:text-white transition-colors"
                  >
                    <span>{s.label}</span>
                    <ChevronDown className="w-3.5 h-3.5 -rotate-90 opacity-60" />
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2">
              {clientAccount ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setDwStatusMsg(null);
                      setDwModalOpen('DEPOSIT');
                    }}
                    className="py-2.5 px-3 rounded-lg bg-[#16a34a] text-white text-xs font-bold"
                  >
                    Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setDwStatusMsg(null);
                      setDwModalOpen('WITHDRAW');
                    }}
                    className="py-2.5 px-3 rounded-lg bg-[#f97316] text-white text-xs font-bold"
                  >
                    Withdraw
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setAuthModalMode('signup');
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs font-bold"
                >
                  Create New Player ID
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Client Login / New ID Signup Modal */}
      {authModalMode === 'signup' && (
        <div className="fixed inset-0 z-50 bg-[#07111f]/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-[400px] my-auto space-y-4">
            {/* Top Centered Brand Logo */}
            <div className="flex justify-center">
              <div className="scale-125">
                <WinzillLogo />
              </div>
            </div>

            {/* Olive-Gold Sign Up Card */}
            <div className="relative rounded-2xl bg-[#272006]/95 border border-[#8e7832]/70 p-5 sm:p-6 shadow-2xl text-white space-y-4">
              <button
                type="button"
                aria-label="Close Sign Up"
                onClick={() => {
                  setAuthModalMode(null);
                  setPendingBetnexGame(null);
                }}
                className="absolute right-4 top-4 w-7 h-7 rounded-full bg-white text-[#14120a] flex items-center justify-center hover:bg-[#f5cc2e] transition-colors"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>

              <div className="text-center space-y-1 pt-1">
                <h3 className="font-display font-bold text-2xl text-white">Sign Up</h3>
                <p className="text-xs text-neutral-200 leading-relaxed max-w-[260px] mx-auto">
                  Create your account by following these simple steps.
                </p>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-white mb-1">
                    Username <span className="text-white">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value.replace(/\s+/g, '').toLowerCase())}
                    placeholder="Enter username"
                    className={`w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 ${
                      authUsernameCheck.status === 'taken' || authUsernameCheck.status === 'invalid'
                        ? 'ring-2 ring-rose-500 focus:ring-rose-500'
                        : authUsernameCheck.status === 'available'
                        ? 'ring-2 ring-emerald-500 focus:ring-emerald-500'
                        : 'focus:ring-[#f5cc2e]'
                    }`}
                  />
                  {authUsernameCheck.status === 'checking' && (
                    <p className="mt-1 text-[11px] text-[#f5cc2e]">Checking username availability...</p>
                  )}
                  {(authUsernameCheck.status === 'taken' || authUsernameCheck.status === 'invalid') && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-300">
                      {authUsernameCheck.message}
                    </p>
                  )}
                  {authUsernameCheck.status === 'available' && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-300">
                      Username is available
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1">
                    Password <span className="text-white">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={authShowPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Enter Password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                    />
                    <button
                      type="button"
                      onClick={() => setAuthShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-950"
                    >
                      {authShowPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white mb-1">
                    Campaign Code
                  </label>
                  <input
                    type="text"
                    value={authBranchCode}
                    onChange={(e) => setAuthBranchCode(e.target.value)}
                    placeholder="Enter Campaign Code"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                  />
                </div>

                {/* Mandatory SMS / Text OTP Verification Box */}
                <div className="rounded-xl border-2 border-[#0284c7] bg-[#161a1d]/75 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Smartphone className="w-3.5 h-3.5 text-[#f5cc2e]" />
                      <span>Mobile Verification via SMS OTP *</span>
                    </span>
                    <span className="text-[10.5px] font-bold uppercase tracking-wide text-emerald-300">
                      Text SMS Only
                    </span>
                  </div>

                  {/* Country Code + Mobile Input + Send OTP Button */}
                  <div className="flex items-center rounded-lg bg-white p-1 gap-1">
                    <select
                      aria-label="Country Code"
                      value={authCountryCode}
                      onChange={(e) => {
                        setAuthCountryCode(e.target.value);
                        setAuthOtpSent(false);
                        setAuthOtpCode('');
                        setAuthOtpStatus('');
                      }}
                      className="bg-transparent text-slate-900 text-xs font-bold pl-1.5 pr-1 py-1.5 border-r border-slate-200 focus:outline-none"
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+1">🇺🇸 +1</option>
                    </select>
                    <input
                      type="tel"
                      required
                      value={authPhone}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/\D/g, '').slice(0, authCountryCode === '+91' ? 10 : 15);
                        setAuthPhone(clean);
                        if (authOtpSent) {
                          setAuthOtpSent(false);
                          setAuthOtpCode('');
                          setAuthOtpStatus('');
                        }
                      }}
                      placeholder={authCountryCode === '+91' ? '10-digit mobile number' : 'Mobile number'}
                      className="flex-1 min-w-0 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={authOtpBusy || authPhoneCheck.status === 'taken' || authUsernameCheck.status === 'taken'}
                      onClick={handleSendSignupOtp}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        authOtpSent
                          ? 'bg-emerald-600 text-white'
                          : (authCountryCode === '+91' ? authPhone.replace(/\D/g, '').length === 10 : authPhone.replace(/\D/g, '').length >= 8)
                          ? 'bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a]'
                          : 'bg-[#c5bb8c] text-[#3a3318]'
                      }`}
                    >
                      {authOtpBusy ? 'Sending...' : authOtpSent ? 'Resend SMS' : 'Send OTP'}
                    </button>
                  </div>

                  {authPhoneCheck.status === 'checking' && (
                    <p className="text-[11px] text-[#f5cc2e]">Checking mobile number availability...</p>
                  )}
                  {authPhoneCheck.status === 'taken' && (
                    <p className="text-[11px] font-semibold text-rose-300">
                      {authPhoneCheck.message}
                    </p>
                  )}
                  {authPhoneCheck.status === 'available' && !authOtpSent && (
                    <p className="text-[11px] font-semibold text-emerald-300">
                      Mobile number available — click Send OTP to verify
                    </p>
                  )}

                  {authOtpSent && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                        <span>{authOtpStatus || 'SMS OTP sent to your mobile number'}</span>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={6}
                        value={authOtpCode}
                        onChange={(e) => setAuthOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 4-digit SMS OTP"
                        className="w-full px-3 py-2 rounded-lg bg-white text-slate-900 font-mono text-sm tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-[#22c55e]"
                      />
                    </div>
                  )}
                </div>

                <div className="text-center text-xs text-white pt-0.5">
                  Have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('login');
                      setAuthError('');
                    }}
                    className="underline font-bold hover:text-[#f5cc2e]"
                  >
                    Sign in
                  </button>
                </div>

                {authError && (
                  <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200 text-center">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    authLoading ||
                    authUsernameCheck.status === 'taken' ||
                    authUsernameCheck.status === 'invalid' ||
                    authPhoneCheck.status === 'taken'
                  }
                  className={`w-full py-3 rounded-lg font-extrabold text-sm tracking-wider uppercase transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                    authOtpSent &&
                    /^\d{4,6}$/.test(authOtpCode.trim()) &&
                    authUsername.trim() &&
                    authUsernameCheck.status !== 'taken' &&
                    authUsernameCheck.status !== 'invalid' &&
                    authPhoneCheck.status !== 'taken' &&
                    authPassword.length >= 6
                      ? 'bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a]'
                      : 'bg-[#7f702d] hover:bg-[#938236] text-[#14120a]'
                  }`}
                >
                  {authLoading ? 'CREATING ID...' : 'SIGN UP'}
                </button>
              </form>
            </div>

            {/* Footer WhatsApp Follow + Support Number + 18+ Disclaimer */}
            <div className="text-center space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-center gap-4">
                <a
                  href={effectiveFollowWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 hover:from-emerald-300 hover:via-emerald-500 hover:to-emerald-600 text-white border border-emerald-300/60 border-b-4 border-b-emerald-950 shadow-[0_8px_20px_rgba(16,185,129,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] active:translate-y-0.5 active:border-b-2 text-xs font-extrabold uppercase tracking-wider transition-all"
                >
                  <span className="w-6 h-6 rounded-full bg-white text-emerald-700 shadow-inner flex items-center justify-center shrink-0">
                    <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                    CONTACT FOR MANUAL NEW ID
                  </span>
                </a>
                {effectiveSupportTelHref && (
                  <a
                    href={effectiveSupportTelHref}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f5cc2e] hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{effectiveSupportPhone}</span>
                  </a>
                )}
              </div>
              <p className="text-[11px] text-neutral-300 leading-relaxed px-2">
                Disclaimer: Please note that Gambling involves a financial risk and could be addictive
                over time if not practised within limits. Only 18+ people should use the services and
                should use it responsibly. Players should be aware of any financial risk and govern
                themselves accordingly.
              </p>
            </div>
          </div>
        </div>
      )}

      {authModalMode === 'login' && (() => {
        const shareApkUrl = safeApkHref
          ? safeApkHref.startsWith('/')
            ? `${activeShareOrigin}${safeApkHref}`
            : safeApkHref
          : activeShareOrigin;
        const shareText = `Play & Win on ${bootstrap.siteName || 'WINZILLA BOOK'}! Download our App / Join Live: ${shareApkUrl}`;
        const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

        return (
          <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#1a0d2e] via-[#1f1136] to-[#120922] flex flex-col items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-[400px] my-auto space-y-3.5 py-3">
              {/* Top Centered Brand Logo */}
              <div className="flex justify-center">
                <div className="scale-125">
                  <WinzillLogo />
                </div>
              </div>

              {/* Olive-Gold Sign In Card with Cyan-Accent Frame */}
              <div className="rounded-2xl bg-[#292107]/95 border-2 border-[#0ea5e9]/80 shadow-2xl text-white overflow-hidden">
                <div className="p-5 sm:p-6 space-y-4">
                  {/* Top Bar: Back + Demo Login inside Login Screen Only */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalMode(null);
                        setPendingBetnexGame(null);
                        setLoginForgotOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-white hover:text-[#f5cc2e] transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>

                    <button
                      type="button"
                      disabled={demoLoginLoading}
                      onClick={handleDemoLogin}
                      className="px-4 py-1.5 rounded-full bg-[#f5cc2e] hover:bg-[#e5bd20] text-[#14120a] font-bold text-xs transition-colors"
                    >
                      {demoLoginLoading ? 'Opening Demo...' : 'Demo Login'}
                    </button>
                  </div>

                  {/* Header */}
                  <div className="text-center space-y-1">
                    <h3 className="font-display font-bold text-2xl sm:text-[26px] text-white tracking-tight">
                      Sign in
                    </h3>
                    <p className="text-xs text-neutral-200">
                      Please enter your login details here.
                    </p>
                  </div>

                  {/* Sign In Form */}
                  <form onSubmit={handleAuthSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-white mb-1">
                        Username <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={authUsername}
                        onChange={(e) => setAuthUsername(e.target.value)}
                        placeholder="Username"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-white mb-1">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={authShowPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Password"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                        />
                        <button
                          type="button"
                          aria-label={authShowPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setAuthShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                        >
                          {authShowPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setLoginForgotOpen((v) => !v)}
                        className="text-xs text-white underline hover:text-[#f5cc2e] transition-colors"
                      >
                        Forgot Username/Password?
                      </button>
                    </div>

                    {loginForgotOpen && (
                      <div className="p-2.5 rounded-lg bg-black/35 border border-[#f5cc2e]/40 text-[11px] text-[#efe8ce] space-y-1.5">
                        <p>
                          Need ID or password reset? Message our official support desk on WhatsApp for instant verification.
                        </p>
                        <a
                          href={effectiveSupportWhatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-bold text-[#22c55e] hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Reset via WhatsApp Support</span>
                        </a>
                      </div>
                    )}

                    {authError && (
                      <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200 text-center">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-2.5 rounded-full bg-[#927d32] hover:bg-[#a8903a] text-white font-extrabold text-sm tracking-wider uppercase shadow transition-colors"
                    >
                      {authLoading ? 'SIGNING IN...' : 'LOGIN'}
                    </button>
                  </form>
                </div>

                <div className="border-t border-white/25 px-5 py-3 text-center text-xs text-neutral-200">
                  Don&apos;t have account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('signup');
                      setAuthError('');
                      setLoginForgotOpen(false);
                    }}
                    className="underline font-bold text-white hover:text-[#f5cc2e]"
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              {/* Action Buttons Below Card: Download .apk, Contact On WhatsApp, Share APK With Friends */}
              <div className="space-y-2.5 pt-0.5">
                {safeApkHref ? (
                  <a
                    href={safeApkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="w-full py-2.5 px-4 rounded-md bg-[#56b85c] hover:bg-[#49a74f] text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition-colors"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Download .apk</span>
                    <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleTriggerApkDownload}
                    className="w-full py-2.5 px-4 rounded-md bg-[#56b85c] hover:bg-[#49a74f] text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition-colors"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Download .apk</span>
                    <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}

                <a
                  href={effectiveContactWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-md bg-[#a68b2d] hover:bg-[#b89b34] text-white font-bold text-sm flex items-center justify-center gap-2 shadow transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Contact On WhatsApp</span>
                </a>

                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-md bg-transparent border border-[#a68b2d] hover:bg-[#a68b2d]/15 text-[#c7aa45] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share This APK With Friends</span>
                </a>
              </div>

              {/* Footer WhatsApp Follow */}
              <div className="text-center space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <a
                    href={effectiveFollowWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 hover:from-emerald-300 hover:via-emerald-500 hover:to-emerald-600 text-white border border-emerald-300/60 border-b-4 border-b-emerald-950 shadow-[0_8px_20px_rgba(16,185,129,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] active:translate-y-0.5 active:border-b-2 text-xs font-extrabold uppercase tracking-wider transition-all"
                  >
                    <span className="w-6 h-6 rounded-full bg-white text-emerald-700 shadow-inner flex items-center justify-center shrink-0">
                      <MessageCircle className="w-3.5 h-3.5 fill-current" />
                    </span>
                    <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                      CONTACT FOR MANUAL NEW ID
                    </span>
                  </a>
                  {effectiveSupportTelHref && (
                    <a
                      href={effectiveSupportTelHref}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f5cc2e] hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{effectiveSupportPhone}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dedicated Deposit-Only or Withdraw-Only Request Modal */}
      {dwModalOpen && clientAccount && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div
            className={`w-full max-w-md rounded-xl bg-[#1c190d] border p-5 space-y-4 my-auto ${
              dwModalOpen === 'DEPOSIT' ? 'border-emerald-500/45' : 'border-orange-500/45'
            }`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-white ${
                    dwModalOpen === 'DEPOSIT' ? 'bg-[#16a34a]' : 'bg-[#f97316]'
                  }`}
                >
                  {dwModalOpen === 'DEPOSIT' ? (
                    <PiggyBank className="w-4 h-4" />
                  ) : (
                    <HandCoins className="w-4 h-4" />
                  )}
                </span>
                <div>
                  <h3
                    className={`font-display font-bold text-lg ${
                      dwModalOpen === 'DEPOSIT' ? 'text-emerald-400' : 'text-orange-400'
                    }`}
                  >
                    {dwModalOpen === 'DEPOSIT' ? 'Deposit Chips' : 'Withdraw Chips'}
                  </h3>
                  <p className="text-[11px] text-[#c7bfa2]">
                    {dwModalOpen === 'DEPOSIT'
                      ? 'Request goes directly to your Master Dashboard for instant credit.'
                      : 'Request goes directly to your Master Dashboard for fast payout.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDwModalOpen(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitDwRequest} className="space-y-3 text-xs max-h-[65vh] overflow-y-auto pr-1">
              <div className="p-2.5 rounded-lg bg-[#14120a] border border-white/10 flex justify-between tabular-nums">
                <span className="text-[#c7bfa2]">Available Chips:</span>
                <strong className="font-mono text-[#f5cc2e]">{clientAccount.chips.toLocaleString()}</strong>
              </div>
              {dwModalOpen === 'WITHDRAW' && (() => {
                const resetMsg = encodeURIComponent(
                  `Hi, I forgot my Withdraw Password. Please reset it. Username: ${clientAccount.username}`
                );
                const baseWa = effectiveWithdrawPwResetHref || 'https://whatsapp.com';
                const sep = baseWa.includes('?') ? '&' : '?';
                const hasTextParam = /[?&]text=/i.test(baseWa);
                const waHref =
                  baseWa.includes('wa.me/') && !hasTextParam ? `${baseWa}${sep}text=${resetMsg}` : baseWa;
                return (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-[#121008] border border-rose-500/30 text-[10.5px] text-rose-300 space-y-0.5 leading-snug">
                      <div>1. This form is for withdrawing the amount from the main wallet only.</div>
                      <div>2. Bonus wallet amount cannot be withdrawn by this form.</div>
                      <div>3. Do not put Withdraw request without betting with deposit amount.</div>
                      <div>4. Multiple users using the same withdraw account will be blocked.</div>
                      <div>5. Maximum Withdraw time is 45 minutes, then complain on WhatsApp.</div>
                    </div>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 rounded-lg bg-[#9a6308] hover:bg-[#b2740a] text-white font-bold text-[10.5px] uppercase tracking-wide flex flex-col items-center justify-center gap-1 transition-colors"
                    >
                      <span>For Withdraw Password Related Issues Click Here</span>
                      <MessageCircle className="w-4 h-4 text-white" />
                    </a>
                  </div>
                );
              })()}
              {dwModalOpen === 'DEPOSIT' && (
                activePayment ? (
                  <div className="p-3 rounded-lg bg-[#121008] border border-emerald-500/35 space-y-2.5">
                    <div className="font-bold text-emerald-400 text-[11px] uppercase tracking-wide flex items-center justify-between gap-2">
                      <span>Send Payment to Deposit Desk ({clientAccount.branchName})</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                        Min {depositMinAmount.toLocaleString()}
                        {depositMaxAmount ? ` · Max ${depositMaxAmount.toLocaleString()}` : ''}
                      </span>
                    </div>
                    {activePaymentAccounts.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activePaymentAccounts.map((accItem, i) => (
                          <button
                            key={accItem.id || i}
                            type="button"
                            onClick={() => setSelectedPaymentIdx(i)}
                            className={`px-2 py-1 rounded font-bold text-[10px] border transition-colors ${
                              Math.min(selectedPaymentIdx, activePaymentAccounts.length - 1) === i
                                ? 'bg-[#f5cc2e] text-[#14120a] border-[#f5cc2e]'
                                : 'bg-white/5 text-white border-white/15 hover:bg-white/10'
                            }`}
                          >
                            {accItem.bankName || accItem.upiId || accItem.accountHolder || `Account ${i + 1}`}
                          </button>
                        ))}
                      </div>
                    )}
                    {activePayment.scannerImage && (
                      <div className="p-2.5 rounded-lg bg-white text-slate-900 flex flex-col items-center gap-1">
                        <img
                          src={activePayment.scannerImage}
                          alt="Deposit QR Scanner"
                          className="w-40 h-40 object-contain"
                        />
                        <span className="text-[10px] font-bold uppercase text-slate-700">
                          Scan &amp; Pay QR · {activePayment.accountHolder || activePayment.upiName || clientAccount.branchName}
                        </span>
                      </div>
                    )}
                    <div className="space-y-1.5 text-[11px]">
                      {activePayment.upiId && (
                        <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                          <div className="min-w-0">
                            <span className="text-[#b9b092]">UPI ID: </span>
                            <strong className="font-mono text-white">{activePayment.upiId}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyPaymentField('modal-upi', activePayment.upiId)}
                            className="px-2 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                          >
                            {copiedPaymentField === 'modal-upi' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                      {(activePayment.accountNumber || activePayment.ifscCode || activePayment.bankName || activePayment.accountHolder) && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                            <div className="min-w-0">
                              <span className="text-[#b9b092]">Account Number: </span>
                              <strong className="font-mono text-[#f5cc2e] break-all">{activePayment.accountNumber || '-'}</strong>
                            </div>
                            {activePayment.accountNumber && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('modal-acc', activePayment.accountNumber)}
                                className="px-2 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'modal-acc' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                            <div className="min-w-0">
                              <span className="text-[#b9b092]">IFSC Code: </span>
                              <strong className="font-mono text-[#f5cc2e] break-all">{activePayment.ifscCode || '-'}</strong>
                            </div>
                            {activePayment.ifscCode && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('modal-ifsc', activePayment.ifscCode)}
                                className="px-2 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'modal-ifsc' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                            <div className="min-w-0">
                              <span className="text-[#b9b092]">Bank Name: </span>
                              <strong className="text-white">{activePayment.bankName || '-'}</strong>
                            </div>
                            {activePayment.bankName && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('modal-bank', activePayment.bankName)}
                                className="px-2 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'modal-bank' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                            <div className="min-w-0">
                              <span className="text-[#b9b092]">Holder Name: </span>
                              <strong className="text-white">{activePayment.accountHolder || '-'}</strong>
                            </div>
                            {activePayment.accountHolder && (
                              <button
                                type="button"
                                onClick={() => copyPaymentField('modal-holder', activePayment.accountHolder)}
                                className="px-2 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold text-[10px] shrink-0"
                              >
                                {copiedPaymentField === 'modal-holder' ? 'Copied' : 'Copy'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {activePayment.note && (
                        <div className="text-emerald-300/90 leading-snug">{activePayment.note}</div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-[#121008] border border-amber-500/35 text-amber-200 text-[11px]">
                    Deposit Bank / UPI / QR Scanner is not active in Dashboard Desk ({clientAccount.branchName}) yet. Ask your Desk to add and activate an account.
                  </div>
                )
              )}
              <div>
                <label className="block text-[#d6cfb4] mb-1">
                  {dwModalOpen === 'DEPOSIT'
                    ? `Deposit Amount (Min ${depositMinAmount.toLocaleString()}${
                        depositMaxAmount ? ` · Max ${depositMaxAmount.toLocaleString()}` : ''
                      })`
                    : 'Withdraw Amount (Min 100)'}
                </label>
                <input
                  type="number"
                  min={dwModalOpen === 'DEPOSIT' ? depositMinAmount : 100}
                  max={dwModalOpen === 'DEPOSIT' ? depositMaxAmount : undefined}
                  required
                  value={dwAmount}
                  onChange={(e) => setDwAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[#d6cfb4] mb-1.5">
                  {dwModalOpen === 'DEPOSIT' ? 'Payment Method' : 'Payout Method (Select Bank IMPS / UPI / Cash)'}
                </label>
                {dwModalOpen === 'WITHDRAW' ? (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'BANK', label: 'Bank IMPS / NEFT' },
                        { id: 'UPI', label: 'UPI / GPay' },
                        { id: 'CASH', label: 'Cash Counter' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setDwMethod(m.id);
                          setDwStatusMsg(null);
                          if (m.id === 'BANK') {
                            setWdrBankFormMode(savedWithdrawAccounts.length > 0 ? 'saved' : 'new');
                          }
                        }}
                        className={`py-2 px-2 rounded-lg font-bold text-[11px] border transition-colors ${
                          dwMethod === m.id
                            ? 'bg-[#f97316] text-white border-[#f97316] shadow'
                            : 'bg-[#121008] text-[#e5dec2] border-white/15 hover:border-[#f97316]/60'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <select
                    value={dwMethod}
                    onChange={(e) => setDwMethod(e.target.value as 'UPI' | 'BANK' | 'CASH')}
                    className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white"
                  >
                    <option value="UPI">UPI / PhonePe / GPay</option>
                    <option value="BANK">Bank IMPS / NEFT</option>
                    <option value="CASH">Cash Counter</option>
                  </select>
                )}
              </div>

              {dwModalOpen === 'WITHDRAW' && dwMethod === 'BANK' ? (
                <div className="p-3 rounded-xl bg-[#121008] border border-orange-500/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-orange-300 text-[11px] uppercase tracking-wide">
                      <Landmark className="w-3.5 h-3.5" />
                      Bank IMPS Payout Account
                    </span>
                    <div className="flex items-center gap-1.5">
                      {savedWithdrawAccounts.length > 0 && wdrBankFormMode === 'new' && (
                        <button
                          type="button"
                          onClick={() => {
                            setWdrBankFormMode('saved');
                            setDwStatusMsg(null);
                          }}
                          className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold text-[10px]"
                        >
                          Saved List ({savedWithdrawAccounts.length})
                        </button>
                      )}
                      {wdrBankFormMode === 'saved' && (
                        <button
                          type="button"
                          onClick={() => {
                            setWdrBankFormMode('new');
                            setDwStatusMsg(null);
                          }}
                          className="px-2.5 py-1 rounded bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-extrabold text-[10px] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add New Account</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {wdrBankFormMode === 'saved' && savedWithdrawAccounts.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-[11px] text-[#c7bfa2]">
                        Select a saved bank account for instant withdrawal, or click &ldquo;+ Add New Account&rdquo; to use a different account:
                      </div>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                        {savedWithdrawAccounts.map((accItem) => {
                          const isSelected = selectedWithdrawBankId === accItem.id;
                          return (
                            <div
                              key={accItem.id}
                              onClick={() => setSelectedWithdrawBankId(accItem.id)}
                              className={`p-2.5 rounded-lg border cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                                isSelected
                                  ? 'bg-orange-500/15 border-[#f97316]'
                                  : 'bg-[#1a170c] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <CheckCircle2
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      isSelected ? 'text-[#f97316]' : 'text-white/25'
                                    }`}
                                  />
                                  <span className="font-bold text-white truncate">
                                    {accItem.accountHolder}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#f5cc2e] font-semibold">
                                    {accItem.bankName}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] text-[#e5dec2] pl-5">
                                  A/C: {accItem.accountNumber} · IFSC: {accItem.ifscCode}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={wdrBankBusyId === accItem.id}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  void handleDeleteWithdrawBankAccount(accItem.id);
                                }}
                                title="Remove saved bank account"
                                className="p-1.5 rounded bg-white/5 hover:bg-rose-500/25 text-rose-300 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[#d6cfb4] mb-1">Account Details (Account Number)</label>
                        <input
                          type="text"
                          required
                          value={wdrAccountNumber}
                          onChange={(e) => setWdrAccountNumber(e.target.value)}
                          placeholder="Enter bank account number"
                          className="w-full px-3 py-2 rounded-lg bg-[#1a170c] border border-white/15 text-white font-mono focus:outline-none focus:border-[#f97316]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[#d6cfb4] mb-1">IFSC Code</label>
                          <input
                            type="text"
                            required
                            value={wdrIfscCode}
                            onChange={(e) => setWdrIfscCode(e.target.value.toUpperCase())}
                            placeholder="e.g. SBIN0001234"
                            className="w-full px-3 py-2 rounded-lg bg-[#1a170c] border border-white/15 text-white font-mono uppercase focus:outline-none focus:border-[#f97316]"
                          />
                        </div>
                        <div>
                          <label className="block text-[#d6cfb4] mb-1">Bank Name</label>
                          <input
                            type="text"
                            required
                            value={wdrBankName}
                            onChange={(e) => setWdrBankName(e.target.value)}
                            placeholder="e.g. State Bank of India"
                            className="w-full px-3 py-2 rounded-lg bg-[#1a170c] border border-white/15 text-white focus:outline-none focus:border-[#f97316]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[#d6cfb4] mb-1">Account Holder Name</label>
                        <input
                          type="text"
                          required
                          value={wdrAccountHolder}
                          onChange={(e) => setWdrAccountHolder(e.target.value)}
                          placeholder="Full name as per bank passbook"
                          className="w-full px-3 py-2 rounded-lg bg-[#1a170c] border border-white/15 text-white focus:outline-none focus:border-[#f97316]"
                        />
                      </div>
                      {!clientAccount?.hasWithdrawPassword && (
                        <div>
                          <label className="block text-[#f5cc2e] font-bold mb-1">
                            Withdraw Password (Create Once · Min 6 chars)
                          </label>
                          <div className="relative">
                            <input
                              type={wdrCreatePasswordShow ? 'text' : 'password'}
                              required
                              minLength={6}
                              maxLength={64}
                              value={wdrCreatePassword}
                              onChange={(e) => setWdrCreatePassword(e.target.value)}
                              placeholder="Create your Withdraw Password"
                              className="w-full px-3 py-2 pr-9 rounded-lg bg-[#1a170c] border border-[#f5cc2e]/45 text-white focus:outline-none focus:border-[#f5cc2e]"
                            />
                            <button
                              type="button"
                              onClick={() => setWdrCreatePasswordShow((v) => !v)}
                              aria-label={wdrCreatePasswordShow ? 'Hide password' : 'Show password'}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                            >
                              {wdrCreatePasswordShow ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                          </div>
                          <p className="text-[10px] text-[#c7bfa2] mt-1">
                            Yeh password ek baar set hoga aur har Withdraw ke time lagega. Bhulne par WhatsApp par reset request bhejein.
                          </p>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#e5dec2] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={wdrSaveToAccountList}
                            onChange={(e) => setWdrSaveToAccountList(e.target.checked)}
                            className="rounded border-white/30 accent-[#f97316]"
                          />
                          <span>Save to my withdraw account list</span>
                        </label>
                        <button
                          type="button"
                          disabled={wdrBankSaving}
                          onClick={handleSaveWithdrawBankAccount}
                          className="px-3 py-1.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-bold text-[11px] disabled:opacity-60"
                        >
                          {wdrBankSaving ? 'Saving...' : 'Save Account Now'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[#d6cfb4] mb-1">
                    {dwModalOpen === 'DEPOSIT'
                      ? 'UTR / Transaction Reference'
                      : dwMethod === 'UPI'
                      ? 'Your UPI ID (GPay / PhonePe / Paytm)'
                      : 'Cash Counter Pickup Note'}
                  </label>
                  <input
                    type="text"
                    required
                    value={dwReference}
                    onChange={(e) => setDwReference(e.target.value)}
                    placeholder={
                      dwModalOpen === 'DEPOSIT'
                        ? 'e.g. UTR4920194812'
                        : dwMethod === 'UPI'
                        ? 'e.g. player@upi'
                        : 'e.g. Counter self pickup'
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white font-mono"
                  />
                </div>
              )}

              {dwModalOpen === 'DEPOSIT' && (
                <div
                  className={`p-2.5 rounded-lg bg-[#121008] border space-y-2 ${
                    dwSlipImage ? 'border-emerald-500/45' : 'border-rose-500/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[#d6cfb4] font-semibold">
                      Attach Deposit Payment Slip (Screenshot) <span className="text-rose-400 font-bold">*</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {!dwSlipImage && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold uppercase tracking-wide">
                          Mandatory
                        </span>
                      )}
                      {dwSlipImage && (
                        <button
                          type="button"
                          onClick={() => setDwSlipImage('')}
                          className="text-[11px] font-bold text-rose-400 hover:underline"
                        >
                          Remove Slip
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="px-3 py-1.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      {dwSlipImage ? 'Change Slip' : 'Upload Payment Slip'}
                      <input
                        type="file"
                        accept="image/*"
                        required={!dwSlipImage}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const compressed = await compressClientSlipImage(file, 900, 0.78);
                            setDwSlipImage(compressed);
                            setDwStatusMsg(null);
                          } catch (err) {
                            setDwStatusMsg({
                              ok: false,
                              text: err instanceof Error ? err.message : 'Unable to attach slip image.',
                            });
                          }
                        }}
                      />
                    </label>
                    {dwSlipImage ? (
                      <img
                        src={dwSlipImage}
                        alt="Attached Deposit Slip Preview"
                        className="w-16 h-16 object-contain rounded border border-white/20 bg-white"
                      />
                    ) : (
                      <span className="text-[11px] text-rose-300/90 font-medium">
                        Required: upload payment screenshot before submitting deposit.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {dwModalOpen === 'WITHDRAW' &&
                !(dwMethod === 'BANK' && wdrBankFormMode === 'saved' && savedWithdrawAccounts.length > 0) &&
                (clientAccount?.hasWithdrawPassword ? (
                  <div>
                    <label className="block text-[#f5cc2e] font-bold mb-1">
                      Withdraw Password
                    </label>
                    <div className="relative">
                      <input
                        type={wdrSubmitPasswordShow ? 'text' : 'password'}
                        required
                        value={wdrSubmitPassword}
                        onChange={(e) => setWdrSubmitPassword(e.target.value)}
                        placeholder="Enter your Withdraw Password"
                        className="w-full px-3 py-2 pr-9 rounded-lg bg-[#121008] border border-orange-500/45 text-white focus:outline-none focus:border-[#f97316]"
                      />
                      <button
                        type="button"
                        onClick={() => setWdrSubmitPasswordShow((v) => !v)}
                        aria-label={wdrSubmitPasswordShow ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                      >
                        {wdrSubmitPasswordShow ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  dwMethod !== 'BANK' && (
                    <div>
                      <label className="block text-[#f5cc2e] font-bold mb-1">
                        Create Withdraw Password (Min 6 chars)
                      </label>
                      <div className="relative">
                        <input
                          type={wdrCreatePasswordShow ? 'text' : 'password'}
                          required
                          minLength={6}
                          maxLength={64}
                          value={wdrCreatePassword}
                          onChange={(e) => setWdrCreatePassword(e.target.value)}
                          placeholder="Create your Withdraw Password"
                          className="w-full px-3 py-2 pr-9 rounded-lg bg-[#121008] border border-[#f5cc2e]/45 text-white focus:outline-none focus:border-[#f5cc2e]"
                        />
                        <button
                          type="button"
                          onClick={() => setWdrCreatePasswordShow((v) => !v)}
                          aria-label={wdrCreatePasswordShow ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                        >
                          {wdrCreatePasswordShow ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )
                ))}

              {dwStatusMsg && (
                <div
                  className={`p-2.5 rounded-lg border ${
                    dwStatusMsg.ok
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {dwStatusMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={dwSubmitting}
                className={`w-full py-2.5 rounded-lg text-white font-bold text-sm transition-colors ${
                  dwModalOpen === 'DEPOSIT'
                    ? 'bg-[#16a34a] hover:bg-[#15803d]'
                    : 'bg-[#f97316] hover:bg-[#ea580c]'
                }`}
              >
                {dwSubmitting
                  ? 'Submitting...'
                  : dwModalOpen === 'DEPOSIT'
                  ? 'Submit Deposit Request'
                  : 'Submit Withdraw Request'}
              </button>
            </form>

            {/* Recent History for This Action Only */}
            {clientDwRequests.filter((r) => r.type === dwModalOpen).length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#c7bfa2]">
                  Recent {dwModalOpen === 'DEPOSIT' ? 'Deposit' : 'Withdraw'} Requests
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto text-[11px]">
                  {clientDwRequests
                    .filter((r) => r.type === dwModalOpen)
                    .slice(0, 4)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="px-2.5 py-1.5 rounded bg-[#14120a] border border-white/10 tabular-nums space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-white truncate">
                            {r.amount.toLocaleString()} · {r.reference}
                          </span>
                          <span
                            className={`font-bold shrink-0 ${
                              r.status === 'APPROVED'
                                ? 'text-emerald-400'
                                : r.status === 'REJECTED'
                                ? 'text-rose-400'
                                : 'text-[#f5cc2e]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        {r.type === 'WITHDRAW' && r.accountDetails && r.accountDetails !== r.reference && (
                          <div className="text-[10px] text-[#d6cfb4] whitespace-pre-line leading-tight">
                            {r.accountDetails}
                          </div>
                        )}
                        {r.decisionReason && (
                          <div className="text-[10px] text-[#c7bfa2] truncate">
                            Reason: {r.decisionReason}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Client Payment Slip Lightbox */}
      {clientSlipPreview && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#1c190d] border border-[#f5cc2e]/40 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#f5cc2e]">
                Uploaded Payment Slip · {clientSlipPreview.reference}
              </span>
              <button
                type="button"
                onClick={() => setClientSlipPreview(null)}
                className="p-1 rounded bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={clientSlipPreview.slipImage}
              alt="Deposit Slip"
              className="max-h-[65vh] w-full object-contain rounded bg-white"
            />
          </div>
        </div>
      )}

      {!activeBetnexSession && (
      <button
        type="button"
        onClick={() => setActiveBottomTab('casino')}
        className="fixed left-3 bottom-16 lg:bottom-5 z-30 w-12 h-12 rounded-full bg-gradient-to-br from-[#312e81] to-[#0f172a] border-2 border-[#38bdf8] text-white shadow-xl flex flex-col items-center justify-center hover:scale-105 transition-transform"
        title="Live Casino"
      >
        <Dice5 className="w-5 h-5 text-[#f5cc2e]" />
        <span className="text-[8px] font-black leading-none uppercase">CASINO</span>
      </button>
      )}

      {!activeBetnexSession && supportBubbleOpen && (
        <div className="fixed right-3 bottom-16 lg:bottom-5 z-30 flex flex-col items-end gap-2">
          {supportPopoverOpen && (
            <div className="w-60 rounded-xl bg-[#1c190d] border border-[#22c55e]/50 shadow-2xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="font-bold text-[#22c55e]">Customer Support / Branch Support</span>
                <button
                  type="button"
                  onClick={() => setSupportPopoverOpen(false)}
                  className="p-0.5 text-neutral-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {effectiveSupportTelHref && (
                <a
                  href={effectiveSupportTelHref}
                  className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold flex items-center gap-2"
                >
                  <Phone className="w-3.5 h-3.5 text-[#f5cc2e]" />
                  <span>Call: {effectiveSupportPhone}</span>
                </a>
              )}
              <a
                href={effectiveSupportWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 rounded-lg bg-[#22c55e] hover:bg-[#16a34a] text-white font-bold flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          )}
          <div className="flex items-start">
            <button
              type="button"
              onClick={() => setSupportPopoverOpen((v) => !v)}
              className="w-14 h-14 rounded-full bg-[#22c55e] hover:bg-[#16a34a] border-2 border-white text-white shadow-xl flex flex-col items-center justify-center text-center leading-tight transition-transform hover:scale-105"
              title="Customer Support / Branch Support"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="text-[8px] font-extrabold uppercase">24/7</span>
            </button>
            <button
              type="button"
              aria-label="Hide support bubble"
              onClick={() => {
                setSupportPopoverOpen(false);
                setSupportBubbleOpen(false);
              }}
              className="-ml-3 -mt-1 w-5 h-5 rounded-full bg-[#15803d] border border-white text-white flex items-center justify-center text-[10px] font-bold shadow"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* Bonus Coupon Modal */}
      {bonusModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#1c190d] border border-[#7c00ff]/60 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#f5cc2e] flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#a855f7]" />
                <span>Bonus Code &amp; {liveBonusConfig.wagerMultiplier}x Rollover</span>
              </h3>
              <button
                type="button"
                onClick={() => setBonusModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-[#2a240e] border border-[#f5cc2e]/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{liveBonusConfig.title}</span>
                  <span className="px-2 py-0.5 rounded bg-[#f5cc2e]/20 text-[#f5cc2e] font-mono font-bold">
                    {liveBonusConfig.enabled ? liveBonusConfig.bonusCode : 'PAUSED'}
                  </span>
                </div>
                <p className="text-[#d6cfb4] leading-relaxed">{liveBonusConfig.subtitle}</p>
                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#f5cc2e] tabular-nums">
                  <span>
                    Offer:{' '}
                    <strong>
                      {liveBonusConfig.bonusMode === 'FIXED'
                        ? `Flat ${liveBonusConfig.fixedAmount.toLocaleString()}`
                        : `${liveBonusConfig.bonusPercent}% (Max ${liveBonusConfig.maxBonusAmount.toLocaleString()})`}
                    </strong>
                  </span>
                  <span>
                    Min Balance/Deposit: <strong>{liveBonusConfig.minDeposit.toLocaleString()}</strong>
                  </span>
                  <span>
                    Unlock Rule: <strong>{liveBonusConfig.wagerMultiplier}x Real Bets</strong>
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleClaimBonusCode}
                className="p-3 rounded-lg bg-[#14120a] border border-white/15 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[#c7bfa2]">
                    Enter Bonus Code
                  </label>
                  {liveBonusConfig.enabled && (
                    <button
                      type="button"
                      onClick={() => setCouponInput(liveBonusConfig.bonusCode)}
                      className="text-[11px] font-mono font-bold text-[#a855f7] hover:underline"
                    >
                      Use {liveBonusConfig.bonusCode}
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder={liveBonusConfig.bonusCode || 'Enter bonus code'}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#252110] border border-white/15 text-white uppercase font-mono focus:outline-none focus:border-[#7c00ff]"
                  />
                  <button
                    type="submit"
                    disabled={couponBusy || !liveBonusConfig.enabled}
                    className="px-4 py-2 rounded-lg bg-[#7c00ff] hover:bg-[#6a00db] disabled:opacity-50 text-white font-bold"
                  >
                    {couponBusy ? 'Applying...' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-rose-300 font-semibold">{couponError}</p>}
                {couponStatus && <p className="text-[11px] text-emerald-300 font-semibold">{couponStatus}</p>}
              </form>

              {clientAccount && (clientAccount.bonusLocked ?? 0) > 0 && (
                <div className="p-3 rounded-lg bg-[#171226] border border-[#a855f7]/45 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[#d8b4fe] font-bold">Locked Bonus Wallet</span>
                    <strong className="font-mono text-[#f5cc2e] tabular-nums">
                      {(clientAccount.bonusLocked ?? 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#d6cfb4] tabular-nums">
                    <span>Real-Money Wagering Progress</span>
                    <span>
                      <strong className="text-white">
                        {(clientAccount.bonusWagerProgress ?? 0).toLocaleString()}
                      </strong>{' '}
                      / {(clientAccount.bonusWagerRequired ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#7c00ff] to-[#f5cc2e]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            ((clientAccount.bonusWagerProgress ?? 0) /
                              Math.max(1, clientAccount.bonusWagerRequired ?? 1)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#c7bfa2]">
                    Bet with your real money balance first. Once real-money bets reach{' '}
                    <strong className="text-white">
                      {(clientAccount.bonusWagerRequired ?? 0).toLocaleString()}
                    </strong>
                    , locked bonus transfers automatically into your withdrawable balance.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                  <div className="text-[11px] text-[#b9b092]">Real Balance</div>
                  <strong className="font-mono text-white tabular-nums">
                    {clientAccount ? clientAccount.chips.toLocaleString() : '0'}
                  </strong>
                </div>
                <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                  <div className="text-[11px] text-[#b9b092]">Bonus Unlocked</div>
                  <strong className="font-mono text-emerald-400 tabular-nums">
                    {clientAccount ? (clientAccount.bonusRedeemed ?? 0).toLocaleString() : '0'}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                {!clientAccount ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBonusModalOpen(false);
                      setAuthModalMode('signup');
                    }}
                    className="w-full py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] font-bold"
                  >
                    Create Player ID / Login to Claim
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBonusModalOpen(false);
                      setDwStatusMsg(null);
                      setDwModalOpen('DEPOSIT');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#16a34a] text-white font-bold"
                  >
                    Deposit Real Balance
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Download APK / Android & Tablet App Install Modal */}
      {apkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#1c190d] border border-[#f5cc2e]/45 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#f5cc2e] flex items-center gap-2">
                <Smartphone className="w-5 h-5" />
                <span>WINZILLA BOOK App / APK</span>
              </h3>
              <button
                type="button"
                onClick={() => setApkModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#d6cfb4] leading-relaxed">
              Full Android phone &amp; Android/iPad Tablet compatibility with fast odds updates, instant bet slip &amp; full-screen exchange mode.
            </p>
            <div className="space-y-2.5">
              {safeApkHref && (
                <a
                  href={safeApkHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="w-full py-2.5 px-4 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-extrabold text-sm flex items-center justify-center gap-2 shadow"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android .APK File</span>
                </a>
              )}
              {pwa.isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await pwa.install();
                    setApkInstallStatus(
                      ok
                        ? 'App installed! Launch WINZILLA BOOK from your home screen.'
                        : 'Installation prompt dismissed. You can install from Chrome Menu -> Add to Home Screen.'
                    );
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Install WebAPK App Now (Android / Tablet)</span>
                </button>
              ) : (
                <div className="p-3 rounded-lg bg-[#14120a] border border-white/10 text-xs text-[#e5dec2] space-y-1.5">
                  <div className="font-bold text-[#f5cc2e]">
                    {pwa.isIOS ? 'iPhone / iPad Tablet Install:' : 'Android Phone & Tablet Install:'}
                  </div>
                  {pwa.isIOS ? (
                    <p>Tap the Safari Share icon, then choose &ldquo;Add to Home Screen&rdquo; to launch in full-screen app mode.</p>
                  ) : (
                    <p>Tap Chrome Menu (⋮) &rarr; &ldquo;Install App&rdquo; or &ldquo;Add to Home Screen&rdquo; to install directly on Android Mobile or Tablet.</p>
                  )}
                </div>
              )}
              {apkInstallStatus && (
                <p className="text-xs text-emerald-300 font-medium">{apkInstallStatus}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Client Profile Menu Modals: Account Statement, Bet History, Unsettled Bet, Set Button Values, Rule */}
      {clientToolModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4">
          <div
            className={`w-full max-h-[88vh] flex flex-col rounded-xl shadow-2xl overflow-hidden ${
              clientToolModal === 'statement'
                ? 'max-w-5xl bg-white border border-slate-300'
                : 'max-w-3xl bg-[#1c190d] border border-[#f5cc2e]/40'
            }`}
          >
            <div
              className={`shrink-0 px-5 py-3 flex items-center justify-between ${
                clientToolModal === 'statement'
                  ? 'bg-[#233346] border-b border-slate-700'
                  : 'bg-[#2a240e] border-b border-white/10'
              }`}
            >
              <h3
                className={`font-display font-bold text-base sm:text-lg ${
                  clientToolModal === 'statement' ? 'text-white font-medium' : 'text-[#f5cc2e]'
                }`}
              >
                {clientToolModal === 'statement' && 'Account Statement'}
                {clientToolModal === 'betHistory' && 'Bet History'}
                {clientToolModal === 'unsettled' && `Unsettled Bets (${openMatchedBets.length})`}
                {clientToolModal === 'buttonValues' && 'Set Button Values'}
                {clientToolModal === 'rule' && 'WINZILLA BOOK Exchange Rules'}
              </h3>
              <button
                type="button"
                onClick={() => setClientToolModal(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`min-h-0 overflow-y-auto flex-1 text-xs ${
                clientToolModal === 'statement' ? 'p-0 bg-white' : 'p-4 sm:p-5 space-y-4'
              }`}
            >
              {clientToolModal === 'statement' && renderDiamondAccountStatement(true)}

              {clientToolModal === 'betHistory' && (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'ALL', label: 'ALL' },
                        { id: 'MATCHED', label: 'MATCHED' },
                        { id: 'SETTLED_WON', label: 'WON' },
                        { id: 'SETTLED_LOST', label: 'LOST' },
                        { id: 'VOID', label: 'VOID' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setBetHistoryFilter(f.id)}
                        className={`px-3 py-1 rounded font-bold ${
                          betHistoryFilter === f.id
                            ? 'bg-[#f5cc2e] text-[#14120a]'
                            : 'bg-white/10 text-white hover:bg-white/15'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left">
                      <thead className="bg-[#14120a] text-[#d6cfb4]">
                        <tr>
                          <th className="px-3 py-2">Time</th>
                          <th className="px-3 py-2">Match / Selection</th>
                          <th className="px-3 py-2">Side @ Odds</th>
                          <th className="px-3 py-2 text-right">Stake</th>
                          <th className="px-3 py-2 text-right">P/L</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 tabular-nums">
                        {clientBets
                          .filter((b) => betHistoryFilter === 'ALL' || b.status === betHistoryFilter)
                          .map((b) => (
                            <tr key={b.id} className="hover:bg-white/5">
                              <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                {new Date(b.placedAt).toLocaleString()}
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-bold text-white">{b.runnerName}</div>
                                <div className="text-[11px] text-[#b9b092]">{b.matchTitle} · {b.marketType}</div>
                              </td>
                              <td className={`px-3 py-2 font-bold whitespace-nowrap ${b.side === 'BACK' ? 'text-sky-300' : 'text-rose-300'}`}>
                                {b.side} @ {b.odds}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-white">{b.stake.toLocaleString()}</td>
                              <td className={`px-3 py-2 text-right font-mono font-bold ${
                                b.status === 'MATCHED'
                                  ? b.cashoutLocked
                                    ? Number(b.cashoutPnl ?? 0) >= 0
                                      ? 'text-amber-300'
                                      : 'text-rose-300'
                                    : 'text-[#c7bfa2]'
                                  : b.pnl >= 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}>
                                {b.status === 'MATCHED'
                                  ? b.cashoutLocked
                                    ? `${Number(b.cashoutPnl ?? 0) >= 0 ? `+${Number(b.cashoutPnl ?? 0).toLocaleString()}` : Number(b.cashoutPnl ?? 0).toLocaleString()} (Pending)`
                                    : '-'
                                  : b.pnl >= 0
                                  ? `+${b.pnl.toLocaleString()}`
                                  : b.pnl.toLocaleString()}
                              </td>
                              <td className="px-3 py-2">
                                {b.status === 'MATCHED' && b.cashoutLocked ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/30 font-bold text-[10px] whitespace-nowrap">
                                    CASHOUT LOCKED
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-white/10 font-bold text-[10px]">{b.status}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        {clientBets.filter((b) => betHistoryFilter === 'ALL' || b.status === betHistoryFilter).length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-3 py-6 text-center text-[#b9b092]">
                              No bets found for this filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {clientToolModal === 'unsettled' && (
                <div className="space-y-3">
                  {betFeedback && (
                    <div
                      className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-between gap-2 border ${
                        betFeedback.type === 'ok'
                          ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                          : 'bg-rose-500/15 text-rose-200 border-rose-400/30'
                      }`}
                    >
                      <span>{betFeedback.text}</span>
                      <button
                        type="button"
                        onClick={() => setBetFeedback(null)}
                        className="px-1.5 py-0.5 rounded bg-white/10 text-[10px]"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setClientToolModal(null);
                      setMyMarketModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-[#14120a] border border-white/10 hover:border-[#f5cc2e]/50 transition-colors"
                  >
                    <span className="text-[#d6cfb4]">Current Open Exposure <span className="text-[10px] text-[#f5cc2e] underline ml-1">(View My Market)</span></span>
                    <strong className="font-mono text-rose-400">
                      {clientAccount ? clientAccount.exposure.toLocaleString() : '0'}
                    </strong>
                  </button>
                  {openMatchedBets.length === 0 ? (
                    <p className="text-center text-[#b9b092] py-6">No unsettled open bets right now.</p>
                  ) : (
                    <div className="space-y-2">
                      {openMatchedBets.map((b) => {
                        const canCashout = b.marketType === 'MO' || b.marketType === 'BM';
                        const mType: 'MO' | 'BM' = b.marketType === 'BM' ? 'BM' : 'MO';
                        const mBets = canCashout
                          ? openMatchedBets.filter((x) => x.matchId === b.matchId && x.marketType === mType && !x.cashoutLocked)
                          : [];
                        const mState = canCashout
                          ? getMarketDiamondCashoutState(mBets, mType, undefined, 100)
                          : null;
                        return (
                          <div key={b.id} className="p-3 rounded-lg bg-[#14120a] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-white flex items-center gap-2">
                                <span>{b.runnerName} ({b.marketType})</span>
                                {b.isCashoutHedge && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold uppercase">
                                    Cashout Hedge
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#b9b092]">{b.matchTitle}</div>
                              <div className="text-[11px] text-[#e5dec2] mt-0.5">
                                <span className={b.side === 'BACK' ? 'text-sky-300 font-bold' : 'text-rose-300 font-bold'}>
                                  {b.side} @ {b.odds}
                                </span>{' '}
                                · Stake: {b.stake.toLocaleString()} · Liability: {b.liability.toLocaleString()}
                              </div>
                            </div>
                            {canCashout && (
                              b.cashoutLocked ? (
                                <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold text-[11px] tabular-nums">
                                  {Number(b.cashoutPnl ?? 0) < 0
                                    ? `Cashed Out (${Number(b.cashoutPnl ?? 0)}) · ${Number(b.cashoutReleasedNow ?? 0)} Credited · ${Number(b.cashoutHeldExposure ?? 0)} in Exp`
                                    : `Cashed Out (+${Number(b.cashoutPnl ?? 0)}) · ${Number(b.cashoutReleasedNow ?? 0)} Released · +${Number(b.cashoutPendingCredit ?? Number(b.cashoutPnl ?? 0))} After Match`}
                                </span>
                              ) : mState?.showButton ? (
                                <button
                                  type="button"
                                  disabled={cashoutBusyId !== null || mState.noOdds}
                                  onClick={() => handleCashOutMarket(mBets, mType)}
                                  className={`px-3 py-1.5 rounded-lg font-bold text-xs ${
                                    mState.available
                                      ? 'bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a]'
                                      : mState.belowMinLimit
                                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                      : 'bg-white/15 text-white/60 cursor-not-allowed'
                                  }`}
                                >
                                  {cashoutBusyId === 'market'
                                    ? 'Locking...'
                                    : mState.belowMinLimit
                                    ? 'Cashout (<100)'
                                    : `Cashout (${mState.cashoutValue >= 0 ? `+${mState.cashoutValue}` : mState.cashoutValue})`}
                                </button>
                              ) : null
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {clientToolModal === 'buttonValues' && (
                <form onSubmit={handleSaveButtonValues} className="space-y-4">
                  <p className="text-[#c7bfa2]">
                    Customize quick-stake buttons used across Desktop, Android Mobile &amp; Tablet Bet Slips and 1-Click Bet.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {buttonValuesDraft.map((val, idx) => (
                      <div key={idx}>
                        <label className="block text-[11px] text-[#b9b092] mb-1">Button {idx + 1}</label>
                        <input
                          type="number"
                          min={50}
                          max={10000000}
                          value={val}
                          onChange={(e) => {
                            const next = [...buttonValuesDraft];
                            next[idx] = Math.max(50, Number(e.target.value) || 0);
                            setButtonValuesDraft(next);
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-[#14120a] border border-white/15 text-white font-mono font-bold focus:outline-none focus:border-[#f5cc2e]"
                        />
                      </div>
                    ))}
                  </div>
                  {buttonValuesMsg && (
                    <div className={`p-2.5 rounded-lg font-medium ${buttonValuesMsg.ok ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'}`}>
                      {buttonValuesMsg.text}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setButtonValuesDraft(DEFAULT_BUTTON_VALUES)}
                      className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold"
                    >
                      Reset Defaults
                    </button>
                    <button
                      type="submit"
                      disabled={buttonValuesSaving}
                      className="px-5 py-2 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-bold disabled:opacity-60"
                    >
                      {buttonValuesSaving ? 'Saving...' : 'Save Button Values'}
                    </button>
                  </div>
                </form>
              )}

              {clientToolModal === 'rule' && (
                <div className="space-y-3 text-[#d6cfb4] leading-relaxed">
                  <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                    <div className="font-bold text-[#f5cc2e] mb-1">1. Match Odds &amp; Bookmaker</div>
                    <p>Back bets win if the chosen runner wins the match/market. Lay bets win if the chosen runner does not win. Bookmaker markets settle on official match completion.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                    <div className="font-bold text-[#f5cc2e] mb-1">2. Fancy / Session Markets</div>
                    <p>Session YES/NO markets settle strictly based on official scorecard figures at the end of the specified overs or innings. Abandoned sessions are voided cleanly with full exposure refund.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                    <div className="font-bold text-[#f5cc2e] mb-1">3. Cash Out &amp; Void Rules</div>
                    <p>On Cash Out in loss (e.g. 39 stake at -6.11), only the loss amount (6.11) remains in exposure and the rest (32.89) is credited to your main ID immediately. On Cash Out in profit, your original stake returns immediately and the profit is credited after match off / settlement.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#14120a] border border-white/10">
                    <div className="font-bold text-[#f5cc2e] mb-1">4. Deposits, Withdrawals &amp; 18+ Policy</div>
                    <p>Only 18+ players permitted. Always upload valid UTR &amp; payment slips matching active Desk bank/UPI details.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Diamond My Market Exposure Modal (Click Exposure -> Event List -> Direct Match Page) */}
      {myMarketModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16 overflow-y-auto"
          onClick={() => setMyMarketModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-sm shadow-2xl overflow-hidden border border-slate-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0088cc] px-4 py-2.5 flex items-center justify-between text-white">
              <h3 className="text-base sm:text-lg font-bold tracking-tight">My Market</h3>
              <button
                type="button"
                onClick={() => setMyMarketModalOpen(false)}
                aria-label="Close My Market"
                className="p-1 rounded hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-white p-2 sm:p-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] text-slate-900">
                <thead>
                  <tr className="border-b border-slate-200 font-bold text-slate-900">
                    <th className="py-2 px-3 whitespace-nowrap">Event Type</th>
                    <th className="py-2 px-3 whitespace-nowrap">Event Name</th>
                    <th className="py-2 px-3 whitespace-nowrap">Match Name</th>
                    <th className="py-2 px-3 whitespace-nowrap text-left">Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {myMarketRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 px-3 text-center text-xs text-slate-500">
                        No open exposure markets right now.
                      </td>
                    </tr>
                  ) : (
                    myMarketRows.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 whitespace-nowrap">{row.eventType}</td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleOpenMyMarketEvent(row)}
                            className="text-[#0066cc] hover:text-[#004c99] hover:underline font-medium text-left"
                          >
                            {row.eventName}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{row.marketName}</td>
                        <td className="py-2.5 px-3 tabular-nums font-medium">{row.tradeCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Affiliate Info Modal (Pure Client Inquiry — Zero Admin Links) */}
      {affiliateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#1c190d] border border-[#f5cc2e]/35 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#f5cc2e]">
                WINZILLA BOOK Affiliate Program
              </h3>
              <button
                type="button"
                onClick={() => setAffiliateModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#d6cfb4] leading-relaxed">
              Refer players to WINZILLA BOOK and earn daily turnover commission directly in your wallet. Share your active invite link below.
            </p>
            {(() => {
              const inviteLink = clientAccount?.branchCode
                ? `${activeShareOrigin}/c/signup?ref=${encodeURIComponent(clientAccount.branchCode)}`
                : `${activeShareOrigin}/c`;
              return (
                <div className="p-3 rounded-lg bg-black/40 border border-[#f5cc2e]/25 space-y-2">
                  <div className="text-[11px] font-bold text-[#f5cc2e]">
                    {clientAccount ? 'Your Active Referral Link' : 'Active Short Play Link'}
                  </div>
                  <div className="font-mono text-[11px] text-white break-all">{inviteLink}</div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard && inviteLink) {
                        navigator.clipboard
                          .writeText(inviteLink)
                          .then(() => {
                            setCopiedAffiliateUrl(true);
                            setTimeout(() => setCopiedAffiliateUrl(false), 1800);
                          })
                          .catch(() => {});
                      }
                    }}
                    className="px-3 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#eab308] text-[#14120a] text-[11px] font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedAffiliateUrl ? 'Copied!' : 'Copy Invite Link'}</span>
                  </button>
                </div>
              );
            })()}
            <div className="flex justify-end gap-2">
              {!clientAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setAffiliateModalOpen(false);
                    setAuthModalMode('signup');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs font-bold"
                >
                  Create Player ID
                </button>
              )}
              <button
                type="button"
                onClick={() => setAffiliateModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {betnexLaunching && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="px-5 py-3.5 rounded-xl bg-[#1c190d] border border-[#f5cc2e]/60 text-white shadow-2xl flex items-center gap-3 text-xs sm:text-sm font-bold">
            <RefreshCw className="w-4 h-4 text-[#f5cc2e] animate-spin shrink-0" />
            <span>Opening game on this page...</span>
          </div>
        </div>
      )}

      {securityToast && (
        <div className="fixed top-16 right-4 z-50 max-w-sm rounded-lg bg-emerald-900 border border-emerald-400/50 text-emerald-50 px-4 py-2.5 text-xs font-semibold shadow-xl flex items-center justify-between gap-3">
          <span>{securityToast}</span>
          <button type="button" onClick={() => setSecurityToast(null)} className="p-1 rounded hover:bg-white/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {clientAccount && (
        <>
          <ProfileSettingsModal
            open={profileSettingsOpen}
            account={clientAccount}
            supports2fa={false}
            onClose={() => setProfileSettingsOpen(false)}
            onOpenChangePassword={() => setChangePwOpen(true)}
          />

          <ChangePasswordModal
            open={changePwOpen}
            token={authToken || ''}
            username={clientAccount.username}
            onClose={() => setChangePwOpen(false)}
            onSuccess={async (msg, updatedAcc) => {
              if (updatedAcc && onClientAccountPatched) {
                onClientAccountPatched(updatedAcc);
              }
              setSecurityToast(msg);
              setTimeout(() => setSecurityToast(null), 5000);
              await onRefreshClientData();
            }}
          />

          {/* One-Time / Manual Withdraw Password Update Modal (Old -> New) */}
          {(changeWdrPwOpen ||
            (Boolean(clientAccount.mustChangeWithdrawPassword) &&
              Boolean(clientAccount.hasWithdrawPassword))) && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85">
              <div className="w-full max-w-sm rounded-2xl bg-[#18150c] border border-[#f5cc2e]/45 shadow-2xl overflow-hidden">
                <div className="px-4 py-3 bg-[#241f0c] border-b border-[#f5cc2e]/25 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-[#f5cc2e]">
                      Update Withdraw Password
                    </h3>
                    <p className="text-[11px] text-[#e5dec2] mt-0.5">
                      {clientAccount.mustChangeWithdrawPassword
                        ? 'Your Withdraw Password was reset via Support/WhatsApp. Enter the reset (old) password and set a new password once — this popup will close automatically.'
                        : 'Enter your old and new Withdraw Password.'}
                    </p>
                  </div>
                  {!clientAccount.mustChangeWithdrawPassword && (
                    <button
                      type="button"
                      onClick={() => setChangeWdrPwOpen(false)}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setWdrPwError('');
                    if (wdrNewPw.length < 6) {
                      setWdrPwError('New Withdraw Password must be at least 6 characters.');
                      return;
                    }
                    if (wdrNewPw !== wdrConfirmPw) {
                      setWdrPwError('New and Confirm Withdraw Password do not match.');
                      return;
                    }
                    if (wdrNewPw === wdrOldPw) {
                      setWdrPwError('New password must be different from old password.');
                      return;
                    }
                    setWdrPwBusy(true);
                    try {
                      const res = await fetch('/api/client/change-withdraw-password', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${authToken || ''}`,
                        },
                        body: JSON.stringify({
                          oldWithdrawPassword: wdrOldPw,
                          newWithdrawPassword: wdrNewPw,
                          confirmWithdrawPassword: wdrConfirmPw,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setWdrPwError(data.error || 'Could not update Withdraw Password.');
                        return;
                      }
                      if (data.account && onClientAccountPatched) {
                        onClientAccountPatched(data.account);
                      }
                      setChangeWdrPwOpen(false);
                      setWdrOldPw('');
                      setWdrNewPw('');
                      setWdrConfirmPw('');
                      setWdrPwError('');
                      setSecurityToast(data.message || 'Withdraw Password updated successfully!');
                      setTimeout(() => setSecurityToast(null), 3000);
                      void onRefreshClientData();
                    } catch {
                      setWdrPwError('Network error. Please try again.');
                    } finally {
                      setWdrPwBusy(false);
                    }
                  }}
                  className="p-4 space-y-3 text-xs"
                >
                  <div>
                    <label className="block text-[#f5cc2e] font-bold mb-1">
                      Old Withdraw Password
                    </label>
                    <div className="relative">
                      <input
                        type={wdrPwShow ? 'text' : 'password'}
                        required
                        value={wdrOldPw}
                        onChange={(e) => setWdrOldPw(e.target.value)}
                        placeholder="Enter reset / old password"
                        className="w-full px-3 py-2 pr-9 rounded-lg bg-[#121008] border border-white/20 text-white focus:outline-none focus:border-[#f5cc2e]"
                      />
                      <button
                        type="button"
                        onClick={() => setWdrPwShow((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                      >
                        {wdrPwShow ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#f5cc2e] font-bold mb-1">
                      New Withdraw Password
                    </label>
                    <input
                      type={wdrPwShow ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      value={wdrNewPw}
                      onChange={(e) => setWdrNewPw(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/20 text-white focus:outline-none focus:border-[#f5cc2e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#f5cc2e] font-bold mb-1">
                      Confirm New Withdraw Password
                    </label>
                    <input
                      type={wdrPwShow ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      value={wdrConfirmPw}
                      onChange={(e) => setWdrConfirmPw(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/20 text-white focus:outline-none focus:border-[#f5cc2e]"
                    />
                  </div>
                  {wdrPwError && (
                    <div className="p-2 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200">
                      {wdrPwError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={wdrPwBusy}
                    className="w-full py-2.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-extrabold text-xs disabled:opacity-60"
                  >
                    {wdrPwBusy ? 'Updating...' : 'Save New Withdraw Password'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
      {activeDiamondTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setActiveDiamondTable(null)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[#18150c] border border-[#f5cc2e]/40 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#241f0c] border-b border-[#f5cc2e]/25 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  {activeDiamondTable.name}
                </div>
                <div className="text-[11px] text-[#e5dec2] flex items-center gap-2 tabular-nums">
                  {diamondTableData?.mid && <span>Round #{diamondTableData.mid}</span>}
                  {diamondTableData?.autotime !== undefined && (
                    <span className="text-[#f5cc2e] font-bold">
                      {diamondTableData.autotime}s
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveDiamondTable(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                aria-label="Close live table"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[75vh] overflow-y-auto">
              {diamondTableData?.error ? (
                <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 text-center">
                  {diamondTableData.error}
                </div>
              ) : !diamondTableData ? (
                <div className="py-8 text-center text-xs text-[#c7bfa2]">
                  Loading live table odds...
                </div>
              ) : diamondTableData.runners.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#c7bfa2]">
                  Waiting for next round runners...
                </div>
              ) : (
                <div className="divide-y divide-white/10 rounded-xl bg-[#241f0c] border border-white/10 overflow-hidden">
                  {diamondTableData.runners.map((r, idx) => (
                    <div
                      key={`${r.name}-${idx}`}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        {r.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                        {r.back > 0 ? (
                          <span className="px-2.5 py-1 rounded bg-[#9ad4fc] text-[#111827] text-xs font-extrabold min-w-[50px] text-center">
                            {r.back}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded bg-[#6d6a58]/55 text-white/60 inline-flex items-center justify-center min-w-[50px]">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {r.lay > 0 ? (
                          <span className="px-2.5 py-1 rounded bg-[#f8b3c7] text-[#111827] text-xs font-extrabold min-w-[50px] text-center">
                            {r.lay}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded bg-[#7b6362]/55 text-white/60 inline-flex items-center justify-center min-w-[50px]">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {diamondTableData && diamondTableData.results.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#f5cc2e]">
                    Recent Results
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {diamondTableData.results.map((resStr, i) => (
                      <span
                        key={`${resStr}-${i}`}
                        className="px-2.5 py-1 rounded-full bg-[#2f2912] border border-[#f5cc2e]/30 text-[10px] font-extrabold text-white"
                      >
                        {resStr}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
