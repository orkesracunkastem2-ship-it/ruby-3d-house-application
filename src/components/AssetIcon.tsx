import React from "react";

export function AssetIcon({ type, size = 34 }: { type: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 40 40",
    fill: "none",
  };

  switch (type) {
    case "sofa":
      return (
        <svg {...common}>
          <rect x="5" y="14" width="30" height="14" rx="4" fill="#D6C8B4" stroke="#7C6A55" strokeWidth="1.6" />
          <rect x="3" y="17" width="6" height="14" rx="2.5" fill="#B9A58D" stroke="#7C6A55" strokeWidth="1.4" />
          <rect x="31" y="17" width="6" height="14" rx="2.5" fill="#B9A58D" stroke="#7C6A55" strokeWidth="1.4" />
          <rect x="9" y="22" width="22" height="7" rx="2" fill="#E9DFD0" stroke="#7C6A55" strokeWidth="1.2" />
          <path d="M20 22V29" stroke="#7C6A55" strokeWidth="1.2" />
          <path d="M7 31V34M33 31V34" stroke="#3B332B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "armchair":
      return (
        <svg {...common}>
          <rect x="8" y="13" width="24" height="15" rx="4" fill="#B4C2D4" stroke="#52657E" strokeWidth="1.6" />
          <rect x="5" y="17" width="6" height="14" rx="2.5" fill="#8FA2BA" stroke="#52657E" strokeWidth="1.4" />
          <rect x="29" y="17" width="6" height="14" rx="2.5" fill="#8FA2BA" stroke="#52657E" strokeWidth="1.4" />
          <rect x="10" y="22" width="20" height="7" rx="2" fill="#E2E9F2" stroke="#52657E" strokeWidth="1.2" />
          <path d="M9 31V34M31 31V34" stroke="#3B3F46" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "table":
      return (
        <svg {...common}>
          <rect x="5" y="14" width="30" height="5" rx="1.5" fill="#C79A6C" stroke="#6E4B2A" strokeWidth="1.5" />
          <path d="M9 19V33M31 19V33" stroke="#7B5532" strokeWidth="3" strokeLinecap="round" />
          <path d="M10 26H30" stroke="#9C7147" strokeWidth="2" />
        </svg>
      );
    case "tv":
      return (
        <svg {...common}>
          <rect x="7" y="5" width="26" height="16" rx="1.8" fill="#1F2937" stroke="#111827" strokeWidth="1.5" />
          <rect x="9" y="7" width="22" height="12" fill="#3E5C76" />
          <path d="M17 21H23L25 24H15L17 21Z" fill="#475569" />
          <rect x="4" y="25" width="32" height="8" rx="2" fill="#A47850" stroke="#5C4026" strokeWidth="1.4" />
          <path d="M20 26V33" stroke="#5C4026" strokeWidth="1.2" />
        </svg>
      );
    case "dining":
      return (
        <svg {...common}>
          <rect x="6" y="15" width="28" height="4.5" rx="1.5" fill="#C99B69" stroke="#6E4B2A" strokeWidth="1.4" />
          <path d="M10 19.5V32M30 19.5V32" stroke="#7B5532" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M4 22H9M31 22H36" stroke="#8B6647" strokeWidth="2.5" />
        </svg>
      );
    case "chair":
      return (
        <svg {...common}>
          <path d="M12 5V20M28 5V20" stroke="#6E4B2A" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="11" y="6" width="18" height="5" rx="1.5" fill="#C79A6C" stroke="#6E4B2A" strokeWidth="1.3" />
          <rect x="9" y="19" width="22" height="4.5" rx="1.5" fill="#C79A6C" stroke="#6E4B2A" strokeWidth="1.4" />
          <path d="M11 23.5V34M29 23.5V34" stroke="#6E4B2A" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "shelf":
      return (
        <svg {...common}>
          <rect x="7" y="4" width="26" height="32" rx="2" fill="#EFE3D2" stroke="#7B5532" strokeWidth="2" />
          <path d="M8 12H32M8 20H32M8 28H32" stroke="#7B5532" strokeWidth="2" />
          <rect x="10" y="6" width="4" height="6" fill="#D9776A" />
          <rect x="15" y="14" width="5" height="6" fill="#4B8FD8" />
          <rect x="22" y="22" width="5" height="6" fill="#73A865" />
        </svg>
      );
    case "bed":
      return (
        <svg {...common}>
          <rect x="5" y="5" width="30" height="30" rx="3" fill="#A9825C" stroke="#5F4227" strokeWidth="1.6" />
          <rect x="7" y="8" width="26" height="24" rx="2" fill="#F4F3EF" />
          <rect x="9" y="9" width="22" height="6" rx="2" fill="#FFFFFF" stroke="#CBD5E1" />
          <rect x="7" y="17" width="26" height="15" rx="1.5" fill="#7FA3D4" />
          <path d="M7 22H33" stroke="#6087BA" strokeWidth="1.3" />
        </svg>
      );
    case "wardrobe":
      return (
        <svg {...common}>
          <rect x="8" y="3" width="24" height="33" rx="2" fill="#B08B67" stroke="#5F4329" strokeWidth="1.7" />
          <path d="M20 4V35" stroke="#5F4329" strokeWidth="1.5" />
          <rect x="16.5" y="16" width="2.2" height="8" rx="1" fill="#E2E8F0" />
          <rect x="21.3" y="16" width="2.2" height="8" rx="1" fill="#E2E8F0" />
        </svg>
      );
    case "mirror":
      return (
        <svg {...common}>
          <rect x="11" y="3" width="18" height="20" rx="3" fill="#C8A97E" stroke="#6E4B2A" strokeWidth="1.5" />
          <rect x="14" y="6" width="12" height="14" rx="1.5" fill="#BFE0EE" />
          <rect x="6" y="25" width="28" height="4.5" rx="1" fill="#C79A6C" stroke="#6E4B2A" strokeWidth="1.3" />
          <path d="M9 29.5V36M31 29.5V36" stroke="#6E4B2A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "stove":
      return (
        <svg {...common}>
          <rect x="4" y="18" width="32" height="15" rx="2" fill="#D5D8DC" stroke="#4B5563" strokeWidth="1.5" />
          <rect x="4" y="16" width="32" height="4" rx="1" fill="#5B626C" />
          <circle cx="13" cy="10" r="5" fill="#2C3036" />
          <circle cx="27" cy="10" r="5" fill="#2C3036" />
          <circle cx="13" cy="10" r="2.5" fill="#525B66" />
          <circle cx="27" cy="10" r="2.5" fill="#525B66" />
        </svg>
      );
    case "fridge":
      return (
        <svg {...common}>
          <rect x="10" y="3" width="20" height="33" rx="3" fill="#EFF2F5" stroke="#5B6470" strokeWidth="1.6" />
          <path d="M10 12H30" stroke="#5B6470" strokeWidth="1.4" />
          <rect x="25.5" y="5.5" width="2.2" height="5" rx="1" fill="#94A3B8" />
          <rect x="25.5" y="15" width="2.2" height="9" rx="1" fill="#94A3B8" />
        </svg>
      );
    case "dispenser":
      return (
        <svg {...common}>
          <path d="M13 13C13 8 15 5 20 5C25 5 27 8 27 13L26 17H14L13 13Z" fill="#7CC4F5" stroke="#2B6B9B" strokeWidth="1.3" />
          <rect x="11" y="17" width="18" height="19" rx="2.5" fill="#F3F5F7" stroke="#64748B" strokeWidth="1.5" />
          <rect x="14" y="22" width="12" height="7" rx="1" fill="#CBD5E1" />
          <circle cx="17" cy="20.5" r="1.4" fill="#2563EB" />
          <circle cx="23" cy="20.5" r="1.4" fill="#DC2626" />
        </svg>
      );
    case "washer":
      return (
        <svg {...common}>
          <rect x="7" y="5" width="26" height="30" rx="3" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.6" />
          <rect x="9" y="8" width="22" height="5" rx="1.2" fill="#CBD5E1" />
          <circle cx="20" cy="23" r="8" fill="#D8DFE8" stroke="#475569" strokeWidth="1.6" />
          <circle cx="20" cy="23" r="4.5" fill="#475569" />
        </svg>
      );
    case "tub":
      return (
        <svg {...common}>
          <path d="M7 14H33L30 33H10L7 14Z" fill="#7FB3D5" stroke="#2E6287" strokeWidth="1.6" />
          <ellipse cx="20" cy="14" rx="13" ry="4" fill="#CBE6F7" stroke="#2E6287" strokeWidth="1.4" />
        </svg>
      );
    case "motor":
      return (
        <svg {...common}>
          <circle cx="10" cy="28" r="6" fill="#1E293B" />
          <circle cx="10" cy="28" r="2.8" fill="#94A3B8" />
          <circle cx="30" cy="28" r="6" fill="#1E293B" />
          <circle cx="30" cy="28" r="2.8" fill="#94A3B8" />
          <path d="M10 26L18 19H26L31 14V26H16L10 26Z" fill="#475569" stroke="#1E293B" strokeWidth="1.4" />
          <path d="M27 14L31 7H34" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="15" y="15" width="11" height="4" rx="1.5" fill="#111827" />
        </svg>
      );
    case "plant":
      return (
        <svg {...common}>
          <path d="M20 26C20 18 16 14 11 12C11 18 15 22 20 26Z" fill="#4D8C3E" />
          <path d="M20 26C20 17 24 11 30 9C30 17 25 22 20 26Z" fill="#64A64F" />
          <path d="M20 26C19 15 20 9 21 6" stroke="#3F7032" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 25H27L25 35H15L13 25Z" fill="#C97C50" stroke="#834926" strokeWidth="1.5" />
        </svg>
      );
    case "rack":
      return (
        <svg {...common}>
          <path d="M8 34L12 8H28L32 34M11 13H29" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 14V25H18V14M22 14V27H27V14" fill="#F472B6" stroke="#64748B" strokeWidth="1.3" />
          <rect x="13" y="14" width="5" height="11" fill="#93C5FD" />
          <rect x="22" y="14" width="5" height="13" fill="#FCD34D" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="7" y="7" width="26" height="26" rx="5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.6" />
          <path d="M14 20L18.5 25L27 15" stroke="#1D4ED8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
