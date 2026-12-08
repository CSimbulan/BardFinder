import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import FloatingXPProvider from './components/FloatingXP'
import { AuthProvider, useAuth } from './lib/AuthContext'
import Layout from './components/Layout'
import MapPage from './pages/Map'
import DiscoverPage from './pages/Discover'
import MyEventsPage from './pages/MyEvents'
import StorePage from './pages/Store'
import ProfilePage from './pages/Profile'
import AchievementsPage from './pages/Achievements'
import SettingsPage from './pages/Settings'
import OnboardingPage from './pages/Onboarding'
import VenuePage from './pages/Venue'
import ArtistPage from './pages/Artist'
import CreateEventPage from './pages/CreateEvent'
import ManageEventPage from './pages/ManageEvent'
import JoinEventPage from './pages/JoinEvent'
import EventLandingPage from './pages/EventLanding'
import NotFound from './pages/NotFound'
import TermsOfServicePage from './pages/TermsOfService'
import PrivacyPolicyPage from './pages/PrivacyPolicy'
import CommunityGuidelinesPage from './pages/CommunityGuidelines'
import FriendsPage from './pages/Friends'
import CalendarPage from './pages/Calendar'
import RegisterPage from './pages/Register'
import AnalyticsPage from './pages/Analytics'
import AddVenuePage from './pages/AddVenue'
import TestModePage from './pages/TestMode'
import AdminPage from './pages/Admin'
import VenueQRPage from './pages/VenueQR'
import EditCharacterPage from './pages/EditCharacterPage'
import VenueDashboard from './pages/VenueDashboard'
import CharacterCreationPage from './pages/CharacterCreation'

function AppRoutes() {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div style={{ position:'fixed', inset:0, display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0a1e' }}>
        <div style={{ textAlign:'center' }}>
          <div style={{ fontSize:'2.5rem', marginBottom:12, animation:'spin-slow 4s linear infinite' }}>🎵</div>
          <div style={{ width:40, height:40, border:'3px solid rgba(34,211,238,0.2)', borderTop:'3px solid #22d3ee', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 16px' }} />
          <p style={{ color:'rgba(255,255,255,0.5)', fontWeight:700, fontFamily:'Poppins,sans-serif', fontSize:'13px', letterSpacing:'0.1em' }}>LOADING BARDFINDER...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } } @keyframes spin-slow { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/event/:id/landing" element={<EventLandingPage />} />
      {!user ? (
        <>
          <Route path="/event/:id/join" element={<EventLandingPage />} />
          <Route path="/terms"               element={<TermsOfServicePage />} />
          <Route path="/privacy"             element={<PrivacyPolicyPage />} />
          <Route path="/guidelines"          element={<CommunityGuidelinesPage />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<OnboardingPage />} />
        </>
      ) : profile && !profile.character_created ? (
        // New users must create their bard before using the app
        <>
          <Route path="/character"           element={<CharacterCreationPage />} />
          <Route path="/terms"               element={<TermsOfServicePage />} />
          <Route path="/privacy"             element={<PrivacyPolicyPage />} />
          <Route path="/guidelines"          element={<CommunityGuidelinesPage />} />
          <Route path="*"                    element={<Navigate to="/character" replace />} />
        </>
      ) : (
        <>
          <Route path="/"                    element={<Layout><MapPage /></Layout>} />
          <Route path="/map"                 element={<Layout><MapPage /></Layout>} />
          <Route path="/discover"            element={<Layout><DiscoverPage /></Layout>} />
          <Route path="/my-events"           element={<Layout><MyEventsPage /></Layout>} />
          <Route path="/calendar"            element={<Layout><CalendarPage /></Layout>} />
          <Route path="/store"               element={<Layout><StorePage /></Layout>} />
          <Route path="/profile"             element={<Layout><ProfilePage /></Layout>} />
          <Route path="/achievements"        element={<Layout><AchievementsPage /></Layout>} />
          <Route path="/friends"             element={<Layout><FriendsPage /></Layout>} />
          <Route path="/settings"            element={<Layout><SettingsPage /></Layout>} />
          <Route path="/register"            element={<Layout><RegisterPage /></Layout>} />
          <Route path="/add-venue"           element={<Layout><AddVenuePage /></Layout>} />
          <Route path="/venue/:id"           element={<Layout><VenuePage /></Layout>} />
          <Route path="/artist/:name"        element={<Layout><ArtistPage /></Layout>} />
          <Route path="/create-event"        element={<Layout><CreateEventPage /></Layout>} />
          <Route path="/event/:id"           element={<Layout><ManageEventPage /></Layout>} />
          <Route path="/event/:id/join"      element={<Layout><JoinEventPage /></Layout>} />
          <Route path="/event/:id/analytics" element={<Layout><AnalyticsPage /></Layout>} />
          <Route path="/test"               element={<Layout><TestModePage /></Layout>} />
          <Route path="/edit-character"      element={<EditCharacterPage />} />
          <Route path="/character"          element={<CharacterCreationPage />} />
          <Route path="/admin"              element={<Layout><AdminPage /></Layout>} />
          <Route path="/venue/:id/dashboard"    element={<Layout><VenueDashboard /></Layout>} />
          <Route path="/venue/:id/qr"       element={<Layout><VenueQRPage /></Layout>} />
          <Route path="/terms"               element={<TermsOfServicePage />} />
          <Route path="/privacy"             element={<PrivacyPolicyPage />} />
          <Route path="/guidelines"          element={<CommunityGuidelinesPage />} />
          <Route path="/404"                 element={<NotFound />} />
          <Route path="*"                    element={<NotFound />} />
        </>
      )}
    </Routes>
  )

}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <FloatingXPProvider />
        <AppRoutes />
      </Router>
    </AuthProvider>
  )
}
