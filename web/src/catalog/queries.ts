import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SectionInput } from "../../../shared/catalog";
import { catalogApi } from "./api";

const CATALOG = ["catalog"];
const ITEMS = ["items"];

export const useCatalog = () => useQuery({ queryKey: CATALOG, queryFn: catalogApi.catalog });

export const useItems = () => useQuery({ queryKey: ITEMS, queryFn: catalogApi.items });

export function useRefreshCatalog() {
  const client = useQueryClient();
  return useCallback(() => {
    void client.invalidateQueries({ queryKey: CATALOG, refetchType: "all" });
    return client.invalidateQueries({ queryKey: ITEMS });
  }, [client]);
}

export function useSaveSection(key?: string) {
  const refresh = useRefreshCatalog();
  return useMutation({
    mutationFn: (values: SectionInput) => (key ? catalogApi.updateSection(key, values) : catalogApi.createSection(values)),
    onSuccess: refresh,
  });
}

export function useDeleteItem() {
  const refresh = useRefreshCatalog();
  return useMutation({ mutationFn: catalogApi.deleteItem, onSuccess: refresh });
}

export function useDeleteSection() {
  const refresh = useRefreshCatalog();
  return useMutation({ mutationFn: catalogApi.deleteSection, onSuccess: refresh });
}
