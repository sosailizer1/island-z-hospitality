// Επιστρέφει την τρέχουσα/επόμενη περίοδο φιλοξενίας: 1 Νοεμβρίου – 30 Ιουνίου
export function seasonBounds(now = new Date()) {
  const y = now.getFullYear()
  const m = now.getMonth() // 0-11
  const startYear = m <= 5 ? y - 1 : y // Ιαν–Ιουν: η περίοδος ξεκίνησε πέρσι
  return { min: `${startYear}-11-01`, max: `${startYear + 1}-06-30` }
}

export const fmt = (d) =>
  new Date(d).toLocaleDateString('el-GR', { day: '2-digit', month: '2-digit', year: 'numeric' })
