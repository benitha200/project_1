import React, { useRef, useState, useEffect } from 'react';
import { Button, Col, Drawer, Form, Row, Select, Space, InputNumber, Radio, Tabs, message } from 'antd';
import { SettingOutlined } from '@ant-design/icons';

const { Option } = Select;

type UnitOption = 'd' | 'w' | 'm';
type DirectionOption = 'forward' | 'backward' | 'both';
type PlanningStrategy = 'Make to stock' | 'Make to order' | 'Engineer to order';
type PlanningTabKey = 'demand' | 'supply' | 'inventory' | 'alerts';

const UNIT_OPTIONS: Array<{ label: string; value: UnitOption }> = [
  { label: 'Days', value: 'd' },
  { label: 'Weeks', value: 'w' },
  { label: 'Months', value: 'm' },
];

const DIRECTION_OPTIONS: Array<{ label: string; value: DirectionOption }> = [
  { label: 'Forward' , value: 'forward' },
  { label: 'Backward', value: 'backward' },
  { label: 'Both'    , value: 'both' },  // Default
];

const DEFAULT_PLANNING_STRATEGY: PlanningStrategy = 'Make to stock';

// Helper function to convert old abbreviations to full names (for backward compatibility)
const normalizePlanningStrategy = (strategy: string | undefined): PlanningStrategy => {
  if (!strategy) return DEFAULT_PLANNING_STRATEGY;
  const normalized = strategy.trim();
  if (normalized === 'MTS') return 'Make to stock';
  if (normalized === 'MTO') return 'Make to order';
  if (normalized === 'ETO') return 'Engineer to order';
  // If already full name, return as is (assuming it's valid)
  if (normalized === 'Make to stock' || normalized === 'Make to order' || normalized === 'Engineer to order') {
    return normalized as PlanningStrategy;
  }
  return DEFAULT_PLANNING_STRATEGY;
};
const DEFAULT_FORECAST_UNIT: UnitOption = 'w';

interface PlanningParameters {
  moq: number;
  rounding: number;
  fixed_lot_size?: number | null;
  planning_strategy?: PlanningStrategy;
  lot_size_procedure?: string;
  lot_size_period?: { d?: number; w?: number; m?: number };
  forecast_consumption_direction?: DirectionOption;
  forecast_consumption_logic?: { d?: number; w?: number; m?: number };
  fixed_safety_stock: number | null;
  safety_stock_coverage?: { d?: number; w?: number; m?: number };
  safety_time?: { d?: number; w?: number; m?: number };
  lead_time?: { d?: number; w?: number; m?: number };
  inventory_coverage_traffic_lights?: {
    critical?: number | null;
    low?: number | null;
    good?: number | null;
  };
  min_stock?: number | null;
  max_stock?: number | null;
  // Legacy fields for backward compatibility
  lotsize?: string;
  planningTimeFence?: number;
  safety_stock?: number | null; // Legacy field for backward compatibility
}

interface PlanningParametersDrawerProps {
  parameters: PlanningParameters;
  onSave: (parameters: Partial<PlanningParameters>) => Promise<boolean | void>;
  loading?: boolean;
  granularity?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpen?: () => void;
}

