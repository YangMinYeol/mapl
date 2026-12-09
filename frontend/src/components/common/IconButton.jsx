import BusyButton from "./BusyButton";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function IconButton({
  icon,
  onClick,
  title,
  tone,
  disabled,
  busy,
  "aria-pressed": pressed,
}) {
  return (
    <BusyButton
      disabled={disabled}
      busy={busy}
      aria-label={title}
      aria-pressed={pressed}
      type="button"
      onClick={onClick}
      className="mapl-icon-button flex items-center justify-center size-[18px] rounded cursor-pointer"
      data-tone={tone}
      title={title}
    >
      <FontAwesomeIcon icon={icon} className="w-[14px] h-[14px]" />
    </BusyButton>
  );
}
