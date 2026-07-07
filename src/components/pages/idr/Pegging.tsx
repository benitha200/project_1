'use client'

import React, { useState, useEffect, useMemo } from 'react';
import { message, Radio, Button } from 'antd';
import EmptyState from 'components/EmptyState';
import dynamic from 'next/dynamic';
// @ts-ignore - JSON import
import { IPeggingItem } from 'lib/typings';
import peggingMockData from '../../../../mocks/pegging.json';

const SankeyView = dynamic(
    () => import('./PeggingViews/SankeyView'),
    {
        ssr: false,
        loading: () => (
            <EmptyState
                isLoading
                className="p-8"
                description="Loading Sankey view..."
            />
        ),
    },
);

const ScatterView = dynamic(
    () => import('./PeggingViews/ScatterView'),
    {
        ssr: false,
        loading: () => (
            <EmptyState
                isLoading
                className="p-8"
                description="Loading Pegging scatter view..."
            />
        ),
    },
);

const HierarchicalView = dynamic(
    () => import('./PeggingViews/HierarchicalView'),
    {
        ssr: false,
        loading: () => (
            <EmptyState
                isLoading
                className="p-8"
                description="Loading Pegging tree view..."
            />
        ),
    },
);

type Props = {
    selectedItemIds: string[];
    horizon: string[];
    fetchPeggingData: (itemIds: string[]) => Promise<{ data: any; error: any }>;
    fetchNextPeggingPage?: () => Promise<{ data: any; error: any }>;
    fetchPreviousPeggingPage?: () => Promise<{ data: any; error: any }>;
    peggingPagination?: {
        count: number;
        next: string | null;
        previous: string | null;
    } | null;
    loading?: boolean;
};

const IdrPegging = ({ 
    selectedItemIds, 
    horizon, 
    fetchPeggingData, 
    fetchNextPeggingPage,
    fetchPreviousPeggingPage,
    peggingPagination,
    loading: externalLoading 
}: Props) => {
    const [loading, setLoading] = useState(false);
    const [peggingData, setPeggingData] = useState<any>(null);
    const [viewType, setViewType] = useState<'sankey' | 'scatter' | 'tree'>('sankey');
    const isLoading = externalLoading !== undefined ? externalLoading : loading;

    // Extract unique product IDs from pegging data
    const productIds = useMemo(() => {
        if (!peggingData || !Array.isArray(peggingData)) return [];
        const uniqueProductIds = new Set<string>();
        peggingData.forEach((item: IPeggingItem) => {
            if (item.product_id) {
                uniqueProductIds.add(item.product_id);
            }
        });
        return Array.from(uniqueProductIds);
    }, [peggingData]);

    // Get the primary product ID (first one, or from selected items if available)
    const primaryProductId = useMemo(() => {
        if (selectedItemIds.length > 0) {
            // Use the first selected item ID as product ID
            return selectedItemIds[0];
        }
        if (productIds.length > 0) {
            return productIds[0];
        }
        return null;
    }, [selectedItemIds, productIds]);

    // Prepare table data - MUST be before any conditional returns

    // Table columns definition - MUST be before any conditional returns

    useEffect(() => {
        if (selectedItemIds.length === 0 || !horizon || horizon.length !== 2) {
            setPeggingData(null);
            return;
        }

        const loadPeggingData = async () => {
            setLoading(true);
            try {
                const { data, error } = await fetchPeggingData(selectedItemIds);
                
                if (error) {
                    message.error(`Failed to fetch pegging data: ${String(error)}`);
                    setPeggingData(null);
                } else {
                    // Use mock data as fallback
                    const mockData = (peggingMockData as any).default || peggingMockData;
                    setPeggingData(data || mockData);
                }
                } catch (err) {
                    // Fallback to mock data if fetch fails
                    console.warn('Failed to load pegging data, using mock data:', err);
                    const mockData = (peggingMockData as any).default || peggingMockData;
                    setPeggingData(mockData);
                } finally {
                    setLoading(false);
                }
        };

        loadPeggingData();
    }, [selectedItemIds, horizon, fetchPeggingData]);

    // Helper function for rendering views
    const renderView = (data: IPeggingItem[], view: 'sankey' | 'scatter' | 'tree') => {
        switch (view) {
            case 'sankey':
                return <SankeyView data={data} />;
            case 'scatter':
                return <ScatterView data={data} />;
            case 'tree':
                return <HierarchicalView data={data} />;
            default:
                return <SankeyView data={data} />;
        }
    };

    // Conditional returns AFTER all hooks
    if (isLoading) {
        return (
            <EmptyState
                className="p-8"
                isLoading
                description="Loading pegging data..."
            />
        );
    }

    if (!selectedItemIds || selectedItemIds.length === 0) {
        return (
            <EmptyState
                title="Nothing to show yet"
                description="Select items from the navigator to view pegging relationships."
            />
        );
    }

    if (!peggingData) {
        return (
            <EmptyState
                title="No pegging data available"
                description="Pegging visualization will be displayed here once data is loaded."
            />
        );
    }

    if (!peggingData || peggingData.length === 0) {
        return (
            <EmptyState
                title="No data for selected product"
                description={`No pegging data found${primaryProductId ? ` for product ${primaryProductId}` : ''}. Please select a different product.`}
            />
        );
    }
    
    return (
        <div className="idr-container flex-1 flex flex-col items-start">
            <div className="w-full flex flex-row items-center justify-between mb-4">
                <div className="flex flex-col items-start">
                    <span className="text-sm font-medium mb-1">View:</span>
                    <Radio.Group
                        value={viewType}
                        onChange={(e) => setViewType(e.target.value)}
                        buttonStyle="solid"
                        size="small"
                    >
                        <Radio.Button value="sankey">Sankey</Radio.Button>
                        <Radio.Button value="scatter">Scatter</Radio.Button>
                        <Radio.Button value="tree">Tree</Radio.Button>
                    </Radio.Group>
                </div>
                
                {peggingPagination && (
                    <div className="flex flex-row items-center gap-2">
                        <span className="text-sm text-gray-600">
                            {peggingData?.length || 0} of {peggingPagination.count} items
                        </span>
                        <Button
                            size="small"
                            disabled={!peggingPagination.previous || isLoading}
                            onClick={async () => {
                                if (fetchPreviousPeggingPage) {
                                    const { error } = await fetchPreviousPeggingPage();
                                    if (error) {
                                        message.error(`Failed to fetch previous page: ${String(error)}`);
                                    }
                                }
                            }}
                        >
                            Previous
                        </Button>
                        <Button
                            size="small"
                            disabled={!peggingPagination.next || isLoading}
                            onClick={async () => {
                                if (fetchNextPeggingPage) {
                                    const { error } = await fetchNextPeggingPage();
                                    if (error) {
                                        message.error(`Failed to fetch next page: ${String(error)}`);
                                    }
                                }
                            }}
                        >
                            Next
                        </Button>
                    </div>
                )}
            </div>
            
            <div className="w-full h-full flex-1 flex flex-col min-h-0">
                {renderView(peggingData, viewType)}
            </div>
        </div>
    );
};

export default IdrPegging;
