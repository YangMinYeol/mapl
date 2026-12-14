import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  ACCOUNT_TYPE,
  ACCOUNT_TYPE_FILTER,
} from "../../../util/accountBookUtil";

const chartFilters = ACCOUNT_TYPE_FILTER.filter(
  ({ value }) => value !== ACCOUNT_TYPE.ALL,
);

export function AccountBookPieChart({
  dashboardDatas,
  selectedType,
  onSelectType,
}) {
  const [animate, setAnimate] = useState(false);
  const type =
    selectedType ??
    (dashboardDatas.length > 0 &&
    dashboardDatas.every((item) => item.type === ACCOUNT_TYPE.INCOME)
      ? ACCOUNT_TYPE.INCOME
      : ACCOUNT_TYPE.EXPENSE);
  const title = type === ACCOUNT_TYPE.INCOME ? "수입" : "지출";
  const data = groupByCategory(
    dashboardDatas.filter((item) => item.type === type),
  );
  const totalValue = data.reduce((sum, item) => sum + item.value, 0);

  function selectType(value) {
    if (type === value) return;
    setAnimate(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    onSelectType(value);
  }

  return (
    <>
      <div className="ledger-chart-toolbar">
        <p className="ledger-chart-scope">선택한 기간 전체 기준</p>
        <div
          className="ledger-filters"
          role="group"
          aria-label="차트 거래 유형"
        >
          {chartFilters.map(({ label, value }) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => selectType(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="ledger-charts">
        <div
          className="ledger-chart-slot planner-chart-skeleton"
          aria-hidden="true"
        >
          <span className="mapl-placeholder planner-chart-ring" />
        </div>
        <div
          className="ledger-chart-slot planner-chart-skeleton planner-chart-lines"
          aria-hidden="true"
        >
          {[0, 1, 2].map((row) => (
            <span className="mapl-placeholder" key={row} />
          ))}
        </div>
        <PieChartSection
          type={type}
          title={title}
          data={data}
          totalValue={totalValue}
          animate={animate}
        />
        <div
          key={type}
          className="ledger-chart-slot ledger-chart-categories"
          role="region"
          aria-label={`${title} 카테고리별 금액과 비중`}
          tabIndex={data.length ? 0 : undefined}
        >
          {data.length > 0 && (
            <ul>
              {data.map(({ id, name, value, colorHex }) => (
                <li key={id}>
                  <span>
                    <i
                      style={{ backgroundColor: colorHex }}
                      aria-hidden="true"
                    />
                    {name}
                  </span>
                  <span>
                    {value.toLocaleString("ko-KR")}원 ·{" "}
                    {formatShare(value, totalValue)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function PieChartSection({ type, title, data, totalValue, animate }) {
  if (totalValue === 0) {
    return (
      <p className="ledger-chart-slot ledger-chart-empty">
        {data.length === 0 ? `${title} 내역이 없어요.` : "집계 금액이 없어요."}
      </p>
    );
  }
  return (
    <div className="ledger-chart-slot relative">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            key={type}
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius="92%"
            innerRadius="46%"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={animate}
            animationBegin={0}
            animationDuration={620}
            animationEasing="ease-in-out"
            stroke="var(--mapl-surface)"
            strokeWidth={0.6}
            fill="var(--mapl-chart-fallback)"
            dataKey="value"
          >
            {data.map((item) => (
              <Cell key={item.id} fill={item.colorHex} />
            ))}
          </Pie>
          <Tooltip
            isAnimationActive={false}
            content={(props) => (
              <PieTooltip {...props} totalValue={totalValue} />
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function PieTooltip({ active, payload, totalValue }) {
  if (!active || !payload?.length) return null;
  const { name, value, colorHex } = payload[0].payload;
  return (
    <div className="planner-tooltip">
      <strong>
        <i style={{ backgroundColor: colorHex }} />
        {name}
      </strong>
      <div>금액 · {value.toLocaleString()}원</div>
      <div>비중 · {formatShare(value, totalValue)}%</div>
    </div>
  );
}

function formatShare(value, total) {
  return total
    ? ((value / total) * 100).toLocaleString("ko-KR", {
        maximumFractionDigits: 2,
      })
    : "0";
}

// 카테고리 그룹화
function groupByCategory(items) {
  const map = new Map();

  for (const { categoryId, categoryName, amount, colorHex } of items) {
    if (!map.has(categoryId)) {
      map.set(categoryId, {
        id: categoryId,
        name: categoryName,
        value: amount,
        colorHex: colorHex || "var(--mapl-chart-fallback)",
      });
    } else {
      map.get(categoryId).value += amount;
    }
  }

  return Array.from(map.values()).sort((a, b) => b.value - a.value);
}
