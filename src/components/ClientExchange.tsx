import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Compass,
  Crown,
  Dice5,
  Download,
  Eye,
  EyeOff,
  FileText,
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
  Phone,
  PiggyBank,
  Plus,
  QrCode,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type {
  AccountPublic,
  ApilxCatalogGame,
  ApilxProviderId,
  BetnexCatalogGame,
  BetnexProviderItem,
  BetRecord,
  CasinoGameItem,
  ClientExchangeBootstrap,
  DepositWithdrawRequest,
  LedgerEntry,
  MatchMarket,
  OddsRunner,
  PaymentAccountDetails,
  SportKey,
} from '../types';
import {
  CASINO_LOBBY_GRID,
  CasinoTileArtwork,
  LIVE_PROVIDER_TILES,
  LiveDealerStage,
  RECOMMENDED_CASINO_TILES,
  TRENDING_CASINO_TILES,
  type CasinoCategoryFilter,
  type CasinoProviderFilter,
  type CuratedCasinoTile,
} from './CasinoArtwork';
import { useDoubleFingerBack } from '../hooks/useDoubleFingerBack';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ChangePasswordModal, ForcedPasswordChangeScreen, ProfileSettingsModal } from './SecurityModals';
import { PROMO_IMAGES, SportArtwork } from './SportArtwork';
import { WinzillLogo } from './WinzillLogo';

const DEFAULT_BUTTON_VALUES = [100, 500, 1000, 5000, 10000, 25000, 50000];

