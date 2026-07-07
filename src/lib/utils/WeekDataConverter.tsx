import moment from "moment";
import {
  DAILY_DISPLAY_FORMAT,
  MONTHLY_DISPLAY_FORMAT,
  WEEKLY_DISPLAY_FORMAT
} from "./helpers/constants";

/**
 return [
   { "date": "Apr-16->Apr-22", "value": 38 },
   { "date": "Apr-23->Apr-29", "value": 34 },
   { "date": "Apr-30->May-06", "value": 33 },
   { "date": "May-07->May-13", "value": 36 },
   { "date": "May-14->May-16", "value": 15 }
 ]
 * granularity: Weekly
 * @param data
 */
interface DailyData { [key: string]: number | string }

export const groupByWeek = (data: object) => {
  if (!data || Object.keys(data).length === 0) return [];

  try {
    const dailyArray = Object.entries(data).map(([date, value]) => ({
      date: moment(date, DAILY_DISPLAY_FORMAT),
      value
    }));

    const groupedWeeklyData: DailyData[] = [];
    let currentWeekStart: moment.Moment | null = null;
    let currentWeekEnd: moment.Moment | null = null;
    let currentWeekValue = 0;

    dailyArray
      .sort((a, b) => a.date.valueOf() - b.date.valueOf())
      .forEach((daily) => {
        const startOfWeek = daily.date.clone().startOf('isoWeek');
        const endOfWeek = daily.date.clone().endOf('isoWeek');

        if (!currentWeekStart || currentWeekStart.isBefore(startOfWeek)) {
          if (currentWeekStart) {
            groupedWeeklyData.push({ [`${currentWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${currentWeekEnd!.format(WEEKLY_DISPLAY_FORMAT)}`]: Number(currentWeekValue ?? 0) });
          }
          currentWeekStart = startOfWeek;
          currentWeekEnd = endOfWeek;
          currentWeekValue = daily.value;
        } else {
          currentWeekValue += daily.value;
        }
      });

    if (currentWeekStart) {
      // @ts-ignore
      groupedWeeklyData.push({ [`${currentWeekStart.format(WEEKLY_DISPLAY_FORMAT)}->${currentWeekEnd!.format(WEEKLY_DISPLAY_FORMAT)}`]: Number(currentWeekValue ?? 0) });
    }

    return groupedWeeklyData;
  } catch (error) {
    console.info(error)
    return []
  }
};

interface MonthProps {
  data: object;
  isNumber?: boolean;
}

/**
 * return [
 *     { "date": "04-01", "value": 100 },
 *     { "date": "05-01", "value": 64 }
 *   ]
 * granularity: Monthly
 * @param props
 */

export function groupByMonth(props: MonthProps) {
  const { data, isNumber = true } = props;

  if (!data || Object.keys(data).length === 0) return [];

  try {
    const monthlyData: Record<string, number> | Record<string, string> = {};

    for (const [date, value] of Object.entries(data)) {
      const month = moment(date, MONTHLY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);

      if (!monthlyData[month]) {
        monthlyData[month] = isNumber ? 0 : '';
      }

      // Convert value correctly based on isNumber flag
      if (isNumber) {
        monthlyData[month] = (monthlyData[month] as number) + Number(value);
      } else {
        const prev = parseFloat(monthlyData[month] as string) || 0;
        monthlyData[month] = (prev + parseFloat(String(value).replace('%', ''))).toString();
      }
    }

    return Object.entries(monthlyData).map(([date, value]) => {
      const numericValue = Number(value);

      if (Number.isNaN(numericValue)) {
        return { [date]: "-" }; // Fallback for invalid numbers
      }

      return { [date]: isNumber ? numericValue : `${numericValue}%` };
    });

  } catch (error) {
    console.info(error)
    return [];
  }
}

