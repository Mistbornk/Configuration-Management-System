
export function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

export function applyFilter(rows, filter, currentUserId) {
  switch (filter) {
    case 'pending':
      return rows.filter((r) => r.status === 'pending');
    case 'mine':
      return rows.filter((r) => r.requesterId === currentUserId);
    case 'closed':
      return rows.filter((r) => r.status === 'approved' || r.status === 'rejected');
    default:
      return rows;
  }
}
