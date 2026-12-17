import ExcelJS from 'exceljs'

// Warna (sepadan dengan tema website)
const C = {
  dark: 'FF1F4D38', green: 'FF3F7D5C', mint: 'FFE3EFE2', cream: 'FFF6EFE0',
  gold: 'FFC9A96A', goldSoft: 'FFF3E6C4', clay: 'FFC98F6B', claySoft: 'FFF2DCCB',
  line: 'FFD9CDB0', ink: 'FF24382E', muted: 'FF6B7F72', white: 'FFFFFFFF',
  sky: 'FFDCE9F2', grey: 'FFE8E6E0'
}

const RM = '"RM" #,##0.00'
const FONT = 'Calibri'

const PAYMENT = {
  cash: { label: 'Cash', fill: C.mint },
  bank_transfer: { label: 'Bank Transfer', fill: C.sky },
  card: { label: 'Card', fill: C.goldSoft },
  ewallet: { label: 'E-Wallet', fill: C.claySoft },
  others: { label: 'Others', fill: C.grey }
}

export const paymentLabel = (key) =>
  PAYMENT[String(key || 'cash').toLowerCase()]?.label ||
  String(key).replaceAll('_', ' ')

const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const side = { style: 'thin', color: { argb: C.line } }
const border = { top: side, left: side, bottom: side, right: side }

function style(cell, opts = {}) {
  cell.font = { name: FONT, size: opts.size || 11, bold: !!opts.bold, color: { argb: opts.color || C.ink } }
  if (opts.fill) cell.fill = fill(opts.fill)
  cell.alignment = { vertical: 'middle', horizontal: opts.align || 'left', wrapText: !!opts.wrap }
  if (opts.border !== false) cell.border = border
  if (opts.numFmt) cell.numFmt = opts.numFmt
}

function banner(ws, rowNo, text, lastCol, opts) {
  ws.mergeCells(rowNo, 1, rowNo, lastCol)
  const cell = ws.getCell(rowNo, 1)
  cell.value = text
  style(cell, { ...opts, border: false })
  ws.getRow(rowNo).height = opts.height || 22
}

// Tukar masa tempatan supaya Excel papar masa yang betul
const localDate = (value) => {
  const d = new Date(value)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
}

function addTable(ws, startRow, title, headFill, softFill, rows, total) {
  banner(ws, startRow, title, 3, { bold: true, size: 12, color: C.white, fill: headFill, height: 24 })

  const head = ws.getRow(startRow + 1)
  ;['Name', 'Amount (RM)', '% of Total'].forEach((text, i) => {
    const cell = head.getCell(i + 1)
    cell.value = text
    style(cell, { bold: true, fill: softFill, align: i ? 'right' : 'left' })
  })
  head.height = 20

  let r = startRow + 2
  rows.forEach((item) => {
    const row = ws.getRow(r)
    row.getCell(1).value = item.name
    row.getCell(2).value = Number(item.total.toFixed(2))
    row.getCell(3).value = total > 0 ? item.total / total : 0
    style(row.getCell(1), {})
    style(row.getCell(2), { align: 'right', numFmt: RM })
    style(row.getCell(3), { align: 'right', numFmt: '0.0%' })
    row.height = 19
    r += 1
  })

  if (rows.length === 0) {
    ws.mergeCells(r, 1, r, 3)
    ws.getCell(r, 1).value = 'No data available'
    style(ws.getCell(r, 1), { color: C.muted })
    r += 1
  }

  const totalRow = ws.getRow(r)
  totalRow.getCell(1).value = 'TOTAL'
  totalRow.getCell(2).value = Number(total.toFixed(2))
  totalRow.getCell(3).value = total > 0 ? 1 : 0
  style(totalRow.getCell(1), { bold: true, fill: softFill })
  style(totalRow.getCell(2), { bold: true, fill: softFill, align: 'right', numFmt: RM })
  style(totalRow.getCell(3), { bold: true, fill: softFill, align: 'right', numFmt: '0.0%' })
  totalRow.height = 21
  return r + 2
}

