import { faShieldHalved } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function AdminBadge() {
  return (
    <span
      className="mapl-admin-badge mr-1 inline-grid shrink-0 place-items-center text-[0.75em] leading-none"
      title="관리자 계정"
    >
      <FontAwesomeIcon
        icon={faShieldHalved}
        className="block"
        aria-hidden="true"
      />
      <span className="sr-only">관리자 계정 </span>
    </span>
  );
}
