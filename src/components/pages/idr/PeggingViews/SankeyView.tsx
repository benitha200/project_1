'use client'

import React, { useMemo, useRef, useEffect, useState } from 'react';
import { sankey, sankeyLinkHorizontal, sankeyJustify, SankeyNode, SankeyLink, SankeyGraph } from 'd3-sankey';
import { IPeggingItem, NavType } from 'lib/typings';
import Storage from 'lib/utils/helpers/Storage';

type Props = {
    data: IPeggingItem[];
    productId?: string;
};

interface NodeData {
    id: string;
    label: string;
}

interface LinkData {
    source: string;
    target: string;
    value: number;
    linkType?: 'demand' | 'pegged' | 'demand_overage' | 'supply_overage';
}

type SankeyNodeExtended = SankeyNode<NodeData, LinkData>;
type SankeyLinkExtended = SankeyLink<NodeData, LinkData>;

// Color scheme matching Python implementation
const C_DEMAND = '#2196F3';      // Blue (Product → SO: Total Demand)
const C_PEGGED = '#4CAF50';      // Green (SO → Inv: Pegged)
const C_D_OVER = '#F44336';      // Red (SO → Unfulfilled Demand)
const C_S_OVER = '#BDBDBD';      // Gray (Inv → Spare Supply)

// Color scheme for nodes (category10 from d3)
const colors = [
    '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
    '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
];

