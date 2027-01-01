export type UserRole = 'SDM' | 'SM' | 'M' | 'BR' | 'DASHBOARD' | 'CLIENT';

export type BucketStatus = 'OPEN' | 'CLOSED';

export type SportKey =
  | 'cricket'
  | 'football'
  | 'tennis'
  | 'horserace'
  | 'greyhound'
  | 'baseball'
  | 'basketball'
  | 'binary'
  | 'casino'
  | 'fantasy';

export type SdmMultiPermission =
  | 'dashboard'
  | 'branch_dw_monitor'
  | 'user_management'
  | 'dw_queue'
  | 'upline_downline'
  | 'reports'
  | 'risk_management'
  | 'deposit_withdraw'
  | 'password_reset'
  | 'settlement'
  | 'chip_summary'
  | 'settlement_report'
  | 'settlement_page'
  | 'auth_remove'
  | 'client_withdraw_pw_reset'
  | 'dashboard_pw_reset';

export interface PaymentAccountDetails {
  id?: string;
  upiId: string;
  upiName: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  note: string;
  scannerImage?: string;
  minAmount?: number;
  maxAmount?: number;
  isActive?: boolean;
  updatedAt?: string;
}

export interface ClientWithdrawBankAccount {
  id: string;
  accountNumber: string;
  ifscCode: string;
  accountHolder: string;
  bankName: string;
  createdAt: string;
}

export interface AccountPublic {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  parentId: string | null;
  branchName: string;
  branchCode: string;
  bucketStatus: BucketStatus;
  signupType?: 'MANUAL' | 'SIGNUP';
  isMultiLogin?: boolean;
  multiLoginParentId?: string | null;
  sdmPermissions?: SdmMultiPermission[];
  hasWithdrawPassword?: boolean;
  mustChangeWithdrawPassword?: boolean;
  ownerMasterId?: string | null;
  twoFactorEnabled?: boolean;
  sessionExpiryMinutes?: number;
  sessionVersion?: number;
  chips: number;
  creditLimit: number;
  exposure: number;
  pendingCasinoExposure?: number;
  downlevelBalance?: number;
  clientDownlineChips?: number;
  clientCount?: number;
  depositCount?: number;
  uplinkPL: number;
  myPL: number;
  settlementBalance: number;
  bonusRedeemed?: number;
  bonusLocked?: number;
  bonusWagerRequired?: number;
  bonusWagerProgress?: number;
  activeBonusCode?: string;
  claimedBonusCodes?: string[];
  affComm?: number;
  commissionPct: number;
  partnershipPct: number;
  betLocked: boolean;
  userLocked: boolean;
  enabledSports: SportKey[];
  vipLevel?: string;
  notes?: string;
  phone?: string;
  otpChannel?: 'WHATSAPP' | 'SMS';
  mustChangePassword?: boolean;
  buttonValues?: number[];
  supportPhone?: string;
  supportWhatsapp?: string;
  paymentDetails?: PaymentAccountDetails;
  paymentAccounts?: PaymentAccountDetails[];
  savedWithdrawAccounts?: ClientWithdrawBankAccount[];
  createdAt: string;
}

export interface GameApiConfigPublic {
  sport: SportKey;
  label: string;
  enabled: boolean;
  endpointUrl: string;
  authType: 'none' | 'bearer' | 'header' | 'query';
  authHeaderName: string;
  hasApiKey: boolean;
  maskedApiKey: string;
  pollIntervalSec: number;
  dataPath: string;
  lastSyncAt: string | null;
  lastStatus: 'unconfigured' | 'connected' | 'error';
  lastMessage: string;
}

export interface OddsRunner {
  name: string;
  selectionId?: string;
  backPrice: number;
  backSize: string;
  layPrice: number;
  laySize: string;
  backLevels?: Array<{ price: number; size: string }>;
  layLevels?: Array<{ price: number; size: string }>;
  suspended?: boolean;
  statusLabel?: string;
}

