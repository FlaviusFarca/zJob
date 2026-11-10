import { useState } from 'react'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function SettingsPage() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()

  // Change password state
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState(null)
  const [passwordError, setPasswordError] = useState(null)

  // Delete account state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    setPasswordError(null)
    setPasswordMessage(null)

    if (password.length < 8) {
      return setPasswordError(t('settings.password_min'))
    }
    if (password !== confirmPassword) {
      return setPasswordError(t('settings.password_mismatch'))
    }

    setPasswordLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setPasswordLoading(false)

    if (error) {
      setPasswordError(error.message)
    } else {
      setPasswordMessage(t('settings.password_updated'))
      setPassword('')
      setConfirmPassword('')
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== t('settings.delete_keyword')) {
      return setDeleteError(t('settings.delete_keyword_error', { keyword: t('settings.delete_keyword') }))
    }

    setDeleteLoading(true)
    setDeleteError(null)

    // Apelează funcția RPC definită în 011_account_settings.sql
    const { error } = await supabase.rpc('delete_user_account')
    
    setDeleteLoading(false)

    if (error) {
      setDeleteError(error.message)
    } else {
      // Ștergerea a reușit, delogăm utilizatorul și trimitem pe home
      await signOut()
      navigate('/')
    }
  }

  return (
    <div className="dash-layout">
      <main className="dash-main">
        <div style={{ maxWidth: '600px', margin: '0 auto', background: '#fff', borderRadius: '12px', padding: '32px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
          <h1 style={{ margin: '0 0 24px', fontSize: '24px', color: '#0f172a' }}>{t('settings.title')}</h1>

          {/* Sectiunea Securitate (Parola) */}
          <div style={{ marginBottom: '40px' }}>
            <h2 style={{ fontSize: '18px', color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', marginBottom: '20px' }}>{t('settings.security')}</h2>
            
            <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('settings.new_password')}</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#475569', marginBottom: '8px' }}>{t('settings.confirm_password')}</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
                  required
                />
              </div>

              {passwordError && <div style={{ color: '#dc2626', fontSize: '14px' }}>{passwordError}</div>}
              {passwordMessage && <div style={{ color: '#059669', fontSize: '14px' }}>{passwordMessage}</div>}

              <button
                type="submit"
                disabled={passwordLoading}
                style={{ alignSelf: 'flex-start', padding: '10px 20px', background: 'var(--c-accent)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', opacity: passwordLoading ? 0.7 : 1 }}
              >
                {passwordLoading ? t('settings.updating') : t('settings.update_password')}
              </button>
            </form>
          </div>

          {/* Sectiunea Danger Zone */}
          <div>
            <h2 style={{ fontSize: '18px', color: '#dc2626', borderBottom: '1px solid #fee2e2', paddingBottom: '12px', marginBottom: '20px' }}>{t('settings.danger_zone')}</h2>
            <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '16px' }}>
              {t('settings.delete_warning', { data: profile?.role === 'candidat' ? t('settings.candidate_data') : t('settings.employer_data') })}
            </p>
            <button
              onClick={() => setShowDeleteModal(true)}
              style={{ padding: '10px 20px', background: '#fef2f2', color: '#dc2626', border: '1px solid #f87171', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
            >
              {t('settings.delete_account')}
            </button>
          </div>
        </div>

        {/* Modal de confirmare stergere */}
        {showDeleteModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div style={{ background: '#fff', padding: '32px', borderRadius: '12px', maxWidth: '400px', width: '90%' }}>
              <h3 style={{ margin: '0 0 16px', color: '#0f172a' }}>{t('settings.are_you_sure')}</h3>
              <p style={{ fontSize: '14px', color: '#475569', marginBottom: '24px' }}>
                {t('settings.type_keyword')} <strong>{t('settings.delete_keyword')}</strong> {t('settings.to_confirm')}
              </p>
              
              <input
                type="text"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder={t('settings.delete_keyword')}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', marginBottom: '16px', fontFamily: 'monospace' }}
              />

              {deleteError && <div style={{ color: '#dc2626', fontSize: '14px', marginBottom: '16px' }}>{deleteError}</div>}

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  style={{ padding: '10px 16px', background: 'transparent', border: 'none', color: '#64748b', fontWeight: 600, cursor: 'pointer' }}
                >
                  {t('settings.cancel')}
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading}
                  style={{ padding: '10px 16px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', opacity: deleteLoading ? 0.7 : 1 }}
                >
                  {deleteLoading ? t('settings.deleting') : t('settings.confirm_delete')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
