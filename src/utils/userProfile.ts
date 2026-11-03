/**
 * User Profile & Onboarding State Management for Parchment
 * Offline-first, local storage with backend settings sync
 */

export interface UserProfile {
  userName: string
  hasCompletedOnboarding: boolean
  storageRoot?: string
  syncPreference?: 'none' | 'google-drive' | 'icloud'
}

const USER_NAME_KEY = 'parchment_user_name'
const ONBOARDED_KEY = 'parchment_has_onboarded'
const SYNC_PREF_KEY = 'parchment_sync_preference'

export function getUserName(): string {
  const local = localStorage.getItem(USER_NAME_KEY)
  if (local && local.trim()) return local.trim()
  return ''
}

export function getCurrentAuthor(): string {
  const name = getUserName()
  return name || 'You'
}

export function setUserName(name: string): void {
  const trimmed = name.trim()
  localStorage.setItem(USER_NAME_KEY, trimmed)
  // Sync to settings endpoint if launcher is running
  fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName: trimmed }),
  }).catch(() => {})
}

export function hasCompletedOnboarding(): boolean {
  return localStorage.getItem(ONBOARDED_KEY) === 'true'
}

export function setOnboardingCompleted(completed: boolean): void {
  localStorage.setItem(ONBOARDED_KEY, completed ? 'true' : 'false')
  fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hasCompletedOnboarding: completed }),
  }).catch(() => {})
}

export function getSyncPreference(): 'none' | 'google-drive' | 'icloud' {
  const local = localStorage.getItem(SYNC_PREF_KEY)
  if (local === 'google-drive' || local === 'icloud') return local
  return 'none'
}

export function setSyncPreference(pref: 'none' | 'google-drive' | 'icloud'): void {
  localStorage.setItem(SYNC_PREF_KEY, pref)
}

/**
 * Loads profile from server /api/settings if available
 */
export async function syncUserProfileFromBackend(): Promise<void> {
  try {
    const res = await fetch('/api/settings')
    if (res.ok) {
      const data = await res.json()
      if (data.userName && !localStorage.getItem(USER_NAME_KEY)) {
        localStorage.setItem(USER_NAME_KEY, data.userName)
      }
      if (data.hasCompletedOnboarding !== undefined && localStorage.getItem(ONBOARDED_KEY) === null) {
        localStorage.setItem(ONBOARDED_KEY, data.hasCompletedOnboarding ? 'true' : 'false')
      }
    }
  } catch {}
}
