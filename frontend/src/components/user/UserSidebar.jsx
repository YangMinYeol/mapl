import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { menuGroups } from "../../constants/menuGroups";
import { UserContext } from "../../context/UserContext";
import { usePlannerAsset } from "../../context/PlannerDataContext";
import { useDelayedBusy } from "../../hooks/useDelayedBusy";
import BusyButton from "../common/BusyButton";
import { MENU_KEYS } from "../../constants/menuKeys";
import "./asset-summary.css";

function AssetSummary({ userId, asset, status, onRetry }) {
  const key = `mapl:asset-hidden:${userId}`;
  const [hidden, setHidden] = useState(
    () => localStorage.getItem(key) !== "false",
  );
  const waiting = useDelayedBusy(!hidden && status === "loading");
  const toggle = (
    <button
      type="button"
      onClick={toggleVisibility}
      aria-pressed={!hidden}
      aria-label={hidden ? "자산 금액 보기" : "자산 금액 숨기기"}
      className="asset-visibility"
    >
      {hidden ? "보기" : "숨기기"}
    </button>
  );

  function toggleVisibility() {
    localStorage.setItem(key, String(!hidden));
    setHidden(!hidden);
  }

  return (
    <div className="asset-summary grid w-full min-w-0 gap-2 rounded-lg border border-mapl-slate border-l-[3px] border-l-mapl-accent bg-mapl-surface px-3 py-2.5 md:px-4 md:py-3">
      <div className="asset-caption flex flex-wrap items-center justify-between gap-x-3 text-xs text-mapl-muted">
        <span className="font-medium">현재 자산</span>
        {toggle}
      </div>
      <div className="asset-value min-h-[1lh] text-sm font-medium tracking-tight text-deep-green tabular-nums [overflow-wrap:anywhere]">
        {hidden ? (
          <span
            className="font-semibold tracking-[.18em] text-mapl-muted"
            aria-hidden="true"
          >
            ····
          </span>
        ) : asset ? (
          <>
            {Number(asset.balance).toLocaleString("ko-KR")}{" "}
            <span className="text-xs font-medium text-mapl-muted">원</span>
          </>
        ) : status === "error" ? (
          <BusyButton
            className="mapl-button mapl-button-outline px-2"
            onClick={onRetry}
          >
            다시 시도
          </BusyButton>
        ) : waiting ? (
          <span
            className="mapl-placeholder w-12"
            role="status"
            aria-label="자산 불러오는 중"
          />
        ) : (
          "—"
        )}
      </div>
    </div>
  );
}

export default function UserSidebar({ selectedItem, demoAsset, demoIdentity }) {
  const { user } = useContext(UserContext);
  const { asset, status, updateAsset } = usePlannerAsset();
  const navigate = useNavigate();
  const identity = demoAsset
    ? (demoIdentity ?? { id: "demo", name: "체험 사용자" })
    : user;

  return (
    <aside className="account-surface min-w-0 h-fit">
      <div className="account-identity grid gap-2 rounded-t-xl border-b border-mapl-slate p-3 md:block md:p-5">
        <div className="min-w-0 text-sm font-medium [overflow-wrap:anywhere] md:mb-3">
          {identity.nickname ?? identity.name ?? identity.userId}님
        </div>
        <AssetSummary
          key={identity.id}
          userId={identity.id}
          asset={demoAsset ?? asset}
          status={status}
          onRetry={() => void updateAsset(user.id).catch(() => {})}
        />
      </div>

      <nav
        aria-label="계정 메뉴"
        className="account-menu grid gap-2 px-3 py-3 md:block md:space-y-6 md:px-5 md:py-4"
      >
        {menuGroups.map(({ name, items }) => (
          <div key={name} className="account-menu-group min-w-0">
            <h2 className="mb-1.5 pt-1 text-left text-xs font-medium tracking-wide text-mapl-muted">
              {name}
            </h2>
            <div className="min-w-0">
              {items.map((item) => {
                const isCurrentPage = selectedItem?.key === item.key;
                const isDemoDisabled = Boolean(
                  demoAsset && item.key === MENU_KEYS.PROFILE,
                );
                const button = (
                  <button
                    key={item.key}
                    type="button"
                    disabled={isDemoDisabled}
                    aria-current={isCurrentPage ? "page" : undefined}
                    className={`flex max-w-full cursor-pointer items-center rounded-md px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mapl-focus md:my-1 md:w-full md:px-3 md:py-2.5 ${
                      isCurrentPage
                        ? "bg-mapl-selected font-medium text-deep-green"
                        : "text-mapl-muted hover:bg-mapl-hover"
                    }`}
                    onClick={() =>
                      navigate(demoAsset ? "/demo/categories" : item.to)
                    }
                  >
                    {item.label}
                  </button>
                );
                return isDemoDisabled ? (
                  <div
                    key={item.key}
                    title="회원정보를 보려면 실제 계정으로 로그인해 주세요."
                    className="[&>button]:pointer-events-none"
                  >
                    {button}
                  </div>
                ) : (
                  button
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
