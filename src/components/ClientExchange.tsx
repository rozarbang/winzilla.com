import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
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
  const [wdrCreatePassword, setWdrCreatePassword] = useState('');
  const [wdrCreatePasswordShow, setWdrCreatePasswordShow] = useState(false);
  const [wdrSubmitPassword, setWdrSubmitPassword] = useState('');
  const [wdrSubmitPasswordShow, setWdrSubmitPasswordShow] = useState(false);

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
    if (!betnexConfigured || activeBottomTab !== 'casino') return;
    if (betnexSelectedProvider === 'RECENT' || betnexSelectedProvider === 'DIAMOND_LIVE') {
      setBetnexGamesLoading(false);
      return;
    }
    let active = true;
    setBetnexGamesLoading(true);
    setBetnexLaunchError('');
    fetch(`/api/client/betnex/games?provider=${encodeURIComponent(betnexSelectedProvider || 'ALL')}`)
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
    if (!q) return betnexGames;
    return betnexGames.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.type.toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q) ||
        (g.providerName || g.provider).toLowerCase().includes(q)
    );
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
  const [statementFilter, setStatementFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW' | 'BET'>('ALL');
  const [betHistoryFilter, setBetHistoryFilter] = useState<'ALL' | 'MATCHED' | 'SETTLED_WON' | 'SETTLED_LOST' | 'VOID'>('ALL');

  const classifyStatementEntry = (entry: LedgerEntry): 'DEPOSIT' | 'WITHDRAW' | 'BET' | 'OTHER' => {
    const t = String(entry.type || '').toUpperCase();
    if (t.includes('DEPOSIT')) return 'DEPOSIT';
    if (t.includes('WITHDRAW')) return 'WITHDRAW';
    if (t.includes('BET') || t.includes('CASINO') || t.includes('COMMISSION') || t.includes('GAME')) return 'BET';
    return 'OTHER';
  };

  const statementCounts = useMemo(() => {
    let deposit = 0;
    let withdraw = 0;
    let bet = 0;
    for (const entry of clientLedger) {
      const cat = classifyStatementEntry(entry);
      if (cat === 'DEPOSIT') deposit += 1;
      else if (cat === 'WITHDRAW') withdraw += 1;
      else if (cat === 'BET') bet += 1;
    }
    return { ALL: clientLedger.length, DEPOSIT: deposit, WITHDRAW: withdraw, BET: bet };
  }, [clientLedger]);

  const filteredStatementEntries = useMemo(() => {
    if (statementFilter === 'ALL') return clientLedger;
    return clientLedger.filter((entry) => classifyStatementEntry(entry) === statementFilter);
  }, [clientLedger, statementFilter]);

  const statementTotals = useMemo(() => {
    let deposit = 0;
    let withdraw = 0;
    let betNet = 0;
    for (const entry of clientLedger) {
      const cat = classifyStatementEntry(entry);
      const net = (entry.credit || 0) - (entry.debit || 0);
      if (cat === 'DEPOSIT') deposit += entry.credit || 0;
      else if (cat === 'WITHDRAW') withdraw += entry.debit || 0;
      else if (cat === 'BET') betNet += net;
    }
    return {
      deposit: Math.round(deposit * 100) / 100,
      withdraw: Math.round(withdraw * 100) / 100,
      betNet: Math.round(betNet * 100) / 100,
    };
  }, [clientLedger]);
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
        enabled: true,
        bonusCode: 'WIN500',
        bonusMode: 'PERCENT_DEPOSIT' as const,
        bonusPercent: 500,
        fixedAmount: 1000,
        maxBonusAmount: 25000,
        minDeposit: 500,
        wagerMultiplier: 3,
        title: '500% Welcome Deposit Bonus',
        subtitle:
          'Apply bonus code & complete 3x bets from real money first to unlock bonus for betting or withdrawal.',
      },
    [bootstrap.bonusConfig]
  );

  const handleClaimBonusCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponStatus(null);
    setCouponError(null);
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
  const [matchTvError, setMatchTvError] = useState('');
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
    runners?: OddsRunner[];
    bmRunners?: OddsRunner[];
    fancyLines?: FancyLine[];
  } | null>(null);

  useEffect(() => {
    setMatchTvOpen(false);
    setMatchTvUrl(null);
    setMatchTvError('');
    setMatchTvLoading(false);
  }, [selectedMatchId]);

  useEffect(() => {
    if (activeBottomTab !== 'casino' || diamondCasinoLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/diamond/casino/games');
        const json = await res.json().catch(() => null);
        if (!cancelled && json && Array.isArray(json.games)) {
          setDiamondCasinoGames(json.games);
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

  const baseSelectedMatch = useMemo(
    () => bootstrap.matches.find((m) => m.id === selectedMatchId) || null,
    [bootstrap.matches, selectedMatchId]
  );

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
      if (typeof root.status === 'string' && root.status.trim() && root.status.length < 80) {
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
      if (n >= 1000) return `${n >= 100000 ? Math.round(n / 1000) : Math.round((n / 1000) * 10) / 10}K`;
      return `${Math.round(n)}`;
    };

    const parseSections = (marketObj: any): OddsRunner[] | undefined => {
      const secs = Array.isArray(marketObj?.section)
        ? marketObj.section
        : Array.isArray(marketObj?.runners)
          ? marketObj.runners
          : [];
      if (secs.length === 0) return undefined;
      return secs.slice(0, 4).map((sec: any, idx: number) => {
        const st = String(sec?.gstatus || sec?.status || '').trim().toUpperCase();
        const suspended = st === 'SUSPENDED' || st === 'BALL RUNNING' || st === 'BALL_RUNNING' || st === 'CLOSED';
        const oddsList = Array.isArray(sec?.odds) ? sec.odds : [];
        const backEntry =
          oddsList.find((o: any) => String(o?.otype || o?.oname || '').toLowerCase().includes('back') && Number(o?.odds ?? 0) > 1) ||
          oddsList.find((o: any) => String(o?.otype || '').toLowerCase() === 'back');
        const layEntry =
          oddsList.find((o: any) => String(o?.otype || o?.oname || '').toLowerCase().includes('lay') && Number(o?.odds ?? 0) > 1) ||
          oddsList.find((o: any) => String(o?.otype || '').toLowerCase() === 'lay');
        const rawBack = suspended ? 0 : Number(backEntry?.odds ?? sec?.backPrice ?? sec?.b1 ?? 0);
        const rawLay = suspended ? 0 : Number(layEntry?.odds ?? sec?.layPrice ?? sec?.l1 ?? 0);
        const backPrice = Number.isFinite(rawBack) && rawBack > 1 ? Math.round(rawBack * 100) / 100 : 0;
        const layPrice = Number.isFinite(rawLay) && rawLay > 1 ? Math.round(rawLay * 100) / 100 : 0;
        return {
          name: String(sec?.nat || sec?.name || sec?.rname || `Runner ${idx + 1}`),
          backPrice,
          backSize: backPrice > 1 ? formatOddsSize(backEntry?.size ?? sec?.backSize ?? sec?.bs1) : '',
          layPrice,
          laySize: layPrice > 1 ? formatOddsSize(layEntry?.size ?? sec?.laySize ?? sec?.ls1) : '',
        };
      });
    };

    const fetchLiveOdds = async () => {
      try {
        const res = await fetch(
          `/api/diamond/sports/gamedata/${encodeURIComponent(etId)}/${encodeURIComponent(gmid)}`
        );
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const markets: any[] = Array.isArray(json?.data?.t1)
          ? json.data.t1
          : Array.isArray(json?.data)
            ? json.data
            : Array.isArray(json?.t1)
              ? json.t1
              : [];
        const mo = markets.find((m) => String(m?.mname || '').toUpperCase().includes('MATCH_ODDS')) || markets[0];
        const bm = markets.find((m) => String(m?.mname || '').toUpperCase().includes('BOOKMAKER'));
        const fancyMarkets = markets.filter((m) => {
          const mn = String(m?.mname || m?.gtype || '').toUpperCase();
          return mn.includes('FANCY') || mn.includes('SESSION');
        });
        const fancyLines: FancyLine[] = [];
        for (const fm of fancyMarkets) {
          const secs = Array.isArray(fm?.section) ? fm.section : [];
          for (let i = 0; i < Math.min(secs.length, 12); i += 1) {
            const s = secs[i];
            const oddsList = Array.isArray(s?.odds) ? s.odds : [];
            const lay = oddsList.find((o: any) => String(o?.otype || '').toLowerCase() === 'lay');
            const back = oddsList.find((o: any) => String(o?.otype || '').toLowerCase() === 'back');
            fancyLines.push({
              id: String(s?.sid || `dm-f-${fancyLines.length}`),
              title: String(s?.nat || s?.name || `Session ${fancyLines.length + 1}`),
              noRun: Number(lay?.odds ?? s?.noRun ?? 0) || 0,
              noPrice: Number(lay?.size ?? s?.noPrice ?? 100) || 100,
              yesRun: Number(back?.odds ?? s?.yesRun ?? 0) || 0,
              yesPrice: Number(back?.size ?? s?.yesPrice ?? 100) || 100,
              locked: String(s?.gstatus || '').toUpperCase() === 'SUSPENDED',
            });
          }
        }
        const runners = parseSections(mo);
        const bmRunners = parseSections(bm);
        if (!cancelled && (runners || bmRunners || fancyLines.length > 0)) {
          setDiamondMatchOverlay((prev) => ({
            matchId,
            scoreText: prev?.matchId === matchId ? prev.scoreText : undefined,
            runners: runners || (prev?.matchId === matchId ? prev.runners : undefined),
            bmRunners: bmRunners || (prev?.matchId === matchId ? prev.bmRunners : undefined),
            fancyLines: fancyLines.length > 0 ? fancyLines : prev?.matchId === matchId ? prev.fancyLines : undefined,
          }));
        }
      } catch {
        // Ignore transient live feed polling failures
      }
    };

    const fetchLiveScore = async () => {
      try {
        const res = await fetch(`/api/diamond/sports/scoreboard/${encodeURIComponent(gmid)}`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const score = extractScoreText(json);
        if (!cancelled && score) {
          setDiamondMatchOverlay((prev) => ({
            matchId,
            scoreText: score,
            runners: prev?.matchId === matchId ? prev.runners : undefined,
            bmRunners: prev?.matchId === matchId ? prev.bmRunners : undefined,
            fancyLines: prev?.matchId === matchId ? prev.fancyLines : undefined,
          }));
        }
      } catch {
        // Ignore transient scoreboard polling failures
      }
    };

    void fetchLiveOdds();
    void fetchLiveScore();
    const oddsTimer = setInterval(() => void fetchLiveOdds(), 3500);
    const scoreTimer = setInterval(() => void fetchLiveScore(), 6000);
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
    return {
      ...baseSelectedMatch,
      ...(diamondMatchOverlay.scoreText ? { scoreText: diamondMatchOverlay.scoreText } : {}),
      ...(diamondMatchOverlay.runners ? { runners: diamondMatchOverlay.runners } : {}),
      ...(diamondMatchOverlay.bmRunners ? { bmRunners: diamondMatchOverlay.bmRunners } : {}),
      ...(diamondMatchOverlay.fancyLines ? { fancyLines: diamondMatchOverlay.fancyLines, hasFancy: true } : {}),
    };
  }, [baseSelectedMatch, diamondMatchOverlay]);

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
                <button
                  type="button"
                  onClick={() => {
                    if (activeBetnexSession) {
                      setActiveBetnexSession(null);
                      void onRefreshClientData();
                    }
                    setActiveBottomTab('preferences');
                  }}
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
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#f5cc2e] uppercase tracking-wider">
                        Account Statement
                      </h3>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {(['ALL', 'DEPOSIT', 'WITHDRAW', 'BET'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setStatementFilter(f)}
                            className={`px-2.5 py-1 rounded font-bold ${
                              statementFilter === f
                                ? 'bg-[#f5cc2e] text-[#14120a]'
                                : 'bg-white/10 text-white hover:bg-white/15'
                            }`}
                          >
                            {f} ({statementCounts[f]})
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-white/10">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#161309] text-[#d6cfb4]">
                          <tr>
                            <th className="px-3 py-2.5">Date</th>
                            <th className="px-3 py-2.5">Type</th>
                            <th className="px-3 py-2.5">Remark</th>
                            <th className="px-3 py-2.5 text-right">Credit</th>
                            <th className="px-3 py-2.5 text-right">Debit</th>
                            <th className="px-3 py-2.5 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 tabular-nums">
                          {filteredStatementEntries.map((row) => {
                            const cat = classifyStatementEntry(row);
                            const badgeCls =
                              cat === 'DEPOSIT'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : cat === 'WITHDRAW'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                : cat === 'BET'
                                ? 'bg-amber-500/20 text-[#f5cc2e] border-amber-500/30'
                                : 'bg-sky-500/20 text-sky-300 border-sky-500/30';
                            return (
                              <tr key={row.id} className="hover:bg-white/5">
                                <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                  {new Date(row.createdAt).toLocaleString()}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}>
                                    {row.type}
                                  </span>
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
                            );
                          })}
                          {filteredStatementEntries.length === 0 && (
                            <tr>
                              <td colSpan={6} className="px-3 py-6 text-center text-[#b9b092]">
                                {statementFilter === 'DEPOSIT'
                                  ? 'No deposit (points added) entries recorded yet.'
                                  : statementFilter === 'WITHDRAW'
                                  ? 'No withdraw entries recorded yet.'
                                  : statementFilter === 'BET'
                                  ? 'No game or bet report entries recorded yet.'
                                  : 'No statement entries recorded yet.'}
                              </td>
                            </tr>
                          )}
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
                        alt={liveBonusConfig.enabled ? liveBonusConfig.title : 'Instant Deposit & Withdrawal'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
                      <div className="absolute inset-0 p-4 flex flex-col justify-between">
                        <div>
                          {liveBonusConfig.enabled ? (
                            <>
                              <p className="text-sm font-bold text-white leading-snug">
                                Get{' '}
                                <span className="text-[#f5cc2e]">
                                  {liveBonusConfig.bonusMode === 'FIXED'
                                    ? `${liveBonusConfig.fixedAmount.toLocaleString()} Chips`
                                    : `${liveBonusConfig.bonusPercent}%`}
                                </span>
                                <br />
                                {liveBonusConfig.title}
                              </p>
                              <p className="text-[11px] text-[#d6cfb4] mt-1">
                                Code: <strong className="font-mono text-[#f5cc2e]">{liveBonusConfig.bonusCode}</strong> ·{' '}
                                {liveBonusConfig.wagerMultiplier}x Real Bet Unlock
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-sm font-bold text-white leading-snug">
                                Instant <span className="text-[#f5cc2e]">Deposit</span>
                                <br />
                                &amp; Fast Withdrawal
                              </p>
                              <p className="text-[11px] text-[#d6cfb4] mt-1">24x7 Automated Branch Desk</p>
                            </>
                          )}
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
                  {(liveBonusConfig.enabled || (clientAccount?.bonusLocked ?? 0) > 0) && (
                    <div className="rounded-xl bg-[#493e12] border border-[#f5cc2e]/40 px-4 py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white min-w-0">
                        <Gift className="w-4 h-4 text-[#f5cc2e] shrink-0" />
                        <span className="truncate">
                          {(clientAccount?.bonusLocked ?? 0) > 0
                            ? `Locked Bonus ${(clientAccount?.bonusLocked ?? 0).toLocaleString()} · ${(clientAccount?.bonusWagerProgress ?? 0).toLocaleString()} / ${(clientAccount?.bonusWagerRequired ?? 0).toLocaleString()} Real Bets`
                            : `Apply Code ${liveBonusConfig.bonusCode} · ${
                                liveBonusConfig.bonusMode === 'FIXED'
                                  ? `${liveBonusConfig.fixedAmount.toLocaleString()} Bonus`
                                  : `${liveBonusConfig.bonusPercent}% Bonus`
                              } (${liveBonusConfig.wagerMultiplier}x Real-Money Wager)`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCouponError(null);
                          setCouponStatus(null);
                          setBonusModalOpen(true);
                        }}
                        className="px-4 py-1.5 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-xs font-extrabold shadow transition-colors shrink-0"
                      >
                        {(clientAccount?.bonusLocked ?? 0) > 0 ? 'Track Bonus' : 'Claim Now'}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Interactive Sport Filter Strip (Home view only; Sportsbook/Sport tabs & Casino have dedicated top strips) */}
              {activeBottomTab === 'home' && selectedSport === 'all' && !selectedMatch && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSport('all');
                      setActiveBottomTab('home');
                      setSelectedMatchId(null);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors bg-[#f5cc2e] text-[#14120a]"
                  >
                    All Markets
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSportsbookFavOnly(false);
                      setSelectedSport('inplay');
                      setActiveBottomTab('inplay');
                      setSelectedMatchId(null);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors bg-[#2a2511] text-[#d6cfb4] hover:bg-[#3a3317]"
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
                          setSportsbookFavOnly(false);
                          setSelectedSport(s.sport);
                          setActiveBottomTab('sportsbook');
                          setSelectedMatchId(null);
                        }}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors bg-[#2a2511] text-[#d6cfb4] hover:bg-[#3a3317]"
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
                    className="px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors bg-[#2a2511] text-[#f5cc2e] hover:bg-[#3a3317]"
                  >
                    Live Casino
                  </button>
                </div>
              )}

              {/* Popular Live Games right on Home above empty TOP MATCHES */}
              {activeBottomTab === 'home' &&
                selectedSport === 'all' &&
                !selectedMatch &&
                filteredMatches.length === 0 &&
                betnexConfigured &&
                (popularHomeGames.length > 0 || featuredHomeLoading) && (
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                          Popular Live Games
                        </h2>
                        <div className="h-1 w-16 bg-[#f5cc2e] rounded-full mt-1" />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBetnexSelectedProvider('ALL');
                          setBetnexSelectedCategory('ALL');
                          setBetnexSearch('');
                          setActiveBottomTab('casino');
                        }}
                        className="text-xs font-bold text-[#f5cc2e] hover:underline"
                      >
                        View All {featuredTotalGames > 0 ? `(${featuredTotalGames})` : ''} →
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {['Teen Patti', 'Dragon Tiger', 'Andar Bahar', 'Aviator', 'Lucky 7', 'Roulette', 'Baccarat', 'Blackjack', 'Mines'].map((label) => (
                        <button
                          key={`top-quick-${label}`}
                          type="button"
                          onClick={() => {
                            setBetnexSelectedProvider('ALL');
                            setBetnexSelectedCategory('ALL');
                            setBetnexSearch(label);
                            setBetnexVisibleCount(36);
                            setActiveBottomTab('casino');
                          }}
                          className="px-3 py-1 rounded-full bg-[#241f0c] hover:bg-[#f5cc2e] text-[#f5cc2e] hover:text-[#14120a] border border-[#f5cc2e]/40 text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                        >
                          {label}
                        </button>
                      ))}
                    </div>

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

                    {popularHomeGames.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {popularHomeGames.map((game) => (
                          <button
                            key={`top-pop-${game.provider}-${game.id}`}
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
                                {game.providerName || game.provider}
                              </span>
                              <span className="absolute bottom-1.5 right-1.5 px-2.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold opacity-95 group-hover:opacity-100">
                                PLAY NOW
                              </span>
                            </div>
                            <div className="p-2 space-y-0.5">
                              <div className="text-xs font-bold text-white truncate">{game.name}</div>
                              <div className="text-[10px] text-[#c7bfa2] uppercase truncate">
                                {game.category || game.type}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {Array.from({ length: 8 }).map((_, idx) => (
                          <div
                            key={`top-skel-${idx}`}
                            className="rounded-xl bg-[#1e1a0d] border border-white/10 aspect-[4/3] animate-pulse"
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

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
                        {selectedMatch.id.startsWith('dm-') && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (matchTvOpen) {
                                setMatchTvOpen(false);
                                return;
                              }
                              setMatchTvOpen(true);
                              if (matchTvUrl) return;
                              const prefix = `dm-${selectedMatch.sport}-`;
                              const gmid = selectedMatch.id.startsWith(prefix)
                                ? selectedMatch.id.slice(prefix.length)
                                : '';
                              if (!gmid) {
                                setMatchTvError('TV stream not available for this match.');
                                return;
                              }
                              setMatchTvLoading(true);
                              setMatchTvError('');
                              try {
                                const res = await fetch(`/api/diamond/sports/tv/${encodeURIComponent(gmid)}`);
                                const json = await res.json().catch(() => null);
                                const safeUrl = sanitizeExternalHref(json?.iframeUrl || json?.tvUrl, false);
                                if (res.ok && safeUrl) {
                                  setMatchTvUrl(safeUrl);
                                } else {
                                  setMatchTvError(json?.error || 'Live / Virtual TV stream unavailable right now.');
                                }
                              } catch {
                                setMatchTvError('Unable to load TV player right now.');
                              } finally {
                                setMatchTvLoading(false);
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-xs font-extrabold uppercase transition-colors"
                          >
                            {matchTvOpen ? 'Hide TV' : 'Live TV'}
                          </button>
                        )}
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

                    {matchTvOpen && (
                      <div className="rounded-lg overflow-hidden bg-black border border-[#f5cc2e]/25">
                        {matchTvLoading ? (
                          <div className="py-10 text-center text-xs text-[#e5dec2]">Loading Live TV player...</div>
                        ) : matchTvUrl ? (
                          <iframe
                            src={matchTvUrl}
                            title={`${selectedMatch.title} TV`}
                            className="w-full h-[260px] sm:h-[340px] border-0"
                            allowFullScreen
                            allow="autoplay; encrypted-media; fullscreen"
                          />
                        ) : (
                          <div className="py-8 px-4 text-center text-xs text-amber-200">
                            {matchTvError || 'Live / Virtual TV stream unavailable right now.'}
                          </div>
                        )}
                      </div>
                    )}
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
                                  {runner.backPrice > 1 ? (
                                    <>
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
                                        className="py-1.5 px-1 rounded bg-[#9ad4fc] hover:bg-[#72bbef] text-[#111827] text-center font-mono tabular-nums transition-colors"
                                      >
                                        <div className="text-xs font-extrabold">{runner.backPrice}</div>
                                        <div className="text-[9px] font-semibold text-slate-800">{runner.backSize || '—'}</div>
                                      </button>
                                    </>
                                  ) : (
                                    <div className="col-span-full py-2.5 px-1 rounded bg-[#6b6752]/55 text-white/55 flex items-center justify-center" title="Suspended">
                                      <Lock className="w-3.5 h-3.5" />
                                    </div>
                                  )}
                                </div>

                                {/* Lay Ladder */}
                                <div className="col-span-3 grid grid-cols-1 xl:grid-cols-3 gap-1">
                                  {runner.layPrice > 1 ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleSelectOdds(selectedMatch, runner, 'LAY', 'MO')}
                                        className="py-1.5 px-1 rounded bg-[#f8b3c7] hover:bg-[#f597b3] text-[#111827] text-center font-mono tabular-nums transition-colors"
                                      >
                                        <div className="text-xs font-extrabold">{runner.layPrice}</div>
                                        <div className="text-[9px] font-semibold text-slate-800">{runner.laySize || '—'}</div>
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
                                    </>
                                  ) : (
                                    <div className="col-span-full py-2.5 px-1 rounded bg-[#7b6362]/55 text-white/55 flex items-center justify-center" title="Suspended">
                                      <Lock className="w-3.5 h-3.5" />
                                    </div>
                                  )}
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
              ) : activeBottomTab !== 'casino' && (activeBottomTab === 'sportsbook' || activeBottomTab === 'inplay' || selectedSport !== 'all') ? (
                (() => {
                  const sportCounts: Record<string, number> = {};
                  let liveTotal = 0;
                  for (const m of bootstrap.matches) {
                    sportCounts[m.sport] = (sportCounts[m.sport] || 0) + 1;
                    if (m.isLive) liveTotal += 1;
                  }
                  const sportsbookTabs = enabledSports.filter((s) => s.sport !== 'casino' && s.sport !== 'fantasy');
                  const displayedMatches = sportsbookFavOnly
                    ? bootstrap.matches.filter((m) => favoriteMatchIds.includes(m.id))
                    : filteredMatches;
                  const liveEvents = displayedMatches.filter((m) => m.isLive);
                  const upcomingEvents = displayedMatches.filter((m) => !m.isLive);
                  const renderSportGlyph = (sportKey: string, className = 'w-5 h-5') => {
                    if (sportKey === 'cricket') {
                      return (
                        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
                          <path d="M18.9 2.3a1.5 1.5 0 0 1 2.1 0l.7.7a1.5 1.5 0 0 1 0 2.1l-8.9 8.9-2.8-2.8 8.9-8.9ZM8.6 12.6l2.8 2.8-3.6 3.6c-.4.4-1 .4-1.4 0l-1.4-1.4a1 1 0 0 1 0-1.4l3.6-3.6ZM4 20a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z" />
                        </svg>
                      );
                    }
                    if (sportKey === 'football') {
                      return (
                        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                          <circle cx="12" cy="12" r="9.5" />
                          <polygon points="12,7.2 15.8,10 14.3,14.5 9.7,14.5 8.2,10" fill="currentColor" stroke="none" />
                        </svg>
                      );
                    }
                    if (sportKey === 'tennis') {
                      return (
                        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                          <circle cx="12" cy="12" r="9.5" />
                          <path d="M4.8 6.8a9 9 0 0 1 0 10.4" />
                          <path d="M19.2 6.8a9 9 0 0 0 0 10.4" />
                        </svg>
                      );
                    }
                    return <Trophy className={className} />;
                  };
                  const renderEventCard = (match: MatchMarket) => {
                    const parts = match.title.split(/\s+(?:vs?\.?)\s+/i);
                    const teamA = parts[0]?.trim() || match.title;
                    const teamB = parts.slice(1).join(' vs ').trim();
                    const isFav = favoriteMatchIds.includes(match.id);
                    const slotRunners: (OddsRunner | null)[] = [
                      match.runners[0] || null,
                      match.runners.length >= 3 ? match.runners[1] : null,
                      match.runners.length >= 3 ? match.runners[2] : match.runners[1] || null,
                    ];
                    return (
                      <div
                        key={match.id}
                        className="rounded-md bg-[#15253a] border border-[#223650] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13px] font-extrabold text-white tabular-nums truncate">
                              {match.startTime}
                            </span>
                            {match.isLive && (
                              <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteMatch(match.id)}
                            aria-label="Favorite match"
                            className="p-0.5 shrink-0"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                isFav ? 'text-[#f5cc2e] fill-[#f5cc2e]' : 'text-[#4f647e]'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="text-xs text-[#9fb1c7] truncate">{match.league}</div>

                        <button
                          type="button"
                          onClick={() => setSelectedMatchId(match.id)}
                          className="w-full flex items-center justify-between gap-2 py-1 text-left group"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <span className="text-emerald-400 shrink-0">
                              {renderSportGlyph(match.sport, 'w-3.5 h-3.5')}
                            </span>
                            <span className="text-sm font-semibold text-white group-hover:text-[#00b5d8] transition-colors truncate">
                              {teamA}
                            </span>
                          </div>
                          <span className="w-7 h-7 rounded-full bg-[#0b1626] border border-[#273d5a] text-[10px] font-bold text-[#c5d3e3] flex items-center justify-center shrink-0">
                            Vs
                          </span>
                          <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                            <span className="text-sm font-semibold text-white group-hover:text-[#00b5d8] transition-colors truncate text-right">
                              {teamB || '—'}
                            </span>
                            <span className="text-[#c87f7f] shrink-0">
                              {renderSportGlyph(match.sport, 'w-3.5 h-3.5')}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-end gap-2 pt-0.5">
                          <div className="w-[78px] sm:w-[92px] shrink-0 space-y-1">
                            <div className="text-[11px] font-medium text-[#c2d0df] text-center">Score</div>
                            <button
                              type="button"
                              onClick={() => setSelectedMatchId(match.id)}
                              className="w-full h-9 rounded bg-[#08111e] border border-[#1d2e45] px-1 flex items-center justify-center text-[11px] font-extrabold text-white tabular-nums truncate"
                            >
                              {match.scoreText || '-'}
                            </button>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="text-[11px] font-medium text-[#c2d0df] text-center">1x2</div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {slotRunners.map((runner, idx) => {
                                const open = Boolean(!match.betLocked && runner && runner.backPrice > 1);
                                if (!open || !runner) {
                                  return (
                                    <div
                                      key={`${match.id}-1x2-lock-${idx}`}
                                      className="h-9 rounded bg-[#7a8899] flex items-center justify-center text-[#1e2a38]"
                                      title="Suspended"
                                    >
                                      <Lock className="w-3.5 h-3.5" />
                                    </div>
                                  );
                                }
                                return (
                                  <button
                                    key={`${match.id}-1x2-${runner.name}-${idx}`}
                                    type="button"
                                    onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                    className="h-9 rounded bg-[#cad5df] hover:bg-[#e1e8ef] text-[#102030] text-xs font-extrabold font-mono tabular-nums flex items-center justify-center transition-colors"
                                  >
                                    {runner.backPrice.toFixed(2)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  };
                  return (
                    <section className="rounded-xl bg-[#0c1829] border border-[#1d314d] p-2.5 sm:p-3.5 space-y-3">
                      {/* Top Square Sport Icon Tile Strip */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSportsbookFavOnly((v) => !v);
                            setSelectedMatchId(null);
                          }}
                          className={`relative w-[64px] h-[64px] rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            sportsbookFavOnly
                              ? 'bg-[#00b5d8] text-white'
                              : 'bg-[#1f2d3f] text-[#7c8ea3] hover:bg-[#27384e]'
                          }`}
                          title="Favorites"
                        >
                          <Star className={`w-6 h-6 ${sportsbookFavOnly ? 'fill-white' : 'fill-current'}`} />
                          {favoriteMatchIds.length > 0 && (
                            <span className="absolute top-1 right-1 px-1.5 py-[1px] rounded-full text-[10px] font-extrabold leading-tight bg-[#00b5d8] text-[#082030]">
                              {favoriteMatchIds.length}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSportsbookFavOnly(false);
                            setSelectedSport('inplay');
                            setActiveBottomTab('inplay');
                            setSelectedMatchId(null);
                          }}
                          className={`relative w-[64px] h-[64px] rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            !sportsbookFavOnly && (activeBottomTab === 'inplay' || selectedSport === 'inplay')
                              ? 'bg-[#00b5d8] text-white'
                              : 'bg-[#1f2d3f] text-rose-500 hover:bg-[#27384e]'
                          }`}
                          title="Live In-Play"
                        >
                          <Radio className="w-6 h-6" />
                          {liveTotal > 0 && (
                            <span
                              className={`absolute top-1 right-1 px-1.5 py-[1px] rounded-full text-[10px] font-extrabold leading-tight ${
                                !sportsbookFavOnly && (activeBottomTab === 'inplay' || selectedSport === 'inplay')
                                  ? 'bg-[#008fae] text-white'
                                  : 'bg-[#00b5d8] text-[#082030]'
                              }`}
                            >
                              {liveTotal}
                            </span>
                          )}
                        </button>

                        {sportsbookTabs.map((s) => {
                          const isActive =
                            !sportsbookFavOnly &&
                            activeBottomTab !== 'inplay' &&
                            selectedSport === s.sport;
                          const count = sportCounts[s.sport] || 0;
                          const shortLabel = s.sport === 'football' ? 'Soccer' : s.label;
                          return (
                            <button
                              key={`sb-tile-${s.sport}`}
                              type="button"
                              onClick={() => {
                                setSportsbookFavOnly(false);
                                setSelectedSport(s.sport);
                                setActiveBottomTab('sportsbook');
                                setSelectedMatchId(null);
                              }}
                              className={`relative min-w-[74px] h-[64px] px-2 rounded-lg flex flex-col items-center justify-center gap-1 shrink-0 transition-colors ${
                                isActive
                                  ? 'bg-[#00b5d8] text-white'
                                  : 'bg-[#1f2d3f] text-[#8fa2b7] hover:bg-[#27384e]'
                              }`}
                            >
                              {count > 0 && (
                                <span
                                  className={`absolute top-1 right-1 px-1.5 py-[1px] rounded-full text-[10px] font-extrabold leading-tight tabular-nums ${
                                    isActive
                                      ? 'bg-[#0094b3] text-white'
                                      : 'bg-[#00b5d8] text-[#082030]'
                                  }`}
                                >
                                  {count}
                                </span>
                              )}
                              {renderSportGlyph(s.sport, 'w-5 h-5')}
                              <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                                {shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {displayedMatches.length === 0 ? (
                        <div className="rounded-lg bg-[#15253a] border border-[#223650] p-6 text-center space-y-3">
                          <div className="text-sm font-bold text-white">
                            {sportsbookFavOnly
                              ? 'No favorite matches saved yet.'
                              : selectedSport === 'all' || selectedSport === 'inplay'
                              ? 'No live sports markets currently listed.'
                              : `No ${SPORT_LABELS[selectedSport]} matches are live right now.`}
                          </div>
                          {!sportsbookFavOnly && (
                            <div className="text-xs text-[#9fb1c7] max-w-md mx-auto">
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
                          )}
                          <div>
                            <button
                              type="button"
                              onClick={() => void handleRefreshSports()}
                              disabled={refreshingSports}
                              className="px-4 py-2 rounded-lg bg-[#00b5d8] hover:bg-[#0bc5e6] text-[#082030] text-xs font-extrabold disabled:opacity-60 transition-colors"
                            >
                              {refreshingSports ? 'Refreshing Markets...' : 'Refresh Markets'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {liveEvents.length > 0 && (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => setLiveEventsExpanded((v) => !v)}
                                className="w-full flex items-center justify-between py-1 px-0.5 text-left"
                              >
                                <span className="flex items-center gap-2 text-sm sm:text-base font-bold uppercase tracking-wide text-white">
                                  <Radio className="w-5 h-5 text-rose-500" />
                                  LIVE EVENTS
                                </span>
                                {liveEventsExpanded ? (
                                  <ChevronUp className="w-5 h-5 text-white" />
                                ) : (
                                  <ChevronDown className="w-5 h-5 text-white" />
                                )}
                              </button>
                              {liveEventsExpanded && (
                                <div className="space-y-2.5">
                                  {liveEvents.map(renderEventCard)}
                                </div>
                              )}
                            </div>
                          )}

                          {upcomingEvents.length > 0 && activeBottomTab !== 'inplay' && selectedSport !== 'inplay' && (
                            <div className="space-y-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setUpcomingEventsExpanded((v) => !v)}
                                className="w-full flex items-center justify-between py-1 px-0.5 text-left"
                              >
                                <span className="text-sm sm:text-base font-bold uppercase tracking-wide text-white">
                                  UPCOMING EVENTS
                                </span>
                                {upcomingEventsExpanded ? (
                                  <ChevronUp className="w-5 h-5 text-white" />
                                ) : (
                                  <ChevronDown className="w-5 h-5 text-white" />
                                )}
                              </button>
                              {upcomingEventsExpanded && (
                                <div className="space-y-2.5">
                                  {upcomingEvents.map(renderEventCard)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  );
                })()
              ) : activeBottomTab !== 'casino' && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display italic font-extrabold text-xl tracking-wide text-white uppercase">
                        TOP MATCHES
                      </h2>
                      <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                    </div>
                    <span className="text-xs text-[#c7bfa2] tabular-nums">
                      {filteredMatches.length} active markets
                    </span>
                  </div>

                  {filteredMatches.length === 0 ? (
                    <div className="rounded-xl bg-[#2a2511] border border-[#f5cc2e]/20 p-6 text-center space-y-3">
                      <div className="text-sm font-bold text-white">
                        No live sports markets currently listed.
                      </div>
                      <div className="text-xs text-[#c7bfa2] max-w-md mx-auto">
                        {bootstrap.sportsFeedStatus && !bootstrap.sportsFeedStatus.configured
                          ? 'Live Sports API feed is not active on this server yet. Connect the Diamond API key in server variables (Railway Variables) to load live Cricket, Football & Tennis matches.'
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
                                return 'Live sports feed could not sync right now. Check SDM → Game APIs & Casino for feed status, or tap Refresh Markets.';
                              })()
                            : 'Live odds and upcoming fixtures sync automatically every 30 seconds.'}
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => void handleRefreshSports()}
                          disabled={refreshingSports}
                          className="px-4 py-2 rounded-lg bg-[#f5cc2e] hover:bg-[#ffd94a] text-[#14120a] text-xs font-extrabold disabled:opacity-60 transition-colors"
                        >
                          {refreshingSports ? 'Refreshing Markets...' : 'Refresh Markets'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={
                        selectedSport === 'all' && activeBottomTab === 'home'
                          ? 'flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1'
                          : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
                      }
                    >
                      {filteredMatches.map((match) => {
                        const isExpanded = expandedMatchId === match.id;
                        const isCarousel = selectedSport === 'all' && activeBottomTab === 'home';
                        const isVirt = `${match.title} ${match.league}`.toLowerCase().includes('virtual');
                        const slotRunners: (OddsRunner | null)[] = [
                          match.runners[0] || null,
                          match.runners.length >= 3 ? match.runners[1] : null,
                          match.runners.length >= 3 ? match.runners[2] : match.runners[1] || null,
                        ];
                        return (
                          <div
                            key={match.id}
                            className={`rounded-2xl bg-[#413914] border border-[#f5cc2e]/25 p-3.5 space-y-3 ${
                              isCarousel ? 'w-[86%] sm:w-[340px] md:w-[365px] shrink-0 snap-start' : ''
                            }`}
                          >
                            {/* Top Row: Sport Icon + Label + MO/BM/F Yellow Circles */}
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedMatchId(match.id)}
                                className="flex items-center gap-2 text-left group min-w-0"
                              >
                                <span className="w-7 h-7 rounded-lg bg-[#241f0b] border border-[#f5cc2e]/30 text-[#f5cc2e] flex items-center justify-center shrink-0">
                                  <Trophy className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-extrabold uppercase tracking-wider text-white group-hover:text-[#f5cc2e] transition-colors truncate">
                                  {SPORT_LABELS[match.sport]}
                                </span>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {match.hasMO && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center shadow-sm"
                                    title="Open Match Odds Arena"
                                  >
                                    MO
                                  </button>
                                )}
                                {match.hasBM && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center shadow-sm"
                                    title="Open Bookmaker Market"
                                  >
                                    BM
                                  </button>
                                )}
                                {match.hasFancy && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMatchId(match.id)}
                                    className="w-7 h-7 rounded-full bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold flex items-center justify-center shadow-sm"
                                    title="Open Fancy / Session Market"
                                  >
                                    F
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Middle Row: Gold League, White Title, Red LIVE Badge, Start Time */}
                            <button
                              type="button"
                              onClick={() => setSelectedMatchId(match.id)}
                              className="w-full text-left group space-y-1 block"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#f5cc2e] truncate">
                                  {match.league}
                                </span>
                                {isVirt && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-amber-200/80 shrink-0">
                                    Virtual
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm sm:text-[15px] font-extrabold text-white leading-snug group-hover:text-[#f5cc2e] transition-colors truncate">
                                  {match.title}
                                </span>
                                {match.isLive && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold tracking-wider uppercase shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                    LIVE
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#e5dec2] tabular-nums truncate">
                                {match.scoreText || match.startTime}
                              </div>
                            </button>

                            {/* Bottom Row: 3-Slot Compact Pill Odds (6 Back/Lay boxes with Lock fallback) */}
                            {match.betLocked ? (
                              <div className="grid grid-cols-3 gap-2">
                                {[0, 1, 2].map((slotIdx) => (
                                  <div
                                    key={slotIdx}
                                    className="grid grid-cols-2 rounded-full overflow-hidden h-[38px] border border-black/20"
                                  >
                                    <div className="bg-[#6d6a58]/55 flex items-center justify-center text-white/60">
                                      <Lock className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="bg-[#7b6362]/55 flex items-center justify-center text-white/60 border-l border-black/15">
                                      <Lock className="w-3.5 h-3.5" />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-2">
                                {slotRunners.map((runner, slotIdx) => {
                                  const canBack = Boolean(runner && runner.backPrice > 1);
                                  const canLay = Boolean(runner && runner.layPrice > 1);
                                  return (
                                    <div
                                      key={runner ? `${match.id}-${runner.name}-${slotIdx}` : `${match.id}-slot-${slotIdx}`}
                                      className="grid grid-cols-2 rounded-full overflow-hidden h-[38px] border border-black/25 bg-[#2d2812]"
                                    >
                                      {canBack && runner ? (
                                        <button
                                          type="button"
                                          onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                          title={`Back ${runner.name}`}
                                          className="bg-[#9ad4fc] hover:bg-[#72bbef] text-[#111827] flex flex-col items-center justify-center px-1 transition-colors"
                                        >
                                          <span className="text-[11px] font-extrabold font-mono tabular-nums leading-none">
                                            {runner.backPrice}
                                          </span>
                                          {runner.backSize && (
                                            <span className="text-[8.5px] font-semibold text-slate-800 tabular-nums leading-none mt-0.5 truncate max-w-full">
                                              {runner.backSize}
                                            </span>
                                          )}
                                        </button>
                                      ) : (
                                        <div
                                          className="bg-[#6d6a58]/55 flex items-center justify-center text-white/60"
                                          title="Suspended"
                                        >
                                          <Lock className="w-3.5 h-3.5" />
                                        </div>
                                      )}
                                      {canLay && runner ? (
                                        <button
                                          type="button"
                                          onClick={() => handleSelectOdds(match, runner, 'LAY', 'MO')}
                                          title={`Lay ${runner.name}`}
                                          className="bg-[#f8b3c7] hover:bg-[#f494b0] text-[#111827] flex flex-col items-center justify-center px-1 border-l border-black/15 transition-colors"
                                        >
                                          <span className="text-[11px] font-extrabold font-mono tabular-nums leading-none">
                                            {runner.layPrice}
                                          </span>
                                          {runner.laySize && (
                                            <span className="text-[8.5px] font-semibold text-slate-800 tabular-nums leading-none mt-0.5 truncate max-w-full">
                                              {runner.laySize}
                                            </span>
                                          )}
                                        </button>
                                      ) : (
                                        <div
                                          className="bg-[#7b6362]/55 flex items-center justify-center text-white/60 border-l border-black/15"
                                          title="Suspended"
                                        >
                                          <Lock className="w-3.5 h-3.5" />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {!isCarousel && (
                              <div className="flex items-center justify-end gap-3 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => setExpandedMatchId(isExpanded ? null : match.id)}
                                  className="text-[11px] font-bold text-[#e5dec2] hover:text-[#f5cc2e]"
                                >
                                  {isExpanded ? 'Hide Quick Odds' : 'Quick Odds'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedMatchId(match.id)}
                                  className="text-[11px] font-bold text-[#f5cc2e] hover:underline"
                                >
                                  All Markets →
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
                                        {runner.backPrice > 1 ? (
                                          <button
                                            type="button"
                                            onClick={() => handleSelectOdds(match, runner, 'BACK', 'MO')}
                                            className="px-2.5 py-1 rounded bg-[#9ad4fc] text-[#111827] font-bold"
                                          >
                                            {runner.backPrice}
                                          </button>
                                        ) : (
                                          <span className="px-2.5 py-1 rounded bg-[#6d6a58]/55 text-white/60 inline-flex items-center">
                                            <Lock className="w-3 h-3" />
                                          </span>
                                        )}
                                        {runner.layPrice > 1 ? (
                                          <button
                                            type="button"
                                            onClick={() => handleSelectOdds(match, runner, 'LAY', 'MO')}
                                            className="px-2.5 py-1 rounded bg-[#f8b3c7] text-[#111827] font-bold"
                                          >
                                            {runner.layPrice}
                                          </button>
                                        ) : (
                                          <span className="px-2.5 py-1 rounded bg-[#7b6362]/55 text-white/60 inline-flex items-center">
                                            <Lock className="w-3 h-3" />
                                          </span>
                                        )}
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

                    const showDiamondInline =
                      betnexSelectedProvider === 'ALL' &&
                      betnexSelectedCategory === 'ALL' &&
                      filteredDiamondTables.length > 0;
                    const showBetnexInline = betnexConfigured && filteredBetnexGames.length > 0;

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
                            filteredBetnexGames.slice(0, betnexVisibleCount).map((game) => (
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

                        {showBetnexInline && filteredBetnexGames.length > betnexVisibleCount && (
                          <div className="flex justify-center pt-1">
                            <button
                              type="button"
                              onClick={() => setBetnexVisibleCount((c) => c + 36)}
                              className="px-5 py-2 rounded-lg bg-[#241f0c] hover:bg-[#332c11] border border-[#f5cc2e]/45 text-[#f5cc2e] text-xs font-bold"
                            >
                              Show More ({filteredBetnexGames.length - betnexVisibleCount})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </section>
              ) : activeBottomTab === 'home' && selectedSport === 'all' && !selectedMatch ? (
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
                  {betnexConfigured && filteredMatches.length > 0 && (featuredHomeLoading || betnexGamesLoading) && popularHomeGames.length === 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                            Popular Live Games
                          </h2>
                          <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {Array.from({ length: 8 }).map((_, idx) => (
                          <div
                            key={`home-skel-${idx}`}
                            className="rounded-xl bg-[#1e1a0d] border border-white/10 aspect-[4/3] animate-pulse"
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {betnexConfigured && filteredMatches.length > 0 && popularHomeGames.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                            Popular Live Games
                          </h2>
                          <div className="h-1 w-16 bg-[#f5cc2e] rounded-full mt-1" />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setBetnexSelectedProvider('ALL');
                            setBetnexSelectedCategory('ALL');
                            setBetnexSearch('');
                            setActiveBottomTab('casino');
                          }}
                          className="text-xs font-bold text-[#f5cc2e] hover:underline"
                        >
                          View All {featuredTotalGames > 0 ? `(${featuredTotalGames})` : ''} →
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {['Teen Patti', 'Dragon Tiger', 'Andar Bahar', 'Aviator', 'Lucky 7', 'Roulette', 'Baccarat', 'Blackjack', 'Mines'].map((label) => (
                          <button
                            key={`quick-${label}`}
                            type="button"
                            onClick={() => {
                              setBetnexSelectedProvider('ALL');
                              setBetnexSelectedCategory('ALL');
                              setBetnexSearch(label);
                              setBetnexVisibleCount(36);
                              setActiveBottomTab('casino');
                            }}
                            className="px-3 py-1 rounded-full bg-[#241f0c] hover:bg-[#f5cc2e] text-[#f5cc2e] hover:text-[#14120a] border border-[#f5cc2e]/40 text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {popularHomeGames.map((game) => (
                          <button
                            key={`home-pop-${game.provider}-${game.id}`}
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
                                {game.providerName || game.provider}
                              </span>
                              <span className="absolute bottom-1.5 right-1.5 px-2.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold opacity-95 group-hover:opacity-100">
                                PLAY NOW
                              </span>
                            </div>
                            <div className="p-2 space-y-0.5">
                              <div className="text-xs font-bold text-white truncate">{game.name}</div>
                              <div className="text-[10px] text-[#c7bfa2] uppercase truncate">
                                {game.category || game.type}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {betnexConfigured && groupedBetnexCategories.length > 0 && (
                    <div className="space-y-4">
                      {groupedBetnexCategories.slice(0, 3).map((group) => (
                        <section key={`home-${group.key}`} className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div>
                              <h2 className="font-display italic font-extrabold text-lg sm:text-xl tracking-wide text-white uppercase">
                                {group.label}
                              </h2>
                              <div className="h-1 w-14 bg-[#f5cc2e] rounded-full mt-1" />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setBetnexSelectedCategory(group.key);
                                setActiveBottomTab('casino');
                              }}
                              className="text-xs font-bold text-[#f5cc2e] hover:underline"
                            >
                              View All →
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {group.games.slice(0, 4).map((game) => (
                              <button
                                key={`home-${group.key}-${game.provider}-${game.id}`}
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
                                    {game.providerName || game.provider}
                                  </span>
                                  <span className="absolute bottom-1.5 right-1.5 px-2.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-extrabold opacity-95 group-hover:opacity-100">
                                    PLAY NOW
                                  </span>
                                </div>
                                <div className="p-2 space-y-0.5">
                                  <div className="text-xs font-bold text-white truncate">{game.name}</div>
                                  <div className="text-[10px] text-[#c7bfa2] uppercase truncate">
                                    {game.category || game.type}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}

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
              ) : null}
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
        </aside>
      </div>
      </>
      )}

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
                  href={effectiveSupportWhatsappHref}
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
                    href={effectiveSupportWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white hover:text-[#22c55e] transition-colors"
                  >
                    <span className="w-6 h-6 rounded-full bg-white text-[#140a24] flex items-center justify-center">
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
                    placeholder={liveBonusConfig.bonusCode || 'WIN500'}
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
                          {f} ({statementCounts[f]})
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 tabular-nums">
                      {statementFilter === 'DEPOSIT' && (
                        <span className="text-emerald-300 font-bold">
                          Total Deposit: +{statementTotals.deposit.toLocaleString()}
                        </span>
                      )}
                      {statementFilter === 'WITHDRAW' && (
                        <span className="text-rose-300 font-bold">
                          Total Withdraw: -{statementTotals.withdraw.toLocaleString()}
                        </span>
                      )}
                      {statementFilter === 'BET' && (
                        <span className={`font-bold ${statementTotals.betNet >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          Game P/L: {statementTotals.betNet >= 0 ? `+${statementTotals.betNet.toLocaleString()}` : statementTotals.betNet.toLocaleString()}
                        </span>
                      )}
                      <span className="text-[#c7bfa2]">
                        Balance: <strong className="text-white">{clientAccount ? clientAccount.chips.toLocaleString() : '0'}</strong>
                      </span>
                    </div>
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
                        {filteredStatementEntries.map((entry) => {
                          const cat = classifyStatementEntry(entry);
                          const netAmount = (entry.credit || 0) - (entry.debit || 0);
                          const badgeCls =
                            cat === 'DEPOSIT'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              : cat === 'WITHDRAW'
                              ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                              : cat === 'BET'
                              ? 'bg-amber-500/20 text-[#f5cc2e] border-amber-500/30'
                              : 'bg-sky-500/20 text-sky-300 border-sky-500/30';
                          const amountCls =
                            netAmount > 0
                              ? 'text-emerald-400'
                              : netAmount < 0
                              ? 'text-rose-400'
                              : 'text-[#d6cfb4]';
                          return (
                            <tr key={entry.id} className="hover:bg-white/5">
                              <td className="px-3 py-2 text-[#b9b092] whitespace-nowrap">
                                {new Date(entry.createdAt).toLocaleString()}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}>
                                  {entry.type}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-white">{entry.remark}</td>
                              <td className={`px-3 py-2 text-right font-mono font-bold ${amountCls}`}>
                                {netAmount > 0 ? `+${netAmount.toLocaleString()}` : netAmount.toLocaleString()}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-white">
                                {entry.balanceAfter.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                        {filteredStatementEntries.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-[#b9b092]">
                              {statementFilter === 'DEPOSIT'
                                ? 'No deposit (points added) entries recorded yet.'
                                : statementFilter === 'WITHDRAW'
                                ? 'No withdraw entries recorded yet.'
                                : statementFilter === 'BET'
                                ? 'No game or bet report entries recorded yet.'
                                : 'No statement entries recorded yet.'}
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
