import React, { useRef, useEffect, useState } from 'react'
import jsQR from 'jsqr'
import { X } from 'lucide-react'

export default function QRScanner({ onScan, onClose }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [error, setError] = useState(null)
  const [scanning, setScanning] = useState(true)
  const animRef = useRef(null)

  useEffect(() => {
    let stream = null

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play()
          scanLoop()
        }
      } catch (e) {
        setError('Camera access denied. Please allow camera permissions.')
      }
    }

    const scanLoop = () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || !scanning) return

      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.height = video.videoHeight
        canvas.width = video.videoWidth
        const ctx = canvas.getContext('2d')
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code) {
          setScanning(false)
          onScan(code.data)
          return
        }
      }
      animRef.current = requestAnimationFrame(scanLoop)
    }

    startCamera()

    return () => {
      if (stream) stream.getTracks().forEach(t => t.stop())
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [])

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
      zIndex: 1000, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: 360 }}>
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: -48, right: 0,
            background: 'rgba(255,255,255,0.1)', border: 'none',
            borderRadius: '50%', width: 40, height: 40,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'white',
          }}
        >
          <X size={20} />
        </button>

        <p style={{ color: 'white', textAlign: 'center', fontWeight: 700, fontSize: '1.1rem', marginBottom: 16 }}>
          📷 Scan Venue QR Code
        </p>

        {error ? (
          <div style={{ background: '#fee2e2', borderRadius: 12, padding: 16, textAlign: 'center', color: '#991b1b' }}>
            {error}
          </div>
        ) : (
          <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '3px solid #22d3ee' }}>
            <video ref={videoRef} style={{ width: '100%', display: 'block' }} playsInline muted />
            {/* Scanning overlay corners */}
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {[['top:12px;left:12px', 'top', 'left'],
                ['top:12px;right:12px', 'top', 'right'],
                ['bottom:12px;left:12px', 'bottom', 'left'],
                ['bottom:12px;right:12px', 'bottom', 'right']].map(([pos, v, h], i) => (
                <div key={i} style={{
                  position: 'absolute', [v]: 12, [h]: 12,
                  width: 32, height: 32,
                  borderTop: v === 'top' ? '3px solid #22d3ee' : 'none',
                  borderBottom: v === 'bottom' ? '3px solid #22d3ee' : 'none',
                  borderLeft: h === 'left' ? '3px solid #22d3ee' : 'none',
                  borderRight: h === 'right' ? '3px solid #22d3ee' : 'none',
                }} />
              ))}
              {/* Scan line */}
              <div style={{
                position: 'absolute', top: '50%', left: 0, right: 0,
                height: 2, background: 'rgba(34,211,238,0.7)',
                animation: 'scan-line 2s ease-in-out infinite',
              }} />
            </div>
          </div>
        )}

        <p style={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', fontSize: '12px', marginTop: 12 }}>
          Point your camera at the venue's QR code to check in and earn points
        </p>
      </div>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <style>{`
        @keyframes scan-line {
          0%,100% { transform: translateY(-80px); }
          50%      { transform: translateY(80px); }
        }
      `}</style>
    </div>
  )
}
