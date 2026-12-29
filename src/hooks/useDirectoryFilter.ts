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
      const linkedBusinesses = Array.isArray(item.linkedBusinesses)
        ? item.linkedBusinesses
        : [];

      if (kshetra !== "All Kshetra") {
        const matchesItemKshetra = item.kshetra === kshetra;
        const matchesLinkedKshetra = linkedBusinesses.some(
          (biz) => biz.kshetra === kshetra
        );
        if (!matchesItemKshetra && !matchesLinkedKshetra) {
          return false;
        }
      }
      if (cityFilter) {
        const matchesItemCity =
          (item.location?.city || "").trim().toLowerCase() === cityFilter;
        const matchesLinkedCity = linkedBusinesses.some(
          (biz) => (biz.location?.city || "").trim().toLowerCase() === cityFilter
        );
        if (!matchesItemCity && !matchesLinkedCity) return false;
      }
      if (stateFilter) {
        const matchesItemState =
          (item.location?.state || "").trim().toLowerCase() === stateFilter;
        const matchesLinkedState = linkedBusinesses.some(
          (biz) =>
            (biz.location?.state || "").trim().toLowerCase() === stateFilter
        );
        if (!matchesItemState && !matchesLinkedState) return false;
      }
      if (areaFilter) {
        const matchesItemArea =
          (item.location?.area || "").trim().toLowerCase() === areaFilter;
        const matchesLinkedArea = linkedBusinesses.some(
          (biz) => (biz.location?.area || "").trim().toLowerCase() === areaFilter
        );
        if (!matchesItemArea && !matchesLinkedArea) return false;
      }
      if (category !== "All Categories") {
        const matchesItemCategory = item.category === category;
        const matchesLinkedCategory = linkedBusinesses.some(
          (biz) => biz.category === category
        );
        if (!matchesItemCategory && !matchesLinkedCategory) {
          return false;
        }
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
        ...linkedBusinesses.flatMap((biz) => [
          biz.name,
          biz.designation,
          biz.category,
          biz.kshetra,
        ]),
      ];

      return fields.some(
        (field) =>
          typeof field === "string" &&
          field.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [items, query, kshetra, category, cityFilter, stateFilter, areaFilter]);
}
