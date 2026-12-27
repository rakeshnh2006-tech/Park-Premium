import React from 'react';

interface ParkSmartLogoProps {
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
  className?: string;
}

/**
 * Reusable ParkSmart logo mark & wordmark.
 * Placeholder vector brand mark matching ParkSmart's #171717 + #FF7900 identity.
 */
export const ParkSmartLogo: React.FC<ParkSmartLogoProps> = ({
  showTagline = false,
  size = 'md',
  tone = 'dark',
  className = '',
}) => {
  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-[16px]' : size === 'lg' ? 'text-[22px]' : 'text-[18px]';
  const wordColor = tone === 'light' ? 'text-white' : 'text-[#171717]';
  const tagColor = tone === 'light' ? 'text-neutral-400' : 'text-[#737373]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${iconDim} relative flex shrink-0 items-center justify-center rounded-xl bg-[#171717] shadow-xs ring-1 ring-black/10`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" className="h-full w-full" fill="none">
          <path
            d="M11.5 26V10H19.1C23 10 25.6 12.2 25.6 15.8C25.6 19.3 23 21.6 19.1 21.6H15.8V26H11.5ZM15.8 18H18.7C20.4 18 21.4 17.1 21.4 15.8C21.4 14.4 20.4 13.5 18.7 13.5H15.8V18Z"
            fill="#FFFFFF"
          />
          <circle cx="26.5" cy="24.5" r="3" fill="#FF7900" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-[-0.03em] ${wordColor}`}>
          Park<span className="text-[#FF7900]">Smart</span>
        </span>
        {showTagline && (
          <span className={`mt-1 text-[10.5px] font-medium tracking-[0.01em] ${tagColor}`}>
            Find. Reserve. Park. Smartly.
          </span>
        )}
      </span>
    </span>
  );
};