export interface ExtraExchangeMarket {
  id: string;
  title: string;
  marketType: 'MO' | 'BM';
  min?: number;
  max?: number;
  hasDepth?: boolean;
  sortOrder?: number;
  runners: OddsRunner[];
}

export interface FancyLine {
  id: string;
  marketId?: string;
  title: string;
  noRun: number;
  noPrice: number;
  yesRun: number;
  yesPrice: number;
  min?: number;
  max?: number;
  locked?: boolean;
  category?: string;
  statusLabel?: string;
  oddsMode?: 'SESSION' | 'DECIMAL';
}

export interface MatchMarket {
  id: string;
  sport: SportKey;
  league: string;
  title: string;
  startTime: string;
  startTimeIso?: string;
  scoreText?: string;
  isLive: boolean;
  hasMO: boolean;
  hasBM: boolean;
  hasFancy: boolean;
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
  betLocked: boolean;
  source: 'api' | 'managed';
  runners: OddsRunner[];
  bmRunners?: OddsRunner[];
  miniBmRunners?: OddsRunner[];
  miniBmTitle?: string;
  tossRunners?: OddsRunner[];
  extraMarkets?: ExtraExchangeMarket[];
  fancyLines?: FancyLine[];
}

export interface BetRecord {
  id: string;
  userId: string;
  username: string;
  branchName: string;
  sport: SportKey;
  matchId: string;
  matchTitle: string;
  marketType: 'MO' | 'BM' | 'FANCY' | 'CASINO';
  marketId?: string;
  marketTitle?: string;
  selectionId?: string;
  runnerName: string;
  side: 'BACK' | 'LAY';
  odds: number;
  stake: number;
  potentialProfit: number;
  liability: number;
  status: 'MATCHED' | 'OPEN' | 'SETTLED_WON' | 'SETTLED_LOST' | 'VOID';
  pnl: number;
  placedAt: string;
  settledAt?: string;
  requestId?: string;
  cashoutLocked?: boolean;
  cashoutPnl?: number;
  cashoutPayout?: number;
  cashoutHeldExposure?: number;
  cashoutReleasedNow?: number;
  cashoutPendingCredit?: number;
  cashoutAt?: string;
  cashoutCredited?: boolean;
  cashoutCreditedAt?: string;
  isCashoutHedge?: boolean;
}

export interface LedgerEntry {
  id: string;
  accountId: string;
  username: string;
  type:
    | 'DEPOSIT'
    | 'WITHDRAW'
    | 'SETTLEMENT'
    | 'BET_PLACED'
    | 'BET_SETTLED'
    | 'COMMISSION'
    | 'MINT'
    | 'BONUS_CLAIMED'
    | 'BONUS_UNLOCKED'
    | 'ROLLBACK';
  credit: number;
  debit: number;
  balanceAfter: number;
  remark: string;
  counterparty: string;
  createdAt: string;
  isReversed?: boolean;
}

export interface SettlementRecord {
  id: string;
  accountId: string;
  username: string;
  role: UserRole;
  amount: number;
  direction: 'RECEIVABLE_CLEARED' | 'PAYABLE_CLEARED';
  reportSign?: 'PLUS' | 'MINUS';
  transactionType?: 'AUTO' | 'MANUAL';
  serialNumber?: string;
  method: 'CASH' | 'BANK' | 'CHIP_ADJUSTMENT' | 'AUTO';
  remark: string;
  settledBy: string;
  createdAt: string;
}

export interface AutoSettlementSummary {
  runDate: string;
  ranAt: string;
  settledCount: number;
  plusSettledCount: number;
  minusSettledCount: number;
  totalAddedPoints: number;
  totalCutPoints: number;
  skippedInsufficient: Array<{
    username: string;
    required: number;
    available: number;
  }>;
}

export interface UserHistoryEntry {
  id: string;
  accountId: string;
  username: string;
  action: string;
  detail: string;
  ip: string;
  createdAt: string;
}

