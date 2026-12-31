import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalAutoDetectLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const CLOUD_OWNER_EMAIL = 'rozarbang@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('the client is offline')) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return;
          }
          continue;
        }
        console.error('Please check your Firebase configuration.');
      }
      return;
    }
  }
}
void testConnection();

export function isVerifiedOwnerUser(user: User | null | undefined): user is User {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === CLOUD_OWNER_EMAIL
  );
}

export async function signInCloudBackup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  if (!isVerifiedOwnerUser(result.user)) {
    await signOut(auth);
    throw new Error(`Please sign in with verified owner Google account (${CLOUD_OWNER_EMAIL}).`);
  }
  return result.user;
}

export async function signOutCloudBackup(): Promise<void> {
  resetSyncCache();
  await signOut(auth);
}

export interface CloudSnapshotPayload {
  siteName: string;
  newsTicker: string;
  sdmClaimed: boolean;
  openBucketCursor: number;
  defaultSessionExpiryMinutes?: number;
  sdmRecoveryHash?: string;
  supportPhone?: string;
  supportWhatsapp?: string;
  contactWhatsappUrl?: string;
  followWhatsappUrl?: string;
  needHelpWhatsappUrl?: string;
  instagramUrl?: string;
  telegramUrl?: string;
  withdrawPasswordResetUrl?: string;
  apkDownloadUrl?: string;
  accounts: Record<string, any>[];
  gameApis: Record<string, any>[];
  casinoGames: Record<string, any>[];
  matches: Record<string, any>[];
  bets: Record<string, any>[];
  ledger: Record<string, any>[];
  settlements: Record<string, any>[];
  dwRequests: Record<string, any>[];
  history: Record<string, any>[];
  dailyBranchHistory: Record<string, any>[];
}

