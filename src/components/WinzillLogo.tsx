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
    <span className="inline-flex items-center shrink-0 select-none">
      <img
        src="/assets/winzilla-logo-transparent.png"
        alt="WINZILLA BOOK"
        className={`w-auto object-contain bg-transparent drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${
          compact
            ? 'h-8 sm:h-9'
            : mobileResponsive
            ? 'h-8 min-[390px]:h-9 sm:h-11'
            : 'h-9 sm:h-11'
        }`}
      />
    </span>
  );
};
