/**
 * Whisper-thin scalloped strand of warm amber, ivory pearl, and winter berry fairy lights
 * anchored delicately along the bottom hairline of the sticky Navbar.
 * Zero layout height impact, pointer-events-none, harmonizes with Saffron & Hearth's warm palette.
 */
export function WinterFairyLights() {
  const bulbs = [
    { cx: 56, cy: 13, color: '#FDBA74', glow: 'rgba(251, 146, 60, 0.55)', delay: '0s' },
    { cx: 148, cy: 17, color: '#FEF3C7', glow: 'rgba(254, 243, 199, 0.65)', delay: '0.6s' },
    { cx: 244, cy: 14, color: '#FB923C', glow: 'rgba(234, 88, 12, 0.52)', delay: '1.2s' },
    { cx: 344, cy: 18, color: '#FDE68A', glow: 'rgba(253, 230, 138, 0.6)', delay: '0.3s' },
    { cx: 444, cy: 14, color: '#F87171', glow: 'rgba(220, 38, 38, 0.45)', delay: '1.7s' },
    { cx: 544, cy: 18, color: '#FEF3C7', glow: 'rgba(254, 243, 199, 0.65)', delay: '0.9s' },
    { cx: 644, cy: 14, color: '#FDBA74', glow: 'rgba(251, 146, 60, 0.55)', delay: '2.1s' },
    { cx: 744, cy: 18, color: '#FDE68A', glow: 'rgba(253, 230, 138, 0.6)', delay: '0.4s' },
    { cx: 844, cy: 14, color: '#FB923C', glow: 'rgba(234, 88, 12, 0.52)', delay: '1.5s' },
    { cx: 944, cy: 18, color: '#FEF3C7', glow: 'rgba(254, 243, 199, 0.65)', delay: '0.7s' },
    { cx: 1044, cy: 14, color: '#F87171', glow: 'rgba(220, 38, 38, 0.45)', delay: '1.9s' },
    { cx: 1144, cy: 18, color: '#FDBA74', glow: 'rgba(251, 146, 60, 0.55)', delay: '0.2s' },
    { cx: 1244, cy: 14, color: '#FDE68A', glow: 'rgba(253, 230, 138, 0.6)', delay: '1.1s' },
    { cx: 1344, cy: 17, color: '#FEF3C7', glow: 'rgba(254, 243, 199, 0.65)', delay: '1.6s' },
  ];

  return (
    <div
      aria-hidden="true"
      data-testid="winter-fairy-lights"
      className="pointer-events-none absolute left-0 right-0 -bottom-[22px] h-[22px] overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1440 24"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
      >
        {/* Delicate draped garland wire */}
        <path
          d="M0 1 Q100 18 200 4 T400 4 T600 4 T800 4 T1000 4 T1200 4 T1440 2"
          fill="none"
          className="stroke-[#78716C]/40 dark:stroke-[#A8A29E]/35"
          strokeWidth="1.2"
        />
        {bulbs.map((bulb, idx) => (
          <g
            key={idx}
            className="winter-bulb-twinkle"
            style={{ animationDelay: bulb.delay }}
          >
            {/* Tiny brass socket */}
            <rect
              x={bulb.cx - 2}
              y={bulb.cy - 6.5}
              width="4"
              height="3.2"
              rx="1"
              className="fill-[#78716C]/70 dark:fill-[#D6D3D1]/60"
            />
            {/* Soft warm ambient halo */}
            <circle cx={bulb.cx} cy={bulb.cy} r="7.5" fill={bulb.glow} opacity="0.45" />
            {/* Teardrop glass bulb */}
            <ellipse cx={bulb.cx} cy={bulb.cy} rx="3.1" ry="4.2" fill={bulb.color} />
            {/* Specular highlight */}
            <circle cx={bulb.cx - 0.9} cy={bulb.cy - 1.2} r="0.9" fill="#FFFFFF" opacity="0.9" />
          </g>
        ))}
      </svg>
    </div>
  );
}
