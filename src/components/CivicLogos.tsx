import React, { useState } from 'react';
import { motion } from 'motion/react';

export const KARNATAKA_EMBLEM_SRC = '/src/assets/images/karnataka_mahanagara_palike_1796062947881.jpg';
const SWACHH_NAGAR_LOGO_SRC = '/src/assets/images/swachh_nagar_logo_1796061087187.jpg';

export function SwachhNagarAppIcon({
  size = 40,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <motion.span
      whileHover={{ scale: 1.08, y: -2 }}
      whileTap={{ scale: 1.18, y: -5 }}
      transition={{ type: 'spring', stiffness: 480, damping: 20 }}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-xl bg-white border border-[#B9375E]/25 shadow-sm overflow-hidden shrink-0 ${className}`}
    >
      {!imgFailed ? (
        <img
          src={SWACHH_NAGAR_LOGO_SRC}
          alt="Swachh Nagar CleanCity App Logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        <svg
          width={size * 0.8}
          height={size * 0.8}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Swachh Nagar App Icon"
        >
          <path
            d="M32 6L10 15v16c0 14.5 9.4 25.4 22 29 12.6-3.6 22-14.5 22-29V15L32 6Z"
            fill="#B9375E"
          />
          <path d="M21 36V25h6v-5h10v7h6v9H21Z" fill="#FFFFFF" />
          <path
            d="M32 45c5-4 8-8 8-13-4 0-7 2-8 6-1-4-4-6-8-6 0 5 3 9 8 13Z"
            fill="#10B981"
          />
        </svg>
      )}
    </motion.span>
  );
}

/**
 * Original Government of Karnataka Logo with "ಮಹಾನಗರ ಪಾಲಿಕೆ" (Mahanagara Palike) embedded inside the icon itself.
 */
export function KarnatakaNagaraSabeLogo({
  size = 56,
  className = '',
}: {
  size?: number;
  lightText?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <motion.span
      whileHover={{ scale: 1.06, y: -2 }}
      whileTap={{ scale: 1.14, y: -5 }}
      transition={{ type: 'spring', stiffness: 460, damping: 22 }}
      style={{ width: size, height: size }}
      title="Government of Karnataka · ಮಹಾನಗರ ಪಾಲಿಕೆ"
      className={`inline-flex items-center justify-center rounded-xl bg-white border border-red-600/25 shadow-sm overflow-hidden shrink-0 select-none ${className}`}
    >
      {!imgFailed ? (
        <img
          src={KARNATAKA_EMBLEM_SRC}
          alt="Government of Karnataka ಮಹಾನಗರ ಪಾಲಿಕೆ Logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        <svg
          width={size * 0.9}
          height={size * 0.9}
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Government of Karnataka ಮಹಾನಗರ ಪಾಲಿಕೆ"
        >
          <circle cx="40" cy="40" r="36" fill="#FFFFFF" stroke="#B9375E" strokeWidth="2.5" />
          <path d="M32 24h16v18c0 5-4 9-8 11-4-2-8-6-8-11V24Z" fill="#DC2626" stroke="#1E40AF" strokeWidth="2" />
          <circle cx="40" cy="14" r="5" fill="#D97706" />
          <text
            x="40"
            y="68"
            textAnchor="middle"
            fill="#B9375E"
            fontSize="7"
            fontWeight="bold"
          >
            ಮಹಾನಗರ ಪಾಲಿಕೆ
          </text>
        </svg>
      )}
    </motion.span>
  );
}

export function KarnatakaStateLogo({
  size = 56,
  className = '',
}: {
  size?: number;
  showLabel?: boolean;
  lightText?: boolean;
  className?: string;
}) {
  return <KarnatakaNagaraSabeLogo size={size} className={className} />;
}
