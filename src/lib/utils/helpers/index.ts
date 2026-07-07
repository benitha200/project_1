import moment from "moment";
import { BsCalendar, BsCalendarMonth, BsCalendarWeek } from "react-icons/bs";
import * as XLSX from "xlsx";
import { saveAs } from 'file-saver';
import {
  dailyHorizon,
  IPayloadProps,
  ITemplateGranularity,
  monthlyHorizon,
  RowType,
  TAny,
  TForecastTableType,
  TGranularityDateFormat,
  TGranularityDateFormatDisplay,
  TGranularitySelectionType,
  TGranularityType,
  TGranularityTypeDay,
  weeklyHorizon
} from "lib/typings";
import {
  DAILY_DATE_FORMAT,
  DAILY_DISPLAY_FORMAT,
  MONTHLY_DATE_FORMAT,
  MONTHLY_DISPLAY_FORMAT,
  WEEKLY_DATE_FORMAT,
  WEEKLY_DISPLAY_FORMAT
} from "./constants";

import { groupByMonth, groupByMonthMetrics, groupByMonthMetricsOverHistory, groupByWeek, groupByWeekMetrics, groupByWeekMetricsOverHistory } from "../WeekDataConverter";
import Storage from "./Storage";

const collect =
  (pred: TAny) =>
    (xs = []) =>
      xs.flatMap((x: TAny) => [
        ...(pred(x) ? [x] : []),
        ...collect(pred)(x?.children),
      ]);

export const getSelectedKeys = (treeData: TAny) =>
  collect(({ selected }) => selected)(treeData).map(
    (value: TAny) => value.key,
  );

export const getSelectedNodeByKeys = (key: TAny): boolean => {
  const branches = Storage.getSelectedTreeItemBranches()
  const keys = Array.from(branches)

  return keys.includes(key);
};

export const isObject = (value: TAny): boolean => {
  return value?.constructor === Object;
};

export const sumArrayObjectsValues = (arr = []) => {
  const result = {};

  arr.forEach((obj) => {
    Object.entries(obj).forEach(([key, value]) => {
      if (result[key]) {
        result[key] += value;
      } else {
        result[key] = value;
      }
    });
  });
  return result;
};

export const sopsQuarters = {
  Q1: ['Jan', 'Feb', 'Mar'],
  Q2: ['Apr', 'May', 'Jun'],
  Q3: ['Jul', 'Aug', 'Sep'],
  Q4: ['Oct', 'Nov', 'Dec'],
};

export const aggregateQuarters = (data: TAny, year: TAny, field = '') => {
  const obj = {} as TAny;
  let currFiscTotal = 0;
  let nextFiscTotal = 0;

  const dataKeys = Object.keys(sopsQuarters);

  if (!Object.keys(data).length) {
    return {};
  }

  dataKeys.forEach((quarterKey, index) => {
    let currQuarterTotal = 0;
    let nextQuarterTotal = 0;

    sopsQuarters[quarterKey].forEach((quarter: TAny) => {
      // Handle daily date format (YYYY-MMM-DD) by summing all days in each month
      const currYearMonthPattern = `${year}-${quarter}`;
      const nextYearMonthPattern = `${+year + 1}-${quarter}`;
      
      // Sum all daily values for current year month
      Object.keys(data).forEach((dateKey) => {
        if (dateKey.startsWith(currYearMonthPattern)) {
          currQuarterTotal += data[dateKey] || 0;
        }
        if (dateKey.startsWith(nextYearMonthPattern)) {
          nextQuarterTotal += data[dateKey] || 0;
        }
      });
    });

    obj[`cfy${quarterKey}`] = currQuarterTotal;
    obj[`nfy${quarterKey}`] = nextQuarterTotal;

    currFiscTotal += currQuarterTotal;
    nextFiscTotal += nextQuarterTotal;

    obj.cfyFY = currFiscTotal;
    obj.nfyFY = nextFiscTotal;
    obj.key = `${field}-${quarterKey}-${index}`;
    obj.field = field === 'Id' ? 'ID' : field || undefined;
  });

  return obj;
};

export const getDaysBetweenDates = (
  dateStart: moment.Moment,
  dateEnd: moment.Moment,
  format = DAILY_DISPLAY_FORMAT,
) => {
  const interim = dateStart.clone();
  const dayIntervals: string[] = [];

  while (interim.isSameOrBefore(dateEnd)) {
    dayIntervals.push(interim.format(format));
    interim.add(1, 'day');
  }
  return dayIntervals;
};

export const getWeeksBetweenDates = (
  dateStart: moment.Moment,
  dateEnd: moment.Moment,
  format = WEEKLY_DISPLAY_FORMAT
) => {
  const result: string[] = [];

  // Adjust start date to the nearest Monday if it's not already a Monday
  const start = dateStart.clone().startOf('isoWeek');

  // Adjust end date to the nearest Sunday if it's not already a Sunday
  const end = dateEnd.clone().endOf('isoWeek');

  const interim = start.clone();

  while (interim.isSameOrBefore(end)) {
    const weekStart = interim.clone();
    const weekEnd = moment.min(interim.clone().endOf('isoWeek'), end);

    result.push(`${weekStart.format(format)}->${weekEnd.format(format)}`);

    interim.add(1, 'week'); // Move to the next week
  }

  return result;
};

export const getMonthsBetweenDates = (
  dateStart: moment.Moment,
  dateEnd: moment.Moment,
  format = MONTHLY_DISPLAY_FORMAT,
) => {
  const interim = dateStart.clone();
  const timeValues: string[] = [];

  while (interim.isSameOrBefore(dateEnd)) {
    timeValues.push(interim.format(format));
    interim.add(1, 'month');
  }

  return timeValues;
};

/** Normalize API date keys (e.g. "2024-Apr-01-00:00:00") to DAILY_DISPLAY_FORMAT for column matching */
const DAILY_KEY_FORMATS = [DAILY_DISPLAY_FORMAT, 'YYYY-MMM-DD-HH:mm:ss', 'YYYY-MM-DD', 'YYYY-MM-DDTHH:mm:ss', 'YYYY-MM-DDTHH:mm:ss.SSSZ'];
const normalizeDailyDateKeys = <T>(data: Record<string, T> | undefined | null): Record<string, T> => {
  if (!data || typeof data !== 'object') return {};
  const result: Record<string, T> = {};
  Object.entries(data).forEach(([key, value]) => {
    const parsed = moment(key, DAILY_KEY_FORMATS, true);
    result[parsed.isValid() ? parsed.format(DAILY_DISPLAY_FORMAT) : key] = value;
  });
  return result;
};

