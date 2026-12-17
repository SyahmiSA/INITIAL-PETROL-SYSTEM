
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { T, font } from './theme'
import { exportExpensesWorkbook } from './utils/expenseExcel'

const fmt = (v) =>
  Number(v || 0).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

const saleOf = (c) => {
  if (Number(c.total_sales || 0) > 0) {
    return Number(c.total_sales)
  }

  return (
    Number(c.cash_sales || 0) +
    Number(c.card_sales || 0) +
    Number(c.ewallet_sales || 0) +
    Number(c.others_sales || 0)
  )
}

const getSalesBreakdown = (c) => {
  const detailedTotal =
    Number(c.counter_cash_sales || 0) +
    Number(c.counter_card_sales || 0) +
    Number(c.pump_card_sales || 0) +
    Number(c.pump_setel_sales || 0) +
    Number(c.others_sales || 0)

  const hasDetailedSales =
    detailedTotal > 0 || Number(c.total_sales || 0) > 0

  if (hasDetailedSales) {
    return {
      counterCash: Number(c.counter_cash_sales || 0),
      counterCard: Number(c.counter_card_sales || 0),
      pumpCard: Number(c.pump_card_sales || 0),
      pumpSetel: Number(c.pump_setel_sales || 0),
      others: Number(c.others_sales || 0),
      total: Number(c.total_sales || detailedTotal)
    }
  }

  return {
    counterCash: Number(c.cash_sales || 0),
    counterCard: Number(c.card_sales || 0),
    pumpCard: 0,
    pumpSetel: Number(c.ewallet_sales || 0),
    others: Number(c.others_sales || 0),
    total: saleOf(c)
  }
}

const dayKey = (value) => {
  const d = new Date(value)

  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  )
}