function toSafeId(raw: unknown, fallbackPrefix = 'doc'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clipStr(raw: unknown, maxLen: number, fallback = ''): string {
  const str = typeof raw === 'string' ? raw : raw == null ? fallback : String(raw);
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function numVal(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

function stableHash(obj: unknown): string {
  return JSON.stringify(obj);
}

// Track known remote Firestore documents and their hashes per session so idle syncs cost 0 writes
interface SyncSessionCache {
  uid: string;
  hydrated: boolean;
  workspaceExists: boolean;
  metaHash: string;
  metaKeys: Set<string>;
  subDocs: Map<string, Map<string, { hash: string; keys: Set<string> }>>;
}

const SUBCOLLECTIONS = [
  'accounts',
  'paymentAccounts',
  'dwRequests',
  'bets',
  'ledger',
  'settlements',
  'matches',
  'gameApis',
  'casinoGames',
  'history',
  'dailyBranchHistory',
] as const;

type SubcollectionName = (typeof SUBCOLLECTIONS)[number];

let syncCache: SyncSessionCache | null = null;

export function resetSyncCache() {
  syncCache = null;
}

function getOrInitCache(uid: string): SyncSessionCache {
  if (!syncCache || syncCache.uid !== uid) {
    const subDocs = new Map<string, Map<string, { hash: string; keys: Set<string> }>>();
    for (const col of SUBCOLLECTIONS) {
      subDocs.set(col, new Map());
    }
    syncCache = {
      uid,
      hydrated: false,
      workspaceExists: false,
      metaHash: '',
      metaKeys: new Set(),
      subDocs,
    };
  }
  return syncCache;
}

function buildWorkspaceMetaDoc(user: User, snapshot: CloudSnapshotPayload) {
  return stripUndefined({
    ownerUid: toSafeId(user.uid),
    ownerEmail: clipStr(user.email || CLOUD_OWNER_EMAIL, 254),
    siteName: clipStr(snapshot.siteName || 'WINZILLA BOOK', 120),
    newsTicker: clipStr(snapshot.newsTicker || '', 1000),
    sdmClaimed: Boolean(snapshot.sdmClaimed),
    openBucketCursor: numVal(snapshot.openBucketCursor, 0),
    defaultSessionExpiryMinutes:
      snapshot.defaultSessionExpiryMinutes !== undefined
        ? numVal(snapshot.defaultSessionExpiryMinutes, 720)
        : undefined,
    sdmRecoveryHash: snapshot.sdmRecoveryHash ? clipStr(snapshot.sdmRecoveryHash, 512) : undefined,
    supportPhone: snapshot.supportPhone ? clipStr(snapshot.supportPhone, 32) : undefined,
    supportWhatsapp: snapshot.supportWhatsapp ? clipStr(snapshot.supportWhatsapp, 500) : undefined,
    contactWhatsappUrl: snapshot.contactWhatsappUrl
      ? clipStr(snapshot.contactWhatsappUrl, 500)
      : undefined,
    followWhatsappUrl: snapshot.followWhatsappUrl
      ? clipStr(snapshot.followWhatsappUrl, 500)
      : undefined,
    needHelpWhatsappUrl: snapshot.needHelpWhatsappUrl
      ? clipStr(snapshot.needHelpWhatsappUrl, 500)
      : undefined,
    instagramUrl: snapshot.instagramUrl ? clipStr(snapshot.instagramUrl, 500) : undefined,
    telegramUrl: snapshot.telegramUrl ? clipStr(snapshot.telegramUrl, 500) : undefined,
    withdrawPasswordResetUrl: snapshot.withdrawPasswordResetUrl
      ? clipStr(snapshot.withdrawPasswordResetUrl, 500)
      : undefined,
    apkDownloadUrl: snapshot.apkDownloadUrl ? clipStr(snapshot.apkDownloadUrl, 500) : undefined,
    accountCount: Array.isArray(snapshot.accounts) ? snapshot.accounts.length : 0,
    dwCount: Array.isArray(snapshot.dwRequests) ? snapshot.dwRequests.length : 0,
  });
}

function buildSubcollectionItems(
  ownerUid: string,
  snapshot: CloudSnapshotPayload
): Record<SubcollectionName, Array<{ docId: string; data: Record<string, unknown> }>> {
  const safeOwnerUid = toSafeId(ownerUid);

  const accounts: Array<{ docId: string; data: Record<string, unknown> }> = [];
  const paymentAccounts: Array<{ docId: string; data: Record<string, unknown> }> = [];

  for (const acc of snapshot.accounts || []) {
    const docId = toSafeId(acc.id, 'acc');
    const sports = Array.isArray(acc.enabledSports)
      ? acc.enabledSports.slice(0, 20).map((s: unknown) => clipStr(s, 32))
      : [];

    accounts.push({
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        username: clipStr(acc.username, 64),
        displayName: clipStr(acc.displayName || acc.username, 120),
        role: acc.role,
        parentId: acc.parentId === null ? null : acc.parentId ? toSafeId(acc.parentId) : null,
        branchName: clipStr(acc.branchName || '', 160),
        branchCode: clipStr(acc.branchCode || '', 64),
        bucketStatus: acc.bucketStatus === 'OPEN' ? 'OPEN' : 'CLOSED',
        signupType: acc.signupType === 'SIGNUP' || acc.signupType === 'MANUAL' ? acc.signupType : undefined,
        isMultiLogin: typeof acc.isMultiLogin === 'boolean' ? acc.isMultiLogin : undefined,
        multiLoginParentId:
          acc.multiLoginParentId === null
            ? null
            : acc.multiLoginParentId
            ? toSafeId(acc.multiLoginParentId)
            : undefined,
        ownerMasterId:
          acc.ownerMasterId === null
            ? null
            : acc.ownerMasterId
            ? toSafeId(acc.ownerMasterId)
            : undefined,
        twoFactorEnabled: typeof acc.twoFactorEnabled === 'boolean' ? acc.twoFactorEnabled : undefined,
        sessionExpiryMinutes:
          typeof acc.sessionExpiryMinutes === 'number' ? numVal(acc.sessionExpiryMinutes) : undefined,
        sessionVersion: typeof acc.sessionVersion === 'number' ? numVal(acc.sessionVersion, 1) : undefined,
        chips: numVal(acc.chips, 0),
        creditLimit: numVal(acc.creditLimit, 0),
        exposure: numVal(acc.exposure, 0),
        uplinkPL: numVal(acc.uplinkPL, 0),
        myPL: numVal(acc.myPL, 0),
        settlementBalance: numVal(acc.settlementBalance, 0),
        bonusRedeemed: typeof acc.bonusRedeemed === 'number' ? numVal(acc.bonusRedeemed) : undefined,
        bonusLocked: typeof acc.bonusLocked === 'number' ? numVal(acc.bonusLocked) : undefined,
        bonusWagerRequired:
          typeof acc.bonusWagerRequired === 'number' ? numVal(acc.bonusWagerRequired) : undefined,
        bonusWagerProgress:
          typeof acc.bonusWagerProgress === 'number' ? numVal(acc.bonusWagerProgress) : undefined,
        activeBonusCode: acc.activeBonusCode ? clipStr(acc.activeBonusCode, 32) : undefined,
        claimedBonusCodes: Array.isArray(acc.claimedBonusCodes)
          ? acc.claimedBonusCodes.slice(0, 50).map((c: unknown) => clipStr(c, 32))
          : undefined,
        affComm: typeof acc.affComm === 'number' ? numVal(acc.affComm) : undefined,
        commissionPct: numVal(acc.commissionPct, 0),
        partnershipPct: numVal(acc.partnershipPct, 0),
        betLocked: Boolean(acc.betLocked),
        userLocked: Boolean(acc.userLocked),
        enabledSports: sports,
        vipLevel: acc.vipLevel ? clipStr(acc.vipLevel, 64) : undefined,
        notes: acc.notes ? clipStr(acc.notes, 1000) : undefined,
        phone: acc.phone ? clipStr(acc.phone, 32) : undefined,
        otpChannel: acc.otpChannel === 'WHATSAPP' || acc.otpChannel === 'SMS' ? acc.otpChannel : undefined,
        mustChangePassword: typeof acc.mustChangePassword === 'boolean' ? acc.mustChangePassword : undefined,
        mustChangeWithdrawPassword:
          typeof acc.mustChangeWithdrawPassword === 'boolean' ? acc.mustChangeWithdrawPassword : undefined,
        buttonValues: Array.isArray(acc.buttonValues)
          ? acc.buttonValues.slice(0, 10).map((n: unknown) => numVal(n, 100))
          : undefined,
        savedWithdrawAccounts: Array.isArray(acc.savedWithdrawAccounts)
          ? acc.savedWithdrawAccounts.slice(0, 15).map((b: any, bIdx: number) => ({
              id: toSafeId(b?.id || `${docId}-wb-${bIdx}`, 'wb'),
              accountNumber: clipStr(b?.accountNumber || '', 40),
              ifscCode: clipStr(b?.ifscCode || '', 20),
              accountHolder: clipStr(b?.accountHolder || '', 120),
              bankName: clipStr(b?.bankName || '', 120),
              createdAt: clipStr(b?.createdAt || new Date().toISOString(), 64),
            }))
          : undefined,
        supportPhone: acc.supportPhone ? clipStr(acc.supportPhone, 32) : undefined,
        supportWhatsapp: acc.supportWhatsapp ? clipStr(acc.supportWhatsapp, 500) : undefined,
        createdAt: clipStr(acc.createdAt || new Date().toISOString(), 64),
        passwordHash: clipStr(acc.passwordHash || 'migrated', 512),
        twoFactorSecret: acc.twoFactorSecret ? clipStr(acc.twoFactorSecret, 256) : undefined,
        twoFactorPendingSecret: acc.twoFactorPendingSecret
          ? clipStr(acc.twoFactorPendingSecret, 256)
          : undefined,
        twoFactorEnabledAt: acc.twoFactorEnabledAt ? clipStr(acc.twoFactorEnabledAt, 64) : undefined,
      }),
    });

    if (acc.role === 'DASHBOARD' && Array.isArray(acc.paymentAccounts)) {
      for (let idx = 0; idx < acc.paymentAccounts.length; idx++) {
        const pa = acc.paymentAccounts[idx];
        const paId = toSafeId(pa?.id || `${docId}-pa-${idx}`, 'pa');
        const paDocId = toSafeId(`${docId}__${paId}`, 'pa');
        paymentAccounts.push({
          docId: paDocId,
          data: stripUndefined({
            ownerUid: safeOwnerUid,
            accountId: docId,
            id: paId,
            upiId: clipStr(pa?.upiId || '', 160),
            upiName: clipStr(pa?.upiName || '', 160),
            bankName: clipStr(pa?.bankName || '', 160),
            accountHolder: clipStr(pa?.accountHolder || '', 160),
            accountNumber: clipStr(pa?.accountNumber || '', 64),
            ifscCode: clipStr(pa?.ifscCode || '', 32),
            note: clipStr(pa?.note || '', 500),
            scannerImage: pa?.scannerImage ? clipStr(pa.scannerImage, 750000) : undefined,
            minAmount: typeof pa?.minAmount === 'number' ? numVal(pa.minAmount) : undefined,
            maxAmount: typeof pa?.maxAmount === 'number' ? numVal(pa.maxAmount) : undefined,
            isActive: pa?.isActive !== false,
            updatedAt: pa?.updatedAt ? clipStr(pa.updatedAt, 64) : undefined,
          }),
        });
      }
    }
  }

  const dwRequests = (snapshot.dwRequests || []).map((r) => {
    const docId = toSafeId(r.id, 'dw');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        userId: clipStr(r.userId, 128),
        username: clipStr(r.username, 64),
        branchId: clipStr(r.branchId, 128),
        branchName: clipStr(r.branchName, 160),
        type: r.type === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT',
        amount: Math.max(1, numVal(r.amount, 1)),
        method: r.method === 'BANK' || r.method === 'CASH' ? r.method : 'UPI',
        reference: clipStr(r.reference || '', 200),
        accountDetails: r.accountDetails ? clipStr(r.accountDetails, 500) : undefined,
        payoutUtr: r.payoutUtr ? clipStr(r.payoutUtr, 200) : undefined,
        sourceMode:
          r.sourceMode === 'CLIENT' || r.sourceMode === 'MANUAL' || r.sourceMode === 'UTR_FORM'
            ? r.sourceMode
            : undefined,
        addedBy: r.addedBy ? clipStr(r.addedBy, 64) : undefined,
        removedBy: r.removedBy ? clipStr(r.removedBy, 64) : undefined,
        removedAt: r.removedAt ? clipStr(r.removedAt, 64) : undefined,
        slipImage: r.slipImage ? clipStr(r.slipImage, 750000) : undefined,
        paymentAccountId: r.paymentAccountId ? clipStr(r.paymentAccountId, 128) : undefined,
        status: r.status === 'APPROVED' || r.status === 'REJECTED' ? r.status : 'PENDING',
        decisionReason: r.decisionReason ? clipStr(r.decisionReason, 500) : undefined,
        processedBy: r.processedBy ? clipStr(r.processedBy, 64) : undefined,
        createdAt: clipStr(r.createdAt || new Date().toISOString(), 64),
        processedAt: r.processedAt ? clipStr(r.processedAt, 64) : undefined,
      }),
    };
  });

  const bets = (snapshot.bets || []).map((b) => {
    const docId = toSafeId(b.id, 'bet');
    const optFiniteNum = (v: unknown): number | undefined =>
      v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
    const optBoolean = (v: unknown): boolean | undefined =>
      typeof v === 'boolean' ? v : undefined;
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        userId: clipStr(b.userId, 128),
        username: clipStr(b.username, 64),
        branchName: clipStr(b.branchName, 160),
        sport: clipStr(b.sport, 32),
        matchId: clipStr(b.matchId, 128),
        matchTitle: clipStr(b.matchTitle, 200),
        marketType: ['MO', 'BM', 'FANCY', 'CASINO'].includes(b.marketType) ? b.marketType : 'MO',
        runnerName: clipStr(b.runnerName, 200),
        side: b.side === 'LAY' ? 'LAY' : 'BACK',
        odds: numVal(b.odds, 1.9),
        stake: numVal(b.stake, 0),
        potentialProfit: numVal(b.potentialProfit, 0),
        liability: numVal(b.liability, 0),
        status: ['OPEN', 'MATCHED', 'SETTLED_WON', 'SETTLED_LOST', 'VOID'].includes(b.status)
          ? b.status
          : 'MATCHED',
        pnl: numVal(b.pnl, 0),
        placedAt: clipStr(b.placedAt || new Date().toISOString(), 64),
        settledAt: b.settledAt ? clipStr(b.settledAt, 64) : undefined,
        marketId: b.marketId ? clipStr(b.marketId, 128) : undefined,
        selectionId: b.selectionId ? clipStr(b.selectionId, 128) : undefined,
        requestId: b.requestId ? clipStr(b.requestId, 128) : undefined,
        cashoutLocked: optBoolean(b.cashoutLocked),
        cashoutPnl: optFiniteNum(b.cashoutPnl),
        cashoutPayout: optFiniteNum(b.cashoutPayout),
        cashoutHeldExposure: optFiniteNum(b.cashoutHeldExposure),
        cashoutReleasedNow: optFiniteNum(b.cashoutReleasedNow),
        cashoutPendingCredit: optFiniteNum(b.cashoutPendingCredit),
        cashoutAt: b.cashoutAt ? clipStr(b.cashoutAt, 64) : undefined,
        cashoutCredited: optBoolean(b.cashoutCredited),
        cashoutCreditedAt: b.cashoutCreditedAt ? clipStr(b.cashoutCreditedAt, 64) : undefined,
        isCashoutHedge: optBoolean(b.isCashoutHedge),
      }),
    };
  });

  const ledger = (snapshot.ledger || []).map((l) => {
    const docId = toSafeId(l.id, 'led');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        accountId: clipStr(l.accountId, 128),
        username: clipStr(l.username, 64),
        type: clipStr(l.type, 32),
        credit: numVal(l.credit, 0),
        debit: numVal(l.debit, 0),
        balanceAfter: numVal(l.balanceAfter, 0),
        remark: clipStr(l.remark || '', 500),
        counterparty: clipStr(l.counterparty || '', 120),
        createdAt: clipStr(l.createdAt || new Date().toISOString(), 64),
      }),
    };
  });

  const settlements = (snapshot.settlements || []).map((s) => {
    const docId = toSafeId(s.id, 'set');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        accountId: clipStr(s.accountId, 128),
        username: clipStr(s.username, 64),
        role: clipStr(s.role, 20),
        amount: numVal(s.amount, 0),
        direction: clipStr(s.direction, 32),
        reportSign: s.reportSign ? clipStr(s.reportSign, 16) : undefined,
        method: clipStr(s.method, 32),
        remark: clipStr(s.remark || '', 500),
        settledBy: clipStr(s.settledBy || '', 64),
        createdAt: clipStr(s.createdAt || new Date().toISOString(), 64),
      }),
    };
  });

  const matches = (snapshot.matches || []).map((m) => {
    const docId = toSafeId(m.id, 'match');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        sport: clipStr(m.sport, 32),
        league: clipStr(m.league, 120),
        title: clipStr(m.title, 200),
        startTime: clipStr(m.startTime, 80),
        scoreText: m.scoreText ? clipStr(m.scoreText, 200) : undefined,
        isLive: Boolean(m.isLive),
        hasMO: Boolean(m.hasMO),
        hasBM: Boolean(m.hasBM),
        hasFancy: Boolean(m.hasFancy),
        betLocked: Boolean(m.betLocked),
        source: m.source === 'api' ? 'api' : 'managed',
        runners: Array.isArray(m.runners) ? m.runners.slice(0, 25) : [],
        bmRunners: Array.isArray(m.bmRunners) ? m.bmRunners.slice(0, 25) : undefined,
        fancyLines: Array.isArray(m.fancyLines) ? m.fancyLines.slice(0, 50) : undefined,
        moMarketId: m.moMarketId ? clipStr(m.moMarketId, 128) : undefined,
        bmMarketId: m.bmMarketId ? clipStr(m.bmMarketId, 128) : undefined,
      }),
    };
  });

  const gameApis = (snapshot.gameApis || []).map((g) => {
    const docId = toSafeId(g.sport, 'api');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        sport: clipStr(g.sport, 32),
        label: clipStr(g.label, 64),
        enabled: Boolean(g.enabled),
        endpointUrl: clipStr(g.endpointUrl || '', 500),
        authType: ['none', 'bearer', 'header', 'query'].includes(g.authType) ? g.authType : 'bearer',
        authHeaderName: clipStr(g.authHeaderName || 'Authorization', 80),
        apiKey: clipStr(g.apiKey || '', 512),
        pollIntervalSec: numVal(g.pollIntervalSec, 5),
        dataPath: clipStr(g.dataPath || 'data', 120),
        lastSyncAt: g.lastSyncAt ? clipStr(g.lastSyncAt, 64) : null,
        lastStatus: ['unconfigured', 'connected', 'error'].includes(g.lastStatus)
          ? g.lastStatus
          : 'unconfigured',
        lastMessage: clipStr(g.lastMessage || '', 500),
      }),
    };
  });

  const casinoGames = (snapshot.casinoGames || []).map((c) => {
    const docId = toSafeId(c.id, 'cas');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        slug: clipStr(c.slug, 64),
        title: clipStr(c.title, 160),
        subtitle: clipStr(c.subtitle || '', 240),
        enabled: Boolean(c.enabled),
        freePlayEnabled: Boolean(c.freePlayEnabled),
        minBet: numVal(c.minBet, 100),
        maxBet: numVal(c.maxBet, 100000),
        source: c.source ? clipStr(c.source, 24) : undefined,
        launchUrl: c.launchUrl ? clipStr(c.launchUrl, 500) : undefined,
        options: Array.isArray(c.options) ? c.options.slice(0, 25) : [],
      }),
    };
  });

  const history = (snapshot.history || []).slice(0, 500).map((h) => {
    const docId = toSafeId(h.id, 'hist');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        id: docId,
        accountId: clipStr(h.accountId, 128),
        username: clipStr(h.username, 64),
        action: clipStr(h.action, 64),
        detail: clipStr(h.detail || '', 500),
        ip: clipStr(h.ip || '127.0.0.1', 64),
        createdAt: clipStr(h.createdAt || new Date().toISOString(), 64),
      }),
    };
  });

  const dailyBranchHistory = (snapshot.dailyBranchHistory || []).map((d) => {
    const docId = toSafeId(`${d.branchId}_${d.date}`, 'daily');
    return {
      docId,
      data: stripUndefined({
        ownerUid: safeOwnerUid,
        date: clipStr(d.date, 32),
        branchId: clipStr(d.branchId, 128),
        pnl: numVal(d.pnl, 0),
      }),
    };
  });

  return {
    accounts,
    paymentAccounts,
    dwRequests,
    bets,
    ledger,
    settlements,
    matches,
    gameApis,
    casinoGames,
    history,
    dailyBranchHistory,
  };
}