// data = { rows, startDate, endDate, cashierName, total, categories, payments }
export function buildExpenseWorkbook(data) {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Petronas Station Management System'
  wb.created = new Date()

  const period = `${data.startDate || 'All dates'}  to  ${data.endDate || 'All dates'}`
  const generated = new Date().toLocaleString('en-MY')

  // ---------- SHEET 1: SUMMARY ----------
  const sum = wb.addWorksheet('Summary', { views: [{ showGridLines: false }] })
  sum.columns = [{ width: 36 }, { width: 22 }, { width: 16 }]

  banner(sum, 1, 'PETRONAS STATION', 3, { bold: true, size: 20, color: C.white, fill: C.dark, align: 'center', height: 38 })
  banner(sum, 2, 'EXPENSE REPORT', 3, { bold: true, size: 13, color: C.dark, fill: C.cream, align: 'center', height: 26 })

  banner(sum, 4, 'REPORT DETAILS', 3, { bold: true, size: 12, color: C.white, fill: C.gold, height: 24 })
  const details = [
    ['Period', period],
    ['Cashier', data.cashierName],
    ['Number of Records', data.rows.length],
    ['Generated On', generated]
  ]
  details.forEach(([label, value], i) => {
    const r = 5 + i
    sum.getCell(r, 1).value = label
    style(sum.getCell(r, 1), { bold: true, fill: C.cream })
    sum.mergeCells(r, 2, r, 3)
    style(sum.getCell(r, 3), {})
    sum.getCell(r, 2).value = value
    style(sum.getCell(r, 2), {})
    sum.getRow(r).height = 20
  })

  sum.getCell(10, 1).value = 'TOTAL EXPENSES'
  style(sum.getCell(10, 1), { bold: true, size: 13, color: C.white, fill: C.green })
  sum.mergeCells(10, 2, 10, 3)
  style(sum.getCell(10, 3), { fill: C.mint })
  sum.getCell(10, 2).value = Number(data.total.toFixed(2))
  style(sum.getCell(10, 2), { bold: true, size: 16, color: C.dark, fill: C.mint, align: 'right', numFmt: RM })
  sum.getRow(10).height = 34

  let next = addTable(sum, 12, 'EXPENSES BY CATEGORY', C.green, C.mint, data.categories, data.total)
  addTable(sum, next, 'EXPENSES BY PAYMENT METHOD', C.clay, C.claySoft,
    data.payments.map((item) => ({ ...item, name: paymentLabel(item.name) })), data.total)

  sum.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }

  // ---------- SHEET 2: RECORDS ----------
  const ws = wb.addWorksheet('Expense Records', { views: [{ showGridLines: false, state: 'frozen', ySplit: 4 }] })
  const cols = [
    ['No.', 6, 'center'], ['Date', 13, 'center'], ['Time', 9, 'center'],
    ['Cashier', 22, 'left'], ['Description', 38, 'left'], ['Category', 17, 'left'],
    ['Payment Method', 17, 'center'], ['Amount (RM)', 16, 'right'], ['Ref', 11, 'center']
  ]
  ws.columns = cols.map(([, width]) => ({ width }))

  banner(ws, 1, 'PETRONAS STATION  |  EXPENSE RECORDS', cols.length, { bold: true, size: 16, color: C.white, fill: C.dark, align: 'center', height: 32 })
  banner(ws, 2, `Period: ${period}     Cashier: ${data.cashierName}`, cols.length, { size: 11, color: C.dark, fill: C.cream, align: 'center', height: 22 })

  const head = ws.getRow(4)
  cols.forEach(([text, , align], i) => {
    const cell = head.getCell(i + 1)
    cell.value = text
    style(cell, { bold: true, color: C.white, fill: C.green, align: align === 'left' ? 'left' : 'center' })
  })
  head.height = 26

  data.rows.forEach((item, i) => {
    const r = 5 + i
    const row = ws.getRow(r)
    const band = i % 2 === 0 ? C.white : C.cream
    const when = localDate(item.date)

    row.getCell(1).value = i + 1
    row.getCell(2).value = when
    row.getCell(3).value = when
    row.getCell(4).value = item.cashier
    row.getCell(5).value = item.description
    row.getCell(6).value = item.category
    row.getCell(7).value = paymentLabel(item.payment)
    row.getCell(8).value = Number(item.amount)
    row.getCell(9).value = item.ref

    cols.forEach(([, , align], c) => style(row.getCell(c + 1), { fill: band, align, wrap: c === 4 }))
    row.getCell(2).numFmt = 'dd/mm/yyyy'
    row.getCell(3).numFmt = 'hh:mm'
    row.getCell(8).numFmt = RM
    row.getCell(8).font = { name: FONT, size: 11, bold: true, color: { argb: C.dark } }
    row.getCell(9).font = { name: FONT, size: 9, color: { argb: C.muted } }
    const pay = PAYMENT[String(item.payment || 'cash').toLowerCase()] || PAYMENT.others
    row.getCell(7).fill = fill(pay.fill)
    row.height = 20
  })

  const first = 5
  const last = 4 + data.rows.length
  const totalRow = ws.getRow(last + 1)
  ws.mergeCells(last + 1, 1, last + 1, 7)
  totalRow.getCell(1).value = 'TOTAL EXPENSES'
  style(totalRow.getCell(1), { bold: true, size: 12, color: C.white, fill: C.dark, align: 'right' })
  totalRow.getCell(8).value = { formula: `SUM(H${first}:H${last})`, result: Number(data.total.toFixed(2)) }
  style(totalRow.getCell(8), { bold: true, size: 12, color: C.dark, fill: C.gold, align: 'right', numFmt: RM })
  style(totalRow.getCell(9), { fill: C.gold })
  totalRow.height = 26

  if (data.rows.length > 0) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: cols.length } }
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  ws.headerFooter.oddFooter = '&LPetronas Station&RPage &P of &N'

  return wb
}

export async function exportExpensesWorkbook(data, fileName) {
  const wb = buildExpenseWorkbook(data)
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}