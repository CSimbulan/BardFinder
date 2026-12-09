import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function PageHeader({ title, subtitle, right }) {
  const navigate = useNavigate()
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '16px 1rem 12px',
      position: 'sticky', top: 0, zIndex: 50,
      background: 'rgba(10,10,30,0.92)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'rgba(255,255,255,0.07)',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 999, padding: '7px 14px',
          color: 'rgba(255,255,255,0.7)', fontWeight: 700, fontSize: '13px',
          cursor: 'pointer', transition: 'all 0.2s',
        }}
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Title */}
      <div style={{ textAlign: 'center', flex: 1 }}>
        <h1 style={{ fontFamily:'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.1rem', margin: 0, lineHeight: 1.2 }}>
          {title}
        </h1>
        {subtitle && <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: '11px', margin: 0 }}>{subtitle}</p>}
      </div>

      {/* Right slot */}
      <div style={{ minWidth: 64, display: 'flex', justifyContent: 'flex-end' }}>
        {right || null}
      </div>
    </div>
  )
}
