import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import OfflineDetector from './components/OfflineDetector.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <OfflineDetector />
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
