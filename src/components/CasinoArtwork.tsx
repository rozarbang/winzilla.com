import React from 'react';
import type { CasinoGameItem } from '../types';

export type CasinoProviderFilter =
  | 'ALL'
  | 'RECENT'
  | 'FANTASY11'
  | 'MAC88 LIVE'
  | 'EVOLUTION'
  | 'SPRIBE'
  | 'JILI';

export type CasinoCategoryFilter =
  | 'ALL'
  | 'Dragon Tiger'
  | 'Lightning'
  | 'Live Baccarat'
  | 'Teen Patti'
  | 'Roulette'
  | 'Andar Bahar';

export type CasinoTheme =
  | 'jili'
  | 'insta'
  | 'chicken'
  | 'sexy'
  | 'aviator'
  | 'creed'
  | 'teenpatti'
  | 'dragon_tiger'
  | 'roulette'
  | 'andar_bahar'
  | 'bollywood'
  | 'baccarat'
  | 'sicbo'
  | 'amar_akbar'
  | 'turbo'
  | 'spribe'
  | 'evolution'
  | 'fungame'
  | 'gamzix'
  | 'kingmidas'
  | 'betgames'
  | 'popok'
  | 'bikini'
  | 'fantasy11'
  | 'rooster';

export interface CuratedCasinoTile {
  id: string;
  title: string;
  subtitle: string;
  provider: Exclude<CasinoProviderFilter, 'ALL' | 'RECENT'>;
  category: Exclude<CasinoCategoryFilter, 'ALL'>;
  multiplier?: string;
  providerBadge?: string;
  theme: CasinoTheme;
  backendSlug?: string;
  options: { label: string; odds: number }[];
  minBet: number;
  maxBet: number;
}

