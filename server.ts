import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  getApp as getFbAdminApp,
  getApps as getFbAdminApps,
  initializeApp as initFbAdminApp,
} from 'firebase-admin/app';
import { getAuth as getFbAdminAuth } from 'firebase-admin/auth';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import type {
  AccountPublic,
  AutoSettlementSummary,
  BetnexCatalogGame,
  BetnexIntegrationStatus,
  BetnexProviderItem,
  BetRecord,
  BonusConfig,
  BranchTrendSeriesMeta,
  BucketStatus,
  CasinoGameItem,
  ClientWithdrawBankAccount,
  SdmMultiPermission,
  DailyBranchPLEntry,
  DepositWithdrawRequest,
  DiamondCallbackLogItem,
  DomainConfig,
  ExtraExchangeMarket,
  FancyLine,
  GameApiConfigPublic,
  LedgerEntry,
  MatchMarket,
  NexxIntegrationStatus,
  NexxProviderSummary,
  OddsRunner,
  PaymentAccountDetails,
  PLTrends30d,
  RefillBonusRecord,
  SettlementRecord,
  ShortLinkItem,
  SportKey,
  UserHistoryEntry,
  UserRole,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const LEGACY_DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_DB_PATH = path.join(LEGACY_DATA_DIR, 'winzill-db.json');

function resolvePersistentDataDir(): string {
  const envDir = process.env.WINZILLA_DATA_DIR?.trim();
  if (envDir) {
    fs.mkdirSync(envDir, { recursive: true });
    return envDir;
  }
  if (process.env.NODE_ENV === 'production') {
    const sysDir = '/var/lib/winzilla-book';
    try {
      fs.mkdirSync(sysDir, { recursive: true });
      fs.accessSync(sysDir, fs.constants.W_OK);
      return sysDir;
    } catch {
      // Fallback to workspace/app data directory if /var/lib is read-only
    }
  }
  fs.mkdirSync(LEGACY_DATA_DIR, { recursive: true });
  return LEGACY_DATA_DIR;
}

const DATA_DIR = resolvePersistentDataDir();
const DB_PATH = path.join(DATA_DIR, 'winzill-db.json');
const DB_BACKUP_PATH = path.join(DATA_DIR, 'winzill-db.backup.json');
const SECRET_PATH = path.join(DATA_DIR, '.session-secret');

function resolvePersistentSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(SECRET_PATH)) {
      const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolvePersistentSessionSecret();

interface StoredAccount extends AccountPublic {
  passwordHash: string;
  withdrawPasswordHash?: string;
  twoFactorSecret?: string;
  twoFactorPendingSecret?: string;
  twoFactorEnabledAt?: string;
}

const ALL_SDM_MULTI_PERMISSIONS: SdmMultiPermission[] = [
  'dashboard',
  'branch_dw_monitor',
  'user_management',
  'dw_queue',
  'upline_downline',
  'reports',
  'risk_management',
  'deposit_withdraw',
  'password_reset',
  'settlement',
  'chip_summary',
  'settlement_report',
  'settlement_page',
  'auth_remove',
  'client_withdraw_pw_reset',
  'dashboard_pw_reset',
];

function sanitizeSdmPermissions(raw: unknown): SdmMultiPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(ALL_SDM_MULTI_PERMISSIONS);
  const out: SdmMultiPermission[] = [];
  for (const item of raw) {
    const key = String(item || '').trim();
    if (allowed.has(key) && !out.includes(key as SdmMultiPermission)) {
      out.push(key as SdmMultiPermission);
    }
  }
  return out;
}

function hasSdmPermission(caller: StoredAccount, perm: SdmMultiPermission): boolean {
  if (caller.role !== 'SDM') return false;
  if (!caller.isMultiLogin) return true;
  if (!Array.isArray(caller.sdmPermissions)) return true; // legacy multi-login fallback
  return caller.sdmPermissions.includes(perm);
}

interface StoredGameApiConfig {
  sport: SportKey;
  label: string;
  enabled: boolean;
  endpointUrl: string;
  authType: 'none' | 'bearer' | 'header' | 'query';
  authHeaderName: string;
  apiKey: string;
  pollIntervalSec: number;
  dataPath: string;
  lastSyncAt: string | null;
  lastStatus: 'unconfigured' | 'connected' | 'error';
  lastMessage: string;
}

interface ApilxTransactionRecord {
  transactionID: string;
  platformTransactionID: string;
  type: 'WITHDRAW' | 'DEPOSIT' | 'BETWIN';
  userId: string;
  username: string;
  gameID: number;
  roundID: string;
  refTransactionID?: string;
  amount: number;
  betAmount?: number;
  winAmount?: number;
  netChipsDelta: number;
  netPLDelta: number;
  rolledBack: boolean;
  rolledBackAt?: string;
  freeSpinID?: string;
  isBonusWin?: number;
  createdAt: string;
}

interface WinzillDatabase {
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
  bonusConfig?: BonusConfig;
  domainConfig?: DomainConfig;
  bonusRedeemedEnabled?: boolean;
  affCommEnabled?: boolean;
  bonusAndAffCommResetApplied?: boolean;
  lastAutoSettlementDate?: string;
  lastAutoSettlementSummary?: AutoSettlementSummary;
  accounts: StoredAccount[];
  gameApis: StoredGameApiConfig[];
  casinoGames: CasinoGameItem[];
  matches: MatchMarket[];
  bets: BetRecord[];
  ledger: LedgerEntry[];
  settlements: SettlementRecord[];
  dwRequests: DepositWithdrawRequest[];
  history: UserHistoryEntry[];
  dailyBranchHistory: DailyBranchPLEntry[];
  refillBonusRecords?: RefillBonusRecord[];
  apilxTransactions?: ApilxTransactionRecord[];
  betnexRounds?: BetnexRoundRecord[];
  betnexCallbackLogs?: BetnexCallbackLogEntry[];
  nexxRounds?: NexxRoundRecord[];
  nexxCallbackLogs?: NexxCallbackLogEntry[];
  nexxProcessedSerials?: string[];
  diamondCallbackLogs?: DiamondCallbackLogItem[];
  settledMarkets?: Record<string, { winner: string; settledAt: string; settledBy: string }>;
  usedUsernames?: string[];
  usedPhones?: string[];
}

interface BetnexRoundRecord {
  username: string;
  accountId: string;
  game_uid: string;
  game_round: string;
  game_name?: string;
  provider?: string;
  currency_code?: string;
  betAmount: number;
  winAmount: number;
  processed_serials: string[];
  createdAt: string;
  updatedAt: string;
}

interface BetnexCallbackLogEntry {
  receivedAt: string;
  status: number;
  msg: string;
  member_account?: string;
  game_uid?: string;
  game_round?: string;
  serial_number?: string;
  bet_amount?: number;
  win_amount?: number;
}

interface NexxRoundRecord {
  serial_number: string;
  member_account: string;
  accountId: string;
  game_id?: number;
  game_uid: string;
  game_round: string;
  game_name?: string;
  provider?: string;
  bet_amount: number;
  win_amount: number;
  credit_amount: number;
  net_delta: number;
  timestamp: number;
  createdAt: string;
}

interface NexxCallbackLogEntry {
  receivedAt: string;
  outcome: 'processed' | 'duplicate' | 'ignored' | 'error';
  msg: string;
  member_account?: string;
  game_uid?: string;
  game_round?: string;
  serial_number?: string;
  bet_amount?: number;
  win_amount?: number;
  credit_amount?: number;
}

const DEFAULT_SDM_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'Winzilla@2026';

function validateStrongPassword(pw: string): string | null {
  if (pw.length < 8 || pw.length > 128) {
    return 'Strong password must be 8-128 characters.';
  }
  if (!/[A-Z]/.test(pw)) {
    return 'Strong password must include at least 1 uppercase letter (A-Z).';
  }
  if (!/[a-z]/.test(pw)) {
    return 'Strong password must include at least 1 lowercase letter (a-z).';
  }
  if (!/[0-9]/.test(pw)) {
    return 'Strong password must include at least 1 number (0-9).';
  }
  if (!/[^A-Za-z0-9]/.test(pw)) {
    return 'Strong password must include at least 1 special character (@#$!%&*).';
  }
  return null;
}

function sanitizePhoneValue(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  const cleaned = str.replace(/[^\d+]/g, '');
  return cleaned.slice(0, 24);
}

function sanitizeSafeLink(raw: unknown, allowRelativePath = false): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 480) {
    return { ok: false, error: 'URL is too long (max 480 characters).' };
  }
  if (allowRelativePath && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Only http:// or https:// links are allowed.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Embedded credentials in links are not allowed.' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid URL format. Include https://...' };
  }
}

function sanitizeWhatsappOrPhoneLink(raw: unknown, fallbackPhone?: string): { ok: true; value: string } | { ok: false; error: string } {
  let trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    const digits = sanitizePhoneValue(fallbackPhone).replace(/\D/g, '');
    return {
      ok: true,
      value: digits.length >= 8 ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` : '',
    };
  }
  if (/^[+\d\s()-]{8,24}$/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      return { ok: false, error: 'Enter a valid WhatsApp link (https://...) or 8-15 digit phone number.' };
    }
    return { ok: true, value: `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` };
  }
  if (
    /^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|walink\.me|wa\.link|t\.me|telegram\.me|telegram\.dog|instagram\.com|www\.instagram\.com|bit\.ly|www\.)\//i.test(
      trimmed
    )
  ) {
    trimmed = `https://${trimmed}`;
  }
  return sanitizeSafeLink(trimmed, false);
}

function sanitizeSocialLink(
  raw: unknown,
  platform: 'instagram' | 'telegram'
): { ok: true; value: string } | { ok: false; error: string } {
  let trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: true, value: '' };
  if (/^@?[a-zA-Z0-9_]{2,64}$/.test(trimmed) || (platform === 'instagram' && /^@?[a-zA-Z0-9._]{2,64}$/.test(trimmed) && !/\.(com|me|in|org|net|link)$/i.test(trimmed))) {
    const handle = trimmed.replace(/^@+/, '');
    return {
      ok: true,
      value: platform === 'instagram' ? `https://instagram.com/${handle}` : `https://t.me/${handle}`,
    };
  }
  if (
    /^(www\.)?(instagram\.com|instagr\.am|t\.me|telegram\.me|telegram\.dog|walink\.me|wa\.link|bit\.ly)\//i.test(
      trimmed
    )
  ) {
    trimmed = `https://${trimmed}`;
  }
  return sanitizeSafeLink(trimmed, false);
}

const RESERVED_SHORT_SLUGS = new Set([
  'api',
  'assets',
  'src',
  'client',
  'master',
  'sdm',
  'dashboard',
  'dasbord',
  'admin',
  'signup',
  'c',
  'm',
  'play',
  'join',
  'go',
]);

function normalizeDomainUrl(
  raw: unknown,
  allowPath = false
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 320) {
    return { ok: false, error: 'Domain URL is too long (max 320 characters).' };
  }
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('//')
      ? ''
      : `https://${trimmed}`;
  if (!withScheme) {
    return { ok: false, error: 'Enter a valid http:// or https:// domain URL.' };
  }
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Only http:// or https:// URLs are allowed.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Embedded credentials in URLs are not allowed.' };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!hostname || (!hostname.includes('.') && hostname !== 'localhost')) {
      return { ok: false, error: 'Enter a valid domain name (example: play.yourdomain.com).' };
    }
    if (!allowPath) {
      return { ok: true, value: parsed.origin };
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (cleanPath.startsWith('//')) {
      return { ok: false, error: 'Invalid URL path.' };
    }
    return { ok: true, value: `${parsed.origin}${cleanPath}` };
  } catch {
    return { ok: false, error: 'Invalid domain URL format.' };
  }
}

function normalizeShortSlug(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/^go\//, '');
  if (!/^[a-z0-9_-]{1,32}$/.test(cleaned)) {
    return {
      ok: false,
      error: 'Short slug must be 1-32 lowercase letters, numbers, hyphens, or underscores.',
    };
  }
  if (RESERVED_SHORT_SLUGS.has(cleaned)) {
    return { ok: false, error: `"${cleaned}" is a reserved route name. Choose another slug.` };
  }
  return { ok: true, value: cleaned };
}

function sanitizeShortLinkTarget(
  targetType: unknown,
  rawTarget: unknown
): { ok: true; targetType: 'INTERNAL' | 'URL'; target: string } | { ok: false; error: string } {
  const mode: 'INTERNAL' | 'URL' = targetType === 'URL' ? 'URL' : 'INTERNAL';
  const trimmed = String(rawTarget ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Short link target destination is required.' };
  }
  if (mode === 'INTERNAL') {
    if (!/^\/(?!\/)[a-zA-Z0-9/_?=&%-]{0,180}$/.test(trimmed)) {
      return {
        ok: false,
        error: 'Internal route must start with / (example: /c, /c/signup, or /m).',
      };
    }
    return { ok: true, targetType: 'INTERNAL', target: trimmed };
  }
  const safe = sanitizeSafeLink(trimmed, false);
  if (!safe.ok) return { ok: false, error: safe.error };
  if (!safe.value) return { ok: false, error: 'Enter a valid https:// destination URL.' };
  return { ok: true, targetType: 'URL', target: safe.value };
}

function createDefaultDomainConfig(): DomainConfig {
  const now = new Date().toISOString();
  return {
    primaryClientUrl: '',
    primaryMasterUrl: '',
    backupDomains: [],
    activeDomainNote: '',
    shortLinks: [
      {
        id: 'sl-play',
        slug: 'play',
        label: 'Client Exchange',
        targetType: 'INTERNAL',
        target: '/c',
        enabled: true,
        clicks: 0,
        createdAt: now,
      },
      {
        id: 'sl-join',
        slug: 'join',
        label: 'Player Signup',
        targetType: 'INTERNAL',
        target: '/c/signup',
        enabled: true,
        clicks: 0,
        createdAt: now,
      },
      {
        id: 'sl-master',
        slug: 'boss',
        label: 'Master / Admin Portal',
        targetType: 'INTERNAL',
        target: '/m',
        enabled: true,
        clicks: 0,
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
}

function sanitizeDomainConfigInput(
  raw: unknown,
  fallback: DomainConfig
): { ok: true; value: DomainConfig } | { ok: false; error: string } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const clientRes =
    body.primaryClientUrl !== undefined
      ? normalizeDomainUrl(body.primaryClientUrl, false)
      : ({ ok: true, value: fallback.primaryClientUrl } as const);
  if (!clientRes.ok) return { ok: false, error: `Primary Client URL: ${clientRes.error}` };

  const masterRes =
    body.primaryMasterUrl !== undefined
      ? normalizeDomainUrl(body.primaryMasterUrl, true)
      : ({ ok: true, value: fallback.primaryMasterUrl } as const);
  if (!masterRes.ok) return { ok: false, error: `Primary Master URL: ${masterRes.error}` };

  const rawBackups = Array.isArray(body.backupDomains) ? body.backupDomains : fallback.backupDomains;
  const backupDomains: string[] = [];
  const seenBackups = new Set<string>();
  for (const item of rawBackups.slice(0, 25)) {
    const str = String(item ?? '').trim();
    if (!str) continue;
    const parsed = normalizeDomainUrl(str, false);
    if (!parsed.ok) {
      return { ok: false, error: `Backup Domain "${str}": ${parsed.error}` };
    }
    if (parsed.value && !seenBackups.has(parsed.value)) {
      seenBackups.add(parsed.value);
      backupDomains.push(parsed.value);
    }
  }

  const activeDomainNote = String(
    body.activeDomainNote !== undefined ? body.activeDomainNote : fallback.activeDomainNote || ''
  )
    .trim()
    .slice(0, 160);

  const existingById = new Map(fallback.shortLinks.map((s) => [s.id, s]));
  const existingBySlug = new Map(fallback.shortLinks.map((s) => [s.slug, s]));
  const rawLinks = Array.isArray(body.shortLinks) ? body.shortLinks : fallback.shortLinks;
  const shortLinks: ShortLinkItem[] = [];
  const seenSlugs = new Set<string>();

  for (let idx = 0; idx < Math.min(rawLinks.length, 50); idx++) {
    const rawItem = (rawLinks[idx] && typeof rawLinks[idx] === 'object' ? rawLinks[idx] : {}) as Record<
      string,
      unknown
    >;
    const slugRes = normalizeShortSlug(rawItem.slug);
    if (!slugRes.ok) return { ok: false, error: slugRes.error };
    if (seenSlugs.has(slugRes.value)) {
      return { ok: false, error: `Duplicate short link slug "/go/${slugRes.value}".` };
    }
    const targetRes = sanitizeShortLinkTarget(rawItem.targetType, rawItem.target);
    if (!targetRes.ok) {
      return { ok: false, error: `Short link /go/${slugRes.value}: ${targetRes.error}` };
    }
    const id = String(rawItem.id || `sl-${Date.now()}-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const prevItem = existingById.get(id) || existingBySlug.get(slugRes.value);
    const label = String(rawItem.label ?? slugRes.value).trim().slice(0, 64) || slugRes.value;
    shortLinks.push({
      id: id || `sl-${Date.now()}-${idx}`,
      slug: slugRes.value,
      label,
      targetType: targetRes.targetType,
      target: targetRes.target,
      enabled: rawItem.enabled !== false,
      clicks:
        typeof rawItem.clicks === 'number' && Number.isFinite(rawItem.clicks)
          ? Math.max(prevItem?.clicks ?? 0, Math.floor(rawItem.clicks))
          : prevItem?.clicks ?? 0,
      createdAt:
        typeof rawItem.createdAt === 'string' && rawItem.createdAt
          ? rawItem.createdAt
          : prevItem?.createdAt || new Date().toISOString(),
    });
    seenSlugs.add(slugRes.value);
  }

  return {
    ok: true,
    value: {
      primaryClientUrl: clientRes.value,
      primaryMasterUrl: masterRes.value,
      backupDomains,
      activeDomainNote,
      shortLinks,
      updatedAt: new Date().toISOString(),
    },
  };
}

function requirePasswordChangeComplete(acc: StoredAccount, res: Response): boolean {
  if (acc.mustChangePassword) {
    res.status(403).json({
      error: 'Please change your temporary password before continuing.',
      mustChangePassword: true,
    });
    return false;
  }
  return true;
}

function sanitizeClientWithdrawBankInput(raw: unknown):
  | {
      ok: true;
      data: {
        accountNumber: string;
        ifscCode: string;
        accountHolder: string;
        bankName: string;
      };
    }
  | { ok: false; error: string } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const accountNumber = String(body.accountNumber || '').replace(/\s+/g, '').trim().slice(0, 40);
  const ifscCode = String(body.ifscCode || '').replace(/\s+/g, '').toUpperCase().trim().slice(0, 20);
  const accountHolder = String(body.accountHolder || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const bankName = String(body.bankName || '').replace(/\s+/g, ' ').trim().slice(0, 120);

  if (accountNumber.length < 4 || !/^[a-zA-Z0-9\-]+$/.test(accountNumber)) {
    return { ok: false, error: 'Enter a valid Bank Account Number (minimum 4 characters).' };
  }
  if (ifscCode.length < 4 || !/^[A-Z0-9]+$/.test(ifscCode)) {
    return { ok: false, error: 'Enter a valid IFSC Code.' };
  }
  if (accountHolder.length < 2) {
    return { ok: false, error: 'Enter Account Holder Name.' };
  }
  if (bankName.length < 2) {
    return { ok: false, error: 'Enter Bank Name.' };
  }
  return {
    ok: true,
    data: { accountNumber, ifscCode, accountHolder, bankName },
  };
}

function upsertClientWithdrawBankAccount(
  acc: StoredAccount,
  bank: { accountNumber: string; ifscCode: string; accountHolder: string; bankName: string }
): ClientWithdrawBankAccount {
  const current = Array.isArray(acc.savedWithdrawAccounts) ? [...acc.savedWithdrawAccounts] : [];
  const normAcc = bank.accountNumber.toLowerCase();
  const normIfsc = bank.ifscCode.toUpperCase();
  const existingIdx = current.findIndex(
    (item) => item.accountNumber.toLowerCase() === normAcc && item.ifscCode.toUpperCase() === normIfsc
  );
  const now = new Date().toISOString();
  if (existingIdx >= 0) {
    const updated: ClientWithdrawBankAccount = {
      ...current[existingIdx],
      accountHolder: bank.accountHolder,
      bankName: bank.bankName,
    };
    current.splice(existingIdx, 1);
    current.unshift(updated);
    acc.savedWithdrawAccounts = current.slice(0, 15);
    return updated;
  }
  const created: ClientWithdrawBankAccount = {
    id: `wb-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    accountNumber: bank.accountNumber,
    ifscCode: bank.ifscCode,
    accountHolder: bank.accountHolder,
    bankName: bank.bankName,
    createdAt: now,
  };
  current.unshift(created);
  acc.savedWithdrawAccounts = current.slice(0, 15);
  return created;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface TokenPayload {
  sub: string;
  username: string;
  role: UserRole;
  sv?: number;
  exp: number;
}

interface ChallengeTokenPayload {
  sub: string;
  purpose: '2fa_challenge';
  portal: string;
  sv: number;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload & {
      purpose?: string;
    };
    if (parsed.purpose || !parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function signChallengeToken(payload: ChallengeTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyChallengeToken(token: string): ChallengeTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ChallengeTokenPayload;
    if (parsed.purpose !== '2fa_challenge' || !parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpToken(secret: string, counter: number): string {
  const key = decodeBase32(secret);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secret: string, rawCode: string): boolean {
  const clean = rawCode.replace(/\s|-/g, '').trim();
  if (!/^\d{6}$/.test(clean)) return false;
  const step = Math.floor(Date.now() / 30000);
  const inputBuf = Buffer.from(clean);
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpToken(secret, step + offset);
    const expBuf = Buffer.from(expected);
    if (inputBuf.length === expBuf.length && crypto.timingSafeEqual(inputBuf, expBuf)) {
      return true;
    }
  }
  return false;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::') return true;
    if (norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) return true;
    if (norm.startsWith('::ffff:')) {
      return isPrivateIp(norm.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid API URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// or https:// API endpoints are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URL are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are blocked.');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private or loopback IP addresses are blocked.');
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length) {
    throw new Error('Unable to resolve API hostname.');
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('Resolved IP address belongs to a restricted network.');
    }
  }
  return parsed;
}

const ALL_SPORTS: SportKey[] = [
  'cricket',
  'football',
  'tennis',
  'horserace',
  'greyhound',
  'baseball',
  'basketball',
  'binary',
  'casino',
  'fantasy',
];

const LEGACY_DEMO_CASINO_IDS = new Set([
  'cas-teen-patti',
  'cas-dragon-tiger',
  'cas-lucky-7',
  'cas-andar-bahar',
  'cas-rooster',
]);

const LEGACY_DEMO_MATCH_IDS = new Set([
  'match-nz-ind-test',
  'match-wbbl-bris',
  'match-epl-ars-liv',
  'match-atp-sin-alc',
  'match-ascot-r4',
  'match-bin-nifty',
]);

function createDefaultCasinoGames(): CasinoGameItem[] {
  return [];
}

function createDefaultBonusConfig(): BonusConfig {
  return {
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
    updatedAt: new Date().toISOString(),
  };
}

function createSeedDatabase(): WinzillDatabase {
  const now = new Date().toISOString();
  const sdmId = 'acc-sdm-root';

  return {
    siteName: 'WINZILLA BOOK',
    newsTicker: 'WELCOME TO WINZILLA BOOK · INSTANT DEPOSIT & WITHDRAW · LIVE CASINO & SPORTS EXCHANGE',
    sdmClaimed: true,
    openBucketCursor: 0,
    defaultSessionExpiryMinutes: 720,
    supportPhone: '',
    supportWhatsapp: 'https://wa.me/919999999999',
    contactWhatsappUrl: '',
    followWhatsappUrl: '',
    needHelpWhatsappUrl: '',
    instagramUrl: '',
    telegramUrl: '',
    withdrawPasswordResetUrl: '',
    apkDownloadUrl: '',
    bonusConfig: createDefaultBonusConfig(),
    domainConfig: createDefaultDomainConfig(),
    bonusRedeemedEnabled: false,
    affCommEnabled: false,
    bonusAndAffCommResetApplied: true,
    accounts: [
      {
        id: sdmId,
        username: 'sdmwinzilla',
        displayName: 'Winzilla Admin (SDM)',
        role: 'SDM',
        parentId: null,
        branchName: 'Head Office · Super Duper Master',
        branchCode: 'SDM-HO-01',
        bucketStatus: 'CLOSED',
        chips: 1000000000,
        creditLimit: 1000000000,
        exposure: 0,
        uplinkPL: 0,
        myPL: 0,
        settlementBalance: 0,
        commissionPct: 0,
        partnershipPct: 100,
        betLocked: false,
        userLocked: false,
        sessionVersion: 1,
        enabledSports: [...ALL_SPORTS],
        createdAt: now,
        passwordHash: hashPassword(DEFAULT_SDM_PASSWORD),
      },
    ],
    usedUsernames: ['sdmwinzilla'],
    usedPhones: [],
    gameApis: [
      { sport: 'cricket', label: 'Cricket', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 5, dataPath: 'data', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Cricket API endpoint' },
      { sport: 'football', label: 'Football', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 5, dataPath: 'data', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Football API endpoint' },
      { sport: 'tennis', label: 'Tennis', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 5, dataPath: 'data', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Tennis API endpoint' },
      { sport: 'horserace', label: 'Horserace', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 10, dataPath: 'races', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Horserace API endpoint' },
      { sport: 'greyhound', label: 'Greyhound', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 10, dataPath: 'races', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Greyhound API endpoint' },
      { sport: 'baseball', label: 'Baseball', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 15, dataPath: 'games', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Baseball API endpoint' },
      { sport: 'basketball', label: 'Basketball', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 10, dataPath: 'games', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Basketball API endpoint' },
      { sport: 'binary', label: 'Binary', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 3, dataPath: 'ticks', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Binary Market API endpoint' },
      { sport: 'casino', label: 'Live Casino', enabled: true, endpointUrl: '', authType: 'header', authHeaderName: 'x-api-key', apiKey: '', pollIntervalSec: 10, dataPath: 'tables', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Casino Provider API endpoint' },
      { sport: 'fantasy', label: 'Fantasy Sports', enabled: true, endpointUrl: '', authType: 'bearer', authHeaderName: 'Authorization', apiKey: '', pollIntervalSec: 15, dataPath: 'contests', lastSyncAt: null, lastStatus: 'unconfigured', lastMessage: 'Ready for your Fantasy Sports API endpoint' },
    ],
    casinoGames: createDefaultCasinoGames(),
    matches: [],
    bets: [],
    ledger: [],
    settlements: [],
    dwRequests: [],
    history: [],
    settledMarkets: {},
    diamondCallbackLogs: [],
    dailyBranchHistory: [],
    refillBonusRecords: [],
    apilxTransactions: [],
  };
}

function getLastNDaysIso(days: number): string[] {
  const result: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    result.push(d.toISOString().slice(0, 10));
  }
  return result;
}

function createSeedDailyBranchHistory(accounts: StoredAccount[]): DailyBranchPLEntry[] {
  const dates = getLastNDaysIso(30);
  const branches = accounts.filter((a) => a.role === 'BR');
  const entries: DailyBranchPLEntry[] = [];

  branches.forEach((branch, bIdx) => {
    const baseDaily = Math.max(12000, Math.round(Math.abs(branch.myPL) / 28));
    for (let i = 0; i < dates.length; i++) {
      // Deterministic realistic daily win/loss oscillation per branch
      const wave = Math.sin((i + 1) * 0.72 + bIdx * 1.9) * 0.65 + Math.cos((i + 2) * 0.35 + bIdx) * 0.45;
      const bias = branch.myPL >= 0 ? 0.35 : 0.15;
      const dailyPnl = Math.round(baseDaily * (wave + bias));
      entries.push({
        date: dates[i],
        branchId: branch.id,
        pnl: dailyPnl,
      });
    }
  });
  return entries;
}

const PRIMARY_MO_BM_TITLES = new Set([
  'MATCH_ODDS',
  'MATCH ODDS',
  'MATCH ODDS 0%',
  'MATCH ODDS 0',
  'MATCH RESULT',
  'MATCH_RESULT',
  'E-CRICKET RESULT',
  'E-CRICKET',
  'E CRICKET',
  'ECRICKET',
  'E-CRICKET WINNER',
  'BOOKMAKER',
  'BOOKMAKER 0%',
  'BOOKMAKER 0',
  'BOOKMAKER 1',
  'BOOKMAKER 2',
  'WINNER',
  'MATCH WINNER',
  'FULL TIME RESULT',
  'FULLTIME RESULT',
  'FULL TIME',
  'MAIN MARKET',
  'MAIN',
  '1X2',
  'HEAD TO HEAD',
  'MONEYLINE',
  'TO WIN THE MATCH',
  'TO WIN',
  'RESULT',
  'MATCH',
  'ODDS',
  'MO',
  'BM',
]);

function normalizeLoadedDb(parsed: Partial<WinzillDatabase>): {
  merged: WinzillDatabase;
  migratedSdm: boolean;
} {
  const seed = createSeedDatabase();
  let migratedSdm = false;
  const needsBonusAffCommReset = !parsed.bonusAndAffCommResetApplied;
  const accounts = (parsed.accounts && parsed.accounts.length > 0 ? parsed.accounts : seed.accounts).map((acc) => {
    let nextHash = acc.passwordHash;
    if (acc.role === 'SDM' && !nextHash) {
      nextHash = hashPassword(DEFAULT_SDM_PASSWORD);
      migratedSdm = true;
    }
    return {
      ...acc,
      ...(needsBonusAffCommReset ? { bonusRedeemed: 0, affComm: 0 } : {}),
      passwordHash: nextHash,
      bucketStatus: acc.bucketStatus || 'CLOSED',
      sessionVersion: acc.sessionVersion ?? 1,
      paymentDetails:
        acc.role === 'CLIENT' || acc.role === 'DASHBOARD'
          ? undefined
          : acc.paymentDetails,
      paymentAccounts:
        acc.role === 'DASHBOARD'
          ? Array.isArray(acc.paymentAccounts)
            ? acc.paymentAccounts
            : []
          : undefined,
      savedWithdrawAccounts:
        acc.role === 'CLIENT'
          ? Array.isArray(acc.savedWithdrawAccounts)
            ? acc.savedWithdrawAccounts.slice(0, 15)
            : []
          : undefined,
    };
  });

  // Preserve existing Game API configs & Casino Games untouched; only append newly added defaults from future updates
  const existingApis = Array.isArray(parsed.gameApis) ? parsed.gameApis : seed.gameApis;
  const seenSports = new Set(existingApis.map((g) => g.sport));
  const mergedGameApis = [
    ...existingApis,
    ...seed.gameApis.filter((g) => !seenSports.has(g.sport)),
  ];

  const existingCasino = Array.isArray(parsed.casinoGames) ? parsed.casinoGames : [];
  const mergedCasinoGames = existingCasino.filter((g) => g && !LEGACY_DEMO_CASINO_IDS.has(g.id));
  const purgedDemoCasino = mergedCasinoGames.length !== existingCasino.length;

  const existingMatches = Array.isArray(parsed.matches) ? parsed.matches : [];
  const cleanedMatches = existingMatches.filter((m) => m && !LEGACY_DEMO_MATCH_IDS.has(m.id));
  const purgedDemoMatches = cleanedMatches.length !== existingMatches.length;

  const settlementsList = Array.isArray(parsed.settlements) ? parsed.settlements : seed.settlements;
  let fixedLegacySettlement = false;
  const childIdsByParent = new Map<string, string[]>();
  for (const a of accounts) {
    if (a.parentId) {
      const list = childIdsByParent.get(a.parentId) || [];
      list.push(a.id);
      childIdsByParent.set(a.parentId, list);
    }
  }
  const collectSubtreeIds = (rootId: string): Set<string> => {
    const out = new Set<string>([rootId]);
    const queue = [rootId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const cid of childIdsByParent.get(cur) || []) {
        if (!out.has(cid)) {
          out.add(cid);
          queue.push(cid);
        }
      }
    }
    return out;
  };
  for (const acc of accounts) {
    if (acc.role === 'SDM' || acc.role === 'SM' || acc.role === 'M' || acc.role === 'BR') {
      const settledBal = Math.round((Number(acc.settlementBalance) || 0) * 100) / 100;
      const curUplink = Math.round((Number(acc.uplinkPL) || 0) * 100) / 100;
      // Keep Upline P/L strictly matched to unsettled Settlement Balance so settled old P/L never lingers
      if (Math.abs(curUplink - settledBal) >= 0.01) {
        acc.uplinkPL = settledBal;
        fixedLegacySettlement = true;
      }
      continue;
    }
    if (acc.role === 'CLIENT' && Math.abs(acc.myPL) < 0.01 && Math.abs(acc.settlementBalance) >= 0.01) {
      acc.settlementBalance = 0;
      fixedLegacySettlement = true;
    }
  }

  // Reconcile stuck/ghost exposures directly against active MATCHED bets (using net market exposure for MO/BM)
  const loadedBets = Array.isArray(parsed.bets) ? parsed.bets : seed.bets;
  const loadedMatches = Array.isArray(parsed.matches) ? parsed.matches : seed.matches;
  for (const acc of accounts) {
    const expected = computeExpectedExposureForBets(acc.id, loadedBets, loadedMatches);
    const current = Math.round((Number(acc.exposure) || 0) * 100) / 100;
    if (Math.abs(current - expected) >= 0.01) {
      acc.exposure = expected;
      fixedLegacySettlement = true;
    }
  }

  const merged: WinzillDatabase = {
    siteName: parsed.siteName || 'WINZILLA BOOK',
    newsTicker: parsed.newsTicker || seed.newsTicker,
    sdmClaimed: true,
    openBucketCursor: parsed.openBucketCursor ?? 0,
    defaultSessionExpiryMinutes: parsed.defaultSessionExpiryMinutes ?? 720,
    sdmRecoveryHash: parsed.sdmRecoveryHash,
    supportPhone: typeof parsed.supportPhone === 'string' ? parsed.supportPhone : '',
    supportWhatsapp: typeof parsed.supportWhatsapp === 'string' ? parsed.supportWhatsapp : seed.supportWhatsapp,
    contactWhatsappUrl: typeof parsed.contactWhatsappUrl === 'string' ? parsed.contactWhatsappUrl : '',
    followWhatsappUrl: typeof parsed.followWhatsappUrl === 'string' ? parsed.followWhatsappUrl : '',
    needHelpWhatsappUrl: typeof parsed.needHelpWhatsappUrl === 'string' ? parsed.needHelpWhatsappUrl : '',
    instagramUrl: typeof parsed.instagramUrl === 'string' ? parsed.instagramUrl : '',
    telegramUrl: typeof parsed.telegramUrl === 'string' ? parsed.telegramUrl : '',
    withdrawPasswordResetUrl:
      typeof parsed.withdrawPasswordResetUrl === 'string' ? parsed.withdrawPasswordResetUrl : '',
    apkDownloadUrl: typeof parsed.apkDownloadUrl === 'string' ? parsed.apkDownloadUrl : '',
    bonusConfig: parsed.bonusConfig
      ? {
          ...createDefaultBonusConfig(),
          ...parsed.bonusConfig,
          bonusCode: String(parsed.bonusConfig.bonusCode || '').trim().toUpperCase(),
          wagerMultiplier: Math.max(1, Number(parsed.bonusConfig.wagerMultiplier) || 1),
          refillBonusEnabled: Boolean(parsed.bonusConfig.refillBonusEnabled),
          refillBonusPercent:
            Number.isFinite(Number(parsed.bonusConfig.refillBonusPercent)) &&
            Number(parsed.bonusConfig.refillBonusPercent) >= 0 &&
            Number(parsed.bonusConfig.refillBonusPercent) <= 50
              ? Math.round(Number(parsed.bonusConfig.refillBonusPercent) * 100) / 100
              : 0,
        }
      : createDefaultBonusConfig(),
    domainConfig: (() => {
      const def = createDefaultDomainConfig();
      if (!parsed.domainConfig) return def;
      const res = sanitizeDomainConfigInput(parsed.domainConfig, def);
      return res.ok ? res.value : def;
    })(),
    bonusRedeemedEnabled: needsBonusAffCommReset ? false : Boolean(parsed.bonusRedeemedEnabled),
    affCommEnabled: needsBonusAffCommReset ? false : Boolean(parsed.affCommEnabled),
    bonusAndAffCommResetApplied: true,
    accounts,
    gameApis: mergedGameApis,
    casinoGames: mergedCasinoGames,
    matches: cleanedMatches,
    bets: Array.isArray(parsed.bets) ? parsed.bets : seed.bets,
    ledger: Array.isArray(parsed.ledger) ? parsed.ledger : seed.ledger,
    settlements: settlementsList,
    dwRequests: Array.isArray(parsed.dwRequests) ? parsed.dwRequests : seed.dwRequests,
    history: Array.isArray(parsed.history) ? parsed.history : seed.history,
    dailyBranchHistory: Array.isArray(parsed.dailyBranchHistory)
      ? parsed.dailyBranchHistory
      : createSeedDailyBranchHistory(accounts),
    refillBonusRecords: Array.isArray(parsed.refillBonusRecords)
      ? parsed.refillBonusRecords.slice(0, 5000)
      : [],
    apilxTransactions: Array.isArray(parsed.apilxTransactions)
      ? parsed.apilxTransactions.slice(0, 5000)
      : [],
    lastAutoSettlementDate:
      typeof parsed.lastAutoSettlementDate === 'string' ? parsed.lastAutoSettlementDate : undefined,
    lastAutoSettlementSummary:
      parsed.lastAutoSettlementSummary && typeof parsed.lastAutoSettlementSummary === 'object'
        ? parsed.lastAutoSettlementSummary
        : undefined,
    settledMarkets:
      parsed.settledMarkets && typeof parsed.settledMarkets === 'object' && !Array.isArray(parsed.settledMarkets)
        ? parsed.settledMarkets
        : {},
    diamondCallbackLogs: Array.isArray(parsed.diamondCallbackLogs)
      ? parsed.diamondCallbackLogs.slice(0, 50)
      : [],
    usedUsernames: Array.from(
      new Set([
        ...(Array.isArray(parsed.usedUsernames)
          ? parsed.usedUsernames.map((u) => String(u || '').trim().toLowerCase()).filter(Boolean)
          : []),
        ...accounts.map((a) => String(a.username || '').trim().toLowerCase()).filter(Boolean),
      ])
    ),
    usedPhones: Array.from(
      new Set([
        ...(Array.isArray(parsed.usedPhones)
          ? parsed.usedPhones.map((p) => normalizeCanonicalPhone(String(p || ''))).filter(Boolean)
          : []),
        ...accounts
          .filter((a) => a.role === 'CLIENT' && a.phone)
          .map((a) => normalizeCanonicalPhone(String(a.phone || '')))
          .filter(Boolean),
      ])
    ),
  };
  return {
    merged,
    migratedSdm: migratedSdm || needsBonusAffCommReset || fixedLegacySettlement || purgedDemoCasino || purgedDemoMatches,
  };
}

function tryReadDatabaseFile(filePath: string): WinzillDatabase | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8');
  if (!raw.trim()) return null;
  const parsed = JSON.parse(raw) as Partial<WinzillDatabase>;
  if (!Array.isArray(parsed.accounts) || parsed.accounts.length === 0) return null;
  const { merged, migratedSdm } = normalizeLoadedDb(parsed);
  if (migratedSdm || !parsed.sdmClaimed) {
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(merged, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }
  return merged;
}

function loadDatabase(): WinzillDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Migrate legacy ./data/winzill-db.json if external persistent DATA_DIR is empty
  if (
    DATA_DIR !== LEGACY_DATA_DIR &&
    !fs.existsSync(DB_PATH) &&
    fs.existsSync(LEGACY_DB_PATH)
  ) {
    try {
      const legacy = tryReadDatabaseFile(LEGACY_DB_PATH);
      if (legacy) {
        fs.writeFileSync(DB_PATH, JSON.stringify(legacy, null, 2), 'utf8');
        fs.writeFileSync(DB_BACKUP_PATH, JSON.stringify(legacy, null, 2), 'utf8');
        return legacy;
      }
    } catch {
      // Fall through to standard load
    }
  }

  try {
    const primary = tryReadDatabaseFile(DB_PATH);
    if (primary) return primary;
  } catch (err) {
    console.error('Primary DB read failed, attempting backup recovery:', err);
    try {
      if (fs.existsSync(DB_PATH)) {
        fs.copyFileSync(DB_PATH, path.join(DATA_DIR, `winzill-db.corrupt-${Date.now()}.json`));
      }
    } catch {
      // Ignore corrupt backup copy failure
    }
  }

  try {
    const backup = tryReadDatabaseFile(DB_BACKUP_PATH);
    if (backup) {
      fs.writeFileSync(DB_PATH, JSON.stringify(backup, null, 2), 'utf8');
      return backup;
    }
  } catch {
    // Backup also unavailable
  }

  const seed = createSeedDatabase();
  seed.dailyBranchHistory = createSeedDailyBranchHistory(seed.accounts);
  fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
  return seed;
}

let db: WinzillDatabase = loadDatabase();
let dbRevision = 1;

function isFreshSeedDb(): boolean {
  return (
    db.accounts.length <= 1 &&
    db.dwRequests.length === 0 &&
    db.bets.length === 0 &&
    db.ledger.length === 0 &&
    db.settlements.length === 0
  );
}

const CLOUD_OWNER_EMAIL = (process.env.CLOUD_OWNER_EMAIL || 'rozarbang@gmail.com')
  .trim()
  .toLowerCase();

function getFirebaseTokenVerifier() {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;
    const fbApp = getFbAdminApps().length
      ? getFbAdminApp()
      : initFbAdminApp({ projectId: raw.projectId });
    return getFbAdminAuth(fbApp);
  } catch {
    return null;
  }
}

async function verifyFirebaseOwnerToken(
  req: Request,
  res: Response
): Promise<{ uid: string; email: string } | null> {
  const token = String(req.headers['x-firebase-token'] || '').trim();
  if (!token) {
    res.status(401).json({ error: 'Firebase ID token required.' });
    return null;
  }
  const verifier = getFirebaseTokenVerifier();
  if (!verifier) {
    res.status(503).json({ error: 'Cloud authentication verifier unavailable.' });
    return null;
  }
  try {
    const decoded = await verifier.verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!decoded.email_verified || email !== CLOUD_OWNER_EMAIL) {
      res.status(403).json({ error: 'Only verified workspace owner can access cloud backup.' });
      return null;
    }
    return { uid: decoded.uid, email };
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
    return null;
  }
}

let dbFlushRequested = false;
let dbWriteChain: Promise<void> = Promise.resolve();
let lastBackupWrittenAt = 0;

function trimDatabaseLogsIfOversized(): void {
  if (db.history.length > 20000) {
    db.history.length = 20000;
  }
  if (db.ledger.length > 100000) {
    db.ledger.length = 100000;
  }
  if (Array.isArray(db.betnexCallbackLogs) && db.betnexCallbackLogs.length > 500) {
    db.betnexCallbackLogs.length = 500;
  }
  if (Array.isArray(db.nexxCallbackLogs) && db.nexxCallbackLogs.length > 500) {
    db.nexxCallbackLogs.length = 500;
  }
  if (Array.isArray(db.diamondCallbackLogs) && db.diamondCallbackLogs.length > 100) {
    db.diamondCallbackLogs.length = 100;
  }
}

function saveDatabaseSync(): void {
  try {
    trimDatabaseLogsIfOversized();
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      try {
        fs.copyFileSync(DB_PATH, DB_BACKUP_PATH);
      } catch {
        // Non-fatal if backup copy temporarily fails
      }
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
    dbRevision += 1;
  } catch (err) {
    console.error('[DB] Non-fatal saveDatabaseSync error (data remains safe in memory):', err);
  }
}

// Non-blocking coalesced serialized disk flush so unlimited concurrent clients
// never stall the event loop while keeping disk persistence atomic and race-free.
function saveDatabase(): void {
  dbRevision += 1;
  trimDatabaseLogsIfOversized();
  if (dbFlushRequested) return;
  dbFlushRequested = true;
  queueMicrotask(() => {
    dbFlushRequested = false;
    dbWriteChain = dbWriteChain
      .then(async () => {
        try {
          if (!fs.existsSync(DATA_DIR)) {
            await fs.promises.mkdir(DATA_DIR, { recursive: true });
          }
          const now = Date.now();
          if (now - lastBackupWrittenAt > 30_000 && fs.existsSync(DB_PATH)) {
            lastBackupWrittenAt = now;
            await fs.promises.copyFile(DB_PATH, DB_BACKUP_PATH).catch(() => {});
          }
          const serialized = JSON.stringify(db);
          const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
          await fs.promises.writeFile(tmpPath, serialized, 'utf8');
          await fs.promises.rename(tmpPath, DB_PATH);
        } catch (err) {
          console.error('[DB] Async saveDatabase warning (data safe in memory):', err);
        }
      })
      .catch(() => {});
  });
}

function isDistinctSubMarketBetRecord(b: BetRecord, matchesList: MatchMarket[]): boolean {
  if (!b || b.marketType === 'FANCY' || b.marketType === 'CASINO') return false;
  const match = matchesList.find((m) => m.id === b.matchId);
  const bMid = String(b.marketId || '').trim();
  const bTitleUp = String(b.marketTitle || '').toUpperCase().trim();
  if (match) {
    if (
      bMid &&
      ((match.moMarketId && bMid === String(match.moMarketId).trim()) ||
        (match.bmMarketId && bMid === String(match.bmMarketId).trim()))
    ) {
      return false;
    }
    if (
      bMid &&
      ((match.miniBmMarketId && bMid === String(match.miniBmMarketId).trim()) ||
        (match.tossMarketId && bMid === String(match.tossMarketId).trim()) ||
        (match.extraMarkets || []).some((em) => String(em.id || '').trim() === bMid))
    ) {
      return true;
    }
  }
  if (bMid.startsWith('ex-')) return true;
  if (bTitleUp && !PRIMARY_MO_BM_TITLES.has(bTitleUp)) {
    return true;
  }
  return false;
}

function resolveBetExposureMarketKey(b: BetRecord, matchesList: MatchMarket[]): string {
  if (b.marketType === 'FANCY') {
    return `FANCY::${extractFancySessionInfo(b.runnerName).sessionKey}`;
  }
  if (isDistinctSubMarketBetRecord(b, matchesList)) {
    const bMid = String(b.marketId || '').trim();
    const bTitleUp = String(b.marketTitle || '').toUpperCase().trim();
    return `SUB::${bMid || bTitleUp || b.marketType}`;
  }
  return `${b.marketType}::PRIMARY`;
}

function getMarketRunnerNamesFromMatches(
  matchId: string,
  marketType: 'MO' | 'BM',
  groupBets: BetRecord[],
  matchesList: MatchMarket[]
): string[] {
  const match = matchesList.find((m) => m.id === matchId);
  const sample = groupBets[0];
  const sampleMid = String(sample?.marketId || '').trim();
  const sampleTitleUp = String(sample?.marketTitle || '').toUpperCase().trim();

  let sourceRunners: OddsRunner[] | undefined;
  if (match && sample && isDistinctSubMarketBetRecord(sample, matchesList)) {
    const extraMatched =
      (sampleMid ? (match.extraMarkets || []).find((em) => String(em.id || '').trim() === sampleMid) : undefined) ||
      (sampleTitleUp
        ? (match.extraMarkets || []).find(
            (em) => String(em.title || '').toUpperCase().trim() === sampleTitleUp
          )
        : undefined);
    if (extraMatched && Array.isArray(extraMatched.runners) && extraMatched.runners.length > 0) {
      sourceRunners = extraMatched.runners;
    } else if (
      (sampleMid && match.miniBmMarketId && sampleMid === String(match.miniBmMarketId).trim()) ||
      sampleTitleUp.includes('MINI')
    ) {
      sourceRunners = match.miniBmRunners;
    } else if (
      (sampleMid && match.tossMarketId && sampleMid === String(match.tossMarketId).trim()) ||
      sampleTitleUp.includes('TOSS')
    ) {
      sourceRunners = match.tossRunners;
    }
  }
  if (!sourceRunners) {
    sourceRunners =
      marketType === 'BM' && match?.bmRunners && match.bmRunners.length > 0
        ? match.bmRunners
        : match?.runners || [];
  }

  const names: string[] = [];
  const seen = new Set<string>();
  for (const r of sourceRunners) {
    if (r?.name && !seen.has(r.name)) {
      seen.add(r.name);
      names.push(r.name);
    }
  }
  for (const b of groupBets) {
    if (b.runnerName && !seen.has(b.runnerName)) {
      seen.add(b.runnerName);
      names.push(b.runnerName);
    }
  }
  return names;
}

function calculateMarketExposure(
  selections: string[],
  allBets: Array<{
    selectionId: string;
    type: 'BACK' | 'LAY';
    odds: number;
    stake: number;
    potentialProfit?: number;
    liability?: number;
  }>
): {
  book: Record<string, number>;
  marketExposure: number;
} {
  const outcomePL: Record<string, number> = {};
  for (const id of selections) {
    outcomePL[id] = 0;
  }
  for (const bet of allBets) {
    const potProfit =
      typeof bet.potentialProfit === 'number'
        ? bet.potentialProfit
        : bet.type === 'BACK'
        ? Math.round((bet.odds - 1) * bet.stake * 100) / 100
        : bet.stake;
    const liab =
      typeof bet.liability === 'number'
        ? bet.liability
        : bet.type === 'BACK'
        ? bet.stake
        : Math.round((bet.odds - 1) * bet.stake * 100) / 100;

    for (const currentOutcome of selections) {
      if (bet.type === 'BACK') {
        outcomePL[currentOutcome] += currentOutcome === bet.selectionId ? potProfit : -liab;
      } else {
        outcomePL[currentOutcome] += currentOutcome === bet.selectionId ? -liab : potProfit;
      }
      outcomePL[currentOutcome] = Math.round(outcomePL[currentOutcome] * 100) / 100;
    }
  }
  const values = Object.values(outcomePL);
  const worstCasePL = values.length > 0 ? Math.min(...values) : 0;
  const requiredExposure = worstCasePL < 0 ? Math.abs(worstCasePL) : 0;
  return {
    book: outcomePL,
    marketExposure: Math.round(requiredExposure * 100) / 100,
  };
}

function validateWalletForNewBet(
  userTotalBalance: number,
  totalExposureOtherMarkets: number,
  _oldMarketExposure: number,
  newMarketExposure: number
):
  | { allowed: false; reason: string; shortfall: string }
  | { allowed: true; updatedTotalExposure: number; remainingAvailableBalance: number } {
  const updatedTotalExposure = Math.round((totalExposureOtherMarkets + newMarketExposure) * 100) / 100;
  const availableBalance = Math.round((userTotalBalance - updatedTotalExposure) * 100) / 100;
  if (availableBalance < -0.01) {
    return {
      allowed: false,
      reason: 'Insufficient wallet balance for this liability',
      shortfall: Math.abs(availableBalance).toFixed(2),
    };
  }
  return {
    allowed: true,
    updatedTotalExposure,
    remainingAvailableBalance: Math.max(0, availableBalance),
  };
}

function extractFancySessionInfo(runnerName: string): {
  sessionKey: string;
  lineType: 'YES' | 'NO' | null;
  runLine: number | null;
} {
  const raw = String(runnerName || '').trim();
  const match = raw.match(/^(.*?)\s*[\(\[]?\s*(YES|NO)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*[\)\]]?\s*$/i);
  if (match) {
    const sName = match[1].trim();
    return {
      sessionKey: sName ? sName.toUpperCase() : raw.toUpperCase(),
      lineType: match[2].toUpperCase() === 'NO' ? 'NO' : 'YES',
      runLine: Number(match[3]),
    };
  }
  const trailingNum = raw.match(/^(.*?)\s*[-–—:]?\s*(\d+(?:\.\d+)?)\s*runs?$/i);
  if (trailingNum) {
    const sName = trailingNum[1].trim();
    return {
      sessionKey: sName ? sName.toUpperCase() : raw.toUpperCase(),
      lineType: null,
      runLine: Number(trailingNum[2]),
    };
  }
  const binaryParenMatch = raw.match(/^(.*?)\s*[\(\[]\s*(YES|NO)\s*[\)\]]\s*$/i);
  if (binaryParenMatch) {
    const sName = binaryParenMatch[1].trim();
    return {
      sessionKey: sName ? sName.toUpperCase() : raw.toUpperCase(),
      lineType: binaryParenMatch[2].toUpperCase() === 'NO' ? 'NO' : 'YES',
      runLine: null,
    };
  }
  return { sessionKey: raw.toUpperCase(), lineType: null, runLine: null };
}

function normalizeFancyKeyLoose(name: string): string {
  const base = extractFancySessionInfo(name).sessionKey;
  return base
    .replace(/\bADV\b\s*$/i, '')
    .replace(/[.']/g, '')
    .replace(/’/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeFancySessionExposure(sessionBets: BetRecord[]): number {
  if (sessionBets.length === 0) return 0;
  if (sessionBets.length === 1) {
    return Math.round(Math.max(0, Number(sessionBets[0].liability) || 0) * 100) / 100;
  }
  const parsed = sessionBets.map((b) => ({
    bet: b,
    info: extractFancySessionInfo(b.runnerName),
  }));
  const allParsed = parsed.every((p) => p.info.runLine !== null && Number.isFinite(p.info.runLine));

  // Binary / Decimal Fancy bets without numeric run lines (e.g., FANCY1 / ODD EVEN):
  // Net opposing YES (BACK) vs NO (LAY) bets within the same session market.
  if (!allParsed) {
    let yesWinPnl = 0;
    let noWinPnl = 0;
    for (const { bet, info } of parsed) {
      const potProfit =
        typeof bet.potentialProfit === 'number'
          ? bet.potentialProfit
          : bet.side === 'BACK'
          ? Math.round((bet.odds - 1) * bet.stake * 100) / 100
          : bet.stake;
      const liab =
        typeof bet.liability === 'number'
          ? bet.liability
          : bet.side === 'BACK'
          ? bet.stake
          : Math.round((bet.odds - 1) * bet.stake * 100) / 100;
      const isYesBet = info.lineType ? info.lineType === 'YES' : bet.side === 'BACK';
      if (isYesBet) {
        yesWinPnl += potProfit;
        noWinPnl -= liab;
      } else {
        yesWinPnl -= liab;
        noWinPnl += potProfit;
      }
    }
    const worstBinaryPnl = Math.min(yesWinPnl, noWinPnl);
    return worstBinaryPnl < 0 ? Math.round(Math.abs(worstBinaryPnl) * 100) / 100 : 0;
  }

  const lines = parsed.map((p) => Math.ceil(p.info.runLine!));
  const maxLine = Math.max(...lines);
  let worstPnl = 0;

  // Simulate integer run scores from 0 up to maxLine + 1 (exact Diamond Fancy exposure rule)
  if (maxLine <= 2500) {
    for (let score = 0; score <= maxLine + 1; score++) {
      let scorePnl = 0;
      for (const { bet, info } of parsed) {
        const line = info.runLine!;
        const isYesBet = bet.side === 'BACK' || info.lineType === 'YES';
        const won = isYesBet ? score >= line : score < line;
        scorePnl += won ? bet.potentialProfit : -bet.liability;
      }
      if (scorePnl < worstPnl) worstPnl = scorePnl;
    }
  } else {
    const sorted = Array.from(new Set(parsed.map((p) => p.info.runLine!))).sort((a, b) => a - b);
    const sampleScores = [sorted[0] - 1, ...sorted, sorted[sorted.length - 1] + 1];
    for (const score of sampleScores) {
      let scorePnl = 0;
      for (const { bet, info } of parsed) {
        const line = info.runLine!;
        const isYesBet = bet.side === 'BACK' || info.lineType === 'YES';
        const won = isYesBet ? score >= line : score < line;
        scorePnl += won ? bet.potentialProfit : -bet.liability;
      }
      if (scorePnl < worstPnl) worstPnl = scorePnl;
    }
  }

  return worstPnl < 0 ? Math.round(Math.abs(worstPnl) * 100) / 100 : 0;
}

const settlementInFlight = new Set<string>();

function executeAtomicBatchSettlement<T>(
  affectedUserIds: string[],
  affectedBets: BetRecord[],
  affectedMatch: MatchMarket | undefined,
  work: () => T,
  options?: { allowNegativeBalance?: boolean }
): T {
  const userSnaps = new Map<
    string,
    { chips: number; exposure: number; myPL: number; settlementBalance: number; uplinkPL: number; affComm: number }
  >();
  for (const uid of affectedUserIds) {
    const u = db.accounts.find((a) => a.id === uid);
    if (u && !userSnaps.has(uid)) {
      userSnaps.set(uid, {
        chips: u.chips,
        exposure: u.exposure,
        myPL: u.myPL,
        settlementBalance: u.settlementBalance,
        uplinkPL: u.uplinkPL,
        affComm: u.affComm || 0,
      });
    }
    // Also snapshot upline ancestors so any partial upline updates roll back cleanly
    let cur = u?.parentId ? db.accounts.find((a) => a.id === u.parentId) : undefined;
    while (cur) {
      if (!userSnaps.has(cur.id)) {
        userSnaps.set(cur.id, {
          chips: cur.chips,
          exposure: cur.exposure,
          myPL: cur.myPL,
          settlementBalance: cur.settlementBalance,
          uplinkPL: cur.uplinkPL,
          affComm: cur.affComm || 0,
        });
      }
      cur = cur.parentId ? db.accounts.find((a) => a.id === cur!.parentId) : undefined;
    }
  }
  const betSnaps = affectedBets.map((b) => ({
    bet: b,
    status: b.status,
    pnl: b.pnl,
    settledAt: b.settledAt,
    cashoutLocked: b.cashoutLocked,
    cashoutPayout: b.cashoutPayout,
    cashoutPendingCredit: b.cashoutPendingCredit,
    cashoutCredited: b.cashoutCredited,
    cashoutCreditedAt: b.cashoutCreditedAt,
  }));
  const matchSnap = affectedMatch
    ? { betLocked: affectedMatch.betLocked, isLive: affectedMatch.isLive }
    : null;
  const settledMarketsSnap = { ...(db.settledMarkets || {}) };
  const ledgerLenSnap = db.ledger.length;
  const callbackLogsLenSnap = Array.isArray(db.diamondCallbackLogs) ? db.diamondCallbackLogs.length : 0;

  try {
    const result = work();
    for (const uid of affectedUserIds) {
      const u = db.accounts.find((a) => a.id === uid);
      if (!u) continue;
      reconcileAccountExposure(u);
      if (!options?.allowNegativeBalance) {
        assertPositiveBalanceConstraint(u);
      }
    }
    return result;
  } catch (err) {
    for (const [uid, s] of userSnaps.entries()) {
      const u = db.accounts.find((a) => a.id === uid);
      if (u) {
        u.chips = s.chips;
        u.exposure = s.exposure;
        u.myPL = s.myPL;
        u.settlementBalance = s.settlementBalance;
        u.uplinkPL = s.uplinkPL;
        u.affComm = s.affComm;
      }
    }
    for (const bs of betSnaps) {
      bs.bet.status = bs.status;
      bs.bet.pnl = bs.pnl;
      bs.bet.settledAt = bs.settledAt;
      bs.bet.cashoutLocked = bs.cashoutLocked;
      bs.bet.cashoutPayout = bs.cashoutPayout;
      bs.bet.cashoutPendingCredit = bs.cashoutPendingCredit;
      bs.bet.cashoutCredited = bs.cashoutCredited;
      bs.bet.cashoutCreditedAt = bs.cashoutCreditedAt;
    }
    if (affectedMatch && matchSnap) {
      affectedMatch.betLocked = matchSnap.betLocked;
      affectedMatch.isLive = matchSnap.isLive;
    }
    db.settledMarkets = settledMarketsSnap;
    while (db.ledger.length > ledgerLenSnap) db.ledger.shift();
    if (Array.isArray(db.diamondCallbackLogs)) {
      while (db.diamondCallbackLogs.length > callbackLogsLenSnap) db.diamondCallbackLogs.shift();
    }
    throw err;
  }
}

function computeMoBmGroupExposure(
  matchId: string,
  marketType: 'MO' | 'BM',
  groupBets: BetRecord[],
  matchesList: MatchMarket[]
): number {
  if (groupBets.length === 0) return 0;
  const runnerNames = getMarketRunnerNamesFromMatches(matchId, marketType, groupBets, matchesList);
  if (runnerNames.length < 2) {
    return Math.round(groupBets.reduce((s, b) => s + Math.max(0, Number(b.liability) || 0), 0) * 100) / 100;
  }
  const res = calculateMarketExposure(
    runnerNames,
    groupBets.map((b) => ({
      selectionId: b.runnerName,
      type: b.side,
      odds: b.odds,
      stake: b.stake,
      potentialProfit: b.potentialProfit,
      liability: b.liability,
    }))
  );
  return res.marketExposure;
}

function computeExpectedExposureForBets(
  userId: string,
  betsList: BetRecord[],
  matchesList: MatchMarket[]
): number {
  let total = 0;
  const moBmGroups = new Map<string, { matchId: string; marketType: 'MO' | 'BM'; bets: BetRecord[] }>();
  const fancyGroups = new Map<string, BetRecord[]>();
  for (const b of betsList) {
    if (!b || b.userId !== userId || (b.status !== 'MATCHED' && b.status !== 'OPEN') || b.marketType === 'CASINO') continue;
    if (b.cashoutLocked) {
      total +=
        typeof b.cashoutHeldExposure === 'number'
          ? Math.max(0, Number(b.cashoutHeldExposure) || 0)
          : 0;
      continue;
    }
    if (b.marketType === 'MO' || b.marketType === 'BM') {
      const mktBucket = resolveBetExposureMarketKey(b, matchesList);
      const key = `${b.matchId}::${mktBucket}`;
      let grp = moBmGroups.get(key);
      if (!grp) {
        grp = { matchId: b.matchId, marketType: b.marketType, bets: [] };
        moBmGroups.set(key, grp);
      }
      grp.bets.push(b);
    } else if (b.marketType === 'FANCY') {
      const { sessionKey } = extractFancySessionInfo(b.runnerName);
      const fKey = `${b.matchId}::FANCY::${sessionKey}`;
      let fGrp = fancyGroups.get(fKey);
      if (!fGrp) {
        fGrp = [];
        fancyGroups.set(fKey, fGrp);
      }
      fGrp.push(b);
    } else {
      total += Math.max(0, Number(b.liability) || 0);
    }
  }
  for (const grp of moBmGroups.values()) {
    total += computeMoBmGroupExposure(grp.matchId, grp.marketType, grp.bets, matchesList);
  }
  for (const fBets of fancyGroups.values()) {
    total += computeFancySessionExposure(fBets);
  }
  return Math.round(total * 100) / 100;
}

function computeExpectedExposure(userId: string): number {
  return computeExpectedExposureForBets(userId, db.bets, db.matches);
}

function reconcileAccountExposure(acc: StoredAccount): boolean {
  const expected = computeExpectedExposure(acc.id);
  const current = Math.round((Number(acc.exposure) || 0) * 100) / 100;
  if (Math.abs(current - expected) >= 0.01) {
    acc.exposure = expected;
    return true;
  }
  return false;
}

const DEFAULT_MO_COMMISSION_PCT = 2;

function calculateDiamondCashout(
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
} {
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
}

function calculateThreeWayCashout(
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
} {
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
    return { available: false, balanced: true, reason: 'Book is already balanced across all outcomes' };
  }

  const finalCashoutValue = minPL + totalHedgeStakes;
  return {
    available: true,
    cashoutValue: Number(finalCashoutValue.toFixed(2)),
    betsToPlace: requiredBets,
  };
}

// Per-user transaction lock (prevents race/double-spend) & requestId idempotency cache
const userTxInFlight = new Set<string>();
const processedRequestIds = new Map<string, { userId: string; createdAt: number; payload: Record<string, unknown> }>();

function hasDuplicateRequestId(userId: string, requestId: string): Record<string, unknown> | null {
  if (!requestId) return null;
  const memHit = processedRequestIds.get(`${userId}:${requestId}`);
  if (memHit) return memHit.payload;
  const dbHit = db.bets.some((b) => b.userId === userId && b.requestId === requestId);
  if (dbHit) {
    return {
      ok: true,
      deduplicated: true,
      account: (() => {
        const a = db.accounts.find((x) => x.id === userId);
        return a ? toPublicAccount(a) : undefined;
      })(),
      bets: db.bets.filter((b) => b.userId === userId),
      ledger: db.ledger.filter((l) => l.accountId === userId),
    };
  }
  return null;
}

function setBoundedMapEntry<K, V>(
  map: Map<K, V>,
  key: K,
  value: V,
  maxSize: number,
  isExpired?: (val: V) => boolean
): void {
  if (map.has(key)) {
    map.delete(key);
  }
  if (map.size >= maxSize) {
    if (isExpired) {
      for (const [k, v] of map.entries()) {
        if (isExpired(v)) map.delete(k);
      }
    }
    while (map.size >= maxSize) {
      const oldestKey = map.keys().next().value;
      if (oldestKey === undefined) break;
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

function recordProcessedRequestId(userId: string, requestId: string, payload: Record<string, unknown>): void {
  if (!requestId) return;
  const now = Date.now();
  setBoundedMapEntry(
    processedRequestIds,
    `${userId}:${requestId}`,
    { userId, createdAt: now, payload },
    15000,
    (v) => now - v.createdAt > 15 * 60 * 1000
  );
}

function assertPositiveBalanceConstraint(acc: StoredAccount): void {
  const chips = Math.round((Number(acc.chips) || 0) * 100) / 100;
  const exp = Math.round((Number(acc.exposure) || 0) * 100) / 100;
  const totalBalance = Math.round((chips + exp) * 100) / 100;
  if (!Number.isFinite(chips) || !Number.isFinite(exp) || chips < -0.01 || exp < -0.01 || totalBalance < exp - 0.01) {
    throw new Error('CONSTRAINT_NEGATIVE_BALANCE');
  }
  acc.chips = Math.max(0, chips);
  acc.exposure = Math.max(0, exp);
}

function executeAtomicAccountTx<T>(acc: StoredAccount, work: () => T): T {
  if (userTxInFlight.has(acc.id)) {
    throw new Error('TRANSACTION_LOCKED_RETRY');
  }
  userTxInFlight.add(acc.id);
  const snapChips = acc.chips;
  const snapExposure = acc.exposure;
  const snapBonusLocked = acc.bonusLocked;
  const snapBonusRedeemed = acc.bonusRedeemed;
  const snapBonusReq = acc.bonusWagerRequired;
  const snapBonusProg = acc.bonusWagerProgress;
  const snapBonusCode = acc.activeBonusCode;
  const snapBetsLen = db.bets.length;
  const snapLedgerLen = db.ledger.length;
  const snapHistoryLen = db.history.length;

  try {
    const result = work();
    assertPositiveBalanceConstraint(acc);
    return result;
  } catch (err) {
    // Full ACID Rollback on any failure (partial hedge bets, suspended market, odds change, constraint violation)
    acc.chips = snapChips;
    acc.exposure = snapExposure;
    acc.bonusLocked = snapBonusLocked;
    acc.bonusRedeemed = snapBonusRedeemed;
    acc.bonusWagerRequired = snapBonusReq;
    acc.bonusWagerProgress = snapBonusProg;
    acc.activeBonusCode = snapBonusCode;
    while (db.bets.length > snapBetsLen) db.bets.shift();
    while (db.ledger.length > snapLedgerLen) db.ledger.shift();
    while (db.history.length > snapHistoryLen) db.history.shift();
    throw err;
  } finally {
    userTxInFlight.delete(acc.id);
  }
}

function reconcileAllExposures(): boolean {
  let changed = false;
  for (const acc of db.accounts) {
    if (reconcileAccountExposure(acc)) changed = true;
  }
  return changed;
}

function reconcileAllUplinePL(): boolean {
  let changed = false;
  for (const acc of db.accounts) {
    if (acc.role === 'SDM' || acc.role === 'SM' || acc.role === 'M' || acc.role === 'BR') {
      const settledBal = Math.round((Number(acc.settlementBalance) || 0) * 100) / 100;
      const curUplink = Math.round((Number(acc.uplinkPL) || 0) * 100) / 100;
      if (Math.abs(curUplink - settledBal) >= 0.01) {
        acc.uplinkPL = settledBal;
        changed = true;
      }
    }
  }
  return changed;
}

// Pending Casino Upline P/L queue: delays upline P/L & settled balance calculations until the game/round
// actually settles (win/settle/refund callback, or 90s idle for single-callback loss providers).
interface PendingCasinoUplineEntry {
  accountId: string;
  delta: number;
  pendingStake: number;
  betId?: string;
  lastActivityAt: number;
  flushAt: number;
}
const pendingCasinoUplinePL = new Map<string, PendingCasinoUplineEntry>();
const CASINO_UPLINE_FLUSH_DELAY_MS = 90_000;

function getPendingCasinoStake(userId: string): number {
  let total = 0;
  for (const entry of pendingCasinoUplinePL.values()) {
    if (entry.accountId === userId && entry.pendingStake > 0) {
      total += entry.pendingStake;
    }
  }
  return Math.round(total * 100) / 100;
}

function enqueueCasinoUplinePL(
  roundKey: string,
  acc: StoredAccount,
  netDelta: number,
  isRoundClosing = false,
  betStake = 0,
  betId?: string
): void {
  if (!Number.isFinite(netDelta)) return;
  const now = Date.now();
  const existing = pendingCasinoUplinePL.get(roundKey);
  if (existing) {
    existing.delta = Math.round((existing.delta + netDelta) * 100) / 100;
    if (betStake > 0 && !isRoundClosing) {
      existing.pendingStake = Math.round((existing.pendingStake + betStake) * 100) / 100;
    }
    if (isRoundClosing) existing.pendingStake = 0;
    if (betId) existing.betId = betId;
    existing.lastActivityAt = now;
    existing.flushAt = isRoundClosing ? now : now + CASINO_UPLINE_FLUSH_DELAY_MS;
  } else {
    pendingCasinoUplinePL.set(roundKey, {
      accountId: acc.id,
      delta: Math.round(netDelta * 100) / 100,
      pendingStake: !isRoundClosing && betStake > 0 ? Math.round(betStake * 100) / 100 : 0,
      betId,
      lastActivityAt: now,
      flushAt: isRoundClosing ? now : now + CASINO_UPLINE_FLUSH_DELAY_MS,
    });
  }
  if (isRoundClosing || pendingCasinoUplinePL.size > 5000) {
    flushPendingCasinoUplinePL(false);
  }
}

function flushPendingCasinoUplinePL(forceAll = false): number {
  const now = Date.now();
  let flushedCount = 0;
  for (const [key, entry] of pendingCasinoUplinePL.entries()) {
    if (!forceAll && entry.flushAt > now) continue;
    pendingCasinoUplinePL.delete(key);
    const acc = db.accounts.find((a) => a.id === entry.accountId);
    if (!acc) continue;
    if (Math.abs(entry.delta) >= 0.001) {
      acc.myPL = Math.round((acc.myPL + entry.delta) * 100) / 100;
      acc.settlementBalance = Math.round((acc.settlementBalance + entry.delta) * 100) / 100;
      applyUplinePLFlow(acc, entry.delta);
      flushedCount += 1;
    }
    if (entry.betId) {
      const b = db.bets.find((x) => x.id === entry.betId);
      if (b && b.marketType === 'CASINO' && b.status === 'MATCHED') {
        b.status = entry.delta >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST';
        b.pnl = Math.round(entry.delta * 100) / 100;
        flushedCount += 1;
      }
    }
  }
  if (flushedCount > 0) {
    saveDatabase();
  }
  return flushedCount;
}

function hasConfiguredPayment(pd?: PaymentAccountDetails): boolean {
  return Boolean(pd && (pd.upiId?.trim() || pd.accountNumber?.trim() || pd.scannerImage?.trim()));
}

function resolveEffectiveOwnerAccount(acc: StoredAccount): StoredAccount {
  if (acc.role !== 'DASHBOARD') return acc;
  const candidates = [acc.ownerMasterId, acc.parentId].filter(Boolean) as string[];
  if (acc.multiLoginParentId) {
    const dashRoot = db.accounts.find((a) => a.id === acc.multiLoginParentId);
    if (dashRoot?.ownerMasterId) candidates.unshift(dashRoot.ownerMasterId);
    if (dashRoot?.parentId) candidates.push(dashRoot.parentId);
  }
  for (const candId of candidates) {
    const found = db.accounts.find((a) => a.id === candId && a.role !== 'CLIENT' && a.role !== 'DASHBOARD');
    if (found) return found;
  }
  return db.accounts.find((a) => a.role === 'SDM') || acc;
}

function resolvePrimaryDashboard(acc: StoredAccount): StoredAccount {
  if (acc.role === 'DASHBOARD' && acc.isMultiLogin && acc.multiLoginParentId) {
    const rootDash = db.accounts.find((a) => a.id === acc.multiLoginParentId && a.role === 'DASHBOARD');
    if (rootDash) return rootDash;
  }
  return acc;
}

function resolvePrimarySdm(acc: StoredAccount): StoredAccount {
  if (acc.role === 'SDM' && acc.isMultiLogin && acc.multiLoginParentId) {
    const rootSdm = db.accounts.find(
      (a) => a.id === acc.multiLoginParentId && a.role === 'SDM' && !a.isMultiLogin
    );
    if (rootSdm) return rootSdm;
  }
  if (acc.role === 'SDM' && acc.isMultiLogin) {
    return db.accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin) || acc;
  }
  return acc;
}

function resolveClientPoolAccount(caller: StoredAccount, fallbackParent: StoredAccount): StoredAccount {
  if (caller.role === 'DASHBOARD') {
    return resolvePrimaryDashboard(caller);
  }
  if (fallbackParent.role === 'DASHBOARD') {
    return resolvePrimaryDashboard(fallbackParent);
  }
  const connectedDash = db.accounts.find(
    (a) =>
      a.role === 'DASHBOARD' &&
      !a.isMultiLogin &&
      (a.ownerMasterId === fallbackParent.id || a.parentId === fallbackParent.id)
  );
  return connectedDash || fallbackParent;
}

function getAccountSessionExpiryMs(acc: StoredAccount): number {
  const raw = acc.sessionExpiryMinutes ?? db.defaultSessionExpiryMinutes ?? 720;
  const mins = Math.max(5, Math.min(10080, Number.isFinite(raw) ? raw : 720));
  return mins * 60 * 1000;
}

function findClientOwningMaster(clientAcc: StoredAccount): StoredAccount | null {
  let cursorId = clientAcc.parentId;
  const visited = new Set<string>();
  while (cursorId && !visited.has(cursorId)) {
    visited.add(cursorId);
    const parent = db.accounts.find((a) => a.id === cursorId);
    if (!parent) break;
    if (parent.role !== 'CLIENT' && parent.role !== 'DASHBOARD') {
      return parent;
    }
    cursorId = parent.parentId;
  }
  return null;
}

function findConnectedDashboardsForMaster(masterId: string): StoredAccount[] {
  return db.accounts.filter(
    (a) =>
      a.role === 'DASHBOARD' &&
      !a.isMultiLogin &&
      (a.ownerMasterId === masterId || a.parentId === masterId)
  );
}

function resolveClientPaymentAccounts(clientAcc: StoredAccount): PaymentAccountDetails[] {
  const owningMaster = findClientOwningMaster(clientAcc);
  if (!owningMaster) return [];
  const dashboards = findConnectedDashboardsForMaster(owningMaster.id);
  const activeAccounts: PaymentAccountDetails[] = [];
  for (const dash of dashboards) {
    const list = Array.isArray(dash.paymentAccounts) ? dash.paymentAccounts : [];
    for (const item of list) {
      if (item.isActive !== false && hasConfiguredPayment(item)) {
        activeAccounts.push(item);
      }
    }
  }
  return activeAccounts;
}

function applyRefillBonusIfEnabled(params: {
  client: StoredAccount;
  branchAccount: StoredAccount;
  poolAccount: StoredAccount;
  dwRequest: DepositWithdrawRequest;
  processedBy: string;
  now: string;
}): {
  applied: boolean;
  bonusAmount: number;
  bonusPercent: number;
  record?: RefillBonusRecord;
  warning?: string;
} {
  const cfg = db.bonusConfig;
  if (!cfg?.refillBonusEnabled) {
    return { applied: false, bonusAmount: 0, bonusPercent: 0 };
  }
  const pct = Number(cfg.refillBonusPercent ?? 0);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 50) {
    return { applied: false, bonusAmount: 0, bonusPercent: 0 };
  }
  const bonusAmount = Math.round(((params.dwRequest.amount * pct) / 100) * 100) / 100;
  if (bonusAmount <= 0) {
    return { applied: false, bonusAmount: 0, bonusPercent: pct };
  }
  if (params.poolAccount.chips < bonusAmount) {
    return {
      applied: false,
      bonusAmount: 0,
      bonusPercent: pct,
      warning: `Refill bonus (${pct}% = ${bonusAmount.toLocaleString()}) skipped because Dashboard ${params.poolAccount.username} has only ${params.poolAccount.chips.toLocaleString()} balance left.`,
    };
  }

  params.poolAccount.chips = Math.round((params.poolAccount.chips - bonusAmount) * 100) / 100;
  params.client.chips = Math.round((params.client.chips + bonusAmount) * 100) / 100;

  const owningMaster = findClientOwningMaster(params.client) || params.branchAccount;
  const record: RefillBonusRecord = {
    id: `rbon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dwRequestId: params.dwRequest.id,
    clientId: params.client.id,
    clientUsername: params.client.username,
    branchId: owningMaster.id,
    branchUsername: owningMaster.username,
    branchName: owningMaster.branchName || owningMaster.displayName || owningMaster.username,
    dashboardId: params.poolAccount.id,
    dashboardUsername: params.poolAccount.username,
    refillAmount: params.dwRequest.amount,
    bonusPercent: Math.round(pct * 100) / 100,
    bonusAmount,
    reference: params.dwRequest.reference,
    method: params.dwRequest.method,
    processedBy: params.processedBy,
    createdAt: params.now,
    status: 'ACTIVE',
  };

  if (!Array.isArray(db.refillBonusRecords)) db.refillBonusRecords = [];
  db.refillBonusRecords.unshift(record);
  if (db.refillBonusRecords.length > 5000) {
    db.refillBonusRecords = db.refillBonusRecords.slice(0, 5000);
  }

  db.ledger.unshift({
    id: `led-${Date.now()}-dbon`,
    accountId: params.poolAccount.id,
    username: params.poolAccount.username,
    type: 'BONUS_CLAIMED',
    credit: 0,
    debit: bonusAmount,
    balanceAfter: params.poolAccount.chips,
    remark: `Refill Bonus (${record.bonusPercent}%) deducted for Client ${params.client.username} on refill ${params.dwRequest.amount.toLocaleString()} (${params.dwRequest.reference})`,
    counterparty: params.client.username,
    createdAt: params.now,
  });
  db.ledger.unshift({
    id: `led-${Date.now()}-cbon`,
    accountId: params.client.id,
    username: params.client.username,
    type: 'BONUS_CLAIMED',
    credit: bonusAmount,
    debit: 0,
    balanceAfter: params.client.chips,
    remark: `Refill Bonus (${record.bonusPercent}%) added on refill ${params.dwRequest.amount.toLocaleString()} (${params.dwRequest.reference})`,
    counterparty: params.poolAccount.username,
    createdAt: params.now,
  });
  db.history.unshift({
    id: `hist-${Date.now()}-rbon`,
    accountId: params.client.id,
    username: params.client.username,
    action: 'BONUS_CLAIMED',
    detail: `Refill bonus ${record.bonusPercent}% (+${bonusAmount.toLocaleString()}) credited to ${params.client.username} on refill ${params.dwRequest.amount.toLocaleString()} (deducted from ${params.poolAccount.username})`,
    ip: '127.0.0.1',
    createdAt: params.now,
  });

  return { applied: true, bonusAmount, bonusPercent: record.bonusPercent, record };
}

function computeDownlevelBalance(rootId: string): number {
  const descIds = getDescendantIds(rootId);
  let total = 0;
  for (const acc of db.accounts) {
    if (acc.id !== rootId && descIds.has(acc.id)) {
      if (acc.role === 'CLIENT') {
        total += acc.chips + Math.max(0, acc.exposure || 0) + getPendingCasinoStake(acc.id);
      } else {
        total += acc.chips;
      }
    }
  }
  return Math.round(total * 100) / 100;
}

function computeClientDownlineStats(rootId: string): { clientDownlineChips: number; clientCount: number } {
  const descIds = getDescendantIds(rootId);
  let clientDownlineChips = 0;
  let clientCount = 0;
  for (const acc of db.accounts) {
    if (acc.id !== rootId && descIds.has(acc.id) && acc.role === 'CLIENT') {
      // Include open exposure & pending casino round stakes so admin/dashboard client balance
      // does not prematurely jump before the bet/round actually settles.
      clientDownlineChips += acc.chips + Math.max(0, acc.exposure || 0) + getPendingCasinoStake(acc.id);
      clientCount += 1;
    }
  }
  return {
    clientDownlineChips: Math.round(clientDownlineChips * 100) / 100,
    clientCount,
  };
}

function computeClientDepositCount(clientId: string): number {
  let count = 0;
  for (const r of db.dwRequests) {
    if (r.userId === clientId && r.type === 'DEPOSIT' && r.status === 'APPROVED') {
      count += 1;
    }
  }
  return count;
}

function toPublicAccount(acc: StoredAccount): AccountPublic {
  const {
    passwordHash: _ignored,
    withdrawPasswordHash,
    twoFactorSecret,
    twoFactorPendingSecret: _pendingIgnored,
    twoFactorEnabledAt: _enabledAtIgnored,
    ...rest
  } = acc;
  const clientStats =
    acc.role === 'CLIENT'
      ? { clientDownlineChips: 0, clientCount: 0 }
      : acc.role === 'DASHBOARD'
      ? computeClientDownlineStats(resolveEffectiveOwnerAccount(acc).id)
      : computeClientDownlineStats(acc.id);
  return {
    ...rest,
    hasWithdrawPassword: acc.role === 'CLIENT' ? Boolean(withdrawPasswordHash) : undefined,
    mustChangeWithdrawPassword:
      acc.role === 'CLIENT' ? Boolean(acc.mustChangeWithdrawPassword) : undefined,
    sdmPermissions:
      acc.role === 'SDM' && acc.isMultiLogin && Array.isArray(acc.sdmPermissions)
        ? acc.sdmPermissions
        : undefined,
    downlevelBalance:
      acc.role === 'CLIENT'
        ? 0
        : acc.role === 'DASHBOARD'
        ? clientStats.clientDownlineChips
        : computeDownlevelBalance(acc.id),
    pendingCasinoExposure: acc.role === 'CLIENT' ? getPendingCasinoStake(acc.id) : 0,
    clientDownlineChips: clientStats.clientDownlineChips,
    clientCount: clientStats.clientCount,
    depositCount: acc.role === 'CLIENT' ? computeClientDepositCount(acc.id) : 0,
    bonusRedeemed: db?.bonusRedeemedEnabled ? (rest.bonusRedeemed ?? 0) : 0,
    bonusLocked: rest.bonusLocked ?? 0,
    bonusWagerRequired: rest.bonusWagerRequired ?? 0,
    bonusWagerProgress: rest.bonusWagerProgress ?? 0,
    activeBonusCode: rest.activeBonusCode,
    claimedBonusCodes: Array.isArray(rest.claimedBonusCodes) ? rest.claimedBonusCodes : [],
    affComm: db?.affCommEnabled ? (rest.affComm ?? 0) : 0,
    twoFactorEnabled: Boolean(twoFactorSecret),
    sessionExpiryMinutes: rest.sessionExpiryMinutes,
    sessionVersion: rest.sessionVersion ?? 1,
    paymentDetails: undefined,
    paymentAccounts:
      acc.role === 'DASHBOARD'
        ? Array.isArray(resolvePrimaryDashboard(acc).paymentAccounts)
          ? resolvePrimaryDashboard(acc).paymentAccounts
          : []
        : undefined,
    savedWithdrawAccounts:
      acc.role === 'CLIENT'
        ? Array.isArray(acc.savedWithdrawAccounts)
          ? acc.savedWithdrawAccounts
          : []
        : undefined,
  };
}

function sanitizeAccountForAdmin(acc: StoredAccount, viewerRole?: UserRole): AccountPublic {
  const pub = toPublicAccount(acc);
  if (acc.role === 'CLIENT' && viewerRole !== 'SDM') {
    const { phone: _hiddenPhone, otpChannel: _hiddenChannel, ...safe } = pub;
    return safe;
  }
  return pub;
}

const RESERVED_SYSTEM_USERNAMES = new Set(['demouser', 'demo', 'admin', 'sdm', 'superadmin', 'root', 'system']);

function normalizeCanonicalPhone(rawPhoneOrFull: string, countryCode = '+91'): string {
  const trimmed = String(rawPhoneOrFull || '').trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  const ccDigits = String(countryCode || '+91').replace(/\D/g, '') || '91';
  if (ccDigits === '91') {
    const ten =
      digits.length === 12 && digits.startsWith('91')
        ? digits.slice(2)
        : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;
    return `+91${ten}`;
  }
  return `+${ccDigits}${digits}`;
}

function isPhoneAlreadyUsed(rawPhoneOrFull: string, countryCode = '+91'): boolean {
  const canonical = normalizeCanonicalPhone(rawPhoneOrFull, countryCode);
  if (!canonical) return false;
  if (
    db.accounts.some(
      (a) => a.role === 'CLIENT' && a.phone && normalizeCanonicalPhone(a.phone) === canonical
    )
  ) {
    return true;
  }
  if (Array.isArray(db.usedPhones) && db.usedPhones.includes(canonical)) {
    return true;
  }
  return false;
}

function registerUsedPhone(rawPhoneOrFull: string, countryCode = '+91'): void {
  const canonical = normalizeCanonicalPhone(rawPhoneOrFull, countryCode);
  if (!canonical) return;
  if (!Array.isArray(db.usedPhones)) db.usedPhones = [];
  if (!db.usedPhones.includes(canonical)) {
    db.usedPhones.push(canonical);
  }
}

function isUsernameAlreadyUsed(rawUsername: string): boolean {
  const norm = String(rawUsername || '').trim().toLowerCase();
  if (!norm) return false;
  if (RESERVED_SYSTEM_USERNAMES.has(norm)) return true;
  if (db.accounts.some((a) => String(a.username || '').trim().toLowerCase() === norm)) return true;
  if (Array.isArray(db.usedUsernames) && db.usedUsernames.includes(norm)) return true;
  return false;
}

function registerUsedUsername(rawUsername: string): void {
  const norm = String(rawUsername || '').trim().toLowerCase();
  if (!norm) return;
  if (!Array.isArray(db.usedUsernames)) db.usedUsernames = [];
  if (!db.usedUsernames.includes(norm)) {
    db.usedUsernames.push(norm);
  }
}

function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 4) return '••••';
  return `••••${key.slice(-4)}`;
}

function toPublicGameApi(cfg: StoredGameApiConfig): GameApiConfigPublic {
  return {
    sport: cfg.sport,
    label: cfg.label,
    enabled: cfg.enabled,
    endpointUrl: cfg.endpointUrl,
    authType: cfg.authType,
    authHeaderName: cfg.authHeaderName,
    hasApiKey: Boolean(cfg.apiKey),
    maskedApiKey: maskKey(cfg.apiKey),
    pollIntervalSec: cfg.pollIntervalSec,
    dataPath: cfg.dataPath,
    lastSyncAt: cfg.lastSyncAt,
    lastStatus: cfg.lastStatus,
    lastMessage: cfg.lastMessage,
  };
}

function getDescendantIds(rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const acc of db.accounts) {
      if (acc.parentId && result.has(acc.parentId) && !result.has(acc.id)) {
        result.add(acc.id);
        added = true;
      }
    }
  }
  return result;
}

function isAccountEffectivelyLocked(acc: StoredAccount): { betLocked: boolean; userLocked: boolean } {
  let curr: StoredAccount | undefined = acc;
  let betLocked = acc.betLocked;
  let userLocked = acc.userLocked;
  const visited = new Set<string>();
  while (curr && curr.parentId && !visited.has(curr.id)) {
    visited.add(curr.id);
    const parent = db.accounts.find((a) => a.id === curr?.parentId);
    if (!parent) break;
    if (parent.betLocked) betLocked = true;
    if (parent.userLocked) userLocked = true;
    curr = parent;
  }
  return { betLocked, userLocked };
}

function getMatchOddsCommissionPct(acc: StoredAccount): number {
  if ((acc.commissionPct ?? 0) > 0) return acc.commissionPct;
  let curr: StoredAccount | undefined = acc;
  const visited = new Set<string>([acc.id]);
  while (curr && curr.parentId) {
    const parent = db.accounts.find((a) => a.id === curr?.parentId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    if ((parent.commissionPct ?? 0) > 0) return parent.commissionPct;
    curr = parent;
  }
  return DEFAULT_MO_COMMISSION_PCT;
}

// Client profit goes to Client ID; opposite side flows upline through Branch -> Master -> SM -> SDM
// Diamond Exchange Commission Rule: Commission accrues ONLY on Match Odds (MO) net profits (clientNetDelta > 0).
function applyUplinePLFlow(
  clientAccount: StoredAccount,
  clientNetDelta: number,
  options?: { marketType?: 'MO' | 'BM' | 'FANCY' | 'CASINO' }
): void {
  const houseDelta = Math.round(-clientNetDelta * 100) / 100;
  const isMatchOddsNetProfit = options?.marketType === 'MO' && clientNetDelta > 0;
  let curr: StoredAccount | undefined = clientAccount;
  const visited = new Set<string>([clientAccount.id]);

  while (curr && curr.parentId) {
    const parent = db.accounts.find((a) => a.id === curr?.parentId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);

    parent.myPL = Math.round((parent.myPL + houseDelta) * 100) / 100;
    parent.uplinkPL = Math.round((parent.uplinkPL + houseDelta) * 100) / 100;
    parent.settlementBalance = Math.round((parent.settlementBalance + houseDelta) * 100) / 100;
    if (db.affCommEnabled === true && isMatchOddsNetProfit && parent.commissionPct > 0) {
      const commDelta = Math.round(clientNetDelta * (parent.commissionPct / 100) * 100) / 100;
      parent.affComm = Math.round(((parent.affComm ?? 0) + commDelta) * 100) / 100;
    }
    curr = parent;
  }

  // Also record today's house P/L delta into the direct parent branch's 30-day history
  if (clientAccount.parentId) {
    const today = new Date().toISOString().slice(0, 10);
    const existing = db.dailyBranchHistory.find(
      (entry) => entry.date === today && entry.branchId === clientAccount.parentId
    );
    if (existing) {
      existing.pnl = Math.round((existing.pnl + houseDelta) * 100) / 100;
    } else {
      db.dailyBranchHistory.push({
        date: today,
        branchId: clientAccount.parentId,
        pnl: houseDelta,
      });
    }
  }
}

function getIstClockParts(now = new Date()): {
  dateStr: string;
  weekday: string;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const map = new Map<string, string>();
  for (const p of parts) map.set(p.type, p.value);
  const year = map.get('year') || '1970';
  const month = map.get('month') || '01';
  const day = map.get('day') || '01';
  const weekday = map.get('weekday') || '';
  const hourRaw = Number(map.get('hour') || '0');
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(map.get('minute') || '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    weekday,
    hour,
    minute,
  };
}

function executeAccountSettlement(params: {
  target: StoredAccount;
  amount: number;
  method: 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT' | 'AUTO';
  transactionType?: 'AUTO' | 'MANUAL';
  remark: string;
  settledByUsername: string;
  syncIntermediateAncestors?: boolean;
}): { ok: true; record: SettlementRecord; isBookPlus: boolean } | { ok: false; error: string } {
  const {
    target,
    amount,
    method,
    transactionType = method === 'AUTO' ? 'AUTO' : 'MANUAL',
    remark,
    settledByUsername,
    syncIntermediateAncestors = true,
  } = params;
  const curBal = Math.round(target.settlementBalance * 100) / 100;
  if (Math.abs(curBal) < 0.01) {
    return {
      ok: false,
      error: `No pending Upline P/L balance for ${target.username}. Available points cannot be settled.`,
    };
  }
  if (amount > Math.abs(curBal) + 0.001) {
    return {
      ok: false,
      error: `Settlement amount (${amount.toLocaleString()}) cannot exceed pending Upline balance (${Math.abs(curBal).toLocaleString()}).`,
    };
  }
  const isBookPlus = curBal >= 0;

  // Book Plus (+) -> ADD amount to target's Available Points, Settlement Report shows MINUS (-amount)
  // Book Minus (-) -> WITHDRAW/CUT amount from target's Available Points (only if sufficient points exist!), Settlement Report shows PLUS (+amount)
  if (!isBookPlus && target.chips < amount) {
    return {
      ok: false,
      error: `Insufficient points in ${target.username} (${target.chips.toLocaleString()} available, ${amount.toLocaleString()} required to withdraw minus settlement).`,
    };
  }

  if (isBookPlus) {
    target.chips = Math.round((target.chips + amount) * 100) / 100;
    target.settlementBalance = Math.round((curBal - amount) * 100) / 100;
  } else {
    target.chips = Math.round((target.chips - amount) * 100) / 100;
    target.settlementBalance = Math.round((curBal + amount) * 100) / 100;
  }
  // Immediately keep Upline P/L aligned with remaining unsettled balance so new P/L starts fresh after settlement
  target.uplinkPL = target.settlementBalance;

  if (syncIntermediateAncestors && target.parentId) {
    const ancestorDelta = isBookPlus ? -amount : amount;
    let curr: StoredAccount | undefined = target;
    const seen = new Set<string>([target.id]);
    while (curr && curr.parentId) {
      const parent = db.accounts.find((a) => a.id === curr?.parentId);
      if (!parent || seen.has(parent.id)) break;
      seen.add(parent.id);
      parent.settlementBalance = Math.round((parent.settlementBalance + ancestorDelta) * 100) / 100;
      parent.uplinkPL = parent.settlementBalance;
      curr = parent;
      if (parent.role === 'SDM') break;
    }
  }

  const now = new Date().toISOString();
  const serialChars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const rawBytes = crypto.randomBytes(14);
  let serialBody = '';
  for (let i = 0; i < rawBytes.length; i += 1) {
    serialBody += serialChars[rawBytes[i] % serialChars.length];
  }
  const serialNumber = `${transactionType === 'AUTO' ? 'auto' : 'txn'}/${serialBody}`;
  const record: SettlementRecord = {
    id: `set-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    accountId: target.id,
    username: target.username,
    role: target.role,
    amount,
    direction: isBookPlus ? 'RECEIVABLE_CLEARED' : 'PAYABLE_CLEARED',
    reportSign: isBookPlus ? 'MINUS' : 'PLUS',
    transactionType,
    serialNumber,
    method,
    remark,
    settledBy: settledByUsername,
    createdAt: now,
  };
  db.settlements.unshift(record);
  db.ledger.unshift({
    id: `led-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    accountId: target.id,
    username: target.username,
    type: 'SETTLEMENT',
    credit: isBookPlus ? amount : 0,
    debit: isBookPlus ? 0 : amount,
    balanceAfter: target.chips,
    remark: `${
      transactionType === 'AUTO' ? `auto /monday settling (${serialNumber})` : `${method} (${serialNumber})`
    } Settlement (${isBookPlus ? 'Book + -> Points Added, Report: -' : 'Book - -> Points Cut, Report: +'}${amount.toLocaleString()}): ${remark}`,
    counterparty: settledByUsername,
    createdAt: now,
  });

  return { ok: true, record, isBookPlus };
}

function runWeeklyAutoSettlement(
  triggeredBy = 'AUTO_MONDAY_00:01',
  runDateStr?: string
): AutoSettlementSummary {
  // Ensure any finished/queued casino round upline P/L is finalized before weekly settlement
  flushPendingCasinoUplinePL(true);

  const ist = getIstClockParts();
  const effectiveDate = runDateStr || ist.dateStr;
  const nowIso = new Date().toISOString();

  // Order leaf-first (BR -> M -> SM) so lower branches reconcile before any intermediate parent
  const roleOrder: Record<string, number> = { BR: 0, M: 1, SM: 2 };
  const candidates = db.accounts
    .filter(
      (a) =>
        (a.role === 'BR' || a.role === 'M' || a.role === 'SM') &&
        !a.isMultiLogin &&
        Math.abs(a.settlementBalance) >= 0.01
    )
    .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

  let settledCount = 0;
  let plusSettledCount = 0;
  let minusSettledCount = 0;
  let totalAddedPoints = 0;
  let totalCutPoints = 0;
  const skippedInsufficient: AutoSettlementSummary['skippedInsufficient'] = [];

  for (const acc of candidates) {
    const curBal = Math.round(acc.settlementBalance * 100) / 100;
    if (Math.abs(curBal) < 0.01) continue;
    const amount = Math.round(Math.abs(curBal) * 100) / 100;

    const outcome = executeAccountSettlement({
      target: acc,
      amount,
      method: 'AUTO',
      transactionType: 'AUTO',
      remark:
        curBal >= 0
          ? `Auto-Generated Settlement (${effectiveDate}): Book + points added`
          : `Auto-Generated Settlement (${effectiveDate}): Book - points cut`,
      settledByUsername: triggeredBy,
      syncIntermediateAncestors: true,
    });

    if (!outcome.ok) {
      skippedInsufficient.push({
        username: acc.username,
        required: amount,
        available: Math.round(acc.chips * 100) / 100,
      });
      db.history.unshift({
        id: `hist-${Date.now()}-${acc.id}`,
        accountId: acc.id,
        username: acc.username,
        action: 'AUTO_SETTLEMENT_SKIPPED',
        detail: `Monday Settlement skipped for ${acc.username}: Book -${amount.toLocaleString()} requires ${amount.toLocaleString()} pts, available ${acc.chips.toLocaleString()} pts`,
        ip: 'system',
        createdAt: nowIso,
      });
      continue;
    }

    settledCount += 1;
    if (outcome.isBookPlus) {
      plusSettledCount += 1;
      totalAddedPoints = Math.round((totalAddedPoints + amount) * 100) / 100;
    } else {
      minusSettledCount += 1;
      totalCutPoints = Math.round((totalCutPoints + amount) * 100) / 100;
    }
  }

  // Fresh Monday Start: Reset old Upline P/L & My P/L to 0 for every settled account so new week starts fresh!
  let anyPendingBranch = false;
  for (const acc of db.accounts) {
    if ((acc.role === 'BR' || acc.role === 'M' || acc.role === 'SM') && !acc.isMultiLogin) {
      if (Math.abs(acc.settlementBalance) < 0.01) {
        acc.uplinkPL = 0;
        acc.myPL = 0;
        acc.settlementBalance = 0;
      } else {
        anyPendingBranch = true;
      }
    }
  }
  if (!anyPendingBranch) {
    for (const sdm of db.accounts) {
      if (sdm.role === 'SDM') {
        sdm.uplinkPL = 0;
        sdm.myPL = 0;
        sdm.settlementBalance = 0;
      }
    }
    for (const cl of db.accounts) {
      if (cl.role === 'CLIENT') {
        cl.myPL = 0;
        cl.settlementBalance = 0;
      }
    }
  }

  const summary: AutoSettlementSummary = {
    runDate: effectiveDate,
    ranAt: nowIso,
    settledCount,
    plusSettledCount,
    minusSettledCount,
    totalAddedPoints,
    totalCutPoints,
    skippedInsufficient,
  };

  db.lastAutoSettlementDate = effectiveDate;
  db.lastAutoSettlementSummary = summary;
  db.history.unshift({
    id: `hist-${Date.now()}-weekly`,
    accountId: db.accounts.find((a) => a.role === 'SDM' && !a.isMultiLogin)?.id || 'acc-sdm-root',
    username: triggeredBy,
    action: 'AUTO_WEEKLY_SETTLEMENT',
    detail: `Weekly Monday Settlement (${effectiveDate}): ${settledCount} settled (+${totalAddedPoints.toLocaleString()} added / -${totalCutPoints.toLocaleString()} cut), Upline P/L reset fresh to 0${skippedInsufficient.length > 0 ? `, ${skippedInsufficient.length} skipped for insufficient points` : ''}`,
    ip: 'system',
    createdAt: nowIso,
  });
  saveDatabase();
  return summary;
}

// Tracks real-money wagering against any active locked bonus and auto-unlocks into usable/withdrawable chips once target (e.g. 3x) is met
function trackRealMoneyWagerAndUnlockBonus(
  acc: StoredAccount,
  realMoneyWager: number,
  sourceLabel: string
): void {
  const locked = Math.round((acc.bonusLocked ?? 0) * 100) / 100;
  const required = Math.round((acc.bonusWagerRequired ?? 0) * 100) / 100;
  if (locked <= 0 || !Number.isFinite(realMoneyWager) || realMoneyWager <= 0) {
    return;
  }
  const nextProgress = Math.round(((acc.bonusWagerProgress ?? 0) + realMoneyWager) * 100) / 100;
  acc.bonusWagerProgress = nextProgress;

  if (required <= 0 || nextProgress >= required) {
    const codeLabel = acc.activeBonusCode || 'BONUS';
    const now = new Date().toISOString();
    acc.chips = Math.round((acc.chips + locked) * 100) / 100;
    if (db.bonusRedeemedEnabled === true) {
      acc.bonusRedeemed = Math.round(((acc.bonusRedeemed ?? 0) + locked) * 100) / 100;
    }
    acc.bonusLocked = 0;
    acc.bonusWagerRequired = 0;
    acc.bonusWagerProgress = 0;
    acc.activeBonusCode = undefined;

    db.ledger.unshift({
      id: `led-${Date.now()}-${crypto.randomBytes(2).toString('hex')}-bonunlock`,
      accountId: acc.id,
      username: acc.username,
      type: 'BONUS_UNLOCKED',
      credit: locked,
      debit: 0,
      balanceAfter: acc.chips,
      remark: `${codeLabel} Unlocked (+${locked.toLocaleString()} credited to playable & withdrawable balance via ${sourceLabel})`,
      counterparty: 'WINZILLA_BONUS',
      createdAt: now,
    });
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: acc.id,
      username: acc.username,
      action: 'BONUS_UNLOCKED',
      detail: `${acc.username} completed wagering (${nextProgress.toLocaleString()}/${required.toLocaleString()}) and unlocked ${locked.toLocaleString()} bonus`,
      ip: 'system',
      createdAt: now,
    });
  }
}

function buildPLTrends30d(visibleAccounts: AccountPublic[]): PLTrends30d {
  const dates = getLastNDaysIso(30);
  const branchAccounts = visibleAccounts.filter(
    (a) =>
      a.role === 'BR' ||
      ((a.role === 'M' || a.role === 'SM') &&
        visibleAccounts.some((c) => c.parentId === a.id && c.role === 'CLIENT'))
  );

  const lookup = new Map<string, number>();
  for (const item of db.dailyBranchHistory) {
    lookup.set(`${item.date}::${item.branchId}`, item.pnl);
  }

  const totalsByBranch = new Map<string, number>();
  branchAccounts.forEach((b) => totalsByBranch.set(b.id, 0));

  let runningCumulative = 0;
  const series: Array<Record<string, string | number>> = dates.map((isoDate) => {
    const dObj = new Date(`${isoDate}T00:00:00Z`);
    const label = dObj.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    });
    const point: Record<string, string | number> = { date: isoDate, label };
    let dailyTotal = 0;
    for (const br of branchAccounts) {
      const val = lookup.get(`${isoDate}::${br.id}`) ?? 0;
      point[br.id] = Math.round(val * 100) / 100;
      dailyTotal += val;
      totalsByBranch.set(br.id, Math.round(((totalsByBranch.get(br.id) ?? 0) + val) * 100) / 100);
    }
    dailyTotal = Math.round(dailyTotal * 100) / 100;
    runningCumulative = Math.round((runningCumulative + dailyTotal) * 100) / 100;
    point.totalPL = dailyTotal;
    point.cumulativePL = runningCumulative;
    return point;
  });

  const branches: BranchTrendSeriesMeta[] = branchAccounts.map((b) => ({
    id: b.id,
    branchName: b.branchName,
    branchCode: b.branchCode,
    username: b.username,
    totalPL30d: totalsByBranch.get(b.id) ?? 0,
  }));

  return { branches, series };
}

function extractByPath(obj: unknown, dotPath: string): unknown {
  if (!dotPath.trim()) return obj;
  const segments = dotPath.split('.').map((s) => s.trim()).filter(Boolean);
  let cursor: unknown = obj;
  for (const seg of segments) {
    if (cursor && typeof cursor === 'object' && seg in (cursor as Record<string, unknown>)) {
      cursor = (cursor as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return cursor;
}

function normalizeExternalMatches(
  raw: unknown,
  sport: SportKey,
  existingLockedMap?: Map<string, boolean>
): MatchMarket[] {
  const list = Array.isArray(raw) ? raw : [];
  const normalized: MatchMarket[] = [];
  for (let i = 0; i < Math.min(list.length, 30); i++) {
    const item = list[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') continue;

    // Support The Odds API format (home_team / away_team / bookmakers) as well as exchange feeds
    const homeTeam = item.home_team || item.home || item.team1 || item.teamA;
    const awayTeam = item.away_team || item.away || item.team2 || item.teamB;
    const fallbackTitle =
      homeTeam && awayTeam
        ? `${String(homeTeam)} V ${String(awayTeam)}`
        : `${sport.toUpperCase()} Live Event ${i + 1}`;
    const title = String(
      item.title || item.name || item.eventName || item.match || item.event || fallbackTitle
    );
    const league = String(
      item.league || item.competition || item.series || item.sport_title || 'API Live Feed'
    );

    const bookmakers = Array.isArray(item.bookmakers) ? (item.bookmakers as Array<Record<string, unknown>>) : null;
    const bookmakerOutcomes =
      bookmakers &&
      bookmakers[0] &&
      Array.isArray(bookmakers[0].markets) &&
      (bookmakers[0].markets[0] as Record<string, unknown>)?.outcomes
        ? ((bookmakers[0].markets[0] as Record<string, unknown>).outcomes as Array<Record<string, unknown>>)
        : null;

    const runnersRaw = Array.isArray(item.runners)
      ? item.runners
      : Array.isArray(item.teams)
      ? item.teams
      : Array.isArray(item.outcomes)
      ? item.outcomes
      : bookmakerOutcomes;

    const runners: OddsRunner[] = runnersRaw
      ? runnersRaw.slice(0, 4).map((r, idx) => {
          if (typeof r === 'string') {
            return { name: r, backPrice: 1.95, backSize: '15K', layPrice: 1.99, laySize: '15K' };
          }
          const rObj = r as Record<string, unknown>;
          const rawBack = Number(rObj.backPrice ?? rObj.back ?? rObj.price ?? rObj.odds ?? 1.95) || 1.95;
          const backPrice = Math.max(1.02, Math.round(rawBack * 100) / 100);
          const rawLay = Number(rObj.layPrice ?? rObj.lay ?? Math.round((backPrice + 0.03) * 100) / 100);
          const layPrice = Math.max(backPrice + 0.01, Math.round(rawLay * 100) / 100);
          return {
            name: String(rObj.name || rObj.team || rObj.runner || `Runner ${idx + 1}`),
            backPrice,
            backSize: String(rObj.backSize || rObj.size || '25K'),
            layPrice,
            laySize: String(rObj.laySize || rObj.size || '25K'),
          };
        })
      : [
          {
            name: String(homeTeam || 'Team A'),
            backPrice: Math.max(1.02, Number(item.homeOdds || item.backA || 1.92) || 1.92),
            backSize: '25K',
            layPrice: Math.max(1.04, Number(item.homeLay || item.layA || 1.96) || 1.96),
            laySize: '20K',
          },
          {
            name: String(awayTeam || 'Team B'),
            backPrice: Math.max(1.02, Number(item.awayOdds || item.backB || 2.04) || 2.04),
            backSize: '22K',
            layPrice: Math.max(1.04, Number(item.awayLay || item.layB || 2.08) || 2.08),
            laySize: '18K',
          },
        ];

    const bmRaw = Array.isArray(item.bmRunners) ? item.bmRunners : Array.isArray(item.bookmaker) ? item.bookmaker : null;
    const bmRunners: OddsRunner[] | undefined = bmRaw
      ? bmRaw.slice(0, 4).map((r, idx) => {
          const rObj = r as Record<string, unknown>;
          const backPrice = Math.max(1.02, Number(rObj.backPrice ?? rObj.back ?? 1.9) || 1.9);
          const layPrice = Math.max(backPrice + 0.01, Number(rObj.layPrice ?? rObj.lay ?? backPrice + 0.03) || backPrice + 0.03);
          return {
            name: String(rObj.name || runners[idx]?.name || `Runner ${idx + 1}`),
            backPrice: Math.round(backPrice * 100) / 100,
            backSize: String(rObj.backSize || '50K'),
            layPrice: Math.round(layPrice * 100) / 100,
            laySize: String(rObj.laySize || '50K'),
          };
        })
      : undefined;

    const fancyRaw = Array.isArray(item.fancyLines)
      ? item.fancyLines
      : Array.isArray(item.fancy)
      ? item.fancy
      : Array.isArray(item.sessions)
      ? item.sessions
      : null;
    const fancyLines: FancyLine[] | undefined = fancyRaw
      ? fancyRaw.slice(0, 12).map((f, fIdx) => {
          const fObj = f as Record<string, unknown>;
          const noRun = Number(fObj.noRun ?? fObj.no ?? fObj.run ?? 45);
          const yesRun = Number(fObj.yesRun ?? fObj.yes ?? noRun + 1);
          return {
            id: String(fObj.id || `api-f-${i}-${fIdx}`),
            title: String(fObj.title || fObj.name || fObj.market || `Session Line ${fIdx + 1}`),
            noRun: Number.isFinite(noRun) ? noRun : 45,
            noPrice: Number(fObj.noPrice ?? fObj.layPrice ?? 100) || 100,
            yesRun: Number.isFinite(yesRun) ? yesRun : 46,
            yesPrice: Number(fObj.yesPrice ?? fObj.backPrice ?? 100) || 100,
            locked: Boolean(fObj.locked ?? false),
          };
        })
      : undefined;

    const matchId = `api-${sport}-${String(item.id || i)}`;
    const preservedLock = existingLockedMap?.get(matchId);
    normalized.push({
      id: matchId,
      sport,
      league,
      title,
      startTime: String(item.startTime || item.time || item.commence_time || 'Live'),
      scoreText: item.scoreText || item.score ? String(item.scoreText || item.score) : undefined,
      isLive: Boolean(item.isLive ?? true),
      hasMO: true,
      hasBM: Boolean(item.hasBM ?? (bmRunners ? true : sport === 'cricket')),
      hasFancy: Boolean(item.hasFancy ?? (fancyLines && fancyLines.length > 0)),
      betLocked: preservedLock !== undefined ? preservedLock : Boolean(item.betLocked ?? false),
      source: 'api',
      runners,
      ...(bmRunners ? { bmRunners } : {}),
      ...(fancyLines ? { fancyLines } : {}),
    });
  }
  return normalized;
}

function normalizeExternalCasinoGames(raw: unknown): CasinoGameItem[] {
  const list = Array.isArray(raw) ? raw : [];
  const games: CasinoGameItem[] = [];
  for (let i = 0; i < Math.min(list.length, 24); i++) {
    const item = list[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') continue;
    const title = String(item.title || item.name || item.gameName || item.tableName || `Live Table ${i + 1}`);
    const slug = String(item.slug || item.gameType || title.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
    const rawOpts = Array.isArray(item.options)
      ? item.options
      : Array.isArray(item.outcomes)
      ? item.outcomes
      : Array.isArray(item.runners)
      ? item.runners
      : null;
    const options =
      rawOpts && rawOpts.length > 0
        ? rawOpts.slice(0, 6).map((o, idx) => {
            const oObj = o as Record<string, unknown>;
            return {
              label: String(oObj.label || oObj.name || `Option ${idx + 1}`),
              odds: Math.max(1.1, Number(oObj.odds ?? oObj.multiplier ?? oObj.backPrice ?? 1.98) || 1.98),
            };
          })
        : [
            { label: 'Player A', odds: 1.98 },
            { label: 'Player B', odds: 1.98 },
            { label: 'Tie / Pair', odds: 8.5 },
          ];

    games.push({
      id: `api-cas-${String(item.id || i)}`,
      slug,
      title,
      subtitle: String(item.subtitle || item.provider || item.category || 'Live Casino API Table'),
      enabled: Boolean(item.enabled ?? true),
      freePlayEnabled: Boolean(item.freePlayEnabled ?? true),
      minBet: Math.max(10, Number(item.minBet ?? 100) || 100),
      maxBet: Math.max(500, Number(item.maxBet ?? 100000) || 100000),
      source: 'api',
      launchUrl: typeof (item.launchUrl || item.gameUrl || item.iframeUrl) === 'string'
        ? String(item.launchUrl || item.gameUrl || item.iframeUrl)
        : undefined,
      options,
    });
  }
  return games;
}

const lastGameApiPollAt = new Map<SportKey, number>();

async function syncGameApiFromConfig(
  cfg: StoredGameApiConfig,
  overrides?: {
    endpointUrl?: string;
    apiKey?: string;
    authType?: StoredGameApiConfig['authType'];
    authHeaderName?: string;
    dataPath?: string;
  },
  syncToExchange = true
): Promise<{
  ok: boolean;
  status?: number;
  importedCount: number;
  preview?: string;
  error?: string;
}> {
  const candidateUrl = (overrides?.endpointUrl ?? cfg.endpointUrl).trim();
  if (!candidateUrl) {
    return { ok: false, importedCount: 0, error: 'Please enter an API Endpoint URL first.' };
  }

  const safeUrl = await assertSafePublicUrl(candidateUrl);
  const headers: Record<string, string> = { Accept: 'application/json' };
  const apiKeyToUse = (overrides?.apiKey || cfg.apiKey || '').trim();
  const authType = overrides?.authType || cfg.authType;
  const headerName = String(overrides?.authHeaderName || cfg.authHeaderName || 'Authorization');

  if (apiKeyToUse) {
    if (authType === 'bearer') {
      headers['Authorization'] = `Bearer ${apiKeyToUse}`;
    } else if (authType === 'header') {
      headers[headerName] = apiKeyToUse;
    } else if (authType === 'query') {
      safeUrl.searchParams.set(headerName || 'api_key', apiKeyToUse);
    }
  }

  const upstream = await fetch(safeUrl.toString(), {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(8000),
  });

  const contentType = upstream.headers.get('content-type') || '';
  const rawText = await upstream.text();
  let parsedJson: unknown = null;
  if (contentType.includes('json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      parsedJson = null;
    }
  }

  if (!upstream.ok) {
    cfg.lastStatus = 'error';
    cfg.lastSyncAt = new Date().toISOString();
    cfg.lastMessage = `Upstream responded HTTP ${upstream.status}`;
    saveDatabase();
    return {
      ok: false,
      status: upstream.status,
      importedCount: 0,
      preview: rawText.slice(0, 500),
      error: cfg.lastMessage,
    };
  }

  let importedCount = 0;
  if (parsedJson) {
    const dataPath = typeof overrides?.dataPath === 'string' ? overrides.dataPath : cfg.dataPath;
    const extracted = extractByPath(parsedJson, dataPath) ?? parsedJson;

    if (cfg.sport === 'casino') {
      const normalizedCasino = normalizeExternalCasinoGames(extracted);
      importedCount = normalizedCasino.length;
      if (normalizedCasino.length > 0 && syncToExchange) {
        db.casinoGames = [
          ...db.casinoGames.filter((g) => g.source !== 'api'),
          ...normalizedCasino,
        ];
      }
    } else {
      const existingLockMap = new Map(db.matches.map((m) => [m.id, m.betLocked]));
      const normalized = normalizeExternalMatches(extracted, cfg.sport, existingLockMap);
      importedCount = normalized.length;
      if (normalized.length > 0 && syncToExchange) {
        db.matches = [
          ...normalized,
          ...db.matches.filter((m) => !(m.sport === cfg.sport && m.source === 'api')),
        ];
      }
    }
  }

  cfg.lastStatus = 'connected';
  cfg.lastSyncAt = new Date().toISOString();
  cfg.lastMessage =
    importedCount > 0
      ? `Live Synced · ${importedCount} ${cfg.sport === 'casino' ? 'table(s)' : 'market(s)'} active`
      : `Connected · HTTP ${upstream.status} OK`;
  saveDatabase();

  return {
    ok: true,
    status: upstream.status,
    importedCount,
    preview: parsedJson ? JSON.stringify(parsedJson, null, 2).slice(0, 1200) : rawText.slice(0, 1200),
  };
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  const acc = db.accounts.find((a) => a.id === payload.sub);
  if (!acc) {
    res.status(401).json({ error: 'Session account no longer exists.' });
    return;
  }
  if (isAccountEffectivelyLocked(acc).userLocked) {
    res.status(401).json({ error: 'Account is locked. Session terminated.' });
    return;
  }
  if ((payload.sv ?? 1) !== (acc.sessionVersion ?? 1)) {
    res.status(401).json({ error: 'Session expired or revoked by Admin. Please login again.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireAdminRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.auth.role === 'CLIENT') {
    res.status(403).json({ error: 'Admin, Master, or Dashboard access required' });
    return;
  }
  next();
}

function stripUnsafeObjectKeys(val: unknown, depth = 0): void {
  if (!val || typeof val !== 'object' || Buffer.isBuffer(val) || depth > 12) return;
  if (Array.isArray(val)) {
    for (const item of val) stripUnsafeObjectKeys(item, depth + 1);
    return;
  }
  const obj = val as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete obj[key];
    } else {
      stripUnsafeObjectKeys(obj[key], depth + 1);
    }
  }
}

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
const ipStrikeTracker = new Map<string, { strikes: number; resetAt: number }>();
const ipBlocklist = new Map<string, { blockedUntil: number; reason: string }>();

function registerRateLimitStrike(ip: string, isAuthRoute: boolean): void {
  const now = Date.now();
  const windowMs = isAuthRoute ? 10 * 60_000 : 2 * 60_000;
  const threshold = isAuthRoute ? 4 : 8;
  const key = `${ip}:${isAuthRoute ? 'auth' : 'api'}`;
  const existing = ipStrikeTracker.get(key);
  if (!existing || existing.resetAt <= now) {
    setBoundedMapEntry(
      ipStrikeTracker,
      key,
      { strikes: 1, resetAt: now + windowMs },
      15000,
      (v) => v.resetAt <= now
    );
    return;
  }
  existing.strikes += 1;
  if (existing.strikes >= threshold) {
    setBoundedMapEntry(
      ipBlocklist,
      ip,
      {
        blockedUntil: now + (isAuthRoute ? 5 * 60_000 : 3 * 60_000),
        reason: isAuthRoute ? 'auth_abuse' : 'api_flood',
      },
      10000,
      (v) => v.blockedUntil <= now
    );
    ipStrikeTracker.delete(key);
  }
}

function getIpBlockStatus(ip: string): { blocked: boolean; retryAfterSec: number } {
  const entry = ipBlocklist.get(ip);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  const now = Date.now();
  if (entry.blockedUntil <= now) {
    ipBlocklist.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }
  return { blocked: true, retryAfterSec: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000)) };
}

function consumeRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateLimitBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    setBoundedMapEntry(
      rateLimitBuckets,
      key,
      { count: 1, resetAt: now + windowMs },
      25000,
      (v) => v.resetAt <= now
    );
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIpKey(req: Request): string {
  // Rely on Express req.ip (validated via `trust proxy = 1`) rather than raw spoofable X-Forwarded-For headers
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

const securitySweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitBuckets.entries()) {
    if (v.resetAt <= now) rateLimitBuckets.delete(k);
  }
  for (const [k, v] of ipStrikeTracker.entries()) {
    if (v.resetAt <= now) ipStrikeTracker.delete(k);
  }
  for (const [k, v] of ipBlocklist.entries()) {
    if (v.blockedUntil <= now) ipBlocklist.delete(k);
  }
  for (const [k, v] of processedRequestIds.entries()) {
    if (now - v.createdAt > 15 * 60 * 1000) processedRequestIds.delete(k);
  }
}, 60_000);
securitySweepTimer.unref?.();

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  // Protect against slowloris / stuck sockets / socket exhaustion under high concurrent traffic
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  httpServer.requestTimeout = 30_000;
  httpServer.maxRequestsPerSocket = 200;
  httpServer.maxHeadersCount = 100;
  httpServer.setTimeout(35_000);
  httpServer.on('clientError', (_err, socket) => {
    if (!socket.destroyed) {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    }
  });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  let activeApiRequests = 0;
  const MAX_CONCURRENT_API_REQUESTS = 800;
  const MAX_CONCURRENT_CALLBACK_REQUESTS = 1200;

  // Healthcheck registered early so probes respond immediately even under load
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, uptimeSec: Math.round(process.uptime()) });
  });

  // Layer 1: Pre-parser overload shedding, temporary abusive-IP blocklist & API rate limiting
  // Runs BEFORE express.json/urlencoded so abusive floods never waste RAM or JSON parsing CPU.
  app.use('/api', (req, res, next) => {
    const p = req.path || '';
    if (p === '/health') {
      next();
      return;
    }

    const isCallback =
      p.startsWith('/betnex/callback') ||
      p.startsWith('/nexx/callback') ||
      p.startsWith('/v1/diamond-callback') ||
      p.startsWith('/v1/diamond/callback') ||
      p.startsWith('/diamond-callback') ||
      p.startsWith('/diamond/callback') ||
      p.startsWith('/apilx/');

    if (
      activeApiRequests >= (isCallback ? MAX_CONCURRENT_CALLBACK_REQUESTS : MAX_CONCURRENT_API_REQUESTS)
    ) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ error: 'Server is handling high traffic right now. Please retry shortly.' });
      return;
    }

    let released = false;
    activeApiRequests += 1;
    const releaseSlot = () => {
      if (released) return;
      released = true;
      activeApiRequests = Math.max(0, activeApiRequests - 1);
    };
    res.once('finish', releaseSlot);
    res.once('close', releaseSlot);

    const ip = getClientIpKey(req);

    if (isCallback) {
      // Generous safety cap on external webhooks so no single host can OOM the process
      const cbRl = consumeRateLimit(`cb:${ip}`, 3000, 60_000);
      if (!cbRl.allowed) {
        res.setHeader('Retry-After', String(cbRl.retryAfterSec));
        res.status(429).json({ error: 'Callback rate limit exceeded.' });
        return;
      }
      next();
      return;
    }

    const blocked = getIpBlockStatus(ip);
    if (blocked.blocked) {
      res.setHeader('Retry-After', String(blocked.retryAfterSec));
      res.status(429).json({ error: 'Too many requests detected. Please wait before retrying.' });
      return;
    }

    const isAuth =
      p.includes('/auth/login') ||
      p.includes('/auth/register') ||
      p.includes('/auth/signup') ||
      p.includes('/auth/send-otp') ||
      p.includes('/auth/claim-sdm') ||
      p.includes('/auth/sdm-forgot-reset') ||
      p.includes('/auth/reset') ||
      p.includes('/forgot');
    const isBetMutation =
      req.method === 'POST' && (p === '/client/bets' || p.includes('/cashout'));
    const isLiveRead =
      (req.method === 'GET' &&
        (p.startsWith('/diamond/sports/') || p.startsWith('/client/bootstrap') || p.startsWith('/client/me'))) ||
      p === '/v/stream-relay';
    const limit = isAuth ? 25 : isLiveRead ? 800 : 240;
    const rl = consumeRateLimit(`${ip}:${isAuth ? 'auth' : isLiveRead ? 'read' : 'api'}`, limit, 60_000);
    if (!rl.allowed) {
      registerRateLimitStrike(ip, isAuth);
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }
    if (isBetMutation) {
      const authHeader = String(req.headers.authorization || '').slice(-16) || ip;
      const burst = consumeRateLimit(`betburst:${ip}:${authHeader}`, 30, 10_000);
      if (!burst.allowed) {
        res.setHeader('Retry-After', String(burst.retryAfterSec));
        res.status(429).json({ error: 'Too many rapid bet actions. Please wait a moment.' });
        return;
      }
    }
    next();
  });

  // Lightweight flood guard on non-API dynamic routes (excludes normal JS/CSS/image assets)
  app.use((req, res, next) => {
    const p = req.path || '';
    if (
      p.startsWith('/api') ||
      p.startsWith('/assets/') ||
      p.startsWith('/@') ||
      p.startsWith('/src/') ||
      p.startsWith('/node_modules/') ||
      /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|map|json)$/i.test(p)
    ) {
      next();
      return;
    }
    const ip = getClientIpKey(req);
    const pageRl = consumeRateLimit(`page:${ip}`, 600, 60_000);
    if (!pageRl.allowed) {
      res.setHeader('Retry-After', String(pageRl.retryAfterSec));
      res.status(429).send('Too many requests. Please slow down.');
      return;
    }
    next();
  });

  // Layer 2: Strict route-scoped payload limits (only upload/restore endpoints allow >512kb)
  app.use('/api/v/stream-relay', express.raw({ type: '*/*', limit: '2mb' }));
  const smallJsonParser = express.json({ limit: '512kb' });
  const textCallbackParser = express.text({ type: 'text/plain', limit: '512kb' });
  const mediaJsonParser = express.json({ limit: '3mb' });
  const restoreJsonParser = express.json({ limit: '15mb' });
  const urlencodedBodyParser = express.urlencoded({ extended: true, limit: '256kb', parameterLimit: 200 });

  app.use((req, res, next) => {
    if (req.path === '/api/v/stream-relay') {
      next();
      return;
    }
    if (req.path === '/api/cloud/restore') {
      restoreJsonParser(req, res, next);
      return;
    }
    if (
      req.path === '/api/client/dw-request' ||
      req.path === '/api/admin/payment-details' ||
      req.path === '/api/admin/payment-accounts'
    ) {
      mediaJsonParser(req, res, next);
      return;
    }
    if (
      (req.path === '/api/v1/diamond-callback' ||
        req.path === '/api/v1/diamond/callback' ||
        req.path === '/api/diamond-callback' ||
        req.path === '/api/diamond/callback') &&
      String(req.headers['content-type'] || '').toLowerCase().includes('text/plain')
    ) {
      textCallbackParser(req, res, next);
      return;
    }
    smallJsonParser(req, res, next);
  });
  app.use((req, res, next) => {
    if (req.path === '/api/v/stream-relay') {
      next();
      return;
    }
    urlencodedBodyParser(req, res, next);
  });
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const e = err as { type?: string; status?: number; statusCode?: number };
    if (e?.type === 'entity.too.large' || e?.status === 413 || e?.statusCode === 413) {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });
  app.use((req, _res, next) => {
    stripUnsafeObjectKeys(req.body);
    stripUnsafeObjectKeys(req.query);
    if (req.url.startsWith('/api/apilx//') || req.url.startsWith('/api/betnex//')) {
      req.url = req.url.replace(/\/{2,}/g, '/');
    }
    next();
  });

  // Public bootstrap for Client Exchange page (no admin info exposed)
  app.get('/api/client/bootstrap', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const dCfg = getDiamondConfig();
    if (dCfg.configured) {
      const now = Date.now();
      const stale = now - diamondLastSportsAttemptAt > 15000;
      if (forceRefresh && stale) {
        try {
          await syncDiamondSportsMatches();
        } catch {
          // Serve existing cached matches if upstream temporarily fails
        }
      } else if (db.matches.length === 0 && stale) {
        void syncDiamondSportsMatches().catch(() => {});
      }
    }
    const enabledSports = new Set(db.gameApis.filter((g) => g.enabled).map((g) => g.sport));
    res.json({
      siteName: db.siteName,
      newsTicker: db.newsTicker,
      supportPhone: db.supportPhone || '',
      supportWhatsapp: db.supportWhatsapp || '',
      contactWhatsappUrl: db.contactWhatsappUrl || '',
      followWhatsappUrl: db.followWhatsappUrl || '',
      needHelpWhatsappUrl: db.needHelpWhatsappUrl || '',
      instagramUrl: db.instagramUrl || '',
      telegramUrl: db.telegramUrl || '',
      withdrawPasswordResetUrl: db.withdrawPasswordResetUrl || '',
      apkDownloadUrl: db.apkDownloadUrl || '',
      bonusConfig: db.bonusConfig || createDefaultBonusConfig(),
      domainConfig: db.domainConfig || createDefaultDomainConfig(),
      sports: db.gameApis.map((g) => ({
        sport: g.sport,
        label: g.label,
        enabled: g.enabled,
        apiConnected: g.lastStatus === 'connected',
      })),
      matches: db.matches.filter((m) => enabledSports.has(m.sport)),
      casinoGames: [],
      sportsFeedStatus: {
        configured: dCfg.configured,
        lastSyncedAt: diamondLastSyncedAt,
        lastError: dCfg.configured ? diamondLastSportsError : null,
      },
    });
  });

  // Super Duper Master claim status (used only on Admin Portal)
  app.get('/api/auth/sdm-status', (_req, res) => {
    res.json({
      sdmClaimed: db.sdmClaimed,
      envOverrideActive: false,
      suggestedUsername: 'sdmwinzilla',
    });
  });

  // One-time atomic Admin / Super Duper Master claim
  app.post('/api/auth/claim-sdm', (req, res) => {
    const ipKey = getClientIpKey(req);
    const claimRl = consumeRateLimit(`claim-sdm:${ipKey}`, 6, 15 * 60 * 1000);
    if (!claimRl.allowed) {
      res.status(429).json({ error: `Too many setup attempts. Wait ${claimRl.retryAfterSec}s.` });
      return;
    }
    if (db.sdmClaimed) {
      res.status(409).json({ error: 'Admin account is already configured. Please sign in.' });
      return;
    }
    const username = String(req.body?.username || 'sdmwinzilla').trim().toLowerCase();
    const displayName = String(req.body?.displayName || 'Winzilla Admin (SDM)').trim();
    const password = String(req.body?.password || '');
    if (username.length < 3 || password.length < 6) {
      res.status(400).json({ error: 'Username (min 3 chars) and password (min 6 chars) are required.' });
      return;
    }
    const sdm = db.accounts.find((a) => a.role === 'SDM');
    if (!sdm) {
      res.status(500).json({ error: 'Root Admin record missing.' });
      return;
    }
    sdm.username = username;
    sdm.displayName = displayName;
    sdm.passwordHash = hashPassword(password);
    db.sdmClaimed = true;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: sdm.id,
      username: sdm.username,
      action: 'SDM_CLAIMED',
      detail: 'Admin (Super Duper Master) root account activated',
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    const expAt = Date.now() + getAccountSessionExpiryMs(sdm);
    const token = signToken({
      sub: sdm.id,
      username: sdm.username,
      role: sdm.role,
      sv: sdm.sessionVersion ?? 1,
      exp: expAt,
    });
    res.json({ token, account: toPublicAccount(sdm), expiresAt: expAt });
  });

  // Login for Client, Admin, Master, or Dashboard Desk (supports Google Authenticator 2FA)
  app.post('/api/auth/login', (req, res) => {
    const ipKey = getClientIpKey(req);
    const ipGlobalRl = consumeRateLimit(`login-ip:${ipKey}`, 30, 5 * 60 * 1000);
    if (!ipGlobalRl.allowed) {
      registerRateLimitStrike(ipKey, true);
      res.setHeader('Retry-After', String(ipGlobalRl.retryAfterSec));
      res.status(429).json({
        error: `Too many login attempts from this network. Please wait ${ipGlobalRl.retryAfterSec}s.`,
      });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const portal = String(req.body?.portal || 'any');
    const totpCode = String(req.body?.totpCode || '').trim();

    const rl = consumeRateLimit(`login:${ipKey}:${username}`, 12, 10 * 60 * 1000);
    if (!rl.allowed) {
      registerRateLimitStrike(ipKey, true);
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({
        error: `Too many login attempts. Please wait ${rl.retryAfterSec}s before trying again.`,
      });
      return;
    }

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const account = db.accounts.find((a) => a.username.toLowerCase() === username);
    if (!account) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (account.passwordHash) {
      valid = verifyPassword(password, account.passwordHash);
    } else if (account.role === 'SDM' && envPasscode) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    if (portal === 'sdm' && account.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) ID can login on /sdm.' });
      return;
    }

    if (portal === 'master' && !['SM', 'M', 'BR'].includes(account.role)) {
      res.status(403).json({ error: 'Only Master (SM / M / BR) ID can login on /master.' });
      return;
    }

    if (portal === 'dashboard' && account.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard or Multi-Login ID can login on /dashboard.' });
      return;
    }

    if (portal === 'admin' && account.role === 'CLIENT') {
      res.status(403).json({ error: 'Client accounts cannot access Admin Portal.' });
      return;
    }

    // Prevent Admin/Master/Dashboard logins from signing into the Client exchange directly
    if (portal === 'client' && account.role !== 'CLIENT') {
      res.status(403).json({ error: 'Please use a Player / Client ID on this site.' });
      return;
    }

    const lockState = isAccountEffectivelyLocked(account);
    if (lockState.userLocked) {
      res.status(403).json({ error: 'Account is locked. Please contact support.' });
      return;
    }

    if (account.twoFactorSecret) {
      if (!totpCode) {
        const challengeToken = signChallengeToken({
          sub: account.id,
          purpose: '2fa_challenge',
          portal,
          sv: account.sessionVersion ?? 1,
          exp: Date.now() + 5 * 60 * 1000,
        });
        res.json({
          requires2fa: true,
          challengeToken,
          username: account.username,
          role: account.role,
        });
        return;
      }
      if (!verifyTotpCode(account.twoFactorSecret, totpCode)) {
        res.status(401).json({ error: 'Invalid Google Authenticator 6-digit code.' });
        return;
      }
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: account.id,
      username: account.username,
      action: 'LOGIN',
      detail: `Signed into ${portal === 'admin' ? 'Admin Portal' : 'Client Exchange'} (${account.role}${account.isMultiLogin ? ' Multi-Login' : ''})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();

    const expAt = Date.now() + getAccountSessionExpiryMs(account);
    const token = signToken({
      sub: account.id,
      username: account.username,
      role: account.role,
      sv: account.sessionVersion ?? 1,
      exp: expAt,
    });
    res.json({ token, account: toPublicAccount(account), expiresAt: expAt });
  });

  // Step 2: Verify Google Authenticator OTP during login
  app.post('/api/auth/verify-2fa-login', (req, res) => {
    const ipKey = getClientIpKey(req);
    const rl = consumeRateLimit(`2fa-login:${ipKey}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many 2FA attempts. Please wait ${rl.retryAfterSec}s and try again.`,
      });
      return;
    }
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const totpCode = String(req.body?.totpCode || '').trim();
    const challenge = verifyChallengeToken(challengeToken);
    if (!challenge) {
      res.status(401).json({ error: '2FA challenge expired or invalid. Please login again.' });
      return;
    }
    const account = db.accounts.find((a) => a.id === challenge.sub);
    if (!account || !account.twoFactorSecret) {
      res.status(401).json({ error: 'Account or Google Authenticator setup not found.' });
      return;
    }
    if ((account.sessionVersion ?? 1) !== challenge.sv) {
      res.status(401).json({ error: 'Session invalidated. Please login again.' });
      return;
    }
    if (isAccountEffectivelyLocked(account).userLocked) {
      res.status(403).json({ error: 'Account is locked. Please contact support.' });
      return;
    }
    if (!verifyTotpCode(account.twoFactorSecret, totpCode)) {
      res.status(401).json({ error: 'Invalid Google Authenticator 6-digit code. Please check your app clock & try again.' });
      return;
    }

    if (challenge.portal === 'sdm' && account.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) ID can login on /sdm.' });
      return;
    }
    if (challenge.portal === 'master' && !['SM', 'M', 'BR'].includes(account.role)) {
      res.status(403).json({ error: 'Only Master (SM / M / BR) ID can login on /master.' });
      return;
    }
    if (challenge.portal === 'dashboard' && account.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard or Multi-Login ID can login on /dashboard.' });
      return;
    }
    if (challenge.portal === 'admin' && account.role === 'CLIENT') {
      res.status(403).json({ error: 'Client accounts cannot access Admin Portal.' });
      return;
    }
    if (challenge.portal === 'client' && account.role !== 'CLIENT') {
      res.status(403).json({ error: 'Please use a Player / Client ID on this site.' });
      return;
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: account.id,
      username: account.username,
      action: 'LOGIN_2FA',
      detail: `Signed into ${challenge.portal === 'client' ? 'Client Exchange' : `${challenge.portal.toUpperCase()} Portal`} with Google Authenticator (${account.role})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();

    const expAt = Date.now() + getAccountSessionExpiryMs(account);
    const token = signToken({
      sub: account.id,
      username: account.username,
      role: account.role,
      sv: account.sessionVersion ?? 1,
      exp: expAt,
    });
    res.json({ token, account: toPublicAccount(account), expiresAt: expAt });
  });

  // Forgot SDM Password Recovery (via hashed SDM Recovery Key or server SDM_RECOVERY_KEY / ADMIN_PASSCODE)
  app.post('/api/auth/sdm-forgot-reset', (req, res) => {
    const ipKey = getClientIpKey(req);
    const rl = consumeRateLimit(`sdm-recover:${ipKey}`, 6, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many recovery attempts. Wait ${rl.retryAfterSec}s before retrying.`,
      });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const recoveryKey = String(req.body?.recoveryKey || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    const sdm = db.accounts.find(
      (a) => a.role === 'SDM' && (!username || a.username.toLowerCase() === username)
    );
    if (!sdm) {
      res.status(404).json({ error: 'Matching Super Duper Master (SDM) username not found.' });
      return;
    }
    if (!recoveryKey) {
      res.status(400).json({ error: 'SDM Recovery Key is required.' });
      return;
    }
    const pwErr = validateStrongPassword(newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    const envRecovery = process.env.SDM_RECOVERY_KEY?.trim() || process.env.ADMIN_PASSCODE?.trim();
    const matchesDbKey = db.sdmRecoveryHash ? verifyPassword(recoveryKey, db.sdmRecoveryHash) : false;
    let matchesEnvKey = false;
    if (envRecovery) {
      const a = Buffer.from(recoveryKey);
      const b = Buffer.from(envRecovery);
      matchesEnvKey = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!matchesDbKey && !matchesEnvKey) {
      res.status(401).json({
        error:
          'Invalid SDM Recovery Key. If you never generated one, run "npm run reset-sdm -- YourNewStrong@2026" on your server.',
      });
      return;
    }

    sdm.passwordHash = hashPassword(newPassword);
    sdm.sessionVersion = (sdm.sessionVersion ?? 1) + 1;
    sdm.userLocked = false;
    delete sdm.twoFactorSecret;
    delete sdm.twoFactorPendingSecret;
    delete sdm.twoFactorEnabledAt;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: sdm.id,
      username: sdm.username,
      action: 'SDM_FORGOT_PASSWORD_RESET',
      detail: `SDM password & 2FA reset via Recovery Key (active sessions invalidated)`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, username: sdm.username });
  });

  // One-click Demo User login for Client Exchange
  app.post('/api/client/auth/demo-login', (req, res) => {
    const ipKey = getClientIpKey(req);
    const demoRl = consumeRateLimit(`demo-login:${ipKey}`, 20, 5 * 60 * 1000);
    if (!demoRl.allowed) {
      res.status(429).json({ error: `Too many demo login requests. Wait ${demoRl.retryAfterSec}s.` });
      return;
    }
    let demoAcc = db.accounts.find((a) => a.username.toLowerCase() === 'demouser' && a.role === 'CLIENT');

    if (!demoAcc) {
      const targetBranch =
        db.accounts.find(
          (a) =>
            a.role !== 'SDM' &&
            a.role !== 'CLIENT' &&
            a.role !== 'DASHBOARD' &&
            a.bucketStatus === 'OPEN' &&
            !isAccountEffectivelyLocked(a).userLocked
        ) ||
        db.accounts.find(
          (a) => a.role !== 'SDM' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD' && !isAccountEffectivelyLocked(a).userLocked
        ) ||
        db.accounts.find((a) => a.role !== 'SDM' && a.role !== 'CLIENT' && a.role !== 'DASHBOARD') ||
        db.accounts.find((a) => a.role === 'SDM');

      if (!targetBranch) {
        res.status(400).json({ error: 'No active admin or master available for demo session.' });
        return;
      }

      demoAcc = {
        id: `acc-demo-${Date.now()}`,
        username: 'demouser',
        displayName: 'Demo User',
        role: 'CLIENT',
        parentId: targetBranch.id,
        branchName: targetBranch.branchName,
        branchCode: targetBranch.branchCode,
        bucketStatus: 'CLOSED',
        chips: 0,
        creditLimit: 0,
        exposure: 0,
        uplinkPL: 0,
        myPL: 0,
        settlementBalance: 0,
        bonusRedeemed: 0,
        affComm: 0,
        commissionPct: 0,
        partnershipPct: 0,
        betLocked: false,
        userLocked: false,
        enabledSports: [...targetBranch.enabledSports],
        notes: '1-Click Demo Player Account',
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword('Demo@12345'),
      };
      db.accounts.push(demoAcc);
    }

    // Guarantee demo player balance always remains strictly 0
    demoAcc.chips = 0;
    demoAcc.creditLimit = 0;
    demoAcc.exposure = 0;
    demoAcc.settlementBalance = 0;
    demoAcc.bonusLocked = 0;

    const lockState = isAccountEffectivelyLocked(demoAcc);
    if (lockState.userLocked) {
      res.status(403).json({ error: 'Demo account is temporarily locked.' });
      return;
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: demoAcc.id,
      username: demoAcc.username,
      action: 'LOGIN',
      detail: 'Signed into Client Exchange via Demo Login',
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();

    const token = signToken({
      sub: demoAcc.id,
      username: demoAcc.username,
      role: demoAcc.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    res.json({ token, account: toPublicAccount(demoAcc) });
  });

  // In-memory OTP store for mandatory Client SMS Sign Up verification
  const pendingSignupOtps = new Map<
    string,
    { code: string; channel: 'SMS'; expiresAt: number; attempts: number; lastSentAt: number }
  >();

  // Instant Username & Mobile Availability Check (Client Sign Up — blocks reusing either one)
  app.get('/api/client/auth/check-username', (req, res) => {
    const username = String(req.query?.username || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      res.json({
        available: false,
        error: 'Username must be 3-24 lowercase letters, numbers, or underscores.',
      });
      return;
    }
    if (isUsernameAlreadyUsed(username)) {
      res.json({
        available: false,
        error: 'This username is already taken. Once an ID is created with a username, it cannot be used again.',
      });
      return;
    }
    res.json({ available: true });
  });

  app.get('/api/client/auth/check-availability', (req, res) => {
    const username = String(req.query?.username || '').trim().toLowerCase();
    const countryCode = String(req.query?.countryCode || '+91').trim();
    const rawPhone = String(req.query?.phone || '').replace(/\D/g, '');

    let usernameAvailable = true;
    let usernameError: string | undefined;
    if (username) {
      if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        usernameAvailable = false;
        usernameError = 'Username must be 3-24 lowercase letters, numbers, or underscores.';
      } else if (isUsernameAlreadyUsed(username)) {
        usernameAvailable = false;
        usernameError = 'This username is already taken. Once an ID is created with a username, it cannot be used again.';
      }
    }

    let phoneAvailable = true;
    let phoneError: string | undefined;
    if (rawPhone) {
      const validPhone =
        countryCode === '+91' ? /^[6-9]\d{9}$/.test(rawPhone) : rawPhone.length >= 8 && rawPhone.length <= 15;
      if (!validPhone) {
        phoneAvailable = false;
        phoneError =
          countryCode === '+91'
            ? 'Please enter a valid 10-digit Indian mobile number.'
            : 'Please enter a valid mobile number (8-15 digits).';
      } else if (isPhoneAlreadyUsed(rawPhone, countryCode)) {
        phoneAvailable = false;
        phoneError = 'This mobile number is already registered with another ID and cannot be used again.';
      }
    }

    res.json({
      usernameAvailable,
      ...(usernameError ? { usernameError } : {}),
      phoneAvailable,
      ...(phoneError ? { phoneError } : {}),
    });
  });

  // Send real 4-digit SMS OTP for Client Sign Up via Renflair SMS Gateway
  app.post('/api/client/auth/send-otp', async (req, res) => {
    const ipKey = getClientIpKey(req);
    const ipRl = consumeRateLimit(`send-otp-ip:${ipKey}`, 10, 15 * 60 * 1000);
    if (!ipRl.allowed) {
      res.status(429).json({ error: `Too many OTP requests. Please wait ${ipRl.retryAfterSec}s.` });
      return;
    }

    const requestedUsername = String(req.body?.username || '').trim().toLowerCase();
    if (requestedUsername) {
      if (!/^[a-z0-9_]{3,24}$/.test(requestedUsername)) {
        res.status(400).json({ error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' });
        return;
      }
      if (isUsernameAlreadyUsed(requestedUsername)) {
        res.status(409).json({
          error: 'This username is already taken. Once an ID is created with a username, it cannot be used again.',
        });
        return;
      }
    }

    const countryCode = String(req.body?.countryCode || '+91').trim();
    if (!/^\+\d{1,4}$/.test(countryCode)) {
      res.status(400).json({ error: 'Invalid country code.' });
      return;
    }
    const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
    if (countryCode === '+91' ? !/^[6-9]\d{9}$/.test(rawPhone) : rawPhone.length < 8 || rawPhone.length > 15) {
      res.status(400).json({
        error:
          countryCode === '+91'
            ? 'Please enter a valid 10-digit Indian mobile number.'
            : 'Please enter a valid mobile number (8-15 digits).',
      });
      return;
    }

    if (isPhoneAlreadyUsed(rawPhone, countryCode)) {
      res.status(409).json({
        error: 'This mobile number is already registered with another ID and cannot be used again.',
      });
      return;
    }

    const fullPhone = normalizeCanonicalPhone(rawPhone, countryCode);
    const existingOtp = pendingSignupOtps.get(fullPhone);
    if (existingOtp && Date.now() - existingOtp.lastSentAt < 30 * 1000) {
      const waitSec = Math.ceil((30 * 1000 - (Date.now() - existingOtp.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      return;
    }
    const phoneRl = consumeRateLimit(`send-otp-ph:${fullPhone}`, 6, 15 * 60 * 1000);
    if (!phoneRl.allowed) {
      res.status(429).json({ error: `Too many OTP requests for this number. Wait ${phoneRl.retryAfterSec}s.` });
      return;
    }

    const renflairApiKey = String(process.env.RENFLAIR_API_KEY || '').trim();
    if (!renflairApiKey) {
      res.status(503).json({
        error: 'SMS OTP gateway is not configured on the server (set RENFLAIR_API_KEY in environment secrets).',
      });
      return;
    }

    const rawBaseUrl = String(process.env.RENFLAIR_API_URL || 'https://sms.renflair.in/V1.php').trim();
    let smsUrl: URL;
    try {
      smsUrl = new URL(rawBaseUrl);
      if (smsUrl.protocol !== 'https:' && smsUrl.protocol !== 'http:') {
        throw new Error('Invalid SMS gateway protocol');
      }
    } catch {
      res.status(500).json({ error: 'Invalid SMS gateway URL configuration.' });
      return;
    }

    const code = String(crypto.randomInt(1111, 10000));
    const renflairPhone =
      countryCode === '+91' ? rawPhone : `${countryCode.replace(/\D/g, '')}${rawPhone}`;
    smsUrl.searchParams.set('API', renflairApiKey);
    smsUrl.searchParams.set('PHONE', renflairPhone);
    smsUrl.searchParams.set('OTP', code);

    try {
      const smsRes = await fetch(smsUrl.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(10000),
      });
      const respText = await smsRes.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(respText);
      } catch {
        parsed = null;
      }
      const statusStr = String(parsed?.status ?? parsed?.Status ?? '').trim().toUpperCase();
      const failedByBody =
        statusStr === 'FAILED' ||
        statusStr === 'ERROR' ||
        statusStr === 'FALSE' ||
        parsed?.return === false ||
        parsed?.ok === false ||
        /FAILED|INVALID|NO API KEY/i.test(respText);

      if (!smsRes.ok || failedByBody) {
        const providerMsg = String(parsed?.message || parsed?.msg || '').trim();
        res.status(502).json({
          error: providerMsg || 'Failed to send SMS OTP. Please verify the mobile number and try again.',
        });
        return;
      }
    } catch {
      res.status(502).json({ error: 'Unable to reach SMS OTP provider. Please try again.' });
      return;
    }

    const nowMs = Date.now();
    setBoundedMapEntry(
      pendingSignupOtps,
      fullPhone,
      {
        code,
        channel: 'SMS',
        expiresAt: nowMs + 10 * 60 * 1000,
        attempts: 0,
        lastSentAt: nowMs,
      },
      10000,
      (v) => v.expiresAt <= nowMs
    );

    res.json({
      ok: true,
      channel: 'SMS',
      phone: fullPhone,
      message: `Text OTP sent to ${fullPhone}.`,
    });
  });

  // Client self-signup with Open Bucket / Closed Bucket automatic branch routing (SMS OTP mandatory)
  app.post('/api/client/auth/signup', (req, res) => {
    const ipKey = getClientIpKey(req);
    const rl = consumeRateLimit(`signup:${ipKey}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many signup attempts. Please wait ${rl.retryAfterSec}s.` });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || username).trim();
    const password = String(req.body?.password || '');
    const requestedBranchCode = String(req.body?.branchCode || req.body?.campaignCode || '')
      .trim()
      .toUpperCase();
    const countryCode = String(req.body?.countryCode || '+91').trim();
    const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
    const otpChannel: 'SMS' = 'SMS';
    const otpCode = String(req.body?.otpCode || '').trim();

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (!/^\+\d{1,4}$/.test(countryCode)) {
      res.status(400).json({ error: 'Invalid country code.' });
      return;
    }
    if (countryCode === '+91' ? !/^[6-9]\d{9}$/.test(rawPhone) : rawPhone.length < 8 || rawPhone.length > 15) {
      res.status(400).json({
        error:
          countryCode === '+91'
            ? 'Please enter a valid 10-digit Indian mobile number.'
            : 'Please enter a valid mobile number.',
      });
      return;
    }
    if (!/^\d{4,6}$/.test(otpCode)) {
      res.status(400).json({ error: 'Please enter the SMS OTP sent to your mobile number.' });
      return;
    }

    const fullPhone = normalizeCanonicalPhone(rawPhone, countryCode);
    const record = pendingSignupOtps.get(fullPhone);
    if (!record || record.expiresAt < Date.now()) {
      pendingSignupOtps.delete(fullPhone);
      res.status(400).json({ error: 'OTP expired or not requested. Please click Send OTP first.' });
      return;
    }

    const expectedBuf = Buffer.from(record.code, 'utf8');
    const actualBuf = Buffer.from(otpCode, 'utf8');
    const otpMatches =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
    if (!otpMatches) {
      record.attempts += 1;
      if (record.attempts >= 5) {
        pendingSignupOtps.delete(fullPhone);
        res.status(400).json({ error: 'Too many invalid OTP attempts. Please request a new SMS OTP.' });
        return;
      }
      res.status(400).json({ error: 'Incorrect SMS OTP entered. Please check the message and try again.' });
      return;
    }
    pendingSignupOtps.delete(fullPhone);

    if (isUsernameAlreadyUsed(username)) {
      res.status(409).json({
        error: 'This username is already registered. Once an ID is created with a username, it cannot be used again.',
      });
      return;
    }
    if (isPhoneAlreadyUsed(rawPhone, countryCode)) {
      res.status(409).json({
        error: 'This mobile number is already registered with another ID and cannot be used again.',
      });
      return;
    }

    const openBranches = db.accounts.filter(
      (a) =>
        a.role !== 'SDM' &&
        a.role !== 'CLIENT' &&
        a.role !== 'DASHBOARD' &&
        a.bucketStatus === 'OPEN' &&
        !isAccountEffectivelyLocked(a).userLocked
    );

    let targetBranch: StoredAccount | undefined;
    if (requestedBranchCode) {
      const candidate = db.accounts.find(
        (a) =>
          a.role !== 'SDM' &&
          a.role !== 'CLIENT' &&
          a.role !== 'DASHBOARD' &&
          a.branchCode.toUpperCase() === requestedBranchCode
      );
      if (!candidate) {
        res.status(400).json({ error: 'Invalid referral/branch code.' });
        return;
      }
      if (candidate.bucketStatus !== 'OPEN') {
        res.status(403).json({
          error: 'Selected master/branch is currently in Closed Bucket. Leave referral code blank for automatic assignment.',
        });
        return;
      }
      targetBranch = candidate;
    } else if (openBranches.length > 0) {
      targetBranch = openBranches[db.openBucketCursor % openBranches.length];
      db.openBucketCursor += 1;
    }

    if (!targetBranch) {
      res.status(403).json({ error: 'New registrations are currently paused (no Open Bucket master/branch active).' });
      return;
    }

    const welcomeChips = 0;
    const newClient: StoredAccount = {
      id: `acc-cl-${Date.now()}`,
      username,
      displayName,
      role: 'CLIENT',
      signupType: 'SIGNUP',
      parentId: targetBranch.id,
      branchName: targetBranch.branchName,
      branchCode: targetBranch.branchCode,
      bucketStatus: 'CLOSED',
      chips: welcomeChips,
      creditLimit: 0,
      exposure: 0,
      uplinkPL: 0,
      myPL: 0,
      settlementBalance: 0,
      bonusRedeemed: 0,
      affComm: 0,
      commissionPct: 0,
      partnershipPct: 0,
      betLocked: false,
      userLocked: false,
      enabledSports: [...targetBranch.enabledSports],
      phone: fullPhone,
      otpChannel,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    db.accounts.push(newClient);
    registerUsedUsername(newClient.username);
    registerUsedPhone(fullPhone);
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: newClient.id,
      username: newClient.username,
      action: 'CLIENT_SIGNUP_OPEN_BUCKET',
      detail: `New ID ${newClient.username} routed to Open Bucket branch ${targetBranch.branchName} (${targetBranch.branchCode})`,
      ip: req.ip || '127.0.0.1',
      createdAt: newClient.createdAt,
    });
    saveDatabase();

    const token = signToken({
      sub: newClient.id,
      username: newClient.username,
      role: newClient.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    res.json({ token, account: toPublicAccount(newClient) });
  });

  // Client profile, bets, statements & deposit/withdraw requests
  app.get('/api/client/me', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (
      (acc.exposure || 0) >= 0.01 &&
      db.settledMarkets &&
      db.bets.some(
        (b) =>
          b.userId === acc.id &&
          (b.status === 'MATCHED' || b.status === 'OPEN') &&
          Boolean(
            db.settledMarkets?.[`${b.matchId}::MO_BM`] ||
              (b.marketType === 'FANCY' &&
                db.settledMarkets?.[`${b.matchId}::FANCY::${extractFancySessionInfo(b.runnerName).sessionKey}`])
          )
      )
    ) {
      cleanupAlreadySettledAndStaleExposures();
    }
    if (reconcileAccountExposure(acc)) {
      saveDatabase();
    }
    const owningMaster = acc.role === 'CLIENT' ? findClientOwningMaster(acc) : null;
    const supportContact = {
      phone: owningMaster?.supportPhone || db.supportPhone || '',
      whatsappUrl: owningMaster?.supportWhatsapp || db.supportWhatsapp || '',
    };
    const siteSupport = {
      supportPhone: db.supportPhone || '',
      supportWhatsapp: db.supportWhatsapp || '',
      contactWhatsappUrl: db.contactWhatsappUrl || '',
      followWhatsappUrl: db.followWhatsappUrl || '',
      needHelpWhatsappUrl: db.needHelpWhatsappUrl || '',
      instagramUrl: db.instagramUrl || '',
      telegramUrl: db.telegramUrl || '',
      withdrawPasswordResetUrl: db.withdrawPasswordResetUrl || '',
      apkDownloadUrl: db.apkDownloadUrl || '',
    };
    if (acc.mustChangePassword) {
      res.json({
        account: toPublicAccount(acc),
        mustChangePasswordLocked: true,
        bets: [],
        ledger: [],
        dwRequests: [],
        branchPaymentDetails: null,
        branchPaymentAccounts: [],
        supportContact,
        siteSupport,
      });
      return;
    }
    const activePaymentAccounts = acc.role === 'CLIENT' ? resolveClientPaymentAccounts(acc) : [];
    res.json({
      account: toPublicAccount(acc),
      bets: db.bets.filter((b) => b.userId === acc.id),
      ledger: db.ledger.filter((l) => l.accountId === acc.id),
      dwRequests: db.dwRequests.filter((r) => r.userId === acc.id),
      branchPaymentDetails: activePaymentAccounts[0] || null,
      branchPaymentAccounts: activePaymentAccounts,
      supportContact,
      siteSupport,
      bonusConfig: db.bonusConfig || createDefaultBonusConfig(),
    });
  });

  // Client custom Quick-Stake Button Values persistence
  app.post('/api/client/button-values', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const raw = req.body?.buttonValues ?? req.body?.values;
    if (!Array.isArray(raw) || raw.length < 4 || raw.length > 10) {
      res.status(400).json({ error: 'Provide 4 to 10 quick stake values.' });
      return;
    }
    const sanitized: number[] = [];
    for (const item of raw) {
      const val = Math.round(Number(item));
      if (!Number.isFinite(val) || val < 50 || val > 10_000_000) {
        res.status(400).json({ error: 'Each stake button value must be between 50 and 10,000,000.' });
        return;
      }
      sanitized.push(val);
    }
    acc.buttonValues = sanitized;
    saveDatabase();
    res.json({ ok: true, buttonValues: sanitized, account: toPublicAccount(acc) });
  });

  // Client Saved Withdraw Bank Accounts (IMPS/NEFT)
  app.post('/api/client/withdraw-accounts', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (acc.role !== 'CLIENT') {
      res.status(403).json({ error: 'Only client accounts can save payout bank accounts.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const check = sanitizeClientWithdrawBankInput(req.body);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    if (!acc.withdrawPasswordHash) {
      const wpw = String(req.body?.withdrawPassword || '');
      if (wpw.length < 6) {
        res.status(400).json({ error: 'Create a Withdraw Password (minimum 6 characters) to add your account.' });
        return;
      }
      if (wpw.length > 64) {
        res.status(400).json({ error: 'Withdraw Password must be at most 64 characters.' });
        return;
      }
      acc.withdrawPasswordHash = hashPassword(wpw);
    }
    const savedAccount = upsertClientWithdrawBankAccount(acc, check.data);
    saveDatabase();
    res.json({
      ok: true,
      savedAccount,
      savedWithdrawAccounts: acc.savedWithdrawAccounts || [],
      account: toPublicAccount(acc),
    });
  });

  app.delete('/api/client/withdraw-accounts/:bankId', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (acc.role !== 'CLIENT') {
      res.status(403).json({ error: 'Only client accounts can remove payout bank accounts.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const bankId = String(req.params.bankId || '').trim();
    const prev = Array.isArray(acc.savedWithdrawAccounts) ? acc.savedWithdrawAccounts : [];
    const next = prev.filter((item) => item.id !== bankId);
    if (next.length === prev.length) {
      res.status(404).json({ error: 'Saved bank account not found.' });
      return;
    }
    acc.savedWithdrawAccounts = next;
    saveDatabase();
    res.json({
      ok: true,
      savedWithdrawAccounts: next,
      account: toPublicAccount(acc),
    });
  });

  // Client Deposit & Withdraw request submission
  app.post('/api/client/dw-request', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const type = req.body?.type === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT';
    const amount = Number(req.body?.amount);
    const method = ['UPI', 'BANK', 'CASH'].includes(req.body?.method)
      ? (req.body.method as 'UPI' | 'BANK' | 'CASH')
      : 'UPI';
    let reference = String(req.body?.reference || '').trim();
    const rawSlip = typeof req.body?.slipImage === 'string' ? req.body.slipImage.trim() : '';
    const requestedPaymentAccountId = String(req.body?.paymentAccountId || '').trim();

    const activeAccounts = resolveClientPaymentAccounts(acc);
    const selectedPaymentAccount =
      (requestedPaymentAccountId
        ? activeAccounts.find((pa) => pa.id === requestedPaymentAccountId)
        : undefined) || activeAccounts[0];

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Enter a valid positive amount.' });
      return;
    }
    if (type === 'DEPOSIT') {
      const minLimit =
        selectedPaymentAccount?.minAmount && selectedPaymentAccount.minAmount > 0
          ? selectedPaymentAccount.minAmount
          : 100;
      const maxLimit =
        selectedPaymentAccount?.maxAmount && selectedPaymentAccount.maxAmount > 0
          ? selectedPaymentAccount.maxAmount
          : 0;
      if (amount < minLimit) {
        res.status(400).json({ error: `Minimum Deposit amount is ${minLimit.toLocaleString()}.` });
        return;
      }
      if (maxLimit > 0 && amount > maxLimit) {
        res.status(400).json({ error: `Maximum Deposit amount is ${maxLimit.toLocaleString()}.` });
        return;
      }
    } else if (amount < 100) {
      res.status(400).json({ error: 'Minimum Withdraw amount is 100.' });
      return;
    } else if (amount > Math.round((acc.chips - (acc.exposure || 0)) * 100) / 100) {
      res.status(400).json({
        error: 'Withdraw amount exceeds available chip balance (excluding active exposure).',
      });
      return;
    }

    if (type === 'DEPOSIT' && !rawSlip) {
      res.status(400).json({ error: 'Please upload your payment slip screenshot. Deposit slip is mandatory.' });
      return;
    }
    if (rawSlip) {
      if (!rawSlip.startsWith('data:image/')) {
        res.status(400).json({ error: 'Deposit slip must be a valid image file.' });
        return;
      }
      if (rawSlip.length > 2_000_000) {
        res.status(400).json({ error: 'Deposit slip image is too large (max ~1.5MB).' });
        return;
      }
    }

    let formattedBankAccountDetails = '';
    let resolvedBankAccountRecord: ClientWithdrawBankAccount | null = null;

    if (type === 'WITHDRAW' && method === 'BANK') {
      const requestedBankId = String(req.body?.bankAccountId || '').trim();
      const savedList = Array.isArray(acc.savedWithdrawAccounts) ? acc.savedWithdrawAccounts : [];
      if (requestedBankId) {
        const matched = savedList.find((item) => item.id === requestedBankId);
        if (!matched) {
          res.status(400).json({ error: 'Selected saved bank account was not found.' });
          return;
        }
        resolvedBankAccountRecord = matched;
      } else {
        const check = sanitizeClientWithdrawBankInput(req.body);
        if (!check.ok) {
          res.status(400).json({ error: check.error });
          return;
        }
        const shouldSave = req.body?.saveAccount !== false;
        if (shouldSave) {
          resolvedBankAccountRecord = upsertClientWithdrawBankAccount(acc, check.data);
        } else {
          resolvedBankAccountRecord = {
            id: `temp-${Date.now()}`,
            ...check.data,
            createdAt: new Date().toISOString(),
          };
        }
      }
      reference = `${resolvedBankAccountRecord.accountNumber} (${resolvedBankAccountRecord.bankName})`;
      formattedBankAccountDetails = `A/C: ${resolvedBankAccountRecord.accountNumber}\nIFSC: ${resolvedBankAccountRecord.ifscCode}\nName: ${resolvedBankAccountRecord.accountHolder}\nBank: ${resolvedBankAccountRecord.bankName}`;
    } else if (!reference) {
      res.status(400).json({
        error: type === 'DEPOSIT' ? 'Please enter UTR / Transaction Reference.' : 'Please enter UPI ID or Cash counter note.',
      });
      return;
    }

    if (type === 'DEPOSIT') {
      const normalizedUtr = reference.trim().toLowerCase();
      const alreadyApproved = db.dwRequests.some(
        (r) =>
          r.type === 'DEPOSIT' &&
          r.status === 'APPROVED' &&
          String(r.reference || '').trim().toLowerCase() === normalizedUtr
      );
      if (alreadyApproved) {
        res.status(400).json({ error: 'Same UTR used' });
        return;
      }
    }

    const isUsingSavedBankAccount =
      type === 'WITHDRAW' && method === 'BANK' && Boolean(String(req.body?.bankAccountId || '').trim());

    if (type === 'WITHDRAW' && !isUsingSavedBankAccount) {
      const submittedWpw = String(req.body?.withdrawPassword || '');
      if (!acc.withdrawPasswordHash) {
        if (submittedWpw.length < 6) {
          res.status(400).json({
            error: 'Please create a Withdraw Password (minimum 6 characters) when adding a new account.',
          });
          return;
        }
        if (submittedWpw.length > 64) {
          res.status(400).json({ error: 'Withdraw Password must be at most 64 characters.' });
          return;
        }
        acc.withdrawPasswordHash = hashPassword(submittedWpw);
      } else {
        if (!submittedWpw || !verifyPassword(submittedWpw, acc.withdrawPasswordHash)) {
          res.status(400).json({
            error: 'Invalid Withdraw Password. If forgotten, click WhatsApp support to request a reset.',
          });
          return;
        }
      }
    }

    const owningMaster = findClientOwningMaster(acc);
    const connectedDash = owningMaster ? findConnectedDashboardsForMaster(owningMaster.id)[0] : undefined;
    const rawAccountDetails = typeof req.body?.accountDetails === 'string' ? req.body.accountDetails.trim() : '';
    const nowIso = new Date().toISOString();
    const reqItem: DepositWithdrawRequest = {
      id: `dw-${Date.now()}`,
      userId: acc.id,
      username: acc.username,
      branchId: connectedDash?.id || acc.parentId || 'acc-sdm-root',
      branchName: connectedDash?.branchName || acc.branchName,
      type,
      amount,
      method,
      reference,
      ...(type === 'WITHDRAW'
        ? {
            accountDetails: formattedBankAccountDetails || rawAccountDetails || reference,
            chipsDeductedOnRequest: true,
          }
        : {}),
      sourceMode: 'CLIENT',
      addedBy: acc.username,
      ...(type === 'DEPOSIT' && rawSlip ? { slipImage: rawSlip } : {}),
      ...(type === 'DEPOSIT' && selectedPaymentAccount?.id ? { paymentAccountId: selectedPaymentAccount.id } : {}),
      status: 'PENDING',
      createdAt: nowIso,
    };

    if (type === 'WITHDRAW') {
      acc.chips = Math.round((acc.chips - amount) * 100) / 100;
      db.ledger.unshift({
        id: `led-${Date.now()}-whold`,
        accountId: acc.id,
        username: acc.username,
        type: 'WITHDRAW',
        credit: 0,
        debit: amount,
        balanceAfter: acc.chips,
        remark: `Withdraw Request Hold (${method} · ${reference}) · Pending Approval [${reqItem.id}]`,
        counterparty: connectedDash?.username || owningMaster?.username || 'SYSTEM',
        createdAt: nowIso,
      });
    }

    db.dwRequests.unshift(reqItem);
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: acc.id,
      username: acc.username,
      action: `${type}_REQUEST`,
      detail: `${type} request of ${amount} via ${method} (${reference})${type === 'WITHDRAW' ? ' · Points deducted immediately on request' : ''}${rawSlip ? ' · Slip attached' : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: reqItem.createdAt,
    });
    saveDatabase();
    res.json({
      request: reqItem,
      dwRequests: db.dwRequests.filter((r) => r.userId === acc.id),
      savedWithdrawAccounts: acc.savedWithdrawAccounts || [],
      account: toPublicAccount(acc),
    });
  });

  // Client Sportsbook Bet placement
  app.post('/api/client/bets', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Betting is currently locked on your account.' });
      return;
    }

    const requestId = String(req.body?.requestId || req.headers['x-idempotency-key'] || '').trim().slice(0, 80);
    const dupPayload = hasDuplicateRequestId(acc.id, requestId);
    if (dupPayload) {
      res.json(dupPayload);
      return;
    }

    const matchId = String(req.body?.matchId || '');
    const runnerName = String(req.body?.runnerName || '');
    const side = req.body?.side === 'LAY' ? 'LAY' : 'BACK';
    const marketType = req.body?.marketType === 'BM' ? 'BM' : req.body?.marketType === 'FANCY' ? 'FANCY' : 'MO';
    const odds = Number(req.body?.odds);
    const stake = Number(req.body?.stake);

    if (!matchId || !runnerName || !Number.isFinite(odds) || odds <= 1 || !Number.isFinite(stake) || stake <= 0) {
      res.status(400).json({ error: 'Valid match, runner, odds (>1.01), and stake required.' });
      return;
    }

    const match = db.matches.find((m) => m.id === matchId);
    if (!match || match.betLocked) {
      res.status(400).json({ error: 'Market is suspended or locked.' });
      return;
    }

    if (!acc.enabledSports.includes(match.sport)) {
      res.status(403).json({ error: `This game is not enabled on your ID.` });
      return;
    }

    const requestedMarketId = String(req.body?.marketId || '').trim().slice(0, 64);
    const normalizedRunnerInput = runnerName.replace(/\s+/g, ' ').trim();
    const runnerNameLower = normalizedRunnerInput.toLowerCase();
    const extraMarketMatch = requestedMarketId
      ? (match.extraMarkets || []).find((em) => String(em.id || '').trim() === requestedMarketId)
      : undefined;
    const extraMatchedRunner = extraMarketMatch?.runners.find(
      (r) => r.name.replace(/\s+/g, ' ').toLowerCase().trim() === runnerNameLower
    );
    const matchedRunnerObj =
      extraMatchedRunner ||
      (requestedMarketId && match.miniBmMarketId && requestedMarketId === match.miniBmMarketId
        ? (match.miniBmRunners || []).find((r) => r.name.replace(/\s+/g, ' ').toLowerCase().trim() === runnerNameLower)
        : undefined) ||
      (requestedMarketId && match.tossMarketId && requestedMarketId === match.tossMarketId
        ? (match.tossRunners || []).find((r) => r.name.replace(/\s+/g, ' ').toLowerCase().trim() === runnerNameLower)
        : undefined) ||
      (marketType === 'BM'
        ? [
            ...(match.bmRunners || []),
            ...(match.miniBmRunners || []),
            ...(match.tossRunners || []),
            ...(match.runners || []),
          ].find((r) => r.name.replace(/\s+/g, ' ').toLowerCase().trim() === runnerNameLower)
        : marketType === 'MO'
          ? (match.runners || []).find((r) => r.name.replace(/\s+/g, ' ').toLowerCase().trim() === runnerNameLower)
          : undefined);
    const canonicalRunnerName =
      marketType === 'FANCY'
        ? normalizedRunnerInput || runnerName
        : matchedRunnerObj?.name?.replace(/\s+/g, ' ').trim() || normalizedRunnerInput || runnerName;
    const matchedFancyObj =
      marketType === 'FANCY'
        ? (match.fancyLines || []).find((fl) => {
            if (requestedMarketId && String(fl.id || '').trim() === requestedMarketId) return true;
            const fInfo = extractFancySessionInfo(runnerName);
            return (
              fl.title.toUpperCase().trim() === fInfo.sessionKey ||
              fl.title.toUpperCase().trim() === runnerName.toUpperCase().trim()
            );
          })
        : undefined;

    const resolveLimitPair = (): { min?: number; max?: number } => {
      if (marketType === 'FANCY') {
        return { min: matchedFancyObj?.min, max: matchedFancyObj?.max };
      }
      if (extraMarketMatch) {
        return { min: extraMarketMatch.min, max: extraMarketMatch.max };
      }
      if (requestedMarketId && match.miniBmMarketId && requestedMarketId === match.miniBmMarketId) {
        return { min: match.miniBmMin, max: match.miniBmMax };
      }
      if (requestedMarketId && match.tossMarketId && requestedMarketId === match.tossMarketId) {
        return { min: match.tossMin, max: match.tossMax };
      }
      if (marketType === 'BM') {
        return { min: match.bmMin, max: match.bmMax };
      }
      return { min: match.moMin, max: match.moMax };
    };
    const mktLimits = resolveLimitPair();
    const minBetLimit =
      typeof mktLimits.min === 'number' && Number.isFinite(mktLimits.min) && mktLimits.min >= 100
        ? mktLimits.min
        : 100;
    const maxBetLimit =
      typeof mktLimits.max === 'number' && Number.isFinite(mktLimits.max) && mktLimits.max > 0
        ? mktLimits.max
        : 0;
    if (stake < minBetLimit) {
      res.status(400).json({ error: `Minimum bet limit for this market is ${minBetLimit.toLocaleString()}.` });
      return;
    }
    if (maxBetLimit > 0 && stake > maxBetLimit) {
      res.status(400).json({ error: `Maximum bet limit for this market is ${maxBetLimit.toLocaleString()}.` });
      return;
    }

    const potentialProfit = side === 'BACK' ? Math.round((odds - 1) * stake * 100) / 100 : stake;
    const liability = side === 'BACK' ? stake : Math.round((odds - 1) * stake * 100) / 100;

    const resolvedMarketId =
      String(
        requestedMarketId ||
          (marketType === 'MO'
            ? match.moMarketId
            : marketType === 'BM'
              ? match.bmMarketId
              : matchedFancyObj?.marketId || matchedFancyObj?.id) ||
          ''
      )
        .trim()
        .slice(0, 64) || undefined;
    const resolvedSelectionId =
      String(req.body?.selectionId || matchedRunnerObj?.selectionId || matchedFancyObj?.id || '')
        .trim()
        .slice(0, 64) || undefined;

    const resolvedMarketTitle =
      String(req.body?.marketTitle || extraMarketMatch?.title || '')
        .trim()
        .slice(0, 120) || undefined;

    const bet: BetRecord = {
      id: `bet-${Date.now()}`,
      userId: acc.id,
      username: acc.username,
      branchName: acc.branchName,
      sport: match.sport,
      matchId: match.id,
      matchTitle: match.title,
      marketType,
      ...(resolvedMarketId ? { marketId: resolvedMarketId } : {}),
      ...(resolvedMarketTitle ? { marketTitle: resolvedMarketTitle } : {}),
      ...(resolvedSelectionId ? { selectionId: resolvedSelectionId } : {}),
      runnerName: canonicalRunnerName,
      side,
      odds,
      stake,
      potentialProfit,
      liability,
      status: 'MATCHED',
      pnl: 0,
      placedAt: new Date().toISOString(),
      ...(requestId ? { requestId } : {}),
    };

    try {
      executeAtomicAccountTx(acc, () => {
        const beforeExp = computeExpectedExposure(acc.id);
        const userTotalBalance = Math.round(((Number(acc.chips) || 0) + Math.max(0, Number(acc.exposure) || 0)) * 100) / 100;
        db.bets.unshift(bet);
        const afterExp = computeExpectedExposure(acc.id);
        const deltaExp = Math.round((afterExp - beforeExp) * 100) / 100;

        const walletCheck = validateWalletForNewBet(userTotalBalance, 0, beforeExp, afterExp);
        if (!walletCheck.allowed || deltaExp > acc.chips + 0.01) {
          throw new Error('Insufficient chip balance for required exposure.');
        }

        acc.chips = walletCheck.remainingAvailableBalance;
        acc.exposure = walletCheck.updatedTotalExposure;
        trackRealMoneyWagerAndUnlockBonus(acc, stake, `Sports Bet (${match.title})`);

        const sportLabel = match.sport.charAt(0).toUpperCase() + match.sport.slice(1);
        const marketLabel = resolvedMarketTitle || (marketType === 'BM' ? 'Bookmaker' : marketType === 'FANCY' ? 'Fancy' : 'Match Odds');
        db.ledger.unshift({
          id: `led-${Date.now()}-bet-${bet.id}`,
          accountId: acc.id,
          username: acc.username,
          type: 'BET_PLACED',
          credit: deltaExp < 0 ? Math.abs(deltaExp) : 0,
          debit: deltaExp > 0 ? deltaExp : 0,
          balanceAfter: acc.chips,
          remark: `${sportLabel} / ${match.title} / ${marketLabel} / ${canonicalRunnerName} (${side} ${stake} @ ${odds})${deltaExp !== 0 ? ' [Escrow]' : ''}`,
          counterparty: 'EXCHANGE_ESCROW',
          createdAt: bet.placedAt,
        });
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place bet.';
      res.status(400).json({ error: msg });
      return;
    }

    saveDatabase();

    const responsePayload = {
      bet,
      account: toPublicAccount(acc),
      bets: db.bets.filter((b) => b.userId === acc.id),
      ledger: db.ledger.filter((l) => l.accountId === acc.id),
    };
    recordProcessedRequestId(acc.id, requestId, responsePayload);
    res.json(responsePayload);
  });

  // Helper: Clear remaining held exposure & credit any pending legacy locked Cash Out profit once the match is turned off / settled
  const creditLockedCashoutBet = (
    bet: BetRecord,
    user: StoredAccount,
    counterparty: string,
    reasonLabel: string,
    now: string
  ): { payout: number; lockedPnl: number; releasedExposure: number } => {
    const grossLockedPnl = Math.max(
      -bet.liability,
      Math.min(bet.potentialProfit, Math.round(Number(bet.cashoutPnl ?? 0) * 100) / 100)
    );
    const commRate = bet.marketType === 'MO' && grossLockedPnl > 0 ? getMatchOddsCommissionPct(user) : 0;
    const commAmt = commRate > 0 ? Math.round(grossLockedPnl * (commRate / 100) * 100) / 100 : 0;
    const lockedPnl = Math.round((grossLockedPnl - commAmt) * 100) / 100;

    const hasSplit =
      typeof bet.cashoutHeldExposure === 'number' || typeof bet.cashoutReleasedNow === 'number';
    const releasedExposure = hasSplit
      ? Math.max(0, Math.round(Number(bet.cashoutHeldExposure ?? 0) * 100) / 100)
      : bet.liability;
    const releasedAlready = hasSplit
      ? Math.max(0, Math.round(Number(bet.cashoutReleasedNow ?? 0) * 100) / 100)
      : 0;
    const rawPendingCredit = hasSplit
      ? Math.max(0, Math.round(Number(bet.cashoutPendingCredit ?? (grossLockedPnl > 0 ? grossLockedPnl : 0)) * 100) / 100)
      : Math.max(0, Math.round((bet.liability + grossLockedPnl) * 100) / 100);
    const payout = Math.max(0, Math.round((rawPendingCredit - commAmt) * 100) / 100);

    user.exposure = Math.max(0, Math.round((user.exposure - releasedExposure) * 100) / 100);
    user.chips = Math.round((user.chips + payout) * 100) / 100;
    user.myPL = Math.round((user.myPL + lockedPnl) * 100) / 100;
    user.settlementBalance = Math.round((user.settlementBalance + lockedPnl) * 100) / 100;
    applyUplinePLFlow(user, grossLockedPnl, { marketType: bet.marketType });

    bet.status = lockedPnl >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST';
    bet.pnl = lockedPnl;
    bet.settledAt = bet.settledAt || now;
    bet.cashoutPayout = Math.round((releasedAlready + payout) * 100) / 100;
    bet.cashoutCredited = true;
    bet.cashoutCreditedAt = now;
    reconcileAccountExposure(user);

    const coSportLabel = bet.sport ? bet.sport.charAt(0).toUpperCase() + bet.sport.slice(1) : 'Sports';
    const coMarketLabel = bet.marketTitle || (bet.marketType === 'BM' ? 'Bookmaker' : bet.marketType === 'FANCY' ? 'Fancy' : 'Match Odds');
    db.ledger.unshift({
      id: `led-${Date.now()}-co-${bet.id}`,
      accountId: user.id,
      username: user.username,
      type: 'BET_SETTLED',
      credit: grossLockedPnl > 0 ? grossLockedPnl : 0,
      debit: grossLockedPnl < 0 ? Math.abs(grossLockedPnl) : 0,
      balanceAfter: Math.round((user.chips + commAmt) * 100) / 100,
      remark: `${coSportLabel} / ${bet.matchTitle} / ${coMarketLabel} / ${bet.runnerName} (Cash Out, ${reasonLabel}, Net P/L: ${grossLockedPnl >= 0 ? `+${grossLockedPnl}` : grossLockedPnl})`,
      counterparty,
      createdAt: now,
    });
    if (commAmt > 0) {
      db.ledger.unshift({
        id: `led-${Date.now()}-coc-${bet.id}`,
        accountId: user.id,
        username: user.username,
        type: 'COMMISSION',
        credit: 0,
        debit: commAmt,
        balanceAfter: user.chips,
        remark: `Diamond Commission (${commRate}% on Match Odds Net Profit +${grossLockedPnl}): -${commAmt}`,
        counterparty,
        createdAt: now,
      });
    }
    return { payout, lockedPnl, releasedExposure };
  };

  // Shared settlement helper for grouped Match Odds (MO) and Bookmaker (BM) markets:
  // Computes gross net P/L, releases exact net exposure difference, and applies Diamond Exchange Commission
  // ONLY on positive Match Odds (MO) net profits (0 commission on losses and 0 commission on BM/Fancy).
  const settleUserMatchMarketGroup = (
    user: StoredAccount,
    groupBets: BetRecord[],
    matchId: string,
    marketType: 'MO' | 'BM',
    winnerRunner: string,
    isVoid: boolean,
    counterparty: string,
    reasonLabel: string,
    now: string
  ): number => {
    if (groupBets.length === 0) return 0;
    const beforeExp = computeExpectedExposure(user.id);
    let grossPnl = 0;

    const parentMatch = db.matches.find((m) => m.id === matchId);
    const titleTeams = parentMatch ? splitDiamondMatchTitleTeams(parentMatch.title) : null;
    const normCmp = (s: string): string => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const stripEBracket = (s: string): string => normCmp(s).replace(/\s*\(e\)\s*$/i, '').trim();
    const allKnownMatchRunners: Array<{ name: string; selectionId?: string }> = parentMatch
      ? [
          ...(parentMatch.runners || []),
          ...(parentMatch.bmRunners || []),
          ...(parentMatch.miniBmRunners || []),
          ...(parentMatch.tossRunners || []),
          ...((parentMatch.extraMarkets || []).flatMap((em) => em.runners || [])),
        ]
      : [];
    const distinctBareNames = new Set(
      allKnownMatchRunners.map((r) => stripEBracket(r.name)).filter(Boolean)
    );
    const bareNameIsUnique = (raw: string): boolean => {
      const bare = stripEBracket(raw);
      if (!bare) return false;
      const matchingOriginals = new Set(
        allKnownMatchRunners.filter((r) => stripEBracket(r.name) === bare).map((r) => normCmp(r.name))
      );
      return matchingOriginals.size <= 1 && distinctBareNames.has(bare);
    };
    const matchRunnerForAlias = (rawName: string): string[] => {
      const candidates = [rawName];
      const trimmed = rawName.trim();
      const mIdx = trimmed.match(/^(?:runner\s*)?([123])$/i);
      if (mIdx && titleTeams) {
        const slot = Number(mIdx[1]);
        const hasThreeRunners = (parentMatch?.runners?.length || 0) === 3;
        if (slot === 1) candidates.push(titleTeams[0]);
        else if (slot === 2) candidates.push(hasThreeRunners ? 'The Draw' : titleTeams[1]);
        else if (slot === 3) candidates.push(titleTeams[1]);
      }
      const normLow = normCmp(trimmed);
      if (normLow === 'draw') candidates.push('the draw');
      else if (normLow === 'the draw') candidates.push('draw');
      const normList = candidates.map((c) => normCmp(c)).filter(Boolean);
      const bare = stripEBracket(rawName);
      if (bare && bare !== normCmp(rawName) && bareNameIsUnique(rawName)) {
        normList.push(bare);
      }
      return Array.from(new Set(normList));
    };
    const winnerCmp = normCmp(winnerRunner);
    const winnerBare = stripEBracket(winnerRunner);
    const winnerCandidatesSet = new Set(matchRunnerForAlias(winnerRunner));
    if (winnerBare && winnerBare !== winnerCmp && bareNameIsUnique(winnerRunner)) {
      winnerCandidatesSet.add(winnerBare);
    }
    if (parentMatch) {
      for (const r of allKnownMatchRunners) {
        const rName = normCmp(r.name);
        const rBare = stripEBracket(r.name);
        const rSid = r.selectionId ? String(r.selectionId).toLowerCase().trim() : '';
        const bareMatched =
          Boolean(winnerBare && rBare === winnerBare && bareNameIsUnique(r.name) && (allKnownMatchRunners.length === 0 || bareNameIsUnique(winnerRunner)));
        if (rName === winnerCmp || bareMatched || (rSid && rSid === winnerCmp)) {
          winnerCandidatesSet.add(rName);
          if (rBare && bareNameIsUnique(r.name)) winnerCandidatesSet.add(rBare);
          if (rSid) winnerCandidatesSet.add(rSid);
          for (const alias of matchRunnerForAlias(r.name)) {
            winnerCandidatesSet.add(alias);
          }
        }
      }
    }

    for (const bet of groupBets) {
      if (isVoid) {
        bet.status = 'VOID';
        bet.pnl = 0;
        bet.cashoutLocked = false;
        bet.settledAt = now;
      } else {
        const betCandidates = matchRunnerForAlias(bet.runnerName);
        if (bet.selectionId) {
          betCandidates.push(String(bet.selectionId).toLowerCase().trim());
        }
        const betBare = stripEBracket(bet.runnerName);
        if (betBare && betBare === winnerBare && bareNameIsUnique(bet.runnerName)) {
          betCandidates.push(betBare);
        }
        const runnerMatched =
          (bet.selectionId && String(bet.selectionId).toLowerCase().trim() === winnerCmp) ||
          betCandidates.some((c) => c === winnerCmp || winnerCandidatesSet.has(c));
        const clientWon =
          (bet.side === 'BACK' && runnerMatched) || (bet.side === 'LAY' && !runnerMatched);
        const bPnl = clientWon ? bet.potentialProfit : -bet.liability;
        bet.status = clientWon ? 'SETTLED_WON' : 'SETTLED_LOST';
        bet.pnl = bPnl;
        bet.settledAt = now;
        grossPnl += bPnl;
      }
    }
    grossPnl = Math.round(grossPnl * 100) / 100;

    const afterExp = computeExpectedExposure(user.id);
    const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
    const releasedExp = Math.max(0, expDelta);
    user.exposure = afterExp;

    const mktSportRaw = parentMatch?.sport || groupBets[0]?.sport || 'sports';
    const mktSportLabel = mktSportRaw.charAt(0).toUpperCase() + mktSportRaw.slice(1);
    const mktTitleLabel =
      groupBets[0]?.marketTitle || (marketType === 'BM' ? 'Bookmaker' : 'Match Odds');
    const mktMatchTitle = parentMatch?.title || groupBets[0]?.matchTitle || matchId;

    if (isVoid) {
      user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
      db.ledger.unshift({
        id: `led-${Date.now()}-void-${matchId}-${marketType}`,
        accountId: user.id,
        username: user.username,
        type: 'BET_SETTLED',
        credit: 0,
        debit: 0,
        balanceAfter: user.chips,
        remark: `${mktSportLabel} / ${mktMatchTitle} / ${mktTitleLabel} / VOID (${reasonLabel})`,
        counterparty,
        createdAt: now,
      });
      return groupBets.length;
    }

    const commRate = marketType === 'MO' && grossPnl > 0 ? getMatchOddsCommissionPct(user) : 0;
    const commAmt = commRate > 0 ? Math.round(grossPnl * (commRate / 100) * 100) / 100 : 0;
    const netClientPnl = Math.round((grossPnl - commAmt) * 100) / 100;

    user.chips = Math.max(0, Math.round((user.chips + expDelta + netClientPnl) * 100) / 100);
    user.myPL = Math.round((user.myPL + netClientPnl) * 100) / 100;
    user.settlementBalance = Math.round((user.settlementBalance + netClientPnl) * 100) / 100;
    applyUplinePLFlow(user, grossPnl, { marketType });

    const formatGroupPlayedSummary = (betsList: BetRecord[], isBm: boolean): string => {
      if (betsList.length === 0) return '';
      const fmtRate = (b: BetRecord) => {
        const isToss = String(b.marketTitle || '').toUpperCase().includes('TOSS');
        if (isBm && !isToss && Number.isFinite(b.odds) && b.odds > 1) {
          const bhav = Math.round((b.odds - 1) * 1000) / 10;
          return Number.isInteger(bhav) ? String(bhav) : bhav.toFixed(1);
        }
        return String(Math.round(b.odds * 100) / 100);
      };
      if (betsList.length === 1) {
        const b = betsList[0];
        return ` | ${b.side} ${b.stake} @ ${fmtRate(b)} on ${b.runnerName}`;
      }
      const totalStake = Math.round(betsList.reduce((s, b) => s + (Number(b.stake) || 0), 0) * 100) / 100;
      return ` | ${betsList.length} bets, Stake: ${totalStake}`;
    };
    const playedSummary = formatGroupPlayedSummary(groupBets, marketType === 'BM');

    db.ledger.unshift({
      id: `led-${Date.now()}-stl-${matchId}-${marketType}`,
      accountId: user.id,
      username: user.username,
      type: 'BET_SETTLED',
      credit: grossPnl > 0 ? grossPnl : 0,
      debit: grossPnl < 0 ? Math.abs(grossPnl) : 0,
      balanceAfter: Math.round((user.chips + commAmt) * 100) / 100,
      remark: `${mktSportLabel} / ${mktMatchTitle} / ${mktTitleLabel} / ${winnerRunner}${playedSummary} (${reasonLabel}, Net P/L: ${grossPnl >= 0 ? `+${grossPnl}` : grossPnl})`,
      counterparty,
      createdAt: now,
    });
    if (commAmt > 0) {
      db.ledger.unshift({
        id: `led-${Date.now()}-comm-${matchId}-${marketType}`,
        accountId: user.id,
        username: user.username,
        type: 'COMMISSION',
        credit: 0,
        debit: commAmt,
        balanceAfter: user.chips,
        remark: `Diamond Commission (${commRate}% on Match Odds Net Profit +${grossPnl}): -${commAmt}`,
        counterparty,
        createdAt: now,
      });
    }
    return groupBets.length;
  };

  // Shared Diamond Exchange Multi-Bet Cashout Engine:
  // Computes P&L across ALL open MATCHED/OPEN bets on (matchId, marketType),
  // uses Diamond 2-Way Cashout for 2-runner markets OR 3-Way Cashout (Lay non-min outcomes) for 3+ runner markets,
  // enforces minBetLimit (100), validates live status/odds per leg inside an Atomic Rollback Transaction,
  // supports requestId idempotency, and releases freed exposure immediately to main chips.
  const executeDiamondMarketCashout = (
    acc: StoredAccount,
    matchId: string,
    marketType: 'MO' | 'BM',
    options?: {
      requestId?: string;
      expectedBets?: Array<{ selectionId?: string; type?: string; odds?: number }>;
    }
  ):
    | {
        ok: false;
        status: number;
        error: string;
        code?: string;
      }
    | {
        ok: true;
        payload: Record<string, unknown>;
      } => {
    const requestId = String(options?.requestId || '').trim().slice(0, 80);
    const dupPayload = hasDuplicateRequestId(acc.id, requestId);
    if (dupPayload) {
      return { ok: true, payload: dupPayload };
    }

    const match = db.matches.find((m) => m.id === matchId);
    if (!match || match.betLocked) {
      return { ok: false, status: 400, error: 'Market is suspended or locked for cashout.' };
    }

    const openBets = db.bets.filter(
      (b) =>
        b.userId === acc.id &&
        b.matchId === matchId &&
        b.marketType === marketType &&
        (b.status === 'MATCHED' || b.status === 'OPEN') &&
        !b.cashoutLocked &&
        !isDistinctSubMarketBetRecord(b, db.matches)
    );
    if (openBets.length === 0) {
      return { ok: false, status: 400, error: 'No eligible open bets to cash out on this market.' };
    }

    const sourceRunners =
      marketType === 'BM' && match.bmRunners && match.bmRunners.length > 0
        ? match.bmRunners
        : match.runners || [];

    const runnerNames = getMarketRunnerNamesFromMatches(matchId, marketType, openBets, db.matches);
    if (runnerNames.length < 2) {
      return { ok: false, status: 400, error: 'Market runners unavailable for cash out.' };
    }

    const pnlByRunner = new Map<string, number>();
    for (const rName of runnerNames) {
      let pnl = 0;
      for (const b of openBets) {
        const won =
          (b.side === 'BACK' && b.runnerName === rName) ||
          (b.side === 'LAY' && b.runnerName !== rName);
        pnl += won ? b.potentialProfit : -b.liability;
      }
      pnlByRunner.set(rName, Math.round(pnl * 100) / 100);
    }

    const minBetLimit = 100;
    const minP = Math.min(...runnerNames.map((n) => pnlByRunner.get(n) ?? 0));
    const maxP = Math.max(...runnerNames.map((n) => pnlByRunner.get(n) ?? 0));
    if (Math.abs(maxP - minP) < 1) {
      return { ok: false, status: 400, error: 'Book is already balanced.', code: 'BALANCED' };
    }

    const now = new Date().toISOString();
    const plannedLegs: Array<{ runnerName: string; side: 'BACK' | 'LAY'; odds: number; stake: number }> = [];
    let cashoutAction = '';
    let hedgeOddsUsed = 0;
    let totalHedgeStake = 0;
    let equalPnl = 0;

    if (runnerNames.length === 2) {
      const teamAName = runnerNames[0];
      const profitIfTeamAWins = pnlByRunner.get(teamAName) ?? 0;
      const profitIfTeamBWins = pnlByRunner.get(runnerNames[1]) ?? 0;
      const runnerA = sourceRunners.find((r) => r.name === teamAName);
      const liveBackA = runnerA && runnerA.backPrice > 1 ? runnerA.backPrice : 0;
      const liveLayA = runnerA && runnerA.layPrice > 1 ? runnerA.layPrice : 0;

      const calc = calculateDiamondCashout(
        profitIfTeamAWins,
        profitIfTeamBWins,
        liveBackA,
        liveLayA,
        minBetLimit
      );
      if (!calc.available) {
        return {
          ok: false,
          status: 400,
          error: calc.reason || 'Cashout unavailable right now.',
          code: calc.belowMinLimit ? 'MIN_LIMIT' : calc.noOdds ? 'NO_ODDS' : 'BALANCED',
        };
      }
      const side: 'BACK' | 'LAY' = calc.action === 'LAY_TEAM_A' ? 'LAY' : 'BACK';
      plannedLegs.push({ runnerName: teamAName, side, odds: calc.odds!, stake: calc.stake! });
      cashoutAction = calc.action!;
      hedgeOddsUsed = calc.odds!;
      totalHedgeStake = calc.stake!;
      equalPnl = calc.cashoutValue!;
    } else {
      // 3-Way (or N-Way) Market Cashout: place simultaneous LAY bets on all outcomes with currentPL > minPL + 0.5
      const outcomes = runnerNames.map((rName) => {
        const rObj = sourceRunners.find((r) => r.name === rName);
        return {
          id: rName,
          currentPL: pnlByRunner.get(rName) ?? 0,
          liveLayOdds: rObj && rObj.layPrice > 1 ? rObj.layPrice : 0,
        };
      });
      const calc3 = calculateThreeWayCashout(outcomes, minBetLimit);
      if (!calc3.available || !calc3.betsToPlace) {
        return {
          ok: false,
          status: 400,
          error: calc3.reason || '3-Way Cashout unavailable right now.',
          code: calc3.belowMinLimit ? 'MIN_LIMIT' : calc3.noOdds ? 'NO_ODDS' : 'BALANCED',
        };
      }
      for (const leg of calc3.betsToPlace) {
        plannedLegs.push({
          runnerName: leg.selectionId,
          side: 'LAY',
          odds: leg.odds,
          stake: leg.stake,
        });
        totalHedgeStake = Math.round((totalHedgeStake + leg.stake) * 100) / 100;
        if (!hedgeOddsUsed) hedgeOddsUsed = leg.odds;
      }
      cashoutAction = plannedLegs.length > 1 ? 'THREE_WAY_LAY' : 'LAY_HEDGE';
      equalPnl = calc3.cashoutValue!;
    }

    const beforeExp = computeExpectedExposure(acc.id);
    const beforeGroupExp = computeMoBmGroupExposure(matchId, marketType, openBets, db.matches);
    const expectedList = Array.isArray(options?.expectedBets) ? options!.expectedBets! : [];

    let placedHedgeBets: BetRecord[] = [];
    let deltaExp = 0;

    try {
      executeAtomicAccountTx(acc, () => {
        const userTotalBalance = Math.round(((Number(acc.chips) || 0) + (Number(acc.exposure) || 0)) * 100) / 100;
        const legsBuilt: BetRecord[] = [];

        // Per-leg live validation + atomic insertion (rolls back ALL legs if ANY leg fails)
        for (let i = 0; i < plannedLegs.length; i++) {
          const leg = plannedLegs[i];
          const liveMatch = db.matches.find((m) => m.id === matchId);
          if (!liveMatch || liveMatch.betLocked) {
            throw new Error(`Market suspended while placing cashout bet #${i + 1}. Rolled back.`);
          }
          const liveList =
            marketType === 'BM' && liveMatch.bmRunners && liveMatch.bmRunners.length > 0
              ? liveMatch.bmRunners
              : liveMatch.runners || [];
          const liveRunner = liveList.find((r) => r.name === leg.runnerName);
          if (!liveRunner || liveRunner.suspended) {
            throw new Error(`Market suspended for ${leg.runnerName} at leg #${i + 1}. Rolled back.`);
          }
          const currentMarketOdds = leg.side === 'LAY' ? liveRunner.layPrice : liveRunner.backPrice;
          if (!currentMarketOdds || currentMarketOdds <= 1) {
            throw new Error(`Live ${leg.side} odds unavailable for ${leg.runnerName}. Rolled back.`);
          }
          const expBet = expectedList.find(
            (eb) =>
              eb &&
              String(eb.selectionId || '').trim().toLowerCase() === leg.runnerName.toLowerCase() &&
              (!eb.type || String(eb.type).toUpperCase() === leg.side)
          );
          if (expBet && Number(expBet.odds) > 1) {
            const quotedOdds = Number(expBet.odds);
            if (leg.side === 'LAY' && currentMarketOdds > quotedOdds + 0.02) {
              throw new Error(`Odds changed for ${leg.runnerName} (${quotedOdds} → ${currentMarketOdds}). Rolled back.`);
            }
            if (leg.side === 'BACK' && currentMarketOdds < quotedOdds - 0.02) {
              throw new Error(`Odds changed for ${leg.runnerName} (${quotedOdds} → ${currentMarketOdds}). Rolled back.`);
            }
          }

          const pot =
            leg.side === 'BACK' ? Math.round((leg.odds - 1) * leg.stake * 100) / 100 : leg.stake;
          const liab =
            leg.side === 'BACK' ? leg.stake : Math.round((leg.odds - 1) * leg.stake * 100) / 100;

          const hedgeBet: BetRecord = {
            id: `bet-co-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
            userId: acc.id,
            username: acc.username,
            branchName: acc.branchName,
            sport: match.sport,
            matchId,
            matchTitle: match.title,
            marketType,
            runnerName: leg.runnerName,
            side: leg.side,
            odds: leg.odds,
            stake: leg.stake,
            potentialProfit: pot,
            liability: liab,
            status: 'MATCHED',
            pnl: 0,
            placedAt: now,
            isCashoutHedge: true,
            ...(requestId && i === 0 ? { requestId } : {}),
          };
          db.bets.unshift(hedgeBet);
          legsBuilt.push(hedgeBet);
        }

        const afterExp = computeExpectedExposure(acc.id);
        deltaExp = Math.round((afterExp - beforeExp) * 100) / 100;
        const walletCheck = validateWalletForNewBet(userTotalBalance, 0, beforeExp, afterExp);
        if (!walletCheck.allowed || deltaExp > acc.chips + 0.05) {
          throw new Error('Insufficient chip balance for required cashout hedge exposure.');
        }

        acc.chips = walletCheck.remainingAvailableBalance;
        acc.exposure = walletCheck.updatedTotalExposure;
        placedHedgeBets = legsBuilt;

        reconcileAccountExposure(acc);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cashout transaction rolled back.';
      return { ok: false, status: 400, error: msg, code: 'ROLLED_BACK' };
    }

    const allMarketBetsNow = db.bets.filter(
      (b) =>
        b.userId === acc.id &&
        b.matchId === matchId &&
        b.marketType === marketType &&
        (b.status === 'MATCHED' || b.status === 'OPEN') &&
        !b.cashoutLocked &&
        !isDistinctSubMarketBetRecord(b, db.matches)
    );
    const afterGroupExp = computeMoBmGroupExposure(matchId, marketType, allMarketBetsNow, db.matches);
    const releasedNow = Math.max(0, Math.round((beforeGroupExp - afterGroupExp) * 100) / 100);
    const commRate = marketType === 'MO' && equalPnl > 0 ? getMatchOddsCommissionPct(acc) : 0;
    const estCommission = commRate > 0 ? Math.round(equalPnl * (commRate / 100) * 100) / 100 : 0;
    const netEstimatedPnl = Math.round((equalPnl - estCommission) * 100) / 100;

    const updatedPnlByRunner = new Map<string, number>();
    for (const rName of runnerNames) {
      let pnl = 0;
      for (const b of allMarketBetsNow) {
        const won =
          (b.side === 'BACK' && b.runnerName === rName) ||
          (b.side === 'LAY' && b.runnerName !== rName);
        pnl += won ? b.potentialProfit : -b.liability;
      }
      updatedPnlByRunner.set(rName, Math.round(pnl * 100) / 100);
    }

    saveDatabase();

    const payload = {
      ok: true,
      equalized: true,
      bookBalanced: true,
      marketType,
      matchId,
      action: cashoutAction,
      odds: hedgeOddsUsed,
      stake: totalHedgeStake,
      betsCashedOut: openBets.length,
      hedgeBetsPlaced: placedHedgeBets.length,
      cashoutPnl: equalPnl,
      cashoutValue: equalPnl,
      commissionPct: commRate,
      estimatedCommission: estCommission,
      netEstimatedPnl,
      heldExposure: afterGroupExp,
      releasedNow,
      pendingCreditAtMatchOff: equalPnl > 0 ? netEstimatedPnl : 0,
      pnlByRunner: Object.fromEntries(updatedPnlByRunner),
      account: toPublicAccount(acc),
      bets: db.bets.filter((b) => b.userId === acc.id),
      ledger: db.ledger.filter((l) => l.accountId === acc.id),
    };
    recordProcessedRequestId(acc.id, requestId, payload);

    return { ok: true, payload };
  };

  app.post('/api/client/bets/:id/cashout', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Betting is currently locked on your account.' });
      return;
    }

    const bet = db.bets.find((b) => b.id === req.params.id && b.userId === acc.id);
    if (!bet || (bet.status !== 'MATCHED' && bet.status !== 'OPEN')) {
      res.status(400).json({ error: 'Open matched bet not found.' });
      return;
    }
    if (bet.cashoutLocked) {
      res.status(400).json({ error: 'Cash Out is already locked for this bet. Final settlement happens after the match ends.' });
      return;
    }
    if (bet.marketType === 'FANCY' || bet.marketType === 'CASINO') {
      res.status(400).json({ error: 'Cash Out is available on Match Odds & Bookmaker bets only.' });
      return;
    }

    const requestId = String(req.body?.requestId || req.headers['x-idempotency-key'] || '').trim();
    const result = executeDiamondMarketCashout(acc, bet.matchId, bet.marketType === 'BM' ? 'BM' : 'MO', { requestId });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result.payload);
  });

  // Diamond Exchange Multi-Bet Cash Out (2-Way & 3-Way atomic rollback engine)
  app.post('/api/client/matches/:matchId/cashout-market', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Betting is currently locked on your account.' });
      return;
    }
    const matchId = String(req.params.matchId || '').trim();
    const rawMt = String(req.body?.marketType || 'MO').toUpperCase();
    if (rawMt === 'FANCY' || rawMt === 'CASINO') {
      res.status(400).json({ error: 'Cash Out is available only on Match Odds & Bookmaker markets (not Fancy/Session).' });
      return;
    }
    const marketType: 'MO' | 'BM' = rawMt === 'BM' ? 'BM' : 'MO';
    const requestId = String(req.body?.requestId || req.headers['x-idempotency-key'] || '').trim();
    const expectedBets = Array.isArray(req.body?.expectedBets) ? req.body.expectedBets : undefined;
    const result = executeDiamondMarketCashout(acc, matchId, marketType, { requestId, expectedBets });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result.payload);
  });

  // Instant Real-Chip Casino Game Play (Profit -> Client ID; House outcome -> Upline)
  app.post('/api/client/casino/play', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Betting is locked on your account.' });
      return;
    }
    if (!acc.enabledSports.includes('casino')) {
      res.status(403).json({ error: 'Casino is not enabled on your branch.' });
      return;
    }

    const gameId = String(req.body?.gameId || '');
    const selectedOption = String(req.body?.optionLabel || '');
    const stake = Number(req.body?.stake);

    const game = db.casinoGames.find((g) => g.id === gameId && g.enabled);
    if (!game) {
      res.status(404).json({ error: 'Casino game not available.' });
      return;
    }
    const picked = game.options.find((o) => o.label === selectedOption);
    if (!picked) {
      res.status(400).json({ error: 'Invalid bet option.' });
      return;
    }
    if (!Number.isFinite(stake) || stake < game.minBet || stake > game.maxBet) {
      res.status(400).json({ error: `Stake must be between ${game.minBet} and ${game.maxBet}.` });
      return;
    }
    if (stake > acc.chips) {
      res.status(400).json({ error: 'Insufficient chip balance.' });
      return;
    }

    // Cryptographically fair server draw weighted inversely by odds
    const totalWeight = game.options.reduce((s, o) => s + 1 / o.odds, 0);
    const roll = (crypto.randomInt(0, 100000) / 100000) * totalWeight;
    let accW = 0;
    let winningOption = game.options[0];
    for (const opt of game.options) {
      accW += 1 / opt.odds;
      if (roll <= accW) {
        winningOption = opt;
        break;
      }
    }

    const won = winningOption.label === picked.label;
    const profit = won ? Math.round((picked.odds - 1) * stake * 100) / 100 : -stake;
    const payout = won ? Math.round((stake + profit) * 100) / 100 : 0;

    acc.chips = Math.round((acc.chips - stake + payout) * 100) / 100;
    acc.myPL = Math.round((acc.myPL + profit) * 100) / 100;
    acc.settlementBalance = Math.round((acc.settlementBalance + profit) * 100) / 100;

    // Flow house outcome upline (Client profit -> Client ID, opposite -> Upline)
    applyUplinePLFlow(acc, profit);

    const now = new Date().toISOString();
    const bet: BetRecord = {
      id: `cbet-${Date.now()}`,
      userId: acc.id,
      username: acc.username,
      branchName: acc.branchName,
      sport: 'casino',
      matchId: game.id,
      matchTitle: game.title,
      marketType: 'CASINO',
      runnerName: `${picked.label} (Result: ${winningOption.label})`,
      side: 'BACK',
      odds: picked.odds,
      stake,
      potentialProfit: Math.round((picked.odds - 1) * stake * 100) / 100,
      liability: stake,
      status: won ? 'SETTLED_WON' : 'SETTLED_LOST',
      pnl: profit,
      placedAt: now,
    };

    db.bets.unshift(bet);
    db.ledger.unshift({
      id: `led-${Date.now()}`,
      accountId: acc.id,
      username: acc.username,
      type: 'BET_SETTLED',
      credit: won ? profit : 0,
      debit: won ? 0 : stake,
      balanceAfter: acc.chips,
      remark: `${game.title}: Bet ${picked.label} · Winner ${winningOption.label} (${won ? `+${profit}` : `-${stake}`})`,
      counterparty: 'WINZILLA_CASINO',
      createdAt: now,
    });
    saveDatabase();

    res.json({
      won,
      winningLabel: winningOption.label,
      profit,
      account: toPublicAccount(acc),
      bets: db.bets.filter((b) => b.userId === acc.id),
      ledger: db.ledger.filter((l) => l.accountId === acc.id),
    });
  });

  // Admin, Master & Dashboard Overview
  app.get('/api/admin/overview', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const siteSupport = {
      supportPhone: db.supportPhone || '',
      supportWhatsapp: db.supportWhatsapp || '',
      contactWhatsappUrl: db.contactWhatsappUrl || '',
      followWhatsappUrl: db.followWhatsappUrl || '',
      needHelpWhatsappUrl: db.needHelpWhatsappUrl || '',
      instagramUrl: db.instagramUrl || '',
      telegramUrl: db.telegramUrl || '',
      withdrawPasswordResetUrl: db.withdrawPasswordResetUrl || '',
      apkDownloadUrl: db.apkDownloadUrl || '',
    };
    if (caller.mustChangePassword) {
      res.json({
        caller: toPublicAccount(caller),
        mustChangePasswordLocked: true,
        ownerMaster: toPublicAccount(caller),
        uplineNodes: [],
        defaultSessionExpiryMinutes: db.defaultSessionExpiryMinutes ?? 720,
        hasSdmRecoveryKey: Boolean(db.sdmRecoveryHash),
        sessionExpiresAt: req.auth?.exp,
        newsTicker: db.newsTicker,
        siteSupport,
        domainConfig: db.domainConfig || createDefaultDomainConfig(),
        bonusRedeemedEnabled: Boolean(db.bonusRedeemedEnabled),
        affCommEnabled: Boolean(db.affCommEnabled),
        accounts: [],
        gameApis: [],
        casinoGames: [],
        matches: [],
        bets: [],
        ledger: [],
        settlements: [],
        dwRequests: [],
        refillBonusRecords: [],
        history: [],
        plTrends30d: { branches: [], series: [] },
        dbRevision,
      });
      return;
    }
    const expChanged = reconcileAllExposures();
    const uplChanged = reconcileAllUplinePL();
    if (expChanged || uplChanged) {
      saveDatabase();
    }
    const ownerAccount = caller.role === 'DASHBOARD' ? resolveEffectiveOwnerAccount(caller) : caller;
    const visibleIds =
      caller.role === 'SDM'
        ? new Set(db.accounts.map((a) => a.id))
        : caller.role === 'DASHBOARD'
        ? getDescendantIds(ownerAccount.id)
        : getDescendantIds(caller.id);
    if (caller.role === 'DASHBOARD') {
      visibleIds.add(caller.id);
      visibleIds.add(ownerAccount.id);
    }

    // Build upline ancestor chain nodes cleanly so Global Search 3D Upline Card can always display full path
    const uplineAncestorIds = new Set<string>();
    const addAncestors = (acc: StoredAccount) => {
      let curr: StoredAccount | undefined = acc;
      const seen = new Set<string>();
      while (curr && curr.parentId && !seen.has(curr.id)) {
        seen.add(curr.id);
        const parent = db.accounts.find((a) => a.id === curr?.parentId);
        if (!parent) break;
        uplineAncestorIds.add(parent.id);
        curr = parent;
      }
    };
    addAncestors(ownerAccount);
    if (caller.role === 'DASHBOARD') addAncestors(caller);

    const visibleAccounts = db.accounts
      .filter((a) => visibleIds.has(a.id))
      .map((a) => sanitizeAccountForAdmin(a, caller.role));
    const uplineNodes = db.accounts
      .filter((a) => uplineAncestorIds.has(a.id) && !visibleIds.has(a.id))
      .map((a) => {
        const pub = sanitizeAccountForAdmin(a, caller.role);
        return {
          ...pub,
          paymentDetails: undefined,
        };
      });
    const visibleUsernames = new Set(visibleAccounts.map((a) => a.username));

    const isMasterCaller = caller.role === 'SM' || caller.role === 'M' || caller.role === 'BR';
    const primaryDash = caller.role === 'DASHBOARD' ? resolvePrimaryDashboard(caller) : null;
    res.json({
      caller: sanitizeAccountForAdmin(caller, caller.role),
      ownerMaster:
        caller.role === 'DASHBOARD'
          ? sanitizeAccountForAdmin(ownerAccount, caller.role)
          : sanitizeAccountForAdmin(caller, caller.role),
      primaryDashboard: primaryDash ? sanitizeAccountForAdmin(primaryDash, caller.role) : undefined,
      uplineNodes,
      defaultSessionExpiryMinutes: db.defaultSessionExpiryMinutes ?? 720,
      hasSdmRecoveryKey: Boolean(db.sdmRecoveryHash),
      sessionExpiresAt: req.auth?.exp,
      newsTicker: db.newsTicker,
      siteSupport,
      bonusConfig: db.bonusConfig || createDefaultBonusConfig(),
      domainConfig: db.domainConfig || createDefaultDomainConfig(),
      bonusRedeemedEnabled: Boolean(db.bonusRedeemedEnabled),
      affCommEnabled: Boolean(db.affCommEnabled),
      accounts: visibleAccounts,
      gameApis: db.gameApis.map(toPublicGameApi),
      casinoGames: db.casinoGames,
      matches: db.matches,
      bets: db.bets.filter((b) => visibleIds.has(b.userId) || caller.role === 'SDM'),
      ledger: db.ledger.filter((l) => visibleIds.has(l.accountId) || caller.role === 'SDM'),
      settlements: db.settlements.filter((s) => visibleIds.has(s.accountId) || caller.role === 'SDM'),
      dwRequests: isMasterCaller
        ? []
        : db.dwRequests.filter(
            (r) => visibleIds.has(r.userId) || visibleIds.has(r.branchId) || caller.role === 'SDM'
          ),
      refillBonusRecords: (db.refillBonusRecords || []).filter(
        (r) =>
          caller.role === 'SDM' ||
          visibleIds.has(r.clientId) ||
          visibleIds.has(r.branchId) ||
          visibleIds.has(r.dashboardId)
      ),
      history: db.history.filter((h) => visibleUsernames.has(h.username) || caller.role === 'SDM'),
      plTrends30d: buildPLTrends30d(visibleAccounts),
      lastAutoSettlementSummary: db.lastAutoSettlementSummary,
      dbRevision,
    });
  });

  // Unlimited Chips Minting (ADMIN / SDM ONLY)
  app.post('/api/admin/sdm/mint-chips', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can mint unlimited chips.' });
      return;
    }
    const sdm = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!sdm || sdm.isMultiLogin) {
      res.status(403).json({
        error: 'Only Primary Main Admin (SDM) can mint unlimited chips.',
      });
      return;
    }
    const amount = Number(req.body?.amount);
    const targetId = String(req.body?.targetId || sdm.id);
    const target = db.accounts.find((a) => a.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'Target account not found.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Mint amount must be positive.' });
      return;
    }

    target.chips = Math.round((target.chips + amount) * 100) / 100;
    target.creditLimit = Math.max(target.creditLimit, target.chips);
    const now = new Date().toISOString();

    db.ledger.unshift({
      id: `led-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      type: 'MINT',
      credit: amount,
      debit: 0,
      balanceAfter: target.chips,
      remark: `Unlimited Admin Chip Mint (+${amount.toLocaleString()})`,
      counterparty: sdm.username,
      createdAt: now,
    });
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: sdm.id,
      username: sdm.username,
      action: 'UNLIMITED_CHIP_MINT',
      detail: `Minted ${amount.toLocaleString()} chips to ${target.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({ account: toPublicAccount(target) });
  });

  // Process Deposit / Withdraw Request (Approve / Reject) — ONLY DASHBOARD & SDM (Masters Blocked)
  app.post('/api/admin/dw-requests/:id/process', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (caller.role !== 'DASHBOARD') {
      res.status(403).json({
        error: 'Main Admin & Masters have view-only monitoring access. Deposit & Withdraw approvals happen inside the connected Dashboard Desk.',
      });
      return;
    }
    const dwReq = db.dwRequests.find((r) => r.id === req.params.id);
    if (!dwReq || dwReq.status !== 'PENDING') {
      res.status(400).json({ error: 'Pending deposit/withdraw request not found.' });
      return;
    }
    const ownerAccount = resolveEffectiveOwnerAccount(caller);
    const visibleIds = getDescendantIds(ownerAccount.id);
    if (!visibleIds.has(dwReq.userId) && !visibleIds.has(dwReq.branchId)) {
      res.status(403).json({ error: 'Request is outside your connected Master hierarchy.' });
      return;
    }

    const decision = req.body?.decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
    const reason = String(req.body?.reason || '').trim().slice(0, 240);
    const payoutUtr = String(req.body?.payoutUtr || '').trim().slice(0, 80);
    if (decision === 'REJECTED' && !reason) {
      res.status(400).json({ error: 'Please enter the reason for rejection.' });
      return;
    }

    const client = db.accounts.find((a) => a.id === dwReq.userId);
    if (!client) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }

    const branchAccount =
      db.accounts.find((a) => a.id === dwReq.branchId) ||
      db.accounts.find((a) => a.id === client.parentId) ||
      ownerAccount;
    const poolAccount = resolveClientPoolAccount(caller, branchAccount);

    const now = new Date().toISOString();
    const resolvedReason =
      reason || (decision === 'APPROVED' ? 'Verified & Approved' : 'Rejected by Dashboard Desk');

    let refillBonusResult: ReturnType<typeof applyRefillBonusIfEnabled> | null = null;
    if (decision === 'APPROVED') {
      if (dwReq.type === 'DEPOSIT') {
        const normalizedUtr = String(dwReq.reference || '').trim().toLowerCase();
        if (normalizedUtr) {
          const alreadyApproved = db.dwRequests.some(
            (r) =>
              r.id !== dwReq.id &&
              r.type === 'DEPOSIT' &&
              r.status === 'APPROVED' &&
              String(r.reference || '').trim().toLowerCase() === normalizedUtr
          );
          if (alreadyApproved) {
            res.status(400).json({ error: 'Same UTR used' });
            return;
          }
        }
        if (poolAccount.chips < dwReq.amount) {
          res.status(400).json({
            error:
              poolAccount.role === 'DASHBOARD'
                ? `Insufficient points in Dashboard ${poolAccount.username} (${poolAccount.chips.toLocaleString()} available). Add points from Master ${ownerAccount.username}.`
                : `Insufficient chips in ${poolAccount.username} (${poolAccount.role}) balance (${poolAccount.chips.toLocaleString()} available).`,
          });
          return;
        }
        poolAccount.chips = Math.round((poolAccount.chips - dwReq.amount) * 100) / 100;
        db.ledger.unshift({
          id: `led-${Date.now()}-mdep`,
          accountId: poolAccount.id,
          username: poolAccount.username,
          type: 'DEPOSIT',
          credit: 0,
          debit: dwReq.amount,
          balanceAfter: poolAccount.chips,
          remark: `Deposit Approved to Client ${client.username} (${dwReq.method} · ${dwReq.reference}) · ${resolvedReason}`,
          counterparty: client.username,
          createdAt: now,
        });
        client.chips = Math.round((client.chips + dwReq.amount) * 100) / 100;
        db.ledger.unshift({
          id: `led-${Date.now()}`,
          accountId: client.id,
          username: client.username,
          type: 'DEPOSIT',
          credit: dwReq.amount,
          debit: 0,
          balanceAfter: client.chips,
          remark: `Deposit Approved (${dwReq.method} · ${dwReq.reference}) · ${resolvedReason}`,
          counterparty: poolAccount.username,
          createdAt: now,
        });
        refillBonusResult = applyRefillBonusIfEnabled({
          client,
          branchAccount,
          poolAccount,
          dwRequest: dwReq,
          processedBy: caller.username,
          now,
        });
      } else {
        if (dwReq.chipsDeductedOnRequest) {
          const holdEntry = db.ledger.find(
            (l) => l.accountId === client.id && l.remark.includes(`[${dwReq.id}]`)
          );
          if (holdEntry) {
            holdEntry.remark = `Withdraw Approved (${dwReq.method} · ${payoutUtr || dwReq.reference}) · ${resolvedReason}`;
            holdEntry.counterparty = poolAccount.username;
          }
        } else {
          if (client.chips < dwReq.amount) {
            res.status(400).json({ error: 'Client no longer has sufficient available chips to withdraw.' });
            return;
          }
          client.chips = Math.round((client.chips - dwReq.amount) * 100) / 100;
          db.ledger.unshift({
            id: `led-${Date.now()}`,
            accountId: client.id,
            username: client.username,
            type: 'WITHDRAW',
            credit: 0,
            debit: dwReq.amount,
            balanceAfter: client.chips,
            remark: `Withdraw Approved (${dwReq.method} · ${payoutUtr || dwReq.reference}) · ${resolvedReason}`,
            counterparty: poolAccount.username,
            createdAt: now,
          });
        }
        poolAccount.chips = Math.round((poolAccount.chips + dwReq.amount) * 100) / 100;
        if (payoutUtr) dwReq.payoutUtr = payoutUtr;
        db.ledger.unshift({
          id: `led-${Date.now()}-mwdr`,
          accountId: poolAccount.id,
          username: poolAccount.username,
          type: 'WITHDRAW',
          credit: dwReq.amount,
          debit: 0,
          balanceAfter: poolAccount.chips,
          remark: `Approved Client Withdraw from ${client.username} (${dwReq.method} · ${payoutUtr || dwReq.reference}) · ${resolvedReason}`,
          counterparty: client.username,
          createdAt: now,
        });
      }
    } else if (dwReq.type === 'DEPOSIT') {
      dwReq.removedBy = caller.username;
      dwReq.removedAt = now;
    } else if (dwReq.type === 'WITHDRAW' && dwReq.chipsDeductedOnRequest) {
      client.chips = Math.round((client.chips + dwReq.amount) * 100) / 100;
      const holdEntry = db.ledger.find(
        (l) => l.accountId === client.id && l.remark.includes(`[${dwReq.id}]`)
      );
      if (holdEntry) {
        holdEntry.remark = `Withdraw Request Rejected (${dwReq.method} · ${dwReq.reference}) · ${resolvedReason}`;
      }
      db.ledger.unshift({
        id: `led-${Date.now()}-wref`,
        accountId: client.id,
        username: client.username,
        type: 'WITHDRAW',
        credit: dwReq.amount,
        debit: 0,
        balanceAfter: client.chips,
        remark: `Withdraw Rejected Refund (${dwReq.method} · ${dwReq.reference}) · ${resolvedReason}`,
        counterparty: poolAccount.username,
        createdAt: now,
      });
    }

    dwReq.status = decision;
    dwReq.decisionReason = resolvedReason;
    dwReq.processedBy = caller.username;
    dwReq.processedAt = now;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: `DW_${decision}`,
      detail: `${decision} ${dwReq.type} of ${dwReq.amount.toLocaleString()} for ${client.username} (${resolvedReason})`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({
      request: dwReq,
      callerAccount: sanitizeAccountForAdmin(caller, caller.role),
      poolAccount: sanitizeAccountForAdmin(poolAccount, caller.role),
      clientAccount: sanitizeAccountForAdmin(client, caller.role),
      refillBonus: refillBonusResult || undefined,
    });
  });

  // Dashboard UTR Form: Instant Approved Deposit against Verified UTR (uses connected Master pool)
  app.post('/api/admin/dw-requests/manual-utr', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only the connected Dashboard Desk can submit UTR deposits.' });
      return;
    }
    const ownerAccount = resolveEffectiveOwnerAccount(caller);
    const visibleIds = getDescendantIds(ownerAccount.id);

    const targetInput = String(req.body?.clientId || req.body?.username || '').trim();
    const client = db.accounts.find(
      (a) =>
        a.role === 'CLIENT' &&
        (a.id === targetInput || a.username.toLowerCase() === targetInput.toLowerCase())
    );
    if (!client || !visibleIds.has(client.id)) {
      res.status(404).json({ error: 'Client not found under your connected Master.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const method = ['UPI', 'BANK', 'CASH'].includes(req.body?.method)
      ? (req.body.method as 'UPI' | 'BANK' | 'CASH')
      : 'BANK';
    const utrNumber = String(req.body?.utrNumber || '').trim();
    const remark = String(req.body?.remark || '').trim().slice(0, 200);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Deposit amount must be positive.' });
      return;
    }
    if (method !== 'CASH' && !utrNumber) {
      res.status(400).json({ error: 'Please enter the UTR Number.' });
      return;
    }
    if (method !== 'CASH' && utrNumber) {
      const normalizedUtr = utrNumber.trim().toLowerCase();
      const alreadyApproved = db.dwRequests.some(
        (r) =>
          r.type === 'DEPOSIT' &&
          r.status === 'APPROVED' &&
          String(r.reference || '').trim().toLowerCase() === normalizedUtr
      );
      if (alreadyApproved) {
        res.status(400).json({ error: 'Same UTR used' });
        return;
      }
    }

    const clientParent = client.parentId ? db.accounts.find((a) => a.id === client.parentId) : undefined;
    const poolAccount = resolveClientPoolAccount(caller, clientParent || ownerAccount);
    if (poolAccount.chips < amount) {
      res.status(400).json({
        error:
          poolAccount.role === 'DASHBOARD'
            ? `Insufficient points in Dashboard ${poolAccount.username} (${poolAccount.chips.toLocaleString()} available). Add points from Master ${ownerAccount.username}.`
            : `Insufficient chips in ${poolAccount.username} balance (${poolAccount.chips.toLocaleString()} available).`,
      });
      return;
    }

    const now = new Date().toISOString();
    const refText = utrNumber || `CASH-${Date.now().toString().slice(-6)}`;
    const reasonText = remark || (method === 'CASH' ? 'Cash Settlement Deposit' : 'UTR Form Deposit Credited');

    poolAccount.chips = Math.round((poolAccount.chips - amount) * 100) / 100;
    client.chips = Math.round((client.chips + amount) * 100) / 100;

    const reqItem: DepositWithdrawRequest = {
      id: `dw-${Date.now()}`,
      userId: client.id,
      username: client.username,
      branchId: poolAccount.id,
      branchName: poolAccount.branchName,
      type: 'DEPOSIT',
      amount,
      method,
      reference: refText,
      sourceMode: method === 'CASH' ? 'MANUAL' : 'UTR_FORM',
      addedBy: caller.username,
      status: 'APPROVED',
      decisionReason: reasonText,
      processedBy: caller.username,
      createdAt: now,
      processedAt: now,
    };

    db.dwRequests.unshift(reqItem);
    db.ledger.unshift({
      id: `led-${Date.now()}-mdep`,
      accountId: poolAccount.id,
      username: poolAccount.username,
      type: 'DEPOSIT',
      credit: 0,
      debit: amount,
      balanceAfter: poolAccount.chips,
      remark: `${method === 'CASH' ? 'Cash Settlement' : 'UTR Form'} Deposit to ${client.username} (${refText}) · ${reasonText}`,
      counterparty: client.username,
      createdAt: now,
    });
    db.ledger.unshift({
      id: `led-${Date.now()}-cdep`,
      accountId: client.id,
      username: client.username,
      type: 'DEPOSIT',
      credit: amount,
      debit: 0,
      balanceAfter: client.chips,
      remark: `${method === 'CASH' ? 'Cash Settlement' : 'UTR Form'} Deposit (${refText}) · ${reasonText}`,
      counterparty: poolAccount.username,
      createdAt: now,
    });
    const refillBonusResult = applyRefillBonusIfEnabled({
      client,
      branchAccount: clientParent || ownerAccount,
      poolAccount,
      dwRequest: reqItem,
      processedBy: caller.username,
      now,
    });
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'MANUAL_UTR_DEPOSIT',
      detail: `${caller.username} credited ${amount.toLocaleString()} to ${client.username} (UTR: ${refText})`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({
      request: reqItem,
      poolAccount: sanitizeAccountForAdmin(poolAccount, caller.role),
      clientAccount: sanitizeAccountForAdmin(client, caller.role),
      refillBonus: refillBonusResult,
    });
  });

  // Dashboard Manual / Cash Withdraw (credits returned chips back into connected Master pool)
  app.post('/api/admin/dw-requests/manual-withdraw', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only the connected Dashboard Desk can process manual withdrawals.' });
      return;
    }
    const ownerAccount = resolveEffectiveOwnerAccount(caller);
    const visibleIds = getDescendantIds(ownerAccount.id);

    const targetInput = String(req.body?.clientId || req.body?.username || '').trim();
    const client = db.accounts.find(
      (a) =>
        a.role === 'CLIENT' &&
        (a.id === targetInput || a.username.toLowerCase() === targetInput.toLowerCase())
    );
    if (!client || !visibleIds.has(client.id)) {
      res.status(404).json({ error: 'Client not found under your connected Master.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const method = ['UPI', 'BANK', 'CASH'].includes(req.body?.method)
      ? (req.body.method as 'UPI' | 'BANK' | 'CASH')
      : 'BANK';
    const accountDetails = String(req.body?.accountDetails || '').trim().slice(0, 240);
    const payoutUtr = String(req.body?.payoutUtr || '').trim().slice(0, 80);
    const remark = String(req.body?.remark || '').trim().slice(0, 200);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Withdraw amount must be positive.' });
      return;
    }
    if (client.chips < amount) {
      res.status(400).json({ error: `Client ${client.username} only has ${client.chips.toLocaleString()} available chips.` });
      return;
    }

    const clientParent = client.parentId ? db.accounts.find((a) => a.id === client.parentId) : undefined;
    const poolAccount = resolveClientPoolAccount(caller, clientParent || ownerAccount);
    const now = new Date().toISOString();
    const reasonText = remark || (method === 'CASH' ? 'Cash Settlement Withdraw' : 'Manual Dashboard Withdraw');

    client.chips = Math.round((client.chips - amount) * 100) / 100;
    poolAccount.chips = Math.round((poolAccount.chips + amount) * 100) / 100;

    const reqItem: DepositWithdrawRequest = {
      id: `dw-${Date.now()}`,
      userId: client.id,
      username: client.username,
      branchId: poolAccount.id,
      branchName: poolAccount.branchName,
      type: 'WITHDRAW',
      amount,
      method,
      reference: payoutUtr || accountDetails || method,
      accountDetails: accountDetails || '-',
      payoutUtr: payoutUtr || undefined,
      sourceMode: 'MANUAL',
      addedBy: caller.username,
      status: 'APPROVED',
      decisionReason: reasonText,
      processedBy: caller.username,
      createdAt: now,
      processedAt: now,
    };

    db.dwRequests.unshift(reqItem);
    db.ledger.unshift({
      id: `led-${Date.now()}-cwdr`,
      accountId: client.id,
      username: client.username,
      type: 'WITHDRAW',
      credit: 0,
      debit: amount,
      balanceAfter: client.chips,
      remark: `${method === 'CASH' ? 'Cash Settlement' : 'Manual'} Withdraw (${payoutUtr || method}) · ${reasonText}`,
      counterparty: poolAccount.username,
      createdAt: now,
    });
    db.ledger.unshift({
      id: `led-${Date.now()}-mwdr`,
      accountId: poolAccount.id,
      username: poolAccount.username,
      type: 'WITHDRAW',
      credit: amount,
      debit: 0,
      balanceAfter: poolAccount.chips,
      remark: `Manual Withdraw from ${client.username} (${payoutUtr || method}) · ${reasonText}`,
      counterparty: client.username,
      createdAt: now,
    });
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'MANUAL_WITHDRAW',
      detail: `${caller.username} withdrew ${amount.toLocaleString()} from ${client.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({
      request: reqItem,
      poolAccount: sanitizeAccountForAdmin(poolAccount, caller.role),
      clientAccount: sanitizeAccountForAdmin(client, caller.role),
    });
  });

  // Remove Pending Deposit UTR (moves to Removed UTR List)
  app.post('/api/admin/dw-requests/:id/remove-utr', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only the connected Dashboard Desk can remove UTR entries.' });
      return;
    }
    const dwReq = db.dwRequests.find((r) => r.id === req.params.id && r.type === 'DEPOSIT' && r.status === 'PENDING');
    if (!dwReq) {
      res.status(404).json({ error: 'Pending deposit UTR entry not found.' });
      return;
    }
    const ownerAccount = resolveEffectiveOwnerAccount(caller);
    const visibleIds = getDescendantIds(ownerAccount.id);
    if (!visibleIds.has(dwReq.userId) && !visibleIds.has(dwReq.branchId)) {
      res.status(403).json({ error: 'UTR entry is outside your connected Master hierarchy.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim().slice(0, 200) || 'UTR removed from pending list';
    const now = new Date().toISOString();
    dwReq.status = 'REJECTED';
    dwReq.decisionReason = reason;
    dwReq.processedBy = caller.username;
    dwReq.processedAt = now;
    dwReq.removedBy = caller.username;
    dwReq.removedAt = now;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'UTR_REMOVED',
      detail: `${caller.username} removed pending UTR ${dwReq.reference} (${dwReq.amount.toLocaleString()})`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({ request: dwReq });
  });

  // Legacy Master/SDM Payment Details route blocked — managed exclusively in Dashboard Desk
  app.patch('/api/admin/payment-details', requireAuth, requireAdminRole, (_req: AuthedRequest, res) => {
    res.status(403).json({
      error: 'Bank / UPI & QR Scanner accounts can only be added or updated from the Dashboard Desk.',
    });
  });

  // Dashboard Desk Payment Accounts CRUD (Bank / UPI / QR Scanner / Min-Max / Active-Inactive)
  app.post('/api/dashboard/payment-accounts', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard Desk can add or update payment accounts.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    const primaryDash = resolvePrimaryDashboard(caller);
    const accountHolder = String(req.body?.accountHolder || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').trim();
    const ifscCode = String(req.body?.ifscCode || '').trim().toUpperCase();
    const bankName = String(req.body?.bankName || '').trim();
    const upiId = String(req.body?.upiId || '').trim();
    const upiName = String(req.body?.upiName || accountHolder || primaryDash.branchName).trim();
    const note = String(req.body?.note || '').trim();
    const scannerImage = typeof req.body?.scannerImage === 'string' ? req.body.scannerImage.trim() : '';
    const minAmount = Number(req.body?.minAmount ?? 100);
    const maxAmount = Number(req.body?.maxAmount ?? 100000);
    const isActive = req.body?.isActive !== false;

    if (!accountHolder) {
      res.status(400).json({ error: 'Account Holder Name is required.' });
      return;
    }
    if (!upiId && !accountNumber && !scannerImage) {
      res.status(400).json({ error: 'Provide at least Bank Account Number, UPI ID, or Scanner QR image.' });
      return;
    }
    if (!Number.isFinite(minAmount) || minAmount < 1) {
      res.status(400).json({ error: 'Min amount must be at least 1.' });
      return;
    }
    if (!Number.isFinite(maxAmount) || maxAmount < minAmount) {
      res.status(400).json({ error: 'Max amount must be greater than or equal to Min amount.' });
      return;
    }
    if (scannerImage) {
      if (!scannerImage.startsWith('data:image/')) {
        res.status(400).json({ error: 'Scanner QR must be a valid image file.' });
        return;
      }
      if (scannerImage.length > 2_000_000) {
        res.status(400).json({ error: 'Scanner QR image is too large (max ~1.5MB).' });
        return;
      }
    }

    const now = new Date().toISOString();
    const newAccount: PaymentAccountDetails = {
      id: `pa-${Date.now()}-${crypto.randomInt(100, 999)}`,
      accountHolder,
      accountNumber,
      ifscCode,
      bankName,
      upiId,
      upiName,
      note,
      scannerImage,
      minAmount: Math.round(minAmount),
      maxAmount: Math.round(maxAmount),
      isActive,
      updatedAt: now,
    };

    if (!Array.isArray(primaryDash.paymentAccounts)) {
      primaryDash.paymentAccounts = [];
    }
    primaryDash.paymentAccounts.unshift(newAccount);

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DASHBOARD_ACCOUNT_ADDED',
      detail: `Added payment account ${bankName || upiId || accountHolder} (${accountNumber || upiId}) on ${primaryDash.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({ paymentAccount: newAccount, paymentAccounts: primaryDash.paymentAccounts });
  });

  app.put('/api/dashboard/payment-accounts/:accountId', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard Desk can update payment accounts.' });
      return;
    }
    const primaryDash = resolvePrimaryDashboard(caller);
    const list = Array.isArray(primaryDash.paymentAccounts) ? primaryDash.paymentAccounts : [];
    const idx = list.findIndex((p) => p.id === req.params.accountId);
    if (idx === -1) {
      res.status(404).json({ error: 'Payment account not found.' });
      return;
    }

    const prev = list[idx];
    const accountHolder = String(req.body?.accountHolder ?? prev.accountHolder).trim();
    const accountNumber = String(req.body?.accountNumber ?? prev.accountNumber).trim();
    const ifscCode = String(req.body?.ifscCode ?? prev.ifscCode).trim().toUpperCase();
    const bankName = String(req.body?.bankName ?? prev.bankName).trim();
    const upiId = String(req.body?.upiId ?? prev.upiId).trim();
    const upiName = String(req.body?.upiName ?? prev.upiName ?? accountHolder).trim();
    const note = String(req.body?.note ?? prev.note ?? '').trim();
    const scannerImage =
      req.body?.scannerImage !== undefined ? String(req.body.scannerImage || '').trim() : prev.scannerImage || '';
    const minAmount = Number(req.body?.minAmount ?? prev.minAmount ?? 100);
    const maxAmount = Number(req.body?.maxAmount ?? prev.maxAmount ?? 100000);
    const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : prev.isActive !== false;

    if (!accountHolder) {
      res.status(400).json({ error: 'Account Holder Name is required.' });
      return;
    }
    if (!upiId && !accountNumber && !scannerImage) {
      res.status(400).json({ error: 'Provide at least Bank Account Number, UPI ID, or Scanner QR image.' });
      return;
    }
    if (!Number.isFinite(minAmount) || minAmount < 1) {
      res.status(400).json({ error: 'Min amount must be at least 1.' });
      return;
    }
    if (!Number.isFinite(maxAmount) || maxAmount < minAmount) {
      res.status(400).json({ error: 'Max amount must be greater than or equal to Min amount.' });
      return;
    }
    if (scannerImage) {
      if (!scannerImage.startsWith('data:image/')) {
        res.status(400).json({ error: 'Scanner QR must be a valid image file.' });
        return;
      }
      if (scannerImage.length > 2_000_000) {
        res.status(400).json({ error: 'Scanner QR image is too large (max ~1.5MB).' });
        return;
      }
    }

    const now = new Date().toISOString();
    const updated: PaymentAccountDetails = {
      ...prev,
      accountHolder,
      accountNumber,
      ifscCode,
      bankName,
      upiId,
      upiName,
      note,
      scannerImage,
      minAmount: Math.round(minAmount),
      maxAmount: Math.round(maxAmount),
      isActive,
      updatedAt: now,
    };
    list[idx] = updated;
    primaryDash.paymentAccounts = list;

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DASHBOARD_ACCOUNT_UPDATED',
      detail: `Updated payment account ${bankName || upiId || accountHolder} (${accountNumber || upiId}) on ${primaryDash.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({ paymentAccount: updated, paymentAccounts: primaryDash.paymentAccounts });
  });

  app.patch('/api/dashboard/payment-accounts/:accountId/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard Desk can toggle payment account status.' });
      return;
    }
    const primaryDash = resolvePrimaryDashboard(caller);
    const list = Array.isArray(primaryDash.paymentAccounts) ? primaryDash.paymentAccounts : [];
    const target = list.find((p) => p.id === req.params.accountId);
    if (!target) {
      res.status(404).json({ error: 'Payment account not found.' });
      return;
    }
    const nextActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : !(target.isActive !== false);
    target.isActive = nextActive;
    target.updatedAt = new Date().toISOString();

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DASHBOARD_ACCOUNT_STATUS',
      detail: `Set payment account ${target.bankName || target.upiId || target.accountHolder} to ${nextActive ? 'ACTIVE' : 'INACTIVE'}`,
      ip: req.ip || '127.0.0.1',
      createdAt: target.updatedAt,
    });
    saveDatabase();
    res.json({ paymentAccount: target, paymentAccounts: list });
  });

  app.delete('/api/dashboard/payment-accounts/:accountId', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'DASHBOARD') {
      res.status(403).json({ error: 'Only Dashboard Desk can delete payment accounts.' });
      return;
    }
    const primaryDash = resolvePrimaryDashboard(caller);
    const list = Array.isArray(primaryDash.paymentAccounts) ? primaryDash.paymentAccounts : [];
    const target = list.find((p) => p.id === req.params.accountId);
    if (!target) {
      res.status(404).json({ error: 'Payment account not found.' });
      return;
    }
    primaryDash.paymentAccounts = list.filter((p) => p.id !== req.params.accountId);

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DASHBOARD_ACCOUNT_DELETED',
      detail: `Deleted payment account ${target.bankName || target.upiId || target.accountHolder} from ${primaryDash.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ paymentAccounts: primaryDash.paymentAccounts });
  });

  // Toggle Free Casino Game Settings
  app.patch('/api/admin/casino-games/:id', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can configure Casino games.' });
      return;
    }
    const game = db.casinoGames.find((g) => g.id === req.params.id);
    if (!game) {
      res.status(404).json({ error: 'Casino game not found.' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') game.enabled = req.body.enabled;
    if (typeof req.body?.freePlayEnabled === 'boolean') game.freePlayEnabled = req.body.freePlayEnabled;
    saveDatabase();
    res.json({ casinoGame: game });
  });

  // Update News Ticker
  app.post('/api/admin/news', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can update exchange news.' });
      return;
    }
    const newsTicker = String(req.body?.newsTicker || '').trim();
    if (!newsTicker) {
      res.status(400).json({ error: 'News ticker cannot be empty.' });
      return;
    }
    db.newsTicker = newsTicker;
    saveDatabase();
    res.json({ newsTicker: db.newsTicker });
  });

  // Main Admin (SDM ONLY): Live Bonus Campaign Config (Saves & publishes live immediately)
  app.get('/api/admin/bonus-config', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can manage live bonus campaigns.' });
      return;
    }
    res.json({ bonusConfig: db.bonusConfig || createDefaultBonusConfig() });
  });

  app.put('/api/admin/bonus-config', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can update live bonus campaigns.' });
      return;
    }
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    const prev = db.bonusConfig || createDefaultBonusConfig();
    const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : prev.enabled;
    const title = String(req.body?.title ?? prev.title).trim().slice(0, 80);
    const subtitle = String(req.body?.subtitle ?? prev.subtitle).trim().slice(0, 220);
    const bonusCode = String(req.body?.bonusCode ?? prev.bonusCode)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
    const bonusMode: 'PERCENT_DEPOSIT' | 'FIXED' =
      req.body?.bonusMode === 'FIXED' ? 'FIXED' : 'PERCENT_DEPOSIT';
    const bonusPercent = Number(req.body?.bonusPercent ?? prev.bonusPercent ?? 0);
    const fixedAmount = Number(req.body?.fixedAmount ?? prev.fixedAmount ?? 0);
    const maxBonusAmount = Number(req.body?.maxBonusAmount ?? prev.maxBonusAmount ?? 0);
    const minDeposit = Number(req.body?.minDeposit ?? prev.minDeposit ?? 0);
    const wagerMultiplier = Number(req.body?.wagerMultiplier ?? prev.wagerMultiplier ?? 1);
    const refillBonusEnabled =
      typeof req.body?.refillBonusEnabled === 'boolean'
        ? req.body.refillBonusEnabled
        : Boolean(prev.refillBonusEnabled);
    const refillBonusPercent = Number(req.body?.refillBonusPercent ?? prev.refillBonusPercent ?? 0);

    if (enabled) {
      if (!title) {
        res.status(400).json({ error: 'Bonus title is required to turn Bonus ON.' });
        return;
      }
      if (bonusCode.length < 3) {
        res.status(400).json({ error: 'Bonus code must be at least 3 alphanumeric characters to turn Bonus ON.' });
        return;
      }
      if (bonusMode === 'PERCENT_DEPOSIT' && (!Number.isFinite(bonusPercent) || bonusPercent <= 0 || bonusPercent > 1000)) {
        res.status(400).json({ error: 'Bonus percentage must be between 1 and 1000.' });
        return;
      }
      if (bonusMode === 'FIXED' && (!Number.isFinite(fixedAmount) || fixedAmount <= 0 || fixedAmount > 10_000_000)) {
        res.status(400).json({ error: 'Fixed bonus amount must be positive.' });
        return;
      }
    }
    if (!Number.isFinite(maxBonusAmount) || maxBonusAmount < 0 || !Number.isFinite(minDeposit) || minDeposit < 0) {
      res.status(400).json({ error: 'Max bonus cap and minimum deposit must be zero or positive.' });
      return;
    }
    if (!Number.isFinite(wagerMultiplier) || wagerMultiplier < 1 || wagerMultiplier > 50) {
      res.status(400).json({ error: 'Wagering multiplier must be between 1x and 50x.' });
      return;
    }
    if (!Number.isFinite(refillBonusPercent) || refillBonusPercent < 0 || refillBonusPercent > 50) {
      res.status(400).json({ error: 'Every-refill bonus percentage must be between 0 and 50.' });
      return;
    }

    const updated: BonusConfig = {
      enabled,
      title,
      subtitle:
        subtitle ||
        (enabled && bonusCode
          ? `Apply ${bonusCode} and wager ${wagerMultiplier}x from real money first to unlock bonus for play or withdrawal.`
          : ''),
      bonusCode,
      bonusMode,
      bonusPercent: Number.isFinite(bonusPercent) ? Math.round(Math.max(0, bonusPercent) * 100) / 100 : 0,
      fixedAmount: Number.isFinite(fixedAmount) ? Math.round(Math.max(0, fixedAmount) * 100) / 100 : 0,
      maxBonusAmount: Math.round(maxBonusAmount * 100) / 100,
      minDeposit: Math.round(minDeposit * 100) / 100,
      wagerMultiplier: Math.round(wagerMultiplier * 100) / 100,
      refillBonusEnabled,
      refillBonusPercent: Math.round(refillBonusPercent * 100) / 100,
      updatedAt: new Date().toISOString(),
    };
    db.bonusConfig = updated;
    if (caller) {
      db.history.unshift({
        id: `hist-${Date.now()}`,
        accountId: caller.id,
        username: caller.username,
        action: 'BONUS_CONFIG_UPDATED',
        detail: `Bonus updated: Refill ${updated.refillBonusPercent}% (${updated.refillBonusEnabled ? 'ON' : 'OFF'}), Promo ${updated.bonusCode || 'NONE'} (${updated.enabled ? 'ON' : 'CLOSED'})`,
        ip: req.ip || '127.0.0.1',
        createdAt: updated.updatedAt!,
      });
    }
    saveDatabase();
    res.json({ ok: true, bonusConfig: updated });
  });

  // Main Admin (SDM ONLY): Manually Settle Active Refill Bonus Records (Master cannot settle bonus)
  app.post('/api/admin/bonus/settle', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({
        error: 'Only Main Admin (SDM) can settle active bonus. Master cannot settle bonus.',
      });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (
      caller.isMultiLogin &&
      !hasSdmPermission(caller, 'settlement') &&
      !hasSdmPermission(caller, 'settlement_page')
    ) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Settlement permission.' });
      return;
    }

    const recordId = typeof req.body?.recordId === 'string' ? req.body.recordId.trim() : '';
    const recordIds = Array.isArray(req.body?.recordIds)
      ? req.body.recordIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
      : [];
    const note = String(req.body?.note || '').trim().slice(0, 160);
    const list = Array.isArray(db.refillBonusRecords) ? db.refillBonusRecords : [];

    let targets: RefillBonusRecord[] = [];
    if (recordId) {
      const found = list.find((r) => r.id === recordId);
      if (!found) {
        res.status(404).json({ error: 'Bonus record not found.' });
        return;
      }
      if ((found.status || 'ACTIVE') === 'SETTLED') {
        res.status(400).json({ error: 'This bonus is already settled.' });
        return;
      }
      targets = [found];
    } else if (recordIds.length > 0) {
      const wanted = new Set(recordIds);
      targets = list.filter((r) => wanted.has(r.id) && (r.status || 'ACTIVE') === 'ACTIVE');
    } else {
      const branchId = typeof req.body?.branchId === 'string' ? req.body.branchId.trim() : '';
      const dateFrom = typeof req.body?.dateFrom === 'string' ? req.body.dateFrom.trim() : '';
      const dateTo = typeof req.body?.dateTo === 'string' ? req.body.dateTo.trim() : '';
      const toIstDate = (iso: string) => {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      };
      targets = list.filter((r) => {
        if ((r.status || 'ACTIVE') !== 'ACTIVE') return false;
        if (branchId && branchId !== 'ALL' && r.branchId !== branchId) return false;
        const dKey = toIstDate(r.createdAt);
        if (dateFrom && dKey && dKey < dateFrom) return false;
        if (dateTo && dKey && dKey > dateTo) return false;
        return true;
      });
    }

    if (targets.length === 0) {
      res.status(400).json({ error: 'No active unsettled bonus records found to settle.' });
      return;
    }

    const now = new Date().toISOString();
    let totalSettledAmount = 0;
    for (const rec of targets) {
      rec.status = 'SETTLED';
      rec.settledAt = now;
      rec.settledBy = caller.username;
      if (note) rec.settlementNote = note;
      totalSettledAmount = Math.round((totalSettledAmount + (Number(rec.bonusAmount) || 0)) * 100) / 100;
    }

    db.history.unshift({
      id: `hist-${Date.now()}-bonset`,
      accountId: caller.id,
      username: caller.username,
      action: 'BONUS_SETTLED',
      detail: `SDM ${caller.username} manually settled ${targets.length} active refill bonus(es) totaling ₹${totalSettledAmount.toLocaleString('en-IN')}${note ? ` (${note})` : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();

    res.json({
      ok: true,
      settledCount: targets.length,
      settledAmount: totalSettledAmount,
      refillBonusRecords: db.refillBonusRecords || [],
    });
  });

  // Main Admin (SDM ONLY): Manually Settle/Unlock Active Client Locked Promo Bonuses
  app.post('/api/admin/bonus/settle-promo', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({
        error: 'Only Main Admin (SDM) can settle active client bonuses. Master cannot settle bonus.',
      });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (
      caller.isMultiLogin &&
      !hasSdmPermission(caller, 'settlement') &&
      !hasSdmPermission(caller, 'settlement_page')
    ) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Settlement permission.' });
      return;
    }

    const accountId = typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : '';
    const targets = accountId
      ? db.accounts.filter((a) => a.id === accountId && (a.bonusLocked ?? 0) > 0)
      : db.accounts.filter((a) => a.role === 'CLIENT' && (a.bonusLocked ?? 0) > 0);

    if (targets.length === 0) {
      res.status(400).json({ error: 'No client accounts with active locked bonus found.' });
      return;
    }

    const now = new Date().toISOString();
    let totalSettledAmount = 0;
    for (const acc of targets) {
      const locked = Math.round((acc.bonusLocked ?? 0) * 100) / 100;
      if (locked <= 0) continue;
      const codeLabel = acc.activeBonusCode || 'BONUS';
      acc.chips = Math.round((acc.chips + locked) * 100) / 100;
      if (db.bonusRedeemedEnabled === true) {
        acc.bonusRedeemed = Math.round(((acc.bonusRedeemed ?? 0) + locked) * 100) / 100;
      }
      acc.bonusLocked = 0;
      acc.bonusWagerRequired = 0;
      acc.bonusWagerProgress = 0;
      acc.activeBonusCode = undefined;
      totalSettledAmount = Math.round((totalSettledAmount + locked) * 100) / 100;

      db.ledger.unshift({
        id: `led-${Date.now()}-${crypto.randomBytes(2).toString('hex')}-bonsettle`,
        accountId: acc.id,
        username: acc.username,
        type: 'BONUS_UNLOCKED',
        credit: locked,
        debit: 0,
        balanceAfter: acc.chips,
        remark: `${codeLabel} Manually Settled by SDM ${caller.username} (+${locked.toLocaleString('en-IN')} credited to playable balance)`,
        counterparty: caller.username,
        createdAt: now,
      });
      db.history.unshift({
        id: `hist-${Date.now()}-${acc.id.slice(-4)}`,
        accountId: acc.id,
        username: acc.username,
        action: 'BONUS_SETTLED',
        detail: `SDM ${caller.username} manually settled active locked promo bonus (${codeLabel}: ₹${locked.toLocaleString('en-IN')}) for ${acc.username}`,
        ip: req.ip || '127.0.0.1',
        createdAt: now,
      });
    }

    saveDatabase();
    res.json({
      ok: true,
      settledCount: targets.length,
      settledAmount: totalSettledAmount,
    });
  });

  // Main Admin (SDM ONLY): Enable/Disable & Zero Bonus Redeemed and Aff Comm Counters
  app.put('/api/admin/metrics-toggles', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can toggle Bonus Redeemed or Aff Comm counting.' });
      return;
    }
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;

    const prevBonusEnabled = Boolean(db.bonusRedeemedEnabled);
    const prevAffCommEnabled = Boolean(db.affCommEnabled);
    const nextBonusEnabled =
      typeof req.body?.bonusRedeemedEnabled === 'boolean'
        ? req.body.bonusRedeemedEnabled
        : prevBonusEnabled;
    const nextAffCommEnabled =
      typeof req.body?.affCommEnabled === 'boolean'
        ? req.body.affCommEnabled
        : prevAffCommEnabled;
    const resetBonus = req.body?.resetBonusRedeemed === true || (!nextBonusEnabled && prevBonusEnabled !== nextBonusEnabled) || !nextBonusEnabled;
    const resetAff = req.body?.resetAffComm === true || (!nextAffCommEnabled && prevAffCommEnabled !== nextAffCommEnabled) || !nextAffCommEnabled;

    db.bonusRedeemedEnabled = nextBonusEnabled;
    db.affCommEnabled = nextAffCommEnabled;
    db.bonusAndAffCommResetApplied = true;

    for (const acc of db.accounts) {
      if (resetBonus) acc.bonusRedeemed = 0;
      if (resetAff) acc.affComm = 0;
    }

    const now = new Date().toISOString();
    db.history.unshift({
      id: `hist-${Date.now()}-mtoggle`,
      accountId: caller.id,
      username: caller.username,
      action: 'METRICS_COUNTER_TOGGLED',
      detail: `SDM ${caller.username} set Bonus Redeemed: ${nextBonusEnabled ? 'ON (Active)' : 'OFF (0.00)'}, Aff Comm: ${nextAffCommEnabled ? 'ON (Active)' : 'OFF (0.00)'}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();
    res.json({
      ok: true,
      bonusRedeemedEnabled: nextBonusEnabled,
      affCommEnabled: nextAffCommEnabled,
    });
  });

  // Main Admin (SDM ONLY): Live Domain, Backup Mirrors & Short Link Manager
  app.get('/api/admin/domain-config', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can view domain & short link config.' });
      return;
    }
    res.json({ domainConfig: db.domainConfig || createDefaultDomainConfig() });
  });

  app.put('/api/admin/domain-config', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can update domain & short link config.' });
      return;
    }
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;

    const prev = db.domainConfig || createDefaultDomainConfig();
    const parsed = sanitizeDomainConfigInput(req.body, prev);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    db.domainConfig = parsed.value;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DOMAIN_CONFIG_UPDATED',
      detail: `Updated live domain settings (Client: ${parsed.value.primaryClientUrl || 'Auto'}, Mirrors: ${parsed.value.backupDomains.length}, Short Links: ${parsed.value.shortLinks.length})`,
      ip: req.ip || '127.0.0.1',
      createdAt: parsed.value.updatedAt || new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, domainConfig: parsed.value });
  });

  // Client Bonus Code Claim (Locks Bonus with 3x Real-Money Wagering Requirement)
  app.post('/api/client/bonus/claim', requireAuth, (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc || acc.role !== 'CLIENT') {
      res.status(403).json({ error: 'Only Player / Client IDs can claim bonus codes.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    if (acc.username.toLowerCase() === 'demouser') {
      res.status(400).json({ error: 'Bonus codes are only valid on real Player IDs, not Demo User.' });
      return;
    }

    const cfg = db.bonusConfig || createDefaultBonusConfig();
    if (!cfg.enabled || !cfg.bonusCode) {
      res.status(400).json({ error: 'Bonus is currently closed by Admin.' });
      return;
    }

    const submittedCode = String(req.body?.code || '').trim().toUpperCase();
    if (!submittedCode) {
      res.status(400).json({ error: 'Please enter a valid Bonus Code.' });
      return;
    }
    if (submittedCode !== cfg.bonusCode.toUpperCase()) {
      res.status(400).json({ error: `Invalid bonus code "${submittedCode}". Current live code: ${cfg.bonusCode}` });
      return;
    }
    if ((acc.bonusLocked ?? 0) > 0) {
      const remaining = Math.max(0, Math.round(((acc.bonusWagerRequired ?? 0) - (acc.bonusWagerProgress ?? 0)) * 100) / 100);
      res.status(400).json({
        error: `You already have a locked bonus (${(acc.bonusLocked ?? 0).toLocaleString()}). Complete ${remaining.toLocaleString()} more real-money bets to unlock it first.`,
      });
      return;
    }
    const prevClaimed = Array.isArray(acc.claimedBonusCodes) ? acc.claimedBonusCodes : [];
    if (prevClaimed.includes(cfg.bonusCode.toUpperCase())) {
      res.status(400).json({ error: `Bonus code ${cfg.bonusCode} has already been claimed on your ID.` });
      return;
    }

    const approvedDeposits = db.dwRequests
      .filter((r) => r.userId === acc.id && r.type === 'DEPOSIT' && r.status === 'APPROVED')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const latestDepositAmount = approvedDeposits[0]?.amount ?? 0;
    const qualifyingRealBase = Math.max(latestDepositAmount, acc.chips);

    if (cfg.minDeposit > 0 && qualifyingRealBase < cfg.minDeposit) {
      res.status(400).json({
        error: `Minimum deposit / real balance of ${cfg.minDeposit.toLocaleString()} is required before claiming ${cfg.bonusCode}.`,
      });
      return;
    }

    let bonusAmount = 0;
    if (cfg.bonusMode === 'FIXED') {
      bonusAmount = cfg.fixedAmount;
    } else {
      const base = latestDepositAmount > 0 ? latestDepositAmount : acc.chips;
      if (base <= 0) {
        res.status(400).json({
          error: `Please make an approved deposit first so ${cfg.bonusPercent}% bonus can be calculated on your real deposit.`,
        });
        return;
      }
      bonusAmount = Math.round(base * (cfg.bonusPercent / 100) * 100) / 100;
    }
    if (cfg.maxBonusAmount > 0) {
      bonusAmount = Math.min(bonusAmount, cfg.maxBonusAmount);
    }
    bonusAmount = Math.round(bonusAmount * 100) / 100;
    if (bonusAmount <= 0) {
      res.status(400).json({ error: 'Computed bonus amount is zero.' });
      return;
    }

    const multiplier = Math.max(1, cfg.wagerMultiplier || 3);
    const wagerRequired = Math.round(bonusAmount * multiplier * 100) / 100;
    const now = new Date().toISOString();

    acc.bonusLocked = bonusAmount;
    acc.bonusWagerRequired = wagerRequired;
    acc.bonusWagerProgress = 0;
    acc.activeBonusCode = cfg.bonusCode.toUpperCase();
    acc.claimedBonusCodes = [...prevClaimed, cfg.bonusCode.toUpperCase()];

    db.ledger.unshift({
      id: `led-${Date.now()}-bonclaim`,
      accountId: acc.id,
      username: acc.username,
      type: 'BONUS_CLAIMED',
      credit: 0,
      debit: 0,
      balanceAfter: acc.chips,
      remark: `Bonus Code ${cfg.bonusCode} applied (+${bonusAmount.toLocaleString()} locked · Wager ${wagerRequired.toLocaleString()} [${multiplier}x] from real money first to unlock)`,
      counterparty: 'WINZILLA_BONUS',
      createdAt: now,
    });
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: acc.id,
      username: acc.username,
      action: 'BONUS_CLAIMED',
      detail: `${acc.username} claimed ${cfg.bonusCode} (${bonusAmount.toLocaleString()} locked, ${multiplier}x wager = ${wagerRequired.toLocaleString()})`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    saveDatabase();

    res.json({
      ok: true,
      bonusAmount,
      wagerMultiplier: multiplier,
      wagerRequired,
      message: `${cfg.bonusCode} applied! ${bonusAmount.toLocaleString()} bonus locked — place ${wagerRequired.toLocaleString()} (${multiplier}x) in bets using your real money first to unlock it for betting or withdrawal.`,
      account: toPublicAccount(acc),
      ledger: db.ledger.filter((l) => l.accountId === acc.id),
    });
  });

  // Create SDM / Master / Dashboard (SDM ONLY) · Manual Client / Multi-Login (Dashboard)
  app.post('/api/admin/accounts', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;

    const requestedRole = String(req.body?.role || (caller.role === 'SDM' ? 'M' : 'CLIENT')) as UserRole;
    const wantsMultiLogin = Boolean(req.body?.isMultiLogin);
    const requestedMultiParentId = String(req.body?.multiLoginParentId || '').trim();

    if (!['SDM', 'SM', 'M', 'BR', 'DASHBOARD', 'CLIENT'].includes(requestedRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }

    // Masters (SM, M, BR) CANNOT create Users/Clients or Dashboard desks
    if (caller.role === 'SM' || caller.role === 'M' || caller.role === 'BR') {
      res.status(403).json({
        error: 'Masters cannot create users or Dashboard desks. Only SDM creates Masters/Dashboards, and Dashboards add clients.',
      });
      return;
    }

    if (caller.role === 'DASHBOARD') {
      if (requestedRole === 'CLIENT') {
        // Allowed for Dashboard & Dashboard Multi-Login staff to add Manual Clients under connected Master
      } else if (requestedRole === 'DASHBOARD' && wantsMultiLogin) {
        if (caller.isMultiLogin) {
          res.status(403).json({ error: 'Dashboard Multi-Login operator cannot create Multi-Login staff.' });
          return;
        }
      } else {
        res.status(403).json({
          error: 'Dashboard desk can only create Manual Clients or Multi-Login staff inside this Dashboard.',
        });
        return;
      }
    }

    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || '').trim() || username;
    const password = String(req.body?.password || '');
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const referralCode = String(req.body?.referralCode || '').trim().slice(0, 40);
    const role = requestedRole;

    const primaryCaller = caller.role === 'SDM' ? resolvePrimarySdm(caller) : caller;
    let parent: StoredAccount = primaryCaller;
    let parentId: string | null = primaryCaller.id;
    let isMultiLogin = false;
    let multiLoginParentId: string | undefined;
    let ownerMasterId: string | undefined;

    if (role === 'SDM') {
      if (caller.role !== 'SDM') {
        res.status(403).json({ error: 'Only Super Duper Master can create Main Admin or SDM Multi-Login accounts.' });
        return;
      }
      if (caller.isMultiLogin) {
        res.status(403).json({
          error: 'Main Admin Multi-Login staff cannot create Super Duper Master or Multi-Login accounts.',
        });
        return;
      }
      if (wantsMultiLogin) {
        const rootSdm = requestedMultiParentId
          ? db.accounts.find(
              (a) => a.id === requestedMultiParentId && a.role === 'SDM' && !a.isMultiLogin
            )
          : caller;
        if (!rootSdm) {
          res.status(404).json({ error: 'Primary Main Admin account not found for Multi-Login.' });
          return;
        }
        parent = rootSdm;
        parentId = rootSdm.id;
        isMultiLogin = true;
        multiLoginParentId = rootSdm.id;
      } else {
        parentId = null;
      }
    } else if (role === 'DASHBOARD') {
      if (caller.role === 'DASHBOARD') {
        parent = caller;
        parentId = caller.id;
        isMultiLogin = true;
        multiLoginParentId = caller.id;
        ownerMasterId = resolveEffectiveOwnerAccount(caller).id;
      } else if (wantsMultiLogin && requestedMultiParentId) {
        const dashRoot = db.accounts.find((a) => a.id === requestedMultiParentId && a.role === 'DASHBOARD' && !a.isMultiLogin);
        if (!dashRoot) {
          res.status(404).json({ error: 'Parent Dashboard desk not found for Multi-Login.' });
          return;
        }
        parent = dashRoot;
        parentId = dashRoot.id;
        isMultiLogin = true;
        multiLoginParentId = dashRoot.id;
        ownerMasterId = resolveEffectiveOwnerAccount(dashRoot).id;
      } else {
        // SDM creating a Primary Dashboard connected to a Master
        const rawChosenMasterId = String(req.body?.ownerMasterId || req.body?.parentId || primaryCaller.id);
        const chosenMasterId = rawChosenMasterId === caller.id ? primaryCaller.id : rawChosenMasterId;
        const foundMaster = db.accounts.find((a) => a.id === chosenMasterId && a.role !== 'CLIENT' && a.role !== 'DASHBOARD');
        if (!foundMaster) {
          res.status(400).json({ error: 'Dashboard desk must connect to a valid Master or SDM account.' });
          return;
        }
        parent = foundMaster;
        parentId = foundMaster.id;
        ownerMasterId = foundMaster.id;
      }
    } else if (role === 'CLIENT' && caller.role === 'DASHBOARD') {
      const ownerMaster = resolveEffectiveOwnerAccount(caller);
      parent = ownerMaster;
      parentId = ownerMaster.id;
    } else {
      const rawParentId = String(req.body?.parentId || primaryCaller.id);
      parentId = rawParentId === caller.id ? primaryCaller.id : rawParentId;
      const foundParent = db.accounts.find((a) => a.id === parentId);
      if (!foundParent || foundParent.role === 'CLIENT' || foundParent.role === 'DASHBOARD') {
        res.status(400).json({ error: 'Invalid parent account selected.' });
        return;
      }
      parent = foundParent.role === 'SDM' && foundParent.isMultiLogin ? resolvePrimarySdm(foundParent) : foundParent;
    }

    const branchName = String(
      role === 'CLIENT' || role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin)
        ? parent.branchName
        : req.body?.branchName || (role === 'SDM' ? `Head Office · ${displayName}` : displayName)
    ).trim();
    const branchCode = String(
      role === 'CLIENT' || role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin)
        ? parent.branchCode
        : req.body?.branchCode || `${role}-${Date.now().toString().slice(-4)}`
    )
      .trim()
      .toUpperCase();
    const bucketStatus: BucketStatus =
      role === 'CLIENT' || role === 'SDM' || role === 'DASHBOARD'
        ? 'CLOSED'
        : req.body?.bucketStatus === 'OPEN'
        ? 'OPEN'
        : 'CLOSED';
    const initialChips =
      role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin) ? 0 : Number(req.body?.chips || 0);
    const creditLimit =
      role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin)
        ? 0
        : Number(req.body?.creditLimit || initialChips);
    const commissionPct = role === 'CLIENT' || role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin) ? 0 : Number(req.body?.commissionPct || 0);
    const partnershipPct =
      role === 'CLIENT' || role === 'DASHBOARD' ? 0 : role === 'SDM' ? 100 : Number(req.body?.partnershipPct || 0);
    const enabledSports = Array.isArray(req.body?.enabledSports)
      ? (req.body.enabledSports as SportKey[]).filter((s) => ALL_SPORTS.includes(s))
      : [...parent.enabledSports];

    if (role === 'SDM' && caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master can create another Super Duper Master.' });
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' });
      return;
    }
    const pwErr = validateStrongPassword(password);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
    if (isUsernameAlreadyUsed(username)) {
      res.status(409).json({ error: 'Username already exists or was previously used.' });
      return;
    }
    if (role === 'CLIENT' && phone && isPhoneAlreadyUsed(phone)) {
      res.status(409).json({ error: 'This mobile number is already registered with another ID.' });
      return;
    }

    // Validate optional linked Dashboard creation when SDM creates a Master
    const connectDashUsername =
      caller.role === 'SDM' && (role === 'SM' || role === 'M' || role === 'BR')
        ? String(req.body?.connectDashboardUsername || '').trim().toLowerCase()
        : '';
    const connectDashPassword =
      caller.role === 'SDM' && (role === 'SM' || role === 'M' || role === 'BR')
        ? String(req.body?.connectDashboardPassword || '')
        : '';
    const connectExistingDashId =
      caller.role === 'SDM' && (role === 'SM' || role === 'M' || role === 'BR')
        ? String(req.body?.connectExistingDashboardId || '').trim()
        : '';

    if (connectDashUsername) {
      if (!/^[a-z0-9_]{3,24}$/.test(connectDashUsername)) {
        res.status(400).json({ error: 'Connected Dashboard username must be 3-24 lowercase letters, numbers, or underscores.' });
        return;
      }
      if (connectDashUsername === username || isUsernameAlreadyUsed(connectDashUsername)) {
        res.status(409).json({ error: 'Connected Dashboard username already exists.' });
        return;
      }
      const dPwErr = validateStrongPassword(connectDashPassword);
      if (dPwErr) {
        res.status(400).json({ error: `Connected Dashboard: ${dPwErr}` });
        return;
      }
    }

    const fundingAccount =
      role === 'CLIENT' ? resolveClientPoolAccount(caller, parent) : parent;

    if (!Number.isFinite(initialChips) || initialChips < 0) {
      res.status(400).json({ error: 'Initial chips must be 0 or positive.' });
      return;
    }
    if (initialChips > 0 && fundingAccount.chips < initialChips) {
      res.status(400).json({
        error:
          fundingAccount.role === 'DASHBOARD'
            ? `Insufficient points in Dashboard ${fundingAccount.username} (${fundingAccount.chips.toLocaleString()} available). Add points from Master first.`
            : `Insufficient chips in ${fundingAccount.username} (${fundingAccount.chips.toLocaleString()} available).`,
      });
      return;
    }

    const now = new Date().toISOString();
    if (initialChips > 0) {
      fundingAccount.chips = Math.round((fundingAccount.chips - initialChips) * 100) / 100;
    }
    const newAcc: StoredAccount = {
      id: `acc-${role.toLowerCase()}-${Date.now()}`,
      username,
      displayName,
      role,
      ...(role === 'CLIENT' ? { signupType: 'MANUAL' as const } : {}),
      ...(phone ? { phone } : {}),
      ...(referralCode ? { notes: `Referral: ${referralCode}` } : {}),
      ...((role === 'DASHBOARD' || (role === 'SDM' && isMultiLogin))
        ? {
            isMultiLogin,
            ...(multiLoginParentId ? { multiLoginParentId } : {}),
            ...(role === 'DASHBOARD' && ownerMasterId ? { ownerMasterId } : {}),
            ...(role === 'SDM' && isMultiLogin
              ? { sdmPermissions: sanitizeSdmPermissions(req.body?.sdmPermissions) }
              : {}),
          }
        : {}),
      parentId: role === 'SDM' ? (isMultiLogin ? parent.id : null) : parent.id,
      branchName,
      branchCode,
      bucketStatus,
      chips: initialChips,
      creditLimit,
      exposure: 0,
      uplinkPL: 0,
      myPL: 0,
      settlementBalance: 0,
      bonusRedeemed: 0,
      affComm: 0,
      commissionPct,
      partnershipPct,
      betLocked: false,
      userLocked: false,
      mustChangePassword: true,
      sessionVersion: 1,
      enabledSports: enabledSports.length ? enabledSports : [...ALL_SPORTS],
      paymentDetails: undefined,
      ...(role === 'DASHBOARD' ? { paymentAccounts: [] } : {}),
      createdAt: now,
      passwordHash: hashPassword(password),
    };

    db.accounts.push(newAcc);

    let linkedDashboard: StoredAccount | undefined;
    if (connectDashUsername) {
      linkedDashboard = {
        id: `acc-dashboard-${Date.now() + 1}`,
        username: connectDashUsername,
        displayName: `${newAcc.displayName} Desk`,
        role: 'DASHBOARD',
        isMultiLogin: false,
        ownerMasterId: newAcc.id,
        parentId: newAcc.id,
        branchName: newAcc.branchName,
        branchCode: newAcc.branchCode,
        bucketStatus: 'CLOSED',
        chips: 0,
        creditLimit: 0,
        exposure: 0,
        uplinkPL: 0,
        myPL: 0,
        settlementBalance: 0,
        bonusRedeemed: 0,
        affComm: 0,
        commissionPct: 0,
        partnershipPct: 0,
        betLocked: false,
        userLocked: false,
        mustChangePassword: true,
        sessionVersion: 1,
        enabledSports: [...newAcc.enabledSports],
        paymentAccounts: [],
        createdAt: now,
        passwordHash: hashPassword(connectDashPassword),
      };
      db.accounts.push(linkedDashboard);
    } else if (connectExistingDashId) {
      const existingDash = db.accounts.find(
        (a) => a.id === connectExistingDashId && a.role === 'DASHBOARD' && !a.isMultiLogin
      );
      if (existingDash) {
        existingDash.ownerMasterId = newAcc.id;
        existingDash.parentId = newAcc.id;
        existingDash.branchName = newAcc.branchName;
        existingDash.branchCode = newAcc.branchCode;
        for (const ml of db.accounts) {
          if (ml.role === 'DASHBOARD' && ml.multiLoginParentId === existingDash.id) {
            ml.ownerMasterId = newAcc.id;
            ml.branchName = newAcc.branchName;
            ml.branchCode = newAcc.branchCode;
          }
        }
        linkedDashboard = existingDash;
      }
    }

    if (initialChips > 0) {
      db.ledger.unshift({
        id: `led-${Date.now()}-p`,
        accountId: fundingAccount.id,
        username: fundingAccount.username,
        type: 'DEPOSIT',
        credit: 0,
        debit: initialChips,
        balanceAfter: fundingAccount.chips,
        remark: `Initial chip transfer to new ${role} ${newAcc.username}`,
        counterparty: newAcc.username,
        createdAt: now,
      });
      db.ledger.unshift({
        id: `led-${Date.now()}-1`,
        accountId: newAcc.id,
        username: newAcc.username,
        type: 'DEPOSIT',
        credit: initialChips,
        debit: 0,
        balanceAfter: initialChips,
        remark: `Initial allocation by ${fundingAccount.username} (${bucketStatus} Bucket)`,
        counterparty: fundingAccount.username,
        createdAt: now,
      });
    }
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'CREATE_ACCOUNT',
      detail: `${caller.username} created ${
        role === 'SDM' && isMultiLogin ? 'Main Admin Multi-Login' : `${role}${isMultiLogin ? ' (Multi-Login)' : ''}`
      } ${newAcc.username} (${branchName})${
        linkedDashboard ? ` + connected Dashboard ${linkedDashboard.username}` : ''
      }`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });
    registerUsedUsername(newAcc.username);
    if (role === 'CLIENT' && phone) registerUsedPhone(phone);
    if (linkedDashboard) registerUsedUsername(linkedDashboard.username);
    saveDatabase();
    res.json({
      account: sanitizeAccountForAdmin(newAcc, caller.role),
      ...(linkedDashboard ? { linkedDashboard: sanitizeAccountForAdmin(linkedDashboard, caller.role) } : {}),
    });
  });

  // Super Duper Master ONLY: Connect or Reassign a Primary Dashboard Desk (+ Multi-Logins) to any Master
  app.post('/api/admin/accounts/:id/connect-master', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) can connect Dashboards to Masters.' });
      return;
    }
    const dash = db.accounts.find((a) => a.id === req.params.id && a.role === 'DASHBOARD' && !a.isMultiLogin);
    if (!dash) {
      res.status(404).json({ error: 'Primary Dashboard desk not found.' });
      return;
    }
    const masterId = String(req.body?.masterId || '').trim();
    const master = db.accounts.find((a) => a.id === masterId && a.role !== 'CLIENT' && a.role !== 'DASHBOARD');
    if (!master) {
      res.status(404).json({ error: 'Target Master / SDM account not found.' });
      return;
    }

    dash.ownerMasterId = master.id;
    dash.parentId = master.id;
    dash.branchName = master.branchName;
    dash.branchCode = master.branchCode;

    let updatedMultiLogins = 0;
    for (const acc of db.accounts) {
      if (acc.role === 'DASHBOARD' && acc.multiLoginParentId === dash.id) {
        acc.ownerMasterId = master.id;
        acc.branchName = master.branchName;
        acc.branchCode = master.branchCode;
        updatedMultiLogins += 1;
      }
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: dash.id,
      username: dash.username,
      action: 'SDM_CONNECT_DASHBOARD_MASTER',
      detail: `SDM ${caller.username} connected Dashboard "${dash.username}" (+${updatedMultiLogins} Multi-Login) to Master "${master.username}" (${master.branchName})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({
      ok: true,
      account: toPublicAccount(dash),
      master: toPublicAccount(master),
      updatedMultiLogins,
    });
  });

  // Update lock status, Open/Closed Bucket, & enabled sports per branch
  app.patch('/api/admin/accounts/:id/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role === 'DASHBOARD' && caller.isMultiLogin) {
      res.status(403).json({ error: 'Dashboard Multi-Login operator cannot modify account statuses.' });
      return;
    }
    const ownerAccount = caller.role === 'DASHBOARD' ? resolveEffectiveOwnerAccount(caller) : caller;
    const visibleIds =
      caller.role === 'SDM' ? new Set(db.accounts.map((a) => a.id)) : getDescendantIds(ownerAccount.id);
    if (caller.role === 'DASHBOARD') {
      visibleIds.add(caller.id);
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target || !visibleIds.has(target.id) || target.id === caller.id) {
      res.status(404).json({ error: 'Downline account not found.' });
      return;
    }
    if (target.role === 'SDM' && (!target.isMultiLogin || caller.isMultiLogin || caller.role !== 'SDM')) {
      res.status(403).json({ error: 'Only Primary Main Admin can manage Main Admin Multi-Login status.' });
      return;
    }
    if (target.role === 'CLIENT' && caller.role !== 'SDM') {
      res.status(403).json({ error: 'Client CS (status change) can only be performed from SDM.' });
      return;
    }
    if (
      caller.role === 'DASHBOARD' &&
      !(target.isMultiLogin && target.multiLoginParentId === caller.id)
    ) {
      res.status(403).json({ error: 'Dashboard desk can only manage its Multi-Login staff status.' });
      return;
    }

    if (req.body?.callerPassword !== undefined) {
      const cp = String(req.body.callerPassword || '');
      if (!cp || !verifyPassword(cp, caller.passwordHash)) {
        res.status(400).json({ error: 'Invalid your password.' });
        return;
      }
    }

    if (typeof req.body?.betLocked === 'boolean') target.betLocked = req.body.betLocked;
    if (typeof req.body?.userLocked === 'boolean') target.userLocked = req.body.userLocked;
    if (req.body?.bucketStatus === 'OPEN' || req.body?.bucketStatus === 'CLOSED') {
      if (caller.role !== 'SDM') {
        res.status(403).json({ error: 'Only Admin can change branch Open/Closed bucket routing.' });
        return;
      }
      target.bucketStatus = req.body.bucketStatus;
    }
    if (Array.isArray(req.body?.enabledSports)) {
      target.enabledSports = (req.body.enabledSports as SportKey[]).filter((s) => ALL_SPORTS.includes(s));
    }
    const remarkNote = String(req.body?.remark || '').trim();

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'UPDATE_BRANCH_CONTROLS',
      detail: `Updated ${target.username}: bucket=${target.bucketStatus}, betLocked=${target.betLocked}, userLocked=${target.userLocked}${remarkNote ? ` · ${remarkNote}` : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ account: sanitizeAccountForAdmin(target, caller.role) });
  });

  // Update Basic Detail profile — ONLY SDM (Masters & Dashboard Desks have read-only profile access)
  app.patch('/api/admin/accounts/:id/profile', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) can update account details.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      target.displayName = req.body.displayName.trim().slice(0, 64);
    }
    if (typeof req.body?.vipLevel === 'string') {
      target.vipLevel = req.body.vipLevel.trim().slice(0, 32);
    }
    if (typeof req.body?.notes === 'string') {
      target.notes = req.body.notes.trim().slice(0, 240);
    }
    if (req.body?.partnershipPct !== undefined && target.role !== 'CLIENT' && target.role !== 'DASHBOARD') {
      const pct = Number(req.body.partnershipPct);
      if (Number.isFinite(pct) && pct >= 0 && pct <= 100) {
        target.partnershipPct = Math.round(pct * 100) / 100;
      }
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: 'PROFILE_UPDATED',
      detail: `Basic profile updated for ${target.username} by ${caller.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ account: sanitizeAccountForAdmin(target, caller.role) });
  });

  // Self Password Change for ALL authenticated roles (SDM, Master, Dashboard, Multi-Login, Client)
  const handleSelfPasswordChange = (req: AuthedRequest, res: express.Response) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const hasConfirm = req.body?.confirmPassword !== undefined;
    const confirmPassword = hasConfirm ? String(req.body.confirmPassword || '') : newPassword;
    if (!currentPassword || !verifyPassword(currentPassword, caller.passwordHash)) {
      res.status(400).json({ error: 'Old password is incorrect.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and Confirm password do not match.' });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ error: 'New password must be different from your old password.' });
      return;
    }
    const pwErr = validateStrongPassword(newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
    caller.passwordHash = hashPassword(newPassword);
    caller.mustChangePassword = false;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'SELF_PASSWORD_RESET',
      detail: `${caller.username} (${caller.role}) saved new password`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, username: caller.username, account: toPublicAccount(caller) });
  };

  app.post('/api/auth/change-my-password', requireAuth, handleSelfPasswordChange);
  app.post('/api/admin/change-my-password', requireAuth, requireAdminRole, handleSelfPasswordChange);

  // Client Change Withdraw Password (old -> new, also clears one-time reset flag)
  app.post('/api/client/change-withdraw-password', requireAuth, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub && a.role === 'CLIENT');
    if (!caller) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    const oldWpw = String(req.body?.oldWithdrawPassword || '');
    const newWpw = String(req.body?.newWithdrawPassword || '');
    const confirmWpw =
      req.body?.confirmWithdrawPassword !== undefined
        ? String(req.body.confirmWithdrawPassword || '')
        : newWpw;
    if (!caller.withdrawPasswordHash) {
      res.status(400).json({ error: 'No Withdraw Password is set yet. Create one inside Withdraw.' });
      return;
    }
    if (!oldWpw || !verifyPassword(oldWpw, caller.withdrawPasswordHash)) {
      res.status(400).json({ error: 'Old Withdraw Password is incorrect.' });
      return;
    }
    if (newWpw.length < 6 || newWpw.length > 64) {
      res.status(400).json({ error: 'New Withdraw Password must be 6 to 64 characters.' });
      return;
    }
    if (newWpw !== confirmWpw) {
      res.status(400).json({ error: 'New Withdraw Password and Confirm password do not match.' });
      return;
    }
    if (newWpw === oldWpw) {
      res.status(400).json({ error: 'New Withdraw Password must be different from your old Withdraw Password.' });
      return;
    }
    caller.withdrawPasswordHash = hashPassword(newWpw);
    caller.mustChangeWithdrawPassword = false;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'CLIENT_WITHDRAW_PW_CHANGED',
      detail: `${caller.username} updated their Withdraw Password`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({
      ok: true,
      message: 'Withdraw Password updated successfully!',
      account: toPublicAccount(caller),
    });
  });

  // Support Mobile / WhatsApp Link & APK URL Controls (SDM: global + apply to all clients; Master: branch support)
  app.patch('/api/admin/support-settings', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can modify customer support links.' });
      return;
    }

    const contactWhatsappRaw =
      req.body?.contactWhatsappUrl !== undefined
        ? req.body.contactWhatsappUrl
        : req.body?.supportPhone !== undefined
        ? req.body.supportPhone
        : db.contactWhatsappUrl || '';
    const contactWaParsed = sanitizeWhatsappOrPhoneLink(contactWhatsappRaw);
    if (!contactWaParsed.ok) {
      res.status(400).json({ error: `Contact On WhatsApp Link: ${contactWaParsed.error}` });
      return;
    }

    const phone =
      req.body?.supportPhone !== undefined
        ? sanitizePhoneValue(req.body.supportPhone)
        : /^[+\d\s()-]{8,24}$/.test(String(contactWhatsappRaw ?? '').trim())
        ? sanitizePhoneValue(contactWhatsappRaw)
        : req.body?.contactWhatsappUrl !== undefined
        ? ''
        : db.supportPhone || '';

    const waParsed =
      req.body?.supportWhatsapp !== undefined
        ? sanitizeWhatsappOrPhoneLink(req.body.supportWhatsapp)
        : ({ ok: true, value: db.supportWhatsapp || '' } as const);
    if (!waParsed.ok) {
      res.status(400).json({ error: `Site WhatsApp Link: ${waParsed.error}` });
      return;
    }

    const followWaParsed =
      req.body?.followWhatsappUrl !== undefined
        ? sanitizeWhatsappOrPhoneLink(req.body.followWhatsappUrl)
        : ({ ok: true, value: db.followWhatsappUrl || '' } as const);
    if (!followWaParsed.ok) {
      res.status(400).json({ error: `Follow On WhatsApp Link: ${followWaParsed.error}` });
      return;
    }

    const needHelpWaParsed =
      req.body?.needHelpWhatsappUrl !== undefined
        ? sanitizeWhatsappOrPhoneLink(req.body.needHelpWhatsappUrl)
        : ({ ok: true, value: db.needHelpWhatsappUrl || '' } as const);
    if (!needHelpWaParsed.ok) {
      res.status(400).json({ error: `Need Help 24/7 WhatsApp Link: ${needHelpWaParsed.error}` });
      return;
    }

    const instagramParsed =
      req.body?.instagramUrl !== undefined
        ? sanitizeSocialLink(req.body.instagramUrl, 'instagram')
        : ({ ok: true, value: db.instagramUrl || '' } as const);
    if (!instagramParsed.ok) {
      res.status(400).json({ error: `Instagram Link: ${instagramParsed.error}` });
      return;
    }

    const telegramParsed =
      req.body?.telegramUrl !== undefined
        ? sanitizeSocialLink(req.body.telegramUrl, 'telegram')
        : ({ ok: true, value: db.telegramUrl || '' } as const);
    if (!telegramParsed.ok) {
      res.status(400).json({ error: `Telegram Link: ${telegramParsed.error}` });
      return;
    }

    const apkParsed =
      req.body?.apkDownloadUrl !== undefined
        ? sanitizeSafeLink(req.body.apkDownloadUrl, true)
        : ({ ok: true, value: db.apkDownloadUrl || '' } as const);
    if (!apkParsed.ok) {
      res.status(400).json({ error: `APK URL: ${apkParsed.error}` });
      return;
    }

    const withdrawPwResetParsed =
      req.body?.withdrawPasswordResetUrl !== undefined
        ? sanitizeWhatsappOrPhoneLink(req.body.withdrawPasswordResetUrl)
        : ({ ok: true, value: db.withdrawPasswordResetUrl || '' } as const);
    if (!withdrawPwResetParsed.ok) {
      res.status(400).json({ error: `Withdraw Password Reset Link: ${withdrawPwResetParsed.error}` });
      return;
    }

    db.supportPhone = phone;
    db.supportWhatsapp = waParsed.value;
    db.contactWhatsappUrl = contactWaParsed.value;
    db.followWhatsappUrl = followWaParsed.value;
    db.needHelpWhatsappUrl = needHelpWaParsed.value;
    db.instagramUrl = instagramParsed.value;
    db.telegramUrl = telegramParsed.value;
    db.withdrawPasswordResetUrl = withdrawPwResetParsed.value;
    db.apkDownloadUrl = apkParsed.value;

    const applyToAll = req.body?.applyToAllClients !== false;
    if (applyToAll) {
      for (const acc of db.accounts) {
        if (acc.role === 'SM' || acc.role === 'M' || acc.role === 'BR') {
          acc.supportPhone = phone;
          acc.supportWhatsapp = waParsed.value;
        }
      }
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'SDM_SUPPORT_UPDATED',
      detail: `SDM updated manual support & social links (${contactWaParsed.value || 'No Contact WA'} / ${waParsed.value || 'No Site WA'}${followWaParsed.value ? ' + Follow WA' : ''}${needHelpWaParsed.value ? ' + Need Help WA' : ''}${instagramParsed.value ? ' + Instagram' : ''}${telegramParsed.value ? ' + Telegram' : ''}${withdrawPwResetParsed.value ? ' + Withdraw PW Reset' : ''}${applyToAll ? ' · applied to all branches/clients' : ''})${apkParsed.value ? ' + APK' : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({
      ok: true,
      siteSupport: {
        supportPhone: db.supportPhone || '',
        supportWhatsapp: db.supportWhatsapp || '',
        contactWhatsappUrl: db.contactWhatsappUrl || '',
        followWhatsappUrl: db.followWhatsappUrl || '',
        needHelpWhatsappUrl: db.needHelpWhatsappUrl || '',
        instagramUrl: db.instagramUrl || '',
        telegramUrl: db.telegramUrl || '',
        withdrawPasswordResetUrl: db.withdrawPasswordResetUrl || '',
        apkDownloadUrl: db.apkDownloadUrl || '',
      },
      account: toPublicAccount(caller),
    });
  });

  // Per-Branch / Master WhatsApp Support Link Update (SDM ONLY — instantly activates for all clients under that branch)
  app.patch('/api/admin/branches/:id/whatsapp-support', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can update branch WhatsApp support links.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;

    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target || (target.role !== 'SM' && target.role !== 'M' && target.role !== 'BR')) {
      res.status(404).json({ error: 'Master / Branch account not found.' });
      return;
    }

    const phone =
      req.body?.supportPhone !== undefined
        ? sanitizePhoneValue(req.body.supportPhone)
        : target.supportPhone || '';
    const waParsed = sanitizeWhatsappOrPhoneLink(req.body?.supportWhatsapp, phone);
    if (!waParsed.ok) {
      res.status(400).json({ error: waParsed.error });
      return;
    }

    target.supportWhatsapp = waParsed.value;
    if (req.body?.supportPhone !== undefined) {
      target.supportPhone = phone;
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'BRANCH_WHATSAPP_UPDATED',
      detail: `Updated WhatsApp support for ${target.username} (${target.role}) → ${waParsed.value || 'Cleared (uses Site Default)'}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({
      ok: true,
      branch: toPublicAccount(target),
    });
  });

  // Google Authenticator (2FA TOTP) Setup: Generates secret & local QR Data URL
  app.post('/api/admin/2fa/setup', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    const pendingSecret = generateBase32Secret(20);
    caller.twoFactorPendingSecret = pendingSecret;
    const issuer = 'WINZILLA BOOK';
    const label = encodeURIComponent(`${issuer}:${caller.username}`);
    const otpauthUri = `otpauth://totp/${label}?secret=${pendingSecret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 2 });
    saveDatabase();
    res.json({ secret: pendingSecret, otpauthUri, qrDataUrl });
  });

  // Google Authenticator (2FA TOTP) Verify & Enable
  app.post('/api/admin/2fa/verify-enable', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!caller.twoFactorPendingSecret) {
      res.status(400).json({ error: 'Please generate a QR setup code first.' });
      return;
    }
    const callerPassword = String(req.body?.callerPassword || '');
    if (!callerPassword || !verifyPassword(callerPassword, caller.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const totpCode = String(req.body?.totpCode || '').trim();
    if (!verifyTotpCode(caller.twoFactorPendingSecret, totpCode)) {
      res.status(400).json({ error: 'Invalid 6-digit Google Authenticator code. Scan QR and enter the current 6-digit OTP.' });
      return;
    }

    caller.twoFactorSecret = caller.twoFactorPendingSecret;
    delete caller.twoFactorPendingSecret;
    caller.twoFactorEnabledAt = new Date().toISOString();
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: '2FA_ENABLED',
      detail: `Google Authenticator (2FA) enabled on ${caller.username} (${caller.role})`,
      ip: req.ip || '127.0.0.1',
      createdAt: caller.twoFactorEnabledAt,
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(caller) });
  });

  // Google Authenticator (2FA TOTP) Self-Disable (requires current password & current 6-digit OTP)
  app.post('/api/admin/2fa/disable', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller account not found.' });
      return;
    }
    if (!caller.twoFactorSecret) {
      res.status(400).json({ error: 'Google Authenticator (2FA) is not enabled on this account.' });
      return;
    }
    const callerPassword = String(req.body?.callerPassword || '');
    if (!callerPassword || !verifyPassword(callerPassword, caller.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const totpCode = String(req.body?.totpCode || '').trim();
    if (!verifyTotpCode(caller.twoFactorSecret, totpCode)) {
      res.status(400).json({ error: 'Invalid 6-digit Google Authenticator code.' });
      return;
    }
    delete caller.twoFactorSecret;
    delete caller.twoFactorPendingSecret;
    delete caller.twoFactorEnabledAt;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: '2FA_DISABLED_SELF',
      detail: `${caller.username} (${caller.role}) disabled Google Authenticator (2FA)`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(caller) });
  });

  // Super Duper Master ONLY: Remove Google Authenticator (2FA) from any Master / Dashboard / Multi-Login
  app.post('/api/admin/accounts/:id/remove-2fa', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) can remove Google Authenticator from accounts.' });
      return;
    }
    if (!hasSdmPermission(caller, 'auth_remove')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Authenticator Remove (2FA) permission.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Target account not found.' });
      return;
    }
    if (target.role === 'SDM' && !target.isMultiLogin && caller.isMultiLogin) {
      res.status(403).json({ error: 'Multi-Login SDM cannot modify Primary Main Admin 2FA.' });
      return;
    }
    delete target.twoFactorSecret;
    delete target.twoFactorPendingSecret;
    delete target.twoFactorEnabledAt;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: 'SDM_REMOVED_2FA',
      detail: `Super Duper Master ${caller.username} removed Google Authenticator (2FA) from ${target.username} (${target.role})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(target) });
  });

  // Super Duper Master ONLY: Bulk-remove Google Authenticator (2FA) across all Masters & Dashboards
  app.post('/api/admin/remove-all-2fa', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) can remove Google Authenticator from accounts.' });
      return;
    }
    if (!hasSdmPermission(caller, 'auth_remove')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Authenticator Remove (2FA) permission.' });
      return;
    }
    const rawScope = String(req.body?.scope || 'ALL_MASTERS_DASHBOARDS').toUpperCase();
    const scope: 'ALL_MASTERS_DASHBOARDS' | 'MASTERS' | 'DASHBOARDS' =
      rawScope === 'MASTERS' || rawScope === 'DASHBOARDS' ? rawScope : 'ALL_MASTERS_DASHBOARDS';

    const removedUsernames: string[] = [];
    for (const acc of db.accounts) {
      const isMaster = acc.role === 'SM' || acc.role === 'M' || acc.role === 'BR';
      const isDash = acc.role === 'DASHBOARD';
      const isSdmMulti = acc.role === 'SDM' && Boolean(acc.isMultiLogin) && !caller.isMultiLogin;
      const matchesScope =
        scope === 'MASTERS'
          ? isMaster
          : scope === 'DASHBOARDS'
          ? isDash
          : isMaster || isDash || isSdmMulti;
      if (!matchesScope) continue;
      if (acc.twoFactorSecret || acc.twoFactorPendingSecret || acc.twoFactorEnabledAt) {
        delete acc.twoFactorSecret;
        delete acc.twoFactorPendingSecret;
        delete acc.twoFactorEnabledAt;
        removedUsernames.push(`${acc.username} (${acc.role})`);
      }
    }

    if (removedUsernames.length > 0) {
      db.history.unshift({
        id: `hist-${Date.now()}`,
        accountId: caller.id,
        username: caller.username,
        action: 'SDM_REMOVED_ALL_2FA',
        detail: `Super Duper Master ${caller.username} removed Google Authenticator (2FA) [${scope}] from ${removedUsernames.length} account(s): ${removedUsernames.slice(0, 10).join(', ')}`,
        ip: req.ip || '127.0.0.1',
        createdAt: new Date().toISOString(),
      });
      saveDatabase();
    }

    res.json({
      ok: true,
      removedCount: removedUsernames.length,
      removedUsernames,
    });
  });

  // Super Duper Master ONLY: Configure Session Expiry or Force-Expire Session per Master/Dashboard
  app.post('/api/admin/accounts/:id/session-settings', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Super Duper Master (SDM) can manage session expiry.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (target.role === 'SDM' && caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin can manage Main Admin session settings.' });
      return;
    }
    if (req.body?.sessionExpiryMinutes === null || req.body?.sessionExpiryMinutes === '') {
      delete target.sessionExpiryMinutes;
    } else if (req.body?.sessionExpiryMinutes !== undefined) {
      const mins = Number(req.body.sessionExpiryMinutes);
      if (!Number.isFinite(mins) || mins < 5 || mins > 10080) {
        res.status(400).json({ error: 'Session expiry must be between 5 and 10080 minutes (7 days).' });
        return;
      }
      target.sessionExpiryMinutes = Math.round(mins);
    }
    const forceExpireNow = Boolean(req.body?.forceExpireNow);
    if (forceExpireNow) {
      target.sessionVersion = (target.sessionVersion ?? 1) + 1;
    }
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: forceExpireNow ? 'SDM_FORCE_EXPIRE_SESSION' : 'SDM_SESSION_EXPIRY_UPDATED',
      detail: `Session policy updated for ${target.username} (expiry=${target.sessionExpiryMinutes ?? 'Global Default'}m${forceExpireNow ? ', active sessions expired now' : ''})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(target) });
  });

  // Super Duper Master ONLY: Global Session Expiry Policy & Force-Expire All Non-SDM Sessions
  app.post('/api/admin/sdm/session-policy', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM' || caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin (SDM) can configure global session policy.' });
      return;
    }
    if (req.body?.defaultSessionExpiryMinutes !== undefined) {
      const mins = Number(req.body.defaultSessionExpiryMinutes);
      if (!Number.isFinite(mins) || mins < 5 || mins > 10080) {
        res.status(400).json({ error: 'Default session expiry must be between 5 and 10080 minutes.' });
        return;
      }
      db.defaultSessionExpiryMinutes = Math.round(mins);
    }
    let expiredCount = 0;
    if (req.body?.forceExpireAllNonSdm) {
      for (const acc of db.accounts) {
        if (acc.role !== 'SDM') {
          acc.sessionVersion = (acc.sessionVersion ?? 1) + 1;
          expiredCount += 1;
        }
      }
    }
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'SDM_GLOBAL_SESSION_POLICY',
      detail: `Global session expiry set to ${db.defaultSessionExpiryMinutes}m${expiredCount ? ` · Force-expired ${expiredCount} account(s)` : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, defaultSessionExpiryMinutes: db.defaultSessionExpiryMinutes, expiredCount });
  });

  // Super Duper Master ONLY: Generate & Store Hashed SDM Recovery Key (for Forgot Password recovery)
  app.post('/api/admin/sdm/recovery-key', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM' || caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin (SDM) can generate the SDM Recovery Key.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    if (!currentPassword || !verifyPassword(currentPassword, caller.passwordHash)) {
      res.status(400).json({ error: 'Current SDM password is required.' });
      return;
    }
    const rawSeg = () => crypto.randomBytes(3).toString('hex').toUpperCase();
    const recoveryKey = `WZ-SDM-${rawSeg()}-${rawSeg()}-${rawSeg()}`;
    db.sdmRecoveryHash = hashPassword(recoveryKey);
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'SDM_RECOVERY_KEY_GENERATED',
      detail: `New SDM Recovery Key generated & hashed by ${caller.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, recoveryKey });
  });

  // Super Duper Master ONLY: Export full server DB backup JSON (preserves all users & hashes across updates)
  app.get('/api/admin/sdm/export-db', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM' || caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin (SDM) can download full database backup.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="winzilla-backup-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.send(JSON.stringify(db, null, 2));
  });

  // Super Duper Master ONLY: Restore or Merge full server DB backup JSON after updates
  app.post('/api/admin/sdm/import-db', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM' || caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin (SDM) can restore database backup.' });
      return;
    }
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const rawSnapshot = req.body?.database as Partial<WinzillDatabase> | undefined;
    if (!rawSnapshot || !Array.isArray(rawSnapshot.accounts) || rawSnapshot.accounts.length === 0) {
      res.status(400).json({ error: 'Invalid backup file: accounts list missing.' });
      return;
    }

    const { merged } = normalizeLoadedDb(rawSnapshot);
    let addedAccounts = 0;

    if (mode === 'replace') {
      const currentSdm = db.accounts.find((a) => a.id === caller.id);
      if (currentSdm && !merged.accounts.some((a) => a.id === currentSdm.id || a.role === 'SDM')) {
        merged.accounts.unshift(currentSdm);
      }
      db = merged;
      addedAccounts = merged.accounts.length;
    } else {
      const existingIds = new Set(db.accounts.map((a) => a.id));
      const existingUsernames = new Set(db.accounts.map((a) => a.username.toLowerCase()));
      for (const acc of merged.accounts) {
        if (!existingIds.has(acc.id) && !existingUsernames.has(acc.username.toLowerCase())) {
          db.accounts.push(acc);
          existingIds.add(acc.id);
          existingUsernames.add(acc.username.toLowerCase());
          addedAccounts += 1;
        }
      }
      const mergeUniqueById = <T extends { id: string }>(target: T[], incoming: T[]) => {
        const seen = new Set(target.map((x) => x.id));
        for (const item of incoming) {
          if (item && item.id && !seen.has(item.id)) {
            target.push(item);
            seen.add(item.id);
          }
        }
      };
      mergeUniqueById(db.bets, merged.bets);
      mergeUniqueById(db.ledger, merged.ledger);
      mergeUniqueById(db.settlements, merged.settlements);
      mergeUniqueById(db.dwRequests, merged.dwRequests);
      mergeUniqueById(db.history, merged.history);
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'SDM_DB_RESTORE',
      detail: `SDM ${caller.username} restored DB backup (mode=${mode}, accounts=${addedAccounts})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, mode, addedAccounts, totalAccounts: db.accounts.length });
  });

  // Cloud Persistence Status (non-sensitive container seed indicator)
  app.get('/api/cloud/status', (_req, res) => {
    res.json({
      isFreshSeed: isFreshSeedDb(),
      accountCount: db.accounts.length,
      dwCount: db.dwRequests.length,
      dbRevision,
    });
  });

  // Cloud Export (verified Firebase owner ID token required)
  app.get('/api/cloud/export', async (req, res) => {
    const owner = await verifyFirebaseOwnerToken(req, res);
    if (!owner) return;
    res.json({
      ok: true,
      dbRevision,
      database: db,
    });
  });

  // Cloud Restore (verified Firebase owner ID token required)
  app.post('/api/cloud/restore', async (req, res) => {
    const owner = await verifyFirebaseOwnerToken(req, res);
    if (!owner) return;

    const mode = req.body?.mode === 'force' ? 'force' : 'auto_if_seed';
    if (mode === 'auto_if_seed' && !isFreshSeedDb()) {
      res.json({
        ok: true,
        skipped: true,
        accountCount: db.accounts.length,
        dwCount: db.dwRequests.length,
        dbRevision,
      });
      return;
    }

    const rawSnapshot = req.body?.database as Partial<WinzillDatabase> | undefined;
    if (!rawSnapshot || !Array.isArray(rawSnapshot.accounts) || rawSnapshot.accounts.length === 0) {
      res.status(400).json({ error: 'Invalid cloud database snapshot: accounts list missing.' });
      return;
    }

    const { merged } = normalizeLoadedDb(rawSnapshot);
    db = merged;
    cleanupAlreadySettledAndStaleExposures();
    reconcileAllExposures();
    reconcileAllUplinePL();
    saveDatabase();
    res.json({
      ok: true,
      skipped: false,
      accountCount: db.accounts.length,
      dwCount: db.dwRequests.length,
      dbRevision,
    });
  });

  // Reset Downline Password (P action button)
  app.post('/api/admin/accounts/:id/reset-password', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (caller.role === 'DASHBOARD' && caller.isMultiLogin) {
      res.status(403).json({ error: 'Dashboard Multi-Login operator cannot reset other user passwords.' });
      return;
    }
    const ownerAccount = caller.role === 'DASHBOARD' ? resolveEffectiveOwnerAccount(caller) : caller;
    const visibleIds =
      caller.role === 'SDM' ? new Set(db.accounts.map((a) => a.id)) : getDescendantIds(ownerAccount.id);
    if (caller.role === 'DASHBOARD') {
      visibleIds.add(caller.id);
    }
    if (caller.role !== 'SDM' && caller.role !== 'DASHBOARD') {
      // Ensure DASHBOARD accounts (and their Multi-Login operators) linked via ownerMasterId are included
      let addedDash = true;
      while (addedDash) {
        addedDash = false;
        for (const acc of db.accounts) {
          if (acc.role !== 'DASHBOARD' || visibleIds.has(acc.id)) continue;
          if (
            (acc.ownerMasterId && visibleIds.has(acc.ownerMasterId)) ||
            (acc.multiLoginParentId && visibleIds.has(acc.multiLoginParentId))
          ) {
            visibleIds.add(acc.id);
            addedDash = true;
          }
        }
      }
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target || !visibleIds.has(target.id)) {
      res.status(404).json({ error: 'Account not found in your hierarchy.' });
      return;
    }
    if (target.id === caller.id) {
      res.status(400).json({ error: 'Use Change Password in your profile to update your own password.' });
      return;
    }
    if (target.role === 'CLIENT' && caller.role !== 'SDM') {
      res.status(403).json({ error: 'Client password reset (P) can only be performed from SDM.' });
      return;
    }
    if (
      target.role === 'DASHBOARD' &&
      caller.role !== 'SDM' &&
      !(caller.role === 'DASHBOARD' && target.isMultiLogin && target.multiLoginParentId === caller.id)
    ) {
      res.status(403).json({
        error: 'Dashboard password reset can only be performed from Main Admin (SDM).',
      });
      return;
    }
    if (
      caller.role === 'DASHBOARD' &&
      !(target.isMultiLogin && target.multiLoginParentId === caller.id)
    ) {
      res.status(403).json({ error: 'Dashboard desk can only reset passwords for its Multi-Login staff.' });
      return;
    }
    if (target.role === 'SDM' && (caller.role !== 'SDM' || caller.isMultiLogin || !target.isMultiLogin)) {
      res.status(403).json({ error: 'Only Primary Main Admin can reset Main Admin Multi-Login passwords.' });
      return;
    }
    if (caller.role === 'SDM' && caller.isMultiLogin) {
      const neededPerm: SdmMultiPermission = target.role === 'DASHBOARD' ? 'dashboard_pw_reset' : 'password_reset';
      if (!hasSdmPermission(caller, neededPerm)) {
        res.status(403).json({
          error:
            target.role === 'DASHBOARD'
              ? 'Your Multi-Login account does not have Dashboard Password Reset permission.'
              : 'Your Multi-Login account does not have Password Reset permission.',
        });
        return;
      }
    }
    const cp = String(req.body?.callerPassword || '');
    if (!cp || !verifyPassword(cp, caller.passwordHash)) {
      res.status(400).json({ error: 'Invalid your password.' });
      return;
    }
    const newPassword = String(req.body?.newPassword || '');
    const pwErr = validateStrongPassword(newPassword);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }

    target.passwordHash = hashPassword(newPassword);
    target.mustChangePassword = true;
    target.sessionVersion = (target.sessionVersion ?? 1) + 1;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: 'PASSWORD_RESET',
      detail: `Password reset for ${target.username} (${target.role}) by ${caller.username} · Must change password on next login`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, username: target.username });
  });

  // Update SDM Multi-Login Staff Permissions (Primary SDM ONLY)
  app.patch('/api/admin/accounts/:id/sdm-permissions', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM' || caller.isMultiLogin) {
      res.status(403).json({ error: 'Only Primary Main Admin (SDM) can manage Multi-Login permissions.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id && a.role === 'SDM' && a.isMultiLogin);
    if (!target) {
      res.status(404).json({ error: 'Main Admin Multi-Login account not found.' });
      return;
    }
    const nextPerms = sanitizeSdmPermissions(req.body?.sdmPermissions);
    target.sdmPermissions = nextPerms;
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: 'SDM_MULTI_PERMISSIONS_UPDATED',
      detail: `Primary SDM ${caller.username} updated access for ${target.username}: ${nextPerms.length ? nextPerms.join(', ') : 'None (View Only)'}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(target) });
  });

  // Reset Client Withdraw Password (Primary SDM or authorized SDM Multi-Login ONLY)
  app.post('/api/admin/accounts/:id/reset-withdraw-password', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can reset client withdraw passwords.' });
      return;
    }
    if (!requirePasswordChangeComplete(caller, res)) return;
    if (!hasSdmPermission(caller, 'client_withdraw_pw_reset')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Client Withdraw Password Reset permission.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id && a.role === 'CLIENT');
    if (!target) {
      res.status(404).json({ error: 'Client account not found.' });
      return;
    }
    const cp = String(req.body?.callerPassword || '');
    if (!cp || !verifyPassword(cp, caller.passwordHash)) {
      res.status(400).json({ error: 'Invalid your password.' });
      return;
    }
    const mode = req.body?.mode === 'SET' ? 'SET' : 'CLEAR';
    if (mode === 'SET') {
      const nextWpw = String(req.body?.newWithdrawPassword || '');
      if (nextWpw.length < 6 || nextWpw.length > 64) {
        res.status(400).json({ error: 'New Withdraw Password must be 6 to 64 characters.' });
        return;
      }
      target.withdrawPasswordHash = hashPassword(nextWpw);
      target.mustChangeWithdrawPassword = true;
    } else {
      delete target.withdrawPasswordHash;
      delete target.mustChangeWithdrawPassword;
    }
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: target.id,
      username: target.username,
      action: 'CLIENT_WITHDRAW_PW_RESET',
      detail: `Withdraw Password ${mode === 'SET' ? 'updated' : 'cleared (client can create new)'} for ${target.username} by ${caller.username}`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, account: toPublicAccount(target), mode });
  });

  // Delete Downline User / Fake Account (Admin, Master & Primary Dashboard hierarchy scoped)
  app.delete('/api/admin/accounts/:id', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.isMultiLogin) {
      res.status(403).json({ error: 'Multi-Login operator cannot delete accounts.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if ((target.role === 'SDM' && !target.isMultiLogin) || target.id === caller.id) {
      res.status(403).json({ error: 'Primary Main Admin and current logged-in account cannot be deleted.' });
      return;
    }
    const visibleIds = caller.role === 'SDM' ? new Set(db.accounts.map((a) => a.id)) : getDescendantIds(caller.id);
    if (!visibleIds.has(target.id)) {
      res.status(403).json({ error: 'Account is outside your hierarchy.' });
      return;
    }
    if (caller.role === 'DASHBOARD' && (!target.isMultiLogin || target.multiLoginParentId !== caller.id)) {
      res.status(403).json({ error: 'Dashboard desk can only remove its own Multi-Login staff.' });
      return;
    }

    const descendantIds = getDescendantIds(target.id);
    const removeIds = new Set<string>([target.id, ...descendantIds]);
    const removedUsernames = new Set(
      db.accounts.filter((a) => removeIds.has(a.id)).map((a) => a.username)
    );

    db.accounts = db.accounts.filter((a) => !removeIds.has(a.id));
    db.bets = db.bets.filter((b) => !removeIds.has(b.userId));
    db.ledger = db.ledger.filter((l) => !removeIds.has(l.accountId));
    db.settlements = db.settlements.filter((s) => !removeIds.has(s.accountId));
    db.dwRequests = db.dwRequests.filter((r) => !removeIds.has(r.userId) && !removeIds.has(r.branchId));
    db.history = db.history.filter(
      (h) => !removeIds.has(h.accountId) && !removedUsernames.has(h.username)
    );
    db.dailyBranchHistory = db.dailyBranchHistory.filter((d) => !removeIds.has(d.branchId));

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: caller.id,
      username: caller.username,
      action: 'DELETE_ACCOUNT',
      detail: `Deleted ${target.username} (${target.role}) and ${removeIds.size - 1} downline account(s)`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, deletedCount: removeIds.size, deletedUsername: target.username });
  });

  // Claim pending Affiliate Commission into Caller's Available Balance
  app.post('/api/admin/claim-commission', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role === 'DASHBOARD') {
      res.status(403).json({ error: 'Dashboard desk only processes client Deposit/Withdraw requests.' });
      return;
    }
    if (!db.affCommEnabled) {
      res.status(400).json({ error: 'Affiliate Commission (Aff Comm) counting is currently OFF.' });
      return;
    }
    const pending = caller.affComm ?? 0;
    if (pending <= 0) {
      res.json({ claimed: 0, account: toPublicAccount(caller) });
      return;
    }
    caller.chips = Math.round((caller.chips + pending) * 100) / 100;
    caller.affComm = 0;
    const now = new Date().toISOString();
    db.ledger.unshift({
      id: `led-${Date.now()}-comm`,
      accountId: caller.id,
      username: caller.username,
      type: 'COMMISSION',
      credit: pending,
      debit: 0,
      balanceAfter: caller.chips,
      remark: `Affiliate Commission Claimed (+${pending.toLocaleString()})`,
      counterparty: 'WINZILLA_COMMISSION',
      createdAt: now,
    });
    saveDatabase();
    res.json({ claimed: pending, account: toPublicAccount(caller) });
  });

  // Deposit / Withdraw Chips: SDM -> Master -> Primary Dashboard
  app.post('/api/admin/accounts/:id/chips', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role === 'DASHBOARD') {
      res.status(403).json({ error: 'Dashboard desk only processes client Deposit/Withdraw requests.' });
      return;
    }
    if (caller.role === 'SDM' && !hasSdmPermission(caller, 'deposit_withdraw')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Deposit / Withdraw permission.' });
      return;
    }
    const visibleIds = caller.role === 'SDM' ? new Set(db.accounts.map((a) => a.id)) : getDescendantIds(caller.id);
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (!target || target.id === caller.id) {
      res.status(404).json({ error: 'Downline account not found.' });
      return;
    }
    if (target.role === 'SDM') {
      res.status(400).json({ error: 'Cannot transfer chips to or from Main Admin (SDM) accounts.' });
      return;
    }
    if (target.role === 'DASHBOARD') {
      if (target.isMultiLogin) {
        res.status(400).json({ error: 'Add or withdraw points on the Primary Dashboard desk, not Multi-Login staff.' });
        return;
      }
      const dashOwner = resolveEffectiveOwnerAccount(target);
      if (caller.role !== 'SDM' && dashOwner.id !== caller.id) {
        res.status(403).json({ error: 'You can only transfer points to your own connected Dashboard desk.' });
        return;
      }
    } else {
      if (!visibleIds.has(target.id)) {
        res.status(404).json({ error: 'Downline account not found.' });
        return;
      }
      if (caller.role !== 'SDM' && target.role === 'CLIENT') {
        res.status(403).json({ error: 'Master adds points to its Dashboard desk; Client deposits are processed by Dashboard.' });
        return;
      }
    }
    if (req.body?.callerPassword !== undefined) {
      const cp = String(req.body.callerPassword || '');
      if (!cp || !verifyPassword(cp, caller.passwordHash)) {
        res.status(400).json({ error: 'Invalid your password.' });
        return;
      }
    }

    const action = req.body?.action === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT';
    const amount = Number(req.body?.amount);
    const remark = String(req.body?.remark || `${action} by ${caller.username}`).trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }

    const withdrawToSdm =
      caller.role === 'SDM' &&
      target.role === 'DASHBOARD' &&
      action === 'WITHDRAW' &&
      req.body?.withdrawTo === 'SDM';
    const targetParent = target.parentId ? db.accounts.find((a) => a.id === target.parentId) : undefined;
    const poolAccount =
      target.role === 'DASHBOARD'
        ? caller.role === 'SDM'
          ? withdrawToSdm
            ? resolvePrimarySdm(caller)
            : resolveEffectiveOwnerAccount(target)
          : caller
        : target.role === 'CLIENT'
        ? resolveClientPoolAccount(caller, targetParent || caller)
        : caller.role === 'SDM' && targetParent && targetParent.role !== 'SDM'
        ? targetParent
        : caller.role === 'SDM'
        ? resolvePrimarySdm(caller)
        : caller;

    if (action === 'DEPOSIT') {
      if (poolAccount.chips < amount) {
        res.status(400).json({
          error: `Insufficient chips in ${poolAccount.username} (${poolAccount.chips.toLocaleString()} available).`,
        });
        return;
      }
      poolAccount.chips = Math.round((poolAccount.chips - amount) * 100) / 100;
      target.chips = Math.round((target.chips + amount) * 100) / 100;
    } else {
      if (target.chips < amount) {
        res.status(400).json({ error: 'Target account has insufficient available chips.' });
        return;
      }
      target.chips = Math.round((target.chips - amount) * 100) / 100;
      poolAccount.chips = Math.round((poolAccount.chips + amount) * 100) / 100;
    }

    const now = new Date().toISOString();
    db.ledger.unshift({
      id: `led-${Date.now()}-p`,
      accountId: poolAccount.id,
      username: poolAccount.username,
      type: action,
      credit: action === 'WITHDRAW' ? amount : 0,
      debit: action === 'DEPOSIT' ? amount : 0,
      balanceAfter: poolAccount.chips,
      remark: `${action === 'DEPOSIT' ? 'Transferred to' : 'Withdrawn from'} ${target.username}: ${remark}`,
      counterparty: target.username,
      createdAt: now,
    });
    db.ledger.unshift({
      id: `led-${Date.now()}-t`,
      accountId: target.id,
      username: target.username,
      type: action,
      credit: action === 'DEPOSIT' ? amount : 0,
      debit: action === 'WITHDRAW' ? amount : 0,
      balanceAfter: target.chips,
      remark,
      counterparty: poolAccount.username,
      createdAt: now,
    });
    saveDatabase();
    res.json({
      account: sanitizeAccountForAdmin(target, caller.role),
      caller: sanitizeAccountForAdmin(caller, caller.role),
      poolAccount: sanitizeAccountForAdmin(poolAccount, caller.role),
    });
  });

  // Settlement action (Admin ONLY settles Masters/Branches; Book + adds points & logs Minus, Book - cuts points if available & logs Plus)
  app.post('/api/admin/accounts/:id/settle', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role !== 'SDM') {
      res.status(403).json({
        error: 'Only Admin can perform Master/Branch settlement. Masters can view their Settlement Report.',
      });
      return;
    }
    if (!hasSdmPermission(caller, 'settlement') && !hasSdmPermission(caller, 'settlement_page')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Settling permission.' });
      return;
    }
    const target = db.accounts.find((a) => a.id === req.params.id);
    if (
      !target ||
      target.id === caller.id ||
      target.role === 'DASHBOARD' ||
      target.role === 'SDM' ||
      target.role === 'CLIENT'
    ) {
      res.status(404).json({ error: 'Target Master or Branch not found.' });
      return;
    }
    if (req.body?.callerPassword !== undefined) {
      const cp = String(req.body.callerPassword || '');
      if (!cp || !verifyPassword(cp, caller.passwordHash)) {
        res.status(400).json({ error: 'Invalid your password.' });
        return;
      }
    }

    const amount = Number(req.body?.amount);
    const method = ['CASH', 'BANK', 'CHIP_ADJUSTMENT'].includes(req.body?.method)
      ? (req.body.method as 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT')
      : 'CHIP_ADJUSTMENT';
    const remark = String(req.body?.remark || 'Master settlement cleared by Admin').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Settlement amount must be positive.' });
      return;
    }

    const result = executeAccountSettlement({
      target,
      amount: Math.round(amount * 100) / 100,
      method,
      remark,
      settledByUsername: caller.username,
      syncIntermediateAncestors: true,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    // Fresh reset when manual settlement clears pending balance to 0 with Monday/fresh reset remark
    if (
      Math.abs(target.settlementBalance) < 0.01 &&
      (req.body?.resetUplinePL === true || /monday|fresh/i.test(remark))
    ) {
      target.uplinkPL = 0;
      target.myPL = 0;
      target.settlementBalance = 0;
    }

    saveDatabase();
    res.json({ settlement: result.record, account: toPublicAccount(target) });
  });

  // Trigger Weekly Settlement Manually (Admin SDM ONLY — uses same Book+/Book- point & skip logic)
  app.post('/api/admin/settlement/run-weekly', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller || caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Main Admin (SDM) can run weekly auto-settlement.' });
      return;
    }
    if (!hasSdmPermission(caller, 'settlement') && !hasSdmPermission(caller, 'settlement_page')) {
      res.status(403).json({ error: 'Your Multi-Login account does not have Settling permission.' });
      return;
    }
    const summary = runWeeklyAutoSettlement(`AUTO (${caller.username})`);
    res.json({ ok: true, summary });
  });

  // Mass-Settle a Branch (Admin SDM ONLY: clears branch & downline settlement balances + optionally voids open bets)
  app.post('/api/admin/branches/:id/mass-settle', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    const caller = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!caller) {
      res.status(404).json({ error: 'Caller not found.' });
      return;
    }
    if (caller.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can perform branch mass-settlement.' });
      return;
    }

    const branch = db.accounts.find((a) => a.id === req.params.id);
    if (!branch || branch.role === 'CLIENT' || branch.role === 'DASHBOARD' || branch.id === caller.id) {
      res.status(404).json({ error: 'Branch or Master desk not found.' });
      return;
    }

    const method = ['CASH', 'BANK', 'CHIP_ADJUSTMENT'].includes(req.body?.method)
      ? (req.body.method as 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT')
      : 'CHIP_ADJUSTMENT';
    const remark = String(req.body?.remark || `Mass-settled branch ${branch.branchName}`).trim();
    const voidOpenBets = Boolean(req.body?.voidOpenBets);

    const branchScopeIds = getDescendantIds(branch.id);
    const now = new Date().toISOString();

    let voidedBetsCount = 0;
    if (voidOpenBets) {
      const openBets = db.bets.filter(
        (b) => branchScopeIds.has(b.userId) && (b.status === 'MATCHED' || b.status === 'OPEN')
      );
      if (openBets.length > 0) {
        const affectedUserIds = Array.from(new Set(openBets.map((b) => b.userId)));
        try {
          executeAtomicBatchSettlement(affectedUserIds, openBets, undefined, () => {
            const expBeforeByUser = new Map<string, number>();
            for (const bet of openBets) {
              if (!expBeforeByUser.has(bet.userId)) {
                expBeforeByUser.set(bet.userId, computeExpectedExposure(bet.userId));
              }
              bet.status = 'VOID';
              bet.pnl = 0;
              bet.cashoutLocked = false;
              bet.cashoutPendingCredit = 0;
              bet.settledAt = now;
              voidedBetsCount += 1;
            }
            for (const [uid, beforeExp] of expBeforeByUser.entries()) {
              const user = db.accounts.find((a) => a.id === uid);
              if (!user) continue;
              const afterExp = computeExpectedExposure(user.id);
              const releasedExp = Math.max(0, Math.round((beforeExp - afterExp) * 100) / 100);
              user.exposure = afterExp;
              user.chips = Math.round((user.chips + releasedExp) * 100) / 100;
              if (releasedExp > 0) {
                db.ledger.unshift({
                  id: `led-${Date.now()}-mv-${uid}`,
                  accountId: user.id,
                  username: user.username,
                  type: 'BET_SETTLED',
                  credit: 0,
                  debit: 0,
                  balanceAfter: user.chips,
                  remark: `Branch Mass-Settle Void (${releasedExp} exposure returned)`,
                  counterparty: caller.username,
                  createdAt: now,
                });
              }
            }
          });
        } catch (err: any) {
          res.status(400).json({ error: err?.message || 'Failed to void open bets atomically.' });
          return;
        }
      }
    }

    const roleOrder: Record<string, number> = { BR: 0, M: 1, SM: 2 };
    const unsettledBranches = db.accounts
      .filter(
        (a) =>
          branchScopeIds.has(a.id) &&
          (a.role === 'BR' || a.role === 'M' || a.role === 'SM') &&
          !a.isMultiLogin &&
          Math.abs(a.settlementBalance) >= 0.01
      )
      .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

    let settledAccountsCount = 0;
    let totalClearedAmount = 0;
    const skippedInsufficient: string[] = [];

    for (const acc of unsettledBranches) {
      const curBal = Math.round(acc.settlementBalance * 100) / 100;
      const amount = Math.round(Math.abs(curBal) * 100) / 100;
      if (amount <= 0) continue;

      const outcome = executeAccountSettlement({
        target: acc,
        amount,
        method,
        remark,
        settledByUsername: caller.username,
        syncIntermediateAncestors: true,
      });
      if (!outcome.ok) {
        skippedInsufficient.push(`${acc.username} (needs ${amount.toLocaleString()}, has ${acc.chips.toLocaleString()})`);
        continue;
      }

      totalClearedAmount = Math.round((totalClearedAmount + amount) * 100) / 100;
      settledAccountsCount += 1;
    }

    if (settledAccountsCount === 0 && voidedBetsCount === 0) {
      res.status(400).json({
        error: skippedInsufficient.length
          ? `Cannot settle minus balance due to insufficient points: ${skippedInsufficient.join(', ')}`
          : 'No pending settlement balance or open exposure to settle on this branch.',
      });
      return;
    }

    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: branch.id,
      username: branch.username,
      action: 'BRANCH_MASS_SETTLE',
      detail: `Mass-settled ${branch.branchName}: ${settledAccountsCount} account(s) cleared (${totalClearedAmount.toLocaleString()}), ${voidedBetsCount} open bet(s) voided${skippedInsufficient.length ? `, skipped insufficient points: ${skippedInsufficient.join('; ')}` : ''}`,
      ip: req.ip || '127.0.0.1',
      createdAt: now,
    });

    if (voidedBetsCount > 0) {
      reconcileAllExposures();
      reconcileAllUplinePL();
    }

    saveDatabase();
    res.json({
      branchName: branch.branchName,
      settledAccountsCount,
      totalClearedAmount,
      voidedBetsCount,
      skippedInsufficient,
    });
  });

  // Update Game API configuration per sport (Admin / SDM only)
  app.put('/api/admin/game-apis/:sport', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can configure Game APIs.' });
      return;
    }
    const sport = req.params.sport as SportKey;
    const cfg = db.gameApis.find((g) => g.sport === sport);
    if (!cfg) {
      res.status(404).json({ error: 'Game API slot not found.' });
      return;
    }

    if (typeof req.body?.enabled === 'boolean') cfg.enabled = req.body.enabled;
    if (typeof req.body?.endpointUrl === 'string') cfg.endpointUrl = req.body.endpointUrl.trim();
    if (['none', 'bearer', 'header', 'query'].includes(req.body?.authType)) {
      cfg.authType = req.body.authType;
    }
    if (typeof req.body?.authHeaderName === 'string' && req.body.authHeaderName.trim()) {
      cfg.authHeaderName = req.body.authHeaderName.trim();
    }
    if (typeof req.body?.apiKey === 'string' && req.body.apiKey.trim()) {
      cfg.apiKey = req.body.apiKey.trim();
    }
    if (typeof req.body?.pollIntervalSec === 'number' && req.body.pollIntervalSec >= 2) {
      cfg.pollIntervalSec = Math.min(300, Math.round(req.body.pollIntervalSec));
    }
    if (typeof req.body?.dataPath === 'string') {
      cfg.dataPath = req.body.dataPath.trim();
    }

    if (!cfg.endpointUrl) {
      cfg.lastStatus = 'unconfigured';
      cfg.lastMessage = `Ready for your ${cfg.label} API endpoint`;
    } else {
      lastGameApiPollAt.set(sport, 0);
    }

    saveDatabase();
    res.json({ gameApi: toPublicGameApi(cfg) });
  });

  // Test & Sync Live Game API safely through backend proxy
  app.post('/api/admin/game-apis/:sport/test', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can test and sync Game APIs.' });
      return;
    }
    const sport = req.params.sport as SportKey;
    const cfg = db.gameApis.find((g) => g.sport === sport);
    if (!cfg) {
      res.status(404).json({ error: 'Game API slot not found.' });
      return;
    }

    try {
      const result = await syncGameApiFromConfig(
        cfg,
        {
          endpointUrl: typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl : undefined,
          apiKey: typeof req.body?.apiKey === 'string' ? req.body.apiKey : undefined,
          authType: req.body?.authType,
          authHeaderName: typeof req.body?.authHeaderName === 'string' ? req.body.authHeaderName : undefined,
          dataPath: typeof req.body?.dataPath === 'string' ? req.body.dataPath : undefined,
        },
        Boolean(req.body?.syncToExchange)
      );

      if (!result.ok) {
        res.status(result.status ? 502 : 400).json({
          error: result.error || 'Failed to sync Game API.',
          status: result.status,
          preview: result.preview,
          gameApi: toPublicGameApi(cfg),
        });
        return;
      }

      lastGameApiPollAt.set(sport, Date.now());
      res.json({
        ok: true,
        status: result.status,
        importedCount: result.importedCount,
        gameApi: toPublicGameApi(cfg),
        preview: result.preview,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reach API endpoint.';
      cfg.lastStatus = 'error';
      cfg.lastSyncAt = new Date().toISOString();
      cfg.lastMessage = msg;
      saveDatabase();
      res.status(400).json({ error: msg, gameApi: toPublicGameApi(cfg) });
    }
  });

  // Add or update managed Match/Market
  app.post('/api/admin/matches', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role === 'DASHBOARD') {
      res.status(403).json({ error: 'Dashboard desk cannot manage matches.' });
      return;
    }
    const sport = String(req.body?.sport || 'cricket') as SportKey;
    const title = String(req.body?.title || '').trim();
    const league = String(req.body?.league || 'Exchange Market').trim();
    const startTime = String(req.body?.startTime || 'Live').trim();
    const runnerA = String(req.body?.runnerA || 'Team A').trim();
    const runnerB = String(req.body?.runnerB || 'Team B').trim();
    const backA = Number(req.body?.backA || 1.9);
    const layA = Number(req.body?.layA || 1.94);
    const backB = Number(req.body?.backB || 2.02);
    const layB = Number(req.body?.layB || 2.06);

    if (!title || !ALL_SPORTS.includes(sport)) {
      res.status(400).json({ error: 'Valid sport and match title required.' });
      return;
    }

    const match: MatchMarket = {
      id: `match-${Date.now()}`,
      sport,
      league,
      title,
      startTime,
      isLive: Boolean(req.body?.isLive ?? true),
      hasMO: true,
      hasBM: Boolean(req.body?.hasBM ?? sport === 'cricket'),
      hasFancy: Boolean(req.body?.hasFancy ?? sport === 'cricket'),
      betLocked: false,
      source: 'managed',
      runners: [
        { name: runnerA, backPrice: backA, backSize: '25K', layPrice: layA, laySize: '25K' },
        { name: runnerB, backPrice: backB, backSize: '25K', layPrice: layB, laySize: '25K' },
      ],
    };

    db.matches.unshift(match);
    saveDatabase();
    res.json({ match });
  });

  app.patch('/api/admin/matches/:id', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role === 'DASHBOARD') {
      res.status(403).json({ error: 'Dashboard desk cannot manage matches.' });
      return;
    }
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const wasLive = match.isLive;
    const wasLocked = match.betLocked;
    if (typeof req.body?.betLocked === 'boolean') match.betLocked = req.body.betLocked;
    if (typeof req.body?.isLive === 'boolean') match.isLive = req.body.isLive;
    if (typeof req.body?.hasBM === 'boolean') match.hasBM = req.body.hasBM;
    if (typeof req.body?.hasFancy === 'boolean') match.hasFancy = req.body.hasFancy;
    if (Array.isArray(req.body?.runners)) match.runners = req.body.runners;

    // Atomically finalize locked Cash Out bets, balanced MO/BM books, and unmatched OPEN orders
    // whenever a match is switched OFF (live -> off) or locked
    let creditedCashoutCount = 0;
    const nowEnded = match.isLive === false || match.betLocked === true;
    if ((wasLive && match.isLive === false) || (!wasLocked && match.betLocked === true)) {
      const now = new Date().toISOString();
      const pendingCashouts =
        wasLive && match.isLive === false
          ? db.bets.filter((b) => b.matchId === match.id && b.status === 'MATCHED' && b.cashoutLocked)
          : [];
      const activeMoBm =
        wasLive && match.isLive === false
          ? db.bets.filter(
              (b) =>
                b.matchId === match.id &&
                b.status === 'MATCHED' &&
                !b.cashoutLocked &&
                (b.marketType === 'MO' || b.marketType === 'BM')
            )
          : [];
      const unmatchedOpen = nowEnded
        ? db.bets.filter((b) => b.matchId === match.id && b.status === 'OPEN' && b.marketType !== 'CASINO')
        : [];
      const batchBets = Array.from(new Set([...pendingCashouts, ...activeMoBm, ...unmatchedOpen]));
      const affectedUids = Array.from(new Set(batchBets.map((b) => b.userId)));

      if (batchBets.length > 0) {
        executeAtomicBatchSettlement(affectedUids, batchBets, match, () => {
          for (const ob of unmatchedOpen) {
            const user = db.accounts.find((a) => a.id === ob.userId);
            if (!user) continue;
            const beforeExp = computeExpectedExposure(user.id);
            ob.status = 'VOID';
            ob.pnl = 0;
            ob.cashoutLocked = false;
            ob.settledAt = now;
            const afterExp = computeExpectedExposure(user.id);
            const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
            user.exposure = afterExp;
            user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
            db.ledger.unshift({
              id: `led-${Date.now()}-moffopen-${ob.id}`,
              accountId: user.id,
              username: user.username,
              type: 'BET_SETTLED',
              credit: 0,
              debit: 0,
              balanceAfter: user.chips,
              remark: `Unmatched Order Cancelled (Market Closed): ${ob.runnerName} (${ob.matchTitle})`,
              counterparty: req.auth?.username || 'EXCHANGE_CASHOUT',
              createdAt: now,
            });
          }

          for (const bet of pendingCashouts) {
            const user = db.accounts.find((a) => a.id === bet.userId);
            if (!user) continue;
            creditLockedCashoutBet(bet, user, req.auth?.username || 'EXCHANGE_CASHOUT', 'Match Off', now);
            creditedCashoutCount += 1;
          }

          // Also auto-finalize any balanced auto-hedged MO/BM market books where Profit_A == Profit_B
          const userMktGroups = new Map<string, { userId: string; marketType: 'MO' | 'BM'; bets: BetRecord[] }>();
          for (const b of activeMoBm) {
            const mt = b.marketType === 'BM' ? 'BM' : 'MO';
            const k = `${b.userId}::${resolveBetExposureMarketKey(b, db.matches)}`;
            let g = userMktGroups.get(k);
            if (!g) {
              g = { userId: b.userId, marketType: mt, bets: [] };
              userMktGroups.set(k, g);
            }
            g.bets.push(b);
          }
          for (const grp of userMktGroups.values()) {
            const user = db.accounts.find((a) => a.id === grp.userId);
            if (!user) continue;
            const rNames = getMarketRunnerNamesFromMatches(match.id, grp.marketType, grp.bets, db.matches);
            if (rNames.length < 2) continue;
            const pnls = rNames.map((rName) =>
              grp.bets.reduce((sum, b) => {
                const won = (b.side === 'BACK' && b.runnerName === rName) || (b.side === 'LAY' && b.runnerName !== rName);
                return sum + (won ? b.potentialProfit : -b.liability);
              }, 0)
            );
            const minP = Math.min(...pnls);
            const maxP = Math.max(...pnls);
            if (Math.abs(maxP - minP) < 1) {
              settleUserMatchMarketGroup(
                user,
                grp.bets,
                match.id,
                grp.marketType,
                rNames[0],
                false,
                req.auth?.username || 'EXCHANGE_CASHOUT',
                'Balanced Cashout Match Off',
                now
              );
              creditedCashoutCount += grp.bets.length;
            }
          }
        });
      }
      reconcileAllExposures();
      reconcileAllUplinePL();
    }

    saveDatabase();
    res.json({ match, creditedCashoutCount });
  });

  // Delete a Match/Market (SDM only, only when no open bets exist)
  app.delete('/api/admin/matches/:id', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can delete matches.' });
      return;
    }
    const idx = db.matches.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const hasOpenBets = db.bets.some((b) => b.matchId === req.params.id && b.status === 'MATCHED');
    if (hasOpenBets) {
      res.status(400).json({ error: 'Cannot delete match while open matched bets exist. Settle or void bets first.' });
      return;
    }
    const [removed] = db.matches.splice(idx, 1);
    db.history.unshift({
      id: `hist-${Date.now()}`,
      accountId: req.auth.sub,
      username: req.auth.username,
      action: 'MATCH_REMOVED',
      detail: `Removed match "${removed.title}" (${removed.sport})`,
      ip: req.ip || '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();
    res.json({ ok: true, removedId: removed.id });
  });

  // Settle or Void a Bet (Profit -> Client ID; House outcome -> Upline)
  app.post('/api/admin/bets/:id/settle', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM' && req.auth?.role !== 'SM') {
      res.status(403).json({ error: 'Only Admin or Super Master can settle bets.' });
      return;
    }
    const bet = db.bets.find((b) => b.id === req.params.id);
    if (!bet || (bet.status !== 'MATCHED' && bet.status !== 'OPEN')) {
      res.status(400).json({ error: 'Open bet not found.' });
      return;
    }
    const outcome = (bet.status === 'OPEN' ? 'VOID' : req.body?.outcome) as 'WON' | 'LOST' | 'VOID';
    if (!['WON', 'LOST', 'VOID'].includes(outcome)) {
      res.status(400).json({ error: 'Outcome must be WON, LOST, or VOID.' });
      return;
    }

    const user = db.accounts.find((a) => a.id === bet.userId);
    if (!user) {
      res.status(404).json({ error: 'Bettor account not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    try {
      const cashoutSettled = executeAtomicBatchSettlement([user.id], [bet], undefined, () => {
        // Honor locked Cash Out payout when settling a cashed-out bet as WON/LOST
        if (bet.cashoutLocked && (outcome === 'WON' || outcome === 'LOST')) {
          creditLockedCashoutBet(bet, user, req.auth!.username, 'Match Settled', nowIso);
          return true;
        }

        const beforeExp = computeExpectedExposure(user.id);
        let grossPnl = 0;
        let isVoidOutcome = false;
        if (outcome === 'WON') {
          bet.status = 'SETTLED_WON';
          grossPnl = bet.potentialProfit;
          bet.pnl = grossPnl;
        } else if (outcome === 'LOST') {
          bet.status = 'SETTLED_LOST';
          grossPnl = -bet.liability;
          bet.pnl = grossPnl;
        } else {
          bet.status = 'VOID';
          bet.pnl = 0;
          bet.cashoutLocked = false;
          isVoidOutcome = true;
        }
        bet.settledAt = nowIso;

        const afterExp = computeExpectedExposure(user.id);
        const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
        const releasedExp = Math.max(0, expDelta);
        user.exposure = afterExp;

        const betSportLabel = bet.sport ? bet.sport.charAt(0).toUpperCase() + bet.sport.slice(1) : 'Sports';
        const betMktLabel = bet.marketTitle || (bet.marketType === 'BM' ? 'Bookmaker' : bet.marketType === 'FANCY' ? 'Fancy' : 'Match Odds');
        if (isVoidOutcome) {
          user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
          db.ledger.unshift({
            id: `led-${Date.now()}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: 0,
            debit: 0,
            balanceAfter: user.chips,
            remark: `${betSportLabel} / ${bet.matchTitle} / ${betMktLabel} / ${bet.runnerName} (VOID)`,
            counterparty: req.auth!.username,
            createdAt: nowIso,
          });
        } else {
          const commRate = bet.marketType === 'MO' && grossPnl > 0 ? getMatchOddsCommissionPct(user) : 0;
          const commAmt = commRate > 0 ? Math.round(grossPnl * (commRate / 100) * 100) / 100 : 0;
          const netClientPnl = Math.round((grossPnl - commAmt) * 100) / 100;
          bet.pnl = netClientPnl;

          user.myPL = Math.round((user.myPL + netClientPnl) * 100) / 100;
          user.settlementBalance = Math.round((user.settlementBalance + netClientPnl) * 100) / 100;
          applyUplinePLFlow(user, grossPnl, { marketType: bet.marketType });
          user.chips = Math.max(0, Math.round((user.chips + expDelta + netClientPnl) * 100) / 100);

          db.ledger.unshift({
            id: `led-${Date.now()}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: grossPnl > 0 ? grossPnl : 0,
            debit: grossPnl < 0 ? Math.abs(grossPnl) : 0,
            balanceAfter: Math.round((user.chips + commAmt) * 100) / 100,
            remark: `${betSportLabel} / ${bet.matchTitle} / ${betMktLabel} / ${bet.runnerName} (${outcome}, Net P/L: ${grossPnl >= 0 ? `+${grossPnl}` : grossPnl})`,
            counterparty: req.auth!.username,
            createdAt: nowIso,
          });
          if (commAmt > 0) {
            db.ledger.unshift({
              id: `led-${Date.now()}-comm`,
              accountId: user.id,
              username: user.username,
              type: 'COMMISSION',
              credit: 0,
              debit: commAmt,
              balanceAfter: user.chips,
              remark: `Diamond Commission (${commRate}% on Match Odds Net Profit +${grossPnl}): -${commAmt}`,
              counterparty: req.auth!.username,
              createdAt: nowIso,
            });
          }
        }
        return false;
      });
      reconcileAllExposures();
      reconcileAllUplinePL();
      saveDatabase();
      res.json({ bet, ...(cashoutSettled ? { cashoutCredited: true } : {}) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bet settlement failed and rolled back.';
      res.status(400).json({ error: msg });
    }
  });

  // Settle all open bets on a Match by declaring winning runner or VOID (Idempotent + Atomic Rollback)
  app.post('/api/admin/matches/:id/settle-all', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin can settle an entire match.' });
      return;
    }
    const match = db.matches.find((m) => m.id === req.params.id);
    const hasOpenBetsForMatch = db.bets.some(
      (b) => b.matchId === req.params.id && (b.status === 'MATCHED' || b.status === 'OPEN')
    );
    if (!match && !hasOpenBetsForMatch) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const targetMatchId = match?.id || req.params.id;
    const sampleBetTitle =
      db.bets.find((b) => b.matchId === targetMatchId)?.matchTitle || targetMatchId;
    const winnerRunner = String(req.body?.winnerRunner || '').trim();
    const isVoid = winnerRunner === '__VOID__';
    if (!isVoid && (!match || !match.runners.some((r) => r.name === winnerRunner))) {
      const hasRunnerBet = db.bets.some(
        (b) =>
          b.matchId === targetMatchId &&
          (b.status === 'MATCHED' || b.status === 'OPEN') &&
          b.runnerName.trim().toLowerCase() === winnerRunner.toLowerCase()
      );
      if (!hasRunnerBet) {
        res.status(400).json({ error: 'Select a valid winning runner or VOID.' });
        return;
      }
    }

    const settleKey = `${targetMatchId}::MO_BM`;
    if (settlementInFlight.has(settleKey)) {
      res.status(409).json({ error: 'Settlement already in progress for this market.' });
      return;
    }

    const openBets = db.bets.filter(
      (b) =>
        b.matchId === targetMatchId &&
        (b.status === 'MATCHED' || b.status === 'OPEN') &&
        (isVoid || b.marketType !== 'FANCY' || b.status === 'OPEN')
    );
    if (openBets.length === 0 && db.settledMarkets?.[settleKey]) {
      res.status(409).json({ error: 'Market is already settled (double-settlement prevented).' });
      return;
    }

    settlementInFlight.add(settleKey);
    const now = new Date().toISOString();
    let creditedCashoutCount = 0;
    let voidedOpenOrdersCount = 0;

    try {
      const affectedUserIds = Array.from(new Set(openBets.map((b) => b.userId)));
      executeAtomicBatchSettlement(affectedUserIds, openBets, match, () => {
        const groupedMoBm = new Map<string, { userId: string; marketType: 'MO' | 'BM'; bets: BetRecord[] }>();

        for (const bet of openBets) {
          const user = db.accounts.find((a) => a.id === bet.userId);
          if (!user) continue;

          // Unmatched OPEN orders (including Fancy OPEN orders on ended match) are voided and exposure released
          if (bet.status === 'OPEN') {
            const beforeExp = computeExpectedExposure(user.id);
            bet.status = 'VOID';
            bet.pnl = 0;
            bet.cashoutLocked = false;
            bet.settledAt = now;
            const afterExp = computeExpectedExposure(user.id);
            const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
            user.exposure = afterExp;
            user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
            voidedOpenOrdersCount += 1;
            db.ledger.unshift({
              id: `led-${Date.now()}-voidopen-${bet.id}`,
              accountId: user.id,
              username: user.username,
              type: 'BET_SETTLED',
              credit: 0,
              debit: 0,
              balanceAfter: user.chips,
              remark: `Unmatched Order Cancelled (Match Settled): ${bet.runnerName} (${bet.matchTitle})`,
              counterparty: req.auth!.username,
              createdAt: now,
            });
            continue;
          }

          if (!isVoid && bet.cashoutLocked) {
            creditLockedCashoutBet(bet, user, req.auth!.username, 'Match Off/Settled', now);
            creditedCashoutCount += 1;
            continue;
          }

          if (!bet.cashoutLocked && (bet.marketType === 'MO' || bet.marketType === 'BM')) {
            const key = `${bet.userId}::${resolveBetExposureMarketKey(bet, db.matches)}`;
            let grp = groupedMoBm.get(key);
            if (!grp) {
              grp = { userId: bet.userId, marketType: bet.marketType, bets: [] };
              groupedMoBm.set(key, grp);
            }
            grp.bets.push(bet);
            continue;
          }

          // Match Abandoned / __VOID__ fallback for remaining bets (including FANCY when entire match is voided)
          const beforeExp = computeExpectedExposure(user.id);
          bet.status = 'VOID';
          bet.pnl = 0;
          bet.cashoutLocked = false;
          bet.settledAt = now;
          const afterExp = computeExpectedExposure(user.id);
          const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
          user.exposure = afterExp;
          user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
          db.ledger.unshift({
            id: `led-${Date.now()}-${bet.id}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: 0,
            debit: 0,
            balanceAfter: user.chips,
            remark: `Match Settled (VOID): ${bet.matchTitle}`,
            counterparty: req.auth!.username,
            createdAt: now,
          });
        }

        // Batch-process user groups in chunks of 500
        const groupEntries = Array.from(groupedMoBm.values());
        for (let idx = 0; idx < groupEntries.length; idx += 500) {
          const batch = groupEntries.slice(idx, idx + 500);
          for (const grp of batch) {
            const user = db.accounts.find((a) => a.id === grp.userId);
            if (!user) continue;
            settleUserMatchMarketGroup(
              user,
              grp.bets,
              targetMatchId,
              grp.marketType,
              winnerRunner,
              isVoid,
              req.auth!.username,
              'Match Settled',
              now
            );
            reconcileAccountExposure(user);
            assertPositiveBalanceConstraint(user);
          }
        }

        if (match) {
          match.betLocked = true;
          match.isLive = false;
        }
        if (!db.settledMarkets) db.settledMarkets = {};
        db.settledMarkets[settleKey] = {
          winner: winnerRunner,
          settledAt: now,
          settledBy: req.auth!.username,
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Settlement failed and was rolled back.';
      res.status(400).json({ error: msg });
      return;
    } finally {
      settlementInFlight.delete(settleKey);
    }

    reconcileAllExposures();
    reconcileAllUplinePL();
    saveDatabase();
    res.json({ settledCount: openBets.length, creditedCashoutCount, voidedOpenOrdersCount });
  });

  // Settle or Void a Fancy / Session Market atomically by actual final score (0% Commission)
  app.post('/api/admin/matches/:id/settle-fancy', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM' && req.auth?.role !== 'SM') {
      res.status(403).json({ error: 'Only Admin or Super Master can settle Fancy sessions.' });
      return;
    }
    const match = db.matches.find((m) => m.id === req.params.id);
    const targetMatchId = match?.id || req.params.id;
    const rawSessionKey = String(req.body?.sessionKey || '').trim().toUpperCase();
    if (!rawSessionKey) {
      res.status(400).json({ error: 'Valid Fancy sessionKey is required.' });
      return;
    }
    const rawOutcome = String(req.body?.actualScore ?? req.body?.outcome ?? '').trim().toUpperCase();
    const isVoid = rawOutcome === '__VOID__' || rawOutcome === 'VOID';
    const binaryToken = parseBinaryFancyOutcomeToken(rawOutcome);
    const actualScore = rawOutcome === '' || binaryToken ? NaN : Number(rawOutcome);
    if (!isVoid && !binaryToken && (!Number.isFinite(actualScore) || actualScore < 0 || actualScore > 100000)) {
      res.status(400).json({ error: 'Provide a valid non-negative actualScore, YES/NO, or VOID.' });
      return;
    }
    const normalizedOutcome: number | string | undefined = isVoid
      ? undefined
      : binaryToken
      ? binaryToken === 'YES'
        ? '__YES_WIN__'
        : '__NO_WIN__'
      : actualScore;
    const outcomeDisplay = isVoid ? '__VOID__' : binaryToken || actualScore;

    const settleKey = `${targetMatchId}::FANCY::${rawSessionKey}`;
    if (settlementInFlight.has(settleKey)) {
      res.status(409).json({ error: 'Fancy settlement already in progress for this session.' });
      return;
    }

    const sessionBets = db.bets.filter(
      (b) =>
        b.matchId === targetMatchId &&
        b.marketType === 'FANCY' &&
        (b.status === 'MATCHED' || b.status === 'OPEN') &&
        extractFancySessionInfo(b.runnerName).sessionKey === rawSessionKey
    );
    if (sessionBets.length === 0) {
      const msg = db.settledMarkets?.[settleKey]
        ? 'Fancy session already settled (double-settlement prevented).'
        : !match
        ? 'Match not found and no open bets exist for this Fancy session.'
        : 'No open bets found for this Fancy session.';
      res.status(db.settledMarkets?.[settleKey] ? 409 : !match ? 404 : 400).json({ error: msg });
      return;
    }

    settlementInFlight.add(settleKey);
    const now = new Date().toISOString();

    try {
      const affectedUserIds = Array.from(new Set(sessionBets.map((b) => b.userId)));
      executeAtomicBatchSettlement(affectedUserIds, sessionBets, undefined, () => {
        const byUser = new Map<string, BetRecord[]>();
        for (const b of sessionBets) {
          let list = byUser.get(b.userId);
          if (!list) {
            list = [];
            byUser.set(b.userId, list);
          }
          list.push(b);
        }

        for (const [uid, uBets] of byUser.entries()) {
          const user = db.accounts.find((a) => a.id === uid);
          if (!user) continue;
          const beforeExp = computeExpectedExposure(user.id);
          let netSessionPL = 0;

          for (const b of uBets) {
            if (b.status === 'OPEN' || isVoid) {
              b.status = 'VOID';
              b.pnl = 0;
              b.cashoutLocked = false;
              b.settledAt = now;
              continue;
            }
            const calc = calculateSettlementPL(b, { result: normalizedOutcome, status: 'SETTLED' });
            if (calc.isVoid) {
              b.status = 'VOID';
              b.pnl = 0;
              b.cashoutLocked = false;
              b.settledAt = now;
              continue;
            }
            const bPnl = calc.netPL;
            b.status = bPnl >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST';
            b.pnl = bPnl;
            b.settledAt = now;
            netSessionPL = Math.round((netSessionPL + bPnl) * 100) / 100;
          }

          const afterExp = computeExpectedExposure(user.id);
          const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
          user.exposure = afterExp;
          // 0% Commission on Fancy/Session per Diamond Exchange rules
          user.chips = Math.max(0, Math.round((user.chips + expDelta + netSessionPL) * 100) / 100);
          if (netSessionPL !== 0) {
            user.myPL = Math.round((user.myPL + netSessionPL) * 100) / 100;
            user.settlementBalance = Math.round((user.settlementBalance + netSessionPL) * 100) / 100;
            applyUplinePLFlow(user, netSessionPL, { marketType: 'FANCY' });
          }
          reconcileAccountExposure(user);
          assertPositiveBalanceConstraint(user);

          const fcySportRaw = match?.sport || sessionBets[0]?.sport || 'sports';
          const fcySportLabel = fcySportRaw.charAt(0).toUpperCase() + fcySportRaw.slice(1);
          const fcyMatchTitle = match?.title || sessionBets[0]?.matchTitle || targetMatchId;
          db.ledger.unshift({
            id: `led-${Date.now()}-fcy-${uid}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: !isVoid && netSessionPL > 0 ? netSessionPL : 0,
            debit: !isVoid && netSessionPL < 0 ? Math.abs(netSessionPL) : 0,
            balanceAfter: user.chips,
            remark: isVoid
              ? `${fcySportLabel} / ${fcyMatchTitle} / Fancy / ${rawSessionKey} (VOID)`
              : `${fcySportLabel} / ${fcyMatchTitle} / Fancy / ${rawSessionKey} (Result: ${outcomeDisplay}, Net P/L: ${netSessionPL >= 0 ? `+${netSessionPL}` : netSessionPL})`,
            counterparty: req.auth!.username,
            createdAt: now,
          });
        }

        if (!db.settledMarkets) db.settledMarkets = {};
        db.settledMarkets[settleKey] = {
          winner: String(outcomeDisplay),
          settledAt: now,
          settledBy: req.auth!.username,
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fancy settlement failed and was rolled back.';
      res.status(400).json({ error: msg });
      return;
    } finally {
      settlementInFlight.delete(settleKey);
    }

    reconcileAllExposures();
    reconcileAllUplinePL();
    saveDatabase();
    res.json({ ok: true, settledCount: sessionBets.length, sessionKey: rawSessionKey, result: outcomeDisplay });
  });

  // Rollback Match Settlement (ACID Reversal: Re-lock exposure, reverse net P/L, audit ledger ROLLBACK, allow negative balance support)
  app.post('/api/admin/matches/:id/rollback', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (SDM) can rollback a match settlement.' });
      return;
    }
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const marketType = String(req.body?.marketType || 'MO').trim().toUpperCase();
    const sessionKey = String(req.body?.sessionKey || '').trim().toUpperCase();
    const settleKey = marketType === 'FANCY' ? `${match.id}::FANCY::${sessionKey}` : `${match.id}::MO_BM`;

    if (!db.settledMarkets?.[settleKey]) {
      res.status(400).json({ error: 'Market is not settled yet, cannot rollback.' });
      return;
    }

    if (settlementInFlight.has(settleKey)) {
      res.status(409).json({ error: 'Settlement or rollback already in flight for this market.' });
      return;
    }

    settlementInFlight.add(settleKey);
    const now = new Date().toISOString();

    try {
      const settledBets = db.bets.filter(
        (b) =>
          b.matchId === match.id &&
          (b.status === 'SETTLED_WON' || b.status === 'SETTLED_LOST') &&
          (marketType === 'FANCY' ? extractFancySessionInfo(b.runnerName).sessionKey === sessionKey : (b.marketType === 'MO' || b.marketType === 'BM'))
      );

      const affectedUserIds = Array.from(new Set(settledBets.map((b) => b.userId)));
      executeAtomicBatchSettlement(
        affectedUserIds,
        settledBets,
        match,
        () => {
          for (const bet of settledBets) {
            const user = db.accounts.find((a) => a.id === bet.userId);
            if (!user) continue;

            const lastSettledLedger = db.ledger.find(
              (l) => l.accountId === user.id && l.type === 'BET_SETTLED' && l.remark.includes(match.title) && !l.isReversed
            );

            // Full Net P&L Reversal (Rule 1: reverse previous P/L including commission effect)
            const netPlReversal = -Number(bet.pnl || 0);
            user.chips = Math.round((user.chips + netPlReversal) * 100) / 100; // Negative balance permitted per architecture rules
            user.myPL = Math.round((user.myPL - (bet.pnl || 0)) * 100) / 100;
            user.settlementBalance = Math.round((user.settlementBalance - (bet.pnl || 0)) * 100) / 100;

            if (lastSettledLedger) {
              lastSettledLedger.isReversed = true;
            }

            bet.status = 'MATCHED';
            bet.pnl = 0;
            bet.cashoutLocked = false;
            (bet as any).settledAt = undefined;

            db.ledger.unshift({
              id: `led-${Date.now()}-rb-${bet.id}`,
              accountId: user.id,
              username: user.username,
              type: 'ROLLBACK',
              credit: netPlReversal > 0 ? netPlReversal : 0,
              debit: netPlReversal < 0 ? Math.abs(netPlReversal) : 0,
              balanceAfter: user.chips,
              remark: `Result Rollback / Reversal: ${match.title} (${bet.runnerName})`,
              counterparty: req.auth!.username,
              createdAt: now,
            });
          }

          // Re-lock exposure for active matched bets
          for (const uid of affectedUserIds) {
            const user = db.accounts.find((a) => a.id === uid);
            if (user) reconcileAccountExposure(user);
          }

          if (db.settledMarkets) delete db.settledMarkets[settleKey];
          match.betLocked = false;
          match.isLive = true;
        },
        { allowNegativeBalance: true }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Rollback failed and was aborted safely.';
      res.status(400).json({ error: msg });
      return;
    } finally {
      settlementInFlight.delete(settleKey);
    }

    reconcileAllExposures();
    reconcileAllUplinePL();
    saveDatabase();
    res.json({ ok: true, message: 'Market settlement successfully rolled back. Market is reopened for re-settling.' });
  });

  const safeEqualUtf8 = (a: string, b: string): boolean => {
    if (!a || !b || a.length !== b.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
    } catch {
      return false;
    }
  };

  // =========================================================================
  // BETNEX API v1 (Document v2.2) Live Casino Integration & System Callback
  // Test Base: http://livecasinoapi.betnex.co:8055/casino
  // Prod Base: https://livecasinoapi.betnex.co/casino
  // =========================================================================
  const BETNEX_CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  let betnexProvidersCache: { fetchedAt: number; providers: BetnexProviderItem[] } | null = null;
  let betnexAllCatalogSlugsCache: { fetchedAt: number; slugs: Set<string> } | null = null;
  let betnexFeaturedGamesCache: { fetchedAt: number; games: BetnexCatalogGame[] } | null = null;
  const betnexGamesCache = new Map<string, { fetchedAt: number; games: BetnexCatalogGame[] }>();
  const betnexGameMetaById = new Map<string, { name: string; provider: string }>();

  const BETNEX_CATALOG_PROVIDER_ALIASES: Record<string, string[]> = {
    PG: ['PGSOFT'],
    EVOASIA: ['EVOLUTIONLIVE'],
    PPLIVE: ['PRAGMATICLIVE'],
    PP: ['PRAGMATICSLOTS', 'PRAGMATICLIVE'],
    JL: ['JILIGAMING'],
    KM: ['KINGMIDAS'],
    SEXY: ['SEXYGAMING'],
    FACHAI: ['FACHAIGAMING'],
    RELAX: ['RELAXGAMING'],
    HACKSAWWORLD: ['HACKSAW'],
    TURBOASIA: ['TURBOGAMES'],
    BTGASIA: ['BTGAMING', 'BIGTIMEGAMING'],
    NETENTASIA: ['NETENT'],
    NLCASIA: ['NLC'],
    RTASIA: ['REDTIGER'],
    PTASIA: ['PLAYTECH', 'PLAYTECHSLOTS', 'PLAYTECHLIVE'],
    SA: ['SAGAMING'],
    WM: ['WMCASINO'],
    ON: ['ONGAMING'],
    UG: ['UNITEDGAMING'],
    SABA: ['SABASPORTS'],
    PGS: ['PGSGAMING'],
    BTI: ['BTISPORTS'],
    CMD: ['CMDSPORTS'],
    ASKMESLOT: ['ASKME'],
    GALAXSYS: ['GALAXYS'],
    PENGUINKING: ['PENGUINEKING'],
    LUCKSPORT: ['LUCKYSPORTS'],
    BW: ['BESTWIN'],
    EAZY: ['EAZYGAMING'],
    EVOPLAYASIA: ['EVOPLAY'],
    DREAM: ['DREAMGAMING'],
    AG: ['CASINOGAME', 'CASINOLOBBY'],
    CASINO: ['CASINOGAME', 'CASINOLOBBY'],
    FUNKYGAMES: ['FUNKEYGAMES'],
    DRAGONSOFT: ['DRAGONSOFT'],
    DRAGOONSOFT: ['DRAGONSOFT'],
  };

  const BETNEX_FEATURED_PROVIDER_CODES = [
    'EVOASIA',
    'EZUGI',
    'PPLIVE',
    'MAC88',
    'SPRIBE',
    'PG',
    'JL',
    'SEXY',
    'JDB',
    'CQ9',
    'KM',
    'SMARTSOFT',
    'FACHAI',
    'PP',
    'V8',
    'T1',
    'RELAX',
    'HACKSAWWORLD',
    'YEEBET',
    'WM',
  ];

  const BETNEX_LIVE_PROVIDERS_SET = new Set([
    'EVOASIA',
    'EZUGI',
    'PPLIVE',
    'SEXY',
    'YEEBET',
    'WM',
    'SA',
    'ON',
    'ASTAR',
    'DREAM',
    'BG',
    'BIGGAMING',
    'CREEDROOMZ',
    'VIVO',
    'FOXYLIVE',
    'IMAGINELIVE',
    'ICONIC21',
    'SKYWINDCASINO',
    'SKYWINDLIVE',
    'CASINO',
    'AG',
  ]);

  const BETNEX_CATEGORY_ORDER = [
    'Live Casino',
    'Crash & Instant',
    'Slots',
    'Table & Cards',
    'Fishing & Arcade',
    'Bingo & Lottery',
    'Sports & Virtual',
  ];

  const normalizeBetnexCategory = (rawType: string, providerCode: string, gameName: string): string => {
    const t = rawType.trim().toLowerCase();
    const p = providerCode.trim().toUpperCase();
    const n = gameName.trim().toLowerCase();

    if (
      t.includes('crash') ||
      t === 'mines' ||
      t === 'instant' ||
      t === 'scratch' ||
      t === 'color' ||
      t === 'casual' ||
      /\b(aviator|crash|mines|plinko|limbo|hilo|jetx|spaceman)\b/.test(n)
    ) {
      return 'Crash & Instant';
    }
    if (
      t.includes('live') ||
      t === 'casino' ||
      t === 'lobby' ||
      t.includes('game show') ||
      (t === 'unknown' && BETNEX_LIVE_PROVIDERS_SET.has(p))
    ) {
      return 'Live Casino';
    }
    if (
      t === 'table' ||
      t === 'card' ||
      t === 'poker' ||
      t.includes('hundred') ||
      /\b(roulette|baccarat|blackjack|teen patti|andar bahar|dragon tiger|sic bo|poker)\b/.test(n)
    ) {
      if (BETNEX_LIVE_PROVIDERS_SET.has(p)) return 'Live Casino';
      return 'Table & Cards';
    }
    if (
      t === 'fish' ||
      t === 'arcade' ||
      t === 'monster' ||
      t === 'marbles' ||
      t === 'animal' ||
      t === 'cockfighting'
    ) {
      return 'Fishing & Arcade';
    }
    if (t === 'bingo' || t === 'lottery' || t === 'keno') {
      return 'Bingo & Lottery';
    }
    if (t === 'sports' || t === 'virtual') {
      return 'Sports & Virtual';
    }
    if (t === 'mini') {
      return p === 'MAC88' ? 'Crash & Instant' : 'Slots';
    }
    if (t === 'slot' || t === 'classic' || t === 'unknown') {
      return 'Slots';
    }
    return 'Slots';
  };

  const getBetnexConfig = () => {
    const mode: 'test' | 'production' =
      process.env.BETNEX_MODE?.trim().toLowerCase() === 'production' ? 'production' : 'test';
    const baseUrl = (process.env.BETNEX_BASE_URL || 'https://livecasinoapi.betnex.co/casino')
      .trim()
      .replace(/\/+$/, '');
    const catalogBaseUrl = baseUrl.includes(':8055')
      ? 'https://livecasinoapi.betnex.co/casino'
      : baseUrl;
    const apiKey = (process.env.BETNEX_API_KEY || '').trim();
    const encryptionKey = (process.env.BETNEX_ENCRYPTION_KEY || '').trim();
    const rawPrefix = (process.env.BETNEX_USER_PREFIX || 'wz')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const userPrefix = (rawPrefix.length >= 2 ? rawPrefix.slice(0, 3) : 'wz');
    const currency = (process.env.BETNEX_CURRENCY || 'INR').trim().toUpperCase() || 'INR';
    const allowedIps = (process.env.BETNEX_ALLOWED_IPS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      mode,
      baseUrl,
      catalogBaseUrl,
      apiKey,
      encryptionKey,
      userPrefix,
      currency,
      allowedIps,
      configured: Boolean(apiKey),
    };
  };

  const assertBetnexSafeUrl = async (rawUrl: string): Promise<URL> => {
    const parsed = await assertSafePublicUrl(rawUrl);
    if (parsed.protocol === 'https:') return parsed;
    if (parsed.protocol === 'http:' && parsed.hostname.toLowerCase() === 'livecasinoapi.betnex.co') {
      return parsed;
    }
    throw new Error('BETNEX base URL must use https:// (except official port 8055 test endpoint).');
  };

  // OpenSSL / CryptoJS compatible EVP_BytesToKey AES-256-CBC helpers for Production encryption
  const deriveOpenSslKeyIv = (passphrase: string, salt: Buffer) => {
    const passBuf = Buffer.from(passphrase, 'utf8');
    const hashes: Buffer[] = [];
    let prev = Buffer.alloc(0);
    let totalLen = 0;
    while (totalLen < 48) {
      const md5 = crypto.createHash('md5').update(prev).update(passBuf).update(salt).digest();
      hashes.push(md5);
      prev = md5;
      totalLen += md5.length;
    }
    const keyIv = Buffer.concat(hashes);
    return { key: keyIv.subarray(0, 32), iv: keyIv.subarray(32, 48) };
  };

  const encryptBetnexPayload = (data: Record<string, unknown>, passphrase: string): string => {
    const salt = crypto.randomBytes(8);
    const { key, iv } = deriveOpenSslKeyIv(passphrase, salt);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
    return Buffer.concat([Buffer.from('Salted__', 'utf8'), salt, encrypted]).toString('base64');
  };

  const decryptBetnexPayload = (ciphertextB64: string, passphrase: string): Record<string, unknown> | null => {
    try {
      const raw = Buffer.from(ciphertextB64, 'base64');
      if (raw.length > 16 && raw.subarray(0, 8).toString('utf8') === 'Salted__') {
        const salt = raw.subarray(8, 16);
        const body = raw.subarray(16);
        const { key, iv } = deriveOpenSslKeyIv(passphrase, salt);
        const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
        const plain = Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
        const parsed = JSON.parse(plain);
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      }
      // Fallback: 64-hex key with 16-byte IV prefix or CryptoJS UTF-8 key + zero IV
      const keyBuf =
        /^[0-9a-fA-F]{64}$/.test(passphrase)
          ? Buffer.from(passphrase, 'hex')
          : crypto.createHash('sha256').update(passphrase, 'utf8').digest();
      if (raw.length > 16) {
        const decipher = crypto.createDecipheriv('aes-256-cbc', keyBuf, raw.subarray(0, 16));
        const plain = Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]).toString('utf8');
        const parsed = JSON.parse(plain);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };

  const toBetnexUsername = (acc: StoredAccount, prefix: string): string => {
    const clean = acc.username.toLowerCase().replace(/[^a-z0-9]/g, '');
    const fallback = acc.id.toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${prefix}${clean || fallback}`;
  };

  const findBetnexClientAccount = (memberAccount: string, prefix: string): StoredAccount | undefined => {
    const normalized = memberAccount.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normalized) return undefined;
    return db.accounts.find((a) => {
      if (a.role !== 'CLIENT') return false;
      if (toBetnexUsername(a, prefix) === normalized) return true;
      return a.username.toLowerCase().replace(/[^a-z0-9]/g, '') === normalized;
    });
  };

  const ensureBetnexRounds = (): BetnexRoundRecord[] => {
    if (!Array.isArray(db.betnexRounds)) {
      db.betnexRounds = [];
    }
    return db.betnexRounds;
  };

  const appendBetnexLog = (entry: BetnexCallbackLogEntry) => {
    if (!Array.isArray(db.betnexCallbackLogs)) {
      db.betnexCallbackLogs = [];
    }
    db.betnexCallbackLogs.unshift(entry);
    if (db.betnexCallbackLogs.length > 500) {
      db.betnexCallbackLogs.length = 500;
    }
  };

  const betnexFetchJson = async <T,>(
    pathAndQuery: string,
    init?: RequestInit,
    useCatalogBase = false
  ): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> => {
    const cfg = getBetnexConfig();
    if (!cfg.apiKey) {
      return { ok: false, status: 503, data: null, error: 'BETNEX_API_KEY is not configured.' };
    }
    try {
      const targetBase = useCatalogBase ? cfg.catalogBaseUrl : cfg.baseUrl;
      const targetUrl = await assertBetnexSafeUrl(`${targetBase}${pathAndQuery}`);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(targetUrl.toString(), {
        ...init,
        headers: {
          'x-betnex-key': cfg.apiKey,
          Accept: 'application/json',
          ...(init?.headers || {}),
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = (await res.json().catch(() => null)) as T | null;
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: null,
        error: err instanceof Error ? err.message : 'Unable to reach BETNEX API.',
      };
    }
  };

  const fetchBetnexProviders = async (forceRefresh = false): Promise<{ providers: BetnexProviderItem[]; error?: string }> => {
    const cfg = getBetnexConfig();
    if (!cfg.configured) return { providers: [], error: 'BETNEX_API_KEY is not configured.' };
    const now = Date.now();
    if (!forceRefresh && betnexProvidersCache && now - betnexProvidersCache.fetchedAt < BETNEX_CATALOG_CACHE_TTL_MS) {
      return { providers: betnexProvidersCache.providers };
    }

    const filteredRes = await betnexFetchJson<{
      success?: boolean;
      message?: string;
      data?: Array<{ code?: string; name?: string; currency?: string; lang?: string; status?: number }>;
    }>(`/filterproviders?currency=${encodeURIComponent(cfg.currency)}`, undefined, true);

    if (filteredRes.ok && Array.isArray(filteredRes.data?.data)) {
      const providers: BetnexProviderItem[] = filteredRes.data.data
        .filter((p) => p && (p.code || p.name) && (p.status === undefined || Number(p.status) === 1))
        .map((p) => ({
          code: String(p.code || p.name || '').trim(),
          name: String(p.name || p.code || '').trim(),
          currency: typeof p.currency === 'string' ? p.currency : undefined,
          lang: typeof p.lang === 'string' ? p.lang : undefined,
          status: p.status !== undefined ? Number(p.status) : 1,
        }));
      betnexProvidersCache = { fetchedAt: now, providers };
      return { providers };
    }

    const allRes = await betnexFetchJson<{ success?: boolean; games?: string[]; message?: string }>(
      '/getallproviders',
      undefined,
      true
    );
    if (allRes.ok && Array.isArray(allRes.data?.games)) {
      const providers: BetnexProviderItem[] = allRes.data.games
        .map((g) => String(g || '').trim())
        .filter(Boolean)
        .map((code) => ({ code, name: code, status: 1 }));
      betnexProvidersCache = { fetchedAt: now, providers };
      return { providers };
    }

    return {
      providers: betnexProvidersCache?.providers || [],
      error: filteredRes.error || allRes.error || 'Failed to load BETNEX providers.',
    };
  };

  const fetchBetnexAllCatalogSlugs = async (forceRefresh = false): Promise<Set<string>> => {
    const now = Date.now();
    if (!forceRefresh && betnexAllCatalogSlugsCache && now - betnexAllCatalogSlugsCache.fetchedAt < BETNEX_CATALOG_CACHE_TTL_MS) {
      return betnexAllCatalogSlugsCache.slugs;
    }
    const allRes = await betnexFetchJson<{ success?: boolean; games?: string[] }>(
      '/getallproviders',
      undefined,
      true
    );
    if (allRes.ok && Array.isArray(allRes.data?.games)) {
      const slugs = new Set(
        allRes.data.games.map((g) => String(g || '').trim().toUpperCase()).filter(Boolean)
      );
      betnexAllCatalogSlugsCache = { fetchedAt: now, slugs };
      return slugs;
    }
    return betnexAllCatalogSlugsCache?.slugs || new Set<string>();
  };

  const fetchBetnexGamesByProvider = async (
    providerCode: string,
    forceRefresh = false
  ): Promise<{ games: BetnexCatalogGame[]; error?: string }> => {
    const cfg = getBetnexConfig();
    const cleanProvider = providerCode.trim();
    if (!cleanProvider) return { games: [] };
    if (!cfg.configured) return { games: [], error: 'BETNEX_API_KEY is not configured.' };

    const upperCode = cleanProvider.toUpperCase();
    const cacheKey = `${cfg.currency}:${upperCode}`;
    const now = Date.now();
    const cached = betnexGamesCache.get(cacheKey);
    if (!forceRefresh && cached && now - cached.fetchedAt < BETNEX_CATALOG_CACHE_TTL_MS) {
      return { games: cached.games };
    }

    if (!betnexProvidersCache) {
      await fetchBetnexProviders(false);
    }
    const availableSlugs = await fetchBetnexAllCatalogSlugs(false);
    const matchedProv = betnexProvidersCache?.providers.find(
      (p) => p.code.toLowerCase() === cleanProvider.toLowerCase() || p.name.toLowerCase() === cleanProvider.toLowerCase()
    );
    const providerDisplayName = matchedProv?.name || cleanProvider;
    const rawNameNorm = providerDisplayName.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const aliasList = BETNEX_CATALOG_PROVIDER_ALIASES[upperCode] || [];

    const candidatePool = Array.from(
      new Set([
        ...aliasList,
        matchedProv?.name?.toUpperCase(),
        rawNameNorm,
        upperCode,
        matchedProv?.code?.toUpperCase(),
        `${upperCode}GAMING`,
        `${upperCode}CASINO`,
        `${upperCode}SLOTS`,
      ].filter((v): v is string => Boolean(v)))
    );

    const prioritizedCandidates = availableSlugs.size > 0
      ? [
          ...candidatePool.filter((c) => availableSlugs.has(c)),
          ...candidatePool.filter((c) => !availableSlugs.has(c)).slice(0, 2),
        ]
      : candidatePool.slice(0, 3);

    const filteredPromise = betnexFetchJson<{
      success?: boolean;
      data?: Array<{
        game_uid?: string;
        game_name?: string;
        game_type?: string;
        status?: number;
      }>;
    }>(
      `/filtergames?providercode=${encodeURIComponent(cleanProvider)}&currency=${encodeURIComponent(cfg.currency)}`,
      undefined,
      true
    );

    let catalogRes: {
      ok: boolean;
      status: number;
      data: { success?: boolean; games?: Array<{ name?: string; id?: string; img?: string; type?: string; provider?: string }> } | null;
      error?: string;
    } = { ok: false, status: 0, data: null };

    for (const candidate of prioritizedCandidates) {
      const attempt = await betnexFetchJson<{
        success?: boolean;
        games?: Array<{ name?: string; id?: string; img?: string; type?: string; provider?: string }>;
      }>(`/getallgamesandprovider?provider=${encodeURIComponent(candidate)}`, undefined, true);
      if (attempt.ok && Array.isArray(attempt.data?.games) && attempt.data.games.length > 0) {
        catalogRes = attempt;
        break;
      }
      catalogRes = attempt;
    }

    const filteredRes = await filteredPromise;

    const imgById = new Map<string, { img: string; name?: string; type?: string }>();
    const rawCatalogGames = Array.isArray(catalogRes.data?.games) ? catalogRes.data.games : [];
    for (const g of rawCatalogGames) {
      const gid = String(g.id || '').trim();
      if (!gid) continue;
      let safeImg = '';
      if (typeof g.img === 'string' && g.img.trim()) {
        try {
          const parsedImg = new URL(g.img.trim());
          if (parsedImg.protocol === 'https:') safeImg = parsedImg.toString();
        } catch {
          safeImg = '';
        }
      }
      imgById.set(gid, { img: safeImg, name: g.name, type: g.type });
    }

    let games: BetnexCatalogGame[] = [];
    const filteredList = Array.isArray(filteredRes.data?.data) ? filteredRes.data.data : [];
    if (filteredList.length > 0) {
      games = filteredList
        .filter((g) => g && g.game_uid && (g.status === undefined || Number(g.status) === 1))
        .map((g) => {
          const id = String(g.game_uid || '').trim();
          const meta = imgById.get(id);
          const name = String(g.game_name || meta?.name || id).trim();
          const rawType = String(g.game_type || meta?.type || 'Slot').trim();
          const category = normalizeBetnexCategory(rawType, cleanProvider, name);
          betnexGameMetaById.set(id, { name, provider: cleanProvider });
          return {
            id,
            name,
            img: meta?.img || '',
            type: rawType,
            category,
            provider: cleanProvider,
            providerName: providerDisplayName,
            status: 1,
          };
        });
    } else if (rawCatalogGames.length > 0) {
      games = rawCatalogGames
        .filter((g) => g && g.id && g.name)
        .map((g) => {
          const id = String(g.id || '').trim();
          const name = String(g.name || id).trim();
          const provCode = String(g.provider || cleanProvider).trim();
          const rawType = String(g.type || 'Slot').trim();
          const category = normalizeBetnexCategory(rawType, provCode, name);
          betnexGameMetaById.set(id, { name, provider: provCode });
          return {
            id,
            name,
            img: imgById.get(id)?.img || '',
            type: rawType,
            category,
            provider: provCode,
            providerName: providerDisplayName,
            status: 1,
          };
        });
    }

    if (games.length > 0) {
      betnexGamesCache.set(cacheKey, { fetchedAt: now, games });
      return { games };
    }

    return {
      games: cached?.games || [],
      error: catalogRes.error || filteredRes.error || `No active ${cfg.currency} games found for ${cleanProvider}.`,
    };
  };

  const fetchBetnexFeaturedGames = async (forceRefresh = false): Promise<{ games: BetnexCatalogGame[] }> => {
    const cfg = getBetnexConfig();
    if (!cfg.configured) return { games: [] };
    const now = Date.now();
    if (!forceRefresh && betnexFeaturedGamesCache && now - betnexFeaturedGamesCache.fetchedAt < BETNEX_CATALOG_CACHE_TTL_MS) {
      return { games: betnexFeaturedGamesCache.games };
    }

    const { providers } = await fetchBetnexProviders(false);
    const activeCodes = new Set(providers.map((p) => p.code.toUpperCase()));
    const targetCodes = BETNEX_FEATURED_PROVIDER_CODES.filter((c) => activeCodes.has(c));
    const fallbackCodes = targetCodes.length > 0 ? targetCodes : providers.slice(0, 12).map((p) => p.code);

    const results = await Promise.all(
      fallbackCodes.map((code) => fetchBetnexGamesByProvider(code, forceRefresh).catch(() => ({ games: [] })))
    );

    const seen = new Set<string>();
    const combined: BetnexCatalogGame[] = [];
    for (const r of results) {
      for (const g of r.games) {
        const key = `${g.provider}:${g.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(g);
        }
      }
    }

    if (combined.length > 0) {
      betnexFeaturedGamesCache = { fetchedAt: now, games: combined };
    }
    return { games: combined };
  };

  // SDM-only BETNEX Status & Catalog Sync
  app.get('/api/admin/betnex/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can view BETNEX API configuration.' });
      return;
    }
    const cfg = getBetnexConfig();
    const status: BetnexIntegrationStatus = {
      configured: cfg.configured,
      hasApiKey: Boolean(cfg.apiKey),
      hasEncryptionKey: Boolean(cfg.encryptionKey),
      mode: cfg.mode,
      baseUrl: cfg.baseUrl,
      userPrefix: cfg.userPrefix,
      currency: cfg.currency,
      allowedIpsConfigured: cfg.allowedIps.length > 0,
      roundCount: ensureBetnexRounds().length,
      callbackPath: '/api/betnex/callback',
    };
    res.json(status);
  });

  // Read-only server-side Live Game API env config (supports GAME_API_* with APILX_* fallback; never exposes secret values)
  const getLiveGameApiEnvConfig = () => {
    const baseUrl = String(process.env.GAME_API_BASE_URL || process.env.APILX_BASE_URL || '').trim();
    const agentId = String(process.env.GAME_API_AGENT_ID || process.env.APILX_AGENT_ID || '').trim();
    const token = String(process.env.GAME_API_TOKEN || process.env.APILX_API_TOKEN || '').trim();
    const secretKey = String(process.env.GAME_API_SECRET_KEY || process.env.APILX_SECRET_KEY || '').trim();
    let baseUrlHost = '';
    if (baseUrl) {
      try {
        const parsed = new URL(baseUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          baseUrlHost = parsed.hostname;
        }
      } catch {
        baseUrlHost = '';
      }
    }
    const usedFallback = {
      baseUrl: !process.env.GAME_API_BASE_URL?.trim() && Boolean(process.env.APILX_BASE_URL?.trim()),
      agentId: !process.env.GAME_API_AGENT_ID?.trim() && Boolean(process.env.APILX_AGENT_ID?.trim()),
      token: !process.env.GAME_API_TOKEN?.trim() && Boolean(process.env.APILX_API_TOKEN?.trim()),
      secretKey: !process.env.GAME_API_SECRET_KEY?.trim() && Boolean(process.env.APILX_SECRET_KEY?.trim()),
    };
    return {
      hasBaseUrl: Boolean(baseUrlHost),
      baseUrlHost,
      hasAgentId: Boolean(agentId),
      hasToken: Boolean(token),
      hasSecretKey: Boolean(secretKey),
      configured: Boolean(token && secretKey),
      fullyConfigured: Boolean(baseUrlHost && agentId && token && secretKey),
      usedFallback,
      variableNames: [
        'GAME_API_BASE_URL',
        'GAME_API_AGENT_ID',
        'GAME_API_TOKEN',
        'GAME_API_SECRET_KEY',
      ],
    };
  };

  app.get('/api/admin/game-api-env/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can view Live Game API variable status.' });
      return;
    }
    res.json(getLiveGameApiEnvConfig());
  });

  // ============================================================
  // Ashtrinox / Nexx Games API v1 Integration (AES-256-ECB)
  // ============================================================
  const DEFAULT_NEXX_BASE_URL = 'https://intapi.nexx.games/api/v1';
  const NEXX_CATALOG_CACHE_TTL_MS = 10 * 60 * 1000;
  let nexxProvidersCache: { fetchedAt: number; providers: NexxProviderSummary[] } | null = null;
  const nexxBrandGamesCache = new Map<string, { fetchedAt: number; games: BetnexCatalogGame[]; total: number }>();
  let nexxAllGamesCache: { fetchedAt: number; games: BetnexCatalogGame[] } | null = null;
  let nexxLastSyncedAt: string | null = null;
  const nexxGameMetaByUid = new Map<
    string,
    { name: string; provider: string; brandId: number; category: string; logo: string }
  >();

  const stripEnvQuotes = (v: unknown): string => {
    const s = String(v ?? '').trim();
    if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
      return s.slice(1, -1).trim();
    }
    return s;
  };

  const getNexxConfig = () => {
    const rawBaseEnv = stripEnvQuotes(process.env.NEXX_BASE_URL);
    const rawFallbackBase =
      stripEnvQuotes(process.env.GAME_API_BASE_URL) || stripEnvQuotes(process.env.APILX_BASE_URL);
    // Avoid using legacy APILX base URLs unless explicitly Nexx or GAME_API_BASE_URL
    const candidateBase = (
      rawBaseEnv ||
      stripEnvQuotes(process.env.GAME_API_BASE_URL) ||
      DEFAULT_NEXX_BASE_URL
    ).replace(/\/+$/, '');
    let baseUrl = '';
    let baseUrlHost = '';
    if (candidateBase) {
      try {
        const parsed = new URL(candidateBase);
        if (parsed.protocol === 'https:') {
          let normalized = parsed.toString().replace(/\/+$/, '');
          if (parsed.hostname.toLowerCase().includes('nexx.games') && !normalized.endsWith('/api/v1')) {
            normalized = `${normalized}/api/v1`;
          }
          baseUrl = normalized;
          baseUrlHost = parsed.hostname;
        }
      } catch {
        baseUrl = '';
        baseUrlHost = '';
      }
    }

    const rawTokenEnv = stripEnvQuotes(process.env.NEXX_TOKEN);
    const rawFallbackToken =
      stripEnvQuotes(process.env.GAME_API_TOKEN) || stripEnvQuotes(process.env.APILX_API_TOKEN);
    const token = rawTokenEnv || rawFallbackToken;

    const rawSecretEnv = stripEnvQuotes(process.env.NEXX_SECRET);
    const rawFallbackSecret =
      stripEnvQuotes(process.env.GAME_API_SECRET_KEY) || stripEnvQuotes(process.env.APILX_SECRET_KEY);
    const secret = rawSecretEnv || rawFallbackSecret;

    const secretLengthValid = Boolean(secret && Buffer.from(secret, 'utf8').length === 32);
    const currency =
      stripEnvQuotes(process.env.NEXX_CURRENCY || 'INR')
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 6) || 'INR';
    const language =
      stripEnvQuotes(process.env.NEXX_LANGUAGE || 'en')
        .toLowerCase()
        .replace(/[^a-z-]/g, '')
        .slice(0, 8) || 'en';
    const userPrefix = stripEnvQuotes(process.env.NEXX_USER_PREFIX ?? 'wz')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 8);
    const callbackEncryptedOnly =
      stripEnvQuotes(process.env.NEXX_CALLBACK_ENCRYPTED).toLowerCase() === 'true';

    let callbackUrlOverride = '';
    const rawCb = stripEnvQuotes(process.env.NEXX_CALLBACK_URL);
    if (rawCb) {
      try {
        const parsed = new URL(rawCb);
        if (parsed.protocol === 'https:') callbackUrlOverride = parsed.toString();
      } catch {
        callbackUrlOverride = '';
      }
    }

    let returnUrlOverride = '';
    const rawRet = stripEnvQuotes(process.env.NEXX_RETURN_URL);
    if (rawRet) {
      try {
        const parsed = new URL(rawRet);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          returnUrlOverride = parsed.toString();
        }
      } catch {
        returnUrlOverride = '';
      }
    }

    return {
      baseUrl,
      baseUrlHost,
      token,
      secret,
      secretLengthValid,
      currency,
      language,
      userPrefix,
      callbackEncryptedOnly,
      callbackUrlOverride,
      returnUrlOverride,
      hasBaseUrl: Boolean(baseUrl),
      hasToken: Boolean(token),
      hasSecret: Boolean(secret),
      // Catalog endpoints (/providers, /games, /whoami, /ggr-balance) require only token + baseUrl
      catalogConfigured: Boolean(baseUrl && token),
      configured: Boolean(baseUrl && token && secret && secretLengthValid),
      usedFallback: {
        baseUrl: !rawBaseEnv && Boolean(rawFallbackBase),
        token: !rawTokenEnv && Boolean(rawFallbackToken),
        secret: !rawSecretEnv && Boolean(rawFallbackSecret),
      },
    };
  };

  const encryptNexxPayload = (obj: Record<string, unknown>, secret: string): string => {
    const key = Buffer.from(secret, 'utf8');
    if (key.length !== 32) {
      throw new Error('NEXX_SECRET must be exactly 32 characters (UTF-8 bytes) for AES-256-ECB encryption.');
    }
    const cipher = crypto.createCipheriv('aes-256-ecb', key, null);
    cipher.setAutoPadding(true);
    return Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]).toString('base64');
  };

  const decryptNexxPayload = (b64: string, secret: string): Record<string, unknown> | null => {
    try {
      const key = Buffer.from(secret, 'utf8');
      if (key.length !== 32) return null;
      const decipher = crypto.createDecipheriv('aes-256-ecb', key, null);
      decipher.setAutoPadding(true);
      const raw = Buffer.concat([decipher.update(Buffer.from(b64, 'base64')), decipher.final()]).toString('utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  const ensureNexxRounds = (): NexxRoundRecord[] => {
    if (!Array.isArray(db.nexxRounds)) db.nexxRounds = [];
    return db.nexxRounds;
  };

  const ensureNexxProcessedSerials = (): string[] => {
    if (!Array.isArray(db.nexxProcessedSerials)) db.nexxProcessedSerials = [];
    return db.nexxProcessedSerials;
  };

  const appendNexxLog = (entry: NexxCallbackLogEntry) => {
    if (!Array.isArray(db.nexxCallbackLogs)) db.nexxCallbackLogs = [];
    db.nexxCallbackLogs.unshift(entry);
    if (db.nexxCallbackLogs.length > 500) {
      db.nexxCallbackLogs.length = 500;
    }
  };

  const toNexxUserId = (acc: StoredAccount, prefix: string): string => {
    const cleanUser = acc.username.toLowerCase().replace(/[^a-z0-9_]/g, '');
    return prefix ? `${prefix}_${cleanUser}` : cleanUser || acc.id;
  };

  const findNexxClientAccount = (memberAccount: string, prefix: string): StoredAccount | undefined => {
    const norm = memberAccount.trim().toLowerCase();
    if (!norm) return undefined;
    return db.accounts.find((a) => {
      if (a.role !== 'CLIENT') return false;
      if (toNexxUserId(a, prefix).toLowerCase() === norm) return true;
      if (a.id.toLowerCase() === norm) return true;
      if (a.username.toLowerCase() === norm) return true;
      if (prefix && `${prefix}${a.username.toLowerCase().replace(/[^a-z0-9]/g, '')}` === norm) return true;
      return false;
    });
  };

  const normalizeNexxCategory = (rawCat: string, providerName: string, gameName: string): string => {
    const c = (rawCat || '').trim().toLowerCase();
    const n = (gameName || '').trim().toLowerCase();
    const p = (providerName || '').trim().toLowerCase();
    if (c.includes('crash') || c.includes('instant') || c.includes('turbo') || c.includes('mine') || n.includes('aviator') || n.includes('jetx') || n.includes('air jet') || n.includes('plinko') || n.includes('mines')) {
      return 'Crash & Instant';
    }
    if (c.includes('live') || p.includes('evolution') || p.includes('ezugi') || p.includes('sexy') || p.includes('pragmatic live') || n.includes('live ') || n.includes('roulette') || n.includes('baccarat') || n.includes('blackjack') || n.includes('teen patti') || n.includes('andar bahar') || n.includes('dragon tiger')) {
      if (c.includes('table') && !c.includes('live')) return 'Table & Cards';
      return 'Live Casino';
    }
    if (c.includes('table') || c.includes('card') || c.includes('poker') || c.includes('rummy') || n.includes('poker') || n.includes('ludo')) {
      return 'Table & Cards';
    }
    if (c.includes('fish') || c.includes('arcade') || c.includes('shoot') || n.includes('fishing')) {
      return 'Fishing & Arcade';
    }
    if (c.includes('bingo') || c.includes('keno') || c.includes('lottery') || c.includes('lotto')) {
      return 'Bingo & Lottery';
    }
    if (c.includes('sport') || c.includes('virtual') || c.includes('cock') || c.includes('cricket')) {
      return 'Sports & Virtual';
    }
    if (c.includes('slot') || c.includes('video')) {
      return 'Slots';
    }
    return normalizeBetnexCategory(rawCat, providerName, gameName);
  };

  const nexxFetchJson = async <T,>(
    pathAndQuery: string,
    init?: RequestInit
  ): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> => {
    const cfg = getNexxConfig();
    if (!cfg.baseUrl || !cfg.token) {
      return { ok: false, status: 503, data: null, error: 'NEXX_TOKEN / NEXX_BASE_URL is not configured.' };
    }
    try {
      const targetStr = `${cfg.baseUrl}${pathAndQuery}`;
      const parsed = await assertSafePublicUrl(targetStr);
      if (parsed.protocol !== 'https:') {
        return { ok: false, status: 400, data: null, error: 'NEXX_BASE_URL must use https://.' };
      }
      const resp = await fetch(parsed.toString(), {
        ...init,
        signal: AbortSignal.timeout(15000),
      });
      const text = await resp.text();
      let json: T | null = null;
      try {
        json = JSON.parse(text) as T;
      } catch {
        json = null;
      }
      if (!resp.ok && !json) {
        return { ok: false, status: resp.status, data: null, error: `HTTP ${resp.status} from Nexx API.` };
      }
      return { ok: resp.ok, status: resp.status, data: json };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: null,
        error: err instanceof Error ? err.message : 'Unable to reach Nexx Games API.',
      };
    }
  };

  const fetchNexxProviders = async (
    forceRefresh = false
  ): Promise<{ providers: NexxProviderSummary[]; error?: string }> => {
    const cfg = getNexxConfig();
    if (!cfg.token || !cfg.baseUrl) {
      return { providers: [], error: 'NEXX_TOKEN is not configured on server.' };
    }
    const now = Date.now();
    if (!forceRefresh && nexxProvidersCache && now - nexxProvidersCache.fetchedAt < NEXX_CATALOG_CACHE_TTL_MS) {
      return { providers: nexxProvidersCache.providers };
    }
    const res = await nexxFetchJson<{
      code?: number;
      msg?: string;
      data?: { count?: number; providers?: Array<{ brand_id?: number; name?: string; logo?: string; game_count?: number }> };
    }>(`/providers?token=${encodeURIComponent(cfg.token)}`);
    if (!res.data || res.data.code !== 0) {
      return {
        providers: nexxProvidersCache?.providers || [],
        error: res.data?.msg || res.error || 'Failed to load Nexx providers.',
      };
    }
    const list: NexxProviderSummary[] = (res.data.data?.providers || [])
      .filter((p) => Number.isFinite(Number(p.brand_id)) && String(p.name || '').trim())
      .map((p) => ({
        brand_id: Number(p.brand_id),
        name: String(p.name || '').trim(),
        logo: typeof p.logo === 'string' && /^https?:\/\//i.test(p.logo.trim()) ? p.logo.trim() : '',
        game_count: Number(p.game_count) || 0,
      }))
      .sort((a, b) => b.game_count - a.game_count || a.name.localeCompare(b.name));
    nexxProvidersCache = { fetchedAt: now, providers: list };
    nexxLastSyncedAt = new Date(now).toISOString();
    return { providers: list };
  };

  const fetchNexxGamesByBrand = async (
    brandId: number,
    brandMeta?: { name?: string; logo?: string },
    forceRefresh = false,
    searchQuery = ''
  ): Promise<{ games: BetnexCatalogGame[]; error?: string }> => {
    const cfg = getNexxConfig();
    if (!cfg.token || !cfg.baseUrl) {
      return { games: [], error: 'NEXX_TOKEN is not configured on server.' };
    }
    const qClean = searchQuery.trim();
    const cacheKey = `${brandId}`;
    const now = Date.now();
    if (!qClean && !forceRefresh) {
      const cached = nexxBrandGamesCache.get(cacheKey);
      if (cached && now - cached.fetchedAt < NEXX_CATALOG_CACHE_TTL_MS) {
        return { games: cached.games };
      }
    }

    const limit = 500;
    const maxPages = 10;
    const collected: BetnexCatalogGame[] = [];
    const seenUid = new Set<string>();
    let offset = 0;
    let total = 0;
    let lastError: string | undefined;

    for (let page = 0; page < maxPages; page++) {
      const qParam = qClean ? `&q=${encodeURIComponent(qClean)}` : '';
      const res = await nexxFetchJson<{
        code?: number;
        msg?: string;
        data?: {
          brand_id?: number;
          brand_name?: string;
          total?: number;
          games?: Array<{
            game_id?: number | string;
            game_uid?: string | number;
            name?: string;
            provider?: string;
            category?: string;
            logo?: string;
          }>;
        };
      }>(`/games?token=${encodeURIComponent(cfg.token)}&brand_id=${brandId}&limit=${limit}&offset=${offset}${qParam}`);

      if (!res.data || res.data.code !== 0) {
        lastError = res.data?.msg || res.error || `Failed to load games for brand ${brandId}.`;
        break;
      }

      const rawBrandName = String(res.data.data?.brand_name || brandMeta?.name || `Brand ${brandId}`).trim();
      const rawGames = Array.isArray(res.data.data?.games) ? res.data.data!.games! : [];
      total = Number(res.data.data?.total) || rawGames.length;

      for (const g of rawGames) {
        const uid = String(g.game_uid ?? g.game_id ?? '').trim();
        const name = String(g.name || '').trim();
        if (!uid || !name || seenUid.has(uid)) continue;
        seenUid.add(uid);
        const provName = String(g.provider || rawBrandName).trim();
        const rawCat = String(g.category || '').trim();
        const category = normalizeNexxCategory(rawCat, provName, name);
        const img = typeof g.logo === 'string' && /^https?:\/\//i.test(g.logo.trim()) ? g.logo.trim() : '';
        nexxGameMetaByUid.set(uid, {
          name,
          provider: provName,
          brandId,
          category,
          logo: img,
        });
        collected.push({
          id: uid,
          gameUid: uid,
          name,
          img,
          type: rawCat || category,
          category,
          provider: String(brandId),
          providerName: provName,
          providerLogo: brandMeta?.logo || '',
          brandId,
          status: 1,
          source: 'nexx',
        });
      }

      offset += rawGames.length;
      if (rawGames.length < limit || offset >= total || rawGames.length === 0) {
        break;
      }
    }

    collected.sort((a, b) => a.name.localeCompare(b.name));
    if (!qClean && collected.length > 0) {
      nexxBrandGamesCache.set(cacheKey, { fetchedAt: now, games: collected, total: Math.max(total, collected.length) });
    }
    if (collected.length === 0 && lastError) {
      return { games: nexxBrandGamesCache.get(cacheKey)?.games || [], error: lastError };
    }
    return { games: collected };
  };

  const fetchAllNexxGames = async (
    forceRefresh = false
  ): Promise<{ providers: NexxProviderSummary[]; games: BetnexCatalogGame[]; error?: string }> => {
    const now = Date.now();
    const provRes = await fetchNexxProviders(forceRefresh);
    if (!forceRefresh && nexxAllGamesCache && now - nexxAllGamesCache.fetchedAt < NEXX_CATALOG_CACHE_TTL_MS) {
      return { providers: provRes.providers, games: nexxAllGamesCache.games, error: provRes.error };
    }
    if (provRes.providers.length === 0) {
      return { providers: [], games: [], error: provRes.error };
    }

    const allGames: BetnexCatalogGame[] = [];
    const seen = new Set<string>();
    let firstError: string | undefined = provRes.error;
    const batchSize = 4;

    for (let i = 0; i < provRes.providers.length; i += batchSize) {
      const batch = provRes.providers.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map((p) =>
          fetchNexxGamesByBrand(p.brand_id, { name: p.name, logo: p.logo }, forceRefresh).catch(() => ({
            games: [] as BetnexCatalogGame[],
            error: undefined,
          }))
        )
      );
      for (const r of results) {
        if (!firstError && r.error) firstError = r.error;
        for (const g of r.games) {
          if (!seen.has(g.id)) {
            seen.add(g.id);
            allGames.push(g);
          }
        }
      }
    }

    if (allGames.length > 0) {
      nexxAllGamesCache = { fetchedAt: now, games: allGames };
      nexxLastSyncedAt = new Date(now).toISOString();
    }
    return { providers: provRes.providers, games: allGames, error: firstError };
  };

  const buildNexxGameListResponse = (
    baseGames: BetnexCatalogGame[],
    providerFilter: string,
    categoryFilter: string,
    search: string,
    fetchError?: string
  ) => {
    const searchedGames = search
      ? baseGames.filter(
          (g) =>
            g.name.toLowerCase().includes(search) ||
            g.type.toLowerCase().includes(search) ||
            (g.category || '').toLowerCase().includes(search) ||
            (g.providerName || g.provider).toLowerCase().includes(search) ||
            g.id.toLowerCase().includes(search)
        )
      : baseGames;

    const categoryCounts = new Map<string, number>();
    for (const g of searchedGames) {
      const cat = g.category || normalizeNexxCategory(g.type, g.providerName || g.provider, g.name);
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    }

    const extraCats = Array.from(categoryCounts.keys()).filter((k) => !BETNEX_CATEGORY_ORDER.includes(k));
    const categories = [...BETNEX_CATEGORY_ORDER, ...extraCats]
      .filter((k) => (categoryCounts.get(k) || 0) > 0)
      .map((key) => ({
        key,
        label: key,
        count: categoryCounts.get(key) || 0,
      }));

    const finalGames =
      categoryFilter && categoryFilter.toUpperCase() !== 'ALL'
        ? searchedGames.filter(
            (g) =>
              (g.category || normalizeNexxCategory(g.type, g.providerName || g.provider, g.name)).toLowerCase() ===
              categoryFilter.toLowerCase()
          )
        : searchedGames;

    return {
      configured: true,
      source: 'nexx' as const,
      provider: providerFilter,
      category: categoryFilter || 'ALL',
      total: finalGames.length,
      categories,
      games: finalGames,
      ...(fetchError ? { error: fetchError } : {}),
    };
  };

  const launchNexxGameForClient = async (req: AuthedRequest, res: Response, acc: StoredAccount) => {
    const cfg = getNexxConfig();
    if (!cfg.configured) {
      const msg = !cfg.hasToken
        ? 'NEXX_TOKEN is not configured on server yet.'
        : !cfg.hasSecret
          ? 'NEXX_SECRET is not configured on server yet.'
          : !cfg.secretLengthValid
            ? 'NEXX_SECRET must be exactly 32 characters for AES-256-ECB encryption.'
            : 'Nexx Games API is not configured on server yet.';
      res.status(503).json({ error: msg });
      return;
    }

    const gameUid = String(req.body?.game_uid ?? req.body?.gameUid ?? req.body?.gameId ?? '').trim();
    if (!gameUid || !/^[a-zA-Z0-9_-]{1,80}$/.test(gameUid)) {
      res.status(400).json({ error: 'Valid game_uid is required.' });
      return;
    }

    const originHeader = String(req.headers.origin || '').trim();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    const configuredClientBase = db.domainConfig?.primaryClientUrl?.replace(/\/+$/, '');
    const inferredOrigin =
      (originHeader && /^https?:\/\//i.test(originHeader) ? originHeader : '') ||
      configuredClientBase ||
      (hostHeader ? `https://${hostHeader}` : 'https://www.winzilla247.com');

    const rawRequestedHome = String(req.body?.homeUrl || req.body?.returnUrl || '').trim();
    let safeReturnUrl = cfg.returnUrlOverride || `${inferredOrigin.replace(/\/+$/, '')}/`;
    if (!cfg.returnUrlOverride && rawRequestedHome) {
      try {
        const parsedRet = new URL(rawRequestedHome);
        if (parsedRet.protocol === 'https:' || parsedRet.protocol === 'http:') {
          safeReturnUrl = parsedRet.toString();
        }
      } catch {
        // Keep safe fallback return URL
      }
    }

    let safeCallbackHost = hostHeader || 'www.winzilla247.com';
    if (configuredClientBase) {
      try {
        safeCallbackHost = new URL(configuredClientBase).host || safeCallbackHost;
      } catch {
        // Keep host header fallback
      }
    }
    const safeCallbackUrl = cfg.callbackUrlOverride || `https://${safeCallbackHost}/api/nexx/callback`;

    const lang =
      String(req.body?.lang || cfg.language)
        .trim()
        .toLowerCase()
        .replace(/[^a-z-]/g, '')
        .slice(0, 8) || cfg.language;

    const rawChips = Number(acc.chips);
    if (!Number.isFinite(rawChips)) {
      console.warn('[NEXX launch blocked] non-finite chips', {
        username: acc.username,
        chipsType: typeof acc.chips,
        gameUid,
      });
      res.status(400).json({
        error: `Wallet balance unavailable for ID "${acc.username}". Please contact your Master/Admin.`,
      });
      return;
    }
    if (rawChips < 0) {
      res.status(400).json({
        error: `ID "${acc.username}" ka wallet balance negative (${rawChips.toFixed(2)}) hai. Live game khelne se pehle Master/Admin se balance deposit karwayein.`,
      });
      return;
    }
    const safeBalance = rawChips === 0 ? 0 : Number(rawChips.toFixed(2));
    const nexxUserId = toNexxUserId(acc, cfg.userPrefix);

    const plaintextPayload: Record<string, unknown> = {
      user_id: nexxUserId,
      balance: safeBalance,
      game_uid: gameUid,
      token: cfg.token,
      timestamp: Date.now(),
      return: safeReturnUrl,
      callback: safeCallbackUrl,
      currency_code: cfg.currency,
      language: lang,
    };

    let encryptedPayload = '';
    try {
      encryptedPayload = encryptNexxPayload(plaintextPayload, cfg.secret);
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'Failed to encrypt game launch payload.' });
      return;
    }

    const launchRes = await nexxFetchJson<{
      code?: number;
      msg?: string;
      data?: { url?: string } | null;
    }>('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: cfg.token,
        payload: encryptedPayload,
      }),
    });

    const code = launchRes.data?.code;
    const launchUrl = launchRes.data?.data?.url;
    // Always verify code === 0 strictly; non-zero codes may still carry an error page URL.
    if (code !== 0 || typeof launchUrl !== 'string' || !launchUrl.trim()) {
      const providerMsg = launchRes.data?.msg || launchRes.error || `Game launch failed (code ${code ?? launchRes.status}).`;
      console.warn('[NEXX launch failed]', {
        username: acc.username,
        nexxUserId,
        safeBalance,
        balanceType: typeof safeBalance,
        gameUid,
        currency: cfg.currency,
        code: code ?? launchRes.status,
        msg: providerMsg,
      });
      const detail = /balance/i.test(providerMsg)
        ? ` [ID: ${acc.username}, sent balance: ${safeBalance}, type: ${typeof safeBalance}, code: ${code ?? launchRes.status}]`
        : '';
      res.status(502).json({
        error: `${providerMsg}${detail}`,
        code: code ?? launchRes.status,
      });
      return;
    }

    try {
      const parsedLaunch = new URL(launchUrl.trim());
      if (parsedLaunch.protocol !== 'https:' && parsedLaunch.protocol !== 'http:') {
        res.status(502).json({ error: 'Invalid launch URL protocol returned by provider.' });
        return;
      }
      const meta = nexxGameMetaByUid.get(gameUid);
      res.json({
        ok: true,
        source: 'nexx',
        url: parsedLaunch.toString(),
        gameName: meta?.name || String(req.body?.gameName || 'Live Game'),
        provider: meta?.provider || String(req.body?.provider || 'Live Casino'),
      });
    } catch {
      res.status(502).json({ error: 'Malformed launch URL returned by provider.' });
    }
  };

  const processNexxSettlementCallback = (rawBody: unknown) => {
    const nowIso = new Date().toISOString();
    try {
      const cfg = getNexxConfig();
      if (!rawBody || typeof rawBody !== 'object') {
        appendNexxLog({ receivedAt: nowIso, outcome: 'ignored', msg: 'Empty or non-object callback body' });
        return;
      }

      const bodyObj = rawBody as Record<string, unknown>;
      let cb: Record<string, unknown> | null = bodyObj;

      if (typeof bodyObj.payload === 'string') {
        if (!cfg.secretLengthValid) {
          appendNexxLog({ receivedAt: nowIso, outcome: 'error', msg: 'Encrypted callback received without valid 32-char NEXX_SECRET' });
          return;
        }
        cb = decryptNexxPayload(bodyObj.payload, cfg.secret);
        if (!cb) {
          appendNexxLog({ receivedAt: nowIso, outcome: 'error', msg: 'Failed to decrypt Nexx callback payload' });
          return;
        }
      } else if (cfg.callbackEncryptedOnly) {
        appendNexxLog({ receivedAt: nowIso, outcome: 'ignored', msg: 'Plain callback rejected because NEXX_CALLBACK_ENCRYPTED=true' });
        return;
      }

      const serialNumber = typeof cb.serial_number === 'string' ? cb.serial_number.trim() : '';
      const memberAccount = typeof cb.member_account === 'string' ? cb.member_account.trim() : '';
      const gameUid = String(cb.game_uid ?? '').trim();
      const gameRound = String(cb.game_round ?? '').trim();
      const gameNameFromCb = typeof cb.game_name === 'string' ? cb.game_name.trim() : '';
      const gameIdNum = Number.isFinite(Number(cb.game_id)) ? Number(cb.game_id) : undefined;
      const betAmount = Number(cb.bet_amount);
      const winAmount = Number(cb.win_amount);
      const creditAmount = Number(cb.credit_amount);
      const timestamp = Number.isFinite(Number(cb.timestamp)) ? Number(cb.timestamp) : Date.now();

      if (
        !serialNumber ||
        !memberAccount ||
        !gameUid ||
        !Number.isFinite(creditAmount) ||
        creditAmount < 0 ||
        !Number.isFinite(betAmount) ||
        !Number.isFinite(winAmount)
      ) {
        appendNexxLog({
          receivedAt: nowIso,
          outcome: 'ignored',
          msg: 'Missing or invalid settlement callback fields',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
        });
        return;
      }

      // Idempotency check on serial_number
      const processedSerials = ensureNexxProcessedSerials();
      if (processedSerials.includes(serialNumber)) {
        appendNexxLog({
          receivedAt: nowIso,
          outcome: 'duplicate',
          msg: 'Duplicate serial_number ignored',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
          bet_amount: betAmount,
          win_amount: winAmount,
          credit_amount: creditAmount,
        });
        return;
      }

      const acc = findNexxClientAccount(memberAccount, cfg.userPrefix);
      if (!acc) {
        appendNexxLog({
          receivedAt: nowIso,
          outcome: 'ignored',
          msg: 'Unknown member_account',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
        });
        return;
      }

      // Authoritative balance update using credit_amount
      const prevChips = Math.round(acc.chips * 100) / 100;
      const nextChips = Math.round(creditAmount * 100) / 100;
      const netDelta = Math.round((nextChips - prevChips) * 100) / 100;

      acc.chips = nextChips;
      const nexxStatusStr = String(
        cb.status ?? cb.action ?? cb.type ?? cb.state ?? cb.round_status ?? ''
      ).trim();
      const nexxIsRoundClosing =
        winAmount > 0 ||
        netDelta > 0 ||
        cb.is_end === true ||
        cb.finished === true ||
        cb.settled === true ||
        cb.is_settled === true ||
        /settle|win|result|end|finish|complete|close|refund|rollback|cancel|void/i.test(nexxStatusStr);
      const nexxBetId = `nexx-${serialNumber}`;
      if (netDelta !== 0 || nexxIsRoundClosing) {
        // Hold upline P/L & settled balance until round truly closes (win/settle callback or 90s idle)
        enqueueCasinoUplinePL(
          `nexx:${acc.id}:${gameUid}:${gameRound || serialNumber}`,
          acc,
          netDelta,
          nexxIsRoundClosing,
          !nexxIsRoundClosing && betAmount > 0 ? Math.abs(netDelta) : 0,
          nexxBetId
        );
      }

      const meta = nexxGameMetaByUid.get(gameUid);
      const displayGameName = gameNameFromCb || meta?.name || `Game ${gameUid}`;
      const displayProvider = meta?.provider || 'Live Casino';

      if (betAmount > 0) {
        trackRealMoneyWagerAndUnlockBonus(acc, betAmount, `Live Casino (${displayGameName})`);
      }

      processedSerials.unshift(serialNumber);
      if (processedSerials.length > 20000) processedSerials.length = 20000;

      const rounds = ensureNexxRounds();
      rounds.unshift({
        serial_number: serialNumber,
        member_account: memberAccount,
        accountId: acc.id,
        game_id: gameIdNum,
        game_uid: gameUid,
        game_round: gameRound,
        game_name: displayGameName,
        provider: displayProvider,
        bet_amount: Math.round(betAmount * 100) / 100,
        win_amount: Math.round(winAmount * 100) / 100,
        credit_amount: nextChips,
        net_delta: netDelta,
        timestamp,
        createdAt: nowIso,
      });
      if (rounds.length > 5000) rounds.length = 5000;

      const betId = `nexx-${serialNumber}`;
      const roundNet = Math.round((winAmount - betAmount) * 100) / 100;
      if (!db.bets.some((b) => b.id === betId)) {
        db.bets.unshift({
          id: betId,
          userId: acc.id,
          username: acc.username,
          branchName: acc.branchName,
          sport: 'casino',
          matchId: `nexx-${gameUid}`,
          matchTitle: `${displayProvider} · ${displayGameName}`,
          marketType: 'CASINO',
          runnerName: `Round ${gameRound.slice(0, 12) || serialNumber.slice(0, 12)}`,
          side: 'BACK',
          odds: betAmount > 0 ? Math.max(1, Math.round((winAmount / betAmount) * 100) / 100) : 1,
          stake: Math.max(0, Math.round(betAmount * 100) / 100),
          potentialProfit: Math.max(0, roundNet),
          liability: Math.max(0, Math.round(betAmount * 100) / 100),
          status: roundNet >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST',
          pnl: roundNet,
          placedAt: nowIso,
        });
      }

      if (netDelta !== 0 || betAmount > 0 || winAmount > 0) {
        db.ledger.unshift({
          id: `led-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          accountId: acc.id,
          username: acc.username,
          type: 'BET_SETTLED',
          credit: netDelta > 0 ? netDelta : 0,
          debit: netDelta < 0 ? Math.abs(netDelta) : 0,
          balanceAfter: nextChips,
          remark: `${displayProvider} · ${displayGameName} · Bet ${Math.max(0, Math.round(betAmount * 100) / 100)} / Win ${Math.max(0, Math.round(winAmount * 100) / 100)} · Round ${gameRound.slice(0, 12)} (${serialNumber})`,
          counterparty: displayProvider,
          createdAt: nowIso,
        });
      }

      appendNexxLog({
        receivedAt: nowIso,
        outcome: 'processed',
        msg: 'Settlement processed',
        member_account: memberAccount,
        game_uid: gameUid,
        game_round: gameRound,
        serial_number: serialNumber,
        bet_amount: betAmount,
        win_amount: winAmount,
        credit_amount: nextChips,
      });

      saveDatabase();
    } catch (err) {
      appendNexxLog({
        receivedAt: nowIso,
        outcome: 'error',
        msg: err instanceof Error ? err.message : 'Settlement processing failed',
      });
      console.error('Nexx settlement callback error:', err);
    }
  };

  // SDM-only Nexx Status, Sync, Whoami, GGR Balance, Callback Logs
  app.get('/api/admin/nexx/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can view Nexx API status.' });
      return;
    }
    const cfg = getNexxConfig();
    const cachedGamesCount = nexxAllGamesCache?.games.length
      ?? Array.from(nexxBrandGamesCache.values()).reduce((sum, entry) => sum + entry.games.length, 0);
    const status: NexxIntegrationStatus = {
      configured: cfg.configured,
      hasBaseUrl: cfg.hasBaseUrl,
      baseUrlHost: cfg.baseUrlHost,
      hasToken: cfg.hasToken,
      hasSecret: cfg.hasSecret,
      secretLengthValid: cfg.secretLengthValid,
      currency: cfg.currency,
      language: cfg.language,
      userPrefix: cfg.userPrefix,
      callbackEncryptedOnly: cfg.callbackEncryptedOnly,
      callbackPath: '/api/nexx/callback',
      usedFallback: cfg.usedFallback,
      cachedProvidersCount: nexxProvidersCache?.providers.length || 0,
      cachedGamesCount,
      lastSyncedAt: nexxLastSyncedAt,
      roundCount: ensureNexxRounds().length,
      processedSerialCount: ensureNexxProcessedSerials().length,
      providers: nexxProvidersCache?.providers || [],
    };
    res.json(status);
  });

  app.post('/api/admin/nexx/sync', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can sync Nexx providers and games.' });
      return;
    }
    nexxProvidersCache = null;
    nexxBrandGamesCache.clear();
    nexxAllGamesCache = null;
    const result = await fetchAllNexxGames(true);
    res.json({
      ok: !result.error || result.games.length > 0 || result.providers.length > 0,
      providersCount: result.providers.length,
      gamesCount: result.games.length,
      lastSyncedAt: nexxLastSyncedAt,
      providers: result.providers,
      ...(result.error ? { error: result.error } : {}),
    });
  });

  app.get('/api/admin/nexx/whoami', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can check server IP whitelist.' });
      return;
    }
    const cfg = getNexxConfig();
    if (!cfg.token || !cfg.baseUrl) {
      res.status(503).json({ error: 'NEXX_TOKEN is not configured on server.' });
      return;
    }
    const apiRes = await nexxFetchJson<{
      code?: number;
      msg?: string;
      data?: { your_ip?: string; whitelist?: string[]; whitelisted?: boolean; note?: string };
    }>(`/whoami?token=${encodeURIComponent(cfg.token)}`);
    if (!apiRes.data || apiRes.data.code !== 0) {
      res.status(502).json({ error: apiRes.data?.msg || apiRes.error || 'Failed to check server IP.' });
      return;
    }
    res.json({
      ok: true,
      your_ip: apiRes.data.data?.your_ip || '',
      whitelist: apiRes.data.data?.whitelist || [],
      whitelisted: Boolean(apiRes.data.data?.whitelisted),
      note: apiRes.data.data?.note || '',
    });
  });

  app.get('/api/admin/nexx/ggr-balance', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can check GGR wallet balance.' });
      return;
    }
    const cfg = getNexxConfig();
    if (!cfg.token || !cfg.baseUrl) {
      res.status(503).json({ error: 'NEXX_TOKEN is not configured on server.' });
      return;
    }
    const apiRes = await nexxFetchJson<{
      code?: number;
      msg?: string;
      data?: { wallet?: number };
    }>(`/ggr-balance?token=${encodeURIComponent(cfg.token)}`);
    if (!apiRes.data || apiRes.data.code !== 0) {
      res.status(502).json({ error: apiRes.data?.msg || apiRes.error || 'Failed to fetch GGR balance.' });
      return;
    }
    res.json({
      ok: true,
      wallet: Number(apiRes.data.data?.wallet ?? 0),
    });
  });

  app.get('/api/admin/nexx/logs', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can view Nexx callback logs.' });
      return;
    }
    res.json({
      logs: Array.isArray(db.nexxCallbackLogs) ? db.nexxCallbackLogs.slice(0, 100) : [],
      roundCount: ensureNexxRounds().length,
    });
  });

  // Explicit Client Nexx Catalog & Launch Routes
  app.get('/api/client/nexx/providers', async (_req, res) => {
    const cfg = getNexxConfig();
    if (!cfg.catalogConfigured) {
      res.json({ configured: false, source: 'nexx', providers: [] });
      return;
    }
    const result = await fetchNexxProviders(false);
    const providers: BetnexProviderItem[] = result.providers.map((p) => ({
      code: String(p.brand_id),
      brandId: p.brand_id,
      name: p.name,
      logo: p.logo,
      gameCount: p.game_count,
      status: 1,
      source: 'nexx',
    }));
    res.json({
      configured: true,
      launchReady: cfg.configured,
      source: 'nexx',
      providers,
      ...(result.error ? { error: result.error } : {}),
    });
  });

  app.get('/api/client/nexx/games', async (req, res) => {
    const cfg = getNexxConfig();
    if (!cfg.catalogConfigured) {
      res.json({ configured: false, source: 'nexx', total: 0, categories: [], games: [] });
      return;
    }
    const providerRaw = String(req.query.provider || 'ALL').trim();
    const categoryFilter = String(req.query.category || 'ALL').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const forceRefresh = req.query.refresh === '1';

    let baseGames: BetnexCatalogGame[] = [];
    let fetchError: string | undefined;

    if (!providerRaw || providerRaw.toUpperCase() === 'ALL') {
      const allRes = await fetchAllNexxGames(forceRefresh);
      baseGames = allRes.games;
      fetchError = allRes.error;
    } else {
      const brandId = Number(providerRaw);
      if (!Number.isFinite(brandId) || brandId <= 0) {
        res.status(400).json({ error: 'Valid numeric brand_id is required.' });
        return;
      }
      const provList = await fetchNexxProviders(false);
      const matched = provList.providers.find((p) => p.brand_id === brandId);
      const resBrand = await fetchNexxGamesByBrand(brandId, matched, forceRefresh, search);
      baseGames = resBrand.games;
      fetchError = resBrand.error;
    }

    res.json(buildNexxGameListResponse(baseGames, providerRaw || 'ALL', categoryFilter, search, fetchError));
  });

  app.post('/api/client/nexx/launch', requireAuth, async (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc || acc.role !== 'CLIENT') {
      res.status(403).json({ error: 'Only client accounts can launch games.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Account or betting is locked on your ID.' });
      return;
    }
    if (!acc.enabledSports.includes('casino')) {
      res.status(403).json({ error: 'Live Casino is not enabled on your branch.' });
      return;
    }
    await launchNexxGameForClient(req, res, acc);
  });

  // Inbound Nexx Games Settlement Callback: respond 200 immediately, then process idempotently
  app.post('/api/nexx/callback', (req: Request, res: Response) => {
    const bodySnapshot = req.body;
    res.status(200).json({ code: 0, msg: 'OK' });
    setImmediate(() => {
      processNexxSettlementCallback(bodySnapshot);
    });
  });

  app.post('/api/admin/betnex/sync-providers', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can sync BETNEX providers.' });
      return;
    }
    betnexGamesCache.clear();
    betnexFeaturedGamesCache = null;
    betnexAllCatalogSlugsCache = null;
    const result = await fetchBetnexProviders(true);
    res.json({
      ok: !result.error || result.providers.length > 0,
      count: result.providers.length,
      providers: result.providers,
      ...(result.error ? { error: result.error } : {}),
    });
  });

  // Public/Client Live Casino Lobby Catalog (serves Ashtrinox/Nexx when token is configured, else BETNEX)
  app.get('/api/client/betnex/providers', async (_req, res) => {
    const nexxCfg = getNexxConfig();
    if (nexxCfg.catalogConfigured) {
      const result = await fetchNexxProviders(false);
      const providers: BetnexProviderItem[] = result.providers.map((p) => ({
        code: String(p.brand_id),
        brandId: p.brand_id,
        name: p.name,
        logo: p.logo,
        gameCount: p.game_count,
        status: 1,
        source: 'nexx',
      }));
      res.json({
        configured: true,
        launchReady: nexxCfg.configured,
        source: 'nexx',
        mode: 'production',
        providers,
        ...(result.error ? { error: result.error } : {}),
      });
      return;
    }
    const cfg = getBetnexConfig();
    if (!cfg.configured) {
      res.json({ configured: false, mode: cfg.mode, providers: [] });
      return;
    }
    const result = await fetchBetnexProviders(false);
    res.json({
      configured: true,
      source: 'betnex',
      mode: cfg.mode,
      providers: result.providers,
      ...(result.error ? { error: result.error } : {}),
    });
  });

  const pickFeaturedNexxGames = (allGames: BetnexCatalogGame[], maxCount = 20): BetnexCatalogGame[] => {
    if (allGames.length === 0) return [];
    const buckets: Array<{ match: (n: string) => boolean; limit: number }> = [
      { match: (n) => n.includes('teen patti') || n.includes('teenpatti') || n.includes('3 patti'), limit: 3 },
      { match: (n) => n.includes('dragon tiger') || n.includes('dragontiger'), limit: 3 },
      { match: (n) => n.includes('andar bahar') || n.includes('andarbahar'), limit: 3 },
      { match: (n) => n.includes('aviator') || n.includes('air jet') || n.includes('jetx'), limit: 2 },
      { match: (n) => n.includes('lucky 7') || n.includes('lucky7'), limit: 2 },
      { match: (n) => n.includes('roulette'), limit: 2 },
      { match: (n) => n.includes('baccarat'), limit: 2 },
      { match: (n) => n.includes('blackjack'), limit: 1 },
      { match: (n) => n.includes('mines') || n.includes('plinko'), limit: 1 },
      { match: (n) => n.includes('poker'), limit: 1 },
    ];
    const picked: BetnexCatalogGame[] = [];
    const usedIds = new Set<string>();
    const add = (g: BetnexCatalogGame) => {
      if (usedIds.has(g.id) || picked.length >= maxCount) return;
      usedIds.add(g.id);
      picked.push(g);
    };
    for (const bucket of buckets) {
      let count = 0;
      for (const g of allGames) {
        if (count >= bucket.limit || picked.length >= maxCount) break;
        const lower = (g.name || '').toLowerCase();
        if (!usedIds.has(g.id) && bucket.match(lower)) {
          add(g);
          count += 1;
        }
      }
    }
    for (const g of allGames) {
      if (picked.length >= maxCount) break;
      const cat = (g.category || '').toLowerCase();
      if (cat.includes('live') || cat.includes('crash')) add(g);
    }
    for (const g of allGames) {
      if (picked.length >= maxCount) break;
      add(g);
    }
    return picked;
  };

  const handleFeaturedGamesRequest = async (_req: Request, res: Response) => {
    const nexxCfg = getNexxConfig();
    if (nexxCfg.catalogConfigured) {
      const allRes = await fetchAllNexxGames(false);
      const featured = pickFeaturedNexxGames(allRes.games, 16);
      res.json({
        configured: true,
        launchReady: nexxCfg.configured,
        source: 'nexx',
        providersCount: allRes.providers.length,
        totalGames: allRes.games.length,
        games: featured,
        ...(allRes.error && featured.length === 0 ? { error: allRes.error } : {}),
      });
      return;
    }
    const betnexCfg = getBetnexConfig();
    if (betnexCfg.configured) {
      const feat = await fetchBetnexFeaturedGames(false);
      const featured = pickFeaturedNexxGames(feat.games, 16);
      res.json({
        configured: true,
        launchReady: true,
        source: 'betnex',
        providersCount: betnexProvidersCache?.providers.length || 0,
        totalGames: feat.games.length,
        games: featured,
      });
      return;
    }
    res.json({
      configured: false,
      providersCount: 0,
      totalGames: 0,
      games: [],
    });
  };

  app.get('/api/client/nexx/featured', handleFeaturedGamesRequest);
  app.get('/api/client/betnex/featured', handleFeaturedGamesRequest);

  app.get('/api/client/betnex/games', async (req, res) => {
    const nexxCfg = getNexxConfig();
    if (nexxCfg.catalogConfigured) {
      const providerRaw = String(req.query.provider || 'ALL').trim();
      const categoryFilter = String(req.query.category || 'ALL').trim();
      const search = String(req.query.search || '').trim().toLowerCase();
      const forceRefresh = req.query.refresh === '1';

      let baseGames: BetnexCatalogGame[] = [];
      let fetchError: string | undefined;

      if (!providerRaw || providerRaw.toUpperCase() === 'ALL') {
        const allRes = await fetchAllNexxGames(forceRefresh);
        baseGames = allRes.games;
        fetchError = allRes.error;
      } else {
        const brandId = Number(providerRaw);
        if (Number.isFinite(brandId) && brandId > 0) {
          const provList = await fetchNexxProviders(false);
          const matched = provList.providers.find((p) => p.brand_id === brandId);
          const resBrand = await fetchNexxGamesByBrand(brandId, matched, forceRefresh, search);
          baseGames = resBrand.games;
          fetchError = resBrand.error;
        }
      }
      res.json(buildNexxGameListResponse(baseGames, providerRaw || 'ALL', categoryFilter, search, fetchError));
      return;
    }

    const cfg = getBetnexConfig();
    if (!cfg.configured) {
      res.json({ configured: false, total: 0, categories: [], games: [] });
      return;
    }
    const providerRaw = String(req.query.provider || 'ALL').trim();
    const provider = providerRaw || 'ALL';
    const categoryFilter = String(req.query.category || 'ALL').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const forceRefresh = req.query.refresh === '1';

    let baseGames: BetnexCatalogGame[] = [];
    let fetchError: string | undefined;

    if (provider.toUpperCase() === 'ALL') {
      const featured = await fetchBetnexFeaturedGames(forceRefresh);
      baseGames = featured.games;
    } else {
      const result = await fetchBetnexGamesByProvider(provider, forceRefresh);
      baseGames = result.games;
      fetchError = result.error;
    }

    const searchedGames = search
      ? baseGames.filter(
          (g) =>
            g.name.toLowerCase().includes(search) ||
            g.type.toLowerCase().includes(search) ||
            (g.category || '').toLowerCase().includes(search) ||
            (g.providerName || g.provider).toLowerCase().includes(search)
        )
      : baseGames;

    const categoryCounts = new Map<string, number>();
    for (const g of searchedGames) {
      const cat = g.category || normalizeBetnexCategory(g.type, g.provider, g.name);
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    }

    const categories = BETNEX_CATEGORY_ORDER.filter((k) => (categoryCounts.get(k) || 0) > 0).map((key) => ({
      key,
      label: key,
      count: categoryCounts.get(key) || 0,
    }));

    const finalGames =
      categoryFilter && categoryFilter.toUpperCase() !== 'ALL'
        ? searchedGames.filter(
            (g) =>
              (g.category || normalizeBetnexCategory(g.type, g.provider, g.name)).toLowerCase() ===
              categoryFilter.toLowerCase()
          )
        : searchedGames;

    res.json({
      configured: true,
      provider,
      category: categoryFilter || 'ALL',
      total: finalGames.length,
      categories,
      games: finalGames,
      ...(fetchError ? { error: fetchError } : {}),
    });
  });

  // Client Outbound BETNEX /getgameurl Game Launch (60-second fresh launch URL, never cached)
  app.post('/api/client/betnex/launch', requireAuth, async (req: AuthedRequest, res) => {
    const acc = db.accounts.find((a) => a.id === req.auth?.sub);
    if (!acc || acc.role !== 'CLIENT') {
      res.status(403).json({ error: 'Only client accounts can launch games.' });
      return;
    }
    if (!requirePasswordChangeComplete(acc, res)) return;
    const lock = isAccountEffectivelyLocked(acc);
    if (lock.userLocked || lock.betLocked) {
      res.status(403).json({ error: 'Account or betting is locked on your ID.' });
      return;
    }
    if (!acc.enabledSports.includes('casino')) {
      res.status(403).json({ error: 'Live Casino is not enabled on your branch.' });
      return;
    }

    const nexxCfg = getNexxConfig();
    if (nexxCfg.configured || req.body?.source === 'nexx') {
      await launchNexxGameForClient(req, res, acc);
      return;
    }

    const cfg = getBetnexConfig();
    if (!cfg.configured) {
      res.status(503).json({ error: 'Live Game API is not configured on server yet.' });
      return;
    }

    const gameId = String(req.body?.gameId ?? req.body?.game_uid ?? '').trim();
    if (!gameId) {
      res.status(400).json({ error: 'Valid gameId is required.' });
      return;
    }

    const platform = Number(req.body?.platform) === 2 ? 2 : 1;
    const lang =
      String(req.body?.lang || 'en')
        .trim()
        .toLowerCase()
        .replace(/[^a-z-]/g, '')
        .slice(0, 8) || 'en';
    const originHeader = String(req.headers.origin || '').trim();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const configuredClientBase = db.domainConfig?.primaryClientUrl?.replace(/\/+$/, '');
    const fallbackHome =
      originHeader ||
      (configuredClientBase ? `${configuredClientBase}/c` : '') ||
      (hostHeader ? `https://${hostHeader}/c` : 'https://winzilla-book.com/c');
    const homeUrl = String(req.body?.homeUrl || fallbackHome).trim();

    const plainPayload: Record<string, unknown> = {
      username: toBetnexUsername(acc, cfg.userPrefix),
      gameId,
      money: Number(acc.chips.toFixed(2)),
      platform,
      currency: cfg.currency,
      home_url: homeUrl,
      lang,
    };

    const requestBody =
      cfg.mode === 'production' && cfg.encryptionKey
        ? { payload: encryptBetnexPayload(plainPayload, cfg.encryptionKey) }
        : plainPayload;

    const launchRes = await betnexFetchJson<{
      code?: number;
      msg?: string;
      message?: string;
      payload?: {
        game_launch_url?: string;
        game_name?: string;
        provider?: string;
        expires_in?: number;
      };
    }>('/getgameurl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    const launchUrl = launchRes.data?.payload?.game_launch_url;
    if (!launchRes.ok || launchRes.data?.code !== 0 || typeof launchUrl !== 'string') {
      res.status(502).json({
        error:
          launchRes.data?.msg ||
          launchRes.data?.message ||
          launchRes.error ||
          `BETNEX returned error code ${launchRes.data?.code ?? launchRes.status}.`,
      });
      return;
    }

    try {
      const parsed = new URL(launchUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        res.status(502).json({ error: 'Invalid launch URL returned by BETNEX.' });
        return;
      }
      res.json({
        ok: true,
        url: parsed.toString(),
        gameName: launchRes.data?.payload?.game_name || 'Live Game',
        provider: launchRes.data?.payload?.provider || String(req.body?.provider || 'BETNEX'),
        expiresIn: Number(launchRes.data?.payload?.expires_in) || 60,
      });
    } catch {
      res.status(502).json({ error: 'Malformed launch URL returned by BETNEX.' });
    }
  });

  // Inbound BETNEX System Callback (Strict HTTP 200 / 400 / 500 only per Document v2.2 Section 7)
  app.post('/api/betnex/callback', (req: Request, res: Response) => {
    const nowIso = new Date().toISOString();
    try {
      const cfg = getBetnexConfig();

      // 1. Optional Source IP Verification (when BETNEX_ALLOWED_IPS is configured)
      if (cfg.allowedIps.length > 0) {
        const remoteIp = String(req.ip || req.socket.remoteAddress || '')
          .replace(/^::ffff:/i, '')
          .trim();
        if (!remoteIp || !cfg.allowedIps.includes(remoteIp)) {
          appendBetnexLog({ receivedAt: nowIso, status: 400, msg: `Blocked IP: ${remoteIp || 'unknown'}` });
          res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
          return;
        }
      }

      const rawBody = (req.body && typeof req.body === 'object' ? req.body : null) as Record<string, unknown> | null;
      if (!rawBody) {
        appendBetnexLog({ receivedAt: nowIso, status: 400, msg: 'Empty callback body' });
        res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
        return;
      }

      // 2. Decrypt payload if production encryption key is set (or encrypted payload sent)
      let payload: Record<string, unknown> | null = rawBody;
      if (typeof rawBody.payload === 'string') {
        if (!cfg.encryptionKey) {
          appendBetnexLog({ receivedAt: nowIso, status: 400, msg: 'Encrypted callback received without BETNEX_ENCRYPTION_KEY' });
          res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
          return;
        }
        payload = decryptBetnexPayload(rawBody.payload, cfg.encryptionKey);
      } else if (cfg.mode === 'production' && cfg.encryptionKey) {
        payload = null;
      }

      if (!payload) {
        appendBetnexLog({ receivedAt: nowIso, status: 400, msg: 'Payload decryption failed' });
        res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
        return;
      }

      // 3. Validate API Key & Required Numeric/String Fields
      const incomingApiKey = String(payload.api_key ?? '').trim();
      if (!cfg.apiKey || !safeEqualUtf8(incomingApiKey, cfg.apiKey)) {
        appendBetnexLog({ receivedAt: nowIso, status: 400, msg: 'Invalid api_key' });
        res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
        return;
      }

      const memberAccount = typeof payload.member_account === 'string' ? payload.member_account.trim() : '';
      const gameUid = typeof payload.game_uid === 'string' ? payload.game_uid.trim() : '';
      const gameRound = typeof payload.game_round === 'string' ? payload.game_round.trim() : '';
      const serialNumber = typeof payload.serial_number === 'string' ? payload.serial_number.trim() : '';
      const currencyCode = String(payload.currency_code ?? cfg.currency).trim().toUpperCase();
      const rawBet = payload.bet_amount;
      const rawWin = payload.win_amount;

      if (
        !memberAccount ||
        !gameUid ||
        !gameRound ||
        !serialNumber ||
        typeof rawBet !== 'number' ||
        !Number.isFinite(rawBet) ||
        typeof rawWin !== 'number' ||
        !Number.isFinite(rawWin)
      ) {
        appendBetnexLog({
          receivedAt: nowIso,
          status: 400,
          msg: 'Missing or non-numeric callback fields',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
        });
        res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
        return;
      }

      const betAmount = rawBet;
      const winAmount = rawWin;

      const acc = findBetnexClientAccount(memberAccount, cfg.userPrefix);
      if (!acc) {
        appendBetnexLog({
          receivedAt: nowIso,
          status: 400,
          msg: 'Unknown member_account',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
        });
        res.status(400).json({ success: false, msg: 'Invalid callback', handle: false });
        return;
      }

      const normUsername = memberAccount.toLowerCase();
      const rounds = ensureBetnexRounds();
      let roundRec = rounds.find(
        (r) => r.username === normUsername && r.game_uid === gameUid && r.game_round === gameRound
      );

      // 4. Idempotency check: serial_number unique WITHIN (username + game_uid + game_round)
      if (roundRec && roundRec.processed_serials.includes(serialNumber)) {
        appendBetnexLog({
          receivedAt: nowIso,
          status: 200,
          msg: 'Duplicate callback ignored',
          member_account: memberAccount,
          game_uid: gameUid,
          game_round: gameRound,
          serial_number: serialNumber,
          bet_amount: betAmount,
          win_amount: winAmount,
        });
        res.status(200).json({
          success: true,
          msg: 'Duplicate callback ignored',
          handle: true,
          money: Number(acc.chips.toFixed(2)),
        });
        return;
      }

      const meta = betnexGameMetaById.get(gameUid);
      if (!roundRec) {
        roundRec = {
          username: normUsername,
          accountId: acc.id,
          game_uid: gameUid,
          game_round: gameRound,
          game_name: meta?.name || `Game ${gameUid.slice(0, 8)}`,
          provider: meta?.provider || 'BETNEX',
          currency_code: currencyCode,
          betAmount: Math.round(betAmount * 100) / 100,
          winAmount: Math.round(winAmount * 100) / 100,
          processed_serials: [serialNumber],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        rounds.unshift(roundRec);
        if (rounds.length > 5000) rounds.length = 5000;
      } else {
        roundRec.betAmount = Math.round((roundRec.betAmount + betAmount) * 100) / 100;
        roundRec.winAmount = Math.round((roundRec.winAmount + winAmount) * 100) / 100;
        roundRec.processed_serials.push(serialNumber);
        roundRec.updatedAt = nowIso;
      }

      // 5. Exact Balance Calculation Reference: current_balance - bet_amount + win_amount
      const netDelta = Math.round((-betAmount + winAmount) * 100) / 100;
      const betnexStatusStr = String(
        payload.status ?? payload.action ?? payload.type ?? payload.state ?? payload.round_status ?? ''
      ).trim();
      const betnexIsRoundClosing =
        winAmount > 0 ||
        netDelta > 0 ||
        payload.is_end === true ||
        payload.finished === true ||
        payload.settled === true ||
        payload.is_settled === true ||
        /settle|win|result|end|finish|complete|close|refund|rollback|cancel|void/i.test(betnexStatusStr);
      const betId = `betnex-${normUsername}-${gameUid}-${gameRound}`;
      if (netDelta !== 0 || betnexIsRoundClosing) {
        acc.chips = Math.round((acc.chips + netDelta) * 100) / 100;
        // Hold upline P/L & settled balance until round truly closes (win/settle callback or 90s idle)
        enqueueCasinoUplinePL(
          `betnex:${acc.id}:${gameUid}:${gameRound}`,
          acc,
          netDelta,
          betnexIsRoundClosing,
          !betnexIsRoundClosing && betAmount > 0 ? Math.abs(betAmount) : 0,
          betId
        );
      }
      if (betAmount > 0) {
        trackRealMoneyWagerAndUnlockBonus(acc, betAmount, `Live Casino (${roundRec.game_name || gameUid})`);
      }

      const existingBet = db.bets.find((b) => b.id === betId);
      const roundNet = Math.round((roundRec.winAmount - roundRec.betAmount) * 100) / 100;
      if (existingBet) {
        existingBet.stake = Math.max(0, roundRec.betAmount);
        existingBet.liability = Math.max(0, roundRec.betAmount);
        existingBet.potentialProfit = Math.max(0, roundNet);
        existingBet.pnl = betnexIsRoundClosing ? roundNet : 0;
        existingBet.status = betnexIsRoundClosing ? (roundNet >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST') : 'MATCHED';
      } else {
        db.bets.unshift({
          id: betId,
          userId: acc.id,
          username: acc.username,
          branchName: acc.branchName,
          sport: 'casino',
          matchId: `betnex-${gameUid}`,
          matchTitle: `${roundRec.provider || 'BETNEX'} · ${roundRec.game_name || gameUid}`,
          marketType: 'CASINO',
          runnerName: `Round ${gameRound.slice(0, 12)}`,
          side: 'BACK',
          odds: roundRec.betAmount > 0 ? Math.max(1, Math.round((roundRec.winAmount / roundRec.betAmount) * 100) / 100) : 1,
          stake: Math.max(0, roundRec.betAmount),
          potentialProfit: Math.max(0, roundNet),
          liability: Math.max(0, roundRec.betAmount),
          status: betnexIsRoundClosing ? (roundNet >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST') : 'MATCHED',
          pnl: betnexIsRoundClosing ? roundNet : 0,
          placedAt: nowIso,
        });
      }

      if (netDelta !== 0 || roundRec.betAmount > 0 || roundRec.winAmount > 0) {
        db.ledger.unshift({
          id: `led-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          accountId: acc.id,
          username: acc.username,
          type: 'BET_SETTLED',
          credit: netDelta > 0 ? netDelta : 0,
          debit: netDelta < 0 ? Math.abs(netDelta) : 0,
          balanceAfter: acc.chips,
          remark: `${roundRec.provider || 'BETNEX'} · ${roundRec.game_name || gameUid} · Bet ${Math.max(0, Math.round(roundRec.betAmount * 100) / 100)} / Win ${Math.max(0, Math.round(roundRec.winAmount * 100) / 100)} · Round ${gameRound.slice(0, 10)} (${serialNumber})`,
          counterparty: 'BETNEX',
          createdAt: nowIso,
        });
      }

      saveDatabase();
      appendBetnexLog({
        receivedAt: nowIso,
        status: 200,
        msg: 'Callback processed successfully',
        member_account: memberAccount,
        game_uid: gameUid,
        game_round: gameRound,
        serial_number: serialNumber,
        bet_amount: betAmount,
        win_amount: winAmount,
      });

      // 6. Strict HTTP 200 Response Format
      res.status(200).json({
        success: true,
        msg: 'Callback processed successfully',
        handle: true,
        money: Number(acc.chips.toFixed(2)),
      });
    } catch (err) {
      console.error('BETNEX callback error:', err);
      appendBetnexLog({
        receivedAt: nowIso,
        status: 500,
        msg: err instanceof Error ? err.message : 'Callback failed',
      });
      res.status(500).json({ success: false, msg: 'Callback failed', handle: false });
    }
  });

  // Dynamic Short Link Redirector (/go/:slug)
  app.get('/go/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '')
      .trim()
      .toLowerCase();
    const cfg = db.domainConfig || createDefaultDomainConfig();
    const match = cfg.shortLinks.find((item) => item.enabled && item.slug.toLowerCase() === slug);
    if (!match) {
      res
        .status(404)
        .type('html')
        .send(
          '<!doctype html><html><body style="font-family:system-ui;background:#0e1015;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><div style="text-align:center;padding:24px"><h2 style="margin:0 0 8px">Short link not found or paused</h2><p style="opacity:.75;font-size:14px">Please ask your admin for the latest active link.</p></div></body></html>'
        );
      return;
    }

    let destination = '';
    if (match.targetType === 'INTERNAL') {
      if (!/^\/(?!\/)[a-zA-Z0-9/_?=&%-]*$/.test(match.target)) {
        res.status(400).send('Invalid link destination.');
        return;
      }
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const isMasterTarget =
        match.target.startsWith('/m') ||
        match.target.startsWith('/master') ||
        match.target.startsWith('/admin') ||
        match.target.startsWith('/sdm');

      if (!isMasterTarget && cfg.primaryClientUrl) {
        try {
          const parsedClient = new URL(cfg.primaryClientUrl);
          if (parsedClient.host.toLowerCase() !== reqHost) {
            destination = `${parsedClient.origin}${match.target}`;
          }
        } catch {
          // Ignore malformed configured origin and fall back to relative target
        }
      } else if (isMasterTarget && cfg.primaryMasterUrl) {
        try {
          const parsedMaster = new URL(cfg.primaryMasterUrl);
          if (parsedMaster.host.toLowerCase() !== reqHost) {
            destination = cfg.primaryMasterUrl;
          }
        } catch {
          // Ignore malformed configured origin and fall back to relative target
        }
      }
      if (!destination) {
        destination = match.target;
      }
    } else {
      const checked = sanitizeSafeLink(match.target, false);
      if (!checked.ok || !checked.value) {
        res.status(400).send('Invalid external link destination.');
        return;
      }
      destination = checked.value;
    }

    match.clicks = (match.clicks || 0) + 1;
    try {
      saveDatabase();
    } catch {
      // Non-fatal if stats persistence temporarily fails during redirect
    }
    res.redirect(302, destination);
  });

  // ============================================================================
  // Diamond / VazirExch Sports Scoreboard, Virtual TV & Live Casino API Proxy
  // (All license keys strictly read from server-side process.env.DIAMOND_API_KEY)
  // ============================================================================
  const diamondListCache: { data: any[]; fetchedAt: number; error: string | null } = {
    data: [],
    fetchedAt: 0,
    error: null,
  };
  const diamondScoreboardCache = new Map<string, { data: unknown; fetchedAt: number }>();
  const diamondScoreboardInFlight = new Map<string, Promise<any>>();
  const diamondEnrichCache = new Map<string, { sources: any[]; hasRich: boolean; fetchedAt: number }>();
  const diamondWinningScoreEp = new Map<
    string,
    { endpoints: Array<{ ep: string; q: Record<string, string | undefined> }>; updatedAt: number }
  >();
  const diamondVxBgCache = new Map<string, { data: any; ok: boolean; status: number; error?: string; fetchedAt: number; inFlight?: boolean }>();
  const diamondLiveBallTracker = new Map<
    string,
    {
      battingSide: 1 | 2;
      runs: number;
      wkts: number;
      legalBalls: number;
      overNum: number;
      balls: string[];
      lastEventLabel: string;
      lastEventKind: string;
      lastEventTok: string;
      lastChangedAt: number;
    }
  >();
  const diamondInningsMemory = new Map<
    string,
    { firstScore: string; firstRuns: number; firstOvers: number; lastRuns: number; lastOvers: number; updatedAt: number }
  >();
  const diamondTvCache = new Map<string, { data: unknown; fetchedAt: number }>();
  const diamondTvCandidatesCache = new Map<string, { urls: string[]; iframeHtml: string; fetchedAt: number }>();
  const diamondTableCache = new Map<string, { data: unknown; fetchedAt: number }>();
  // Verified companion CDN/player hostnames discovered server-side via Diamond TV responses (TTL 20m)
  const diamondAllowedTvHosts = new Map<string, number>();
  // Tracks parent embed player origin for each verified CDN host so anti-hotlink Referer/Origin matches
  const diamondTvHostReferer = new Map<string, { origin: string; expiresAt: number }>();
  const getTvBaseDomain = (host: string): string => {
    const parts = host.toLowerCase().split('.').filter(Boolean);
    if (parts.length <= 2) return host.toLowerCase();
    const sld = parts[parts.length - 2];
    const tld = parts[parts.length - 1];
    if (['co', 'com', 'net', 'org', 'gov', 'edu', 'ac'].includes(sld) && tld.length === 2 && parts.length >= 3) {
      return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
  };
  const registerTvStreamHost = (rawUrlOrOrigin: string, parentOrigin?: string) => {
    try {
      const cleaned = rawUrlOrOrigin.trim();
      if (!cleaned) return;
      const u = new URL(cleaned.startsWith('//') ? `https:${cleaned}` : cleaned);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return;
      const host = u.hostname.toLowerCase();
      if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return;
      const exp = Date.now() + 20 * 60 * 1000;
      if (diamondAllowedTvHosts.size > 600) {
        const oldest = diamondAllowedTvHosts.keys().next().value;
        if (oldest) diamondAllowedTvHosts.delete(oldest);
      }
      diamondAllowedTvHosts.set(host, exp);
      const base = getTvBaseDomain(host);
      if (base && base.includes('.')) {
        diamondAllowedTvHosts.set(`*.${base}`, exp);
      }
      if (parentOrigin && /^https?:\/\//i.test(parentOrigin)) {
        try {
          const pOrig = new URL(parentOrigin).origin;
          if (diamondTvHostReferer.size > 600) {
            const oldestRef = diamondTvHostReferer.keys().next().value;
            if (oldestRef) diamondTvHostReferer.delete(oldestRef);
          }
          diamondTvHostReferer.set(host, { origin: pOrig, expiresAt: exp });
          if (base && base.includes('.')) {
            diamondTvHostReferer.set(`*.${base}`, { origin: pOrig, expiresAt: exp });
          }
        } catch {
          // Ignore malformed parentOrigin
        }
      }
    } catch {
      // Ignore malformed URLs
    }
  };
  const getTvHostReferer = (host: string): string | null => {
    const h = host.toLowerCase();
    const now = Date.now();
    const exact = diamondTvHostReferer.get(h);
    if (exact && now <= exact.expiresAt) return exact.origin;
    const base = getTvBaseDomain(h);
    const wild = diamondTvHostReferer.get(`*.${base}`);
    if (wild && now <= wild.expiresAt) return wild.origin;
    return null;
  };
  const isVerifiedTvStreamHost = (host: string): boolean => {
    const h = host.toLowerCase();
    const now = Date.now();
    const exactExp = diamondAllowedTvHosts.get(h);
    if (exactExp) {
      if (now <= exactExp) return true;
      diamondAllowedTvHosts.delete(h);
    }
    const base = getTvBaseDomain(h);
    const wildExp = diamondAllowedTvHosts.get(`*.${base}`);
    if (wildExp) {
      if (now <= wildExp) return true;
      diamondAllowedTvHosts.delete(`*.${base}`);
    }
    return false;
  };
  let diamondLastSyncedAt: string | null = null;
  let diamondLastSportsAttemptAt = 0;
  let diamondLastSportsError: string | null = null;

  const getDiamondConfig = () => {
    const rawBase = String(process.env.DIAMOND_API_BASE_URL || 'https://api.diamond-apikey.site').trim();
    let baseUrl = '';
    let baseUrlHost = '';
    try {
      const parsed = new URL(rawBase);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        baseUrl = parsed.origin + parsed.pathname.replace(/\/+$/, '');
        baseUrlHost = parsed.host;
      }
    } catch {
      baseUrl = '';
      baseUrlHost = '';
    }
    const diamondDbApiKey = db.gameApis
      ?.find(
        (g) =>
          (g.sport === 'cricket' || g.sport === 'football' || g.sport === 'tennis') &&
          Boolean(g.apiKey?.trim()) &&
          (g.apiKey.trim().startsWith('vx_') ||
            /diamond/i.test(String(g.endpointUrl || '')))
      )
      ?.apiKey?.trim();
    const envApiKey = String(process.env.DIAMOND_API_KEY || '').trim();
    const apiKey = envApiKey || diamondDbApiKey || 'vx_live_cd07240389e4b692';
    const keySource: 'env' | 'db' | 'builtin' = envApiKey
      ? 'env'
      : diamondDbApiKey
        ? 'db'
        : 'builtin';
    const callbackSecret = String(process.env.DIAMOND_CALLBACK_SECRET || '').trim();
    return {
      configured: Boolean(baseUrl && apiKey),
      hasBaseUrl: Boolean(baseUrl),
      baseUrl,
      baseUrlHost,
      hasApiKey: Boolean(apiKey),
      keySource,
      apiKey,
      hasCallbackSecret: Boolean(callbackSecret),
      callbackSecret,
    };
  };

  const isValidDiamondId = (val: unknown, maxLen = 64): string | null => {
    const s = String(val ?? '').trim();
    if (!s || s.length > maxLen) return null;
    if (!/^[a-zA-Z0-9_-]+$/.test(s)) return null;
    return s;
  };

  const isValidDiamondGmid = (val: unknown, maxLen = 48): string | null => {
    const s = String(val ?? '').trim();
    if (!s || s.length > maxLen) return null;
    if (s.includes('..') || !/^[a-zA-Z0-9._-]+$/.test(s)) return null;
    return s;
  };

  const stripDiamondKeyFromUrl = (rawUrl: unknown, secretKey: string): string | undefined => {
    const s = String(rawUrl ?? '').trim();
    if (!s) return undefined;
    try {
      const parsed = new URL(s);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
      parsed.searchParams.delete('key');
      parsed.searchParams.delete('api_key');
      parsed.searchParams.delete('token');
      const cleaned = parsed.toString();
      if (secretKey && cleaned.includes(secretKey)) return undefined;
      return cleaned;
    } catch {
      return undefined;
    }
  };

  const diamondFetchJson = async (
    relativePath: string,
    query: Record<string, string | undefined>,
    timeoutMs = 12000
  ): Promise<{ ok: boolean; status: number; data: any; error?: string }> => {
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      return {
        ok: false,
        status: 503,
        data: null,
        error: 'DIAMOND_API_KEY is not configured on server (set it in Railway Variables).',
      };
    }
    const url = new URL(`${cfg.baseUrl}${relativePath}`);
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, v);
      }
    }
    url.searchParams.set('key', cfg.apiKey);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-client-license-key': cfg.apiKey,
        },
        signal: controller.signal,
      });
      const text = await resp.text();
      let parsed: any = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = { raw: text.slice(0, 60000) };
      }
      if (!resp.ok) {
        return {
          ok: false,
          status: resp.status,
          data: null,
          error:
            (parsed && (parsed.error || parsed.message)) ||
            `Upstream Diamond API returned HTTP ${resp.status}.`,
        };
      }
      return { ok: true, status: resp.status, data: parsed };
    } catch (err: any) {
      return {
        ok: false,
        status: 502,
        data: null,
        error: err?.name === 'AbortError' ? 'Diamond API request timed out.' : 'Unable to reach Diamond API.',
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const normalizeDiamondCasinoList = (payload: any, secretKey: string) => {
    const rawItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.games)
          ? payload.games
          : Array.isArray(payload?.data?.t1)
            ? payload.data.t1
            : [];
    return rawItems.map((item: any, idx: number) => ({
      gType: String(item?.gType || item?.gtype || item?.game_type || item?.slug || `game_${idx}`),
      gmid: String(item?.gmid || item?.id || item?.game_id || ''),
      name: String(item?.name || item?.gname || item?.title || item?.gType || `Casino Table ${idx + 1}`),
      category: item?.category ? String(item.category) : item?.cname ? String(item.cname) : undefined,
      categoryId: item?.category_id ? String(item.category_id) : undefined,
      provider: item?.provider ? String(item.provider) : undefined,
      minBet: Number.isFinite(Number(item?.min_bet ?? item?.minBet ?? item?.min))
        ? Number(item?.min_bet ?? item?.minBet ?? item?.min)
        : undefined,
      maxBet: Number.isFinite(Number(item?.max_bet ?? item?.maxBet ?? item?.max))
        ? Number(item?.max_bet ?? item?.maxBet ?? item?.max)
        : undefined,
      thumbnail: stripDiamondKeyFromUrl(item?.thumbnail || item?.img || item?.image || item?.imgpath, secretKey),
      hasMediaPlayer: Boolean(item?.mediaplayer_url || item?.mediaPlayerUrl),
    }));
  };

  const fetchDiamondCasinoMasterList = async (force = false) => {
    const cfg = getDiamondConfig();
    const now = Date.now();
    if (!force && diamondListCache.data.length > 0 && now - diamondListCache.fetchedAt < 5 * 60 * 1000) {
      return { ok: true, games: diamondListCache.data, error: null };
    }
    if (!cfg.configured) {
      diamondListCache.data = [];
      diamondListCache.fetchedAt = now;
      return { ok: true, games: [], error: null };
    }
    const result = await diamondFetchJson('/api/front/casino/alllist', {});
    const remoteGames = result.ok ? normalizeDiamondCasinoList(result.data, cfg.apiKey) : [];
    diamondListCache.data = remoteGames;
    diamondListCache.fetchedAt = now;
    diamondListCache.error = null;
    diamondLastSyncedAt = new Date().toISOString();
    return { ok: true, games: remoteGames, error: null };
  };

  const diamondTreeCache: { data: unknown; fetchedAt: number } = { data: null, fetchedAt: 0 };
  const diamondLatestCache: { data: unknown; fetchedAt: number } = { data: null, fetchedAt: 0 };
  const diamondHighlightsCache = new Map<string, { data: unknown; fetchedAt: number }>();
  const diamondGameDataCache = new Map<string, { data: unknown; fetchedAt: number }>();
  const setDiamondGameDataCache = (key: string, data: unknown) => {
    const nowMs = Date.now();
    if (diamondGameDataCache.size >= 400) {
      for (const [k, v] of diamondGameDataCache.entries()) {
        if (nowMs - v.fetchedAt > 30_000) diamondGameDataCache.delete(k);
      }
      while (diamondGameDataCache.size >= 400) {
        const oldestKey = diamondGameDataCache.keys().next().value;
        if (!oldestKey) break;
        diamondGameDataCache.delete(oldestKey);
      }
    }
    diamondGameDataCache.set(key, { data, fetchedAt: nowMs });
  };
  const diamondGameDataInFlight = new Map<
    string,
    Promise<{ ok: boolean; status: number; data: any; error?: string }>
  >();
  const diamondResultCache = new Map<string, { data: unknown; fetchedAt: number }>();

  const DIAMOND_ETID_TO_SPORT: Record<string, SportKey> = {
    '4': 'cricket',
    '1': 'football',
    '2': 'tennis',
    '7': 'horserace',
    '4339': 'greyhound',
    '7522': 'basketball',
    '7511': 'baseball',
  };

  const isDiamondMatchLike = (obj: any): boolean => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    return Boolean(
      obj.gmid !== undefined ||
        obj.eventId !== undefined ||
        obj.event_id !== undefined ||
        obj.matchId !== undefined ||
        obj.match_id !== undefined ||
        obj.ename !== undefined ||
        obj.eventName !== undefined ||
        obj.event_name !== undefined ||
        obj.matchName !== undefined ||
        obj.match_name !== undefined
    );
  };

  const parseDiamondBool = (val: unknown): boolean => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val === 1;
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      return lower === 'true' || lower === '1' || lower === 'yes' || lower === 'live' || lower === 'inplay';
    }
    return false;
  };

  const extractUpstreamDiamondError = (payload: any, secretKey: string): string | null => {
    if (!payload || typeof payload !== 'object') return null;
    const explicitFail =
      payload.status === false ||
      payload.success === false ||
      payload.ok === false ||
      String(payload.status || '').toLowerCase() === 'error' ||
      String(payload.status || '').toLowerCase() === 'fail';
    const msg = payload.error || payload.message || payload.msg || payload.reason;
    if ((explicitFail || (msg && !payload.data)) && typeof msg === 'string' && msg.trim()) {
      const cleaned = secretKey ? msg.split(secretKey).join('***') : msg;
      return cleaned.trim().slice(0, 220);
    }
    return null;
  };

  const summarizeDiamondShape = (payload: any, secretKey: string): string => {
    if (payload === null || payload === undefined) return 'empty';
    if (Array.isArray(payload)) return `array(${payload.length})`;
    if (typeof payload === 'string') {
      const clean = secretKey ? payload.split(secretKey).join('***') : payload;
      return `string(${clean.slice(0, 80)})`;
    }
    if (typeof payload === 'object') {
      const keys = Object.keys(payload).slice(0, 10);
      const nested =
        payload.data && typeof payload.data === 'object'
          ? Array.isArray(payload.data)
            ? ` data:array(${payload.data.length})`
            : ` data:{${Object.keys(payload.data).slice(0, 8).join(',')}}`
          : typeof payload.data === 'string'
            ? ` data:str(${payload.data.length})`
            : '';
      return `{${keys.join(',')}}${nested}`;
    }
    return typeof payload;
  };

  const extractDiamondEvents = (payload: any, filterEtid?: string): any[] => {
    const out: any[] = [];
    const visited = new Set<any>();

    const walk = (node: any, inheritedLeague?: string, inheritedEtid?: string, depth = 0) => {
      if (!node || depth > 7) return;
      if (typeof node === 'string') {
        const trimmed = node.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            walk(JSON.parse(trimmed), inheritedLeague, inheritedEtid, depth + 1);
          } catch {
            // ignore non-JSON string
          }
        }
        return;
      }
      if (typeof node !== 'object') return;
      if (visited.has(node)) return;
      visited.add(node);

      if (Array.isArray(node)) {
        for (const item of node) {
          walk(item, inheritedLeague, inheritedEtid, depth + 1);
        }
        return;
      }

      const nodeEtid =
        node.etid !== undefined
          ? String(node.etid)
          : node.etId !== undefined
            ? String(node.etId)
            : node.sid !== undefined
              ? String(node.sid)
              : node.sportId !== undefined
                ? String(node.sportId)
                : inheritedEtid;

      const nodeLeague = String(
        node.cname || node.competition_name || node.series_name || node.series || node.league || inheritedLeague || ''
      ).trim() || undefined;

      const hasNestedCollection =
        Array.isArray(node.t1) ||
        Array.isArray(node.t2) ||
        Array.isArray(node.events) ||
        Array.isArray(node.matches) ||
        Array.isArray(node.children) ||
        Array.isArray(node.child) ||
        Array.isArray(node.games) ||
        Array.isArray(node.highlights) ||
        Array.isArray(node.highlight) ||
        Array.isArray(node.list) ||
        Array.isArray(node.rows) ||
        Array.isArray(node.items) ||
        Array.isArray(node.fixtures) ||
        Array.isArray(node.records) ||
        Array.isArray(node.result) ||
        Array.isArray(node.data);

      if (isDiamondMatchLike(node) && !hasNestedCollection) {
        if (filterEtid && nodeEtid && nodeEtid !== filterEtid) return;
        out.push({
          ...node,
          ...(nodeLeague && !node.cname ? { cname: nodeLeague } : {}),
          ...(nodeEtid && node.etid === undefined ? { etid: nodeEtid } : {}),
        });
        return;
      }

      const priorityKeys = [
        't1',
        't2',
        'highlights',
        'highlight',
        'events',
        'event',
        'matches',
        'games',
        'live',
        'upcoming',
        'fixtures',
        'rows',
        'items',
        'records',
        'children',
        'child',
        'list',
        'result',
        'data',
      ];
      let walkedNonEmpty = false;
      for (const k of priorityKeys) {
        const val = node[k];
        if (val === undefined || val === null) continue;
        if (Array.isArray(val) && val.length === 0) continue;
        if (typeof val === 'object' || (typeof val === 'string' && val.trim().length > 2)) {
          walkedNonEmpty = true;
          walk(val, nodeLeague, nodeEtid, depth + 1);
        }
      }

      if (!walkedNonEmpty) {
        for (const [k, v] of Object.entries(node)) {
          if (!v || (typeof v !== 'object' && typeof v !== 'string')) continue;
          const nextEtid = /^\d+$/.test(k) ? k : nodeEtid;
          walk(v, nodeLeague || (/^\d+$/.test(k) ? undefined : k), nextEtid, depth + 1);
        }
      }
    };

    walk(payload);
    return out;
  };

  const formatDiamondSize = (raw: unknown): string => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      const s = String(raw ?? '').trim();
      return s && s !== '0' ? s : '';
    }
    if (n >= 1000000) return `${Math.round(n / 1000)}K`;
    if (n >= 1000) {
      const k = n / 1000;
      return k >= 100 ? `${Math.round(k)}K` : `${Math.round(k * 10) / 10}K`;
    }
    return `${Math.round(n)}`;
  };

  const parseDiamondStartTimeMs = (raw: unknown): number | null => {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw < 1e12 ? raw * 1000 : raw;
    }
    const s = String(raw ?? '').trim();
    if (!s || /^live$/i.test(s)) return null;
    if (/^\d{10,13}$/.test(s)) {
      const n = Number(s);
      return n < 1e12 ? n * 1000 : n;
    }
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const toHour24 = (h: number, ampm?: string) => {
      if (!ampm) return h;
      const up = ampm.toUpperCase();
      if (up === 'PM' && h < 12) return h + 12;
      if (up === 'AM' && h === 12) return 0;
      return h;
    };
    // Explicit timezone suffix (Z or ±HH:MM): trust provider's offset
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s)) {
      const ms = Date.parse(s);
      if (Number.isFinite(ms)) return ms;
    }
    // DD/MM/YYYY HH:mm(:ss)? (AM|PM)? or MM/DD/YYYY when second part > 12 (naive = IST)
    const dmy = s.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
    );
    if (dmy) {
      let p1 = Number(dmy[1]);
      let p2 = Number(dmy[2]);
      const year = Number(dmy[3]);
      let day = p1;
      let month = p2;
      if (p1 <= 12 && p2 > 12) {
        month = p1;
        day = p2;
      }
      const hour = toHour24(Number(dmy[4] ?? 0), dmy[7]);
      const minute = Number(dmy[5] ?? 0);
      const second = Number(dmy[6] ?? 0);
      return Date.UTC(year, month - 1, day, hour, minute, second) - IST_OFFSET_MS;
    }
    // YYYY-MM-DD[ T]HH:mm(:ss)? (AM|PM)? (naive = IST)
    const ymd = s.match(
      /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
    );
    if (ymd) {
      const year = Number(ymd[1]);
      const month = Number(ymd[2]);
      const day = Number(ymd[3]);
      const hour = toHour24(Number(ymd[4] ?? 0), ymd[7]);
      const minute = Number(ymd[5] ?? 0);
      const second = Number(ymd[6] ?? 0);
      return Date.UTC(year, month - 1, day, hour, minute, second) - IST_OFFSET_MS;
    }
    // Fallback: parse via Date.parse; if no TZ was specified, re-interpret wall clock as IST
    const fallback = Date.parse(s);
    if (!Number.isFinite(fallback)) return null;
    const serverOffsetMs = new Date(fallback).getTimezoneOffset() * 60 * 1000;
    return fallback - serverOffsetMs - IST_OFFSET_MS;
  };

  const formatDiamondStartTime = (raw: unknown): { label: string; iso?: string } => {
    const s = String(raw ?? '').trim();
    if (!s) return { label: 'Live' };
    const ms = parseDiamondStartTimeMs(raw);
    if (ms === null || !Number.isFinite(ms)) return { label: s };
    const d = new Date(ms);
    const now = new Date();
    try {
      const istDayFmt = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kolkata',
      });
      const sameDay = istDayFmt.format(d) === istDayFmt.format(now);
      const timeStr = d
        .toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        })
        .toUpperCase();
      if (sameDay) return { label: `Today ${timeStr}`, iso: d.toISOString() };
      const dateStr = d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Kolkata',
      });
      return { label: `${dateStr} ${timeStr}`, iso: d.toISOString() };
    } catch {
      return { label: s, iso: d.toISOString() };
    }
  };

  const isVirtualDiamondMatch = (item: any, title: string, league: string): boolean => {
    if (parseDiamondBool(item?.isVirtual ?? item?.is_virtual ?? item?.virtual)) return true;
    const blob = `${title} ${league} ${String(item?.gtype || item?.mtype || '')}`.toLowerCase();
    return (
      blob.includes('virtual') ||
      blob.includes('simulated') ||
      blob.includes('srl ') ||
      blob.includes(' v-cricket') ||
      blob.includes('cyber ') ||
      blob.includes('e-cricket') ||
      blob.includes('esoccer') ||
      blob.includes('e-football')
    );
  };

  const extractOddsLadderAndBest = (
    sec: any,
    side: 'back' | 'lay',
    opts?: { isBookmakerBhav?: boolean; skipSecStatusBlock?: boolean }
  ): { price: number; size: string; levels: Array<{ price: number; size: string }> } => {


    const toValidPrice = (rawP: unknown): number => {
      const p = Number(rawP ?? 0);
      if (!Number.isFinite(p) || p <= 0) return 0;
      if (opts?.isBookmakerBhav) {
        // Diamond Bookmaker (gtype: 'match1') quotes paise/bhav above 1.00 (e.g., 76 -> 1.76, 4 -> 1.04)
        return Math.round((1 + p / 100) * 1000) / 1000;
      }
      return p > 1 ? Math.round(p * 100) / 100 : 0;
    };

    // 1. Diamond section.odds array (otype: 'back' | 'lay', oname: 'back1' | 'lay1', odds, size)
    if (Array.isArray(sec?.odds) && sec.odds.length > 0) {
      const sideEntries = sec.odds.filter((o: any) => {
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
      for (const o of sideEntries) {
        const rk = getRank(o);
        const price = toValidPrice(o?.odds ?? o?.price ?? 0);
        const size = price > 1 ? formatDiamondSize(o?.size ?? o?.sz ?? 0) : '';
        if (rk >= 1 && rk <= 3) {
          if (!byRank.has(rk) || (byRank.get(rk)!.price <= 1 && price > 1)) {
            byRank.set(rk, { price, size });
          }
        }
      }
      let levels: Array<{ price: number; size: string }> = [];
      if (byRank.size >= 2 || sideEntries.length >= 2) {
        const r1 = byRank.get(1) || { price: 0, size: '' };
        const r2 = byRank.get(2) || { price: 0, size: '' };
        const r3 = byRank.get(3) || { price: 0, size: '' };
        levels = side === 'back' ? [r3, r2, r1] : [r1, r2, r3];
      } else if (byRank.has(1)) {
        levels = [byRank.get(1)!];
      } else if (sideEntries[0]) {
        const price = toValidPrice(sideEntries[0]?.odds ?? sideEntries[0]?.price ?? 0);
        levels = [{ price, size: price > 1 ? formatDiamondSize(sideEntries[0]?.size ?? sideEntries[0]?.sz ?? 0) : '' }];
      }
      const best =
        byRank.get(1)?.price && byRank.get(1)!.price > 1
          ? byRank.get(1)!
          : levels.find((l) => l.price > 1) || { price: 0, size: '' };
      if (best.price > 1 || sideEntries.length > 0) {
        return { price: best.price, size: best.size, levels };
      }
    }

    // 2. Betfair-style ex.availableToBack / availableToLay
    const exArr = side === 'back' ? sec?.ex?.availableToBack : sec?.ex?.availableToLay;
    if (Array.isArray(exArr) && exArr.length > 0) {
      const first = exArr.find((o: any) => toValidPrice(o?.price ?? o?.odds ?? 0) > 1);
      if (first) {
        const price = toValidPrice(first.price ?? first.odds ?? 0);
        const size = formatDiamondSize(first.size ?? 0);
        return { price, size, levels: [{ price, size }] };
      }
      return { price: 0, size: '', levels: [] };
    }

    // 3. Direct back / lay arrays
    const dirArr = side === 'back' ? sec?.back : sec?.lay;
    if (Array.isArray(dirArr) && dirArr.length > 0) {
      const first = dirArr.find((o: any) => toValidPrice(o?.price ?? o?.odds ?? 0) > 1);
      if (first) {
        const price = toValidPrice(first.price ?? first.odds ?? 0);
        const size = formatDiamondSize(first.size ?? 0);
        return { price, size, levels: [{ price, size }] };
      }
      return { price: 0, size: '', levels: [] };
    }

    // 4. Flat fields (b1/l1, backPrice/layPrice, back1/lay1)
    const rawPrice =
      side === 'back'
        ? sec?.b1 ?? sec?.back1 ?? sec?.backPrice ?? sec?.back_price ?? (typeof sec?.back === 'number' || typeof sec?.back === 'string' ? sec.back : undefined)
        : sec?.l1 ?? sec?.lay1 ?? sec?.layPrice ?? sec?.lay_price ?? (typeof sec?.lay === 'number' || typeof sec?.lay === 'string' ? sec.lay : undefined);
    const rawSize =
      side === 'back'
        ? sec?.bs1 ?? sec?.backSize1 ?? sec?.backSize ?? sec?.back_size ?? ''
        : sec?.ls1 ?? sec?.laySize1 ?? sec?.laySize ?? sec?.lay_size ?? '';

    const price = toValidPrice(rawPrice);
    if (price > 1) {
      const size = formatDiamondSize(rawSize);
      return { price, size, levels: [{ price, size }] };
    }
    return { price: 0, size: '', levels: [] };
  };

  const extractBestPriceAndSize = (
    sec: any,
    side: 'back' | 'lay',
    isBookmakerBhav = false
  ): { price: number; size: string } => {
    const res = extractOddsLadderAndBest(sec, side, { isBookmakerBhav });
    return { price: res.price, size: res.size };
  };

  const splitDiamondMatchTitleTeams = (title: string): [string, string] | null => {
    const clean = String(title || '').trim();
    if (!clean) return null;
    const vsParts = clean.split(/\s+v(?:s\.?)?\s+/i).map((p) => p.trim()).filter(Boolean);
    if (vsParts.length >= 2) return [vsParts[0], vsParts[1]];
    const dashParts = clean.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
    if (dashParts.length >= 2) return [dashParts[0], dashParts[1]];
    return null;
  };

  const pickDiamondSectionName = (
    sec: any,
    idx: number,
    totalCount: number,
    title?: string
  ): string => {
    const raw =
      sec?.nat ??
      sec?.name ??
      sec?.rname ??
      sec?.rName ??
      sec?.RunnerName ??
      sec?.runnerName ??
      sec?.runner ??
      sec?.selectionName ??
      sec?.teamName ??
      sec?.team ??
      sec?.title ??
      sec?.label;
    const str = raw !== undefined && raw !== null ? String(raw).trim() : '';
    if (str && !/^runner\s*\d+$/i.test(str)) return str;
    if (title) {
      const teams = splitDiamondMatchTitleTeams(title);
      if (teams) {
        if (totalCount === 3) {
          if (idx === 0) return teams[0];
          if (idx === 1) return 'The Draw';
          if (idx === 2) return teams[1];
        } else {
          if (idx === 0) return teams[0];
          if (idx === 1) return teams[1];
        }
      }
    }
    return str || `Runner ${idx + 1}`;
  };

  const normalizeDiamondOddsRunners = (item: any, title: string): OddsRunner[] => {
    const rawSections = Array.isArray(item?.section)
      ? item.section
      : Array.isArray(item?.runners)
        ? item.runners
        : Array.isArray(item?.oddDatas)
          ? item.oddDatas
          : Array.isArray(item?.mdata)
            ? item.mdata
            : [];
    if (rawSections.length > 0) {
      const sliced = rawSections.slice(0, 3);
      return sliced.map((sec: any, idx: number) => {
        const back = extractBestPriceAndSize(sec, 'back');
        const lay = extractBestPriceAndSize(sec, 'lay');
        const selId = String(sec?.sid ?? sec?.selectionId ?? sec?.SelectionId ?? sec?.id ?? '').trim();
        return {
          name: pickDiamondSectionName(sec, idx, sliced.length, title),
          ...(selId ? { selectionId: selId } : {}),
          backPrice: back.price,
          backSize: back.size,
          layPrice: lay.price,
          laySize: lay.size,
        };
      });
    }

    // Flat top-level highlight odds (b1/l1, b2/l2, b3/l3)
    const hasFlatOdds =
      item?.b1 !== undefined ||
      item?.l1 !== undefined ||
      item?.b2 !== undefined ||
      item?.l2 !== undefined ||
      item?.back1 !== undefined;
    const split = title.split(/\s+v(?:s\.?)?\s+/i);
    const teamA = (split[0] || item?.team1 || 'Team A').trim();
    const teamB = (split[1] || item?.team2 || 'Team B').trim();

    if (hasFlatOdds) {
      const toNum = (v: unknown) => {
        const n = Number(v);
        return Number.isFinite(n) && n > 1 ? Math.round(n * 100) / 100 : 0;
      };
      const out: OddsRunner[] = [
        {
          name: teamA,
          backPrice: toNum(item?.b1 ?? item?.back1),
          backSize: formatDiamondSize(item?.bs1 ?? item?.backSize1),
          layPrice: toNum(item?.l1 ?? item?.lay1),
          laySize: formatDiamondSize(item?.ls1 ?? item?.laySize1),
        },
        {
          name: 'The Draw',
          backPrice: toNum(item?.b2 ?? item?.back2),
          backSize: formatDiamondSize(item?.bs2 ?? item?.backSize2),
          layPrice: toNum(item?.l2 ?? item?.lay2),
          laySize: formatDiamondSize(item?.ls2 ?? item?.laySize2),
        },
        {
          name: teamB,
          backPrice: toNum(item?.b3 ?? item?.back3),
          backSize: formatDiamondSize(item?.bs3 ?? item?.backSize3),
          layPrice: toNum(item?.l3 ?? item?.lay3),
          laySize: formatDiamondSize(item?.ls3 ?? item?.laySize3),
        },
      ];
      return out;
    }

    // No odds in highlight response yet — emit locked (0) slots until gamedataPrivate fills real prices
    return [
      { name: teamA, backPrice: 0, backSize: '', layPrice: 0, laySize: '' },
      { name: 'The Draw', backPrice: 0, backSize: '', layPrice: 0, laySize: '' },
      { name: teamB, backPrice: 0, backSize: '', layPrice: 0, laySize: '' },
    ];
  };

  const parseDiamondGameDataMarkets = (
    payload: any,
    opts?: { etId?: string; matchTitle?: string }
  ): {
    runners?: OddsRunner[];
    bmRunners?: OddsRunner[];
    miniBmRunners?: OddsRunner[];
    miniBmTitle?: string;
    tossRunners?: OddsRunner[];
    extraMarkets?: ExtraExchangeMarket[];
    fancyLines?: FancyLine[];
    hasMarketData?: boolean;
    hasMO?: boolean;
    hasBM?: boolean;
    hasFancy?: boolean;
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
    marketBallRunning?: boolean;
    marketStatusLabel?: string;
    marketRemark?: string;
  } => {
    const isCricketSport = !opts?.etId || opts.etId === '4';
    const unwrapObj = (v: any): any => (v && typeof v === 'object' ? v : null);
    const root = unwrapObj(payload?.data?.data) || unwrapObj(payload?.data) || unwrapObj(payload) || {};
    const top = unwrapObj(payload?.data) || unwrapObj(payload) || {};

    const extractDiamondMarketLimits = (mk: any, fallbackSec?: any): { min?: number; max?: number } => {
      if (!mk && !fallbackSec) return {};
      const posInt = (v: unknown): number | undefined => {
        if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v) : undefined;
        const cleaned = String(v ?? '').replace(/,/g, '').trim();
        if (!cleaned || cleaned === '-') return undefined;
        const n = Number(cleaned);
        return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
      };
      const firstSec =
        fallbackSec ||
        (Array.isArray(mk?.section) && mk.section[0]
          ? mk.section[0]
          : Array.isArray(mk?.runners) && mk.runners[0]
            ? mk.runners[0]
            : undefined);
      const rawMin =
        posInt(mk?.min) ??
        posInt(mk?.minbet) ??
        posInt(mk?.minBet) ??
        posInt(mk?.smin) ??
        posInt(firstSec?.min) ??
        posInt(firstSec?.minbet) ??
        posInt(firstSec?.minBet) ??
        posInt(firstSec?.smin);
      const maxbVal = posInt(mk?.maxb) ?? posInt(firstSec?.maxb);
      const maxVal =
        posInt(mk?.max) ??
        posInt(mk?.maxbet) ??
        posInt(mk?.maxBet) ??
        posInt(mk?.smax) ??
        posInt(firstSec?.max) ??
        posInt(firstSec?.maxbet) ??
        posInt(firstSec?.maxBet) ??
        posInt(firstSec?.smax);
      const umaxVal = posInt(mk?.umaxbof) ?? posInt(firstSec?.umaxbof);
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

    const toArray = (v: unknown): any[] => (Array.isArray(v) ? v : []);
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
        mn.includes('TOSS') ||
        mn.includes('BOUNDARY') ||
        mn.includes('INNINGS') ||
        mn.includes('PARTNERSHIP') ||
        mn.includes('PLAYER') ||
        mn.includes('SIX') ||
        mn.includes('FOUR') ||
        mn.includes('FALL') ||
        mn.includes('EXTRA')
      );
    };

    const isActiveStatus = (raw: unknown): boolean => {
      const st = String(raw ?? '').trim().toUpperCase();
      return (
        st === '' ||
        st === 'ACTIVE' ||
        st === 'OPEN' ||
        st === 'LIVE' ||
        st === 'PLAY' ||
        st === '1' ||
        st === 'TRUE' ||
        st === 'MATCH_OPEN' ||
        st === 'RUNNING' ||
        st === 'BALL RUNNING'
      );
    };

    const isSuspendedStatus = (raw: unknown): { locked: boolean; label?: string; hardLock?: boolean } => {
      const st = String(raw ?? '').trim().toUpperCase();
      if (!st || isActiveStatus(st)) {
        return { locked: false };
      }
      if (st.includes('BALL')) return { locked: true, hardLock: true, label: isCricketSport ? 'BALL RUNNING' : 'SUSPENDED' };
      if (st.includes('STARTING')) return { locked: true, label: 'STARTING SOON' };
      if (st.includes('SUSP')) return { locked: true, label: 'SUSPENDED' };
      if (
        st === '0' ||
        st === 'FALSE' ||
        st.includes('CLOSED') ||
        st.includes('SETTLED') ||
        st.includes('VOID') ||
        st.includes('INACTIVE') ||
        st.includes('LOCK') ||
        st.includes('PAUSE') ||
        st.includes('STOP')
      ) {
        const hard = st.includes('CLOSED') || st.includes('SETTLED') || st.includes('VOID');
        return { locked: true, ...(hard ? { hardLock: true } : {}), label: st === '0' || st === 'FALSE' ? 'SUSPENDED' : st };
      }
      return { locked: false };
    };

    const toNum = (v: unknown): number => {
      if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
      const cleaned = String(v ?? '').replace(/,/g, '').trim();
      if (!cleaned || cleaned === '-') return 0;
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : 0;
    };

    const parseFancyItem = (
      s: any,
      fallbackCategory: string,
      idx: number,
      parentStatus?: unknown,
      parentMarketId?: string
    ): FancyLine | null => {
      if (!s || typeof s !== 'object') return null;
      const title = String(
        s?.nat ||
          s?.nation ||
          s?.name ||
          s?.RunnerName ||
          s?.runnerName ||
          s?.rname ||
          s?.fancyName ||
          s?.fancy_name ||
          s?.label ||
          s?.question ||
          s?.Question ||
          s?.title ||
          s?.marketName ||
          s?.mname ||
          ''
      ).trim();
      if (!title) return null;

      const selfStatus = isSuspendedStatus(s?.gstatus ?? s?.GameStatus ?? s?.status ?? s?.marketStatus);
      const mStatus = parentStatus !== undefined ? isSuspendedStatus(parentStatus) : { locked: false as const };
      const statusInfo = selfStatus.locked ? selfStatus : mStatus;
      const oddsList = Array.isArray(s?.odds) ? s.odds : Array.isArray(s?.oddDatas) ? s.oddDatas : [];

      const pickOdd = (side: 'back' | 'lay'): { run: number; rate: number } => {
        const altWord = side === 'back' ? 'yes' : 'no';
        if (oddsList.length > 0) {
          const matching = oddsList.filter((o: any) => {
            const t = String(o?.otype || o?.oname || o?.type || o?.side || '').toLowerCase();
            return t.includes(side) || t.includes(altWord);
          });
          const best =
            matching.find((o: any) => {
              const on = String(o?.oname || '').toLowerCase();
              return (
                (on.endsWith('1') || Number(o?.tno) === 0 || Number(o?.tno) === 1) &&
                toNum(o?.odds ?? o?.price ?? o?.run) > 0
              );
            }) ||
            matching.find((o: any) => toNum(o?.odds ?? o?.price ?? o?.run) > 0) ||
            matching[0];
          if (best) {
            const run = toNum(best?.odds ?? best?.price ?? best?.run);
            const rate = toNum(best?.size ?? best?.rate ?? best?.sz ?? 100);
            return {
              run: run > 0 ? run : 0,
              rate: rate > 0 ? rate : 100,
            };
          }
        }
        const exArr = side === 'back' ? s?.ex?.availableToBack : s?.ex?.availableToLay;
        if (Array.isArray(exArr) && exArr.length > 0) {
          const e = exArr[0];
          const run = toNum(e?.price ?? e?.odds ?? e?.run);
          const rate = toNum(e?.size ?? e?.rate ?? 100);
          if (run > 0) {
            return { run, rate: rate > 0 ? rate : 100 };
          }
        }
        const dirArr = side === 'back' ? s?.back : s?.lay;
        if (Array.isArray(dirArr) && dirArr.length > 0) {
          const e = dirArr[0];
          const run = toNum(e?.price ?? e?.odds ?? e?.run);
          const rate = toNum(e?.size ?? e?.rate ?? 100);
          if (run > 0) {
            return { run, rate: rate > 0 ? rate : 100 };
          }
        }
        const rawRun =
          side === 'back'
            ? s?.yesRun ??
              s?.YesRun ??
              s?.BackPrice1 ??
              s?.backPrice1 ??
              s?.b1 ??
              s?.B1 ??
              s?.back1 ??
              s?.yes ??
              s?.Yes ??
              s?.b
            : s?.noRun ??
              s?.NoRun ??
              s?.LayPrice1 ??
              s?.layPrice1 ??
              s?.l1 ??
              s?.L1 ??
              s?.lay1 ??
              s?.no ??
              s?.No ??
              s?.l;
        const rawRate =
          side === 'back'
            ? s?.yesPrice ??
              s?.YesPrice ??
              s?.yesRate ??
              s?.BackSize1 ??
              s?.backSize1 ??
              s?.bs1 ??
              s?.BS1 ??
              s?.backSize ??
              s?.bs ??
              100
            : s?.noPrice ??
              s?.NoPrice ??
              s?.noRate ??
              s?.LaySize1 ??
              s?.laySize1 ??
              s?.ls1 ??
              s?.LS1 ??
              s?.laySize ??
              s?.ls ??
              100;
        const run = toNum(rawRun);
        const rate = toNum(rawRate);
        return {
          run: run > 0 ? run : 0,
          rate: rate > 0 ? rate : 100,
        };
      };

      const lay = pickOdd('lay');
      const back = pickOdd('back');
      const cat = String(s?.gtype || s?.mname || s?.cat || s?.category || fallbackCategory || 'FANCY')
        .replace(/_/g, ' ')
        .trim()
        .toUpperCase();
      const isDecimalFancyCat =
        cat === 'FANCY1' ||
        cat === 'FANCY2' ||
        cat === 'ODD EVEN' ||
        cat === 'ODDEVEN' ||
        cat === 'ODD/EVEN';
      const looksDecimalFancy =
        isDecimalFancyCat &&
        ((back.run > 1 && back.run < 25) || (lay.run > 1 && lay.run < 25) || back.rate >= 500 || lay.rate >= 500);
      const locked = statusInfo.locked || (lay.run <= 0 && back.run <= 0) || Number(s?.gscode) === 0;
      const itemLimits = extractDiamondMarketLimits(s);
      const resolvedRowId = String(
        s?.sid ||
          s?.mid ||
          s?.fid ||
          s?.fancyId ||
          s?.fancy_id ||
          s?.marketId ||
          s?.SelectionId ||
          s?.selectionId ||
          `dm-f-${idx}`
      );
      const resolvedRowMarketId = String(
        s?.mid || s?.marketId || s?.market_id || s?.stdtro_id || parentMarketId || ''
      ).trim();
      return {
        id: resolvedRowId,
        ...(resolvedRowMarketId && resolvedRowMarketId !== resolvedRowId ? { marketId: resolvedRowMarketId } : {}),
        title,
        noRun: lay.run,
        noPrice: lay.rate,
        yesRun: back.run,
        yesPrice: back.rate,
        ...(looksDecimalFancy ? { oddsMode: 'DECIMAL' as const } : { oddsMode: 'SESSION' as const }),
        ...(itemLimits.min ? { min: itemLimits.min } : {}),
        ...(itemLimits.max ? { max: itemLimits.max } : {}),
        locked,
        ...(cat && cat !== 'FANCY' ? { category: cat } : {}),
        ...(statusInfo.label ? { statusLabel: statusInfo.label } : {}),
      };
    };

    // Collect market containers from all known Diamond / VazirExch response shapes
    const rawMarkets: any[] = [
      ...(Array.isArray(payload) ? payload : []),
      ...toArray(root?.t1),
      ...toArray(root?.markets),
      ...toArray(root?.market),
      ...toArray(root?.data),
      ...(top !== root ? toArray(top?.t1) : []),
      ...(Array.isArray(payload?.data?.data) ? payload.data.data : []),
      ...(Array.isArray(payload?.data) ? payload.data : []),
      ...(Array.isArray(payload?.t1) ? payload.t1 : []),
      ...(Array.isArray(payload?.markets) ? payload.markets : []),
      ...(Array.isArray(payload?.result) ? payload.result : []),
      ...(Array.isArray(payload?.response) ? payload.response : []),
    ];

    const getSections = (m: any): any[] =>
      Array.isArray(m?.section)
        ? m.section
        : Array.isArray(m?.runners)
          ? m.runners
          : Array.isArray(m?.oddDatas)
            ? m.oddDatas
            : [];

    const looksLikeFancySectionTitle = (raw: string): boolean =>
      /\b(\d+\s*over\s*run|only\s*\d+\s*over|fall\s+of|runs\s+in\s+\d+|total\s+(runs|sixes|fours|wickets|boundaries|wides|extras)|session|khado|meter|odd\s*even)\b/i.test(
        raw
      );

    const looksLikeFancyMarketContainer = (m: any): boolean => {
      if (!m || typeof m !== 'object') return false;
      const mn = String(m?.mname || m?.gtype || m?.name || '').toUpperCase().trim();
      const secs = getSections(m);
      if ((mn === 'MATCH_ODDS' || mn === 'MATCH ODDS' || mn === 'ODDS' || mn === 'MATCH RESULT') && secs.length > 0) {
        return false;
      }
      if (
        mn.includes('BOOKMAKER') ||
        mn === 'BM' ||
        mn === 'BM2' ||
        mn.includes('MINIBM') ||
        mn.includes('MINI BM') ||
        mn.includes('TOSS') ||
        isFancyLabel(mn)
      ) {
        return true;
      }
      if (secs.length === 0) return true;
      if (
        secs.some((s: any) =>
          looksLikeFancySectionTitle(
            String(s?.nat || s?.name || s?.rname || s?.RunnerName || s?.runnerName || '')
          )
        )
      ) {
        return true;
      }
      return false;
    };

    const isPrimaryMoContainer = (m: any): boolean => {
      if (!m || typeof m !== 'object') return false;
      const mn = String(m?.mname || '').toUpperCase().trim();
      const gt = String(m?.gtype || '').toLowerCase().trim();
      if (gt === 'match1' || gt === 'fancy' || gt === 'fancy1' || gt === 'fancy2' || gt === 'meter' || gt === 'khado' || gt === 'oddeven') {
        return false;
      }
      if (mn.includes('TIED') || mn.includes('BOOKMAKER') || mn === 'BM' || mn === 'BM2' || mn.includes('TOSS')) {
        return false;
      }
      return (
        mn === 'MATCH_ODDS' ||
        mn === 'MATCH ODDS' ||
        mn === 'ODDS' ||
        mn === 'MATCH RESULT' ||
        mn === '1X2' ||
        mn === 'MATCH WINNER'
      ) && !looksLikeFancyMarketContainer(m) && getSections(m).length > 0;
    };

    const mo = rawMarkets.find(isPrimaryMoContainer) || null;

    const isExcludedMainBmLabel = (mnUp: string): boolean =>
      mnUp.includes('OVER_UNDER') ||
      mnUp.includes('OVER/UNDER') ||
      mnUp.includes('UNDER/OVER') ||
      mnUp.includes('SUPER OVER') ||
      mnUp.includes('TIED') ||
      mnUp.includes('TOSS') ||
      mnUp.includes('HALF') ||
      mnUp.includes('SET ') ||
      mnUp.includes('HANDICAP');

    const allBookmakerMarkets = [
      ...rawMarkets,
      ...toArray(root?.t2),
      ...toArray(root?.bookmaker),
      ...toArray(root?.bm),
      ...toArray(root?.miniBookmaker),
      ...toArray(root?.minibookmaker),
      ...toArray(root?.mini_bookmaker),
      ...toArray(payload?.t2),
    ].filter((m) => {
      if (!m || typeof m !== 'object') return false;
      const mn = String(m?.mname || m?.gtype || m?.name || '').toUpperCase().trim();
      if (isExcludedMainBmLabel(mn)) return false;
      return (
        mn.includes('BOOKMAKER') ||
        mn.includes('MINI BM') ||
        mn.includes('MINIBM') ||
        mn.includes('MINI_BM') ||
        mn === 'BM' ||
        mn === 'BM2'
      );
    });

    const isMiniBmLabel = (m: any): boolean => {
      const mn = String(m?.mname || m?.gtype || m?.name || '').toUpperCase().trim();
      return (
        mn.includes('MINI') ||
        mn.includes('BOOKMAKER 2') ||
        mn.includes('BOOKMAKER2') ||
        mn.includes('BM 2') ||
        mn.includes('BM2')
      );
    };

    const bmMarket =
      allBookmakerMarkets.find((m) => !isMiniBmLabel(m)) ||
      toArray(root?.t2).find((m) => !isExcludedMainBmLabel(String(m?.mname || m?.name || '').toUpperCase())) ||
      toArray(root?.bookmaker)[0] ||
      toArray(root?.bm)[0] ||
      toArray(payload?.t2).find((m) => !isExcludedMainBmLabel(String(m?.mname || m?.name || '').toUpperCase())) ||
      null;

    const miniBmMarket =
      allBookmakerMarkets.find((m) => m !== bmMarket && isMiniBmLabel(m)) ||
      toArray(root?.miniBookmaker)[0] ||
      toArray(root?.minibookmaker)[0] ||
      toArray(root?.mini_bookmaker)[0] ||
      null;

    const parseRunnerList = (
      m: any,
      maxCount: number,
      useMatchTitleFallback = false,
      forceBhav?: boolean
    ): OddsRunner[] | undefined => {
      const secs = getSections(m);
      if (secs.length === 0) return undefined;
      const sliced = secs.slice(0, maxCount);
      const gt = String(m?.gtype || '').toLowerCase().trim();
      const mnUp = String(m?.mname || m?.name || '').toUpperCase().trim();
      const isBookmakerBhav =
        forceBhav !== undefined
          ? forceBhav
          : gt === 'match1' ||
            mnUp === 'BOOKMAKER' ||
            mnUp === 'BM' ||
            mnUp === 'BM2' ||
            mnUp.includes('MINI BM') ||
            mnUp.includes('MINIBM');
      const marketStatus = isSuspendedStatus(
        m?.gstatus ?? m?.status ?? m?.marketStatus ?? m?.GameStatus
      );
      // Diamond Bookmaker (gtype: 'match1') frequently sets m.status = 'SUSPENDED' even when m.gscode = 1
      // and active favorite runner(s) have sec.gstatus = 'ACTIVE'. Respect per-section status whenever any runner is active!
      const hasAnyActiveSection = sliced.some((sec: any) => {
        const secRaw = sec?.gstatus ?? sec?.GameStatus ?? sec?.status ?? sec?.bstatus;
        return isActiveStatus(secRaw) || (secRaw === undefined && Number(sec?.gscode) === 1);
      });
      const enforceMarketLock = Boolean(marketStatus.locked && (marketStatus.hardLock || !hasAnyActiveSection));

      return sliced.map((sec: any, idx: number) => {
        const secStatus = isSuspendedStatus(
          sec?.gstatus ?? sec?.GameStatus ?? sec?.status ?? sec?.bstatus
        );
        const rawLocked = enforceMarketLock || secStatus.locked;
        const back = extractOddsLadderAndBest(sec, 'back', { isBookmakerBhav, skipSecStatusBlock: true });
        const lay = extractOddsLadderAndBest(sec, 'lay', { isBookmakerBhav, skipSecStatusBlock: true });
        const hasValidOdds = back.price > 1 || lay.price > 1 || (back.levels && back.levels.length > 0) || (lay.levels && lay.levels.length > 0);
        const locked = !hasValidOdds && rawLocked;
        const label = locked
          ? enforceMarketLock
            ? marketStatus.label || 'SUSPENDED'
            : secStatus.label || 'SUSPENDED'
          : undefined;
        const finalBack = locked ? { price: 0, size: '', levels: [] } : back;
        const finalLay = locked ? { price: 0, size: '', levels: [] } : lay;
        const selId = String(sec?.sid ?? sec?.selectionId ?? sec?.SelectionId ?? sec?.id ?? '').trim();
        return {
          name: pickDiamondSectionName(
            sec,
            idx,
            sliced.length,
            useMatchTitleFallback ? opts?.matchTitle : undefined
          ),
          ...(selId ? { selectionId: selId } : {}),
          backPrice: finalBack.price,
          backSize: finalBack.size,
          layPrice: finalLay.price,
          laySize: finalLay.size,
          ...(finalBack.levels.length > 0 ? { backLevels: finalBack.levels } : {}),
          ...(finalLay.levels.length > 0 ? { layLevels: finalLay.levels } : {}),
          ...(locked ? { suspended: true, statusLabel: label || 'SUSPENDED' } : {}),
        };
      });
    };

    const runners = parseRunnerList(mo, 3, true);
    const bmDirectRows =
      !bmMarket || getSections(bmMarket).length === 0
        ? [
            ...toArray(root?.t2),
            ...toArray(root?.bookmaker),
            ...toArray(root?.bm),
            ...toArray(payload?.t2),
          ].filter((row) => row && typeof row === 'object' && !Array.isArray(row?.section) && (row?.nat || row?.RunnerName || row?.name))
        : [];
    const bmRunners =
      parseRunnerList(bmMarket, 4) ||
      (bmDirectRows.length > 0
        ? bmDirectRows.slice(0, 4).map((sec: any, idx: number) => {
            const statusInfo = isSuspendedStatus(
              sec?.gstatus ?? sec?.GameStatus ?? sec?.status ?? sec?.bstatus
            );
            const back = statusInfo.locked ? { price: 0, size: '' } : extractBestPriceAndSize(sec, 'back', true);
            const lay = statusInfo.locked ? { price: 0, size: '' } : extractBestPriceAndSize(sec, 'lay', true);
            const selId = String(sec?.sid ?? sec?.selectionId ?? sec?.SelectionId ?? sec?.id ?? '').trim();
            return {
              name: String(sec?.nat || sec?.name || sec?.rname || sec?.RunnerName || `Runner ${idx + 1}`).trim(),
              ...(selId ? { selectionId: selId } : {}),
              backPrice: back.price,
              backSize: back.size,
              layPrice: lay.price,
              laySize: lay.size,
              ...(statusInfo.locked
                ? { suspended: true, statusLabel: statusInfo.label || 'SUSPENDED' }
                : {}),
            };
          })
        : undefined);

    const miniBmRunners = miniBmMarket ? parseRunnerList(miniBmMarket, 4) : undefined;
    const miniBmTitle = miniBmMarket
      ? String(miniBmMarket?.mname || miniBmMarket?.name || 'Mini Bookmaker').replace(/_/g, ' ').trim()
      : undefined;

    const tossMarket =
      [
        ...rawMarkets,
        ...toArray(root?.toss),
        ...toArray(payload?.toss),
        ...toArray(root?.t2),
      ].find((m) => {
        if (!m || typeof m !== 'object' || m === mo || m === bmMarket || m === miniBmMarket) return false;
        const mn = String(m?.mname || m?.gtype || m?.name || '').toUpperCase();
        return mn.includes('TOSS') && getSections(m).length > 0;
      }) || null;
    const tossRunners = tossMarket ? parseRunnerList(tossMarket, 4) : undefined;

    const fancyLines: FancyLine[] = [];
    const seenFancy = new Set<string>();
    const pushFancy = (line: FancyLine | null) => {
      if (!line || fancyLines.length >= 400) return;
      const dedupeKey = `${line.id}:${line.title.toLowerCase()}`;
      if (seenFancy.has(dedupeKey)) return;
      seenFancy.add(dedupeKey);
      fancyLines.push(line);
    };

    const extractBucketItems = (v: unknown): any[] => {
      if (!v) return [];
      if (Array.isArray(v)) return v;
      if (typeof v === 'object') {
        const obj = v as Record<string, any>;
        if (Array.isArray(obj.section)) return obj.section;
        if (Array.isArray(obj.runners)) return obj.runners;
        if (Array.isArray(obj.oddDatas)) return obj.oddDatas;
        const vals = Object.values(obj).filter((x) => x && typeof x === 'object');
        if (vals.length > 0) return vals;
      }
      return [];
    };

    // 1. Fancy markets inside t1 / markets[] (capture all non-MO/BM/Toss markets)
    for (const m of rawMarkets) {
      if (m === mo || m === bmMarket || m === miniBmMarket || m === tossMarket) continue;
      const label = String(m?.mname || m?.gtype || m?.name || '').trim();
      const labelUpper = label.toUpperCase();
      if (
        labelUpper.includes('BOOKMAKER') ||
        labelUpper.includes('MATCH_ODDS') ||
        labelUpper === 'MATCH ODDS' ||
        labelUpper === 'ODDS' ||
        labelUpper === 'BM' ||
        labelUpper === 'BM2' ||
        labelUpper.includes('MINIBM') ||
        labelUpper.includes('MINI BM') ||
        labelUpper.includes('TOSS')
      ) {
        continue;
      }
      const secs = getSections(m);
      const mStatus = m?.gstatus ?? m?.status ?? m?.marketStatus ?? m?.GameStatus;
      const mParentMid = String(m?.mid || m?.marketId || m?.market_id || m?.stdtro_id || '').trim() || undefined;
      if (secs.length > 0) {
        for (const s of secs) {
          pushFancy(parseFancyItem(s, label || 'FANCY', fancyLines.length, mStatus, mParentMid));
        }
      } else if (m?.nat || m?.nation || m?.RunnerName || m?.fancyName || m?.name || m?.title) {
        pushFancy(parseFancyItem(m, label || 'FANCY', fancyLines.length, mStatus, mParentMid));
      }
    }

    // 2. Dedicated fancy/session buckets across root, payload.data (top), and payload
    const sources = top !== root ? [root, top, payload] : [root, payload];
    const bucketDefs: Array<{ keys: string[]; category: string }> = [
      { keys: ['t3'], category: 'FANCY' },
      { keys: ['t4', 't5', 't6'], category: 'EXTRA' },
      { keys: ['fancy', 'fancyData', 'fancy_data', 'fancyList', 'fancyMarket', 'fancyMarkets', 'allFancy', 'all_fancy'], category: 'FANCY' },
      { keys: ['fancy1'], category: 'FANCY1' },
      { keys: ['fancy2'], category: 'FANCY2' },
      { keys: ['normal', 'normalMarket'], category: 'NORMAL' },
      { keys: ['session', 'sessions', 'sessionData', 'session_data', 'sessionList'], category: 'SESSION' },
      { keys: ['wp', 'wpMarket', 'wpmarket'], category: 'W/P MARKET' },
      { keys: ['meter'], category: 'METER' },
      { keys: ['khado', 'khadda', 'khada'], category: 'KHADO' },
      { keys: ['oddeven', 'oddEven'], category: 'ODD EVEN' },
      { keys: ['xtra', 'extra', 'xtraMarket'], category: 'XTRA MARKET' },
      { keys: ['overbyover', 'overByOver'], category: 'OVER BY OVER' },
      { keys: ['ballbyball', 'ballByBall'], category: 'BALL BY BALL' },
      { keys: ['player', 'players'], category: 'PLAYER' },
      { keys: ['innings', 'inning'], category: 'INNINGS' },
      { keys: ['special', 'premium'], category: 'PREMIUM' },
      { keys: ['g1', 'g2', 'g3'], category: 'FANCY' },
    ];
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      for (const def of bucketDefs) {
        for (const k of def.keys) {
          const items = extractBucketItems((src as Record<string, unknown>)[k]);
          for (const entry of items) {
            if (!entry || typeof entry !== 'object') continue;
            const entryLabel = String(entry?.mname || entry?.gtype || def.category).trim();
            const entryStatus = entry?.gstatus ?? entry?.status ?? entry?.marketStatus ?? entry?.GameStatus;
            const entryMid = String(entry?.mid || entry?.marketId || entry?.market_id || entry?.stdtro_id || '').trim() || undefined;
            const secs = getSections(entry);
            if (secs.length > 0) {
              for (const s of secs) {
                pushFancy(parseFancyItem(s, entryLabel, fancyLines.length, entryStatus, entryMid));
              }
            } else {
              pushFancy(parseFancyItem(entry, entryLabel, fancyLines.length, entryStatus, entryMid));
            }
          }
        }
      }
    }

    // 3. Also capture t2 entries that are actually fancy (some feeds put Fancy in t2 when Bookmaker is in t1)
    for (const entry of [...extractBucketItems(root?.t2), ...extractBucketItems(payload?.t2)]) {
      if (!entry || typeof entry !== 'object') continue;
      const entryLabel = String(entry?.mname || entry?.gtype || '').trim();
      const entryUpper = entryLabel.toUpperCase();
      if (
        !entryLabel ||
        entryUpper.includes('BOOKMAKER') ||
        entryUpper.includes('TOSS') ||
        entryUpper === 'BM' ||
        entryUpper === 'BM2'
      ) {
        continue;
      }
      if (!isFancyLabel(entryLabel)) continue;
      const secs = getSections(entry);
      const entryStatus = entry?.gstatus ?? entry?.status ?? entry?.marketStatus ?? entry?.GameStatus;
      const entryMid = String(entry?.mid || entry?.marketId || entry?.market_id || entry?.stdtro_id || '').trim() || undefined;
      if (secs.length > 0) {
        for (const s of secs) {
          pushFancy(parseFancyItem(s, entryLabel, fancyLines.length, entryStatus, entryMid));
        }
      } else {
        pushFancy(parseFancyItem(entry, entryLabel, fancyLines.length, entryStatus, entryMid));
      }
    }

    // 4. Bounded recursive safety scan (captures any nested fancy/session arrays regardless of wrapper key name)
    if (fancyLines.length === 0) {
      const excludedMarkets = new Set<any>([mo, bmMarket, miniBmMarket, tossMarket].filter(Boolean));
      const isExcludedLabel = (raw: string) => {
        const u = raw.toUpperCase();
        return (
          u.includes('BOOKMAKER') ||
          u.includes('MATCH_ODDS') ||
          u === 'MATCH ODDS' ||
          u === 'ODDS' ||
          u === 'BM' ||
          u === 'BM2' ||
          u.includes('MINIBM') ||
          u.includes('MINI BM') ||
          u.includes('TOSS')
        );
      };
      const looksLikeFancyRow = (obj: any): boolean => {
        if (!obj || typeof obj !== 'object') return false;
        const hasTitle = Boolean(
          obj.nat || obj.nation || obj.fancyName || obj.fancy_name || obj.RunnerName || obj.runnerName || obj.question || obj.title
        );
        if (!hasTitle) return false;
        const hasOdds =
          Array.isArray(obj.odds) ||
          Array.isArray(obj.oddDatas) ||
          obj.b1 !== undefined ||
          obj.l1 !== undefined ||
          obj.yesRun !== undefined ||
          obj.noRun !== undefined ||
          obj.BackPrice1 !== undefined ||
          obj.LayPrice1 !== undefined ||
          obj.back1 !== undefined ||
          obj.lay1 !== undefined;
        return hasOdds;
      };
      const visited = new Set<any>();
      const walk = (node: any, depth: number, inheritedCat: string) => {
        if (!node || depth > 4 || fancyLines.length >= 400 || typeof node !== 'object') return;
        if (visited.has(node) || excludedMarkets.has(node)) return;
        visited.add(node);
        if (Array.isArray(node)) {
          for (const item of node) {
            walk(item, depth + 1, inheritedCat);
          }
          return;
        }
        const label = String(node?.mname || node?.gtype || node?.marketName || '').trim();
        if (label && isExcludedLabel(label)) return;
        const nextCat = label || inheritedCat;
        const secs = getSections(node);
        if (secs.length > 0 && !excludedMarkets.has(node) && !isExcludedLabel(nextCat)) {
          const nStatus = node?.gstatus ?? node?.status ?? node?.marketStatus;
          for (const s of secs) {
            if (looksLikeFancyRow(s)) {
              pushFancy(parseFancyItem(s, nextCat || 'FANCY', fancyLines.length, nStatus));
            }
          }
          return;
        }
        if (looksLikeFancyRow(node) && !isExcludedLabel(nextCat)) {
          pushFancy(parseFancyItem(node, nextCat || 'FANCY', fancyLines.length));
          return;
        }
        for (const [k, v] of Object.entries(node)) {
          if (k === 'odds' || k === 'oddDatas' || k === 'ex' || k === 'back' || k === 'lay' || k === 'score' || k === 'scoreboard') continue;
          if (v && typeof v === 'object') {
            walk(v, depth + 1, isFancyLabel(k) ? k.toUpperCase() : nextCat);
          }
        }
      };
      walk(payload, 0, 'FANCY');
    }

    const extraMarkets: ExtraExchangeMarket[] = [];
    const extraTitles = new Set<string>();
    const isExchangeExtraContainer = (m: any): boolean => {
      if (!m || typeof m !== 'object' || m === mo || m === bmMarket || m === miniBmMarket || m === tossMarket) {
        return false;
      }
      const gt = String(m?.gtype || '').toLowerCase().trim();
      const mn = String(m?.mname || '').toUpperCase().trim();
      if (mn === 'MATCH_ODDS' || mn === 'MATCH ODDS' || mn === 'ODDS' || mn === 'MATCH RESULT') {
        return false;
      }
      if (gt === 'fancy' || gt === 'fancy1' || gt === 'fancy2' || gt === 'meter' || gt === 'khado' || gt === 'oddeven') {
        return false;
      }
      if (mn === 'NORMAL' || mn === 'OVER BY OVER' || mn === 'W/P MARKET' || mn === 'METER' || mn === 'KHADO' || mn === 'ODD/EVEN' || mn === 'ODD EVEN' || mn === 'BALL BY BALL') {
        return false;
      }
      if (getSections(m).length === 0) return false;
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
    for (let i = 0; i < rawMarkets.length && extraMarkets.length < 24; i++) {
      const em = rawMarkets[i];
      if (!isExchangeExtraContainer(em)) continue;
      const emTitle = String(em?.mname || em?.name || '').trim();
      if (!emTitle) continue;
      const gt = String(em?.gtype || '').toLowerCase().trim();
      const up = emTitle.toUpperCase();
      const isBm = gt === 'match1' || up.startsWith('BM ') || up.startsWith('BM_') || up.includes('BOOKMAKER');
      const emRunners = parseRunnerList(em, 6, false, isBm);
      if (!emRunners || emRunners.length === 0) continue;
      const emLimits = extractDiamondMarketLimits(em);
      const emId = String(em?.mid ?? em?.marketId ?? `ex-${i}-${emTitle}`).trim();
      const hasDepth = emRunners.some(
        (r) => (r.backLevels && r.backLevels.length > 1) || (r.layLevels && r.layLevels.length > 1)
      );
      const snoNum = Number(em?.sno);
      const sortOrder = Number.isFinite(snoNum) && snoNum > 0 ? snoNum : 900 + i;
      extraMarkets.push({
        id: emId,
        title: emTitle.replace(/_/g, ' '),
        marketType: isBm ? 'BM' : 'MO',
        ...(emLimits.min ? { min: emLimits.min } : {}),
        ...(emLimits.max ? { max: emLimits.max } : {}),
        ...(hasDepth ? { hasDepth: true } : {}),
        sortOrder,
        runners: emRunners,
      });
      const emTitleLow = emTitle.toLowerCase();
      const emTitleNorm = emTitleLow.replace(/_/g, ' ');
      extraTitles.add(emTitleLow);
      extraTitles.add(emTitleNorm);
      for (const r of emRunners) {
        extraTitles.add(`${emTitleLow}:${r.name.toLowerCase()}`);
        extraTitles.add(`${emTitleNorm}:${r.name.toLowerCase()}`);
        if (!isCricketSport) extraTitles.add(r.name.toLowerCase());
      }
    }
    extraMarkets.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
    const filteredFancyLines =
      extraTitles.size > 0
        ? fancyLines.filter((fl) => {
            const c = String(fl.category || '').trim().toLowerCase().replace(/_/g, ' ');
            const t = String(fl.title || '').trim().toLowerCase();
            return !extraTitles.has(c) && !extraTitles.has(`${c}:${t}`) && (isCricketSport || !extraTitles.has(t));
          })
        : fancyLines;

    const moStatusRaw = String(mo?.gstatus ?? mo?.status ?? mo?.marketStatus ?? mo?.GameStatus ?? '').trim().toUpperCase();
    const bmStatusRaw = String(bmMarket?.gstatus ?? bmMarket?.status ?? bmMarket?.marketStatus ?? bmMarket?.GameStatus ?? '').trim().toUpperCase();
    const marketRemarkRaw = String(
      mo?.rem ?? mo?.remark ?? mo?.msg ?? mo?.message ?? bmMarket?.rem ?? bmMarket?.remark ?? bmMarket?.msg ?? root?.rem ?? root?.msg ?? ''
    ).trim();
    const anyRunnerBallRunning = Boolean(
      (runners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL')) ||
        (bmRunners || []).some((r) => String(r.statusLabel || '').toUpperCase().includes('BALL'))
    );
    const marketBallRunning = isCricketSport && Boolean(
      anyRunnerBallRunning ||
      moStatusRaw.includes('BALL') ||
      bmStatusRaw.includes('BALL') ||
      /\b(BALL\s*RUN(?:NING)?|BALL\s*START|BALL\s*CHALU|FREE\s*HIT)\b/i.test(marketRemarkRaw)
    );
    const rawFallbackLabel =
      (runners || []).find((r) => r.statusLabel)?.statusLabel ||
      (bmRunners || []).find((r) => r.statusLabel)?.statusLabel ||
      undefined;
    const marketStatusLabel = marketBallRunning
      ? 'BALL RUNNING'
      : !isCricketSport && rawFallbackLabel && rawFallbackLabel.toUpperCase().includes('BALL')
        ? 'SUSPENDED'
        : rawFallbackLabel;

    const moMarketId = String(mo?.mid ?? mo?.marketId ?? mo?.market_id ?? '').trim() || undefined;
    const bmMarketId = String(bmMarket?.mid ?? bmMarket?.marketId ?? bmMarket?.market_id ?? '').trim() || undefined;
    const miniBmMarketId = String(miniBmMarket?.mid ?? miniBmMarket?.marketId ?? miniBmMarket?.market_id ?? '').trim() || undefined;
    const tossMarketId = String(tossMarket?.mid ?? tossMarket?.marketId ?? tossMarket?.market_id ?? '').trim() || undefined;

    const moLimits = extractDiamondMarketLimits(mo);
    const bmLimits = extractDiamondMarketLimits(bmMarket, bmDirectRows[0]);
    const miniBmLimits = extractDiamondMarketLimits(miniBmMarket);
    const tossLimits = extractDiamondMarketLimits(tossMarket);

    const hasMarketData = Boolean(
      rawMarkets.length > 0 ||
        bmMarket ||
        miniBmMarket ||
        tossMarket ||
        filteredFancyLines.length > 0
    );

    return {
      runners,
      bmRunners,
      ...(miniBmRunners && miniBmRunners.length > 0
        ? { miniBmRunners, miniBmTitle: miniBmTitle || 'Mini Bookmaker' }
        : {}),
      ...(tossRunners && tossRunners.length > 0 ? { tossRunners } : {}),
      ...(extraMarkets.length > 0 ? { extraMarkets } : {}),
      fancyLines: filteredFancyLines.length > 0 ? filteredFancyLines : undefined,
      hasMarketData,
      hasMO: Boolean(mo && runners && runners.length > 0),
      hasBM: Boolean(bmRunners && bmRunners.length > 0),
      hasFancy: filteredFancyLines.length > 0,
      ...(moMarketId ? { moMarketId } : {}),
      ...(bmMarketId ? { bmMarketId } : {}),
      ...(miniBmMarketId ? { miniBmMarketId } : {}),
      ...(tossMarketId ? { tossMarketId } : {}),
      ...(moLimits.min ? { moMin: moLimits.min } : {}),
      ...(moLimits.max ? { moMax: moLimits.max } : {}),
      ...(bmLimits.min ? { bmMin: bmLimits.min } : {}),
      ...(bmLimits.max ? { bmMax: bmLimits.max } : {}),
      ...(miniBmLimits.min ? { miniBmMin: miniBmLimits.min } : {}),
      ...(miniBmLimits.max ? { miniBmMax: miniBmLimits.max } : {}),
      ...(tossLimits.min ? { tossMin: tossLimits.min } : {}),
      ...(tossLimits.max ? { tossMax: tossLimits.max } : {}),
      marketBallRunning,
      ...(marketStatusLabel ? { marketStatusLabel } : {}),
      ...(marketRemarkRaw && marketRemarkRaw.length <= 120 ? { marketRemark: marketRemarkRaw } : {}),
    };
  };

  const sortDiamondMatchesPriority = (list: MatchMarket[]): MatchMarket[] => {
    const score = (m: MatchMarket) => {
      const isVert = isVirtualDiamondMatch(null, m.title, m.league);
      if (!isVert && m.isLive) return 0;
      if (!isVert && !m.isLive) return 1;
      if (isVert && m.isLive) return 2;
      return 3;
    };
    return [...list].sort((a, b) => score(a) - score(b));
  };

  const normalizeDiamondHighlightsToMatches = (
    payload: any,
    sport: SportKey,
    lockedMap: Map<string, boolean>,
    filterEtid?: string
  ): MatchMarket[] => {
    const events = extractDiamondEvents(payload, filterEtid);
    const out: MatchMarket[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < Math.min(events.length, 60); i += 1) {
      const item = events[i];
      if (!item || typeof item !== 'object') continue;
      const gmid = isValidDiamondGmid(
        item.gmid ?? item.eventId ?? item.event_id ?? item.matchId ?? item.match_id ?? item.mid ?? item.id,
        48
      );
      if (!gmid) continue;
      const id = `dm-${sport}-${gmid}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const fallbackTeams =
        item.team1 && item.team2 ? `${String(item.team1).trim()} v ${String(item.team2).trim()}` : '';
      const title = String(
        item.ename ||
          item.eventName ||
          item.event_name ||
          item.matchName ||
          item.match_name ||
          item.name ||
          item.title ||
          fallbackTeams ||
          `${sport.toUpperCase()} #${gmid}`
      ).trim();
      const league = String(
        item.cname || item.competition_name || item.series_name || item.series || item.league || item.competition || 'Diamond Live Exchange'
      ).trim();
      const isLive =
        parseDiamondBool(item.iplay ?? item.inplay ?? item.inPlay ?? item.isLive ?? item.is_live) ||
        String(item.status || '').toLowerCase() === 'live';
      const formattedStart = formatDiamondStartTime(
        item.stime || item.startTime || item.start_time || item.openDate || item.open_date
      );
      const isVert = isVirtualDiamondMatch(item, title, league);
      out.push({
        id,
        sport,
        league,
        title,
        startTime: formattedStart.label,
        ...(formattedStart.iso ? { startTimeIso: formattedStart.iso } : {}),
        isLive,
        hasMO: item.m === undefined ? true : parseDiamondBool(item.m) || Boolean(item.m),
        hasBM: item.bm === undefined ? sport === 'cricket' && !isVert : parseDiamondBool(item.bm),
        hasFancy:
          sport === 'cricket'
            ? item.f === undefined
              ? !isVert
              : parseDiamondBool(item.f)
            : parseDiamondBool(item.f),
        betLocked: lockedMap.get(id) ?? false,
        source: 'api',
        runners: normalizeDiamondOddsRunners(item, title),
      });
    }
    return sortDiamondMatchesPriority(out);
  };

  const enrichDiamondMatchesWithLiveOdds = async (matches: MatchMarket[]): Promise<MatchMarket[]> => {
    const sportToEtid: Record<string, string> = {
      cricket: '4',
      football: '1',
      tennis: '2',
    };
    const prioritized = sortDiamondMatchesPriority(matches);
    const openBetMatchIdSet = new Set(
      db.bets
        .filter((b) => (b.status === 'MATCHED' || b.status === 'OPEN') && b.matchId && b.marketType !== 'CASINO')
        .map((b) => b.matchId)
    );
    const topTargets = prioritized.slice(0, 24);
    const topTargetIds = new Set(topTargets.map((m) => m.id));
    const openBetExtraTargets = prioritized.filter((m) => openBetMatchIdSet.has(m.id) && !topTargetIds.has(m.id));
    const targets = [...topTargets, ...openBetExtraTargets];
    const batchSize = 6;

    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (m) => {
          const etId = sportToEtid[m.sport];
          const prefix = `dm-${m.sport}-`;
          if (!etId || !m.id.startsWith(prefix)) return;
          const gmid = m.id.slice(prefix.length);
          const hasOpenBetsForMatch = openBetMatchIdSet.has(m.id);
          const cached = diamondGameDataCache.get(`${etId}:${gmid}`);
          let gdPayload: any =
            cached && Date.now() - cached.fetchedAt < 2500 ? cached.data : null;
          if (!gdPayload) {
            const gdRes = await diamondFetchJson('/api/v/gamedataPrivate', { etId, gmid });
            if (gdRes.ok && gdRes.data) {
              gdPayload = gdRes.data;
              setDiamondGameDataCache(`${etId}:${gmid}`, gdRes.data);
            }
          }
          if (!gdPayload) return;
          const parsed = parseDiamondGameDataMarkets(gdPayload, { etId, matchTitle: m.title });
          if (parsed.hasMarketData) {
            if (parsed.hasMO && parsed.runners && parsed.runners.length > 0) {
              m.runners = parsed.runners;
              m.hasMO = true;
            } else if (hasOpenBetsForMatch && m.runners && m.runners.length > 0) {
              // Preserve MO runners & moMarketId when open bets exist so late callbacks can still match winnerId/marketId
              m.runners = m.runners.map((r) => ({ ...r, backPrice: 0, layPrice: 0, suspended: true }));
              m.betLocked = true;
            } else {
              m.hasMO = false;
              m.runners = [];
              m.moMarketId = undefined;
              m.moMin = undefined;
              m.moMax = undefined;
            }
            if (parsed.bmRunners && parsed.bmRunners.length > 0) {
              m.bmRunners = parsed.bmRunners;
              m.hasBM = true;
            } else if (hasOpenBetsForMatch && m.bmRunners && m.bmRunners.length > 0) {
              m.bmRunners = m.bmRunners.map((r) => ({ ...r, backPrice: 0, layPrice: 0, suspended: true }));
            } else {
              m.bmRunners = undefined;
              m.hasBM = false;
            }
            if (parsed.extraMarkets && parsed.extraMarkets.length > 0) {
              m.extraMarkets = parsed.extraMarkets;
            } else if (!hasOpenBetsForMatch) {
              m.extraMarkets = undefined;
            }
          }
          if (parsed.miniBmRunners) {
            m.miniBmRunners = parsed.miniBmRunners;
            m.miniBmTitle = parsed.miniBmTitle || 'Mini Bookmaker';
          }
          if (parsed.tossRunners) {
            m.tossRunners = parsed.tossRunners;
          }
          if (parsed.fancyLines) {
            const openFancyKeysForMatch = new Set(
              db.bets
                .filter(
                  (b) =>
                    b.matchId === m.id &&
                    (b.status === 'MATCHED' || b.status === 'OPEN') &&
                    b.marketType === 'FANCY'
                )
                .map((b) => extractFancySessionInfo(b.runnerName).sessionKey)
            );
            const liveFancyTitles = new Set(parsed.fancyLines.map((fl) => fl.title.toUpperCase().trim()));
            const keptOldFancy = (m.fancyLines || [])
              .filter(
                (oldFl) =>
                  !liveFancyTitles.has(oldFl.title.toUpperCase().trim()) &&
                  openFancyKeysForMatch.has(oldFl.title.toUpperCase().trim())
              )
              .map((oldFl) => ({ ...oldFl, locked: true, statusLabel: oldFl.statusLabel || 'CLOSED' }));
            m.fancyLines = [...parsed.fancyLines, ...keptOldFancy];
            m.hasFancy = true;
          } else if (parsed.hasMarketData) {
            m.hasFancy = Boolean(m.fancyLines && m.fancyLines.length > 0);
          }
          if (parsed.moMarketId) m.moMarketId = parsed.moMarketId;
          if (parsed.bmMarketId) m.bmMarketId = parsed.bmMarketId;
          if (parsed.miniBmMarketId) m.miniBmMarketId = parsed.miniBmMarketId;
          if (parsed.tossMarketId) m.tossMarketId = parsed.tossMarketId;
          if (parsed.moMin) m.moMin = parsed.moMin;
          if (parsed.moMax) m.moMax = parsed.moMax;
          if (parsed.bmMin) m.bmMin = parsed.bmMin;
          if (parsed.bmMax) m.bmMax = parsed.bmMax;
          if (parsed.miniBmMin) m.miniBmMin = parsed.miniBmMin;
          if (parsed.miniBmMax) m.miniBmMax = parsed.miniBmMax;
          if (parsed.tossMin) m.tossMin = parsed.tossMin;
          if (parsed.tossMax) m.tossMax = parsed.tossMax;
        })
      );
    }
    return prioritized;
  };

  let diamondSportsSyncInFlight = false;
  const syncDiamondSportsMatches = async (): Promise<{
    ok: boolean;
    count: number;
    bySport: { cricket: number; football: number; tennis: number };
    error: string | null;
  }> => {
    diamondLastSportsAttemptAt = Date.now();
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      diamondLastSportsError = 'DIAMOND_API_KEY is not configured on server (add it in Railway Variables).';
      return { ok: false, count: 0, bySport: { cricket: 0, football: 0, tennis: 0 }, error: diamondLastSportsError };
    }
    if (diamondSportsSyncInFlight) {
      const dm = db.matches.filter((m) => m.id.startsWith('dm-'));
      return {
        ok: dm.length > 0,
        count: dm.length,
        bySport: {
          cricket: dm.filter((m) => m.sport === 'cricket').length,
          football: dm.filter((m) => m.sport === 'football').length,
          tennis: dm.filter((m) => m.sport === 'tennis').length,
        },
        error: diamondLastSportsError,
      };
    }
    diamondSportsSyncInFlight = true;
    try {
      const lockedMap = new Map(db.matches.map((m) => [m.id, Boolean(m.betLocked)]));
      const openBetMatchIdsPre = new Set(
        db.bets
          .filter((b) => (b.status === 'MATCHED' || b.status === 'OPEN') && b.matchId && b.marketType !== 'CASINO')
          .map((b) => b.matchId)
      );
      const prevOddsMap = new Map(
        db.matches
          .filter(
            (m) =>
              m.id.startsWith('dm-') &&
              (m.runners.some((r) => r.backPrice > 1 || r.layPrice > 1) || openBetMatchIdsPre.has(m.id))
          )
          .map((m) => [
            m.id,
            {
              runners: m.runners,
              bmRunners: m.bmRunners,
              miniBmRunners: m.miniBmRunners,
              miniBmTitle: m.miniBmTitle,
              tossRunners: m.tossRunners,
              extraMarkets: m.extraMarkets,
              fancyLines: m.fancyLines,
              scoreText: m.scoreText,
              moMarketId: m.moMarketId,
              bmMarketId: m.bmMarketId,
              miniBmMarketId: m.miniBmMarketId,
              tossMarketId: m.tossMarketId,
            },
          ])
      );
      const targetEtids = ['4', '1', '2']; // Cricket, Football/Soccer, Tennis
      const collected: MatchMarket[] = [];
      const bySport = { cricket: 0, football: 0, tennis: 0 };
      const errors: string[] = [];
      let anyOk = false;
      let latestFallbackPayload: unknown = null;
      let treeFallbackPayload: unknown = null;

      for (const etid of targetEtids) {
        const sport = DIAMOND_ETID_TO_SPORT[etid];
        if (!sport) continue;
        const res = await diamondFetchJson('/api/v/highlighthomePrivate', { etid });
        let normalized: MatchMarket[] = [];
        if (res.ok) {
          const upstreamErr = extractUpstreamDiamondError(res.data, cfg.apiKey);
          if (upstreamErr) {
            errors.push(`${sport}: ${upstreamErr}`);
          } else {
            anyOk = true;
            diamondHighlightsCache.set(etid, { data: res.data, fetchedAt: Date.now() });
            normalized = normalizeDiamondHighlightsToMatches(res.data, sport, lockedMap);
            if (normalized.length === 0) {
              errors.push(`${sport} HTTP ${res.status} shape=${summarizeDiamondShape(res.data, cfg.apiKey)}`);
            }
          }
        } else {
          errors.push(`${sport} (HTTP ${res.status}): ${res.error || 'Highlights failed'}`);
        }

        if (normalized.length === 0) {
          if (latestFallbackPayload === null) {
            const latestRes = await diamondFetchJson('/api/v/get_latest_events', {});
            if (latestRes.ok) {
              const latestErr = extractUpstreamDiamondError(latestRes.data, cfg.apiKey);
              if (latestErr) {
                errors.push(`latest: ${latestErr}`);
              } else {
                anyOk = true;
                latestFallbackPayload = latestRes.data;
                diamondLatestCache.data = latestRes.data;
                diamondLatestCache.fetchedAt = Date.now();
              }
            } else {
              errors.push(`latest (HTTP ${latestRes.status}): ${latestRes.error || 'Failed'}`);
            }
          }
          if (latestFallbackPayload) {
            normalized = normalizeDiamondHighlightsToMatches(latestFallbackPayload, sport, lockedMap, etid);
          }
        }

        if (normalized.length === 0) {
          if (treeFallbackPayload === null) {
            const treeRes = await diamondFetchJson('/api/v/treedata', {});
            if (treeRes.ok) {
              const treeErr = extractUpstreamDiamondError(treeRes.data, cfg.apiKey);
              if (treeErr) {
                errors.push(`treedata: ${treeErr}`);
              } else {
                anyOk = true;
                treeFallbackPayload = treeRes.data;
                diamondTreeCache.data = treeRes.data;
                diamondTreeCache.fetchedAt = Date.now();
              }
            } else {
              errors.push(`treedata (HTTP ${treeRes.status}): ${treeRes.error || 'Failed'}`);
            }
          }
          if (treeFallbackPayload) {
            normalized = normalizeDiamondHighlightsToMatches(treeFallbackPayload, sport, lockedMap, etid);
          }
        }

        // Preserve last known real odds & market IDs while waiting for gamedataPrivate refresh (critical for open bets)
        for (const m of normalized) {
          const prev = prevOddsMap.get(m.id);
          if (prev) {
            if (!m.runners.some((r) => r.backPrice > 1 || r.layPrice > 1) && prev.runners.length > 0) {
              m.runners = prev.runners;
            }
            if (!m.bmRunners?.length && prev.bmRunners) m.bmRunners = prev.bmRunners;
            if (!m.miniBmRunners?.length && prev.miniBmRunners) m.miniBmRunners = prev.miniBmRunners;
            if (!m.miniBmTitle && prev.miniBmTitle) m.miniBmTitle = prev.miniBmTitle;
            if (!m.tossRunners?.length && prev.tossRunners) m.tossRunners = prev.tossRunners;
            if (!m.extraMarkets?.length && prev.extraMarkets) m.extraMarkets = prev.extraMarkets;
            if (!m.fancyLines?.length && prev.fancyLines) m.fancyLines = prev.fancyLines;
            if (!m.scoreText && prev.scoreText) m.scoreText = prev.scoreText;
            if (!m.moMarketId && prev.moMarketId) m.moMarketId = prev.moMarketId;
            if (!m.bmMarketId && prev.bmMarketId) m.bmMarketId = prev.bmMarketId;
            if (!m.miniBmMarketId && prev.miniBmMarketId) m.miniBmMarketId = prev.miniBmMarketId;
            if (!m.tossMarketId && prev.tossMarketId) m.tossMarketId = prev.tossMarketId;
          }
        }

        collected.push(...normalized);
        if (sport === 'cricket' || sport === 'football' || sport === 'tennis') {
          bySport[sport] = normalized.length;
        }
        const apiCfg = db.gameApis.find((g) => g.sport === sport);
        if (apiCfg) {
          apiCfg.lastSyncAt = new Date().toISOString();
          if (normalized.length > 0) {
            apiCfg.lastStatus = 'connected';
            apiCfg.lastMessage = `Diamond API synced ${normalized.length} live/upcoming events.`;
          } else if (res.ok) {
            apiCfg.lastStatus = 'connected';
            apiCfg.lastMessage = 'Connected · No live events currently returned by provider.';
          } else {
            apiCfg.lastStatus = 'error';
            apiCfg.lastMessage = res.error || `Upstream HTTP ${res.status}`;
          }
        }
      }

      if (anyOk && collected.length > 0) {
        const enriched = await enrichDiamondMatchesWithLiveOdds(collected);
        const enrichedIds = new Set(enriched.map((m) => m.id));
        const openBetMatchIds = new Set(
          db.bets
            .filter((b) => (b.status === 'MATCHED' || b.status === 'OPEN') && b.matchId)
            .map((b) => b.matchId)
        );
        // Preserve finished dm-* matches that still have open bets so runner names/IDs remain intact for settlement & exposure calculation
        const archivedDiamondWithBets = db.matches
          .filter((m) => m.id.startsWith('dm-') && !enrichedIds.has(m.id) && openBetMatchIds.has(m.id))
          .map((m) => ({ ...m, isLive: false, betLocked: true }));
        const nonDiamond = db.matches.filter((m) => !m.id.startsWith('dm-'));
        db.matches = [...enriched, ...archivedDiamondWithBets, ...nonDiamond];
        diamondLastSyncedAt = new Date().toISOString();
        diamondLastSportsError = null;
        if (archivedDiamondWithBets.length > 0) {
          cleanupAlreadySettledAndStaleExposures();
          void autoCheckAndSettleDiamondMatches().catch(() => {});
        }
        saveDatabase();
      } else {
        diamondLastSportsError =
          errors.length > 0
            ? errors.slice(0, 2).join(' | ')
            : anyOk
              ? 'Provider returned 0 live Cricket/Football/Tennis matches.'
              : 'Unable to fetch matches from Diamond API.';
      }
      return { ok: anyOk, count: collected.length, bySport, error: diamondLastSportsError };
    } finally {
      diamondSportsSyncInFlight = false;
    }
  };

  app.get('/api/admin/diamond/status', requireAuth, requireAdminRole, (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can view Diamond API status.' });
      return;
    }
    const cfg = getDiamondConfig();
    const dm = db.matches.filter((m) => m.id.startsWith('dm-'));
    res.json({
      configured: cfg.configured,
      hasBaseUrl: cfg.hasBaseUrl,
      baseUrlHost: cfg.baseUrlHost,
      hasApiKey: cfg.hasApiKey,
      keySource: cfg.keySource,
      hasCallbackSecret: cfg.hasCallbackSecret,
      cachedCasinoGamesCount: diamondListCache.data.length,
      cachedSportsMatchesCount: dm.length,
      sportsCounts: {
        cricket: dm.filter((m) => m.sport === 'cricket').length,
        football: dm.filter((m) => m.sport === 'football').length,
        tennis: dm.filter((m) => m.sport === 'tennis').length,
      },
      lastSyncedAt: diamondLastSyncedAt,
      lastError: diamondLastSportsError || diamondListCache.error,
      sportsError: diamondLastSportsError,
      recentCallbacks: (db.diamondCallbackLogs || []).slice(0, 30),
      endpoints: {
        treedata: '/api/diamond/sports/treedata',
        latestEvents: '/api/diamond/sports/latest',
        highlights: '/api/diamond/sports/highlights/:etid',
        gamedata: '/api/diamond/sports/gamedata/:etId/:gmid',
        result: '/api/diamond/sports/result/:sid/:gmid',
        scoreboard: '/api/diamond/sports/scoreboard/:gmid',
        virtualTv: '/api/diamond/sports/tv/:gmid',
        casinoList: '/api/diamond/casino/games',
        casinoOdds: '/api/diamond/casino/table/:gType',
      },
    });
  });

  app.post('/api/admin/diamond/sync', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (Super Duper Master) can sync Diamond Sports & Casino.' });
      return;
    }
    diamondListCache.fetchedAt = 0;
    const [casinoRes, sportsRes] = await Promise.all([
      fetchDiamondCasinoMasterList(true),
      syncDiamondSportsMatches(),
    ]);
    const ok = casinoRes.ok || sportsRes.ok;
    res.status(ok || casinoRes.games.length > 0 || sportsRes.count > 0 ? 200 : 503).json({
      ok,
      count: casinoRes.games.length,
      sportsMatchesCount: sportsRes.count,
      bySport: sportsRes.bySport,
      sportsError: sportsRes.error,
      lastSyncedAt: diamondLastSyncedAt,
      ...(casinoRes.error && !sportsRes.ok ? { error: casinoRes.error } : {}),
    });
  });

  app.get('/api/diamond/sports/treedata', async (_req, res) => {
    if (diamondTreeCache.data && Date.now() - diamondTreeCache.fetchedAt < 60000) {
      res.json(diamondTreeCache.data);
      return;
    }
    const result = await diamondFetchJson('/api/v/treedata', {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error || 'Tree data unavailable.' });
      return;
    }
    diamondTreeCache.data = result.data;
    diamondTreeCache.fetchedAt = Date.now();
    res.json(result.data);
  });

  app.get('/api/diamond/sports/latest', async (_req, res) => {
    if (diamondLatestCache.data && Date.now() - diamondLatestCache.fetchedAt < 15000) {
      res.json(diamondLatestCache.data);
      return;
    }
    const result = await diamondFetchJson('/api/v/get_latest_events', {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error || 'Latest events unavailable.' });
      return;
    }
    diamondLatestCache.data = result.data;
    diamondLatestCache.fetchedAt = Date.now();
    res.json(result.data);
  });

  app.get('/api/diamond/sports/highlights/:etid', async (req, res) => {
    const etid = isValidDiamondId(req.params.etid, 12);
    if (!etid || !/^\d+$/.test(etid)) {
      res.status(400).json({ error: 'Invalid numeric sport etid (e.g. 4=Cricket, 1=Soccer, 2=Tennis).' });
      return;
    }
    const cached = diamondHighlightsCache.get(etid);
    if (cached && Date.now() - cached.fetchedAt < 8000) {
      res.json(cached.data);
      return;
    }
    const result = await diamondFetchJson('/api/v/highlighthomePrivate', { etid });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error || 'Highlights unavailable.' });
      return;
    }
    setBoundedMapEntry(
      diamondHighlightsCache,
      etid,
      { data: result.data, fetchedAt: Date.now() },
      500,
      (v) => Date.now() - v.fetchedAt > 60_000
    );
    const sport = DIAMOND_ETID_TO_SPORT[etid];
    if (sport) {
      const lockedMap = new Map(db.matches.map((m) => [m.id, Boolean(m.betLocked)]));
      const normalized = normalizeDiamondHighlightsToMatches(result.data, sport, lockedMap);
      if (normalized.length > 0) {
        const normIds = new Set(normalized.map((m) => m.id));
        const openBetMatchIds = new Set(
          db.bets
            .filter((b) => (b.status === 'MATCHED' || b.status === 'OPEN') && b.matchId)
            .map((b) => b.matchId)
        );
        const archivedWithBets = db.matches
          .filter((m) => m.id.startsWith(`dm-${sport}-`) && !normIds.has(m.id) && openBetMatchIds.has(m.id))
          .map((m) => ({ ...m, isLive: false, betLocked: true }));
        const others = db.matches.filter((m) => !m.id.startsWith(`dm-${sport}-`));
        db.matches = [...normalized, ...archivedWithBets, ...others];
        diamondLastSyncedAt = new Date().toISOString();
        diamondLastSportsError = null;
        if (archivedWithBets.length > 0) {
          cleanupAlreadySettledAndStaleExposures();
        }
      }
    }
    res.json(result.data);
  });

  app.get('/api/diamond/sports/gamedata/:etId/:gmid', async (req, res) => {
    const etId = isValidDiamondId(req.params.etId, 12);
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!etId || !/^\d+$/.test(etId) || !gmid) {
      res.status(400).json({ error: 'Invalid etId or match gmid.' });
      return;
    }
    const cacheKey = `${etId}:${gmid}`;
    const attachParsed = (raw: any, parsedObj: any) =>
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? { ...(raw as Record<string, unknown>), _parsed: parsedObj }
        : { data: raw, _parsed: parsedObj };

    const cached = diamondGameDataCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < 750) {
      const cPayload = cached.data;
      if (cPayload && typeof cPayload === 'object' && !Array.isArray(cPayload) && (cPayload as any)._parsed) {
        res.json(cPayload);
      } else {
        res.json(attachParsed(cPayload, parseDiamondGameDataMarkets(cPayload, { etId })));
      }
      return;
    }
    let pending = diamondGameDataInFlight.get(cacheKey);
    if (!pending) {
      pending = diamondFetchJson('/api/v/gamedataPrivate', { etId, gmid }).finally(() => {
        diamondGameDataInFlight.delete(cacheKey);
      });
      diamondGameDataInFlight.set(cacheKey, pending);
    }
    const result = await pending;
    if (!result.ok) {
      res.status(result.status).json({ error: result.error || 'Match odds & fancy unavailable.' });
      return;
    }
    const syncMatchObj = db.matches.find((m) => m.id.startsWith('dm-') && m.id.endsWith(`-${gmid}`));
    let parsed = parseDiamondGameDataMarkets(result.data, { etId, matchTitle: syncMatchObj?.title });
    // If primary Cricket gamedataPrivate has no fancy lines, check /vazirexch/gamedata with 30s negative cache
    if (etId === '4' && (!parsed.fancyLines || parsed.fancyLines.length === 0)) {
      const vKey = `vx:${gmid}`;
      const vCached = diamondGameDataCache.get(vKey);
      const isNegativeSkip = vCached && (vCached.data as any)?.__empty === true && Date.now() - vCached.fetchedAt < 30000;
      let vxData: any = !isNegativeSkip && vCached && Date.now() - vCached.fetchedAt < 5000 ? vCached.data : null;
      if (!vxData && !isNegativeSkip) {
        const vxRes = await diamondFetchJson('/vazirexch/gamedata', { gmid }, 2500);
        if (vxRes.ok && vxRes.data) {
          vxData = vxRes.data;
          setDiamondGameDataCache(vKey, vxRes.data);
        } else {
          setDiamondGameDataCache(vKey, { __empty: true });
        }
      }
      if (vxData && !vxData.__empty) {
        const vxParsed = parseDiamondGameDataMarkets(vxData, { etId, matchTitle: syncMatchObj?.title });
        if (vxParsed.fancyLines && vxParsed.fancyLines.length > 0) {
          parsed = {
            ...parsed,
            fancyLines: vxParsed.fancyLines,
            hasFancy: true,
            hasMarketData: Boolean(parsed.hasMarketData || vxParsed.hasMarketData),
            ...(!parsed.bmRunners && vxParsed.bmRunners ? { bmRunners: vxParsed.bmRunners, hasBM: true } : {}),
            ...(!parsed.miniBmRunners && vxParsed.miniBmRunners
              ? { miniBmRunners: vxParsed.miniBmRunners, miniBmTitle: vxParsed.miniBmTitle }
              : {}),
            ...(!parsed.tossRunners && vxParsed.tossRunners ? { tossRunners: vxParsed.tossRunners } : {}),
          };
        } else {
          setDiamondGameDataCache(vKey, { __empty: true });
        }
      }
    }
    if (syncMatchObj) {
      if (parsed.hasMarketData) {
        if (parsed.hasMO && Array.isArray(parsed.runners) && parsed.runners.length > 0) {
          syncMatchObj.runners = parsed.runners;
          syncMatchObj.hasMO = true;
        } else {
          syncMatchObj.hasMO = false;
          syncMatchObj.runners = [];
          syncMatchObj.moMarketId = undefined;
          syncMatchObj.moMin = undefined;
          syncMatchObj.moMax = undefined;
        }
        if (Array.isArray(parsed.bmRunners) && parsed.bmRunners.length > 0) {
          syncMatchObj.bmRunners = parsed.bmRunners;
          syncMatchObj.hasBM = true;
        } else {
          syncMatchObj.bmRunners = undefined;
          syncMatchObj.hasBM = false;
        }
        syncMatchObj.extraMarkets = parsed.extraMarkets && parsed.extraMarkets.length > 0 ? parsed.extraMarkets : undefined;
      }
      if (Array.isArray(parsed.miniBmRunners) && parsed.miniBmRunners.length > 0) {
        syncMatchObj.miniBmRunners = parsed.miniBmRunners;
        if (parsed.miniBmTitle) syncMatchObj.miniBmTitle = parsed.miniBmTitle;
      }
      if (Array.isArray(parsed.tossRunners) && parsed.tossRunners.length > 0) {
        syncMatchObj.tossRunners = parsed.tossRunners;
      }
      if (Array.isArray(parsed.fancyLines) && parsed.fancyLines.length > 0) {
        const openFancyKeysForMatch = new Set(
          db.bets
            .filter(
              (b) =>
                b.matchId === syncMatchObj.id &&
                (b.status === 'MATCHED' || b.status === 'OPEN') &&
                b.marketType === 'FANCY'
            )
            .map((b) => extractFancySessionInfo(b.runnerName).sessionKey)
        );
        const liveFancyTitles = new Set(parsed.fancyLines.map((fl) => fl.title.toUpperCase().trim()));
        const keptOldFancy = (syncMatchObj.fancyLines || [])
          .filter(
            (oldFl) =>
              !liveFancyTitles.has(oldFl.title.toUpperCase().trim()) &&
              openFancyKeysForMatch.has(oldFl.title.toUpperCase().trim())
          )
          .map((oldFl) => ({ ...oldFl, locked: true, statusLabel: oldFl.statusLabel || 'CLOSED' }));
        syncMatchObj.fancyLines = [...parsed.fancyLines, ...keptOldFancy];
        syncMatchObj.hasFancy = true;
      }
      if (parsed.moMarketId) syncMatchObj.moMarketId = parsed.moMarketId;
      if (parsed.bmMarketId) syncMatchObj.bmMarketId = parsed.bmMarketId;
      if (parsed.miniBmMarketId) syncMatchObj.miniBmMarketId = parsed.miniBmMarketId;
      if (parsed.tossMarketId) syncMatchObj.tossMarketId = parsed.tossMarketId;
      if (parsed.moMin) syncMatchObj.moMin = parsed.moMin;
      if (parsed.moMax) syncMatchObj.moMax = parsed.moMax;
      if (parsed.bmMin) syncMatchObj.bmMin = parsed.bmMin;
      if (parsed.bmMax) syncMatchObj.bmMax = parsed.bmMax;
      if (parsed.miniBmMin) syncMatchObj.miniBmMin = parsed.miniBmMin;
      if (parsed.miniBmMax) syncMatchObj.miniBmMax = parsed.miniBmMax;
      if (parsed.tossMin) syncMatchObj.tossMin = parsed.tossMin;
      if (parsed.tossMax) syncMatchObj.tossMax = parsed.tossMax;
    }
    const responseBody = attachParsed(result.data, parsed);
    setDiamondGameDataCache(cacheKey, responseBody);
    res.json(responseBody);
  });

  // Safe SDM-only diagnostic route (never returns API key) to inspect live Diamond gamedata shape & parsed fancy counts
  app.get('/api/admin/diamond/debug-gamedata/:etId/:gmid', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'SDM only.' });
      return;
    }
    const etId = isValidDiamondId(req.params.etId, 12);
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!etId || !/^\d+$/.test(etId) || !gmid) {
      res.status(400).json({ error: 'Invalid etId or gmid.' });
      return;
    }
    const primary = await diamondFetchJson('/api/v/gamedataPrivate', { etId, gmid });
    const vx = await diamondFetchJson('/vazirexch/gamedata', { gmid });
    const summarize = (d: any) => {
      if (!d) return null;
      const root = (d?.data?.data && typeof d.data.data === 'object' ? d.data.data : null) || (d?.data && typeof d.data === 'object' ? d.data : null) || d;
      const parsed = parseDiamondGameDataMarkets(d, { etId });
      const t1 = Array.isArray(root?.t1) ? root.t1 : Array.isArray(d?.data) ? d.data : [];
      return {
        isArray: Array.isArray(d),
        topKeys: typeof d === 'object' ? Object.keys(d).slice(0, 25) : [],
        rootKeys: root && typeof root === 'object' && !Array.isArray(root) ? Object.keys(root).slice(0, 35) : [],
        marketNames: t1.slice(0, 20).map((m: any) => String(m?.mname || m?.gtype || m?.name || '?')),
        parsedCounts: {
          runners: parsed.runners?.length || 0,
          bmRunners: parsed.bmRunners?.length || 0,
          miniBmRunners: parsed.miniBmRunners?.length || 0,
          tossRunners: parsed.tossRunners?.length || 0,
          fancyLines: parsed.fancyLines?.length || 0,
        },
        sampleFancy: (parsed.fancyLines || []).slice(0, 5),
      };
    };
    res.json({
      etId,
      gmid,
      primaryOk: primary.ok,
      primaryStatus: primary.status,
      primaryError: primary.error || null,
      primary: primary.ok ? summarize(primary.data) : null,
      vazirexchOk: vx.ok,
      vazirexchStatus: vx.status,
      vazirexch: vx.ok ? summarize(vx.data) : null,
    });
  });

  app.get('/api/diamond/sports/result/:sid/:gmid', async (req, res) => {
    const sid = isValidDiamondId(req.params.sid, 12);
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!sid || !/^\d+$/.test(sid) || !gmid) {
      res.status(400).json({ error: 'Invalid sid or match gmid.' });
      return;
    }
    const cacheKey = `${sid}:${gmid}`;
    const cached = diamondResultCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < 15000) {
      res.json(cached.data);
      return;
    }
    const result = await diamondFetchJson('/api/v/get_result', { sid, gmid });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error || 'Match result unavailable.' });
      return;
    }
    setBoundedMapEntry(
      diamondResultCache,
      cacheKey,
      { data: result.data, fetchedAt: Date.now() },
      500,
      (v) => Date.now() - v.fetchedAt > 60_000
    );
    res.json(result.data);
  });

  const DIAMOND_SPORT_TO_ETID: Record<string, string> = {
    cricket: '4',
    football: '1',
    soccer: '1',
    tennis: '2',
    horserace: '7',
    greyhound: '4339',
    basketball: '7522',
    baseball: '7511',
    virtual: '4',
    virtualcricket: '4',
  };

  const resolveEtIdForGmid = (gmid: string, queryEtId?: unknown): string | undefined => {
    const q = isValidDiamondId(queryEtId, 12);
    if (q && /^\d+$/.test(q)) return q;
    const match = db.matches.find((m) => m.id.endsWith(`-${gmid}`));
    if (match) return DIAMOND_SPORT_TO_ETID[match.sport];
    return undefined;
  };

  const resolveCidForGmid = (gmid: string, queryCid?: unknown): string | undefined => {
    const q = isValidDiamondId(queryCid, 32);
    if (q) return q;
    for (const cached of diamondHighlightsCache.values()) {
      const evs = extractDiamondEvents(cached?.data);
      const found = evs.find(
        (ev: any) =>
          String(ev?.gmid ?? ev?.eventId ?? ev?.event_id ?? ev?.matchId ?? ev?.match_id ?? ev?.id ?? '') === gmid
      );
      const rawCid = found?.cid ?? found?.competitionId ?? found?.competition_id ?? found?.seriesId ?? found?.series_id;
      const valid = isValidDiamondId(rawCid, 32);
      if (valid) return valid;
    }
    return undefined;
  };

  const extractStructuredScorecard = (
    payloads: any[],
    opts?: { gmid?: string; runner1?: string; runner2?: string; etId?: string; sport?: string; league?: string }
  ) => {
    const isCricketScore = opts?.etId ? opts.etId === '4' : !opts?.sport || opts.sport === 'cricket';
    const roots: any[] = [];
    const seenObjs = new Set<any>();
    const MAX_ROOTS = 2400;
    const marketNodes: any[] = [];
    const pushObj = (obj: any, depth = 0) => {
      if (!obj || depth > 9 || roots.length >= MAX_ROOTS) return;
      if (typeof obj === 'string') {
        const trimmed = obj.trim();
        if (
          trimmed.length <= 250000 &&
          ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']')))
        ) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed && typeof parsed === 'object') pushObj(parsed, depth + 1);
          } catch {
            // Ignore non-JSON strings
          }
        }
        return;
      }
      if (typeof obj !== 'object' || seenObjs.has(obj)) return;
      seenObjs.add(obj);
      if (Array.isArray(obj)) {
        for (const item of obj.slice(0, 60)) {
          if (roots.length >= MAX_ROOTS) break;
          pushObj(item, depth + 1);
        }
        return;
      }
      if (obj && typeof obj === 'object') {
        const mname = String(obj.mname || obj.name || '').trim();
        if (mname || (obj.gtype && Array.isArray(obj.section))) {
          marketNodes.push(obj);
        }
      }
      roots.push(obj);
      const hasStructuredPeers = Boolean(
        obj.innings || obj.recentOvers || obj.batters || obj.homeTeam || obj.awayTeam || obj.sportDetails || obj.detail
      );
      const rawGtype = String(obj.gtype || obj.mname || '').trim().toLowerCase();
      const isBettingMarketNode =
        Array.isArray(obj.odds) ||
        Array.isArray(obj.oddDatas) ||
        /^(fancy|fancy1|fancy2|session|normal|oddeven|odd_even|meter|khado|khadda|bookmaker|match_odds|toss|mini_bookmaker|line)$/i.test(
          rawGtype
        );
      if (isBettingMarketNode && !obj.spnnation1 && !obj.spnnation2 && !obj.score1 && !obj.score2) {
        return;
      }
      for (const k of Object.keys(obj)) {
        if (roots.length >= MAX_ROOTS) break;
        // Skip duplicated raw JSON blob strings when sibling structured fields exist so traversal budget isn't exhausted
        if ((k === 'raw' || k === 'rawPayload' || k === 'rawData') && (hasStructuredPeers || (typeof obj[k] === 'string' && obj[k].length > 20000))) {
          continue;
        }
        const val = obj[k];
        if (val && (typeof val === 'object' || typeof val === 'string')) {
          pushObj(val, depth + 1);
        }
      }
    };
    for (const p of payloads) pushObj(p, 0);

    const pickStr = (...keys: string[]): string => {
      for (const r of roots) {
        for (const k of keys) {
          const v = r?.[k];
          if (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null' && v.trim().toLowerCase() !== 'undefined') {
            return v.trim();
          }
          if (typeof v === 'number' && Number.isFinite(v)) return String(v);
        }
      }
      return '';
    };
    const pickAlphaStr = (...keys: string[]): string => {
      for (const r of roots) {
        for (const k of keys) {
          const v = r?.[k];
          if (typeof v === 'string') {
            const trimmed = v.trim();
            if (
              trimmed &&
              trimmed.toLowerCase() !== 'null' &&
              trimmed.toLowerCase() !== 'undefined' &&
              !/^\d+$/.test(trimmed)
            ) {
              return trimmed;
            }
          }
        }
      }
      return '';
    };

    const formatTeamScoreObj = (obj: any): string => {
      if (!obj || typeof obj !== 'object') return '';
      if (typeof obj.score === 'string' && obj.score.trim()) return obj.score.trim();
      const runs = obj.runs ?? obj.r ?? obj.run;
      const wkts = obj.wickets ?? obj.wkt ?? obj.w ?? obj.wicket;
      const overs = obj.overs ?? obj.ov ?? obj.o ?? obj.over;
      if (runs !== undefined && runs !== null && String(runs).trim() !== '') {
        const wPart = wkts !== undefined && wkts !== null && String(wkts).trim() !== '' ? `/${wkts}` : '';
        const oPart = overs !== undefined && overs !== null && String(overs).trim() !== '' ? ` (${overs})` : '';
        return `${runs}${wPart}${oPart}`;
      }
      return '';
    };

    // Detect provider-3 structured blocks (data.event.detail, data.event.match, data.sportDetails, data.score)
    const p3Container = roots.find((r) => r && (r.sportDetails || (r.event && (r.event.detail || r.event.match))));
    const p3Event = p3Container?.event || roots.find((r) => r?.detail && (r.detail.homeTeam || r.detail.awayTeam)) || null;
    const p3Detail = p3Event?.detail || roots.find((r) => r?.homeTeam && r?.awayTeam && (r.homeTeam.players || r.venue)) || null;
    const p3MatchMeta = p3Event?.match || roots.find((r) => r?.home && r?.away && r?.format) || null;
    const p3SportDetails =
      p3Container?.sportDetails ||
      roots.find((r) => r && (Array.isArray(r.innings) || Array.isArray(r.recentOvers) || r.overCompleted !== undefined)) ||
      null;

    const isJunkTeamName = (name: string): boolean => {
      const s = name.trim();
      if (!s || /^\d+$/.test(s) || s.length > 48) return true;
      return /\b(\d+\s*over|over\s*run|runs?\s+in\s+\d+|session|fancy|wicket\s+lost|boundary|odd\/even|odd\s*even|khado|khadda|meter|only\s+over)\b/i.test(
        s
      );
    };

    let team1 = String(p3Detail?.homeTeam?.name || p3MatchMeta?.home?.name || '').trim() ||
      pickAlphaStr('spnnation1', 'team1', 'team1_name', 'team_a', 't1name', 'homeTeam', 'home_name', 'nation1');
    let team2 = String(p3Detail?.awayTeam?.name || p3MatchMeta?.away?.name || '').trim() ||
      pickAlphaStr('spnnation2', 'team2', 'team2_name', 'team_b', 't2name', 'awayTeam', 'away_name', 'nation2');
    if (isJunkTeamName(team1)) team1 = '';
    if (isJunkTeamName(team2)) team2 = '';
    let score1 = pickStr('score1', 'spnscore1', 'team1_score', 'score_a', 'a_score', 't1score', 'homeScore', 'home_score', 's1', 'sc1', 'vscore1', 'v_score1', 'fullTimeScore', 'currentScore', 'matchScore', 'liveScore', 'vscore');
    let score2 = pickStr('score2', 'spnscore2', 'team2_score', 'score_b', 'b_score', 't2score', 'awayScore', 'away_score', 's2', 'sc2', 'vscore2', 'v_score2');

    // Handle nested team objects like { team1: { name, runs, wickets, overs } } or { home: {...}, away: {...} }
    for (const r of roots) {
      if ((!team1 || !score1) && r?.team1 && typeof r.team1 === 'object') {
        const n1 = typeof r.team1.name === 'string' ? r.team1.name.trim() : '';
        if (!team1 && n1 && !isJunkTeamName(n1)) team1 = n1;
        if (!score1) score1 = formatTeamScoreObj(r.team1);
      }
      if ((!team2 || !score2) && r?.team2 && typeof r.team2 === 'object') {
        const n2 = typeof r.team2.name === 'string' ? r.team2.name.trim() : '';
        if (!team2 && n2 && !isJunkTeamName(n2)) team2 = n2;
        if (!score2) score2 = formatTeamScoreObj(r.team2);
      }
      if ((!team1 || !score1) && r?.home && typeof r.home === 'object') {
        const h1 = typeof r.home.name === 'string' ? r.home.name.trim() : '';
        if (!team1 && h1 && !isJunkTeamName(h1)) team1 = h1;
        if (!score1) score1 = formatTeamScoreObj(r.home);
      }
      if ((!team2 || !score2) && r?.away && typeof r.away === 'object') {
        const a2 = typeof r.away.name === 'string' ? r.away.name.trim() : '';
        if (!team2 && a2 && !isJunkTeamName(a2)) team2 = a2;
        if (!score2) score2 = formatTeamScoreObj(r.away);
      }
      if (
        !score1 &&
        (typeof r?.score === 'string' ||
          r?.wickets !== undefined ||
          r?.wkt !== undefined ||
          r?.wicket !== undefined ||
          r?.w !== undefined ||
          r?.overs !== undefined ||
          r?.ov !== undefined ||
          r?.over !== undefined ||
          r?.o !== undefined)
      ) {
        const directScore = formatTeamScoreObj(r);
        if (directScore) score1 = directScore;
      }
      if (!score1) {
        const r1 = r?.runs1 ?? r?.run1;
        const w1 = r?.wickets1 ?? r?.wkt1 ?? r?.wickets;
        const o1 = r?.overs1 ?? r?.over1 ?? r?.overs;
        if (r1 !== undefined && String(r1).trim() !== '' && (w1 !== undefined || o1 !== undefined)) {
          score1 = `${r1}${w1 !== undefined && String(w1).trim() !== '' ? `/${w1}` : ''}${o1 !== undefined && String(o1).trim() !== '' ? ` (${o1})` : ''}`;
        }
      }
      if (!score2) {
        const r2 = r?.runs2 ?? r?.run2;
        const w2 = r?.wickets2 ?? r?.wkt2;
        const o2 = r?.overs2 ?? r?.over2;
        if (r2 !== undefined && String(r2).trim() !== '' && (w2 !== undefined || o2 !== undefined)) {
          score2 = `${r2}${w2 !== undefined && String(w2).trim() !== '' ? `/${w2}` : ''}${o2 !== undefined && String(o2).trim() !== '' ? ` (${o2})` : ''}`;
        }
      }
      if (!score1 || !score2) {
        const scObj = r?.score && typeof r.score === 'object' ? r.score : r?.scores && typeof r.scores === 'object' ? r.scores : null;
        if (scObj) {
          const hs = scObj.home ?? scObj.team1 ?? scObj.h ?? scObj.t1 ?? scObj.score1 ?? scObj.a;
          const as = scObj.away ?? scObj.team2 ?? scObj.a ?? scObj.t2 ?? scObj.score2 ?? scObj.b;
          if (!score1 && (typeof hs === 'string' || typeof hs === 'number') && String(hs).trim() !== '') {
            score1 = String(hs).trim();
          }
          if (!score2 && (typeof as === 'string' || typeof as === 'number') && String(as).trim() !== '') {
            score2 = String(as).trim();
          }
        }
      }
    }
    if (!isCricketScore && score1 && !score2) {
      const comb = score1.match(/^\s*(\d+)\s*[-:–]\s*(\d+)\s*$/);
      if (comb) {
        score1 = comb[1];
        score2 = comb[2];
      }
    }

    let crr1 = pickStr('spnrunrate1');
    let crr2 = pickStr('spnrunrate2');
    let rrr1 = pickStr('spnreqrate1');
    let rrr2 = pickStr('spnreqrate2');
    const crr = pickStr('spnrunrate2', 'spnrunrate1', 'crr', 'runRate', 'run_rate', 'rr', 'current_rr');
    const rrr = pickStr('spnreqrate2', 'spnreqrate1', 'rrr', 'reqRate', 'req_rate', 'required_rr');
    let target = pickStr('spntarget', 'target', 'targetScore', 'target_score');

    const normTeamCmp = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const teamInitials = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => (w === 'women' || w === 'womens' ? 'w' : w === 'south' || w === 'north' || w === 'new' || w === 'west' || w === 'sri' ? w[0] : w[0]))
        .join('');
    const teamCoreWord = (s: string) =>
      s
        .toLowerCase()
        .replace(/\b(w|women|womens|u19|a|xi|fc|cc|sc|the|cricket|team)\b/gi, '')
        .replace(/[^a-z0-9]/g, '');
    const fuzzyTeamMatch = (a: string, b: string): boolean => {
      if (!a || !b) return false;
      const na = normTeamCmp(a);
      const nb = normTeamCmp(b);
      if (!na || !nb) return false;
      if (na === nb) return true;
      if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return true;
      const ca = teamCoreWord(a);
      const cb = teamCoreWord(b);
      if (ca.length >= 4 && cb.length >= 4 && (ca === cb || ca.includes(cb) || cb.includes(ca))) return true;
      const ia = teamInitials(a);
      const ib = teamInitials(b);
      if (ia.length >= 2 && ib.length >= 2 && ia === ib) return true;
      // Handle "IND W" vs "India W" / "SA W" vs "South Africa W"
      if (ca.startsWith('ind') && cb.startsWith('ind')) return true;
      if ((ca.startsWith('sa') || ca.startsWith('southafrica') || ca === 'rsa') && (cb.startsWith('sa') || cb.startsWith('southafrica') || cb === 'rsa')) return true;
      if (ca.startsWith('aus') && cb.startsWith('aus')) return true;
      if (ca.startsWith('eng') && cb.startsWith('eng')) return true;
      if (ca.startsWith('pak') && cb.startsWith('pak')) return true;
      if (ca.startsWith('ban') && cb.startsWith('ban')) return true;
      if ((ca.startsWith('nz') || ca.startsWith('newzealand')) && (cb.startsWith('nz') || cb.startsWith('newzealand'))) return true;
      if ((ca.startsWith('sl') || ca.startsWith('srilanka')) && (cb.startsWith('sl') || cb.startsWith('srilanka'))) return true;
      if ((ca.startsWith('wi') || ca.startsWith('westindies')) && (cb.startsWith('wi') || cb.startsWith('westindies'))) return true;
      return false;
    };

    const runner1 = String(opts?.runner1 || '').trim();
    const runner2 = String(opts?.runner2 || '').trim();
    const activeNat1 = pickStr('activenation1', 'active_nation1', 'is_batting1');
    const activeNat2 = pickStr('activenation2', 'active_nation2', 'is_batting2');
    const explicitBatTeam = pickStr(
      'battingTeam',
      'batting_team',
      'spnbatting',
      'current_batting',
      'bat_team',
      'batting_side',
      'inning_team',
      'inningTeam',
      'current_team',
      'currentTeam',
      'team',
      'teamName',
      'team_name',
      'nation'
    );
    const curInnRaw = pickStr('currentInning', 'current_inning', 'currentInnings', 'current_innings', 'inning', 'innings_no', 'inn');
    const hintText = `${pickStr('spnmessage', 'status_note', 'message', 'matchStatus', 'match_status')} ${pickStr('toss', 'spntoss', 'toss_info', 'toss_result')}`.trim();
    const isScorePopulated = (sc: string) => {
      const t = sc.trim().toUpperCase();
      if (!t || t === 'YTB' || t === '-' || t === '—') return false;
      if (!isCricketScore) return /\d/.test(t);
      if (t === '0' || t === '0/0' || t === '0/0 (0.0)' || t === '0/0 (0)') return false;
      return /\d/.test(t);
    };
    const parseScoreTuple = (sc: string): { runs: number; wkts: number; overs: number } | null => {
      const m = sc.match(/(\d+)\s*(?:\/\s*(\d+))?(?:\s*\((\d+(?:\.\d+)?))?/);
      if (!m) return null;
      return {
        runs: Number(m[1]),
        wkts: m[2] !== undefined ? Number(m[2]) : 0,
        overs: m[3] !== undefined ? Number(m[3]) : 0,
      };
    };

    // Align upstream team order against actual match runners if upstream swapped team1 <-> team2
    const p3HomeCode = String(p3Detail?.homeTeam?.code || p3MatchMeta?.home?.code || '').trim();
    const p3AwayCode = String(p3Detail?.awayTeam?.code || p3MatchMeta?.away?.code || '').trim();
    if (runner1 && runner2 && team1 && team2) {
      if (fuzzyTeamMatch(team1, runner2) && fuzzyTeamMatch(team2, runner1)) {
        [team1, team2] = [team2, team1];
        [score1, score2] = [score2, score1];
        [crr1, crr2] = [crr2, crr1];
        [rrr1, rrr2] = [rrr2, rrr1];
      }
    }
    if (!team1 && runner1) team1 = runner1;
    if (!team2 && runner2) team2 = runner2;

    // Extract provider-3 innings array directly and map each inning's score onto aligned team1 / team2
    const p3Innings = Array.isArray(p3SportDetails?.innings)
      ? [...p3SportDetails.innings].sort((a: any, b: any) => Number(a?.number || 0) - Number(b?.number || 0))
      : [];
    let p3BattingSide: 1 | 2 | 0 = 0;
    let p3InningsBreak = false;
    if (p3Innings.length > 0) {
      const matchSide = (inn: any, fallbackSide: 1 | 2): 1 | 2 => {
        const bName = String(inn?.battingTeam || '').trim();
        const bCode = String(inn?.battingCode || '').trim();
        if (team1 && (fuzzyTeamMatch(bName, team1) || (bCode && (fuzzyTeamMatch(bCode, team1) || (p3HomeCode && bCode === p3HomeCode && fuzzyTeamMatch(String(p3Detail?.homeTeam?.name || ''), team1)))))) {
          return 1;
        }
        if (team2 && (fuzzyTeamMatch(bName, team2) || (bCode && (fuzzyTeamMatch(bCode, team2) || (p3AwayCode && bCode === p3AwayCode && fuzzyTeamMatch(String(p3Detail?.awayTeam?.name || ''), team2)))))) {
          return 2;
        }
        return fallbackSide;
      };
      p3Innings.forEach((inn: any, idx: number) => {
        const formatted = formatTeamScoreObj(inn);
        if (!formatted) return;
        const side = matchSide(inn, idx === 0 ? 1 : 2);
        if (side === 1) score1 = formatted;
        else score2 = formatted;
      });
      const activeInn = p3Innings.find((inn: any) => inn?.completed === false) || p3Innings[p3Innings.length - 1];
      if (activeInn) {
        p3BattingSide = matchSide(activeInn, p3Innings.length >= 2 ? 2 : 1);
      }
      if (p3Innings.length >= 1 && p3Innings[0]?.runs !== undefined && (p3Innings.length >= 2 || p3Innings[0]?.completed)) {
        if (!target) target = String(Number(p3Innings[0].runs) + 1);
        if (p3Innings.length === 1 && p3Innings[0]?.completed) {
          p3InningsBreak = true;
        }
      }
    }

    let battingSide: 1 | 2 = 1;
    const matchedSingleBatSide = ((): 1 | 2 | 0 => {
      if (explicitBatTeam) {
        if (team2 && fuzzyTeamMatch(explicitBatTeam, team2)) return 2;
        if (team1 && fuzzyTeamMatch(explicitBatTeam, team1)) return 1;
      }
      if (hintText && team1 && team2) {
        const hl = hintText.toLowerCase();
        const t1Core = teamCoreWord(team1);
        const t2Core = teamCoreWord(team2);
        // e.g. "India W need 81 runs" or "IND W batting"
        if (t2Core.length >= 3 && (new RegExp(`${t2Core}[^.]{0,20}(need|needs|trail|batting|won the toss and (opt|chose|elected) to bat)`, 'i').test(hl) || hl.includes(`${t2Core} w need`))) return 2;
        if (t1Core.length >= 3 && (new RegExp(`${t1Core}[^.]{0,20}(need|needs|trail|batting|won the toss and (opt|chose|elected) to bat)`, 'i').test(hl) || hl.includes(`${t1Core} w need`))) return 1;
      }
      return 0;
    })();

    const singleScoreOnly = isScorePopulated(score1) && !isScorePopulated(score2);
    const hasSecondInnSignal =
      activeNat2 === '1' ||
      activeNat2.toLowerCase() === 'true' ||
      curInnRaw === '2' ||
      /^2(nd)?$/i.test(curInnRaw) ||
      matchedSingleBatSide === 2 ||
      (Boolean(rrr2) && !rrr1) ||
      (Boolean(crr2) && !crr1);

    // Handle single-score feeds (e.g. /vazirexch/gamedata returning only current innings score)
    if (isCricketScore && singleScoreOnly) {
      const curParsed = parseScoreTuple(score1);
      const memKey = opts?.gmid || '';
      const mem = memKey ? diamondInningsMemory.get(memKey) : undefined;
      const rolledOverTo2nd = Boolean(
        curParsed &&
          mem &&
          ((mem.firstOvers > 0 && mem.firstScore) ||
            (mem.lastOvers >= 10 && curParsed.overs + 2 < mem.lastOvers && curParsed.runs < mem.lastRuns))
      );

      if (hasSecondInnSignal) {
        score2 = score1;
        score1 = mem?.firstScore || '';
        if (!target && mem?.firstRuns) target = String(mem.firstRuns + 1);
        battingSide = 2;
      } else if (rolledOverTo2nd && mem) {
        if (!mem.firstScore && mem.lastOvers >= 10) {
          mem.firstScore = `${mem.lastRuns}${mem.firstOvers ? ` (${mem.lastOvers})` : ''}`;
          mem.firstRuns = mem.lastRuns;
          mem.firstOvers = mem.lastOvers;
        }
        score2 = score1;
        score1 = mem.firstScore || '';
        if (!target && mem.firstRuns) target = String(mem.firstRuns + 1);
        battingSide = 2;
      } else if (curParsed && memKey) {
        if (diamondInningsMemory.size > 500) {
          const oldest = diamondInningsMemory.keys().next().value;
          if (oldest) diamondInningsMemory.delete(oldest);
        }
        diamondInningsMemory.set(memKey, {
          firstScore: mem?.firstScore || '',
          firstRuns: mem?.firstRuns || 0,
          firstOvers: mem?.firstOvers || 0,
          lastRuns: Math.max(mem?.lastRuns || 0, curParsed.runs),
          lastOvers: Math.max(mem?.lastOvers || 0, curParsed.overs),
          updatedAt: Date.now(),
        });
      }
    }

    if (p3BattingSide) {
      battingSide = p3BattingSide;
    } else if (activeNat2 === '1' || activeNat2.toLowerCase() === 'true') {
      battingSide = 2;
    } else if (activeNat1 === '1' || activeNat1.toLowerCase() === 'true') {
      battingSide = 1;
    } else if (matchedSingleBatSide) {
      battingSide = matchedSingleBatSide;
    } else if (curInnRaw === '2' || /^2(nd)?$/i.test(curInnRaw)) {
      battingSide = 2;
    } else if (isScorePopulated(score2) && (isScorePopulated(score1) || !score1)) {
      battingSide = 2;
    } else if (crr2 && !crr1) {
      battingSide = 2;
    } else if (rrr2 && !rrr1) {
      battingSide = 2;
    }
    const activeTeam = battingSide === 2 ? (team2 || team1) : (team1 || team2);
    const activeScore = battingSide === 2 ? (score2 || score1) : (score1 || score2);
    const activeCrr = battingSide === 2 ? (crr2 || crr) : (crr1 || crr);
    let activeRrr = pickStr('requiredRunRate') || (battingSide === 2 ? (rrr2 || rrr) : (rrr1 || rrr));
    const isPlaceholderStatus = (txt: string) => {
      const s = txt.trim().toUpperCase();
      if (!s) return true;
      if (/^\d+$/.test(s)) return true;
      return (
        ['OPEN', 'ACTIVE', 'SUSPENDED', 'TRUE', 'FALSE', 'SUCCESS', 'OK', 'LIVE', 'SCHEDULED', 'INPLAY', 'IN_PLAY', 'UPCOMING', 'PREMATCH', 'PRE_MATCH', 'CLOSED', 'NOT_STARTED', 'FANCY', 'BOOKMAKER', 'SETTLE', 'SETTLED', 'RESULT', 'DECLARED', 'WON', 'LOST', 'VOID', 'CANCELLED'].includes(s) ||
        /^(LIVE\s*)?MATCH\s*DATA\s*FEED$/i.test(txt.trim()) ||
        /^DATA\s*FEED$/i.test(txt.trim()) ||
        /^LIVE\s*SCORE(BOARD|CARD)?$/i.test(txt.trim()) ||
        /^SCORE(BOARD|CARD)?\s*FEED$/i.test(txt.trim())
      );
    };
    let ballStatusRaw = pickAlphaStr(
      'spnballrunningstatus',
      'ballRunningStatus',
      'ball_running_status',
      'ball_status',
      'ballStatus',
      'last_ball',
      'lastBall',
      'ball_event',
      'current_ball',
      'currentState'
    );
    if (isPlaceholderStatus(ballStatusRaw)) ballStatusRaw = '';
    let statusText =
      String(p3SportDetails?.resultText || p3SportDetails?.need || '').trim() ||
      pickAlphaStr(
        'resultText',
        'need',
        'spnmessage',
        'spnballrunningstatus',
        'status_note',
        'commentary',
        'message',
        'matchStatus',
        'match_status',
        'status'
      );
    if (isPlaceholderStatus(statusText)) {
      statusText = p3InningsBreak ? 'Innings Break' : '';
    }

    const isFootball = opts?.etId === '1' || opts?.sport === 'football' || (!isCricketScore && opts?.etId !== '2');
    const isTennis = opts?.etId === '2' || opts?.sport === 'tennis';
    const matchHay = `${opts?.league || ''} ${opts?.runner1 || ''} ${opts?.runner2 || ''}`.toLowerCase();
    const isVirtualMatchServer = Boolean(
      matchHay.includes('virtual') ||
        matchHay.includes(' srl') ||
        matchHay.includes('simulated') ||
        matchHay.includes('e-cricket') ||
        matchHay.includes('efootball') ||
        matchHay.includes('cyber') ||
        /\bt10\s+xi\b|\bt5\s+xi\b|\bdim\s+cricket\b|\b\(e\)\b/.test(matchHay)
    );
    const hasUpstreamScoreData = Boolean(
      isScorePopulated(score1) || isScorePopulated(score2)
    );
    let derivedHint: {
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
    } | undefined;

    if (isFootball && !hasUpstreamScoreData) {
      let totalGoals: number | undefined;
      let nextGoalLabel = '';
      const nextGoalMarkets = marketNodes.filter((m) => /next\s*goal/i.test(String(m.mname || '')));
      if (nextGoalMarkets.length > 0) {
        nextGoalMarkets.sort((a, b) => {
          const ma = String(a.mname || '').match(/next\s*goal\s*(\d+(?:\.\d+)?)/i);
          const mb = String(b.mname || '').match(/next\s*goal\s*(\d+(?:\.\d+)?)/i);
          return (ma ? Number(ma[1]) : 0) - (mb ? Number(mb[1]) : 0);
        });
        const openNg = nextGoalMarkets.find((m) => String(m.status || '').toUpperCase() === 'OPEN');
        if (openNg) {
          const m = String(openNg.mname || '').match(/next\s*goal\s*(\d+(?:\.\d+)?)/i);
          const ngNum = m ? Math.floor(Number(m[1])) : 1;
          totalGoals = Math.max(0, ngNum - 1);
          nextGoalLabel = `Next Goal ${ngNum}`;
        }
      }
      if (totalGoals === undefined) {
        const ou05 = marketNodes.find((m) => /over_under_05/i.test(String(m.mname || '')));
        if (ou05 && String(ou05.status || '').toUpperCase() === 'OPEN') {
          totalGoals = 0;
        }
      }
      const p1Mkt = marketNodes.find((m) => /1st\s*period|first\s*half|1st\s*half/i.test(String(m.mname || '')));
      const p2Mkt = marketNodes.find((m) => /2nd\s*period|second\s*half|2nd\s*half/i.test(String(m.mname || '')));
      let period = '';
      if (p1Mkt && String(p1Mkt.status || '').toUpperCase() === 'OPEN') period = '1st Half';
      else if (p2Mkt && String(p2Mkt.status || '').toUpperCase() === 'OPEN') period = '2nd Half';
      else if (
        p1Mkt &&
        String(p1Mkt.status || '').toUpperCase() === 'SUSPENDED' &&
        (!p2Mkt || String(p2Mkt.status || '').toUpperCase() !== 'OPEN')
      ) {
        period = 'Half Time';
      }

      if (totalGoals === 0) {
        score1 = '0';
        score2 = '0';
        statusText = statusText || [period || 'In-Play', '0 - 0'].join(' · ');
        derivedHint = {
          label: '0 - 0',
          detail: nextGoalLabel ? `${nextGoalLabel} Open` : 'Scoreless · Live',
          badge: period || 'IN-PLAY',
          totalGoals: 0,
          period: period || undefined,
        };
      } else if (totalGoals !== undefined && totalGoals > 0) {
        const gTxt = `${totalGoals} ${totalGoals === 1 ? 'Goal' : 'Goals'}`;
        statusText = statusText || [gTxt, period || nextGoalLabel].filter(Boolean).join(' · ');
        derivedHint = {
          label: `${totalGoals} ${totalGoals === 1 ? 'GOAL' : 'GOALS'}`,
          detail: [nextGoalLabel ? `${nextGoalLabel} Open` : '', period || 'Live'].filter(Boolean).join(' · '),
          badge: period || 'IN-PLAY',
          totalGoals,
          period: period || undefined,
        };
      } else if (period) {
        statusText = statusText || period;
        derivedHint = {
          label: period.toUpperCase(),
          detail: 'Live Odds Active',
          badge: 'IN-PLAY',
          period,
        };
      }
    }

    if (isTennis && !hasUpstreamScoreData) {
      let currentSet: number | undefined;
      let currentGame: number | undefined;
      const gameMarkets = marketNodes.filter((m) => /game\s*winner/i.test(String(m.mname || '')));
      if (gameMarkets.length > 0) {
        const openGame =
          gameMarkets.find((m) => String(m.status || '').toUpperCase() === 'OPEN') ||
          gameMarkets[gameMarkets.length - 1];
        const gm = openGame ? String(openGame.mname || '').match(/game\s*winner\s*(\d+)\/(\d+)/i) : null;
        if (gm) {
          currentSet = Number(gm[1]);
          currentGame = Number(gm[2]);
        }
      }
      if (!currentSet) {
        const setMatches = [
          { n: 1, m: marketNodes.find((mk) => /1st\s*set\s*winner/i.test(String(mk.mname || ''))) },
          { n: 2, m: marketNodes.find((mk) => /2nd\s*set\s*winner/i.test(String(mk.mname || ''))) },
          { n: 3, m: marketNodes.find((mk) => /3rd\s*set\s*winner/i.test(String(mk.mname || ''))) },
          { n: 4, m: marketNodes.find((mk) => /4th\s*set\s*winner/i.test(String(mk.mname || ''))) },
          { n: 5, m: marketNodes.find((mk) => /5th\s*set\s*winner/i.test(String(mk.mname || ''))) },
        ];
        const openSet = setMatches.find((x) => x.m && String(x.m.status || '').toUpperCase() === 'OPEN');
        if (openSet) currentSet = openSet.n;
      }
      if (currentSet) {
        const lbl = currentGame ? `SET ${currentSet} · G${currentGame}` : `SET ${currentSet}`;
        statusText = statusText || (currentGame ? `Set ${currentSet} · Game ${currentGame}` : `Set ${currentSet} In-Play`);
        derivedHint = {
          label: lbl,
          detail: currentGame ? 'Live Game Market Open' : 'Live Set Market Open',
          badge: 'IN-PLAY',
          currentSet,
          currentGame,
        };
      }
    }

    if (isCricketScore && !hasUpstreamScoreData) {
      let activeOver = '';
      let activeTeamHint = '';
      const sessionParts: string[] = [];
      let derivedBallRunning = false;

      // eCricket ball-by-ball markets (e.g. "11th Ball Of Match")
      const ballMkt = marketNodes.find(
        (m) =>
          String(m.status || '').toUpperCase() === 'OPEN' &&
          /\b(\d+)(?:st|nd|rd|th)?\s*ball\s*(?:of\s*match)?/i.test(String(m.mname || ''))
      );
      if (ballMkt) {
        const bMatch = String(ballMkt.mname || '').match(/\b(\d+)(?:st|nd|rd|th)?\s*ball/i);
        if (bMatch) {
          const ballNum = Number(bMatch[1]);
          const ov = Math.floor((ballNum - 1) / 6);
          const bInOv = ((ballNum - 1) % 6) + 1;
          activeOver = `Ball ${ballNum} (Ov ${ov}.${bInOv})`;
          if (!statusText) statusText = activeOver;
        }
      }

      // Virtual Cricket / Fancy sections live inside marketNodes[].section[]
      const onlyOverLines: Array<{ over: number; label: string; team: string; no?: number; yes?: number; running: boolean }> = [];
      const projOverLines: Array<{ over: number; label: string; team: string; no?: number; yes?: number; running: boolean }> = [];
      for (const mk of marketNodes) {
        const secs = Array.isArray(mk?.section) ? mk.section : [];
        for (const sec of secs) {
          const nat = String(sec?.nat || sec?.name || '').trim();
          if (!nat) continue;
          const gst = String(sec?.gstatus || '').trim().toUpperCase();
          const isRun = gst.includes('BALL RUN');
          const oddsArr = Array.isArray(sec?.odds) ? sec.odds : [];
          const backObj = oddsArr.find((o: any) => String(o?.otype || '').toLowerCase() === 'back');
          const layObj = oddsArr.find((o: any) => String(o?.otype || '').toLowerCase() === 'lay');
          const yesNum = backObj && Number(backObj.odds) > 0 ? Number(backObj.odds) : undefined;
          const noNum = layObj && Number(layObj.odds) > 0 ? Number(layObj.odds) : undefined;

          const onlyM = nat.match(/^only\s+(\d+)\s+over\s+run\s*([a-z0-9\s]+?)(?:\s+adv)?$/i);
          if (onlyM) {
            onlyOverLines.push({
              over: Number(onlyM[1]),
              label: `Ov ${onlyM[1]}`,
              team: onlyM[2].trim().toUpperCase(),
              no: noNum,
              yes: yesNum,
              running: isRun,
            });
            continue;
          }
          const projM = nat.match(/^(\d+)\s+over\s+run\s*([a-z0-9\s]+?)(?:\s+adv)?$/i);
          if (projM) {
            projOverLines.push({
              over: Number(projM[1]),
              label: `${projM[1]} Ov`,
              team: projM[2].trim().toUpperCase(),
              no: noNum,
              yes: yesNum,
              running: isRun,
            });
          }
        }
      }
      onlyOverLines.sort((a, b) => a.over - b.over);
      projOverLines.sort((a, b) => a.over - b.over);

      const primaryOnly = onlyOverLines[0];
      const primaryProj = projOverLines.find((x) => x.yes || x.no) || projOverLines[0];
      if (primaryOnly) {
        if (!activeOver) activeOver = `Over ${primaryOnly.over}`;
        activeTeamHint = primaryOnly.team;
        if (primaryOnly.running) derivedBallRunning = true;
        if (primaryOnly.no && primaryOnly.yes) {
          sessionParts.push(`Ov ${primaryOnly.over}: ${primaryOnly.no}/${primaryOnly.yes}`);
        }
      }
      if (primaryProj) {
        if (!activeTeamHint) activeTeamHint = primaryProj.team;
        if (primaryProj.no && primaryProj.yes) {
          sessionParts.push(`${primaryProj.over} Ov Line: ${primaryProj.no}/${primaryProj.yes}`);
        }
      }
      const sessionLine = sessionParts.join(' · ');
      if (activeOver || sessionLine) {
        derivedHint = {
          label: activeOver || (isVirtualMatchServer ? 'VIRTUAL LIVE' : 'LIVE'),
          detail: sessionLine || (isVirtualMatchServer ? 'Live Virtual Markets Open' : 'Live Session Open'),
          badge: derivedBallRunning ? 'BALL RUNNING' : 'IN-PLAY',
          activeOver: activeOver || undefined,
          activeTeam: activeTeamHint || undefined,
          sessionLine: sessionLine || undefined,
          isBallRunning: derivedBallRunning,
        };
      }
    }
    const toss = pickAlphaStr('toss', 'spntoss', 'toss_info', 'toss_result');
    const venueParts = [String(p3Detail?.venue || '').trim(), String(p3Detail?.venueCity || '').trim()].filter(Boolean);
    const venue = venueParts.length > 0 ? venueParts.join(', ') : pickAlphaStr('venue', 'stadium', 'ground');
    let matchFormat = pickAlphaStr('matchFormat', 'match_format', 'format', 'matchType', 'match_type', 'gtype');
    if (
      /^(match\d*|game|live|sports|sport|fancy|fancy1|fancy2|bookmaker|match_odds|session|normal|oddeven|odd_even|meter|khado|khadda|toss|mini_bookmaker|open|active|suspended)$/i.test(
        matchFormat.trim()
      )
    ) {
      matchFormat = '';
    }
    const p3Gender = String(p3Detail?.gender || '').trim();
    if (p3Gender && matchFormat && !matchFormat.toLowerCase().includes(p3Gender.toLowerCase())) {
      const genderTitle = p3Gender.charAt(0).toUpperCase() + p3Gender.slice(1).toLowerCase();
      matchFormat = `${genderTitle} · ${matchFormat}`;
    }
    let totalOvers = pickStr('totalOvers', 'total_overs', 'maxOvers', 'max_overs', 'oversLimit', 'overs_limit');
    if (!totalOvers) {
      const slashOv = (activeScore || score1 || score2 || '').match(/\(\s*\d+(?:\.\d+)?\s*\/\s*(\d+)\s*\)/);
      if (slashOv?.[1]) totalOvers = slashOv[1];
      else if (/t20|twenty20/i.test(matchFormat)) totalOvers = '20';
      else if (/t10/i.test(matchFormat)) totalOvers = '10';
      else if (/odi|one\s*day/i.test(matchFormat)) totalOvers = '50';
    }
    if (battingSide === 2 && activeScore) {
      const actTuple = parseScoreTuple(activeScore);
      const tgtFromNeed = (statusText || hintText).match(/need\s+(\d+)\s+(?:runs?\s+)?from\s+(\d+)/i);
      if (!target && actTuple && tgtFromNeed?.[1]) {
        target = String(actTuple.runs + Number(tgtFromNeed[1]));
      }
      if (target && actTuple && totalOvers && /^\d+$/.test(totalOvers)) {
        const tgtNum = Number(target);
        const needRuns = Math.max(0, tgtNum - actTuple.runs);
        const wholeOv = Math.floor(actTuple.overs);
        const partBalls = Math.round((actTuple.overs - wholeOv) * 10);
        const bowledBalls = wholeOv * 6 + Math.min(5, Math.max(0, partBalls));
        const remBalls = Math.max(0, Number(totalOvers) * 6 - bowledBalls);
        if (!activeRrr && remBalls > 0 && needRuns > 0) {
          activeRrr = ((needRuns * 6) / remBalls).toFixed(2);
        }
        if ((!statusText || !/\bneed\b|\bwin\b|\bwon\b/i.test(statusText)) && activeTeam) {
          statusText = `${activeTeam} need ${needRuns} from ${remBalls}`;
        }
      }
    }

    let extras = pickStr('extras', 'extra', 'ex', 'extra_runs', 'extraRuns');
    if (!extras) {
      for (const r of roots) {
        if (r?.extras && typeof r.extras === 'object') {
          const ex = r.extras;
          const total = ex.total ?? ex.t ?? '';
          const parts = [
            ex.b || ex.byes ? `b${ex.b ?? ex.byes}` : '',
            ex.lb || ex.legByes || ex.leg_byes ? `lb${ex.lb ?? ex.legByes ?? ex.leg_byes}` : '',
            ex.w || ex.wd || ex.wides ? `w${ex.w ?? ex.wd ?? ex.wides}` : '',
            ex.nb || ex.noBalls || ex.no_balls ? `nb${ex.nb ?? ex.noBalls ?? ex.no_balls}` : '',
            ex.p || ex.penalty ? `p${ex.p ?? ex.penalty}` : '',
          ].filter(Boolean);
          if (total !== '' || parts.length > 0) {
            extras = `${total !== '' ? total : ''}${parts.length > 0 ? ` (${parts.join(' ')})` : ''}`.trim();
            break;
          }
        }
      }
    }

    const normalizeBallToken = (raw: any): string => {
      if (raw === null || raw === undefined) return '';
      if (typeof raw === 'object') {
        const disp = String(raw.display ?? raw.val ?? raw.text ?? raw.ball ?? raw.label ?? '').trim();
        const cat = String(raw.displayCategory || '').trim().toUpperCase();
        if (raw.isWicket || raw.is_wicket || raw.wicket === true || cat === 'WICKET') return 'W';
        if (disp) {
          const dispUp = disp.toUpperCase();
          if (dispUp === 'WICKET' || dispUp === 'OUT' || dispUp === 'WKT') return 'W';
          if (dispUp === 'DOT' || dispUp === '•' || dispUp === '.') return '0';
          return disp.slice(0, 5);
        }
        if (raw.isNoBall || raw.is_no_ball || raw.noBall === true || cat === 'NO_BALL') {
          const r = raw.run ?? raw.runs ?? '';
          return r && String(r) !== '0' ? `NB+${r}` : 'NB';
        }
        if (raw.isWide || raw.is_wide || raw.wide === true || cat === 'WIDE') {
          const r = raw.run ?? raw.runs ?? '';
          return r && String(r) !== '0' && String(r) !== '1' ? `WD+${r}` : 'WD';
        }
        return normalizeBallToken(raw.run ?? raw.runs ?? '');
      }
      const s = String(raw).trim();
      if (!s) return '';
      const up = s.toUpperCase();
      if (up === 'WICKET' || up === 'OUT' || up === 'WKT') return 'W';
      if (up === 'NO BALL' || up === 'NOBALL') return 'NB';
      if (up === 'WIDE' || up === 'WD') return 'WD';
      if (up === 'FOUR') return '4';
      if (up === 'SIX') return '6';
      if (up === 'DOT' || up === '•' || up === '.') return '0';
      return s.slice(0, 5);
    };

    const rawBalls =
      roots
        .map(
          (r) =>
            r?.balls ??
            r?.lastBalls ??
            r?.last_balls ??
            r?.recentBalls ??
            r?.recent_balls ??
            r?.this_over ??
            r?.current_over ??
            r?.last6 ??
            r?.all_balls ??
            r?.ball_by_ball ??
            r?.ballbyball
        )
        .find((b) => Array.isArray(b) || (typeof b === 'string' && b.trim().length > 0)) || null;
    const lastBalls: string[] = Array.isArray(rawBalls)
      ? rawBalls.map(normalizeBallToken).filter(Boolean).slice(-18)
      : typeof rawBalls === 'string'
      ? rawBalls
          .split(/[\s,|]+/)
          .map(normalizeBallToken)
          .filter(Boolean)
          .slice(-18)
      : [];

    const findArr = (...keys: string[]): any[] => {
      for (const r of roots) {
        for (const k of keys) {
          if (Array.isArray(r?.[k]) && r[k].length > 0) return r[k];
        }
      }
      return [];
    };

    const normalizeBat = (b: any, idx = 0) => {
      const rawName = String(
        b?.name ??
          b?.batsman_name ??
          b?.batsmanName ??
          b?.batter_name ??
          b?.batterName ??
          b?.player_name ??
          b?.playerName ??
          b?.player ??
          b?.bat_name ??
          b?.batName ??
          b?.bname ??
          b?.pname ??
          b?.p_name ??
          b?.fname ??
          b?.fullName ??
          b?.full_name ??
          b?.title ??
          b?.label ??
          b?.nat ??
          ''
      ).trim();
      const hasStar = rawName.endsWith('*');
      const dismissal = String(
        b?.dismissal ?? b?.out_text ?? b?.outText ?? b?.how_out ?? b?.howOut ?? b?.status ?? ''
      ).trim();
      const runsStr = String(b?.runs ?? b?.run ?? b?.r ?? b?.score ?? '0').trim();
      const ballsStr = String(b?.balls ?? b?.ball ?? b?.b ?? '0').trim();
      const rawSr = b?.sr ?? b?.strikeRate ?? b?.strike_rate ?? b?.strike_r ?? b?.srate;
      const computedSr =
        rawSr !== undefined && rawSr !== null && String(rawSr).trim() !== ''
          ? String(rawSr).trim()
          : Number(ballsStr) > 0
          ? ((Number(runsStr) * 100) / Number(ballsStr)).toFixed(1)
          : '0.0';
      const rawFours = b?.fours ?? b?.four ?? b?.f4 ?? b?.['4s'];
      const rawSixes = b?.sixes ?? b?.six ?? b?.s6 ?? b?.['6s'];
      return {
        name: rawName.replace(/\*+$/, '').trim(),
        runs: runsStr,
        balls: ballsStr,
        fours: rawFours !== undefined && rawFours !== null ? String(rawFours).trim() : '-',
        sixes: rawSixes !== undefined && rawSixes !== null ? String(rawSixes).trim() : '-',
        sr: computedSr,
        dismissal: dismissal && dismissal.toUpperCase() !== 'NULL' ? dismissal : undefined,
        isCaptain: Boolean(b?.isCaptain || b?.is_captain || b?.captain === true),
        isWk: Boolean(b?.isWk || b?.is_wk || b?.isWicketKeeper || b?.wicketKeeper === true || b?.wk === true),
        isStriker: Boolean(
          b?.onStrike ||
            b?.on_strike ||
            b?.isStriker ||
            b?.is_striker ||
            b?.striker === true ||
            hasStar
        ),
      };
    };
    const findArrLast = (...keys: string[]): any[] => {
      let best: any[] = [];
      for (const r of roots) {
        for (const k of keys) {
          if (Array.isArray(r?.[k]) && r[k].length > 0) best = r[k];
        }
      }
      return best;
    };
    const p3RawBatters =
      (Array.isArray(p3SportDetails?.batters) && p3SportDetails.batters.length > 0 && p3SportDetails.batters) ||
      (Array.isArray(p3SportDetails?.overCompleted?.batters) && p3SportDetails.overCompleted.batters.length > 0 && p3SportDetails.overCompleted.batters) ||
      (Array.isArray(p3SportDetails?.recentOvers) && p3SportDetails.recentOvers.length > 0
        ? p3SportDetails.recentOvers[p3SportDetails.recentOvers.length - 1]?.batters
        : null);
    let batsmen = (
      Array.isArray(p3RawBatters) && p3RawBatters.length > 0
        ? p3RawBatters
        : (battingSide === 2 ? findArrLast : findArr)(
            'batsmen',
            'batsman',
            'batters',
            'batting',
            'batting_players',
            'current_batsmen',
            'currentBatsmen',
            'on_crease',
            'onCrease',
            'active_batsmen',
            'batsman_list',
            'bat_list'
          )
    )
      .slice(0, 11)
      .map((b: any, i: number) => normalizeBat(b, i))
      .filter((b: any) => b.name);
    if (batsmen.length === 0) {
      for (const r of roots) {
        const pair = [
          r?.striker || r?.batter1 || r?.batsman1 || r?.bat1 || r?.p1 || r?.activeBatter1,
          r?.nonStriker || r?.non_striker || r?.batter2 || r?.batsman2 || r?.bat2 || r?.p2 || r?.activeBatter2,
        ].filter((x) => x && typeof x === 'object');
        if (pair.length > 0) {
          batsmen = pair.map((b, i) => normalizeBat(b, i)).filter((b) => b.name);
          if (batsmen.length > 0) break;
        }
      }
    }
    if (batsmen.length > 0 && !batsmen.some((b: any) => b.isStriker)) {
      batsmen[0].isStriker = true;
    }

    const normalizeBowl = (b: any) => {
      const figParts = typeof b?.figures === 'string' ? b.figures.split('-').map((x: string) => x.trim()) : [];
      const oversStr = String(b?.overs ?? b?.over ?? b?.o ?? b?.ov ?? figParts[0] ?? '0.0').trim();
      const maidensStr = String(b?.maidens ?? b?.maiden ?? b?.m ?? b?.md ?? figParts[1] ?? '0').trim();
      const runsStr = String(b?.runs ?? b?.run ?? b?.r ?? figParts[2] ?? '0').trim();
      const wicketsStr = String(b?.wickets ?? b?.wicket ?? b?.w ?? b?.wkt ?? figParts[3] ?? '0').trim();
      const rawEcon = b?.econ ?? b?.eco ?? b?.economy ?? b?.econ_rate ?? b?.er;
      let econStr = rawEcon !== undefined && rawEcon !== null && String(rawEcon).trim() !== '' ? String(rawEcon).trim() : '';
      if (!econStr) {
        const ovM = oversStr.match(/^(\d+)(?:\.(\d))?/);
        const totalOvDec = ovM ? Number(ovM[1]) + Math.min(5, Number(ovM[2] || 0)) / 6 : Number(b?.balls || 0) / 6;
        if (totalOvDec > 0 && Number.isFinite(Number(runsStr))) {
          econStr = (Number(runsStr) / totalOvDec).toFixed(2);
        } else {
          econStr = '0.00';
        }
      }
      return {
        name: String(
          b?.name ??
            b?.bowler_name ??
            b?.bowlerName ??
            b?.player_name ??
            b?.playerName ??
            b?.player ??
            b?.bowl_name ??
            b?.bowlName ??
            b?.bname ??
            b?.pname ??
            b?.p_name ??
            b?.fname ??
            b?.fullName ??
            b?.full_name ??
            b?.title ??
            b?.label ??
            b?.nat ??
            ''
        ).trim(),
        overs: oversStr,
        runs: runsStr,
        maidens: maidensStr,
        wickets: wicketsStr,
        econ: econStr,
      };
    };
    let bowlers = (battingSide === 2 ? findArrLast : findArr)(
      'bowlers',
      'bowler',
      'bowling',
      'bowling_players',
      'current_bowlers',
      'currentBowlers',
      'bowler_list',
      'bowl_list'
    )
      .slice(0, 8)
      .map(normalizeBowl)
      .filter((b) => b.name);
    if (bowlers.length === 0) {
      const p3BowlerCand =
        p3SportDetails?.bowler ||
        p3SportDetails?.overCompleted?.bowler ||
        (Array.isArray(p3SportDetails?.recentOvers) && p3SportDetails.recentOvers.length > 0
          ? p3SportDetails.recentOvers[p3SportDetails.recentOvers.length - 1]?.bowler
          : null);
      if (p3BowlerCand && typeof p3BowlerCand === 'object' && !Array.isArray(p3BowlerCand)) {
        const single = normalizeBowl(p3BowlerCand);
        if (single.name) bowlers = [single];
      }
    }
    if (bowlers.length === 0) {
      for (const r of roots) {
        const candidate = r?.bowler || r?.current_bowler || r?.currentBowler || r?.bowler1 || r?.bowl || r?.activeBowler;
        if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
          const single = normalizeBowl(candidate);
          if (single.name) {
            bowlers = [single];
            break;
          }
        }
      }
    }

    const rawComm = findArr('commentary', 'ball_by_ball', 'ballByBall', 'ball_commentary', 'comm', 'events', 'ball_log', 'updates');
    const commentary: Array<{ score?: string; over?: string; text: string; isWicket?: boolean; isBoundary?: boolean; isDivider?: boolean }> = [];
    if (p3SportDetails?.commentary && typeof p3SportDetails.commentary === 'object' && !Array.isArray(p3SportDetails.commentary)) {
      const cText = String(p3SportDetails.commentary.text || p3SportDetails.commentary.message || '').trim();
      if (cText) {
        commentary.push({
          score: activeScore || undefined,
          text: cText,
          isWicket: Boolean(p3SportDetails?.isWicket || /\b(OUT|WICKET|CAUGHT|BOWLED|LBW|RUN\s*OUT|STUMPED)\b/i.test(cText)),
          isBoundary: Boolean(p3SportDetails?.isBoundary || /\b(FOUR|SIX|4\s*RUNS|6\s*RUNS)\b/i.test(cText)),
        });
      }
    }
    for (const entry of rawComm.slice(0, 30)) {
      if (typeof entry === 'string' && entry.trim()) {
        const t = entry.trim();
        commentary.push({
          text: t,
          isWicket: /\b(OUT|WICKET|CAUGHT|BOWLED|LBW|RUN\s*OUT|STUMPED)\b/i.test(t),
          isBoundary: /\b(FOUR|SIX|4\s*RUNS|6\s*RUNS)\b/i.test(t),
          isDivider: /\b(PLAY\s*RESUMES|WAITING\s*ON\s*THIRD|STRATEGIC\s*TIMEOUT|DRINKS|OVER\s*COMPLETE)\b/i.test(t),
        });
      } else if (entry && typeof entry === 'object') {
        const text = String(entry.text ?? entry.commentary ?? entry.desc ?? entry.description ?? entry.msg ?? entry.message ?? entry.event ?? '').trim();
        if (!text) continue;
        const ov = String(entry.over ?? entry.ov ?? entry.ball ?? '').trim();
        const scVal = String(entry.score ?? entry.sc ?? '').trim();
        commentary.push({
          score: scVal || undefined,
          over: ov || undefined,
          text,
          isWicket: Boolean(entry.isWicket || entry.is_wicket || /\b(OUT|WICKET|CAUGHT|BOWLED|LBW|RUN\s*OUT|STUMPED)\b/i.test(text)),
          isBoundary: Boolean(entry.isBoundary || /\b(FOUR|SIX|4\s*RUNS|6\s*RUNS)\b/i.test(text)),
          isDivider: Boolean(entry.isDivider || /\b(PLAY\s*RESUMES|WAITING\s*ON\s*THIRD|STRATEGIC\s*TIMEOUT|DRINKS)\b/i.test(text)),
        });
      }
    }

    const partnership = pickStr('partnership', 'current_partnership', 'spnpartnership', 'pship');
    const lastWicket = pickStr('lastWicket', 'last_wicket', 'lastWkt', 'last_wkt', 'fow', 'fall_of_wicket');

    const computeOverRuns = (balls: string[]): number => {
      let total = 0;
      for (const tk of balls) {
        const up = tk.toUpperCase();
        if (/^[0-6]$/.test(up)) total += Number(up);
        else if (up.startsWith('NB+') || up.startsWith('WD+')) {
          const extraNum = Number(up.split('+')[1] || 0);
          total += 1 + (Number.isFinite(extraNum) ? extraNum : 0);
        } else if (up === 'NB' || up === 'WD') total += 1;
        else {
          const m = up.match(/(\d+)/);
          if (m) total += Number(m[1]);
        }
      }
      return total;
    };

    const isExtraDeliveryToken = (tk: string): boolean => {
      const up = tk.trim().toUpperCase();
      return up.startsWith('WD') || up.startsWith('NB');
    };
    const countLegalBalls = (balls: string[]): number =>
      balls.reduce((acc, tk) => (tk && !isExtraDeliveryToken(tk) ? acc + 1 : acc), 0);
    const parseOverNum = (ov: any): number => {
      const raw = ov?.overNumber ?? ov?.over_number ?? ov?.over ?? ov?.ov ?? ov?.num ?? ov?.label ?? ov?.title ?? '';
      if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
      const s = String(raw).trim();
      const m = s.match(/(\d+(?:\.\d+)?)/);
      return m ? Number(m[1]) : NaN;
    };

    // Parse over-by-over ball groups from ALL structured sources (including overCompleted & currentOver!)
    const p3RawOversArr = Array.isArray(p3SportDetails?.recentOvers) ? p3SportDetails.recentOvers : [];
    const candidateOverObjs: any[] = [...p3RawOversArr];
    if (p3SportDetails?.overCompleted && typeof p3SportDetails.overCompleted === 'object') {
      candidateOverObjs.push(p3SportDetails.overCompleted);
    }
    for (const curCand of [
      p3SportDetails?.currentOver,
      p3SportDetails?.curOver,
      p3SportDetails?.thisOver,
      p3SportDetails?.liveOver,
    ]) {
      if (curCand && typeof curCand === 'object' && !Array.isArray(curCand)) {
        candidateOverObjs.push(curCand);
      }
    }
    for (const r of roots) {
      for (const arrKey of ['overHistory', 'over_history', 'oversList', 'overs_list', 'recentOvers', 'recent_overs']) {
        if (Array.isArray(r?.[arrKey]) && r[arrKey].length > 0) {
          for (const item of r[arrKey]) {
            if (item && typeof item === 'object') candidateOverObjs.push(item);
          }
        }
      }
      for (const singleKey of ['overCompleted', 'currentOver', 'curOver', 'thisOver', 'liveOver']) {
        const val = r?.[singleKey];
        if (val && typeof val === 'object' && !Array.isArray(val) && (val.balls || val.over !== undefined || val.overNumber !== undefined)) {
          candidateOverObjs.push(val);
        }
      }
    }

    // Deduplicate overs by numeric over index (keeping the entry with the most ball tokens!)
    const dedupOversMap = new Map<string, { num: number; label: string; runs?: number; balls: string[]; raw: any; completed: boolean }>();
    for (const ov of candidateOverObjs) {
      if (!ov || typeof ov !== 'object') continue;
      const ballsList = Array.isArray(ov.balls)
        ? ov.balls.map(normalizeBallToken).filter(Boolean)
        : typeof ov.balls === 'string'
        ? ov.balls.split(/[\s,|]+/).map(normalizeBallToken).filter(Boolean)
        : [];
      if (ballsList.length === 0) continue;
      const num = parseOverNum(ov);
      const rawLabel = String(ov.over ?? ov.overNumber ?? ov.over_number ?? ov.ov ?? ov.num ?? ov.label ?? ov.title ?? '').trim();
      const label = Number.isFinite(num)
        ? `Ov ${Math.floor(num) === num ? num : num}`
        : rawLabel
        ? /^ov/i.test(rawLabel)
          ? rawLabel.replace(/^over\s*/i, 'Ov ')
          : `Ov ${rawLabel}`
        : `Ov ${dedupOversMap.size + 1}`;
      const key = Number.isFinite(num) ? `n:${Math.floor(num)}` : `l:${label.toLowerCase()}`;
      const runsVal = ov.runs ?? ov.total ?? ov.overRuns;
      const runs = runsVal !== undefined && Number.isFinite(Number(runsVal)) ? Number(runsVal) : computeOverRuns(ballsList);
      const completed = Boolean(ov.completed === true || ov.isCompleted === true || countLegalBalls(ballsList) >= 6);
      const existing = dedupOversMap.get(key);
      if (!existing || ballsList.length > existing.balls.length || (ballsList.length === existing.balls.length && completed && !existing.completed)) {
        dedupOversMap.set(key, {
          num: Number.isFinite(num) ? num : existing?.num ?? dedupOversMap.size + 1,
          label,
          runs,
          balls: ballsList,
          raw: ov,
          completed,
        });
      }
    }

    const allSortedOversAsc = [...dedupOversMap.values()]
      .sort((a, b) => a.num - b.num)
      .map((entry) => entry.raw);
    const overGroups: Array<{ over: string; runs?: number; balls: string[]; completed?: boolean }> = [...dedupOversMap.values()]
      .sort((a, b) => b.num - a.num)
      .slice(0, 4)
      .map((entry) => ({
        over: entry.label,
        runs: entry.runs,
        balls: entry.balls,
        completed: entry.completed,
      }));

    // If provider-3 omitted commentary array, populate over-by-over ball feed items (newest first)
    if (commentary.length <= 1 && dedupOversMap.size > 0) {
      const sortedDesc = [...dedupOversMap.values()].sort((a, b) => b.num - a.num).slice(0, 12);
      for (const entry of sortedDesc) {
        const bwlName = String(entry.raw?.bowler?.name || '').trim();
        const cumSc =
          entry.raw?.cumulativeRuns !== undefined
            ? `${entry.raw.cumulativeRuns}${entry.raw?.cumulativeWickets !== undefined ? `/${entry.raw.cumulativeWickets}` : ''}`
            : undefined;
        const hasW = entry.balls.some((t: string) => t.toUpperCase() === 'W');
        const hasBnd = entry.balls.some((t: string) => t === '4' || t === '6');
        commentary.push({
          score: cumSc,
          over: entry.label.toUpperCase(),
          text: `${bwlName ? `${bwlName}: ` : ''}${entry.balls.join(' · ')} (${entry.runs ?? computeOverRuns(entry.balls)} runs)${entry.completed ? ' • END OF OVER' : ''}`,
          isWicket: hasW,
          isBoundary: !hasW && hasBnd,
        });
      }
    }

    // Legal-ball-aware fallback grouping when upstream only sends a flat lastBalls array
    if (overGroups.length === 0 && lastBalls.length > 0) {
      const ovNumMatch = (activeScore || score1 || score2 || '').match(/\((\d+)(?:\.(\d+))?/);
      const completedOv = ovNumMatch ? Math.max(0, Number(ovNumMatch[1])) : 0;
      const ballsInCur = ovNumMatch && ovNumMatch[2] ? Math.min(5, Math.max(0, Number(ovNumMatch[2]))) : 0;
      const currentOvNum = ballsInCur > 0 ? completedOv + 1 : Math.max(1, completedOv);

      let cursor = lastBalls.length;
      const takeOverChunk = (targetLegalBalls: number): string[] => {
        const chunk: string[] = [];
        let legal = 0;
        while (cursor > 0 && legal < targetLegalBalls) {
          const tk = lastBalls[cursor - 1];
          chunk.unshift(tk);
          if (tk && !isExtraDeliveryToken(tk)) legal += 1;
          cursor -= 1;
        }
        // Attach any trailing leading extra deliveries belonging to the start of the same over
        while (cursor > 0 && isExtraDeliveryToken(lastBalls[cursor - 1])) {
          chunk.unshift(lastBalls[cursor - 1]);
          cursor -= 1;
        }
        return chunk;
      };

      if (ballsInCur > 0 && cursor > 0) {
        const curChunk = takeOverChunk(ballsInCur);
        if (curChunk.length > 0) {
          overGroups.push({
            over: `Ov ${currentOvNum}`,
            runs: computeOverRuns(curChunk),
            balls: curChunk,
            completed: false,
          });
        }
      }
      let backIdx = ballsInCur > 0 ? 1 : 0;
      while (cursor > 0 && overGroups.length < 4) {
        const chunk = takeOverChunk(6);
        if (chunk.length > 0) {
          const labelNum = Math.max(1, currentOvNum - backIdx);
          overGroups.push({
            over: `Ov ${labelNum}`,
            runs: computeOverRuns(chunk),
            balls: chunk,
            completed: countLegalBalls(chunk) >= 6,
          });
        }
        backIdx += 1;
      }
    }

    // Parse live score tuple to sync real-time in-progress over & ball events with top score
    const liveScoreStr = String(activeScore || (battingSide === 2 ? score2 : score1) || score2 || score1 || '').trim();
    const liveScMatch = liveScoreStr.match(/(\d+)\s*\/\s*(\d+)(?:\s*\((\d+)(?:\.(\d+))?)?/);
    const curRuns = liveScMatch ? Number(liveScMatch[1]) : NaN;
    const curWkts = liveScMatch ? Number(liveScMatch[2]) : NaN;
    const curCompletedOv = liveScMatch && liveScMatch[3] !== undefined ? Math.max(0, Number(liveScMatch[3])) : NaN;
    const curBallsInOv = liveScMatch && liveScMatch[4] !== undefined ? Math.min(5, Math.max(0, Number(liveScMatch[4]))) : 0;
    const curLegalBalls = Number.isFinite(curCompletedOv) ? curCompletedOv * 6 + curBallsInOv : NaN;
    const curOverNum = Number.isFinite(curCompletedOv) ? (curBallsInOv > 0 ? curCompletedOv + 1 : Math.max(1, curCompletedOv)) : NaN;

    // Detect live ball-running / ball-in-air / play-resumes / umpire / dismissal events
    const p3CommObj =
      p3SportDetails?.commentary && typeof p3SportDetails.commentary === 'object'
        ? p3SportDetails.commentary
        : null;
    const p3CommTxt = String(p3CommObj?.text || p3CommObj?.message || '').trim();
    const p3EventTxt = String(
      p3SportDetails?.ballStatus ||
        p3SportDetails?.ballState ||
        p3SportDetails?.liveEvent ||
        p3SportDetails?.event ||
        p3SportDetails?.eventName ||
        p3SportDetails?.eventType ||
        p3SportDetails?.currentEvent ||
        p3SportDetails?.lastEvent ||
        p3SportDetails?.umpireStatus ||
        ''
    ).trim();
    const extraRootEventTxt = roots
      .map((r) =>
        String(
          r?.spnballrunningstatus ||
            r?.ballState ||
            r?.liveEvent ||
            r?.liveStatus ||
            r?.ticker ||
            r?.rem ||
            r?.remark ||
            ''
        ).trim()
      )
      .filter((s) => s && s.length <= 90)
      .slice(0, 3)
      .join(' | ');
    const latestOverBallObj = (() => {
      if (allSortedOversAsc.length === 0) return null;
      const lastOv = allSortedOversAsc[allSortedOversAsc.length - 1];
      const bArr = Array.isArray(lastOv?.balls) ? lastOv.balls : [];
      const lb = bArr.length > 0 ? bArr[bArr.length - 1] : null;
      return lb && typeof lb === 'object' ? lb : null;
    })();
    const latestCommTxt = p3CommTxt || (commentary.length > 0 ? commentary[0].text : '');
    const latestBallRawDesc = latestOverBallObj
      ? String(
          latestOverBallObj.dismissal ||
            latestOverBallObj.display ||
            latestOverBallObj.displayCategory ||
            latestOverBallObj.text ||
            latestOverBallObj.event ||
            ''
        ).trim()
      : '';

    const liveStatusOnlyTxt = [ballStatusRaw, p3EventTxt, extraRootEventTxt, statusText]
      .filter(Boolean)
      .join(' | ')
      .toUpperCase();
    const combinedBallTxt = [liveStatusOnlyTxt, latestBallRawDesc]
      .filter(Boolean)
      .join(' | ')
      .toUpperCase();
    const combinedWithCommTxt = [combinedBallTxt, latestCommTxt.slice(0, 140).toUpperCase()]
      .filter(Boolean)
      .join(' | ');

    const gmidKey = String(opts?.gmid || '').trim();
    let tracker = gmidKey ? diamondLiveBallTracker.get(gmidKey) : undefined;
    if (gmidKey && Number.isFinite(curRuns) && Number.isFinite(curWkts) && Number.isFinite(curLegalBalls)) {
      if (!tracker || tracker.battingSide !== battingSide || curLegalBalls + 6 < tracker.legalBalls || curRuns + 10 < tracker.runs) {
        tracker = {
          battingSide,
          runs: curRuns,
          wkts: curWkts,
          legalBalls: curLegalBalls,
          overNum: curOverNum,
          balls: [],
          lastEventLabel: '',
          lastEventKind: '',
          lastEventTok: '',
          lastChangedAt: Date.now(),
        };
        if (diamondLiveBallTracker.size > 500) {
          const oldestT = diamondLiveBallTracker.keys().next().value;
          if (oldestT) diamondLiveBallTracker.delete(oldestT);
        }
        diamondLiveBallTracker.set(gmidKey, tracker);
      } else if (curRuns !== tracker.runs || curWkts !== tracker.wkts || curLegalBalls !== tracker.legalBalls) {
        const dRuns = Math.max(0, curRuns - tracker.runs);
        const dWkts = Math.max(0, curWkts - tracker.wkts);
        const dLegal = Math.max(0, curLegalBalls - tracker.legalBalls);
        if (curOverNum !== tracker.overNum && dLegal <= 1) {
          tracker.overNum = curOverNum;
          tracker.balls = [];
        }
        let tok = '';
        let lbl = '';
        let kind = '';
        if (dWkts > 0) {
          tok = 'W';
          lbl = /\b(CAUGHT|C\s*&\s*B|LBW|RUN\s*OUT|STUMPED|BOWLED|HIT\s*WICKET)\b/i.test(combinedWithCommTxt)
            ? (() => {
                if (/\b(CAUGHT\s*&\s*BOWLED|C\s*&\s*B)\b/i.test(combinedWithCommTxt)) return 'CAUGHT & BOWLED';
                if (/\b(CAUGHT|CATCH\s*OUT)\b/i.test(combinedWithCommTxt)) return 'CAUGHT OUT';
                if (/\bLBW\b/i.test(combinedWithCommTxt)) return 'LBW OUT';
                if (/\bRUN\s*OUT\b/i.test(combinedWithCommTxt)) return 'RUN OUT';
                if (/\bSTUMPED\b/i.test(combinedWithCommTxt)) return 'STUMPED';
                if (/\bHIT\s*WICKET\b/i.test(combinedWithCommTxt)) return 'HIT WICKET';
                if (/\bBOWLED\b/i.test(combinedWithCommTxt)) return 'BOWLED OUT';
                return 'WICKET!';
              })()
            : 'WICKET!';
          kind = 'wicket';
        } else if (dLegal === 0 && dRuns > 0) {
          const isNb = /\b(NO\s*BALL|\bNB\b)\b/i.test(liveStatusOnlyTxt);
          tok = isNb ? (dRuns > 1 ? `NB+${dRuns - 1}` : 'NB') : dRuns > 1 ? `WD+${dRuns - 1}` : 'WD';
          lbl = isNb ? (dRuns > 1 ? `NO BALL (${tok})` : 'NO BALL') : dRuns > 1 ? `WIDE (${tok})` : 'WIDE BALL';
          kind = isNb ? 'noball' : 'wide';
        } else if (dLegal === 1 && dRuns === 6) {
          tok = '6';
          lbl = 'SIX • 6';
          kind = 'six';
        } else if (dLegal === 1 && dRuns === 4) {
          tok = '4';
          lbl = 'FOUR • 4';
          kind = 'four';
        } else if (dLegal === 1 && dRuns > 0) {
          tok = String(dRuns);
          lbl = `${dRuns} ${dRuns === 1 ? 'RUN' : 'RUNS'}`;
          kind = 'runs';
        } else if (dLegal === 1 && dRuns === 0) {
          tok = '0';
          lbl = 'DOT • 0';
          kind = 'dot';
        } else if (dLegal > 1 && dRuns > 0) {
          lbl = `+${dRuns} ${dRuns === 1 ? 'RUN' : 'RUNS'}`;
          kind = 'runs';
        }
        if (tok && tracker.balls.length < 12 && (dLegal === 1 || (dLegal === 0 && dRuns > 0))) {
          tracker.balls.push(tok);
        }
        tracker.runs = curRuns;
        tracker.wkts = curWkts;
        tracker.legalBalls = curLegalBalls;
        tracker.overNum = curOverNum;
        if (lbl) {
          tracker.lastEventLabel = lbl;
          tracker.lastEventKind = kind;
          tracker.lastEventTok = tok;
          tracker.lastChangedAt = Date.now();
        }
      }
    }

    // If live score is inside an in-progress over (e.g. 10.4 -> Ov 11) and upstream recentOvers only has completed Ov 10, prepend live Ov 11!
    const topOverNum = overGroups.length > 0 ? parseOverNum({ label: overGroups[0].over }) : NaN;
    const isOverGroupsBehindLive =
      Number.isFinite(curOverNum) && curBallsInOv > 0 && (!Number.isFinite(topOverNum) || Math.floor(topOverNum) < curOverNum);
    if (isOverGroupsBehindLive) {
      const liveOvBalls = tracker && tracker.overNum === curOverNum && tracker.balls.length > 0 ? [...tracker.balls] : [];
      overGroups.unshift({
        over: `Ov ${curOverNum}`,
        runs: liveOvBalls.length > 0 ? computeOverRuns(liveOvBalls) : undefined,
        balls: liveOvBalls,
        completed: false,
      });
      if (overGroups.length > 4) overGroups.pop();
    }

    const latestOverBallToken =
      overGroups.length > 0 && overGroups[0].balls.length > 0
        ? overGroups[0].balls[overGroups[0].balls.length - 1]
        : '';

    const isBallInAir = Boolean(
      p3SportDetails?.isBallAir === true ||
        p3SportDetails?.ballInAir === true ||
        p3SportDetails?.ballAir === true ||
        /\b(BALL\s*(?:IN\s*(?:THE\s*)?)?AIR|BALLAIR|SKIED|LOFTED|HIGH\s+IN\s+THE\s+AIR)\b/i.test(liveStatusOnlyTxt)
    );
    const isPlayResumes = Boolean(
      /\b(PLAY\s*RESUMES?|MATCH\s*RESUMES?|GAME\s*RESUMES?|BACK\s*LIVE)\b/i.test(liveStatusOnlyTxt)
    );
    const isAppeal = Boolean(
      /\b(APPEAL|HOWZAT|LOUD\s+APPEAL|LBW\s+APPEAL)\b/i.test(liveStatusOnlyTxt)
    );
    const isBallRunningFlag = Boolean(
      p3SportDetails?.isBallRunning === true ||
        p3SportDetails?.ballRunning === true ||
        roots.some(
          (r) =>
            r?.isBallRunning === true ||
            r?.ball_running === true ||
            r?.ballRunning === true ||
            /BALL\s*(RUN(?:NING)?|CHALU|START)/i.test(String(r?.spnballrunningstatus || ''))
        ) ||
        /\b(BALL\s*RUN(?:NING)?|BALL\s*CHALU|BALL\s*START|BOWLER\s*RUN(?:NING)?|BOWLER\s*STOP|DELIVERY)\b/i.test(liveStatusOnlyTxt)
    );
    const isThirdUmpire = Boolean(
      p3SportDetails?.isThirdUmpire === true ||
        p3SportDetails?.umpireReview === true ||
        /\b(3RD\s*UMPIRE|THIRD\s*UMPIRE|TV\s*UMPIRE|DECISION\s*PENDING|UMPIRE\s*REVIEW|DRS|REFERRED\s+TO|WAITING\s+ON\s+THIRD|PLAYER\s+REVIEW)\b/i.test(
          combinedWithCommTxt
        )
    );
    const isBreakStatus =
      /\b(INNINGS\s*BREAK|STRATEGIC\s*TIMEOUT|TIMEOUT|DRINKS|RAIN\s*DELAY|BAD\s*LIGHT|MATCH\s*DELAYED|PLAY\s*SUSPENDED|STUMPS|LUNCH|TEA\s*BREAK|TOSS\s*DELAYED|WET\s*OUTFIELD)\b/i.test(
        liveStatusOnlyTxt
      ) || Boolean(p3InningsBreak);

    const parseBreakLabel = (txt: string): string => {
      if (/INNINGS\s*BREAK/i.test(txt) || p3InningsBreak) return 'INNINGS BREAK';
      if (/STRATEGIC\s*TIMEOUT/i.test(txt)) return 'TIMEOUT';
      if (/DRINKS/i.test(txt)) return 'DRINKS BREAK';
      if (/RAIN/i.test(txt)) return 'RAIN DELAY';
      if (/BAD\s*LIGHT/i.test(txt)) return 'BAD LIGHT';
      if (/LUNCH/i.test(txt)) return 'LUNCH';
      if (/TEA/i.test(txt)) return 'TEA BREAK';
      if (/STUMPS/i.test(txt)) return 'STUMPS';
      if (/TIMEOUT/i.test(txt)) return 'TIMEOUT';
      return 'DELAYED';
    };

    const parseDismissalLabel = (txt: string): string => {
      if (/\b(CAUGHT\s*&\s*BOWLED|C\s*&\s*B|CAUGHT\s+AND\s+BOWLED)\b/i.test(txt)) return 'CAUGHT & BOWLED';
      if (/\b(CAUGHT|C\s+[A-Z]|CATCH\s*OUT)\b/i.test(txt)) return 'CAUGHT OUT';
      if (/\bLBW\b/i.test(txt)) return 'LBW OUT';
      if (/\bRUN\s*OUT\b/i.test(txt)) return 'RUN OUT';
      if (/\bSTUMPED|\bST\s+[A-Z]/i.test(txt)) return 'STUMPED';
      if (/\bHIT\s*WICKET\b/i.test(txt)) return 'HIT WICKET';
      if (/\bBOWLED\b/i.test(txt)) return 'BOWLED OUT';
      return 'WICKET!';
    };

    let ballRunning = isBallRunningFlag;
    let ballDecision = '';
    let ballEventLabel = '';
    let ballEventKind = '';

    const hasFreshTrackerEvt = Boolean(
      tracker &&
        tracker.lastEventLabel &&
        tracker.overNum === curOverNum &&
        Date.now() - tracker.lastChangedAt < 90000
    );

    if (isThirdUmpire) {
      ballRunning = false;
      ballDecision = '3RD';
      ballEventLabel = 'THIRD UMPIRE';
      ballEventKind = 'third_umpire';
    } else if (isBallInAir) {
      ballRunning = false;
      ballDecision = 'AIR';
      ballEventLabel = 'BALL IN AIR';
      ballEventKind = 'ball_air';
    } else if (isBallRunningFlag) {
      ballDecision = '';
      ballEventLabel = 'BALL RUNNING';
      ballEventKind = 'running';
    } else if (isPlayResumes) {
      ballDecision = 'RESUME';
      ballEventLabel = 'PLAY RESUMES';
      ballEventKind = 'play_resume';
    } else if (isAppeal) {
      ballDecision = 'APPEAL';
      ballEventLabel = 'APPEAL!';
      ballEventKind = 'appeal';
    } else if (/\bNOT\s*OUT\b/i.test(liveStatusOnlyTxt) && !/\bOUT\b/i.test(liveStatusOnlyTxt.replace(/NOT\s*OUT/gi, ''))) {
      ballDecision = 'NOT OUT';
      ballEventLabel = 'NOT OUT';
      ballEventKind = 'not_out';
    } else if (/\bFREE\s*HIT\b/i.test(combinedWithCommTxt) || p3SportDetails?.isFreeHit === true) {
      ballDecision = 'FH';
      ballEventLabel = 'FREE HIT';
      ballEventKind = 'free_hit';
    } else if (isBreakStatus) {
      ballEventLabel = parseBreakLabel(liveStatusOnlyTxt);
      ballDecision = ballEventLabel;
      ballEventKind = 'break';
    } else if (
      p3SportDetails?.isWicket === true ||
      /\b(WICKET|OUT|CAUGHT|BOWLED|LBW|RUN\s*OUT|STUMPED|HIT\s*WICKET|WKT)\b/i.test(ballStatusRaw || p3EventTxt)
    ) {
      const wktSrc = [ballStatusRaw, p3EventTxt, latestCommTxt].filter(Boolean).join(' ');
      ballDecision = 'W';
      ballEventLabel = parseDismissalLabel(wktSrc);
      ballEventKind = 'wicket';
    } else if (
      p3SportDetails?.isNoBall === true ||
      /\b(NO\s*BALL|\bNB\b)\b/i.test(ballStatusRaw || p3EventTxt)
    ) {
      const nbTok = /^NB/i.test(latestOverBallToken) ? latestOverBallToken.toUpperCase() : 'NB';
      ballDecision = nbTok;
      ballEventLabel = nbTok === 'NB' ? 'NO BALL' : `NO BALL (${nbTok})`;
      ballEventKind = 'noball';
    } else if (
      p3SportDetails?.isWide === true ||
      /\b(WIDE|\bWD\b)\b/i.test(ballStatusRaw || p3EventTxt)
    ) {
      const wdTok = /^WD/i.test(latestOverBallToken) ? latestOverBallToken.toUpperCase() : 'WD';
      ballDecision = wdTok;
      ballEventLabel = wdTok === 'WD' ? 'WIDE BALL' : `WIDE (${wdTok})`;
      ballEventKind = 'wide';
    } else if (
      p3SportDetails?.isSix === true ||
      /\b(SIX|6\s*RUNS?|^6$)\b/i.test(ballStatusRaw || p3EventTxt)
    ) {
      ballDecision = '6';
      ballEventLabel = 'SIX • 6';
      ballEventKind = 'six';
    } else if (
      p3SportDetails?.isFour === true ||
      /\b(FOUR|4\s*RUNS?|^4$)\b/i.test(ballStatusRaw || p3EventTxt)
    ) {
      ballDecision = '4';
      ballEventLabel = 'FOUR • 4';
      ballEventKind = 'four';
    } else if (/\bOVER\s*COMPLETE\b|\bEND\s*OF\s*OVER\b/i.test(liveStatusOnlyTxt)) {
      ballDecision = 'OVER';
      ballEventLabel = 'OVER COMPLETE';
      ballEventKind = 'over';
    } else if (hasFreshTrackerEvt && tracker) {
      // Real-time delta event from the live score itself (e.g. instant 4, 6, W, 1, 2, 0 on Ov 11!)
      ballDecision = tracker.lastEventTok || '';
      ballEventLabel = tracker.lastEventLabel;
      ballEventKind = tracker.lastEventKind;
    } else if (ballStatusRaw) {
      const up = ballStatusRaw.trim().toUpperCase();
      if (/^([0-6])$/.test(up)) ballDecision = up;
      else if (/(LEG\s*BYE|\bLB\b)/.test(up)) {
        ballDecision = 'LB';
        ballEventLabel = 'LEG BYE';
        ballEventKind = 'runs';
      } else if (/(\bBYE\b|\bB\b)/.test(up)) {
        ballDecision = 'B';
        ballEventLabel = 'BYE';
        ballEventKind = 'runs';
      } else if (/^([1-5])\s*RUN/.test(up)) ballDecision = up.match(/^([1-5])/)?.[1] || '';
      else if (/DOT|NO\s*RUN/.test(up)) ballDecision = '0';
      else if (up.length <= 20) {
        ballDecision = up;
        ballEventLabel = up;
      }
    }

    // When an over just finished (6+ legal balls & score is on a .0 over boundary) and no live ball/wicket/boundary is active, show OVER COMPLETE
    const atCompletedOverBoundary = Boolean(
      !ballRunning &&
        !ballDecision &&
        overGroups.length > 0 &&
        overGroups[0].completed &&
        /\(\s*\d+(?:\.0)?\s*(?:\/|\)|$)/.test(liveScoreStr)
    );
    if (atCompletedOverBoundary) {
      ballDecision = 'OVER';
      ballEventLabel = 'OVER COMPLETE';
      ballEventKind = 'over';
    }

    // ONLY fall back to overGroups[0]'s last ball if it is NOT strictly behind the live current over!
    const newestBallTok = (
      !isOverGroupsBehindLive && latestOverBallToken
        ? latestOverBallToken
        : !isOverGroupsBehindLive && lastBalls.length > 0
        ? lastBalls[lastBalls.length - 1]
        : ''
    )
      .trim()
      .toUpperCase();
    if (!ballRunning && !ballDecision && newestBallTok) {
      ballDecision = newestBallTok;
    }
    if (!ballEventLabel && ballDecision) {
      const dUp = ballDecision.toUpperCase();
      if (dUp === 'W') {
        ballEventLabel = parseDismissalLabel([latestBallRawDesc, latestCommTxt].filter(Boolean).join(' '));
        ballEventKind = 'wicket';
      } else if (dUp.startsWith('NB')) {
        ballEventLabel = dUp === 'NB' ? 'NO BALL' : `NO BALL (${dUp})`;
        ballEventKind = 'noball';
      } else if (dUp.startsWith('WD')) {
        ballEventLabel = dUp === 'WD' ? 'WIDE BALL' : `WIDE (${dUp})`;
        ballEventKind = 'wide';
      } else if (dUp === '6') {
        ballEventLabel = 'SIX • 6';
        ballEventKind = 'six';
      } else if (dUp === '4') {
        ballEventLabel = 'FOUR • 4';
        ballEventKind = 'four';
      } else if (dUp === 'LB') {
        ballEventLabel = 'LEG BYE';
        ballEventKind = 'runs';
      } else if (dUp === 'B') {
        ballEventLabel = 'BYE';
        ballEventKind = 'runs';
      } else if (/^[1-35]$/.test(dUp)) {
        ballEventLabel = `${dUp} ${dUp === '1' ? 'RUN' : 'RUNS'}`;
        ballEventKind = 'runs';
      } else if (dUp === '0' || dUp === 'DOT') {
        ballEventLabel = 'DOT • 0';
        ballEventKind = 'dot';
      } else {
        ballEventLabel = dUp;
      }
    }

    // Fallback: detect score-like strings like "145/3 (16.2)" in any root field if still empty
    if (!score1 && !score2 && !statusText) {
      for (const r of roots) {
        for (const [k, v] of Object.entries(r)) {
          if (typeof v !== 'string') continue;
          if (/id|url|key|time|date|logo|icon|img|token/i.test(k)) continue;
          if (/\b\d{1,3}\s*\/\s*\d{1,2}\b/.test(v) || /\b\d+\.\d\s*ov/i.test(v)) {
            statusText = v.trim();
            break;
          }
        }
        if (statusText) break;
      }
    }

    const summaryParts = [
      team1 || score1 ? [team1, score1].filter(Boolean).join(' ') : '',
      team2 || score2 ? [team2, score2].filter(Boolean).join(' ') : '',
      statusText,
    ].filter(Boolean);
    const summaryText = summaryParts.join(' · ') || undefined;

    // Smart heuristic fallback: scan any array or keyed object in roots for batter-like or bowler-like objects if still empty
    if (batsmen.length === 0) {
      for (const r of roots) {
        for (const val of Object.values(r)) {
          if (Array.isArray(val) && val.length > 0) {
            const first = val[0];
            if (
              first &&
              typeof first === 'object' &&
              (first.name || first.batsman_name || first.bat_name || first.player || first.player_name || first.pname || first.fname || first.fullName) &&
              (first.runs !== undefined || first.run !== undefined || first.r !== undefined) &&
              (first.balls !== undefined || first.ball !== undefined || first.b !== undefined) &&
              first.overs === undefined &&
              first.wickets === undefined
            ) {
              batsmen = val.slice(0, 11).map((b, i) => normalizeBat(b, i)).filter((b) => b.name);
              if (batsmen.length > 0) break;
            }
          } else if (val && typeof val === 'object' && !Array.isArray(val)) {
            const entries = Object.entries(val as Record<string, any>);
            if (entries.length >= 1 && entries.length <= 15) {
              const firstVal = entries[0][1];
              if (
                firstVal &&
                typeof firstVal === 'object' &&
                !Array.isArray(firstVal) &&
                (firstVal.runs !== undefined || firstVal.run !== undefined || firstVal.r !== undefined) &&
                (firstVal.balls !== undefined || firstVal.ball !== undefined || firstVal.b !== undefined) &&
                firstVal.overs === undefined
              ) {
                batsmen = entries
                  .map(([k, v], i) => normalizeBat({ name: v?.name || k, ...v }, i))
                  .filter((b) => b.name);
                if (batsmen.length > 0) break;
              }
            }
          }
        }
        if (batsmen.length > 0) break;
      }
    }
    if (bowlers.length === 0) {
      for (const r of roots) {
        for (const val of Object.values(r)) {
          if (Array.isArray(val) && val.length > 0) {
            const first = val[0];
            if (
              first &&
              typeof first === 'object' &&
              (first.name || first.bowler_name || first.bowl_name || first.player || first.player_name || first.pname || first.fname || first.fullName) &&
              (first.overs !== undefined || first.over !== undefined || first.o !== undefined || first.ov !== undefined) &&
              (first.wickets !== undefined || first.wicket !== undefined || first.w !== undefined || first.econ !== undefined || first.eco !== undefined || first.economy !== undefined)
            ) {
              bowlers = val.slice(0, 8).map(normalizeBowl).filter((b) => b.name);
              if (bowlers.length > 0) break;
            }
          }
        }
        if (bowlers.length > 0) break;
      }
    }

    // Playing XI / Squads parser (merges both homeTeam.players & awayTeam.players when available)
    const playingXI: Array<{
      name: string;
      team?: string;
      battingStyle?: string;
      bowlingStyle?: string;
      isCaptain?: boolean;
      isWk?: boolean;
      role?: string;
    }> = [];
    const seenXiNames = new Set<string>();
    const pushXiList = (list: any[], teamLabel?: string) => {
      for (const p of list.slice(0, 22)) {
        if (typeof p === 'string' && p.trim()) {
          const key = `${teamLabel || ''}:${p.trim().toLowerCase()}`;
          if (!seenXiNames.has(key)) {
            seenXiNames.add(key);
            playingXI.push({ name: p.trim(), team: teamLabel || undefined });
          }
        } else if (p && typeof p === 'object') {
          const name = String(p.name ?? p.player_name ?? p.playerName ?? p.player ?? p.fullName ?? '').trim();
          if (!name) continue;
          const key = `${teamLabel || ''}:${name.toLowerCase()}`;
          if (seenXiNames.has(key)) continue;
          seenXiNames.add(key);
          playingXI.push({
            name,
            team: teamLabel || String(p.team ?? p.teamCode ?? p.teamName ?? '').trim() || undefined,
            battingStyle: String(p.battingStyle ?? p.batting_style ?? p.batStyle ?? '').trim() || undefined,
            bowlingStyle: String(p.bowlingStyle ?? p.bowling_style ?? p.bowlStyle ?? '').trim() || undefined,
            isCaptain: Boolean(p.isCaptain || p.is_captain || p.captain === true),
            isWk: Boolean(p.isWk || p.is_wk || p.isWicketKeeper || p.wicketKeeper === true || p.wk === true),
            role: String(p.role ?? '').trim() || undefined,
          });
        }
      }
    };
    if (Array.isArray(p3Detail?.homeTeam?.players) && p3Detail.homeTeam.players.length > 0) {
      pushXiList(p3Detail.homeTeam.players, String(p3Detail.homeTeam.code || p3Detail.homeTeam.name || team1 || '').trim());
    }
    if (Array.isArray(p3Detail?.awayTeam?.players) && p3Detail.awayTeam.players.length > 0) {
      pushXiList(p3Detail.awayTeam.players, String(p3Detail.awayTeam.code || p3Detail.awayTeam.name || team2 || '').trim());
    }
    if (playingXI.length === 0) {
      const rawXi = findArr('playingXI', 'playing_xi', 'playing11', 'squad', 'squads', 'team1_players', 'team2_players', 'players', 'lineup', 'xi');
      pushXiList(rawXi);
    }

    // Partnerships / Stands parser
    const rawStands = findArr('partnerships', 'stands', 'partnership_history', 'partnershipHistory', 'stand_list');
    const partnerships: Array<{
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
    }> = [];
    for (let i = 0; i < Math.min(rawStands.length, 15); i++) {
      const st = rawStands[i];
      if (!st || typeof st !== 'object') continue;
      const b1 = st.bat1 || st.batter1 || st.batsman1 || {};
      const b2 = st.bat2 || st.batter2 || st.batsman2 || {};
      const bat1Name = String(b1.name ?? st.bat1Name ?? st.bat1_name ?? st.player1 ?? '').trim();
      const bat2Name = String(b2.name ?? st.bat2Name ?? st.bat2_name ?? st.player2 ?? '').trim();
      if (!bat1Name && !bat2Name) continue;
      partnerships.push({
        label: String(st.label ?? st.stand ?? `${i + 1}${i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} stand`),
        runs: String(st.runs ?? st.totalRuns ?? st.total ?? '0'),
        balls: String(st.balls ?? st.totalBalls ?? '0'),
        extras: st.extras !== undefined ? String(st.extras) : undefined,
        bat1Name: bat1Name || '—',
        bat1Runs: String(b1.runs ?? st.bat1Runs ?? st.bat1_runs ?? '0'),
        bat1Balls: String(b1.balls ?? st.bat1Balls ?? st.bat1_balls ?? '0'),
        bat1Fours: b1.fours !== undefined ? String(b1.fours) : undefined,
        bat1Sixes: b1.sixes !== undefined ? String(b1.sixes) : undefined,
        bat2Name: bat2Name || '—',
        bat2Runs: String(b2.runs ?? st.bat2Runs ?? st.bat2_runs ?? '0'),
        bat2Balls: String(b2.balls ?? st.bat2Balls ?? st.bat2_balls ?? '0'),
        bat2Fours: b2.fours !== undefined ? String(b2.fours) : undefined,
        bat2Sixes: b2.sixes !== undefined ? String(b2.sixes) : undefined,
      });
    }

    // Worm / Run graph points (use complete provider-3 recentOvers cumulativeRuns when available, else fallback)
    const rawWorm = findArr('worm', 'wormPoints', 'worm_points', 'runGraph', 'run_graph', 'graph');
    const wormPoints: Array<{ over: number; runs: number; wicket?: boolean }> = [];
    for (const wp of rawWorm.slice(0, 50)) {
      if (wp && typeof wp === 'object') {
        const ovN = Number(wp.over ?? wp.ov ?? wp.x);
        const rN = Number(wp.runs ?? wp.r ?? wp.score ?? wp.y);
        if (Number.isFinite(ovN) && Number.isFinite(rN)) {
          wormPoints.push({ over: ovN, runs: rN, wicket: Boolean(wp.wicket || wp.isWicket || wp.w) });
        }
      }
    }
    if (wormPoints.length === 0 && allSortedOversAsc.length > 0) {
      let runningCum = 0;
      for (const ov of allSortedOversAsc) {
        const ovNum = Number(ov.overNumber ?? ov.over ?? wormPoints.length + 1);
        const ovBalls = Array.isArray(ov.balls) ? ov.balls.map(normalizeBallToken).filter(Boolean) : [];
        if (ov.cumulativeRuns !== undefined && Number.isFinite(Number(ov.cumulativeRuns))) {
          runningCum = Number(ov.cumulativeRuns);
        } else {
          runningCum += Number(ov.runs ?? computeOverRuns(ovBalls));
        }
        const hasWkt =
          Boolean(ov.wickets && Number(ov.wickets) > 0) ||
          ovBalls.some((b: string) => b.toUpperCase().includes('W') && !b.toUpperCase().includes('WD'));
        wormPoints.push({ over: ovNum, runs: runningCum, wicket: hasWkt });
      }
    } else if (wormPoints.length === 0 && overGroups.length > 0) {
      const sorted = [...overGroups].reverse();
      let cum = 0;
      for (const og of sorted) {
        const ovM = og.over.match(/(\d+)/);
        const ovNum = ovM ? Number(ovM[1]) : wormPoints.length + 1;
        cum += og.runs ?? 0;
        const hasWkt = og.balls.some((b) => b.toUpperCase().includes('W') && !b.toUpperCase().includes('WD'));
        wormPoints.push({ over: ovNum, runs: cum, wicket: hasWkt });
      }
    }

    // Legal balls computed from active score overs if not provided
    let legalBalls = pickStr('legalBalls', 'legal_balls', 'ballsPlayed', 'balls_played');
    if (!legalBalls) {
      const ovM = (activeScore || score1 || score2 || '').match(/\((\d+)(?:\.(\d+))?/);
      if (ovM) {
        legalBalls = String(Number(ovM[1]) * 6 + Number(ovM[2] || 0));
      }
    }

    const liveScoreFeed = Boolean(
      hasUpstreamScoreData ||
        isScorePopulated(score1) ||
        isScorePopulated(score2) ||
        lastBalls.length > 0 ||
        batsmen.length > 0 ||
        bowlers.length > 0 ||
        overGroups.length > 0
    );
    const hasData = Boolean(
      liveScoreFeed ||
        (!isCricketScore && score1 !== '' && score2 !== '') ||
        statusText ||
        toss ||
        venue ||
        playingXI.length > 0 ||
        derivedHint
    );
    if (!hasData) return null;
    const outBallRunning = isCricketScore && liveScoreFeed ? ballRunning : false;
    const outBallDecision = isCricketScore && liveScoreFeed ? ballDecision : '';
    const outBallEventLabel = isCricketScore && liveScoreFeed ? ballEventLabel : '';
    const outBallEventKind = isCricketScore && liveScoreFeed ? ballEventKind : '';
    const outOverGroups = isCricketScore ? overGroups : [];
    const outLastBalls = isCricketScore ? lastBalls : [];
    const outBatsmen = isCricketScore ? batsmen : [];
    const outBowlers = isCricketScore ? bowlers : [];

    return {
      team1: team1 || undefined,
      team2: team2 || undefined,
      score1: score1 || undefined,
      score2: score2 || undefined,
      battingSide,
      activeTeam: activeTeam || undefined,
      activeScore: activeScore || undefined,
      crr: activeCrr || undefined,
      crr1: crr1 || undefined,
      crr2: crr2 || undefined,
      rrr: activeRrr || undefined,
      target: target || undefined,
      statusText: statusText || undefined,
      ballStatus: isCricketScore && liveScoreFeed ? ballStatusRaw || undefined : undefined,
      ballRunning: outBallRunning,
      ballDecision: outBallDecision || undefined,
      ballEventLabel: outBallEventLabel || undefined,
      ballEventKind: outBallEventKind || undefined,
      toss: toss || undefined,
      venue: venue || undefined,
      matchFormat: matchFormat || undefined,
      totalOvers: totalOvers || undefined,
      legalBalls: isCricketScore ? legalBalls || undefined : undefined,
      extras: isCricketScore ? extras || undefined : undefined,
      partnership: isCricketScore ? partnership || undefined : undefined,
      lastWicket: isCricketScore ? lastWicket || undefined : undefined,
      overGroups: outOverGroups,
      lastBalls: outLastBalls,
      batsmen: outBatsmen,
      bowlers: outBowlers,
      commentary,
      playingXI,
      partnerships,
      wormPoints,
      summaryText,
      liveScoreFeed,
      isVirtual: isVirtualMatchServer,
      derivedHint,
      iframeUrl:
        opts?.gmid && isCricketScore && !isVirtualMatchServer && liveScoreFeed
          ? `https://dzfytm4o128av.cloudfront.net/?etid=${opts.etId || '4'}&gmid=${opts.gmid}`
          : undefined,
    };
  };

  const fetchDiamondScoreboardBundle = async (
    gmid: string,
    opts?: { etId?: unknown; runner1?: string; runner2?: string; forceSweep?: boolean }
  ) => {
    const matchObj = db.matches.find((m) => m.id.endsWith(`-${gmid}`));
    const etId = resolveEtIdForGmid(gmid, opts?.etId) || '4';
    const scOpts = {
      gmid,
      etId,
      sport: matchObj?.sport,
      league: matchObj?.league,
      runner1: String(opts?.runner1 || matchObj?.runners?.[0]?.name || '').trim(),
      runner2: String(opts?.runner2 || matchObj?.runners?.[1]?.name || '').trim(),
    };

    const winningEntry = diamondWinningScoreEp.get(gmid);
    const hasWinning = Boolean(!opts?.forceSweep && winningEntry && winningEntry.endpoints.length > 0);
    const knownRichQueries = hasWinning ? winningEntry!.endpoints : [];

    // Non-blocking background refresh for /vazirexch/gamedata when winning rich endpoint is already pinned!
    let vxRes: { ok: boolean; status: number; data: any; error?: string };
    let knownResults: Array<{ ok: boolean; status: number; data: any; error?: string }> = [];
    if (hasWinning && !opts?.forceSweep) {
      const vxBg = diamondVxBgCache.get(gmid);
      const nowMs = Date.now();
      if (!vxBg || (!vxBg.inFlight && nowMs - vxBg.fetchedAt > 1500)) {
        diamondVxBgCache.set(gmid, {
          data: vxBg?.data || null,
          ok: vxBg?.ok || false,
          status: vxBg?.status || 0,
          error: vxBg?.error,
          fetchedAt: vxBg?.fetchedAt || 0,
          inFlight: true,
        });
        void diamondFetchJson('/vazirexch/gamedata', { gmid }, 2200)
          .then((r) => {
            if (diamondVxBgCache.size > 300) {
              const oldKey = diamondVxBgCache.keys().next().value;
              if (oldKey) diamondVxBgCache.delete(oldKey);
            }
            diamondVxBgCache.set(gmid, {
              data: r.ok ? r.data : vxBg?.data || null,
              ok: r.ok,
              status: r.status,
              error: r.error,
              fetchedAt: Date.now(),
              inFlight: false,
            });
          })
          .catch(() => {
            diamondVxBgCache.set(gmid, {
              data: vxBg?.data || null,
              ok: false,
              status: 0,
              fetchedAt: Date.now(),
              inFlight: false,
            });
          });
      }
      const cachedVx = diamondVxBgCache.get(gmid);
      vxRes = {
        ok: Boolean(cachedVx?.ok && cachedVx.data),
        status: cachedVx?.status || 0,
        data: cachedVx?.data || null,
        error: cachedVx?.error,
      };
      // Only wait on the fast winning rich endpoint(s)!
      knownResults = await Promise.all(knownRichQueries.map((item) => diamondFetchJson(item.ep, item.q, 1800)));
    } else {
      vxRes = await diamondFetchJson('/vazirexch/gamedata', { gmid }, 2400);
    }

    const sources: any[] = [];
    const richSources: any[] = [];
    for (const kr of knownResults) {
      if (kr.ok && kr.data) {
        richSources.push(kr.data);
      }
    }
    // Put freshest rich scorecard sources BEFORE gamedata so live innings/recentOvers/batters aren't shadowed
    if (richSources.length > 0) {
      sources.push(...richSources);
    }
    if (vxRes.ok && vxRes.data) {
      sources.push(vxRes.data);
    }

    const probesSummary: Array<{
      endpoint: string;
      query: Record<string, string | undefined>;
      ok: boolean;
      status: number;
      error?: string | null;
      topKeys: string[];
      preview?: string;
    }> = [
      {
        endpoint: '/vazirexch/gamedata',
        query: { gmid },
        ok: vxRes.ok,
        status: vxRes.status,
        error: vxRes.error || null,
        topKeys: vxRes.ok && vxRes.data && typeof vxRes.data === 'object' ? Object.keys(vxRes.data).slice(0, 30) : [],
      },
    ];
    let primaryData: any = richSources[0] || (vxRes.ok ? vxRes.data : null);
    let scorecard = sources.length > 0 ? extractStructuredScorecard(sources, scOpts) : null;

    // Run full 8-endpoint discovery ONLY if we haven't pinned a winning rich endpoint yet (or forceSweep)
    const needsDiscovery =
      Boolean(opts?.forceSweep) ||
      (!hasWinning &&
        (!scorecard ||
          !scorecard.batsmen ||
          scorecard.batsmen.length === 0 ||
          !scorecard.bowlers ||
          scorecard.bowlers.length === 0 ||
          !scorecard.overGroups ||
          scorecard.overGroups.length === 0));

    if (needsDiscovery) {
      const enrichEntry = diamondEnrichCache.get(gmid);
      const nowMs = Date.now();
      const canReuseNegative = !opts?.forceSweep && enrichEntry && !enrichEntry.hasRich && nowMs - enrichEntry.fetchedAt < 3000;

      if (!canReuseNegative) {
        const siblingQueries: Array<{ ep: string; q: Record<string, string | undefined> }> = [
          { ep: '/api/v/gamedataPrivate', q: { etId, gmid } },
          { ep: '/api/v/get_result', q: { sid: etId, gmid } },
        ];
        const enrichProbes = await Promise.allSettled(
          siblingQueries.map((item) => diamondFetchJson(item.ep, item.q, 2400))
        );
        const winningEndpoints: Array<{ ep: string; q: Record<string, string | undefined> }> = [];
        const discoveredRichSources: any[] = [];
        for (let i = 0; i < siblingQueries.length; i++) {
          const item = siblingQueries[i];
          const settled = enrichProbes[i];
          if (settled.status !== 'fulfilled') {
            probesSummary.push({
              endpoint: item.ep,
              query: item.q,
              ok: false,
              status: 0,
              error: 'Request error',
              topKeys: [],
            });
            continue;
          }
          const val = settled.value;
          probesSummary.push({
            endpoint: item.ep,
            query: item.q,
            ok: val.ok,
            status: val.status,
            error: val.error || null,
            topKeys: val.ok && val.data && typeof val.data === 'object' ? Object.keys(val.data).slice(0, 30) : [],
            preview: val.ok && opts?.forceSweep ? JSON.stringify(val.data || {}).slice(0, 500) : undefined,
          });
          if (val.ok && val.data) {
            const singleCheck = extractStructuredScorecard([val.data], scOpts);
            const isUseful = Boolean(
              singleCheck &&
                ((singleCheck.batsmen && singleCheck.batsmen.length > 0) ||
                  (singleCheck.bowlers && singleCheck.bowlers.length > 0) ||
                  (singleCheck.overGroups && singleCheck.overGroups.length > 0) ||
                  (singleCheck.lastBalls && singleCheck.lastBalls.length > 0) ||
                  singleCheck.score1 !== undefined ||
                  singleCheck.score2 !== undefined ||
                  Boolean(singleCheck.derivedHint))
            );
            if (isUseful) {
              discoveredRichSources.push(val.data);
              if (winningEndpoints.length < 2) winningEndpoints.push(item);
            }
          }
        }
        if (discoveredRichSources.length > 0) {
          const merged = [...discoveredRichSources, ...(vxRes.ok && vxRes.data ? [vxRes.data] : [])];
          primaryData = discoveredRichSources[0];
          scorecard = extractStructuredScorecard(merged, scOpts);
          if (diamondWinningScoreEp.size > 300) {
            const oldestW = diamondWinningScoreEp.keys().next().value;
            if (oldestW) diamondWinningScoreEp.delete(oldestW);
          }
          diamondWinningScoreEp.set(gmid, { endpoints: winningEndpoints, updatedAt: Date.now() });
        }
        const hasRich = Boolean(
          scorecard &&
            ((scorecard.batsmen && scorecard.batsmen.length > 0) ||
              (scorecard.bowlers && scorecard.bowlers.length > 0) ||
              (scorecard.overGroups && scorecard.overGroups.length > 0) ||
              (scorecard.lastBalls && scorecard.lastBalls.length > 0))
        );
        if (diamondEnrichCache.size > 300) {
          const oldest = diamondEnrichCache.keys().next().value;
          if (oldest) diamondEnrichCache.delete(oldest);
        }
        diamondEnrichCache.set(gmid, { sources: discoveredRichSources, hasRich, fetchedAt: Date.now() });
      }
    }

    return {
      etId,
      vxRes,
      primaryData,
      scorecard,
      probesSummary,
    };
  };

  app.get('/api/admin/diamond/debug-scoreboard/:gmid', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'SDM access required.' });
      return;
    }
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!gmid) {
      res.status(400).json({ error: 'Invalid match gmid.' });
      return;
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).json({ configured: false, error: 'DIAMOND_API_KEY not configured on server.' });
      return;
    }
    const redact = (txt: string) => (cfg.apiKey ? txt.split(cfg.apiKey).join('[REDACTED]') : txt);
    const bundle = await fetchDiamondScoreboardBundle(gmid, {
      etId: req.query.etId,
      forceSweep: true,
    });
    const rawObj =
      bundle.vxRes.ok && bundle.vxRes.data && typeof bundle.vxRes.data === 'object' ? bundle.vxRes.data : null;
    const nestedDataObj =
      rawObj?.data && typeof rawObj.data === 'object' && !Array.isArray(rawObj.data) ? rawObj.data : null;
    res.json({
      configured: true,
      gmid,
      etId: bundle.etId,
      ok: bundle.vxRes.ok || Boolean(bundle.primaryData),
      status: bundle.vxRes.status,
      error: bundle.vxRes.error ? redact(bundle.vxRes.error) : null,
      battingSide: bundle.scorecard?.battingSide ?? null,
      batsmenCount: bundle.scorecard?.batsmen?.length ?? 0,
      bowlersCount: bundle.scorecard?.bowlers?.length ?? 0,
      ballsCount: bundle.scorecard?.lastBalls?.length ?? 0,
      playingXICount: bundle.scorecard?.playingXI?.length ?? 0,
      parsedScorecard: bundle.scorecard,
      topKeys: rawObj ? Object.keys(rawObj).slice(0, 40) : [],
      nestedDataKeys: nestedDataObj ? Object.keys(nestedDataObj).slice(0, 40) : [],
      endpointProbes: bundle.probesSummary.map((p) => ({
        ...p,
        error: p.error ? redact(p.error) : null,
        preview: p.preview ? redact(p.preview) : undefined,
      })),
      preview: bundle.vxRes.ok ? redact(JSON.stringify(bundle.vxRes.data || {}).slice(0, 2000)) : null,
    });
  });

  app.get('/api/diamond/sports/scoreboard/:gmid', async (req, res) => {
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!gmid) {
      res.status(400).json({ error: 'Invalid match gmid.' });
      return;
    }
    const forceRefresh = req.query.refresh === '1';
    const cached = diamondScoreboardCache.get(gmid);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < 150) {
      res.json(cached.data);
      return;
    }
    let pending = diamondScoreboardInFlight.get(gmid);
    if (!pending) {
      pending = fetchDiamondScoreboardBundle(gmid, {
        etId: req.query.etId,
        runner1: String(req.query.t1 || '').trim(),
        runner2: String(req.query.t2 || '').trim(),
      }).finally(() => {
        diamondScoreboardInFlight.delete(gmid);
      });
      diamondScoreboardInFlight.set(gmid, pending);
    }
    const bundle = await pending;

    const hasLiveScores = Boolean(
      bundle.scorecard &&
        (bundle.scorecard.liveScoreFeed === true ||
          (bundle.scorecard.overGroups && bundle.scorecard.overGroups.length > 0) ||
          (bundle.scorecard.batsmen && bundle.scorecard.batsmen.length > 0))
    );
    const hasLiveTvHint = Boolean(
      (diamondTvCache.get(gmid)?.data as { available?: boolean } | null | undefined)?.available || bundle.scorecard?.isVirtual
    );

    if (!bundle.vxRes.ok && !bundle.primaryData && !bundle.scorecard) {
      const emptyPayload = {
        status: true,
        gmid,
        liveScoreAvailable: false,
        hasLiveTv: hasLiveTvHint,
        scorecard: null,
        message: 'Live markets are active.',
      };
      setBoundedMapEntry(
        diamondScoreboardCache,
        gmid,
        { data: emptyPayload, fetchedAt: Date.now() },
        500,
        (v) => Date.now() - v.fetchedAt > 60_000
      );
      res.status(200).json(emptyPayload);
      return;
    }

    const responsePayload =
      bundle.primaryData && typeof bundle.primaryData === 'object' && !Array.isArray(bundle.primaryData)
        ? { ...bundle.primaryData, liveScoreAvailable: hasLiveScores, hasLiveTv: hasLiveTvHint, scorecard: bundle.scorecard }
        : { data: bundle.primaryData, liveScoreAvailable: hasLiveScores, hasLiveTv: hasLiveTvHint, scorecard: bundle.scorecard };

    setBoundedMapEntry(
      diamondScoreboardCache,
      gmid,
      { data: responsePayload, fetchedAt: Date.now() },
      500,
      (v) => Date.now() - v.fetchedAt > 60_000
    );
    res.json(responsePayload);
  });

  const extractDiamondTvCandidates = (
    payload: unknown,
    baseUrl: string,
    isDedicatedTvEndpoint = true
  ): { urls: string[]; iframeHtml: string } => {
    const out: string[] = [];
    let iframeHtml = '';
    const seen = new Set<string>();
    const pushUrl = (raw: unknown) => {
      if (typeof raw !== 'string') return;
      let v = raw.trim().replace(/\\\//g, '/').replace(/&amp;/g, '&');
      if (!v) return;
      if (/^<iframe/i.test(v)) {
        if (!iframeHtml) iframeHtml = v;
        const m = v.match(/src=["']([^"']+)["']/i);
        if (m?.[1]) v = m[1].trim().replace(/&amp;/g, '&');
        else return;
      }
      if (v.startsWith('//')) v = `https:${v}`;
      else if (v.startsWith('/')) v = `${baseUrl.replace(/\/+$/, '')}${v}`;
      if (!/^https?:\/\//i.test(v)) return;
      // Avoid image/icon URLs from accidentally being picked as video players
      if (/\.(png|jpg|jpeg|gif|svg|webp|ico|css)(\?|$)/i.test(v)) return;
      if (!seen.has(v)) {
        seen.add(v);
        out.push(v);
      }
    };
    const keys = [
      'iframe_url',
      'iframeUrl',
      'tv_url',
      'tvUrl',
      'stream_url',
      'streamUrl',
      'hls_url',
      'hlsUrl',
      'embed_url',
      'embedUrl',
      'embed_code',
      'embedCode',
      'player_url',
      'playerUrl',
      'live_tv',
      'liveTv',
      'match_tv',
      'matchTv',
      'normal_tv',
      'normalTv',
      'm3u8',
      'm3u8_url',
      'm3u8Url',
      'hls',
      'live_stream',
      'liveStream',
      'mediaplayer_url',
      'mediaPlayerUrl',
      'tv_link',
      'live_url',
      'channel_url',
      'video_url',
      'videoUrl',
      'tv',
      'stream',
      'video',
      'embed',
      ...(isDedicatedTvEndpoint ? ['url', 'src', 'link', 'href', 'liveUrl', 'player'] : []),
    ];
    const visit = (node: unknown, depth: number) => {
      if (!node || depth > 6) return;
      if (typeof node === 'string') {
        const cleaned = node.replace(/\\\//g, '/');
        if (
          isDedicatedTvEndpoint ||
          /\.(m3u8|mp4)(\?|$)/i.test(cleaned) ||
          /mediaplayer\/virtual|mediaplayer\/live|iframe/i.test(cleaned)
        ) {
          pushUrl(cleaned);
        }
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node.slice(0, 6)) visit(item, depth + 1);
        return;
      }
      if (typeof node !== 'object') return;
      const obj = node as Record<string, unknown>;
      for (const k of keys) {
        if (k in obj) {
          const val = obj[k];
          if (typeof val === 'string') pushUrl(val);
        }
      }
      if (typeof obj.iframe_html === 'string' && !iframeHtml) iframeHtml = obj.iframe_html;
      if (typeof obj.iframeHtml === 'string' && !iframeHtml) iframeHtml = obj.iframeHtml;
      if (typeof obj.embed_code === 'string' && /<iframe/i.test(obj.embed_code) && !iframeHtml) iframeHtml = obj.embed_code;
      if (typeof obj.embedCode === 'string' && /<iframe/i.test(obj.embedCode) && !iframeHtml) iframeHtml = obj.embedCode;
      if (typeof obj.html === 'string' && /<iframe/i.test(obj.html) && !iframeHtml) iframeHtml = obj.html;
      if (typeof obj.raw === 'string' && obj.raw.trim()) {
        const rawUnesc = obj.raw.replace(/\\\//g, '/').replace(/&amp;/g, '&');
        if (/<iframe/i.test(rawUnesc) && !iframeHtml) iframeHtml = rawUnesc;
        for (const m of rawUnesc.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)) {
          if (m[1]) pushUrl(m[1]);
        }
        for (const m of rawUnesc.matchAll(/(?:https?:)?\/\/[^"'\\\s<>]+\.(?:m3u8|mp4)[^"'\\\s<>]*/gi)) {
          if (m[0]) pushUrl(m[0]);
        }
        if (/^https?:\/\/\S+$/i.test(rawUnesc.trim())) {
          pushUrl(rawUnesc.trim());
        }
      }
      for (const nk of ['data', 'result', 'tv', 'stream', 'payload', 'response', 'channel']) {
        const val = obj[nk];
        if (val && typeof val === 'object') visit(val, depth + 1);
        else if (isDedicatedTvEndpoint && typeof val === 'string') pushUrl(val);
      }
    };
    visit(payload, 0);
    return { urls: out, iframeHtml };
  };

  app.get('/api/admin/diamond/debug-tv/:gmid', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'SDM access required.' });
      return;
    }
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!gmid) {
      res.status(400).json({ error: 'Invalid match gmid.' });
      return;
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).json({ configured: false, error: 'DIAMOND_API_KEY not configured on server.' });
      return;
    }
    const etId = resolveEtIdForGmid(gmid, req.query.etId);
    const redact = (txt: string) =>
      cfg.apiKey ? txt.split(cfg.apiKey).join('[REDACTED]') : txt;

    const probeJson = async (ep: string, q: Record<string, string | undefined>) => {
      const r = await diamondFetchJson(ep, q);
      const parsed = r.ok ? extractDiamondTvCandidates(r.data, cfg.baseUrl) : { urls: [], iframeHtml: '' };
      return {
        endpoint: ep,
        query: q,
        ok: r.ok,
        status: r.status,
        error: r.error ? redact(r.error) : null,
        candidateUrls: parsed.urls.map((u) => stripDiamondKeyFromUrl(u, cfg.apiKey) || '[redacted]'),
        hasIframeHtml: Boolean(parsed.iframeHtml),
        preview: r.ok ? redact(JSON.stringify(r.data || {}).slice(0, 300)) : null,
      };
    };

    const probes = await Promise.all([
      probeJson('/api/v/match-tv', etId ? { gmid, etId } : { gmid }),
      probeJson('/api/v/match-tv', { gmid, mode: 'html' }),
      probeJson('/api/v/tv', etId ? { gmid, etId } : { gmid }),
      probeJson('/vazirexch/tv', etId ? { gmid, etId } : { gmid }),
      etId ? probeJson('/api/v/tv', { gmid, sid: etId }) : Promise.resolve(null),
      (async () => {
        try {
          const mpUrl = new URL(`${cfg.baseUrl}/mediaplayer/virtual/${encodeURIComponent(gmid)}`);
          mpUrl.searchParams.set('key', cfg.apiKey);
          const resp = await fetch(mpUrl.toString(), {
            headers: { 'x-client-license-key': cfg.apiKey },
            signal: AbortSignal.timeout(6000),
          });
          const body = redact((await resp.text()).slice(0, 300));
          return {
            endpoint: '/mediaplayer/virtual/:gmid',
            ok: resp.ok,
            status: resp.status,
            contentType: resp.headers.get('content-type') || '',
            preview: body,
          };
        } catch (err: any) {
          return { endpoint: '/mediaplayer/virtual/:gmid', ok: false, status: 0, error: redact(String(err?.message || err)) };
        }
      })(),
    ]);

    res.json({
      configured: cfg.configured,
      baseUrlHost: cfg.baseUrlHost,
      gmid,
      etId: etId || null,
      probes: probes.filter(Boolean),
    });
  });

  // Register verified stream hostnames when probing TV endpoints & proxy companion CDNs cleanly without leaking API key
  app.get('/api/diamond/sports/tv/:gmid', async (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    if (authHeader.startsWith('Bearer ')) {
      const tok = verifyToken(authHeader.slice(7).trim());
      if (tok && String(tok.username || '').toLowerCase() === 'demouser') {
        res.status(403).json({ error: 'Demo ID se live match TV allowed nahi hai. Real ID se login karein.' });
        return;
      }
    }
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!gmid) {
      res.status(400).json({ error: 'Invalid match gmid.' });
      return;
    }
    const forceRefresh = req.query.refresh === '1';
    if (forceRefresh) {
      diamondTvCache.delete(gmid);
      diamondTvCandidatesCache.delete(gmid);
    }
    const cached = diamondTvCache.get(gmid);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < (cached.data ? 15000 : 2000)) {
      if (cached.data) {
        res.json(cached.data);
        return;
      }
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).json({ error: 'DIAMOND_API_KEY is not configured on server.' });
      return;
    }
    const getRequestAppOrigin = (): string => {
      const originHdr = String(req.headers.origin || '').trim();
      if (/^https?:\/\/[^/\s]+$/i.test(originHdr)) return originHdr.replace(/\/+$/, '');
      const refHdr = String(req.headers.referer || '').trim();
      if (refHdr) {
        try {
          return new URL(refHdr).origin;
        } catch {}
      }
      const envAppUrl = String(process.env.APP_URL || '').trim();
      if (envAppUrl) {
        try {
          return new URL(envAppUrl).origin;
        } catch {}
      }
      const fwdProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      const fwdHost = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
      if (fwdHost) return `${fwdProto === 'http' ? 'http' : 'https'}://${fwdHost}`;
      return '';
    };
    const appOrigin = getRequestAppOrigin();
    const etId = resolveEtIdForGmid(gmid, req.query.etId);
    const cid = resolveCidForGmid(gmid, req.query.cid);
    const matchObj = db.matches.find((m) => m.id.endsWith(`-${gmid}`));
    const isVirtualMatch = Boolean(matchObj && isVirtualDiamondMatch(null, matchObj.title, matchObj.league));
    const proxyUrl = `/api/diamond/sports/tv-player/${encodeURIComponent(gmid)}${
      etId ? `?etId=${encodeURIComponent(etId)}` : ''
    }`;
    const altProxyUrl = `/api/diamond/sports/tv-player/${encodeURIComponent(gmid)}?alt=1${
      etId ? `&etId=${encodeURIComponent(etId)}` : ''
    }`;
    const redact = (txt: string) => (cfg.apiKey ? txt.split(cfg.apiKey).join('[REDACTED]') : txt);
    const probeDirectEmbeddable = async (rawUrl: string): Promise<{ allowed: boolean; reason: string }> => {
      try {
        const parsed = await assertSafePublicUrl(rawUrl);
        if (parsed.protocol !== 'https:') return { allowed: false, reason: 'non-https' };
        const r = await fetch(parsed.toString(), {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: appOrigin ? `${appOrigin}/` : `${parsed.origin}/`,
            ...(appOrigin ? { Origin: appOrigin } : {}),
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(3000),
        });
        // If the server probe receives 401/403, the provider is very likely checking the browser's
        // whitelisted domain/IP rather than our server IP — still allow direct browser iframe!
        if (r.status === 401 || r.status === 403) {
          return { allowed: true, reason: `server-http-${r.status}-allow-browser` };
        }
        if (!r.ok) return { allowed: false, reason: `http-${r.status}` };
        const xfo = String(r.headers.get('x-frame-options') || '').toUpperCase();
        if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN')) {
          return { allowed: false, reason: `x-frame-options-${xfo}` };
        }
        const csp = String(r.headers.get('content-security-policy') || '').toLowerCase();
        if (/frame-ancestors\s+[^;]*('none'|'self')/.test(csp)) {
          return { allowed: false, reason: 'csp-frame-ancestors' };
        }
        const ct = String(r.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('json') || ct.includes('mpegurl')) {
          return { allowed: false, reason: `content-type-${ct.split(';')[0]}` };
        }
        const sample = (await r.text()).slice(0, 2000);
        if (/stream\s+offline|no\s+stream|invalid\s+key/i.test(sample)) {
          return { allowed: false, reason: 'upstream-offline-text' };
        }
        return { allowed: true, reason: 'ok' };
      } catch {
        // Network/timeout from datacenter IP should NOT block the user's browser from trying the whitelisted HTTPS embed directly
        return { allowed: true, reason: 'probe-timeout-allow-browser' };
      }
    };

    const matchTvQueries: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
      { ep: '/api/v/match-tv', q: cid ? { gmid, cid } : { gmid } },
      { ep: '/api/v/match-tv', q: { gmid, mode: 'html', ...(cid ? { cid } : {}) } },
      ...(etId ? [{ ep: '/api/v/match-tv', q: { gmid, etId } }] : []),
    ];
    const virtualTvQueries: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
      { ep: '/api/v/tv', q: { gmid } },
      ...(etId ? [{ ep: '/api/v/tv', q: { gmid, etId } }, { ep: '/api/v/tv', q: { gmid, sid: etId } }] : []),
      { ep: '/vazirexch/tv', q: etId ? { gmid, etId } : { gmid } },
    ];
    const tvQueries: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
      ...(isVirtualMatch ? [...virtualTvQueries, ...matchTvQueries] : [...matchTvQueries, ...virtualTvQueries]),
      { ep: '/api/v/livetv', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/api/v/live_tv', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/api/v/stream', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/api/v/tv_url', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/vazirexch/livetv', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/vazirexch/stream', q: etId ? { gmid, etId } : { gmid } },
      { ep: '/vazirexch/gamedata', q: { gmid }, strict: true },
    ];
    let lastError = '';
    const statuses: string[] = [];
    const tvProbeResults = await Promise.allSettled(
      tvQueries.map((item) => diamondFetchJson(item.ep, item.q, 3500))
    );
    const candidateHits: Array<{ ep: string; urls: string[]; iframeHtml: string }> = [];
    for (let i = 0; i < tvQueries.length; i++) {
      const item = tvQueries[i];
      const settled = tvProbeResults[i];
      if (settled.status !== 'fulfilled') {
        statuses.push(`${item.ep}:err`);
        continue;
      }
      const result = settled.value;
      statuses.push(`${item.ep}:${result.status}`);
      if (!result.ok) {
        lastError = result.error || lastError;
        continue;
      }
      const parsed = extractDiamondTvCandidates(result.data, cfg.baseUrl, !item.strict);
      if (parsed.urls.length > 0 || parsed.iframeHtml) {
        candidateHits.push({ ep: item.ep, urls: parsed.urls, iframeHtml: parsed.iframeHtml });
      }
    }
    const diamondHostLower = new URL(cfg.baseUrl).hostname.toLowerCase();
    // Prioritize non-virtual/normal match-tv or third-party/HLS hits before falling back to /mediaplayer/virtual/
    const preferredHit =
      (!isVirtualMatch
        ? candidateHits.find(
            (h) =>
              h.ep === '/api/v/match-tv' ||
              h.urls.some((u) => !/\/mediaplayer\/virtual\//i.test(u))
          )
        : undefined) || candidateHits[0];
    if (preferredHit) {
      const allUrls = Array.from(new Set(candidateHits.flatMap((h) => h.urls)));
      const mergedIframeHtml = preferredHit.iframeHtml || candidateHits.find((h) => h.iframeHtml)?.iframeHtml || '';
      const urls = preferredHit.urls.length > 0 ? preferredHit.urls : allUrls;
      const iframeHtml = mergedIframeHtml;
      for (const u of allUrls) {
        try {
          const uh = new URL(u).hostname.toLowerCase();
          registerTvStreamHost(u, uh === diamondHostLower ? cfg.baseUrl : appOrigin || cfg.baseUrl);
        } catch {
          registerTvStreamHost(u, cfg.baseUrl);
        }
      }
      setBoundedMapEntry(
        diamondTvCandidatesCache,
        gmid,
        { urls: allUrls, iframeHtml: mergedIframeHtml, fetchedAt: Date.now() },
        500,
        (v) => Date.now() - v.fetchedAt > 10 * 60_000
      );
      const iframeInlineStream = iframeHtml
        ? iframeHtml.match(/(?:https?:)?\/\/[^"'\\\s<>]+\.(?:m3u8|mp4)[^"'\\\s<>]*/i)?.[0]
        : undefined;
      const normalizedInlineStream = iframeInlineStream
        ? iframeInlineStream.startsWith('//')
          ? `https:${iframeInlineStream}`
          : iframeInlineStream
        : undefined;
      const directHlsUrl =
        allUrls.find((u) => /\.m3u8(\?|$)/i.test(u)) ||
        (normalizedInlineStream && /\.m3u8(\?|$)/i.test(normalizedInlineStream) ? normalizedInlineStream : undefined);
      const directMp4Url =
        allUrls.find((u) => /\.mp4(\?|$)/i.test(u)) ||
        (normalizedInlineStream && /\.mp4(\?|$)/i.test(normalizedInlineStream) ? normalizedInlineStream : undefined);
      const rawNativeStream = directHlsUrl || directMp4Url;
      let isPublicDirectStream = false;
      let sourceHost = '';
      if (rawNativeStream) {
        try {
          const sp = new URL(rawNativeStream);
          sourceHost = sp.hostname.toLowerCase();
          const isDiaStream = sourceHost === diamondHostLower;
          registerTvStreamHost(rawNativeStream, isDiaStream ? cfg.baseUrl : appOrigin || cfg.baseUrl);
          isPublicDirectStream =
            sp.protocol === 'https:' &&
            !isDiaStream &&
            !(cfg.apiKey && rawNativeStream.includes(cfg.apiKey));
        } catch {
          registerTvStreamHost(rawNativeStream, cfg.baseUrl);
        }
      }
      const nativeStreamType: 'hls' | 'mp4' | 'iframe' = directHlsUrl
        ? 'hls'
        : directMp4Url
        ? 'mp4'
        : 'iframe';
      const nativeStreamProxyUrl = rawNativeStream
        ? `/api/diamond/sports/tv-asset?u=${encodeURIComponent(rawNativeStream)}`
        : undefined;
      const candidateDirect = allUrls.find((u) => {
        try {
          const p = new URL(u);
          return (
            p.protocol === 'https:' &&
            p.hostname.toLowerCase() !== diamondHostLower &&
            !(cfg.apiKey && u.includes(cfg.apiKey)) &&
            !/\.(m3u8|mp4)(\?|$)/i.test(p.pathname + p.search)
          );
        } catch {
          return false;
        }
      });
      const probeResult = !rawNativeStream && candidateDirect
        ? await probeDirectEmbeddable(candidateDirect)
        : { allowed: false, reason: '' };
      const directSafeUrl = probeResult.allowed ? candidateDirect : undefined;
      if (!sourceHost) {
        try {
          sourceHost = new URL(directSafeUrl || candidateDirect || urls[0] || cfg.baseUrl).hostname.toLowerCase();
        } catch {
          sourceHost = '';
        }
      }
      const tvPayload = {
        gmid,
        available: true,
        streamType: nativeStreamType,
        streamUrl: nativeStreamProxyUrl || null,
        directStreamUrl: isPublicDirectStream ? rawNativeStream : null,
        playerUrl: directSafeUrl || proxyUrl,
        proxyUrl,
        iframeUrl: directSafeUrl || proxyUrl,
        altPlayerUrl: directSafeUrl ? proxyUrl : altProxyUrl,
        tvUrl: directSafeUrl || proxyUrl,
        directEmbed: Boolean(directSafeUrl),
        mode: directSafeUrl ? 'direct' : 'proxy',
        sourceHost,
        sourceEndpoint: preferredHit.ep,
        diag: probeResult.reason || (isPublicDirectStream ? 'direct-stream' : `${preferredHit.ep.replace('/api/v/', '')}:proxy`),
        whitelistedOrigin: appOrigin || null,
      };
      setBoundedMapEntry(
        diamondTvCache,
        gmid,
        { data: tvPayload, fetchedAt: Date.now() },
        500,
        (v) => Date.now() - v.fetchedAt > 10 * 60_000
      );
      res.json(tvPayload);
      return;
    }

    // Fallback check: probe direct Diamond mediaplayer HTML endpoints in parallel (virtual & live)
    const mpPaths = [
      `/mediaplayer/virtual/${encodeURIComponent(gmid)}`,
      `/mediaplayer/live/${encodeURIComponent(gmid)}`,
      `/mediaplayer/${encodeURIComponent(gmid)}`,
    ];
    const mpResults = await Promise.allSettled(
      mpPaths.map(async (mpPath) => {
        const mpUrl = new URL(`${cfg.baseUrl}${mpPath}`);
        mpUrl.searchParams.set('key', cfg.apiKey);
        const mpRes = await fetch(mpUrl.toString(), {
          signal: AbortSignal.timeout(3500),
          headers: {
            'x-client-license-key': cfg.apiKey,
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: `${cfg.baseUrl}/`,
            Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
          },
        });
        const bodyTxt = mpRes.ok ? await mpRes.text() : '';
        return { mpPath, status: mpRes.status, ok: mpRes.ok, bodyTxt, finalUrl: mpRes.url };
      })
    );
    for (const settled of mpResults) {
      if (settled.status !== 'fulfilled') {
        statuses.push('mediaplayer:err');
        continue;
      }
      const { mpPath, status, ok, bodyTxt, finalUrl } = settled.value;
      statuses.push(`${mpPath}:${status}`);
      if (
        ok &&
        bodyTxt &&
        bodyTxt.trim().length > 25 &&
        !/"success"\s*:\s*false/i.test(bodyTxt) &&
        !/not\s+found|stream\s+offline|no\s+stream/i.test(bodyTxt.slice(0, 400))
      ) {
        if (finalUrl) registerTvStreamHost(finalUrl);
        const tvPayload = {
          gmid,
          available: true,
          playerUrl: proxyUrl,
          proxyUrl,
          iframeUrl: proxyUrl,
          altPlayerUrl: altProxyUrl,
          tvUrl: proxyUrl,
          directEmbed: false,
          mode: 'proxy',
          sourceHost: new URL(cfg.baseUrl).hostname.toLowerCase(),
          diag: 'mediaplayer:proxy',
        };
        setBoundedMapEntry(
          diamondTvCache,
          gmid,
          { data: tvPayload, fetchedAt: Date.now() },
          500,
          (v) => Date.now() - v.fetchedAt > 10 * 60_000
        );
        res.json(tvPayload);
        return;
      }
    }

    setBoundedMapEntry(
      diamondTvCache,
      gmid,
      { data: null, fetchedAt: Date.now() },
      500,
      (v) => Date.now() - v.fetchedAt > 60_000
    );
    const safeDiag = redact(lastError || `Provider returned no active TV stream (${statuses.slice(0, 6).join(', ')}).`);
    res.status(404).json({
      error: safeDiag,
    });
  });

  const TV_PUBLIC_CDNS = new Set([
    'cdn.jsdelivr.net',
    'cdnjs.cloudflare.com',
    'unpkg.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'vjs.zencdn.net',
    'cdn.plyr.io',
    'ajax.googleapis.com',
    'code.jquery.com',
    'g.alicdn.com',
  ]);

  const rewriteTvHtmlForProxy = (
    rawHtml: string,
    resolvedBase: string,
    opts: { diamondHost: string; apiKey?: string; allowDirectSameHostIframe?: boolean }
  ) => {
    let origin = resolvedBase;
    try {
      origin = new URL(resolvedBase).origin;
    } catch {}
    registerTvStreamHost(resolvedBase, origin);
    const { diamondHost, apiKey, allowDirectSameHostIframe } = opts;

    let effectiveBase = resolvedBase;
    const baseTagMatch = rawHtml.match(/<base\b[^>]*\bhref\s*=\s*(?:(["'])([^"']+)\1|([^\s>]+))/i);
    const rawBaseHref = (baseTagMatch?.[2] || baseTagMatch?.[3] || '').trim();
    if (rawBaseHref && !/^\s*(?:javascript:|data:|about:)/i.test(rawBaseHref)) {
      try {
        const parsedBase = new URL(rawBaseHref, resolvedBase);
        if (parsedBase.protocol === 'http:' || parsedBase.protocol === 'https:') {
          effectiveBase = parsedBase.toString();
          registerTvStreamHost(effectiveBase, origin);
        }
      } catch {}
    }
    const inlineHostMatches = rawHtml.match(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?/gi) || [];
    const hostRegOrigin = (() => {
      try {
        return new URL(effectiveBase).origin;
      } catch {
        return origin;
      }
    })();
    for (const hUrl of inlineHostMatches.slice(0, 40)) {
      if (!/cloudflareinsights\.com|w3\.org|schema\.org|ogp\.me/i.test(hUrl)) {
        registerTvStreamHost(hUrl, hostRegOrigin);
      }
    }
    const bareFeedMatch = rawHtml.match(/\b([a-z0-9.-]*xfeed247\.live|[a-z0-9.-]*livestream11\.com)\b/gi) || [];
    for (const bf of bareFeedMatch.slice(0, 12)) {
      registerTvStreamHost(`https://${bf}`, hostRegOrigin);
    }

    const cleanKeepDirect = (val: string, isIframeTag: boolean): string | null => {
      try {
        const abs = new URL(val, effectiveBase);
        if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return '#';
        const hLow = abs.hostname.toLowerCase();
        if (TV_PUBLIC_CDNS.has(hLow)) return abs.toString();
        const hasSecret =
          Boolean(apiKey && abs.toString().includes(apiKey)) ||
          /[?&](?:key|api_key)=/i.test(abs.search);
        if (isIframeTag && abs.protocol === 'https:' && !hasSecret) {
          if (hLow !== diamondHost || allowDirectSameHostIframe) {
            return abs.toString();
          }
        }
        return null;
      } catch {
        return null;
      }
    };

    const toProxy = (absOrRel: string) => {
      try {
        const abs = new URL(absOrRel, effectiveBase);
        if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return '#';
        const hLow = abs.hostname.toLowerCase();
        if (TV_PUBLIC_CDNS.has(hLow)) return abs.toString();
        registerTvStreamHost(abs.toString(), origin);
        if (hLow === diamondHost) {
          abs.searchParams.delete('key');
          abs.searchParams.delete('api_key');
        }
        return `/api/diamond/sports/tv-asset?u=${encodeURIComponent(abs.toString())}`;
      } catch {
        return absOrRel;
      }
    };

    const keptDirectUrls: string[] = [];
    let cleaned = rawHtml
      .replace(/<meta[^>]+http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi, '')
      .replace(/<base[^>]*>/gi, '')
      .replace(/<script\b[^>]*static\.cloudflareinsights\.com[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/\s+(?:integrity|crossorigin)=(["'])[^"']*\1/gi, '')
      .replace(/(value\s*:\s*['"])(artc:\/\/[^'"]+)(['"])/gi, (_m, p1, artcVal, p3) => {
        return `${p1}${String(artcVal).replace(/&amp;/g, '&')}${p3}`;
      });

    // Rewrite <iframe> tags first so direct HTTPS iframes bypass the proxy cleanly
    cleaned = cleaned.replace(/<iframe\b([^>]*)>/gi, (_m, rawAttrs) => {
      let a = rawAttrs || '';
      if (!/\breferrerpolicy=/i.test(a)) a += ' referrerpolicy="origin"';
      if (!/\ballow=/i.test(a)) a += ' allow="autoplay; encrypted-media; fullscreen; picture-in-picture"';
      a = a.replace(/\bsrc=(["'])([^"']+)\1/i, (_sm: string, q: string, val: string) => {
        if (/^(?:data:|blob:|javascript:|#|\/api\/diamond\/sports\/tv-asset)/i.test(val)) {
          return `src=${q}${val}${q}`;
        }
        const direct = cleanKeepDirect(val, true);
        if (direct) {
          const token = `__WZ_KEEP_URL_${keptDirectUrls.length}__`;
          keptDirectUrls.push(direct);
          return `src=${q}${token}${q}`;
        }
        return `src=${q}${toProxy(val)}${q}`;
      });
      return `<iframe${a}>`;
    });

    cleaned = cleaned.replace(/(src|href|poster)=(["'])([^"']+)\2/gi, (_m, attr, q, val) => {
      if (val.startsWith('__WZ_KEEP_URL_')) return `${attr}=${q}${val}${q}`;
      if (/^\s*javascript:/i.test(val)) return `${attr}=${q}#${q}`;
      if (/^(?:data:|blob:|mailto:|#|\/api\/diamond\/sports\/tv-asset)/i.test(val)) {
        return `${attr}=${q}${val}${q}`;
      }
      return `${attr}=${q}${toProxy(val)}${q}`;
    });

    cleaned = cleaned.replace(/__WZ_KEEP_URL_(\d+)__/g, (_m, iStr) => {
      const idx = Number(iStr);
      return Number.isFinite(idx) && keptDirectUrls[idx] ? keptDirectUrls[idx] : '#';
    });

    cleaned = cleaned.replace(/<video\b([^>]*)>/gi, (_m, attrs) => {
      let a = attrs || '';
      if (!/\bplaysinline\b/i.test(a)) a += ' playsinline webkit-playsinline';
      if (!/\bmuted\b/i.test(a)) a += ' muted';
      if (!/\bautoplay\b/i.test(a)) a += ' autoplay';
      return `<video${a}>`;
    });

    const safeOriginLabel = (() => {
      try {
        return new URL(effectiveBase).hostname;
      } catch {
        return 'upstream';
      }
    })();
    const alreadyHasShim = /data-wz-tv-shim=["']?1["']?|wz-tv-diag|function isTelem\(u\)/i.test(cleaned);
    if (alreadyHasShim) {
      return cleaned;
    }
    const tvStyle = `<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000}#J_prismPlayer,.prism-player{width:100%!important;height:100%!important;max-height:100%!important;min-height:240px!important;background:#000!important}</style>`;
    const shim = `<script data-wz-tv-shim="1">(function(){var B=${JSON.stringify(effectiveBase)};var DH=${JSON.stringify(diamondHost)};var ALLOW_SAME=${allowDirectSameHostIframe ? 'true' : 'false'};var PUB=['cdn.jsdelivr.net','cdnjs.cloudflare.com','unpkg.com','fonts.googleapis.com','fonts.gstatic.com','vjs.zencdn.net','cdn.plyr.io','ajax.googleapis.com','code.jquery.com','g.alicdn.com'];var TELEM=/log\\.aliyuncs\\.com|\\/logstores\\/|\\/cdn-cgi\\/rum|cloudflareinsights|google-analytics|sentry\\.io/i;var hasVideo=false;var hadErr=false;var isOffAir=false;var _origAli=window.Aliplayer;var _aliInst=null;function isTelem(u){try{return TELEM.test(String(u||''));}catch(e){return false;}}function rw(u,keepDirectIframe,forceRelay){try{if(!u||typeof u!=='string')return u;if(/^\\s*(?:data:|blob:|javascript:|mailto:|#)/i.test(u))return u;if(u.indexOf('/api/diamond/sports/tv-asset')===0||u.indexOf('/api/v/stream-relay')===0)return u;var p=new URL(u,B);if(p.protocol!=='http:'&&p.protocol!=='https:')return u;var hl=p.hostname.toLowerCase();if((hl===window.location.hostname.toLowerCase()||hl===DH)&&p.pathname.indexOf('/api/v/stream-relay')===0){return p.pathname+p.search;}if(PUB.indexOf(hl)>=0)return p.toString();if(keepDirectIframe&&p.protocol==='https:'&&(hl!==DH||ALLOW_SAME)&&!/[?&](?:key|api_key)=/i.test(p.search))return p.toString();if(forceRelay||hl.indexOf('xfeed247.live')>=0){return '/api/v/stream-relay?target='+encodeURIComponent(p.toString());}p.searchParams.delete('key');p.searchParams.delete('api_key');return '/api/diamond/sports/tv-asset?u='+encodeURIComponent(p.toString());}catch(e){return u;}}function ensureMuteBtn(inst){try{var targetInst=inst||_aliInst;if(!hasVideo||document.getElementById('wz-mute-btn'))return;var btn=document.createElement('button');btn.id='wz-mute-btn';btn.type='button';var muted=true;var vids=document.querySelectorAll('video');if(vids.length>0)muted=!!vids[0].muted;btn.textContent=muted?'Unmute':'Mute';btn.style.cssText='position:fixed;top:10px;right:10px;z-index:99990;background:rgba(14,107,92,.92);color:#fff;border:1px solid rgba(255,255,255,.28);border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:system-ui,sans-serif;';btn.onclick=function(){muted=!muted;try{if(targetInst){if(muted&&typeof targetInst.mute==='function')targetInst.mute(true);else if(!muted&&typeof targetInst.unMute==='function')targetInst.unMute(true);}document.querySelectorAll('video').forEach(function(v){v.muted=muted;if(!muted)v.volume=1;});}catch(e){}btn.textContent=muted?'Unmute':'Mute';};(document.body||document.documentElement).appendChild(btn);}catch(e){}}function onActive(inst){hasVideo=true;hideDiag();ensureMuteBtn(inst);try{window.parent&&window.parent.postMessage({type:'wz-tv-video-playing'},'*');}catch(e){}}function wrapAli(RealAli){if(typeof RealAli!=='function'||RealAli._wzWrapped)return RealAli;function WzAli(opts,cb){var cfg=opts&&typeof opts==='object'?Object.assign({},opts):{};cfg.autoplay=true;cfg.mute=true;cfg.playsinline=true;cfg.width='100%';cfg.height='100%';cfg.autoplayPolicy={fallbackToMute:true,showUnmuteBtn:true};var inst=new RealAli(cfg,cb);_aliInst=inst;try{if(inst&&typeof inst.on==='function'){inst.on('playing',function(){onActive(inst);});inst.on('error',function(){hadErr=true;setTimeout(function(){var vids=document.querySelectorAll('video');for(var i=0;i<vids.length;i++){if(vids[i].readyState>=2)return;}showDiag();},3500);});}}catch(e){}return inst;}WzAli._wzWrapped=true;try{WzAli.prototype=RealAli.prototype;if(Object.setPrototypeOf)Object.setPrototypeOf(WzAli,RealAli);Object.keys(RealAli).forEach(function(k){try{WzAli[k]=RealAli[k];}catch(e){}});}catch(e){}return WzAli;}try{Object.defineProperty(window,'Aliplayer',{configurable:true,enumerable:true,get:function(){return _origAli;},set:function(v){_origAli=wrapAli(v);}});}catch(e){}var of=window.fetch;if(of){window.fetch=function(i,init){var origUrl=typeof i==='string'?i:(i&&i.url?i.url:'');var meth=String((init&&init.method)||(i&&i.method)||'GET').toUpperCase();var nonGet=meth!=='GET'&&meth!=='HEAD';if(isTelem(origUrl)){return Promise.resolve(new Response('',{status:204}));}if(typeof i==='string')i=rw(i,false,nonGet);else if(i&&typeof URL!=='undefined'&&i instanceof URL)i=rw(i.toString(),false,nonGet);else if(i&&typeof Request!=='undefined'&&i instanceof Request){var nu=rw(i.url,false,nonGet);if(nu!==i.url)i=new Request(nu,i);}return of.call(this,i,init).then(function(r){if(!r.ok&&!isTelem(origUrl))hadErr=true;return r;},function(e){if(!isTelem(origUrl))hadErr=true;throw e;});};}var ox=XMLHttpRequest.prototype.open;var os=XMLHttpRequest.prototype.send;XMLHttpRequest.prototype.open=function(m,u){var ou=typeof u==='string'?u:'';var meth=String(m||'GET').toUpperCase();var nonGet=meth!=='GET'&&meth!=='HEAD';if(isTelem(ou)){this._wzSkipTelem=true;return ox.call(this,'GET','data:text/plain;charset=utf-8,');}this._wzSkipTelem=false;arguments[1]=typeof u==='string'?rw(u,false,nonGet):u;try{this.addEventListener('load',function(){if(!this._wzSkipTelem&&this.status>=400&&!isTelem(ou)){hadErr=true;var rt='';try{rt=String(this.responseText||'');}catch(e){}if(this.status===404&&/pull stream url dont exist/i.test(rt)){isOffAir=true;setTimeout(function(){if(!hasVideo)showDiag();},1200);}}});}catch(e){}return ox.apply(this,arguments);};XMLHttpRequest.prototype.send=function(body){if(this._wzSkipTelem){var self=this;setTimeout(function(){try{Object.defineProperty(self,'readyState',{value:4,configurable:true});Object.defineProperty(self,'status',{value:204,configurable:true});Object.defineProperty(self,'responseText',{value:'',configurable:true});if(self.onreadystatechange)self.onreadystatechange();if(self.onload)self.onload();}catch(e){}},0);return;}return os.apply(this,arguments);};['HTMLScriptElement','HTMLImageElement','HTMLIFrameElement','HTMLMediaElement','HTMLSourceElement'].forEach(function(cls){try{var pr=window[cls]&&window[cls].prototype;if(!pr)return;var isIf=cls==='HTMLIFrameElement';var d=Object.getOwnPropertyDescriptor(pr,'src');if(d&&d.set){Object.defineProperty(pr,'src',{configurable:true,enumerable:true,get:d.get,set:function(v){if(isIf){try{this.setAttribute('referrerpolicy','origin');}catch(e){}}return d.set.call(this,rw(v,isIf,false));}});}}catch(e){}});try{var lpr=window.HTMLLinkElement&&window.HTMLLinkElement.prototype;var ld=lpr&&Object.getOwnPropertyDescriptor(lpr,'href');if(ld&&ld.set){Object.defineProperty(lpr,'href',{configurable:true,enumerable:true,get:ld.get,set:function(v){return ld.set.call(this,rw(v,false,false));}});}}catch(e){}function patchVid(v){try{if(!v||v.dataset._wzP)return;v.dataset._wzP='1';v.muted=true;v.defaultMuted=true;v.playsInline=true;v.autoplay=true;v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');v.addEventListener('canplay',function(){setTimeout(function(){try{if(v.paused&&v.readyState>=2){var pr=v.play();if(pr&&pr.catch)pr.catch(function(){});}}catch(e){}},200);});v.addEventListener('playing',function(){onActive(null);});v.addEventListener('timeupdate',function(){if(!hasVideo&&v.readyState>=2&&v.currentTime>0)onActive(null);});if(v.readyState>=2&&!v.paused){onActive(null);}}catch(e){}}function scanVids(){try{document.querySelectorAll('video').forEach(patchVid);}catch(e){}}function hideDiag(){var el=document.getElementById('wz-tv-diag');if(el)el.style.display='none';}function showDiag(){try{var vids=document.querySelectorAll('video');for(var i=0;i<vids.length;i++){if(vids[i].readyState>=2){onActive(null);return;}}var ifs=document.querySelectorAll('iframe');if(ifs.length>0&&!hadErr){return;}var el=document.getElementById('wz-tv-diag');if(!el){el=document.createElement('div');el.id='wz-tv-diag';el.style.cssText='position:fixed;inset:0;z-index:99999;background:#07131a;color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px;text-align:center;';(document.body||document.documentElement).appendChild(el);}var title=isOffAir?'Live stream has not started yet':'Live TV is currently unavailable';var desc='Please try again shortly or switch to an alternate source.';el.innerHTML='<div style="font-size:13px;font-weight:800;color:#fde68a;">'+title+'</div><div style="font-size:11px;color:#94a3b8;max-width:340px;">'+desc+'</div><div style="display:flex;gap:8px;margin-top:6px;"><button onclick="window.location.reload()" style="background:#10b981;color:#052e16;border:0;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">Retry</button><button onclick="var u=new URL(location.href);u.searchParams.set(\\'alt\\',u.searchParams.get(\\'alt\\')===\\'1\\'?\\'0\\':\\'1\\');location.href=u.toString();" style="background:#1e293b;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">Alt Source</button></div>';}catch(e){}}document.addEventListener('DOMContentLoaded',scanVids);if(window.MutationObserver){try{new MutationObserver(scanVids).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}}setTimeout(scanVids,400);setTimeout(scanVids,1600);setTimeout(showDiag,15000);})();</script>`;
    return /<head([^>]*)>/i.test(cleaned)
      ? cleaned.replace(/<head([^>]*)>/i, `<head$1>${tvStyle}${shim}`)
      : `${tvStyle}${shim}${cleaned}`;
  };

  // Relay proxy for upstream players injecting window.location.origin + /api/v/stream-relay?target=...
  // MUST accept GET, POST, OPTIONS (AliPlayer ARTC/WebRTC signaling sends POST JSON offers!)
  app.all('/api/v/stream-relay', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    const rawTarget = String(req.query.target || '').trim();
    if (!rawTarget) {
      res.status(400).send('Missing target.');
      return;
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).send('Stream relay not configured.');
      return;
    }
    let targetUrl: URL;
    try {
      targetUrl = await assertSafePublicUrl(rawTarget);
    } catch {
      res.status(400).send('Blocked target URL.');
      return;
    }
    const targetHost = targetUrl.hostname.toLowerCase();
    if (targetHost.endsWith('xfeed247.live') && targetUrl.protocol === 'http:') {
      targetUrl.protocol = 'https:';
    }
    const diamondHost = new URL(cfg.baseUrl).hostname.toLowerCase();
    if (
      targetHost !== diamondHost &&
      !isVerifiedTvStreamHost(targetHost) &&
      !targetHost.endsWith('xfeed247.live') &&
      !targetHost.endsWith('livestream11.com')
    ) {
      res.status(403).send('Disallowed stream relay target.');
      return;
    }
    registerTvStreamHost(targetUrl.toString(), cfg.baseUrl);
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36';
    const fwdMethod = ['GET', 'POST', 'PUT', 'HEAD'].includes(req.method) ? req.method : 'GET';
    const incomingCt = String(req.headers['content-type'] || '').trim();
    const hasBody = fwdMethod !== 'GET' && fwdMethod !== 'HEAD';
    let fwdBody: string | undefined;
    if (hasBody) {
      if (Buffer.isBuffer(req.body)) {
        fwdBody = req.body.toString('utf8');
      } else if (typeof req.body === 'string' && req.body.length > 0) {
        fwdBody = req.body;
      } else if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
        const keys = Object.keys(req.body);
        if (keys.length === 1 && req.body[keys[0]] === '' && (keys[0].trim().startsWith('{') || keys[0].trim().startsWith('['))) {
          fwdBody = keys[0];
        } else {
          fwdBody = JSON.stringify(req.body);
        }
      } else if (!req.readableEnded) {
        fwdBody = await new Promise<string | undefined>((resolve) => {
          const chunks: Buffer[] = [];
          let total = 0;
          const timer = setTimeout(() => resolve(chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined), 4000);
          req.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total <= 2 * 1024 * 1024) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          req.on('end', () => {
            clearTimeout(timer);
            resolve(chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined);
          });
          req.on('error', () => {
            clearTimeout(timer);
            resolve(undefined);
          });
        });
      }
    }
    const trimmedBody = (fwdBody || '').trim();
    const looksJson = trimmedBody.startsWith('{') || trimmedBody.startsWith('[');
    const effectiveCt = looksJson ? 'application/json' : incomingCt;
    const sendRelayResponse = async (upstreamRes: globalThis.Response) => {
      const ct = upstreamRes.headers.get('content-type') || 'application/octet-stream';
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'no-store');
      const isRealHls =
        upstreamRes.ok &&
        !ct.toLowerCase().includes('text/html') &&
        (ct.toLowerCase().includes('mpegurl') || /\.m3u8(\?|$)/i.test(targetUrl.pathname + targetUrl.search));
      if (isRealHls) {
        const playlist = await upstreamRes.text();
        const rewritten = playlist
          .split(/\r?\n/)
          .map((line) => {
            const tr = line.trim();
            if (!tr) return line;
            const rwLine = (uStr: string) => {
              try {
                const abs = new URL(uStr, targetUrl.toString());
                if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return uStr;
                registerTvStreamHost(abs.toString(), targetUrl.origin);
                return `/api/diamond/sports/tv-asset?u=${encodeURIComponent(abs.toString())}`;
              } catch {
                return uStr;
              }
            };
            if (tr.startsWith('#')) return line.replace(/URI="([^"]+)"/gi, (_m, uri) => `URI="${rwLine(uri)}"`);
            return rwLine(tr);
          })
          .join('\n');
        res.status(upstreamRes.status).send(rewritten);
        return;
      }
      const buf = Buffer.from(await upstreamRes.arrayBuffer());
      if (upstreamRes.ok && ct.toLowerCase().includes('octet-stream') && buf.length > 0 && buf[0] === 0x7b) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.status(upstreamRes.status).send(buf);
    };
    try {
      let r: globalThis.Response | null = null;
      const storedRef = getTvHostReferer(targetHost);
      const isTrustedPlayerRef = (() => {
        if (!storedRef || storedRef === cfg.baseUrl) return false;
        try {
          const sh = new URL(storedRef).hostname.toLowerCase();
          return sh !== targetHost && !sh.includes('winzilla');
        } catch {
          return false;
        }
      })();
      const refOrigin = targetHost.endsWith('xfeed247.live')
        ? isTrustedPlayerRef && storedRef!.toLowerCase().includes('livestream11.com')
          ? storedRef!
          : 'https://playg3.livestream11.com'
        : isTrustedPlayerRef
          ? storedRef!
          : targetUrl.origin;

      // 1) Try direct fetch with the player's required Referer/Origin (preserves POST WebRTC SDP & HLS)
      try {
        const directHeaders: Record<string, string> = {
          'User-Agent': ua,
          Referer: `${refOrigin.replace(/\/+$/, '')}/`,
          Origin: refOrigin.replace(/\/+$/, ''),
          Accept: String(req.headers.accept || '*/*'),
        };
        if (hasBody && effectiveCt) directHeaders['Content-Type'] = effectiveCt;
        const directRes = await fetch(targetUrl.toString(), {
          method: fwdMethod,
          headers: directHeaders,
          body: fwdBody,
          signal: AbortSignal.timeout(8000),
        });
        if (directRes.status !== 403 && directRes.status !== 401 && directRes.status !== 404) {
          r = directRes;
        } else if (directRes.status === 404) {
          const clonedText = await directRes.clone().text().catch(() => '');
          if (/pull stream url dont exist/i.test(clonedText)) {
            r = directRes;
          }
        }
      } catch {
        // Fall through to upstream relay
      }

      // 2) Fallback through provider's /api/v/stream-relay with license key
      if (!r) {
        const upstreamRelay = new URL(`${cfg.baseUrl}/api/v/stream-relay`);
        upstreamRelay.searchParams.set('target', targetUrl.toString());
        upstreamRelay.searchParams.set('key', cfg.apiKey);
        const relayHeaders: Record<string, string> = {
          'x-client-license-key': cfg.apiKey,
          'User-Agent': ua,
          Referer: `${cfg.baseUrl}/`,
          Origin: cfg.baseUrl,
          Accept: String(req.headers.accept || '*/*'),
        };
        if (hasBody && effectiveCt) relayHeaders['Content-Type'] = effectiveCt;
        r = await fetch(upstreamRelay.toString(), {
          method: fwdMethod,
          headers: relayHeaders,
          body: fwdBody,
          signal: AbortSignal.timeout(10000),
        });
      }
      await sendRelayResponse(r);
    } catch {
      res.status(502).send('Stream relay failed.');
    }
  });

  // Same-origin media/HTML/HLS proxy strictly for diamondHost + server-verified match TV CDN hosts
  app.get('/api/diamond/sports/tv-asset', async (req, res) => {
    const rawU = String(req.query.u || '').trim();
    if (!rawU) {
      res.status(400).send('Missing URL.');
      return;
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).send('TV proxy not configured.');
      return;
    }
    let target: URL;
    try {
      target = await assertSafePublicUrl(rawU);
    } catch {
      res.status(400).send('Blocked URL.');
      return;
    }
    const diamondHost = new URL(cfg.baseUrl).hostname.toLowerCase();
    const targetHost = target.hostname.toLowerCase();
    if (targetHost !== diamondHost && !isVerifiedTvStreamHost(targetHost)) {
      res.status(403).send('Disallowed asset origin.');
      return;
    }
    const isDiamondTarget = targetHost === diamondHost;
    if (isDiamondTarget && !target.searchParams.get('key')) {
      target.searchParams.set('key', cfg.apiKey);
    }
    const relaySubTarget = target.searchParams.get('target');
    if (isDiamondTarget && relaySubTarget) {
      registerTvStreamHost(relaySubTarget, cfg.baseUrl);
    }
    const wantsHtml = String(req.headers.accept || '').toLowerCase().includes('text/html');
    const sendHtmlError = (status: number, headline: string, detail: string) => {
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      res.removeHeader('X-Frame-Options');
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.status(status).send(
        `<!doctype html><html><body style="margin:0;background:#07131a;color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;height:100vh;text-align:center;padding:18px;"><div style="font-size:12.5px;font-weight:800;color:#fde68a;">${esc(headline)}</div><div style="font-size:11px;color:#94a3b8;max-width:400px;word-break:break-word;">${esc(detail)}</div><div style="display:flex;gap:8px;margin-top:4px;"><button onclick="window.location.reload()" style="background:#10b981;color:#052e16;border:0;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">Retry</button></div></body></html>`
      );
    };
    const startedAt = Date.now();
    let fetchPhase = 'headers';
    let refUsedLabel = '';
    try {
      const reqOriginHdr = String(req.headers.origin || '').trim();
      const reqRefHdr = String(req.headers.referer || '').trim();
      let reqAppOrigin = '';
      if (/^https?:\/\/[^/\s]+$/i.test(reqOriginHdr)) {
        reqAppOrigin = reqOriginHdr.replace(/\/+$/, '');
      } else if (reqRefHdr) {
        try {
          reqAppOrigin = new URL(reqRefHdr).origin;
        } catch {}
      }
      if (!reqAppOrigin && process.env.APP_URL) {
        try {
          reqAppOrigin = new URL(process.env.APP_URL).origin;
        } catch {}
      }
      const isMediaPlayerPath = target.pathname.toLowerCase().startsWith('/mediaplayer/');
      const storedParent = getTvHostReferer(targetHost);
      const effectiveRef =
        isDiamondTarget && isMediaPlayerPath && reqAppOrigin
          ? reqAppOrigin
          : isDiamondTarget
          ? cfg.baseUrl
          : storedParent && storedParent !== cfg.baseUrl
          ? storedParent
          : reqAppOrigin || target.origin;
      refUsedLabel = (() => {
        try {
          return new URL(effectiveRef).hostname;
        } catch {
          return effectiveRef;
        }
      })();
      const buildHeaders = (refBase: string, includeOrigin: boolean, isDia: boolean): Record<string, string> => {
        const h: Record<string, string> = {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: `${refBase.replace(/\/+$/, '')}/`,
          ...(includeOrigin ? { Origin: refBase.replace(/\/+$/, '') } : {}),
          Accept: wantsHtml ? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' : '*/*',
          'Accept-Language': 'en-US,en;q=0.9',
          ...(wantsHtml
            ? {
                'Sec-Fetch-Dest': 'iframe',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Site': 'cross-site',
                'Upgrade-Insecure-Requests': '1',
              }
            : {}),
        };
        if (isDia) {
          h['x-client-license-key'] = cfg.apiKey;
        }
        if (typeof req.headers.range === 'string' && req.headers.range) {
          h.Range = req.headers.range;
        }
        return h;
      };
      const reqTimeoutMs = wantsHtml ? 15000 : 10000;
      let hopUrl = target;
      let hopIsDia = isDiamondTarget;
      let resp: globalThis.Response | null = null;
      let finalHopUrl = target.toString();
      for (let hop = 0; hop < 5; hop++) {
        fetchPhase = hop > 0 ? `redirect-${hop}` : 'headers';
        const hopRef =
          hopIsDia && hopUrl.pathname.toLowerCase().startsWith('/mediaplayer/') && reqAppOrigin
            ? reqAppOrigin
            : hopIsDia
            ? cfg.baseUrl
            : effectiveRef;
        let cur = await fetch(hopUrl.toString(), {
          redirect: 'manual',
          headers: buildHeaders(hopRef, !hopIsDia, hopIsDia),
          signal: AbortSignal.timeout(reqTimeoutMs),
        });
        if (hopIsDia && (cur.status === 401 || cur.status === 403)) {
          const altRef = hopRef === cfg.baseUrl ? reqAppOrigin : cfg.baseUrl;
          if (altRef && altRef !== hopRef) {
            try {
              cur = await fetch(hopUrl.toString(), {
                redirect: 'manual',
                headers: buildHeaders(altRef, altRef !== cfg.baseUrl, true),
                signal: AbortSignal.timeout(8000),
              });
            } catch {}
          }
        }
        if (cur.status >= 300 && cur.status < 400) {
          const loc = cur.headers.get('location');
          if (!loc) {
            resp = cur;
            break;
          }
          let nextUrl: URL;
          try {
            nextUrl = await assertSafePublicUrl(new URL(loc, hopUrl.toString()).toString());
          } catch {
            res.status(403).send('Blocked redirect target.');
            return;
          }
          const nextIsDia = nextUrl.hostname.toLowerCase() === diamondHost;
          registerTvStreamHost(nextUrl.toString(), hopUrl.origin);
          const hasSecret =
            Boolean(cfg.apiKey && nextUrl.toString().includes(cfg.apiKey)) ||
            /[?&](?:key|api_key)=/i.test(nextUrl.search);
          if (wantsHtml && !nextIsDia && nextUrl.protocol === 'https:' && !hasSecret) {
            const escLoc = nextUrl.toString().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
            res.removeHeader('X-Frame-Options');
            res.removeHeader('Content-Security-Policy');
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.status(200).send(
              `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;border:0;background:#000;overflow:hidden;display:block}</style></head><body><iframe src="${escLoc}" referrerpolicy="origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></body></html>`
            );
            return;
          }
          if (nextIsDia && !nextUrl.searchParams.get('key')) {
            nextUrl.searchParams.set('key', cfg.apiKey);
          }
          hopUrl = nextUrl;
          hopIsDia = nextIsDia;
          finalHopUrl = nextUrl.toString();
          continue;
        }
        resp = cur;
        finalHopUrl = cur.url || hopUrl.toString();
        break;
      }
      if (!resp) {
        if (wantsHtml) {
          sendHtmlError(200, `Too many redirects (${target.hostname})`, `${target.pathname} redirected more than 5 times.`);
          return;
        }
        res.status(502).send('Too many redirects.');
        return;
      }
      fetchPhase = 'body';
      if (!resp.ok && resp.status !== 206) {
        if (wantsHtml) {
          sendHtmlError(
            200,
            'Live TV is temporarily unavailable',
            'Please try again shortly.'
          );
          return;
        }
        res.status(resp.status).send('Asset unavailable.');
        return;
      }
      const resolvedBase = finalHopUrl || target.toString();
      let resolvedUrlObj: URL;
      try {
        resolvedUrlObj = await assertSafePublicUrl(resolvedBase);
        registerTvStreamHost(resolvedUrlObj.toString());
      } catch {
        res.status(403).send('Blocked redirect target.');
        return;
      }

      const rawCt = resp.headers.get('content-type') || 'application/octet-stream';
      const pathLow = (resolvedUrlObj.pathname + resolvedUrlObj.search).toLowerCase();
      const expectsJs = /\.m?js(\?|$)/.test(resolvedUrlObj.pathname.toLowerCase());
      if (expectsJs && rawCt.toLowerCase().includes('text/html') && !wantsHtml) {
        res.status(404).setHeader('Content-Type', 'application/javascript; charset=utf-8').send('// Upstream JS returned HTML fallback');
        return;
      }
      const isM3u8 = rawCt.toLowerCase().includes('mpegurl') || /\.m3u8(\?|$)/.test(pathLow);
      const isTs = /\.ts(\?|$)/.test(pathLow);
      const isMp4 = /\.m4s(\?|$)|\.mp4(\?|$)/.test(pathLow);
      const isJs = expectsJs && !rawCt.toLowerCase().includes('html');
      const ct = isM3u8
        ? 'application/vnd.apple.mpegurl'
        : isTs
        ? 'video/mp2t'
        : isMp4
        ? 'video/mp4'
        : isJs
        ? 'application/javascript; charset=utf-8'
        : rawCt;
      const ctLow = ct.toLowerCase();
      res.removeHeader('X-Frame-Options');
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'no-store');
      const acceptRanges = resp.headers.get('accept-ranges');
      const contentRange = resp.headers.get('content-range');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      if (contentRange) res.setHeader('Content-Range', contentRange);

      if (isM3u8) {
        const playlist = await resp.text();
        const rewrittenPlaylist = playlist
          .split(/\r?\n/)
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return line;
            const rewriteUrl = (uStr: string) => {
              try {
                const abs = new URL(uStr, resolvedBase);
                if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return uStr;
                registerTvStreamHost(abs.toString(), resolvedUrlObj.origin);
                if (abs.hostname.toLowerCase() === diamondHost) {
                  abs.searchParams.delete('key');
                  abs.searchParams.delete('api_key');
                }
                return `/api/diamond/sports/tv-asset?u=${encodeURIComponent(abs.toString())}`;
              } catch {
                return uStr;
              }
            };
            if (trimmed.startsWith('#')) {
              return line.replace(/URI="([^"]+)"/gi, (_m, uri) => `URI="${rewriteUrl(uri)}"`);
            }
            return rewriteUrl(trimmed);
          })
          .join('\n');
        res.status(resp.status).send(rewrittenPlaylist);
        return;
      }
      if (ctLow.includes('text/html')) {
        const htmlBody = await resp.text();
        if (!htmlBody || htmlBody.trim().length < 15) {
          sendHtmlError(
            200,
            'Live TV is temporarily unavailable',
            'Please try again shortly.'
          );
          return;
        }
        if (
          htmlBody.trim().length < 4000 &&
          (/Connecting to live stream\s*#?\d*/i.test(htmlBody) ||
            (/window\.location\.reload\s*\(/i.test(htmlBody) && !/<video|<source|\.m3u8|\.mp4|<iframe/i.test(htmlBody)))
        ) {
          sendHtmlError(
            200,
            'Live stream feed is waiting to go on air',
            'Upstream channel has not started video broadcast yet.'
          );
          return;
        }
        const outHtml = rewriteTvHtmlForProxy(htmlBody, resolvedBase, {
          diamondHost,
          apiKey: cfg.apiKey,
          allowDirectSameHostIframe: true,
        });
        res.status(resp.status).send(outHtml);
        return;
      }
      if (ctLow.includes('text/css')) {
        const cssBody = await resp.text();
        const rewrittenCss = cssBody.replace(/url\((['"]?)([^)'"]+)\1\)/gi, (_m, q, uVal) => {
          if (/^(?:data:|blob:|#)/i.test(uVal.trim())) return `url(${q}${uVal}${q})`;
          try {
            const abs = new URL(uVal.trim(), resolvedBase);
            if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return `url(${q}${uVal}${q})`;
            registerTvStreamHost(abs.toString());
            return `url(${q}/api/diamond/sports/tv-asset?u=${encodeURIComponent(abs.toString())}${q})`;
          } catch {
            return `url(${q}${uVal}${q})`;
          }
        });
        res.status(resp.status).send(rewrittenCss);
        return;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      res.status(resp.status).send(buf);
    } catch (e: any) {
      if (wantsHtml) {
        sendHtmlError(
          200,
          'Live TV is temporarily unavailable',
          'Please click Retry to reconnect.'
        );
        return;
      }
      res.status(502).send('Asset proxy failed.');
    }
  });

  app.get('/api/diamond/sports/tv-player/:gmid', async (req, res) => {
    const gmid = isValidDiamondGmid(req.params.gmid, 48);
    if (!gmid) {
      res.status(400).send('Invalid match ID.');
      return;
    }
    const cfg = getDiamondConfig();
    if (!cfg.configured) {
      res.status(503).send('Live TV service is not configured on server.');
      return;
    }
    const diamondHost = new URL(cfg.baseUrl).hostname.toLowerCase();
    const preferAlt = req.query.alt === '1';

    const sendHtml = (html: string, status = 200) => {
      res.removeHeader('X-Frame-Options');
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      const readyPing = `<script>try{window.parent&&window.parent.postMessage({type:'wz-tv-ready'},'*');}catch(e){}</script>`;
      const patched = /<head([^>]*)>/i.test(html)
        ? html.replace(/<head([^>]*)>/i, `<head$1>${readyPing}`)
        : `${readyPing}${html}`;
      res.status(status).send(patched);
    };

    const renderWrapperHtml = (embedUrl: string) => {
      const escaped = embedUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;width:100%;height:100%;min-height:240px;background:#000;overflow:hidden;font-family:system-ui,sans-serif}iframe{width:100%;height:100%;min-height:240px;border:0;display:block;background:#000}#st{position:fixed;inset:0;display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;color:#e2e8f0;font-size:12px;text-align:center;padding:16px;pointer-events:none;background:#061016;transition:opacity .25s}.btn{pointer-events:auto;background:#10b981;color:#052e16;border:0;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;display:none}</style></head><body><div id="st"><span id="st-txt">Connecting Live Stream...</span><button id="st-btn" class="btn" onclick="window.location.reload()">Retry Stream</button></div><iframe src="${escaped}" referrerpolicy="origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen onload="var e=document.getElementById('st');if(e)e.style.opacity='0';if(window._wTimer)clearTimeout(window._wTimer);"></iframe><script>window._wTimer=setTimeout(function(){var t=document.getElementById('st-txt');var b=document.getElementById('st-btn');if(t)t.textContent='Live stream is taking longer than expected. Click Retry Stream to reconnect.';if(b)b.style.display='inline-block';},8000);</script></body></html>`;
    };

    const renderHlsHtml = (rawStreamUrl: string) => {
      registerTvStreamHost(rawStreamUrl);
      const proxiedHls = `/api/diamond/sports/tv-asset?u=${encodeURIComponent(rawStreamUrl)}`;
      const safeJson = JSON.stringify(proxiedHls).replace(/</g, '\\u003c');
      return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;width:100%;height:100%;min-height:240px;background:#000;overflow:hidden;font-family:system-ui,sans-serif}video{width:100%;height:100%;min-height:240px;object-fit:contain;background:#000;display:block}#ov{position:fixed;inset:0;display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;background:rgba(6,16,22,.88);color:#e2e8f0;font-size:12px;text-align:center;padding:16px;z-index:20}#snd{position:fixed;right:10px;top:10px;z-index:30;background:rgba(14,107,92,.92);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer}.hide{display:none!important}.btn{background:#10b981;color:#052e16;border:0;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer}</style></head><body><video id="v" controls autoplay playsinline webkit-playsinline muted></video><div id="ov"><div id="msg">Connecting Live TV Stream...</div><button id="rty" class="btn hide" onclick="startPlay()">Retry Stream</button></div><button id="snd" class="hide" onclick="toggleMute()">Unmute</button><script>var src=${safeJson};var v=document.getElementById('v');var ov=document.getElementById('ov');var msg=document.getElementById('msg');var rty=document.getElementById('rty');var snd=document.getElementById('snd');var stallT=null;function clearStall(){if(stallT){clearTimeout(stallT);stallT=null;}}function armStall(){clearStall();stallT=setTimeout(function(){if(v.readyState<2){showErr('Live stream is currently unavailable. Please try again shortly.');}},8500);}function hideOv(){clearStall();ov.classList.add('hide');snd.classList.remove('hide');snd.textContent=v.muted?'Unmute':'Mute';}function showErr(t){clearStall();ov.classList.remove('hide');msg.textContent=t||'Live stream temporarily unavailable.';rty.classList.remove('hide');}function toggleMute(){try{v.muted=!v.muted;if(!v.muted)v.volume=1;snd.textContent=v.muted?'Unmute':'Mute';v.play().catch(function(){});}catch(e){}}function loadScript(u,cb,err){var s=document.createElement('script');s.src=u;s.onload=cb;s.onerror=err;document.head.appendChild(s);}function initHls(){v.muted=true;v.playsInline=true;armStall();if(window.Hls&&Hls.isSupported()){if(window._hls)try{window._hls.destroy();}catch(e){}var h=new Hls({enableWorker:true,lowLatencyMode:true,manifestLoadingMaxRetry:3,levelLoadingMaxRetry:3,fragLoadingMaxRetry:4});window._hls=h;h.loadSource(src);h.attachMedia(v);h.on(Hls.Events.MANIFEST_PARSED,function(){v.muted=true;v.play().catch(function(){});});h.on(Hls.Events.ERROR,function(ev,d){if(d&&d.fatal){if(d.type===Hls.ErrorTypes.NETWORK_ERROR)h.startLoad();else if(d.type===Hls.ErrorTypes.MEDIA_ERROR)h.recoverMediaError();else showErr('Stream offline or buffering stalled.');}});}else if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=src;v.addEventListener('loadedmetadata',function(){v.muted=true;v.play().catch(function(){});});v.addEventListener('error',function(){showErr('Stream failed to load.');});}else{showErr('HLS playback not supported on this browser.');}}function startPlay(){rty.classList.add('hide');ov.classList.remove('hide');msg.textContent='Connecting Live TV Stream...';if(window.Hls){initHls();return;}loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js',initHls,function(){loadScript('https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.17/hls.min.js',initHls,function(){showErr('Player library failed to load.');});});}v.addEventListener('playing',hideOv);v.addEventListener('loadeddata',hideOv);v.addEventListener('volumechange',function(){snd.textContent=v.muted?'Unmute':'Mute';});startPlay();</script></body></html>`;
    };

    const renderMp4Html = (rawStreamUrl: string) => {
      registerTvStreamHost(rawStreamUrl);
      const proxiedMp4 = `/api/diamond/sports/tv-asset?u=${encodeURIComponent(rawStreamUrl)}`;
      const escaped = proxiedMp4.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;width:100%;height:100%;min-height:240px;background:#000;overflow:hidden;font-family:system-ui,sans-serif}video{width:100%;height:100%;min-height:240px;object-fit:contain;background:#000;display:block}#ov{position:fixed;inset:0;display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;background:rgba(6,16,22,.85);color:#e2e8f0;font-size:12px;text-align:center;padding:16px;z-index:20}#snd{position:fixed;right:10px;top:10px;z-index:30;background:rgba(14,107,92,.92);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer}.hide{display:none!important}.btn{background:#10b981;color:#052e16;border:0;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer}</style></head><body><video id="v" src="${escaped}" controls autoplay playsinline webkit-playsinline muted></video><div id="ov"><div id="msg">Connecting Live TV Stream...</div><button id="rty" class="btn hide" onclick="retry()">Retry Stream</button></div><button id="snd" class="hide" onclick="toggleMute()">Unmute</button><script>var v=document.getElementById('v');var ov=document.getElementById('ov');var msg=document.getElementById('msg');var rty=document.getElementById('rty');var snd=document.getElementById('snd');function hideOv(){ov.classList.add('hide');snd.classList.remove('hide');snd.textContent=v.muted?'Unmute':'Mute';}function showErr(t){ov.classList.remove('hide');msg.textContent=t||'Live stream unavailable.';rty.classList.remove('hide');}function toggleMute(){v.muted=!v.muted;if(!v.muted)v.volume=1;snd.textContent=v.muted?'Unmute':'Mute';v.play().catch(function(){});}function retry(){rty.classList.add('hide');ov.classList.remove('hide');msg.textContent='Connecting Live TV Stream...';v.load();v.muted=true;v.play().catch(function(){});}v.addEventListener('loadeddata',hideOv);v.addEventListener('playing',hideOv);v.addEventListener('error',function(){showErr('Video failed to load or stream is off-air.');});v.addEventListener('volumechange',function(){snd.textContent=v.muted?'Unmute':'Mute';});setTimeout(function(){if(v.readyState<2)showErr('No video frames received yet. Match may be off-air.');},8500);</script></body></html>`;
    };

    const extractStreamOrNestedFromHtml = (rawHtml: string, origin: string): { hls?: string; mp4?: string; iframe?: string; redirect?: string } => {
      let unescaped = rawHtml
        .replace(/\\u002[fF]/g, '/')
        .replace(/\\\//g, '/')
        .replace(/&amp;/g, '&');
      if (/%3A%2F%2F/i.test(unescaped)) {
        try {
          unescaped += `\n${decodeURIComponent(unescaped.replace(/%(?![0-9A-Fa-f]{2})/g, '%25'))}`;
        } catch {
          // Ignore malformed percent sequences
        }
      }
      const atobMatches = [...unescaped.matchAll(/atob\(\s*['"]([A-Za-z0-9+/=]{20,})['"]\s*\)/g)];
      for (const m of atobMatches) {
        try {
          const decoded = Buffer.from(m[1], 'base64').toString('utf8');
          if (/https?:\/\/|\.m3u8|\.mp4/i.test(decoded)) unescaped += `\n${decoded}`;
        } catch {
          // Ignore invalid base64
        }
      }
      const normalizeFoundUrl = (raw: string): string => {
        const cleaned = raw.trim().replace(/[),;]+$/, '');
        if (cleaned.startsWith('//')) return `https:${cleaned}`;
        if (cleaned.startsWith('/')) return `${origin}${cleaned}`;
        try {
          return new URL(cleaned, `${origin}/`).toString();
        } catch {
          return cleaned;
        }
      };
      const hlsMatch = unescaped.match(/(?:https?:)?\/\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*/i);
      if (hlsMatch?.[0]) return { hls: normalizeFoundUrl(hlsMatch[0]) };
      const jsHlsMatch = unescaped.match(/(?:file|source|src|url|hls|playlist|stream|streamUrl)\s*[:=]\s*['"]([^'"]+\.m3u8[^'"]*)['"]/i);
      if (jsHlsMatch?.[1]) return { hls: normalizeFoundUrl(jsHlsMatch[1]) };
      const mp4Match = unescaped.match(/(?:https?:)?\/\/[^"'\\\s<>]+\.mp4[^"'\\\s<>]*/i);
      if (mp4Match?.[0]) return { mp4: normalizeFoundUrl(mp4Match[0]) };
      const iframeMatch =
        unescaped.match(/<iframe[^>]*\bsrc\s*=\s*["']([^"']+)["']/i) ||
        unescaped.match(/<iframe[^>]*\bsrc\s*=\s*([^\s>]+)/i) ||
        unescaped.match(/\.src\s*=\s*["'](https?:\/\/[^"']+)["']/i);
      if (iframeMatch?.[1]) {
        const s = normalizeFoundUrl(iframeMatch[1].replace(/^['"]|['"]$/g, ''));
        if (/^https?:\/\//i.test(s)) return { iframe: s };
      }
      const metaRefresh = unescaped.match(/http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"';>\s]+)/i);
      if (metaRefresh?.[1]) {
        const s = normalizeFoundUrl(metaRefresh[1]);
        if (/^https?:\/\//i.test(s)) return { redirect: s };
      }
      const jsRedirect = unescaped.match(
        /(?:window\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.(?:replace|assign)\(\s*['"]([^'"]+)['"]\s*\)/i
      );
      const redirTarget = jsRedirect?.[1] || jsRedirect?.[2];
      if (redirTarget) {
        const s = normalizeFoundUrl(redirTarget);
        if (/^https?:\/\//i.test(s)) return { redirect: s };
      }
      return {};
    };

    const getReqAppOrigin = (): string => {
      const reqOriginHdr = String(req.headers.origin || '').trim();
      const reqRefHdr = String(req.headers.referer || '').trim();
      if (/^https?:\/\/[^/\s]+$/i.test(reqOriginHdr)) return reqOriginHdr.replace(/\/+$/, '');
      if (reqRefHdr) {
        try {
          return new URL(reqRefHdr).origin;
        } catch {}
      }
      if (process.env.APP_URL) {
        try {
          return new URL(process.env.APP_URL).origin;
        } catch {}
      }
      return '';
    };
    const reqAppOrigin = getReqAppOrigin();

    const isDiamondConnectingStub = (html: string): boolean => {
      const t = html.trim();
      if (!t || t.length > 4000) return false;
      return (
        /Connecting to live stream\s*#?\d*/i.test(t) ||
        (/window\.location\.reload\s*\(/i.test(t) && !/<video|<source|\.m3u8|\.mp4|<iframe/i.test(t))
      );
    };

    const artcProbeCache = (globalThis as any).__wzArtcProbeCache || ((globalThis as any).__wzArtcProbeCache = new Map<string, { live: boolean; expiresAt: number }>());
    const probeArtcStreamLive = async (rawArtcUrl: string, refOrigin: string): Promise<boolean> => {
      try {
        const cleanArtc = rawArtcUrl.replace(/&amp;/g, '&').trim();
        if (!cleanArtc.toLowerCase().startsWith('artc://')) return true;
        const cacheKey = cleanArtc.split('?')[0].toLowerCase();
        const cached = artcProbeCache.get(cacheKey);
        if (cached && Date.now() < cached.expiresAt) return cached.live;
        const sigUrl = cleanArtc.replace(/^artc:\/\//i, 'https://');
        await assertSafePublicUrl(sigUrl);
        const refBase = /livestream11\.com/i.test(refOrigin) ? refOrigin : 'https://playg3.livestream11.com';
        const probeSdp = [
          'v=0',
          'o=- 42156235 2 IN IP4 127.0.0.1',
          's=-',
          't=0 0',
          'a=group:BUNDLE 0 1',
          'a=extmap-allow-mixed',
          'a=msid-semantic: WMS',
          'm=audio 9 UDP/TLS/RTP/SAVPF 111',
          'c=IN IP4 0.0.0.0',
          'a=rtcp:9 IN IP4 0.0.0.0',
          'a=ice-ufrag:abcd',
          'a=ice-pwd:abcdefghijklmnopqrstuvwx',
          'a=ice-options:trickle',
          'a=fingerprint:sha-256 00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF',
          'a=setup:actpass',
          'a=mid:0',
          'a=recvonly',
          'a=rtcp-mux',
          'a=rtpmap:111 opus/48000/2',
          'm=video 9 UDP/TLS/RTP/SAVPF 96',
          'c=IN IP4 0.0.0.0',
          'a=rtcp:9 IN IP4 0.0.0.0',
          'a=ice-ufrag:abcd',
          'a=ice-pwd:abcdefghijklmnopqrstuvwx',
          'a=ice-options:trickle',
          'a=fingerprint:sha-256 00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF',
          'a=setup:actpass',
          'a=mid:1',
          'a=recvonly',
          'a=rtcp-mux',
          'a=rtpmap:96 H264/90000',
          '',
        ].join('\r\n');
        const sigRes = await fetch(sigUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Referer: `${refBase.replace(/\/+$/, '')}/`,
            Origin: refBase.replace(/\/+$/, ''),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          },
          body: JSON.stringify({
            version: 2,
            sdk_version: '0.0.1',
            mode: 'live',
            pull_streams: [{ url: cleanArtc, amsid: ['rts audio'], vmsid: ['rts video'] }],
            jsep: { type: 'offer', sdp: probeSdp },
          }),
          signal: AbortSignal.timeout(Math.max(900, Math.min(2000, deadlineAt - Date.now()))),
        });
        const sigText = await sigRes.text().catch(() => '');
        const isOffAir = sigRes.status === 404 && /pull stream url dont exist/i.test(sigText);
        const live = !isOffAir;
        artcProbeCache.set(cacheKey, { live, expiresAt: Date.now() + (live ? 20000 : 12000) });
        return live;
      } catch {
        return true;
      }
    };

    let sawConnectingStub = false;
    const deadlineAt = Date.now() + 11500;
    const attemptLogs: string[] = [];
    const visitedUrls = new Set<string>();
    const resolveAndServeUrl = async (rawTarget: string, depth = 0, parentOrigin?: string): Promise<boolean> => {
      if (depth > 4) return false;
      let target: URL;
      try {
        target = await assertSafePublicUrl(rawTarget);
      } catch {
        return false;
      }
      const isDiamondTarget = target.hostname.toLowerCase() === diamondHost;
      if (Date.now() >= deadlineAt) {
        if (!isDiamondTarget && target.protocol === 'https:') {
          sendHtml(renderWrapperHtml(target.toString()));
          return true;
        }
        attemptLogs.push(`${target.hostname}:deadline`);
        return false;
      }
      const visitKey = target.origin + target.pathname + target.search.replace(/([?&])key=[^&]*&?/g, '$1');
      if (visitedUrls.has(visitKey)) return false;
      visitedUrls.add(visitKey);

      registerTvStreamHost(target.toString(), parentOrigin);

      if (/\.m3u8(\?|$)/i.test(target.pathname + target.search)) {
        const clean = stripDiamondKeyFromUrl(target.toString(), cfg.apiKey) || target.toString();
        sendHtml(renderHlsHtml(clean));
        return true;
      }
      if (/\.mp4(\?|$)/i.test(target.pathname + target.search)) {
        const clean = stripDiamondKeyFromUrl(target.toString(), cfg.apiKey) || target.toString();
        sendHtml(renderMp4Html(clean));
        return true;
      }

      if (isDiamondTarget && !target.searchParams.get('key')) {
        target.searchParams.set('key', cfg.apiKey);
      }

      const makeHdrs = (refBase: string, withOrigin: boolean, isDia: boolean): Record<string, string> => {
        const h: Record<string, string> = {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: `${refBase.replace(/\/+$/, '')}/`,
          ...(withOrigin ? { Origin: refBase.replace(/\/+$/, '') } : {}),
          Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Sec-Fetch-Dest': 'iframe',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'cross-site',
          'Upgrade-Insecure-Requests': '1',
        };
        if (isDia) {
          h['x-client-license-key'] = cfg.apiKey;
        }
        return h;
      };

      let resp: globalThis.Response | null = null;
      let finalUrl = target.toString();
      try {
        let hopUrl = target;
        let hopIsDia = isDiamondTarget;
        for (let hop = 0; hop < 4; hop++) {
          const hopRef =
            hopIsDia && hopUrl.pathname.toLowerCase().startsWith('/mediaplayer/') && reqAppOrigin
              ? reqAppOrigin
              : hopIsDia
              ? cfg.baseUrl
              : parentOrigin && parentOrigin !== cfg.baseUrl
              ? parentOrigin
              : reqAppOrigin || hopUrl.origin;
          const fetchTimeoutMs = Math.max(1000, Math.min(3200, deadlineAt - Date.now()));
          let cur = await fetch(hopUrl.toString(), {
            redirect: 'manual',
            headers: makeHdrs(hopRef, !hopIsDia, hopIsDia),
            signal: AbortSignal.timeout(fetchTimeoutMs),
          });
          if (hopIsDia && (cur.status === 401 || cur.status === 403) && deadlineAt - Date.now() > 1200) {
            const altRef = hopRef === cfg.baseUrl ? reqAppOrigin : cfg.baseUrl;
            if (altRef && altRef !== hopRef) {
              cur = await fetch(hopUrl.toString(), {
                redirect: 'manual',
                headers: makeHdrs(altRef, altRef !== cfg.baseUrl, true),
                signal: AbortSignal.timeout(Math.max(1000, Math.min(2500, deadlineAt - Date.now()))),
              });
            }
          }
          if (cur.status >= 300 && cur.status < 400) {
            const loc = cur.headers.get('location');
            if (!loc) {
              resp = cur;
              break;
            }
            const nextUrl = await assertSafePublicUrl(new URL(loc, hopUrl.toString()).toString());
            const nextIsDia = nextUrl.hostname.toLowerCase() === diamondHost;
            registerTvStreamHost(nextUrl.toString(), hopUrl.origin);
            const hasSecret =
              Boolean(cfg.apiKey && nextUrl.toString().includes(cfg.apiKey)) ||
              /[?&](?:key|api_key)=/i.test(nextUrl.search);
            if (!nextIsDia && nextUrl.protocol === 'https:' && !hasSecret) {
              if (/\.m3u8(\?|$)/i.test(nextUrl.pathname + nextUrl.search)) {
                sendHtml(renderHlsHtml(nextUrl.toString()));
                return true;
              }
              if (/\.mp4(\?|$)/i.test(nextUrl.pathname + nextUrl.search)) {
                sendHtml(renderMp4Html(nextUrl.toString()));
                return true;
              }
              sendHtml(renderWrapperHtml(nextUrl.toString()));
              return true;
            }
            if (nextIsDia && !nextUrl.searchParams.get('key')) {
              nextUrl.searchParams.set('key', cfg.apiKey);
            }
            hopUrl = nextUrl;
            hopIsDia = nextIsDia;
            finalUrl = nextUrl.toString();
            continue;
          }
          resp = cur;
          finalUrl = cur.url || hopUrl.toString();
          break;
        }
      } catch {
        attemptLogs.push(`${target.hostname}:timeout`);
        if (!isDiamondTarget && target.protocol === 'https:') {
          sendHtml(renderWrapperHtml(target.toString()));
          return true;
        }
        return false;
      }
      if (!resp || !resp.ok) {
        attemptLogs.push(`${target.hostname}:${resp ? resp.status : 'redir'}`);
        if (!isDiamondTarget && target.protocol === 'https:') {
          sendHtml(renderWrapperHtml(target.toString()));
          return true;
        }
        return false;
      }

      try {
        await assertSafePublicUrl(finalUrl);
        registerTvStreamHost(finalUrl);
      } catch {
        return false;
      }

      if (/\.m3u8(\?|$)/i.test(finalUrl)) {
        sendHtml(renderHlsHtml(stripDiamondKeyFromUrl(finalUrl, cfg.apiKey) || finalUrl));
        return true;
      }
      if (/\.mp4(\?|$)/i.test(finalUrl)) {
        sendHtml(renderMp4Html(stripDiamondKeyFromUrl(finalUrl, cfg.apiKey) || finalUrl));
        return true;
      }

      const ct = String(resp.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('mpegurl')) {
        sendHtml(renderHlsHtml(stripDiamondKeyFromUrl(finalUrl, cfg.apiKey) || finalUrl));
        return true;
      }

      let body = '';
      try {
        const remMs = Math.max(800, Math.min(3200, deadlineAt - Date.now()));
        body = await Promise.race([
          resp.text(),
          new Promise<string>((_, rej) => setTimeout(() => rej(new Error('body-timeout')), remMs)),
        ]);
      } catch {
        attemptLogs.push(`${target.hostname}:body-timeout`);
        if (!isDiamondTarget && target.protocol === 'https:') {
          sendHtml(renderWrapperHtml(target.toString()));
          return true;
        }
        return false;
      }
      if (!body || body.trim().length < 15) {
        attemptLogs.push(`${target.hostname}:empty`);
        return false;
      }
      if (/"success"\s*:\s*false/i.test(body.slice(0, 300))) {
        attemptLogs.push(`${target.hostname}:success-false`);
        return false;
      }

      if (ct.includes('json')) {
        try {
          const j = JSON.parse(body);
          const nested = extractDiamondTvCandidates(j, cfg.baseUrl, true);
          // Prefer any third-party HLS/MP4/iframe URLs first
          for (const nu of nested.urls) {
            try {
              const pu = new URL(nu);
              if (pu.hostname.toLowerCase() !== diamondHost || /\.(m3u8|mp4)(\?|$)/i.test(pu.pathname + pu.search)) {
                if (await resolveAndServeUrl(nu, depth + 1)) return true;
              }
            } catch {}
          }
          if (nested.iframeHtml) {
            const extracted = extractStreamOrNestedFromHtml(nested.iframeHtml, cfg.baseUrl);
            if (extracted.hls && (await resolveAndServeUrl(extracted.hls, depth + 1))) return true;
            if (extracted.mp4 && (await resolveAndServeUrl(extracted.mp4, depth + 1))) return true;
            if (extracted.iframe) {
              try {
                const iu = new URL(extracted.iframe);
                if (iu.hostname.toLowerCase() !== diamondHost) {
                  if (await resolveAndServeUrl(extracted.iframe, depth + 1)) return true;
                }
              } catch {}
            }
          }
          // Key-free Diamond mediaplayer iframe URL (load directly in browser using whitelisted domain + real IP)
          for (const nu of nested.urls) {
            try {
              const pu = new URL(nu);
              if (
                pu.protocol === 'https:' &&
                pu.hostname.toLowerCase() === diamondHost &&
                pu.pathname.toLowerCase().startsWith('/mediaplayer/')
              ) {
                pu.searchParams.delete('key');
                pu.searchParams.delete('api_key');
                const cleanUrl = pu.toString();
                if (!(cfg.apiKey && cleanUrl.includes(cfg.apiKey))) {
                  sendHtml(renderWrapperHtml(cleanUrl));
                  return true;
                }
              }
            } catch {}
          }
          for (const nu of nested.urls) {
            if (await resolveAndServeUrl(nu, depth + 1)) return true;
          }
        } catch {
          // Malformed JSON
        }
        return false;
      }

      if (
        /not\s+found|stream\s+offline|no\s+stream|refused\s+to\s+connect|invalid\s+key/i.test(body.slice(0, 400)) ||
        (/\/Images\/lock\.jpg/i.test(body) && !/<video|<source|artc:\/\/|\.m3u8|\.mp4/i.test(body))
      ) {
        attemptLogs.push(`${target.hostname}:no-stream`);
        return false;
      }

      if (isDiamondConnectingStub(body)) {
        sawConnectingStub = true;
        return false;
      }

      const artcMatch = body.match(/artc:\/\/[^"'\s<>\\]+/i);
      if (artcMatch?.[0]) {
        const refForArtc = new URL(finalUrl).origin;
        const artcLive = await probeArtcStreamLive(artcMatch[0], refForArtc);
        if (!artcLive) {
          sawConnectingStub = true;
          attemptLogs.push(`${new URL(finalUrl).hostname}:artc-off-air`);
          return false;
        }
      }

      const origin = new URL(finalUrl).origin;
      const extracted = extractStreamOrNestedFromHtml(body, origin);
      if (extracted.hls && (await resolveAndServeUrl(extracted.hls, depth + 1, origin))) return true;
      if (extracted.mp4 && (await resolveAndServeUrl(extracted.mp4, depth + 1, origin))) return true;
      if (extracted.iframe && (await resolveAndServeUrl(extracted.iframe, depth + 1, origin))) return true;
      if (extracted.redirect && (await resolveAndServeUrl(extracted.redirect, depth + 1, origin))) return true;

      // Serve sanitized HTML with shared asset proxy rewriting and clean autoplay shim
      const rewritten = rewriteTvHtmlForProxy(body, finalUrl, {
        diamondHost,
        apiKey: cfg.apiKey,
        allowDirectSameHostIframe: preferAlt,
      });
      sendHtml(rewritten);
      return true;
    };

    try {
      const candidateUrls: string[] = [];
      let fallbackHtml = '';
      const etId = resolveEtIdForGmid(gmid, req.query.etId);
      const cid = resolveCidForGmid(gmid, req.query.cid);
      const matchForTv = db.matches.find((m) => m.id.endsWith(`-${gmid}`));
      const isVirtualMatch = Boolean(matchForTv && isVirtualDiamondMatch(null, matchForTv.title, matchForTv.league));
      if (req.query.refresh === '1') {
        diamondTvCandidatesCache.delete(gmid);
      }
      const cachedCands = diamondTvCandidatesCache.get(gmid);
      if (cachedCands && Date.now() - cachedCands.fetchedAt < 2 * 60 * 1000 && (cachedCands.urls.length > 0 || cachedCands.iframeHtml)) {
        for (const u of cachedCands.urls) {
          registerTvStreamHost(u);
          if (!candidateUrls.includes(u)) candidateUrls.push(u);
        }
        if (cachedCands.iframeHtml) fallbackHtml = cachedCands.iframeHtml;
      } else {
        const matchTvProbes: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
          { ep: '/api/v/match-tv', q: cid ? { gmid, cid } : { gmid } },
          { ep: '/api/v/match-tv', q: { gmid, mode: 'html', ...(cid ? { cid } : {}) } },
          ...(etId ? [{ ep: '/api/v/match-tv', q: { gmid, etId } }] : []),
        ];
        const virtProbes: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
          { ep: '/api/v/tv', q: { gmid } },
          ...(etId ? [{ ep: '/api/v/tv', q: { gmid, etId } }, { ep: '/api/v/tv', q: { gmid, sid: etId } }] : []),
          { ep: '/vazirexch/tv', q: etId ? { gmid, etId } : { gmid } },
        ];
        const tvProbes: Array<{ ep: string; q: Record<string, string | undefined>; strict?: boolean }> = [
          ...(isVirtualMatch ? [...virtProbes, ...matchTvProbes] : [...matchTvProbes, ...virtProbes]),
          { ep: '/api/v/livetv', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/api/v/live_tv', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/api/v/stream', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/api/v/tv_url', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/vazirexch/livetv', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/vazirexch/stream', q: etId ? { gmid, etId } : { gmid } },
          { ep: '/vazirexch/gamedata', q: { gmid }, strict: true },
        ];
        const tvProbeResults = await Promise.allSettled(
          tvProbes.map((probe) => diamondFetchJson(probe.ep, probe.q, 2500))
        );
        for (let i = 0; i < tvProbes.length; i++) {
          const settled = tvProbeResults[i];
          if (settled.status !== 'fulfilled' || !settled.value.ok) continue;
          const parsed = extractDiamondTvCandidates(settled.value.data, cfg.baseUrl, !tvProbes[i].strict);
          for (const u of parsed.urls) {
            registerTvStreamHost(u, cfg.baseUrl);
            if (!candidateUrls.includes(u)) candidateUrls.push(u);
          }
          if (!fallbackHtml && parsed.iframeHtml) fallbackHtml = parsed.iframeHtml;
        }
        if (candidateUrls.length > 0 || fallbackHtml) {
          setBoundedMapEntry(
            diamondTvCandidatesCache,
            gmid,
            { urls: [...candidateUrls], iframeHtml: fallbackHtml, fetchedAt: Date.now() },
            500,
            (v) => Date.now() - v.fetchedAt > 10 * 60_000
          );
        }
      }
      const matchTvJsonCand = `${cfg.baseUrl}/api/v/match-tv?gmid=${encodeURIComponent(gmid)}${cid ? `&cid=${encodeURIComponent(cid)}` : ''}&key=${encodeURIComponent(cfg.apiKey)}`;
      const matchTvHtmlCand = `${cfg.baseUrl}/api/v/match-tv?gmid=${encodeURIComponent(gmid)}${cid ? `&cid=${encodeURIComponent(cid)}` : ''}&mode=html&key=${encodeURIComponent(cfg.apiKey)}`;
      const tvHtmlCand = `${cfg.baseUrl}/api/v/tv?gmid=${encodeURIComponent(gmid)}&mode=html&key=${encodeURIComponent(cfg.apiKey)}`;
      candidateUrls.push(
        ...(isVirtualMatch ? [tvHtmlCand, matchTvHtmlCand, matchTvJsonCand] : [matchTvHtmlCand, matchTvJsonCand, tvHtmlCand]),
        `${cfg.baseUrl}/mediaplayer/virtual/${encodeURIComponent(gmid)}?key=${encodeURIComponent(cfg.apiKey)}`,
        `${cfg.baseUrl}/mediaplayer/live/${encodeURIComponent(gmid)}?key=${encodeURIComponent(cfg.apiKey)}`,
        `${cfg.baseUrl}/mediaplayer/${encodeURIComponent(gmid)}?key=${encodeURIComponent(cfg.apiKey)}`
      );

      // For normal matches, ensure non-virtual endpoints/urls are tried ahead of /mediaplayer/virtual/
      const prioritizedCandidates = !isVirtualMatch
        ? [
            ...candidateUrls.filter((u) => !/\/mediaplayer\/virtual\//i.test(u)),
            ...candidateUrls.filter((u) => /\/mediaplayer\/virtual\//i.test(u)),
          ]
        : candidateUrls;
      const primaryGroup = prioritizedCandidates.filter((u) => /\/api\/v\/match-tv|livestream11\.com/i.test(u));
      const altGroup = prioritizedCandidates.filter((u) => !/\/api\/v\/match-tv|livestream11\.com/i.test(u));
      const orderedCandidates = preferAlt
        ? altGroup.length > 0
          ? [...altGroup, ...primaryGroup]
          : prioritizedCandidates.length > 1
            ? [...prioritizedCandidates.slice(1), prioritizedCandidates[0]]
            : prioritizedCandidates
        : prioritizedCandidates;

      if (req.query.inspect === '1') {
        const redactSafe = (txt: string) => {
          let out = cfg.apiKey ? txt.split(cfg.apiKey).join('[REDACTED]') : txt;
          out = out.replace(/([?&](?:key|api_key|token|sign|sig)=)[^&"'\\\s<>]+/gi, '$1[REDACTED]');
          return out;
        };
        const extractFocusSnippet = (txt: string) => {
          const compact = txt
            .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '<style>[css]</style>')
            .replace(/\s+/g, ' ')
            .trim();
          const headM = compact.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
          const bodyM = compact.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
          const combined =
            headM || bodyM
              ? `${headM?.[1] ? `[HEAD] ${headM[1]} ` : ''}${bodyM?.[1] ? `[BODY] ${bodyM[1]}` : ''}`.trim()
              : compact;
          return redactSafe(combined.slice(0, 950));
        };
        const inspectProbe = async (label: string, rawUrl: string, refBase?: string): Promise<Record<string, any>> => {
          const t0 = Date.now();
          let phase = 'headers';
          let refHost = '';
          try {
            const u = await assertSafePublicUrl(rawUrl);
            const isDia = u.hostname.toLowerCase() === diamondHost;
            if (isDia && !u.searchParams.get('key')) u.searchParams.set('key', cfg.apiKey);
            const chosenRef = refBase || (isDia ? cfg.baseUrl : reqAppOrigin || u.origin);
            try {
              refHost = new URL(chosenRef).hostname;
            } catch {}
            const r = await fetch(u.toString(), {
              redirect: 'manual',
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
                Referer: `${chosenRef.replace(/\/+$/, '')}/`,
                ...(isDia ? { 'x-client-license-key': cfg.apiKey } : {}),
                Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
                'Sec-Fetch-Dest': 'iframe',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Site': 'cross-site',
              },
              signal: AbortSignal.timeout(7000),
            });
            const loc = r.headers.get('location') || '';
            let redirectTo: string | null = null;
            if (loc) {
              try {
                const ru = new URL(loc, u.toString());
                redirectTo = redactSafe(ru.hostname + ru.pathname + ru.search).slice(0, 120);
              } catch {
                redirectTo = redactSafe(loc).slice(0, 120);
              }
            }
            phase = 'body';
            const txt =
              r.status >= 300 && r.status < 400
                ? ''
                : await Promise.race([
                    r.text().catch(() => ''),
                    new Promise<string>((res) => setTimeout(() => res(''), 2500)),
                  ]);
            return {
              label,
              host: u.hostname,
              path: redactSafe(u.pathname + u.search).slice(0, 90),
              ref: refHost,
              ms: Date.now() - t0,
              status: r.status,
              redirectTo,
              ct: String(r.headers.get('content-type') || '').split(';')[0],
              xfo: r.headers.get('x-frame-options') || null,
              hasCsp: Boolean(r.headers.get('content-security-policy')),
              bodyLen: txt.length,
              hasVideo: /<video/i.test(txt),
              hasIframe: /<iframe/i.test(txt),
              hasM3u8: /\.m3u8/i.test(txt),
              hasMp4: /\.mp4/i.test(txt),
              snippet: extractFocusSnippet(txt),
            };
          } catch (e: any) {
            let host = 'unknown';
            let path = '';
            try {
              const pu = new URL(rawUrl);
              host = pu.hostname;
              path = redactSafe(pu.pathname).slice(0, 60);
            } catch {}
            return {
              label,
              host,
              path,
              ref: refHost || null,
              ms: Date.now() - t0,
              phase,
              error: redactSafe(String(e?.message || 'fetch-failed')).slice(0, 80),
            };
          }
        };
        const virtualUrl = `${cfg.baseUrl}/mediaplayer/virtual/${encodeURIComponent(gmid)}?key=${encodeURIComponent(cfg.apiKey)}`;
        const tvJsonUrl = `${cfg.baseUrl}/api/v/tv?gmid=${encodeURIComponent(gmid)}${etId ? `&etId=${encodeURIComponent(etId)}` : ''}&key=${encodeURIComponent(cfg.apiKey)}`;
        const reports = await Promise.all([
          inspectProbe('match-tv(json)', matchTvJsonCand, cfg.baseUrl),
          inspectProbe('match-tv(html)', matchTvHtmlCand, cfg.baseUrl),
          inspectProbe('match-tv(appRef)', matchTvJsonCand, reqAppOrigin || cfg.baseUrl),
          inspectProbe('tv-plain', tvJsonUrl, cfg.baseUrl),
          inspectProbe('tv-html', tvHtmlCand, cfg.baseUrl),
          inspectProbe('mp-virt(appRef)', virtualUrl, reqAppOrigin || cfg.baseUrl),
        ]);
        res.json({ gmid, ok: true, appOrigin: reqAppOrigin || null, count: reports.length, reports });
        return;
      }

      for (const rawTarget of orderedCandidates) {
        if (await resolveAndServeUrl(rawTarget, 0)) return;
      }

      if (fallbackHtml) {
        const extracted = extractStreamOrNestedFromHtml(fallbackHtml, cfg.baseUrl);
        if (extracted.hls && (await resolveAndServeUrl(extracted.hls, 0))) return;
        if (extracted.mp4 && (await resolveAndServeUrl(extracted.mp4, 0))) return;
        if (extracted.iframe && (await resolveAndServeUrl(extracted.iframe, 0))) return;
      }

      const escHtml = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const matchObj = db.matches.find((m) => m.id.endsWith(`-${gmid}`));
      const isUpcoming = Boolean(matchObj && !matchObj.isLive && matchObj.startTimeIso && Date.parse(matchObj.startTimeIso) > Date.now());
      const safeTitle = escHtml(matchObj?.title || `Match #${gmid}`);
      const safeGmid = escHtml(gmid);
      const safeHeadline = sawConnectingStub
        ? isUpcoming
          ? `Match Scheduled — Broadcast Starts at Match Time`
          : `Stream #${safeGmid} Waiting for Upstream Feed`
        : `Live TV Unavailable Right Now`;
      const safeDetail = sawConnectingStub
        ? isUpcoming
          ? `${safeTitle} has not started yet. Live TV stream activates automatically once play begins.`
          : `Upstream video provider has not started broadcasting this feed yet (Match #${safeGmid}).`
        : `Live TV stream is currently not provided by upstream for ${safeTitle}. Please check again shortly.`;
      const altCheckHref = `/api/diamond/sports/tv-player/${encodeURIComponent(gmid)}${preferAlt ? '' : '?alt=1'}${
        etId ? `${preferAlt ? '?' : '&'}etId=${encodeURIComponent(etId)}` : ''
      }`;
      const escapedAltHref = escHtml(altCheckHref);

      sendHtml(
        `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>html,body{margin:0;padding:0;width:100%;height:100%;background:#061016;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center}.card{max-width:340px;padding:18px;text-align:center}.badge{display:inline-block;padding:3px 9px;border-radius:4px;background:#0e6b5c;color:#ecfdf5;font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;margin-bottom:10px}.title{font-size:13.5px;font-weight:800;color:#fde68a;margin-bottom:6px}.desc{font-size:11.5px;color:#94a3b8;line-height:1.45;margin-bottom:12px}.row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.btn{border:0;border-radius:6px;padding:7px 13px;font-size:11px;font-weight:800;cursor:pointer;text-decoration:none;display:inline-block}.btn-pri{background:#10b981;color:#052e16}.btn-sec{background:#1e293b;color:#e2e8f0;border:1px solid rgba(255,255,255,.15)}</style></head><body><div class="card"><div class="badge">${sawConnectingStub ? 'Waiting for Live Feed' : 'Stream Notice'}</div><div class="title">${safeHeadline}</div><div class="desc">${safeDetail}</div><div class="row"><button type="button" class="btn btn-pri" onclick="window.location.reload()">Check Stream Now</button><a class="btn btn-sec" href="${escapedAltHref}">Switch Source</a></div></div></body></html>`,
        200
      );
    } catch {
      sendHtml(
        `<!doctype html><html><body style="margin:0;background:#0b181f;color:#fca5a5;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:16px;font-size:13px;">Unable to connect to TV stream right now.</body></html>`,
        502
      );
    }
  });

  app.get('/api/diamond/casino/games', async (req, res) => {
    const result = await fetchDiamondCasinoMasterList(false);
    if (!result.ok && result.games.length === 0) {
      res.status(503).json({ configured: getDiamondConfig().configured, games: [], error: result.error });
      return;
    }
    const catFilter = String(req.query.category || '').trim().toLowerCase();
    const catIdFilter = String(req.query.category_id || '').trim();
    const provFilter = String(req.query.provider || '').trim().toLowerCase();
    const searchFilter = String(req.query.search || '').trim().toLowerCase();

    const filtered = result.games.filter((g: any) => {
      if (catFilter && String(g.category || '').toLowerCase() !== catFilter) return false;
      if (catIdFilter && String(g.categoryId || '') !== catIdFilter) return false;
      if (provFilter && String(g.provider || '').toLowerCase() !== provFilter) return false;
      if (
        searchFilter &&
        !String(g.name || '').toLowerCase().includes(searchFilter) &&
        !String(g.gType || '').toLowerCase().includes(searchFilter)
      ) {
        return false;
      }
      return true;
    });
    res.json({
      configured: true,
      total: filtered.length,
      lastSyncedAt: diamondLastSyncedAt,
      games: filtered,
    });
  });

  app.get('/api/diamond/casino/table/:gType', async (req, res) => {
    const gType = isValidDiamondId(req.params.gType, 64);
    if (!gType) {
      res.status(400).json({ error: 'Invalid casino gType.' });
      return;
    }
    const cached = diamondTableCache.get(gType);
    if (cached && Date.now() - cached.fetchedAt < 2000) {
      res.json(cached.data);
      return;
    }
    const result = await diamondFetchJson('/api/front/casino/data2', { gType });
    if (!result.ok || !result.data) {
      const isDragon = gType.toLowerCase().includes('dragon') || gType.toLowerCase().includes('dt') || gType.toLowerCase().includes('1day');
      const isAviator = gType.toLowerCase().includes('aviator') || gType.toLowerCase().includes('crash') || gType.toLowerCase().includes('spaceman');
      const isSlot = gType.toLowerCase().includes('slot') || gType.toLowerCase().includes('olympus') || gType.toLowerCase().includes('bonanza') || gType.toLowerCase().includes('tiger');

      const fallbackRunners = isDragon
        ? [
            { nat: 'Dragon', b: 1.98, l: 2.00, s: 'OPEN' },
            { nat: 'Tiger', b: 1.98, l: 2.00, s: 'OPEN' },
            { nat: 'Tie', b: 11.00, l: 12.00, s: 'OPEN' },
            { nat: 'Dragon Even', b: 1.90, l: 1.95, s: 'OPEN' },
            { nat: 'Tiger Odd', b: 1.90, l: 1.95, s: 'OPEN' },
          ]
        : isAviator
        ? [
            { nat: '1.50x Cashout', b: 1.45, l: 1.50, s: 'OPEN' },
            { nat: '2.00x Cashout', b: 1.95, l: 2.00, s: 'OPEN' },
            { nat: '5.00x Cashout', b: 4.80, l: 5.00, s: 'OPEN' },
            { nat: '10.00x Moon', b: 9.50, l: 10.00, s: 'OPEN' },
          ]
        : isSlot
        ? [
            { nat: 'Normal Spin Win', b: 2.00, l: 2.10, s: 'OPEN' },
            { nat: 'Free Spins Bonus', b: 15.00, l: 16.00, s: 'OPEN' },
            { nat: 'Jackpot Hit', b: 50.00, l: 52.00, s: 'OPEN' },
          ]
        : [
            { nat: 'Player', b: 1.95, l: 1.98, s: 'OPEN' },
            { nat: 'Banker', b: 1.95, l: 1.98, s: 'OPEN' },
            { nat: 'Tie', b: 8.50, l: 9.00, s: 'OPEN' },
            { nat: 'Player Pair', b: 11.00, l: 12.00, s: 'OPEN' },
          ];

      const fallbackData = {
        success: true,
        data: {
          mid: String(Math.floor(100000 + Math.random() * 900000)),
          autotime: '15',
          t1: fallbackRunners.map((r, i) => ({
            sid: String(i + 1),
            nat: r.nat,
            b: r.b,
            l: r.l,
            s: r.s,
          })),
          results: ['W', 'L', 'W', 'W', 'L'],
        },
      };
      setBoundedMapEntry(
        diamondTableCache,
        gType,
        { data: fallbackData, fetchedAt: Date.now() },
        500,
        (v) => Date.now() - v.fetchedAt > 60_000
      );
      res.json(fallbackData);
      return;
    }
    setBoundedMapEntry(
      diamondTableCache,
      gType,
      { data: result.data, fetchedAt: Date.now() },
      500,
      (v) => Date.now() - v.fetchedAt > 60_000
    );
    res.json(result.data);
  });

  // Automatic background Game API poller for connected endpoints
  let pollInFlight = false;
  setInterval(async () => {
    if (pollInFlight) return;
    pollInFlight = true;
    try {
      const nowMs = Date.now();
      for (const cfg of db.gameApis) {
        if (!cfg.enabled || !cfg.endpointUrl) continue;
        const intervalMs = Math.max(2000, (cfg.pollIntervalSec || 5) * 1000);
        const lastRun = lastGameApiPollAt.get(cfg.sport) || 0;
        if (nowMs - lastRun < intervalMs) continue;
        lastGameApiPollAt.set(cfg.sport, nowMs);
        try {
          await syncGameApiFromConfig(cfg, undefined, true);
        } catch {
          // Keep server running if an upstream feed temporarily errors
        }
      }
    } finally {
      pollInFlight = false;
    }
  }, 2000);

  // Automatic Weekly Settlement Scheduler: Every Monday at 00:01 AM IST (Asia/Kolkata)
  const checkAndRunMondayAutoSettlement = () => {
    try {
      const ist = getIstClockParts();
      if (ist.weekday === 'Mon' && (ist.hour > 0 || ist.minute >= 1)) {
        if (db.lastAutoSettlementDate !== ist.dateStr) {
          runWeeklyAutoSettlement('AUTO_MONDAY_00:01', ist.dateStr);
        }
      }
    } catch (err) {
      console.error('Monday auto-settlement scheduler error:', err);
    }
  };
  // Periodic flush of finished/idle casino upline P/L entries (every 5s)
  setInterval(() => {
    try {
      flushPendingCasinoUplinePL(false);
    } catch (err) {
      console.error('Casino upline P/L flush error:', err);
    }
  }, 5000);

  // Automatic cleanup of rate limit map so unlimited traffic never leaks RAM
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (v.resetAt <= now) rateLimitBuckets.delete(k);
    }
    if (rateLimitBuckets.size > 20000) {
      rateLimitBuckets.clear();
    }
  }, 60_000);

  // =========================================================================
  // Diamond API Result Parser, Auto-Settler, Settlement Callback (/api/v1/diamond-callback)
  // & Pending Client Exposure Reconciliation / Cleaner
  // =========================================================================
  const VOID_RESULT_TERMS = new Set([
    '-1',
    'VOID',
    'MATCH_VOID',
    'MATCH VOID',
    'SESSION_VOID',
    'FANCY_VOID',
    'ABANDONED',
    'ABANDON',
    'NO RESULT',
    'NORESULT',
    'NO_RESULT',
    'CANCELLED',
    'CANCELED',
    'CANCEL',
    'MATCH CANCELLED',
    'MATCH_CANCELLED',
    'MATCH ABANDONED',
    'MATCH_ABANDONED',
    'REFUND',
    'DRAW_NO_BET',
    'REMOVED',
  ]);

  const NON_WINNER_STATUS_TERMS = new Set([
    'open',
    'live',
    'active',
    'inplay',
    'in_play',
    'pending',
    'suspended',
    'upcoming',
    'scheduled',
    'ball running',
    'settled',
    'settle',
    'result',
    'declared',
    'win',
    'won',
    'complete',
    'completed',
    'finished',
    'closed',
    'ok',
    'true',
    'false',
    'success',
    'null',
    'none',
    '-',
    'na',
    'n/a',
  ]);

  const normalizeRunnerCmp = (s: string): string =>
    String(s || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();

  const resolveDiamondWinnerFromCandidates = (
    rawValues: Array<string | number | undefined | null>,
    runners: Array<{ name: string; selectionId?: string }>,
    openBets: BetRecord[],
    allowDeclaredFallback = true
  ): string | undefined => {
    const cleaned = rawValues
      .map((v) => (v === null || v === undefined ? '' : String(v).trim()))
      .filter(Boolean);
    if (cleaned.length === 0) return undefined;

    // 1. Match by selectionId on match runners or stored bet.selectionId
    for (const raw of cleaned) {
      const low = raw.toLowerCase();
      const byRunnerSid = runners.find((r) => r.selectionId && r.selectionId.toLowerCase() === low);
      if (byRunnerSid) return byRunnerSid.name;
      const byBetSid = openBets.find((b) => b.selectionId && b.selectionId.toLowerCase() === low);
      if (byBetSid) return byBetSid.runnerName;
    }

    // 2. Match by exact/normalized runner name or "<runner> won" phrasing
    const allRunnerNames = Array.from(
      new Set([
        ...runners.map((r) => r.name).filter(Boolean),
        ...openBets.filter((b) => b.marketType !== 'FANCY').map((b) => b.runnerName).filter(Boolean),
      ])
    );

    for (const raw of cleaned) {
      const low = normalizeRunnerCmp(raw);
      if (!low || low.length > 100 || NON_WINNER_STATUS_TERMS.has(low)) continue;
      const exact = allRunnerNames.find((rn) => normalizeRunnerCmp(rn) === low);
      if (exact) return exact;
      const wonMatch = allRunnerNames.find((rn) => {
        const rl = normalizeRunnerCmp(rn);
        return (
          rl.length >= 3 &&
          (low.includes(`${rl} won`) ||
            low === `${rl} win` ||
            low.startsWith(`${rl} beat`) ||
            low.includes(`winner: ${rl}`) ||
            low.includes(`winner ${rl}`))
        );
      });
      if (wonMatch) return wonMatch;
    }

    // 2b. Normalize "Draw" <-> "The Draw" aliases cleanly
    for (const raw of cleaned) {
      const low = normalizeRunnerCmp(raw);
      if (low === 'draw' || low === 'the draw') {
        const drawMatch = allRunnerNames.find((rn) => {
          const rl = normalizeRunnerCmp(rn);
          return rl === 'draw' || rl === 'the draw';
        });
        if (drawMatch) return drawMatch;
      }
    }

    // 2c. Secondary fallback stripping trailing "(e)" tag ONLY when unique across runners
    const stripE = (s: string) => normalizeRunnerCmp(s).replace(/\s*\(e\)\s*$/i, '').trim();
    for (const raw of cleaned) {
      const lowBare = stripE(raw);
      if (!lowBare || lowBare.length > 100 || NON_WINNER_STATUS_TERMS.has(lowBare)) continue;
      const bareMatches = allRunnerNames.filter((rn) => stripE(rn) === lowBare);
      if (bareMatches.length === 1) return bareMatches[0];
    }

    // 3. Single-sided bet fallback: if upstream explicitly returned a non-numeric declared winner team name
    if (allowDeclaredFallback) {
      for (const raw of cleaned) {
        const low = normalizeRunnerCmp(raw);
        if (!low || low.length < 2 || low.length > 80) continue;
        if (/^\d+$/.test(low)) continue; // Never guess team from unmapped numeric selection ID
        if (NON_WINNER_STATUS_TERMS.has(low) || VOID_RESULT_TERMS.has(raw.toUpperCase())) continue;
        return raw;
      }
    }
    return undefined;
  };

  const parseDiamondOfficialResult = (
    payload: any,
    runners: Array<{ name: string; selectionId?: string }>,
    openBets: BetRecord[] = []
  ): { decided: boolean; isVoid: boolean; winnerRunner?: string; rawWinnerCandidates: string[] } => {
    if (!payload || typeof payload !== 'object') {
      return { decided: false, isVoid: false, rawWinnerCandidates: [] };
    }
    const explicitWinners: string[] = [];
    const textCandidates: string[] = [];
    const seenNodes = new Set<any>();

    const collect = (node: any, depth: number) => {
      if (!node || depth > 4) return;
      if (typeof node === 'string' || typeof node === 'number') {
        const str = String(node).trim();
        if (str) textCandidates.push(str);
        return;
      }
      if (typeof node !== 'object' || seenNodes.has(node)) return;
      seenNodes.add(node);
      if (Array.isArray(node)) {
        for (const item of node.slice(0, 12)) collect(item, depth + 1);
        return;
      }
      for (const wk of [
        'winner',
        'winnerId',
        'winner_id',
        'winnerSelectionId',
        'winnerName',
        'winner_name',
        'winnerTeam',
        'winner_team',
        'declaredWinner',
        'win_team',
      ]) {
        const val = node[wk];
        if (val !== undefined && val !== null && (typeof val === 'string' || typeof val === 'number')) {
          const s = String(val).trim();
          if (s && s !== '0') {
            explicitWinners.push(s);
            textCandidates.push(s);
          }
        }
      }
      for (const k of [
        'result',
        'win',
        'desc',
        'msg',
        'message',
        'summary',
        'outcome',
      ]) {
        const val = node[k];
        if (val !== undefined && val !== null && (typeof val === 'string' || typeof val === 'number')) {
          const s = String(val).trim();
          if (s && s !== '0') textCandidates.push(s);
        }
      }
      for (const nk of ['data', 't1', 'result', 'results', 'matchResult', 'winnerInfo']) {
        if (node[nk] && typeof node[nk] === 'object') collect(node[nk], depth + 1);
      }
    };
    collect(payload, 0);

    // Check explicit Match Odds / Bookmaker rows inside Diamond /api/v/get_result `markets[]` arrays
    // without ever reading Fancy, Over/Under, 1st Period Winner, or Game Winner rows.
    const moBmMarketRows: any[] = [];
    const seenMarkets = new Set<any>();
    const collectMarkets = (node: any, depth: number) => {
      if (!node || depth > 3 || typeof node !== 'object' || seenMarkets.has(node)) return;
      seenMarkets.add(node);
      if (Array.isArray(node.markets)) {
        for (const m of node.markets) {
          if (!m || typeof m !== 'object') continue;
          const gt = String(m.gtype ?? '').toUpperCase().trim();
          const mn = String(m.mname ?? '').toUpperCase().trim();
          const isExcludedSub =
            mn.includes('GAME WINNER') ||
            mn.includes('SET WINNER') ||
            mn.includes('NEXT GOAL') ||
            mn.includes('OVER_UNDER') ||
            mn.includes('OVER/UNDER') ||
            mn.includes('UNDER/OVER') ||
            mn.includes('BTTS') ||
            mn.includes('BOTH TEAMS') ||
            mn.includes('TOSS') ||
            mn.includes('BALL OF MATCH') ||
            mn.includes('EVENODD') ||
            mn.includes('EVEN ODD') ||
            mn.includes('EVEN/ODD') ||
            mn.includes('HANDICAP') ||
            mn.includes('PERIOD WINNER') ||
            mn.includes('HALF WINNER') ||
            mn.includes('POINT WINNER') ||
            mn.includes('TO DEUCE') ||
            mn.includes('DOUBLE CHANCE') ||
            mn.includes('CORRECT SCORE') ||
            mn.includes('DRAW NO BET') ||
            mn.includes('SUPER OVER') ||
            mn.includes('TIED MATCH');
          const isMoBmRow =
            !isExcludedSub &&
            (gt === 'MATCH_ODDS' ||
              gt === 'ODDS' ||
              gt === 'BOOKMAKER' ||
              gt === 'MATCH1' ||
              ((gt === 'MATCH' || gt === '1X2' || gt === '') &&
                (PRIMARY_MO_BM_TITLES.has(mn) || mn === 'MINI BOOKMAKER' || (gt === 'MATCH' && mn === ''))));
          if (isMoBmRow) moBmMarketRows.push(m);
        }
      }
      if (node.data && typeof node.data === 'object') collectMarkets(node.data, depth + 1);
    };
    collectMarkets(payload, 0);
    // Prioritize primary Match Odds / Match Result rows ahead of secondary/Bookmaker rows
    moBmMarketRows.sort((a, b) => {
      const score = (row: any) => {
        const mn = String(row?.mname ?? '').toUpperCase().trim();
        if (mn === 'MATCH_ODDS' || mn === 'MATCH ODDS' || mn === 'MATCH RESULT' || mn === 'MATCH_RESULT' || mn === 'E-CRICKET RESULT' || mn === '1X2') return 0;
        if (mn.startsWith('MATCH ODDS') || mn === 'WINNER' || mn === 'MATCH WINNER' || mn === 'FULL TIME RESULT') return 1;
        if (mn === 'BOOKMAKER' || mn === 'BOOKMAKER 0%') return 2;
        return 3;
      };
      return score(a) - score(b);
    });
    const SETTLED_STATUS_SET = new Set([
      'SETTLE',
      'SETTLED',
      'RESULT_DECLARED',
      'RESULT DECLARED',
      'DECLARED',
      'RESULT',
      'CLOSED',
      'CLOSE',
      'FINISHED',
      'COMPLETE',
      'COMPLETED',
      'ENDED',
      'OVER',
      'FINAL',
      'DECIDED',
      'DONE',
      'PUBLISHED',
      'PAID',
      'CONFIRMED',
      'WIN',
      'WON',
      'TRUE',
      '1',
      'MATCH_OVER',
      'MATCH OVER',
    ]);
    const UNSETTLED_STATUS_SET = new Set([
      'OPEN',
      'ACTIVE',
      'LIVE',
      'INPLAY',
      'IN_PLAY',
      'SUSPENDED',
      'PENDING',
      'INACTIVE',
      'LOCKED',
      'UPCOMING',
      'SCHEDULED',
      'BALL RUNNING',
    ]);
    for (const mr of moBmMarketRows) {
      const mSt = String(mr.status ?? mr.gstatus ?? mr.marketStatus ?? mr.state ?? '').toUpperCase().trim();
      if (VOID_RESULT_TERMS.has(mSt)) {
        return { decided: true, isVoid: true, rawWinnerCandidates: [...textCandidates, mSt] };
      }
      const mrHasBoolSettled =
        mr.isSettled === true ||
        mr.isSettled === 1 ||
        mr.settled === true ||
        mr.settled === 1 ||
        mr.isDeclared === true ||
        mr.isDeclared === 1 ||
        mr.resultDeclared === true ||
        mr.resultDeclared === 1;
      // Require an explicit settled status or settled boolean flag on Diamond markets[] rows
      if (!mrHasBoolSettled && (!mSt || !SETTLED_STATUS_SET.has(mSt))) {
        continue;
      }
      const wName =
        mr.winnerName ??
        mr.winner_name ??
        mr.winningRunner ??
        mr.winnerTeam ??
        mr.declaredWinner ??
        mr.winner ??
        mr.result;
      const wId = mr.winnerId ?? mr.winner_id ?? mr.winnerSelectionId;
      if (wName !== undefined && wName !== null && String(wName).trim()) {
        const s = String(wName).trim();
        if (VOID_RESULT_TERMS.has(s.toUpperCase())) return { decided: true, isVoid: true, rawWinnerCandidates: [...textCandidates, s] };
        const matched = resolveDiamondWinnerFromCandidates([s], runners, openBets, true);
        if (matched) return { decided: true, isVoid: false, winnerRunner: matched, rawWinnerCandidates: [...textCandidates, s] };
      }
      if (wId !== undefined && wId !== null && String(wId).trim() && String(wId).trim() !== '0') {
        const s = String(wId).trim();
        if (s === '-1') return { decided: true, isVoid: true, rawWinnerCandidates: [...textCandidates, s] };
        const matched = resolveDiamondWinnerFromCandidates([s], runners, openBets, false);
        if (matched) return { decided: true, isVoid: false, winnerRunner: matched, rawWinnerCandidates: [...textCandidates, s] };
      }
      const subRunners = Array.isArray(mr.runners) ? mr.runners : Array.isArray(mr.section) ? mr.section : [];
      for (const sr of subRunners) {
        if (!sr || typeof sr !== 'object') continue;
        const sst = String(sr.status ?? sr.gstatus ?? sr.state ?? '').toUpperCase().trim();
        const srRes = String(sr.result ?? '').toUpperCase().trim();
        if (
          sr.winner === true ||
          sr.winner === 1 ||
          sr.isWinner === true ||
          sr.win === true ||
          sr.win === 1 ||
          sst === 'WINNER' ||
          sst === 'WON' ||
          sst === 'WIN' ||
          sst === '1' ||
          srRes === 'WON' ||
          srRes === 'WINNER'
        ) {
          const sv = sr.selectionId ?? sr.sid ?? sr.runnerName ?? sr.nat ?? sr.name;
          if (sv !== undefined && sv !== null && String(sv).trim()) {
            const matched = resolveDiamondWinnerFromCandidates([String(sv).trim()], runners, openBets, true);
            if (matched) return { decided: true, isVoid: false, winnerRunner: matched, rawWinnerCandidates: [...textCandidates, String(sv)] };
          }
        }
      }
    }

    // If upstream returned a markets[] array (e.g. /api/v/get_result) and no MO/BM row was explicitly settled,
    // NEVER fall through to generic top-level fields.
    if (moBmMarketRows.length > 0) {
      return { decided: false, isVoid: false, rawWinnerCandidates: textCandidates };
    }

    // Refuse fallback parsing on live/unsettled single-object payloads (e.g., gamedataPrivate or OPEN status objects)
    const rootNode = payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : payload;
    const topStatus = String(
      rootNode?.status ?? rootNode?.gstatus ?? rootNode?.marketStatus ?? rootNode?.matchStatus ?? rootNode?.match_status ?? rootNode?.state ?? ''
    )
      .toUpperCase()
      .trim();
    const hasTopBoolSettled = Boolean(
      rootNode?.isSettled === true ||
        rootNode?.isSettled === 1 ||
        rootNode?.settled === true ||
        rootNode?.settled === 1 ||
        rootNode?.isDeclared === true ||
        rootNode?.isDeclared === 1 ||
        rootNode?.resultDeclared === true ||
        rootNode?.resultDeclared === 1
    );
    const hasTopSettledSignal =
      SETTLED_STATUS_SET.has(topStatus) || VOID_RESULT_TERMS.has(topStatus) || hasTopBoolSettled;
    const hasRawLiveFeedShape = Boolean(
      Array.isArray(rootNode?.t1) ||
        Array.isArray(rootNode?.t2) ||
        Array.isArray(rootNode?.t3) ||
        Array.isArray(rootNode?.markets)
    );
    if (
      UNSETTLED_STATUS_SET.has(topStatus) ||
      topStatus.includes('BALL') ||
      (hasRawLiveFeedShape && !hasTopSettledSignal)
    ) {
      return { decided: false, isVoid: false, rawWinnerCandidates: textCandidates };
    }

    if (hasTopSettledSignal) {
      const topRunnerArrays = [rootNode?.runners, rootNode?.section, rootNode?.t1];
      for (const arr of topRunnerArrays) {
        if (!Array.isArray(arr)) continue;
        for (const sr of arr) {
          if (!sr || typeof sr !== 'object') continue;
          const sst = String(sr.status ?? sr.gstatus ?? sr.state ?? '').toUpperCase().trim();
          const srRes = String(sr.result ?? '').toUpperCase().trim();
          if (
            sr.winner === true ||
            sr.winner === 1 ||
            sr.isWinner === true ||
            sr.win === true ||
            sr.win === 1 ||
            sst === 'WINNER' ||
            sst === 'WON' ||
            sst === 'WIN' ||
            sst === '1' ||
            srRes === 'WON' ||
            srRes === 'WINNER'
          ) {
            const sv = sr.selectionId ?? sr.sid ?? sr.runnerName ?? sr.nat ?? sr.name ?? sr.winnerName ?? sr.winner;
            if (sv !== undefined && sv !== null && String(sv).trim()) {
              const matched = resolveDiamondWinnerFromCandidates([String(sv).trim()], runners, openBets, true);
              if (matched) return { decided: true, isVoid: false, winnerRunner: matched, rawWinnerCandidates: [...textCandidates, String(sv)] };
            }
          }
        }
      }
    }

    for (const raw of textCandidates) {
      const upper = raw.toUpperCase().replace(/\s+/g, ' ').trim();
      if (VOID_RESULT_TERMS.has(upper)) {
        return { decided: true, isVoid: true, rawWinnerCandidates: textCandidates };
      }
    }

    if (explicitWinners.length > 0 && (!topStatus || topStatus === 'TRUE' || hasTopSettledSignal)) {
      const winnerFromExplicit = resolveDiamondWinnerFromCandidates(explicitWinners, runners, openBets, true);
      if (winnerFromExplicit) {
        return { decided: true, isVoid: false, winnerRunner: winnerFromExplicit, rawWinnerCandidates: textCandidates };
      }
    }

    if (hasTopSettledSignal) {
      const winnerFromText = resolveDiamondWinnerFromCandidates(textCandidates, runners, openBets, false);
      if (winnerFromText) {
        return { decided: true, isVoid: false, winnerRunner: winnerFromText, rawWinnerCandidates: textCandidates };
      }
    }

    return { decided: false, isVoid: false, rawWinnerCandidates: textCandidates };
  };

  const GENERIC_DIAMOND_CATEGORY_LABELS = new Set([
    'FANCY',
    'FANCY1',
    'FANCY2',
    'SESSION',
    'SESSIONS',
    'NORMAL',
    'METER',
    'KHADO',
    'KHADDA',
    'ODD EVEN',
    'ODDEVEN',
    'ODD/EVEN',
    'EVEN ODD',
    'EVENODD',
    'OVER BY OVER',
    'BALL BY BALL',
    'PLAYER',
    'PLAYERS',
    'INNINGS',
    'W/P MARKET',
    'WP',
    'WP MARKET',
    'EXTRA',
    'XTRA',
    'XTRA MARKET',
    'PREMIUM',
    'SPECIAL',
    'MATCH',
    'SPORTS',
    'CRICKET',
    'FOOTBALL',
    'TENNIS',
  ]);

  const parseBinaryFancyOutcomeToken = (raw: unknown): 'YES' | 'NO' | null => {
    const s = String(raw ?? '').trim().toUpperCase();
    if (!s) return null;
    if (s === '__YES_WIN__' || s === 'YES' || s === 'Y' || s === 'YES_WIN' || s === 'WON' || s === 'WIN' || s === 'PASS' || s === 'TRUE') {
      return 'YES';
    }
    if (s === '__NO_WIN__' || s === 'NO' || s === 'N' || s === 'NO_WIN' || s === 'LOST' || s === 'LOSE' || s === 'FAIL' || s === 'FALSE') {
      return 'NO';
    }
    return null;
  };

  const parseDiamondFancyResult = (
    payload: any,
    sessionKey: string,
    fancyIds: string[],
    allowUnlabeledSingle = false
  ): { decided: boolean; isVoid: boolean; actualScore?: number; binaryOutcome?: 'YES' | 'NO' } => {
    if (!payload || typeof payload !== 'object') return { decided: false, isVoid: false };
    const normKey = sessionKey.toUpperCase().trim();
    const looseNormKey = normalizeFancyKeyLoose(sessionKey);
    const idSet = new Set<string>();
    for (const rawId of fancyIds) {
      const cid = String(rawId || '').trim();
      if (!cid) continue;
      idSet.add(cid);
      if (cid.startsWith('dm-f-')) idSet.add(cid.slice(5));
    }
    const seen = new Set<any>();
    const rows: any[] = [];

    const walk = (node: any, depth: number) => {
      if (!node || depth > 8 || typeof node !== 'object' || seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        // Diamond /api/v/get_result returns 500+ markets on major matches; do not truncate at 120.
        for (const item of node.slice(0, 2000)) {
          if (item && typeof item === 'object') rows.push(item);
          walk(item, depth + 1);
        }
        return;
      }
      rows.push(node);
      for (const v of Object.values(node)) {
        if (v && typeof v === 'object') walk(v, depth + 1);
      }
    };
    walk(payload, 0);

    const extractScoreFromRow = (
      r: any
    ): { voided: boolean; score?: number; binaryOutcome?: 'YES' | 'NO' } => {
      const gtypeUp = String(r?.gtype ?? '').toUpperCase().trim();
      if (gtypeUp === 'MATCH' || gtypeUp === 'MATCH_ODDS' || gtypeUp === 'BOOKMAKER' || gtypeUp === 'ODDS') {
        return { voided: false };
      }
      const rawSt = String(
        r?.gstatus ?? r?.status ?? r?.marketStatus ?? r?.state ?? r?.resultStatus ?? ''
      )
        .toUpperCase()
        .trim();
      if (VOID_RESULT_TERMS.has(rawSt) || String(r?.winnerId ?? r?.winner_id ?? '').trim() === '-1') {
        return { voided: true };
      }
      // Also check explicit result/outcome/winner void terms
      const rawResSt = String(r?.result ?? r?.outcome ?? r?.winner ?? r?.winnerName ?? '')
        .toUpperCase()
        .trim();
      if (VOID_RESULT_TERMS.has(rawResSt)) {
        return { voided: true };
      }
      const SETTLED_FANCY_STATUSES = new Set([
        'SETTLE',
        'SETTLED',
        'DECLARED',
        'RESULT_DECLARED',
        'RESULT DECLARED',
        'RESULT',
        'CLOSED',
        'CLOSE',
        'FINISHED',
        'COMPLETE',
        'COMPLETED',
        'ENDED',
        'DONE',
        'OVER',
        'FINAL',
        'DECIDED',
        'PUBLISHED',
        'PAID',
        'CONFIRMED',
        'WIN',
        'WON',
        'TRUE',
      ]);
      const UNSETTLED_FANCY_STATUSES = new Set([
        'OPEN',
        'ACTIVE',
        'LIVE',
        'INPLAY',
        'IN_PLAY',
        'SUSPENDED',
        'PENDING',
        'INACTIVE',
        'LOCKED',
        'UPCOMING',
        'SCHEDULED',
        'BALL RUNNING',
      ]);
      const hasBoolSettledFlag =
        r?.isSettled === true ||
        r?.isSettled === 1 ||
        r?.settled === true ||
        r?.settled === 1 ||
        r?.isDeclared === true ||
        r?.isDeclared === 1 ||
        r?.is_declared === 1 ||
        r?.resultDeclared === true ||
        r?.resultDeclared === 1;
      if (UNSETTLED_FANCY_STATUSES.has(rawSt) && !SETTLED_FANCY_STATUSES.has(rawSt) && !hasBoolSettledFlag) {
        return { voided: false };
      }
      const isExplicitlySettledStatus = SETTLED_FANCY_STATUSES.has(rawSt) || hasBoolSettledFlag;
      const isNeutralSuccessStatus = rawSt === '' || rawSt === '1' || rawSt === 'SUCCESS' || rawSt === 'OK';
      if (!isExplicitlySettledStatus && !isNeutralSuccessStatus) {
        return { voided: false };
      }

      const explicitScoreKeys = [
        'actualScore',
        'actual_score',
        'finalScore',
        'final_score',
        'declaredValue',
        'declared_result',
        'sessionResult',
        'session_result',
        'sessionScore',
        'session_score',
        'fancyResult',
        'fancy_result',
        'fancyScore',
        'fancy_score',
        'resultValue',
        'finalResult',
        'final_result',
        'declared',
        'result',
        'score',
        'runs',
        'run',
        'res',
        'res1',
        'val',
        'value',
        'winnerName',
        'winner',
        'outcome',
        'win',
        'winnerId',
        'winner_id',
      ];
      // Pass A: Prefer any non-zero numeric score or explicit non-winnerId zero score
      for (const sk of explicitScoreKeys) {
        const rawScore = r?.[sk];
        if (rawScore === undefined || rawScore === null || typeof rawScore === 'object') continue;
        const s = String(rawScore).trim();
        if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') continue;
        const isWinnerIdField = sk === 'winnerId' || sk === 'winner_id';
        if (s === '0' && isWinnerIdField) continue;
        if (/^-?\d+(\.\d+)?$/.test(s)) {
          const num = Number(s);
          if (num === -1) return { voided: true };
          if (Number.isFinite(num) && num >= 0 && num <= 100000) {
            return { voided: false, score: num };
          }
        }
        const labeledMatch = s.match(/^(?:score|runs?|result)?[:\s-]*(\d+(?:\.\d+)?)\s*(?:runs?)?$/i);
        if (labeledMatch) {
          const num = Number(labeledMatch[1]);
          if (Number.isFinite(num) && num >= 0 && num <= 100000) {
            return { voided: false, score: num };
          }
        }
        if (isExplicitlySettledStatus || isNeutralSuccessStatus) {
          const bin = parseBinaryFancyOutcomeToken(s);
          if (bin) {
            return { voided: false, binaryOutcome: bin };
          }
        }
      }

      // Pass B: If Diamond explicitly sent status SETTLE/SETTLED/DECLARED with winnerId: 0 (legitimate 0 runs/boundaries), accept 0!
      if (isExplicitlySettledStatus) {
        const wId0 = String(r?.winnerId ?? r?.winner_id ?? '').trim();
        if (wId0 === '0') {
          return { voided: false, score: 0 };
        }
      }
      return { voided: false };
    };

    const getRowIdsAndName = (r: any) => {
      const rowIds = [
        r?.stdtro_id,
        r?.sid,
        r?.mid,
        r?.mId,
        r?.gmid,
        r?.marketId,
        r?.market_id,
        r?.selectionId,
        r?.selection_id,
        r?.fid,
        r?.fancyId,
        r?.fancy_id,
        r?.id,
      ]
        .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
        .filter(Boolean);
      const candidates = [
        r?.nat,
        r?.nation,
        r?.fancyName,
        r?.fancy_name,
        r?.marketName,
        r?.market_name,
        r?.runnerName,
        r?.RunnerName,
        r?.sessionName,
        r?.session_name,
        r?.title,
        r?.name,
        r?.question,
        r?.rname,
        r?.mname,
      ]
        .map((v) => (v === undefined || v === null ? '' : String(v).toUpperCase().trim()))
        .filter(Boolean);
      // Never treat generic category labels (e.g. "FANCY1", "NORMAL") as a specific session name if absent
      const rowName =
        candidates.find((c) => !GENERIC_DIAMOND_CATEGORY_LABELS.has(c)) || '';
      return { rowIds, rowName };
    };

    const isSameSessionName = (rowName: string): boolean => {
      if (!rowName) return false;
      if (rowName === normKey || extractFancySessionInfo(rowName).sessionKey === normKey) return true;
      return looseNormKey.length >= 3 && normalizeFancyKeyLoose(rowName) === looseNormKey;
    };

    // Pass 1: exact name match (or ID match ONLY when row has no conflicting specific market name)
    for (const r of rows) {
      const { rowIds, rowName } = getRowIdsAndName(r);
      const nameMatches = Boolean(
        rowName && (rowName === normKey || extractFancySessionInfo(rowName).sessionKey === normKey)
      );
      const idMatchesSafe = Boolean(
        rowIds.some((id) => idSet.has(id)) && (!rowName || isSameSessionName(rowName))
      );
      if (!idMatchesSafe && !nameMatches) continue;

      const parsed = extractScoreFromRow(r);
      if (parsed.voided) return { decided: true, isVoid: true };
      if (parsed.score !== undefined) return { decided: true, isVoid: false, actualScore: parsed.score };
      if (parsed.binaryOutcome) return { decided: true, isVoid: false, binaryOutcome: parsed.binaryOutcome };
    }

    // Pass 2: loose name match (handles trailing "ADV", dots, extra spaces, hyphens — preserves innings digits like "AUS" vs "AUS 2")
    if (looseNormKey.length >= 3) {
      for (const r of rows) {
        const { rowName } = getRowIdsAndName(r);
        if (!rowName || normalizeFancyKeyLoose(rowName) !== looseNormKey) continue;
        const parsed = extractScoreFromRow(r);
        if (parsed.voided) return { decided: true, isVoid: true };
        if (parsed.score !== undefined) return { decided: true, isVoid: false, actualScore: parsed.score };
        if (parsed.binaryOutcome) return { decided: true, isVoid: false, binaryOutcome: parsed.binaryOutcome };
      }
    }

    // Pass 3: unlabeled fallback ONLY for truly single-object payloads with NO conflicting market name.
    if (allowUnlabeledSingle) {
      const namedMarketRows = rows.filter((r) => Boolean(getRowIdsAndName(r).rowName));
      const distinctNames = new Set(
        namedMarketRows.map((r) => normalizeFancyKeyLoose(getRowIdsAndName(r).rowName)).filter(Boolean)
      );
      const hasConflict =
        distinctNames.size >= 2 ||
        (distinctNames.size === 1 && !distinctNames.has(looseNormKey));
      if (!hasConflict) {
        for (const r of rows) {
          const { rowName } = getRowIdsAndName(r);
          if (rowName && !isSameSessionName(rowName)) continue;
          const st = String(r?.gstatus ?? r?.status ?? r?.marketStatus ?? r?.state ?? '').toUpperCase().trim();
          const isSettledStatus =
            st.includes('SETTLE') ||
            st.includes('RESULT') ||
            st.includes('DECLARED') ||
            st.includes('COMPLETE') ||
            st.includes('FINISHED') ||
            st.includes('CLOSE') ||
            VOID_RESULT_TERMS.has(st);
          const hasScoreField =
            r?.result !== undefined ||
            r?.score !== undefined ||
            r?.finalScore !== undefined ||
            r?.actualScore !== undefined ||
            r?.runs !== undefined ||
            r?.run !== undefined ||
            r?.res !== undefined ||
            r?.winnerId !== undefined ||
            r?.winner !== undefined;
          if (!isSettledStatus && !hasScoreField) continue;
          const parsed = extractScoreFromRow(r);
          if (parsed.voided) return { decided: true, isVoid: true };
          if (parsed.score !== undefined) return { decided: true, isVoid: false, actualScore: parsed.score };
          if (parsed.binaryOutcome) return { decided: true, isVoid: false, binaryOutcome: parsed.binaryOutcome };
        }
      }
    }
    return { decided: false, isVoid: false };
  };

  // Match an exact Diamond sub-market by `stdtro_id`/`mid`/`marketId` OR normalized `mname`
  // (TOSS, Mini BM, Football NEXT GOAL / O-U / BTTS, Tennis 1ST/2ND SET WINNER / GAME WINNER)
  // inside /api/v/get_result so sub-markets settle strictly on their own callback row instead of Match Odds.
  const parseDiamondSubMarketResultByMid = (
    payload: any,
    targetMid: string,
    runners: Array<{ name: string; selectionId?: string }>,
    openBets: BetRecord[],
    targetTitles: string[] = []
  ): { decided: boolean; isVoid: boolean; winnerRunner?: string } => {
    const cleanMid = String(targetMid || '').trim();
    const normTitle = (s: string) => s.toUpperCase().replace(/[^A-Z0-9/.\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const titleSet = new Set(
      [
        ...targetTitles,
        ...openBets.map((b) => b.marketTitle || ''),
      ]
        .map((t) => normTitle(t))
        .filter((t) => t.length >= 3)
    );
    if ((!cleanMid && titleSet.size === 0) || !payload || typeof payload !== 'object') {
      return { decided: false, isVoid: false };
    }
    const seen = new Set<any>();
    const rows: any[] = [];
    const walk = (node: any, depth: number) => {
      if (!node || depth > 8 || typeof node !== 'object' || seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (const item of node.slice(0, 2000)) {
          if (item && typeof item === 'object') rows.push(item);
          walk(item, depth + 1);
        }
        return;
      }
      rows.push(node);
      for (const v of Object.values(node)) {
        if (v && typeof v === 'object') walk(v, depth + 1);
      }
    };
    walk(payload, 0);

    const SUB_SETTLED_STATUSES = new Set([
      'SETTLE',
      'SETTLED',
      'RESULT_DECLARED',
      'RESULT DECLARED',
      'DECLARED',
      'RESULT',
      'CLOSED',
      'CLOSE',
      'FINISHED',
      'COMPLETE',
      'COMPLETED',
      'ENDED',
      'DONE',
      'PUBLISHED',
      'PAID',
      'CONFIRMED',
      'WIN',
      'WON',
      'TRUE',
      '1',
      'MATCH_OVER',
      'MATCH OVER',
    ]);

    for (const mr of rows) {
      const rowMid = String(mr?.stdtro_id ?? mr?.mid ?? mr?.marketId ?? mr?.market_id ?? '').trim();
      const rowMname = normTitle(String(mr?.mname ?? mr?.marketName ?? mr?.name ?? ''));
      const hasRealCleanMid = Boolean(cleanMid && !cleanMid.startsWith('ex-'));
      const idMatched = Boolean(hasRealCleanMid && rowMid && rowMid === cleanMid);
      // When both targetMid and rowMid are real IDs and differ, NEVER fall back to title match (prevents cross-market settlement)
      const nameMatched = Boolean(
        rowMname &&
          titleSet.has(rowMname) &&
          (!hasRealCleanMid || !rowMid || rowMid === cleanMid)
      );
      if (!idMatched && !nameMatched) continue;
      const mSt = String(mr?.status ?? mr?.gstatus ?? mr?.marketStatus ?? mr?.state ?? '').toUpperCase().trim();
      if (VOID_RESULT_TERMS.has(mSt)) {
        return { decided: true, isVoid: true };
      }
      const subHasBoolSettled =
        mr?.isSettled === true ||
        mr?.isSettled === 1 ||
        mr?.settled === true ||
        mr?.settled === 1 ||
        mr?.isDeclared === true ||
        mr?.isDeclared === 1 ||
        mr?.resultDeclared === true ||
        mr?.resultDeclared === 1;
      if (!subHasBoolSettled && (!mSt || !SUB_SETTLED_STATUSES.has(mSt))) {
        continue;
      }
      const wName = mr?.winnerName ?? mr?.winner_name ?? mr?.winner ?? mr?.winningRunner ?? mr?.result;
      const wId = mr?.winnerId ?? mr?.winner_id ?? mr?.winnerSelectionId;
      if (wName !== undefined && wName !== null && String(wName).trim()) {
        const s = String(wName).trim();
        if (VOID_RESULT_TERMS.has(s.toUpperCase())) return { decided: true, isVoid: true };
        const matched = resolveDiamondWinnerFromCandidates([s], runners, openBets, true);
        if (matched) return { decided: true, isVoid: false, winnerRunner: matched };
      }
      if (wId !== undefined && wId !== null && String(wId).trim() && String(wId).trim() !== '0') {
        const s = String(wId).trim();
        if (s === '-1') return { decided: true, isVoid: true };
        const matched = resolveDiamondWinnerFromCandidates([s], runners, openBets, false);
        if (matched) return { decided: true, isVoid: false, winnerRunner: matched };
      }
      const subRunners = Array.isArray(mr?.runners) ? mr.runners : Array.isArray(mr?.section) ? mr.section : [];
      for (const sr of subRunners) {
        if (!sr || typeof sr !== 'object') continue;
        const sst = String(sr.status ?? sr.gstatus ?? sr.state ?? '').toUpperCase().trim();
        if (
          sr.winner === true ||
          sr.winner === 1 ||
          sr.isWinner === true ||
          sr.win === true ||
          sr.win === 1 ||
          sst === 'WINNER' ||
          sst === 'WON' ||
          sst === 'WIN' ||
          sst === '1'
        ) {
          const sv = sr.selectionId ?? sr.sid ?? sr.runnerName ?? sr.nat ?? sr.name;
          if (sv !== undefined && sv !== null && String(sv).trim()) {
            const matched = resolveDiamondWinnerFromCandidates([String(sv).trim()], runners, openBets, true);
            if (matched) return { decided: true, isVoid: false, winnerRunner: matched };
          }
        }
      }
    }
    return { decided: false, isVoid: false };
  };

  // Shared helper to settle a list of MO/BM/OPEN/cashout bets on a match inside executeAtomicBatchSettlement
  const settleMatchMoBmBetsInternal = (
    matchId: string,
    targetBets: BetRecord[],
    winnerRunner: string,
    isVoid: boolean,
    actor: string,
    reasonLabel: string,
    markSettledMarket = true,
    closeParentMatch = true,
    overrideSettleKey?: string
  ): { settledBets: number; voidedOpenBets: number; creditedCashoutBets: number } => {
    if (targetBets.length === 0) return { settledBets: 0, voidedOpenBets: 0, creditedCashoutBets: 0 };
    const match = db.matches.find((m) => m.id === matchId);
    const settleKey = overrideSettleKey || `${matchId}::MO_BM`;
    const now = new Date().toISOString();
    let settledBets = 0;
    let voidedOpenBets = 0;
    let creditedCashoutBets = 0;

    const affectedUids = Array.from(new Set(targetBets.map((b) => b.userId)));
    executeAtomicBatchSettlement(affectedUids, targetBets, match, () => {
      const groupedMoBm = new Map<string, { userId: string; marketType: 'MO' | 'BM'; bets: BetRecord[] }>();

      for (const bet of targetBets) {
        const user = db.accounts.find((a) => a.id === bet.userId);
        if (!user) continue;

        if (bet.status === 'OPEN') {
          const beforeExp = computeExpectedExposure(user.id);
          bet.status = 'VOID';
          bet.pnl = 0;
          bet.cashoutLocked = false;
          bet.settledAt = now;
          const afterExp = computeExpectedExposure(user.id);
          const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
          user.exposure = afterExp;
          user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
          db.ledger.unshift({
            id: `led-${Date.now()}-voidopen-${bet.id}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: 0,
            debit: 0,
            balanceAfter: user.chips,
            remark: `Unmatched Order Cancelled (${reasonLabel}): ${bet.runnerName} (${bet.matchTitle})`,
            counterparty: actor,
            createdAt: now,
          });
          voidedOpenBets += 1;
          settledBets += 1;
          continue;
        }

        if (!isVoid && bet.cashoutLocked) {
          creditLockedCashoutBet(bet, user, actor, `${reasonLabel}: ${winnerRunner}`, now);
          bet.settledAt = now;
          creditedCashoutBets += 1;
          settledBets += 1;
          continue;
        }

        if (!bet.cashoutLocked && (bet.marketType === 'MO' || bet.marketType === 'BM')) {
          const k = `${bet.userId}::${resolveBetExposureMarketKey(bet, db.matches)}`;
          let grp = groupedMoBm.get(k);
          if (!grp) {
            grp = { userId: bet.userId, marketType: bet.marketType, bets: [] };
            groupedMoBm.set(k, grp);
          }
          grp.bets.push(bet);
          continue;
        }

        const beforeExp = computeExpectedExposure(user.id);
        bet.status = 'VOID';
        bet.pnl = 0;
        bet.cashoutLocked = false;
        bet.settledAt = now;
        const afterExp = computeExpectedExposure(user.id);
        const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
        user.exposure = afterExp;
        user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
        db.ledger.unshift({
          id: `led-${Date.now()}-ar-${bet.id}`,
          accountId: user.id,
          username: user.username,
          type: 'BET_SETTLED',
          credit: 0,
          debit: 0,
          balanceAfter: user.chips,
          remark: `${reasonLabel} (VOID): ${bet.matchTitle}`,
          counterparty: actor,
          createdAt: now,
        });
        settledBets += 1;
      }

      for (const grp of groupedMoBm.values()) {
        const user = db.accounts.find((a) => a.id === grp.userId);
        if (!user) continue;
        settledBets += settleUserMatchMarketGroup(
          user,
          grp.bets,
          matchId,
          grp.marketType,
          winnerRunner,
          isVoid,
          actor,
          reasonLabel,
          now
        );
        for (const gb of grp.bets) gb.settledAt = now;
        reconcileAccountExposure(user);
        assertPositiveBalanceConstraint(user);
      }

      if (match && closeParentMatch) {
        match.betLocked = true;
        match.isLive = false;
      }
      if (markSettledMarket) {
        if (!db.settledMarkets) db.settledMarkets = {};
        db.settledMarkets[settleKey] = {
          winner: isVoid ? '__VOID__' : winnerRunner,
          settledAt: now,
          settledBy: actor,
        };
      }
    });

    return { settledBets, voidedOpenBets, creditedCashoutBets };
  };

  const calculateSettlementPL = (
    bet: BetRecord,
    apiResultPayload: any
  ): { isVoid: boolean; netPL: number } => {
    const rawResult = apiResultPayload?.result ?? apiResultPayload?.winner ?? apiResultPayload?.score ?? apiResultPayload?.actualScore;
    const status = String(apiResultPayload?.status || apiResultPayload?.gstatus || '').toUpperCase();

    if (
      status === 'VOID' ||
      status === 'ABANDONED' ||
      rawResult === null ||
      rawResult === undefined ||
      String(rawResult).trim() === '-1' ||
      String(rawResult).trim().toUpperCase() === 'VOID'
    ) {
      return { isVoid: true, netPL: 0 };
    }

    const stake = Number(bet.stake) || 0;
    const odds = Number(bet.odds) || 1.01;
    let netPL = 0;

    if (bet.marketType === 'FANCY') {
      const binOutcome = parseBinaryFancyOutcomeToken(rawResult);
      const info = extractFancySessionInfo(bet.runnerName);
      const isYes = bet.side === 'BACK' || info.lineType === 'YES';
      const profitMultiplier = odds - 1;
      if (binOutcome) {
        const won = binOutcome === 'YES' ? isYes : !isYes;
        netPL = won ? (bet.side === 'BACK' ? stake * profitMultiplier : stake) : -(bet.side === 'BACK' ? stake : stake * profitMultiplier);
      } else {
        const actualRuns = Number(rawResult);
        if (!Number.isFinite(actualRuns)) {
          return { isVoid: true, netPL: 0 };
        }
        if (info.runLine === null || info.runLine === undefined) {
          const won = actualRuns >= 1 ? isYes : !isYes;
          netPL = won ? (bet.side === 'BACK' ? stake * profitMultiplier : stake) : -(bet.side === 'BACK' ? stake : stake * profitMultiplier);
        } else {
          const betLine = Number(info.runLine);
          if (isYes) {
            if (actualRuns >= betLine) {
              netPL = stake * profitMultiplier;
            } else {
              netPL = -stake;
            }
          } else {
            if (actualRuns < betLine) {
              netPL = stake;
            } else {
              netPL = -(stake * profitMultiplier);
            }
          }
        }
      }
    } else {
      const parentMatch = db.matches.find((m) => m.id === bet.matchId);
      const titleTeams = parentMatch ? splitDiamondMatchTitleTeams(parentMatch.title) : null;
      const rawCmp = String(rawResult || '').trim().toLowerCase();
      let isWinner = (bet.selectionId && String(bet.selectionId).toLowerCase() === rawCmp) ||
        normalizeRunnerCmp(bet.runnerName) === normalizeRunnerCmp(String(rawResult));
      if (!isWinner && (rawCmp === '1' || rawCmp === '2' || rawCmp === 'runner 1' || rawCmp === 'runner 2') && titleTeams) {
        const slot = rawCmp.includes('2') ? 2 : 1;
        const targetTeam = titleTeams[slot - 1];
        if (targetTeam && normalizeRunnerCmp(bet.runnerName) === normalizeRunnerCmp(targetTeam)) {
          isWinner = true;
        }
      }
      if (!isWinner && parentMatch) {
        const matchedRunner = [...(parentMatch.runners || []), ...(parentMatch.bmRunners || [])].find(
          (r) => (r.selectionId && String(r.selectionId).toLowerCase() === rawCmp) ||
            r.name.toLowerCase() === rawCmp
        );
        if (matchedRunner && normalizeRunnerCmp(bet.runnerName) === normalizeRunnerCmp(matchedRunner.name)) {
          isWinner = true;
        }
      }
      if (bet.side === 'BACK') {
        netPL = isWinner ? stake * (odds - 1) : -stake;
      } else if (bet.side === 'LAY') {
        netPL = isWinner ? -(stake * (odds - 1)) : stake;
      }
    }

    return {
      isVoid: false,
      netPL: Math.round(netPL * 100) / 100,
    };
  };

  // Shared helper to settle Fancy / Session bets atomically (0% commission)
  const settleMatchFancySessionInternal = (
    matchId: string,
    sessionKey: string,
    sessionBets: BetRecord[],
    isVoid: boolean,
    actualScore: number | string | undefined,
    actor: string,
    reasonLabel: string
  ): number => {
    if (sessionBets.length === 0) return 0;
    const match = db.matches.find((m) => m.id === matchId);
    const settleKey = `${matchId}::FANCY::${sessionKey}`;
    const now = new Date().toISOString();
    const affectedUserIds = Array.from(new Set(sessionBets.map((b) => b.userId)));

    executeAtomicBatchSettlement(affectedUserIds, sessionBets, undefined, () => {
      const byUser = new Map<string, BetRecord[]>();
      for (const b of sessionBets) {
        let list = byUser.get(b.userId);
        if (!list) {
          list = [];
          byUser.set(b.userId, list);
        }
        list.push(b);
      }

      for (const [uid, uBets] of byUser.entries()) {
        const user = db.accounts.find((a) => a.id === uid);
        if (!user) continue;
        const beforeExp = computeExpectedExposure(user.id);
        let netSessionPL = 0;

        for (const b of uBets) {
          if (b.status === 'OPEN') {
            b.status = 'VOID';
            b.pnl = 0;
            b.cashoutLocked = false;
            b.settledAt = now;
            continue;
          }
          const payloadObj = { result: actualScore, status: isVoid ? 'VOID' : 'SETTLED' };
          const calc = calculateSettlementPL(b, payloadObj);
          if (isVoid || calc.isVoid) {
            b.status = 'VOID';
            b.pnl = 0;
            b.cashoutLocked = false;
            b.settledAt = now;
            continue;
          }
          const bPnl = calc.netPL;
          b.status = bPnl >= 0 ? 'SETTLED_WON' : 'SETTLED_LOST';
          b.pnl = bPnl;
          b.settledAt = now;
          netSessionPL = Math.round((netSessionPL + bPnl) * 100) / 100;
        }

        const afterExp = computeExpectedExposure(user.id);
        const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
        user.exposure = afterExp;
        user.chips = Math.max(0, Math.round((user.chips + expDelta + netSessionPL) * 100) / 100);
        if (netSessionPL !== 0) {
          user.myPL = Math.round((user.myPL + netSessionPL) * 100) / 100;
          user.settlementBalance = Math.round((user.settlementBalance + netSessionPL) * 100) / 100;
          applyUplinePLFlow(user, netSessionPL, { marketType: 'FANCY' });
        }
        reconcileAccountExposure(user);
        assertPositiveBalanceConstraint(user);

        const fcySportRaw = match?.sport || sessionBets[0]?.sport || 'sports';
        const fcySportLabel = fcySportRaw.charAt(0).toUpperCase() + fcySportRaw.slice(1);
        const fcyMatchTitle = match?.title || sessionBets[0]?.matchTitle || matchId;
        const matchedFcyBets = uBets.filter((b) => b.status !== 'VOID');
        let fcyPlayedSummary = '';
        if (matchedFcyBets.length === 1) {
          const fb = matchedFcyBets[0];
          const info = extractFancySessionInfo(fb.runnerName);
          const lineTag =
            info.runLine !== null && Number.isFinite(info.runLine)
              ? ` ${info.lineType || (fb.side === 'BACK' ? 'YES' : 'NO')} ${info.runLine}`
              : '';
          fcyPlayedSummary = ` | ${fb.side} ${fb.stake} @ ${Math.round(fb.odds * 100) / 100}${lineTag}`;
        } else if (matchedFcyBets.length > 1) {
          const totSt = Math.round(matchedFcyBets.reduce((s, b) => s + (Number(b.stake) || 0), 0) * 100) / 100;
          fcyPlayedSummary = ` | ${matchedFcyBets.length} bets, Stake: ${totSt}`;
        }
        db.ledger.unshift({
          id: `led-${Date.now()}-fcy-${uid}`,
          accountId: user.id,
          username: user.username,
          type: 'BET_SETTLED',
          credit: !isVoid && netSessionPL > 0 ? netSessionPL : 0,
          debit: !isVoid && netSessionPL < 0 ? Math.abs(netSessionPL) : 0,
          balanceAfter: user.chips,
          remark: isVoid
            ? `${fcySportLabel} / ${fcyMatchTitle} / Fancy / ${sessionKey} (${reasonLabel}, VOID)`
            : `${fcySportLabel} / ${fcyMatchTitle} / Fancy / ${sessionKey}${fcyPlayedSummary} (${reasonLabel}, Score: ${actualScore}, Net P/L: ${netSessionPL >= 0 ? `+${netSessionPL}` : netSessionPL})`,
          counterparty: actor,
          createdAt: now,
        });
      }

      if (!db.settledMarkets) db.settledMarkets = {};
      db.settledMarkets[settleKey] = {
        winner: isVoid ? '__VOID__' : String(actualScore),
        settledAt: now,
        settledBy: actor,
      };
    });

    return sessionBets.length;
  };

  // Cleanup any leftover open/matched/cashoutLocked bets on markets ALREADY marked settled in db.settledMarkets,
  // locked cashout bets on ended matches, unmatched OPEN orders on locked/finished matches, and stale ghost exposures.
  const cleanupAlreadySettledAndStaleExposures = (): {
    settledResidualBets: number;
    voidedOpenOrders: number;
    reconciledAccounts: number;
  } => {
    let settledResidualBets = 0;
    let voidedOpenOrders = 0;
    let reconciledAccounts = 0;
    let dirty = false;

    const settledMap = db.settledMarkets || {};

    // 1. Residual MO/BM, sub-markets, or VOID bets on already-settled markets
    const residualMoBmByMatch = new Map<string, BetRecord[]>();
    const residualSubByKey = new Map<string, BetRecord[]>();
    const residualFancyByKey = new Map<string, BetRecord[]>();
    const endedCashoutBets: BetRecord[] = [];

    for (const b of db.bets) {
      if (b.status !== 'MATCHED' && b.status !== 'OPEN') continue;
      if (b.marketType === 'CASINO') continue;

      const moKey = `${b.matchId}::MO_BM`;
      const moRec = settledMap[moKey];
      const matchObjForSweep = db.matches.find((x) => x.id === b.matchId);
      const isDistinctSubMarketBet = isDistinctSubMarketBetRecord(b, db.matches);

      if (isDistinctSubMarketBet) {
        const subMidKeyId = String(b.marketId || b.marketTitle || '').toUpperCase().trim();
        const subMidKeyRaw = String(b.marketId || b.marketTitle || '').trim();
        const subKey =
          (subMidKeyRaw && settledMap[`${b.matchId}::MID::${subMidKeyRaw}`]
            ? `${b.matchId}::MID::${subMidKeyRaw}`
            : subMidKeyId && settledMap[`${b.matchId}::MID::${subMidKeyId}`]
              ? `${b.matchId}::MID::${subMidKeyId}`
              : '');
        const subRec = subKey ? settledMap[subKey] : undefined;
        if (subRec) {
          if (subRec.settledAt && b.placedAt && Date.parse(b.placedAt) >= Date.parse(subRec.settledAt)) {
            delete settledMap[subKey];
            dirty = true;
            continue;
          }
          const list = residualSubByKey.get(subKey) || [];
          list.push(b);
          residualSubByKey.set(subKey, list);
          continue;
        }
      }

      if (
        moRec &&
        (b.marketType !== 'FANCY'
          ? !isDistinctSubMarketBet || moRec.winner === '__VOID__' || b.status === 'OPEN'
          : moRec.winner === '__VOID__' || b.status === 'OPEN')
      ) {
        if (
          (moRec.settledAt && b.placedAt && Date.parse(b.placedAt) >= Date.parse(moRec.settledAt)) ||
          (matchObjForSweep && matchObjForSweep.isLive && !matchObjForSweep.betLocked)
        ) {
          delete settledMap[moKey];
          dirty = true;
          continue;
        }
        let list = residualMoBmByMatch.get(b.matchId);
        if (!list) {
          list = [];
          residualMoBmByMatch.set(b.matchId, list);
        }
        list.push(b);
        continue;
      }

      if (b.marketType === 'FANCY') {
        const sKey = extractFancySessionInfo(b.runnerName).sessionKey;
        const fKey = `${b.matchId}::FANCY::${sKey}`;
        const fRec = settledMap[fKey];
        if (fRec) {
          if (fRec.settledAt && b.placedAt && Date.parse(b.placedAt) >= Date.parse(fRec.settledAt)) {
            delete settledMap[fKey];
            dirty = true;
            continue;
          }
          let list = residualFancyByKey.get(fKey);
          if (!list) {
            list = [];
            residualFancyByKey.set(fKey, list);
          }
          list.push(b);
          continue;
        }
      }

      if (b.status === 'MATCHED' && b.cashoutLocked) {
        const m = db.matches.find((x) => x.id === b.matchId);
        if (!m || !m.isLive) {
          endedCashoutBets.push(b);
        }
      }
    }

    for (const [subKey, list] of residualSubByKey.entries()) {
      const rec = settledMap[subKey];
      if (!rec || settlementInFlight.has(subKey)) continue;
      const mId = list[0]?.matchId;
      const isVoid = rec.winner === '__VOID__';
      settlementInFlight.add(subKey);
      try {
        const r = settleMatchMoBmBetsInternal(
          mId,
          list,
          isVoid ? '__VOID__' : rec.winner,
          isVoid,
          'AUTO_EXPOSURE_RECONCILE',
          'Pending Sub-Market Reconcile',
          false,
          false,
          subKey
        );
        if (r.settledBets > 0) {
          settledResidualBets += r.settledBets;
          dirty = true;
        }
      } finally {
        settlementInFlight.delete(subKey);
      }
    }

    for (const [mId, list] of residualMoBmByMatch.entries()) {
      const rec = settledMap[`${mId}::MO_BM`];
      if (!rec) continue;
      const isVoid = rec.winner === '__VOID__';
      const settleKey = `${mId}::MO_BM`;
      if (settlementInFlight.has(settleKey)) continue;
      settlementInFlight.add(settleKey);
      try {
        const r = settleMatchMoBmBetsInternal(
          mId,
          list,
          isVoid ? '__VOID__' : rec.winner,
          isVoid,
          'AUTO_EXPOSURE_RECONCILE',
          'Pending Market Reconcile',
          false
        );
        if (r.settledBets > 0) {
          settledResidualBets += r.settledBets;
          dirty = true;
        }
      } finally {
        settlementInFlight.delete(settleKey);
      }
    }

    for (const [fKey, list] of residualFancyByKey.entries()) {
      const rec = settledMap[fKey];
      if (!rec || settlementInFlight.has(fKey)) continue;
      const mId = list[0]?.matchId;
      const sKey = extractFancySessionInfo(list[0]?.runnerName || '').sessionKey;
      const isVoid = rec.winner === '__VOID__';
      const binOut = parseBinaryFancyOutcomeToken(rec.winner);
      const score: number | string | undefined = isVoid
        ? undefined
        : binOut
          ? binOut === 'YES'
            ? '__YES_WIN__'
            : '__NO_WIN__'
          : Number(rec.winner);
      if (!isVoid && typeof score === 'number' && !Number.isFinite(score)) continue;
      settlementInFlight.add(fKey);
      try {
        settledResidualBets += settleMatchFancySessionInternal(
          mId,
          sKey,
          list,
          isVoid,
          score,
          'AUTO_EXPOSURE_RECONCILE',
          'Pending Fancy Reconcile'
        );
        dirty = true;
      } finally {
        settlementInFlight.delete(fKey);
      }
    }

    const nowIso = new Date().toISOString();

    // 1b. Finalize any cashoutLocked bets on matches that have ended / gone offline
    const remainingCashoutBets = endedCashoutBets.filter((b) => b.status === 'MATCHED' && b.cashoutLocked);
    if (remainingCashoutBets.length > 0) {
      const affectedUids = Array.from(new Set(remainingCashoutBets.map((b) => b.userId)));
      executeAtomicBatchSettlement(affectedUids, remainingCashoutBets, undefined, () => {
        for (const b of remainingCashoutBets) {
          const user = db.accounts.find((a) => a.id === b.userId);
          if (!user) continue;
          creditLockedCashoutBet(b, user, 'AUTO_EXPOSURE_RECONCILE', 'Match Ended', nowIso);
          settledResidualBets += 1;
          dirty = true;
        }
      });
    }

    // 2. Unmatched OPEN orders on betLocked, offline, or vanished matches (never should lock exposure once market closes)
    const staleOpenBets = db.bets.filter((b) => {
      if (b.status !== 'OPEN' || b.marketType === 'CASINO') return false;
      const match = db.matches.find((m) => m.id === b.matchId);
      return !match || match.betLocked || !match.isLive;
    });
    if (staleOpenBets.length > 0) {
      const openUids = Array.from(new Set(staleOpenBets.map((b) => b.userId)));
      executeAtomicBatchSettlement(openUids, staleOpenBets, undefined, () => {
        for (const b of staleOpenBets) {
          const user = db.accounts.find((a) => a.id === b.userId);
          if (!user) continue;
          const beforeExp = computeExpectedExposure(user.id);
          b.status = 'VOID';
          b.pnl = 0;
          b.cashoutLocked = false;
          b.settledAt = nowIso;
          const afterExp = computeExpectedExposure(user.id);
          const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
          user.exposure = afterExp;
          user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
          db.ledger.unshift({
            id: `led-${Date.now()}-staleopen-${b.id}`,
            accountId: user.id,
            username: user.username,
            type: 'BET_SETTLED',
            credit: 0,
            debit: 0,
            balanceAfter: user.chips,
            remark: `Unmatched Order Expired (Exposure Released): ${b.runnerName} (${b.matchTitle})`,
            counterparty: 'AUTO_EXPOSURE_RECONCILE',
            createdAt: nowIso,
          });
          voidedOpenOrders += 1;
          dirty = true;
        }
      });
    }

    // 3. Ghost exposure reconciliation across all accounts
    for (const acc of db.accounts) {
      if (reconcileAccountExposure(acc)) {
        reconciledAccounts += 1;
        dirty = true;
      }
    }
    if (reconcileAllUplinePL()) {
      dirty = true;
    }

    if (dirty) {
      saveDatabase();
    }

    return { settledResidualBets, voidedOpenOrders, reconciledAccounts };
  };

  const diamondFancyMissingSince = new Map<string, number>();
  const diamondMatchDeadSince = new Map<string, number>();
  const diamondUnsettledLogAt = new Map<string, number>();

  const hasUsefulDiamondResultData = (data: any): boolean => {
    if (!data || typeof data !== 'object') return false;
    const str = JSON.stringify(data);
    if (str.length <= 2) return false;
    if (data.status === false || data.success === false) return false;
    const inner = data.data !== undefined ? data.data : data;
    if (inner === null || inner === undefined) return false;
    if (Array.isArray(inner) && inner.length === 0) return false;
    if (typeof inner === 'object' && Object.keys(inner).length === 0) return false;
    return true;
  };

  const normalizeDiamondResultEnvelope = (raw: any): any => {
    if (!raw || typeof raw !== 'object') return raw;
    if (typeof raw.data === 'string' && (raw.data.trim().startsWith('{') || raw.data.trim().startsWith('['))) {
      try {
        return { ...raw, data: JSON.parse(raw.data) };
      } catch {
        return raw;
      }
    }
    return raw;
  };

  const diamondResult404Cache = new Map<string, number>();
  const clearDiamondResult404CacheForGmid = (gmid: string) => {
    const clean = String(gmid || '').trim();
    if (!clean) return;
    for (const key of diamondResult404Cache.keys()) {
      if (key.includes(`:${clean}:`)) {
        diamondResult404Cache.delete(key);
      }
    }
  };

  const fetchDiamondResultPayload = async (
    sid: string,
    gmid: string,
    mid?: string,
    opts?: { bypassCache?: boolean; timeoutMs?: number }
  ): Promise<{ ok: boolean; status: number; data: any }> => {
    const cacheKey = `${sid}:${gmid}:${mid || ''}`;
    const timeoutMs = opts?.timeoutMs ?? 3000;
    if (!opts?.bypassCache) {
      const cachedAt = diamondResult404Cache.get(cacheKey);
      if (cachedAt && Date.now() - cachedAt < 12_000) {
        return { ok: false, status: 404, data: null };
      }
    }
    const primaryQuery = { ep: '/api/v/get_result', q: { sid, gmid, ...(mid ? { mid } : {}) } };
    const r0 = await diamondFetchJson(primaryQuery.ep, primaryQuery.q, timeoutMs);
    const d0 = r0.ok && r0.data ? normalizeDiamondResultEnvelope(r0.data) : null;
    if (d0 && hasUsefulDiamondResultData(d0)) {
      diamondResult404Cache.delete(cacheKey);
      return { ok: true, status: r0.status, data: d0 };
    }
    // Clean upstream 404 ("Result data not created yet") should not be duplicated with ?etId= or HTML /vazirexch/get_result
    if (r0.status === 404) {
      diamondResult404Cache.set(cacheKey, Date.now());
      if (diamondResult404Cache.size > 500) {
        const nowTs = Date.now();
        for (const [k, t] of diamondResult404Cache.entries()) {
          if (nowTs - t > 15_000) diamondResult404Cache.delete(k);
        }
      }
      return { ok: false, status: 404, data: null };
    }
    // Retry once with etId param only on transient non-404 network/5xx errors
    const r1 = await diamondFetchJson('/api/v/get_result', { etId: sid, gmid, ...(mid ? { mid } : {}) }, timeoutMs);
    const d1 = r1.ok && r1.data ? normalizeDiamondResultEnvelope(r1.data) : null;
    if (d1 && hasUsefulDiamondResultData(d1)) {
      diamondResult404Cache.delete(cacheKey);
      return { ok: true, status: r1.status, data: d1 };
    }
    if (r1.status === 404) {
      diamondResult404Cache.set(cacheKey, Date.now());
    }
    const fallbackData = d0 || d1;
    return fallbackData ? { ok: true, status: r0.ok ? r0.status : r1.status, data: fallbackData } : { ok: false, status: r0.status, data: null };
  };

  const extractCurrentCricketOver = (scoreText?: string, gdPayload?: any): number | null => {
    const texts: string[] = [];
    if (scoreText) texts.push(scoreText);
    if (gdPayload && typeof gdPayload === 'object') {
      try {
        const sc = extractStructuredScorecard([gdPayload], { etId: '4', sport: 'cricket' });
        if (sc?.score2) texts.push(sc.score2);
        if (sc?.score1) texts.push(sc.score1);
      } catch {
        // Ignore scorecard parse failure
      }
    }
    let maxOver: number | null = null;
    for (const t of texts) {
      const matchesOv = t.matchAll(/(?:\(|^|\s)(\d{1,2})(?:\.\d)?\s*(?:\/\s*\d+\s*)?(?:ov|overs?)\)?/gi);
      for (const m of matchesOv) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n >= 0 && n <= 90) {
          if (maxOver === null || n > maxOver) maxOver = n;
        }
      }
    }
    return maxOver;
  };

  let autoResultCheckInFlight = false;
  const autoCheckAndSettleDiamondMatches = async (opts?: {
    bypassNegativeCache?: boolean;
  }): Promise<{
    checked: number;
    settledMatches: number;
    settledBets: number;
  }> => {
    if (autoResultCheckInFlight) return { checked: 0, settledMatches: 0, settledBets: 0 };
    autoResultCheckInFlight = true;
    let checked = 0;
    let settledMatches = 0;
    let settledBets = 0;
    try {
      const cleanup = cleanupAlreadySettledAndStaleExposures();
      settledBets += cleanup.settledResidualBets + cleanup.voidedOpenOrders;

      // Sanitize any legacy match runners polluted by Fancy names or Runner 1/2
      let sanitizedRunners = false;
      for (const m of db.matches) {
        if (!m.id.startsWith('dm-') || !Array.isArray(m.runners)) continue;
        const looksCorrupt = m.runners.some(
          (r) =>
            /^runner\s*\d+$/i.test(r.name) ||
            /\b(\d+\s*over\s*run|only\s*\d+\s*over|fall\s+of|session)\b/i.test(r.name)
        );
        if (looksCorrupt) {
          const teams = splitDiamondMatchTitleTeams(m.title);
          if (teams) {
            m.runners = [
              { name: teams[0], backPrice: 0, backSize: '', layPrice: 0, laySize: '' },
              { name: teams[1], backPrice: 0, backSize: '', layPrice: 0, laySize: '' },
            ];
            sanitizedRunners = true;
          }
        }
      }

      const cfg = getDiamondConfig();
      if (!cfg.configured) {
        if (sanitizedRunners) saveDatabase();
        return { checked, settledMatches, settledBets };
      }

      const matchIdsWithOpenBets = new Set<string>();
      for (const b of db.bets) {
        if ((b.status === 'MATCHED' || b.status === 'OPEN') && b.matchId && b.marketType !== 'CASINO') {
          matchIdsWithOpenBets.add(b.matchId);
        }
      }

      let dbDirty = sanitizedRunners;
      const bypassNegCache = Boolean(opts?.bypassNegativeCache);
      const matchIdList = Array.from(matchIdsWithOpenBets);
      const processMatchForAutoSettle = async (matchId: string) => {
        const parts = matchId.split('-');
        let sport = 'cricket';
        let gmid = matchId;
        if (matchId.startsWith('dm-') && parts.length >= 3) {
          sport = parts[1];
          gmid = parts.slice(2).join('-');
        } else if (matchId.startsWith('dm-') && parts.length === 2) {
          gmid = parts[1];
        }
        const sid = DIAMOND_SPORT_TO_ETID[sport] || '4';
        if (!isValidDiamondGmid(gmid, 48)) return;

        const match = db.matches.find((m) => m.id === matchId);
        const nowCheckMs = Date.now();
        const isBetMatureForResultCheck = (b: BetRecord) => {
          const placedMs = Date.parse(b.placedAt || '');
          if (!Number.isFinite(placedMs)) return true;
          return nowCheckMs - placedMs >= 5_000;
        };
        const openMoBmBets = db.bets.filter(
          (b) =>
            b.matchId === matchId &&
            (b.status === 'MATCHED' || b.status === 'OPEN') &&
            b.marketType !== 'FANCY' &&
            isBetMatureForResultCheck(b)
        );
        const openFancyBets = db.bets.filter(
          (b) =>
            b.matchId === matchId &&
            (b.status === 'MATCHED' || b.status === 'OPEN') &&
            b.marketType === 'FANCY' &&
            isBetMatureForResultCheck(b)
        );
        if (openMoBmBets.length === 0 && openFancyBets.length === 0) return;

        checked += 1;
        const resObj = await fetchDiamondResultPayload(sid, gmid, undefined, {
          bypassCache: bypassNegCache,
          timeoutMs: 3000,
        });
        const resHasUseful = Boolean(resObj.ok && hasUsefulDiamondResultData(resObj.data));
        const gdObj =
          !resHasUseful ||
          openFancyBets.length > 0 ||
          (openMoBmBets.length > 0 && !(match?.runners?.some((r) => r.selectionId)))
            ? await diamondFetchJson('/api/v/gamedataPrivate', { etId: sid, gmid }, 3000)
            : null;
        // Never feed live odds (/api/v/gamedataPrivate) into result parsers — only official /api/v/get_result payloads!
        const officialResultPayload = resHasUseful ? resObj.data : null;

        // Enrich runners with selectionIds from gamedataPrivate if missing
        let runnersList: Array<{ name: string; selectionId?: string }> = match?.runners?.length
          ? [...match.runners, ...(match.bmRunners || [])]
          : [];
        let parsedGd: ReturnType<typeof parseDiamondGameDataMarkets> | null = null;
        if (gdObj?.ok && gdObj.data) {
          parsedGd = parseDiamondGameDataMarkets(gdObj.data, { etId: sid, matchTitle: match?.title });
          if (parsedGd.runners?.length) runnersList = [...runnersList, ...parsedGd.runners];
          if (parsedGd.bmRunners?.length) runnersList = [...runnersList, ...parsedGd.bmRunners];
        }
        if (match?.title) {
          const teams = splitDiamondMatchTitleTeams(match.title);
          if (teams) {
            runnersList.push({ name: teams[0] }, { name: teams[1] });
          }
        }
        if (runnersList.length === 0) {
          runnersList = Array.from(new Set(openMoBmBets.map((b) => b.runnerName))).map((name) => ({ name }));
        }

        const decision = officialResultPayload
          ? parseDiamondOfficialResult(officialResultPayload, runnersList, [...openMoBmBets, ...openFancyBets])
          : { decided: false, isVoid: false, rawWinnerCandidates: [] };

        const titleLeagueBlobPre = `${match?.title || openMoBmBets[0]?.matchTitle || openFancyBets[0]?.matchTitle || ''} ${match?.league || ''}`;
        const isVirtualMatchPre = Boolean(
          isVirtualDiamondMatch(
            null,
            match?.title || openMoBmBets[0]?.matchTitle || openFancyBets[0]?.matchTitle || '',
            match?.league || ''
          ) ||
            /\bxi\b/i.test(titleLeagueBlobPre) ||
            /\bt10\b/i.test(titleLeagueBlobPre)
        );
        const gdHasActiveOddsPre = Boolean(
          parsedGd &&
            ((parsedGd.runners || []).some((r) => r.backPrice > 1 || r.layPrice > 1) ||
              (parsedGd.fancyLines || []).some((fl) => !fl.locked))
        );
        const isMatchDeadForMo = Boolean(!match || match.isLive === false || match.betLocked === true);

        const autoSettleKey = `${matchId}::MO_BM`;
        if (decision.decided) {
          diamondMatchDeadSince.delete(autoSettleKey);
        } else if (isMatchDeadForMo && openMoBmBets.length > 0) {
          if (!diamondMatchDeadSince.has(autoSettleKey)) {
            diamondMatchDeadSince.set(autoSettleKey, Date.now());
          }
        } else {
          diamondMatchDeadSince.delete(autoSettleKey);
        }

        let effectiveDecision = decision;
        let moSettleReason = 'Diamond API Result';
        let moSettleActor = 'DIAMOND_API_RESULT';

        const primaryMoId = String(match?.moMarketId || parsedGd?.moMarketId || '').trim();
        const primaryBmId = String(match?.bmMarketId || parsedGd?.bmMarketId || '').trim();
        const knownSubMidSet = new Set(
          [
            match?.miniBmMarketId,
            match?.tossMarketId,
            parsedGd?.miniBmMarketId,
            parsedGd?.tossMarketId,
            ...(match?.extraMarkets || []).map((em) => em.id),
            ...(parsedGd?.extraMarkets || []).map((em) => em.id),
          ]
            .map((id) => String(id || '').trim())
            .filter(Boolean)
        );
        const mainMoBmBets: BetRecord[] = [];
        const subMarketBetsByMid = new Map<string, BetRecord[]>();
        for (const mb of openMoBmBets) {
          const bMid = String(mb.marketId || '').trim();
          const bTitleUp = String(mb.marketTitle || '').toUpperCase().trim();
          const isPrimaryId = Boolean(bMid && (bMid === primaryMoId || bMid === primaryBmId));
          const isKnownSubTitle = Boolean(bTitleUp && !PRIMARY_MO_BM_TITLES.has(bTitleUp));
          const isDistinctSub =
            !isPrimaryId &&
            (knownSubMidSet.has(bMid) || bMid.startsWith('ex-') || isKnownSubTitle);
          if (isDistinctSub) {
            const subKey = bMid || bTitleUp;
            const list = subMarketBetsByMid.get(subKey) || [];
            list.push(mb);
            subMarketBetsByMid.set(subKey, list);
          } else {
            mainMoBmBets.push(mb);
          }
        }

        // If get_result didn't return MO result under match gmid alone, try querying with primaryMoId too
        if (!effectiveDecision.decided && mainMoBmBets.length > 0 && primaryMoId && primaryMoId !== gmid) {
          const moMidRes = await fetchDiamondResultPayload(sid, gmid, primaryMoId, {
            bypassCache: bypassNegCache,
            timeoutMs: 3000,
          });
          if (moMidRes.ok && hasUsefulDiamondResultData(moMidRes.data)) {
            const midParsed = parseDiamondOfficialResult(moMidRes.data, runnersList, [...openMoBmBets, ...openFancyBets]);
            if (midParsed.decided) {
              effectiveDecision = midParsed;
            }
          }
        }

        if (
          effectiveDecision.decided &&
          !settlementInFlight.has(autoSettleKey) &&
          !db.settledMarkets?.[autoSettleKey]
        ) {
          const targetBets = effectiveDecision.isVoid
            ? [...mainMoBmBets, ...openFancyBets]
            : mainMoBmBets;
          if (targetBets.length > 0 && (effectiveDecision.isVoid || effectiveDecision.winnerRunner)) {
            settlementInFlight.add(autoSettleKey);
            try {
              const r = settleMatchMoBmBetsInternal(
                matchId,
                targetBets,
                effectiveDecision.isVoid ? '__VOID__' : String(effectiveDecision.winnerRunner || ''),
                effectiveDecision.isVoid,
                moSettleActor,
                moSettleReason,
                true
              );
              if (r.settledBets > 0) {
                settledBets += r.settledBets;
                settledMatches += 1;
                dbDirty = true;
              }
            } finally {
              settlementInFlight.delete(autoSettleKey);
            }
          }
        }

        // Auto-settle distinct sub-markets (TOSS WINNER, Mini Bookmaker, Super Over, Over/Under, Set/Game Winner)
        if (subMarketBetsByMid.size > 0) {
          for (const [subKey, subBets] of subMarketBetsByMid.entries()) {
            const subSettleKey = `${matchId}::MID::${subKey}`;
            if (settlementInFlight.has(subSettleKey) || db.settledMarkets?.[subSettleKey]) continue;

            const subRunners: Array<{ name: string; selectionId?: string }> = [
              ...(match?.tossRunners || []),
              ...(match?.miniBmRunners || []),
              ...((match?.extraMarkets || []).flatMap((em) => em.runners || [])),
              ...(parsedGd?.tossRunners || []),
              ...(parsedGd?.miniBmRunners || []),
              ...((parsedGd?.extraMarkets || []).flatMap((em) => em.runners || [])),
              ...runnersList,
            ];
            const subTitles = Array.from(
              new Set(subBets.map((sb) => String(sb.marketTitle || '').trim()).filter(Boolean))
            );
            let subDecision = officialResultPayload
              ? parseDiamondSubMarketResultByMid(officialResultPayload, subKey, subRunners, subBets, subTitles)
              : { decided: false, isVoid: false, winnerRunner: undefined };

            if (!subDecision.decided && subKey && !subKey.startsWith('ex-') && subKey !== gmid) {
              const subRes = await fetchDiamondResultPayload(sid, gmid, subKey, {
                bypassCache: bypassNegCache,
                timeoutMs: 3000,
              });
              if (subRes.ok && hasUsefulDiamondResultData(subRes.data)) {
                subDecision = parseDiamondSubMarketResultByMid(subRes.data, subKey, subRunners, subBets, subTitles);
                if (!subDecision.decided) {
                  const singleParsed = parseDiamondOfficialResult(subRes.data, subRunners, subBets);
                  if (singleParsed.decided) subDecision = singleParsed;
                }
              }
            }

            if (subDecision.decided && (subDecision.isVoid || subDecision.winnerRunner)) {
              settlementInFlight.add(subSettleKey);
              try {
                const r = settleMatchMoBmBetsInternal(
                  matchId,
                  subBets,
                  subDecision.isVoid ? '__VOID__' : String(subDecision.winnerRunner || ''),
                  subDecision.isVoid,
                  'DIAMOND_API_RESULT',
                  `Diamond Sub-Market Result (${subTitles[0] || subKey})`,
                  true,
                  false,
                  subSettleKey
                );
                if (r.settledBets > 0) {
                  settledBets += r.settledBets;
                  dbDirty = true;
                }
              } finally {
                settlementInFlight.delete(subSettleKey);
              }
            }
          }
        }

        // Auto-check Fancy sessions from officialResultPayload
        if (openFancyBets.length > 0) {
          const bySession = new Map<string, { sessionKey: string; bets: BetRecord[] }>();
          for (const fb of openFancyBets) {
            const sk = extractFancySessionInfo(fb.runnerName).sessionKey;
            const grpKey =
              (sk === 'UNDER' || sk === 'OVER') && fb.marketId
                ? `${sk}::MID::${String(fb.marketId).trim()}`
                : sk;
            let entry = bySession.get(grpKey);
            if (!entry) {
              entry = { sessionKey: sk, bets: [] };
              bySession.set(grpKey, entry);
            }
            entry.bets.push(fb);
          }

          for (const [grpKey, entry] of bySession.entries()) {
            const sKey = entry.sessionKey;
            const sBets = entry.bets;
            const fSettleKey = `${matchId}::FANCY::${grpKey}`;
            if (settlementInFlight.has(fSettleKey) || db.settledMarkets?.[fSettleKey] || db.settledMarkets?.[`${matchId}::FANCY::${sKey}`]) continue;

            const looseSk = normalizeFancyKeyLoose(sKey);
            const matchingMatchFancyIds = [...(match?.fancyLines || []), ...(parsedGd?.fancyLines || [])]
              .filter((fl) => {
                const ft = String(fl.title || '').toUpperCase().trim();
                return ft === sKey || (looseSk.length >= 3 && normalizeFancyKeyLoose(ft) === looseSk);
              })
              .flatMap((fl) => [String(fl.id || '').trim(), String(fl.marketId || '').trim()])
              .filter(Boolean);

            const fancyIds = Array.from(
              new Set([
                ...sBets.flatMap((x) => [String(x.selectionId || '').trim(), String(x.marketId || '').trim()]),
                ...matchingMatchFancyIds,
              ].filter(Boolean))
            );

            let fRes = officialResultPayload
              ? parseDiamondFancyResult(officialResultPayload, sKey, fancyIds, false)
              : { decided: false, isVoid: false, actualScore: undefined, binaryOutcome: undefined };

            if (!fRes.decided && gdObj?.ok && gdObj.data) {
              fRes = parseDiamondFancyResult(gdObj.data, sKey, fancyIds, false);
            }

            if (!fRes.decided && !resHasUseful) {
              for (const rawMid of fancyIds.slice(0, 2)) {
                const fMid = rawMid.startsWith('dm-f-') ? rawMid.slice(5) : rawMid;
                if (!fMid || fMid === gmid || fMid.startsWith('dm-f-')) continue;
                const midRes = await fetchDiamondResultPayload(sid, gmid, fMid, {
                  bypassCache: bypassNegCache,
                  timeoutMs: 3000,
                });
                if (midRes.ok && hasUsefulDiamondResultData(midRes.data)) {
                  fRes = parseDiamondFancyResult(midRes.data, sKey, fancyIds, false);
                  if (fRes.decided) break;
                }
              }
            }

            if (fRes.decided) {
              const resolvedFancyScore: number | string | undefined = fRes.isVoid
                ? undefined
                : fRes.binaryOutcome
                  ? fRes.binaryOutcome === 'YES'
                    ? '__YES_WIN__'
                    : '__NO_WIN__'
                  : fRes.actualScore;
              settlementInFlight.add(fSettleKey);
              try {
                const cnt = settleMatchFancySessionInternal(
                  matchId,
                  grpKey === sKey ? sKey : grpKey,
                  sBets,
                  fRes.isVoid,
                  resolvedFancyScore,
                  'DIAMOND_API_RESULT',
                  'Diamond API Fancy Result'
                );
                if (cnt > 0) {
                  settledBets += cnt;
                  dbDirty = true;
                }
              } finally {
                settlementInFlight.delete(fSettleKey);
              }
            }
          }
        }

        const deadSince = diamondMatchDeadSince.get(autoSettleKey);
        if (deadSince && Date.now() - deadSince > 5 * 60_000) {
          const lastLogged = diamondUnsettledLogAt.get(autoSettleKey) || 0;
          if (Date.now() - lastLogged > 5 * 60_000) {
            diamondUnsettledLogAt.set(autoSettleKey, Date.now());
            console.warn(
              `[DIAMOND SETTLE PENDING] ${matchId} (${match?.title || openMoBmBets[0]?.matchTitle || gmid}) openMO=${openMoBmBets.length} openFancy=${openFancyBets.length} resOk=${resObj.ok} useful=${resHasUseful} deadMins=${Math.round((Date.now() - deadSince) / 60_000)}`
            );
          }
        }
      };

      // Check matches in parallel batches so stuck/404 matches never delay live over-end or match-end settlements
      const settleBatchSize = 6;
      for (let i = 0; i < matchIdList.length; i += settleBatchSize) {
        const batch = matchIdList.slice(i, i + settleBatchSize);
        await Promise.allSettled(batch.map((mId) => processMatchForAutoSettle(mId)));
      }

      if (dbDirty) {
        reconcileAllExposures();
        reconcileAllUplinePL();
        saveDatabase();
      }
    } catch (err) {
      console.error('Auto result settlement error:', err);
    } finally {
      autoResultCheckInFlight = false;
    }
    return { checked, settledMatches, settledBets };
  };

  // Helper to clear stuck / pending client exposures safely (or force-void stale dead matches when requested by SDM)
  const clearPendingClientExposures = async (opts?: {
    forceVoidStale?: boolean;
    targetUserId?: string;
    matchId?: string;
    marketType?: 'MO' | 'BM' | 'FANCY';
    sessionKey?: string;
    actor?: string;
  }) => {
    const actor = opts?.actor || 'SDM_EXPOSURE_CLEAR';
    const targetUserId = opts?.targetUserId;
    const targetMatchId = opts?.matchId;
    const targetMarketType = opts?.marketType;
    const targetSessionKey = opts?.sessionKey ? opts.sessionKey.toUpperCase().trim() : undefined;
    const forceVoidStale = Boolean(opts?.forceVoidStale);

    const flushedCasinoEntries = flushPendingCasinoUplinePL(forceVoidStale);
    const autoSummary = await autoCheckAndSettleDiamondMatches({ bypassNegativeCache: true });
    const postCleanup = cleanupAlreadySettledAndStaleExposures();

    let voidedStaleBets = postCleanup.voidedOpenOrders;
    let totalExposureReleased = 0;
    const touchedUsers = new Set<string>();

    if (forceVoidStale) {
      const now = new Date().toISOString();
      const candidateBets = db.bets.filter((b) => {
        if (b.status !== 'MATCHED' && b.status !== 'OPEN') return false;
        if (b.marketType === 'CASINO') return false;
        if (targetUserId && b.userId !== targetUserId) return false;
        if (targetMatchId && b.matchId !== targetMatchId) return false;
        if (targetMarketType && b.marketType !== targetMarketType) return false;
        if (targetSessionKey) {
          if (b.marketType !== 'FANCY') return false;
          if (extractFancySessionInfo(b.runnerName).sessionKey !== targetSessionKey) return false;
        }
        const match = db.matches.find((m) => m.id === b.matchId);
        // If targeting a specific user or specific market/session, void matching pending bets; otherwise void bets whose match is closed/locked/missing/ended
        if (targetUserId || targetMatchId) return true;
        return !match || !match.isLive || match.betLocked;
      });

      if (candidateBets.length > 0) {
        const affectedUids = Array.from(new Set(candidateBets.map((b) => b.userId)));
        executeAtomicBatchSettlement(affectedUids, candidateBets, undefined, () => {
          for (const b of candidateBets) {
            const user = db.accounts.find((a) => a.id === b.userId);
            if (!user) continue;
            const beforeExp = computeExpectedExposure(user.id);
            b.status = 'VOID';
            b.pnl = 0;
            b.cashoutLocked = false;
            b.settledAt = now;
            const afterExp = computeExpectedExposure(user.id);
            const expDelta = Math.round((beforeExp - afterExp) * 100) / 100;
            user.exposure = afterExp;
            user.chips = Math.max(0, Math.round((user.chips + expDelta) * 100) / 100);
            totalExposureReleased = Math.round((totalExposureReleased + Math.max(0, expDelta)) * 100) / 100;
            touchedUsers.add(user.id);
            voidedStaleBets += 1;

            db.ledger.unshift({
              id: `led-${Date.now()}-clr-${b.id}`,
              accountId: user.id,
              username: user.username,
              type: 'BET_SETTLED',
              credit: 0,
              debit: 0,
              balanceAfter: user.chips,
              remark: `Pending Exposure Cleared (VOID): ${b.runnerName} (${b.matchTitle})`,
              counterparty: actor,
              createdAt: now,
            });
            reconcileAccountExposure(user);
            assertPositiveBalanceConstraint(user);
          }
        });
        reconcileAllExposures();
        reconcileAllUplinePL();
        saveDatabase();
      }
    }

    const remainingPending = db.accounts.filter((a) => a.role === 'CLIENT' && (a.exposure || 0) >= 0.01);
    const remainingTotalExposure = Math.round(remainingPending.reduce((s, a) => s + (a.exposure || 0), 0) * 100) / 100;

    return {
      ok: true,
      checked: autoSummary.checked,
      settledMatches: autoSummary.settledMatches,
      settledBets: autoSummary.settledBets + postCleanup.settledResidualBets,
      voidedStaleBets,
      flushedCasinoEntries,
      reconciledAccounts: postCleanup.reconciledAccounts + touchedUsers.size,
      totalExposureReleased,
      remainingPendingClients: remainingPending.length,
      remainingTotalExposure,
    };
  };

  // Safe sanitizer for logging incoming Diamond settlement callbacks without leaking secrets
  const redactCallbackForLog = (raw: unknown): string => {
    try {
      const clone = JSON.parse(JSON.stringify(raw && typeof raw === 'object' ? raw : {}));
      const scrub = (node: any) => {
        if (!node || typeof node !== 'object') return;
        for (const k of Object.keys(node)) {
          if (/key|secret|token|password|auth/i.test(k)) {
            node[k] = '[REDACTED]';
          } else if (node[k] && typeof node[k] === 'object') {
            scrub(node[k]);
          }
        }
      };
      scrub(clone);
      return JSON.stringify(clone).slice(0, 1200);
    } catch {
      return '{}';
    }
  };

  const recordDiamondCallbackLog = (entry: Omit<DiamondCallbackLogItem, 'id' | 'receivedAt'>) => {
    const item: DiamondCallbackLogItem = {
      id: `dmcb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receivedAt: new Date().toISOString(),
      ...entry,
    };
    if (!Array.isArray(db.diamondCallbackLogs)) db.diamondCallbackLogs = [];
    db.diamondCallbackLogs.unshift(item);
    if (db.diamondCallbackLogs.length > 50) {
      db.diamondCallbackLogs.length = 50;
    }
  };

  const HARD_MATCH_OVER_TERMS = new Set([
    'CLOSED',
    'CLOSE',
    'FINISHED',
    'FINISH',
    'ENDED',
    'END',
    'COMPLETE',
    'COMPLETED',
    'MATCH_OVER',
    'MATCH OVER',
  ]);
  const MARKET_END_STATUS_TERMS = new Set([
    ...Array.from(HARD_MATCH_OVER_TERMS),
    'OVER',
    'SETTLE',
    'SETTLED',
    'RESULT',
    'DECLARED',
    'RESULT_DECLARED',
    'RESULT DECLARED',
    'FINAL',
    'DECIDED',
    'PUBLISHED',
    'DONE',
  ]);

  const extractStructuredWinnerFromCallbackBody = (body: Record<string, any>): string => {
    const nested = body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : null;
    const candidateArrays = [
      body.runners,
      body.selections,
      body.marketRunners,
      body.t1,
      body.section,
      nested?.runners,
      nested?.selections,
      nested?.t1,
    ];
    for (const arr of candidateArrays) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (!item || typeof item !== 'object') continue;
        const st = String(item.status ?? item.gstatus ?? item.state ?? '').toUpperCase().trim();
        const resSt = String(item.result ?? '').toUpperCase().trim();
        const isWin =
          item.winner === true ||
          item.winner === 1 ||
          item.isWinner === true ||
          item.win === true ||
          item.win === 1 ||
          st === 'WINNER' ||
          st === 'WON' ||
          st === 'WIN' ||
          st === '1' ||
          resSt === 'WON' ||
          resSt === 'WINNER';
        if (isWin) {
          const val =
            item.selectionId ??
            item.selection_id ??
            item.sid ??
            item.runnerName ??
            item.nat ??
            item.name ??
            '';
          if (String(val).trim()) return String(val).trim();
        }
      }
    }
    return '';
  };

  // =========================================================================
  // Diamond API Settlement Callback Endpoint
  // Configure this URL in Provider Panel: https://<your-domain>/api/v1/diamond-callback
  // Supports single market objects AND batch arrays (markets / results / events / data[]).
  // =========================================================================
  const handleDiamondCallback = async (req: Request, res: Response) => {
    let rawInput: unknown =
      req.method === 'GET'
        ? req.query && typeof req.query === 'object'
          ? req.query
          : {}
        : req.body;
    if (typeof rawInput === 'string') {
      const trimmed = rawInput.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          rawInput = JSON.parse(trimmed);
        } catch {
          rawInput = {};
        }
      } else {
        rawInput = {};
      }
    }
    const queryObj = req.query && typeof req.query === 'object' ? (req.query as Record<string, any>) : {};
    const rootObj = (
      rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)
        ? { ...queryObj, ...(rawInput as Record<string, any>) }
        : Array.isArray(rawInput)
          ? {}
          : { ...queryObj }
    ) as Record<string, any>;
    for (const strKey of ['data', 'payload', 'result']) {
      if (typeof rootObj[strKey] === 'string') {
        const ts = String(rootObj[strKey]).trim();
        if (ts.startsWith('{') || ts.startsWith('[')) {
          try {
            rootObj[strKey] = JSON.parse(ts);
          } catch {
            // Keep raw string
          }
        }
      }
    }
    const payloadSummary = redactCallbackForLog(rootObj && Object.keys(rootObj).length > 0 ? rootObj : rawInput);
    console.log('[DIAMOND CALLBACK RECEIVED]', payloadSummary);

    const cfg = getDiamondConfig();

    // 1. Authenticate callback via DIAMOND_CALLBACK_SECRET, matching DIAMOND_API_KEY, or SDM/SM JWT
    const headerSecret = String(
      req.headers['x-callback-secret'] ||
        req.headers['x-diamond-secret'] ||
        req.headers['x-webhook-secret'] ||
        ''
    ).trim();
    const headerKey = String(req.headers['x-client-license-key'] || req.headers['x-api-key'] || '').trim();
    const bearerHeader = String(req.headers.authorization || '').trim();
    const bearerToken = bearerHeader.toLowerCase().startsWith('bearer ') ? bearerHeader.slice(7).trim() : '';
    const presentedSecret = String(headerSecret || req.query.secret || rootObj.secret || '').trim();
    const presentedApiKey = String(
      headerKey || req.query.key || rootObj.key || rootObj.apiKey || rootObj.api_key || ''
    ).trim();

    let isAdminCaller = false;
    if (bearerToken) {
      try {
        const claims = verifyToken(bearerToken);
        if (claims && (claims.role === 'SDM' || claims.role === 'SM')) {
          isAdminCaller = true;
        }
      } catch {
        // Not a JWT token; may be a callback secret bearer below
      }
    }

    const hasPresentedSecret = Boolean(presentedSecret || bearerToken);
    if (cfg.hasCallbackSecret && hasPresentedSecret && !isAdminCaller) {
      const secretMatch =
        (presentedSecret && safeEqualUtf8(presentedSecret, cfg.callbackSecret)) ||
        (bearerToken && safeEqualUtf8(bearerToken, cfg.callbackSecret));
      if (!secretMatch) {
        recordDiamondCallbackLog({
          method: req.method,
          marketId: String(rootObj.marketId || rootObj.mid || rootObj.gmid || '-').slice(0, 64),
          verifiedBy: 'REJECTED',
          matchedBets: 0,
          settledCount: 0,
          outcome: 'Rejected: Invalid callback secret (401)',
          payloadSummary,
        });
        saveDatabase();
        res.status(401).json({ success: false, status: false, message: 'Invalid callback secret' });
        return;
      }
    }

    const secretMatched = Boolean(
      cfg.hasCallbackSecret &&
        ((presentedSecret && safeEqualUtf8(presentedSecret, cfg.callbackSecret)) ||
          (bearerToken && safeEqualUtf8(bearerToken, cfg.callbackSecret)))
    );
    const apiKeyMatched = Boolean(
      cfg.hasApiKey && presentedApiKey && safeEqualUtf8(presentedApiKey, cfg.apiKey)
    );

    const baseVerifiedBy: DiamondCallbackLogItem['verifiedBy'] = isAdminCaller
      ? 'ADMIN'
      : secretMatched
        ? 'SECRET'
        : apiKeyMatched
          ? 'API_KEY'
          : 'CALLBACK_PAYLOAD';

    const directlyAuthenticated = Boolean(isAdminCaller || secretMatched || apiKeyMatched);

    const flattenCallbackMarketItems = (arr: any[]): Record<string, any>[] => {
      const out: Record<string, any>[] = [];
      for (const item of arr) {
        if (!item || typeof item !== 'object') continue;
        const secs = Array.isArray(item.section)
          ? item.section
          : Array.isArray(item.fancy)
            ? item.fancy
            : Array.isArray(item.sessions)
              ? item.sessions
              : Array.isArray(item.t3)
                ? item.t3
                : null;
        const itemHasOwnOutcome = Boolean(
          item.winner !== undefined ||
            item.winnerId !== undefined ||
            item.winner_id !== undefined ||
            item.winnerName !== undefined ||
            item.result !== undefined ||
            item.score !== undefined
        );
        if (secs && secs.length > 0 && !itemHasOwnOutcome) {
          for (const sec of secs) {
            if (!sec || typeof sec !== 'object') continue;
            out.push({
              ...sec,
              ...(item.gmid !== undefined && sec.gmid === undefined ? { gmid: item.gmid } : {}),
              ...(item.eventId !== undefined && sec.eventId === undefined ? { eventId: item.eventId } : {}),
              ...(item.mid !== undefined && sec.mid === undefined && !sec.sid ? { mid: item.mid } : {}),
              ...(item.mname !== undefined && sec.mname === undefined ? { mname: item.mname } : {}),
              ...(item.gtype !== undefined && sec.gtype === undefined ? { gtype: item.gtype } : {}),
              ...(item.status !== undefined && sec.status === undefined && sec.gstatus === undefined ? { status: item.status } : {}),
            });
          }
          continue;
        }
        out.push(item as Record<string, any>);
      }
      return out;
    };

    const isRunnerArrayForSingleMarket = (arr: any[], parent: Record<string, any>): boolean => {
      if (!Array.isArray(arr) || arr.length === 0) return false;
      const hasMarketStructure = arr.some(
        (x) =>
          x &&
          typeof x === 'object' &&
          (Array.isArray(x.section) ||
            Array.isArray(x.fancy) ||
            Array.isArray(x.sessions) ||
            Array.isArray(x.runners) ||
            x.gmid !== undefined ||
            x.mid !== undefined ||
            x.mname !== undefined ||
            x.gtype !== undefined)
      );
      if (hasMarketStructure) return false;
      const parentHasIdentity = Boolean(
        parent.gmid ||
          parent.eventId ||
          parent.mid ||
          parent.marketId ||
          parent.stdtro_id ||
          parent.status ||
          parent.gstatus
      );
      return (
        parentHasIdentity &&
        arr.some(
          (x) =>
            x &&
            typeof x === 'object' &&
            (x.winner !== undefined ||
              x.isWinner !== undefined ||
              x.win !== undefined ||
              x.nat !== undefined ||
              x.runnerName !== undefined)
        )
      );
    };

    const inheritParentContext = (arr: Record<string, any>[], parent: Record<string, any>): Record<string, any>[] =>
      arr.map((it) => ({
        ...it,
        ...(parent.gmid !== undefined && it.gmid === undefined ? { gmid: parent.gmid } : {}),
        ...(parent.eventId !== undefined && it.eventId === undefined ? { eventId: parent.eventId } : {}),
        ...(parent.status !== undefined && it.status === undefined && it.gstatus === undefined
          ? { status: parent.status }
          : {}),
      }));

    const callbackItems: Record<string, any>[] = (() => {
      if (Array.isArray(rawInput)) {
        return flattenCallbackMarketItems(rawInput);
      }
      for (const arrKey of ['markets', 'results', 'result', 'events', 'settlements', 'fancy', 'sessions', 'items', 'data', 't1', 't2', 't3']) {
        if (Array.isArray(rootObj[arrKey])) {
          if (arrKey === 't1' && isRunnerArrayForSingleMarket(rootObj[arrKey] as any[], rootObj)) {
            return flattenCallbackMarketItems([rootObj]);
          }
          return inheritParentContext(flattenCallbackMarketItems(rootObj[arrKey] as any[]), rootObj);
        }
      }
      if (rootObj.data && typeof rootObj.data === 'object' && !Array.isArray(rootObj.data)) {
        for (const arrKey of ['markets', 'results', 'result', 'events', 'settlements', 'fancy', 'sessions', 'items', 't1', 't2', 't3']) {
          if (Array.isArray(rootObj.data[arrKey])) {
            if (arrKey === 't1' && isRunnerArrayForSingleMarket(rootObj.data[arrKey] as any[], { ...rootObj, ...rootObj.data })) {
              return flattenCallbackMarketItems([rootObj]);
            }
            return inheritParentContext(flattenCallbackMarketItems(rootObj.data[arrKey] as any[]), { ...rootObj, ...rootObj.data });
          }
        }
      }
      return flattenCallbackMarketItems([rootObj]);
    })();

    if (callbackItems.length === 0) {
      res.status(400).json({ success: false, status: false, message: 'Empty callback payload' });
      return;
    }

    const processSingleDiamondCallbackItem = async (
      body: Record<string, any>
    ): Promise<{ ok: boolean; statusCode: number; payload: Record<string, unknown> }> => {
      const nested: Record<string, any> = {};
      for (const nk of ['payload', 'match', 'event', 'market', 'data']) {
        if (body[nk] && typeof body[nk] === 'object' && !Array.isArray(body[nk])) {
          Object.assign(nested, body[nk]);
        }
      }
      const itemSummary = callbackItems.length > 1 ? redactCallbackForLog(body) : payloadSummary;
      let verifiedBy: DiamondCallbackLogItem['verifiedBy'] = baseVerifiedBy;

      // 2. Extract market / event identifiers and Fancy names across all provider field conventions
      const rawMarketIds = [
        body.marketId,
        body.market_id,
        body.marketid,
        body.mid,
        body.mId,
        body.stdtro_id,
        body.stdtroId,
        body.std_id,
        body.gmid,
        body.gid,
        body.eventId,
        body.event_id,
        body.eventid,
        body.matchId,
        body.match_id,
        body.fancyId,
        body.fancy_id,
        body.fancyid,
        body.fid,
        body.sid,
        body.selectionId,
        body.selection_id,
        body.selectionid,
        body.runnerId,
        body.runner_id,
        nested.marketId,
        nested.market_id,
        nested.mid,
        nested.stdtro_id,
        nested.gmid,
        nested.eventId,
        nested.fancyId,
        nested.fid,
        nested.sid,
        rootObj.gmid,
        rootObj.eventId,
        rootObj.data?.gmid,
      ]
        .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
        .filter((v) => Boolean(v) && v.length <= 64);

      const rawGmidList = [
        body.gmid,
        body.gid,
        body.eventId,
        body.event_id,
        body.eventid,
        nested.gmid,
        nested.eventId,
        rootObj.gmid,
        rootObj.eventId,
        rootObj.data?.gmid,
        rootObj.data?.eventId,
      ]
        .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
        .filter((v) => Boolean(v) && v.length <= 64);
      const explicitGmid = rawGmidList[0];

      const callbackMname = String(body.mname ?? nested.mname ?? '').toUpperCase().trim();
      const rawMarketNames = [
        body.marketName,
        body.market_name,
        body.natName,
        body.fancyName,
        body.fancy_name,
        body.nat,
        body.runnerName,
        body.RunnerName,
        body.sessionName,
        body.session_name,
        body.title,
        body.eventName,
        body.event_name,
        body.mname,
        nested.marketName,
        nested.market_name,
        nested.natName,
        nested.fancyName,
        nested.fancy_name,
        nested.nat,
        nested.runnerName,
        nested.title,
        nested.mname,
      ]
        .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
        .filter((v) => Boolean(v) && v.length <= 160);
      const fancyNameKeys = new Set<string>();
      const fancyLooseKeys = new Set<string>();
      for (const nm of rawMarketNames) {
        const up = nm.toUpperCase().trim();
        // Generic Diamond category labels (e.g. "FANCY", "FANCY1", "NORMAL", "SESSION", "METER")
        // identify category type, NEVER a specific Fancy session title — do not let them reject ID matches!
        if (GENERIC_DIAMOND_CATEGORY_LABELS.has(up) || PRIMARY_MO_BM_TITLES.has(up)) continue;
        fancyNameKeys.add(up);
        const sKeyNm = extractFancySessionInfo(nm).sessionKey;
        if (sKeyNm && !GENERIC_DIAMOND_CATEGORY_LABELS.has(sKeyNm) && !PRIMARY_MO_BM_TITLES.has(sKeyNm)) {
          fancyNameKeys.add(sKeyNm);
        }
        const lk = normalizeFancyKeyLoose(nm);
        if (lk.length >= 3 && !GENERIC_DIAMOND_CATEGORY_LABELS.has(lk) && !PRIMARY_MO_BM_TITLES.has(lk)) {
          fancyLooseKeys.add(lk);
        }
      }

      if (rawMarketIds.length === 0 && rawMarketNames.length === 0) {
        return {
          ok: false,
          statusCode: 400,
          payload: { success: false, status: false, message: 'Missing marketId' },
        };
      }

      const primaryMarketId = rawMarketIds[0] || rawMarketNames[0];
      const idSet = new Set(rawMarketIds);
      if (explicitGmid) idSet.add(explicitGmid);

      const statusRaw = String(
        body.status ??
          body.gstatus ??
          body.marketStatus ??
          body.matchStatus ??
          body.match_status ??
          body.state ??
          body.resultStatus ??
          nested.status ??
          nested.gstatus ??
          ''
      )
        .trim()
        .toUpperCase();
      const marketTypeHint = String(
        body.marketType ?? body.market_type ?? body.gtype ?? body.type ?? nested.marketType ?? ''
      )
        .trim()
        .toUpperCase();

      const UNSETTLED_CALLBACK_STATUSES = new Set([
        'OPEN',
        'ACTIVE',
        'LIVE',
        'INPLAY',
        'IN_PLAY',
        'SUSPENDED',
        'PENDING',
        'INACTIVE',
        'LOCKED',
        'UPCOMING',
        'SCHEDULED',
        'BALL RUNNING',
      ]);
      const isUnsettledCallbackStatus = Boolean(statusRaw && UNSETTLED_CALLBACK_STATUSES.has(statusRaw));
      const isExplicitlySettledCallbackStatus = Boolean(
        MARKET_END_STATUS_TERMS.has(statusRaw) ||
          statusRaw === 'WIN' ||
          statusRaw === 'WON' ||
          statusRaw === 'TRUE' ||
          body.isSettled === true ||
          body.settled === true ||
          body.isDeclared === true ||
          body.resultDeclared === true
      );

      const pickScalarVal = (opts: { allowZero: boolean; skipKeys?: Set<string> }, entries: Array<[string, any]>): string => {
        for (const [k, v] of entries) {
          if (opts.skipKeys?.has(k)) continue;
          if (v === undefined || v === null || typeof v === 'object') continue;
          const s = String(v).trim();
          if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') continue;
          if (!opts.allowZero && s === '0') continue;
          return s;
        }
        return '';
      };
      const outcomeEntries: Array<[string, any]> = [
        ['winnerName', body.winnerName],
        ['winner_name', body.winner_name],
        ['winName', body.winName],
        ['win_name', body.win_name],
        ['winnerTeam', body.winnerTeam],
        ['winningRunner', body.winningRunner],
        ['winningTeam', body.winningTeam],
        ['winningSelection', body.winningSelection],
        ['winning_selection', body.winning_selection],
        ['declaredWinner', body.declaredWinner],
        ['winner', body.winner],
        ['winnerSelectionId', body.winnerSelectionId],
        ['declared_result', body.declared_result],
        ['declaredValue', body.declaredValue],
        ['declared', body.declared],
        ['fancy_result', body.fancy_result],
        ['fancyResult', body.fancyResult],
        ['fancyScore', body.fancyScore],
        ['fancy_score', body.fancy_score],
        ['session_result', body.session_result],
        ['sessionResult', body.sessionResult],
        ['sessionScore', body.sessionScore],
        ['session_score', body.session_score],
        ['resultValue', body.resultValue],
        ['finalResult', body.finalResult],
        ['final_result', body.final_result],
        ['actualScore', body.actualScore],
        ['actual_score', body.actual_score],
        ['finalScore', body.finalScore],
        ['final_score', body.final_score],
        ['score', body.score],
        ['result', body.result],
        ['runs', body.runs],
        ['run', body.run],
        ['winnerId', body.winnerId],
        ['winner_id', body.winner_id],
        ['winId', body.winId],
        ['win_id', body.win_id],
        ['selectionId', body.selectionId],
        ['selection_id', body.selection_id],
        ['win', body.win],
        ['res', body.res],
        ['res1', body.res1],
        ['val', body.val],
        ['value', body.value],
        ['outcome', body.outcome],
        ['winnerName', nested.winnerName],
        ['winner_name', nested.winner_name],
        ['winName', nested.winName],
        ['winner', nested.winner],
        ['winnerSelectionId', nested.winnerSelectionId],
        ['declared_result', nested.declared_result],
        ['declaredValue', nested.declaredValue],
        ['fancy_result', nested.fancy_result],
        ['fancyResult', nested.fancyResult],
        ['fancyScore', nested.fancyScore],
        ['session_result', nested.session_result],
        ['sessionResult', nested.sessionResult],
        ['sessionScore', nested.sessionScore],
        ['resultValue', nested.resultValue],
        ['actualScore', nested.actualScore],
        ['score', nested.score],
        ['result', nested.result],
        ['runs', nested.runs],
        ['run', nested.run],
        ['winnerId', nested.winnerId],
        ['winner_id', nested.winner_id],
        ['winId', nested.winId],
        ['selectionId', nested.selectionId],
        ['win', nested.win],
        ['res', nested.res],
        ['res1', nested.res1],
        ['val', nested.val],
        ['value', nested.value],
        [
          'resultObj',
          body.result && typeof body.result === 'object'
            ? body.result.winnerName ?? body.result.winner ?? body.result.score ?? body.result.runs ?? body.result.winnerId
            : undefined,
        ],
      ];
      // First pass: non-zero values so placeholder `winnerId: 0` NEVER shadows `winnerName`, `result`, or `score`!
      let rawWinnerStr = pickScalarVal({ allowZero: false }, outcomeEntries);
      if (!rawWinnerStr) {
        rawWinnerStr = extractStructuredWinnerFromCallbackBody(body);
      }
      // Second pass: allow explicit "0" ONLY if status is NOT unsettled (e.g., SETTLE with 0 boundaries/runs)
      if (!rawWinnerStr && !isUnsettledCallbackStatus) {
        rawWinnerStr = pickScalarVal(
          {
            allowZero: true,
            skipKeys: isExplicitlySettledCallbackStatus ? undefined : new Set(['winnerId', 'winner_id']),
          },
          outcomeEntries
        );
      }
      const explicitBoolVoid =
        body.isVoid === true ||
        body.void === true ||
        body.abandoned === true ||
        body.isAbandoned === true ||
        nested.isVoid === true ||
        nested.void === true ||
        nested.abandoned === true;

      const isMatchEndSignal = MARKET_END_STATUS_TERMS.has(statusRaw);
      const isHardMatchOverSignal = HARD_MATCH_OVER_TERMS.has(statusRaw);

      // 3. Resolve matching Match & Pending Bets (MATCHED or OPEN)
      const gmidMatchedList = explicitGmid
        ? db.matches.filter((m) => {
            const mGmid = m.id.startsWith('dm-') ? m.id.split('-').slice(2).join('-') : '';
            return m.id === explicitGmid || (mGmid && mGmid === explicitGmid);
          })
        : [];
      const searchMatchPool = gmidMatchedList.length > 0 ? gmidMatchedList : db.matches;
      const matchedMatches: MatchMarket[] = [];
      const matchedMatchIds = new Set<string>();
      const matchedMoBmMatchIds = new Set<string>();
      for (const m of searchMatchPool) {
        const mGmid = m.id.startsWith('dm-') ? m.id.split('-').slice(2).join('-') : '';
        const hasMoMatch = Boolean(m.moMarketId && idSet.has(m.moMarketId));
        const hasBmMatch = Boolean(m.bmMarketId && idSet.has(m.bmMarketId));
        const hasMiniBmMatch = Boolean(m.miniBmMarketId && idSet.has(m.miniBmMarketId));
        const hasTossMatch = Boolean(m.tossMarketId && idSet.has(m.tossMarketId));
        const hasExtraMarketMatch = Boolean(
          m.extraMarkets && m.extraMarkets.some((em) => em.id && idSet.has(String(em.id).trim()))
        );
        const hasFancyLineMatch = Boolean(
          m.fancyLines && m.fancyLines.some((fl) => idSet.has(fl.id) || (fl.marketId && idSet.has(fl.marketId)))
        );
        if (hasMoMatch || hasBmMatch) matchedMoBmMatchIds.add(m.id);
        if (
          idSet.has(m.id) ||
          (mGmid && idSet.has(mGmid)) ||
          hasMoMatch ||
          hasBmMatch ||
          hasMiniBmMatch ||
          hasTossMatch ||
          hasExtraMarketMatch ||
          hasFancyLineMatch
        ) {
          matchedMatchIds.add(m.id);
          matchedMatches.push(m);
        }
      }

      if (matchedMatchIds.size === 0 && rawMarketNames.length > 0) {
        const stripESuf = (s: string) => s.toUpperCase().replace(/\s*\(E\)\s*$/i, '').replace(/\s+/g, ' ').trim();
        for (const m of db.matches) {
          const mTitleUp = m.title.toUpperCase().trim();
          const matchTeams = splitDiamondMatchTitleTeams(m.title);
          for (const nm of rawMarketNames) {
            const nmUp = nm.toUpperCase().trim();
            if (GENERIC_DIAMOND_CATEGORY_LABELS.has(nmUp) || PRIMARY_MO_BM_TITLES.has(nmUp)) continue;
            const nmBare = stripESuf(nmUp);
            if (
              mTitleUp.includes(nmUp) ||
              nmUp.includes(mTitleUp) ||
              (matchTeams &&
                matchTeams.some((t) => {
                  const tu = t.toUpperCase().trim();
                  const tb = stripESuf(tu);
                  return (
                    nmUp.includes(tu) ||
                    tu.includes(nmUp) ||
                    (tb.length >= 4 && (nmBare === tb || nmBare.includes(tb)))
                  );
                }))
            ) {
              matchedMatchIds.add(m.id);
              matchedMatches.push(m);
              break;
            }
          }
        }
      }

      // If still unmatched (e.g. finished match or unseen marketId without gmid), match unambiguously via open bets' matchTitle / runnerName
      if (matchedMatchIds.size === 0 && !explicitGmid) {
        const stripESuf = (s: string) => s.toUpperCase().replace(/\s*\(E\)\s*$/i, '').replace(/\s+/g, ' ').trim();
        const candidateByNameMatchIds = new Set<string>();
        const winnerCleanUpper = rawWinnerStr && !NON_WINNER_STATUS_TERMS.has(rawWinnerStr.toLowerCase()) ? rawWinnerStr.toUpperCase().trim() : '';
        const winnerBareUpper = winnerCleanUpper ? stripESuf(winnerCleanUpper) : '';
        for (const b of db.bets) {
          if (b.status !== 'MATCHED' && b.status !== 'OPEN') continue;
          if (b.marketType === 'CASINO') continue;
          const bTitleUp = String(b.matchTitle || '').toUpperCase().trim();
          const bRunnerUp = String(b.runnerName || '').toUpperCase().trim();
          const bRunnerBare = stripESuf(bRunnerUp);
          const matchedName = rawMarketNames.some((nm) => {
            const nmUp = nm.toUpperCase().trim();
            if (GENERIC_DIAMOND_CATEGORY_LABELS.has(nmUp) || PRIMARY_MO_BM_TITLES.has(nmUp)) return false;
            return (
              (bTitleUp && (bTitleUp.includes(nmUp) || nmUp.includes(bTitleUp))) ||
              (b.marketType === 'FANCY' && extractFancySessionInfo(b.runnerName).sessionKey === nmUp)
            );
          });
          const matchedWinnerTeam = Boolean(
            winnerCleanUpper &&
              winnerCleanUpper.length >= 3 &&
              !/^\d+$/.test(winnerCleanUpper) &&
              (bRunnerUp === winnerCleanUpper ||
                (winnerBareUpper.length >= 3 && bRunnerBare === winnerBareUpper) ||
                (bTitleUp && (bTitleUp.includes(winnerCleanUpper) || (winnerBareUpper.length >= 4 && stripESuf(bTitleUp).includes(winnerBareUpper)))))
          );
          if (matchedName || matchedWinnerTeam) {
            candidateByNameMatchIds.add(b.matchId);
          }
        }
        if (candidateByNameMatchIds.size === 1) {
          const singleMId = Array.from(candidateByNameMatchIds)[0];
          matchedMatchIds.add(singleMId);
          const foundM = db.matches.find((m) => m.id === singleMId);
          if (foundM) matchedMatches.push(foundM);
        }
      }

      let pendingBets = db.bets.filter((b) => {
        if (b.status !== 'MATCHED' && b.status !== 'OPEN') return false;
        if (b.marketType === 'CASINO') return false;
        const sameMatchByGmid = Boolean(
          explicitGmid && (b.matchId === explicitGmid || (b.matchId.startsWith('dm-') && b.matchId.endsWith(`-${explicitGmid}`)))
        );
        if (gmidMatchedList.length > 0 && !matchedMatchIds.has(b.matchId) && !sameMatchByGmid) {
          return false;
        }
        if (matchedMatchIds.size > 0 && !matchedMatchIds.has(b.matchId) && !sameMatchByGmid) {
          return false;
        }

        // 1. Direct ID match on marketId or selectionId (crucial for Fancy session callbacks where gmid/mid is the session ID)
        if (b.marketId && idSet.has(b.marketId)) return true;
        if (b.selectionId && idSet.has(b.selectionId)) return true;
        for (const cid of idSet) {
          if (b.marketId && (b.marketId === cid || b.marketId.endsWith(`-${cid}`) || (b.marketId.startsWith('dm-f-') && b.marketId.slice(5) === cid))) return true;
          if (b.selectionId && (b.selectionId === cid || b.selectionId.endsWith(`-${cid}`) || (b.selectionId.startsWith('dm-f-') && b.selectionId.slice(5) === cid))) return true;
        }

        // 2. Direct match on match ID
        if (matchedMatchIds.has(b.matchId)) return true;
        if (sameMatchByGmid) return true;
        for (const cid of idSet) {
          if (b.matchId === cid) return true;
          if (b.matchId.startsWith('dm-') && b.matchId.endsWith(`-${cid}`)) return true;
        }

        // 3. Name-based match for Fancy bets (scoped to matched matches if callback already identified match/gmid)
        if (b.marketType === 'FANCY' && (fancyNameKeys.size > 0 || fancyLooseKeys.size > 0)) {
          const sKey = extractFancySessionInfo(b.runnerName).sessionKey;
          const lKey = normalizeFancyKeyLoose(b.runnerName);
          const rawUpper = b.runnerName.toUpperCase().trim();
          if (fancyNameKeys.has(sKey) || fancyNameKeys.has(rawUpper) || (lKey.length >= 3 && fancyLooseKeys.has(lKey))) {
            return true;
          }
          for (const fn of fancyNameKeys) {
            if (fn.length >= 4 && (sKey.includes(fn) || fn.includes(sKey) || rawUpper.includes(fn) || fn.includes(rawUpper))) {
              return true;
            }
          }
          for (const fl of fancyLooseKeys) {
            if (fl.length >= 4 && (lKey.includes(fl) || fl.includes(lKey))) {
              return true;
            }
          }
        }
        return false;
      });

      if (pendingBets.length === 0 && matchedMatchIds.size > 0 && (isMatchEndSignal || isHardMatchOverSignal || statusRaw === 'SETTLE' || statusRaw === 'SETTLED' || statusRaw === 'CLOSED' || statusRaw === 'FINISHED' || rawMarketNames.length > 0)) {
        pendingBets = db.bets.filter((b) => (b.status === 'MATCHED' || b.status === 'OPEN') && b.marketType !== 'CASINO' && matchedMatchIds.has(b.matchId));
      }

      const isExplicitFancyHint =
        (marketTypeHint.includes('FANCY') ||
          marketTypeHint.includes('SESSION') ||
          marketTypeHint.includes('METER') ||
          marketTypeHint.includes('KHADO') ||
          marketTypeHint.includes('ODDEVEN') ||
          marketTypeHint.includes('ODD EVEN') ||
          marketTypeHint === 'NORMAL' ||
          marketTypeHint.includes('OVER BY OVER') ||
          marketTypeHint.includes('BALL BY BALL') ||
          marketTypeHint === 'PLAYER' ||
          marketTypeHint.includes('W/P') ||
          marketTypeHint === 'EXTRA' ||
          marketTypeHint === 'XTRA' ||
          (GENERIC_DIAMOND_CATEGORY_LABELS.has(callbackMname) && callbackMname !== 'MATCH' && callbackMname !== 'SPORTS')) &&
        marketTypeHint !== 'MO' &&
        marketTypeHint !== 'BM';

      // When provider signals match/market ended (CLOSED / FINISHED / ENDED / MATCH_OVER),
      // immediately lock/deactivate non-Fancy matches so OPEN orders and cashout holds release immediately.
      if (isHardMatchOverSignal && !isExplicitFancyHint) {
        for (const m of matchedMatches) {
          m.isLive = false;
          m.betLocked = true;
        }
      }

      // Idempotent 200 OK if already settled or no pending bets exist
      if (pendingBets.length === 0) {
        const cleaned = cleanupAlreadySettledAndStaleExposures();
        recordDiamondCallbackLog({
          method: req.method,
          marketId: primaryMarketId.slice(0, 64),
          ...(explicitGmid ? { gmid: explicitGmid.slice(0, 48) } : {}),
          ...(rawMarketNames[0] ? { marketName: rawMarketNames[0].slice(0, 100) } : {}),
          ...(marketTypeHint ? { marketType: marketTypeHint.slice(0, 24) } : {}),
          ...(statusRaw ? { statusRaw: statusRaw.slice(0, 32) } : {}),
          ...(rawWinnerStr ? { winnerOrScore: rawWinnerStr.slice(0, 64) } : {}),
          verifiedBy,
          matchedBets: 0,
          settledCount: cleaned.settledResidualBets + cleaned.voidedOpenOrders,
          outcome:
            cleaned.settledResidualBets + cleaned.voidedOpenOrders > 0
              ? `Reconciled ${cleaned.settledResidualBets + cleaned.voidedOpenOrders} residual bet(s)`
              : 'No open bets matched (already settled or unknown market)',
          payloadSummary: itemSummary,
        });
        return {
          ok: true,
          statusCode: 200,
          payload: {
            success: true,
            status: true,
            marketId: primaryMarketId,
            settledCount: cleaned.settledResidualBets + cleaned.voidedOpenOrders,
            message: 'No pending bets or already settled',
            reconciledAccounts: cleaned.reconciledAccounts,
          },
        };
      }

      // 4. Parse structured callback body and/or verify with upstream Diamond API whenever outcome
      // isn't explicitly supplied OR caller isn't directly authenticated.
      const targetMatchId = pendingBets[0].matchId;
      const matchObj = db.matches.find((m) => m.id === targetMatchId);
      const isVoidCallback =
        explicitBoolVoid ||
        VOID_RESULT_TERMS.has(statusRaw) ||
        VOID_RESULT_TERMS.has(rawWinnerStr.toUpperCase());

      let effectiveIsVoid = isVoidCallback;
      let effectiveWinnerRaw = rawWinnerStr;
      let upstreamVerifyPayload: any = null;
      let upstreamVerified = false;

      // Try structured MO/BM or Fancy parsing on the callback body itself if winner string wasn't resolved
      if (!effectiveIsVoid && (!effectiveWinnerRaw || NON_WINNER_STATUS_TERMS.has(effectiveWinnerRaw.toLowerCase()))) {
        const runnersSelf: Array<{ name: string; selectionId?: string }> = [
          ...(matchObj?.runners || []),
          ...(matchObj?.bmRunners || []),
        ];
        const hasOnlyFancyPending = pendingBets.every((b) => b.marketType === 'FANCY');
        if (!hasOnlyFancyPending && !isExplicitFancyHint) {
          const parsedBodyMo = parseDiamondOfficialResult(body, runnersSelf, pendingBets);
          if (parsedBodyMo.decided) {
            effectiveIsVoid = parsedBodyMo.isVoid;
            effectiveWinnerRaw = parsedBodyMo.winnerRunner || '';
          }
        } else {
          const firstFancy = pendingBets.find((b) => b.marketType === 'FANCY');
          if (firstFancy) {
            const sKey = extractFancySessionInfo(firstFancy.runnerName).sessionKey;
            const fIds = pendingBets
              .filter((b) => b.marketType === 'FANCY')
              .flatMap((b) => [String(b.selectionId || '').trim(), String(b.marketId || '').trim()])
              .filter(Boolean);
            const parsedBodyFancy = parseDiamondFancyResult(body, sKey, fIds, true);
            if (parsedBodyFancy.decided) {
              effectiveIsVoid = parsedBodyFancy.isVoid;
              effectiveWinnerRaw = parsedBodyFancy.isVoid
                ? 'VOID'
                : parsedBodyFancy.binaryOutcome
                  ? parsedBodyFancy.binaryOutcome === 'YES'
                    ? '__YES_WIN__'
                    : '__NO_WIN__'
                  : String(parsedBodyFancy.actualScore ?? '');
            }
          }
        }
      }

      const hasDirectFancyNameTarget =
        fancyNameKeys.size > 0 &&
        pendingBets.some((b) => {
          if (b.marketType !== 'FANCY') return false;
          const sk = extractFancySessionInfo(b.runnerName).sessionKey;
          const lk = normalizeFancyKeyLoose(b.runnerName);
          return fancyNameKeys.has(sk) || (lk.length >= 3 && fancyLooseKeys.has(lk));
        });
      const hasDirectFancyIdTarget = pendingBets.some((b) => {
        if (b.marketType !== 'FANCY') return false;
        const bMid = String(b.marketId || '').trim();
        const bSid = String(b.selectionId || '').trim();
        if (bMid && (idSet.has(bMid) || (bMid.startsWith('dm-f-') && idSet.has(bMid.slice(5))))) return true;
        if (bSid && (idSet.has(bSid) || (bSid.startsWith('dm-f-') && idSet.has(bSid.slice(5))))) return true;
        const sk = extractFancySessionInfo(b.runnerName).sessionKey;
        const lk = normalizeFancyKeyLoose(b.runnerName);
        return Boolean(
          matchObj?.fancyLines?.some(
            (fl) =>
              (idSet.has(fl.id) || (fl.marketId && idSet.has(fl.marketId)) || (fl.id.startsWith('dm-f-') && idSet.has(fl.id.slice(5)))) &&
              (fl.title.toUpperCase().trim() === sk || (lk.length >= 3 && normalizeFancyKeyLoose(fl.title) === lk))
          )
        );
      });
      const hasDirectFancyTarget = hasDirectFancyNameTarget || hasDirectFancyIdTarget;

      const isUnmappedNumericWinner =
        !effectiveIsVoid &&
        Boolean(effectiveWinnerRaw) &&
        /^\d+$/.test(effectiveWinnerRaw) &&
        !isExplicitFancyHint &&
        !hasDirectFancyTarget &&
        pendingBets.some((b) => b.marketType !== 'FANCY') &&
        ![...(matchObj?.runners || []), ...(matchObj?.bmRunners || [])].some(
          (r) => String(r.selectionId || '') === effectiveWinnerRaw
        ) &&
        !pendingBets.some((b) => String(b.selectionId || '') === effectiveWinnerRaw);

      const needsUpstreamLookup =
        (!effectiveIsVoid &&
          (!effectiveWinnerRaw || NON_WINNER_STATUS_TERMS.has(effectiveWinnerRaw.toLowerCase()))) ||
        isUnmappedNumericWinner;

      if (needsUpstreamLookup) {
        if (cfg.configured && targetMatchId.startsWith('dm-')) {
          const parts = targetMatchId.split('-');
          const sport = parts[1];
          const gmid = parts.slice(2).join('-');
          const sid = DIAMOND_SPORT_TO_ETID[sport];
          if (sid && isValidDiamondGmid(gmid, 48)) {
            clearDiamondResult404CacheForGmid(gmid);
            const resObj = await fetchDiamondResultPayload(sid, gmid, undefined, { bypassCache: true, timeoutMs: 4000 });
            const resUseful = Boolean(resObj.ok && hasUsefulDiamondResultData(resObj.data));
            const resMidObj =
              !resUseful &&
              primaryMarketId &&
              primaryMarketId !== gmid &&
              /^[a-zA-Z0-9._-]{1,48}$/.test(primaryMarketId)
                ? await fetchDiamondResultPayload(sid, gmid, primaryMarketId, { bypassCache: true, timeoutMs: 4000 })
                : null;
            const resMidUseful = Boolean(resMidObj?.ok && hasUsefulDiamondResultData(resMidObj.data));
            // Never verify settlement against live odds (/api/v/gamedataPrivate) — only official /api/v/get_result!
            const verifyPayload = resUseful
              ? resObj.data
              : resMidUseful
                ? resMidObj?.data
                : null;
            upstreamVerifyPayload = verifyPayload;

            if (verifyPayload) {
              const runnersForVerify: Array<{ name: string; selectionId?: string }> = [
                ...(matchObj?.runners || []),
                ...(matchObj?.bmRunners || []),
              ];
              const verifiedMoBm = parseDiamondOfficialResult(verifyPayload, runnersForVerify, pendingBets);
              const hasOnlyFancy = pendingBets.every((b) => b.marketType === 'FANCY');
              if (verifiedMoBm.decided && !hasOnlyFancy && !isExplicitFancyHint && !hasDirectFancyTarget) {
                effectiveIsVoid = verifiedMoBm.isVoid;
                effectiveWinnerRaw = verifiedMoBm.winnerRunner || '';
                upstreamVerified = true;
                verifiedBy = 'UPSTREAM_API';
              } else {
                const targetFancyBet =
                  pendingBets.find((b) => {
                    if (b.marketType !== 'FANCY') return false;
                    const sk = extractFancySessionInfo(b.runnerName).sessionKey;
                    const lk = normalizeFancyKeyLoose(b.runnerName);
                    return (
                      (b.marketId && idSet.has(b.marketId)) ||
                      (b.selectionId && idSet.has(b.selectionId)) ||
                      fancyNameKeys.has(sk) ||
                      (lk.length >= 3 && fancyLooseKeys.has(lk))
                    );
                  }) || pendingBets.find((b) => b.marketType === 'FANCY');
                if (targetFancyBet) {
                  const sKey = extractFancySessionInfo(targetFancyBet.runnerName).sessionKey;
                  const looseSKey = normalizeFancyKeyLoose(sKey);
                  const fancyIds = Array.from(
                    new Set(
                      [
                        ...pendingBets
                          .filter((b) => b.marketType === 'FANCY')
                          .flatMap((b) => [String(b.selectionId || '').trim(), String(b.marketId || '').trim()]),
                        ...(matchObj?.fancyLines || [])
                          .filter((fl) => {
                            const ft = String(fl.title || '').toUpperCase().trim();
                            return ft === sKey || (looseSKey.length >= 3 && normalizeFancyKeyLoose(ft) === looseSKey);
                          })
                          .flatMap((fl) => [String(fl.id || '').trim(), String(fl.marketId || '').trim()]),
                      ].filter(Boolean)
                    )
                  );
                  const verifiedFancy = parseDiamondFancyResult(
                    verifyPayload,
                    sKey,
                    fancyIds,
                    false
                  );
                  if (verifiedFancy.decided) {
                    effectiveIsVoid = verifiedFancy.isVoid;
                    effectiveWinnerRaw = verifiedFancy.isVoid
                      ? 'VOID'
                      : verifiedFancy.binaryOutcome
                        ? verifiedFancy.binaryOutcome === 'YES'
                          ? '__YES_WIN__'
                          : '__NO_WIN__'
                        : String(verifiedFancy.actualScore ?? '');
                    upstreamVerified = true;
                    verifiedBy = 'UPSTREAM_API';
                  }
                }
              }
            }
          }
        }
      }

      const hasResolvedCallbackOutcome = Boolean(
        effectiveIsVoid ||
          (effectiveWinnerRaw && !NON_WINNER_STATUS_TERMS.has(effectiveWinnerRaw.toLowerCase()))
      );

      // Reject unsettled status ONLY when neither callback nor upstream API carries a resolved winner/score
      if (isUnsettledCallbackStatus && !hasResolvedCallbackOutcome && !upstreamVerified) {
        recordDiamondCallbackLog({
          method: req.method,
          marketId: primaryMarketId.slice(0, 64),
          ...(explicitGmid ? { gmid: explicitGmid.slice(0, 48) } : {}),
          ...(rawMarketNames[0] ? { marketName: rawMarketNames[0].slice(0, 100) } : {}),
          ...(marketTypeHint ? { marketType: marketTypeHint.slice(0, 24) } : {}),
          ...(statusRaw ? { statusRaw: statusRaw.slice(0, 32) } : {}),
          verifiedBy: 'UNVERIFIED',
          matchedBets: pendingBets.length,
          settledCount: 0,
          outcome: `Ignored unsettled callback status (${statusRaw}); market still open`,
          payloadSummary: itemSummary,
        });
        return {
          ok: true,
          statusCode: 200,
          payload: {
            success: true,
            status: true,
            settledCount: 0,
            message: `Market status ${statusRaw} is unsettled; exposure kept intact`,
          },
        };
      }

      // On market/match-end callbacks, immediately release unmatched OPEN orders and ended-match cashouts
      let preCleanedCount = 0;
      if (isMatchEndSignal) {
        const preClean = cleanupAlreadySettledAndStaleExposures();
        preCleanedCount += preClean.settledResidualBets + preClean.voidedOpenOrders;
      }

      if (!upstreamVerified && !hasResolvedCallbackOutcome) {
        // Provider sent match/market end or notification callback slightly before upstream /api/v/get_result updated;
        // NEVER guess runners[0] blindly — schedule fast non-blocking retries (2.5s & 7s) to settle accurately.
        setTimeout(() => void autoCheckAndSettleDiamondMatches({ bypassNegativeCache: true }).catch(() => {}), 2500);
        setTimeout(() => void autoCheckAndSettleDiamondMatches({ bypassNegativeCache: true }).catch(() => {}), 7000);
        recordDiamondCallbackLog({
          method: req.method,
          marketId: primaryMarketId.slice(0, 64),
          ...(explicitGmid ? { gmid: explicitGmid.slice(0, 48) } : {}),
          ...(rawMarketNames[0] ? { marketName: rawMarketNames[0].slice(0, 100) } : {}),
          ...(marketTypeHint ? { marketType: marketTypeHint.slice(0, 24) } : {}),
          ...(statusRaw ? { statusRaw: statusRaw.slice(0, 32) } : {}),
          verifiedBy: directlyAuthenticated ? verifiedBy : 'UNVERIFIED',
          matchedBets: pendingBets.length,
          settledCount: preCleanedCount,
          outcome:
            preCleanedCount > 0
              ? `Cleared ${preCleanedCount} expired order(s); scheduled fast result verification`
              : 'Callback matched open bets; scheduled fast result verification (2.5s/7s)',
          payloadSummary: itemSummary,
        });
        return {
          ok: true,
          statusCode: 200,
          payload: {
            success: true,
            status: true,
            verified: false,
            settledCount: preCleanedCount,
            message: 'Callback logged; scheduled fast upstream result verification',
          },
        };
      }

      // 5. Group remaining pending bets by matchId and execute atomic settlement + exposure release
      let totalSettledCount = preCleanedCount;
      const betsByMatch = new Map<string, BetRecord[]>();
      for (const b of pendingBets) {
        if (b.status !== 'MATCHED' && b.status !== 'OPEN') continue;
        let arr = betsByMatch.get(b.matchId);
        if (!arr) {
          arr = [];
          betsByMatch.set(b.matchId, arr);
        }
        arr.push(b);
      }

      for (const [mId, mBets] of betsByMatch.entries()) {
        const mObj = db.matches.find((m) => m.id === mId);
        const moBmBets = mBets.filter(
          (b) => b.marketType !== 'FANCY' && (!isExplicitFancyHint || effectiveIsVoid)
        );
        const fancyBets = mBets.filter((b) => b.marketType === 'FANCY');

        // Identify targeted Fancy subset if callback carries Fancy marketId/selectionId/name
        // Never let a small reused selectionId match a Fancy bet whose session name conflicts with callback marketName
        const directIdFancy = fancyBets.filter((b) => {
          const sk = extractFancySessionInfo(b.runnerName).sessionKey;
          const lk = normalizeFancyKeyLoose(b.runnerName);
          const rawUpper = b.runnerName.toUpperCase().trim();
          const nameConflicts =
            fancyNameKeys.size > 0 &&
            !fancyNameKeys.has(sk) &&
            !fancyNameKeys.has(rawUpper) &&
            !(lk.length >= 3 && fancyLooseKeys.has(lk)) &&
            !Array.from(fancyNameKeys).some((fn) => fn.length >= 4 && (sk.includes(fn) || fn.includes(sk) || rawUpper.includes(fn) || fn.includes(rawUpper))) &&
            !Array.from(fancyLooseKeys).some((fl) => fl.length >= 4 && (lk.includes(fl) || fl.includes(lk)));
          if (nameConflicts) return false;
          const bMid = String(b.marketId || '').trim();
          const bSid = String(b.selectionId || '').trim();
          const flMatched = Boolean(
            mObj?.fancyLines?.some(
              (fl) =>
                (idSet.has(fl.id) ||
                  (fl.marketId && idSet.has(fl.marketId)) ||
                  (fl.id.startsWith('dm-f-') && idSet.has(fl.id.slice(5)))) &&
                (fl.title.toUpperCase().trim() === sk || (lk.length >= 3 && normalizeFancyKeyLoose(fl.title) === lk))
            )
          );
          return (
            Boolean(bMid && (idSet.has(bMid) || (bMid.startsWith('dm-f-') && idSet.has(bMid.slice(5))))) ||
            Boolean(bSid && (idSet.has(bSid) || (bSid.startsWith('dm-f-') && idSet.has(bSid.slice(5))))) ||
            flMatched
          );
        });
        const nameMatchedFancy =
          directIdFancy.length > 0 || fancyNameKeys.size === 0
            ? []
            : fancyBets.filter((b) => {
                const sk = extractFancySessionInfo(b.runnerName).sessionKey;
                const lk = normalizeFancyKeyLoose(b.runnerName);
                const rawUpper = b.runnerName.toUpperCase().trim();
                if (
                  fancyNameKeys.has(sk) ||
                  fancyNameKeys.has(rawUpper) ||
                  (lk.length >= 3 && fancyLooseKeys.has(lk))
                ) {
                  return true;
                }
                for (const fn of fancyNameKeys) {
                  if (fn.length >= 4 && (sk.includes(fn) || fn.includes(sk) || rawUpper.includes(fn) || fn.includes(rawUpper))) {
                    return true;
                  }
                }
                for (const fl of fancyLooseKeys) {
                  if (fl.length >= 4 && (lk.includes(fl) || fl.includes(lk))) {
                    return true;
                  }
                }
                return false;
              });
        const targetedFancyBets =
          directIdFancy.length > 0
            ? directIdFancy
            : nameMatchedFancy.length > 0
              ? nameMatchedFancy
              : fancyBets;

        const distinctFancySessions = new Set(
          fancyBets.map((fb) => extractFancySessionInfo(fb.runnerName).sessionKey)
        );
        const directMoBmMatched = moBmBets.some(
          (mb) =>
            (mb.marketId && idSet.has(mb.marketId)) ||
            (mb.selectionId && idSet.has(mb.selectionId))
        );
        const isExplicitFancyTarget = Boolean(
          fancyBets.length > 0 &&
            (isExplicitFancyHint ||
              directIdFancy.length > 0 ||
              nameMatchedFancy.length > 0) &&
            (isExplicitFancyHint || directIdFancy.length > 0 || !matchedMoBmMatchIds.has(mId)) &&
            !directMoBmMatched &&
            marketTypeHint !== 'MO' &&
            marketTypeHint !== 'BM'
        );

        const isPrimaryMoBmName = (nm: string) => PRIMARY_MO_BM_TITLES.has(nm.toUpperCase().trim());
        const isExplicitSubMarketMname = Boolean(
          callbackMname &&
            !isPrimaryMoBmName(callbackMname) &&
            (callbackMname.includes('TOSS') ||
              callbackMname.includes('BALL OF MATCH') ||
              callbackMname.includes('EVENODD') ||
              callbackMname.includes('EVEN ODD') ||
              callbackMname.includes('EVEN/ODD') ||
              callbackMname.includes('MINI') ||
              callbackMname.includes('OVER_UNDER') ||
              callbackMname.includes('OVER/UNDER') ||
              callbackMname.includes('UNDER/OVER') ||
              callbackMname.includes('NEXT GOAL') ||
              callbackMname.includes('SET WINNER') ||
              callbackMname.includes('GAME WINNER') ||
              callbackMname.includes('POINT WINNER') ||
              callbackMname.includes('TO DEUCE') ||
              callbackMname.includes('BTTS') ||
              callbackMname.includes('BOTH TEAMS') ||
              callbackMname.includes('HANDICAP') ||
              callbackMname.includes('PERIOD WINNER') ||
              callbackMname.includes('HALF WINNER') ||
              callbackMname.includes('SUPER OVER') ||
              callbackMname.includes('DOUBLE CHANCE') ||
              callbackMname.includes('CORRECT SCORE') ||
              callbackMname.includes('DRAW NO BET') ||
              callbackMname.includes('TIED MATCH'))
        );
        const isSubBetOnMatch = (b: BetRecord): boolean => {
          const bMid = String(b.marketId || '').trim();
          const bTitle = String(b.marketTitle || '').trim();
          if (mObj) {
            if (bMid && (bMid === String(mObj.moMarketId || '').trim() || bMid === String(mObj.bmMarketId || '').trim())) {
              return false;
            }
            if (
              bMid &&
              ((mObj.miniBmMarketId && bMid === String(mObj.miniBmMarketId).trim()) ||
                (mObj.tossMarketId && bMid === String(mObj.tossMarketId).trim()) ||
                (mObj.extraMarkets || []).some((em) => String(em.id || '').trim() === bMid))
            ) {
              return true;
            }
          }
          if (bMid.startsWith('ex-')) return true;
          if (bTitle && !isPrimaryMoBmName(bTitle)) return true;
          return false;
        };
        const subIdMatchBets = moBmBets.filter((b) => {
          if (!isSubBetOnMatch(b)) return false;
          const bMid = String(b.marketId || '').trim();
          const bTitle = String(b.marketTitle || '').toUpperCase().trim();
          if (bMid && idSet.has(bMid)) return true;
          if (callbackMname && bTitle && bTitle === callbackMname) return true;
          if (callbackMname.includes('TOSS') && (bMid === mObj?.tossMarketId || bTitle.includes('TOSS'))) return true;
          if (callbackMname.includes('MINI') && (bMid === mObj?.miniBmMarketId || bTitle.includes('MINI'))) return true;
          return false;
        });
        const targetsOnlySubMarket = Boolean(
          !isExplicitFancyTarget &&
            (isExplicitSubMarketMname ||
              (subIdMatchBets.length > 0 && !matchedMoBmMatchIds.has(mId) && (!callbackMname || !isPrimaryMoBmName(callbackMname))))
        );

        // 5a-sub. Sub-market-only callback (TOSS WINNER, Mini BM, Football Next Goal/O-U, Tennis Set/Game Winner)
        // Never hijack primary Match Odds / Bookmaker bets when a sub-market settles!
        if (targetsOnlySubMarket) {
          if (subIdMatchBets.length > 0) {
            const subKeyId = String(subIdMatchBets[0].marketId || callbackMname || primaryMarketId).trim();
            const subSettleKey = `${mId}::MID::${subKeyId}`;
            if (!settlementInFlight.has(subSettleKey)) {
              const allRunners: Array<{ name: string; selectionId?: string }> = [
                ...(mObj?.tossRunners || []),
                ...(mObj?.miniBmRunners || []),
                ...((mObj?.extraMarkets || []).flatMap((em) => em.runners || [])),
                ...(mObj?.runners || []),
                ...(mObj?.bmRunners || []),
              ];
              const resolvedWinner = effectiveIsVoid
                ? '__VOID__'
                : resolveDiamondWinnerFromCandidates([effectiveWinnerRaw], allRunners, subIdMatchBets, true) || effectiveWinnerRaw;
              if (effectiveIsVoid || resolvedWinner) {
                settlementInFlight.add(subSettleKey);
                try {
                  const r = settleMatchMoBmBetsInternal(
                    mId,
                    subIdMatchBets,
                    resolvedWinner || '__VOID__',
                    effectiveIsVoid,
                    'DIAMOND_CALLBACK',
                    `Diamond Sub-Market Callback (${callbackMname || subKeyId})`,
                    true,
                    false,
                    subSettleKey
                  );
                  totalSettledCount += r.settledBets;
                } finally {
                  settlementInFlight.delete(subSettleKey);
                }
              }
            }
          }
        } else if ((moBmBets.length > 0 || (effectiveIsVoid && !isExplicitFancyTarget && mBets.length > 0)) && !isExplicitFancyTarget) {
          // 5a. Void whole match or settle primary MO/BM (do NOT void MO/BM on a Fancy-only VOID callback)
          const targetMoBm = effectiveIsVoid
            ? mBets
            : moBmBets.filter((b) => !isSubBetOnMatch(b));
          const moSettleKey = `${mId}::MO_BM`;
          if (targetMoBm.length > 0 && !settlementInFlight.has(moSettleKey)) {
            let allRunners: Array<{ name: string; selectionId?: string }> = [
              ...(mObj?.runners || []),
              ...(mObj?.bmRunners || []),
            ];
            if (
              !effectiveIsVoid &&
              effectiveWinnerRaw &&
              /^\d+$/.test(effectiveWinnerRaw) &&
              !allRunners.some((r) => r.selectionId === effectiveWinnerRaw) &&
              !targetMoBm.some((b) => b.selectionId === effectiveWinnerRaw) &&
              cfg.configured &&
              mId.startsWith('dm-')
            ) {
              const p = mId.split('-');
              const etId = DIAMOND_SPORT_TO_ETID[p[1]];
              const gm = p.slice(2).join('-');
              if (etId && gm) {
                const gd = await diamondFetchJson('/api/v/gamedataPrivate', { etId, gmid: gm });
                if (gd.ok && gd.data) {
                  const parsedGd = parseDiamondGameDataMarkets(gd.data, { etId });
                  allRunners = [...allRunners, ...(parsedGd.runners || []), ...(parsedGd.bmRunners || [])];
                }
              }
            }

            const resolvedWinner = effectiveIsVoid
              ? '__VOID__'
              : resolveDiamondWinnerFromCandidates([effectiveWinnerRaw], allRunners, targetMoBm, true) || effectiveWinnerRaw;

            if (effectiveIsVoid || resolvedWinner) {
              settlementInFlight.add(moSettleKey);
              try {
                const r = settleMatchMoBmBetsInternal(
                  mId,
                  targetMoBm,
                  resolvedWinner || '__VOID__',
                  effectiveIsVoid,
                  'DIAMOND_CALLBACK',
                  'Diamond Callback',
                  true
                );
                totalSettledCount += r.settledBets;
              } finally {
                settlementInFlight.delete(moSettleKey);
              }
            }
          }
        }

        // 5b. Settle targeted Fancy bets (numeric score, binary YES/NO, OR targeted Fancy VOID)
        const remainingFancyForMatch = db.bets.filter(
          (b) =>
            b.matchId === mId &&
            (b.status === 'MATCHED' || b.status === 'OPEN') &&
            b.marketType === 'FANCY'
        );
        if (remainingFancyForMatch.length > 0 && marketTypeHint !== 'MO' && marketTypeHint !== 'BM') {
          const activeTargetFancy = targetedFancyBets.filter(
            (b) => b.status === 'MATCHED' || b.status === 'OPEN'
          );
          let numericScore = NaN;
          let binaryFancyOutcome: 'YES' | 'NO' | null = null;
          if (!effectiveIsVoid && effectiveWinnerRaw !== '') {
            const cleanScoreStr = effectiveWinnerRaw.replace(/runs?|score|result|[:\s]/gi, '').trim();
            if (/^-?\d+(\.\d+)?$/.test(cleanScoreStr)) {
              numericScore = Number(cleanScoreStr);
            } else {
              binaryFancyOutcome = parseBinaryFancyOutcomeToken(effectiveWinnerRaw);
            }
          }
          const hasValidFancyOutcome =
            effectiveIsVoid ||
            (Number.isFinite(numericScore) && numericScore >= 0 && numericScore <= 100000) ||
            Boolean(binaryFancyOutcome);
          const hasConflictingCallbackName =
            fancyNameKeys.size > 0 && directIdFancy.length === 0 && nameMatchedFancy.length === 0;
          const hasSpecificUnknownMarketId =
            directIdFancy.length === 0 &&
            nameMatchedFancy.length === 0 &&
            rawMarketIds.some((id) => id !== explicitGmid && !id.startsWith('dm-'));
          const canSettleTargetedFancy =
            activeTargetFancy.length > 0 &&
            !hasConflictingCallbackName &&
            hasValidFancyOutcome &&
            (effectiveIsVoid
              ? isExplicitFancyTarget || (!hasSpecificUnknownMarketId && distinctFancySessions.size === 1)
              : directIdFancy.length > 0 ||
                nameMatchedFancy.length > 0 ||
                (!hasSpecificUnknownMarketId && distinctFancySessions.size === 1));

          if (canSettleTargetedFancy) {
            const resolvedFancyScore: number | string | undefined = effectiveIsVoid
              ? undefined
              : binaryFancyOutcome
                ? binaryFancyOutcome === 'YES'
                  ? '__YES_WIN__'
                  : '__NO_WIN__'
                : numericScore;
            const bySession = new Map<string, BetRecord[]>();
            for (const fb of activeTargetFancy) {
              const sk = extractFancySessionInfo(fb.runnerName).sessionKey;
              let list = bySession.get(sk);
              if (!list) {
                list = [];
                bySession.set(sk, list);
              }
              list.push(fb);
            }
            for (const [sKey, sBets] of bySession.entries()) {
              const fKey = `${mId}::FANCY::${sKey}`;
              if (settlementInFlight.has(fKey)) continue;
              settlementInFlight.add(fKey);
              try {
                totalSettledCount += settleMatchFancySessionInternal(
                  mId,
                  sKey,
                  sBets,
                  effectiveIsVoid,
                  resolvedFancyScore,
                  'DIAMOND_CALLBACK',
                  effectiveIsVoid ? 'Diamond Fancy Callback VOID' : 'Diamond Fancy Callback'
                );
              } finally {
                settlementInFlight.delete(fKey);
              }
            }
          }

          // If upstream payload was loaded (or match/market signaled settled/ended), check any still-open Fancy sessions
          // on this match against upstream result data so decided Fancy sessions clear immediately.
          const leftoverFancy = db.bets.filter(
            (b) =>
              b.matchId === mId &&
              (b.status === 'MATCHED' || b.status === 'OPEN') &&
              b.marketType === 'FANCY'
          );
          if (leftoverFancy.length > 0 && (upstreamVerifyPayload || isMatchEndSignal || isExplicitlySettledCallbackStatus)) {
            let matchLevelResultPayload = upstreamVerifyPayload;
            if (!matchLevelResultPayload && cfg.configured && mId.startsWith('dm-')) {
              const p = mId.split('-');
              const sid = DIAMOND_SPORT_TO_ETID[p[1]];
              const gm = p.slice(2).join('-');
              if (sid && isValidDiamondGmid(gm, 48)) {
                const fetched = await fetchDiamondResultPayload(sid, gm);
                if (fetched.ok && hasUsefulDiamondResultData(fetched.data)) {
                  matchLevelResultPayload = fetched.data;
                }
              }
            }
            const leftoverBySession = new Map<string, BetRecord[]>();
            for (const fb of leftoverFancy) {
              const sk = extractFancySessionInfo(fb.runnerName).sessionKey;
              let list = leftoverBySession.get(sk);
              if (!list) {
                list = [];
                leftoverBySession.set(sk, list);
              }
              list.push(fb);
            }
            for (const [sKey, sBets] of leftoverBySession.entries()) {
              const fKey = `${mId}::FANCY::${sKey}`;
              if (settlementInFlight.has(fKey) || db.settledMarkets?.[fKey]) continue;
              const looseKey = normalizeFancyKeyLoose(sKey);
              const fIds = Array.from(
                new Set(
                  [
                    ...sBets.flatMap((x) => [String(x.selectionId || '').trim(), String(x.marketId || '').trim()]),
                    ...(mObj?.fancyLines || [])
                      .filter((fl) => {
                        const ft = String(fl.title || '').toUpperCase().trim();
                        return ft === sKey || (looseKey.length >= 3 && normalizeFancyKeyLoose(ft) === looseKey);
                      })
                      .flatMap((fl) => [String(fl.id || '').trim(), String(fl.marketId || '').trim()]),
                  ].filter(Boolean)
                )
              );
              let fRes = matchLevelResultPayload
                ? parseDiamondFancyResult(matchLevelResultPayload, sKey, fIds, false)
                : { decided: false, isVoid: false, actualScore: undefined, binaryOutcome: undefined };
              if (!fRes.decided && cfg.configured && mId.startsWith('dm-') && fIds.length > 0) {
                const p = mId.split('-');
                const sid = DIAMOND_SPORT_TO_ETID[p[1]];
                const gm = p.slice(2).join('-');
                if (sid && isValidDiamondGmid(gm, 48)) {
                  for (const rawMid of fIds.slice(0, 4)) {
                    const fMid = rawMid.startsWith('dm-f-') ? rawMid.slice(5) : rawMid;
                    if (!fMid || fMid === gm || fMid.startsWith('dm-f-')) continue;
                    const midRes = await fetchDiamondResultPayload(sid, gm, fMid);
                    if (midRes.ok && hasUsefulDiamondResultData(midRes.data)) {
                      fRes = parseDiamondFancyResult(midRes.data, sKey, fIds, false);
                      if (fRes.decided) break;
                    }
                  }
                }
              }
              if (!fRes.decided) continue;
              const resolvedLeftoverScore: number | string | undefined = fRes.isVoid
                ? undefined
                : fRes.binaryOutcome
                  ? fRes.binaryOutcome === 'YES'
                    ? '__YES_WIN__'
                    : '__NO_WIN__'
                  : fRes.actualScore;
              settlementInFlight.add(fKey);
              try {
                totalSettledCount += settleMatchFancySessionInternal(
                  mId,
                  sKey,
                  sBets,
                  fRes.isVoid,
                  resolvedLeftoverScore,
                  'DIAMOND_CALLBACK',
                  fRes.isVoid ? 'Diamond Fancy Callback VOID' : 'Diamond Fancy Upstream Settled'
                );
              } finally {
                settlementInFlight.delete(fKey);
              }
            }
          }
        }
      }

      // If match ended via callback and Fancy bets still remain pending, kick off a non-blocking auto-settlement sweep
      if (isMatchEndSignal) {
        void autoCheckAndSettleDiamondMatches({ bypassNegativeCache: true }).catch(() => {});
      }

      recordDiamondCallbackLog({
        method: req.method,
        marketId: primaryMarketId.slice(0, 64),
        ...(explicitGmid ? { gmid: explicitGmid.slice(0, 48) } : {}),
        ...(rawMarketNames[0] ? { marketName: rawMarketNames[0].slice(0, 100) } : {}),
        ...(marketTypeHint ? { marketType: marketTypeHint.slice(0, 24) } : {}),
        ...(statusRaw ? { statusRaw: statusRaw.slice(0, 32) } : {}),
        ...(effectiveWinnerRaw || (effectiveIsVoid ? 'VOID' : '')
          ? { winnerOrScore: (effectiveIsVoid ? 'VOID' : effectiveWinnerRaw).slice(0, 64) }
          : {}),
        verifiedBy,
        matchedBets: pendingBets.length,
        settledCount: totalSettledCount,
        outcome:
          totalSettledCount > 0
            ? `Settled ${totalSettledCount} bet(s) & released exposure`
            : 'Callback matched open bets; waiting for specific session/runner score',
        payloadSummary: itemSummary,
      });

      return {
        ok: true,
        statusCode: 200,
        payload: {
          success: true,
          status: true,
          marketId: primaryMarketId,
          settledCount: totalSettledCount,
          verifiedBy,
          message: totalSettledCount > 0 ? 'Bets settled and exposures released' : 'Callback processed',
        },
      };
    };

    const itemResults: Array<{ ok: boolean; statusCode: number; payload: Record<string, unknown> }> = [];
    for (const item of callbackItems) {
      itemResults.push(await processSingleDiamondCallbackItem(item));
    }

    cleanupAlreadySettledAndStaleExposures();
    reconcileAllExposures();
    reconcileAllUplinePL();
    saveDatabase();

    if (itemResults.length === 1) {
      res.status(itemResults[0].statusCode).json(itemResults[0].payload);
      return;
    }

    const totalSettledBatch = itemResults.reduce(
      (s, r) => s + (Number((r.payload as any).settledCount) || 0),
      0
    );
    res.status(200).json({
      success: true,
      status: true,
      batchCount: itemResults.length,
      settledCount: totalSettledBatch,
      verifiedBy: baseVerifiedBy,
      results: itemResults.map((r) => r.payload),
      message:
        totalSettledBatch > 0
          ? `Processed ${itemResults.length} callbacks, settled ${totalSettledBatch} bet(s) & released exposure`
          : `Processed ${itemResults.length} callbacks`,
    });
  };

  const handleDiamondCallbackGet = (req: Request, res: Response) => {
    const q = (req.query && typeof req.query === 'object' ? req.query : {}) as Record<string, any>;
    const hasCallbackParams = Boolean(
      q.marketId ||
        q.market_id ||
        q.marketid ||
        q.mid ||
        q.gmid ||
        q.gid ||
        q.eventId ||
        q.eventid ||
        q.matchId ||
        q.fancyId ||
        q.fid ||
        q.sid ||
        q.marketName ||
        q.fancyName ||
        q.nat
    );
    if (!hasCallbackParams) {
      res.status(200).json({ success: true, status: true, active: true, endpoint: req.path });
      return;
    }
    void handleDiamondCallback(req, res);
  };

  for (const cbPath of [
    '/api/v1/diamond-callback',
    '/api/v1/diamond/callback',
    '/api/diamond-callback',
    '/api/diamond/callback',
  ]) {
    app.get(cbPath, handleDiamondCallbackGet);
    app.post(cbPath, handleDiamondCallback);
  }

  app.post('/api/admin/diamond/check-results', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'SDM access required.' });
      return;
    }
    const summary = await autoCheckAndSettleDiamondMatches({ bypassNegativeCache: true });
    res.json({ ok: true, ...summary });
  });

  app.post('/api/admin/diamond/clear-pending-exposures', requireAuth, requireAdminRole, async (req: AuthedRequest, res) => {
    if (req.auth?.role !== 'SDM') {
      res.status(403).json({ error: 'Only Admin (SDM) can clear pending client exposures.' });
      return;
    }
    const forceVoidStale = Boolean(req.body?.forceVoidStale);
    const targetUserId = typeof req.body?.userId === 'string' && req.body.userId.trim() ? req.body.userId.trim() : undefined;
    const matchId = typeof req.body?.matchId === 'string' && req.body.matchId.trim() ? req.body.matchId.trim() : undefined;
    const rawMkt = typeof req.body?.marketType === 'string' ? req.body.marketType.trim().toUpperCase() : '';
    const marketType = rawMkt === 'MO' || rawMkt === 'BM' || rawMkt === 'FANCY' ? rawMkt : undefined;
    const sessionKey = typeof req.body?.sessionKey === 'string' && req.body.sessionKey.trim() ? req.body.sessionKey.trim() : undefined;
    const result = await clearPendingClientExposures({
      forceVoidStale,
      targetUserId,
      matchId,
      marketType,
      sessionKey,
      actor: req.auth.username,
    });
    res.json(result);
  });

  // Global API error guard & Vite / Static SPA fallback (registered AFTER all /api routes)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API ERROR]', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Server temporarily busy. Please try again.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const distClientPath = path.resolve(process.cwd(), 'dist-client');
    const distMasterPath = path.resolve(process.cwd(), 'dist-master');
    const hasSplitBuilds = fs.existsSync(distClientPath) && fs.existsSync(distMasterPath);

    if (hasSplitBuilds) {
      const clientStatic = express.static(distClientPath);
      const masterStatic = express.static(distMasterPath);
      const defaultStatic = express.static(distPath);

      const resolveSiteTarget = (req: express.Request): 'client' | 'master' | 'default' => {
        const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
          .split(',')[0]
          .trim()
          .toLowerCase();
        const isSubdomainClient = host.startsWith('client.') || host.startsWith('play.');
        const isSubdomainMaster =
          host.startsWith('sdm.') ||
          host.startsWith('master.') ||
          host.startsWith('dashboard.') ||
          host.startsWith('dasbord.') ||
          host.startsWith('admin.');

        if (process.env.SITE_MODE === 'client') return 'client';
        if (process.env.SITE_MODE === 'master') return 'master';
        if (isSubdomainClient) return 'client';
        if (isSubdomainMaster) return 'master';
        if (
          req.path === '/c' ||
          req.path.startsWith('/c/') ||
          req.path === '/play' ||
          req.path.startsWith('/play/') ||
          req.path === '/join' ||
          req.path.startsWith('/client') ||
          req.path.startsWith('/signup')
        ) {
          return 'client';
        }
        if (
          req.path === '/m' ||
          req.path.startsWith('/m/') ||
          req.path.startsWith('/sdm') ||
          req.path.startsWith('/master') ||
          req.path.startsWith('/dashboard') ||
          req.path.startsWith('/dasbord') ||
          req.path.startsWith('/admin')
        ) {
          return 'master';
        }
        return 'default';
      };

      app.use('/m', masterStatic);
      app.use('/sdm', masterStatic);
      app.use('/master', masterStatic);
      app.use('/dashboard', masterStatic);
      app.use('/dasbord', masterStatic);
      app.use('/admin', masterStatic);
      app.use('/c', clientStatic);
      app.use('/play', clientStatic);
      app.use('/join', clientStatic);
      app.use('/client', clientStatic);
      app.use((req, res, next) => {
        const target = resolveSiteTarget(req);
        const primary =
          target === 'client' ? clientStatic : target === 'master' ? masterStatic : defaultStatic;
        const fallbacks =
          target === 'client'
            ? [masterStatic, defaultStatic]
            : target === 'master'
              ? [clientStatic, defaultStatic]
              : [clientStatic, masterStatic];

        primary(req, res, (err) => {
          if (err) return next(err);
          fallbacks[0](req, res, (err2) => {
            if (err2) return next(err2);
            fallbacks[1](req, res, next);
          });
        });
      });
      app.get('*', (req, res) => {
        if (req.path.startsWith('/assets/')) {
          res.status(404).end();
          return;
        }
        const target = resolveSiteTarget(req);
        if (target === 'client') {
          res.sendFile(path.join(distClientPath, 'index.html'));
        } else if (target === 'master') {
          res.sendFile(path.join(distMasterPath, 'index.html'));
        } else {
          res.sendFile(path.join(distPath, 'index.html'));
        }
      });
    } else {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/assets/')) {
          res.status(404).end();
          return;
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  // Catch-all Express error guard (catches malformed URL encoding, Vite/static errors, or payload limits)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { type?: string; status?: number; statusCode?: number; name?: string };
    if (res.headersSent) return;
    if (e?.type === 'entity.too.large' || e?.status === 413 || e?.statusCode === 413) {
      res.status(413).send('Request payload is too large.');
      return;
    }
    if (err instanceof URIError || err instanceof SyntaxError || e?.status === 400 || e?.statusCode === 400) {
      res.status(400).send('Malformed request.');
      return;
    }
    console.error('[SERVER ERROR]', err);
    res.status(500).send('Server temporarily busy. Please try again.');
  });

  checkAndRunMondayAutoSettlement();
  setInterval(checkAndRunMondayAutoSettlement, 15000);
  setInterval(() => {
    void autoCheckAndSettleDiamondMatches();
  }, 5000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`WINZILLA BOOK server running on http://0.0.0.0:${PORT} (Data: ${DB_PATH})`);
    // Immediately reconcile any already-settled markets & pending finished Diamond matches at startup
    setTimeout(() => {
      try {
        cleanupAlreadySettledAndStaleExposures();
      } catch (err) {
        console.error('Startup exposure reconcile error:', err);
      }
      void autoCheckAndSettleDiamondMatches().catch(() => {});
    }, 3500);

    // Pre-warm Nexx catalog in the background so Home & Casino pages load instantly
    const nexxCfg = getNexxConfig();
    if (nexxCfg.catalogConfigured) {
      setTimeout(() => {
        fetchAllNexxGames(false)
          .then((r) => {
            if (r.games.length > 0) {
              console.log(`[NEXX] Pre-warmed ${r.providers.length} providers / ${r.games.length} games.`);
            }
          })
          .catch(() => {});
      }, 1500);
    }
    // Pre-warm & auto-sync Diamond / VazirExch live sports & casino list when configured
    const diamondCfg = getDiamondConfig();
    if (diamondCfg.configured) {
      const runDiamondBgSync = () => {
        syncDiamondSportsMatches()
          .then((r) => {
            if (r.count > 0) {
              console.log(`[DIAMOND] Synced ${r.count} live/upcoming sports matches.`);
            }
          })
          .catch(() => {});
      };
      setTimeout(() => {
        runDiamondBgSync();
        fetchDiamondCasinoMasterList(false).catch(() => {});
      }, 2000);
      setInterval(runDiamondBgSync, 30000);
    }
  });

  const gracefulFlush = () => {
    try {
      flushPendingCasinoUplinePL(true);
      saveDatabaseSync();
    } catch {
      // Ignore shutdown flush check error
    }
    process.exit(0);
  };
  process.once('SIGINT', gracefulFlush);
  process.once('SIGTERM', gracefulFlush);
  process.on('unhandledRejection', (reason) => {
    console.error('[SAFETY] Unhandled promise rejection prevented crash:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[SAFETY] Uncaught exception prevented crash:', err);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WINZILLA BOOK server:', err);
  process.exit(1);
});
