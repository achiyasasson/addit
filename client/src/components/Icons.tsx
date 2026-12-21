// Uniform Stroke SVG Icon Set (20px / 24px, 1.75px stroke — zero emojis used as UI icons)
import React from 'react';

interface IconProps {
  name: string;
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="64" height="64" rx="16" fill="#0E2A47" />
      <path d="M12 18h6.5l5.5 23h21l4.5-16H21" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="49" r="3.2" fill="#FFFFFF" />
      <circle cx="43" cy="49" r="3.2" fill="#FFFFFF" />
      <circle cx="47" cy="41" r="11" fill="#1F6A4F" stroke="#0E2A47" strokeWidth="2.5" />
      <path d="M47 35.5v11M41.5 41h11" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function Icon({ name, size = 20, className = '' }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `icon ${className}`.trim(),
    'aria-hidden': true,
  };

  switch (name) {
    case 'cart':
      return (
        <svg {...common}>
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="18" cy="20" r="1.5" />
          <path d="M2.5 4h2.8l2.5 11.5a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.45-1.15L21 7.5H6.2" />
        </svg>
      );
    case 'tasks':
      return (
        <svg {...common}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
          <path d="M8 10l2 2 4-4" />
          <path d="M8 15h8" />
        </svg>
      );
    case 'prices':
      return (
        <svg {...common}>
          <path d="M4 19V9" />
          <path d="M10 19V5" />
          <path d="M16 19v-7" />
          <path d="M22 19V11" />
          <path d="M2 19h20" />
        </svg>
      );
    case 'receipt':
      return (
        <svg {...common}>
          <path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3z" />
          <path d="M9 9h6" />
          <path d="M9 13h6" />
          <path d="M9 16.5h3.5" />
        </svg>
      );
    case 'bot':
      return (
        <svg {...common}>
          <rect x="4" y="8" width="16" height="12" rx="3" />
          <path d="M12 4v4" />
          <circle cx="12" cy="3.5" r="1" />
          <circle cx="9.2" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <path d="M9.5 17h5" />
          <path d="M2 13h2M20 13h2" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg {...common}>
          <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z" />
          <path d="M19 3v3M17.5 4.5h3" />
          <path d="M5 17v3M3.5 18.5h3" />
        </svg>
      );
    case 'rows':
      return (
        <svg {...common}>
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      );
    case 'tiles':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'minus':
      return (
        <svg {...common}>
          <path d="M5 12h14" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.8-3.8" />
        </svg>
      );
    case 'share':
      return (
        <svg {...common}>
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="M8.3 13.2l7.4 4.5M15.7 6.3l-7.4 4.5" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5" />
          <circle cx="17" cy="9" r="2.2" />
          <path d="M17.5 14c2.1.4 3.5 1.8 3.5 4.5" />
        </svg>
      );
    case 'barcode':
      return (
        <svg {...common}>
          <path d="M4 6v12M7.5 6v12M11 6v12M13.5 6v12M17 6v12M20 6v12" />
        </svg>
      );
    case 'recipe':
      return (
        <svg {...common}>
          <path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 1-2-2V4z" />
          <path d="M9 9h6M9 13h6M9 17h3" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7" />
          <path d="M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7" />
          <path d="M10 11v6M14 11v6" />
        </svg>
      );
    case 'undo':
      return (
        <svg {...common}>
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8L12 3.5z" />
        </svg>
      );
    case 'star-filled':
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8L12 3.5z" />
        </svg>
      );
    case 'tag':
      return (
        <svg {...common}>
          <path d="M20 13l-7 7-9-9V4h7l9 9z" />
          <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M8 3v4M16 3v4M3.5 10h17" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 3h9A1.5 1.5 0 0 1 14.5 4.5V5" />
        </svg>
      );
    case 'key':
      return (
        <svg {...common}>
          <circle cx="8.5" cy="14.5" r="4" />
          <path d="M11.5 11.5L20 3" />
          <path d="M16.5 6.5l2.5 2.5" />
          <path d="M18.5 4.5l2 2" />
        </svg>
      );
    case 'webhook':
      return (
        <svg {...common}>
          <circle cx="12" cy="5.5" r="2.5" />
          <circle cx="6" cy="17.5" r="2.5" />
          <circle cx="18" cy="17.5" r="2.5" />
          <path d="M10.5 7.5L7.5 15M13.5 7.5l3 7.5M8.5 17.5h7" />
        </svg>
      );
    case 'terminal':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M7.5 9.5l3 2.5-3 2.5" />
          <path d="M12.5 15h4" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.5 12h-2M21.5 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M20 14.5A8 8 0 0 1 9.5 4 7.5 7.5 0 1 0 20 14.5z" />
        </svg>
      );
    case 'globe':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17" />
        </svg>
      );
    case 'chevron-down':
      return (
        <svg {...common}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      );
    case 'chevron-left':
      return (
        <svg {...common}>
          <path d="M15 6l-6 6 6 6" />
        </svg>
      );
    case 'chevron-right':
      return (
        <svg {...common}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      );
    case 'cloud-check':
      return (
        <svg {...common}>
          <path d="M7 18h10.5a3.5 3.5 0 0 0 .5-6.96A5.5 5.5 0 0 0 7.2 9.4 3.8 3.8 0 0 0 7 18z" />
          <path d="M9.5 13.5l1.8 1.8 3.5-3.5" />
        </svg>
      );
    case 'more-vertical':
      return (
        <svg {...common}>
          <circle cx="12" cy="5.5" r="1.25" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
          <circle cx="12" cy="18.5" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 11v5" />
          <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...common}>
          <path d="M18 15H6c1.2-1.2 1.8-2.5 1.8-5a4.2 4.2 0 1 1 8.4 0c0 2.5.6 3.8 1.8 5z" />
          <path d="M10 18a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'map-pin':
      return (
        <svg {...common}>
          <path d="M12 20.5s-6.5-5.2-6.5-10a6.5 6.5 0 1 1 13 0c0 4.8-6.5 10-6.5 10z" />
          <circle cx="12" cy="10.5" r="2.2" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...common}>
          <path d="M4 20h4.2L19 9.2 14.8 5 4 15.8V20z" />
          <path d="M13 6.8l4.2 4.2" />
        </svg>
      );
    case 'basket':
      return (
        <svg {...common}>
          <path d="M5 10h14l-1.4 8.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5 10z" />
          <path d="M8.5 10L11 5M15.5 10L13 5" />
          <path d="M9.5 14v3M12 14v3M14.5 14v3" />
        </svg>
      );
    case 'grip':
      return (
        <svg {...common}>
          <circle cx="9" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="9" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="9" cy="18" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case 'send':
      return (
        <svg {...common}>
          <path d="M21 3L10 14" />
          <path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      );
    case 'camera':
      return (
        <svg {...common}>
          <path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9z" />
          <circle cx="12" cy="13" r="3.2" />
        </svg>
      );
    case 'checklist':
      return (
        <svg {...common}>
          <path d="M4 7l2 2 3.5-3.5M12.5 7H20" />
          <path d="M4 13l2 2 3.5-3.5M12.5 13H20" />
          <path d="M4 19l2 2 3.5-3.5M12.5 19H20" />
        </svg>
      );
    case 'leaf':
      return (
        <svg {...common}>
          <path d="M19 5c-7 0-13 4-13 13 0 1 0 1 1 1 9 0 12-6 12-14z" />
          <path d="M6 19l6-6" />
        </svg>
      );
    case 'milk':
      return (
        <svg {...common}>
          <path d="M9 3h6v3l2 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2-3V3z" />
          <path d="M7 12h10" />
        </svg>
      );
    case 'bread':
      return (
        <svg {...common}>
          <path d="M5 10a5 5 0 0 1 2-9h10a5 5 0 0 1 2 9v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8z" />
        </svg>
      );
    case 'beef':
      return (
        <svg {...common}>
          <path d="M12 4c5 0 8 3 8 7.5S16.5 19 11 19c-4.5 0-7-2.5-7-6.5S7.5 4 12 4z" />
          <circle cx="13.5" cy="10.5" r="2" />
        </svg>
      );
    case 'wheat':
      return (
        <svg {...common}>
          <path d="M12 20V4" />
          <path d="M12 10c-3 0-5-2-5-4 3 0 5 2 5 4zM12 10c3 0 5-2 5-4-3 0-5 2-5 4z" />
          <path d="M12 15c-3 0-5-2-5-4 3 0 5 2 5 4zM12 15c3 0 5-2 5-4-3 0-5 2-5 4z" />
        </svg>
      );
    case 'jar':
      return (
        <svg {...common}>
          <path d="M8 4h8M7 7h10a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a2 2 0 0 1 2-2z" />
          <path d="M8 12h8" />
        </svg>
      );
    case 'cup':
      return (
        <svg {...common}>
          <path d="M5 7h11v7a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V7z" />
          <path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2" />
        </svg>
      );
    case 'snowflake':
      return (
        <svg {...common}>
          <path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9" />
        </svg>
      );
    case 'cookie':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="9.5" cy="9.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="11" cy="15" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'arrow-right':
      return (
        <svg {...common}>
          <path d="M5 12h14" />
          <path d="M13 6l6 6-6 6" />
        </svg>
      );
    case 'arrow-left':
      return (
        <svg {...common}>
          <path d="M19 12H5" />
          <path d="M11 6l-6 6 6 6" />
        </svg>
      );
    case 'double-check':
      return (
        <svg {...common}>
          <path d="M3 13l4.2 4.2L15.5 8" />
          <path d="M11.5 17.2L20.5 8" />
        </svg>
      );
    case 'list-bullets':
      return (
        <svg {...common}>
          <circle cx="5" cy="7" r="1" fill="currentColor" stroke="none" />
          <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="5" cy="17" r="1" fill="currentColor" stroke="none" />
          <path d="M9 7h11M9 12h11M9 17h11" />
        </svg>
      );
    case 'grid-4':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
        </svg>
      );
    case 'settings-sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2L18 18M18 6l-1.8 1.8M7.8 16.2L6 18" />
        </svg>
      );
    case 'help-circle':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 2.2-2.4 3.7" />
          <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'sparkle-4':
      return (
        <svg {...common}>
          <path d="M12 4.5l1.9 5.6L19.5 12l-5.6 1.9L12 19.5l-1.9-5.6L4.5 12l5.6-1.9L12 4.5z" />
        </svg>
      );
    case 'sort-arrows':
      return (
        <svg {...common}>
          <path d="M4.5 13l2.2-2.5L9 13" />
          <path d="M12.5 7v10M12.5 17l-2-2M12.5 17l2-2" />
          <path d="M17.5 17V7M17.5 7l-2 2M17.5 7l2 2" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path d="M12 20s-7.5-4.5-7.5-10a4.3 4.3 0 0 1 7.5-2.8A4.3 4.3 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5v-9z" />
          <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
        </svg>
      );
  }
}
