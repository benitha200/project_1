'use client'

import { useCallback } from "react";
import { useRecoilState, useRecoilValue } from 'recoil';
import { useMutation } from '@tanstack/react-query';
import {
  IdrState,
  HorizonSupplyRangeDataState,
  TreeDataState
} from "lib/bloc/atoms";
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { IPeggingItem, NavType } from "lib/typings";
import { toApiDateYYYYMMDD } from 'lib/utils/helpers';
import useSupply from './useSupply';

const useIdr = () => {
  const [
    {
      loading,
      hasLoaded,
      coverageReportData,
      peggingData,
      peggingPagination,
    },
    setIdrState,
  ] = useRecoilState(IdrState);

  const [horizon, setHorizon] = useRecoilState(HorizonSupplyRangeDataState); // Share horizon with Supply
  const { treeData: _treeData } = useRecoilValue(TreeDataState);
  
  // Reuse transformCoverageReport from useSupply
  const { transformCoverageReport } = useSupply();

  // No transformation needed - use API format directly
  const transformPeggingData = useCallback((apiData: IPeggingItem[]): IPeggingItem[] => {
    if (!Array.isArray(apiData)) {
      return [];
    }
    return apiData;
  }, []);

  const onChange = useCallback((horizonRange: string[]) => {
    if (horizonRange && horizonRange.length === 2) {
      setHorizon(horizonRange);
    }
  }, [setHorizon]);

  const coverageReportMutation = useMutation({
    mutationFn: async (itemIds: string[]) => {
      const payload: Record<string, unknown> = {
        item_ids: itemIds?.length ? itemIds : [],
        nav_type: NavType.SUPPLY,
      };
      const { data, error } = await Api.post(SUPPLY_ENDPOINTS.COVERAGE_REPORT, payload);
      if (error) throw error;
      return transformCoverageReport(data);
    },
    onMutate: () => { setIdrState((prev) => ({ ...prev, loading: true })); },
    onSuccess: (transformedData) => {
      setIdrState((prev) => ({ ...prev, loading: false, hasLoaded: true, coverageReportData: transformedData }));
    },
    onError: () => {
      setIdrState((prev) => ({ ...prev, loading: false, coverageReportData: null }));
    },
  });

  const fetchCoverageReport = useCallback(async (itemIds: string[]) => {
    try {
      const data = await coverageReportMutation.mutateAsync(itemIds);
      return { data, error: null };
    } catch (e) {
      return { data: null, error: e };
    }
  }, [coverageReportMutation]);

  // Fetch a single page of pegging data
  const fetchPeggingPage = useCallback(async (url: string, payload: any, isFirstRequest: boolean = false) => {
    let response: { data?: any; error?: any };
    if (isFirstRequest) {
      response = await Api.post(url, payload);
    } else {
      response = await Api.get(url);
    }
    const { data: pageData, error } = response;
    if (error) throw error;
    if (!pageData?.results || !Array.isArray(pageData.results)) {
      throw new Error('Unexpected response format from pegging API');
    }
    return {
      results: pageData.results,
      count: pageData.count,
      next: pageData.next,
      previous: pageData.previous,
    };
  }, []);

  const fetchPeggingData = useCallback(async (itemIds: string[]) => {
    if (!horizon || horizon.length !== 2 || !horizon[0] || !horizon[1]) {
      return { data: null, error: 'Horizon not set' };
    }

    setIdrState((prev) => ({ ...prev, loading: true }));
    
    try {
      // Call the pegging API endpoint using fetch
      const payload = {
        start_date: toApiDateYYYYMMDD(horizon[0], 'start'),
        end_date: toApiDateYYYYMMDD(horizon[1], 'end'),
        item_ids: itemIds.length > 0 ? itemIds : [],
      };

      // Fetch only the first page
      const pageResponse = await fetchPeggingPage(SUPPLY_ENDPOINTS.PEGGING, payload, true);
      
      // Transform API response to expected format
      const transformedData = transformPeggingData(pageResponse.results);
      
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
        hasLoaded: true,
        peggingData: transformedData,
        peggingPagination: {
          count: pageResponse.count,
          next: pageResponse.next,
          previous: pageResponse.previous,
        },
      }));
      
      return { data: transformedData, error: null };
    } catch (error: unknown) {
      // Fallback to mock data on exception
      console.warn('Pegging API exception, using mock data:', error);
      
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
        peggingData: null,
        peggingPagination: null,
      }));

      const message = error instanceof Error ? error.message : String(error);
      return { data: null, error: message || 'An error occurred' };
    }
  }, [horizon, setIdrState, transformPeggingData, fetchPeggingPage]);

  const fetchNextPeggingPage = useCallback(async () => {
    if (!peggingPagination?.next) {
      return { data: null, error: 'No next page available' };
    }

    setIdrState((prev) => ({ ...prev, loading: true }));
    
    try {
      const pageResponse = await fetchPeggingPage(peggingPagination.next, null, false);
      
      const transformedData = transformPeggingData(pageResponse.results);
      
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
        peggingData: transformedData,
        peggingPagination: {
          count: pageResponse.count,
          next: pageResponse.next,
          previous: pageResponse.previous,
        },
      }));
      
      return { data: transformedData, error: null };
    } catch (error) {
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
      }));
      return { data: null, error };
    }
  }, [peggingPagination, setIdrState, transformPeggingData, fetchPeggingPage]);

  const fetchPreviousPeggingPage = useCallback(async () => {
    if (!peggingPagination?.previous) {
      return { data: null, error: 'No previous page available' };
    }

    setIdrState((prev) => ({ ...prev, loading: true }));
    
    try {
      const pageResponse = await fetchPeggingPage(peggingPagination.previous, null, false);
      
      const transformedData = transformPeggingData(pageResponse.results);
      
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
        peggingData: transformedData,
        peggingPagination: {
          count: pageResponse.count,
          next: pageResponse.next,
          previous: pageResponse.previous,
        },
      }));
      
      return { data: transformedData, error: null };
    } catch (error) {
      setIdrState((prev) => ({ 
        ...prev, 
        loading: false,
      }));
      return { data: null, error };
    }
  }, [peggingPagination, setIdrState, transformPeggingData, fetchPeggingPage]);

  const clearData = useCallback(() => {
    setIdrState((prev) => {
      const isAlreadyCleared =
        prev.loading === false &&
        prev.hasLoaded === false &&
        prev.coverageReportData === null &&
        prev.peggingData === null &&
        prev.peggingPagination === null;

      if (isAlreadyCleared) {
        return prev;
      }

      return {
        loading: false,
        hasLoaded: false,
        coverageReportData: null,
        peggingData: null,
        peggingPagination: null,
      };
    });
  }, [setIdrState]);

  return {
    loading,
    hasLoaded,
    coverageReportData,
    peggingData,
    peggingPagination,
    horizon, // Shared with Supply
    onChange,
    fetchCoverageReport,
    fetchPeggingData,
    fetchNextPeggingPage,
    fetchPreviousPeggingPage,
    clearData,
    transformCoverageReport, // Expose for re-transformation when granularity changes
  };
};

export default useIdr;
