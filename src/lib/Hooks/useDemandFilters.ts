import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { queryFromApi } from 'lib/queryFetcher';

type ProductGroup = {
  label: string;
  options: Array<{ label: string; value: number }>;
};

type LocationOption = {
  value: string;
  label: string;
};

type CustomerOption = {
  value: string;
  label: string;
};

function transformDemandFilterData(data: any) {
  const productOptions: ProductGroup[] = [];
  const locationOptions: LocationOption[] = [];
  const customerOptions: CustomerOption[] = [];

  if (!data) return { productOptions, locationOptions, customerOptions };

  if (data.products && Array.isArray(data.products)) {
    if (data.products.some((p: any) => p.location)) {
      const locationMap = new Map<string, Array<{ label: string; value: number }>>();
      data.products.forEach((product: any) => {
        const locationName = product.location || 'Other';
        if (!locationMap.has(locationName)) locationMap.set(locationName, []);
        locationMap.get(locationName)!.push({
          label: product.name || `Product ${product.id}`,
          value: product.id,
        });
      });
      locationMap.forEach((products, locationName) => {
        productOptions.push({ label: locationName, options: products });
      });
    } else {
      productOptions.push({
        label: 'All Products',
        options: data.products.map((product: any) => ({
          label: product.name || `Product ${product.id}`,
          value: product.id,
        })),
      });
    }
  }

  if (data.locations && Array.isArray(data.locations)) {
    locationOptions.push(
      ...data.locations.map((location: any) => ({
        value: String(location.id),
        label: location.name || `Location ${location.id}`,
      }))
    );
  }

  if (data.customers && Array.isArray(data.customers)) {
    customerOptions.push(
      ...data.customers.map((customer: any) => ({
        value: String(customer.id),
        label: customer.name || `Customer ${customer.id}`,
      }))
    );
  }

  return { productOptions, locationOptions, customerOptions };
}

const useDemandFilters = () => {
  const {
    data: rawData,
    isLoading: loading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['demand-filters'],
    queryFn: () => queryFromApi(Api.get(ENDPOINTS.DEMAND_ITEMS)),
  });

  const { productOptions, locationOptions, customerOptions } = useMemo(
    () => transformDemandFilterData(rawData),
    [rawData]
  );

  return {
    productOptions,
    locationOptions,
    customerOptions,
    loading,
    error: isError ? (error instanceof Error ? error.message : 'Failed to fetch filter options') : null,
    refetch,
  };
};

export default useDemandFilters;



