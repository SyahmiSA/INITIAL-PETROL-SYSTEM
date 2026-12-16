
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { T, font } from './theme'

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'card', label: 'Card' },
  { value: 'ewallet', label: 'E-Wallet' },
  { value: 'others', label: 'Others' },
]

const SHIFT_TYPES = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
]

const money = (value) => `RM ${Number(value || 0).toFixed(2)}`

const localDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const styles = {
  page: {
    minHeight: '100vh',
    background: T.cream,
    color: T.ink,
    fontFamily: font,
  },
  header: {
    background: `linear-gradient(135deg, ${T.greenDark}, #2d6148)`,
    color: T.card,
    padding: '22px 32px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  container: {
    maxWidth: 1100,
    margin: '0 auto',
    padding: 24,
  },
  card: {
    background: T.card,
    padding: 26,
    borderRadius: 20,
    marginBottom: 22,
    border: `1px solid ${T.line}`,
    boxShadow: T.shadow,
  },
  title: {
    marginTop: 0,
    marginBottom: 16,
    color: T.greenDark,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    marginBottom: 14,
  },
  label: {
    fontWeight: 700,
    fontSize: 14,
    color: '#3b5546',
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '12px 14px',
    border: '1.5px solid #cfdcc9',
    borderRadius: 12,
    fontSize: 15,
    background: '#fffdf7',
    color: T.ink,
  },
  button: {
    border: 'none',
    borderRadius: 12,
    padding: '13px 22px',
    background: T.green,
    color: T.card,
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 15,
  },
  secondaryButton: {
    border: 'none',
    borderRadius: 12,
    padding: '10px 18px',
    background: T.greenDark,
    color: T.card,
    fontWeight: 700,
    cursor: 'pointer',
  },
  dangerButton: {
    border: 'none',
    borderRadius: 12,
    padding: '13px 22px',
    background: '#a4473d',
    color: T.card,
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 15,
  },
  disabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  message: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 18,
    background: T.mint,
    color: T.greenDark,
    border: '1px solid #cfdcc9',
  },
  error: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 18,
    background: '#f6dedb',
    color: '#8a2f27',
    border: '1px solid #e8bcb7',
  },
  tableWrap: {
    width: '100%',
    overflowX: 'auto',
    marginTop: 16,
    border: `1px solid ${T.line}`,
    borderRadius: 14,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: 750,
  },
  th: {
    textAlign: 'left',
    padding: 13,
    background: T.mint,
    color: T.greenDark,
    borderBottom: `1px solid ${T.line}`,
    fontSize: 13,
  },
  td: {
    padding: 13,
    borderBottom: `1px solid ${T.line}`,
    fontSize: 14,
  },
  summary: {
    background: T.mint,
    color: T.greenDark,
    padding: 16,
    borderRadius: 14,
    marginTop: 12,
    lineHeight: 1.8,
  },
  chartBox: {
    background: T.cream,
    border: `1px solid ${T.line}`,
    padding: 20,
    borderRadius: 16,
    marginTop: 18,
  },
  chartRow: {
    marginTop: 14,
  },
  chartHead: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 10,
    fontSize: 14,
    marginBottom: 6,
  },
  chartTrack: {
    width: '100%',
    height: 10,
    background: T.line,
    borderRadius: 20,
    overflow: 'hidden',
  },
  chartFill: {
    height: '100%',
    background: T.green,
    borderRadius: 20,
  },
  sectionHeading: {
    background: T.mint,
    padding: '12px 16px',
    borderRadius: 12,
    color: T.greenDark,
    marginTop: 20,
    marginBottom: 16,
  },
  totalBox: {
    background: T.greenDark,
    color: T.card,
    padding: 22,
    borderRadius: 16,
    marginTop: 20,
  },
}