const SankeyView = ({ data, productId: _productId }: Props) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
    const [hoveredNode, setHoveredNode] = useState<string | null>(null);
    const [hoveredLink, setHoveredLink] = useState<number | null>(null);

    // Helper function to create readable labels from UUIDs
    const createLabel = (elementType: string, elementId: string, prefix?: string): string => {
        // Shorten UUID to last 8 characters for readability
        const shortId = elementId && elementId.length > 8 
            ? elementId.substring(elementId.length - 8) 
            : elementId;
        
        // If prefix is provided, use it; otherwise use element type
        const labelPrefix = prefix || elementType;
        
        // Return formatted label: "Type ShortID"
        return `${labelPrefix} ${shortId}`;
    };

    // Prepare data structure - Following Python approach
    const sankeyData = useMemo(() => {
        // Get warehouse name from filter values
        const filterValues = Storage.getFilterValues(NavType.SUPPLY);
        // Look for location.* keys (e.g., location.warehouse, location.name, etc.)
        const locationKeys = Object.keys(filterValues).filter(key => 
            key.toLowerCase().startsWith('location.')
        );
        const warehouseName = locationKeys.length > 0 && filterValues[locationKeys[0]]
            ? filterValues[locationKeys[0]]
            : 'Spare Supply';

        // Structure: Product (left) → Sales Orders (middle) → Inventory (right) → (Unfulfilled/Spare)
        const nodeMap = new Map<string, NodeData>();
        const links: LinkData[] = [];

        // --- 1. AGGREGATE TOTALS (To calculate Net Overage) ---
        interface DemandAgg {
            total: number;
            pegged: number;
            product: string;
        }
        interface SupplyAgg {
            total: number;
            pegged: number;
        }

        const demandAgg = new Map<string, DemandAgg>();
        const supplyAgg = new Map<string, SupplyAgg>();

        // First pass: Aggregate totals and pegged quantities
        data.forEach((item) => {
            // Skip items with null IDs
            if (!item.supply_element_id || !item.demand_element_id) {
                return;
            }

            const did = item.demand_element_id;
            const sid = String(item.supply_element_id);
            const demandQty = item.demand_qty || 0;
            const supplyQty = item.supply_qty || 0;
            const peggedQty = item.pegged_qty || 0;

            // Update Demand Aggregation (use max for total, sum for pegged)
            if (!demandAgg.has(did)) {
                demandAgg.set(did, {
                    total: demandQty,
                    pegged: 0,
                    product: item.product_id || '',
                });
            }
            const demandData = demandAgg.get(did)!;
            demandData.total = Math.max(demandData.total, demandQty);
            demandData.pegged += peggedQty;

            // Update Supply Aggregation (use max for total, sum for pegged)
            if (!supplyAgg.has(sid)) {
                supplyAgg.set(sid, {
                    total: supplyQty,
                    pegged: 0,
                });
            }
            const supplyData = supplyAgg.get(sid)!;
            supplyData.total = Math.max(supplyData.total, supplyQty);
            supplyData.pegged += peggedQty;
        });

        // --- 2. BUILD NODES AND LINKS ---

        // A. Product → Sales Order Links (Total Demand Qty)
        demandAgg.forEach((aggData, did) => {
            const productId = `product_${aggData.product}`;
            const soId = `so_${did}`;

            // Create Product node
            if (!nodeMap.has(productId)) {
                nodeMap.set(productId, {
                    id: productId,
                    label: aggData.product,
                });
            }

            // Create Sales Order node
            if (!nodeMap.has(soId)) {
                // Find the original item to get demand_element_type
                const item = data.find((d) => d.demand_element_id === did);
                nodeMap.set(soId, {
                    id: soId,
                    label: createLabel(
                        item?.demand_element_type || 'Sales Order',
                        did,
                        'SO'
                    ),
                });
            }

            // Link: Product to SO (Total Demand Qty) - Blue
            links.push({
                source: productId,
                target: soId,
                value: aggData.total,
                linkType: 'demand',
            });
        });

        // B. Sales Order → Inventory (Pegged)
        data.forEach((item) => {
            if (!item.supply_element_id || !item.demand_element_id) {
                return;
            }

            const peggedQty = item.pegged_qty || 0;
            if (peggedQty > 0) {
                const soId = `so_${item.demand_element_id}`;
                const invId = `inv_${String(item.supply_element_id)}`;

                // Create Inventory node
                if (!nodeMap.has(invId)) {
                    nodeMap.set(invId, {
                        id: invId,
                        label: createLabel('Inventory', String(item.supply_element_id), 'Inv'),
                    });
                }

                // Link: SO to Inv (Pegged Qty) - Green
                links.push({
                    source: soId,
                    target: invId,
                    value: peggedQty,
                    linkType: 'pegged',
                });
            }
        });

        // C. Sales Order → Unfulfilled Demand (Calculated Net Overage)
        demandAgg.forEach((aggData, did) => {
            const netOverage = aggData.total - aggData.pegged;
            if (netOverage > 0.001) { // Float tolerance
                const soId = `so_${did}`;
                const unmetDemandId = 'unfulfilled_demand';

                // Create Unfulfilled Demand node
                if (!nodeMap.has(unmetDemandId)) {
                    nodeMap.set(unmetDemandId, {
                        id: unmetDemandId,
                        label: 'Unfulfilled Demand',
                    });
                }

                // Link: SO to Unfulfilled Demand (Net Overage) - Red
                links.push({
                    source: soId,
                    target: unmetDemandId,
                    value: netOverage,
                    linkType: 'demand_overage',
                });
            }
        });

        // D. Inventory → Spare Supply (Calculated Net Overage)
        supplyAgg.forEach((aggData, sid) => {
            const netOverage = aggData.total - aggData.pegged;
            if (netOverage > 0.001) { // Float tolerance
                const invId = `inv_${sid}`;
                const spareSupplyId = 'spare_supply';

                // Ensure Inventory node exists
                if (!nodeMap.has(invId)) {
                    nodeMap.set(invId, {
                        id: invId,
                        label: createLabel('Inventory', sid, 'Inv'),
                    });
                }

                // Create Spare Supply node
                if (!nodeMap.has(spareSupplyId)) {
                    nodeMap.set(spareSupplyId, {
                        id: spareSupplyId,
                        label: warehouseName,
                    });
                }

                // Link: Inv to Spare Supply (Net Overage) - Gray
                links.push({
                    source: invId,
                    target: spareSupplyId,
                    value: netOverage,
                    linkType: 'supply_overage',
                });
            }
        });

        // Convert to array
        const nodes = Array.from(nodeMap.values());

        return {
            nodes,
            links,
        };
    }, [data]);

    // Compute layout using d3-sankey
    const layout = useMemo(() => {
        if (!sankeyData.nodes || sankeyData.nodes.length === 0) {
            return null;
        }

        const margin = { top: 40, right: 160, bottom: 40, left: 100 };
        const width = dimensions.width - margin.left - margin.right;
        const height = dimensions.height - margin.top - margin.bottom;

        const sankeyGenerator = sankey<NodeData, LinkData>()
            .nodeId((d) => d.id)
            .nodeWidth(18)
            .nodePadding(24)
            .extent([
                [margin.left, margin.top],
                [width + margin.left, height + margin.top],
            ])
            .nodeAlign(sankeyJustify);

        const graph: SankeyGraph<NodeData, LinkData> = sankeyGenerator({
            nodes: sankeyData.nodes.map((n) => ({ ...n })),
            links: sankeyData.links.map((l) => ({ ...l })),
        });

        return {
            nodes: graph.nodes as SankeyNodeExtended[],
            links: graph.links as SankeyLinkExtended[],
            width: dimensions.width,
            height: dimensions.height,
            margin,
        };
    }, [sankeyData, dimensions]);

    // Handle resize
    useEffect(() => {
        const updateDimensions = () => {
            if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                setDimensions({
                    width: rect.width || 800,
                    height: rect.height || 600,
                });
            }
        };

        updateDimensions();
        window.addEventListener('resize', updateDimensions);
        return () => window.removeEventListener('resize', updateDimensions);
    }, []);

    // Get color for node
    const getNodeColor = (node: SankeyNodeExtended, index: number): string => {
        return colors[index % colors.length];
    };

    // Get color for link based on link type (matching Python implementation)
    const getLinkColor = (link: SankeyLinkExtended): string => {
        const linkData = link as any;
        const linkType = linkData.linkType || (link as LinkData).linkType;
        
        switch (linkType) {
            case 'demand':
                return C_DEMAND; // Blue
            case 'pegged':
                return C_PEGGED; // Green
            case 'demand_overage':
                return C_D_OVER; // Red
            case 'supply_overage':
                return C_S_OVER; // Gray
            default:
                // Fallback to node color for unknown types
                const sourceIndex = layout?.nodes.findIndex((n) => n === link.source) ?? 0;
                return colors[sourceIndex % colors.length];
        }
    };

    if (!sankeyData.nodes || sankeyData.nodes.length === 0) {
        return (
            <div className="flex items-center justify-center h-96 text-gray-500">
                No data available for Sankey diagram
            </div>
        );
    }

    if (!layout) {
        return null;
    }

    const linkPathGenerator = sankeyLinkHorizontal<NodeData, LinkData>();

    return (
        <div 
            ref={containerRef}
            className="w-full h-full"
            style={{ minHeight: '700px' }}
        >
            <svg width={layout.width} height={layout.height}>
                <defs>
                    {/* Solid color definitions for links (matching Python approach) */}
                    {layout.links.map((link, i) => {
                        const linkColor = getLinkColor(link);
                        const sourceId = (link.source as SankeyNodeExtended).id;
                        const targetId = (link.target as SankeyNodeExtended).id;
                        const isHovered = hoveredLink === i || 
                            hoveredNode === sourceId || 
                            hoveredNode === targetId;
                        const opacity = isHovered ? 0.6 : 0.3;
                        
                        return (
                            <linearGradient key={`gradient-${i}`} id={`gradient-${i}`}>
                                <stop offset="0%" stopColor={linkColor} stopOpacity={opacity} />
                                <stop offset="100%" stopColor={linkColor} stopOpacity={opacity} />
                            </linearGradient>
                        );
                    })}
                </defs>
                
                {/* Links */}
                <g fill="none">
                    {layout.links.map((link, i) => {
                        const path = linkPathGenerator(link);
                        // Calculate link width - d3-sankey computes this as the vertical extent
                        const linkWidth = (link as any).width ?? Math.max(1, Math.sqrt(link.value ?? 1) * 0.3);
                        const sourceId = (link.source as SankeyNodeExtended).id;
                        const targetId = (link.target as SankeyNodeExtended).id;
                        const _isHovered = hoveredLink === i || 
                            hoveredNode === sourceId || 
                            hoveredNode === targetId;
                        
                        return (
                            <path
                                key={i}
                                d={path || ''}
                                stroke={`url(#gradient-${i})`}
                                strokeWidth={Math.max(1, linkWidth)}
                                style={{ cursor: 'pointer' }}
                                onMouseEnter={() => setHoveredLink(i)}
                                onMouseLeave={() => setHoveredLink(null)}
                            >
                                <title>
                                    {`${(link.source as SankeyNodeExtended).label} → ${(link.target as SankeyNodeExtended).label}\nValue: ${link.value}`}
                                </title>
                            </path>
                        );
                    })}
                </g>

                {/* Nodes */}
                <g>
                    {layout.nodes.map((node, i) => {
                        const nodeWidth = (node.x1 ?? 0) - (node.x0 ?? 0);
                        const nodeHeight = (node.y1 ?? 0) - (node.y0 ?? 0);
                        const nodeColor = getNodeColor(node, i);
                        const isHovered = hoveredNode === node.id;
                        const opacity = isHovered ? 1 : hoveredNode ? 0.35 : 1;
                        
                        return (
                            <g 
                                key={i}
                                onMouseEnter={() => setHoveredNode(node.id)}
                                onMouseLeave={() => setHoveredNode(null)}
                            >
                                <rect
                                    x={node.x0}
                                    y={node.y0}
                                    width={nodeWidth}
                                    height={nodeHeight}
                                    fill={nodeColor}
                                    stroke="none"
                                    rx={3}
                                    style={{ cursor: 'pointer', opacity }}
                                >
                                    <title>
                                        {`${node.label}\nValue: ${node.value ?? 0}`}
                                    </title>
                                </rect>
                                {/* Label outside on the right */}
                                <text
                                    x={(node.x1 ?? 0) + 16}
                                    y={(node.y0 ?? 0) + nodeHeight / 2}
                                    dy="0.35em"
                                    fill={nodeColor}
                                    style={{ 
                                        pointerEvents: 'none', 
                                        fontSize: '12px',
                                        fontWeight: 500
                                    }}
                                >
                                    {node.label}
                                </text>
                            </g>
                        );
                    })}
                </g>
            </svg>
        </div>
    );
};

export default SankeyView;