export const TRENDING_CASINO_TILES: CuratedCasinoTile[] = [
  {
    id: 'trend-jili',
    title: 'JILI',
    subtitle: 'Super Ace & Slots',
    provider: 'JILI',
    category: 'Teen Patti',
    theme: 'jili',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'trend-insta',
    title: 'INSTA LIVE',
    subtitle: 'Instant Number Draw',
    provider: 'MAC88 LIVE',
    category: 'Lightning',
    theme: 'insta',
    backendSlug: 'lucky_7',
    options: [
      { label: '7 Up', odds: 2.0 },
      { label: '7 Down', odds: 2.0 },
      { label: 'Exact 7', odds: 11.5 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'trend-chicken',
    title: 'CHICKEN GAMES',
    subtitle: 'Turbo Crash Run',
    provider: 'SPRIBE',
    category: 'Lightning',
    theme: 'chicken',
    backendSlug: 'aviator_crash',
    options: [
      { label: 'Cashout 2.0x', odds: 2.0 },
      { label: 'Cashout 5.0x', odds: 5.0 },
    ],
    minBet: 100,
    maxBet: 50000,
  },
  {
    id: 'trend-sexy',
    title: 'SEXY',
    subtitle: 'Live Studio Baccarat',
    provider: 'EVOLUTION',
    category: 'Live Baccarat',
    theme: 'sexy',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player', odds: 2.0 },
      { label: 'Banker', odds: 1.95 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'trend-aviator',
    title: 'AVIATOR',
    subtitle: 'Spribe Crash Plane',
    provider: 'SPRIBE',
    category: 'Lightning',
    theme: 'aviator',
    backendSlug: 'aviator_crash',
    options: [
      { label: '1.50x Safe', odds: 1.5 },
      { label: '2.50x Cruise', odds: 2.5 },
      { label: '5.00x Sky High', odds: 5.0 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'trend-creed',
    title: 'CREED ROOMZ',
    subtitle: 'VIP Dealer Blackjack',
    provider: 'EVOLUTION',
    category: 'Live Baccarat',
    theme: 'creed',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player Hand', odds: 2.0 },
      { label: 'Dealer Hand', odds: 1.95 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
];

export const RECOMMENDED_CASINO_TILES: CuratedCasinoTile[] = [
  {
    id: 'rec-teenpatti',
    title: 'TEST TEENPATTI',
    subtitle: 'Classic 3 Card Exchange',
    provider: 'MAC88 LIVE',
    category: 'Teen Patti',
    providerBadge: 'MAC88',
    theme: 'teenpatti',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'rec-dragontiger',
    title: 'DRAGON TIGER',
    subtitle: 'MAC88 GAMING',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88 GAMING',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'rec-1day-dt',
    title: '1 DAY DRAGON TIGER',
    subtitle: 'Fast 20s Card Battle',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.97 },
      { label: 'Tiger', odds: 1.97 },
      { label: 'Tie', odds: 9.0 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
];

export const LIVE_PROVIDER_TILES: CuratedCasinoTile[] = [
  {
    id: 'prov-turbo',
    title: 'TURBO GAMES',
    subtitle: 'Mines, Dice & Fast Rounds',
    provider: 'SPRIBE',
    category: 'Lightning',
    theme: 'turbo',
    backendSlug: 'lucky_7',
    options: [
      { label: 'High', odds: 1.95 },
      { label: 'Low', odds: 1.95 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-spribe',
    title: 'SPRIBE',
    subtitle: 'Aviator & Mini Games',
    provider: 'SPRIBE',
    category: 'Lightning',
    theme: 'spribe',
    backendSlug: 'aviator_crash',
    options: [
      { label: '2.0x Cashout', odds: 2.0 },
      { label: '4.0x Cashout', odds: 4.0 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-instalive',
    title: 'INSTA LIVE',
    subtitle: '24/7 Live Ball Drop',
    provider: 'MAC88 LIVE',
    category: 'Roulette',
    theme: 'insta',
    backendSlug: 'lucky_7',
    options: [
      { label: 'Odd', odds: 1.95 },
      { label: 'Even', odds: 1.95 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-evolution',
    title: 'Evolution',
    subtitle: 'Lightning Roulette & Tables',
    provider: 'EVOLUTION',
    category: 'Roulette',
    theme: 'evolution',
    backendSlug: 'roulette_lightning',
    options: [
      { label: 'Red', odds: 1.95 },
      { label: 'Black', odds: 1.95 },
      { label: 'Zero', odds: 35.0 },
    ],
    minBet: 100,
    maxBet: 300000,
  },
  {
    id: 'prov-jili',
    title: 'JILI',
    subtitle: 'Arcade & Card Jackpots',
    provider: 'JILI',
    category: 'Teen Patti',
    theme: 'jili',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-fungame',
    title: 'FUN GAME',
    subtitle: 'Instant Spin & Win',
    provider: 'FANTASY11',
    category: 'Roulette',
    theme: 'fungame',
    backendSlug: 'lucky_7',
    options: [
      { label: '7 Up', odds: 2.0 },
      { label: '7 Down', odds: 2.0 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-gamzix',
    title: 'GAMZIX',
    subtitle: 'European Gold Wheel',
    provider: 'EVOLUTION',
    category: 'Roulette',
    theme: 'gamzix',
    backendSlug: 'roulette_lightning',
    options: [
      { label: 'Red', odds: 1.96 },
      { label: 'Black', odds: 1.96 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
  {
    id: 'prov-kingmidas',
    title: 'KINGMIDAS',
    subtitle: 'Next-Gen 3D Lobby',
    provider: 'JILI',
    category: 'Dragon Tiger',
    theme: 'kingmidas',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
  {
    id: 'prov-sexy2',
    title: 'Sexy',
    subtitle: 'VIP Baccarat Salon',
    provider: 'EVOLUTION',
    category: 'Live Baccarat',
    theme: 'sexy',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player', odds: 2.0 },
      { label: 'Banker', odds: 1.95 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'prov-betgames',
    title: 'betgames',
    subtitle: 'Live Dice & Poker',
    provider: 'EVOLUTION',
    category: 'Teen Patti',
    theme: 'betgames',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
  {
    id: 'prov-popok',
    title: 'POPOK',
    subtitle: '777 Live Jackpot',
    provider: 'JILI',
    category: 'Andar Bahar',
    theme: 'popok',
    backendSlug: 'andar_bahar',
    options: [
      { label: 'Andar', odds: 1.9 },
      { label: 'Bahar', odds: 2.0 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
  {
    id: 'prov-bikini',
    title: 'BIKINI GAMES',
    subtitle: 'Beach Live Tables',
    provider: 'EVOLUTION',
    category: 'Andar Bahar',
    theme: 'bikini',
    backendSlug: 'andar_bahar',
    options: [
      { label: 'Andar', odds: 1.9 },
      { label: 'Bahar', odds: 2.0 },
    ],
    minBet: 100,
    maxBet: 100000,
  },
];

export const CASINO_LOBBY_GRID: CuratedCasinoTile[] = [
  {
    id: 'lobby-turbo-roulette',
    title: 'TURBO AUTO ROULETTE',
    subtitle: 'Lightning Auto Wheel',
    provider: 'MAC88 LIVE',
    category: 'Roulette',
    multiplier: '299X',
    providerBadge: 'LIGHTNING',
    theme: 'roulette',
    backendSlug: 'roulette_lightning',
    options: [
      { label: 'Red', odds: 1.95 },
      { label: 'Black', odds: 1.95 },
      { label: '1st 12', odds: 2.9 },
      { label: 'Zero', odds: 35.0 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-lightning-ab',
    title: 'ANDAR BAHAR',
    subtitle: 'Lightning 126X Edition',
    provider: 'MAC88 LIVE',
    category: 'Andar Bahar',
    multiplier: '126X',
    providerBadge: 'LIGHTNING',
    theme: 'andar_bahar',
    backendSlug: 'andar_bahar',
    options: [
      { label: 'Andar', odds: 1.9 },
      { label: 'Bahar', odds: 2.0 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-dragon-tiger',
    title: 'DRAGON TIGER',
    subtitle: 'MAC88 Live Studio',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-bollywood',
    title: 'BOLLYWOOD CASINO',
    subtitle: 'Lightning 112X Card Show',
    provider: 'MAC88 LIVE',
    category: 'Lightning',
    multiplier: '112X',
    providerBadge: 'LIGHTNING',
    theme: 'bollywood',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Amar', odds: 2.1 },
      { label: 'Akbar', odds: 3.1 },
      { label: 'Anthony', odds: 4.1 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'lobby-lightning-dt',
    title: 'LIGHTNING DRAGON TIGER',
    subtitle: '160X Boosted Multipliers',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    multiplier: '160X',
    providerBadge: 'LIGHTNING',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
      { label: 'Suited Tie', odds: 50.0 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-dt-lion',
    title: 'DRAGON TIGER LION',
    subtitle: '3-Way Beast Battle',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 2.85 },
      { label: 'Tiger', odds: 2.85 },
      { label: 'Lion', odds: 2.85 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'lobby-1day-dt',
    title: '1 DAY DRAGON TIGER',
    subtitle: 'Instant Live Showdown',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.97 },
      { label: 'Tiger', odds: 1.97 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'lobby-dt-2',
    title: 'DRAGON TIGER 2',
    subtitle: 'Speed Exchange Table',
    provider: 'MAC88 LIVE',
    category: 'Dragon Tiger',
    providerBadge: 'MAC88',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
      { label: 'Tie', odds: 9.0 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'lobby-ldt-2',
    title: 'LIGHTNING DRAGON TIGER 2',
    subtitle: '160X Super Card',
    provider: 'MAC88 LIVE',
    category: 'Lightning',
    multiplier: '160X',
    providerBadge: 'LIGHTNING',
    theme: 'dragon_tiger',
    backendSlug: 'dragon_tiger',
    options: [
      { label: 'Dragon', odds: 1.96 },
      { label: 'Tiger', odds: 1.96 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-baccarat',
    title: 'BACCARAT',
    subtitle: 'MAC88 Live Baccarat',
    provider: 'MAC88 LIVE',
    category: 'Live Baccarat',
    providerBadge: 'MAC88',
    theme: 'baccarat',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player', odds: 2.0 },
      { label: 'Banker', odds: 1.95 },
      { label: 'Tie', odds: 8.5 },
    ],
    minBet: 100,
    maxBet: 300000,
  },
  {
    id: 'lobby-lightning-baccarat',
    title: 'LIGHTNING BACCARAT',
    subtitle: '2560X Mega Multiplier',
    provider: 'EVOLUTION',
    category: 'Live Baccarat',
    multiplier: '2560X',
    providerBadge: 'LIGHTNING',
    theme: 'baccarat',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player', odds: 2.0 },
      { label: 'Banker', odds: 1.95 },
      { label: 'Tie', odds: 9.0 },
    ],
    minBet: 100,
    maxBet: 300000,
  },
  {
    id: 'lobby-29-baccarat',
    title: '29 BACCARAT',
    subtitle: 'High-Card 29 Exchange',
    provider: 'MAC88 LIVE',
    category: 'Live Baccarat',
    providerBadge: '29',
    theme: 'baccarat',
    backendSlug: 'baccarat_live',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
  {
    id: 'lobby-sicbo',
    title: 'SIC BO',
    subtitle: 'MAC88 Triple Dice',
    provider: 'MAC88 LIVE',
    category: 'Lightning',
    providerBadge: 'MAC88',
    theme: 'sicbo',
    backendSlug: 'lucky_7',
    options: [
      { label: 'Small (4-10)', odds: 1.95 },
      { label: 'Big (11-17)', odds: 1.95 },
      { label: 'Triple', odds: 30.0 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
  {
    id: 'lobby-lightning-sicbo',
    title: 'SIC BO',
    subtitle: '1999X Lightning Dice',
    provider: 'EVOLUTION',
    category: 'Lightning',
    multiplier: '1999X',
    providerBadge: 'LIGHTNING',
    theme: 'sicbo',
    backendSlug: 'lucky_7',
    options: [
      { label: 'Small', odds: 1.95 },
      { label: 'Big', odds: 1.95 },
      { label: 'Any Triple', odds: 30.0 },
    ],
    minBet: 100,
    maxBet: 150000,
  },
  {
    id: 'lobby-tp-2020-2',
    title: 'TEENPATTI 2020-2',
    subtitle: '40X Lightning Flush',
    provider: 'MAC88 LIVE',
    category: 'Teen Patti',
    multiplier: '40X',
    providerBadge: 'LIGHTNING',
    theme: 'teenpatti',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Player A', odds: 1.98 },
      { label: 'Player B', odds: 1.98 },
    ],
    minBet: 100,
    maxBet: 250000,
  },
  {
    id: 'lobby-aaa',
    title: 'AMAR AKBAR ANTHONY',
    subtitle: '31.5X Lightning Classic',
    provider: 'MAC88 LIVE',
    category: 'Teen Patti',
    multiplier: '31.5X',
    providerBadge: 'LIGHTNING',
    theme: 'amar_akbar',
    backendSlug: 'teen_patti',
    options: [
      { label: 'Amar', odds: 2.12 },
      { label: 'Akbar', odds: 3.15 },
      { label: 'Anthony', odds: 4.15 },
    ],
    minBet: 100,
    maxBet: 200000,
  },
];

const THEME_PALETTES: Record<
  CasinoTheme,
  { bg: string; glow: string; accent: string; badgeBg: string }
> = {
  jili: {
    bg: 'from-[#6b4109] via-[#92400e] to-[#1e1205]',
    glow: '#facc15',
    accent: '#fde047',
    badgeBg: 'bg-amber-400 text-black',
  },
  insta: {
    bg: 'from-[#064e3b] via-[#047857] to-[#0f172a]',
    glow: '#34d399',
    accent: '#facc15',
    badgeBg: 'bg-emerald-400 text-black',
  },
  chicken: {
    bg: 'from-[#9a3412] via-[#c2410c] to-[#1e1b4b]',
    glow: '#fb923c',
    accent: '#fde047',
    badgeBg: 'bg-orange-400 text-black',
  },
  sexy: {
    bg: 'from-[#831843] via-[#9d174d] to-[#1e1b4b]',
    glow: '#f472b6',
    accent: '#fbcfe8',
    badgeBg: 'bg-pink-400 text-black',
  },
  aviator: {
    bg: 'from-[#7f1d1d] via-[#991b1b] to-[#18080a]',
    glow: '#ef4444',
    accent: '#fca5a5',
    badgeBg: 'bg-red-500 text-white',
  },
  creed: {
    bg: 'from-[#450a0a] via-[#7f1d1d] to-[#090d16]',
    glow: '#f59e0b',
    accent: '#fde68a',
    badgeBg: 'bg-amber-300 text-black',
  },
  teenpatti: {
    bg: 'from-[#0369a1] via-[#1d4ed8] to-[#0f172a]',
    glow: '#38bdf8',
    accent: '#bae6fd',
    badgeBg: 'bg-sky-500 text-white',
  },
  dragon_tiger: {
    bg: 'from-[#b91c1c] via-[#7e22ce] to-[#1e3a8a]',
    glow: '#f97316',
    accent: '#fde047',
    badgeBg: 'bg-rose-600 text-white',
  },
  roulette: {
    bg: 'from-[#0c4a6e] via-[#164e63] to-[#090d16]',
    glow: '#22d3ee',
    accent: '#facc15',
    badgeBg: 'bg-cyan-400 text-black',
  },
  andar_bahar: {
    bg: 'from-[#78350f] via-[#1e293b] to-[#090d16]',
    glow: '#f59e0b',
    accent: '#fde047',
    badgeBg: 'bg-amber-400 text-black',
  },
  bollywood: {
    bg: 'from-[#4c1d95] via-[#6d28d9] to-[#0f172a]',
    glow: '#c084fc',
    accent: '#f5d0fe',
    badgeBg: 'bg-fuchsia-400 text-black',
  },
  baccarat: {
    bg: 'from-[#1e3a8a] via-[#4338ca] to-[#090d16]',
    glow: '#60a5fa',
    accent: '#fde047',
    badgeBg: 'bg-indigo-400 text-black',
  },
  sicbo: {
    bg: 'from-[#0f766e] via-[#155e75] to-[#090d16]',
    glow: '#2dd4bf',
    accent: '#fef08a',
    badgeBg: 'bg-teal-400 text-black',
  },
  amar_akbar: {
    bg: 'from-[#1e293b] via-[#312e81] to-[#090d16]',
    glow: '#fbbf24',
    accent: '#fde68a',
    badgeBg: 'bg-amber-400 text-black',
  },
  turbo: {
    bg: 'from-[#3b0764] via-[#6b21a8] to-[#0f172a]',
    glow: '#e879f9',
    accent: '#facc15',
    badgeBg: 'bg-purple-400 text-black',
  },
  spribe: {
    bg: 'from-[#1e1b4b] via-[#312e81] to-[#450a0a]',
    glow: '#818cf8',
    accent: '#ffffff',
    badgeBg: 'bg-indigo-500 text-white',
  },
  evolution: {
    bg: 'from-[#450a0a] via-[#1e293b] to-[#090d16]',
    glow: '#f87171',
    accent: '#ffffff',
    badgeBg: 'bg-white text-black',
  },
  fungame: {
    bg: 'from-[#4c1d95] via-[#be185d] to-[#0f172a]',
    glow: '#f472b6',
    accent: '#fde047',
    badgeBg: 'bg-pink-500 text-white',
  },
  gamzix: {
    bg: 'from-[#292524] via-[#78350f] to-[#090d16]',
    glow: '#fbbf24',
    accent: '#fef08a',
    badgeBg: 'bg-amber-300 text-black',
  },
  kingmidas: {
    bg: 'from-[#312e81] via-[#7c3aed] to-[#1e1b4b]',
    glow: '#a78bfa',
    accent: '#fde047',
    badgeBg: 'bg-violet-400 text-black',
  },
  betgames: {
    bg: 'from-[#1c1917] via-[#7f1d1d] to-[#090d16]',
    glow: '#f87171',
    accent: '#ffffff',
    badgeBg: 'bg-rose-500 text-white',
  },
  popok: {
    bg: 'from-[#7c2d12] via-[#991b1b] to-[#1c1917]',
    glow: '#fb923c',
    accent: '#facc15',
    badgeBg: 'bg-amber-400 text-black',
  },
  bikini: {
    bg: 'from-[#0284c7] via-[#0369a1] to-[#134e4a]',
    glow: '#38bdf8',
    accent: '#ffffff',
    badgeBg: 'bg-sky-400 text-black',
  },
  fantasy11: {
    bg: 'from-[#0c4a6e] via-[#1d4ed8] to-[#0f172a]',
    glow: '#38bdf8',
    accent: '#facc15',
    badgeBg: 'bg-sky-400 text-black',
  },
  rooster: {
    bg: 'from-[#7f1d1d] via-[#b45309] to-[#1c1917]',
    glow: '#f59e0b',
    accent: '#fde047',
    badgeBg: 'bg-amber-500 text-black',
  },
};

export const CasinoTileArtwork: React.FC<{
  tile: CuratedCasinoTile;
  size?: 'sm' | 'md' | 'tall';
  onClick: () => void;
}> = ({ tile, size = 'md', onClick }) => {
  const pal = THEME_PALETTES[tile.theme] || THEME_PALETTES.teenpatti;
  const heightCls = size === 'tall' ? 'h-44 sm:h-48' : size === 'sm' ? 'h-24 sm:h-28' : 'h-32 sm:h-36';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full ${heightCls} rounded-xl overflow-hidden border border-[#f5cc2e]/30 bg-gradient-to-br ${pal.bg} text-left shadow-lg hover:border-[#f5cc2e] transition-all`}
    >
      {/* Decorative Casino Vector Backdrop */}
      <svg
        viewBox="0 0 220 140"
        className="absolute inset-0 w-full h-full opacity-40 group-hover:scale-105 transition-transform duration-300"
        aria-hidden="true"
      >
        <circle cx="170" cy="36" r="44" fill={pal.glow} fillOpacity="0.22" />
        <circle cx="42" cy="112" r="36" fill={pal.accent} fillOpacity="0.14" />
        {tile.theme === 'aviator' ? (
          <path
            d="M25 95 Q110 75 185 30 L170 48 L195 25 L165 25"
            fill="none"
            stroke={pal.accent}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : tile.theme === 'roulette' || tile.theme === 'gamzix' ? (
          <g stroke={pal.accent} strokeWidth="2" fill="none" opacity="0.65">
            <circle cx="110" cy="64" r="40" />
            <circle cx="110" cy="64" r="24" strokeDasharray="6 4" />
            <circle cx="110" cy="64" r="8" fill={pal.accent} />
          </g>
        ) : tile.theme === 'sicbo' || tile.theme === 'turbo' ? (
          <g stroke={pal.accent} strokeWidth="2" fill="rgba(255,255,255,0.08)">
            <rect x="65" y="28" width="38" height="38" rx="8" transform="rotate(-12 84 47)" />
            <rect x="112" y="34" width="38" height="38" rx="8" transform="rotate(14 131 53)" />
          </g>
        ) : (
          <g stroke={pal.accent} strokeWidth="2" fill="rgba(255,255,255,0.08)">
            <rect x="78" y="20" width="36" height="50" rx="5" transform="rotate(-14 96 45)" />
            <rect x="104" y="22" width="36" height="50" rx="5" transform="rotate(12 122 47)" />
          </g>
        )}
      </svg>

      {/* Subtle Dark Vignette for Crisp Readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15" />

      {/* Top Provider / Lightning Badge */}
      <div className="relative z-10 h-full p-2.5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-1">
          {tile.providerBadge ? (
            <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/20 text-[9px] font-extrabold text-white tracking-wider uppercase">
              {tile.providerBadge}
            </span>
          ) : (
            <span />
          )}
          {tile.multiplier && (
            <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-300 to-amber-500 text-[#14120a] text-[10px] font-black tracking-tight shadow">
              ⚡ {tile.multiplier}
            </span>
          )}
        </div>

        {/* Center Multiplier Hero for Lightning-style Grid */}
        {tile.multiplier && size !== 'sm' && (
          <div className="text-center my-auto">
            <div className="inline-block px-2 py-0.5 rounded bg-black/55 border border-[#f5cc2e]/40 font-mono font-black text-base sm:text-lg text-white leading-none shadow">
              {tile.multiplier}
            </div>
          </div>
        )}

        {/* Bottom Title Strip */}
        <div>
          <div className="font-display font-black text-xs sm:text-sm text-white uppercase tracking-wide leading-tight drop-shadow">
            {tile.title}
          </div>
          {size !== 'sm' && (
            <div className="text-[10px] text-[#e5dec2]/85 truncate mt-0.5">{tile.subtitle}</div>
          )}
        </div>
      </div>
    </button>
  );
};

interface LiveDealerStageProps {
  game: CasinoGameItem;
  playing: boolean;
  cards: { left: string; right: string; center?: string } | null;
  pick: string;
  onSelectPick: (label: string) => void;
  winCount: number;
  lossCount: number;
}

export const LiveDealerStage: React.FC<LiveDealerStageProps> = ({
  game,
  playing,
  cards,
  pick,
  onSelectPick,
  winCount,
  lossCount,
}) => {
  const leftCards = cards
    ? [cards.left, 'A♠', 'K♦']
    : ['5♣', 'A♠', 'K♦'];
  const rightCards = cards
    ? [cards.right, '8♠', '2♦']
    : ['9♠', '8♠', '2♦'];

  const renderMiniCard = (code: string, keyIdx: number) => {
    const isRed = code.includes('♥') || code.includes('♦');
    return (
      <div
        key={`${code}-${keyIdx}`}
        className="w-8 h-11 rounded bg-white border border-slate-300 shadow flex flex-col items-center justify-center font-mono font-extrabold text-[11px] leading-none"
      >
        <span className={isRed ? 'text-rose-600' : 'text-slate-900'}>
          {playing ? '?' : code}
        </span>
      </div>
    );
  };

  return (
    <div className="rounded-xl overflow-hidden border border-[#f5cc2e]/40 shadow-xl">
      {/* Live Blue/Violet Neon Dealer Stage (matching image_d61cf30a.png) */}
      <div className="relative bg-gradient-to-b from-[#0f172a] via-[#1e3a8a] to-[#312e81] px-3 py-3 text-white">
        {/* Top Stage Overlay: PLAYER A & PLAYER B hands + Live Exchange Badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-2 bg-black/45 p-2 rounded-lg border border-white/15 backdrop-blur-sm">
            <div>
              <div className="text-[10px] font-extrabold text-[#facc15] tracking-wider uppercase mb-1">
                {game.options[0]?.label || 'PLAYER A'}
              </div>
              <div className="flex items-center gap-1">
                {leftCards.map((c, idx) => renderMiniCard(c, idx))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-extrabold text-[#facc15] tracking-wider uppercase mb-1">
                {game.options[1]?.label || 'PLAYER B'}
              </div>
              <div className="flex items-center gap-1">
                {rightCards.map((c, idx) => renderMiniCard(c, idx))}
              </div>
            </div>
          </div>

          {/* Center Studio Graphic */}
          <div className="flex-1 flex flex-col items-center justify-center text-center pt-1">
            <div className="px-2.5 py-0.5 rounded-full bg-rose-600/90 text-[10px] font-black uppercase tracking-wider mb-2">
              {playing ? 'DEALING ROUND...' : 'LIVE EXCHANGE'}
            </div>
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#f5cc2e]/30 to-[#38bdf8]/30 border-2 border-[#f5cc2e]/70 flex items-center justify-center shadow-lg">
              <span className="font-display font-black text-sm tracking-wide text-[#facc15]">
                LIVE
              </span>
            </div>
            <div className="mt-2 px-3 py-1 rounded-full bg-[#1e1b4b]/90 border border-[#f5cc2e]/40 text-[10px] font-bold tracking-widest uppercase text-[#fde68a]">
              {game.title}
            </div>
          </div>

          {/* Right Score Pill */}
          <div className="flex flex-col items-end gap-2">
            <span className="px-2 py-0.5 rounded bg-black/55 border border-white/15 text-[10px] font-mono text-emerald-300">
              {game.source === 'api' ? 'API FEED' : 'STUDIO'}
            </span>
            <div className="flex items-center gap-1 bg-black/60 px-2 py-1 rounded-md border border-white/15 font-mono text-xs font-extrabold">
              <span className="text-emerald-400">{winCount}</span>
              <span className="text-white/40">|</span>
              <span className="text-rose-400">{lossCount}</span>
            </div>
          </div>
        </div>

        {/* Felt Divider Labels */}
        <div className="mt-3 pt-2 border-t border-white/15 flex items-center justify-around text-[11px] font-extrabold tracking-wider text-sky-200 uppercase">
          <span>{game.options[0]?.label || 'PLAYER A'}</span>
          <span className="text-[#facc15]">{cards?.center || 'VS'}</span>
          <span>{game.options[1]?.label || 'PLAYER B'}</span>
        </div>
      </div>

      {/* Black Multiplier Showcase Strip (e.g., STRAIGHT FLUSH - 10X) */}
      <div className="bg-black py-3 px-4 text-center border-y border-white/10">
        <div className="flex items-center justify-center gap-1.5 mb-1.5">
          {['5♥', '6♥', '7♥'].map((card) => (
            <span
              key={card}
              className="w-8 h-10 rounded bg-white text-rose-600 font-mono font-extrabold text-xs flex items-center justify-center shadow"
            >
              {card}
            </span>
          ))}
        </div>
        <div className="text-xs font-extrabold tracking-widest text-white uppercase">
          STRAIGHT FLUSH - 10X
        </div>
      </div>

      {/* White/Slate Exchange Option Board */}
      <div className="bg-white text-slate-900 divide-y divide-slate-200">
        <div className="px-3 py-1.5 bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center justify-between">
          <span>Select Market Option</span>
          <span className="text-slate-500">Min {game.minBet} · Max {game.maxBet.toLocaleString()}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-y divide-slate-200">
          {game.options.map((opt) => {
            const active = pick === opt.label;
            return (
              <button
                key={opt.label}
                type="button"
                disabled={playing}
                onClick={() => onSelectPick(opt.label)}
                className={`p-3 text-center transition-colors ${
                  active
                    ? 'bg-[#72bbef] text-slate-950 font-black ring-2 ring-inset ring-sky-700'
                    : 'bg-slate-50 hover:bg-sky-100 text-slate-900'
                } disabled:opacity-60`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className="mt-1 inline-block px-2.5 py-0.5 rounded bg-slate-800 text-white font-mono text-xs font-extrabold">
                  {opt.odds.toFixed(2)}x
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
