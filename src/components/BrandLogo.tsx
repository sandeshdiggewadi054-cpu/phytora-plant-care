import React, { useState } from 'react';
import { Sprout } from 'lucide-react';

export function PhytoraLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#1B4332" />
      {/* Leaf silhouette */}
      <path
        d="M26.5 9.5C18.5 9.5 11.5 13.8 10.2 21.8C9.9 23.6 10.6 25.3 11.8 26.2C13.1 27.1 15 27.4 17 26.8C23.8 24.8 26.8 17.8 26.5 9.5Z"
        fill="#52B788"
        fillOpacity="0.32"
        stroke="#A7DFC0"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Leaf midrib */}
      <path
        d="M11.2 25.8C15.5 21.4 20.1 16.6 24.8 11.5"
        stroke="#D8F3DC"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Integrated water droplet */}
      <path
        d="M23.5 18.2C23.5 18.2 20 22.1 20 24.3C20 26.2 21.6 27.8 23.5 27.8C25.4 27.8 27 26.2 27 24.3C27 22.1 23.5 18.2 23.5 18.2Z"
        fill="#FFFFFF"
        stroke="#1B4332"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const GreenCareLogo = PhytoraLogo;

interface PlantImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function PlantImage({ src, alt, className = 'w-full h-full object-cover' }: PlantImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#16211b] via-[#0d120f] to-[#1b4332]/50 flex flex-col items-center justify-center p-4 text-center">
        <Sprout className="w-8 h-8 text-[#52b788] mb-1.5" strokeWidth={1.6} />
        <span className="text-xs font-medium text-[#e0e7e1] line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