export const getDayWeekMonthBetweenDates = (granularity: string, range: string[]) => {
  switch (granularity) {
    case 'd': return getDaysBetweenDates(moment(range[0]), moment(range[1]))
    case 'w': return getWeeksBetweenDates(moment(range[0]), moment(range[1]))
    case 'm': return getMonthsBetweenDates(moment(range[0]), moment(range[1]))
    default: return getDaysBetweenDates(moment(range[0]), moment(range[1]))
  }
}

export const getSelectedGranularity = (index: string) => {
  let granularity: TGranularitySelectionType;
  switch (index) {
    case '1':
      granularity = 'daily'
      break;
    case '2':
      granularity = 'weekly'
      break;
    case '3':
      granularity = 'monthly'
      break;
    default: granularity = 'daily'
  }

  return granularity
}


export const bgColor = (value, record) => {
  if (isObject(value) && value.highlight) {
    return 'lightblue';
  }
  if (value !== undefined && record.key === 'actual highlight') {
    return '#04abd3';
  }
  if (record.key?.includes('bg-gray')) {
    return '#fafafa';
  }
  return '';
};

export const getGranularityDateFormatDisplay = () => {
  let granularity: TGranularityDateFormatDisplay;
  const index = Storage.getGranularity()
  switch (index) {
    case 'd': granularity = DAILY_DISPLAY_FORMAT
      break;
    case 'w': granularity = WEEKLY_DISPLAY_FORMAT
      break;
    case 'm': granularity = MONTHLY_DISPLAY_FORMAT
      break;
    default: granularity = DAILY_DISPLAY_FORMAT
  }

  return granularity
}

export const sortByDateAfter = (unordered = {}) => {
  return Object.keys(unordered)
    .sort((a, b) =>
      moment(a, getGranularityDateFormatDisplay()).isAfter(moment(b, getGranularityDateFormatDisplay()))
        ? 1
        : -1,
    )
    .reduce((ordered, key) => {
      ordered[key] = unordered[key];
      return ordered;
    }, {});
};

export const getPreviousDay = (format = DAILY_DATE_FORMAT) => {
  return moment()
    .subtract(1, 'day')
    .startOf('day')
    .format(format);
};

export const toUser = (datum) => ({
  key: datum.id,
  info: {
    firstName: datum.first_name,
    lastName: datum.last_name,
    avatarUrl: datum.profile_image,
  },
  role: datum.role,
  email: datum.email,
  isStaff: datum.is_staff,
});

export const staleAndWait = (ms = 1000) => {
  // eslint-disable-next-line no-promise-executor-return
  return new Promise((resolve) => setTimeout(resolve, ms));
};

export const isEmpty = (obj: object) => obj && Object.keys(obj).length && Object.getPrototypeOf(obj) === Object.prototype;

export function formatDate(dateString: string) {
  const months = {
    'Jan': '01',
    'Feb': '02',
    'Mar': '03',
    'Apr': '04',
    'May': '05',
    'Jun': '06',
    'Jul': '07',
    'Aug': '08',
    'Sep': '09',
    'Oct': '10',
    'Nov': '11',
    'Dec': '12'
  };

  const [year, month, day] = dateString.split('-');
  const formattedMonth = months[month];
  return `${year}-${formattedMonth}-${day}`;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export const transformedAdjustment = (adjustement) => {
  return Object.keys(adjustement).reduce((acc, date) => {
    acc[date] = adjustement[date].value;
    return acc;
  }, {});
}

export const getGranularity = () => {
  let granularity: TGranularityType;
  const index = Storage.getGranularity()
  switch (index) {
    case 'd':
      granularity = 'date'
      break;
    case 'w':
      granularity = 'week'
      break;
    case 'm':
      granularity = 'month'
      break;
    default: granularity = 'date'
  }

  return granularity
}

export const getGranularityDay = () => {
  let granularity: TGranularityTypeDay;
  const index = Storage.getGranularity()
  switch (index) {
    case 'd':
      granularity = 'day'
      break;
    case 'w':
      granularity = 'week'
      break;
    case 'm':
      granularity = 'month'
      break;
    default: granularity = 'day'
  }

  return granularity
}

export const getGranularityDateFormat = () => {
  let granularity: TGranularityDateFormat;
  const index = Storage.getGranularity()
  switch (index) {
    case 'd':
      granularity = DAILY_DATE_FORMAT
      break;
    case 'w':
      granularity = WEEKLY_DATE_FORMAT
      break;
    case 'm':
      granularity = MONTHLY_DATE_FORMAT
      break;
    default: granularity = DAILY_DATE_FORMAT
  }

  return granularity
}
export const getColumnRanges = (start: string, end: string) => {
  switch (getGranularity()) {
    case "date": return getDaysBetweenDates(
      moment(start, DAILY_DATE_FORMAT),
      moment(end, DAILY_DATE_FORMAT),
    )
    case "week": return getWeeksBetweenDates(
      moment(start, DAILY_DATE_FORMAT),
      moment(end, DAILY_DATE_FORMAT),
    )
    case "month": return getMonthsBetweenDates(
      moment(start, MONTHLY_DATE_FORMAT),
      moment(end, MONTHLY_DATE_FORMAT),
    )
    default: return getDaysBetweenDates(
      moment(start, DAILY_DATE_FORMAT),
      moment(end, DAILY_DATE_FORMAT),
    )
  }
};

/**
 * Convert horizon date strings (any granularity) to YYYY-MM-DD for API payloads.
 * Handles daily (YYYY-MM-DD, YYYY-MMM-DD), weekly (X->Y), and monthly (YYYY-MM, YYYY-MMM).
 */
export const toApiDateYYYYMMDD = (dateStr: string, kind: 'start' | 'end' = 'start'): string => {
  if (!dateStr || typeof dateStr !== 'string') return dateStr;
  const s = dateStr.trim();
  if (s.includes('->')) {
    const parts = s.split('->').map((p) => p.trim());
    const part = kind === 'start' ? parts[0] : parts[parts.length - 1];
    if (!part) return dateStr;
    const m = moment(part, ['YYYY-MM-DD', 'YYYY-MMM-DD', 'MMM-DD', 'MM-DD'], true);
    if (m.isValid()) {
      if (!/^\d{4}-/.test(part)) m.year(moment().year());
      return m.format(DAILY_DATE_FORMAT);
    }
    return dateStr;
  }
  const monthlyFormats = ['YYYY-MM', 'YYYY-MMM', 'MMM-YYYY', 'MMM YYYY'];
  const mMonth = moment(s, monthlyFormats, true);
  if (mMonth.isValid()) {
    return kind === 'end'
      ? mMonth.clone().endOf('month').format(DAILY_DATE_FORMAT)
      : mMonth.clone().startOf('month').format(DAILY_DATE_FORMAT);
  }
  const m = moment(s, ['YYYY-MM-DD', 'YYYY-MMM-DD'], true);
  return m.isValid() ? m.format(DAILY_DATE_FORMAT) : dateStr;
}

export const getMadeOnDays = (madeOnStartDay: moment.Moment, madeOnEndDay: moment.Moment) => {
  switch (getGranularity()) {
    case "date":
      return getDaysBetweenDates(madeOnStartDay, madeOnEndDay)
    case "week":
      return getWeeksBetweenDates(madeOnStartDay, madeOnEndDay)
    case "month":
      return getMonthsBetweenDates(madeOnStartDay, madeOnEndDay)
    default:
      return getDaysBetweenDates(madeOnStartDay, madeOnEndDay)
  }
}

export const getActualRow = (actual: TAny) => {
  let data: TAny
  let value: TAny
  switch (Storage.getGranularity()) {
    case 'd': return {
      key: 'actual highlight',
      analyticTitle: 'Actual',
      ...Object.fromEntries(
        Object.entries(normalizeDailyDateKeys(actual)).map(([key, val]) => [key, Number(val)])
      )
    };
    case 'w':
      data = groupByWeek(actual)
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});
      return { key: 'actual highlight', analyticTitle: 'Actual', ...value };
    case 'm':
      data = groupByMonth({ data: actual })
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});
      return { key: 'actual highlight', analyticTitle: 'Actual', ...value };
    default: return {
      key: 'actual highlight',
      analyticTitle: 'Actual',
      ...Object.fromEntries(
        Object.entries(normalizeDailyDateKeys(actual)).map(([key, val]) => [key, Number(val)])
      )
    };
  }
}

