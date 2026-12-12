import React from 'react';

export function BlueTick({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-label="Verified"
      role="img"
      className={`inline-block shrink-0 align-middle ${className}`}
    >
      <path
        d="M34.32 14.07A6.4 6.4 0 0 1 34.32 25.93A6.4 6.4 0 0 1 25.93 34.32A6.4 6.4 0 0 1 14.07 34.32A6.4 6.4 0 0 1 5.68 25.93A6.4 6.4 0 0 1 5.68 14.07A6.4 6.4 0 0 1 14.07 5.68A6.4 6.4 0 0 1 25.93 5.68A6.4 6.4 0 0 1 34.32 14.07Z"
        fill="#0095F6"
      />
      <path
        d="M14.2 20.4L18.0 24.2L26.2 15.8"
        stroke="#FFFFFF"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function InstagramReelsIcon({
  active = false,
  className = 'w-6 h-6',
}: {
  active?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M3.2 8.2H20.8"
        stroke={active ? '#000000' : 'currentColor'}
        strokeWidth="1.8"
      />
      <path
        d="M8.5 3.2L10.8 8.2M14.2 3.2L16.5 8.2"
        stroke={active ? '#000000' : 'currentColor'}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M10.4 11.4L15.3 14.25L10.4 17.1V11.4Z"
        fill={active ? '#000000' : 'none'}
        stroke={active ? '#000000' : 'currentColor'}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function formatInstagramCount(count: number): string {
  if (count >= 1000000) {
    const m = count / 1000000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (count >= 10000) {
    const k = count / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  return count.toLocaleString();
}

export function Avatar({
  src,
  username,
  size = 'md',
  hasStory = false,
  showAddBadge = false,
  onClick,
}: {
  src?: string;
  username: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  hasStory?: boolean;
  showAddBadge?: boolean;
  onClick?: () => void;
}) {
  const sizeMap = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-[68px] h-[68px] text-base',
    xl: 'w-[86px] h-[86px] md:w-36 md:h-36 text-2xl md:text-4xl',
  };

  const ringPadding = size === 'xl' ? 'p-[3px]' : 'p-[2.5px]';
  const initial = (username || 'R').charAt(0).toUpperCase();

  const inner = (
    <div
      className={`${sizeMap[size]} rounded-full overflow-hidden bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center font-semibold text-neutral-700 dark:text-neutral-200 select-none shrink-0 border-2 border-white dark:border-black`}
    >
      {src ? (
        <img
          src={src}
          alt={username}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );

  const wrapped = hasStory ? (
    <div className={`rounded-full bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#962FBF] ${ringPadding} shrink-0`}>
      {inner}
    </div>
  ) : (
    inner
  );

  const badge = showAddBadge ? (
    <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-black border-[2.5px] border-white dark:border-black flex items-center justify-center text-sm font-bold leading-none">
      +
    </span>
  ) : null;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="relative rounded-full shrink-0 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-sky-500"
        aria-label={`View ${username}`}
      >
        {wrapped}
        {badge}
      </button>
    );
  }

  return (
    <div className="relative shrink-0">
      {wrapped}
      {badge}
    </div>
  );
}
