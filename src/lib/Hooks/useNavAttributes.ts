import { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { queryFromApi } from 'lib/queryFetcher';
import { NavType } from 'lib/typings';
import Storage from 'lib/utils/helpers/Storage';

/** Single value or array for multi-selection (semicolon/comma separated in UI). */
export type NavAttributeValue = string | number | (string | number)[] | null;

export type NavAttributeFilter = {
  [entity: string]: {
    [attribute: string]: NavAttributeValue;
  };
};

type NavAttributesData = {
  [entity: string]: string[];
};

export type UseNavAttributesOptions = {
  /** When false, filter UI is in-memory only (no cookies). Used for temporary supply navigator behavior. */
  persistToStorage?: boolean;
};

/** Parse multi-selection string: "item1;item2;item3" or "item1, item2, item3" into trimmed non-empty parts. */
function parseMultiValue(raw: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function getInitialFilterState(navType: NavType, persistToStorage: boolean) {
  if (!persistToStorage || typeof window === 'undefined') {
    return { selected: new Set<string>(), values: {} as { [key: string]: string } };
  }
  return {
    selected: Storage.getFilterSelectedAttributes(navType),
    values: Storage.getFilterValues(navType),
  };
}

const useNavAttributes = (
  navType: NavType = NavType.DEMAND,
  options: UseNavAttributesOptions = {},
) => {
  const persistToStorage = options.persistToStorage !== false;

  const [selectedAttributes, setSelectedAttributes] = useState<Set<string>>(() =>
    getInitialFilterState(navType, persistToStorage).selected,
  );
  const [filterValues, setFilterValues] = useState<{ [key: string]: string }>(() =>
    getInitialFilterState(navType, persistToStorage).values,
  );

  const {
    data: rawData,
    isLoading: loading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['nav-attributes', navType],
    queryFn: () => queryFromApi<NavAttributesData | { data: NavAttributesData }>(
      Api.get(`${ENDPOINTS.NAV_ATTRIBUTES}?nav_type=${navType}`),
    ),
  });

  const attributes: NavAttributesData = (() => {
    const v = rawData;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    if ('data' in v && typeof (v as { data?: unknown }).data === 'object' && (v as { data?: unknown }).data != null)
      return (v as { data: NavAttributesData }).data;
    return v as NavAttributesData;
  })();

  useEffect(() => {
    if (!persistToStorage) return;
    const storedSelected = Storage.getFilterSelectedAttributes(navType);
    const storedValues = Storage.getFilterValues(navType);
    setSelectedAttributes(storedSelected);
    setFilterValues(storedValues);
  }, [navType, persistToStorage]);

  const toggleAttribute = useCallback((entity: string, attribute: string) => {
    const key = `${entity}.${attribute}`;
    setSelectedAttributes((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
        setFilterValues((prevValues) => {
          const newValues = { ...prevValues };
          delete newValues[key];
          if (persistToStorage) {
            Storage.setFilterValues(newValues, navType);
            Storage.setFilterSelectedAttributes(Array.from(newSet), navType);
          }
          return newValues;
        });
      } else {
        newSet.add(key);
        setFilterValues((prevValues) => {
          const updated = { ...prevValues, [key]: '' };
          if (persistToStorage) {
            Storage.setFilterValues(updated, navType);
            Storage.setFilterSelectedAttributes(Array.from(newSet), navType);
          }
          return updated;
        });
      }
      return newSet;
    });
  }, [navType, persistToStorage]);

  const setFilterValue = useCallback((entity: string, attribute: string, value: string) => {
    const key = `${entity}.${attribute}`;
    setFilterValues((prev) => {
      const updated = { ...prev, [key]: value };
      if (persistToStorage) {
        Storage.setFilterValues(updated, navType);
      }
      return updated;
    });
  }, [navType, persistToStorage]);

  const buildFilterPayload = useCallback((): NavAttributeFilter | null => {
    if (selectedAttributes.size === 0) {
      return null;
    }

    const payload: NavAttributeFilter = {};

    Object.keys(attributes).forEach((entity) => {
      const entityKey =
        navType === NavType.SUPPLY ? entity.toLowerCase() : entity;
      const entityPayload: { [key: string]: NavAttributeValue } = {};
      let hasNonNullValue = false;

      attributes[entity].forEach((attr) => {
        const key = `${entity}.${attr}`;
        if (selectedAttributes.has(key)) {
          const raw = filterValues[key]?.trim() || '';
          const parts = parseMultiValue(raw);
          if (parts.length === 0) return;

          const toSingle = (s: string): string | number => {
            const numValue = Number(s);
            if (!isNaN(numValue) && s === String(numValue)) return numValue;
            return s;
          };

          const value: (string | number)[] = parts.map(toSingle);
          entityPayload[attr] = value;
          hasNonNullValue = true;
        }
      });

      if (hasNonNullValue) {
        payload[entityKey] = entityPayload;
      }
    });

    return Object.keys(payload).length > 0 ? payload : null;
  }, [selectedAttributes, filterValues, attributes, navType]);

  const clearFilters = useCallback(() => {
    setSelectedAttributes(new Set());
    setFilterValues({});
    if (persistToStorage) {
      Storage.setFilterSelectedAttributes([], navType);
      Storage.setFilterValues({}, navType);
      Storage.setFiltersAppliedFlag(false, navType);
    }
  }, [navType, persistToStorage]);

  return {
    attributes,
    loading,
    error: isError ? (error instanceof Error ? error.message : 'Failed to fetch navigation attributes') : null,
    selectedAttributes,
    filterValues,
    toggleAttribute,
    setFilterValue,
    buildFilterPayload,
    clearFilters,
    refetch,
  };
};

export default useNavAttributes;
