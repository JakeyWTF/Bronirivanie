export function ChasPikLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconSize = size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';
  const textSize = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 40 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconSize}
        aria-hidden="true"
      >
        <path
          d="M4 22C8 14 10 8 11 19C12 27 16 10 19 6C21 3 19 25 22 25C25 25 29 13 33 13C36 13 37 17 34 21C31 25 25 23 23 19"
          stroke="#10B981"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5 17C10 22 14 24 16 14C18 6 22 26 26 22C29 19 32 10 35 12"
          stroke="#FF6B1A"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.92"
        />
      </svg>
      <span className={`font-extrabold tracking-tight leading-none ${textSize}`}>
        <span className="text-[#10B981]">Час</span>
        <span className="text-[#FF6B1A]">Пик</span>
      </span>
    </span>
  );
}
