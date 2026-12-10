import { usePalette } from "../../context/ColorContext";
import { useDelayedBusy } from "../../hooks/useDelayedBusy";
import { LoadError } from "./LoadFeedback";

export default function Palette({
  selectedColorId,
  setSelectedColorId,
  setSelectedColor,
}) {
  const { colors, status, reload } = usePalette();
  const waiting = useDelayedBusy(status === "loading");
  const hasCocoa = colors.some(({ id }) => id === 11);
  // Retain the legacy color in the API for records that reference it.
  const choices = hasCocoa
    ? colors.filter(({ id }) => id !== 10 || id === selectedColorId)
    : colors;

  function selectedColor(id, hex) {
    setSelectedColorId(id);
    setSelectedColor?.(hex);
  }

  if (status === "error" && !colors.length)
    return <LoadError message="색상을 불러오지 못했어요." onRetry={reload} />;

  return (
    <div
      aria-busy={status === "loading" || undefined}
      className={
        selectedColorId == null
          ? "flex flex-wrap gap-1 p-1 border rounded"
          : "planner-record-colors"
      }
      role="group"
      aria-label="색상"
    >
      {waiting &&
        !choices.length &&
        Array.from({ length: 10 }, (_, i) => (
          <span
            className="mapl-placeholder size-4 !min-w-0"
            key={i}
            aria-hidden="true"
          />
        ))}
      {choices.map(({ id, hex }) => {
        return (
          <button
            type="button"
            key={id}
            aria-label={`색상 ${id}`}
            aria-pressed={
              selectedColorId == null ? undefined : selectedColorId === id
            }
            className="w-4 h-4 rounded cursor-pointer border"
            style={{ backgroundColor: hex, borderColor: hex }}
            onClick={() => selectedColor(id, hex)}
          />
        );
      })}
    </div>
  );
}
