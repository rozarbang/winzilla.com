import React from 'react';

interface WinzillLogoProps {
  compact?: boolean;
  mobileResponsive?: boolean;
}

export const WinzillLogo: React.FC<WinzillLogoProps> = ({
  compact = false,
  mobileResponsive = false,
}) => {
  return (
    <span className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={compact ? 22 : 26}
        height={compact ? 22 : 26}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 ${
          mobileResponsive ? 'w-[18px] h-[18px] min-[390px]:w-[22px] min-[390px]:h-[22px] sm:w-[26px] sm:h-[26px]' : ''
        }`}
      >
        <path
          d="M16 3L19.5 10.5L27 7.5L23.5 19H8.5L5 7.5L12.5 10.5L16 3Z"
          fill="#f5cc2e"
          stroke="#2563eb"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="8.5" y="21.5" width="15" height="3.5" rx="1.5" fill="#38bdf8" />
        <path d="M16 25V29" stroke="#f5cc2e" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span
        className={`font-display font-extrabold tracking-tight leading-none ${
          compact
            ? 'text-base'
            : mobileResponsive
            ? 'text-[11.5px] min-[390px]:text-[13.5px] sm:text-xl'
            : 'text-lg sm:text-xl'
        }`}
      >
        <span className="text-[#38bdf8]">WINZILLA</span>
        <span className="text-[#f5cc2e] ml-0.5 sm:ml-1">BOOK</span>
      </span>
    </span>
  );
};
