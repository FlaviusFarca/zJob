export default function EmpTable({ columns, rows, rowKey = 'id', emptyMessage = 'Nu există înregistrări' }) {
  if (!rows || rows.length === 0) {
    return (
      <div className="emp-table-wrap">
        <div className="emp-empty-table">{emptyMessage}</div>
      </div>
    )
  }

  return (
    <div className="emp-table-wrap">
      <table className="emp-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="emp-table__cell" scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[rowKey] || row.id} className="emp-table__row">
              {columns.map((col) => (
                <td key={col.key} className="emp-table__cell">
                  {typeof col.render === 'function' ? col.render(row, col.key) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
