/** お花の形の達成スタンプ */
export function Stamp({ size, label }: { size: number; label?: string }) {
  return (
    <svg className="mission-stamp" width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <g fill="#ef8d7f">
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index * Math.PI) / 6
          return <circle key={index} cx={40 + Math.cos(angle) * 29} cy={40 + Math.sin(angle) * 29} r="9.5" />
        })}
        <circle cx="40" cy="40" r="31" />
      </g>
      <circle cx="40" cy="40" r="27" fill="none" stroke="#fff" strokeWidth="2.4" strokeDasharray="4 4.5" strokeLinecap="round" />
      {label
        ? <text x="40" y="48.5" fill="#fff" fontSize="24" fontWeight="700" textAnchor="middle">{label}</text>
        : <path d="M27 41l9 9 18-20" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}