function ExpenseCategoryChart({ expenses, total }) {
  const rows = Object.values(
    expenses.reduce((acc, item) => {
      const name = item.category || 'Uncategorized'

      acc[name] = acc[name] || {
        name,
        total: 0,
      }

      acc[name].total += Number(item.amount || 0)

      return acc
    }, {})
  ).sort((a, b) => b.total - a.total)

  if (rows.length === 0) return null

  return (
    <div style={styles.chartBox}>
      <h3>Expenses by Category</h3>

      {rows.map((row) => {
        const percent = total > 0
          ? (row.total / total) * 100
          : 0

        return (
          <div key={row.name} style={styles.chartRow}>
            <div style={styles.chartHead}>
              <strong>{row.name}</strong>
              <strong>
                {money(row.total)} ({percent.toFixed(0)}%)
              </strong>
            </div>

            <div style={styles.chartTrack}>
              <div
                style={{
                  ...styles.chartFill,
                  width: `${percent}%`,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function CashierDashboard({ profile, handleLogout }) {
  const [shift, setShift] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [history, setHistory] = useState([])

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // OPEN SHIFT FORM
  const [shiftType, setShiftType] = useState('morning')
  const [openingCash, setOpeningCash] = useState('')

  // EXPENSE FORM
  const [description, setDescription] = useState('')
  const [expenseAmount, setExpenseAmount] = useState('')
  const [expenseCategory, setExpenseCategory] = useState('General')
  const [paymentMethod, setPaymentMethod] = useState('cash')

  // EXPENSE EDITING
  const [editingExpenseId, setEditingExpenseId] = useState(null)

  // NEW CLOSE SHIFT SALES FORM
  const [counterCashSales, setCounterCashSales] = useState('')
  const [counterCardSales, setCounterCardSales] = useState('')
  const [pumpCardSales, setPumpCardSales] = useState('')
  const [pumpSetelSales, setPumpSetelSales] = useState('')
  const [otherSales, setOtherSales] = useState('')

  const [actualCash, setActualCash] = useState('')
  const [closingNotes, setClosingNotes] = useState('')

  // LOAD CASHIER DATA
  const loadData = useCallback(async () => {
    if (!profile?.id) return

    setLoading(true)
    setError('')

    try {
      const { data: openShift, error: shiftError } = await supabase
        .from('shifts')
        .select('*')
        .eq('cashier_id', profile.id)
        .eq('status', 'open')
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (shiftError) throw shiftError

      setShift(openShift || null)

      if (openShift) {
        const { data: expenseData, error: expenseError } = await supabase
          .from('expenses')
          .select('*')
          .eq('shift_id', openShift.id)
          .order('created_at', { ascending: false })

        if (expenseError) throw expenseError

        setExpenses(expenseData || [])
      } else {
        setExpenses([])
      }

      const { data: historyData, error: historyError } = await supabase
        .from('shifts')
        .select('id, shift_date, shift_type, opening_cash, opened_at, closed_at, status')
        .eq('cashier_id', profile.id)
        .order('opened_at', { ascending: false })
        .limit(10)

      if (historyError) throw historyError

      setHistory(historyData || [])
    } catch (err) {
      console.error('Load cashier data error:', err)
      setError(err.message || 'Unable to load cashier data.')
    } finally {
      setLoading(false)
    }
  }, [profile?.id])

  useEffect(() => {
    loadData()
  }, [loadData])

  // OPEN SHIFT
  const openShift = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    const normalizedShiftType = String(shiftType || '')
      .trim()
      .toLowerCase()

    const allowedShiftTypes = [
      'morning',
      'evening',
      'night',
    ]

    if (!allowedShiftTypes.includes(normalizedShiftType)) {
      setError(
        'Invalid shift type. Please select Morning, Evening or Night.'
      )
      return
    }

    const openingAmount = Number(openingCash)

    if (
      openingCash === '' ||
      !Number.isFinite(openingAmount) ||
      openingAmount < 0
    ) {
      setError('Please enter a valid opening cash amount.')
      return
    }

    setBusy(true)

    try {
      const { data, error: insertError } = await supabase
        .from('shifts')
        .insert({
          cashier_id: profile.id,
          shift_date: localDate(),
          shift_type: normalizedShiftType,
          opening_cash: openingAmount,
          status: 'open',
          opened_at: new Date().toISOString(),
        })
        .select()
        .single()

      if (insertError) throw insertError

      setShift(data)
      setOpeningCash('')
      setMessage('Shift opened successfully!')

      await loadData()
    } catch (err) {
      console.error('Open shift error:', err)
      setError(`Unable to open shift: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  // RESET EXPENSE FORM
  const resetExpenseForm = () => {
    setDescription('')
    setExpenseAmount('')
    setExpenseCategory('General')
    setPaymentMethod('cash')
    setEditingExpenseId(null)
  }

  // ADD / EDIT EXPENSE
  const addExpense = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (!shift) {
      setError('Please open a shift first.')
      return
    }

    const amount = Number(expenseAmount)

    if (!description.trim()) {
      setError('Please enter an expense description.')
      return
    }

    if (
      expenseAmount === '' ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError('Please enter a valid expense amount.')
      return
    }

    setBusy(true)

    try {
      if (editingExpenseId) {
        const { data, error: updateError } = await supabase
          .from('expenses')
          .update({
            description: description.trim(),
            amount,
            category: expenseCategory,
            payment_method: paymentMethod,
          })
          .eq('id', editingExpenseId)
          .eq('shift_id', shift.id)
          .eq('created_by', profile.id)
          .select('id')
          .maybeSingle()

        if (updateError) throw updateError

        if (!data) {
          throw new Error(
            'Expense could not be updated. Make sure the shift is still open.'
          )
        }

        setMessage('Expense updated successfully!')
      } else {
        const { error: insertError } = await supabase
          .from('expenses')
          .insert({
            shift_id: shift.id,
            created_by: profile.id,
            description: description.trim(),
            amount,
            category: expenseCategory,
            payment_method: paymentMethod,
          })

        if (insertError) throw insertError

        setMessage('Expense added successfully!')
      }

      resetExpenseForm()
      await loadData()
    } catch (err) {
      console.error('Save expense error:', err)
      setError(`Unable to save expense: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  // START EDIT EXPENSE
  const startEditExpense = (item) => {
    setEditingExpenseId(item.id)
    setDescription(item.description || '')
    setExpenseAmount(String(item.amount || ''))
    setExpenseCategory(item.category || 'General')
    setPaymentMethod(item.payment_method || 'cash')

    setMessage('Editing expense. Make your changes below.')
    setError('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // CANCEL EDIT EXPENSE
  const cancelEditExpense = () => {
    resetExpenseForm()
    setMessage('Expense editing cancelled.')
    setError('')
  }

  // REMOVE EXPENSE
  const removeExpense = async (item) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently remove this expense?\n\n` +
      `Description: ${item.description}\n` +
      `Amount: ${money(item.amount)}\n\n` +
      `This action cannot be undone.`
    )

    if (!confirmed) return

    setMessage('')
    setError('')
    setBusy(true)

    try {
      const { data, error: deleteError } = await supabase
        .from('expenses')
        .delete()
        .eq('id', item.id)
        .eq('shift_id', shift.id)
        .eq('created_by', profile.id)
        .select('id')
        .maybeSingle()

      if (deleteError) throw deleteError

      if (!data) {
        throw new Error(
          'Expense could not be removed. Make sure the shift is still open.'
        )
      }

      if (editingExpenseId === item.id) {
        resetExpenseForm()
      }

      setMessage('Expense removed successfully!')
      await loadData()
    } catch (err) {
      console.error('Remove expense error:', err)
      setError(`Unable to remove expense: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  // RESET CLOSE SHIFT FORM
  const resetClosingForm = () => {
    setCounterCashSales('')
    setCounterCardSales('')
    setPumpCardSales('')
    setPumpSetelSales('')
    setOtherSales('')
    setActualCash('')
    setClosingNotes('')
  }

  // CLOSE SHIFT
  const closeShift = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (!shift) {
      setError('There is no open shift to close.')
      return
    }

    const counterCash = Number(counterCashSales || 0)
    const counterCard = Number(counterCardSales || 0)
    const pumpCard = Number(pumpCardSales || 0)
    const pumpSetel = Number(pumpSetelSales || 0)
    const other = Number(otherSales || 0)
    const actual = Number(actualCash)

    const amounts = [
      counterCash,
      counterCard,
      pumpCard,
      pumpSetel,
      other,
      actual,
    ]

    if (
      actualCash === '' ||
      amounts.some(
        (value) => !Number.isFinite(value) || value < 0
      )
    ) {
      setError(
        'Please enter valid sales and actual cash amounts.'
      )
      return
    }

    // ONLY CASH EXPENSES ARE DEDUCTED FROM CASH
    const cashExpenses = expenses
      .filter(
        (item) =>
          String(item.payment_method || 'cash').toLowerCase() === 'cash'
      )
      .reduce(
        (total, item) => total + Number(item.amount || 0),
        0
      )

    // EXPECTED CASH
    const expected =
      Number(shift.opening_cash || 0) +
      counterCash -
      cashExpenses

    const difference = actual - expected

    // TOTAL SALES
    const totalSales =
      counterCash +
      counterCard +
      pumpCard +
      pumpSetel +
      other

    const confirmed = window.confirm(
      `Close this shift?\n\n` +
      `Total Sales: ${money(totalSales)}\n` +
      `Expected Cash: ${money(expected)}\n` +
      `Actual Cash: ${money(actual)}\n` +
      `Difference: ${money(difference)}`
    )

    if (!confirmed) return

    setBusy(true)

    try {
      // SAVE CLOSING RECORD
      const { error: closingError } = await supabase
        .from('shift_closings')
        .insert({
          shift_id: shift.id,

          // NEW DETAILED SALES COLUMNS
          counter_cash_sales: counterCash,
          counter_card_sales: counterCard,
          pump_card_sales: pumpCard,
          pump_setel_sales: pumpSetel,
          other_sales: other,

          // OLD COLUMNS KEPT FOR EXISTING REPORTS
          cash_sales: counterCash,
          card_sales: counterCard + pumpCard,
          ewallet_sales: pumpSetel,
          others_sales: other,

          cash_paid_out: cashExpenses,
          expected_cash: expected,
          actual_cash: actual,
          notes: closingNotes.trim() || null,
          closed_at: new Date().toISOString(),
        })

      if (closingError) throw closingError

      // UPDATE SHIFT STATUS
      const { data: updatedShift, error: updateError } =
        await supabase
          .from('shifts')
          .update({
            status: 'closed',
            closed_at: new Date().toISOString(),
          })
          .eq('id', shift.id)
          .eq('cashier_id', profile.id)
          .eq('status', 'open')
          .select('id')
          .maybeSingle()

      if (updateError) throw updateError

      if (!updatedShift) {
        throw new Error(
          'Closing record was saved, but the shift status was not updated. Please contact the owner before trying again.'
        )
      }

      resetClosingForm()

      setMessage(
        `Shift closed successfully. Total Sales: ${money(totalSales)}. Cash Difference: ${money(difference)}`
      )

      await loadData()
    } catch (err) {
      console.error('Close shift error:', err)
      setError(`Unable to close shift: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  // LOADING SCREEN
  if (loading) {
    return (
      <div
        style={{
          ...styles.page,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <h2>Loading Cashier Dashboard...</h2>
      </div>
    )
  }

  // EXPENSE TOTALS
  const cashExpenses = expenses
    .filter(
      (item) =>
        String(item.payment_method || 'cash').toLowerCase() === 'cash'
    )
    .reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    )

  const totalExpenses = expenses.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  )

  // SALES CALCULATIONS
  const previewCounterCash = Number(counterCashSales || 0)
  const previewCounterCard = Number(counterCardSales || 0)
  const previewPumpCard = Number(pumpCardSales || 0)
  const previewPumpSetel = Number(pumpSetelSales || 0)
  const previewOther = Number(otherSales || 0)

  const totalSales =
    previewCounterCash +
    previewCounterCard +
    previewPumpCard +
    previewPumpSetel +
    previewOther

  const expectedCash = shift
    ? Number(shift.opening_cash || 0) +
      previewCounterCash -
      cashExpenses
    : 0

  const previewDifference =
    actualCash === ''
      ? null
      : Number(actualCash) - expectedCash

  // REUSABLE MONEY INPUT
  const moneyField = (
    label,
    value,
    setter,
    extra = {}
  ) => (
    <div style={styles.field}>
      <label style={styles.label}>{label}</label>

      <input
        style={styles.input}
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) => setter(event.target.value)}
        placeholder="0.00"
        {...extra}
      />
    </div>
  )

  // DASHBOARD
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h2 style={{ margin: 0, color: T.card }}>
            Cashier Dashboard
          </h2>

          <div style={{ marginTop: 6 }}>
            Welcome, {profile?.full_name || 'Cashier'}
          </div>
        </div>

        <button
          type="button"
          style={{
            ...styles.secondaryButton,
            background: 'rgba(255,250,240,0.18)',
          }}
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      <main style={styles.container}>
        {message && (
          <div style={styles.message}>{message}</div>
        )}

        {error && (
          <div style={styles.error}>{error}</div>
        )}

        {!shift ? (
          // OPEN NEW SHIFT
          <section style={styles.card}>
            <h2 style={styles.title}>Open New Shift</h2>

            <p>
              Enter your shift details and opening cash amount.
            </p>

            <form onSubmit={openShift}>
              <div style={styles.grid}>
                <div style={styles.field}>
                  <label style={styles.label}>Shift Type</label>

                  <select
                    style={styles.input}
                    value={shiftType}
                    onChange={(event) =>
                      setShiftType(event.target.value.toLowerCase())
                    }
                    required
                  >
                    {SHIFT_TYPES.map((item) => (
                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {moneyField(
                  'Opening Cash (RM)',
                  openingCash,
                  setOpeningCash,
                  {
                    placeholder: 'Example: 200',
                    required: true,
                  }
                )}
              </div>

              <button
                type="submit"
                style={{
                  ...styles.button,
                  ...(busy ? styles.disabled : {}),
                }}
                disabled={busy}
              >
                {busy ? 'Opening Shift...' : 'Open Shift'}
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* CURRENT SHIFT */}
            <section style={styles.card}>
              <h2 style={styles.title}>Current Shift</h2>

              <div style={styles.grid}>
                <div>
                  <div style={styles.label}>Shift Type</div>
                  <h3 style={{ textTransform: 'capitalize' }}>
                    {shift.shift_type}
                  </h3>
                </div>

                <div>
                  <div style={styles.label}>Opening Cash</div>
                  <h3>{money(shift.opening_cash)}</h3>
                </div>

                <div>
                  <div style={styles.label}>Shift Date</div>
                  <h3>{shift.shift_date}</h3>
                </div>

                <div>
                  <div style={styles.label}>Status</div>
                  <h3 style={{ color: T.green }}>OPEN</h3>
                </div>
              </div>
            </section>

            {/* ADD / EDIT EXPENSE */}
            <section style={styles.card}>
              <h2 style={styles.title}>
                {editingExpenseId ? 'Edit Expense' : 'Add Expense'}
              </h2>

              {editingExpenseId && (
                <p style={{ color: T.gold, fontWeight: 600 }}>
                  You are currently editing an existing expense.
                </p>
              )}

              <form onSubmit={addExpense}>
                <div style={styles.grid}>
                  <div style={styles.field}>
                    <label style={styles.label}>Description</label>

                    <input
                      style={styles.input}
                      type="text"
                      placeholder="Example: Station supplies"
                      value={description}
                      onChange={(event) =>
                        setDescription(event.target.value)
                      }
                      required
                    />
                  </div>

                  {moneyField(
                    'Amount (RM)',
                    expenseAmount,
                    setExpenseAmount,
                    {
                      min: '0.01',
                      placeholder: 'Example: 25',
                      required: true,
                    }
                  )}

                  <div style={styles.field}>
                    <label style={styles.label}>Category</label>

                    <select
                      style={styles.input}
                      value={expenseCategory}
                      onChange={(event) =>
                        setExpenseCategory(event.target.value)
                      }
                    >
                      <option value="General">General</option>
                      <option value="Food">Food</option>
                      <option value="Supplies">Supplies</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Transport">Transport</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>Payment Method</label>

                    <select
                      style={styles.input}
                      value={paymentMethod}
                      onChange={(event) =>
                        setPaymentMethod(event.target.value)
                      }
                    >
                      {PAYMENT_METHODS.map((item) => (
                        <option
                          key={item.value}
                          value={item.value}
                        >
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="submit"
                    style={{
                      ...styles.button,
                      ...(busy ? styles.disabled : {}),
                    }}
                    disabled={busy}
                  >
                    {busy
                      ? 'Saving...'
                      : editingExpenseId
                        ? 'Update Expense'
                        : 'Add Expense'}
                  </button>

                  {editingExpenseId && (
                    <button
                      type="button"
                      style={styles.secondaryButton}
                      onClick={cancelEditExpense}
                      disabled={busy}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* CURRENT SHIFT EXPENSES */}
            <section style={styles.card}>
              <h2 style={styles.title}>
                Current Shift Expenses
              </h2>

              <div style={styles.summary}>
                <div>
                  Total Expenses:{' '}
                  <strong>{money(totalExpenses)}</strong>
                </div>

                <div>
                  Cash Expenses:{' '}
                  <strong>{money(cashExpenses)}</strong>
                </div>

                <div>
                  Non-Cash Expenses:{' '}
                  <strong>
                    {money(totalExpenses - cashExpenses)}
                  </strong>
                </div>
              </div>

              <ExpenseCategoryChart
                expenses={expenses}
                total={totalExpenses}
              />

              {expenses.length === 0 ? (
                <p>No expenses recorded for this shift yet.</p>
              ) : (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Description</th>
                        <th style={styles.th}>Category</th>
                        <th style={styles.th}>Payment</th>
                        <th style={styles.th}>Amount</th>
                        <th style={styles.th}>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {expenses.map((item) => (
                        <tr key={item.id}>
                          <td style={styles.td}>
                            {item.description}
                          </td>

                          <td style={styles.td}>
                            {item.category}
                          </td>

                          <td style={styles.td}>
                            {PAYMENT_METHODS.find(
                              (method) =>
                                method.value === item.payment_method
                            )?.label || item.payment_method || 'Cash'}
                          </td>

                          <td style={styles.td}>
                            {money(item.amount)}
                          </td>

                          <td style={styles.td}>
                            <div
                              style={{
                                display: 'flex',
                                gap: 8,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => startEditExpense(item)}
                                disabled={busy}
                                style={{
                                  ...styles.secondaryButton,
                                  background: T.green,
                                  padding: '8px 14px',
                                  ...(busy ? styles.disabled : {}),
                                }}
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => removeExpense(item)}
                                disabled={busy}
                                style={{
                                  ...styles.dangerButton,
                                  padding: '8px 14px',
                                  ...(busy ? styles.disabled : {}),
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* NEW CLOSE SHIFT */}
            <section style={styles.card}>
              <h2 style={styles.title}>Close Shift</h2>

              <p>
                Enter the sales totals from the POS system and
                payment reports. Enter each transaction category
                only once.
              </p>

              <form onSubmit={closeShift}>
                {/* COUNTER SALES */}
                <h3 style={styles.sectionHeading}>
                  1. Counter Sales
                </h3>

                <div style={styles.grid}>
                  {moneyField(
                    'Cash Sales at Counter (RM)',
                    counterCashSales,
                    setCounterCashSales
                  )}

                  {moneyField(
                    'Card Sales at Counter (RM)',
                    counterCardSales,
                    setCounterCardSales
                  )}
                </div>

                {/* PUMP SALES */}
                <h3 style={styles.sectionHeading}>
                  2. Pump Sales
                </h3>

                <div style={styles.grid}>
                  {moneyField(
                    'Card at Pump (RM)',
                    pumpCardSales,
                    setPumpCardSales
                  )}

                  {moneyField(
                    'Setel at Pump (RM)',
                    pumpSetelSales,
                    setPumpSetelSales
                  )}
                </div>

                {/* OTHER SALES */}
                <h3 style={styles.sectionHeading}>
                  3. Other Sales
                </h3>

                <div style={styles.grid}>
                  {moneyField(
                    'Other Sales (RM)',
                    otherSales,
                    setOtherSales
                  )}
                </div>

                {/* TOTAL SALES */}
                <div style={styles.totalBox}>
                  <div
                    style={{
                      fontSize: 14,
                      opacity: 0.85,
                    }}
                  >
                    TOTAL SALES
                  </div>

                  <div
                    style={{
                      fontSize: 30,
                      fontWeight: 800,
                      marginTop: 5,
                    }}
                  >
                    {money(totalSales)}
                  </div>

                  <div
                    style={{
                      fontSize: 12,
                      marginTop: 8,
                      opacity: 0.8,
                    }}
                  >
                    Counter Cash + Counter Card + Pump Card
                    + Pump Setel + Other Sales
                  </div>
                </div>

                {/* CASH RECONCILIATION */}
                <h3 style={styles.sectionHeading}>
                  4. Cash Reconciliation
                </h3>

                <div style={styles.grid}>
                  {moneyField(
                    'Actual Cash Counted (RM)',
                    actualCash,
                    setActualCash,
                    {
                      placeholder: 'Enter counted cash',
                      required: true,
                    }
                  )}
                </div>

                <div style={styles.summary}>
                  <div>
                    Opening Cash:{' '}
                    <strong>{money(shift.opening_cash)}</strong>
                  </div>

                  <div>
                    Counter Cash Sales:{' '}
                    <strong>{money(previewCounterCash)}</strong>
                  </div>

                  <div>
                    Cash Expenses:{' '}
                    <strong>{money(cashExpenses)}</strong>
                  </div>

                  <div>
                    Formula: Opening Cash + Counter Cash Sales
                    - Cash Expenses
                  </div>

                  <div
                    style={{
                      marginTop: 10,
                      fontSize: 18,
                    }}
                  >
                    Expected Cash:{' '}
                    <strong>{money(expectedCash)}</strong>
                  </div>

                  {actualCash !== '' && (
                    <>
                      <div>
                        Actual Cash:{' '}
                        <strong>{money(actualCash)}</strong>
                      </div>

                      <div
                        style={{
                          fontSize: 18,
                          marginTop: 8,
                        }}
                      >
                        Cash Difference:{' '}
                        <strong
                          style={{
                            color:
                              previewDifference < 0
                                ? '#a4473d'
                                : previewDifference > 0
                                  ? '#26734d'
                                  : T.greenDark,
                          }}
                        >
                          {money(previewDifference)}
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                {/* NOTES */}
                <div
                  style={{
                    ...styles.field,
                    marginTop: 16,
                  }}
                >
                  <label style={styles.label}>
                    Closing Notes (Optional)
                  </label>

                  <textarea
                    style={{
                      ...styles.input,
                      minHeight: 85,
                      resize: 'vertical',
                    }}
                    value={closingNotes}
                    onChange={(event) =>
                      setClosingNotes(event.target.value)
                    }
                    placeholder="Any notes about this shift..."
                  />
                </div>

                <button
                  type="submit"
                  style={{
                    ...styles.dangerButton,
                    ...(busy ? styles.disabled : {}),
                  }}
                  disabled={busy}
                >
                  {busy ? 'Closing Shift...' : 'Close Shift'}
                </button>
              </form>
            </section>
          </>
        )}

        {/* RECENT SHIFT HISTORY */}
        <section style={styles.card}>
          <h2 style={styles.title}>Recent Shift History</h2>

          {history.length === 0 ? (
            <p>No shift history available.</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Shift</th>
                    <th style={styles.th}>Opening Cash</th>
                    <th style={styles.th}>Opened At</th>
                    <th style={styles.th}>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td style={styles.td}>
                        {item.shift_date}
                      </td>

                      <td
                        style={{
                          ...styles.td,
                          textTransform: 'capitalize',
                        }}
                      >
                        {item.shift_type}
                      </td>

                      <td style={styles.td}>
                        {money(item.opening_cash)}
                      </td>

                      <td style={styles.td}>
                        {item.opened_at
                          ? new Date(item.opened_at).toLocaleString()
                          : '-'}
                      </td>

                      <td style={styles.td}>
                        <strong
                          style={{
                            color:
                              item.status === 'open'
                                ? T.green
                                : T.muted,
                            textTransform: 'uppercase',
                          }}
                        >
                          {item.status}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div
          style={{
            textAlign: 'center',
            margin: '24px 0',
            color: T.muted,
          }}
        >
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={loadData}
            disabled={busy}
          >
            Refresh Data
          </button>
        </div>
      </main>
    </div>
  )
}
