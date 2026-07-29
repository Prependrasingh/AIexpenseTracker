import { useMemo } from 'react'
import { demoTransactions } from '../../data/demoTransactions'

const DashboardPreview = () => {
  const totals = useMemo(() => {
    const income = demoTransactions.filter((item) => item.amount > 0).reduce((sum, item) => sum + item.amount, 0)
    const expenses = demoTransactions.filter((item) => item.amount < 0).reduce((sum, item) => sum + Math.abs(item.amount), 0)
    return { income, expenses, balance: income - expenses }
  }, [])

  return (
    <div className="dashboard-card" aria-label="Expense dashboard preview">
      <div className="card-header">
        <div>
          <span className="muted">Available balance</span>
          <strong>${totals.balance.toLocaleString()}</strong>
        </div>
        <span className="status-pill">Live</span>
      </div>

      <div className="chart-bars">
        {[62, 88, 46, 74, 54, 92, 68].map((height, index) => (
          <span key={height + index} style={{ height: `${height}%` }} />
        ))}
      </div>

      <div className="stats-row">
        <div><small>Income</small><b>${totals.income}</b></div>
        <div><small>Spent</small><b>${totals.expenses}</b></div>
        <div><small>Saved</small><b>31%</b></div>
      </div>

      <div className="transactions">
        {demoTransactions.map((item) => (
          <div className="transaction" key={item.label}>
            <span style={{ background: item.color }} />
            <p>{item.label}</p>
            <b>{item.amount > 0 ? '+' : '-'}${Math.abs(item.amount)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

export default DashboardPreview
