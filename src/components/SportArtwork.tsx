import React from 'react';
import type { SportKey } from '../types';

export const PROMO_IMAGES = {
  joiningBonus: '/src/assets/images/promo_joining_bonus_1795897840503.jpg',
  affiliateVip: '/src/assets/images/promo_affiliate_vip_1795897841608.jpg',
};

const SPORT_IMAGE_MAP: Partial<Record<SportKey, string>> = {
  cricket: '/src/assets/images/sport_cricket_action_1795897841472.jpg',
  football: '/src/assets/images/sport_football_action_1795897842973.jpg',
  tennis: '/src/assets/images/sport_tennis_action_1795897842848.jpg',
  horserace: '/src/assets/images/sport_racing_action_1795897843062.jpg',
};

interface SportArtworkProps {
  sport: SportKey;
  title: string;
  className?: string;
}

export const SportArtwork: React.FC<SportArtworkProps> = ({ sport, title, className = '' }) => {
  const imageSrc = SPORT_IMAGE_MAP[sport];
  const [imgError, setImgError] = React.useState(false);

  if (imageSrc && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-neutral-900 ${className}`}>
        <img
          src={imageSrc}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
      </div>
    );
  }

  // Custom editorial SVG/gradient artwork for Greyhound, Baseball, Basketball, Binary, Casino, Fantasy
  if (sport === 'binary') {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#111827] ${className}`}>
        <svg viewBox="0 0 320 160" className="w-full h-full object-cover opacity-90" aria-hidden="true">
          <defs>
            <linearGradient id="binBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5cc2e" />
              <stop offset="100%" stopColor="#ca8a04" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <g stroke="rgba(255,255,255,0.07)" strokeWidth="1">
            <line x1="0" y1="40" x2="320" y2="40" />
            <line x1="0" y1="80" x2="320" y2="80" />
            <line x1="0" y1="120" x2="320" y2="120" />
          </g>
          <rect x="34" y="92" width="22" height="58" rx="3" fill="url(#binBar)" />
          <rect x="82" y="72" width="22" height="78" rx="3" fill="url(#binBar)" />
          <rect x="130" y="54" width="22" height="96" rx="3" fill="url(#binBar)" />
          <rect x="178" y="68" width="22" height="82" rx="3" fill="url(#binBar)" />
          <rect x="226" y="34" width="22" height="116" rx="3" fill="url(#binBar)" />
          <rect x="274" y="48" width="22" height="102" rx="3" fill="url(#binBar)" />
          <polyline
            points="45,86 93,64 141,46 189,60 237,26 285,40"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="45" cy="86" r="4.5" fill="#38bdf8" />
          <circle cx="141" cy="46" r="4.5" fill="#38bdf8" />
          <circle cx="237" cy="26" r="5" fill="#f5cc2e" />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
      </div>
    );
  }

  const paletteBySport: Record<string, { from: string; to: string; accent: string }> = {
    greyhound: { from: '#231f16', to: '#0f172a', accent: '#f5cc2e' },
    baseball: { from: '#172554', to: '#111827', accent: '#fb923c' },
    basketball: { from: '#291709', to: '#141210', accent: '#f97316' },
    casino: { from: '#2d1215', to: '#140c0e', accent: '#f5cc2e' },
    fantasy: { from: '#0c233c', to: '#0f172a', accent: '#38bdf8' },
  };
  const pal = paletteBySport[sport] || { from: '#1e293b', to: '#0f172a', accent: '#f5cc2e' };

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${pal.from} 0%, ${pal.to} 100%)` }}
    >
      <svg viewBox="0 0 320 160" className="w-full h-full opacity-55" aria-hidden="true">
        <circle cx="255" cy="52" r="56" fill="none" stroke={pal.accent} strokeWidth="2" strokeOpacity="0.45" />
        <circle cx="255" cy="52" r="32" fill="none" stroke={pal.accent} strokeWidth="1.5" strokeOpacity="0.3" />
        <path
          d="M20 140 Q120 75 215 110 T310 55"
          fill="none"
          stroke={pal.accent}
          strokeWidth="2.5"
          strokeOpacity="0.5"
        />
        {sport === 'basketball' && (
          <g stroke={pal.accent} strokeWidth="2" fill="none" opacity="0.65">
            <circle cx="240" cy="65" r="28" />
            <path d="M212 65 H268 M240 37 V93 M220 45 Q240 65 220 85 M260 45 Q240 65 260 85" />
          </g>
        )}
        {sport === 'baseball' && (
          <g stroke={pal.accent} strokeWidth="2" fill="none" opacity="0.65">
            <polygon points="240,28 274,62 240,96 206,62" />
            <circle cx="240" cy="62" r="10" />
          </g>
        )}
        {sport === 'greyhound' && (
          <g stroke={pal.accent} strokeWidth="2" fill="none" opacity="0.65">
            <rect x="195" y="42" width="90" height="44" rx="22" />
            <line x1="210" y1="64" x2="270" y2="64" strokeDasharray="6 4" />
          </g>
        )}
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
    </div>
  );
};
