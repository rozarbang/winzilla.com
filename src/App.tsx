/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { ClientExchange } from './components/ClientExchange';
import { useCloudBackup } from './hooks/useCloudBackup';
import type {
  AccountPublic,
  BetRecord,
  ClientExchangeBootstrap,
  DepositWithdrawRequest,
  LedgerEntry,
  PaymentAccountDetails,
} from './types';

export type PortalRoute = 'admin' | 'sdm' | 'master' | 'dashboard' | 'client';

const INITIAL_BOOTSTRAP: ClientExchangeBootstrap = {
  siteName: 'WINZILLA BOOK',
  newsTicker: 'WELCOME TO WINZILLA BOOK · INSTANT DEPOSIT & WITHDRAW · FREE LIVE CASINO & SPORTS EXCHANGE',
  supportPhone: '',
  supportWhatsapp: 'https://wa.me/919999999999',
  contactWhatsappUrl: '',
  followWhatsappUrl: '',
  needHelpWhatsappUrl: '',
  instagramUrl: '',
  telegramUrl: '',
  withdrawPasswordResetUrl: '',
  apkDownloadUrl: '',
  sports: [],
  matches: [],
  casinoGames: [],
};

const FIXED_SITE_MODE = import.meta.env.VITE_SITE_MODE as 'client' | 'master' | undefined;

function isDedicatedClientHost(): boolean {
  if (FIXED_SITE_MODE === 'client') return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.startsWith('client.') || host.startsWith('play.');
}

function detectPortalFromLocation(): PortalRoute {
  if (FIXED_SITE_MODE === 'client') return 'client';
  if (typeof window === 'undefined') return FIXED_SITE_MODE === 'master' ? 'master' : 'admin';

  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const queryPortal = params.get('portal')?.toLowerCase();

  if (FIXED_SITE_MODE !== 'master') {
    if (
      host.startsWith('client.') ||
      host.startsWith('play.') ||
      path === '/c' ||
      path.startsWith('/c/') ||
      path === '/play' ||
      path.startsWith('/play/') ||
      path === '/join' ||
      path.startsWith('/client') ||
      path.startsWith('/signup') ||
      window.location.hash === '#client' ||
      queryPortal === 'client'
    ) {
      return 'client';
    }
  }

  if (
    host.startsWith('dashboard.') ||
    host.startsWith('dasbord.') ||
    path.startsWith('/dashboard') ||
    path.startsWith('/dasbord') ||
    path.startsWith('/dash') ||
    queryPortal === 'dashboard'
  ) {
    return 'dashboard';
  }

  if (
    host.startsWith('master.') ||
    path === '/m' ||
    path.startsWith('/m/') ||
    path.startsWith('/master') ||
    queryPortal === 'master'
  ) {
    return 'master';
  }

  if (host.startsWith('sdm.') || path.startsWith('/sdm') || queryPortal === 'sdm') {
    return 'sdm';
  }

  if (host.startsWith('admin.') || path.startsWith('/admin') || queryPortal === 'admin') {
    return 'admin';
  }

  return FIXED_SITE_MODE === 'master' ? 'admin' : 'client';
}

function detectInitialSignupFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    path.startsWith('/client/signup') ||
    path.startsWith('/c/signup') ||
    path.startsWith('/play/signup') ||
    path === '/join' ||
    path.startsWith('/signup') ||
    params.get('signup') === '1'
  );
}

const SESSION_KEY_CLIENT = 'winzilla_session_client';
const LEGACY_SESSION_KEY_ADMIN = 'winzilla_session_admin';

function getSessionKeyForPortal(route: PortalRoute): string {
  return route === 'client' ? SESSION_KEY_CLIENT : `winzilla_tab_session_${route}`;
}

function getSessionStoreForPortal(route: PortalRoute): Storage | null {
  if (typeof window === 'undefined') return null;
  return route === 'client' ? window.localStorage : window.sessionStorage;
}

