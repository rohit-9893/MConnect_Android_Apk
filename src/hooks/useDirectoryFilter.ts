import { useMemo } from "react";
import type { Member, Shop } from "@/types/mconnect";

type FilterableDirectoryItem = Partial<
  Omit<Member, "visibility"> & Omit<Shop, "visibility">
>;

export interface DirectoryLocationFilters {
  city?: string;
  state?: string;
  area?: string;
}

export function useDirectoryFilter<T extends FilterableDirectoryItem>(
  items: T[],
  query = "",
  kshetra = "All Kshetra",
  category = "All Categories",
  locationFilters?: DirectoryLocationFilters
): T[] {
  const cityFilter = (locationFilters?.city || "").trim().toLowerCase();
  const stateFilter = (locationFilters?.state || "").trim().toLowerCase();
  const areaFilter = (locationFilters?.area || "").trim().toLowerCase();

  return useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return items.filter((item) => {
      if (kshetra !== "All Kshetra" && item.kshetra !== kshetra) {
        return false;
      }
      if (
        cityFilter &&
        (item.location?.city || "").trim().toLowerCase() !== cityFilter
      ) {
        return false;
      }
      if (
        stateFilter &&
        (item.location?.state || "").trim().toLowerCase() !== stateFilter
      ) {
        return false;
      }
      if (
        areaFilter &&
        (item.location?.area || "").trim().toLowerCase() !== areaFilter
      ) {
        return false;
      }
      if (category !== "All Categories" && item.category !== category) {
        return false;
      }
      if (!normalizedQuery) return true;

      const fields: (string | null | undefined)[] = [
        item.name,
        item.memberCode,
        item.gotra,
        item.mobile,
        item.abmmId,
        item.businessName,
        item.designation,
        item.category,
        item.kshetra,
        item.location?.country,
        item.location?.state,
        item.location?.city,
        item.location?.area,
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
  }, [items, query, kshetra, category, cityFilter, stateFilter, areaFilter]);
}
