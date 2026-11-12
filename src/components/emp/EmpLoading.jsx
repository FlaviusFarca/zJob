export default function EmpLoading({ message = 'Se încarcă...', full = true }) {
  return (
    <div className={`emp-loading${full ? ' emp-loading--full' : ''}`}>
      <span className="emp-loading__spinner" />
      <span className="emp-loading__message">{message}</span>
    </div>
  )
}