function readStoredSession(route: PortalRoute): { token: string; account: AccountPublic } | null {
  const store = getSessionStoreForPortal(route);
  if (!store) return null;
  try {
    const raw = store.getItem(getSessionKeyForPortal(route));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: unknown; account?: unknown };
    if (
      typeof parsed?.token === 'string' &&
      parsed.token.length > 0 &&
      parsed?.account &&
      typeof parsed.account === 'object'
    ) {
      return { token: parsed.token, account: parsed.account as AccountPublic };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(route: PortalRoute, token: string, account: AccountPublic): void {
  const store = getSessionStoreForPortal(route);
  if (!store) return;
  try {
    store.setItem(getSessionKeyForPortal(route), JSON.stringify({ token, account }));
    if (route !== 'client') {
      window.localStorage.removeItem(LEGACY_SESSION_KEY_ADMIN);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredSession(route: PortalRoute): void {
  const store = getSessionStoreForPortal(route);
  if (!store) return;
  try {
    store.removeItem(getSessionKeyForPortal(route));
    if (route !== 'client') {
      window.localStorage.removeItem(LEGACY_SESSION_KEY_ADMIN);
    }
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [portalRoute, setPortalRoute] = useState<PortalRoute>(detectPortalFromLocation);
  const [initialSignupOpen] = useState<boolean>(detectInitialSignupFlag);
  const initialSession = readStoredSession(detectPortalFromLocation());

  const [bootstrap, setBootstrap] = useState<ClientExchangeBootstrap>(INITIAL_BOOTSTRAP);
  const [authToken, setAuthToken] = useState<string | null>(initialSession?.token ?? null);
  const [currentAccount, setCurrentAccount] = useState<AccountPublic | null>(initialSession?.account ?? null);
  const [clientBets, setClientBets] = useState<BetRecord[]>([]);
  const [clientLedger, setClientLedger] = useState<LedgerEntry[]>([]);
  const [clientDwRequests, setClientDwRequests] = useState<DepositWithdrawRequest[]>([]);
  const [branchPaymentDetails, setBranchPaymentDetails] = useState<PaymentAccountDetails | null>(null);
  const [branchPaymentAccounts, setBranchPaymentAccounts] = useState<PaymentAccountDetails[]>([]);
  const [branchSupportContact, setBranchSupportContact] = useState<{ phone: string; whatsappUrl: string } | null>(null);

  const bootstrapSigRef = useRef<string>('');
  const clientMeSigRef = useRef<string>('');

  const fetchBootstrap = useCallback(async (forceRefresh = false) => {
    try {
      const url = forceRefresh ? '/api/client/bootstrap?refresh=1' : '/api/client/bootstrap';
      const res = await fetch(url);
      if (res.ok) {
        const rawText = await res.text();
        if (!forceRefresh && rawText === bootstrapSigRef.current) return;
        bootstrapSigRef.current = rawText;
        const data = JSON.parse(rawText) as ClientExchangeBootstrap;
        setBootstrap(data);
      }
    } catch {
      // Ignore transient network errors on initial load
    }
  }, []);

  const cloudSync = useCloudBackup(fetchBootstrap);

  const fetchClientMe = useCallback(async (tok: string, routeForClear: PortalRoute = portalRoute) => {
    try {
      const res = await fetch('/api/client/me', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (res.status === 401) {
        clientMeSigRef.current = '';
        clearStoredSession(routeForClear);
        setAuthToken(null);
        setCurrentAccount(null);
        setClientBets([]);
        setClientLedger([]);
        setClientDwRequests([]);
        setBranchPaymentDetails(null);
        setBranchPaymentAccounts([]);
        setBranchSupportContact(null);
        return;
      }
      if (res.ok) {
        const rawText = await res.text();
        if (rawText === clientMeSigRef.current) return;
        clientMeSigRef.current = rawText;
        const data = JSON.parse(rawText);
        setCurrentAccount(data.account);
        writeStoredSession(routeForClear, tok, data.account);
        setClientBets(data.bets || []);
        setClientLedger(data.ledger || []);
        setClientDwRequests(data.dwRequests || []);
        setBranchPaymentDetails(data.branchPaymentDetails || null);
        setBranchPaymentAccounts(
          Array.isArray(data.branchPaymentAccounts)
            ? data.branchPaymentAccounts
            : data.branchPaymentDetails
            ? [data.branchPaymentDetails]
            : []
        );
        if (data.supportContact) {
          setBranchSupportContact(data.supportContact);
        }
        if (data.siteSupport && typeof data.siteSupport === 'object') {
          setBootstrap((prev) => ({
            ...prev,
            supportPhone: data.siteSupport.supportPhone ?? prev.supportPhone,
            supportWhatsapp: data.siteSupport.supportWhatsapp ?? prev.supportWhatsapp,
            contactWhatsappUrl: data.siteSupport.contactWhatsappUrl ?? prev.contactWhatsappUrl,
            followWhatsappUrl: data.siteSupport.followWhatsappUrl ?? prev.followWhatsappUrl,
            needHelpWhatsappUrl: data.siteSupport.needHelpWhatsappUrl ?? prev.needHelpWhatsappUrl,
            instagramUrl: data.siteSupport.instagramUrl ?? prev.instagramUrl,
            telegramUrl: data.siteSupport.telegramUrl ?? prev.telegramUrl,
            withdrawPasswordResetUrl:
              data.siteSupport.withdrawPasswordResetUrl ?? prev.withdrawPasswordResetUrl,
            apkDownloadUrl: data.siteSupport.apkDownloadUrl ?? prev.apkDownloadUrl,
          }));
        }
      }
    } catch {
      // Ignore transient network errors so refresh never logs users out
    }
  }, [portalRoute]);

  useEffect(() => {
    fetchBootstrap();
    if (typeof window === 'undefined') return;
    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('winzilla-bootstrap');
        bc.onmessage = (ev) => {
          if (ev.data === 'refresh') {
            void fetchBootstrap();
          }
        };
      }
    } catch {
      bc = null;
    }
    const handleFocusRefresh = () => {
      if (document.visibilityState === 'visible') {
        void fetchBootstrap();
      }
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      if (bc) bc.close();
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [fetchBootstrap]);

  useEffect(() => {
    if (portalRoute !== 'client') return;
    const bootstrapTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchBootstrap();
    }, 5000);
    const meTimer = authToken
      ? setInterval(() => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          fetchClientMe(authToken);
        }, 6000)
      : null;
    return () => {
      clearInterval(bootstrapTimer);
      if (meTimer) clearInterval(meTimer);
    };
  }, [portalRoute, authToken, fetchBootstrap, fetchClientMe]);

  // Hydrate client/admin session immediately on mount or refresh
  useEffect(() => {
    const stored = readStoredSession(portalRoute);
    if (stored) {
      setAuthToken((prev) => prev || stored.token);
      setCurrentAccount((prev) => prev || stored.account);
      void fetchClientMe(stored.token, portalRoute);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalRoute]);

  const handleAuthSuccess = (token: string, account: AccountPublic) => {
    clientMeSigRef.current = '';
    writeStoredSession(portalRoute, token, account);
    setAuthToken(token);
    setCurrentAccount(account);
    void fetchClientMe(token, portalRoute);
  };

  const handleLogout = () => {
    clientMeSigRef.current = '';
    clearStoredSession(portalRoute);
    setAuthToken(null);
    setCurrentAccount(null);
    setClientBets([]);
    setClientLedger([]);
    setClientDwRequests([]);
    setBranchPaymentDetails(null);
    setBranchPaymentAccounts([]);
    setBranchSupportContact(null);
  };

  const switchPortal = useCallback((target: PortalRoute) => {
    if (isDedicatedClientHost() && target !== 'client') return;
    if (FIXED_SITE_MODE === 'master' && target === 'client') return;
    const stored = readStoredSession(target);
    setPortalRoute(target);
    setAuthToken(stored?.token ?? null);
    setCurrentAccount(stored?.account ?? null);
    if (typeof window !== 'undefined') {
      const nextPath =
        target === 'client' ? (FIXED_SITE_MODE === 'master' ? '/client' : '/') : `/${target}`;
      window.history.pushState(null, '', nextPath);
    }
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      setPortalRoute(detectPortalFromLocation());
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (FIXED_SITE_MODE || isDedicatedClientHost()) return;
      if (
        (e.altKey && e.shiftKey && e.key.toLowerCase() === 'a') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'x')
      ) {
        e.preventDefault();
        switchPortal(portalRoute === 'client' ? 'admin' : 'client');
      }
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [portalRoute, switchPortal]);

  if (portalRoute !== 'client') {
    return (
      <AdminPortal
        token={authToken}
        account={currentAccount}
        portalRoute={portalRoute}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        onBackToClient={() => switchPortal('client')}
        onSwitchPortalRoute={switchPortal}
        onBootstrapRefresh={fetchBootstrap}
        cloudSync={cloudSync}
        isDedicatedMasterBuild={FIXED_SITE_MODE === 'master'}
      />
    );
  }

  return (
    <ClientExchange
      bootstrap={bootstrap}
      clientAccount={currentAccount}
      clientBets={clientBets}
      clientLedger={clientLedger}
      clientDwRequests={clientDwRequests}
      branchPaymentDetails={branchPaymentDetails}
      branchPaymentAccounts={branchPaymentAccounts}
      supportContact={branchSupportContact}
      authToken={authToken}
      initialAuthModal={initialSignupOpen && !currentAccount ? 'signup' : null}
      onClientAuthSuccess={handleAuthSuccess}
      onClientAccountPatched={(acc) => {
        setCurrentAccount(acc);
        if (authToken) writeStoredSession(portalRoute, authToken, acc);
      }}
      onRefreshClientData={async () => {
        if (authToken) await fetchClientMe(authToken);
      }}
      onRefreshBootstrap={fetchBootstrap}
      onClientLogout={handleLogout}
    />
  );
}
