import type { Mikasa3DTilt } from '../utils/mikasaBot';

export type MikasaPose = 'idle' | 'dragging' | 'grabbing' | 'throwing' | 'celebrating';

interface MikasaAvatarProps {
  pose: MikasaPose;
  facingLeft?: boolean;
  tilt?: Mikasa3DTilt;
  className?: string;
}

/**
 * 3D-shaded anime figurine illustration of Mikasa Ackerman (Attack on Titan).
 * Uses volumetric radial lighting, cast shadows, sculpted 3D pedestal depth,
 * and smooth perspective mouse-tilt parallax.
 */
export function MikasaAvatar({
  pose,
  facingLeft = false,
  tilt = { rotateX: 0, rotateY: 0, glareX: 50, glareY: 35 },
  className = 'w-[98px] h-[114px]',
}: MikasaAvatarProps) {
  const isGrabbing = pose === 'grabbing';
  const isThrowing = pose === 'throwing';
  const isDragging = pose === 'dragging';
  const isCelebrating = pose === 'celebrating';

  const bodyPoseClass =
    pose === 'grabbing'
      ? 'mikasa-pose-grab'
      : pose === 'throwing'
        ? 'mikasa-pose-throw'
        : pose === 'dragging'
          ? 'mikasa-pose-drag'
          : pose === 'celebrating'
            ? 'mikasa-pose-celebrate'
            : 'mikasa-pose-idle';

  // Shift subtle shadow opposite the 3D tilt angle to reinforce tactile depth
  const shadowOffsetX = Number((-tilt.rotateY * 0.42).toFixed(1));
  const shadowOffsetY = Number((10 + tilt.rotateX * 0.3).toFixed(1));
  const highlightCx = Math.max(25, Math.min(75, tilt.glareX));
  const highlightCy = Math.max(18, Math.min(62, tilt.glareY));

  return (
    <div
      className={`${className} relative select-none`}
      style={{
        perspective: '580px',
      }}
    >
      <div
        className="w-full h-full transition-transform duration-150 ease-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
          filter: `drop-shadow(${shadowOffsetX}px ${shadowOffsetY}px 14px rgba(28, 25, 23, 0.34))`,
        }}
      >
        <svg
          viewBox="0 0 128 146"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="w-full h-full overflow-visible"
        >
          <defs>
            {/* 3D Volumetric Face Radial Lighting */}
            <radialGradient id="mikasa3dSkin" cx="42%" cy="38%" r="64%">
              <stop offset="0%" stopColor="#FFF4EA" />
              <stop offset="56%" stopColor="#FBE2D0" />
              <stop offset="86%" stopColor="#E9BEAA" />
              <stop offset="100%" stopColor="#D7A18C" />
            </radialGradient>

            {/* 3D Glossy Black Bob Hair Dome */}
            <radialGradient id="mikasa3dHair" cx={`${highlightCx}%`} cy={`${Math.max(16, highlightCy - 10)}%`} r="68%">
              <stop offset="0%" stopColor="#3D4559" />
              <stop offset="32%" stopColor="#1D2230" />
              <stop offset="72%" stopColor="#10131C" />
              <stop offset="100%" stopColor="#07090E" />
            </radialGradient>

            {/* 3D Plush Wrapped Crimson Scarf */}
            <linearGradient id="mikasa3dScarf" x1="36" y1="68" x2="94" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F87171" />
              <stop offset="28%" stopColor="#DC2626" />
              <stop offset="72%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>

            <linearGradient id="mikasa3dScarfTail" x1="74" y1="74" x2="122" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="52%" stopColor="#C81E1E" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>

            {/* 3D Survey Corps Tan Jacket Shading */}
            <linearGradient id="mikasa3dJacket" x1="38" y1="80" x2="90" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C99262" />
              <stop offset="48%" stopColor="#A06D43" />
              <stop offset="100%" stopColor="#6D4527" />
            </linearGradient>

            {/* 3D Leather Boots */}
            <linearGradient id="mikasa3dBoot" x1="42" y1="112" x2="58" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6B442E" />
              <stop offset="60%" stopColor="#462B1D" />
              <stop offset="100%" stopColor="#2A1910" />
            </linearGradient>

            {/* 3D Sculpted Basalt Pedestal */}
            <linearGradient id="mikasa3dPedestalTop" x1="24" y1="117" x2="104" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4F443E" />
              <stop offset="55%" stopColor="#2D2623" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
            <linearGradient id="mikasa3dPedestalSide" x1="24" y1="124" x2="104" y2="136" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#251F1C" />
              <stop offset="100%" stopColor="#120F0E" />
            </linearGradient>

            {/* Kinetic Throw Arc */}
            <linearGradient id="mikasa3dSwoosh" x1="12" y1="30" x2="114" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#EA580C" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
            </linearGradient>

            {/* Soft Studio Rim Light Glow */}
            <radialGradient id="mikasa3dRimGlow" cx={`${highlightCx}%`} cy={`${highlightCy}%`} r="52%">
              <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.22" />
              <stop offset="60%" stopColor="#EA580C" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle ambient dim halo behind the 3D figurine */}
          <ellipse cx="64" cy="70" rx="44" ry="48" fill="url(#mikasa3dRimGlow)" />

          {/* Ground Contact Shadow */}
          <ellipse
            cx="64"
            cy="137"
            rx={isDragging ? 22 : 36}
            ry={isDragging ? 4.5 : 7}
            fill="#14110F"
            fillOpacity={isDragging ? 0.16 : 0.3}
            className="transition-all duration-200"
          />

          {/* Sculpted 3D Beveled Stone Pedestal */}
          <g className="transition-opacity duration-200" opacity={isDragging ? 0.28 : 1}>
            {/* Lower pedestal depth extrusion */}
            <path
              d="M 25 123 C 25 119, 32 117, 64 117 C 96 117, 103 119, 103 123 L 101 130 C 101 134, 92 136, 64 136 C 36 136, 27 134, 27 130 Z"
              fill="url(#mikasa3dPedestalSide)"
            />
            {/* Top beveled 3D surface */}
            <ellipse
              cx="64"
              cy="123"
              rx="39"
              ry="7.5"
              fill="url(#mikasa3dPedestalTop)"
              stroke="#EA580C"
              strokeOpacity="0.48"
              strokeWidth="1.2"
            />
            {/* Specular front rim highlight */}
            <path
              d="M 33 123.5 C 44 127.8, 84 127.8, 95 123.5"
              stroke="#FDBA74"
              strokeOpacity="0.38"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Ambient occlusion shadow directly under Mikasa's seated legs */}
            <ellipse cx="64" cy="123" rx="23" ry="4.5" fill="#0B0908" fillOpacity="0.5" />
          </g>

          {/* Kinetic throw swoosh arc (visible during throwing pose) */}
          {isThrowing && (
            <g className="mikasa-swoosh-flash">
              <path
                d="M 16 74 C 34 24, 90 20, 120 58"
                stroke="url(#mikasa3dSwoosh)"
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 28 84 C 46 42, 92 40, 114 70"
                stroke="#EA580C"
                strokeOpacity="0.55"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}

          {/* Happy Emotion Floating Hearts & Golden Sparkles (when user adds food to cart) */}
          {isCelebrating && (
            <g data-testid="mikasa-happy-effects">
              {/* Left floating crimson heart */}
              <g className="mikasa-happy-float-a" style={{ transformOrigin: '24px 30px' }}>
                <path
                  d="M 24 34 C 24 34, 16 28.8, 16 24.2 C 16 21.8, 18 20, 20.3 20 C 21.9 20, 23.2 20.9, 24 22.2 C 24.8 20.9, 26.1 20, 27.7 20 C 30 20, 32 21.8, 32 24.2 C 32 28.8, 24 34, 24 34 Z"
                  fill="#EF4444"
                  stroke="#FFF1F2"
                  strokeWidth="1"
                />
              </g>
              {/* Right floating saffron star sparkle */}
              <g className="mikasa-happy-float-b" style={{ transformOrigin: '104px 26px' }}>
                <path
                  d="M 104 16 L 106.4 23.2 L 113.6 25.6 L 106.4 28 L 104 35.2 L 101.6 28 L 94.4 25.6 L 101.6 23.2 Z"
                  fill="#FB923C"
                  stroke="#FEF3C7"
                  strokeWidth="0.9"
                />
              </g>
              {/* Top center mini warm heart */}
              <g className="mikasa-happy-float-b" style={{ transformOrigin: '64px 10px' }}>
                <path
                  d="M 64 14.5 C 64 14.5, 58.6 11, 58.6 7.8 C 58.6 6.2, 59.9 5, 61.5 5 C 62.6 5, 63.5 5.6, 64 6.5 C 64.5 5.6, 65.4 5, 66.5 5 C 68.1 5, 69.4 6.2, 69.4 7.8 C 69.4 11, 64 14.5, 64 14.5 Z"
                  fill="#F97316"
                />
              </g>
              {/* Left-mid golden twinkle */}
              <g className="mikasa-happy-float-a" style={{ transformOrigin: '16px 54px' }}>
                <path
                  d="M 16 48 L 17.5 52.5 L 22 54 L 17.5 55.5 L 16 60 L 14.5 55.5 L 10 54 L 14.5 52.5 Z"
                  fill="#FBBF24"
                />
              </g>
            </g>
          )}

          {/* Main 3D Animated Character Group */}
          <g
            className={bodyPoseClass}
            style={{
              transformOrigin: '64px 114px',
              transform: facingLeft ? 'scaleX(-1)' : undefined,
            }}
          >
            {/* Flowing 3D Crimson Scarf Tail */}
            <g className="mikasa-scarf-tail" style={{ transformOrigin: '78px 80px' }}>
              <path
                d="M 76 77 C 96 79, 112 87, 118 102 C 110 105, 101 105, 93 99 C 87 95, 80 89, 72 86 Z"
                fill="#6E1414"
              />
              <path
                d="M 74 75 C 94 74, 112 79, 122 91 C 114 95, 103 96, 94 92 C 86 88, 79 84, 71 82 Z"
                fill="url(#mikasa3dScarfTail)"
              />
              <path
                d="M 84 78.5 C 96 80, 106 83.5, 114 88.5"
                stroke="#FCA5A5"
                strokeOpacity="0.55"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>

            {/* Back Sculpted Hair Volume */}
            <path
              d="M 32 48 C 29 63, 31 75, 37 83 L 91 83 C 97 75, 99 63, 96 48 C 93 25, 79 15, 64 15 C 49 15, 35 25, 32 48 Z"
              fill="url(#mikasa3dHair)"
            />

            {/* Seated Legs & Sculpted 3D Boots */}
            <g>
              <path
                d="M 45 109 L 83 109 L 86 119 L 42 119 Z"
                fill="#EAE5DD"
                stroke="#1C1917"
                strokeOpacity="0.18"
                strokeWidth="1"
              />
              {/* Shadow cast by waist sash */}
              <path d="M 45 110 H 83" stroke="#1C1917" strokeOpacity="0.22" strokeWidth="2" />
              <path d="M 45 104 L 83 104 L 84 111 L 44 111 Z" fill="#5C4033" />
              {/* 3D Sculpted Leather Boots with Toe Specular Highlight */}
              <rect x="43" y="113" width="15" height="11.5" rx="5" fill="url(#mikasa3dBoot)" />
              <ellipse cx="49" cy="116" rx="4" ry="1.4" fill="#A67453" fillOpacity="0.45" />
              <rect x="70" y="113" width="15" height="11.5" rx="5" fill="url(#mikasa3dBoot)" />
              <ellipse cx="76" cy="116" rx="4" ry="1.4" fill="#A67453" fillOpacity="0.45" />
            </g>

            {/* 3D Torso & Survey Corps Jacket */}
            <g>
              {/* Crisp shirt with subtle center shading */}
              <path d="M 48 83 L 80 83 L 82 108 L 46 108 Z" fill="#F8F5F0" />
              <path d="M 60 85 L 68 85 L 68 106 L 60 106 Z" fill="#E7E0D6" fillOpacity="0.45" />
              {/* Left & Right Jacket Panels */}
              <path
                d="M 42 84 C 42 81, 46 79, 52 79 L 60 84 L 58 107 L 44 106 Z"
                fill="url(#mikasa3dJacket)"
                stroke="#53321B"
                strokeWidth="1.1"
              />
              <path
                d="M 86 84 C 86 81, 82 79, 76 79 L 68 84 L 70 107 L 84 106 Z"
                fill="url(#mikasa3dJacket)"
                stroke="#53321B"
                strokeWidth="1.1"
              />
              {/* Soft scarf cast shadow onto jacket collar */}
              <path
                d="M 43 85 C 54 90, 74 90, 85 85"
                stroke="#29170D"
                strokeOpacity="0.34"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Leather ODM harness straps + beveled silver buckle */}
              <path d="M 52 82 L 50 107 M 76 82 L 78 107" stroke="#3D261A" strokeWidth="2.5" />
              <path d="M 45 98 H 83" stroke="#3D261A" strokeWidth="2.8" />
              <rect x="60.5" y="95.5" width="7" height="4.8" rx="1.2" fill="#E2E8F0" stroke="#475569" strokeWidth="0.7" />
              <path d="M 62 97 H 66" stroke="#FFFFFF" strokeWidth="0.9" />
              {/* Mini Wings of Freedom Crest */}
              <path
                d="M 73 88 L 79 88 L 79 93 C 79 95.3, 76 96.8, 76 96.8 C 76 96.8, 73 95.3, 73 93 Z"
                fill="#1D4ED8"
                stroke="#FAF8F5"
                strokeWidth="0.9"
              />
              <path d="M 74.7 90.2 L 76 93.4 L 77.3 90.2" stroke="#FAF8F5" strokeWidth="1" strokeLinecap="round" />
            </g>

            {/* Left Arm */}
            <g
              className="transition-transform duration-200 ease-out"
              style={{
                transformOrigin: '45px 86px',
                transform: isGrabbing
                  ? 'rotate(38deg) translate(-3px, -4px)'
                  : isThrowing
                    ? 'rotate(-16deg)'
                    : isCelebrating
                      ? 'rotate(54deg) translate(-2px, -4px)'
                      : isDragging
                        ? 'rotate(24deg)'
                        : 'rotate(0deg)',
              }}
            >
              <path
                d="M 44 84 C 35 89, 32 97, 35 105 C 38 107, 43 106, 45 102 L 48 90 Z"
                fill="url(#mikasa3dJacket)"
                stroke="#53321B"
                strokeWidth="1.1"
              />
              <circle cx="37.5" cy="104.5" r="4.6" fill="url(#mikasa3dSkin)" stroke="#C6947B" strokeWidth="0.9" />
            </g>

            {/* Plush 3D Wrapped Crimson Scarf Collar */}
            <g>
              <rect x="57" y="71" width="14" height="11" rx="4" fill="#E3B9A5" />
              <path
                d="M 40 73 C 46 68, 82 68, 88 73 C 91 79, 88 87, 81 88.5 C 70 90.5, 58 90.5, 47 88.5 C 40 87, 37 79, 40 73 Z"
                fill="url(#mikasa3dScarf)"
                stroke="#6E1414"
                strokeWidth="1.1"
              />
              {/* 3D Highlight rim on upper scarf roll */}
              <path
                d="M 45 73 C 56 70.5, 72 70.5, 83 73"
                stroke="#FCA5A5"
                strokeOpacity="0.6"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Deep sculpted scarf fold */}
              <path
                d="M 44 79 C 57 83.2, 71 83.2, 84 79"
                stroke="#7F1D1D"
                strokeOpacity="0.65"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M 48 84.5 C 58 87, 70 87, 80 84.5"
                stroke="#FCA5A5"
                strokeOpacity="0.35"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>

            {/* 3D Sculpted Head & Expressive Anime Face */}
            <g>
              <ellipse cx="38" cy="56" rx="4.2" ry="5.6" fill="#EFC5B1" />
              <ellipse cx="90" cy="56" rx="4.2" ry="5.6" fill="#EFC5B1" />

              {/* Volumetric Face */}
              <path
                d="M 39 46 C 39 29, 50 23, 64 23 C 78 23, 89 29, 89 46 C 89 60.5, 80 73.5, 64 74.5 C 48 73.5, 39 60.5, 39 46 Z"
                fill="url(#mikasa3dSkin)"
              />

              {/* Subtle 3D cast shadow beneath front bangs */}
              <path
                d="M 43 44 C 50 48, 78 48, 85 44"
                stroke="#C98F79"
                strokeOpacity="0.28"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Soft warm cheek blush (brightens warmly when happy/celebrating) */}
              <ellipse
                cx="48"
                cy="60.5"
                rx={isCelebrating ? 5.6 : 4.6}
                ry={isCelebrating ? 2.8 : 2.2}
                fill={isCelebrating ? '#FB7185' : '#F08A85'}
                fillOpacity={isCelebrating ? 0.65 : 0.36}
              />
              <ellipse
                cx="80"
                cy="60.5"
                rx={isCelebrating ? 5.6 : 4.6}
                ry={isCelebrating ? 2.8 : 2.2}
                fill={isCelebrating ? '#FB7185' : '#F08A85'}
                fillOpacity={isCelebrating ? 0.65 : 0.36}
              />

              {/* Iconic cheekbone scar */}
              <path
                d="M 44.5 63.2 L 49.5 64.4"
                stroke="#BC6D67"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Glossy 3D Anime Eyes — turn into joyful smiling ^ ^ crescent eyes on happy add-to-cart! */}
              {isCelebrating ? (
                <g>
                  <path
                    d="M 46.2 55.2 C 48.6 50.2, 54.4 50.2, 56.8 55.2"
                    stroke="#11141C"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 71.2 55.2 C 73.6 50.2, 79.4 50.2, 81.8 55.2"
                    stroke="#11141C"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              ) : (
                <g className={pose === 'idle' ? 'mikasa-eye-blink' : ''} style={{ transformOrigin: '64px 54px' }}>
                  <ellipse cx="51.5" cy="54" rx="5.3" ry={isThrowing ? 4.4 : 5.7} fill="#FFFFFF" />
                  <ellipse cx="52" cy="54.2" rx="4.0" ry={isThrowing ? 3.5 : 4.6} fill="#2B3442" />
                  <ellipse cx="52" cy="55.8" rx="2.6" ry="1.6" fill="#64748B" fillOpacity="0.55" />
                  <circle cx="52.2" cy="54.5" r="1.9" fill="#0B1120" />
                  <circle cx="50.3" cy="52.2" r="1.55" fill="#FFFFFF" />
                  <circle cx="53.7" cy="56.3" r="0.75" fill="#FFFFFF" fillOpacity="0.85" />
                  <path
                    d="M 45.4 51.2 C 48.5 48.4, 54.5 48.4, 57.4 51.4"
                    stroke="#11141C"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />

                  <ellipse cx="76.5" cy="54" rx="5.3" ry={isThrowing ? 4.4 : 5.7} fill="#FFFFFF" />
                  <ellipse cx="76" cy="54.2" rx="4.0" ry={isThrowing ? 3.5 : 4.6} fill="#2B3442" />
                  <ellipse cx="76" cy="55.8" rx="2.6" ry="1.6" fill="#64748B" fillOpacity="0.55" />
                  <circle cx="75.8" cy="54.5" r="1.9" fill="#0B1120" />
                  <circle cx="74.3" cy="52.2" r="1.55" fill="#FFFFFF" />
                  <circle cx="77.7" cy="56.3" r="0.75" fill="#FFFFFF" fillOpacity="0.85" />
                  <path
                    d="M 70.6 51.4 C 73.5 48.4, 79.5 48.4, 82.6 51.2"
                    stroke="#11141C"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Eyebrows */}
              <path
                d={
                  isThrowing || isGrabbing
                    ? 'M 46.5 46.2 L 56.8 48.2'
                    : isCelebrating
                      ? 'M 46.5 46.5 C 49.5 44.5, 53.5 44.5, 56.5 46.2'
                      : 'M 46.5 47.4 C 49.5 46.4, 53.5 46.4, 56.5 47.2'
                }
                stroke="#11141C"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                d={
                  isThrowing || isGrabbing
                    ? 'M 81.5 46.2 L 71.2 48.2'
                    : isCelebrating
                      ? 'M 71.5 46.2 C 74.5 44.5, 78.5 44.5, 81.5 46.5'
                      : 'M 71.5 47.2 C 74.5 46.4, 78.5 46.4, 81.5 47.4'
                }
                stroke="#11141C"
                strokeWidth="1.7"
                strokeLinecap="round"
              />

              {/* Subtle 3D Nose Bridge */}
              <path d="M 63.6 58.6 L 64.6 60.4" stroke="#C5937F" strokeWidth="1.25" strokeLinecap="round" />

              {/* Mouth — joyful bright open smile on happy emotion! */}
              {isCelebrating ? (
                <g>
                  <path
                    d="M 58.2 63.6 C 61.5 64.6, 66.5 64.6, 69.8 63.6 C 68.8 69.4, 59.2 69.4, 58.2 63.6 Z"
                    fill="#D9535E"
                    stroke="#8C333B"
                    strokeWidth="1"
                  />
                  <path
                    d="M 60.5 66.8 C 62.5 68.4, 65.5 68.4, 67.5 66.8"
                    stroke="#FCA5A5"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              ) : isThrowing ? (
                <path
                  d="M 60.5 65.5 C 62.5 64.2, 65.5 64.2, 67.5 65.5 C 66 67.6, 62 67.6, 60.5 65.5 Z"
                  fill="#B25954"
                />
              ) : isGrabbing ? (
                <ellipse cx="64" cy="65.8" rx="2.4" ry="2" fill="#B25954" />
              ) : (
                <path
                  d="M 60.5 65.6 C 62.8 66.6, 65.2 66.6, 67.5 65.4"
                  stroke="#8C4F4A"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              )}

              {/* Front 3D Layered Bob Hair & Bangs */}
              <path
                d="M 32 46 C 33 24, 48 14, 64 14 C 80 14, 95 24, 96 46 C 96 57, 94 68, 89 76 C 87 68, 88 57, 86 45 C 83 37, 77 33, 71 32 L 66 47 L 64 33 L 58 49 L 54 34 L 46 46 L 42 44 C 40 56, 41 68, 39 76 C 34 68, 32 57, 32 46 Z"
                fill="url(#mikasa3dHair)"
              />

              {/* Sculpted 3D Anime Halo Crown Specular Sheen */}
              <path
                d="M 44 29 C 50 24.5, 57 23.2, 62 24.2 M 69 24.2 C 75.5 24.8, 81.5 27.5, 86 33"
                stroke="#94A3B8"
                strokeOpacity="0.58"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 48 27 C 53 24.5, 57 24, 60 24.5"
                stroke="#E2E8F0"
                strokeOpacity="0.42"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </g>

            {/* Right Articulated 3D Throwing Arm */}
            <g
              className="transition-transform duration-200 ease-out"
              style={{
                transformOrigin: '83px 86px',
                transform: isGrabbing
                  ? 'rotate(-68deg) translate(2px, -4px)'
                  : isThrowing
                    ? 'rotate(-128deg) translate(4px, -6px)'
                    : isCelebrating
                      ? 'rotate(-62deg) translate(2px, -4px)'
                      : isDragging
                        ? 'rotate(-28deg)'
                        : 'rotate(0deg)',
              }}
            >
              <path
                d="M 84 84 C 93 89, 96 97, 93 105 C 90 107, 85 106, 83 102 L 80 90 Z"
                fill="url(#mikasa3dJacket)"
                stroke="#53321B"
                strokeWidth="1.1"
              />
              <circle cx="90.5" cy="104.5" r="4.7" fill="url(#mikasa3dSkin)" stroke="#C6947B" strokeWidth="0.9" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

/**
 * Compact 3D-shaded circular Mikasa portrait for the chat panel header.
 */
export function MikasaPortraitBadge({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-full bg-[#FAF8F5] dark:bg-[#25211E] border border-[#DC2626]/45 shadow-inner overflow-hidden flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="26 14 76 76" className="w-full h-full">
        <defs>
          <radialGradient id="mikasaBadgeSkin" cx="44%" cy="38%" r="62%">
            <stop offset="0%" stopColor="#FFF4EA" />
            <stop offset="65%" stopColor="#FBE2D0" />
            <stop offset="100%" stopColor="#DFAD97" />
          </radialGradient>
        </defs>
        <path
          d="M 33 48 C 30 62, 31 74, 37 82 L 91 82 C 97 74, 98 62, 95 48 C 92 26, 79 16, 64 16 C 49 16, 36 26, 33 48 Z"
          fill="#141720"
        />
        <path
          d="M 39 46 C 39 30, 50 24, 64 24 C 78 24, 89 30, 89 46 C 89 60, 80 73, 64 74 C 48 73, 39 60, 39 46 Z"
          fill="url(#mikasaBadgeSkin)"
        />
        <path d="M 44.5 63.2 L 49.5 64.4" stroke="#C47A74" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="52" cy="54.2" r="4.2" fill="#2B3442" />
        <circle cx="50.5" cy="52.4" r="1.4" fill="#FFFFFF" />
        <circle cx="76" cy="54.2" r="4.2" fill="#2B3442" />
        <circle cx="74.5" cy="52.4" r="1.4" fill="#FFFFFF" />
        <path d="M 60.5 65.5 C 62.8 66.6, 65.2 66.6, 67.5 65.4" stroke="#8C4F4A" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M 33 46 C 34 25, 48 15, 64 15 C 80 15, 94 25, 95 46 C 95 57, 94 67, 89 75 C 87 68, 88 57, 86 45 C 83 37, 77 33, 71 32 L 66 47 L 64 33 L 58 49 L 54 34 L 46 46 L 42 44 C 40 56, 41 68, 39 75 C 34 67, 33 57, 33 46 Z"
          fill="#141720"
        />
        <path
          d="M 45 28 C 51 24.5, 58 23.5, 62 24.2"
          stroke="#94A3B8"
          strokeOpacity="0.55"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M 41 72 C 47 68, 81 68, 87 72 C 90 78, 87 86, 80 87 C 69 89, 59 89, 48 87 C 41 86, 38 78, 41 72 Z"
          fill="#DC2626"
        />
      </svg>
    </div>
  );
}
