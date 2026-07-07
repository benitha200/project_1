import moment from 'moment';
import { Key, useCallback, useEffect, useRef } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';
import { useMutation } from '@tanstack/react-query';
import {
  ErrorsState,
  SopState,
  selectedKeysState,
  SelectedNode,
  TreeDataState,
} from 'lib/bloc/atoms';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { IDataset, IGraphData, NavType, TAny } from 'lib/typings';
import {
  aggregateQuarters,
  getDaysBetweenDates,
  sortByDateAfter,
  sumArrayObjectsValues
} from "lib/utils/helpers";
import { graphColors } from 'lib/utils/helpers/colors';
import {
  DAILY_DATE_FORMAT,
  DAILY_DISPLAY_FORMAT,
} from 'lib/utils/helpers/constants';
import Storage from "../utils/helpers/Storage";
import { getSelectorLines, findNodeByKey } from "../utils/helpers/elementizers";

type FetchSopsVars = { selector?: TAny; nodeInfo?: TAny };

const useSop = () => {
  const setErrorState = useSetRecoilState(ErrorsState);
  const [
    { fiscalData, hasLoaded, currentYear, graphSop, projectionData },
    setSopData,
  ] = useRecoilState(SopState);

  const { treeData, treeDataResponse: _treeDataResponse } = useRecoilValue(TreeDataState);
  const [{ sopKeys: selectedKey }, setSelectedKeys] = useRecoilState(selectedKeysState);
  const [{ sopNode: selectedNode }, setSelectedNode] = useRecoilState(SelectedNode);

  const hasFetchedData = useRef(false);
  const fetchSopsRef = useRef<((selector?: TAny, nodeInfo?: TAny) => void) | null>(null);

  /**
   * Generate monthly dates between two dates
   * @param startDate Start date
   * @param endDate End date
   * @returns Array of monthly date strings in YYYY-MMM format
   */
  const getMonthsBetweenDates = (startDate: moment.Moment, endDate: moment.Moment): string[] => {
    const months: string[] = [];
    const current = startDate.clone();
    
    while (current.isBefore(endDate) || current.isSame(endDate, 'month')) {
      months.push(current.format('YYYY-MMM'));
      current.add(1, 'month');
    }
    
    return months;
  };

  const actualsMonths = getDaysBetweenDates(
    moment(currentYear).subtract(3, 'months'),
    moment(currentYear),
  ).filter((actual) => !moment(actual).isSame(moment(currentYear)));

  const forecastMonths = getDaysBetweenDates(
    moment(currentYear),
    moment(currentYear).add(3, 'months'),
  ).filter((actual) => !moment(actual).isSame(moment(currentYear)));

  // Generate monthly dates for projection table
  const actualsMonthsForProjection = getMonthsBetweenDates(
    moment(currentYear).subtract(3, 'months'),
    moment(currentYear),
  ).filter((month) => !moment(month, 'YYYY-MMM').isSame(moment(currentYear), 'month'));

  const forecastMonthsForProjection = getMonthsBetweenDates(
    moment(currentYear),
    moment(currentYear).add(3, 'months'),
  ).filter((month) => !moment(month, 'YYYY-MMM').isSame(moment(currentYear), 'month'));

  /**
   * This function aggregates daily forecast data into monthly totals
   * @param dailyData Object with daily date keys (YYYY-MMM-DD) and values
   * @returns Object with monthly date keys (YYYY-MMM) and aggregated values
   */
  const aggregateDailyToMonthly = (dailyData) => {
    const monthlyData = {};
    
    Object.entries(dailyData).forEach(([dateKey, value]) => {
      // Convert daily date (2025-Sep-29) to monthly date (2025-Sep)
      const monthlyKey = dateKey.substring(0, 8); // Remove the day part
      
      if (monthlyData[monthlyKey]) {
        monthlyData[monthlyKey] += value || 0;
      } else {
        monthlyData[monthlyKey] = value || 0;
      }
    });
    
    return monthlyData;
  };

  /**
   * This function aggregates forecast to the currently selected months.
   * Months contain 3 previous months, current month and 3 next months
   *
   * @param forecast The forecast of the currently selected year
   * @param months Combination of previous, current and next months
   * @param expand Any fields that may be added to the object
   * @returns Object
   */
  const mapForecastProjection = (forecast, months, expand = {}) => {
    const projections = {};

    Object.entries(forecast).forEach(([key, values]) => {
      if (values && typeof values === 'object') {
        projections[key] = Object.entries(values).map(
          ([valueKey, deepValues]) => {
            // Convert daily data to monthly data first
            const monthlyData = aggregateDailyToMonthly(deepValues);
            
            const groupedValues = Object.keys(monthlyData)
              .filter((filterKey) => months.includes(filterKey))
              .reduce((currValue, currKey) => {
                return {
                  ...currValue,
                  [currKey]: monthlyData[currKey],
                  key: `${key}-${valueKey}`,
                  [valueKey]: valueKey,
                  field: valueKey === 'Id' ? 'ID' : valueKey,
                  ...expand,
                };
              }, {});

            return groupedValues;
          },
        );

        if (projections[key]) {
          const aggregatedProjection = sumArrayObjectsValues(
            Object.values(projections[key]),
          ) as TAny;
          aggregatedProjection.key = key;
          aggregatedProjection.field =
            key === 'current' ? 'Current FCST' : 'Last Cycle';

          if (key === 'current') {
            const forecastProjValues = Object.values(
              projections[key],
            );

            projections[key] = forecastProjValues.map(
              (currentForecastGroup: TAny, index) => {
                if (index === forecastProjValues.length - 1) {
                  currentForecastGroup.groupedCells = true;
                }

                return currentForecastGroup;
              },
            );
          }

          projections[key] = [
            aggregatedProjection,
            ...projections[key],
          ];
        }
      }
    });

    return projections;
  };

  const fetchSopsMutation = useMutation({
    mutationFn: async (v: FetchSopsVars = {}) => {
      const selector = v.selector ?? getSelectorLines(selectedKey, treeData);
      const node = v.nodeInfo?.node || selectedNode;
      const isLeafNode = node?.type === '_ITEM_ID_' || typeof selector === 'string';
      const payload: TAny = {
        is_item_id: isLeafNode,
        date: moment(currentYear).format(DAILY_DATE_FORMAT),
        user_granularity: Storage.getGranularity(),
        nav_type: NavType.DEMAND,
      };
      if (isLeafNode) payload.item_id = selector;
      else if (selector != null) {
        const normalizedSelector = Object.fromEntries(
          Object.entries(selector as TAny).map(([key, value]) => {
            const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
            return [lowerKey, value];
          })
        );
        payload.selector = normalizedSelector;
      }

      const { data, error, status } = await Api.post(ENDPOINTS.FETCH_SOPS, payload);
      if (error != null || (status && Number(status) >= 400)) throw new Error(error?.message || 'Request failed');
      return data as TAny;
    },
    onSuccess: (data) => {
      if (!data) {
        setSopData((datum) => ({ ...datum, hasLoaded: true }));
        return;
      }
      const year = currentYear.split('-')[0];
      const graphData = { datasets: [] } as IGraphData;
      const { forecast, sales_orders, budget } = data;

      const fiscalForecasts = {};
      const salesOrdersRow = aggregateQuarters(
        sales_orders,
        year,
        'Sales Orders LY',
      );
      const budgetRow = aggregateQuarters(budget, year, 'Budget');

      Object.keys(forecast).forEach((key) => {
        const forecastObj = {} as TAny;
        const groupedForecasts = forecast[key];

        const groupedForecastsKeys = Object.keys(groupedForecasts);
        const aggregatedForecastGroup = sumArrayObjectsValues(
          Object.values(groupedForecasts),
        );

        // GET GRAPH DATA FOR LAST CYCLE
        if (key === 'last') {
          const datasets = [...graphData.datasets];
          const lastCycle: IDataset = {
            type: 'line',
            label: 'Last Cycle',
            fill: false,
            pointRadius: 0,
            data: sortByDateAfter(
              aggregatedForecastGroup,
            ) as string[],
            backgroundColor: '#696969',
            borderColor: '#696969',
          };

          datasets.splice(0, 0, lastCycle);
          graphData.datasets = datasets;
        }

        groupedForecastsKeys.forEach((groupKey, index) => {
          forecastObj[groupKey] = aggregateQuarters(
            groupedForecasts[groupKey],
            year,
            groupKey,
          );

          // GET GRAPH DATA FOR current
          if (key === 'current') {
            // USE THE ABOVE TO ADD BORDERS FOR THE LAST GROUP IN CURRENT OBJECT
            if (index === groupedForecastsKeys.length - 1) {
              forecastObj[groupKey].groupedCells = true;
            }

            graphData.datasets = [
              ...(graphData.datasets || []),
              {
                type: 'bar',
                label: `Current ${groupKey}`,
                data: sortByDateAfter(
                  groupedForecasts[groupKey],
                ) as Record<string, number>[],
                backgroundColor: graphColors[index],
              },
            ];
          }
        });

        // SUM LAST CYCLE AND CURRENT FORECAST
        const sumAggregators = sumArrayObjectsValues(
          Object.values(forecastObj),
        ) as TAny;

        if (Object.keys(sumAggregators).length) {
          sumAggregators.key = key;
          sumAggregators.field =
            key === 'current' ? 'Current FCST' : 'Last Cycle';

          forecastObj[key] = sumAggregators;

          // REORDER OBJECT
          const reorderedForecastObj = {
            [key]: null,
            ...forecastObj,
          };

          fiscalForecasts[`${key}-forecast`] = reorderedForecastObj;
        }
      });

      const forecastRows = [...Object.values(fiscalForecasts)]
        .map((value) => {
          if (value && typeof value === 'object') {
            return [...Object.values(value)];
          }
          return value;
        })
        .flat()
        .map((fiscal: TAny, position) => {
          if (fiscal && typeof fiscal === 'object') {
            fiscal.key = `${fiscal.key} - ${position}`;
          }
          return fiscal;
        });

      /* --- PROJECTION TABLE ---*/

      // GET PROJECTION FORECAST ACTUALS
      const projForecastRows = mapForecastProjection(forecast, [
        ...actualsMonthsForProjection,
        moment(currentYear).format('YYYY-MMM'),
        ...forecastMonthsForProjection,
      ]);

      const currentYearStart = moment(
        currentYear,
        'YYYY-MM',
      ).startOf('year');

      const yearToDateMonths = getDaysBetweenDates(
        currentYearStart,
        moment(currentYear, 'YYYY-MM-DD'),
      );

      const YTDActuals = yearToDateMonths.reduce(
        (prevValue, month) => prevValue + sales_orders[month] || 0,
        0,
      );

      const currentYearToEndMonths = getDaysBetweenDates(
        moment(currentYear, 'YYYY-MM-DD'),
        moment(currentYear, 'YYYY-MM-DD').endOf('year'),
      );

      const currentForecastMonthTotal = {};
      Object.values(forecast.current).forEach((group: TAny) => {
        Object.keys(group).forEach((month) => {
          currentForecastMonthTotal[month] =
            (currentForecastMonthTotal[month] || 0) + group[month];
        });
      });

      const lastForecastMonthTotal = {};
      Object.values(forecast.last).forEach((group: TAny) => {
        Object.keys(group).forEach((month) => {
          lastForecastMonthTotal[month] =
            (lastForecastMonthTotal[month] || 0) + group[month];
        });
      });

      const FYRemaining = currentYearToEndMonths.reduce(
        (prevValue, month) => {
          return prevValue + currentForecastMonthTotal[month] || 0;
        },
        0,
      );

      const FCSTChange = currentYearToEndMonths.reduce(
        (prevValue, month) =>
          prevValue +
          (currentForecastMonthTotal[month] || 0) -
          (lastForecastMonthTotal[month] || 0),
        0,
      );

      const latestCurrentForecast = Object.keys(
        currentForecastMonthTotal,
      ).sort((a, b) =>
        moment(a, DAILY_DISPLAY_FORMAT).isAfter(
          moment(b, DAILY_DISPLAY_FORMAT),
        )
          ? -1
          : 1,
      )[0];

      const latestLastForecast = Object.keys(
        lastForecastMonthTotal,
      ).sort((a, b) =>
        moment(a, DAILY_DISPLAY_FORMAT).isAfter(
          moment(b, DAILY_DISPLAY_FORMAT),
        )
          ? -1
          : 1,
      )[0];

      const YOY =
        currentForecastMonthTotal[latestCurrentForecast] /
        lastForecastMonthTotal[latestLastForecast];

      const projectionFullYear = [
        {
          '% YOY': `${YOY || 0}%`,
        },
        '#YTD Act - YTD Bud',
        { 'YTD actuals': YTDActuals },
        {
          'FY Remaining': FYRemaining,
          'FCST Change': `(${FCSTChange})`,
        },
      ];

      let projectionTableData = [
        ...Object.values(projForecastRows).flat(),
      ].filter((projection: TAny) => projection?.field);

      projectionTableData = projectionTableData.map(
        (projection: TAny, index) => {
          projection.fiscalYear = projectionFullYear[index];

          if (index === projectionTableData.length - 1) {
            projection.lastColumn = true;
          }

          return projection;
        },
      );

      const fiscalAggregated = [
        salesOrdersRow,
        budgetRow,
        ...forecastRows,
      ].filter(
        (fiscalDatum) =>
          fiscalDatum && Object.keys(fiscalDatum).length,
      );

      const fiscalTableData = fiscalAggregated.map(
        (datum, index) => {
          if (index === fiscalAggregated.length - 1) {
            datum.lastColumn = true;
          }
          return datum;
        },
      );

      setSopData((datum) => ({
        ...datum,
        fiscalData: fiscalTableData,
        graphSop: graphData,
        projectionData: projectionTableData as TAny,
        hasLoaded: true,
      }));
    },
    onError: (err: TAny) => {
      setSopData((prev) => ({ ...prev, hasLoaded: false }));
      setErrorState((e) => ({ ...e, data: { error: 'An error occurred', message: err?.message || 'Failed to fetch SOP data.' }, isServerDown: true }));
    },
  });

  const loading = fetchSopsMutation.isPending;
  const fetchSops = useCallback((selector?: TAny, nodeInfo?: TAny) => { fetchSopsMutation.mutate({ selector, nodeInfo }); }, [fetchSopsMutation]);

  useEffect(() => { fetchSopsRef.current = fetchSops; }, [fetchSops]);

  useEffect(() => {
    if (!treeData?.length) return;

    const storedSelector = Storage.getTreeSelection(NavType.DEMAND);
    const selectedTreeKey = Storage.getSelectedTreeKey(NavType.DEMAND);
    if (storedSelector == null || !selectedTreeKey) return;

    if (!fetchSopsRef.current) return;

    if (!hasLoaded) hasFetchedData.current = false;
    const shouldFetch = !hasLoaded && !loading && !hasFetchedData.current;

    if (shouldFetch) {
      // Storage.getTreeSelection already parses the JSON, so storedSelector is already the parsed value
      // storedSelector can be either a string (leaf node - _ITEM_ID_) or an object (non-leaf node)
      // _ITEM_ID_ nodes now return string IDs like "L_SPARE+P_203759"
      let selector = storedSelector;
      
      // Get node info from selectedTreeKey to properly detect leaf nodes
      let nodeInfo: TAny | null = null;
      if (selectedTreeKey && treeData) {
        try {
          const keys = JSON.parse(selectedTreeKey);
          const nodeKey = Array.isArray(keys) ? keys[keys.length - 1] : keys;
          const node = findNodeByKey(nodeKey, treeData);
          if (node) {
            nodeInfo = { node };
            // If selector is null/undefined but we have a leaf node, use the node's name as item_id
            if ((selector == null || selector === '') && node.type === '_ITEM_ID_' && node.name) {
              selector = String(node.name);
            }
          }
        } catch (error) {
          // If parsing fails, try to use selectedTreeKey directly
          const node = findNodeByKey(selectedTreeKey, treeData);
          if (node) {
            nodeInfo = { node };
            // If selector is null/undefined but we have a leaf node, use the node's name as item_id
            if ((selector == null || selector === '') && node.type === '_ITEM_ID_' && node.name) {
              selector = String(node.name);
            }
          }
        }
      }
      
      hasFetchedData.current = true;
      fetchSopsRef.current(selector, nodeInfo);
    }
  }, [treeData, hasLoaded, loading, fetchSops]);

  const onSelect = useCallback((keys: Key[], info: TAny) => {
    const selector = getSelectorLines(info.node.key, treeData, true);
    if (!selector) return;

    Storage.setTreeSelection(JSON.stringify(selector), NavType.DEMAND);
    Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.DEMAND);
    fetchSops(selector, info);
    setSelectedNode((prev) => ({ ...prev, sopNode: info.node }));
    setSelectedKeys((prev) => ({ ...prev, sopKeys: info.node.key }));
  }, [fetchSops, setSelectedKeys, setSelectedNode, treeData]);

  // Function to reset fetch state - call this when page mounts to force refresh
  const resetFetchState = useCallback(() => {
    hasFetchedData.current = false;
    setSopData((prev) => ({ ...prev, hasLoaded: false }));
  }, [setSopData]);

  return {
    fiscalData,
    hasLoaded,
    loading,
    nodeTitle: selectedNode.name,
    currentYear,
    actualsMonths,
    forecastMonths,
    actualsMonthsForProjection,
    forecastMonthsForProjection,
    graphSop,
    projectionData,
    selectedKey,
    selectedNode,
    fetchSops,
    setSopData,
    onSelect,
    resetFetchState,
  };
};

export default useSop;