const PlanningParametersDrawer = ({
  parameters,
  onSave,
  loading = false,
  granularity = 'd',
  open: externalOpen,
  onOpenChange,
  onOpen
}: PlanningParametersDrawerProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState<PlanningTabKey>('supply');
  const initialFormValuesRef = useRef<Record<string, any> | null>(null);
  const lotSizeProcedure = Form.useWatch('lot_size_procedure', form);

  // Use external open state if provided, otherwise use internal state
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (externalOpen !== undefined) {
      onOpenChange?.(value);
    } else {
      setInternalOpen(value);
    }
  };

  useEffect(() => {
    if (open) {
      setActiveTab('supply');
    }
  }, [open]);

  useEffect(() => {
    if (open && parameters) {
      // Convert parameters to form values
      const formValues: any = {
        moq: typeof parameters.moq === 'number' && parameters.moq >= 1 ? parameters.moq : 1,
        rounding: parameters.rounding,
        fixed_safety_stock: parameters.fixed_safety_stock ?? parameters.safety_stock ?? null,
        fixed_lot_size: (parameters as any).fixed_lot_size ?? null,
        // Prefer lot_size_procedure but accept legacy lot_size_policy/lot_size_key
        lot_size_procedure:
          parameters.lot_size_procedure ??
          (parameters as any).lot_size_policy ??
          (parameters as any).lot_size_key ??
          'Lot-for-lot',
        planning_strategy: normalizePlanningStrategy(parameters.planning_strategy),
      };

      // Extract lot_size_period value - detect which unit exists (accept legacy lot_coverage)
      const lotSizePeriod = parameters.lot_size_period ?? (parameters as any).lot_coverage;
      if (lotSizePeriod && typeof lotSizePeriod === 'object') {
        const hasValue = lotSizePeriod.d !== undefined || lotSizePeriod.w !== undefined || lotSizePeriod.m !== undefined;
        if (hasValue) {
          if (lotSizePeriod.d !== undefined && lotSizePeriod.d !== null) {
            formValues.lot_size_period = Number(lotSizePeriod.d);
            formValues.lot_size_period_unit = 'd';
          } else if (lotSizePeriod.w !== undefined && lotSizePeriod.w !== null) {
            formValues.lot_size_period = Number(lotSizePeriod.w);
            formValues.lot_size_period_unit = 'w';
          } else if (lotSizePeriod.m !== undefined && lotSizePeriod.m !== null) {
            formValues.lot_size_period = Number(lotSizePeriod.m);
            formValues.lot_size_period_unit = 'm';
          } else {
            formValues.lot_size_period = undefined;
            formValues.lot_size_period_unit = granularity;
          }
        } else {
          formValues.lot_size_period = undefined;
          formValues.lot_size_period_unit = granularity;
        }
      } else {
        formValues.lot_size_period = undefined;
        formValues.lot_size_period_unit = granularity; // Default to current granularity
      }

      formValues.forecast_consumption_direction =
        parameters.forecast_consumption_direction ?? 'both';

      // Extract forecast consumption logic value - detect unit
      if (parameters.forecast_consumption_logic && typeof parameters.forecast_consumption_logic === 'object') {
        const hasValue =
          parameters.forecast_consumption_logic.d !== undefined ||
          parameters.forecast_consumption_logic.w !== undefined ||
          parameters.forecast_consumption_logic.m !== undefined;

        if (hasValue) {
          if (parameters.forecast_consumption_logic.d !== undefined && parameters.forecast_consumption_logic.d !== null) {
            formValues.forecast_consumption_logic = Number(parameters.forecast_consumption_logic.d);
            formValues.forecast_consumption_logic_unit = 'd';
          } else if (parameters.forecast_consumption_logic.w !== undefined && parameters.forecast_consumption_logic.w !== null) {
            formValues.forecast_consumption_logic = Number(parameters.forecast_consumption_logic.w);
            formValues.forecast_consumption_logic_unit = 'w';
          } else if (parameters.forecast_consumption_logic.m !== undefined && parameters.forecast_consumption_logic.m !== null) {
            formValues.forecast_consumption_logic = Number(parameters.forecast_consumption_logic.m);
            formValues.forecast_consumption_logic_unit = 'm';
          }
        } else {
          formValues.forecast_consumption_logic = undefined;
          formValues.forecast_consumption_logic_unit = DEFAULT_FORECAST_UNIT;
        }
      } else {
        formValues.forecast_consumption_logic = undefined;
        formValues.forecast_consumption_logic_unit = DEFAULT_FORECAST_UNIT;
      }

      // Extract safety_time value - detect which unit exists
      if (parameters.safety_time && typeof parameters.safety_time === 'object') {
        const hasValue = parameters.safety_time.d !== undefined || parameters.safety_time.w !== undefined || parameters.safety_time.m !== undefined;
        if (hasValue) {
          if (parameters.safety_time.d !== undefined && parameters.safety_time.d !== null) {
            formValues.safety_time = Number(parameters.safety_time.d);
            formValues.safety_time_unit = 'd';
          } else if (parameters.safety_time.w !== undefined && parameters.safety_time.w !== null) {
            formValues.safety_time = Number(parameters.safety_time.w);
            formValues.safety_time_unit = 'w';
          } else if (parameters.safety_time.m !== undefined && parameters.safety_time.m !== null) {
            formValues.safety_time = Number(parameters.safety_time.m);
            formValues.safety_time_unit = 'm';
          } else {
            formValues.safety_time = undefined;
            formValues.safety_time_unit = granularity;
          }
        } else {
          formValues.safety_time = undefined;
          formValues.safety_time_unit = granularity;
        }
      } else {
        formValues.safety_time = undefined;
        formValues.safety_time_unit = granularity; // Default to current granularity
      }

      // Extract lead_time value - detect which unit exists
      if (parameters.lead_time && typeof parameters.lead_time === 'object') {
        const hasValue = parameters.lead_time.d !== undefined || parameters.lead_time.w !== undefined || parameters.lead_time.m !== undefined;
        if (hasValue) {
          if (parameters.lead_time.d !== undefined && parameters.lead_time.d !== null) {
            formValues.lead_time = Number(parameters.lead_time.d);
            formValues.lead_time_unit = 'd';
          } else if (parameters.lead_time.w !== undefined && parameters.lead_time.w !== null) {
            formValues.lead_time = Number(parameters.lead_time.w);
            formValues.lead_time_unit = 'w';
          } else if (parameters.lead_time.m !== undefined && parameters.lead_time.m !== null) {
            formValues.lead_time = Number(parameters.lead_time.m);
            formValues.lead_time_unit = 'm';
          } else {
            formValues.lead_time = undefined;
            formValues.lead_time_unit = granularity;
          }
        } else {
          formValues.lead_time = undefined;
          formValues.lead_time_unit = granularity;
        }
      } else {
        formValues.lead_time = undefined;
        formValues.lead_time_unit = granularity; // Default to current granularity
      }

      // Extract safety_stock_coverage value - detect which unit exists (accept legacy dynamic_safety_stock, safety_stock_period)
      const safetyStockCoverage = parameters.safety_stock_coverage ?? (parameters as any).safety_stock_period ?? (parameters as any).dynamic_safety_stock;
      if (safetyStockCoverage && typeof safetyStockCoverage === 'object') {
        const hasValue = safetyStockCoverage.d !== undefined || safetyStockCoverage.w !== undefined || safetyStockCoverage.m !== undefined;
        if (hasValue) {
          if (safetyStockCoverage.d !== undefined && safetyStockCoverage.d !== null) {
            formValues.safety_stock_coverage = Number(safetyStockCoverage.d);
            formValues.safety_stock_coverage_unit = 'd';
          } else if (safetyStockCoverage.w !== undefined && safetyStockCoverage.w !== null) {
            formValues.safety_stock_coverage = Number(safetyStockCoverage.w);
            formValues.safety_stock_coverage_unit = 'w';
          } else if (safetyStockCoverage.m !== undefined && safetyStockCoverage.m !== null) {
            formValues.safety_stock_coverage = Number(safetyStockCoverage.m);
            formValues.safety_stock_coverage_unit = 'm';
          } else {
            formValues.safety_stock_coverage = undefined;
            formValues.safety_stock_coverage_unit = granularity;
          }
        } else {
          formValues.safety_stock_coverage = undefined;
          formValues.safety_stock_coverage_unit = granularity;
        }
      } else {
        formValues.safety_stock_coverage = undefined;
        formValues.safety_stock_coverage_unit = granularity; // Default to current granularity
      }

      // Inventory coverage traffic lights
      formValues.alerts_critical =
        parameters.inventory_coverage_traffic_lights && parameters.inventory_coverage_traffic_lights.critical !== undefined && parameters.inventory_coverage_traffic_lights.critical !== null
          ? Number(parameters.inventory_coverage_traffic_lights.critical)
          : undefined;
      formValues.alerts_low =
        parameters.inventory_coverage_traffic_lights && parameters.inventory_coverage_traffic_lights.low !== undefined && parameters.inventory_coverage_traffic_lights.low !== null
          ? Number(parameters.inventory_coverage_traffic_lights.low)
          : undefined;
      formValues.alerts_good =
        parameters.inventory_coverage_traffic_lights && parameters.inventory_coverage_traffic_lights.good !== undefined && parameters.inventory_coverage_traffic_lights.good !== null
          ? Number(parameters.inventory_coverage_traffic_lights.good)
          : undefined;

      // min_stock, max_stock
      formValues.min_stock = parameters.min_stock ?? (parameters as any).min_stock ?? null;
      formValues.max_stock = parameters.max_stock ?? (parameters as any).max_stock ?? null;

      // Normalize "Period lot" -> "Periodic" for display
      if (formValues.lot_size_procedure === 'Period lot') {
        formValues.lot_size_procedure = 'Periodic';
      }

      // Legacy fields for backward compatibility
      if (parameters.lotsize) {
        formValues.lotsize = parameters.lotsize;
      }
      if (parameters.planningTimeFence) {
        formValues.planningTimeFence = parameters.planningTimeFence;
      }

      form.setFieldsValue(formValues);
      initialFormValuesRef.current = form.getFieldsValue(true);
    }
  }, [open, parameters, granularity, form]);

  const showDrawer = () => {
    if (onOpen) {
      onOpen();
    }
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
    form.resetFields();
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      const initialValues = initialFormValuesRef.current ?? {};
      const same = (a: any, b: any) => a === b || (Number.isNaN(a) && Number.isNaN(b));
      const hasChanged = (names: string[]) => names.some((name) => !same(values?.[name], initialValues?.[name]));

      const hasAnyChange = hasChanged([
        'moq',
        'rounding',
        'fixed_safety_stock',
        'lot_size_procedure',
        'fixed_lot_size',
        'planning_strategy',
        'forecast_consumption_direction',
        'forecast_consumption_logic',
        'forecast_consumption_logic_unit',
        'lot_size_period',
        'lot_size_period_unit',
        'safety_time',
        'safety_time_unit',
        'lead_time',
        'lead_time_unit',
        'safety_stock_coverage',
        'safety_stock_coverage_unit',
        'alerts_critical',
        'alerts_low',
        'alerts_good',
        'min_stock',
        'max_stock',
      ]);

      if (!hasAnyChange) {
        message.info('No changes to save');
        setOpen(false);
        return;
      }

      // Convert only touched form values to API format
      const apiValues: any = {};
      if (hasChanged(['moq'])) apiValues.moq = values.moq;
      if (hasChanged(['rounding'])) apiValues.rounding = values.rounding;
      if (hasChanged(['fixed_safety_stock'])) apiValues.fixed_safety_stock = values.fixed_safety_stock ?? null;
      if (hasChanged(['lot_size_procedure'])) apiValues.lot_size_procedure = values.lot_size_procedure || 'Lot-for-lot';
      if (hasChanged(['planning_strategy'])) apiValues.planning_strategy = normalizePlanningStrategy(values.planning_strategy);
      if (hasChanged(['forecast_consumption_direction'])) apiValues.forecast_consumption_direction = values.forecast_consumption_direction ?? 'both';

      // Forecast consumption logic with selected unit - only add if value exists and is not 0
      if (hasChanged(['forecast_consumption_logic', 'forecast_consumption_logic_unit'])) {
        apiValues.forecast_consumption_logic = {};
        const forecastUnit: UnitOption = values.forecast_consumption_logic_unit || DEFAULT_FORECAST_UNIT;
        if (
          values.forecast_consumption_logic !== null &&
          values.forecast_consumption_logic !== undefined &&
          values.forecast_consumption_logic !== 0 &&
          values.forecast_consumption_logic !== ''
        ) {
          apiValues.forecast_consumption_logic[forecastUnit] = values.forecast_consumption_logic;
        }
      }

      // Handle lot_size based on lot_size_procedure (Periodic = former Period lot)
      if (hasChanged(['lot_size_period', 'lot_size_period_unit', 'lot_size_procedure'])) {
        if (values.lot_size_procedure === 'Fixed lot') {
          apiValues.lot_size_period = {};
        } else {
          // Lot-for-lot or Periodic - use lot_size_period with selected unit
          apiValues.lot_size_period = {};
          const lotSizePeriodUnit = values.lot_size_period_unit || granularity;
          // Only add to object if value exists and is not 0
          if (values.lot_size_period !== null && values.lot_size_period !== undefined && values.lot_size_period !== 0 && values.lot_size_period !== '') {
            apiValues.lot_size_period[lotSizePeriodUnit] = values.lot_size_period;
          }
        }
      }

      if (hasChanged(['fixed_lot_size'])) {
        apiValues.fixed_lot_size = values.fixed_lot_size ?? null;
      }

      // Handle safety_time with selected unit - only add if value exists and is not 0
      if (hasChanged(['safety_time', 'safety_time_unit'])) {
        apiValues.safety_time = {};
        const safetyTimeUnit = values.safety_time_unit || granularity;
        if (values.safety_time !== null && values.safety_time !== undefined && values.safety_time !== 0 && values.safety_time !== '') {
          apiValues.safety_time[safetyTimeUnit] = values.safety_time;
        }
      }

      // Handle lead_time with selected unit - only add if value exists and is not 0
      if (hasChanged(['lead_time', 'lead_time_unit'])) {
        apiValues.lead_time = {};
        const leadTimeUnit = values.lead_time_unit || granularity;
        if (values.lead_time !== null && values.lead_time !== undefined && values.lead_time !== 0 && values.lead_time !== '') {
          apiValues.lead_time[leadTimeUnit] = values.lead_time;
        }
      }

      // Handle safety_stock_coverage with selected unit - only add if value exists and is not 0
      if (hasChanged(['safety_stock_coverage', 'safety_stock_coverage_unit'])) {
        apiValues.safety_stock_coverage = {};
        const safetyStockCoverageUnit = values.safety_stock_coverage_unit || granularity;
        if (values.safety_stock_coverage !== null && values.safety_stock_coverage !== undefined && values.safety_stock_coverage !== 0 && values.safety_stock_coverage !== '') {
          apiValues.safety_stock_coverage[safetyStockCoverageUnit] = values.safety_stock_coverage;
        }
      }

      // Inventory coverage traffic lights
      if (hasChanged(['alerts_critical', 'alerts_low', 'alerts_good'])) {
        apiValues.inventory_coverage_traffic_lights = {
          critical: values.alerts_critical ?? null,
          low: values.alerts_low ?? null,
          good: values.alerts_good ?? null,
        };
      }

      // Only include min_stock and max_stock if they have valid numeric values (API doesn't accept null)
      if (hasChanged(['min_stock']) && values.min_stock !== null && values.min_stock !== undefined && values.min_stock !== '') {
        apiValues.min_stock = values.min_stock;
      }
      if (hasChanged(['max_stock']) && values.max_stock !== null && values.max_stock !== undefined && values.max_stock !== '') {
        apiValues.max_stock = values.max_stock;
      }

      const result = await onSave(apiValues);
      // Only close drawer if save was successful (result !== false)
      if (result !== false) {
        setOpen(false);
      }
    } catch (error: any) {
      console.error('Validation or save failed:', error);
      // Show validation errors to the user (useful when errors are on other tabs)
      if (error && error.errorFields && Array.isArray(error.errorFields)) {
        const messages = error.errorFields
          .flatMap((f: any) => (f && Array.isArray(f.errors) ? f.errors : []))
          .filter(Boolean)
          .join(' ; ');
        if (messages) {
          message.error(messages);
        } else {
          message.error('Validation failed. Please check the form fields.');
        }
      } else {
        message.error('Validation or save failed.');
      }
      // Don't close drawer on error
    }
  };


  return (
    <>
      <Button
        type="default"
        size="small"
        onClick={showDrawer}
        icon={<SettingOutlined />}
        loading={loading}
        className="flex items-center"
      />
      <Drawer
        title="Planning Parameters"
        width={400}
        onClose={onClose}
        open={open}
        maskClosable={false}
        styles={{
          body: {
            paddingBottom: 24,
            paddingTop: 4,
          },
        }}
        extra={
          <Space>
            <Button onClick={onClose} type="default" size="small">
              Cancel
            </Button>
            <Button onClick={handleSubmit} type="primary" loading={loading} size='small'>
              Save
            </Button>
          </Space>
        }
      >
        <Form
          layout="vertical"
          hideRequiredMark
          form={form}
          initialValues={parameters}
          className="planning-parameters-form"
        >
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as PlanningTabKey)}
            items={[
              {
                key: 'demand',
                label: 'Demand',
                children: (
                  <div className="planning-parameters-panel">
                    <Form.Item
                      name="planning_strategy"
                      label="Planning Strategy"
                      rules={[{ required: true, message: 'Please select a planning strategy' }]}
                    >
                      <Select placeholder="Select planning strategy" size='small'>
                        <Option value="Make to stock">MTS</Option>
                        <Option value="Make to order">MTO</Option>
                        <Option value="Engineer to order">ETO</Option>
                      </Select>
                    </Form.Item>
                    <div className='border rounded-sm p-2'>
                      <Form.Item
                        label="Forecast Consumption Logic"
                        tooltip="Define how forecast is consumed against orders."
                      >
                        <Row gutter={8} align="stretch">
                          <Col span={8}>
                            <h4>Direction:</h4>
                          </Col>
                          <Col span={16}>
                          <Form.Item
                              label="Direction"
                              tooltip="Consume from or against forecast."
                              name="forecast_consumption_direction"
                              noStyle
                            >
                              <Radio.Group
                                options={DIRECTION_OPTIONS}
                                optionType="button"
                                buttonStyle="outline"
                                size='small'
                                className="rounded-radio-group"
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                          </Col>
                        </Row>
                      </Form.Item>
                      <Form.Item
                        label="Period"
                        tooltip="Period to consume from or against forecast."
                      >
                        <Row gutter={8} align="middle">
                          <Col span={10}>
                            <Form.Item
                              name="forecast_consumption_logic"
                              noStyle
                              rules={[
                                {
                                  type: 'number',
                                  min: 0,
                                  message: 'Value must be zero or greater'
                                },
                              ]}
                            >
                              <InputNumber
                                placeholder="Enter period (optional)"
                                min={0}
                                size='small'
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                          </Col>
                          <Col span={14}>
                            <Form.Item name="forecast_consumption_logic_unit" noStyle>
                              <Radio.Group
                                options={UNIT_OPTIONS}
                                optionType="button"
                                buttonStyle="outline"
                                size='small'
                                className="rounded-radio-group"
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                          </Col>
                        </Row>
                      </Form.Item>
                    </div>
                  </div>
                ),
              },
              {
                key: 'supply',
                label: 'Supply',
                children: (
                  <div className="planning-parameters-panel">
                    <Form.Item
                      label="Lead Time"
                      tooltip="Lead time period. Leave empty for null."
                    >
                      <Row gutter={8} align="middle">
                        <Col span={12}>
                          <Form.Item
                            name="lead_time"
                            noStyle
                            rules={[
                              { type: 'number', min: 1, message: 'Lead time must be at least 1' },
                            ]}
                          >
                            <InputNumber
                              placeholder="Enter lead time"
                              min={1}
                              size='small'
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="lead_time_unit" noStyle>
                            <Radio.Group
                              options={UNIT_OPTIONS}
                              optionType="button"
                              buttonStyle="outline"
                              size='small'
                              className="rounded-radio-group"
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Form.Item>
                    <Form.Item
                      label="Safety Time"
                      tooltip="Safety time period. Leave empty for null."
                    >
                      <Row gutter={8} align="middle">
                        <Col span={12}>
                            <Form.Item
                            name="safety_time"
                            noStyle
                            rules={[
                              { type: 'number', min: 1, message: 'Safety time must be at least 1' },
                            ]}
                          >
                            <InputNumber
                              placeholder="Enter safety time"
                              min={1}
                              size='small'
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="safety_time_unit" noStyle>
                            <Radio.Group
                              options={UNIT_OPTIONS}
                              optionType="button"
                              buttonStyle="outline"
                              size='small'
                              className="rounded-radio-group"
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Form.Item>
                    <Form.Item
                      label="Lot Size Period"
                      tooltip="Lot size period. Required for Periodic, optional otherwise."
                    >
                      <Row gutter={8} align="middle">
                        <Col span={12}>
                          <Form.Item
                            name="lot_size_period"
                            noStyle
                            dependencies={['lot_size_procedure']}
                            rules={[
                              ({ getFieldValue }) => ({
                                validator: (_, value) => {
                                  const lotSizeProcedureValue = getFieldValue('lot_size_procedure');
                                  if (lotSizeProcedureValue === 'Periodic') {
                                    if (value === null || value === undefined || value === '') {
                                      return Promise.reject(
                                        new Error('Lot size period is required for Periodic'),
                                      );
                                    }
                                    if (typeof value === 'number' && value <= 0) {
                                      return Promise.reject(
                                        new Error('Lot size period must be greater than 0'),
                                      );
                                    }
                                  }
                                  if (
                                    value !== null &&
                                    value !== undefined &&
                                    value !== '' &&
                                    typeof value === 'number' &&
                                    value < 0
                                  ) {
                                    return Promise.reject(
                                      new Error('Lot size period must be 0 or greater'),
                                    );
                                  }
                                  return Promise.resolve();
                                },
                              }),
                            ]}
                          >
                            <InputNumber
                              placeholder="Enter lot size period"
                              min={0}
                              size='small'
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="lot_size_period_unit" noStyle>
                            <Radio.Group
                              options={UNIT_OPTIONS}
                              optionType="button"
                              buttonStyle="outline"
                              size='small'
                              className="rounded-radio-group"
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Form.Item>
                    <Form.Item
                      label="Safety stock coverage"
                      tooltip="Safety stock coverage period. Leave empty for null."
                    >
                      <Row gutter={8} align="middle">
                        <Col span={12}>
                          <Form.Item
                            name="safety_stock_coverage"
                            noStyle
                            rules={[
                              { type: 'number', min: 1, message: 'Safety stock coverage must be at least 1' },
                            ]}
                          >
                            <InputNumber
                              placeholder="Enter safety stock coverage"
                              min={1}
                              size='small'
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item name="safety_stock_coverage_unit" noStyle>
                            <Radio.Group
                              options={UNIT_OPTIONS}
                              optionType="button"
                              buttonStyle="outline"
                              size='small'
                              className="rounded-radio-group"
                              style={{ width: '100%' }}
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Form.Item>
                    <Form.Item
                      name="lot_size_procedure"
                      label="Lot Size Procedure"
                      tooltip="Determines how lot sizing is calculated"
                      rules={[{ required: true, message: 'Please select lot size procedure' }]}
                    >
                      <Select placeholder="Select lot size procedure" size='small'>
                        <Option value="Lot-for-lot">Lot-for-lot</Option>
                        <Option value="Fixed lot">Fixed lot</Option>
                        <Option value="Periodic">Periodic</Option>
                      </Select>
                    </Form.Item>
                    {lotSizeProcedure === 'Fixed lot' && (
                      <Form.Item
                        name="fixed_lot_size"
                        label="Fixed lot size"
                        tooltip="Fixed lot quantity used when lot size procedure is Fixed lot"
                        rules={[
                          { required: true, message: 'Please enter fixed lot size' },
                          { type: 'number', min: 1, message: 'Fixed lot size must be at least 1' },
                        ]}
                      >
                        <InputNumber
                          placeholder="Enter fixed lot size"
                          min={1}
                          size='small'
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    )}
                    <Form.Item
                      name="moq"
                      label="MOQ"
                      tooltip="Minimum order quantity per planned production/purchase event"
                      rules={[
                        { required: true, message: 'Please enter MOQ' },
                        { type: 'number', min: 1, message: 'MOQ must be at least 1' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter minimum order quantity"
                        min={1}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      name="rounding"
                      label="Rounding"
                      tooltip="Final quantities rounded to nearest multiple"
                      rules={[
                        { required: true, message: 'Please enter rounding value' },
                        { type: 'number', min: 1, message: 'Rounding must be at least 1' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter rounding value"
                        min={1}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>

                    <Form.Item
                      name="fixed_safety_stock"
                      label="Fixed Safety Stock"
                      tooltip="Fixed safety stock quantity (units)"
                      rules={[
                        { type: 'number', min: 0, message: 'Fixed safety stock must be at least 0' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter fixed safety stock"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'inventory',
                label: 'Inventory',
                children: (
                  <div className="planning-parameters-panel">
                    <Form.Item
                      name="min_stock"
                      label="Min stock"
                      tooltip="Minimum stock level"
                      rules={[
                        { type: 'number', min: 0, message: 'Min stock must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter min stock"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      name="max_stock"
                      label="Max stock"
                      tooltip="Maximum stock level"
                      rules={[
                        { type: 'number', min: 0, message: 'Max stock must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter max stock"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      name="current_inventory"
                      label="Current Inventory"
                      tooltip="Current inventory quantity"
                      rules={[
                        { type: 'number', min: 0, message: 'Current inventory must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter current inventory"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      name="right_sized_inventory"
                      label="Right sized Inventory"
                      tooltip="Right sized inventory quantity"
                      rules={[
                        { type: 'number', min: 0, message: 'Right sized inventory must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter right sized inventory"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'alerts',
                label: 'Alerts',
                children: (
                  <div className="planning-parameters-panel alerts-panel">
                    <Form.Item
                      label={
                        <span className="alerts-label">
                          <span className="alert-dot alert-dot-critical" />
                          Critical
                        </span>
                      }
                      name="alerts_critical"
                      rules={[
                        { type: 'number', min: 0, message: 'Critical threshold must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter critical threshold"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      label={
                        <span className="alerts-label">
                          <span className="alert-dot alert-dot-low" />
                          Low
                        </span>
                      }
                      name="alerts_low"
                      rules={[
                        { type: 'number', min: 0, message: 'Low threshold must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter low threshold"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                    <Form.Item
                      label={
                        <span className="alerts-label">
                          <span className="alert-dot alert-dot-good" />
                          Good
                        </span>
                      }
                      name="alerts_good"
                      rules={[
                        { type: 'number', min: 0, message: 'Good threshold must be 0 or greater' },
                      ]}
                    >
                      <InputNumber
                        placeholder="Enter good threshold"
                        min={0}
                        size='small'
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </Drawer>
    </>
  );
};

export default PlanningParametersDrawer;
