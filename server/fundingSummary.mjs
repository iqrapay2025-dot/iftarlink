export function computeFundingSummary(cfg, rows = []) {
  const target = Math.max(0, Number(cfg?.target || 0) || 0)
  const tracking = cfg?.tracking === 'received_only' ? 'received_only' : 'pledged_and_received'
  const note = String(cfg?.note || '')

  let received = 0
  let expected = 0
  let count = 0

  for (const row of rows || []) {
    const status = String(row?.status || '').toLowerCase()
    if (status === 'adjusted' || status === 'cancelled' || status === 'withdrawn') continue
    const amount = Number(row?.amount_ngn ?? row?.amount ?? 0) || 0
    if (amount <= 0) continue
    if (status === 'received') {
      received += amount
      count += 1
    } else if (status === 'expected') {
      expected += amount
      count += 1
    }
  }

  const pledged = received + expected
  const effective = tracking === 'received_only' ? received : pledged
  return {
    target,
    tracking,
    note,
    received,
    expected,
    pledged,
    stillNeeded: Math.max(target - effective, 0),
    count,
  }
}
