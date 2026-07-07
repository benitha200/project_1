'use client'

import React, { useState, useEffect, useMemo } from 'react';
import { message } from 'antd';
import { CalendarOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import EmptyState from 'components/EmptyState';

type Props = {
    selectedItemIds: string[];
    horizon: string[];
};

// Types for factory scheduling
interface Machine {
    id: string;
    name: string;
    capacity: number; // units per time period
    availability: {
        start: string;
        end: string;
    }[];
}

interface PlannedOrder {
    id: string;
    productId: string;
    quantity: number;
    startDate: string;
    endDate: string;
    priority: number;
    status: 'planned' | 'in-progress' | 'completed';
    machineId?: string;
}

interface ScheduleEvent {
    id: string;
    orderId: string;
    machineId: string;
    start: Dayjs;
    end: Dayjs;
    title: string;
    color: string;
}

const IdrScheduler = ({ selectedItemIds, horizon }: Props) => {
    const [machines, setMachines] = useState<Machine[]>([]);
    const [orders, setOrders] = useState<PlannedOrder[]>([]);
    const [loading, setLoading] = useState(false);
    const [_selectedDate, _setSelectedDate] = useState<Dayjs>(dayjs());

    // Generate mock data for demonstration
    useEffect(() => {
        if (selectedItemIds.length === 0 || !horizon || horizon.length !== 2) {
            setMachines([]);
            setOrders([]);
            return;
        }

        const loadSchedulerData = async () => {
            setLoading(true);
            try {
                // TODO: Replace with actual API call when backend is ready
                // For now, generate mock data
                const mockMachines: Machine[] = [
                    {
                        id: 'M1',
                        name: 'Machine 1',
                        capacity: 100,
                        availability: [
                            { start: horizon[0], end: horizon[1] }
                        ]
                    },
                    {
                        id: 'M2',
                        name: 'Machine 2',
                        capacity: 150,
                        availability: [
                            { start: horizon[0], end: horizon[1] }
                        ]
                    },
                    {
                        id: 'M3',
                        name: 'Machine 3',
                        capacity: 80,
                        availability: [
                            { start: horizon[0], end: horizon[1] }
                        ]
                    },
                ];

                const mockOrders: PlannedOrder[] = selectedItemIds.slice(0, 5).map((itemId, index) => ({
                    id: `ORDER-${itemId}-${index}`,
                    productId: itemId,
                    quantity: 50 + (index * 20),
                    startDate: dayjs(horizon[0]).add(index, 'day').format('YYYY-MM-DD'),
                    endDate: dayjs(horizon[0]).add(index + 2, 'day').format('YYYY-MM-DD'),
                    priority: index + 1,
                    status: 'planned' as const,
                }));

                setMachines(mockMachines);
                setOrders(mockOrders);
            } catch (err) {
                message.error('Failed to load scheduler data');
            } finally {
                setLoading(false);
            }
        };

        loadSchedulerData();
    }, [selectedItemIds, horizon]);

    // Generate schedule events from orders and machines
    const scheduleEvents = useMemo(() => {
        const events: ScheduleEvent[] = [];
        const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1'];

        orders.forEach((order, index) => {
            // Simple assignment: distribute orders across machines
            const machineIndex = index % machines.length;
            const machine = machines[machineIndex];
            
            if (machine) {
                events.push({
                    id: `event-${order.id}`,
                    orderId: order.id,
                    machineId: machine.id,
                    start: dayjs(order.startDate),
                    end: dayjs(order.endDate),
                    title: `Order ${order.id} (${order.quantity} units)`,
                    color: colors[index % colors.length],
                });
            }
        });

        return events;
    }, [orders, machines]);

    if (loading) {
        return (
            <EmptyState
                className="p-8"
                isLoading
                description="Loading scheduler data..."
            />
        );
    }

    if (!selectedItemIds || selectedItemIds.length === 0) {
        return (
            <EmptyState
                title="Nothing to show yet"
                description="Select items from the navigator to view the production schedule."
            />
        );
    }

    if (machines.length === 0 || orders.length === 0) {
        return (
            <EmptyState
                title="No schedule data available"
                description="Schedule visualization will be displayed here once data is loaded."
            />
        );
    }

    return (
        <div className="flex-1 flex flex-col p-4">
            <div className="mb-4">
                <h3 className="text-lg font-semibold mb-2">Production Scheduler</h3>
                <p className="text-sm text-gray-600">
                    Schedule planned orders across available machines. Drag and drop to reschedule.
                </p>
            </div>

            {/* Simple timeline view - will be enhanced with a proper scheduler component */}
            <div className="flex-1 border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                        <CalendarOutlined />
                        <span className="font-medium">Machines & Orders</span>
                    </div>
                </div>

                {/* Machine rows */}
                <div className="space-y-4">
                    {machines.map((machine) => {
                        const machineEvents = scheduleEvents.filter(e => e.machineId === machine.id);
                        return (
                            <div key={machine.id} className="border border-gray-300 rounded p-3 bg-white">
                                <div className="flex items-center justify-between mb-2">
                                    <div>
                                        <span className="font-semibold">{machine.name}</span>
                                        <span className="text-sm text-gray-500 ml-2">
                                            Capacity: {machine.capacity} units/period
                                        </span>
                                    </div>
                                </div>
                                
                                {/* Events for this machine */}
                                <div className="flex flex-wrap gap-2">
                                    {machineEvents.length > 0 ? (
                                        machineEvents.map((event) => (
                                            <div
                                                key={event.id}
                                                className="px-3 py-1 rounded text-sm text-white"
                                                style={{ backgroundColor: event.color }}
                                                title={event.title}
                                            >
                                                {event.title}
                                            </div>
                                        ))
                                    ) : (
                                        <span className="text-sm text-gray-400">No orders scheduled</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
                    <p className="text-sm text-blue-800">
                        <strong>Note:</strong> This is a basic scheduler view. A full-featured scheduler component 
                        (similar to Bryntum SchedulerPro) will be implemented to support:
                    </p>
                    <ul className="text-sm text-blue-700 mt-2 ml-4 list-disc">
                        <li>Drag-and-drop scheduling</li>
                        <li>Resource allocation optimization</li>
                        <li>Timeline visualization</li>
                        <li>Constraint handling</li>
                        <li>Capacity planning</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default IdrScheduler;
