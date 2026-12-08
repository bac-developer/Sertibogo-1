'use client';

import React from 'react';

interface TemplateFrameSvgProps {
  templateId: string;
  primaryColor: string;
  accentColor: string;
  className?: string;
}

export function TemplateFrameSvg({
  templateId,
  primaryColor,
  accentColor,
  className = 'w-full h-full',
}: TemplateFrameSvgProps) {
  if (templateId === 'training') {
    return (
      <svg
        viewBox="0 0 1123 794"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect width="1123" height="794" fill="#FCFDFC" />
        {/* Corner geometric executive ribbons */}
        <polygon points="0,0 210,0 0,210" fill={primaryColor} />
        <polygon points="0,0 155,0 0,155" fill={accentColor} opacity="0.88" />
        <polygon points="0,0 110,0 0,110" fill={primaryColor} />

        <polygon points="1123,0 913,0 1123,210" fill={primaryColor} />
        <polygon points="1123,0 968,0 1123,155" fill={accentColor} opacity="0.88" />
        <polygon points="1123,0 1013,0 1123,110" fill={primaryColor} />

        <polygon points="0,794 210,794 0,584" fill={primaryColor} />
        <polygon points="0,794 155,794 0,639" fill={accentColor} opacity="0.88" />
        <polygon points="0,794 110,794 0,684" fill={primaryColor} />

        <polygon points="1123,794 913,794 1123,584" fill={primaryColor} />
        <polygon points="1123,794 968,794 1123,639" fill={accentColor} opacity="0.88" />
        <polygon points="1123,794 1013,794 1123,684" fill={primaryColor} />

        {/* Clean inner rule frames */}
        <rect
          x="40"
          y="40"
          width="1043"
          height="714"
          fill="none"
          stroke={primaryColor}
          strokeWidth="3"
        />
        <rect
          x="52"
          y="52"
          width="1019"
          height="690"
          fill="none"
          stroke={accentColor}
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (templateId === 'achievement') {
    return (
      <svg
        viewBox="0 0 1123 794"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect width="1123" height="794" fill="#FCFBF8" />
        {/* Rich burgundy outer band & fine gold inner frame */}
        <rect
          x="26"
          y="26"
          width="1071"
          height="742"
          fill="none"
          stroke={primaryColor}
          strokeWidth="16"
        />
        <rect
          x="42"
          y="42"
          width="1039"
          height="710"
          fill="none"
          stroke={accentColor}
          strokeWidth="2.5"
        />
        <rect
          x="54"
          y="54"
          width="1015"
          height="686"
          fill="none"
          stroke={primaryColor}
          strokeWidth="1"
          opacity="0.45"
        />

        {/* Corner rosettes */}
        {[
          [54, 54],
          [1069, 54],
          [54, 740],
          [1069, 740],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="22" fill="#FCFBF8" stroke={accentColor} strokeWidth="2.5" />
            <circle cx={cx} cy={cy} r="13" fill={primaryColor} />
            <circle cx={cx} cy={cy} r="5" fill={accentColor} />
          </g>
        ))}

        {/* Top & bottom laurel diamond accents */}
        <polygon points="561.5,14 585,34 561.5,54 538,34" fill={accentColor} />
        <polygon points="561.5,740 585,760 561.5,780 538,760" fill={accentColor} />
      </svg>
    );
  }

  if (templateId === 'speaker') {
    return (
      <svg
        viewBox="0 0 1123 794"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect width="1123" height="794" fill="#FAFAF9" />
        {/* Architectural double geometric frame */}
        <rect
          x="30"
          y="30"
          width="1063"
          height="734"
          fill="none"
          stroke={primaryColor}
          strokeWidth="8"
        />
        <rect
          x="46"
          y="46"
          width="1031"
          height="702"
          fill="none"
          stroke={accentColor}
          strokeWidth="2"
        />
        <rect
          x="60"
          y="60"
          width="1003"
          height="674"
          fill="none"
          stroke={primaryColor}
          strokeWidth="1.2"
        />

        {/* Architectural corner squares */}
        <rect x="26" y="26" width="44" height="44" fill={primaryColor} />
        <rect x="34" y="34" width="28" height="28" fill="none" stroke={accentColor} strokeWidth="2" />

        <rect x="1053" y="26" width="44" height="44" fill={primaryColor} />
        <rect x="1061" y="34" width="28" height="28" fill="none" stroke={accentColor} strokeWidth="2" />

        <rect x="26" y="724" width="44" height="44" fill={primaryColor} />
        <rect x="34" y="732" width="28" height="28" fill="none" stroke={accentColor} strokeWidth="2" />

        <rect x="1053" y="724" width="44" height="44" fill={primaryColor} />
        <rect x="1061" y="732" width="28" height="28" fill="none" stroke={accentColor} strokeWidth="2" />
      </svg>
    );
  }

  // Default: 'academic' (Classic prestigious navy & gold guilloche frame)
  return (
    <svg
      viewBox="0 0 1123 794"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect width="1123" height="794" fill="#FCFBF7" />
      {/* Outer classic navy border band */}
      <rect
        x="24"
        y="24"
        width="1075"
        height="746"
        fill="none"
        stroke={primaryColor}
        strokeWidth="18"
      />
      {/* Gold trim lines */}
      <rect
        x="36"
        y="36"
        width="1051"
        height="722"
        fill="none"
        stroke={accentColor}
        strokeWidth="2.4"
      />
      <rect
        x="48"
        y="48"
        width="1027"
        height="698"
        fill="none"
        stroke={primaryColor}
        strokeWidth="1.5"
      />
      <rect
        x="56"
        y="56"
        width="1011"
        height="682"
        fill="none"
        stroke={accentColor}
        strokeWidth="1"
        strokeDasharray="6 4"
      />

      {/* Corner filigree brackets */}
      <path d="M48,128 L48,48 L128,48" fill="none" stroke={accentColor} strokeWidth="5" />
      <path d="M995,48 L1075,48 L1075,128" fill="none" stroke={accentColor} strokeWidth="5" />
      <path d="M48,666 L48,746 L128,746" fill="none" stroke={accentColor} strokeWidth="5" />
      <path d="M995,746 L1075,746 L1075,666" fill="none" stroke={accentColor} strokeWidth="5" />

      {/* Center top & bottom crest bars */}
      <rect x="461.5" y="19" width="200" height="10" fill={accentColor} rx="2" />
      <rect x="461.5" y="765" width="200" height="10" fill={accentColor} rx="2" />
    </svg>
  );
}
