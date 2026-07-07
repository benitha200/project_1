import React from 'react';
import { useRecoilState } from 'recoil';
import DropdownArrow from 'components/drawables/DropdownArrow';
import { FvaDataState, LagSelectionState } from "lib/bloc/atoms";
import ReusableSelect from 'components/Menu/Select';
import { LAG_SELECTION } from "../../../lib/utils/helpers/constants";

interface Props {
  onChange?: (() => void) | undefined;
}

const LagSelection = ({ onChange = () => null }: Props) => {
  const [lagSelection, setLagSelection] = useRecoilState(LagSelectionState)
  const [, setFva] = useRecoilState(FvaDataState)

  const onLagChange = (value: number) => {
    setLagSelection(value);
    setFva((val) => {
      return ({ ...val, hasLoaded: false })
    });

    onChange();
  };

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: 4, gap: 8 }}>
        <span>Lag</span>
      </div>
      <ReusableSelect
        className='border-none rounded-full'
        suffixIcon={<DropdownArrow />}
        value={lagSelection}
        onChange={onLagChange}
        options={LAG_SELECTION.map(size => ({ label: size, value: size }))}
      />
    </div>
  );
};

export default LagSelection;
