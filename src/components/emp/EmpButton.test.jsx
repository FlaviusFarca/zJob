import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import EmpButton from './EmpButton'

describe('EmpButton', () => {
  beforeEach(() => {
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({
      getPropertyValue: () => '',
    }))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders button with children', () => {
    render(<EmpButton>Salvează</EmpButton>)
    expect(screen.getByRole('button', { name: 'Salvează' })).toBeInTheDocument()
  })

  it('calls onClick when clicked', () => {
    const handleClick = vi.fn()
    render(<EmpButton onClick={handleClick}>Clipează</EmpButton>)
    fireEvent.click(screen.getByRole('button', { name: 'Clipează' }))
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('does not call onClick when disabled', () => {
    const handleClick = vi.fn()
    render(<EmpButton disabled onClick={handleClick}>Dezactivat</EmpButton>)
    const btn = screen.getByRole('button', { name: 'Dezactivat' })
    expect(btn).toBeDisabled()
    fireEvent.click(btn)
    expect(handleClick).not.toHaveBeenCalled()
  })

  it('applies variant class names', () => {
    render(<EmpButton variant="danger">Șterge</EmpButton>)
    expect(screen.getByRole('button', { name: 'Șterge' })).toHaveClass('emp-btn--danger')
  })

  it('has hover effect via CSS class', () => {
    render(<EmpButton variant="primary">Primar</EmpButton>)
    const btn = screen.getByRole('button', { name: 'Primar' })
    // Hover effect is defined in CSS as .emp-btn--primary:hover:not(:disabled)
    expect(btn).toHaveClass('emp-btn--primary')
    expect(btn).not.toBeDisabled()
  })

  it('renders all variants', () => {
    const variants = ['primary', 'secondary', 'danger', 'outline', 'ghost']
    variants.forEach((variant) => {
      render(<EmpButton variant={variant}>{variant}</EmpButton>)
      expect(screen.getByRole('button', { name: variant })).toHaveClass(`emp-btn--${variant}`)
    })
  })

  it('renders as submit button when type is submit', () => {
    render(<EmpButton type="submit">Trimite</EmpButton>)
    expect(screen.getByRole('button', { name: 'Trimite' })).toHaveAttribute('type', 'submit')
  })
})
