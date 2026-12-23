import React from 'react';

interface NoirCutLogoProps {
  className?: string;
}

export default function NoirCutLogo({ className = 'w-24 h-24 text-[#D8BFA0]' }: NoirCutLogoProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="42" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.45" />
      <path
        d="M32 64V32L64 64V32"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 26L70 70"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
    </svg>
  );
}