export const groupByWeekMetrics = (data: Record<string, string>) => {
  if (!data) return [];

  try {
    const dailyArray = Object.entries(data).map(([date, value]) => ({
      date: moment(date, DAILY_DISPLAY_FORMAT),
      value: parseFloat(value.replace('%', '')) // Convert to number
    }));

    const groupedWeeklyData: Record<string, number> = {};

    dailyArray
      .sort((a, b) => a.date.valueOf() - b.date.valueOf())
      .forEach((daily) => {
        const startOfWeek = daily.date.clone().startOf('isoWeek').format(WEEKLY_DISPLAY_FORMAT);
        const endOfWeek = daily.date.clone().endOf('isoWeek').format(WEEKLY_DISPLAY_FORMAT);
        const weekKey = `${startOfWeek}->${endOfWeek}`;

        if (!groupedWeeklyData[weekKey]) {
          groupedWeeklyData[weekKey] = 0;
        }

        groupedWeeklyData[weekKey] += daily.value;
      });

    const isPercentage = Object.values(data).some(val => val.includes('%'));

    return Object.entries(groupedWeeklyData).map(([weekRange, value]) => ({
      [weekRange]: isPercentage ? `${value}%` : value
    }));
  } catch (error) {
    console.info(error)
    return [];
  }
};

export function groupByMonthMetrics(props: MonthProps) {
  const { data } = props;
  const monthlyData: Record<string, number> = {};

  try {
    for (const [date, value] of Object.entries(data)) {
      const month = moment(date, MONTHLY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
      const numericValue = parseFloat(value.replace('%', ''));

      if (!monthlyData[month]) {
        monthlyData[month] = 0;
      }

      monthlyData[month] += numericValue;
    }

    const isPercentage = Object.values(data).some(val => val.includes('%'));

    return Object.entries(monthlyData).map(([date, value]) => ({
      [date]: isPercentage ? `${value}%` : value,
    }));
  } catch (error) {
    console.info(error)
    return [];
  }
}

export const groupByWeekMetricsOverHistory = (data: Record<string, string>) => {
  if (!data || Object.keys(data).length === 0) return [];

  try {
    const dailyArray = Object.entries(data).map(([date, value]) => ({
      date: moment(date, DAILY_DISPLAY_FORMAT), // Parse date correctly
      value: parseFloat(value.replace('%', '')) // Convert percentage string to number
    }));

    const groupedWeeklyData: Record<string, number> = {};

    dailyArray
      .sort((a, b) => a.date.valueOf() - b.date.valueOf())
      .forEach((daily) => {
        const startOfWeek = daily.date.clone().startOf('isoWeek').format(WEEKLY_DISPLAY_FORMAT);
        const endOfWeek = daily.date.clone().endOf('isoWeek').format(WEEKLY_DISPLAY_FORMAT);
        const weekKey = `${startOfWeek}->${endOfWeek}`;

        if (!groupedWeeklyData[weekKey]) {
          groupedWeeklyData[weekKey] = 0;
        }

        groupedWeeklyData[weekKey] += daily.value;
      });

    // Check if values were originally percentages
    const isPercentage = Object.values(data).some(val => val.includes('%'));

    return Object.entries(groupedWeeklyData).map(([weekRange, value]) => ({
      [weekRange]: isPercentage ? `${value}%` : value,
    }));
  } catch (error) {
    console.info(error)
    return [];
  }
};

export function groupByMonthMetricsOverHistory(data: Record<string, string>) {
  if (!data || Object.keys(data).length === 0) return [];

  try {
    const monthlyData: Record<string, number> = {};

    for (const [date, value] of Object.entries(data)) {
      const month = moment(date, MONTHLY_DISPLAY_FORMAT).format(MONTHLY_DISPLAY_FORMAT);
      const numericValue = parseFloat(value.replace('%', ''));

      if (!monthlyData[month]) {
        monthlyData[month] = 0;
      }

      monthlyData[month] += numericValue;
    }

    const isPercentage = Object.values(data).some(val => val.includes('%'));

    return Object.entries(monthlyData).map(([month, value]) => ({
      [month]: isPercentage ? `${value}%` : value,
    }));
  } catch (error) {
    console.info(error)
    return [];
  }
}