function stripFirestoreTimestamps(raw: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'fbCreatedAt' || k === 'fbUpdatedAt' || k === 'ownerUid') continue;
    out[k] = v;
  }
  return out;
}

export async function loadWorkspaceFromFirestore(
  user: User
): Promise<CloudSnapshotPayload | null> {
  if (!isVerifiedOwnerUser(user)) return null;
  const workspaceId = toSafeId(user.uid);
  const cache = getOrInitCache(workspaceId);
  const wsPath = `workspaces/${workspaceId}`;

  let metaSnap;
  try {
    metaSnap = await getDoc(doc(db, 'workspaces', workspaceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }

  if (!metaSnap.exists()) {
    cache.hydrated = true;
    cache.workspaceExists = false;
    return null;
  }

  const rawMeta = metaSnap.data() as Record<string, any>;
  const cleanMeta = stripFirestoreTimestamps(rawMeta);
  cache.workspaceExists = true;
  cache.metaKeys = new Set(Object.keys(rawMeta));
  cache.metaHash = stableHash({
    ownerUid: rawMeta.ownerUid,
    ...cleanMeta,
  });

  const loadedCols: Record<string, Record<string, any>[]> = {};

  await Promise.all(
    SUBCOLLECTIONS.map(async (colName) => {
      const colPath = `workspaces/${workspaceId}/${colName}`;
      try {
        const q = query(
          collection(db, 'workspaces', workspaceId, colName),
          where('ownerUid', '==', workspaceId)
        );
        const snap = await getDocs(q);
        const colCache = cache.subDocs.get(colName)!;
        colCache.clear();

        const items: Record<string, any>[] = [];
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const clean = stripFirestoreTimestamps(raw);
          colCache.set(docSnap.id, {
            hash: stableHash({ ownerUid: raw.ownerUid, ...clean }),
            keys: new Set(Object.keys(raw)),
          });
          items.push(clean);
        });
        loadedCols[colName] = items;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    })
  );

  cache.hydrated = true;

  // Reattach paymentAccounts by accountId onto DASHBOARD accounts
  const paByAccountId = new Map<string, any[]>();
  for (const pa of loadedCols.paymentAccounts || []) {
    const accId = String(pa.accountId || '');
    if (!accId) continue;
    const { accountId: _omit, ...paClean } = pa;
    const list = paByAccountId.get(accId) || [];
    list.push(paClean);
    paByAccountId.set(accId, list);
  }

  const accounts = (loadedCols.accounts || []).map((acc) => {
    if (acc.role === 'DASHBOARD') {
      return {
        ...acc,
        paymentAccounts: paByAccountId.get(String(acc.id)) || [],
      };
    }
    return acc;
  });

  return {
    siteName: String(cleanMeta.siteName || 'WINZILLA BOOK'),
    newsTicker: String(cleanMeta.newsTicker || ''),
    sdmClaimed: cleanMeta.sdmClaimed !== false,
    openBucketCursor: Number(cleanMeta.openBucketCursor || 0),
    defaultSessionExpiryMinutes:
      typeof cleanMeta.defaultSessionExpiryMinutes === 'number'
        ? cleanMeta.defaultSessionExpiryMinutes
        : 720,
    ...(cleanMeta.sdmRecoveryHash ? { sdmRecoveryHash: String(cleanMeta.sdmRecoveryHash) } : {}),
    ...(cleanMeta.supportPhone ? { supportPhone: String(cleanMeta.supportPhone) } : {}),
    ...(cleanMeta.supportWhatsapp ? { supportWhatsapp: String(cleanMeta.supportWhatsapp) } : {}),
    ...(cleanMeta.contactWhatsappUrl
      ? { contactWhatsappUrl: String(cleanMeta.contactWhatsappUrl) }
      : {}),
    ...(cleanMeta.followWhatsappUrl ? { followWhatsappUrl: String(cleanMeta.followWhatsappUrl) } : {}),
    ...(cleanMeta.needHelpWhatsappUrl
      ? { needHelpWhatsappUrl: String(cleanMeta.needHelpWhatsappUrl) }
      : {}),
    ...(cleanMeta.instagramUrl ? { instagramUrl: String(cleanMeta.instagramUrl) } : {}),
    ...(cleanMeta.telegramUrl ? { telegramUrl: String(cleanMeta.telegramUrl) } : {}),
    ...(cleanMeta.withdrawPasswordResetUrl
      ? { withdrawPasswordResetUrl: String(cleanMeta.withdrawPasswordResetUrl) }
      : {}),
    ...(cleanMeta.apkDownloadUrl ? { apkDownloadUrl: String(cleanMeta.apkDownloadUrl) } : {}),
    accounts,
    gameApis: loadedCols.gameApis || [],
    casinoGames: loadedCols.casinoGames || [],
    matches: loadedCols.matches || [],
    bets: loadedCols.bets || [],
    ledger: loadedCols.ledger || [],
    settlements: loadedCols.settlements || [],
    dwRequests: loadedCols.dwRequests || [],
    history: loadedCols.history || [],
    dailyBranchHistory: loadedCols.dailyBranchHistory || [],
  };
}

interface PendingBatchOp {
  type: 'set' | 'update' | 'delete';
  ref: DocumentReference;
  data?: Record<string, any>;
  path: string;
}

async function commitOperationsInChunks(ops: PendingBatchOp[]): Promise<void> {
  const CHUNK = 350;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const slice = ops.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const op of slice) {
      if (op.type === 'set' && op.data) {
        batch.set(op.ref, op.data);
      } else if (op.type === 'update' && op.data) {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      const sampleOp = slice[0];
      const opType =
        sampleOp?.type === 'delete'
          ? OperationType.DELETE
          : sampleOp?.type === 'update'
          ? OperationType.UPDATE
          : OperationType.CREATE;
      handleFirestoreError(error, opType, sampleOp?.path || 'workspaces');
    }
  }
}

