import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('App crashed:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          background: 'linear-gradient(160deg, #0a0a1e 0%, #1a0a1e 100%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '2rem', textAlign: 'center',
        }}>
          <div style={{ maxWidth: 400 }}>
            <div style={{ fontSize: '4rem', marginBottom: 12 }}>💥</div>
            <h1 style={{ fontFamily: 'Poppins,sans-serif', fontWeight: 900, color: 'white', fontSize: '1.6rem', margin: '0 0 8px' }}>
              Something went wrong
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '14px', marginBottom: 8, lineHeight: 1.6 }}>
              The app hit an unexpected error. This has been noted and we'll fix it soon.
            </p>
            <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px', marginBottom: 28, fontFamily: 'monospace', background: 'rgba(255,255,255,0.05)', padding: '8px 12px', borderRadius: 8 }}>
              {this.state.error?.message || 'Unknown error'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/' }}
                style={{
                  padding: '13px', background: 'linear-gradient(135deg,#22d3ee,#3b82f6)',
                  border: 'none', borderRadius: 999, color: 'white',
                  fontWeight: 800, fontSize: '15px', cursor: 'pointer',
                  fontFamily: 'Poppins,sans-serif',
                }}
              >
                🔄 Reload App
              </button>
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                style={{
                  padding: '13px', background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)', borderRadius: 999,
                  color: 'rgba(255,255,255,0.6)', fontWeight: 700, fontSize: '14px', cursor: 'pointer',
                }}
              >
                ← Try Again
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