export const getForecastRow = (forecast: object, columnsRange: string[], madeOnDays: string[]) => {
  const forecastRows = [] as RowType[];
  let row: TAny
  let value: TAny

  switch (Storage.getGranularity()) {
    case 'd':
      const processedDays = new Set();
      madeOnDays.forEach((day, index) => {
        if (processedDays.has(day)) return; // Skip if already processed
        processedDays.add(day);

        row = forecast[day];
        value = row?.[columnsRange[index]];
        if (row && value !== undefined) {
          const madeOnRow = {
            key: `made on ${day}`,
            analyticTitle: day,
            ...Object.fromEntries(
              Object.entries(row).map(([key, value]) => [key, Number(value)])
            ),
            [columnsRange[index]]: { highlight: true, value: Number(value) },
          } as RowType;
          forecastRows.push(madeOnRow);
        }
      });
      break;
    case 'w':
      const processedWeeks = new Set();
      Object.keys(forecast).forEach((madeOnDay) => {
        const madeOnWeekStart = moment(madeOnDay, DAILY_DISPLAY_FORMAT).startOf('isoWeek');
        const madeOnWeekEnd = moment(madeOnDay, DAILY_DISPLAY_FORMAT).endOf('isoWeek');
        const weekRange = `${madeOnWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${madeOnWeekEnd.format(WEEKLY_DISPLAY_FORMAT)}`;

        if (processedWeeks.has(weekRange)) return;
        processedWeeks.add(weekRange);

        const weekRow: any = { key: `made on ${weekRange}`, analyticTitle: weekRange };

        // Aggregate all madeOnDays in this week
        Object.keys(forecast).forEach((otherMadeOnDay) => {
          const otherWeekStart = moment(otherMadeOnDay, DAILY_DISPLAY_FORMAT).startOf('isoWeek');
          const otherWeekEnd = moment(otherMadeOnDay, DAILY_DISPLAY_FORMAT).endOf('isoWeek');
          const otherWeekRange = `${otherWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${otherWeekEnd.format(WEEKLY_DISPLAY_FORMAT)}`;
          if (otherWeekRange !== weekRange) return;

          const row = forecast[otherMadeOnDay];
          Object.entries(row).forEach(([date, value]) => {
            const dateMoment = moment(date, DAILY_DISPLAY_FORMAT);
            const forecastWeek = columnsRange.find(week => {
              const [weekStart, weekEnd] = week.split("->");
              return dateMoment.isSameOrAfter(moment(weekStart, WEEKLY_DISPLAY_FORMAT)) &&
                dateMoment.isSameOrBefore(moment(weekEnd, WEEKLY_DISPLAY_FORMAT));
            });
            if (forecastWeek) {
              if (weekRow[forecastWeek] === undefined) {
                weekRow[forecastWeek] = Number(value);
              } else {
                weekRow[forecastWeek] += Number(value);
              }
            }
          });
        });

        // Highlight the cell for this week
        if (columnsRange.includes(weekRange)) {
          weekRow[weekRange] = { highlight: true, value: weekRow[weekRange] ?? 0 };
        }

        Object.keys(weekRow).forEach(key => {
          if (key !== 'key' && key !== 'analyticTitle' && typeof weekRow[key] !== 'object') {
            weekRow[key] = Number(weekRow[key]);
          }
        });

        forecastRows.push(weekRow);
      });
      break;
    case 'm':
      const processedMonths = new Set();
      const madeOnMonthMap: Record<string, string[]> = {};

      Object.keys(forecast).forEach((madeOnDate) => {
        const madeOnMonth = moment(madeOnDate, DAILY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
        if (!madeOnMonthMap[madeOnMonth]) madeOnMonthMap[madeOnMonth] = [];
        madeOnMonthMap[madeOnMonth].push(madeOnDate);
      });

      Object.entries(madeOnMonthMap).forEach(([madeOnMonth, madeOnDates]) => {
        if (processedMonths.has(madeOnMonth)) return;
        processedMonths.add(madeOnMonth);

        const forecastedMonthMap: Record<string, number> = {};
        madeOnDates.forEach((madeOnDate) => {
          const row = forecast[madeOnDate];
          Object.entries(row).forEach(([forecastedDate, value]) => {
            const forecastedMonth = moment(forecastedDate, DAILY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
            forecastedMonthMap[forecastedMonth] = (forecastedMonthMap[forecastedMonth] || 0) + Number(value);
          });
        });
        const monthRow: any = { key: `made on ${madeOnMonth}`, analyticTitle: madeOnMonth };
        Object.entries(forecastedMonthMap).forEach(([forecastedMonth, sum]) => {
          monthRow[forecastedMonth] = Number(sum);
        });

        // Highlight the cell for this month
        if (columnsRange.includes(madeOnMonth)) {
          monthRow[madeOnMonth] = { highlight: true, value: monthRow[madeOnMonth] ?? 0 };
        }

        forecastRows.push(monthRow);
      });
      break;
    default: madeOnDays.forEach((day, index) => {
      row = forecast[day];
      value = row?.[columnsRange[index]];
      if (row && value !== undefined) {
        const madeOnRow = {
          key: `made on ${day}`,
          analyticTitle: day,
          ...Object.fromEntries(
            Object.entries(row).map(([key, value]) => [key, Number(value)])
          ),
          [columnsRange[index]]: { highlight: true, value: Number(value) },
        } as RowType;
        forecastRows.push(madeOnRow);
      }
    });
  }

  return forecastRows
}

function getHistoryRowsWeekly(forecast: Record<string, Record<string, number>>) {
  // 1. Group all "made on" dates by week
  const madeOnWeekMap: Record<string, Record<string, number>> = {};

  Object.entries(forecast).forEach(([madeOnDate, forecasted]) => {
    // Get the week range for the "made on" date
    const madeOnWeekStart = moment(madeOnDate, DAILY_DISPLAY_FORMAT).startOf('isoWeek');
    const madeOnWeekEnd = moment(madeOnDate, DAILY_DISPLAY_FORMAT).endOf('isoWeek');
    const madeOnWeek = `${madeOnWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${madeOnWeekEnd.format(WEEKLY_DISPLAY_FORMAT)}`;

    if (!madeOnWeekMap[madeOnWeek]) madeOnWeekMap[madeOnWeek] = {};

    Object.entries(forecasted).forEach(([forecastedDate, value]) => {
      // Get the week range for the forecasted date
      const forecastedWeekStart = moment(forecastedDate, DAILY_DISPLAY_FORMAT).startOf('isoWeek');
      const forecastedWeekEnd = moment(forecastedDate, DAILY_DISPLAY_FORMAT).endOf('isoWeek');
      const forecastedWeek = `${forecastedWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${forecastedWeekEnd.format(WEEKLY_DISPLAY_FORMAT)}`;

      madeOnWeekMap[madeOnWeek][forecastedWeek] = (madeOnWeekMap[madeOnWeek][forecastedWeek] || 0) + value;
    });
  });

  // 2. Build rows: for each madeOnWeek, sum values for each forecastedWeek
  return Object.entries(madeOnWeekMap)
    .sort(([a], [b]) => moment(a.split("->")[0], WEEKLY_DISPLAY_FORMAT).diff(moment(b.split("->")[0], WEEKLY_DISPLAY_FORMAT)))
    .map(([madeOnWeek, forecastedMap]) => {
      return {
        key: `made on ${madeOnWeek} bg-gray`,
        analyticTitle: madeOnWeek,
        ...Object.fromEntries(
          Object.entries(forecastedMap).map(([forecastedWeek, sum]) => [
            forecastedWeek,
            sum
          ])
        )
      };
    });
}

function getHistoryRowsMonthly(forecast: Record<string, Record<string, number>>) {
  // 1. Group all "made on" dates by month
  const madeOnMonthMap: Record<string, Record<string, number>> = {};

  Object.entries(forecast).forEach(([madeOnDate, forecasted]) => {
    const madeOnMonth = moment(madeOnDate, DAILY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
    if (!madeOnMonthMap[madeOnMonth]) madeOnMonthMap[madeOnMonth] = {};

    Object.entries(forecasted).forEach(([forecastedDate, value]) => {
      const forecastedMonth = moment(forecastedDate, DAILY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
      madeOnMonthMap[madeOnMonth][forecastedMonth] = (madeOnMonthMap[madeOnMonth][forecastedMonth] || 0) + value;
    });
  });

  // 2. Build rows: for each madeOnMonth, sum values for each forecastedMonth
  return Object.entries(madeOnMonthMap)
    .sort(([a], [b]) => moment(a, MONTHLY_DISPLAY_FORMAT).diff(moment(b, MONTHLY_DISPLAY_FORMAT)))
    .map(([madeOnMonth, forecastedMap]) => {
      return {
        key: `made on ${madeOnMonth} bg-gray`,
        analyticTitle: madeOnMonth,
        ...forecastedMap
      };
    });
}

export const getHistoryRows = (forecast: object) => {
  let historyRows: TAny

  switch (Storage.getGranularity()) {
    case "d":
      historyRows = Object.keys(forecast)
        .sort((a, b) => moment(a, DAILY_DISPLAY_FORMAT).isAfter(moment(b, DAILY_DISPLAY_FORMAT)) ? 1 : -1)
        .map((day) => {
          const row = forecast[day];
          return {
            key: `made on ${day} bg-gray`,
            analyticTitle: day,
            ...Object.fromEntries(
              Object.entries(row).map(([key, value]) => [key, Number(value)])
            )
          } as RowType;
        });
      break;
    case "w":
      historyRows = getHistoryRowsWeekly(forecast as Record<string, Record<string, number>>)
      break;
    case "m":
      historyRows = getHistoryRowsMonthly(forecast as Record<string, Record<string, number>>);
      break;
    default:
      historyRows = Object.keys(forecast)
        .sort((a, b) => moment(a, DAILY_DISPLAY_FORMAT).isAfter(moment(b, DAILY_DISPLAY_FORMAT)) ? 1 : -1)
        .map((day) => {
          const row = forecast[day];
          return {
            key: `made on ${day} bg-gray`,
            analyticTitle: day,
            ...Object.fromEntries(
              Object.entries(row).map(([key, value]) => [key, Number(value)])
            )
          } as RowType;
        });
  }

  return historyRows
}

export const getLeadRows = (leads) => {
  let leadRow
  let data
  let value
  let valueObj

  if (Object.keys(leads).length) {
    switch (Storage.getGranularity()) {
      case 'd':
        leadRow = { key: 'lead highlight', analyticTitle: 'Lag', ...leads };
        break;
      case 'w':
        data = groupByWeek(leads)
        value = Object.values(data!)

        valueObj = { key: 'lead highlight', analyticTitle: 'Lag', value };

        leadRow = {
          key: valueObj.key,
          analyticTitle: valueObj.analyticTitle,
          ...valueObj.value.reduce((acc, val) => ({ ...acc, ...val }), {})
        };
        break;
      case 'm':
        data = groupByMonth({ data: leads })
        value = Object.values(data!)

        valueObj = { key: 'lead highlight', analyticTitle: 'Lag', value };

        leadRow = {
          key: valueObj.key,
          analyticTitle: valueObj.analyticTitle,
          ...valueObj.value.reduce((acc, val) => ({ ...acc, ...val }), {})
        };
        break;
      default: leadRow = { key: 'lead highlight', analyticTitle: 'Lag', ...leads };
    }
  } else {
    leadRow = {}
  }
  return leadRow
}

export const getMetricRows = (forecastType: TForecastTableType, horizon: string, lag: number, metrics, columnsRange: string[]) => {
  let metricRows: TAny;
  let horizonFirstMonth: string;
  let value: string | number;
  let data: TAny;
  let metricsKey: TAny;

  if (forecastType === 'over_history') {
    let selectedDate: moment.Moment
    let lagDay: string

    switch (Storage.getGranularity()) {
      case "d":
        selectedDate = moment(horizon).add(lag - 1, 'day');
        lagDay = selectedDate.format(DAILY_DISPLAY_FORMAT);
        metricRows = Object.keys(metrics).map((key) => {
          const value = metrics[key][lagDay];

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metrics[key],
            [lagDay]: { highlight: value !== undefined, value },
          };
        });
        break
      case "w":
        selectedDate = moment(horizon).add(lag - 1, 'week');
        lagDay = selectedDate.format(MONTHLY_DISPLAY_FORMAT);

        metricRows = Object.keys(metrics).map((key) => {
          const metricData = metrics[key] ?? {};

          const data = groupByWeekMetricsOverHistory(metricData);

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const metricsKey = data.reduce((acc: Record<string, any>, item) => {
            const weekKey = Object.keys(item)[0];
            acc[weekKey] = item[weekKey];
            return acc;
          }, {});

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metricsKey,
            [lagDay]: { highlight: lagDay in metricsKey, value: metricsKey[lagDay] },
          };
        });
        break
      case "m":
        selectedDate = moment(horizon).add(lag - 1, 'month');
        lagDay = selectedDate.format(MONTHLY_DISPLAY_FORMAT);

        metricRows = Object.keys(metrics).map((key) => {
          const metricData = metrics[key] ?? {};

          const data = groupByMonthMetricsOverHistory(metricData);

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const metricsKey = data.reduce((acc: Record<string, any>, item) => {
            const monthKey = Object.keys(item)[0];
            acc[monthKey] = item[monthKey];
            return acc;
          }, {});

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metricsKey,
            [lagDay]: { highlight: lagDay in metricsKey, value: metricsKey[lagDay] },
          };
        });
        break
      default:
        selectedDate = moment(horizon).add(lag - 1, 'day');
        lagDay = selectedDate.format(DAILY_DISPLAY_FORMAT);
        metricRows = Object.keys(metrics).map((key) => {
          const value = metrics[key][lagDay];

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metrics[key],
            [lagDay]: { highlight: value !== undefined, value },
          };
        });
        break
    }
  } else {
    switch (Storage.getGranularity()) {
      case "d":
        metricRows = Object.keys(metrics).map((key) => {
          horizonFirstMonth = columnsRange[0];
          value = metrics[key][horizonFirstMonth];

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metrics[key],
            [horizonFirstMonth]: { highlight: value !== undefined, value: metrics[key][horizonFirstMonth] },
          };
        });
        break;
      case "w":
        metricRows = Object.keys(metrics).map((key) => {
          horizonFirstMonth = columnsRange[0];
          value = metrics[key][horizonFirstMonth];

          data = groupByWeekMetrics(metrics[key])
          metricsKey = data.reduce((acc: TAny, item: TAny) => {
            const key = Object.keys(item)[0];
            acc[key] = item[key];
            return acc;
          }, {});

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metricsKey,
            [horizonFirstMonth]: { highlight: value !== undefined, value: metricsKey[horizonFirstMonth] },
          };
        });
        break;
      case "m":
        metricRows = Object.keys(metrics).map((key) => {
          horizonFirstMonth = columnsRange[0];
          value = metrics[key][horizonFirstMonth];
          data = groupByMonthMetrics({ data: metrics[key] })
          metricsKey = data.reduce((acc: TAny, item: TAny) => {
            const key = Object.keys(item)[0];
            acc[key] = item[key];
            return acc;
          }, {});

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metricsKey,
            [horizonFirstMonth]: { highlight: value !== undefined, value: metricsKey[horizonFirstMonth] },
          };
        });
        break;
      default:
        metricRows = Object.keys(metrics).map((key) => {
          horizonFirstMonth = columnsRange[0];
          value = metrics[key][horizonFirstMonth];

          return {
            key: `metrics ${key}`,
            analyticTitle: key,
            ...metrics[key],
            [horizonFirstMonth]: { highlight: value !== undefined, value: metrics[key][horizonFirstMonth] },
          };
        });
    }
  }

  return metricRows
}

