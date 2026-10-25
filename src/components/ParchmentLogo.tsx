import React from 'react'

interface ParchmentLogoProps {
  size?: number
  showWordmark?: boolean
  className?: string
}

export const ParchmentLogo: React.FC<ParchmentLogoProps> = ({
  size = 28,
  showWordmark = false,
  className = '',
}) => {
  return (
    <div
      className={`parchment-logo-container ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size * 0.3,
        userSelect: 'none',
      }}
    >
      <img
        src="/parchment_icon.png"
        alt="Parchment Logo"
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          display: 'block',
          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.08))',
        }}
        draggable={false}
      />
      {showWordmark && (
        <span
          className="parchment-wordmark"
          style={{
            fontFamily: "var(--font-serif, 'Fraunces', Georgia, serif)",
            fontSize: size * 0.72,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: 'var(--ink, #1a1815)',
          }}
        >
          parchment
        </span>
      )}
    </div>
  )
}

export default ParchmentLogo
