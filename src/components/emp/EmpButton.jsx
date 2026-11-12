export default function EmpButton({ children, variant = 'primary', disabled = false, onClick, type = 'button', className = '', style }) {
  const VARIANTS = {
    primary: 'emp-btn--primary',
    secondary: 'emp-btn--secondary',
    danger: 'emp-btn--danger',
    outline: 'emp-btn--outline',
    ghost: 'emp-btn--ghost',
  }
  return (
    <button
      type={type}
      className={`emp-btn ${VARIANTS[variant]} ${className}`}
      disabled={disabled}
      onClick={onClick}
      style={style}
    >
      {children}
    </button>
  )
}
