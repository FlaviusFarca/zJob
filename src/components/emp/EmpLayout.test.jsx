import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mockSignOut = vi.fn()

vi.mock('../../lib/AuthProvider', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'test@test.com' },
    profile: {
      id: 'profile-1',
      first_name: 'Test',
      last_name: 'User',
      role: 'angajator',
      company_profile_complete: true,
    },
    signOut: mockSignOut,
  }),
}))

import EmpLayout from './EmpLayout'

const customRender = (ui, { pathname = '/dashboard' } = {}) => {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <EmpLayout>{ui}</EmpLayout>
    </MemoryRouter>
  )
}

describe('EmpLayout navigation', () => {
  beforeEach(() => {
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({
      getPropertyValue: () => '',
    }))
    mockSignOut.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the zJob brand logo', () => {
    customRender(<div>Content</div>)
    expect(screen.getByRole('link', { name: /zJob/i })).toBeInTheDocument()
  })

  it('renders nav items in the topbar', () => {
    customRender(<div>Content</div>)
    expect(screen.getByRole('link', { name: 'Panou' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Adaugă firmă' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Joburi' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Postează job' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Setări' })).toBeInTheDocument()
  })

  it('does not render the removed Firme (My Companies) nav item', () => {
    customRender(<div>Content</div>)
    expect(screen.queryByRole('link', { name: 'Firme' })).not.toBeInTheDocument()
  })

  it('highlights the active nav item on exact match', () => {
    customRender(<div>Content</div>, { pathname: '/dashboard' })
    const panou = screen.getByRole('link', { name: 'Panou' })
    expect(panou).toHaveClass('emp-layout__topbar-item--active')
  })

  it('highlights the active nav item on exact match only', () => {
    customRender(<div>Content</div>, { pathname: '/new' })
    const postJob = screen.getByRole('link', { name: 'Postează job' })
    expect(postJob).toHaveClass('emp-layout__topbar-item--active')
    const jobs = screen.getByRole('link', { name: 'Joburi' })
    expect(jobs).not.toHaveClass('emp-layout__topbar-item--active')
  })

  it('does not highlight nav item for unrelated nested routes', () => {
    customRender(<div>Content</div>, { pathname: '/dashboard/jobs/123/applications' })
    const jobs = screen.getByRole('link', { name: 'Joburi' })
    expect(jobs).not.toHaveClass('emp-layout__topbar-item--active')
  })

  it('calls signOut when Deconectare button is clicked', () => {
    customRender(<div>Content</div>)
    fireEvent.click(screen.getByRole('button', { name: /Deconectare/i }))
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })
})