function OwnerDashboard({ profile, handleLogout }) {
  const [dashboard, setDashboard] = useState({
    sales: 0,
    expenses: 0,
    cashiers: 0,
    activeShifts: 0,
    recentShifts: []
  })

  const [cashiers, setCashiers] = useState([])
  const [pendingCashiers, setPendingCashiers] = useState([])
  const [expenseRecords, setExpenseRecords] = useState([])
  const [closingRecords, setClosingRecords] = useState([])

  const todayString = dayKey(new Date())

  const [selectedCashier, setSelectedCashier] = useState('all')
  const [startDate, setStartDate] = useState(todayString)
  const [endDate, setEndDate] = useState(todayString)

  const [showAddForm, setShowAddForm] = useState(false)

  const [newCashier, setNewCashier] = useState({
    full_name: '',
    email: '',
    password: ''
  })

  const [saving, setSaving] = useState(false)
  const [processingApproval, setProcessingApproval] = useState(null)
  const [pageLoading, setPageLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [activePage, setActivePage] = useState('dashboard')

  // LOAD DASHBOARD
  const loadDashboard = useCallback(async () => {
    if (!profile || profile.role !== 'owner') return

    setPageLoading(true)

    try {
      const now = new Date()
      const start = new Date(now)
      start.setHours(0, 0, 0, 0)

      const end = new Date(now)
      end.setHours(23, 59, 59, 999)

      const [
        salesResult,
        expensesResult,
        cashiersResult,
        shiftsResult,
        recentResult
      ] = await Promise.all([
        supabase
          .from('shift_closings')
          .select('cash_sales, card_sales, ewallet_sales, others_sales, total_sales')
          .gte('closed_at', start.toISOString())
          .lte('closed_at', end.toISOString()),

        supabase
          .from('expenses')
          .select('amount')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString()),

        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'cashier')
          .eq('approval_status', 'approved'),

        supabase
          .from('shifts')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'open'),

        supabase
          .from('shifts')
          .select(`
            id,
            cashier_id,
            shift_date,
            shift_type,
            status,
            opened_at,
            profiles:cashier_id ( full_name )
          `)
          .order('opened_at', { ascending: false })
          .limit(5)
      ])

      const errors = [
        salesResult.error,
        expensesResult.error,
        cashiersResult.error,
        shiftsResult.error,
        recentResult.error
      ].filter(Boolean)

      if (errors.length > 0) {
        throw new Error(errors[0].message)
      }

      const sales = (salesResult.data || []).reduce(
        (total, item) => total + saleOf(item),
        0
      )

      const expenses = (expensesResult.data || []).reduce(
        (total, item) => total + Number(item.amount || 0),
        0
      )

      setDashboard({
        sales,
        expenses,
        cashiers: cashiersResult.count || 0,
        activeShifts: shiftsResult.count || 0,
        recentShifts: recentResult.data || []
      })
    } catch (error) {
      console.error('DASHBOARD ERROR:', error)
      setMessage('Dashboard error: ' + error.message)
    } finally {
      setPageLoading(false)
    }
  }, [profile])

  // LOAD CASHIERS
  const loadCashiers = useCallback(async () => {
    if (!profile || profile.role !== 'owner') return

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, created_at, is_approved, approval_status')
      .eq('role', 'cashier')
      .order('created_at', { ascending: false })

    if (error) {
      setMessage('Cashier error: ' + error.message)
      return
    }

    setCashiers(data || [])
  }, [profile])

  // LOAD PENDING REGISTRATIONS
  const loadPendingCashiers = useCallback(async () => {
    if (!profile || profile.role !== 'owner') return

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, created_at, is_approved, approval_status')
      .eq('role', 'cashier')
      .eq('approval_status', 'pending')
      .order('created_at', { ascending: false })

    if (error) {
      setMessage('Pending registration error: ' + error.message)
      return
    }

    setPendingCashiers(data || [])
  }, [profile])

  // APPROVE OR REJECT REGISTRATION
  async function handleApproval(userId, approved) {
    const action = approved ? 'approve' : 'reject'

    const confirmed = window.confirm(
      approved
        ? 'Are you sure you want to approve this cashier account?'
        : 'Are you sure you want to reject this cashier registration?'
    )

    if (!confirmed) return

    setProcessingApproval(userId)
    setMessage('')

    try {
      // Use the set_cashier_status RPC
      const { error } = await supabase.rpc(
        'set_cashier_status',
        {
          p_user_id: userId,
          p_status: approved ? 'approved' : 'rejected'
        }
      )

      if (error) throw error

      setMessage(
        approved
          ? 'Cashier account approved successfully!'
          : 'Cashier registration rejected successfully!'
      )

      await Promise.all([
        loadPendingCashiers(),
        loadCashiers(),
        loadDashboard()
      ])
    } catch (error) {
      console.error('APPROVAL ERROR:', error)
      setMessage(`Unable to ${action} cashier: ${error.message}`)
    } finally {
      setProcessingApproval(null)
    }
  }

  // LOAD EXPENSE RECORDS
  const loadExpenses = useCallback(async () => {
    if (!profile || profile.role !== 'owner') return

    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) {
      setMessage('Expense error: ' + error.message)
      return
    }

    setExpenseRecords(data || [])
  }, [profile])

  // LOAD SHIFT CLOSING REPORTS
  const loadClosings = useCallback(async () => {
    if (!profile || profile.role !== 'owner') return

    try {
      const { data: closings, error: closingError } = await supabase
        .from('shift_closings')
        .select('*')
        .order('closed_at', { ascending: false })
        .limit(500)

      if (closingError) throw closingError

      const closingList = closings || []

      if (closingList.length === 0) {
        setClosingRecords([])
        return
      }

      const shiftIds = [
        ...new Set(closingList.map(item => item.shift_id))
      ].filter(Boolean)

      if (shiftIds.length === 0) {
        setClosingRecords([])
        return
      }

      const { data: shifts, error: shiftError } = await supabase
        .from('shifts')
        .select(`
          id,
          cashier_id,
          shift_date,
          shift_type,
          opening_cash
        `)
        .in('id', shiftIds)

      if (shiftError) throw shiftError

      const shiftMap = {}

      ;(shifts || []).forEach(shift => {
        shiftMap[shift.id] = shift
      })

      const cashierMap = {}

      cashiers.forEach(cashier => {
        cashierMap[cashier.id] = cashier.full_name
      })

      setClosingRecords(
        closingList.map(closing => {
          const shift = shiftMap[closing.shift_id]

          return {
            ...closing,
            shift,
            cashier_name: shift
              ? cashierMap[shift.cashier_id] || 'Unknown Cashier'
              : 'Unknown Cashier'
          }
        })
      )
    } catch (error) {
      console.error('CLOSING REPORT ERROR:', error)
      setMessage('Closing report error: ' + error.message)
    }
  }, [profile, cashiers])

  // INITIAL LOAD
  useEffect(() => {
    loadDashboard()
    loadCashiers()
    loadPendingCashiers()
    loadExpenses()
  }, [
    loadDashboard,
    loadCashiers,
    loadPendingCashiers,
    loadExpenses
  ])

  useEffect(() => {
    loadClosings()
  }, [loadClosings])

  // CREATE CASHIER MANUALLY
  async function handleCreateCashier(e) {
    e.preventDefault()

    setSaving(true)
    setMessage('')

    try {
      const { data, error } = await supabase.functions.invoke(
        'create-cashier',
        {
          body: {
            full_name: newCashier.full_name.trim(),
            email: newCashier.email.trim(),
            password: newCashier.password
          }
        }
      )

      if (error) {
        console.error('EDGE FUNCTION ERROR:', error)

        let details = ''

        if (error.context) {
          try {
            details = await error.context.text()
          } catch {
            details = ''
          }
        }

        throw new Error(details || error.message)
      }

      if (data?.error) {
        throw new Error(data.error)
      }

      setMessage('Cashier created successfully!')

      setNewCashier({
        full_name: '',
        email: '',
        password: ''
      })

      setShowAddForm(false)

      await Promise.all([
        loadCashiers(),
        loadPendingCashiers(),
        loadDashboard()
      ])
    } catch (error) {
      setMessage('Unable to create cashier: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  // REFRESH ALL DATA
  async function handleRefresh() {
    setMessage('')

    await Promise.all([
      loadDashboard(),
      loadCashiers(),
      loadPendingCashiers(),
      loadExpenses(),
      loadClosings()
    ])
  }

  // FILTER EXPENSES
  const filteredExpenses = expenseRecords.filter(item => {
    const cashierMatch =
      selectedCashier === 'all' ||
      item.created_by === selectedCashier

    const recordDate = dayKey(item.created_at)

    const dateMatch =
      (!startDate || recordDate >= startDate) &&
      (!endDate || recordDate <= endDate)

    return cashierMatch && dateMatch
  })

  const filteredExpenseTotal = filteredExpenses.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  )

  const groupTotals = (field, fallback) =>
    Object.values(
      filteredExpenses.reduce((result, item) => {
        const name = item[field] || fallback

        if (!result[name]) {
          result[name] = { name, total: 0 }
        }

        result[name].total += Number(item.amount || 0)
        return result
      }, {})
    ).sort((a, b) => b.total - a.total)

  const categoryBreakdown = groupTotals('category', 'Uncategorized')
  const paymentBreakdown = groupTotals('payment_method', 'cash')

  // EXPORT FILTERED EXPENSES TO EXCEL (ExcelJS)
  async function exportExpensesExcel() {
    if (filteredExpenses.length === 0) {
      setMessage('No expense records available to export.')
      return
    }

    const cashierName =
      selectedCashier === 'all'
        ? 'All Cashiers'
        : cashiers.find(person => person.id === selectedCashier)?.full_name ||
          'Selected Cashier'

    const data = {
      startDate: startDate || '',
      endDate: endDate || '',
      cashierName,
      total: Number(filteredExpenseTotal.toFixed(2)),

      rows: filteredExpenses.map(item => {
        const cashier = cashiers.find(person => person.id === item.created_by)

        return {
          date: item.created_at,
          cashier: cashier?.full_name || 'Unknown Cashier',
          description: item.description || '-',
          category: item.category || 'Uncategorized',
          payment: item.payment_method || 'cash',
          amount: Number(item.amount || 0),
          ref: item.id || '-'
        }
      }),

      categories: categoryBreakdown.map(item => ({
        name: item.name,
        total: Number(item.total.toFixed(2))
      })),

      payments: paymentBreakdown.map(item => ({
        name: item.name,
        total: Number(item.total.toFixed(2))
      }))
    }

    const safeStart = (startDate || 'all-dates').replaceAll('-', '')
    const safeEnd = (endDate || 'all-dates').replaceAll('-', '')
    const safeCashier =
      selectedCashier === 'all'
        ? 'All_Cashiers'
        : cashierName.replace(/[^a-zA-Z0-9_-]/g, '_')

    const fileName =
      `Expense_Report_${safeStart}_to_${safeEnd}_${safeCashier}.xlsx`

    try {
      await exportExpensesWorkbook(data, fileName)
      setMessage('Excel expense report exported successfully!')
    } catch (error) {
      console.error('Excel export failed:', error)
      setMessage('Unable to export Excel report: ' + (error?.message || 'Unknown error'))
    }
  }

  // FILTER CLOSING REPORTS
  const filteredClosings = closingRecords.filter(item => {
    const cashierMatch =
      selectedCashier === 'all' ||
      item.shift?.cashier_id === selectedCashier

    const dateValue = item.closed_at || item.shift?.shift_date

    if (!dateValue) return false

    const recordDate = dayKey(dateValue)

    const dateMatch =
      (!startDate || recordDate >= startDate) &&
      (!endDate || recordDate <= endDate)

    return cashierMatch && dateMatch
  })

  const formatMoney = fmt

  // FILTER UI
  const filters = (
    <div style={styles.filterGrid}>
      <div style={styles.filterField}>
        <label>Filter by Cashier</label>

        <select
          style={styles.input}
          value={selectedCashier}
          onChange={e => setSelectedCashier(e.target.value)}
        >
          <option value="all">All Cashiers</option>

          {cashiers
            .filter(cashier => cashier.approval_status === 'approved')
            .map(cashier => (
              <option key={cashier.id} value={cashier.id}>
                {cashier.full_name}
              </option>
            ))}
        </select>
      </div>

      <div style={styles.filterField}>
        <label>Start Date</label>
        <input
          style={styles.input}
          type="date"
          value={startDate}
          onChange={e => setStartDate(e.target.value)}
        />
      </div>

      <div style={styles.filterField}>
        <label>End Date</label>
        <input
          style={styles.input}
          type="date"
          value={endDate}
          onChange={e => setEndDate(e.target.value)}
        />
      </div>
    </div>
  )

  // EXPENSE BREAKDOWN
  const breakdownList = (items, upper) =>
    items.map(item => {
      const percentage =
        filteredExpenseTotal > 0
          ? (item.total / filteredExpenseTotal) * 100
          : 0

      return (
        <div key={item.name} style={styles.breakdownItem}>
          <div style={styles.breakdownHeader}>
            <strong>
              {upper
                ? item.name.replaceAll('_', ' ').toUpperCase()
                : item.name}
            </strong>

            <strong>RM {formatMoney(item.total)}</strong>
          </div>

          <div style={styles.progressBackground}>
            <div
              style={{
                ...styles.progressBar,
                width: `${percentage}%`
              }}
            />
          </div>

          <small>{percentage.toFixed(1)}%</small>
        </div>
      )
    })

  const navItems = [
    ['dashboard', 'Dashboard'],
    ['approvals', 'Cashier Approvals'],
    ['cashiers', 'Cashier Management'],
    ['expenses', 'Expense Monitoring'],
    ['closings', 'Shift Closing Report']
  ]

  const pageTitle =
    activePage === 'dashboard'
      ? 'Owner Dashboard'
      : activePage === 'approvals'
        ? 'Cashier Approvals'
        : activePage === 'cashiers'
          ? 'Cashier Management'
          : activePage === 'expenses'
            ? 'Expense Monitoring'
            : 'Shift Closing Report'

  return (
    <div style={styles.app}>
      <aside style={styles.sidebar}>
        <h2 style={{ color: T.card }}>PETRONAS SYSTEM</h2>

        <p style={{ color: T.sage, marginBottom: 14 }}>
          OWNER PANEL
        </p>

        {navItems.map(([key, label]) => (
          <button
            key={key}
            style={{
              ...styles.navButton,
              ...(activePage === key ? styles.activeNav : {})
            }}
            onClick={() => setActivePage(key)}
          >
            {label}
            {key === 'approvals' && pendingCashiers.length > 0
              ? ` (${pendingCashiers.length})`
              : ''}
          </button>
        ))}

        <button style={styles.navButton} onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main style={styles.main}>
        <header style={styles.header}>
          <div>
            <h1>{pageTitle}</h1>
            <p>Welcome, {profile.full_name}</p>
          </div>

          <button
            style={styles.refreshButton}
            onClick={handleRefresh}
            disabled={pageLoading || processingApproval !== null}
          >
            {pageLoading ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </header>

        {message && (
          <p
            style={
              message.toLowerCase().includes('successfully')
                ? styles.success
                : styles.error
            }
          >
            {message}
          </p>
        )}

        {/* DASHBOARD */}
        {activePage === 'dashboard' && (
          <>
            <div style={styles.grid}>
              <StatCard title="Total Sales Today" value={dashboard.sales} />
              <StatCard title="Expenses Today" value={dashboard.expenses} />
              <StatCard
                title="Total Approved Cashiers"
                value={dashboard.cashiers}
                money={false}
              />
              <StatCard
                title="Active Shifts"
                value={dashboard.activeShifts}
                money={false}
              />
            </div>

            <TodayChart
              sales={dashboard.sales}
              expenses={dashboard.expenses}
            />

            <section style={styles.panel}>
              <h2>Recent Shift Records</h2>

              {pageLoading && <p>Loading records...</p>}

              {!pageLoading && dashboard.recentShifts.length === 0 && (
                <p>No shift records available yet.</p>
              )}

              {dashboard.recentShifts.map(shift => (
                <div key={shift.id} style={styles.record}>
                  <div>
                    <strong>{shift.shift_type?.toUpperCase()}</strong>
                    <p>Date: {shift.shift_date}</p>
                    <small>
                      Cashier: {shift.profiles?.full_name || 'Unknown Cashier'}
                    </small>
                  </div>

                  <span
                    style={{
                      ...styles.statusTag,
                      ...(shift.status === 'open'
                        ? styles.openTag
                        : styles.closedTag)
                    }}
                  >
                    {shift.status?.toUpperCase()}
                  </span>
                </div>
              ))}
            </section>
          </>
        )}

        {/* CASHIER APPROVALS */}
        {activePage === 'approvals' && (
          <section style={styles.panel}>
            <div style={styles.sectionHeader}>
              <div>
                <h2>Pending Cashier Registrations</h2>
                <p>Review accounts created through the Sign Up page.</p>
              </div>

              <span style={styles.pendingCount}>
                {pendingCashiers.length} PENDING
              </span>
            </div>

            {pendingCashiers.length === 0 ? (
              <div style={styles.emptyState}>
                <h3>No Pending Registrations</h3>
                <p>
                  There are currently no new cashier accounts waiting for approval.
                </p>
              </div>
            ) : (
              pendingCashiers.map(cashier => (
                <div key={cashier.id} style={styles.approvalCard}>
                  <div style={styles.approvalInfo}>
                    <h3>{cashier.full_name}</h3>
                    <p>
                      Registered:{' '}
                      {new Date(cashier.created_at).toLocaleString('en-MY')}
                    </p>
                    <span style={styles.pendingTag}>PENDING APPROVAL</span>
                  </div>

                  <div style={styles.approvalActions}>
                    <button
                      style={styles.approveButton}
                      disabled={processingApproval !== null}
                      onClick={() => handleApproval(cashier.id, true)}
                    >
                      {processingApproval === cashier.id
                        ? 'Processing...'
                        : 'Approve'}
                    </button>

                    <button
                      style={styles.rejectButton}
                      disabled={processingApproval !== null}
                      onClick={() => handleApproval(cashier.id, false)}
                    >
                      {processingApproval === cashier.id
                        ? 'Processing...'
                        : 'Reject'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* CASHIER MANAGEMENT */}
        {activePage === 'cashiers' && (
          <section style={styles.panel}>
            <div style={styles.sectionHeader}>
              <h2>Cashier List</h2>

              <button
                style={styles.primaryButton}
                onClick={() => {
                  setMessage('')
                  setShowAddForm(!showAddForm)
                }}
              >
                {showAddForm ? 'Cancel' : '+ Add Cashier'}
              </button>
            </div>

            {showAddForm && (
              <form style={styles.formBox} onSubmit={handleCreateCashier}>
                <h3>Register New Cashier</h3>
                <p>
                  Cashiers created by the Owner should be automatically approved.
                </p>

                <label>Full Name</label>
                <input
                  style={styles.input}
                  value={newCashier.full_name}
                  onChange={e =>
                    setNewCashier({
                      ...newCashier,
                      full_name: e.target.value
                    })
                  }
                  required
                />

                <label>Email</label>
                <input
                  style={styles.input}
                  type="email"
                  value={newCashier.email}
                  onChange={e =>
                    setNewCashier({
                      ...newCashier,
                      email: e.target.value
                    })
                  }
                  required
                />

                <label>Temporary Password (minimum 8 characters)</label>
                <input
                  style={styles.input}
                  type="password"
                  minLength={8}
                  value={newCashier.password}
                  onChange={e =>
                    setNewCashier({
                      ...newCashier,
                      password: e.target.value
                    })
                  }
                  required
                />

                <button style={styles.primaryButton} disabled={saving}>
                  {saving ? 'Creating...' : 'Create Cashier'}
                </button>
              </form>
            )}

            {cashiers.length === 0 && <p>No cashiers registered yet.</p>}

            {cashiers.map(cashier => (
              <div key={cashier.id} style={styles.record}>
                <div>
                  <strong>{cashier.full_name}</strong>
                  <p>
                    Created:{' '}
                    {new Date(cashier.created_at).toLocaleDateString()}
                  </p>
                </div>

                <span
                  style={{
                    ...styles.roleTag,
                    ...(cashier.approval_status === 'pending'
                      ? styles.pendingTag
                      : cashier.approval_status === 'rejected'
                        ? styles.rejectedTag
                        : {})
                  }}
                >
                  {(cashier.approval_status || 'approved').toUpperCase()}
                </span>
              </div>
            ))}
          </section>
        )}

        {/* EXPENSE MONITORING */}
        {activePage === 'expenses' && (
          <section style={styles.panel}>
            <h2>Expense Monitoring</h2>
            <p>View and monitor expenses recorded by all cashiers.</p>

            {filters}

            <div style={styles.expenseSummary}>
              <span>Total Expenses (Filtered)</span>
              <h2>RM {formatMoney(filteredExpenseTotal)}</h2>
              <small>{filteredExpenses.length} expense record(s)</small>
            </div>

            <div style={styles.breakdownGrid}>
              <div style={styles.breakdownCard}>
                <h3>Expenses by Category</h3>
                {categoryBreakdown.length === 0
                  ? <p>No category data available.</p>
                  : breakdownList(categoryBreakdown, false)}
              </div>

              <div style={styles.breakdownCard}>
                <h3>Expenses by Payment Method</h3>
                {paymentBreakdown.length === 0
                  ? <p>No payment data available.</p>
                  : breakdownList(paymentBreakdown, true)}
              </div>
            </div>

            <div style={styles.sectionHeader}>
              <h3 style={{ marginTop: 30 }}>Expense Records</h3>
              <button
                style={styles.exportButton}
                onClick={exportExpensesExcel}
                disabled={filteredExpenses.length === 0}
              >
                Export Excel (.xlsx)
              </button>
            </div>

            {filteredExpenses.length === 0 ? (
              <p>No expense records found for the selected filters.</p>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.expenseTable}>
                  <thead>
                    <tr>
                      <th style={styles.expenseTh}>Date & Time</th>
                      <th style={styles.expenseTh}>Cashier</th>
                      <th style={styles.expenseTh}>Description</th>
                      <th style={styles.expenseTh}>Category</th>
                      <th style={styles.expenseTh}>Payment</th>
                      <th style={styles.expenseTh}>Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredExpenses.map(item => {
                      const cashier = cashiers.find(
                        person => person.id === item.created_by
                      )

                      return (
                        <tr key={item.id}>
                          <td style={styles.expenseTd}>
                            {new Date(item.created_at).toLocaleString('en-MY')}
                          </td>
                          <td style={styles.expenseTd}>
                            {cashier?.full_name || 'Unknown Cashier'}
                          </td>
                          <td style={styles.expenseTd}>{item.description}</td>
                          <td style={styles.expenseTd}>{item.category || '-'}</td>
                          <td style={styles.expenseTd}>
                            {item.payment_method || 'Cash'}
                          </td>
                          <td style={styles.expenseTd}>
                            <strong>RM {formatMoney(item.amount)}</strong>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* SHIFT CLOSING REPORT */}
        {activePage === 'closings' && (
          <section style={styles.panel}>
            <h2>Shift Closing Report</h2>
            <p>
              Review the sales, expenses and cash reconciliation submitted by each cashier.
            </p>

            {filters}

            <div style={styles.expenseSummary}>
              <span>Total Closing Reports (Filtered)</span>
              <h2>{filteredClosings.length}</h2>
              <small>Based on the selected cashier and closing date.</small>
            </div>

            <div style={styles.breakdownGrid}>
              <SalesMixChart closings={filteredClosings} />
              <DailySalesChart closings={filteredClosings} />
            </div>

            <h3 style={{ marginTop: 30 }}>Closing Records</h3>

            {filteredClosings.length === 0 ? (
              <p>No closing reports found for the selected filters.</p>
            ) : (
              filteredClosings.map(item => {
                const shift = item.shift || {}
                const sales = getSalesBreakdown(item)
                const difference = Number(item.cash_difference || 0)

                const metric = (label, value) => (
                  <div style={styles.closingMetric} key={label}>
                    <span>{label}</span>
                    <strong>RM {formatMoney(value)}</strong>
                  </div>
                )

                return (
                  <div key={item.id} style={styles.closingCard}>
                    <div style={styles.closingHeader}>
                      <div>
                        <h3>{shift.shift_type?.toUpperCase() || 'SHIFT'}</h3>
                        <p>
                          Cashier: <strong>{item.cashier_name}</strong>
                        </p>
                        <small>Shift Date: {shift.shift_date || '-'}</small>
                        <br />
                        <small>
                          Closed:{' '}
                          {item.closed_at
                            ? new Date(item.closed_at).toLocaleString('en-MY')
                            : '-'}
                        </small>
                      </div>

                      <div style={styles.closingStatus}>
                        <span style={styles.closedTag}>CLOSED</span>
                      </div>
                    </div>

                    <h4 style={styles.subHeading}>Sales Breakdown</h4>

                    <div style={styles.closingGrid}>
                      {metric('Counter Cash Sales', sales.counterCash)}
                      {metric('Counter Card Sales', sales.counterCard)}
                      {metric('Pump Card Sales', sales.pumpCard)}
                      {metric('Pump Setel Sales', sales.pumpSetel)}
                      {metric('Other Sales', sales.others)}
                    </div>

                    <div style={styles.totalSalesBox}>
                      <span>Total Station Sales</span>
                      <h2>RM {formatMoney(sales.total)}</h2>
                    </div>

                    <h4 style={styles.subHeading}>Cash Reconciliation</h4>

                    <div style={styles.closingGrid}>
                      {metric('Opening Cash', shift.opening_cash)}
                      {metric('Cash Expenses / Paid Out', item.cash_paid_out)}
                      {metric('Expected Cash', item.expected_cash)}
                      {metric('Actual Cash', item.actual_cash)}
                    </div>

                    <div
                      style={{
                        ...styles.differenceBox,
                        ...(difference < 0
                          ? styles.shortageBox
                          : difference > 0
                            ? styles.overageBox
                            : styles.balancedBox)
                      }}
                    >
                      <div>
                        <strong>Cash Difference</strong>
                        <p>
                          {difference < 0
                            ? 'Cash Shortage'
                            : difference > 0
                              ? 'Cash Surplus'
                              : 'Balanced'}
                        </p>
                      </div>

                      <h2>RM {formatMoney(Math.abs(difference))}</h2>
                    </div>

                    {item.notes && (
                      <div style={styles.notesBox}>
                        <strong>Cashier Notes</strong>
                        <p>{item.notes}</p>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </section>
        )}
      </main>
    </div>
  )
}

// TODAY CHART
function TodayChart({ sales, expenses }) {
  const max = Math.max(sales, expenses, 1)

  const rows = [
    ['Sales', sales, T.green],
    ['Expenses', expenses, T.clay]
  ]

  return (
    <section style={styles.panel}>
      <h2>Today at a Glance</h2>

      {rows.map(([name, value, color]) => (
        <div key={name} style={styles.breakdownItem}>
          <div style={styles.breakdownHeader}>
            <strong>{name}</strong>
            <strong>RM {fmt(value)}</strong>
          </div>

          <div style={styles.progressBackground}>
            <div
              style={{
                ...styles.progressBar,
                background: color,
                width: `${(value / max) * 100}%`
              }}
            />
          </div>
        </div>
      ))}

      <p style={{ marginTop: 16 }}>
        Net today: <strong>RM {fmt(sales - expenses)}</strong>
      </p>
    </section>
  )
}

// SALES MIX CHART
function SalesMixChart({ closings }) {
  const parts = [
    ['Counter Cash', 'counterCash', T.green],
    ['Counter Card', 'counterCard', T.sage],
    ['Pump Card', 'pumpCard', T.gold],
    ['Pump Setel', 'pumpSetel', T.clay],
    ['Others', 'others', T.muted]
  ].map(([name, key, color]) => ({
    name,
    color,
    total: closings.reduce(
      (sum, closing) => sum + getSalesBreakdown(closing)[key],
      0
    )
  }))

  const total = parts.reduce((sum, part) => sum + part.total, 0)
  let acc = 0

  const stops = parts.map(part => {
    const from = acc
    acc += total ? (part.total / total) * 100 : 0
    return `${part.color} ${from}% ${acc}%`
  }).join(', ')

  return (
    <div style={styles.breakdownCard}>
      <h3>Sales by Payment Method</h3>

      {total === 0 ? (
        <p>No sales data for the selected filters.</p>
      ) : (
        <div style={styles.donutRow}>
          <div
            style={{
              ...styles.donut,
              background: `conic-gradient(${stops})`
            }}
          >
            <div style={styles.donutHole}>RM {fmt(total)}</div>
          </div>

          <div>
            {parts.map(part => (
              <div key={part.name} style={styles.legendItem}>
                <span
                  style={{
                    ...styles.dot,
                    background: part.color
                  }}
                />
                {part.name}: <strong>RM {fmt(part.total)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// DAILY SALES CHART
function DailySalesChart({ closings }) {
  const byDay = {}

  closings.forEach(closing => {
    if (!closing.closed_at) return
    const key = dayKey(closing.closed_at)
    byDay[key] = (byDay[key] || 0) + saleOf(closing)
  })

  const days = Object.entries(byDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)

  const max = Math.max(...days.map(([, value]) => value), 1)

  return (
    <div style={styles.breakdownCard}>
      <h3>Daily Sales</h3>

      {days.length === 0 ? (
        <p>No sales data for the selected filters.</p>
      ) : (
        <div style={styles.barsRow}>
          {days.map(([day, value]) => (
            <div
              key={day}
              style={styles.barCol}
              title={`${day}: RM ${fmt(value)}`}
            >
              <div
                style={{
                  ...styles.barFill,
                  height: `${(value / max) * 100}%`
                }}
              />
              <small style={styles.barLabel}>{day.slice(5)}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// STAT CARD
function StatCard({ title, value, money = true }) {
  return (
    <div style={styles.statCard}>
      <p>{title}</p>
      <h2>{money ? `RM ${fmt(value)}` : value}</h2>
    </div>
  )
}

// STYLES
const styles = {
  app: {
    minHeight: '100vh',
    display: 'flex',
    background: T.cream,
    fontFamily: font,
    color: T.ink
  },

  sidebar: {
    width: 250,
    minWidth: 220,
    background: `linear-gradient(180deg, ${T.greenDark}, #2d6148)`,
    color: T.card,
    padding: '28px 20px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  },

  navButton: {
    padding: '12px 14px',
    border: 'none',
    borderRadius: 12,
    background: 'rgba(255,250,240,0.08)',
    color: T.card,
    textAlign: 'left',
    fontWeight: 600
  },

  activeNav: {
    background: T.cream,
    color: T.greenDark
  },

  main: {
    flex: 1,
    padding: '32px 36px',
    minWidth: 0
  },

  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 15,
    flexWrap: 'wrap',
    marginBottom: 28
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 18
  },

  statCard: {
    background: T.card,
    padding: 22,
    borderRadius: 20,
    border: `1px solid ${T.line}`,
    boxShadow: T.shadow
  },

  panel: {
    background: T.card,
    padding: 26,
    borderRadius: 20,
    marginTop: 24,
    border: `1px solid ${T.line}`,
    boxShadow: T.shadow
  },

  record: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '15px 0',
    borderBottom: `1px solid ${T.line}`
  },

  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap'
  },

  formBox: {
    background: T.cream,
    padding: 22,
    borderRadius: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    margin: '20px 0',
    border: `1px solid ${T.line}`
  },

  input: {
    padding: '12px 14px',
    border: '1.5px solid #cfdcc9',
    borderRadius: 12,
    fontSize: 15,
    marginBottom: 6,
    width: '100%'
  },

  primaryButton: {
    padding: '12px 20px',
    background: T.green,
    color: T.card,
    border: 'none',
    borderRadius: 12,
    fontWeight: 700
  },

  exportButton: {
    padding: '12px 20px',
    background: '#217346',
    color: '#ffffff',
    border: 'none',
    borderRadius: 12,
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: 20
  },

  refreshButton: {
    padding: '12px 20px',
    background: T.mint,
    color: T.greenDark,
    border: '1px solid #cfdcc9',
    borderRadius: 12,
    fontWeight: 700
  },

  filterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 16,
    marginTop: 20
  },

  filterField: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  },

  expenseSummary: {
    background: T.mint,
    padding: 22,
    borderRadius: 16,
    marginTop: 22,
    color: T.greenDark
  },

  breakdownGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 18,
    marginTop: 22
  },

  breakdownCard: {
    background: T.cream,
    padding: 22,
    borderRadius: 16,
    border: `1px solid ${T.line}`,
    minWidth: 0
  },

  breakdownItem: {
    marginTop: 18
  },

  breakdownHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 10,
    fontSize: 14,
    marginBottom: 8
  },

  progressBackground: {
    width: '100%',
    height: 10,
    background: '#e6dcc3',
    borderRadius: 20,
    overflow: 'hidden'
  },

  progressBar: {
    height: '100%',
    background: T.green,
    borderRadius: 20
  },

  tableWrapper: {
    overflowX: 'auto',
    marginTop: 20,
    border: `1px solid ${T.line}`,
    borderRadius: 14
  },

  expenseTable: {
    width: '100%',
    minWidth: 850,
    borderCollapse: 'collapse'
  },

  expenseTh: {
    textAlign: 'left',
    padding: 13,
    background: T.mint,
    color: T.greenDark,
    borderBottom: `1px solid ${T.line}`,
    fontSize: 13,
    whiteSpace: 'nowrap'
  },

  expenseTd: {
    padding: 13,
    borderBottom: `1px solid ${T.line}`,
    fontSize: 14,
    whiteSpace: 'nowrap'
  },

  roleTag: {
    background: T.mint,
    color: T.greenDark,
    padding: '6px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700
  },

  pendingCount: {
    background: '#f3e6c4',
    color: '#7a5a14',
    padding: '9px 14px',
    borderRadius: 20,
    fontWeight: 700,
    fontSize: 12
  },

  pendingTag: {
    background: '#f3e6c4',
    color: '#7a5a14',
    padding: '6px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700
  },

  rejectedTag: {
    background: '#f6dedb',
    color: '#8a2f27',
    padding: '6px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700
  },

  approvalCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 18,
    flexWrap: 'wrap',
    background: T.cream,
    border: `1px solid ${T.line}`,
    borderRadius: 16,
    padding: 20,
    marginTop: 16
  },

  approvalInfo: {
    flex: 1,
    minWidth: 200
  },

  approvalActions: {
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap'
  },

  approveButton: {
    padding: '11px 20px',
    background: T.green,
    color: T.card,
    border: 'none',
    borderRadius: 10,
    fontWeight: 700
  },

  rejectButton: {
    padding: '11px 20px',
    background: '#f6dedb',
    color: '#8a2f27',
    border: 'none',
    borderRadius: 10,
    fontWeight: 700
  },

  emptyState: {
    textAlign: 'center',
    padding: 35,
    marginTop: 18,
    background: T.cream,
    borderRadius: 16,
    border: `1px dashed ${T.line}`
  },

  statusTag: {
    padding: '6px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700
  },

  openTag: {
    background: '#f3e6c4',
    color: '#7a5a14'
  },

  closedTag: {
    background: T.mint,
    color: T.greenDark,
    padding: '6px 12px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700
  },

  closingCard: {
    border: `1px solid ${T.line}`,
    borderRadius: 18,
    padding: 22,
    marginTop: 18,
    background: T.card
  },

  closingHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 15,
    flexWrap: 'wrap',
    paddingBottom: 15,
    borderBottom: `1px solid ${T.line}`
  },

  closingStatus: {
    display: 'flex',
    alignItems: 'center'
  },

  subHeading: {
    marginTop: 22,
    marginBottom: 12,
    color: T.greenDark,
    fontWeight: 700
  },

  closingGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 12
  },

  closingMetric: {
    background: T.cream,
    padding: 14,
    borderRadius: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    fontSize: 14
  },

  totalSalesBox: {
    background: T.mint,
    color: T.greenDark,
    padding: 18,
    borderRadius: 14,
    marginTop: 14,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap'
  },

  differenceBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    padding: 18,
    borderRadius: 14,
    marginTop: 20
  },

  balancedBox: {
    background: T.mint,
    color: T.greenDark
  },

  shortageBox: {
    background: '#f6dedb',
    color: '#8a2f27'
  },

  overageBox: {
    background: '#f3e6c4',
    color: '#7a5a14'
  },

  notesBox: {
    background: T.cream,
    borderLeft: `4px solid ${T.gold}`,
    padding: 14,
    marginTop: 18,
    borderRadius: 8
  },

  error: {
    color: '#8a2f27',
    background: '#f6dedb',
    padding: 12,
    borderRadius: 12
  },

  success: {
    color: T.greenDark,
    background: T.mint,
    padding: 12,
    borderRadius: 12
  },

  donutRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 22,
    flexWrap: 'wrap',
    marginTop: 16
  },

  donut: {
    width: 150,
    height: 150,
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  },

  donutHole: {
    width: 94,
    height: 94,
    borderRadius: '50%',
    background: T.cream,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 700,
    textAlign: 'center',
    padding: 6
  },

  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    margin: '6px 0'
  },

  dot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
    display: 'inline-block',
    flexShrink: 0
  },

  barsRow: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 8,
    height: 170,
    marginTop: 16
  },

  barCol: {
    flex: 1,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    minWidth: 0
  },

  barFill: {
    width: '100%',
    maxWidth: 34,
    background: T.green,
    borderRadius: '8px 8px 0 0',
    minHeight: 3
  },

  barLabel: {
    marginTop: 6,
    color: T.muted,
    fontSize: 11
  }
}

export default OwnerDashboard
