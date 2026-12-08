// Wrap every page with this for smooth fade-in transitions
import React from 'react'

export default function PageWrapper({ children }) {
  return (
    <div className="page-enter" style={{ minHeight: '100vh' }}>
      {children}
    </div>
  )
}
