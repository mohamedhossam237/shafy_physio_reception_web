// The "دكتور شافي AI" mascot, the same drawing as the mobile app (mobile/src/DoctorMascot.js).
const NAVY = '#0F2454';
const RAYS = ['M116 30 L101 21', 'M110 50 L94 50', 'M204 30 L219 21', 'M210 50 L226 50', 'M136 12 L130 0', 'M184 12 L190 0'];

export default function DoctorMascot({ size = 44, float = false, wave = false, className = '', style }) {
  const height = size * (420 / 320);
  return (
    <svg
      viewBox="0 0 320 420"
      width={size}
      height={height}
      role="img"
      aria-label="دكتور شافي AI"
      className={`shafy-mascot ${float ? 'shafy-mascot-float' : ''} ${className}`}
      style={{ display: 'block', overflow: 'visible', ...style }}
    >
      <ellipse cx="160" cy="404" rx="90" ry="10" fill="rgba(15,36,84,.14)" />
      <g stroke={NAVY} strokeWidth="5" strokeLinecap="round">
        {RAYS.map(d => <path key={d} d={d} />)}
      </g>
      <path d="M131 64 V46 a29 29 0 0 1 58 0 V64 z" fill="#A42423" />
      <path d="M143 58 V47 a17 17 0 0 1 10 -15" stroke="#ffffff" strokeOpacity=".55" strokeWidth="6" strokeLinecap="round" fill="none" />
      <rect x="122" y="62" width="76" height="13" rx="5" fill={NAVY} />
      <path d="M84 232 L64 280 L60 300" stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="59" cy="306" r="13" fill="#fff" stroke={NAVY} strokeWidth="4" />
      <rect x="132" y="326" width="15" height="58" rx="6" fill={NAVY} />
      <rect x="174" y="326" width="15" height="58" rx="6" fill={NAVY} />
      <path d="M112 392 a19 12 0 0 1 36 -10 l0 10z" fill={NAVY} />
      <path d="M208 392 a19 12 0 0 0 -36 -10 l0 10z" fill={NAVY} />
      <rect x="86" y="74" width="148" height="240" rx="30" fill={NAVY} />
      <rect x="96" y="84" width="128" height="160" rx="20" fill="#E4F1FC" />
      <g fill="#7FA6DD">
        <rect x="108" y="99" width="3" height="5" rx="1" />
        <rect x="113" y="96" width="3" height="8" rx="1" />
        <rect x="118" y="93" width="3" height="11" rx="1" />
      </g>
      <rect x="146" y="95" width="28" height="7" rx="3.5" fill={NAVY} />
      <rect x="196" y="94" width="16" height="9" rx="2.5" fill="none" stroke="#7FA6DD" strokeWidth="2" />
      <rect x="198" y="96" width="10" height="5" rx="1" fill="#3FC26B" />
      <ellipse cx="117" cy="176" rx="10" ry="6" fill="#F7B6C2" opacity=".8" />
      <ellipse cx="203" cy="176" rx="10" ry="6" fill="#F7B6C2" opacity=".8" />
      <path d="M122 128 q12 -8 24 -2" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <path d="M174 126 q12 -6 24 2" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <ellipse cx="135" cy="150" rx="8.5" ry="11" fill={NAVY} />
      <ellipse cx="185" cy="150" rx="8.5" ry="11" fill={NAVY} />
      <circle cx="138" cy="145" r="3" fill="#fff" />
      <circle cx="188" cy="145" r="3" fill="#fff" />
      <path d="M143 182 q17 22 34 0 z" fill={NAVY} />
      <path d="M151 192 q9 -7 18 0 q-9 6 -18 0z" fill="#F27C8F" />
      <path d="M80 236 q0 -18 18 -18 h124 q18 0 18 18 v74 q0 18 -18 18 h-124 q-18 0 -18 -18z" fill="#fff" stroke={NAVY} strokeWidth="4" />
      <path d="M126 220 L160 270 L194 220z" fill={NAVY} />
      <path d="M154 226 h12 l4 34 -10 12 -10 -12z" fill="#C0272D" />
      <path d="M126 220 L160 274 M194 220 L160 274" stroke={NAVY} strokeWidth="4" fill="none" />
      <path d="M126 220 L142 290" stroke="#dfe8f5" strokeWidth="3" />
      <path d="M194 220 L178 290" stroke="#dfe8f5" strokeWidth="3" />
      <path d="M120 222 q6 52 40 56 q34 -4 40 -56" stroke="#116EB1" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M200 226 q4 30 2 44" stroke="#116EB1" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="202" cy="276" r="8" fill="#fff" stroke="#116EB1" strokeWidth="4" />
      <circle cx="202" cy="276" r="3" fill="#38BDF8" />
      <rect x="98" y="276" width="34" height="30" rx="6" fill="#fff" stroke={NAVY} strokeWidth="3.5" />
      <rect x="106" y="262" width="5" height="18" rx="2" fill="#C0272D" />
      <rect x="115" y="266" width="5" height="14" rx="2" fill="#2563EB" />
      <rect x="176" y="288" width="54" height="34" rx="6" fill="#fff" stroke={NAVY} strokeWidth="3" />
      <rect x="196" y="283" width="14" height="6" rx="2" fill="#2563EB" />
      <image href="/shafy-logo.png" x="180" y="291" width="46" height="31" preserveAspectRatio="xMidYMid meet" />
      <g className={wave ? 'shafy-mascot-arm shafy-mascot-wave' : 'shafy-mascot-arm'}>
        <path d="M236 232 L268 206 L278 170" stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="279" cy="160" r="14" fill="#fff" stroke={NAVY} strokeWidth="4" />
      </g>
    </svg>
  );
}