export const getFvaRow = (key: string, analyticTitle: string, inputData: TAny) => {
  let data: TAny
  let value: TAny
  switch (Storage.getGranularity()) {
    case 'd': return { key, analyticTitle, ...normalizeDailyDateKeys(inputData) };
    case 'w':
      data = groupByWeek(inputData)
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});

      return { key, analyticTitle, ...value };
    case 'm':
      data = groupByMonth({ data: inputData })
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});
      return { key, analyticTitle, ...value };
    default: return { key, analyticTitle, ...inputData };
  }
}

export const getFvaRowMetrics = (key: string, analyticTitle: string, inputData: TAny) => {
  let data: TAny
  let value: TAny
  switch (Storage.getGranularity()) {
    case 'd': return { key, analyticTitle, ...normalizeDailyDateKeys(inputData) };
    case 'w':
      data = groupByWeekMetrics(inputData)
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});

      return { key, analyticTitle, ...value };
    case 'm':
      data = groupByMonthMetrics({ data: inputData })
      value = data?.reduce((acc: TAny, item: TAny) => {
        const key = Object.keys(item)[0];
        acc[key] = item[key];
        return acc;
      }, {});
      return { key, analyticTitle, ...value };
    default: return { key, analyticTitle, ...normalizeDailyDateKeys(inputData) };
  }
}


