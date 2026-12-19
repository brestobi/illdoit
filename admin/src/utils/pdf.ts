import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Transaction, User } from '@/types'
import { fmt } from '@/utils'

export async function generateTransactionPDF(user: User, transactions: Transaction[]) {
  const doc = new jsPDF()

  // Header
  doc.setFontSize(20)
  doc.setTextColor(40)
  doc.text("Transaction Statement", 14, 22)

  doc.setFontSize(10)
  doc.setTextColor(100)
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30)

  // User Info
  doc.setFontSize(12)
  doc.setTextColor(40)
  doc.text("Account Holder Details", 14, 45)
  
  doc.setFontSize(10)
  doc.setTextColor(60)
  doc.text(`Name: ${user.display_name}`, 14, 52)
  doc.text(`Email: ${user.email ?? 'N/A'}`, 14, 57)
  doc.text(`User ID: ${user.id}`, 14, 62)
  doc.text(`Current Balance: ${fmt.currency(user.balance ?? 0)}`, 14, 67)

  // Transactions Table
  const tableData = transactions.map(tx => [
    fmt.date(tx.created_at),
    tx.type.replace('_', ' ').toUpperCase(),
    tx.reference ?? '—',
    tx.status.toUpperCase(),
    tx.sender_id === user.id ? `-${fmt.number(tx.amount)}` : `+${fmt.number(tx.amount)}`,
    fmt.number(tx.fee ?? 0)
  ])

  autoTable(doc, {
    startY: 75,
    head: [['Date', 'Type', 'Reference', 'Status', 'Amount', 'Fee']],
    body: tableData,
    headStyles: { fillColor: [26, 26, 26], textColor: [255, 215, 0] },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    margin: { top: 75 },
    styles: { fontSize: 8, cellPadding: 3 },
    columnStyles: {
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right' }
    }
  })

  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(150)
    doc.text(
      `Page ${i} of ${pageCount} - I'll Do It Admin Console`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    )
  }

  doc.save(`Statement_${user.display_name.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`)
}
