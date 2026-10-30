import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const customStorage = {
  getItem: (key) => {
    return window.localStorage.getItem(key) || window.sessionStorage.getItem(key)
  },
  setItem: (key, value) => {
    const rememberMe = window.localStorage.getItem('jobusor_remember_me') === 'true'
    if (rememberMe) {
      window.localStorage.setItem(key, value)
      window.sessionStorage.removeItem(key)
    } else {
      window.sessionStorage.setItem(key, value)
      window.localStorage.removeItem(key)
    }
  },
  removeItem: (key) => {
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
    window.localStorage.removeItem('jobusor_remember_me')
  }
}

export const supabase =
  supabaseUrl && supabaseKey 
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          storage: customStorage,
          storageKey: 'jobusor-auth-token'
        }
      }) 
    : null
