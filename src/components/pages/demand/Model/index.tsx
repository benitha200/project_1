'use client'

import { Progress, Select } from 'antd';
import { useRecoilState } from 'recoil';
import { DemandPlanningState } from 'lib/bloc/atoms';
import {
  IModel,
  TPerformanceCheckers,
  TPredictionModel,
} from 'lib/typings';
import {
  PERFORMANCE_CHOICES,
  USER_ROLES,
} from 'lib/utils/helpers/constants';
import RestrictedTo from 'components/RestrictedTo';
import DropdownArrow from 'components/drawables/DropdownArrow';

const { Option } = Select;

interface IProps {
  onPredictionChange?: (predictionModel: TPredictionModel) => void;
}

const Model = ({ onPredictionChange = () => null }: IProps) => {
  const [{ data, performance }, setState] = useRecoilState(DemandPlanningState);

  const accuracy = data?.model?.accuracy;
  const isAccurate = accuracy && accuracy > 0;

  const onPerformanceChange = (performance: TPerformanceCheckers) => {
    const usersConsensus: Record<TPerformanceCheckers, IModel[]> = {
      Sales: data.consensus.salesConsensus,
      Planner: data.consensus.plannerConsensus,
      Machine: data.models as IModel[],
    };

    const currentPerformance = usersConsensus[performance]?.find(
      (consensus) => consensus?.name === data.model?.name,
    );

    setState((state) => ({
      ...state,
      performance,
      data: { ...state.data, model: currentPerformance },
    }));
  };

  // When there are no statistical models in the response (top-level node),
  // we show a single fixed "Bottom Up" method instead of an empty dropdown.
  const hasModels = Array.isArray(data.models) && data.models.some((model) => model?.name);

  return (
    <div className="w-full">
      <div className="font-bold">Prediction Details</div>

      <div className="flex flex-row items-center justify-between">
        <RestrictedTo to={[USER_ROLES.Sales.value]}>
          <div className="flex flex-col items-center justify-between gap-1">
            <div>Performances</div>
            <Select
              className="rounded-sm w-full"
              value={performance as TPerformanceCheckers}
              onChange={onPerformanceChange}
              suffixIcon={<DropdownArrow />}
            >
              {Object.values(PERFORMANCE_CHOICES).map(({ name, value }) => (
                <Option key={value} value={value}>
                  {name}
                </Option>
              ))}
            </Select>
          </div>
        </RestrictedTo>
        <div className="border-r" />
        <div className="flex flex-col items-center">
          <div className="mb-1">Accuracy (wMAPE)</div>
          <Progress
            type={isAccurate ? 'dashboard' : 'circle'}
            format={(percent) => {
              if (!isAccurate) {
                return `${accuracy}`;
              }
              return `${percent}%`;
            }}
            percent={isAccurate ? accuracy : 100}
            size={80}
            strokeWidth={(isAccurate && 15) || undefined}
            status={isAccurate ? 'normal' : 'exception'}
          />
        </div>
        <div className="border-r" />
        <div className="ant-col ant-space-align-center">
          <div>Error Measure (RMSE)</div>
          <div className="text-blue font-bold">{data.model?.RMSE}</div>
        </div>
        <div className="border-r" />
        <div className="ant-col ant-space-align-center">
          <div>Best Prediction Method</div>
          {hasModels ? (
            <Select
              value={data.model?.name}
              className="prediction-select"
              suffixIcon={<DropdownArrow />}
              onChange={onPredictionChange}
              disabled={[
                PERFORMANCE_CHOICES.Sales.value,
                PERFORMANCE_CHOICES.Planner.value,
              ].includes(performance)}
            >
              {data.models?.map((model, index) => (
                <Option
                  key={`${model.name}_${index.toFixed()}`}
                  value={model?.name}
                >
                  {data.best_model === model?.name ? (
                    <span className="best-model-option">
                      <span className="best-model-badge">BEST</span>
                      <span>{`${model?.description}(${model?.name})`}</span>
                    </span>
                  ) : (
                    `${model?.description}(${model?.name})`
                  )}
                </Option>
              ))}
            </Select>
          ) : (
            <Select
              value="BOTTOM_UP"
              className="prediction-select"
              suffixIcon={<DropdownArrow />}
              disabled
            >
              <Option value="BOTTOM_UP">Bottom Up</Option>
            </Select>
          )}
        </div>
      </div>
    </div>
  );
};

export default Model;
