import { useRouter } from "next/router";
import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGotoRecoilSnapshot, useRecoilCallback } from "recoil";
import moment from 'moment';
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import Storage from "lib/utils/helpers/Storage";
import { DEMAND_PLANNING_DEFAULT } from "lib/bloc/defaults";
import {
  DemandPlanningState,
  expandedKeysState,
  selectedKeysState,
  themeState,
  TreeDataState,
  AnalyticsDataState,
  FvaDataState,
  HorizonRangeDataState,
  HorizonRangeState,
  ErrorsState,
  SopState,
  GranularitySelectionType,
  ForecastSelectionType,
  ForecastAnalyticsType,
  SelectedNode,
  AnalyticsTableData,
  FvaTableData,
  UsersState,
  UserState,
  CollapseSider,
  SupplyPlanningState,
  NotificationState,
  LagSelectionState,
  GranularityModeState,
  HistoryLengthState,
  AuthState,
} from "lib/bloc/atoms";
import paths from "lib/routes/paths";
import {
  DEFAULT_SELECTION_KEYS,
  DEFAULT_SELECTED_NODE,
} from "lib/bloc/defaults";
import { getSelectedGranularity, getDefaultHorizonRange } from 'lib/utils/helpers';
import {
  MONTHLY_DATE_FORMAT
} from "lib/utils/helpers/constants";
import { RowType } from "lib/typings";

const useLogout = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const gotoSnapshot = useGotoRecoilSnapshot();

  const resetState = useRecoilCallback(({ snapshot }) => () => {
    const release = snapshot.retain();
    try {
      const resetSnapshot = snapshot.map((snap) => {
        snap.set(DemandPlanningState, DEMAND_PLANNING_DEFAULT);
        snap.set(selectedKeysState, DEFAULT_SELECTION_KEYS);
        snap.set(expandedKeysState, DEFAULT_SELECTION_KEYS);
        snap.set(themeState, 'light');
        snap.set(TreeDataState, {
          treeData: [],
          treeDataResponse: [],
          allKeys: [],
          loading: false,
          hasLoaded: false,
        });
        snap.set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
        snap.set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
        snap.set(HorizonRangeDataState, getDefaultHorizonRange());
        snap.set(HorizonRangeState, []);
        snap.set(ErrorsState, {
          data: { error: null, message: null, action: null },
          isServerDown: false,
        });
        snap.set(SopState, {
          hasLoaded: false,
          fiscalData: [],
          currentYear: moment().format('YYYY-MM-DD'),
          projectionData: [],
          graphSop: { datasets: [] },
        });
        snap.set(GranularitySelectionType, getSelectedGranularity(Storage.getGranularity()) || 'daily');
        snap.set(ForecastSelectionType, 'statistical_forecast');
        snap.set(ForecastAnalyticsType, 'over_items');
        snap.set(SelectedNode, {
          analyticsNode: DEFAULT_SELECTED_NODE,
          planningNode: DEFAULT_SELECTED_NODE,
          sopNode: DEFAULT_SELECTED_NODE,
          fvaNode: DEFAULT_SELECTED_NODE,
          supplyNode: DEFAULT_SELECTED_NODE,
          supplyChainNode: DEFAULT_SELECTED_NODE,
          optimizationNode: DEFAULT_SELECTED_NODE,
        });
        snap.set(AnalyticsTableData, {
          actualRow: {} as RowType,
          forecastRows: [] as RowType[],
          historyRows: [] as RowType[],
          leadRow: {} as RowType | undefined,
          metricRows: [] as RowType[] | undefined,
          dataLoaded: false,
          forecastEvol: {},
        });
        snap.set(FvaTableData, {
          actualRow: {} as RowType,
          statForecastRow: {} as RowType,
          plannerForecastRow: {} as RowType,
          salesRepForecastRow: {} as RowType,
          statMapeRow: {} as RowType,
          plannerMapeRow: {} as RowType,
          salesRepMapeRow: {} as RowType,
          salesRepFvaRow: {} as RowType,
          plannerFvaRow: {} as RowType,
          dataLoaded: false,
        });
        snap.set(UsersState, {
          loading: false,
          showDetails: false,
          hasLoaded: false,
          currentUser: {},
          isCreate: false,
          isEdit: false,
          users: [],
        });
        snap.set(UserState, {
          loading: false,
          showDetails: false,
          hasLoaded: false,
          currentUser: {},
          isEdit: false,
        });
        snap.set(CollapseSider, false);
        snap.set(SupplyPlanningState, {
          loading: true,
          hasLoaded: false,
          unit: 0,
          dateFilter: [
            moment().format(MONTHLY_DATE_FORMAT),
            moment().add(3, 'months').format(MONTHLY_DATE_FORMAT),
          ],
          currentChart: 0,
          supplies: {
            items: 1,
            months: [],
            weeks: [],
            days: [],
          },
        });
        snap.set(NotificationState, {
          loading: false,
          items: 0,
          data: [],
        });
        snap.set(LagSelectionState, 1);
        snap.set(GranularityModeState, Storage.getGranularityMode() || 'Auto');
        snap.set(HistoryLengthState, 3);
        
        // Update authentication state
        snap.set(AuthState, {
          isAuthenticated: false,
          user: null,
          loading: false,
        });

        return snap;
      });
      gotoSnapshot(resetSnapshot);
    } finally {
      release();
    }
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const res = await Api.post(ENDPOINTS.LOG_OUT, {
        refresh_token: Storage.getRefreshToken(),
      });
      if (res?.error != null || (typeof res?.status === 'number' && res.status >= 400)) {
        throw new Error(res?.error?.message ?? 'Logout request failed');
      }
      return res?.data;
    },
  });

  return useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Ignore API errors; always proceed with local logout
    }
    let storageClearedSuccessfully = true;
    try {
      Storage.clear();
      Storage.setGranularity('d');
    } catch {
      storageClearedSuccessfully = false;
    }
    // Clear TanStack Query cache to avoid refetches or cache writes during/after Recoil reset
    queryClient.clear();
    resetState();
    router.replace(paths.LOGIN);
    return storageClearedSuccessfully ? { success: true } : { success: false, error: 'Storage clear failed' };
  }, [logoutMutation, queryClient, resetState, router]);
};

export default useLogout;