type IProps = {
  date: string,
  value: number
}

/**
 * Distribute data
 * @param value
 * @param count
 */
const eventuallyDivision = (value: number, count: number) => {
  const baseValue = Math.floor(value / count);
  const remainder = value % count;

  const result = Array(count).fill(baseValue);

  for (let i = 0; i < remainder; i += 1) {
    result[i] += 1;
  }

  return result;
}

/**
 * Get week dates
 * @param weekRange
 */
const weekDates = (weekRange: string) => {
  const [from, to] = weekRange.split('->');

  const startOfWeek = new Date(from);
  const endOfWeek = new Date(to);

  const week = [];

  for (let d = startOfWeek; d <= endOfWeek; d.setDate(d.getDate() + 1)) {
    // @ts-ignore
    week.push(moment(d, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT));
  }

  return week;
}

const weekDateAdjustments = (weekRange: string) => {
  try {
    const [from, to] = weekRange.split('->');

    const year = new Date().getFullYear()

    const startOfWeek = new Date(`${year}-${from}`);
    const endOfWeek = new Date(`${year}-${to}`);

    const week = [];

    for (let d = startOfWeek; d <= endOfWeek; d.setDate(d.getDate() + 1)) {
      // @ts-ignore
      week.push(moment(d, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT));
    }

    return week;
  } catch (e) {
    console.error(e)
    return []
  }
}

