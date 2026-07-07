import React, { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRecoilState, useSetRecoilState } from 'recoil';
import { Row } from 'antd';
import { ErrorsState, TreeDataState } from 'lib/bloc/atoms';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { queryFromApi } from 'lib/queryFetcher';
import { allProductsNode, buildTree } from "lib/utils/helpers/elementizers";
import { USER_ROLES } from 'lib/utils/helpers/constants';
import keys from 'lib/utils/configs/keys';
import { NavType } from 'lib/typings';
import Storage from "../utils/helpers/Storage";
import { NavAttributeFilter } from './useNavAttributes';

const useTreeData = (navType: NavType = NavType.DEMAND): [(filterPayload?: NavAttributeFilter | null) => Promise<void>] => {
  const [{ treeData }, setTreeDataState] = useRecoilState(TreeDataState);
  const setErrorState = useSetRecoilState(ErrorsState);
  const queryClient = useQueryClient();
  const fetchedNavTypeRef = useRef<NavType | null>(null);

  const treeFetchMutation = useMutation({
    mutationFn: async (filterPayload?: NavAttributeFilter | null) => {
      const response = filterPayload
        ? await Api.post(ENDPOINTS.NAVIGATOR_FETCH, filterPayload)
        : await Api.get(`${ENDPOINTS.NAVIGATOR_FETCH}?nav_type=${navType}`);
      const { data, status, error, message } = response;
      if (error || (status && status >= 400)) {
        let errorMessage: React.ReactNode = message || 'An error occurred';
        if (error && typeof error === 'object' && (error as { non_field_errors?: unknown }).non_field_errors) {
          const nfe = (error as { non_field_errors: unknown }).non_field_errors;
          const arr = Array.isArray(nfe) ? nfe : [nfe];
          errorMessage = React.createElement('ul', { style: { marginTop: '8px', marginBottom: 0, paddingLeft: '20px' } }, ...(arr as string[]).map((err: string, i: number) => React.createElement('li', { key: i, style: { marginBottom: '4px' } }, err)));
        }
        throw { needErrorState: true, errorMessage, message, error };
      }
      if (status === 404 || status === 500) throw { needErrorState: false };
      return { data, navType };
    },
    onError: (err: { needErrorState?: boolean; errorMessage?: React.ReactNode; message?: string }) => {
      setTreeDataState((s) => ({ ...s, loading: false }));
      if (err?.needErrorState) {
        setErrorState((e) => ({ ...e, data: { error: typeof err.errorMessage === 'string' ? err.errorMessage : (err.message || 'An error occurred'), message: err.errorMessage }, isServerDown: true }));
      }
    },
    onSuccess: async ({ data, navType: nType }) => {
      const treeDataKey = Storage.getSelectedTreeItemBranches();
      const extractAttributeName = (branch: string): string => (branch.split('.').length > 1 ? branch.split('.').slice(1).join('.') : branch);
      const constructFullBranches = (attributes: string[], entityTypes: string[]): string[] =>
        !attributes || !entityTypes || attributes.length !== entityTypes.length ? [] : attributes.map((attr: string, idx: number) => { const e = (entityTypes[idx] || '').toString().toLowerCase(); return e && attr ? `${e}.${attr}` : attr; }).filter(Boolean);
      let branches: string[] | null = treeDataKey?.length ? treeDataKey : null;
      if (!branches) {
        try {
          const navData = await queryClient.fetchQuery({ queryKey: ['navigator-selected', nType], queryFn: () => queryFromApi(Api.get(`${ENDPOINTS.NAVIGATOR}?is_selected=true&nav_type=${nType}`)) }) as { branches?: string[]; attributes?: string[]; entity_types?: string[] }[] | null;
          if (navData && Array.isArray(navData) && navData.length > 0) {
            const nav = navData[0];
            branches = (nav.branches?.length ? nav.branches : (nav.attributes && nav.entity_types ? constructFullBranches(nav.attributes, nav.entity_types) : null)) ?? null;
          }
        } catch { /* fallback to data inference */ }
      }
      if (!branches?.length) {
        const getBranchesFromData = (d: unknown): string[] => {
          if (!d || typeof d !== 'object') return [];
          const topKeys = Object.keys(d as object).filter((k) => Array.isArray((d as Record<string, unknown>)[k]));
          if (topKeys.length === 0) return [];
          let cur = (d as Record<string, unknown>)[topKeys[0]] as unknown[]; let curK = topKeys[0];
          const out: string[] = [];
          while (cur?.length) {
            const it = cur[0] as Record<string, unknown> | null;
            if (!it || typeof it !== 'object') break;
            const et = it.entity_type as string | undefined;
            out.push(et ? `${String(et).toLowerCase()}.${curK}` : curK);
            const nextK = Object.keys(it).find((k) => Array.isArray(it[k]) && !['_VALUE_', 'entity_type', 'empty_history'].includes(k));
            if (!nextK) break;
            curK = nextK; cur = it[nextK] as unknown[];
          }
          return out;
        };
        branches = getBranchesFromData(data);
        if (branches.length > 0) Storage.setSelectedTreeItemBranches(branches);
      } else {
        Storage.setSelectedTreeItemBranches(branches);
      }
      const attributeBranches = branches.map(extractAttributeName);
      const keysForBuildTree = attributeBranches.includes('_ITEM_ID_') ? attributeBranches : [...attributeBranches, '_ITEM_ID_'];
      const isEmptyData = data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data as object).length === 0;
      if (isEmptyData) {
        setTreeDataState((s) => ({ ...s, treeData: [], treeDataResponse: [], loading: false, hasLoaded: true, navType: nType }));
        return;
      }
      if (data && branches?.length) {
        const firstLevelRaw = Array.isArray(data) ? data : (data as Record<string, unknown>)?.[keysForBuildTree[0]];
        const firstLevel = Array.isArray(firstLevelRaw) ? firstLevelRaw : [];
        if (!firstLevel.length) {
          setTreeDataState((s) => ({ ...s, treeData: [], treeDataResponse: [], loading: false, hasLoaded: true, navType: nType }));
          return;
        }
        const linesTree = buildTree(firstLevel, keysForBuildTree);

        // Collect all node keys once so consumers (like TreeNavigator) can
        // validate stored expanded/selected keys in O(N) time without
        // recursively walking the tree for every key.
        const collectKeys = (nodes: any[], acc: React.Key[] = []): React.Key[] => {
          nodes.forEach((node) => {
            if (node && node.key != null) {
              acc.push(node.key);
            }
            if (Array.isArray(node?.children) && node.children.length > 0) {
              collectKeys(node.children, acc);
            }
          });
          return acc;
        };

        const nodeLabel = nType === NavType.SUPPLY ? 'All' : 'All Sales';
        const newAllProductsNode = {
          ...allProductsNode,
          children: linesTree,
          title: React.createElement(
            Row,
            { justify: 'space-between', align: 'middle' },
            React.createElement('div', null, nodeLabel),
          ),
          name: nodeLabel,
        };

        const allKeys = collectKeys([newAllProductsNode]);

        setTreeDataState((s) => ({
          ...s,
          treeData: [newAllProductsNode],
          treeDataResponse: [data],
          allKeys,
          loading: false,
          hasLoaded: true,
          navType: nType,
        }));
        fetchedNavTypeRef.current = nType;
        setErrorState({ data: { error: null, message: null }, isServerDown: false });
      } else if ((!data && !treeDataKey) && (Storage.get(keys.USER_ROLE_STORAGE) === USER_ROLES.Planner.value || Storage.get(keys.USER_ROLE_STORAGE) === USER_ROLES.Sales.value)) {
        setErrorState((e) => ({ ...e, data: { error: 'Navigator selection', message: 'Please contact your admin to select the navigator for data being shown', action: 'Retry' }, isRetry: true }));
      } else if (!data || (typeof data === 'object' && !Array.isArray(data) && Object.keys(data as object).length === 0)) {
        setTreeDataState((s) => ({
          ...s,
          treeData: [],
          treeDataResponse: [],
          allKeys: [],
          loading: false,
          hasLoaded: true,
          navType: nType,
        }));
      }
    },
  });

  const fetchTreeData = useCallback(async (filterPayload?: NavAttributeFilter | null) => {
    // For Demand navigator: do not fetch without an explicit filter payload (only POST after Apply Filters)
    const requireFilterForDemand = navType === NavType.DEMAND;
    if (requireFilterForDemand && !filterPayload) {
      // Ensure loading state is reset
      setTreeDataState((state) => ({
        ...state,
        loading: false,
      }));
      return;
    }

    // Check if navType has changed BEFORE any state updates
    const navTypeChanged = fetchedNavTypeRef.current !== null && fetchedNavTypeRef.current !== navType;
    
    // If navType changed, reset the ref
    if (navTypeChanged) {
      fetchedNavTypeRef.current = null;
    }
    
    // Clear tree data when switching modules so the other module's stale data
    // is never visible or consumed (e.g. MasterPlanningPage restoring selection).
    const shouldClearTreeData = navTypeChanged || 
      (treeData && treeData.length > 0 && fetchedNavTypeRef.current !== navType);
    
    // Always set loading to true when fetching (to show shimmer)
    if (shouldClearTreeData) {
      setTreeDataState({
        treeData: [],
        treeDataResponse: [],
        allKeys: [],
        loading: true,
        hasLoaded: false,
        navType: null,
      });
    } else {
      // Set loading to true for every fetch (including when filters are applied)
      setTreeDataState((state) => ({
        ...state,
        loading: true,
      }));
    }
    
    await treeFetchMutation.mutateAsync(filterPayload);
  }, [setErrorState, setTreeDataState, navType, treeData, treeFetchMutation]);

  return [fetchTreeData];
};

export default useTreeData;