function sanitizeExternalHref(raw?: string | null, allowRelative = false): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (allowRelative && val.startsWith('/') && !val.startsWith('//')) return val;
  if (/^https?:\/\//i.test(val)) return val;
  if (/^wa\.me\//i.test(val)) return `https://${val}`;
  return '';
}

function sanitizeTelHref(phone?: string | null): string {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (cleaned.replace(/\D/g, '').length < 6) return '';
  return `tel:${cleaned}`;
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
  onClientLogout: () => void;
  authToken: string | null;
  initialAuthModal?: 'login' | 'signup' | null;
}

interface BetSlipSelection {
  match: MatchMarket;
  runner: OddsRunner;
  side: 'BACK' | 'LAY';
  odds: number;
  marketType: 'MO' | 'BM' | 'FANCY';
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
  onClientLogout,
  authToken,
  initialAuthModal = null,
}) => {
  const pwa = usePWAInstall();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeBottomTab, setActiveBottomTabState] = useState<BottomNavTab>('home');
  const [tabHistory, setTabHistory] = useState<BottomNavTab[]>([]);
  const setActiveBottomTab = (next: BottomNavTab) => {
    setActiveBottomTabState((curr) => {
      if (curr !== next) {
        setTabHistory((prev) => [...prev.slice(-15), curr]);
      }
      return next;
    });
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
  const [authBranchCode, setAuthBranchCode] = useState('');
  const [authCountryCode, setAuthCountryCode] = useState('+91');
  const [authPhone, setAuthPhone] = useState('');
  const [authOtpChannel, setAuthOtpChannel] = useState<'WHATSAPP' | 'SMS'>('WHATSAPP');
  const [authOtpCode, setAuthOtpCode] = useState('');
  const [authOtpSent, setAuthOtpSent] = useState(false);
  const [authOtpHint, setAuthOtpHint] = useState<string | null>(null);
  const [authOtpBusy, setAuthOtpBusy] = useState(false);
  const [authOtpStatus, setAuthOtpStatus] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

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

  // Free & Real Casino Table Modal & Lobby Filters
  const [activeCasinoGame, setActiveCasinoGame] = useState<CasinoGameItem | null>(null);
  const [activeCasinoBackendId, setActiveCasinoBackendId] = useState<string | null>(null);
  const [casinoPlayMode, setCasinoPlayMode] = useState<'FREE' | 'REAL'>('FREE');
  const [demoChips, setDemoChips] = useState<number>(50000);
  const [casinoPick, setCasinoPick] = useState<string>('');
  const [casinoStake, setCasinoStake] = useState<number>(500);
  const [casinoPlaying, setCasinoPlaying] = useState(false);
  const [casinoHistoryMap, setCasinoHistoryMap] = useState<Record<string, string[]>>({});
  const [casinoCards, setCasinoCards] = useState<{ left: string; right: string; center?: string } | null>(null);
  const [casinoOutcome, setCasinoOutcome] = useState<{
    won: boolean;
    winningLabel: string;
    profit: number;
    mode: 'FREE' | 'REAL';
  } | null>(null);
  const [casinoError, setCasinoError] = useState('');
  const [casinoScore, setCasinoScore] = useState<{ wins: number; losses: number }>({ wins: 0, losses: 0 });
  const [casinoSearch, setCasinoSearch] = useState('');
  const [casinoProvider, setCasinoProvider] = useState<CasinoProviderFilter>('ALL');
  const [casinoCategory, setCasinoCategory] = useState<CasinoCategoryFilter>('ALL');
  const [recentCasinoIds, setRecentCasinoIds] = useState<string[]>([]);
  const [demoLoginLoading, setDemoLoginLoading] = useState(false);

  // Live APILX Multi-Provider Catalog & Launcher (Amatic, PGSoft, Amusnet, Pragmatic)
  const [apilxProviders, setApilxProviders] = useState<
    Array<{ id: ApilxProviderId; name: string; configured: boolean; gameCount?: number }>
  >([
    { id: 'amatic', name: 'Amatic', configured: false },
    { id: 'pgsoft', name: 'PGSoft', configured: false },
    { id: 'amusnet', name: 'Amusnet', configured: false },
    { id: 'pragmatic', name: 'Pragmatic', configured: false },
  ]);
  const [apilxCatalogProvider, setApilxCatalogFilter] = useState<'all' | ApilxProviderId>('all');
  const [apilxCatalogSearch, setApilxCatalogSearch] = useState<string>('');
  const [apilxCatalogGames, setApilxCatalogGames] = useState<ApilxCatalogGame[]>([]);
  const [apilxCatalogLoading, setApilxCatalogLoading] = useState<boolean>(false);
  const [apilxCatalogVisibleCount, setApilxCatalogVisibleCount] = useState<number>(24);
  const [apilxLaunching, setApilxLaunching] = useState(false);
  const [apilxLaunchError, setApilxLaunchError] = useState<string>('');
  const [activeApilxSession, setActiveApilxSession] = useState<{
    url: string;
    providerName: string;
    gameID: number | string;
    gameName?: string;
  } | null>(null);

  // BETNEX Live Casino Catalog State (175+ Providers / 17,500+ Games)
  const [betnexConfigured, setBetnexConfigured] = useState<boolean>(false);
  const [betnexProviders, setBetnexProviders] = useState<BetnexProviderItem[]>([]);
  const [betnexSelectedProvider, setBetnexSelectedProvider] = useState<string>('');
  const [betnexGames, setBetnexGames] = useState<BetnexCatalogGame[]>([]);
  const [betnexGamesLoading, setBetnexGamesLoading] = useState<boolean>(false);
  const [betnexSearch, setBetnexSearch] = useState<string>('');
  const [betnexVisibleCount, setBetnexVisibleCount] = useState<number>(24);
  const [betnexLaunching, setBetnexLaunching] = useState<boolean>(false);
  const [betnexLaunchError, setBetnexLaunchError] = useState<string>('');

  useEffect(() => {
    if (!authToken || !activeApilxSession) return;
    void onRefreshClientData();
    const timer = window.setInterval(() => {
      void onRefreshClientData();
    }, 2500);
    const handleFocusRefresh = () => {
      if (document.visibilityState === 'visible') {
        void onRefreshClientData();
      }
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [authToken, activeApilxSession, onRefreshClientData]);

  useEffect(() => {
    let active = true;
    setApilxCatalogLoading(true);
    fetch('/api/client/apilx/gamelist')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            providers?: Array<{ id: ApilxProviderId; name: string; configured: boolean; gameCount?: number }>;
            games?: ApilxCatalogGame[];
          } | null
        ) => {
          if (!active || !data) return;
          if (data.providers && data.providers.length > 0) {
            setApilxProviders(data.providers);
          }
          if (Array.isArray(data.games)) {
            setApilxCatalogGames(data.games);
          }
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setApilxCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeBottomTab]);

  useEffect(() => {
    let active = true;
    fetch('/api/client/betnex/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            providers?: BetnexProviderItem[];
          } | null
        ) => {
          if (!active || !data) return;
          setBetnexConfigured(Boolean(data.configured));
          const list = Array.isArray(data.providers) ? data.providers : [];
          setBetnexProviders(list);
          if (list.length > 0) {
            setBetnexSelectedProvider((prev) => prev || list[0].code);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBottomTab]);

  useEffect(() => {
    if (!betnexConfigured || !betnexSelectedProvider) return;
    let active = true;
    setBetnexGamesLoading(true);
    setBetnexLaunchError('');
    fetch(`/api/client/betnex/games?provider=${encodeURIComponent(betnexSelectedProvider)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { games?: BetnexCatalogGame[]; error?: string } | null) => {
        if (!active || !data) return;
        setBetnexGames(Array.isArray(data.games) ? data.games : []);
        if (data.error && (!data.games || data.games.length === 0)) {
          setBetnexLaunchError(data.error);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setBetnexGamesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [betnexConfigured, betnexSelectedProvider]);

  const filteredBetnexGames = useMemo(() => {
    const q = betnexSearch.trim().toLowerCase();
    if (!q) return betnexGames;
    return betnexGames.filter(
      (g) => g.name.toLowerCase().includes(q) || g.type.toLowerCase().includes(q)
    );
  }, [betnexGames, betnexSearch]);

  const handleLaunchBetnexGame = async (game: BetnexCatalogGame) => {
    setBetnexLaunchError('');
    if (!authToken || !clientAccount) {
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
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          gameId: game.id,
          provider: game.provider,
          platform: isMobile ? 2 : 1,
          homeUrl: typeof window !== 'undefined' ? window.location.href : undefined,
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
      setActiveApilxSession({
        url: safeLaunchUrl,
        providerName: data.provider || game.provider,
        gameID: game.id,
        gameName: data.gameName || game.name,
      });
    } catch {
      setBetnexLaunchError('Network error while connecting to live game server.');
    } finally {
      setBetnexLaunching(false);
    }
  };

  const filteredApilxGames = useMemo(() => {
    const q = apilxCatalogSearch.trim().toLowerCase();
    return apilxCatalogGames.filter((g) => {
      if (apilxCatalogProvider !== 'all' && g.provider !== apilxCatalogProvider) return false;
      if (q) {
        return (
          g.name.toLowerCase().includes(q) ||
          g.vendorId.toLowerCase().includes(q) ||
          g.providerName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [apilxCatalogGames, apilxCatalogProvider, apilxCatalogSearch]);

  const handleLaunchApilxGame = async (providerId: ApilxProviderId, gameID: number) => {
    setApilxLaunchError('');
    if (!authToken || !clientAccount) {
      setAuthModalMode('login');
      return;
    }
    setApilxLaunching(true);
    try {
      const resp = await fetch('/api/client/apilx/launch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider: providerId,
          gameID,
          lang: 'en',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        providerName?: string;
        gameID?: number;
        error?: string;
      };
      if (!resp.ok || !data.url) {
        setApilxLaunchError(data.error || 'Could not launch provider game.');
        return;
      }
      const safeLaunchUrl = sanitizeExternalHref(data.url, false);
      if (!safeLaunchUrl) {
        setApilxLaunchError('Provider returned an invalid game URL.');
        return;
      }
      setActiveApilxSession({
        url: safeLaunchUrl,
        providerName: data.providerName || providerId.toUpperCase(),
        gameID: data.gameID || gameID,
      });
    } catch {
      setApilxLaunchError('Network error while connecting to live game server.');
    } finally {
      setApilxLaunching(false);
    }
  };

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
  const [statementFilter, setStatementFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW' | 'BET'>('ALL');
  const [betHistoryFilter, setBetHistoryFilter] = useState<'ALL' | 'MATCHED' | 'SETTLED_WON' | 'SETTLED_LOST' | 'VOID'>('ALL');
  const [buttonValuesDraft, setButtonValuesDraft] = useState<number[]>(DEFAULT_BUTTON_VALUES);
  const [buttonValuesSaving, setButtonValuesSaving] = useState(false);
  const [buttonValuesMsg, setButtonValuesMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponStatus, setCouponStatus] = useState<string | null>(null);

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
  const effectiveSupportTelHref = useMemo(
    () => sanitizeTelHref(effectiveSupportPhone),
    [effectiveSupportPhone]
  );
  const safeApkHref = useMemo(
    () => sanitizeExternalHref(bootstrap.apkDownloadUrl, true),
    [bootstrap.apkDownloadUrl]
  );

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
    if (activeApilxSession) {
      setActiveApilxSession(null);
      void onRefreshClientData();
      return true;
    }
    if (activeCasinoGame) {
      setActiveCasinoGame(null);
      return true;
    }
    if (dwModalOpen) {
      setDwModalOpen(null);
      return true;
    }
    if (authModalMode) {
      setAuthModalMode(null);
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
    if (tabHistory.length > 0) {
      const prev = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setActiveBottomTabState(prev);
      return true;
    }
    if (activeBottomTab !== 'home') {
      setActiveBottomTabState('home');
      return true;
    }
    return false;
  };

  useDoubleFingerBack(handleClientBack, true);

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

  const selectedMatch = useMemo(
    () => bootstrap.matches.find((m) => m.id === selectedMatchId) || null,
    [bootstrap.matches, selectedMatchId]
  );

  const openMatchedBets = useMemo(
    () => clientBets.filter((b) => b.status === 'MATCHED'),
    [clientBets]
  );

  const getBookmakerRunners = (match: MatchMarket): OddsRunner[] => {
    if (match.bmRunners && match.bmRunners.length > 0) return match.bmRunners;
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
    includePreviewSlip: boolean
  ): Record<string, { current: number; projected: number }> => {
    const map: Record<string, { current: number; projected: number }> = {};
    for (const r of match.runners) {
      map[r.name] = { current: 0, projected: 0 };
    }
    const matchOpenBets = openMatchedBets.filter(
      (b) => b.matchId === match.id && (b.marketType === 'MO' || b.marketType === 'BM')
    );
    for (const b of matchOpenBets) {
      for (const r of match.runners) {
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
      (betSlip.marketType === 'MO' || betSlip.marketType === 'BM') &&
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
      for (const r of match.runners) {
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

  const estimateCashoutPnl = (bet: BetRecord): number => {
    const match = bootstrap.matches.find((m) => m.id === bet.matchId);
    const sourceRunners =
      bet.marketType === 'BM' && match ? getBookmakerRunners(match) : match?.runners;
    const runner = sourceRunners?.find((r) => r.name === bet.runnerName);
    const liveLay = runner ? Math.max(1.02, runner.layPrice) : bet.odds;
    const liveBack = runner ? Math.max(1.02, runner.backPrice) : bet.odds;
    const rawPnl =
      bet.side === 'BACK'
        ? (bet.odds / liveLay - 1) * bet.stake
        : (1 - bet.odds / liveBack) * bet.stake;
    return Math.max(
      -bet.liability,
      Math.min(bet.potentialProfit, Math.round(rawPnl * 100) / 100)
    );
  };

  const submitDirectBet = async (
    selection: BetSlipSelection,
    betStake: number
  ) => {
    if (!clientAccount || !authToken) {
      setAuthModalMode('login');
      return;
    }
    setBetSubmitting(true);
    setBetFeedback(null);
    try {
      const res = await fetch('/api/client/bets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          matchId: selection.match.id,
          runnerName: selection.runner.name,
          side: selection.side,
          marketType: selection.marketType,
          odds: selection.odds,
          stake: betStake,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBetFeedback({ type: 'err', text: data.error || 'Unable to place bet.' });
      } else {
        setBetFeedback({
          type: 'ok',
          text: `Bet Matched: ${selection.side} ${betStake.toLocaleString()} @ ${selection.odds} on ${selection.runner.name}`,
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
    customOdds?: number
  ) => {
    if (match.betLocked) return;
    const odds = customOdds ?? (side === 'BACK' ? runner.backPrice : runner.layPrice);
    const nextSlip: BetSlipSelection = { match, runner, side, odds, marketType };
    setBetSlip(nextSlip);
    setSidebarTab('betslip');
    setBetFeedback(null);
    if (oneClickEnabled && clientAccount && authToken && oneClickStake >= 100) {
      setStake(oneClickStake);
      void submitDirectBet(nextSlip, oneClickStake);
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

  const handleCashOutBet = async (betId: string) => {
    if (!authToken) return;
    setCashoutBusyId(betId);
    setBetFeedback(null);
    try {
      const res = await fetch(`/api/client/bets/${betId}/cashout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setBetFeedback({ type: 'err', text: data.error || 'Cash Out failed.' });
      } else {
        const pnlVal = Number(data.cashoutPnl || 0);
        setBetFeedback({
          type: 'ok',
          text: `Cashed Out (${pnlVal >= 0 ? `+${pnlVal.toLocaleString()}` : pnlVal.toLocaleString()} P/L settled to wallet)`,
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
    const digits = authPhone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      setAuthError('Please enter a valid mobile number first.');
      return;
    }
    setAuthOtpBusy(true);
    try {
      const res = await fetch('/api/client/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: authCountryCode,
          phone: digits,
          channel: authOtpChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not send OTP.');
      } else {
        setAuthOtpSent(true);
        setAuthOtpHint(data.verificationCode || null);
        setAuthOtpStatus(data.message || 'OTP sent.');
      }
    } catch {
      setAuthError('Unable to reach OTP service.');
    } finally {
      setAuthOtpBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authModalMode === 'signup') {
      if (!authOtpSent) {
        setAuthError('Please click Send OTP and verify your mobile number first.');
        return;
      }
      if (!authOtpCode.trim()) {
        setAuthError('Please enter the 6-digit OTP.');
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
              otpChannel: authOtpChannel,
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
        setAuthOtpHint(null);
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
          text: `${dwModalOpen} request of ${dwAmount.toLocaleString()} submitted (Pending Dashboard Desk approval).`,
        });
        setDwReference('');
        setDwSlipImage('');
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

  const buildDealtCardsForWinner = (game: CasinoGameItem, winningLabel: string) => {
    const highCards = ['K♠', 'A♥', 'Q♦', 'J♣', '10♠'];
    const lowCards = ['3♦', '5♣', '4♠', '6♥', '2♣'];
    const midCard = ['7♥', '7♠', '7♦'][Math.floor(Math.random() * 3)];
    const pickH = () => highCards[Math.floor(Math.random() * highCards.length)];
    const pickL = () => lowCards[Math.floor(Math.random() * lowCards.length)];

    if (game.slug === 'lucky_7') {
      if (winningLabel.includes('7 Up')) return { left: '9♠', right: 'K♦', center: 'J♥' };
      if (winningLabel.includes('7 Down')) return { left: '2♣', right: '5♦', center: '4♠' };
      return { left: '7♠', right: '7♦', center: midCard };
    }
    const firstOpt = game.options[0]?.label;
    if (winningLabel === firstOpt) {
      return { left: pickH(), right: pickL(), center: 'WIN' };
    }
    if (winningLabel.toLowerCase().includes('tie')) {
      return { left: '9♠', right: '9♥', center: 'TIE' };
    }
    return { left: pickL(), right: pickH(), center: 'WIN' };
  };

  const openCasinoTable = (game: CasinoGameItem, backendIdOverride?: string) => {
    setActiveCasinoGame(game);
    setActiveCasinoBackendId(backendIdOverride || game.id);
    setCasinoPick(game.options[0]?.label || '');
    setCasinoStake(game.minBet);
    setCasinoOutcome(null);
    setCasinoCards(null);
    setCasinoError('');
    setCasinoPlayMode(game.freePlayEnabled ? 'FREE' : 'REAL');
  };

  const openCuratedCasinoTile = (tile: CuratedCasinoTile) => {
    setRecentCasinoIds((prev) => [tile.id, ...prev.filter((id) => id !== tile.id)].slice(0, 12));
    const matchedBackend =
      bootstrap.casinoGames.find((g) => g.slug === tile.backendSlug) || bootstrap.casinoGames[0];
    const tableGame: CasinoGameItem = {
      id: matchedBackend?.id || tile.id,
      slug: tile.backendSlug || matchedBackend?.slug || 'teen_patti',
      title: tile.title,
      subtitle: tile.subtitle,
      minBet: tile.minBet,
      maxBet: tile.maxBet,
      enabled: true,
      freePlayEnabled: matchedBackend ? matchedBackend.freePlayEnabled : true,
      source: matchedBackend?.source || 'managed',
      launchUrl: matchedBackend?.launchUrl,
      options: tile.options.length > 0 ? tile.options : matchedBackend?.options || [{ label: 'Player A', odds: 1.98 }, { label: 'Player B', odds: 1.98 }],
    };
    openCasinoTable(tableGame, matchedBackend?.id || tableGame.id);
  };

  const filteredLobbyTiles = useMemo(() => {
    const q = casinoSearch.trim().toLowerCase();
    return CASINO_LOBBY_GRID.filter((tile) => {
      if (casinoProvider === 'RECENT' && !recentCasinoIds.includes(tile.id)) return false;
      if (casinoProvider !== 'ALL' && casinoProvider !== 'RECENT' && tile.provider !== casinoProvider) {
        return false;
      }
      if (casinoCategory !== 'ALL' && tile.category !== casinoCategory) {
        return false;
      }
      if (q && !tile.title.toLowerCase().includes(q) && !tile.subtitle.toLowerCase().includes(q) && !tile.provider.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [casinoSearch, casinoProvider, casinoCategory, recentCasinoIds]);

  const handlePlayCasinoRound = async () => {
    if (!activeCasinoGame || !casinoPick) return;
    setCasinoError('');

    if (casinoPlayMode === 'FREE') {
      if (casinoStake <= 0 || casinoStake > demoChips) {
        setCasinoError('Adjust your Free Play stake within your practice chips.');
        return;
      }
      setCasinoPlaying(true);
      setCasinoCards(null);
      setTimeout(() => {
        const pickedOpt = activeCasinoGame.options.find((o) => o.label === casinoPick) || activeCasinoGame.options[0];
        const randomIndex = Math.floor(Math.random() * activeCasinoGame.options.length);
        const winningOpt = activeCasinoGame.options[randomIndex];
        const won = winningOpt.label === pickedOpt.label;
        const profit = won ? Math.round((pickedOpt.odds - 1) * casinoStake) : -casinoStake;
        setDemoChips((prev) => prev + profit);
        setCasinoCards(buildDealtCardsForWinner(activeCasinoGame, winningOpt.label));
        setCasinoScore((prev) => ({
          wins: prev.wins + (won ? 1 : 0),
          losses: prev.losses + (won ? 0 : 1),
        }));
        setCasinoHistoryMap((prev) => ({
          ...prev,
          [activeCasinoGame.id]: [winningOpt.label, ...(prev[activeCasinoGame.id] || [])].slice(0, 10),
        }));
        setCasinoOutcome({
          won,
          winningLabel: winningOpt.label,
          profit,
          mode: 'FREE',
        });
        setCasinoPlaying(false);
      }, 450);
      return;
    }

    // REAL CHIPS MODE
    if (!clientAccount || !authToken) {
      setAuthModalMode('login');
      return;
    }

    setCasinoPlaying(true);
    setCasinoCards(null);
    try {
      const res = await fetch('/api/client/casino/play', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          gameId: activeCasinoBackendId || activeCasinoGame.id,
          optionLabel: casinoPick,
          stake: casinoStake,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCasinoError(data.error || 'Unable to play round.');
      } else {
        setCasinoCards(buildDealtCardsForWinner(activeCasinoGame, data.winningLabel));
        setCasinoScore((prev) => ({
          wins: prev.wins + (data.won ? 1 : 0),
          losses: prev.losses + (data.won ? 0 : 1),
        }));
        setCasinoHistoryMap((prev) => ({
          ...prev,
          [activeCasinoGame.id]: [data.winningLabel, ...(prev[activeCasinoGame.id] || [])].slice(0, 10),
        }));
        setCasinoOutcome({
          won: data.won,
          winningLabel: data.winningLabel,
          profit: data.profit,
          mode: 'REAL',
        });
        await onRefreshClientData();
      }
    } catch {
      setCasinoError('Network error during casino round.');
    } finally {
      setCasinoPlaying(false);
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
    <div className="min-h-screen bg-[#18150b] text-[#f7f4eb] pb-20 lg:pb-8">
      {/* Android / Tablet APK Install Top Strip (matching Download APK + (i) + X design) */}
      {!apkBannerDismissed && !pwa.isInstalled && (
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
      <header className="sticky top-0 z-40 bg-[#403513]/95 backdrop-blur border-b border-[#f5cc2e]/25">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="w-9 h-9 rounded-full bg-white text-[#14120a] flex items-center justify-center hover:bg-[#f5cc2e] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveBottomTab('home');
                setSelectedSport('all');
                setSelectedMatchId(null);
              }}
              className="text-left focus-visible:outline-none shrink-0"
            >
              <WinzillLogo />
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

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {clientAccount ? (
              <div ref={profileMenuRef} className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveBottomTab('preferences')}
                  className="text-right leading-tight tabular-nums hover:opacity-90"
                >
                  <div className="text-[11px] sm:text-xs font-extrabold text-white flex items-center justify-end gap-1">
                    <Wallet className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>{clientAccount.chips.toFixed(2)}</span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#e5dec2] flex items-center justify-end gap-1.5">
                    <span className="underline decoration-[#f5cc2e]/70">
                      Exp: {clientAccount.exposure.toFixed(2)}
                    </span>
                  </div>
                </button>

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
                  disabled={demoLoginLoading}
                  onClick={handleDemoLogin}
                  className="px-3 sm:px-4 py-1.5 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  {demoLoginLoading ? 'Loading...' : 'Demo'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('login');
                    setAuthError('');
                  }}
                  className="px-4 sm:px-5 py-1.5 rounded-full bg-[#f5cc2e] text-[#14120a] text-xs sm:text-sm font-bold hover:bg-[#ffd94a] transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('signup');
                    setAuthError('');
                  }}
                  className="px-4 sm:px-5 py-1.5 rounded-full bg-[#6d5f24] border border-[#f5cc2e]/40 text-white text-xs sm:text-sm font-semibold hover:bg-[#7d6d2b] transition-colors whitespace-nowrap shrink-0"
                >
                  Signup
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Gold News Ticker */}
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

      {/* Prominent Full-Width DEPOSIT & WITHDRAW Bar when Client is Logged In */}
      {clientAccount && (
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-3">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setDwStatusMsg(null);
                setDwSlipImage('');
                setDwModalOpen('DEPOSIT');
              }}
              className="py-2.5 px-4 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-display font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <PiggyBank className="w-5 h-5" />
              <span>DEPOSIT</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDwStatusMsg(null);
                setDwSlipImage('');
                setDwModalOpen('WITHDRAW');
              }}
              className="py-2.5 px-4 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white font-display font-black text-sm sm:text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <HandCoins className="w-5 h-5" />
              <span>WITHDRAW</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content + Desktop Bet Slip Grid */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center Main Exchange Column */}
        <main className="lg:col-span-8 xl:col-span-9 space-y-6">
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
                    24/7 Customer Support Desk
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
                    <div className="p-3.5 rounded-lg bg-[#1a170c] border border-white/10">
                      <div className="text-xs text-[#b9b092]">Current Exposure</div>
                      <div className="text-lg font-mono font-bold text-rose-400 tabular-nums mt-1">
                        {clientAccount.exposure.toLocaleString()}
                      </div>
                    </div>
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
                        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] text-[#b9b092] uppercase">Bank Account No</div>
                            <div className="font-mono font-bold text-white truncate">{activePayment.accountNumber || '-'}</div>
                            <div className="text-[11px] text-[#c7bfa2] truncate">IFSC: {activePayment.ifscCode || '-'}</div>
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
                        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10">
                          <div className="text-[10px] text-[#b9b092] uppercase">Bank &amp; Holder</div>
                          <div className="font-bold text-white truncate">{activePayment.bankName || '-'}</div>
                          <div className="text-[11px] text-[#c7bfa2] truncate">{activePayment.accountHolder || '-'}</div>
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
                  <div>
                    <h3 className="text-sm font-bold text-[#f5cc2e] uppercase tracking-wider mb-2">
                      Account Statement
                    </h3>
                    <div className="overflow-x-auto rounded-lg border border-white/10">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#161309] text-[#d6cfb4]">
                          <tr>
                            <th className="px-3 py-2.5">Date</th>
                            <th className="px-3 py-2.5">Remark</th>
                            <th className="px-3 py-2.5 text-right">Credit</th>
                            <th className="px-3 py-2.5 text-right">Debit</th>
                            <th className="px-3 py-2.5 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 tabular-nums">
                          {clientLedger.map((row) => (
                            <tr key={row.id} className="hover:bg-white/5">
                              <td className="px-3 py-2 text-[#b9b092]">
                                {new Date(row.createdAt).toLocaleString()}
                              </td>
                              <td className="px-3 py-2 text-white">{row.remark}</td>
                              <td className="px-3 py-2 text-right font-mono text-emerald-400">
                                {row.credit > 0 ? `+${row.credit.toLocaleString()}` : '-'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-rose-400">
                                {row.debit > 0 ? `-${row.debit.toLocaleString()}` : '-'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-[#f5cc2e]">
                                {row.balanceAfter.toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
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
              {/* Hero Promo Cards + Check your Bonuses Strip (Matching Screenshot) */}
              {activeBottomTab === 'home' && (
                <>
                  <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="relative h-44 sm:h-48 rounded-xl overflow-hidden border border-[#f5cc2e]/25 group">
                      <img
                        src={PROMO_IMAGES.joiningBonus}
                        alt="500% Joining Bonus"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
                      <div className="absolute inset-0 p-4 flex flex-col justify-between">
                        <div>
                          <p className="text-sm font-bold text-white leading-snug">
                            Get <span className="text-[#f5cc2e]">500%</span>
                            <br />
                            Joining Bonus
                          </p>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (!clientAccount) {
                                setAuthModalMode('signup');
                              } else {
                                setDwStatusMsg(null);
                                setDwModalOpen('DEPOSIT');
                              }
                            }}
                            className="px-4 py-1.5 rounded-full bg-white text-[#14120a] text-xs font-bold shadow hover:bg-[#f5cc2e] transition-colors"
                          >
                            Deposit Now
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="relative h-44 sm:h-48 rounded-xl overflow-hidden border border-[#f5cc2e]/25 group">
                      <img
                        src={PROMO_IMAGES.affiliateVip}
                        alt="Join Our Affiliate Program"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
                      <div className="absolute inset-0 p-4 flex flex-col justify-between">
                        <div>
                          <p className="text-sm font-bold text-white leading-snug">
                            Join Our Affiliate Program
                          </p>
                          <p className="text-[11px] text-[#f5cc2e] mt-1">Earn daily commission</p>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setAffiliateModalOpen(true)}
                            className="px-4 py-1.5 rounded-full bg-white text-[#14120a] text-xs font-bold shadow hover:bg-[#f5cc2e] transition-colors"
                          >
                            Join Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Check your Bonuses + Claim Now Strip */}
                  <div className="rounded-xl bg-[#493e12] border border-[#f5cc2e]/40 px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Gift className="w-4 h-4 text-[#f5cc2e] shrink-0" />
                      <span>Check your Bonuses 💰😍</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBonusModalOpen(true)}
                      className="px-4 py-1.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-xs font-extrabold shadow transition-colors shrink-0"
                    >
                      Claim Now
                    </button>
                  </div>
                </>
              )}

              {/* Interactive Sport Filter Strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSport('all');
                    setActiveBottomTab('home');
                    setSelectedMatchId(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    selectedSport === 'all' && activeBottomTab !== 'inplay' && activeBottomTab !== 'casino'
                      ? 'bg-[#f5cc2e] text-[#14120a]'
                      : 'bg-[#2a2511] text-[#d6cfb4] hover:bg-[#3a3317]'
                  }`}
                >
                  All Markets
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSport('inplay');
                    setActiveBottomTab('inplay');
                    setSelectedMatchId(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    selectedSport === 'inplay' || activeBottomTab === 'inplay'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#2a2511] text-[#d6cfb4] hover:bg-[#3a3317]'
                  }`}
                >
                  In-Play Live
                </button>
                {enabledSports
                  .filter((s) => s.sport !== 'casino' && s.sport !== 'fantasy')
                  .map((s) => (
                    <button
                      key={s.sport}
                      type="button"
                      onClick={() => {
                        setSelectedSport(s.sport);
                        setActiveBottomTab('sportsbook');
                        setSelectedMatchId(null);
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        selectedSport === s.sport && activeBottomTab !== 'casino'
                          ? 'bg-[#f5cc2e] text-[#14120a]'
                          : 'bg-[#2a2511] text-[#d6cfb4] hover:bg-[#3a3317]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('casino');
                    setSelectedMatchId(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    activeBottomTab === 'casino'
                      ? 'bg-[#f5cc2e] text-[#14120a]'
                      : 'bg-[#2a2511] text-[#f5cc2e] hover:bg-[#3a3317]'
                  }`}
                >
                  Free & Live Casino
                </button>
              </div>

              {/* TOP MATCHES / FULL EXCHANGE MARKET ARENA */}
              {activeBottomTab !== 'casino' && selectedMatch ? (
                <section className="space-y-4">
                  {/* Match Arena Header */}
                  <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/30 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMatchId(null)}
                        className="px-3 py-1.5 rounded-lg bg-[#14120a] border border-[#f5cc2e]/30 text-[#f5cc2e] text-xs font-bold hover:bg-[#362f14]"
                      >
                        ← All Markets
                      </button>
                      <div className="flex items-center gap-2 text-xs text-[#d6cfb4]">
                        <span>{SPORT_LABELS[selectedMatch.sport]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedMatch.league}</span>
                        {selectedMatch.source === 'api' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-semibold">Live API Feed</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
                          {selectedMatch.title}
                        </h2>
                        <div className="text-xs text-[#e5dec2] mt-0.5 tabular-nums">
                          {selectedMatch.scoreText || selectedMatch.startTime}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedMatch.isLive && (
                          <span className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-extrabold uppercase">
                            IN-PLAY LIVE
                          </span>
                        )}
                        {selectedMatch.betLocked && (
                          <span className="px-2.5 py-1 rounded bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" />
                            Suspended
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 1. MATCH ODDS MARKET (3-Depth Exchange Ladder + Live Runner Book) */}
                  <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/25 overflow-hidden">
                    <div className="bg-[#14120a] px-4 py-2.5 border-b border-[#f5cc2e]/20 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm text-[#f5cc2e] uppercase">
                          Match Odds
                        </span>
                        <span className="text-[11px] text-[#c7bfa2]">Cash Out Enabled</span>
                      </div>
                      <span className="text-[11px] font-mono text-[#c7bfa2] tabular-nums">
                        Min 100 · Max 500,000
                      </span>
                    </div>

                    {selectedMatch.betLocked ? (
                      <div className="p-6 text-center text-xs text-rose-300 font-semibold">
                        Match Odds suspended by exchange control.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/10">
                        <div className="px-4 py-2 grid grid-cols-12 text-[11px] font-semibold text-[#b9b092] bg-[#1b170b]">
                          <div className="col-span-6 sm:col-span-6">Runner / Position</div>
                          <div className="col-span-3 sm:col-span-3 text-center text-sky-300">Back (Lagao)</div>
                          <div className="col-span-3 sm:col-span-3 text-center text-rose-300">Lay (Khao)</div>
                        </div>
                        {(() => {
                          const book = computeMatchRunnerBook(selectedMatch, true);
                          return selectedMatch.runners.map((runner) => {
                            const pos = book[runner.name] || { current: 0, projected: 0 };
                            const b1 = Math.max(1.01, Math.round((runner.backPrice - 0.02) * 100) / 100);
                            const b2 = Math.max(1.01, Math.round((runner.backPrice - 0.01) * 100) / 100);
                            const l2 = Math.round((runner.layPrice + 0.01) * 100) / 100;
                            const l3 = Math.round((runner.layPrice + 0.02) * 100) / 100;
                            return (
                              <div
                                key={runner.name}
                                className="px-4 py-2.5 grid grid-cols-12 items-center gap-2 hover:bg-white/5"
                              >
                                <div className="col-span-6 sm:col-span-6 min-w-0">
                                  <div className="font-bold text-sm text-white truncate">{runner.name}</div>
                                  <div className="text-[11px] font-mono tabular-nums flex items-center gap-2 mt-0.5">
                                    <span
                                      className={
                                        pos.current > 0
                                          ? 'text-emerald-400 font-bold'
                                          : pos.current < 0
                                          ? 'text-rose-400 font-bold'
                                          : 'text-[#9e9678]'
                                      }
                                    >
                                      {pos.current >= 0 ? `+${pos.current.toLocaleString()}` : pos.current.toLocaleString()}
                                    </span>
                                    {pos.projected !== pos.current && (
                                      <span
                                        className={
                                          pos.projected >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'
                                        }
                                      >
                                        → {pos.projected >= 0 ? `+${pos.projected.toLocaleString()}` : pos.projected.toLocaleString()}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Back Ladder */}
                                <div className="col-span-3 grid grid-cols-1 xl:grid-cols-3 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'BACK', 'MO', b1)}
                                    className="hidden xl:block py-1.5 rounded bg-[#a8d4f0]/45 hover:bg-[#a8d4f0]/75 text-white text-center font-mono tabular-nums"
                                  >
                                    <div className="text-xs font-bold">{b1}</div>
                                    <div className="text-[9px] opacity-80">12K</div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'BACK', 'MO', b2)}
                                    className="hidden xl:block py-1.5 rounded bg-[#a8d4f0]/65 hover:bg-[#a8d4f0]/90 text-[#111827] text-center font-mono tabular-nums"
                                  >
                                    <div className="text-xs font-bold">{b2}</div>
                                    <div className="text-[9px] opacity-80">18K</div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'BACK', 'MO')}
                                    className="py-1.5 px-1 rounded bg-[#72bbef] hover:bg-[#52acee] text-[#111827] text-center font-mono tabular-nums transition-colors"
                                  >
                                    <div className="text-xs font-extrabold">{runner.backPrice}</div>
                                    <div className="text-[9px] font-semibold text-slate-800">{runner.backSize}</div>
                                  </button>
                                </div>

                                {/* Lay Ladder */}
                                <div className="col-span-3 grid grid-cols-1 xl:grid-cols-3 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'LAY', 'MO')}
                                    className="py-1.5 px-1 rounded bg-[#faa9ba] hover:bg-[#f78da4] text-[#111827] text-center font-mono tabular-nums transition-colors"
                                  >
                                    <div className="text-xs font-extrabold">{runner.layPrice}</div>
                                    <div className="text-[9px] font-semibold text-slate-800">{runner.laySize}</div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'LAY', 'MO', l2)}
                                    className="hidden xl:block py-1.5 rounded bg-[#f4c7d0]/70 hover:bg-[#f4c7d0]/95 text-[#111827] text-center font-mono tabular-nums"
                                  >
                                    <div className="text-xs font-bold">{l2}</div>
                                    <div className="text-[9px] opacity-80">16K</div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOdds(selectedMatch, runner, 'LAY', 'MO', l3)}
                                    className="hidden xl:block py-1.5 rounded bg-[#f4c7d0]/45 hover:bg-[#f4c7d0]/75 text-white text-center font-mono tabular-nums"
                                  >
                                    <div className="text-xs font-bold">{l3}</div>
                                    <div className="text-[9px] opacity-80">11K</div>
                                  </button>
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </div>

                  {/* 2. BOOKMAKER MARKET (0% Commission Instant Market) */}
                  {selectedMatch.hasBM && !selectedMatch.betLocked && (
                    <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/25 overflow-hidden">
                      <div className="bg-[#14120a] px-4 py-2.5 border-b border-[#f5cc2e]/20 flex items-center justify-between">
                        <span className="font-display font-bold text-sm text-[#f5cc2e] uppercase">
                          Bookmaker (0% Commission)
                        </span>
                        <span className="text-[11px] font-mono text-[#c7bfa2]">Min 100 · Max 200,000</span>
                      </div>
                      <div className="divide-y divide-white/10">
                        {getBookmakerRunners(selectedMatch).map((bmRunner) => (
                          <div
                            key={`bm-${bmRunner.name}`}
                            className="px-4 py-2.5 grid grid-cols-12 items-center gap-2 hover:bg-white/5"
                          >
                            <div className="col-span-6 font-bold text-sm text-white truncate">
                              {bmRunner.name}
                            </div>
                            <div className="col-span-3">
                              <button
                                type="button"
                                onClick={() => handleSelectOdds(selectedMatch, bmRunner, 'BACK', 'BM')}
                                className="w-full py-1.5 rounded bg-[#72bbef] hover:bg-[#52acee] text-[#111827] text-center font-mono tabular-nums"
                              >
                                <div className="text-xs font-extrabold">{bmRunner.backPrice}</div>
                                <div className="text-[9px] font-semibold text-slate-800">{bmRunner.backSize}</div>
                              </button>
                            </div>
                            <div className="col-span-3">
                              <button
                                type="button"
                                onClick={() => handleSelectOdds(selectedMatch, bmRunner, 'LAY', 'BM')}
                                className="w-full py-1.5 rounded bg-[#faa9ba] hover:bg-[#f78da4] text-[#111827] text-center font-mono tabular-nums"
                              >
                                <div className="text-xs font-extrabold">{bmRunner.layPrice}</div>
                                <div className="text-[9px] font-semibold text-slate-800">{bmRunner.laySize}</div>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. FANCY / SESSION MARKET */}
                  {selectedMatch.hasFancy &&
                    selectedMatch.fancyLines &&
                    selectedMatch.fancyLines.length > 0 &&
                    !selectedMatch.betLocked && (
                      <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/25 overflow-hidden">
                        <div className="bg-[#14120a] px-4 py-2.5 border-b border-[#f5cc2e]/20 flex items-center justify-between">
                          <span className="font-display font-bold text-sm text-[#f5cc2e] uppercase">
                            Fancy / Session Market
                          </span>
                          <span className="text-[11px] font-mono text-[#c7bfa2]">NO (Khao) · YES (Lagao)</span>
                        </div>
                        <div className="divide-y divide-white/10">
                          {selectedMatch.fancyLines.map((fl) => {
                            const noOdds = Math.max(1.05, Math.round((1 + fl.noPrice / 100) * 100) / 100);
                            const yesOdds = Math.max(1.05, Math.round((1 + fl.yesPrice / 100) * 100) / 100);
                            return (
                              <div
                                key={fl.id}
                                className="px-4 py-2.5 grid grid-cols-12 items-center gap-2 hover:bg-white/5"
                              >
                                <div className="col-span-6">
                                  <div className="font-semibold text-xs sm:text-sm text-white">{fl.title}</div>
                                  <div className="text-[10px] text-[#b9b092]">Min 100 · Max 50,000</div>
                                </div>
                                <div className="col-span-3">
                                  <button
                                    type="button"
                                    disabled={fl.locked}
                                    onClick={() =>
                                      handleSelectOdds(
                                        selectedMatch,
                                        {
                                          name: `${fl.title} (NO ${fl.noRun})`,
                                          backPrice: noOdds,
                                          backSize: String(fl.noPrice),
                                          layPrice: noOdds,
                                          laySize: String(fl.noPrice),
                                        },
                                        'LAY',
                                        'FANCY',
                                        noOdds
                                      )
                                    }
                                    className="w-full py-1.5 rounded bg-[#faa9ba] hover:bg-[#f78da4] text-[#111827] text-center font-mono tabular-nums disabled:opacity-50"
                                  >
                                    <div className="text-xs font-extrabold">{fl.noRun}</div>
                                    <div className="text-[9px] font-semibold text-slate-800">{fl.noPrice}</div>
                                  </button>
                                </div>
                                <div className="col-span-3">
                                  <button
                                    type="button"
                                    disabled={fl.locked}
                                    onClick={() =>
                                      handleSelectOdds(
                                        selectedMatch,
                                        {
                                          name: `${fl.title} (YES ${fl.yesRun})`,
                                          backPrice: yesOdds,
                                          backSize: String(fl.yesPrice),
                                          layPrice: yesOdds,
                                          laySize: String(fl.yesPrice),
                                        },
                                        'BACK',
                                        'FANCY',
                                        yesOdds
                                      )
                                    }
                                    className="w-full py-1.5 rounded bg-[#72bbef] hover:bg-[#52acee] text-[#111827] text-center font-mono tabular-nums disabled:opacity-50"
                                  >
                                    <div className="text-xs font-extrabold">{fl.yesRun}</div>
                                    <div className="text-[9px] font-semibold text-slate-800">{fl.yesPrice}</div>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* 4. MATCH OPEN BETS & INSTANT CASH OUT */}
                  {clientAccount && openMatchedBets.some((b) => b.matchId === selectedMatch.id) && (
                    <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/25 overflow-hidden">
                      <div className="bg-[#14120a] px-4 py-2.5 border-b border-[#f5cc2e]/20 flex items-center justify-between">
                        <span className="font-display font-bold text-xs text-[#f5cc2e] uppercase">
                          Matched Bets on This Match
                        </span>
                        <span className="text-[11px] text-[#c7bfa2] tabular-nums">
                          {openMatchedBets.filter((b) => b.matchId === selectedMatch.id).length} Open
                        </span>
                      </div>
                      <div className="divide-y divide-white/10 text-xs">
                        {openMatchedBets
                          .filter((b) => b.matchId === selectedMatch.id)
                          .map((b) => {
                            const canCashout = b.marketType === 'MO' || b.marketType === 'BM';
                            const estPnl = canCashout ? estimateCashoutPnl(b) : 0;
                            return (
                              <div
                                key={b.id}
                                className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div>
                                  <div className="font-bold text-white">
                                    <span className={b.side === 'BACK' ? 'text-sky-300' : 'text-rose-300'}>
                                      {b.side}
                                    </span>{' '}
                                    {b.runnerName}
                                  </div>
                                  <div className="text-[11px] text-[#c7bfa2] font-mono tabular-nums">
                                    {b.marketType} · Odds {b.odds} · Stake {b.stake.toLocaleString()} · Liab {b.liability.toLocaleString()}
                                  </div>
                                </div>
                                {canCashout && (
                                  <button
                                    type="button"
                                    disabled={cashoutBusyId === b.id}
                                    onClick={() => handleCashOutBet(b.id)}
                                    className="px-3 py-1.5 rounded bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-bold text-[11px] tabular-nums"
                                  >
                                    {cashoutBusyId === b.id
                                      ? 'Cashing Out...'
                                      : `Cash Out (${estPnl >= 0 ? `+${estPnl}` : estPnl})`}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </section>
              ) : activeBottomTab !== 'casino' && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display italic font-extrabold text-xl tracking-wide text-white uppercase">
                        {selectedSport === 'all'
                          ? 'TOP MATCHES'
                          : selectedSport === 'inplay'
                          ? 'IN-PLAY LIVE'
                          : `${SPORT_LABELS[selectedSport]} EXCHANGE`}
                      </h2>
                      <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                    </div>
                    <span className="text-xs text-[#c7bfa2] tabular-nums">
                      {filteredMatches.length} active markets
                    </span>
                  </div>

                  {filteredMatches.length === 0 ? (
                    <div className="rounded-xl bg-[#2a2511] border border-white/10 p-6 text-center text-sm text-[#c7bfa2]">
                      No live markets currently listed in this category.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredMatches.map((match) => {
                        const isExpanded = expandedMatchId === match.id;
                        return (
                          <div
                            key={match.id}
                            className="rounded-xl bg-[#413914] border border-[#f5cc2e]/20 p-3.5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedMatchId(match.id)}
                                className="flex items-center gap-2 text-left group"
                              >
                                <span className="w-7 h-7 rounded-md bg-[#1f1b0a] text-[#f5cc2e] flex items-center justify-center shrink-0">
                                  <Trophy className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-extrabold uppercase tracking-wider text-white group-hover:text-[#f5cc2e] transition-colors">
                                  {SPORT_LABELS[match.sport]}
                                </span>
                                {match.source === 'api' && (
                                  <span className="text-[10px] font-semibold text-emerald-300">· API Live</span>
                                )}
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {match.hasMO && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center"
                                    title="Open Match Odds Arena"
                                  >
                                    MO
                                  </button>
                                )}
                                {match.hasBM && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center"
                                    title="Open Bookmaker Market"
                                  >
                                    BM
                                  </button>
                                )}
                                {match.hasFancy && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center"
                                    title="Open Fancy / Session Market"
                                  >
                                    F
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedMatchId(match.id)}
                                className="text-left group"
                              >
                                <div className="text-xs font-bold text-[#f5cc2e]">{match.league}</div>
                                <div className="text-sm sm:text-base font-bold text-white leading-tight mt-0.5 group-hover:text-[#f5cc2e] transition-colors">
                                  {match.title}
                                </div>
                                <div className="text-[11px] text-[#e5dec2] mt-0.5">
                                  {match.scoreText || match.startTime}
                                </div>
                              </button>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                {match.isLive && (
                                  <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold tracking-wider uppercase">
                                    LIVE
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedMatchId(match.id)}
                                  className="text-[11px] font-bold text-[#f5cc2e] hover:underline"
                                >
                                  All Markets →
                                </button>
                              </div>
                            </div>

                            {match.betLocked ? (
                              <div className="flex items-center justify-center gap-2 py-2.5 rounded-lg bg-black/30 text-neutral-300 text-xs font-semibold">
                                <Lock className="w-4 h-4" />
                                Market Suspended / Bet Locked
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                                {match.runners.map((runner) => (
                                  <div
                                    key={runner.name}
                                    className="flex items-center rounded-full overflow-hidden shrink-0 border border-black/20"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                      title={`Back ${runner.name}`}
                                      className="bg-[#72bbef] hover:bg-[#52acee] text-[#111827] px-3 py-1.5 min-w-[60px] text-center transition-colors"
                                    >
                                      <div className="text-xs font-extrabold font-mono tabular-nums leading-none">
                                        {runner.backPrice}
                                      </div>
                                      <div className="text-[9px] font-semibold text-slate-800 tabular-nums mt-0.5">
                                        {runner.backSize}
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSelectOdds(match, runner, 'LAY', 'MO')}
                                      title={`Lay ${runner.name}`}
                                      className="bg-[#faa9ba] hover:bg-[#f78da4] text-[#111827] px-3 py-1.5 min-w-[60px] text-center transition-colors"
                                    >
                                      <div className="text-xs font-extrabold font-mono tabular-nums leading-none">
                                        {runner.layPrice}
                                      </div>
                                      <div className="text-[9px] font-semibold text-slate-800 tabular-nums mt-0.5">
                                        {runner.laySize}
                                      </div>
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setExpandedMatchId(isExpanded ? null : match.id)}
                                  className="px-2 py-1.5 rounded-lg bg-[#26210c] text-[10px] font-bold text-[#f5cc2e] shrink-0"
                                >
                                  {isExpanded ? 'Hide' : 'Quick'}
                                </button>
                              </div>
                            )}

                            {isExpanded && (
                              <div className="pt-2 border-t border-white/10 space-y-2">
                                <div className="space-y-1.5">
                                  {match.runners.map((runner) => (
                                    <div
                                      key={runner.name}
                                      className="flex items-center justify-between text-xs bg-[#26210c] px-3 py-2 rounded-lg"
                                    >
                                      <span className="font-semibold text-white">{runner.name}</span>
                                      <div className="flex items-center gap-1.5 tabular-nums font-mono">
                                        <button
                                          type="button"
                                          onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                          className="px-2.5 py-1 rounded bg-[#72bbef] text-[#111827] font-bold"
                                        >
                                          {runner.backPrice}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSelectOdds(match, runner, 'LAY', 'MO')}
                                          className="px-2.5 py-1 rounded bg-[#faa9ba] text-[#111827] font-bold"
                                        >
                                          {runner.layPrice}
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                {match.fancyLines && match.fancyLines.length > 0 && (
                                  <div className="space-y-1.5 pt-1">
                                    <div className="text-[11px] font-bold text-[#f5cc2e] uppercase">
                                      Fancy / Session Market
                                    </div>
                                    {match.fancyLines.map((fl) => {
                                      const noOdds = Math.max(1.05, Math.round((1 + fl.noPrice / 100) * 100) / 100);
                                      const yesOdds = Math.max(1.05, Math.round((1 + fl.yesPrice / 100) * 100) / 100);
                                      return (
                                        <div
                                          key={fl.id}
                                          className="flex items-center justify-between text-xs bg-[#1e1a09] px-3 py-2 rounded-lg"
                                        >
                                          <span className="text-[#e5dec2]">{fl.title}</span>
                                          <div className="flex items-center gap-1.5 font-mono tabular-nums">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleSelectOdds(
                                                  match,
                                                  {
                                                    name: `${fl.title} (NO ${fl.noRun})`,
                                                    backPrice: noOdds,
                                                    backSize: String(fl.noPrice),
                                                    layPrice: noOdds,
                                                    laySize: String(fl.noPrice),
                                                  },
                                                  'LAY',
                                                  'FANCY',
                                                  noOdds
                                                )
                                              }
                                              className="px-2.5 py-1 rounded bg-[#faa9ba] text-[#111827] font-bold"
                                            >
                                              {fl.noRun} / {fl.noPrice}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleSelectOdds(
                                                  match,
                                                  {
                                                    name: `${fl.title} (YES ${fl.yesRun})`,
                                                    backPrice: yesOdds,
                                                    backSize: String(fl.yesPrice),
                                                    layPrice: yesOdds,
                                                    laySize: String(fl.yesPrice),
                                                  },
                                                  'BACK',
                                                  'FANCY',
                                                  yesOdds
                                                )
                                              }
                                              className="px-2.5 py-1 rounded bg-[#72bbef] text-[#111827] font-bold"
                                            >
                                              {fl.yesRun} / {fl.yesPrice}
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* CASINO LOBBY & CLIENT SHOWCASE SECTIONS */}
              {activeBottomTab === 'casino' ? (
                <section className="space-y-4">
                  {/* Top CASINO Search Strip (matching image_3f5155e3.png) */}
                  <div className="rounded-xl bg-[#14120a] border border-[#f5cc2e]/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-full bg-[#2a240e] border border-[#f5cc2e]/40 text-[#f5cc2e] flex items-center justify-center">
                        <Dice5 className="w-4 h-4" />
                      </span>
                      <h2 className="font-display italic font-black text-base sm:text-lg tracking-wider text-white uppercase">
                        CASINO
                      </h2>
                    </div>

                    <div className="relative flex-1 min-w-[180px] max-w-xs">
                      <Search className="w-3.5 h-3.5 text-[#f5cc2e] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={casinoSearch}
                        onChange={(e) => setCasinoSearch(e.target.value)}
                        placeholder="Search games"
                        className="w-full pl-8 pr-8 py-1.5 rounded-full bg-[#241f0c] border border-[#f5cc2e]/50 text-xs text-white placeholder:text-[#b9b092] focus:outline-none focus:border-[#f5cc2e]"
                      />
                      {casinoSearch && (
                        <button
                          type="button"
                          onClick={() => setCasinoSearch('')}
                          aria-label="Clear search"
                          className="w-5 h-5 rounded-full bg-white text-[#14120a] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Provider Filter Bar */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1">
                    {(
                      ['ALL', 'RECENT', 'FANTASY11', 'MAC88 LIVE', 'EVOLUTION', 'SPRIBE', 'JILI'] as CasinoProviderFilter[]
                    ).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setCasinoProvider(prov)}
                        className={`px-3.5 py-2 text-xs font-extrabold whitespace-nowrap border transition-colors ${
                          casinoProvider === prov
                            ? 'bg-[#f5cc2e] text-[#14120a] border-[#f5cc2e]'
                            : 'bg-white text-[#14120a] border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        {prov}
                      </button>
                    ))}
                  </div>

                  {/* Category Icon Tiles */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {(
                      [
                        { key: 'ALL', label: 'ALL', icon: LayoutGrid },
                        { key: 'Dragon Tiger', label: 'Dragon Tiger', icon: Crown },
                        { key: 'Lightning', label: 'Lightning', icon: Zap },
                        { key: 'Live Baccarat', label: 'Live Baccarat', icon: Trophy },
                        { key: 'Teen Patti', label: 'Teen Patti', icon: Sparkles },
                        { key: 'Roulette', label: 'Roulette', icon: CircleDot },
                        { key: 'Andar Bahar', label: 'Andar Bahar', icon: Dice5 },
                      ] as { key: CasinoCategoryFilter; label: string; icon: React.ComponentType<{ className?: string }> }[]
                    ).map((cat) => {
                      const IconComp = cat.icon;
                      const active = casinoCategory === cat.key;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => setCasinoCategory(cat.key)}
                          className={`min-w-[88px] px-3 py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors shrink-0 ${
                            active
                              ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                              : 'bg-[#14120a] border-white/25 text-white hover:border-[#f5cc2e]/60'
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                          <span className="text-[11px] font-bold whitespace-nowrap">{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Curated Lobby Grid with Multipliers */}
                  {filteredLobbyTiles.length === 0 ? (
                    <div className="rounded-xl bg-[#252110] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                      No casino tables match your search/filter.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {filteredLobbyTiles.map((tile) => (
                        <CasinoTileArtwork
                          key={tile.id}
                          tile={tile}
                          size="md"
                          onClick={() => openCuratedCasinoTile(tile)}
                        />
                      ))}
                    </div>
                  )}

                  {/* BETNEX Live Casino Providers & Games (175+ Providers / 17,500+ Games) */}
                  {betnexConfigured && (
                    <div className="rounded-xl bg-[#14120a] border border-[#f5cc2e]/40 p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display italic font-extrabold text-sm tracking-wider text-[#f5cc2e] uppercase">
                            BETNEX LIVE CASINO LOBBY
                          </h3>
                          <p className="text-[11px] text-[#c7bfa2]">
                            Select any provider and click a game to play directly with your wallet ({betnexProviders.length} active providers).
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-400">
                          {betnexProviders.length} Providers Ready
                        </span>
                      </div>

                      {betnexProviders.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {betnexProviders.slice(0, 40).map((prov) => {
                            const active = betnexSelectedProvider === prov.code;
                            return (
                              <button
                                key={prov.code}
                                type="button"
                                onClick={() => {
                                  setBetnexSelectedProvider(prov.code);
                                  setBetnexVisibleCount(24);
                                }}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold uppercase shrink-0 transition-colors ${
                                  active
                                    ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                                    : 'bg-[#211d0f] border-white/15 text-white hover:border-[#f5cc2e]/60'
                                }`}
                              >
                                {prov.name || prov.code}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#f5cc2e] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={betnexSearch}
                          onChange={(e) => {
                            setBetnexSearch(e.target.value);
                            setBetnexVisibleCount(24);
                          }}
                          placeholder="Search BETNEX games (e.g. Aviator, Mahjong, Roulette)..."
                          className="w-full pl-8 pr-8 py-2 rounded-lg bg-[#241f0c] border border-[#f5cc2e]/40 text-xs text-white placeholder:text-[#b9b092] focus:outline-none focus:border-[#f5cc2e]"
                        />
                        {betnexSearch && (
                          <button
                            type="button"
                            onClick={() => setBetnexSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                            aria-label="Clear search"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {betnexLaunchError && (
                        <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                          {betnexLaunchError}
                        </div>
                      )}

                      {betnexGamesLoading ? (
                        <div className="rounded-lg bg-[#1d190d] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                          Loading games for {betnexSelectedProvider}...
                        </div>
                      ) : filteredBetnexGames.length > 0 ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                            {filteredBetnexGames.slice(0, betnexVisibleCount).map((game) => (
                              <button
                                key={`${game.provider}-${game.id}`}
                                type="button"
                                disabled={betnexLaunching}
                                onClick={() => void handleLaunchBetnexGame(game)}
                                className="group rounded-xl overflow-hidden bg-[#1e1a0d] border border-white/15 hover:border-[#f5cc2e] text-left transition-all flex flex-col"
                              >
                                <div className="relative aspect-[4/3] w-full bg-[#100e07] overflow-hidden">
                                  {game.img ? (
                                    <img
                                      src={game.img}
                                      alt={game.name}
                                      loading="lazy"
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[#f5cc2e]/40">
                                      <Dice5 className="w-8 h-8" />
                                    </div>
                                  )}
                                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-[#f5cc2e] uppercase">
                                    {game.provider}
                                  </span>
                                  <span className="absolute bottom-1.5 right-1.5 px-2.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold opacity-95 group-hover:opacity-100">
                                    PLAY NOW
                                  </span>
                                </div>
                                <div className="p-2.5 space-y-0.5">
                                  <div className="text-xs font-bold text-white truncate">{game.name}</div>
                                  <div className="text-[10px] text-[#c7bfa2] uppercase truncate">{game.type}</div>
                                </div>
                              </button>
                            ))}
                          </div>
                          {filteredBetnexGames.length > betnexVisibleCount && (
                            <div className="flex justify-center">
                              <button
                                type="button"
                                onClick={() => setBetnexVisibleCount((c) => c + 24)}
                                className="px-5 py-2 rounded-lg bg-[#241f0c] hover:bg-[#332c11] border border-[#f5cc2e]/45 text-[#f5cc2e] text-xs font-bold"
                              >
                                Show More Games ({filteredBetnexGames.length - betnexVisibleCount} remaining)
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-lg bg-[#1d190d] border border-white/10 p-4 text-center text-xs text-[#c7bfa2]">
                          No games found for {betnexSelectedProvider}.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Live Provider Slots & Tables Catalog (Amatic, PGSoft, Amusnet, Pragmatic) */}
                  <div className="rounded-xl bg-[#14120a] border border-[#f5cc2e]/35 p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display italic font-extrabold text-sm tracking-wider text-[#f5cc2e] uppercase">
                          LIVE PROVIDER SLOTS &amp; TABLES
                        </h3>
                        <p className="text-[11px] text-[#c7bfa2]">
                          Click any live game to play with your chip wallet ({apilxCatalogGames.length.toLocaleString()} live titles synced).
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-400">
                        {apilxProviders.filter((p) => p.configured).length}/4 Providers Active
                      </span>
                    </div>

                    {/* Provider Tabs (All + 4 Live Studios) */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setApilxCatalogFilter('all');
                          setApilxCatalogVisibleCount(24);
                          setApilxLaunchError('');
                        }}
                        className={`px-3 py-2 rounded-lg border text-xs font-extrabold uppercase transition-colors ${
                          apilxCatalogProvider === 'all'
                            ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                            : 'bg-[#211d0f] border-white/15 text-white hover:border-[#f5cc2e]/60'
                        }`}
                      >
                        All ({apilxCatalogGames.length})
                      </button>
                      {apilxProviders.map((prov) => {
                        const isFilterActive = apilxCatalogProvider === prov.id;
                        return (
                          <button
                            key={prov.id}
                            type="button"
                            onClick={() => {
                              setApilxCatalogFilter(prov.id);
                              setApilxCatalogVisibleCount(24);
                              setApilxLaunchError('');
                            }}
                            className={`px-3 py-2 rounded-lg border text-xs font-extrabold uppercase transition-colors flex items-center gap-1.5 ${
                              isFilterActive
                                ? 'bg-[#f5cc2e] border-[#f5cc2e] text-[#14120a]'
                                : 'bg-[#211d0f] border-white/15 text-white hover:border-[#f5cc2e]/60'
                            }`}
                          >
                            <span>{prov.name}</span>
                            <span
                              className={`text-[10px] font-mono ${
                                isFilterActive
                                  ? prov.configured
                                    ? 'text-emerald-950'
                                    : 'text-amber-950'
                                  : prov.configured
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {prov.configured ? (prov.gameCount ?? 0) : 'Pending'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Clean Direct Game Search (No ID number needed) */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#f5cc2e] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={apilxCatalogSearch}
                        onChange={(e) => {
                          setApilxCatalogSearch(e.target.value);
                          setApilxCatalogVisibleCount(24);
                        }}
                        placeholder="Search games by name (e.g. Sweet Bonanza, Fortune Tiger, Book of Aztec)..."
                        className="w-full pl-8 pr-8 py-2 rounded-lg bg-[#241f0c] border border-[#f5cc2e]/40 text-xs text-white placeholder:text-[#b9b092] focus:outline-none focus:border-[#f5cc2e]"
                      />
                      {apilxCatalogSearch && (
                        <button
                          type="button"
                          onClick={() => setApilxCatalogSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#c7bfa2] hover:text-white"
                          aria-label="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {apilxLaunchError && (
                      <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                        {apilxLaunchError}
                      </div>
                    )}

                    {/* Visual Game Artwork Grid — Click any card to play directly */}
                    {apilxCatalogLoading && apilxCatalogGames.length === 0 ? (
                      <div className="rounded-lg bg-[#1d190d] border border-white/10 p-6 text-center text-xs text-[#c7bfa2]">
                        Loading live game catalog from configured providers...
                      </div>
                    ) : filteredApilxGames.length > 0 ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                          {filteredApilxGames.slice(0, apilxCatalogVisibleCount).map((game) => (
                            <button
                              key={`${game.provider}-${game.gameid}`}
                              type="button"
                              disabled={apilxLaunching}
                              onClick={() => void handleLaunchApilxGame(game.provider, game.gameid)}
                              className="group rounded-xl overflow-hidden bg-[#1e1a0d] border border-white/15 hover:border-[#f5cc2e] text-left transition-all flex flex-col"
                            >
                              <div className="relative aspect-[4/3] w-full bg-[#100e07] overflow-hidden">
                                {game.iconUrl ? (
                                  <img
                                    src={game.iconUrl}
                                    alt={game.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#f5cc2e]/40">
                                    <Dice5 className="w-8 h-8" />
                                  </div>
                                )}
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-[#f5cc2e] uppercase">
                                  {game.providerName}
                                </span>
                                <span className="absolute bottom-1.5 right-1.5 px-2.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold opacity-95 group-hover:opacity-100">
                                  PLAY NOW
                                </span>
                              </div>
                              <div className="p-2.5 space-y-0.5">
                                <div className="text-xs font-bold text-white truncate">{game.name}</div>
                                <div className="flex items-center justify-between text-[10px] text-[#c7bfa2]">
                                  <span className="truncate">{game.vendorId}</span>
                                  {game.miniBet ? <span className="font-mono shrink-0">Min {game.miniBet}</span> : null}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                        {filteredApilxGames.length > apilxCatalogVisibleCount && (
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() => setApilxCatalogVisibleCount((c) => c + 24)}
                              className="px-5 py-2 rounded-lg bg-[#241f0c] hover:bg-[#332c11] border border-[#f5cc2e]/45 text-[#f5cc2e] text-xs font-bold"
                            >
                              Show More Games ({filteredApilxGames.length - apilxCatalogVisibleCount} remaining)
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg bg-[#1d190d] border border-white/10 p-4 text-center text-xs text-[#c7bfa2]">
                        {apilxProviders.some((p) => p.configured)
                          ? 'No live games matched your filter.'
                          : 'Set provider API tokens in Cloud Run environment variables to load all 1,400+ real slot & table artwork cards automatically.'}
                      </div>
                    )}
                  </div>

                  {/* Live Admin-Configured Casino Tables */}
                  {bootstrap.casinoGames.length > 0 && (
                    <div className="pt-2 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display italic font-extrabold text-sm tracking-wider text-[#f5cc2e] uppercase">
                          HOUSE & API LIVE TABLES
                        </h3>
                        <span className="text-[11px] text-[#c7bfa2]">Free Play · Real Chips</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {bootstrap.casinoGames.map((game) => (
                          <button
                            key={game.id}
                            type="button"
                            onClick={() => openCasinoTable(game)}
                            className="group relative h-32 rounded-xl overflow-hidden border border-[#f5cc2e]/25 text-left"
                          >
                            <SportArtwork
                              sport={game.slug === 'rooster_knockout' ? 'fantasy' : 'casino'}
                              title={game.title}
                              className="w-full h-full"
                            />
                            <div className="absolute inset-0 p-3.5 flex flex-col justify-between">
                              <div className="flex items-center justify-between">
                                {game.freePlayEnabled ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-[#09140d] text-[10px] font-extrabold uppercase">
                                    FREE PLAY
                                  </span>
                                ) : (
                                  <span />
                                )}
                                <span className="text-[10px] font-mono text-[#f5cc2e] bg-black/60 px-2 py-0.5 rounded">
                                  Min {game.minBet}
                                </span>
                              </div>
                              <div>
                                <div className="text-[10px] text-[#e5dec2]">{game.subtitle}</div>
                                <div className="font-display font-extrabold text-base text-white flex items-center justify-between">
                                  <span>{game.title}</span>
                                  <ChevronRight className="w-4 h-4 text-[#f5cc2e]" />
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                <>
                  {/* FANTASY SPORTS Section (Matching image_5bc8e1d5.png) */}
                  <section className="space-y-2.5">
                    <div>
                      <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                        FANTASY SPORTS
                      </h2>
                      <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <CasinoTileArtwork
                        tile={{
                          id: 'fantasy-11',
                          title: 'MYFANTASY11',
                          subtitle: 'Daily Fantasy Cricket',
                          provider: 'FANTASY11',
                          category: 'Dragon Tiger',
                          providerBadge: 'FANTASY11',
                          theme: 'fantasy11',
                          backendSlug: 'teen_patti',
                          options: [
                            { label: 'Team A XI', odds: 1.95 },
                            { label: 'Team B XI', odds: 1.95 },
                          ],
                          minBet: 100,
                          maxBet: 100000,
                        }}
                        size="sm"
                        onClick={() =>
                          openCuratedCasinoTile({
                            id: 'fantasy-11',
                            title: 'MYFANTASY11',
                            subtitle: 'Daily Fantasy Cricket',
                            provider: 'FANTASY11',
                            category: 'Dragon Tiger',
                            theme: 'fantasy11',
                            backendSlug: 'teen_patti',
                            options: [
                              { label: 'Team A XI', odds: 1.95 },
                              { label: 'Team B XI', odds: 1.95 },
                            ],
                            minBet: 100,
                            maxBet: 100000,
                          })
                        }
                      />
                      <CasinoTileArtwork
                        tile={{
                          id: 'fantasy-rooster',
                          title: 'ROOSTER KNOCKOUT',
                          subtitle: 'Fast Arena Duel',
                          provider: 'FANTASY11',
                          category: 'Dragon Tiger',
                          providerBadge: 'LIVE',
                          theme: 'rooster',
                          backendSlug: 'rooster_knockout',
                          options: [
                            { label: 'Red Rooster', odds: 1.96 },
                            { label: 'Gold Rooster', odds: 1.96 },
                          ],
                          minBet: 100,
                          maxBet: 100000,
                        }}
                        size="sm"
                        onClick={() =>
                          openCuratedCasinoTile({
                            id: 'fantasy-rooster',
                            title: 'ROOSTER KNOCKOUT',
                            subtitle: 'Fast Arena Duel',
                            provider: 'FANTASY11',
                            category: 'Dragon Tiger',
                            theme: 'rooster',
                            backendSlug: 'rooster_knockout',
                            options: [
                              { label: 'Red Rooster', odds: 1.96 },
                              { label: 'Gold Rooster', odds: 1.96 },
                            ],
                            minBet: 100,
                            maxBet: 100000,
                          })
                        }
                      />
                    </div>
                  </section>

                  {/* TRENDING GAMES Section (Matching image_e1dd8f70.png) */}
                  <section className="space-y-2.5">
                    <div>
                      <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                        TRENDING GAMES
                      </h2>
                      <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                      {TRENDING_CASINO_TILES.map((tile) => (
                        <CasinoTileArtwork
                          key={tile.id}
                          tile={tile}
                          size="sm"
                          onClick={() => openCuratedCasinoTile(tile)}
                        />
                      ))}
                    </div>
                  </section>

                  {/* RECOMMENDED GAMES Section (Matching image_e1dd8f70.png) */}
                  <section className="space-y-2.5">
                    <div>
                      <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                        RECOMMENDED GAMES
                      </h2>
                      <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                      {RECOMMENDED_CASINO_TILES.map((tile) => (
                        <CasinoTileArtwork
                          key={tile.id}
                          tile={tile}
                          size="tall"
                          onClick={() => openCuratedCasinoTile(tile)}
                        />
                      ))}
                    </div>
                  </section>

                  {/* LIVE CASINO GAMES Section (Matching image_6489ec29.png) */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                          LIVE CASINO GAMES
                        </h2>
                        <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveBottomTab('casino')}
                        className="text-xs font-bold text-[#f5cc2e] hover:underline"
                      >
                        View All →
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                      {LIVE_PROVIDER_TILES.map((tile) => (
                        <CasinoTileArtwork
                          key={tile.id}
                          tile={tile}
                          size="sm"
                          onClick={() => openCuratedCasinoTile(tile)}
                        />
                      ))}
                    </div>
                  </section>

                  {/* Support WhatsApp Banner + 100% Safe SSL Footer (Matching image_6489ec29.png) */}
                  <section className="space-y-4 pt-2">
                    <div className="rounded-xl bg-[#8d7622] border border-[#f5cc2e]/40 p-5 text-center space-y-3">
                      <p className="font-display font-bold text-base sm:text-lg text-white leading-snug">
                        Need help? Our 24/7 support team
                        <br />
                        is here for you anytime!
                      </p>
                      <a
                        href="https://whatsapp.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white text-[#15803d] shadow-md hover:scale-105 transition-transform"
                        aria-label="WhatsApp Support"
                      >
                        <MessageCircle className="w-5 h-5 fill-current" />
                      </a>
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
              )}
            </>
          )}
        </main>

        {/* Desktop Right Column: Bet Slip + Open Bets + 1-Click Mode + Player Wallet */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-20 space-y-4">
          <div className="rounded-xl bg-[#252110] border border-[#f5cc2e]/25 overflow-hidden">
            {/* Tabs: Bet Slip | Open Bets */}
            <div className="bg-[#14120a] border-b border-[#f5cc2e]/20 grid grid-cols-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSidebarTab('betslip')}
                className={`py-3 text-center transition-colors ${
                  sidebarTab === 'betslip'
                    ? 'bg-[#252110] text-[#f5cc2e] border-b-2 border-[#f5cc2e]'
                    : 'text-[#c7bfa2] hover:text-white'
                }`}
              >
                Bet Slip
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('openbets')}
                className={`py-3 text-center transition-colors tabular-nums ${
                  sidebarTab === 'openbets'
                    ? 'bg-[#252110] text-[#f5cc2e] border-b-2 border-[#f5cc2e]'
                    : 'text-[#c7bfa2] hover:text-white'
                }`}
              >
                Open Bets ({openMatchedBets.length})
              </button>
            </div>

            {/* One-Click Bet Strip */}
            <div className="px-3.5 py-2 bg-[#1a170c] border-b border-white/10 flex items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#e5dec2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={oneClickEnabled}
                  onChange={(e) => setOneClickEnabled(e.target.checked)}
                  className="rounded border-white/30 accent-[#f5cc2e]"
                />
                <span>1-Click Bet</span>
              </label>
              {oneClickEnabled && (
                <select
                  value={oneClickStake}
                  onChange={(e) => setOneClickStake(Number(e.target.value))}
                  className="px-2 py-0.5 rounded bg-[#252110] border border-[#f5cc2e]/40 text-[#f5cc2e] font-mono font-bold"
                >
                  {effectiveButtonValues.map((v) => (
                    <option key={v} value={v}>
                      {v >= 1000 ? `${v / 1000}K` : v}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {sidebarTab === 'openbets' ? (
              <div className="p-3.5 space-y-2.5 max-h-[420px] overflow-y-auto">
                {openMatchedBets.length === 0 ? (
                  <p className="text-xs text-[#c7bfa2] text-center py-4">
                    No active matched bets right now.
                  </p>
                ) : (
                  openMatchedBets.map((b) => {
                    const canCashout = b.marketType === 'MO' || b.marketType === 'BM';
                    const estPnl = canCashout ? estimateCashoutPnl(b) : 0;
                    return (
                      <div
                        key={b.id}
                        className="p-2.5 rounded-lg bg-[#18150b] border border-white/10 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white truncate">{b.runnerName}</span>
                          <span
                            className={`font-extrabold shrink-0 ${
                              b.side === 'BACK' ? 'text-sky-300' : 'text-rose-300'
                            }`}
                          >
                            {b.side} @ {b.odds}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#b9b092] truncate">{b.matchTitle}</div>
                        <div className="flex items-center justify-between gap-2 pt-1 tabular-nums">
                          <span className="font-mono text-[11px] text-[#e5dec2]">
                            Stake: {b.stake.toLocaleString()}
                          </span>
                          {canCashout && (
                            <button
                              type="button"
                              disabled={cashoutBusyId === b.id}
                              onClick={() => handleCashOutBet(b.id)}
                              className="px-2 py-1 rounded bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-bold text-[10px]"
                            >
                              {cashoutBusyId === b.id
                                ? '...'
                                : `Cash Out (${estPnl >= 0 ? `+${estPnl}` : estPnl})`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : betSlip ? (
              <div className="p-4 space-y-3">
                <div
                  className={`p-3 rounded-lg border ${
                    betSlip.side === 'BACK'
                      ? 'bg-[#72bbef]/15 border-[#72bbef]/50'
                      : 'bg-[#faa9ba]/15 border-[#faa9ba]/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{betSlip.runner.name}</span>
                    <button
                      type="button"
                      onClick={() => setBetSlip(null)}
                      className="text-[11px] text-[#c7bfa2] hover:text-white"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#d6cfb4] mt-1">
                    <span className="truncate">{betSlip.match.title}</span>
                    <span
                      className={`font-extrabold shrink-0 ml-2 ${
                        betSlip.side === 'BACK' ? 'text-sky-300' : 'text-rose-300'
                      }`}
                    >
                      {betSlip.marketType} · {betSlip.side}
                    </span>
                  </div>
                </div>

                {/* Odds Stepper & Stake */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#d6cfb4] mb-1">Odds</label>
                    <div className="flex items-center rounded-lg bg-[#14120a] border border-white/15 overflow-hidden">
                      <button
                        type="button"
                        disabled={betSlip.marketType === 'FANCY'}
                        onClick={() =>
                          setBetSlip((prev) =>
                            prev
                              ? { ...prev, odds: Math.max(1.02, Math.round((prev.odds - 0.01) * 100) / 100) }
                              : null
                          )
                        }
                        className="px-2 py-2 text-xs font-bold text-[#f5cc2e] hover:bg-white/10 disabled:opacity-40"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        step={0.01}
                        min={1.02}
                        readOnly={betSlip.marketType === 'FANCY'}
                        value={betSlip.odds}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 1.02) {
                            setBetSlip((prev) => (prev ? { ...prev, odds: Math.round(v * 100) / 100 } : null));
                          }
                        }}
                        className="w-full text-center bg-transparent text-white font-mono text-xs font-bold tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={betSlip.marketType === 'FANCY'}
                        onClick={() =>
                          setBetSlip((prev) =>
                            prev ? { ...prev, odds: Math.round((prev.odds + 0.01) * 100) / 100 } : null
                          )
                        }
                        className="px-2 py-2 text-xs font-bold text-[#f5cc2e] hover:bg-white/10 disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#d6cfb4] mb-1">Stake</label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      value={stake}
                      onChange={(e) => setStake(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg bg-[#14120a] border border-white/15 text-white font-mono text-xs font-bold tabular-nums focus:border-[#f5cc2e] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Stake Setters */}
                <div className="grid grid-cols-4 gap-1.5">
                  {effectiveButtonValues.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setStake(amt)}
                      className={`py-1.5 rounded text-[11px] font-mono font-bold transition-colors ${
                        stake === amt
                          ? 'bg-[#f5cc2e] text-[#14120a]'
                          : 'bg-[#362f14] hover:bg-[#f5cc2e] hover:text-[#14120a]'
                      }`}
                    >
                      {amt >= 1000 ? `${amt / 1000}K` : amt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setStake(
                        clientAccount
                          ? Math.max(100, Math.floor(clientAccount.chips / (betSlip.side === 'LAY' ? Math.max(0.1, betSlip.odds - 1) : 1)))
                          : 5000
                      )
                    }
                    className="py-1.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold"
                  >
                    MAX
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-white/10 tabular-nums">
                  <div>
                    <span className="text-[#b9b092]">Profit:</span>
                    <div className="font-mono font-bold text-emerald-400">+{potentialProfit.toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-[#b9b092]">Liability / Exp:</span>
                    <div className="font-mono font-bold text-rose-400">-{liability.toLocaleString()}</div>
                  </div>
                </div>

                {betFeedback && (
                  <div
                    className={`p-2.5 rounded-lg text-xs font-medium ${
                      betFeedback.type === 'ok'
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-200 border border-rose-500/30'
                    }`}
                  >
                    {betFeedback.text}
                  </div>
                )}

                <button
                  type="button"
                  disabled={betSubmitting}
                  onClick={handlePlaceBet}
                  className="w-full py-2.5 rounded-lg bg-[#f5cc2e] text-[#14120a] font-bold text-sm hover:bg-[#ffd94a] disabled:opacity-60 transition-colors"
                >
                  {betSubmitting ? 'Placing Bet...' : clientAccount ? 'Place Bet' : 'Login to Place Bet'}
                </button>
              </div>
            ) : (
              <div className="p-5 text-center space-y-2">
                <p className="text-xs text-[#c7bfa2]">
                  Click any blue Back or pink Lay odds button on a match to load your Bet Slip.
                </p>
              </div>
            )}
          </div>

          {/* Player Deposit / Withdraw Quick Wallet Box */}
          <div className="rounded-xl bg-[#14120a] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#f5cc2e] uppercase tracking-wider">
                Instant Wallet Desk
              </span>
              <Wallet className="w-4 h-4 text-[#f5cc2e]" />
            </div>
            {clientAccount ? (
              <>
                <div className="text-xs text-[#d6cfb4] flex justify-between tabular-nums">
                  <span>Chips Available</span>
                  <strong className="font-mono text-white">{clientAccount.chips.toLocaleString()}</strong>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDwStatusMsg(null);
                      setDwModalOpen('DEPOSIT');
                    }}
                    className="py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0c140f] text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDwStatusMsg(null);
                      setDwModalOpen('WITHDRAW');
                    }}
                    className="py-2 rounded-lg bg-[#362f14] hover:bg-[#49401c] text-[#f5cc2e] text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Withdraw
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#c7bfa2]">
                  Create a New Player ID to get instant deposit, withdrawal & live sports/casino betting.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('signup')}
                  className="w-full py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs font-bold hover:bg-[#ffd94a]"
                >
                  Create New Player ID
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile & Tablet Bet Slip Floating Drawer */}
      {betSlip && (
        <div className="lg:hidden fixed inset-x-0 bottom-14 z-40 bg-[#252110] border-t-2 border-[#f5cc2e] p-3.5 md:px-6 shadow-2xl">
          <div className="max-w-2xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs md:text-sm font-bold text-white truncate">
                {betSlip.side} {betSlip.runner.name} @ <span className="font-mono text-[#f5cc2e]">{betSlip.odds}</span>
              </span>
              <button
                type="button"
                onClick={() => setBetSlip(null)}
                className="p-1.5 text-[#c7bfa2] hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {effectiveButtonValues.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setStake(amt)}
                  className={`py-2 rounded text-[11px] font-mono font-bold transition-colors ${
                    stake === amt
                      ? 'bg-[#f5cc2e] text-[#14120a]'
                      : 'bg-[#362f14] text-[#e5dec2] hover:bg-[#f5cc2e] hover:text-[#14120a]'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setStake(
                    clientAccount
                      ? Math.max(100, Math.floor(clientAccount.chips / (betSlip.side === 'LAY' ? Math.max(0.1, betSlip.odds - 1) : 1)))
                      : 5000
                  )
                }
                className="py-2 rounded bg-emerald-600/85 hover:bg-emerald-500 text-white text-[11px] font-bold"
              >
                MAX
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={100}
                step={100}
                value={stake}
                onChange={(e) => setStake(Math.max(0, Number(e.target.value)))}
                className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-[#14120a] border border-white/20 text-white font-mono text-sm tabular-nums"
              />
              <button
                type="button"
                disabled={betSubmitting}
                onClick={handlePlaceBet}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#f5cc2e] text-[#14120a] text-xs md:text-sm font-bold whitespace-nowrap"
              >
                {betSubmitting ? 'Sending...' : 'Place Bet'}
              </button>
            </div>
            {betFeedback && (
              <div className={`text-xs font-medium ${betFeedback.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
                {betFeedback.text}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#2c2711] border-t border-[#f5cc2e]/25 grid grid-cols-5 items-center text-[11px]">
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab('sportsbook');
            if (selectedSport === 'inplay') setSelectedSport('all');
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
          onClick={() => setActiveBottomTab('casino')}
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
                onClick={() => setAuthModalMode(null)}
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
                    onChange={(e) => setAuthUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#f5cc2e]"
                  />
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

                {/* Get OTP Via Box */}
                <div className="rounded-xl border-2 border-[#0284c7] bg-[#161a1d]/75 p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-white">Get OTP via:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAuthOtpChannel('WHATSAPP')}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-bold flex items-center justify-between gap-1.5 transition-colors ${
                        authOtpChannel === 'WHATSAPP'
                          ? 'bg-[#dcfce7] border-[#22c55e] text-[#14532d]'
                          : 'bg-white/15 border-white/25 text-neutral-200 hover:bg-white/20'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">WhatsApp OTP</span>
                      </span>
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          authOtpChannel === 'WHATSAPP'
                            ? 'border-[#16a34a]'
                            : 'border-neutral-400'
                        }`}
                      >
                        {authOtpChannel === 'WHATSAPP' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAuthOtpChannel('SMS')}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-bold flex items-center justify-between gap-1.5 transition-colors ${
                        authOtpChannel === 'SMS'
                          ? 'bg-[#dcfce7] border-[#22c55e] text-[#14532d]'
                          : 'bg-white/15 border-white/25 text-neutral-200 hover:bg-white/20'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">SMS / Text OTP</span>
                      </span>
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          authOtpChannel === 'SMS' ? 'border-[#16a34a]' : 'border-neutral-400'
                        }`}
                      >
                        {authOtpChannel === 'SMS' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Country Code + Mobile Input + Send OTP Button */}
                  <div className="flex items-center rounded-lg bg-white p-1 gap-1">
                    <select
                      aria-label="Country Code"
                      value={authCountryCode}
                      onChange={(e) => setAuthCountryCode(e.target.value)}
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
                      onChange={(e) => setAuthPhone(e.target.value.replace(/\D/g, '').slice(0, 15))}
                      placeholder="Mobile number"
                      className="flex-1 min-w-0 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={authOtpBusy}
                      onClick={handleSendSignupOtp}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                        authOtpSent
                          ? 'bg-emerald-600 text-white'
                          : authPhone.replace(/\D/g, '').length >= 8
                          ? 'bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a]'
                          : 'bg-[#c5bb8c] text-[#3a3318]'
                      }`}
                    >
                      {authOtpBusy ? 'Sending...' : authOtpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>

                  {authOtpSent && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                        <span>{authOtpStatus || 'OTP sent'}</span>
                        {authOtpHint && (
                          <button
                            type="button"
                            onClick={() => setAuthOtpCode(authOtpHint)}
                            className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-mono hover:bg-emerald-500/30"
                          >
                            Code: {authOtpHint}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={authOtpCode}
                        onChange={(e) => setAuthOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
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
                  disabled={authLoading}
                  className={`w-full py-3 rounded-lg font-extrabold text-sm tracking-wider uppercase transition-colors ${
                    authOtpSent && authOtpCode.length === 6 && authUsername.trim() && authPassword.length >= 6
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
                  href={effectiveSupportWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white hover:text-[#22c55e] transition-colors"
                >
                  <span className="w-6 h-6 rounded-full bg-white text-[#0b1322] flex items-center justify-center">
                    <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span>FOLLOW ON WHATSAPP</span>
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

      {authModalMode === 'login' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#1c190d] border border-[#f5cc2e]/35 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-xl text-white">Client Login</h3>
                <p className="text-xs text-[#c7bfa2]">WINZILLA BOOK Exchange</p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalMode(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-[#d6cfb4] mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white text-sm focus:border-[#f5cc2e] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#d6cfb4] mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white text-sm focus:border-[#f5cc2e] focus:outline-none"
                />
              </div>

              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-lg bg-[#f5cc2e] text-[#14120a] font-bold text-sm hover:bg-[#ffd94a] transition-colors"
              >
                {authLoading ? 'Please wait...' : 'Sign In'}
              </button>

              <button
                type="button"
                disabled={demoLoginLoading}
                onClick={handleDemoLogin}
                className="w-full py-2.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm transition-colors"
              >
                {demoLoginLoading ? 'Signing into Demo...' : 'Login as Demo User'}
              </button>

              <div className="text-center text-xs text-[#d6cfb4] pt-1">
                New player?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('signup');
                    setAuthError('');
                  }}
                  className="underline font-bold text-[#f5cc2e]"
                >
                  Sign Up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                      {(activePayment.accountNumber || activePayment.bankName || activePayment.accountHolder) && (
                        <div className="flex items-center justify-between gap-2 bg-white/5 px-2.5 py-1.5 rounded">
                          <div className="min-w-0">
                            <div className="text-white font-semibold truncate">
                              {activePayment.bankName || '-'} · {activePayment.accountHolder || '-'}
                            </div>
                            <div className="font-mono text-[#f5cc2e]">
                              A/C: {activePayment.accountNumber || '-'} · IFSC: {activePayment.ifscCode || '-'}
                            </div>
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
                <div className="p-2.5 rounded-lg bg-[#121008] border border-white/15 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#d6cfb4] font-semibold">Attach Deposit Payment Slip (Screenshot)</span>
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
                  <div className="flex items-center gap-3">
                    <label className="px-3 py-1.5 rounded bg-[#f5cc2e] text-[#14120a] font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      {dwSlipImage ? 'Change Slip' : 'Upload Payment Slip'}
                      <input
                        type="file"
                        accept="image/*"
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
                      <span className="text-[11px] text-[#b9b092]">
                        Attach payment screenshot for faster Master approval.
                      </span>
                    )}
                  </div>
                </div>
              )}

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

      {/* Interactive Free Demo & Real Chip Casino Game Modal */}
      {activeCasinoGame && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#1c190d] border border-[#f5cc2e]/40 overflow-hidden shadow-2xl">
            <div className="bg-[#121008] px-5 py-3.5 border-b border-[#f5cc2e]/20 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-[#f5cc2e]">{activeCasinoGame.title}</h3>
                <p className="text-[11px] text-[#c7bfa2]">{activeCasinoGame.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCasinoGame(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* Free Demo vs Real Chip Switch */}
              <div className="flex items-center justify-between gap-2 p-1 rounded-lg bg-[#121008] border border-white/10 text-xs">
                {activeCasinoGame.freePlayEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setCasinoPlayMode('FREE');
                      setCasinoOutcome(null);
                      setCasinoError('');
                    }}
                    className={`flex-1 py-2 rounded-md font-bold flex items-center justify-center gap-1.5 ${
                      casinoPlayMode === 'FREE'
                        ? 'bg-emerald-500 text-[#09140d]'
                        : 'text-[#d6cfb4] hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Free Play ({demoChips.toLocaleString()})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCasinoPlayMode('REAL');
                    setCasinoOutcome(null);
                    setCasinoError('');
                  }}
                  className={`flex-1 py-2 rounded-md font-bold ${
                    casinoPlayMode === 'REAL'
                      ? 'bg-[#f5cc2e] text-[#14120a]'
                      : 'text-[#d6cfb4] hover:text-white'
                  }`}
                >
                  Real Chips ({clientAccount ? clientAccount.chips.toLocaleString() : 'Login'})
                </button>
              </div>

              {/* Live Dealer Card Stage (Matching image_d61cf30a.png) */}
              <LiveDealerStage
                game={activeCasinoGame}
                playing={casinoPlaying}
                cards={casinoCards}
                pick={casinoPick}
                onSelectPick={(label) => setCasinoPick(label)}
                winCount={casinoScore.wins}
                lossCount={casinoScore.losses}
              />

              {activeCasinoGame.launchUrl && (
                <div className="rounded-lg overflow-hidden border border-white/15 bg-black/40 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#e5dec2]">External Provider Stream Ready</span>
                  <a
                    href={activeCasinoGame.launchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded bg-[#f5cc2e] text-[#14120a] font-bold shrink-0"
                  >
                    Launch Stream
                  </a>
                </div>
              )}

              {(casinoHistoryMap[activeCasinoGame.id] || []).length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                  <span className="text-[10px] text-[#c7bfa2] shrink-0">History:</span>
                  {(casinoHistoryMap[activeCasinoGame.id] || []).map((resLabel, idx) => (
                    <span
                      key={`${resLabel}-${idx}`}
                      className="px-2 py-0.5 rounded bg-black/50 border border-white/10 text-[#f5cc2e] text-[10px] font-bold shrink-0"
                    >
                      {resLabel}
                    </span>
                  ))}
                </div>
              )}

              {/* Pick Winning Side */}
              <div>
                <div className="text-xs font-semibold text-[#d6cfb4] mb-2">Choose Your Side:</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeCasinoGame.options.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setCasinoPick(opt.label)}
                      className={`p-3 rounded-lg border text-center transition-colors ${
                        casinoPick === opt.label
                          ? 'bg-[#72bbef] border-white text-[#111827]'
                          : 'bg-[#2a240e] border-[#f5cc2e]/25 text-white hover:border-[#f5cc2e]'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-sm font-mono font-extrabold mt-0.5">{opt.odds.toFixed(2)}x</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Stake Input */}
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <label className="block text-xs text-[#d6cfb4] mb-1">Bet Stake</label>
                  <input
                    type="number"
                    min={activeCasinoGame.minBet}
                    max={activeCasinoGame.maxBet}
                    step={100}
                    value={casinoStake}
                    onChange={(e) => setCasinoStake(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#121008] border border-white/15 text-white font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="flex gap-1.5 pt-5">
                  {[100, 500, 1000, 5000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCasinoStake(v)}
                      className="px-2.5 py-2 rounded bg-[#362f14] hover:bg-[#f5cc2e] hover:text-[#14120a] text-xs font-mono font-bold"
                    >
                      {v >= 1000 ? `${v / 1000}K` : v}
                    </button>
                  ))}
                </div>
              </div>

              {casinoOutcome && (
                <div
                  className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                    casinoOutcome.won
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-100'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-100'
                  }`}
                >
                  <div className="font-bold text-sm">
                    Winning Hand: {casinoOutcome.winningLabel}
                  </div>
                  <div className="font-mono font-bold tabular-nums">
                    {casinoOutcome.won
                      ? `YOU WON +${casinoOutcome.profit.toLocaleString()} ${
                          casinoOutcome.mode === 'FREE' ? 'Practice Chips' : 'Real Chips (Credited to Your ID)'
                        }`
                      : `Round Lost (${casinoOutcome.profit.toLocaleString()})`}
                  </div>
                </div>
              )}

              {casinoError && (
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200">
                  {casinoError}
                </div>
              )}

              <button
                type="button"
                disabled={casinoPlaying}
                onClick={handlePlayCasinoRound}
                className="w-full py-3 rounded-lg bg-[#f5cc2e] text-[#14120a] font-extrabold text-sm hover:bg-[#ffd94a] transition-colors"
              >
                {casinoPlaying
                  ? 'Dealing Cards...'
                  : casinoPlayMode === 'FREE'
                  ? `Play Free Round (${casinoStake.toLocaleString()} Practice)`
                  : clientAccount
                  ? `Bet Real Chips (${casinoStake.toLocaleString()})`
                  : 'Login to Bet Real Chips'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Provider Embedded Game Modal (Amatic, PGSoft, Amusnet, Pragmatic) */}
      {activeApilxSession && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-5xl h-[88vh] rounded-2xl bg-[#14120a] border border-[#f5cc2e]/50 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-[#1c180c] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Dice5 className="w-4 h-4 text-[#f5cc2e]" />
                <div>
                  <div className="font-display font-extrabold text-sm text-white uppercase">
                    {activeApilxSession.providerName} ·{' '}
                    {activeApilxSession.gameName || `Game #${activeApilxSession.gameID}`}
                  </div>
                  <div className="text-[11px] text-[#c7bfa2]">
                    Wallet Balance:{' '}
                    <span className="font-mono font-bold text-[#f5cc2e] tabular-nums">
                      {clientAccount ? clientAccount.chips.toLocaleString() : '0'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activeApilxSession.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#2a240e] hover:bg-[#3a3114] border border-[#f5cc2e]/40 text-[#f5cc2e] text-xs font-bold"
                >
                  Open in New Tab
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveApilxSession(null);
                    void onRefreshClientData();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-xs font-extrabold"
                >
                  Close Game
                </button>
              </div>
            </div>
            <iframe
              src={activeApilxSession.url}
              title={`${activeApilxSession.providerName} Game ${activeApilxSession.gameID}`}
              allow="fullscreen; autoplay"
              className="w-full flex-1 bg-black border-0"
            />
          </div>
        </div>
      )}

      {/* Floating Mini Games & 24/7 Customer Support Corner Widgets */}
      <button
        type="button"
        onClick={() => setActiveBottomTab('casino')}
        className="fixed left-3 bottom-16 lg:bottom-5 z-30 w-12 h-12 rounded-full bg-gradient-to-br from-[#312e81] to-[#0f172a] border-2 border-[#38bdf8] text-white shadow-xl flex flex-col items-center justify-center hover:scale-105 transition-transform"
        title="Mini Games & Casino"
      >
        <Dice5 className="w-5 h-5 text-[#f5cc2e]" />
        <span className="text-[8px] font-black leading-none uppercase">MINI</span>
      </button>

      {supportBubbleOpen && (
        <div className="fixed right-3 bottom-16 lg:bottom-5 z-30 flex flex-col items-end gap-2">
          {supportPopoverOpen && (
            <div className="w-60 rounded-xl bg-[#1c190d] border border-[#22c55e]/50 shadow-2xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="font-bold text-[#22c55e]">24/7 Customer Support</span>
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
              title="24/7 Customer Support"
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
                <span>Bonus Coupon &amp; Rewards</span>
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
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = couponInput.trim().toUpperCase();
                  if (!code) {
                    setCouponStatus('Please enter a coupon code (e.g. WIN500).');
                    return;
                  }
                  if (code === 'WIN500' || code === 'WELCOME500') {
                    setCouponStatus('WELCOME 500% Coupon applied! Deposit to receive bonus credit from your Desk.');
                  } else {
                    setCouponStatus(`Coupon "${code}" noted — contact Support Desk to verify eligibility on your next deposit.`);
                  }
                }}
                className="p-3 rounded-lg bg-[#14120a] border border-white/15 space-y-2"
              >
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#c7bfa2]">
                  Enter Bonus Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="WIN500"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#252110] border border-white/15 text-white uppercase font-mono focus:outline-none focus:border-[#7c00ff]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#7c00ff] hover:bg-[#6a00db] text-white font-bold"
                  >
                    Apply
                  </button>
                </div>
                {couponStatus && <p className="text-[11px] text-emerald-300">{couponStatus}</p>}
              </form>
              <div className="p-3 rounded-lg bg-[#2a240e] border border-[#f5cc2e]/30 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">500% Welcome Deposit Bonus</div>
                  <div className="text-[#c7bfa2]">Credited on approved first deposit</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBonusModalOpen(false);
                    if (!clientAccount) {
                      setAuthModalMode('signup');
                    } else {
                      setDwStatusMsg(null);
                      setDwModalOpen('DEPOSIT');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#16a34a] text-white font-bold shrink-0"
                >
                  Deposit
                </button>
              </div>
              <div className="p-3 rounded-lg bg-[#14120a] border border-white/10 flex items-center justify-between">
                <span className="text-[#d6cfb4]">Bonus Redeemed</span>
                <strong className="font-mono text-[#f5cc2e]">
                  {clientAccount ? (clientAccount.bonusRedeemed ?? 0).toFixed(2) : '0.00'}
                </strong>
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
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#1c190d] border border-[#f5cc2e]/40 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#2a240e] border-b border-white/10 flex items-center justify-between">
              <h3 className="font-display font-bold text-base sm:text-lg text-[#f5cc2e]">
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

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs">
              {clientToolModal === 'statement' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(['ALL', 'DEPOSIT', 'WITHDRAW', 'BET'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setStatementFilter(f)}
                          className={`px-3 py-1 rounded font-bold ${
                            statementFilter === f
                              ? 'bg-[#f5cc2e] text-[#14120a]'
                              : 'bg-white/10 text-white hover:bg-white/15'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <span className="text-[#c7bfa2] tabular-nums">
                      Balance: <strong className="text-white">{clientAccount ? clientAccount.chips.toLocaleString() : '0'}</strong>
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left">
                      <thead className="bg-[#14120a] text-[#d6cfb4]">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Type</th>
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                          <th className="px-3 py-2 text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 tabular-nums">
                        {clientLedger
                          .filter((entry) => {
                            if (statementFilter === 'ALL') return true;
                            if (statementFilter === 'DEPOSIT') return entry.type.includes('DEPOSIT') || entry.credit > 0;
                            if (statementFilter === 'WITHDRAW') return entry.type.includes('WITHDRAW') || entry.debit > 0;
                            return entry.type.includes('BET') || entry.type.includes('COMMISSION');
                          })
                          .map((entry) => {
                            const netAmount = (entry.credit || 0) - (entry.debit || 0);
                            return (
                              <tr key={entry.id} className="hover:bg-white/5">
                                <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                  {new Date(entry.createdAt).toLocaleString()}
                                </td>
                                <td className="px-3 py-2 font-bold text-[#f5cc2e] whitespace-nowrap">{entry.type}</td>
                                <td className="px-3 py-2 text-white">{entry.remark}</td>
                                <td className={`px-3 py-2 text-right font-mono font-bold ${netAmount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {netAmount >= 0 ? `+${netAmount.toLocaleString()}` : netAmount.toLocaleString()}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-white">
                                  {entry.balanceAfter.toLocaleString()}
                                </td>
                              </tr>
                            );
                          })}
                        {clientLedger.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-[#b9b092]">
                              No statement entries recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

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
                                b.status === 'MATCHED' ? 'text-[#c7bfa2]' : b.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}>
                                {b.status === 'MATCHED' ? '-' : b.pnl >= 0 ? `+${b.pnl.toLocaleString()}` : b.pnl.toLocaleString()}
                              </td>
                              <td className="px-3 py-2">
                                <span className="px-2 py-0.5 rounded bg-white/10 font-bold text-[10px]">{b.status}</span>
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
                  <div className="flex items-center justify-between p-3 rounded-lg bg-[#14120a] border border-white/10">
                    <span className="text-[#d6cfb4]">Current Open Exposure</span>
                    <strong className="font-mono text-rose-400">
                      {clientAccount ? clientAccount.exposure.toLocaleString() : '0'}
                    </strong>
                  </div>
                  {openMatchedBets.length === 0 ? (
                    <p className="text-center text-[#b9b092] py-6">No unsettled open bets right now.</p>
                  ) : (
                    <div className="space-y-2">
                      {openMatchedBets.map((b) => {
                        const canCashout = b.marketType === 'MO' || b.marketType === 'BM';
                        const estPnl = canCashout ? estimateCashoutPnl(b) : 0;
                        return (
                          <div key={b.id} className="p-3 rounded-lg bg-[#14120a] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-white">{b.runnerName} ({b.marketType})</div>
                              <div className="text-[11px] text-[#b9b092]">{b.matchTitle}</div>
                              <div className="text-[11px] text-[#e5dec2] mt-0.5">
                                <span className={b.side === 'BACK' ? 'text-sky-300 font-bold' : 'text-rose-300 font-bold'}>
                                  {b.side} @ {b.odds}
                                </span>{' '}
                                · Stake: {b.stake.toLocaleString()} · Liability: {b.liability.toLocaleString()}
                              </div>
                            </div>
                            {canCashout && (
                              <button
                                type="button"
                                disabled={cashoutBusyId === b.id}
                                onClick={() => handleCashOutBet(b.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] font-bold text-xs"
                              >
                                {cashoutBusyId === b.id ? 'Settling...' : `Cash Out (${estPnl >= 0 ? `+${estPnl}` : estPnl})`}
                              </button>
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
                    <p>Live Cash Out locks instant P/L before match end on eligible MO &amp; BM markets. Malfunction or dead-heat events follow standard exchange void/dead-heat rules.</p>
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
              Refer players to WINZILLA BOOK and earn daily turnover commission directly in your wallet. Share your referral ID once signed in.
            </p>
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
        </>
      )}
    </div>
  );
};