const getDaysInMonth = (year: number, month: number) => {
  // Create a Moment object for the first day of the given month and year
  const firstDayOfMonth = moment({ month, year, date: 1 });

  // Get the last day of the month using the `endOf` method
  const lastDayOfMonth = firstDayOfMonth.endOf('month');

  // Calculate the total number of days by subtracting the first day from the last day and adding 1
  return lastDayOfMonth.diff(firstDayOfMonth, 'days') + 1;
};

const getDaysInMonthAdjustment = (year: number, month: number): number => {
  const firstDayOfMonth = moment({ year, month: month - 1, date: 1 });
  const lastDayOfMonth = firstDayOfMonth.endOf('month');
  return lastDayOfMonth.date();
};

/**
 * Get month dates
 * @param date
 */
const monthDates = (date) => {
  const year = date.getFullYear();
  const m = date.getMonth();
  const month = m + 1;
  const totalDays = getDaysInMonth(year, month);

  const dates = [];
  for (let i = 1; i <= totalDays; i += 1) {
    // @ts-ignore
    dates.push(moment(`${year}-${month}-${i}`, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT));
  }

  return dates;
}

const monthDateAdjustments = (date) => {
  const year = date.getFullYear();
  const m = date.getMonth();
  const month = m + 1;
  const totalDays = getDaysInMonthAdjustment(year, month);

  const dates = [];
  for (let i = 1; i <= totalDays; i += 1) {
    // @ts-ignore
    dates.push(moment(`${year}-${month}-${i}`, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT));
  }

  return dates;
}

/**
 * Generating data by granularity
 * @param param
 */
export function generateDateValueMap(param: IProps) {
  let dates = [];

  if (Storage.getGranularity() === 'd') {
    return [{
      date: param.date,
      value: param.value
    }];
  }

  if (Storage.getGranularity() === 'w') {
    dates = weekDates(param.date);
  } else if (Storage.getGranularity() === 'm') {
    dates = monthDates(new Date(param.date));
  } else {
    throw new Error('Invalid granularity. should be one of "m", "w", "d"');
  }

  const count = dates.length;
  const values = eventuallyDivision(param.value, count);

  return dates.map((date, index) => ({
    date,
    value: values[index]
  }))
}

type IPayload = {
  date: string,
  value: number,
  message: string
}

export function generateDateValueMessageMap(param: IPayload): IPayload[] {
  let dates = [];

  if (Storage.getGranularity() === 'w') {
    dates = weekDateAdjustments(param?.date);
  } else if (Storage.getGranularity() === 'm') {
    dates = monthDateAdjustments(new Date(param?.date));
  } else {
    throw new Error('Invalid granularity. should be one of "m", "w"');
  }

  const count = dates.length;
  const values = eventuallyDivision(param.value, count);

  return dates.map((date, index) => ({
    date,
    value: values[index],
    message: param?.message
  }))
}

export const findDuplicates = (data: IPayloadProps[] | undefined) => {
  const seen = {};
  const duplicates: IPayloadProps[] = [];

  data!.forEach(item => {
    const key = `${Object.values(item.branch_values).join('-')}-${item.item}`;

    if (seen[key]) {
      duplicates.push(item);
    } else {
      seen[key] = true;
    }
  });

  return duplicates;
};

