import React from 'react'

export default function QRCode({ value, size = 180 }) {
  const url = `https://chart.googleapis.com/chart?chs=${size}x${size}&cht=qr&chl=${encodeURIComponent(value)}&choe=UTF-8`
  return (
    <div style={{ display: 'inline-block', padding: 12, background: 'white', borderRadius: 12 }}>
      <img src={url} width={size} height={size} alt="QR Code" style={{ display: 'block' }} />
    </div>
  )
}
