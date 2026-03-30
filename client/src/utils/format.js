export const formatCurrency = (value, currency = '₹') => {
  if (value === null || value === undefined) return `${currency}0`
  const num = Number(value)
  if (num >= 10000000) return `${currency}${(num / 10000000).toFixed(2)} Cr`
  if (num >= 100000) return `${currency}${(num / 100000).toFixed(2)} L`
  if (num >= 1000) return `${currency}${(num / 1000).toFixed(1)}K`
  return `${currency}${num.toFixed(2)}`
}

export const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const roleLabel = (role) => ({
  superadmin: 'Super Admin',
  departmentadmin: 'Dept Admin',
  engineer: 'Engineer',
}[role] || role)
