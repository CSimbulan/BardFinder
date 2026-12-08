import React, { useState, useEffect } from 'react'

export default function OfflineDetector() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine)
  const [wasOffline, setWasOffline] = useState(false)
  const [showBack, setShowBack] = useState(false)

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true)
      setWasOffline(true)
      setShowBack(false)
    }

    const handleOnline = () => {
      setIsOffline(false)
      if (wasOffline) {
        setShowBack(true)
        setTimeout(() => setShowBack(false), 3000)
      }
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [wasOffline])

  if (!isOffline && !showBack) return null

  return (
    <div style={{
      position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)',
      zIndex: 9999, whiteSpace: 'nowrap',
      background: isOffline
        ? 'linear-gradient(135deg,#ef4444,#dc2626)'
        : 'linear-gradient(135deg,#22c55e,#16a34a)',
      color: 'white', borderRadius: 999,
      padding: '10px 20px', fontWeight: 700, fontSize: '13px',
      boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
      animation: 'slideDown 0.3s ease',
      display: 'flex', alignItems: 'center', gap: 8,
      fontFamily: 'Poppins,sans-serif',
    }}>
      {isOffline ? (
        <>
          <span style={{ fontSize: '16px' }}>📵</span>
          You're offline — some features won't work
        </>
      ) : (
        <>
          <span style={{ fontSize: '16px' }}>✅</span>
          Back online!
        </>
      )}
      <style>{`
        @keyframes slideDown {
          from { transform: translateX(-50%) translateY(-20px); opacity: 0; }
          to   { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
