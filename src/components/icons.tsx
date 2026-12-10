// Small inline SVG icons (24×24, stroke = currentColor). No icon library:
// keeps the app light on cheap phones and works offline.

type P = React.SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h5v-6h4v6h5V10" />
  </Svg>
);
export const CalendarIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
    <path d="M8 14h2M14 14h2M8 17h2" />
  </Svg>
);
export const ReceiptIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </Svg>
);
export const WalletIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 7a2 2 0 0 1 2-2h11v4" />
    <rect x="4" y="9" width="16" height="11" rx="2" />
    <path d="M16 14.5h1.5" />
  </Svg>
);
export const GridIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Svg>
);
export const SettingsIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </Svg>
);
export const BusIcon = (p: P) => (
  <Svg {...p}>
    <rect x="4" y="3" width="16" height="15" rx="3" />
    <path d="M4 11h16M4 7h16" />
    <circle cx="8" cy="14.5" r="1" />
    <circle cx="16" cy="14.5" r="1" />
    <path d="M7 18v2.5M17 18v2.5" />
  </Svg>
);
export const RouteIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="5" r="2" />
    <path d="M8 19h7.5a3.5 3.5 0 000-7h-7a3.5 3.5 0 010-7H16" />
  </Svg>
);
export const UsersIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0113 0" />
    <path d="M16 4.5a3.5 3.5 0 010 7M18 14a6.5 6.5 0 013.5 6" />
  </Svg>
);
export const UserIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0116 0" />
  </Svg>
);
export const TicketIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 7a2 2 0 012-2h14a2 2 0 012 2v3a2 2 0 000 4v3a2 2 0 01-2 2H5a2 2 0 01-2-2v-3a2 2 0 000-4z" />
    <path d="M14 5v14" strokeDasharray="2 2" />
  </Svg>
);
export const PlayIcon = (p: P) => (
  <Svg {...p}>
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
  </Svg>
);
export const CameraIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" />
    <circle cx="12" cy="13.5" r="3.5" />
  </Svg>
);
export const TrendUpIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 17l6-6 4 4 8-8" />
    <path d="M15 7h6v6" />
  </Svg>
);
export const TrendDownIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 7l6 6 4-4 8 8" />
    <path d="M15 17h6v-6" />
  </Svg>
);
export const TrophyIcon = (p: P) => (
  <Svg {...p}>
    <path d="M8 4h8v5a4 4 0 01-8 0z" />
    <path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 21h8M9 17h6v4H9z" />
  </Svg>
);
export const AlertIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 3l10 18H2z" />
    <path d="M12 10v5M12 18h.01" />
  </Svg>
);
export const ChevronRight = (p: P) => (
  <Svg {...p}>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
export const ArrowRight = (p: P) => (
  <Svg {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Svg>
);
export const CheckIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 12.5l5 5L20 6.5" />
  </Svg>
);
export const GaugeIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3.5 17a9 9 0 1117 0" />
    <path d="M12 14l4-5" />
    <circle cx="12" cy="14" r="1.2" fill="currentColor" />
  </Svg>
);

// ---- Expense categories ----
export const FuelIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 21V5a2 2 0 012-2h6a2 2 0 012 2v16M3 21h12M6.5 8h5" />
    <path d="M14 10h2a2 2 0 012 2v4.5a1.5 1.5 0 003 0V8l-3-3" />
  </Svg>
);
export const WrenchIcon = (p: P) => (
  <Svg {...p}>
    <path d="M14.5 6.5a4 4 0 005 5L13 18a2.1 2.1 0 01-3-3l6.5-6.5a4 4 0 01-2-2zM14.5 6.5l3-3" />
    <path d="M4 20l5-5" />
  </Svg>
);
export const TyreIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3.5" />
    <path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21" />
  </Svg>
);
export const ServiceIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 3a4 4 0 014 4c0 3-4 6-4 6s-4-3-4-6a4 4 0 014-4z" />
    <path d="M5 21v-2a4 4 0 014-4h6a4 4 0 014 4v2" />
  </Svg>
);
export const ShieldIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" />
    <path d="M12 8l1.2 2.5 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" />
  </Svg>
);
export const ParkingIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M10 17V7h3.5a3 3 0 010 6H10" />
  </Svg>
);
export const FoodIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 3v7a2 2 0 002 2v9M10 3v7a2 2 0 01-2 2M8 3v6" />
    <path d="M17 21V3c-2 1-3 4-3 8h3" />
  </Svg>
);
export const TollIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 21L9 3M18 21L15 3M12 5v2M12 11v2M12 17v2" />
  </Svg>
);
export const DotsIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="6" cy="12" r="1.5" fill="currentColor" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    <circle cx="18" cy="12" r="1.5" fill="currentColor" />
  </Svg>
);

export const CATEGORY_ICONS = {
  fuel: FuelIcon,
  repair: WrenchIcon,
  tyres: TyreIcon,
  service: ServiceIcon,
  police: ShieldIcon,
  parking: ParkingIcon,
  food: FoodIcon,
  toll: TollIcon,
  other: DotsIcon,
} as const;

/** Yellow bus on a rounded tile — the app logo. */
export function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className={className}>
      <rect width="48" height="48" rx="12" fill="#1e3a8a" />
      <rect x="10" y="9" width="28" height="26" rx="6" fill="#facc15" />
      <rect x="13" y="13" width="22" height="10" rx="2.5" fill="#dbeafe" />
      <rect x="13" y="10.5" width="22" height="1.6" rx="0.8" fill="#a16207" />
      <circle cx="16" cy="29" r="2" fill="#1e3a8a" />
      <circle cx="32" cy="29" r="2" fill="#1e3a8a" />
      <rect x="12" y="35" width="6" height="4" rx="1.5" fill="#facc15" />
      <rect x="30" y="35" width="6" height="4" rx="1.5" fill="#facc15" />
    </svg>
  );
}

/** Side view of a yellow bus — decoration for the crew home and the landing page. */
export function BusIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 130" className={className} aria-hidden>
      <path d="M0 116h320" stroke="#94a3b8" strokeWidth="3" strokeDasharray="18 12" />
      <rect x="20" y="22" width="270" height="80" rx="16" fill="#facc15" />
      <rect x="20" y="78" width="270" height="12" fill="#eab308" />
      <path d="M262 22h12a16 16 0 0116 16v40h-28z" fill="#fde047" />
      <rect x="266" y="32" width="18" height="34" rx="4" fill="#bfdbfe" />
      {[34, 80, 126, 172, 218].map((x) => (
        <rect key={x} x={x} y="32" width="38" height="28" rx="5" fill="#bfdbfe" />
      ))}
      <rect x="20" y="66" width="242" height="4" fill="#1d4ed8" />
      <circle cx="70" cy="102" r="15" fill="#1e293b" />
      <circle cx="70" cy="102" r="6" fill="#94a3b8" />
      <circle cx="240" cy="102" r="15" fill="#1e293b" />
      <circle cx="240" cy="102" r="6" fill="#94a3b8" />
      <rect x="284" y="80" width="8" height="6" rx="2" fill="#fb923c" />
    </svg>
  );
}