export const removeDuplicatesWithLastItemKept = (data: IPayloadProps[] | undefined) => {
  const seen = new Set();
  const cleanedData: IPayloadProps[] = [];

  for (let i = data!.length - 1; i >= 0; i -= 1) {
    const item = data![i];
    const key = `${item.branch_values}-${item.item}-${item.reference}`;

    if (!seen.has(key)) {
      cleanedData.push(item);
      seen.add(key);
    }
  }

  return cleanedData;
};

export const handleHorizonList = () => {
  switch (Storage.getGranularity()) {
    case "d": return dailyHorizon
    case "w": return weeklyHorizon
    case "m": return monthlyHorizon
    default: return dailyHorizon
  }
}

export const handleHorizonSelection = (horizon: number) => {
  switch (Storage.getGranularity()) {
    case "d": return horizon
    case "w": return horizon * 7
    case "m": return horizon * 30
    default: return horizon
  }
}

export interface HorizonOption {
  value: number;
  unit: string;
}

export const defaultHorizonSelection = (): HorizonOption => {
  switch (Storage.getGranularity()) {
    case "d": return { value: 30, unit: 'days' }
    case "w": return { value: 4, unit: 'weeks' }
    case "m": return { value: 6, unit: 'months' }
    default: return { value: 30, unit: 'days' }
  }
}

export const defaultHorizonUnit = (): string => {
  switch (Storage.getGranularity()) {
    case "d": return 'days'
    case "w": return 'weeks'
    case "m": return 'months'
    default : return 'days'
  }
}

/** Default horizon range [start, end] by granularity:
 * - daily: 15 days past / 30 days future
 * - weekly: 4 weeks past / 8 weeks future
 * - monthly: 4 months past / 8 months future
 */
export const getDefaultHorizonRange = (): [string, string] => {
  switch (Storage.getGranularity()) {
    case "w": {
      const start = moment().subtract(4, 'week').startOf('isoWeek').format(DAILY_DATE_FORMAT);
      const end = moment().add(8, 'week').endOf('isoWeek').format(DAILY_DATE_FORMAT);
      return [start, end];
    }
    case "m": {
      const start = moment().subtract(4, 'month').startOf('month').format(DAILY_DATE_FORMAT);
      const end = moment().add(8, 'month').endOf('month').format(DAILY_DATE_FORMAT);
      return [start, end];
    }
    case "d":
    default:
      return [
        moment().subtract(15, 'days').format(DAILY_DATE_FORMAT),
        moment().add(30, 'days').format(DAILY_DATE_FORMAT),
      ];
  }
};

export const toPayload = (forecast: Record<string, number> | { [date: string]: { value: string, message: string } }) => {
  if (!forecast) return [];

  return Object.entries(forecast).map(([key, item]) => {
    return ({
      date: formatDate(key),
      value: Number.parseInt(item?.value || item, 10),
      message: item?.message || undefined
    });
  });
};

export const toAdjPayload = (forecast: Record<string, number> | { [date: string]: { value: string, message: string } }) => {
  if (!forecast) return [];

  switch (Storage.getGranularity()) {
    case "d":
      return Object.entries(forecast).map(([key, item]) => {
        return ({
          date: formatDate(key),
          value: Number.parseInt(item?.value || item, 10),
          message: item?.message || undefined
        });
      });
    case "w":
    case "m":
      return Object.entries(forecast).map(([key, item]) => {
        return ({
          date: key,
          // @ts-ignore
          value: Number.parseInt(item?.value || item, 10),
          // @ts-ignore
          message: item?.message || undefined
        });
      }).map((payload) => generateDateValueMessageMap(payload))
        .flat();
    default:
      return Object.entries(forecast).map(([key, item]) => {
        return ({
          date: formatDate(key),
          value: Number.parseInt(item?.value || item, 10),
          message: item?.message || undefined
        });
      });
  }
};

export const getTemplateByGranularity = (): ITemplateGranularity => {
  const prefix = '/templates';
  switch (Storage.getGranularity()) {
    case 'd': return {
      actual: { path: `${prefix}/daily/actual-daily.xlsx`, name: 'actual-daily.xlsx' },
      forecast: { path: `${prefix}/daily/forecast-daily.xlsx`, name: 'forecast-daily.xlsx' },
      budget: { path: `${prefix}/daily/budget-daily.xlsx`, name: 'budget-daily.xlsx' }
    }
    case 'w': return {
      actual: { path: `${prefix}/weekly/actual-weekly.xlsx`, name: 'actual-weekly.xlsx' },
      forecast: { path: `${prefix}/weekly/forecast-weekly.xlsx`, name: 'forecast-weekly.xlsx' },
      budget: { path: `${prefix}/weekly/budget-weekly.xlsx`, name: 'budget-weekly.xlsx' }
    }
    case 'm': return {
      actual: { path: `${prefix}/monthly/actual-monthly.xlsx`, name: 'actual-monthly.xlsx' },
      forecast: { path: `${prefix}/monthly/forecast-monthly.xlsx`, name: 'forecast-monthly.xlsx' },
      budget: { path: `${prefix}/monthly/budget-monthly.xlsx`, name: 'budget-monthly.xlsx' }
    }
    default: return {
      actual: { path: `${prefix}/daily/actual-daily.xlsx`, name: 'actual-daily.xlsx' },
      forecast: { path: `${prefix}/daily/forecast-daily.xlsx`, name: 'forecast-daily.xlsx' },
      budget: { path: `${prefix}/daily/budget-daily.xlsx`, name: 'budget-daily.xlsx' }
    }
  }
}

const dailyDates = [
  { '2025-01-01': 40 },
  { '2025-01-02': 60 },
  { '2025-01-03': 120 },
  { '2025-01-04': 40 },
  { '2025-01-05': 20 },
  { '2025-01-06': 100 },
  { '2025-01-07': 110 },
  { '2025-01-08': 150 },
  { '2025-01-09': 130 },
  { '2025-01-10': 320 },
  { '2025-01-11': 120 },
  { '2025-01-12': 220 },
  { '2025-01-13': 300 },
  { '2025-01-14': 400 },
  { '2025-01-15': 510 },
  { '2025-01-16': 210 },
  { '2025-01-17': 170 },
  { '2025-01-18': 123 },
  { '2025-01-19': 143 },
  { '2025-01-20': 123 },
  { '2025-01-21': 333 },
  { '2025-01-22': 230 },
  { '2025-01-23': 123 },
  { '2025-01-24': 123 },
  { '2025-01-25': 123 },
  { '2025-01-26': 123 },
  { '2025-01-27': 123 },
  { '2025-01-28': 123 },
  { '2025-01-29': 123 },
  { '2025-01-30': 123 },
  { '2025-01-31': 123 },
]

