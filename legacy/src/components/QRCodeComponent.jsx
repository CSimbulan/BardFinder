import React from 'react'

// Uses Google Charts API to generate QR code — no npm package needed
export default function QRCode({ value, size = 200, label }) {
  if (!value) return null

  const encoded = encodeURIComponent(value)
  const url = `https://chart.googleapis.com/chart?chs=${size}x${size}&cht=qr&chl=${encoded}&choe=UTF-8`

  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
      <div style={{
        background:'white',
        borderRadius:'1.25rem',
        padding:12,
        boxShadow:'0 8px 32px rgba(0,0,0,0.5)',
      }}>
        <img
          src={url}
          alt="QR Code"
          width={size}
          height={size}
          style={{ display:'block', borderRadius:8 }}
        />
      </div>
      {label && (
        <p style={{ color:'rgba(255,255,255,0.5)', fontSize:'12px', fontWeight:600, textAlign:'center', margin:0 }}>
          {label}
        </p>
      )}
    </div>
  )
}
