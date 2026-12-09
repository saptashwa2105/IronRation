import React from 'react';

export default function ShieldEmblem({ 
  className = "w-12 h-12", 
  animated = false,
  role,
  'aria-label': ariaLabel,
  'aria-hidden': ariaHidden,
  ...props 
}) {
  return (
    <div 
      className={`relative inline-flex items-center justify-center ${className}`}
      role={role}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden}
      {...props}
    >
      <svg 
        viewBox="0 0 200 220" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className={`w-full h-full drop-shadow-md ${animated ? 'hover:scale-105 transition-transform duration-300' : ''}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="shieldPlates" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="35%" stopColor="#7c3aed" />
            <stop offset="85%" stopColor="#581c87" />
            <stop offset="100%" stopColor="#3b0764" />
          </linearGradient>

          <linearGradient id="metallicOrange" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fed7aa" />
            <stop offset="25%" stopColor="#fb923c" />
            <stop offset="65%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#9a3412" />
          </linearGradient>

          <linearGradient id="ironPlateLeft" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
          </linearGradient>

          <linearGradient id="innerChamber" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          <filter id="coreGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feColorMatrix type="matrix" values="
              1 0 0 0 0.91
              0 1 0 0 0.35
              0 0 1 0 0.05
              0 0 0 1 0" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="ambientPurpleGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="12" result="blur" />
            <feColorMatrix type="matrix" values="
              0 0 0 0 0.48
              0 0 0 0 0.22
              0 0 0 0 0.93
              0 0 0 0.35 0" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ambient Back Glow */}
        <path 
          d="M100 12 L176 42 L160 144 L100 208 L40 144 L24 42 Z" 
          fill="#8b5cf6" 
          opacity="0.15" 
          filter="url(#ambientPurpleGlow)"
        />

        {/* Outer Heavy Steel Shield Hull */}
        <path 
          d="M100 10 L180 40 L164 146 L100 210 L36 146 L20 40 Z" 
          fill="url(#shieldPlates)" 
          stroke="#c4b5fd" 
          strokeWidth="3.5" 
          strokeLinejoin="round"
        />

        {/* Beveled Iron Facet (Left Light Highlight) */}
        <path 
          d="M100 12 L38 41 L52 144 L100 207 Z" 
          fill="url(#ironPlateLeft)" 
        />

        {/* Inner Armor Plate */}
        <path 
          d="M100 28 L160 52 L146 136 L100 188 L54 136 L40 52 Z" 
          fill="url(#innerChamber)" 
          stroke="#8b5cf6" 
          strokeWidth="2"
        />

        {/* Secondary Inner Rim */}
        <path 
          d="M100 40 L145 60 L134 126 L100 168 L66 126 L55 60 Z" 
          fill="#090d16" 
          stroke="#ea580c" 
          strokeWidth="1.2" 
          strokeDasharray="4 2"
        />

        {/* Tactical Cross Grid Accent */}
        <line x1="100" y1="42" x2="100" y2="166" stroke="#7c3aed" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="68" y1="100" x2="132" y2="100" stroke="#7c3aed" strokeWidth="1" strokeOpacity="0.4" />

        {/* Center Flame & Lightning Reactor (Metallic Orange Core) */}
        <g filter="url(#coreGlow)">
          {/* Main Tactical Bolt */}
          <path 
            d="M102 48 L122 92 L100 98 L114 148 L76 100 L96 94 Z" 
            fill="url(#metallicOrange)" 
          />
          {/* Internal Hotspot */}
          <path 
            d="M100 62 L112 90 L99 94 L106 126 L86 98 L98 94 Z" 
            fill="#ffedd5" 
            opacity="0.8"
          />
        </g>

        {/* Tactical Hex Bolts */}
        <circle cx="100" cy="22" r="3" fill="#ea580c" stroke="#fed7aa" strokeWidth="0.8" />
        <circle cx="168" cy="46" r="3" fill="#c4b5fd" />
        <circle cx="32" cy="46" r="3" fill="#c4b5fd" />
        <circle cx="152" cy="140" r="3" fill="#c4b5fd" />
        <circle cx="48" cy="140" r="3" fill="#c4b5fd" />
        <circle cx="100" cy="198" r="3" fill="#ea580c" stroke="#fed7aa" strokeWidth="0.8" />
      </svg>
    </div>
  );
}
