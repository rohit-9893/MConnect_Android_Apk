import { useMemo } from "react";
import type { Member, Shop } from "@/types/mconnect";

type FilterableDirectoryItem = Partial<
  Omit<Member, "visibility"> & Omit<Shop, "visibility">
>;

export function useDirectoryFilter<T extends FilterableDirectoryItem>(
  items: T[],
  query = "",
  kshetra = "All Kshetra",
  category = "All Categories"
): T[] {
  return useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return items.filter((item) => {
      if (kshetra !== "All Kshetra" && item.kshetra !== kshetra) {
        return false;
      }
      if (category !== "All Categories" && item.category !== category) {
        return false;
      }
      if (!normalizedQuery) return true;

      const fields: (string | undefined)[] = [
        item.name,
        item.gotra,
        item.mobile,
        item.abmmId,
        item.businessName,
        item.designation,
        item.category,
        item.kshetra,
        item.description,
        item.ownerName,
        item.address,
        item.businessAddress,
        ...(Array.isArray(item.products) ? item.products : []),
      ];

      return fields.some(
        (field) =>
          typeof field === "string" &&
          field.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [items, query, kshetra, category]);
}
