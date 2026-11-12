export default function EmpCard({ children, className = '', style }) {
  return (
    <div className={`emp-card ${className}`} style={style}>
      {children}
    </div>
  )
}
