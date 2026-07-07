'use client'

import React, { useMemo, useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { IPeggingItem } from 'lib/typings';

type Props = {
    data: IPeggingItem[];
    productId?: string; // passed by parent for future use
};

interface TreeNodeData {
    id: string;
    label: string;
    type: 'product' | 'so' | 'inv';
    status?: 'fulfilled' | 'unmet' | 'used' | 'spare';
    value?: number;
    netOverage?: number; // For unmet/spare labels
    // Additional data for tooltips
    elementId?: string;
    elementType?: string;
    productId?: string;
    totalQty?: number;
    peggedQty?: number;
    date?: string;
    children?: TreeNodeData[];
}

const HierarchicalView = ({ data, productId: _productId }: Props) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
    const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    // Helper to create readable labels
    const createLabel = (elementType: string, elementId: string, prefix?: string): string => {
        const shortId = elementId && elementId.length > 8 
            ? elementId.substring(elementId.length - 8) 
            : elementId;
        const labelPrefix = prefix || elementType;
        return `${labelPrefix} ${shortId}`;
    };

    // Build hierarchical tree structure: Product → SO → Inv
    const treeData = useMemo(() => {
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

        // Aggregate totals and pegged quantities
        data.forEach((item) => {
            if (!item.supply_element_id || !item.demand_element_id) return;

            const did = item.demand_element_id;
            const sid = String(item.supply_element_id);
            const demandQty = item.demand_qty || 0;
            const supplyQty = item.supply_qty || 0;
            const peggedQty = item.pegged_qty || 0;

            // Update Demand Aggregation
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

            // Update Supply Aggregation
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

        // --- 2. BUILD HIERARCHICAL STRUCTURE: Product → SO → Inv ---
        const productMap = new Map<string, TreeNodeData>();
        const soMap = new Map<string, TreeNodeData>();
        const invMap = new Map<string, TreeNodeData>();

        // Process data to build relationships
        data.forEach((item) => {
            if (!item.supply_element_id || !item.demand_element_id) return;

            const productId = item.product_id || '';
            const soId = `so_${item.demand_element_id}`;
            const invId = `inv_${item.supply_element_id}`;
            const peggedQty = item.pegged_qty || 0;

            // Create Product node (Level 1)
            if (!productMap.has(productId)) {
                // Find first item for this product to get additional info
                productMap.set(productId, {
                    id: `product_${productId}`,
                    label: productId,
                    type: 'product',
                    productId: productId,
                    elementId: productId,
                    elementType: 'Product',
                    children: [],
                });
            }

            // Create SO node (Level 2) - only once per demand element
            if (!soMap.has(soId)) {
                const aggData = demandAgg.get(item.demand_element_id);
                const netOverage = aggData ? aggData.total - aggData.pegged : 0;
                const status = netOverage > 0.001 ? 'unmet' : 'fulfilled';

                soMap.set(soId, {
                    id: soId,
                    label: createLabel(item.demand_element_type, item.demand_element_id, 'SO'),
                    type: 'so',
                    status,
                    netOverage: netOverage > 0.001 ? netOverage : undefined,
                    elementId: item.demand_element_id,
                    elementType: item.demand_element_type,
                    productId: item.product_id,
                    totalQty: aggData?.total,
                    peggedQty: aggData?.pegged,
                    date: item.demand_date,
                    children: [],
                });
            }

            // Create Inv node (Level 3) - only once per supply element
            if (!invMap.has(invId)) {
                const aggData = supplyAgg.get(String(item.supply_element_id));
                const netOverage = aggData ? aggData.total - aggData.pegged : 0;
                const status = netOverage > 0.001 ? 'spare' : 'used';

                invMap.set(invId, {
                    id: invId,
                    label: createLabel('Inventory', String(item.supply_element_id), 'Inv'),
                    type: 'inv',
                    status,
                    netOverage: netOverage > 0.001 ? netOverage : undefined,
                    elementId: String(item.supply_element_id),
                    elementType: item.supply_element_type || 'Inventory',
                    totalQty: aggData?.total,
                    peggedQty: aggData?.pegged,
                    date: item.supply_date,
                });
            }

            // Link Product → SO
            const productNode = productMap.get(productId)!;
            const soNode = soMap.get(soId)!;
            if (!productNode.children!.some(child => child.id === soId)) {
                productNode.children!.push(soNode);
            }

            // Link SO → Inv (only if pegged)
            if (peggedQty > 0) {
                const soNode = soMap.get(soId)!;
                const invNode = invMap.get(invId)!;
                // Check if this Inv is already linked to this SO
                if (!soNode.children!.some(child => child.id === invId)) {
                    // For tree structure: each SO gets its own reference to the Inv
                    // But we'll consolidate them visually by using the same node data
                    soNode.children!.push(invNode);
                }
            }
        });

        // Note: Since d3.tree only supports one parent per node, when multiple SOs
        // link to the same Inv, d3.tree will create separate node instances.
        // We'll handle consolidation during rendering by grouping nodes with the same Inv ID.

        // Return array of Product nodes (root level)
        return Array.from(productMap.values());
    }, [data]);

    // Compute tree layout using d3-hierarchy
    const layout = useMemo(() => {
        if (!treeData || treeData.length === 0) {
            return null;
        }

        const margin = { top: 80, right: 200, bottom: 40, left: 200 };
        const width = dimensions.width - margin.left - margin.right;
        const height = dimensions.height - margin.top - margin.bottom;

        // Create a root node that contains all supply nodes as children
        // This allows d3-tree to layout everything properly
        const rootData: TreeNodeData = {
            id: 'root',
            label: 'Root',
            type: 'product',
            children: treeData,
        };

        const root = d3.hierarchy<TreeNodeData>(rootData);
        
        // Create tree layout - Vertical (top-down) for hierarchical view
        // Use nodeSize for fixed spacing: [vertical spacing, horizontal spacing]
        const treeLayout = d3.tree<TreeNodeData>()
            .nodeSize([120, 200]); // Vertical spacing, horizontal spacing

        treeLayout(root);

        // Calculate actual bounds of the tree
        // Note: In d3.tree, x is vertical and y is horizontal
        // For horizontal layout, we'll swap them when rendering
        const nodes = root.descendants();
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        nodes.forEach(node => {
            if (node.data.id !== 'root') {
                minX = Math.min(minX, node.x ?? 0);
                maxX = Math.max(maxX, node.x ?? 0);
                minY = Math.min(minY, node.y ?? 0);
                maxY = Math.max(maxY, node.y ?? 0);
            }
        });

        // Calculate content dimensions - swapped for horizontal layout
        const contentWidth = Math.max(maxY - minY + 400, width);
        const contentHeight = Math.max(maxX - minX + 300, height);

        return {
            root,
            width: dimensions.width,
            height: dimensions.height,
            contentWidth,
            contentHeight,
            margin,
            bounds: { minX, maxX, minY, maxY },
        };
    }, [treeData, dimensions]);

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

    // Auto-fit on initial load or when layout changes
    useEffect(() => {
        if (layout && layout.bounds) {
            // Only auto-center if user hasn't interacted yet (still at default transform)
            const isDefaultTransform = transform.k === 1 && transform.x === 0 && transform.y === 0;
            if (isDefaultTransform) {
                // Center the tree content
                const centerX = layout.width / 2;
                const centerY = layout.height / 2;
                // For vertical layout: x is horizontal, y is vertical
                const contentCenterX = (layout.bounds.minX + layout.bounds.maxX) / 2 + layout.margin.left;
                const contentCenterY = (layout.bounds.minY + layout.bounds.maxY) / 2 + layout.margin.top;
                
                setTransform({
                    x: centerX - contentCenterX,
                    y: centerY - contentCenterY,
                    k: 1,
                });
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layout?.bounds]);

    // Zoom handlers
    const handleZoomIn = () => {
        setTransform(prev => ({
            ...prev,
            k: Math.min(prev.k * 1.2, 3), // Max zoom 3x
        }));
    };

    const handleZoomOut = () => {
        setTransform(prev => ({
            ...prev,
            k: Math.max(prev.k / 1.2, 0.3), // Min zoom 0.3x
        }));
    };

    const handleResetZoom = () => {
        setTransform({ x: 0, y: 0, k: 1 });
    };

    // Mouse wheel zoom
    const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const svg = svgRef.current;
        if (!svg) return;

        const rect = svg.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Calculate zoom point in SVG coordinates
        const svgX = (x - transform.x) / transform.k;
        const svgY = (y - transform.y) / transform.k;

        const newK = Math.max(0.3, Math.min(3, transform.k * delta));

        setTransform({
            k: newK,
            x: x - svgX * newK,
            y: y - svgY * newK,
        });
    };

    // Pan handlers
    const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
        if (e.button === 0) { // Left mouse button
            setIsDragging(true);
            setDragStart({
                x: e.clientX - transform.x,
                y: e.clientY - transform.y,
            });
        }
    };

    const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
        if (isDragging) {
            setTransform({
                ...transform,
                x: e.clientX - dragStart.x,
                y: e.clientY - dragStart.y,
            });
        }
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    // Prevent context menu on right click
    const handleContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();
    };

    // Node styling based on type and status
    const getNodeColor = (node: d3.HierarchyNode<TreeNodeData>): string => {
        const { type, status } = node.data;
        
        if (type === 'product') {
            return '#808080'; // Grey for products
        } else if (type === 'so') {
            return status === 'unmet' ? '#F44336' : '#2196F3'; // Red for unmet, Blue for fulfilled
        } else if (type === 'inv') {
            return status === 'spare' ? '#BDBDBD' : '#4CAF50'; // Grey for spare, Green for used
        }
        return 'lightblue';
    };
    
    const nodeSize = 40;
    const nodeBorderWidth = 2;

    // Helper function to format date
    const formatDate = (dateStr?: string): string => {
        if (!dateStr) return 'N/A';
        try {
            return new Date(dateStr).toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
        } catch {
            return dateStr;
        }
    };

    // Helper function to generate detailed tooltip text
    const getTooltipText = (node: TreeNodeData): string => {
        const lines: string[] = [];
        
        if (node.type === 'product') {
            lines.push(`Product: ${node.productId || node.elementId || 'N/A'}`);
            lines.push(`Type: ${node.elementType || 'Product'}`);
            // Count children
            const soCount = node.children?.length || 0;
            lines.push(`Sales Orders: ${soCount}`);
        } else if (node.type === 'so') {
            lines.push(`Sales Order: ${node.elementId || 'N/A'}`);
            lines.push(`Type: ${node.elementType || 'Sales Order'}`);
            if (node.productId) lines.push(`Product: ${node.productId}`);
            if (node.date) lines.push(`Date: ${formatDate(node.date)}`);
            if (node.totalQty !== undefined) lines.push(`Total Demand: ${node.totalQty.toFixed(1)}`);
            if (node.peggedQty !== undefined) lines.push(`Pegged: ${node.peggedQty.toFixed(1)}`);
            if (node.netOverage !== undefined && node.netOverage > 0.001) {
                lines.push(`Unmet: ${Math.round(node.netOverage)}`);
            }
            lines.push(`Status: ${node.status === 'unmet' ? 'Unmet Demand' : 'Fulfilled'}`);
            // Count connected inventory
            const invCount = node.children?.length || 0;
            if (invCount > 0) lines.push(`Connected Inventory: ${invCount}`);
        } else if (node.type === 'inv') {
            lines.push(`Inventory: ${node.elementId || 'N/A'}`);
            lines.push(`Type: ${node.elementType || 'Inventory'}`);
            if (node.date) lines.push(`Date: ${formatDate(node.date)}`);
            if (node.totalQty !== undefined) lines.push(`Total Supply: ${node.totalQty.toFixed(1)}`);
            if (node.peggedQty !== undefined) lines.push(`Pegged: ${node.peggedQty.toFixed(1)}`);
            if (node.netOverage !== undefined && node.netOverage > 0.001) {
                lines.push(`Spare: ${Math.round(node.netOverage)}`);
            }
            lines.push(`Status: ${node.status === 'spare' ? 'Spare Inventory' : 'Fully Used'}`);
        }
        
        return lines.join('\n');
    };

    if (!treeData || treeData.length === 0) {
        return (
            <div className="flex items-center justify-center h-96 text-gray-500">
                No data available for tree visualization
            </div>
        );
    }

    if (!layout) {
        return null;
    }

    // Vertical link path generator - for top-down hierarchical layout
    const linkPathGenerator = d3.linkVertical<d3.HierarchyNode<TreeNodeData>, d3.HierarchyNode<TreeNodeData>>()
        .x(d => d.x ?? 0)  // x is horizontal position
        .y(d => d.y ?? 0); // y is vertical position

    const nodes = layout.root.descendants();
    const links = layout.root.links();

    return (
        <div 
            ref={containerRef}
            className="w-full h-full relative"
        >
            {/* Zoom Controls */}
            <div className="absolute z-10 flex flex-col gap-2 card rounded shadow-lg border border-gray-200 p-2" style={{ top: 0, right: 10 }}>
                <button
                    onClick={handleZoomIn}
                    className="p-1 text-sm font-medium text-gray-700 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 rounded border border-gray-300 transition-colors"
                    title="Zoom In"
                >
                    +
                </button>
                <button
                    onClick={handleZoomOut}
                    className="px-1 py-1 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded border border-gray-300 transition-colors"
                    title="Zoom Out"
                >
                    −
                </button>
                <button
                    onClick={handleResetZoom}
                    className="px-1 py-1 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded border border-gray-300 transition-colors"
                    title="Reset Zoom"
                >
                    Reset
                </button>
                <div className="text-xs text-gray-500 text-center pt-1 border-t border-gray-200">
                    {Math.round(transform.k * 100)}%
                </div>
            </div>

            <div style={{ minHeight: '800px', overflow: 'hidden' }}>
                <svg 
                    ref={svgRef}
                    width={layout.width} 
                    height={layout.height}
                    onWheel={handleWheel}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onContextMenu={handleContextMenu}
                    style={{ cursor: isDragging ? 'grabbing' : 'grab'}}
                >
                    {/* White background - Matching Python simple layout */}
                    {/* <rect width="100%" height="100%" fill="transparent" /> */}

                    {/* Zoomable/Pannable content */}
                    <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}>
                        {/* Transform group for margins */}
                        <g transform={`translate(${layout.margin.left}, ${layout.margin.top})`}>
                        {/* Draw links (edges) - Matching Python: width=1, color='#888' */}
                        {/* Consolidate Inv nodes first to get their positions */}
                        {(() => {
                            // Group Inv nodes by ID to get consolidated positions
                            const invGroups = new Map<string, d3.HierarchyNode<TreeNodeData>[]>();
                            nodes.forEach(node => {
                                if (node.data.id !== 'root' && node.data.type === 'inv') {
                                    const invId = node.data.id;
                                    if (!invGroups.has(invId)) {
                                        invGroups.set(invId, []);
                                    }
                                    invGroups.get(invId)!.push(node);
                                }
                            });

                            // Calculate consolidated positions for Inv groups
                            const invPositions = new Map<string, { x: number; y: number }>();
                            invGroups.forEach((invNodes, invId) => {
                                const avgX = invNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / invNodes.length;
                                const avgY = invNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / invNodes.length;
                                invPositions.set(invId, { x: avgX, y: avgY });
                            });

                            return (
                                <g fill="none" stroke="#888" strokeWidth={1}>
                                    {links.map((link, i) => {
                                        // Skip root node links
                                        if (link.source.data.id === 'root') return null;
                                        
                                        // Use consolidated position for Inv target nodes
                                        let targetNode = link.target;
                                        if (targetNode.data.type === 'inv' && invPositions.has(targetNode.data.id)) {
                                            const consolidatedPos = invPositions.get(targetNode.data.id)!;
                                            // Create a synthetic node with consolidated position
                                            targetNode = {
                                                ...targetNode,
                                                x: consolidatedPos.x,
                                                y: consolidatedPos.y,
                                            } as any;
                                        }
                                        
                                        const path = linkPathGenerator({
                                            source: link.source,
                                            target: targetNode,
                                        } as any);
                                        return (
                                            <path
                                                key={`link-${i}`}
                                                d={path || ''}
                                            />
                                        );
                                    })}
                                </g>
                            );
                        })()}

                        {/* Draw nodes - Hierarchical view with labels */}
                        {/* Consolidate Inv nodes: group by ID and use average position */}
                        {(() => {
                            // Group nodes: separate Inv nodes from others
                            const invGroups = new Map<string, d3.HierarchyNode<TreeNodeData>[]>();
                            const otherNodes: d3.HierarchyNode<TreeNodeData>[] = [];
                            
                            nodes.forEach(node => {
                                if (node.data.id === 'root') return;
                                if (node.data.type === 'inv') {
                                    const invId = node.data.id;
                                    if (!invGroups.has(invId)) {
                                        invGroups.set(invId, []);
                                    }
                                    invGroups.get(invId)!.push(node);
                                } else {
                                    otherNodes.push(node);
                                }
                            });

                            // Calculate consolidated positions for Inv groups
                            const consolidatedInvs = Array.from(invGroups.entries()).map(([invId, invNodes]) => {
                                const avgX = invNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / invNodes.length;
                                const avgY = invNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / invNodes.length;
                                return { invId, invNodes, x: avgX, y: avgY, data: invNodes[0].data };
                            });

                            return (
                                <>
                                    {/* Render non-Inv nodes */}
                                    {otherNodes.map((node, i) => {
                                        const nodeRadius = nodeSize / 2;
                                        const {label} = node.data;
                                        const nodeColor = getNodeColor(node);
                                        const { type, status, netOverage } = node.data;

                                        return (
                                            <g 
                                                key={`node-${i}-${node.data.id}`}
                                                transform={`translate(${node.x}, ${node.y})`}
                                            >
                                                <circle
                                                    r={nodeRadius}
                                                    fill={nodeColor}
                                                    stroke="#333"
                                                    strokeWidth={nodeBorderWidth}
                                                    className="cursor-pointer"
                                                />
                                                {type === 'product' && (
                                                    <text
                                                        y={-nodeRadius - 8}
                                                        textAnchor="middle"
                                                        fontSize="12"
                                                        fontWeight="600"
                                                        fill="#333"
                                                    >
                                                        {label}
                                                    </text>
                                                )}
                                                {type === 'so' && (
                                                    <>
                                                        <text
                                                            x={nodeRadius + 8}
                                                            y={4}
                                                            fontSize="11"
                                                            fontWeight="500"
                                                            fill="#333"
                                                        >
                                                            {label}
                                                        </text>
                                                        {status === 'unmet' && netOverage !== undefined && (
                                                            <text
                                                                x={nodeRadius + 8}
                                                                y={18}
                                                                fontSize="10"
                                                                fill="#F44336"
                                                                fontWeight="600"
                                                            >
                                                                Unmet: {Math.round(netOverage)}
                                                            </text>
                                                        )}
                                                    </>
                                                )}
                                                <title>{getTooltipText(node.data)}</title>
                                            </g>
                                        );
                                    })}
                                    
                                    {/* Render consolidated Inv nodes (one per unique Inv ID) */}
                                    {consolidatedInvs.map((consolidated) => {
                                        const nodeRadius = nodeSize / 2;
                                        const {label} = consolidated.data;
                                        const nodeColor = getNodeColor({ data: consolidated.data } as any);
                                        const { status, netOverage } = consolidated.data;

                                        return (
                                            <g 
                                                key={`inv-${consolidated.invId}`}
                                                transform={`translate(${consolidated.x}, ${consolidated.y})`}
                                            >
                                                <circle
                                                    r={nodeRadius}
                                                    fill={nodeColor}
                                                    stroke="#333"
                                                    strokeWidth={nodeBorderWidth}
                                                    className="cursor-pointer"
                                                />
                                                <text
                                                    y={nodeRadius + 20}
                                                    textAnchor="middle"
                                                    fontSize="11"
                                                    fontWeight="500"
                                                    fill="#333"
                                                >
                                                    {label}
                                                </text>
                                                {status === 'spare' && netOverage !== undefined && (
                                                    <text
                                                        y={nodeRadius + 35}
                                                        textAnchor="middle"
                                                        fontSize="10"
                                                        fill="#666"
                                                        fontWeight="600"
                                                    >
                                                        Spare: {Math.round(netOverage)}
                                                    </text>
                                                )}
                                                <title>{getTooltipText(consolidated.data)}</title>
                                            </g>
                                        );
                                    })}
                                </>
                            );
                        })()}
                        </g>
                    </g>
                </svg>
            </div>
        </div>
    );
};

export default HierarchicalView;
