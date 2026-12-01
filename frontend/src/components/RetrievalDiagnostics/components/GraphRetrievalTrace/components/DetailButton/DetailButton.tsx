export function DetailButton({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      className="link-button button-sm grt-detail-button"
      onClick={onClick}
    >
      详情
    </button>
  );
}
