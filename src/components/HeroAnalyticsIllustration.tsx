export function HeroAnalyticsIllustration() {
  return (
    <div
      className="relative w-full max-w-[520px] mx-auto select-none"
      aria-label="Illustration of Indian school academic analytics, attendance tracking, and student support"
    >
      <svg
        viewBox="0 0 560 460"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto"
        role="img"
      >
        <defs>
          <linearGradient id="isoBaseGrad" x1="80" y1="260" x2="480" y2="430" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#172554" />
          </linearGradient>
          <linearGradient id="barTopBlue" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
          <linearGradient id="barLeftBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>
          <linearGradient id="barRightBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="screenGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DBEAFE" />
            <stop offset="100%" stopColor="#93C5FD" />
          </linearGradient>
          <filter id="softCardShadow" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#172554" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Soft isometric floor disc */}
        <ellipse cx="288" cy="348" rx="224" ry="90" fill="url(#isoBaseGrad)" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1.5" />
        <ellipse
          cx="288"
          cy="348"
          rx="184"
          ry="70"
          fill="#1E40AF"
          fillOpacity="0.75"
          stroke="#93C5FD"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />

        {/* Subtle academic grid lines behind bars */}
        <path
          d="M170 220 L380 120 M170 255 L380 155 M170 290 L380 190"
          stroke="#93C5FD"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Rising Academic Progress Arrow */}
        <path
          d="M148 292 L224 236 L266 250 L376 154"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M352 150 L383 148 L377 179"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Isometric Bar 1 (Unit Test 1) */}
        <g>
          <polygon points="184,322 216,306 248,322 216,338" fill="url(#barTopBlue)" />
          <polygon points="184,322 216,338 216,374 184,358" fill="url(#barLeftBlue)" />
          <polygon points="216,338 248,322 248,358 216,374" fill="url(#barRightBlue)" />
        </g>

        {/* Isometric Bar 2 (Periodic Assessment - student sits here) */}
        <g>
          <polygon points="246,246 282,228 318,246 282,264" fill="url(#barTopBlue)" />
          <polygon points="246,246 282,264 282,364 246,346" fill="url(#barLeftBlue)" />
          <polygon points="282,264 318,246 318,346 282,364" fill="url(#barRightBlue)" />
        </g>

        {/* Isometric Bar 3 (Half-Yearly Target) */}
        <g>
          <polygon points="326,192 364,173 402,192 364,211" fill="url(#barTopBlue)" />
          <polygon points="326,192 364,211 364,344 326,325" fill="url(#barLeftBlue)" />
          <polygon points="364,211 402,192 402,325 364,344" fill="url(#barRightBlue)" />
        </g>

        {/* Seated School Student studying with Laptop / Tablet on Bar 2 */}
        <g>
          {/* Legs & shoes */}
          <path
            d="M276 236 L246 254 L238 292"
            stroke="#1E3A8A"
            strokeWidth="11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M286 240 L262 258 L254 294"
            stroke="#1D4ED8"
            strokeWidth="11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="234" cy="296" rx="10" ry="5" fill="#172554" />
          <ellipse cx="251" cy="298" rx="10" ry="5" fill="#1E3A8A" />

          {/* School blazer / crisp white shirt & blue tie */}
          <path
            d="M274 188 C274 176 298 176 300 190 L304 236 L270 238 Z"
            fill="#FFFFFF"
            stroke="#BFDBFE"
            strokeWidth="1.5"
          />
          {/* Blue tie */}
          <polygon points="283,189 287,189 289,212 285,217 281,212" fill="#2563EB" />
          {/* Arms reaching to laptop */}
          <path
            d="M275 196 L256 216 L266 226"
            stroke="#FFFFFF"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M296 196 L282 218 L272 224"
            stroke="#EFF6FF"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Head & hair */}
          <circle cx="286" cy="166" r="13" fill="#DBEAFE" />
          <path
            d="M273 163 C273 151 297 149 299 162 C295 156 280 156 273 163 Z"
            fill="#172554"
          />

          {/* Open Laptop / Study Tablet */}
          <polygon points="244,225 270,213 284,222 258,234" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
          <polygon points="244,225 258,234 256,208 242,199" fill="url(#screenGlow)" stroke="#3B82F6" strokeWidth="1.5" />
        </g>

        {/* Floating Card Top-Left: Attendance Tracking Ring */}
        <g filter="url(#softCardShadow)">
          <rect x="64" y="96" width="144" height="84" rx="14" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="1.5" />
          <circle cx="96" cy="138" r="18" stroke="#EFF6FF" strokeWidth="5" fill="none" />
          <circle
            cx="96"
            cy="138"
            r="18"
            stroke="#2563EB"
            strokeWidth="5"
            strokeDasharray="96 114"
            strokeLinecap="round"
            fill="none"
            transform="rotate(-90 96 138)"
          />
          <text x="96" y="142" textAnchor="middle" fill="#1E3A8A" fontSize="10" fontWeight="700">
            88%
          </text>
          <text x="124" y="129" fill="#1E3A8A" fontSize="11" fontWeight="700">
            Attendance
          </text>
          <text x="124" y="145" fill="#2563EB" fontSize="9.5" fontWeight="500">
            Daily &amp; Term Log
          </text>
          <rect x="124" y="154" width="62" height="6" rx="3" fill="#DBEAFE" />
          <rect x="124" y="154" width="46" height="6" rx="3" fill="#2563EB" />
        </g>

        {/* Floating Card Top-Center: Academic Progress Trend */}
        <g filter="url(#softCardShadow)">
          <rect x="206" y="42" width="140" height="78" rx="14" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="1.5" />
          <text x="222" y="64" fill="#1E3A8A" fontSize="10.5" fontWeight="700">
            Unit Test Trend
          </text>
          <path
            d="M222 98 C236 82, 248 94, 264 78 C280 62, 294 84, 314 66 L330 60"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="264" cy="78" r="3.5" fill="#2563EB" />
          <circle cx="314" cy="66" r="3.5" fill="#1D4ED8" />
          <line x1="222" y1="106" x2="330" y2="106" stroke="#EFF6FF" strokeWidth="2" />
        </g>

        {/* Floating Card Top-Right: Risk Assessment Shield */}
        <g filter="url(#softCardShadow)">
          <rect x="380" y="76" width="142" height="82" rx="14" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="1.5" />
          <rect x="396" y="94" width="28" height="28" rx="8" fill="#EFF6FF" />
          <path
            d="M410 100 L418 103.5 V109.5 C418 114 414.5 117.5 410 119 C405.5 117.5 402 114 402 109.5 V103.5 L410 100 Z"
            fill="#2563EB"
          />
          <path
            d="M407 109.5 L409.5 112 L413.5 107"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="432" y="106" fill="#1E3A8A" fontSize="10.5" fontWeight="700">
            Risk Check
          </text>
          <text x="432" y="120" fill="#2563EB" fontSize="9.5" fontWeight="600">
            Early Alert Active
          </text>
          <rect x="396" y="134" width="108" height="7" rx="3.5" fill="#EFF6FF" />
          <rect x="396" y="134" width="76" height="7" rx="3.5" fill="#3B82F6" />
        </g>

        {/* Floating Card Bottom-Right: Teacher Support & PTM */}
        <g filter="url(#softCardShadow)">
          <rect x="366" y="346" width="150" height="74" rx="14" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="1.5" />
          <circle cx="388" cy="372" r="8" fill="#2563EB" />
          <path
            d="M385 372 L387.5 374.5 L392 369.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="404" y="375" fill="#1E3A8A" fontSize="10.5" fontWeight="700">
            Teacher Support
          </text>
          <text x="380" y="396" fill="#2563EB" fontSize="9.5" fontWeight="500">
            Remedial Classes &amp; PTM
          </text>
          <rect x="380" y="404" width="96" height="5" rx="2.5" fill="#DBEAFE" />
        </g>

        {/* Bottom-Left Isometric Attendance Donut & Book Stack */}
        <g filter="url(#softCardShadow)">
          {/* Stack of school books */}
          <polygon points="104,344 150,322 184,338 138,360" fill="#93C5FD" />
          <polygon points="104,344 138,360 138,372 104,356" fill="#2563EB" />
          <polygon points="138,360 184,338 184,350 138,372" fill="#1E40AF" />

          <polygon points="104,330 150,308 184,324 138,346" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1" />
          <polygon points="104,330 138,346 138,356 104,340" fill="#3B82F6" />
          <polygon points="138,346 184,324 184,334 138,356" fill="#1D4ED8" />
        </g>

        {/* Bottom-Center Mini White & Blue Donut Indicator */}
        <g filter="url(#softCardShadow)">
          <ellipse cx="304" cy="398" rx="34" ry="18" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.5" />
          <path
            d="M304 398 L304 380 A34 18 0 0 1 336 404 Z"
            fill="#2563EB"
          />
          <path
            d="M304 398 L336 404 A34 18 0 0 1 278 409 Z"
            fill="#93C5FD"
          />
          <ellipse cx="304" cy="398" rx="14" ry="7.5" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
}
