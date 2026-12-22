export function Check({
  done,
  title,
  size,
  disabled,
  onToggle,
}: {
  done: boolean;
  title: string;
  size: 14 | 16;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="check"
      style={{ width: size, height: size }}
      aria-pressed={done}
      aria-label={`Complete ${title}`}
      disabled={disabled}
      onClick={onToggle}
    />
  );
}
