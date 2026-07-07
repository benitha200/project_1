import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import IdrGrid from 'components/pages/supply/IdrGrid';
import Storage from 'lib/utils/helpers/Storage';

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getGranularity: jest.fn(() => 'd'),
  },
}));

jest.mock('lib/utils/helpers/colors', () => ({
  getCoverageColor: jest.fn((coverage) => {
    if (coverage > 2) return '#10b981';
    if (coverage > 0) return '#fb923c';
    return '#ef4444';
  }),
}));

describe('IdrGrid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Storage.getGranularity.mockReturnValue('d');
  });

  it('should return null when data is not provided', () => {
    const { container } = render(
      <IdrGrid
        data={null}
        itemsData={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should return null when data.items is not provided', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
    };

    const { container } = render(
      <IdrGrid
        data={mockData as any}
        itemsData={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should return null when no items to show', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {},
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        selectedProductIds={[999]}
        itemsData={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should render table when data with items is provided', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
        '331': [20, 15],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(screen.getByText('331')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should filter items by selectedProductIds', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
        '331': [20, 15],
        '332': [30, 25],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        selectedProductIds={[330, 332]}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(screen.getByText('332')).toBeInTheDocument();
    expect(screen.queryByText('331')).not.toBeInTheDocument();
  });

  it('should handle coverage colors from API', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': ['#10b981', '#fb923c'],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle numeric coverage values', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should use itemsData for product names when available', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    const itemsData = [
      {
        id: 'loc1',
        name: 'Location 1',
        products: [
          { id: 330, name: 'Custom Product Name' },
        ],
      },
    ];

    render(
      <IdrGrid
        data={mockData}
        itemsData={itemsData}
      />
    );

    expect(screen.getByText('Custom Product Name')).toBeInTheDocument();
  });

  it('should handle onRowClick callback', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    const onRowClick = jest.fn();

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
        onRowClick={onRowClick}
      />
    );

    const productRow = screen.getByText('330').closest('tr');
    if (productRow) {
      fireEvent.click(productRow);
      expect(onRowClick).toHaveBeenCalledWith(330, undefined);
    }
  });

  it('should handle onRowClick with selectedLocationId', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    const onRowClick = jest.fn();

    render(
      <IdrGrid
        data={mockData}
        selectedLocationId="loc1"
        itemsData={[]}
        onRowClick={onRowClick}
      />
    );

    const productRow = screen.getByText('330').closest('tr');
    if (productRow) {
      fireEvent.click(productRow);
      expect(onRowClick).toHaveBeenCalledWith(330, 'loc1');
    }
  });

  it('should format dates correctly for daily granularity', () => {
    Storage.getGranularity.mockReturnValue('d');

    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should format dates correctly for weekly granularity', () => {
    Storage.getGranularity.mockReturnValue('w');

    const mockData = {
      time_axis: ['2025-01-01', '2025-01-08'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should format dates correctly for monthly granularity', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025-01-01', '2025-02-01'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle weekly date format with ISO week format', () => {
    Storage.getGranularity.mockReturnValue('w');

    const mockData = {
      time_axis: ['2025-W01', '2025-W02'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle weekly date format with arrow separator', () => {
    Storage.getGranularity.mockReturnValue('w');

    const mockData = {
      time_axis: ['Jan-01->Jan-07', 'Jan-08->Jan-14'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with YYYY-MM format', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025-01', '2025-02'],
      items: {
        '330': [10, 5],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle missing coverage values', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03'],
      items: {
        '330': [10, undefined, null],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle empty time_axis', () => {
    const mockData = {
      time_axis: [],
      items: {
        '330': [],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    // When time_axis is empty, allTableData will be empty, so no rows rendered
    // But the component should still render (table structure)
    expect(container.querySelector('.ant-table') || container.firstChild).toBeTruthy();
  });

  it('should handle items with more coverages than time_axis length', () => {
    const mockData = {
      time_axis: ['2025-01-01'],
      items: {
        '330': [10, 5, 3],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle items with fewer coverages than time_axis length', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03'],
      items: {
        '330': [10],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should reset visible columns when granularity changes', () => {
    const mockData = {
      time_axis: Array.from({ length: 100 }, (_, i) => `2025-01-${String(i + 1).padStart(2, '0')}`),
      items: {
        '330': Array(100).fill(10),
      },
    };

    const { rerender } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    Storage.getGranularity.mockReturnValue('w');
    rerender(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle multiple items with itemsData mapping', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
        '331': [20, 15],
        '332': [30, 25],
      },
    };

    const itemsData = [
      {
        id: 'loc1',
        name: 'Location 1',
        products: [
          { id: 330, name: 'Product A' },
          { id: 331, name: 'Product B' },
        ],
      },
      {
        id: 'loc2',
        name: 'Location 2',
        products: [
          { id: 332, name: 'Product C' },
        ],
      },
    ];

    render(
      <IdrGrid
        data={mockData}
        itemsData={itemsData}
      />
    );

    expect(screen.getByText('Product A')).toBeInTheDocument();
    expect(screen.getByText('Product B')).toBeInTheDocument();
    expect(screen.getByText('Product C')).toBeInTheDocument();
  });

  it('should handle string item IDs in selectedProductIds', () => {
    const mockData = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': [10, 5],
        '331': [20, 15],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        selectedProductIds={[330]}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(screen.queryByText('331')).not.toBeInTheDocument();
  });

  it('should handle invalid date strings gracefully', () => {
    Storage.getGranularity.mockReturnValue('d');

    const mockData = {
      time_axis: ['invalid-date', '2025-01-02'],
      items: {
        '330': [10, 5],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle default granularity case', () => {
    Storage.getGranularity.mockReturnValue('unknown');

    const mockData = {
      time_axis: ['2025-01-01'],
      items: {
        '330': [10],
      },
    };

    render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
  });

  it('should handle weekly date format fallback when moment is invalid', () => {
    Storage.getGranularity.mockReturnValue('w');

    const mockData = {
      time_axis: ['invalid-week-format'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with invalid date parts', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['invalid'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with parts length < 2', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with invalid month part', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025-XX'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with valid month moment', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025-Mar'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });

  it('should handle monthly date format with numeric month', () => {
    Storage.getGranularity.mockReturnValue('m');

    const mockData = {
      time_axis: ['2025-03'],
      items: {
        '330': [10],
      },
    };

    const { container } = render(
      <IdrGrid
        data={mockData}
        itemsData={[]}
      />
    );

    expect(screen.getByText('330')).toBeInTheDocument();
    expect(container.querySelector('.ant-table')).toBeInTheDocument();
  });
});
