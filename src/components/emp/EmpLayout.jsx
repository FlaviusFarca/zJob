export default function EmpLayout({ title, subtitle, action, children }) {
  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', padding: '32px 24px 64px' }}>
      {(title || subtitle || action) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '24px',
          }}
        >
          <div>
            {title && (
              <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
                {title}
              </h1>
            )}
            {subtitle && (
              <p style={{ fontSize: '0.9rem', color: '#6b7280', margin: '4px 0 0' }}>
                {subtitle}
              </p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}

      <div>{children}</div>
    </div>
  )
}