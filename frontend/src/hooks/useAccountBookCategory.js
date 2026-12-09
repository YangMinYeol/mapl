import { useContext, useMemo } from "react";
import { UserContext } from "../context/UserContext";
import { usePlannerData } from "../context/PlannerDataContext";
import useCategoryStore from "../stores/useCategoryStore";
import { ACCOUNT_TYPE } from "../util/accountBookUtil";

export function useAccountBookCategory(tab) {
  const { user } = useContext(UserContext);
  const fetchCategories = useCategoryStore((state) => state.fetchCategories);
  const accountCategories = useCategoryStore((state) =>
    tab === ACCOUNT_TYPE.EXPENSE
      ? state.expenseCategories
      : state.incomeCategories,
  );
  const limit = 20;
  const accountLoaded = useCategoryStore(
    (state) => state.loaded && state.ownerId === user?.id,
  );
  const accountStatus = useCategoryStore((state) =>
    state.ownerId === user?.id ? state.status : "idle",
  );
  const { demoCategories } = usePlannerData();
  const categories = useMemo(
    () =>
      demoCategories
        ? demoCategories.filter((category) => category.type === tab)
        : accountCategories,
    [demoCategories, accountCategories, tab],
  );
  const loaded = Boolean(demoCategories) || accountLoaded;
  const status = demoCategories ? "ready" : accountStatus;
  const disabled = !loaded || categories.length >= limit;

  return {
    categories,
    loaded,
    status,
    limit,
    disabled,
    reload: async () => {
      if (!demoCategories) await fetchCategories(user.id, { refresh: true });
    },
  };
}
