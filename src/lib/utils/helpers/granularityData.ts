import moment from "moment";
import { TAny, IModel } from "lib/typings";
import { groupByMonth, groupByWeek } from "../WeekDataConverter";
import Storage from "./Storage";
import { transformedAdjustment, getGranularityDateFormatDisplay } from "./index";
import { DAILY_DISPLAY_FORMAT } from "./constants";

const DAILY_KEY_FORMATS = [DAILY_DISPLAY_FORMAT, 'YYYY-MMM-DD-HH:mm:ss', 'YYYY-MM-DD', 'YYYY-MM-DDTHH:mm:ss', 'YYYY-MM-DDTHH:mm:ss.SSSZ'];

/**
 * Normalize API date keys (e.g. "2024-Apr-01-00:00:00") to DAILY_DISPLAY_FORMAT ("2024-Apr-01")
 * so they match column keys from getDaysBetweenDates for daily granularity display.
 */
const normalizeDailyKeys = (data: Record<string, number>): Record<string, number> => {
  const result: Record<string, number> = {};
  Object.entries(data).forEach(([key, value]) => {
    const parsed = moment(key, DAILY_KEY_FORMATS, true);
    if (parsed.isValid()) {
      result[parsed.format(DAILY_DISPLAY_FORMAT)] = value;
    } else {
      result[key] = value;
    }
  });
  return result;
};

/** Normalize adjustment object keys (value is { value, message }) for daily display */
const normalizeDailyAdjustmentKeys = (data: Record<string, { value: number; message: string }> | undefined): Record<string, { value: number; message: string }> | undefined => {
  if (!data || Object.keys(data).length === 0) return data;
  const result: Record<string, { value: number; message: string }> = {};
  Object.entries(data).forEach(([key, entry]) => {
    const parsed = moment(key, DAILY_KEY_FORMATS, true);
    if (parsed.isValid()) {
      result[parsed.format(DAILY_DISPLAY_FORMAT)] = entry;
    } else {
      result[key] = entry;
    }
  });
  return result;
};

export const getDataByGranularity = (data: Record<string, number> | undefined | null | {} = {}) => {
  // Return empty object if data is undefined/null to support spread operator usage
  if (!data) {
    return {};
  }

  // If data is an empty object, return it as-is
  const dataRecord = data as Record<string, number>;
  if (Object.keys(dataRecord).length === 0) {
    return {};
  }

  let response: Record<string, number>;
  let dataRow: TAny;
  let valueRow: TAny;

  switch (Storage.getGranularity()) {
    case "d":
      // Normalize API keys (e.g. "2024-Apr-01-00:00:00") to match column format ("2024-Apr-01")
      response = normalizeDailyKeys(dataRecord);
      break;
    case "w":
      // If the backend already returns week-bucket keys (e.g. "Mar-16->Mar-22"),
      // do not regroup them again; regrouping would generate overlapping windows.
      // This keeps Demand weekly aligned with Analytics.
      {
        const keys = Object.keys(dataRecord);
        const hasWeekRangeKeys = keys.some((k) =>
          typeof k === 'string' &&
          k.includes('->') &&
          /^(?:\d{4}-)?[A-Za-z]{3}-\d{2}\s*->\s*(?:\d{4}-)?[A-Za-z]{3}-\d{2}$/i.test(k),
        );

        if (hasWeekRangeKeys) {
          response = dataRecord;
          break;
        }

        dataRow = groupByWeek(dataRecord);
        valueRow = dataRow.reduce((acc: TAny, item: TAny) => {
          const key = Object.keys(item)[0];
          acc[key] = item[key];
          return acc;
        }, {});

        response = valueRow;
      }
      break;
    case "m":
      dataRow = groupByMonth({ data: dataRecord });
      valueRow = dataRow.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});

      response = valueRow;
      break;
    default:
      response = dataRecord;
  }

  return response;
};

// Alias for backward compatibility
export const getGranularityData = getDataByGranularity;

export const getAdjustmentDataByGranularity = (data: any) => {
  if (!data) return;

  let response: object;
  let dataPayload: TAny;
  let dataRow: TAny;
  let valueRow: TAny;

  switch (Storage.getGranularity()) {
    case "d":
      response = normalizeDailyAdjustmentKeys(data) ?? data;
      break;
    case "w":
      dataPayload = transformedAdjustment(data);
      {
        const keys = Object.keys(dataPayload);
        const hasWeekRangeKeys = keys.some((k) =>
          typeof k === 'string' &&
          k.includes('->') &&
          /^(?:\d{4}-)?[A-Za-z]{3}-\d{2}\s*->\s*(?:\d{4}-)?[A-Za-z]{3}-\d{2}$/i.test(k),
        );

        // Same as for getDataByGranularity: avoid regrouping if already aggregated.
        if (hasWeekRangeKeys) {
          response = dataPayload;
          break;
        }

        dataRow = groupByWeek(dataPayload);
        valueRow = dataRow?.reduce((acc: TAny, item: TAny) => {
          const key = Object.keys(item)[0];
          acc[key] = item[key];
          return acc;
        }, {});

        response = valueRow;
      }
      break;
    case "m":
      dataPayload = transformedAdjustment(data);
      dataRow = groupByMonth({ data: dataPayload });
      valueRow = dataRow?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});

      response = valueRow;
      break;
    default:
      response = normalizeDailyAdjustmentKeys(data) ?? data;
  }
  // eslint-disable-next-line consistent-return
  return response;
};

export const calculateHorizonRangeFromResponse = (
  actual: Record<string, number>,
  model: IModel,
  defaultHorizonRange: string[],
  allModels?: IModel[]
): string[] => {
  if (!actual) return defaultHorizonRange;

  // Get all dates from actual data and model forecast
  const allDates = new Set([
    ...Object.keys(actual || {}),
    ...Object.keys(model?.forecast || {}),
    ...(allModels?.flatMap(m => Object.keys(m.forecast || {})) || [])
  ]);

  if (allDates.size === 0) return defaultHorizonRange;

  // Sort dates and get min/max
  const sortedDates = Array.from(allDates).sort((a, b) =>
    moment(a, getGranularityDateFormatDisplay()).diff(moment(b, getGranularityDateFormatDisplay()))
  );

  const startDate = sortedDates[0];
  const endDate = sortedDates[sortedDates.length - 1];

  return [startDate, endDate];
};

