import { create } from "zustand";
import { fetchAsset } from "../api/asset";

let requestId = 0;
let pending;
const useAssetStore = create((set, get) => ({
  asset: null,
  ownerId: null,
  status: "idle",
  updateAsset: async (userId, { refresh = true } = {}) => {
    const sameOwner = get().ownerId === userId;
    if (!refresh && sameOwner && pending) return pending;
    if (!refresh && sameOwner && get().status === "ready") return;
    const request = ++requestId;
    set({
      ownerId: userId,
      status: "loading",
      ...(!sameOwner && { asset: null }),
    });
    pending = fetchAsset(userId)
      .then((asset) => {
        if (request === requestId) set({ asset, status: "ready" });
      })
      .catch((error) => {
        if (request !== requestId) return;
        set({ status: "error" });
        throw error;
      })
      .finally(() => {
        if (request === requestId) pending = null;
      });
    return pending;
  },
  resetAsset() {
    requestId++;
    pending = null;
    set({ asset: null, ownerId: null, status: "idle" });
  },
}));

export default useAssetStore;
