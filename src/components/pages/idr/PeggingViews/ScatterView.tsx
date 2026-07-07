'use client'

import React, { useMemo, useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import dayjs from 'dayjs';
import { IPeggingItem, NavType } from 'lib/typings';
import Storage from 'lib/utils/helpers/Storage';

type Props = {
    data: IPeggingItem[];
    productId?: string;
};

interface TimelinePoint {
    x: number; // Date value
    y: number; // Order ID position
    date: string;
    element_id: string;
    element_type: string;
    qty: number;
    type: 'Fulfilled' | 'Missed' | 'Used' | 'Spare' | 'Unpegged';
    label?: string; // For "Miss: X" or "Unpegged: X" labels
}

interface Link {
    source: TimelinePoint;
    target: TimelinePoint;
}

const ScatterView = ({ data, productId: _productId }: Props) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const [dimensions, setDimensions] = useState({ width: 1200, height: 800 });

    // Transform data for timeline - Following Python approach
    const timelineData = useMemo(() => {
        // Get warehouse name from filter values
        const filterValues = Storage.getFilterValues(NavType.SUPPLY);
        // Look for location.* keys (e.g., location.warehouse, location.name, etc.)
        const locationKeys = Object.keys(filterValues).filter(key => 
            key.toLowerCase().startsWith('location.')
        );
        const warehouseName = locationKeys.length > 0 && filterValues[locationKeys[0]]
            ? filterValues[locationKeys[0]]
            : 'Spare Inventory';

        const fulfilled: TimelinePoint[] = [];
        const missed: TimelinePoint[] = [];
        const used: TimelinePoint[] = [];
        const spare: TimelinePoint[] = [];
        const links: Link[] = [];

        // --- 1. CALCULATE OVERAGES (Aggregated) ---
        interface DemandAgg {
            total: number;
            pegged: number;
        }
        interface SupplyAgg {
            total: number;
            pegged: number;
        }

        const demandAgg = new Map<string, DemandAgg>();
        const supplyAgg = new Map<string, SupplyAgg>();

        // Aggregate totals and pegged quantities
        data.forEach((item) => {
            const did = item.demand_element_id;
            const sid = item.supply_element_id;

            // Skip null supply IDs
            if (!did || !sid || String(sid).toLowerCase() === 'null') {
                return;
            }

            const demandQty = item.demand_qty || 0;
            const supplyQty = item.supply_qty || 0;
            const peggedQty = item.pegged_qty || 0;

            // Update Demand Aggregation (use max for total, sum for pegged)
            if (!demandAgg.has(did)) {
                demandAgg.set(did, {
                    total: demandQty,
                    pegged: 0,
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

        // Create a map of unique element IDs to sequential Y positions
        const elementIdMap = new Map<string, number>();
        let yIndex = 0;
        
        // Collect all unique element IDs (both supply and demand)
        data.forEach((item) => {
            if (item.supply_element_id && String(item.supply_element_id).toLowerCase() !== 'null' && !elementIdMap.has(item.supply_element_id)) {
                elementIdMap.set(item.supply_element_id, yIndex++);
            }
            if (item.demand_element_id && !elementIdMap.has(item.demand_element_id)) {
                elementIdMap.set(item.demand_element_id, yIndex++);
            }
        });

        // Helper function to create timeline points
        const formatDate = (dateStr: string) => {
            if (!dateStr) return '';
            try {
                return new Date(dateStr).toISOString().split('T')[0];
            } catch {
                return dateStr;
            }
        };

        const createPoint = (
            x: number,
            y: number,
            elementId: string,
            elementType: string,
            qty: number,
            category: 'Fulfilled' | 'Missed' | 'Used' | 'Spare' | 'Unpegged',
            date: string,
            label?: string
        ): TimelinePoint => ({
            x,
            y,
            date,
            element_id: elementId,
            element_type: elementType,
            qty,
            type: category,
            label,
        });

        // --- 2. DRAW PEGGING LINES ---
        // Connect Supply -> Demand for pegged quantities
        data.forEach((item) => {
            if (!item.supply_element_id || !item.demand_element_id || String(item.supply_element_id).toLowerCase() === 'null') {
                return;
            }

            const peggedQty = item.pegged_qty || 0;
            if (peggedQty > 0 && item.supply_date) {
                const supplyDate = dayjs(item.supply_date);
                const demandDate = dayjs(item.demand_date);
                
                const supplyPoint: TimelinePoint = {
                    x: supplyDate.valueOf(),
                    y: (elementIdMap.get(item.supply_element_id) || 0) * 60 + 30,
                    date: formatDate(item.supply_date),
                    element_id: item.supply_element_id,
                    element_type: item.supply_element_type || '',
                    qty: peggedQty,
                    type: 'Used',
                };

                const demandPoint: TimelinePoint = {
                    x: demandDate.valueOf(),
                    y: (elementIdMap.get(item.demand_element_id) || 0) * 60 + 30,
                    date: formatDate(item.demand_date),
                    element_id: item.demand_element_id,
                    element_type: item.demand_element_type || '',
                    qty: peggedQty,
                    type: 'Fulfilled',
                };

                links.push({ source: supplyPoint, target: demandPoint });
            }
        });

        // --- 3. DRAW DEMAND POINTS (With Overage Logic) ---
        // Get unique demands
        const uniqueDemands = new Map<string, { date: string; element_type: string }>();
        data.forEach((item) => {
            if (item.demand_element_id && !uniqueDemands.has(item.demand_element_id)) {
                uniqueDemands.set(item.demand_element_id, {
                    date: item.demand_date,
                    element_type: item.demand_element_type || '',
                });
            }
        });

        uniqueDemands.forEach((info, did) => {
            const demandDate = dayjs(info.date);
            const xValue = demandDate.valueOf();
            const yValue = (elementIdMap.get(did) || 0) * 60 + 30;

            // Check if this demand has an overage (Total > Pegged)
            const aggData = demandAgg.get(did);
            if (!aggData) return;

            const netOverage = aggData.total - aggData.pegged;

            if (netOverage > 0.001) {
                // Draw RED X for Missed/Partial Demand
                missed.push(createPoint(
                    xValue,
                    yValue,
                    did,
                    info.element_type,
                    netOverage,
                    'Missed',
                    formatDate(info.date),
                    `Miss: ${Math.round(netOverage)}`
                ));
            } else {
                // Draw BLUE Diamond for Fully Fulfilled
                fulfilled.push(createPoint(
                    xValue,
                    yValue,
                    did,
                    info.element_type,
                    aggData.total,
                    'Fulfilled',
                    formatDate(info.date)
                ));
            }
        });

        // --- 4. DRAW SUPPLY POINTS (With Overage Logic) ---
        // Get unique supplies
        const uniqueSupplies = new Map<string, { date: string; element_type: string }>();
        data.forEach((item) => {
            if (item.supply_element_id && String(item.supply_element_id).toLowerCase() !== 'null' && item.supply_date) {
                if (!uniqueSupplies.has(item.supply_element_id)) {
                    uniqueSupplies.set(item.supply_element_id, {
                        date: item.supply_date,
                        element_type: item.supply_element_type || '',
                    });
                }
            }
        });

        uniqueSupplies.forEach((info, sid) => {
            const supplyDate = dayjs(info.date);
            const xValue = supplyDate.valueOf();
            const yValue = (elementIdMap.get(sid) || 0) * 60 + 30;

            // Check if this supply has an overage (Total > Pegged)
            const aggData = supplyAgg.get(sid);
            if (!aggData) return;

            const netOverage = aggData.total - aggData.pegged;

            if (netOverage > 0.001) {
                // Draw GREY Circle-open for Spare Supply
                spare.push(createPoint(
                    xValue,
                    yValue,
                    sid,
                    info.element_type,
                    netOverage,
                    'Spare',
                    formatDate(info.date),
                    `Unpegged: ${Math.round(netOverage)}`
                ));
            } else {
                // Draw GREEN Square for Fully Used
                used.push(createPoint(
                    xValue,
                    yValue,
                    sid,
                    info.element_type,
                    aggData.total,
                    'Used',
                    formatDate(info.date)
                ));
            }
        });

        return { fulfilled, missed, used, spare, links, elementIdMap, warehouseName };
    }, [data]);

    // Handle resize
    useEffect(() => {
        const updateDimensions = () => {
            if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                setDimensions({
                    width: Math.max(rect.width || 1200, 1200),
                    height: Math.max(rect.height || 800, 800),
                });
            }
        };

        updateDimensions();
        window.addEventListener('resize', updateDimensions);
        return () => window.removeEventListener('resize', updateDimensions);
    }, []);

    // Render timeline with D3
    useEffect(() => {
        if (!svgRef.current || timelineData.fulfilled.length === 0) return;

        const svg = d3.select(svgRef.current);
        svg.selectAll('*').remove();

        const margin = { top: 60, right: 200, bottom: 80, left: 120 };
        const width = dimensions.width - margin.left - margin.right;
        const height = dimensions.height - margin.top - margin.bottom;

        // Get all points for domain calculation
        const allPoints = [
            ...timelineData.fulfilled,
            ...timelineData.missed,
            ...timelineData.used,
            ...timelineData.spare,
        ];

        // Create scales
        const xExtent = d3.extent(allPoints, d => d.x) as [number, number];
        const _yExtent = d3.extent(allPoints, d => d.y) as [number, number];

        const xScale = d3.scaleTime()
            .domain(xExtent)
            .range([margin.left, width + margin.left]);

        const yScale = d3.scaleLinear()
            .domain([0, Math.max(...allPoints.map(d => d.y), 0) + 60])
            .range([margin.top, height + margin.top]);

        // Create SVG
        svg
            .attr('width', dimensions.width)
            .attr('height', dimensions.height)
            .attr('viewBox', [0, 0, dimensions.width, dimensions.height])
            .attr('style', 'max-width: 100%; height: auto;');

        // Grid - create once and reuse
        const grid = svg.append('g')
            .attr('class', 'grid')
            .attr('stroke', '#e5e7eb')
            .attr('stroke-dasharray', '3,3')
            .attr('stroke-width', 1);

        // Function to update grid
        const updateGrid = (currentXScale: d3.ScaleTime<number, number>, currentYScale: d3.ScaleLinear<number, number>) => {
            // Remove all existing grid lines first
            grid.selectAll('line').remove();
            
            // X-axis grid lines
            grid.selectAll('line.x-grid')
                .data(currentXScale.ticks())
                .enter()
                .append('line')
                .attr('class', 'x-grid')
                .attr('x1', d => currentXScale(d))
                .attr('x2', d => currentXScale(d))
                .attr('y1', margin.top)
                .attr('y2', height + margin.top);

            // Y-axis grid lines
            grid.selectAll('line.y-grid')
                .data(currentYScale.ticks())
                .enter()
                .append('line')
                .attr('class', 'y-grid')
                .attr('x1', margin.left)
                .attr('x2', width + margin.left)
                .attr('y1', d => currentYScale(d))
                .attr('y2', d => currentYScale(d));
        };

        // Initial grid rendering
        updateGrid(xScale as any, yScale);

        // Draw links (dashed lines) - Matching Python: gray, width=1, dash='dot'
        const linkGroup = svg.append('g')
            .attr('stroke', 'gray')
            .attr('stroke-dasharray', '2,2')
            .attr('stroke-width', 1)
            .attr('opacity', 0.6);

        linkGroup.selectAll('line')
            .data(timelineData.links)
            .join('line')
            .attr('x1', d => xScale(d.source.x as any))
            .attr('y1', d => yScale(d.source.y))
            .attr('x2', d => xScale(d.target.x as any))
            .attr('y2', d => yScale(d.target.y));

        // Shape and color scales - Matching Python colors
        const shapeScale = d3.scaleOrdinal<string, d3.SymbolType>()
            .domain(['Fulfilled', 'Missed', 'Used', 'Spare'])
            .range([d3.symbolDiamond, d3.symbolCross, d3.symbolSquare, d3.symbolCircle]);

        // Python colors: Blue Diamond (#2196F3), Red X (#F44336), Green Square (#4CAF50), Grey Circle-open (#BDBDBD)
        const colorScale = d3.scaleOrdinal<string, string>()
            .domain(['Fulfilled', 'Missed', 'Used', 'Spare'])
            .range(['#2196F3', '#F44336', '#4CAF50', '#BDBDBD']);

        const strokeScale = d3.scaleOrdinal<string, string>()
            .domain(['Fulfilled', 'Missed', 'Used', 'Spare'])
            .range(['#2196F3', '#F44336', '#4CAF50', '#BDBDBD']);

        // Create symbol generator
        const symbolGenerator = d3.symbol<TimelinePoint>()
            .size(100)
            .type(d => shapeScale(d.type));

        // Create labels group for easy updates during zoom
        const labelsGroup = svg.append('g')
            .attr('class', 'point-labels');

        // Draw points by category
        const categories = [
            { data: timelineData.used, type: 'Used' },
            { data: timelineData.fulfilled, type: 'Fulfilled' },
            { data: timelineData.missed, type: 'Missed' },
            { data: timelineData.spare, type: 'Spare' },
        ];

        categories.forEach(({ data: categoryData, type }) => {
            if (categoryData.length === 0) return;

            const points = svg.append('g')
                .selectAll<SVGPathElement, TimelinePoint>(`path.${type.toLowerCase()}`)
                .data(categoryData)
                .join('path')
                .attr('class', type.toLowerCase())
                .attr('d', symbolGenerator)
                .attr('transform', d => `translate(${xScale(d.x as any)},${yScale(d.y)})`)
                .attr('fill', d => type === 'Spare' ? 'none' : colorScale(d.type))
                .attr('stroke', d => strokeScale(d.type))
                .attr('stroke-width', type === 'Spare' ? 2 : 1.5)
                .style('cursor', 'pointer')
                .on('mouseover', function(_event, _d) {
                    d3.select(this)
                        .attr('stroke-width', 3)
                        .attr('opacity', 0.8);
                })
                .on('mouseout', function() {
                    d3.select(this)
                        .attr('stroke-width', type === 'Unpegged' ? 2 : 1.5)
                        .attr('opacity', 1);
                });

            // Tooltips
            points.append('title')
                .text(d => `${d.type}\nElement: ${d.element_id?.substring(d.element_id.length - 8) || 'N/A'}\nType: ${d.element_type || 'N/A'}\nDate: ${d.date}\nQuantity: ${d.qty.toFixed(1)}${d.label ? `\n${d.label}` : ''}`);

            // Labels for Missed and Spare - add to labels group with data binding
            if (type === 'Missed' || type === 'Spare') {
                const labelsWithData = categoryData.filter(d => d.label);
                labelsGroup.selectAll(`text.${type.toLowerCase()}-label`)
                    .data(labelsWithData, (d: any) => `${d.element_id}-${d.label}`)
                    .join('text')
                    .attr('class', `${type.toLowerCase()}-label`)
                    .attr('x', d => {
                        // Position based on type: Missed = middle right, Spare = middle left
                        const baseX = xScale(d.x as any);
                        return type === 'Missed' ? baseX + 8 : baseX - 8;
                    })
                    .attr('y', d => yScale(d.y))
                    .attr('text-anchor', type === 'Missed' ? 'start' : 'end')
                    .attr('font-size', '10px')
                    .attr('fill', '#333')
                    .attr('font-weight', '500')
                    .text(d => d.label || '');
            }
        });

        // Axes
        const xAxis = d3.axisBottom<Date>(xScale as any)
            .ticks(width / 100)
            .tickFormat((d: Date) => dayjs(d).format('MMM YY'));

        // Y-axis: hide numeric ticks, we'll use custom Order ID labels only
        const yAxis = d3.axisLeft<number>(yScale)
            .ticks(0) // No numeric ticks
            .tickFormat(() => ''); // Empty format

        const xAxisG = svg.append('g')
            .attr('class', 'x-axis')
            .attr('transform', `translate(0,${height + margin.top})`)
            .call(xAxis as any)
            .call(g => g.selectAll('.domain').attr('stroke', '#999'))
            .call(g => g.selectAll('.tick line').attr('stroke', '#999'))
            .call(g => g.selectAll('.tick text').attr('fill', '#666').attr('font-size', '11px'));

        const yAxisG = svg.append('g')
            .attr('class', 'y-axis')
            .attr('transform', `translate(${margin.left},0)`)
            .call(yAxis)
            .call(g => g.selectAll('.domain').attr('stroke', '#999'))
            .call(g => g.selectAll('.tick').remove()); // Remove all numeric ticks

        // Y-axis labels (Order IDs) - create a group for easy updates
        const yLabelsGroup = svg.append('g')
            .attr('class', 'y-labels');

        // Function to update y-axis labels based on zoom level
        const updateYLabels = (currentYScale: d3.ScaleLinear<number, number>, zoomLevel: number = 1) => {
            yLabelsGroup.selectAll('text').remove();
            
            const uniqueYPositions = Array.from(new Set(allPoints.map(d => d.y))).sort((a, b) => a - b);
            
            // Calculate minimum spacing between labels (in pixels) to prevent overlap
            // When zoomed out (zoomLevel < 1), increase spacing to show fewer labels
            // When zoomed in (zoomLevel > 1), decrease spacing to show more labels
            const baseSpacing = 25;
            const minLabelSpacing = Math.max(15, baseSpacing / zoomLevel);
            const labelHeight = 12; // Approximate height of text
            
            // Filter labels based on zoom level and spacing
            const visibleLabels: Array<{ yPos: number; point: TimelinePoint }> = [];
            let lastY = -Infinity;
            
            uniqueYPositions.forEach(yPos => {
                const screenY = currentYScale(yPos);
                // Only show label if it's far enough from the last one and within visible area
                if (screenY - lastY >= minLabelSpacing) {
                    const point = allPoints.find(p => p.y === yPos);
                    if (point && screenY >= margin.top - 5 && screenY <= height + margin.top + 5) {
                        visibleLabels.push({ yPos, point });
                        lastY = screenY + labelHeight;
                    }
                }
            });
            
            // Render visible labels
            visibleLabels.forEach(({ yPos, point }) => {
                const prefix = point.element_type === 'Inventory' ? 'Inv' : 'SO';
                const shortId = point.element_id?.substring(point.element_id.length - 8) || '';
                yLabelsGroup.append('text')
                    .attr('x', margin.left - 10)
                    .attr('y', currentYScale(yPos))
                    .attr('text-anchor', 'end')
                    .attr('alignment-baseline', 'middle')
                    .attr('font-size', '11px')
                    .attr('fill', '#666')
                    .text(`${prefix} ${shortId}`);
            });
        };
        
        // Initial label rendering
        updateYLabels(yScale, 1);

        // Axis labels
        svg.append('text')
            .attr('transform', `translate(${dimensions.width / 2},${dimensions.height - 20})`)
            .style('text-anchor', 'middle')
            .style('font-size', '12px')
            .style('fill', '#666')
            .text('Date');

        svg.append('text')
            .attr('transform', 'rotate(-90)')
            .attr('y', 20)
            .attr('x', -height / 2 - margin.top)
            .style('text-anchor', 'middle')
            .style('font-size', '12px')
            .style('fill', '#666')
            .text('Order ID');

        // Title
        svg.append('text')
            .attr('x', dimensions.width / 2)
            .attr('y', 30)
            .attr('text-anchor', 'middle')
            .attr('font-size', '16px')
            .attr('font-weight', '600')
            .attr('fill', '#333')
            .text('Pegging Timeline (with Overage & Shortage)');

        // Legend
        const legend = svg.append('g')
            .attr('transform', `translate(${dimensions.width - 180},${margin.top + 20})`);

        const legendData = [
            { label: 'Fulfilled Demand', type: 'Fulfilled' },
            { label: 'Missed Demand', type: 'Missed' },
            { label: 'Used Inventory', type: 'Used' },
            { label: timelineData.warehouseName, type: 'Spare' },
        ];

        const legendItems = legend.selectAll('g')
            .data(legendData)
            .join('g')
            .attr('transform', (d, i) => `translate(0,${i * 25})`);

        const legendSymbol = d3.symbol<{ type: string }>()
            .size(100)
            .type(d => shapeScale(d.type));

        legendItems.append('path')
            .datum(d => ({ type: d.type }))
            .attr('d', legendSymbol)
            .attr('fill', d => d.type === 'Spare' ? 'none' : colorScale(d.type))
            .attr('stroke', d => strokeScale(d.type))
            .attr('stroke-width', d => d.type === 'Spare' ? 2 : 1.5)
            .attr('transform', 'translate(0,0)');

        legendItems.append('text')
            .attr('x', 20)
            .attr('y', 4)
            .text(d => d.label)
            .style('font-size', '11px')
            .style('fill', '#666');

        // Zoom behavior
        const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
            .scaleExtent([0.5, 5])
            .extent([[margin.left, margin.top], [width + margin.left, height + margin.top]])
            .on('zoom', (event) => {
                const { transform: zoomTransform } = event;
                
                const newXScale = zoomTransform.rescaleX(xScale as any);
                const newYScale = zoomTransform.rescaleY(yScale);

                // Update axes
                xAxisG.call(d3.axisBottom<Date>(newXScale as any)
                    .ticks(width / 100)
                    .tickFormat((d: Date) => dayjs(d).format('MMM YY')) as any)
                    .call(g => g.selectAll('.domain').attr('stroke', '#999'))
                    .call(g => g.selectAll('.tick line').attr('stroke', '#999'))
                    .call(g => g.selectAll('.tick text').attr('fill', '#666').attr('font-size', '11px'));

                yAxisG.call(d3.axisLeft<number>(newYScale).ticks(0).tickFormat(() => ''))
                    .call(g => g.selectAll('.domain').attr('stroke', '#999'))
                    .call(g => g.selectAll('.tick').remove()); // Remove numeric ticks during zoom

                // Update y-axis labels with smart filtering based on zoom level
                const zoomLevel = zoomTransform.k;
                updateYLabels(newYScale, zoomLevel);

                // Update grid - remove old and create new
                updateGrid(newXScale as any, newYScale);

                // Update links
                linkGroup.selectAll('line')
                    .attr('x1', (d: any) => newXScale(d.source.x as any))
                    .attr('y1', (d: any) => newYScale(d.source.y))
                    .attr('x2', (d: any) => newXScale(d.target.x as any))
                    .attr('y2', (d: any) => newYScale(d.target.y));

                // Update points
                categories.forEach(({ data: _categoryData, type }) => {
                    svg.selectAll(`path.${type.toLowerCase()}`)
                        .attr('transform', (d: any) => `translate(${newXScale(d.x as any)},${newYScale(d.y)})`);
                });

                // Update labels for Missed and Spare - align with their points
                labelsGroup.selectAll('text.missed-label')
                    .attr('x', (d: any) => newXScale(d.x as any) + 8)
                    .attr('y', (d: any) => newYScale(d.y));
                
                labelsGroup.selectAll('text.spare-label')
                    .attr('x', (d: any) => newXScale(d.x as any) - 8)
                    .attr('y', (d: any) => newYScale(d.y));
            });

        svg.call(zoomBehavior as any);

    }, [timelineData, dimensions]);

    if (timelineData.fulfilled.length === 0 && timelineData.used.length === 0) {
        return (
            <div className="flex items-center justify-center h-96 text-gray-500">
                No data available for timeline visualization
            </div>
        );
    }

    return (
        <div 
            ref={containerRef}
            className="w-full h-full"
        >
            <div style={{ minHeight: '800px' }}>
                <svg ref={svgRef} />
            </div>
        </div>
    );
};

export default ScatterView;
