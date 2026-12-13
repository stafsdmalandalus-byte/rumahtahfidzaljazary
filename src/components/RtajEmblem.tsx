import { useState } from 'react';

interface RtajEmblemProps {
  className?: string;
}

export const RTAJ_LOGO_SRC = '/assets/aistudio/Logo_Full_Color_d530a31c.png';

export function RtajEmblem({ className = 'w-9 h-9' }: RtajEmblemProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="M14 23V17.5L20 14L26 17.5V23"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={RTAJ_LOGO_SRC}
      alt="Logo Rumah Tahfizh Al Jazary"
      onError={() => setImgError(true)}
      className={`${className} object-contain`}
    />
  );
}