export interface DepositWithdrawRequest {
  id: string;
  userId: string;
  username: string;
  branchId: string;
  branchName: string;
  type: 'DEPOSIT' | 'WITHDRAW';
  amount: number;
  method: 'UPI' | 'BANK' | 'CASH';
  reference: string;
  accountDetails?: string;
  payoutUtr?: string;
  sourceMode?: 'CLIENT' | 'MANUAL' | 'UTR_FORM';
  addedBy?: string;
  removedBy?: string;
  removedAt?: string;
  slipImage?: string;
  paymentAccountId?: string;
  chipsDeductedOnRequest?: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionReason?: string;
  processedBy?: string;
  createdAt: string;
  processedAt?: string;
}

export type CasinoSlug =
  | 'teen_patti'
  | 'dragon_tiger'
  | 'lucky_7'
  | 'andar_bahar'
  | 'rooster_knockout'
  | string;

export interface CasinoGameItem {
  id: string;
  slug: CasinoSlug;
  title: string;
  subtitle: string;
  enabled: boolean;
  freePlayEnabled: boolean;
  minBet: number;
  maxBet: number;
  source?: 'api' | 'managed';
  launchUrl?: string;
  options: { label: string; odds: number }[];
}

export interface BonusConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  bonusCode: string;
  bonusMode: 'PERCENT_DEPOSIT' | 'FIXED';
  bonusPercent: number;
  fixedAmount: number;
  maxBonusAmount: number;
  minDeposit: number;
  wagerMultiplier: number;
  refillBonusEnabled?: boolean;
  refillBonusPercent?: number;
  updatedAt?: string;
}

export interface RefillBonusRecord {
  id: string;
  dwRequestId: string;
  clientId: string;
  clientUsername: string;
  branchId: string;
  branchUsername: string;
  branchName: string;
  dashboardId: string;
  dashboardUsername: string;
  refillAmount: number;
  bonusPercent: number;
  bonusAmount: number;
  reference: string;
  method: 'UPI' | 'BANK' | 'CASH';
  processedBy: string;
  createdAt: string;
  status?: 'ACTIVE' | 'SETTLED';
  settledAt?: string;
  settledBy?: string;
  settlementNote?: string;
}

export interface ShortLinkItem {
  id: string;
  slug: string;
  label: string;
  targetType: 'INTERNAL' | 'URL';
  target: string;
  enabled: boolean;
  clicks?: number;
  createdAt: string;
}

export interface DomainConfig {
  primaryClientUrl: string;
  primaryMasterUrl: string;
  backupDomains: string[];
  activeDomainNote?: string;
  shortLinks: ShortLinkItem[];
  updatedAt?: string;
}

export interface ClientExchangeBootstrap {
  siteName: string;
  newsTicker: string;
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
  sports: {
    sport: SportKey;
    label: string;
    enabled: boolean;
    apiConnected: boolean;
  }[];
  matches: MatchMarket[];
  casinoGames: CasinoGameItem[];
  sportsFeedStatus?: {
    configured: boolean;
    lastSyncedAt: string | null;
    lastError: string | null;
  };
}

export interface DailyBranchPLEntry {
  date: string;
  branchId: string;
  pnl: number;
}

export interface BranchTrendSeriesMeta {
  id: string;
  branchName: string;
  branchCode: string;
  username: string;
  totalPL30d: number;
}

export interface PLTrends30d {
  branches: BranchTrendSeriesMeta[];
  series: Array<Record<string, string | number>>;
}

export type ApilxProviderId = 'amatic' | 'pgsoft' | 'amusnet' | 'pragmatic';

export interface ApilxProviderStatus {
  id: ApilxProviderId;
  name: string;
  baseUrl: string;
  configured: boolean;
  hasAgentId: boolean;
  hasApiToken: boolean;
  hasSecretKey: boolean;
  callbackPath: string;
}