export async function syncWorkspaceToFirestore(
  user: User,
  snapshot: CloudSnapshotPayload
): Promise<{ written: number; deleted: number }> {
  if (!isVerifiedOwnerUser(user)) {
    throw new Error(`Cloud sync requires verified ${CLOUD_OWNER_EMAIL} account.`);
  }
  const workspaceId = toSafeId(user.uid);
  const cache = getOrInitCache(workspaceId);

  if (!cache.hydrated) {
    await loadWorkspaceFromFirestore(user);
  }

  // 1. Ensure parent workspace document is written BEFORE any subcollection writes (Master Gate)
  const metaData = buildWorkspaceMetaDoc(user, snapshot);
  const metaHash = stableHash(metaData);
  const wsRef = doc(db, 'workspaces', workspaceId);
  const wsPath = `workspaces/${workspaceId}`;

  let metaWritten = 0;
  if (!cache.workspaceExists) {
    await commitOperationsInChunks([
      {
        type: 'set',
        ref: wsRef,
        path: wsPath,
        data: {
          ...metaData,
          fbCreatedAt: serverTimestamp(),
          fbUpdatedAt: serverTimestamp(),
        },
      },
    ]);
    cache.workspaceExists = true;
    cache.metaHash = metaHash;
    cache.metaKeys = new Set([...Object.keys(metaData), 'fbCreatedAt', 'fbUpdatedAt']);
    metaWritten = 1;
  } else if (cache.metaHash !== metaHash) {
    const patch: Record<string, any> = { fbUpdatedAt: serverTimestamp() };
    for (const [k, v] of Object.entries(metaData)) {
      if (k === 'ownerUid') continue;
      patch[k] = v;
    }
    for (const oldKey of cache.metaKeys) {
      if (
        oldKey !== 'ownerUid' &&
        oldKey !== 'fbCreatedAt' &&
        oldKey !== 'fbUpdatedAt' &&
        !(oldKey in metaData)
      ) {
        patch[oldKey] = deleteField();
      }
    }
    await commitOperationsInChunks([
      {
        type: 'update',
        ref: wsRef,
        path: wsPath,
        data: patch,
      },
    ]);
    cache.metaHash = metaHash;
    cache.metaKeys = new Set([...Object.keys(metaData), 'fbCreatedAt', 'fbUpdatedAt']);
    metaWritten = 1;
  }

  // 2. Diff subcollections so unchanged documents trigger 0 Firestore writes
  const subItemsByCol = buildSubcollectionItems(workspaceId, snapshot);
  const ops: PendingBatchOp[] = [];
  const nextCacheUpdates: Array<{
    col: SubcollectionName;
    docId: string;
    hash: string;
    keys: Set<string>;
    deleted?: boolean;
  }> = [];

  let written = metaWritten;
  let deleted = 0;

  for (const colName of SUBCOLLECTIONS) {
    const colCache = cache.subDocs.get(colName)!;
    const incomingList = subItemsByCol[colName];
    const incomingIds = new Set<string>();

    for (const { docId, data } of incomingList) {
      incomingIds.add(docId);
      const nextHash = stableHash(data);
      const existingEntry = colCache.get(docId);
      const docRef = doc(db, 'workspaces', workspaceId, colName, docId);
      const docPath = `workspaces/${workspaceId}/${colName}/${docId}`;

      if (!existingEntry) {
        ops.push({
          type: 'set',
          ref: docRef,
          path: docPath,
          data: {
            ...data,
            fbCreatedAt: serverTimestamp(),
            fbUpdatedAt: serverTimestamp(),
          },
        });
        nextCacheUpdates.push({
          col: colName,
          docId,
          hash: nextHash,
          keys: new Set([...Object.keys(data), 'fbCreatedAt', 'fbUpdatedAt']),
        });
        written += 1;
      } else if (existingEntry.hash !== nextHash) {
        const immutableKeys = new Set(['ownerUid', 'fbCreatedAt', 'fbUpdatedAt']);
        if (colName !== 'gameApis' && colName !== 'dailyBranchHistory') {
          immutableKeys.add('id');
        }
        if (colName === 'gameApis') {
          immutableKeys.add('sport');
        }
        const patch: Record<string, any> = { fbUpdatedAt: serverTimestamp() };
        for (const [k, v] of Object.entries(data)) {
          if (!immutableKeys.has(k)) patch[k] = v;
        }
        for (const oldKey of existingEntry.keys) {
          if (!immutableKeys.has(oldKey) && !(oldKey in data)) {
            patch[oldKey] = deleteField();
          }
        }
        ops.push({
          type: 'update',
          ref: docRef,
          path: docPath,
          data: patch,
        });
        nextCacheUpdates.push({
          col: colName,
          docId,
          hash: nextHash,
          keys: new Set([...Object.keys(data), 'fbCreatedAt', 'fbUpdatedAt']),
        });
        written += 1;
      }
    }

    // Delete docs removed locally so they don't resurrect after Publish
    for (const oldDocId of colCache.keys()) {
      if (!incomingIds.has(oldDocId)) {
        ops.push({
          type: 'delete',
          ref: doc(db, 'workspaces', workspaceId, colName, oldDocId),
          path: `workspaces/${workspaceId}/${colName}/${oldDocId}`,
        });
        nextCacheUpdates.push({
          col: colName,
          docId: oldDocId,
          hash: '',
          keys: new Set(),
          deleted: true,
        });
        deleted += 1;
      }
    }
  }

  if (ops.length > 0) {
    await commitOperationsInChunks(ops);
    for (const u of nextCacheUpdates) {
      const colCache = cache.subDocs.get(u.col)!;
      if (u.deleted) {
        colCache.delete(u.docId);
      } else {
        colCache.set(u.docId, { hash: u.hash, keys: u.keys });
      }
    }
  }

  return { written, deleted };
}
