import { createContext, useContext } from "react";
import * as memoApi from "../api/memo";
import * as ledgerApi from "../api/account-book";
import * as categoryApi from "../api/account-book-category";
import useAssetStore from "../stores/useAssetStore";
import { UserContext } from "./UserContext";

const accountData = { memoApi, ledgerApi, categoryApi };
export const PlannerDataContext = createContext(accountData);
export const usePlannerData = () => useContext(PlannerDataContext);

export function usePlannerUser() {
  const { user } = useContext(UserContext);
  return usePlannerData().demoUser ?? user;
}

export function usePlannerAsset() {
  const { demoAsset } = usePlannerData();
  const asset = useAssetStore((state) => state.asset);
  const updateAsset = useAssetStore((state) => state.updateAsset);
  return demoAsset ? { asset: demoAsset, updateAsset: () => {} } : { asset, updateAsset };
}
