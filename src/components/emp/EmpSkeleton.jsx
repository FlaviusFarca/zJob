export default function EmpSkeleton({ count = 3, height = '16px', className = '' }) {
  const items = Array.from({ length: count }, (_, i) => (
    <span key={i} className="emp-skeleton__line" style={{ height }} />
  ))
  return <div className={`emp-skeleton ${className}`}>{items}</div>
}
