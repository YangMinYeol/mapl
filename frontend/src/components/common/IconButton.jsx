import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function IconButton({ icon, onClick, title, tone }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mapl-icon-button flex items-center justify-center size-[18px] rounded cursor-pointer"
      data-tone={tone}
      title={title}
    >
      <FontAwesomeIcon icon={icon} className="w-[14px] h-[14px]" />
    </button>
  );
}
