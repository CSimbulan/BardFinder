import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { EditCharacter } from './CharacterCreation'

// Dedicated edit route — no conditional redirects, always shows editor
export default function EditCharacterPage() {
  const { profile, updateProfile } = useAuth()
  const navigate = useNavigate()

  if (!profile) return null

  const handleSave = async (data) => {
    await updateProfile(data)
    navigate('/profile')
  }

  return (
    <EditCharacter
      profile={profile}
      onSave={handleSave}
      onCancel={() => navigate('/profile')}
    />
  )
}
