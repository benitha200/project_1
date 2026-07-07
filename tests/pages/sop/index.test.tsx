import { cleanup, fireEvent, screen } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import '@testing-library/jest-dom';
import dayjs from 'dayjs';
import React from 'react';
import useSop from 'lib/Hooks/useSop';
import { renderWithProviders } from '../../utils/test-utils';
import SOPPage from '../../../src/pages/sop';

jest.mock('lib/Hooks/useSop');
jest.mock('file-saver', () => ({ saveAs: jest.fn() }));
jest.mock('xlsx', () => {
  const aoa_to_sheet = jest.fn(() => ({}));
  const book_new = jest.fn(() => ({ sheets: [] }));
  const book_append_sheet = jest.fn();
  const write = jest.fn(() => new ArrayBuffer(8));

  return {
    utils: { aoa_to_sheet, book_new, book_append_sheet },
    write,
  };
});
jest.mock('react-chartjs-2', () => ({
  Bar: () => <div data-testid="chart-placeholder" />,
}));
jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    events: {
      on: jest.fn(),
      off: jest.fn(),
    },
    isFallback: false,
    pathname: '/',
    route: '/',
    query: {},
    asPath: '/',
  }),
}));

const mockUseSop = useSop as jest.MockedFunction<typeof useSop>;
const buildSopMock = (overrides: Partial<ReturnType<typeof useSop>> = {}) => ({
  hasLoaded: true,
  nodeTitle: 'EU',
  selectedKey: 'node-1',
  loading: false,
  currentYear: '2025-02-01',
  graphSop: { datasets: [] },
  actualsMonths: [],
  forecastMonths: [],
  fiscalData: [
    {
      field: 'Budget',
      cfyQ1: 1,
      cfyQ2: 2,
      cfyQ3: 3,
      cfyQ4: 4,
      cfyFY: 10,
      nfyQ1: 1,
      nfyQ2: 1,
      nfyQ3: 1,
      nfyQ4: 1,
      nfyFY: 4,
    },
  ],
  actualsMonthsForProjection: ['2024-Dec', '2025-Jan'],
  forecastMonthsForProjection: ['2025-Mar', '2025-Apr'],
  projectionData: [
    {
      field: 'Current FCST',
      '2024-Dec': 5,
      '2025-Jan': 6,
      '2025-Feb': 7,
      '2025-Mar': 8,
      '2025-Apr': 9,
      fiscalYear: { 'FY Remaining': 10 },
    },
  ] as any[],
  fetchSops: jest.fn(),
  onSelect: jest.fn(),
  setSopData: jest.fn(),
  resetFetchState: jest.fn(),
  ...overrides,
});

describe('SOPPage export button', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  const renderWithRecoil = (ui: React.ReactElement) =>
    renderWithProviders(<RecoilRoot>{ui}</RecoilRoot>);

  it('disables export when loading or no data', () => {
    mockUseSop.mockReturnValue(buildSopMock({ loading: true }));

    renderWithRecoil(<SOPPage />);

    const exportButton = screen.getByRole('button', { name: /export/i });
    expect(exportButton).toBeDisabled();

    cleanup();

    mockUseSop.mockReturnValue(
      buildSopMock({ fiscalData: [], projectionData: [] }),
    );

    renderWithRecoil(<SOPPage />);

    const disabledWhenEmpty = screen.getByRole('button', { name: /export/i });
    expect(disabledWhenEmpty).toBeDisabled();
  });

  it('builds workbook and saves file when exporting', () => {
    const { utils, write } = require('xlsx');
    const { saveAs } = require('file-saver');
    mockUseSop.mockReturnValue(buildSopMock());

    renderWithRecoil(<SOPPage />);

    fireEvent.click(screen.getByRole('button', { name: /export/i }));

    expect(utils.book_new).toHaveBeenCalledTimes(1);
    expect(utils.aoa_to_sheet).toHaveBeenCalledTimes(2);
    expect(utils.book_append_sheet).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenCalledWith(expect.anything(), {
      bookType: 'xlsx',
      type: 'array',
    });
    expect(saveAs).toHaveBeenCalledWith(
      expect.any(Blob),
      `SOP-EU-${dayjs('2025-02-01').format('YYYY')}.xlsx`,
    );
  });
});