export interface ApilxCatalogGame {
  provider: ApilxProviderId;
  providerName: string;
  vendorId: string;
  gameid: number;
  name: string;
  symbol: string;
  iconUrl: string;
  miniBet?: number;
}

export interface ApilxIntegrationStatus {
  configured: boolean;
  hasAgentId: boolean;
  hasApiToken: boolean;
  hasSecretKey: boolean;
  baseUrl: string;
  transactionCount: number;
  providers: ApilxProviderStatus[];
  callbackPaths: {
    name: string;
    path: string;
    aliasPath: string;
  }[];
}

export interface BetnexProviderItem {
  code: string;
  name: string;
  brandId?: number;
  logo?: string;
  gameCount?: number;
  currency?: string;
  lang?: string;
  status: number;
  source?: 'nexx' | 'betnex';
}

export interface BetnexCatalogGame {
  id: string;
  gameUid?: string;
  name: string;
  img: string;
  type: string;
  category?: string;
  provider: string;
  providerName?: string;
  providerLogo?: string;
  brandId?: number;
  status?: number;
  source?: 'nexx' | 'betnex';
}

export interface BetnexIntegrationStatus {
  configured: boolean;
  hasApiKey: boolean;
  hasEncryptionKey: boolean;
  mode: 'test' | 'production';
  baseUrl: string;
  userPrefix: string;
  currency: string;
  allowedIpsConfigured: boolean;
  roundCount: number;
  callbackPath: string;
}

export interface NexxProviderSummary {
  brand_id: number;
  name: string;
  logo?: string;
  game_count: number;
}

export interface NexxIntegrationStatus {
  configured: boolean;
  hasBaseUrl: boolean;
  baseUrlHost: string;
  hasToken: boolean;
  hasSecret: boolean;
  secretLengthValid: boolean;
  currency: string;
  language: string;
  userPrefix: string;
  callbackEncryptedOnly: boolean;
  callbackPath: string;
  usedFallback: {
    baseUrl: boolean;
    token: boolean;
    secret: boolean;
  };
  cachedProvidersCount: number;
  cachedGamesCount: number;
  lastSyncedAt: string | null;
  roundCount: number;
  processedSerialCount: number;
  providers: NexxProviderSummary[];
}

export interface DiamondCasinoGameItem {
  gType: string;
  gmid: string;
  name: string;
  category?: string;
  categoryId?: string;
  provider?: string;
  minBet?: number;
  maxBet?: number;
  thumbnail?: string;
  hasMediaPlayer?: boolean;
}

export interface DiamondCallbackLogItem {
  id: string;
  receivedAt: string;
  method: string;
  marketId: string;
  gmid?: string;
  marketName?: string;
  marketType?: string;
  statusRaw?: string;
  winnerOrScore?: string;
  verifiedBy:
    | 'SECRET'
    | 'API_KEY'
    | 'ADMIN'
    | 'UPSTREAM_API'
    | 'CALLBACK_PAYLOAD'
    | 'UNVERIFIED'
    | 'REJECTED';
  matchedBets: number;
  settledCount: number;
  outcome: string;
  payloadSummary: string;
}

export interface DiamondIntegrationStatus {
  configured: boolean;
  hasBaseUrl: boolean;
  baseUrlHost: string;
  hasApiKey: boolean;
  hasCallbackSecret?: boolean;
  cachedCasinoGamesCount: number;
  cachedSportsMatchesCount?: number;
  sportsCounts?: {
    cricket: number;
    football: number;
    tennis: number;
  };
  lastSyncedAt: string | null;
  lastError?: string | null;
  sportsError?: string | null;
  recentCallbacks?: DiamondCallbackLogItem[];
  endpoints: {
    treedata: string;
    latestEvents: string;
    highlights: string;
    gamedata: string;
    result: string;
    scoreboard: string;
    virtualTv: string;
    casinoList: string;
    casinoOdds: string;
  };
}


