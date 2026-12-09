export default function ColorButton({ text, onClick, color = "default" }) {
  const base =
    "h-14 mx-3 text-base font-semibold rounded w-36 hover:cursor-pointer";
  const colorClass =
    color === "green"
      ? "text-mapl-on-ink bg-deep-green"
      : color === "red"
        ? "text-mapl-on-ink bg-mapl-danger"
        : "text-mapl-muted border border-mapl-slate";

  return (
    <button className={`${base} ${colorClass}`} onClick={onClick} type="button">
      {text}
    </button>
  );
}
