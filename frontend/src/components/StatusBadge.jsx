export default function StatusBadge({ status }) {
  const normalized = String(status || 'INVITED').toUpperCase();
  const className =
    normalized === 'ACTIVE'
      ? 'badge badge-active'
      : normalized === 'SUSPENDED'
      ? 'badge badge-suspended'
      : 'badge badge-invited';

  return <span className={className}>{normalized}</span>;
}
