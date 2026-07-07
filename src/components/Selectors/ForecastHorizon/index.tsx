import React, { useRef, useMemo } from 'react';
import { DatePicker, message } from 'antd';
import dayjs from 'dayjs';
import 'dayjs/locale/en-gb';
import { useRecoilState, useRecoilValue } from "recoil";
import isoWeek from 'dayjs/plugin/isoWeek';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import weekday from 'dayjs/plugin/weekday';
import localeData from 'dayjs/plugin/localeData';
import enGB from 'antd/es/date-picker/locale/en_GB';
import { HiChevronDoubleLeft, HiChevronDoubleRight, HiChevronLeft, HiChevronRight } from 'react-icons/hi';
import { DAILY_DATE_FORMAT, MONTHLY_DATE_FORMAT } from 'lib/utils/helpers/constants';
import { HorizonRangeDataState, GranularitySelectionType } from "lib/bloc/atoms";

dayjs.extend(isoWeek);
dayjs.extend(weekOfYear);
dayjs.extend(weekday);
dayjs.extend(localeData);
dayjs.locale('en-gb');

const { RangePicker } = DatePicker;

type RangeValue<T> = [T | null, T | null] | null;

type RangePickerFormat = React.ComponentProps<typeof RangePicker>['format'];

type PickerDayjs = dayjs.Dayjs & {
  isoWeek?: () => number;
  week?: () => number;
  isoWeekYear?: () => number;
  weekday?: () => number;
};

interface Props {
  title?: string;
  value?: RangeValue<dayjs.Dayjs>;
  onChange?: (horizon: string[]) => void;
  onOpenChange?: (open: boolean) => void;
}

const ForecastHorizon = ({
  title,
  value = undefined,
  onOpenChange = undefined,
  onChange = undefined
}: Props) => {
  const [, setHorizonRange] = useRecoilState(HorizonRangeDataState);
  const granularity = useRecoilValue(GranularitySelectionType);
  const lastValidationRef = useRef<string>('');

  const dayjsValue: RangeValue<dayjs.Dayjs> = value
    ? [value[0] ? dayjs(value[0].toDate()) : null, value[1] ? dayjs(value[1].toDate()) : null]
    : null;

  const validateDateRange = (_values: RangeValue<dayjs.Dayjs>): boolean => {
    if (!_values || !_values[0] || !_values[1]) {
      return true; // Allow empty values
    }
    
    // Create a unique key for this validation to prevent duplicate messages
    const validationKey = `${_values[0].format('YYYY-MM-DD')}-${_values[1].format('YYYY-MM-DD')}`;
    
    // Check if start and end dates are the same
    if (_values[0].isSame(_values[1], 'day')) {
      if (lastValidationRef.current !== validationKey) {
        message.warning('Start and end dates cannot be the same.');
        lastValidationRef.current = validationKey;
      }
      return false;
    }
    
    // Check if start date is after end date
    if (_values[0].isAfter(_values[1])) {
      if (lastValidationRef.current !== validationKey) {
        message.error('Start date must come before end date.');
        lastValidationRef.current = validationKey;
      }
      return false;
    }
    
    // Reset validation ref when validation passes
    lastValidationRef.current = '';
    return true;
  };

  const onDayChange: React.ComponentProps<typeof RangePicker>['onChange'] = (_values, formatString) => {
    // Convert to our dayjs type and validate
    const convertedValues: RangeValue<dayjs.Dayjs> = _values
      ? [_values[0] ? dayjs(_values[0].toDate()) : null, _values[1] ? dayjs(_values[1].toDate()) : null]
      : null;
    
    // Validate date range
    if (!validateDateRange(convertedValues)) {
      return;
    }

    if (!formatString || !convertedValues || !convertedValues[0] || !convertedValues[1]) {
      return;
    }

    let adjustedFormatString = formatString;

    if (granularity === "m") {
      const start = convertedValues[0].startOf('month').format(DAILY_DATE_FORMAT);
      const end = convertedValues[1].endOf('month').format(DAILY_DATE_FORMAT);
      adjustedFormatString = [start, end];
    } else if (granularity === "w") {
      const start = convertedValues[0].startOf('isoWeek').format(DAILY_DATE_FORMAT);
      const end = convertedValues[1].endOf('isoWeek').format(DAILY_DATE_FORMAT);
      adjustedFormatString = [start, end];
    }

    if (onChange) {
      onChange(adjustedFormatString);
    }
    setHorizonRange(adjustedFormatString);
  };


  const handleOpenChange = (open: boolean) => {
    onOpenChange?.(open);
  };

  // Memoize format function to prevent hydration mismatches
  const { pickerType, displayFormat } = useMemo<{
    pickerType: React.ComponentProps<typeof RangePicker>['picker'];
    displayFormat: RangePickerFormat;
  }>(() => {
    if (granularity === "w") {
      // Use custom format function to avoid locale().week() error
      const formatFn = (value: PickerDayjs) => {
        if (!value || !value.isValid()) {
          return '';
        }
        // Compute manually to avoid format tokens that call isoWeek internally
        const year = value.year().toString().slice(-2);

        let weekNumber: number | null = null;
        if (typeof value.isoWeek === 'function') {
          weekNumber = value.isoWeek();
        } else if (typeof value.week === 'function') {
          weekNumber = value.week();
        } else {
          const startOfYear = value.startOf('year');
          const daysDiff = value.diff(startOfYear, 'day');
          weekNumber = Math.floor(daysDiff / 7) + 1;
        }

        if (!weekNumber || Number.isNaN(weekNumber) || weekNumber <= 0) {
          weekNumber = 1;
        }

        const week = weekNumber.toString().padStart(2, '0');
        return `${year}-W${week}`;
      };
      return { pickerType: "week" as const, displayFormat: formatFn as RangePickerFormat };
    } else if (granularity === "m") {
      return { pickerType: "month" as const, displayFormat: MONTHLY_DATE_FORMAT };
    }
    return { pickerType: "date" as const, displayFormat: DAILY_DATE_FORMAT };
  }, [granularity]);

  return (
    <div className="flex flex-col items-start">
      <span className="text-xs" style={{ marginBottom: 4 }}>{title}</span>
      <RangePicker
        value={dayjsValue}
        onChange={onDayChange}
        onOpenChange={handleOpenChange}
        allowClear={false}
        picker={pickerType}
        format={displayFormat}
        locale={enGB}
        size="small"
        superNextIcon={<HiChevronDoubleRight color="gray" size={16} className='cursor-pointer' />}
        superPrevIcon={<HiChevronDoubleLeft color="gray" size={16} className='cursor-pointer' />}
        nextIcon={<HiChevronRight color="gray" size={16} className='cursor-pointer' />}
        prevIcon={<HiChevronLeft color="gray" size={16} className='cursor-pointer' />}
      />
    </div>
  );

};

export default ForecastHorizon;