const weeklyDates = [
  { '2025-01-01->2025-01-07': 400 },
  { '2025-01-08->2025-01-14': 600 },
  { '2025-01-15->2025-01-21': 1200 },
  { '2025-01-22->2025-01-28': 400 },
  { '2025-01-29->2025-02-04': 210 },
]

const monthlyDates = [
  { '2025-01-01': 4000 },
  { '2025-02-01': 6000 },
  { '2025-03-01': 12000 },
]

const reduceDates = (dates: TAny[]) =>
  dates.reduce((acc: TAny, item: TAny) => {
    const key = Object.keys(item)[0];
    acc[key] = item[key];
    return acc;
  }, {});

const getDates = () => {
  const granularityMap: Record<string, TAny[]> = {
    d: dailyDates,
    w: weeklyDates,
    m: monthlyDates,
  };

  return reduceDates(granularityMap[Storage.getGranularity()] || dailyDates);
};

const branchData = (keys: string[]) => keys.reduce((acc, key) => {
  acc[key] = `${key}-name`;
  return acc;
}, {});

export const downloadActualTemplate = () => {
  try {
    const branches = Storage.getSelectedTreeItemBranches()
    const keys: string[] = Array.from(branches)

    const wsData = [{
      ...branchData(keys),
      ...getDates()
    }];

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, ws, 'Daily');

    const payload = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([payload], { type: "application/octet-stream" }), `ActualTemplate.xlsx`);
  } catch (e) {
    console.error(e)
  }
};

export const downloadForecastTemplate = () => {
  try {
    const branches = Storage.getSelectedTreeItemBranches()
    const keys: string[] = Array.from(branches)

    const wsData = [{
      made_on: moment().format(DAILY_DATE_FORMAT),
      ...branchData(keys),
      ...getDates()
    }];

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, ws, 'Daily');

    const payload = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([payload], { type: "application/octet-stream" }), `ForecastTemplate.xlsx`);
  } catch (e) {
    console.error(e)
  }
};

export const downloadBudgetTemplate = () => {
  try {
    const branches = Storage.getSelectedTreeItemBranches()
    const keys: string[] = Array.from(branches)

    const wsData = [{
      ...branchData(keys),
      ...getDates()
    }];

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, ws, 'Daily');

    const payload = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([payload], { type: "application/octet-stream" }), `BudgetTemplate.xlsx`);
  } catch (e) {
    console.error(e)
  }
};

export const getGranularityData = [
  {
    icon: BsCalendar,
    title: 'Daily',
    format: 'yyyy-mm-dd',
    index: 'd',
  },
  {
    icon: BsCalendarWeek,
    title: 'Weekly',
    format: 'yyyy-ww',
    index: 'w',
  },
  {
    icon: BsCalendarMonth,
    title: 'Monthly',
    format: 'yyyy-mm',
    index: 'm',
  }
]

export const truncate = (num: number) => Math.trunc(num * 1000) / 1000;

export function reload() {
  setTimeout(() => {
    window.location.reload();
  }, 10);
};

export const formatDateByGranularity = (dateString: string, granularity?: string): string => {
  if (!dateString) {
    return dateString;
  }

  const currentGranularity = granularity || Storage.getGranularity();

  switch (currentGranularity) {
    case 'd': {
      const dateMoment = moment(dateString, [
        'YYYY-MM-DD',
        'YYYY-MMM-DD',
        'YYYY MMM DD',
        'MMM-DD-YYYY',
        'MMM DD, YYYY',
        'DD-MMM-YYYY',
      ], true);

      if (dateMoment.isValid()) {
        return dateMoment.format('YY.MM.DD');
      }

      const fallback = moment(dateString);
      return fallback.isValid() ? fallback.format('YY.MM.DD') : dateString;
    }
    case 'w': {
      const isoWeekMatch = dateString.match(/^(\d{4})-W(\d{1,2})$/);
      if (isoWeekMatch) {
        const [, fullYear, weekNumber] = isoWeekMatch;
        return `${fullYear.slice(-2)}-W${weekNumber.padStart(2, '0')}`;
      }

      if (dateString.includes('->')) {
        const [start] = dateString.split('->').map((part) => part.trim());
        const startMoment = moment(start, [
          'YYYY-MM-DD',
          'YYYY-MMM-DD',
          'MMM-DD-YYYY',
          'MMM DD, YYYY',
          'DD-MMM-YYYY',
        ], true);

        if (startMoment.isValid()) {
          return `${startMoment.format('YY')}-W${startMoment.isoWeek().toString().padStart(2, '0')}`;
        }
      }

      const weekMoment = moment(dateString, [
        'YYYY-MM-DD',
        'YYYY-MMM-DD',
        'MMM-DD-YYYY',
        'MMM DD, YYYY',
        'DD-MMM-YYYY',
      ], true);

      if (weekMoment.isValid()) {
        return `${weekMoment.format('YY')}-W${weekMoment.isoWeek().toString().padStart(2, '0')}`;
      }

      return dateString;
    }
    case 'm': {
      const monthMoment = moment(dateString, [
        'YYYY-MM',
        'YYYY-MMM',
        'MMM-YYYY',
        'YYYY MMM',
        'MMM YYYY',
      ], true);

      if (monthMoment.isValid()) {
        return monthMoment.format('YY.MMM').toUpperCase();
      }

      const parts = dateString.split('-');
      if (parts.length >= 2) {
        const yearPart = parts[0];
        const monthPart = parts[1];
        const parsedMonth = moment(monthPart, ['MM', 'MMM'], true);
        const monthLabel = parsedMonth.isValid()
          ? parsedMonth.format('MMM').toUpperCase()
          : monthPart.toUpperCase();

        return `${yearPart.slice(-2)}.${monthLabel}`;
      }

      return dateString;
    }
    default:
      return dateString;
  }
};