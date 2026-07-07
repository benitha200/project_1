import React from "react";
import { message, Button, Form, Select, InputNumber, Radio, Row, Col, Input } from "antd";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useQueries, useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { MergeOutlined, PlusOutlined } from "@ant-design/icons";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import Storage from "lib/utils/helpers/Storage";
import keys from "lib/utils/configs/keys";
import { DeleteNavigatorProps, INavigator, NavType } from "lib/typings";
import { queryFromApi } from "lib/queryFetcher";
import SimpleDialog from "components/Dialog/SimpleDialog";
import RestrictedTo from "components/RestrictedTo";
import { USER_ROLES } from "lib/utils/helpers/constants";
import { FormShimmer, SidebarAndFormShimmer } from "components/TreeNavigator/sidebarShimmer";
import { reload } from "lib/utils/helpers";
import { SettingsMenu } from "./SettingsMenu";
import { NavigatorForm } from "./NavigatorForm";

export const AccountSettings = ({ showCreateNavigator, setShowCreateNavigator }) => {
    const router = useRouter();
    const [activedId, setActivedId] = useState<number | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(() => {
        const demandId = Storage.getSelectedTreeItemId(NavType.DEMAND);
        const supplyId = Storage.getSelectedTreeItemId(NavType.SUPPLY);
        const id = demandId || supplyId;
        return id ? parseInt(id, 10) : null;
    });
    const [visibleDelete, setVisibleDelete] = useState<DeleteNavigatorProps>({ visible: false });
    const [performingSelection, setPerformingSelection] = useState(false);
    const [showCreateForecastNavigator, setShowCreateForecastNavigator] = useState(false);
    const [forecastForm] = Form.useForm();
    const queryClient = useQueryClient();

    const [demandQuery, supplyQuery] = useQueries({
        queries: [
            { queryKey: ['navigators', 'demand'], queryFn: () => queryFromApi<INavigator[]>(Api.get(`${ENDPOINTS.NAVIGATOR}?nav_type=demand`)) },
            { queryKey: ['navigators', 'supply'], queryFn: () => queryFromApi<INavigator[]>(Api.get(`${ENDPOINTS.NAVIGATOR}?nav_type=supply`)) },
        ],
    });
    const loading = demandQuery.isLoading || supplyQuery.isLoading;
    const navigators = useMemo(() => {
        const demandNavs = Array.isArray(demandQuery.data) ? demandQuery.data : [];
        const supplyNavs = Array.isArray(supplyQuery.data) ? supplyQuery.data : [];
        const allNavs = [...demandNavs, ...supplyNavs];
        return allNavs.sort((a, b) => {
            if (a.is_selected && !b.is_selected) return -1;
            if (!a.is_selected && b.is_selected) return 1;
            return a.name.localeCompare(b.name);
        });
    }, [demandQuery.data, supplyQuery.data]);

    type ForecastPeriodMap = { d?: number; w?: number; m?: number };
    type ForecastNavigatorSetting = {
        id: number;
        forecast_level: string | null;
        forecast_granularity: 'daily' | 'weekly' | 'monthly' | string;
        horizon: number;
        history: number;
        horizonUnit?: 'd' | 'w' | 'm';
        historyUnit?: 'd' | 'w' | 'm';
    };
    type ForecastGranularity = 'daily' | 'weekly' | 'monthly';

    const extractPeriod = (value: unknown): { amount: number; unit: 'd' | 'w' | 'm' } => {
        if (value == null) return { amount: 0, unit: 'd' };
        if (typeof value === 'number' && !Number.isNaN(value)) return { amount: value, unit: 'd' };
        if (typeof value === 'object' && value !== null) {
            const o = value as ForecastPeriodMap;
            if (o.d != null) return { amount: Number(o.d), unit: 'd' };
            if (o.w != null) return { amount: Number(o.w), unit: 'w' };
            if (o.m != null) return { amount: Number(o.m), unit: 'm' };
        }
        return { amount: 0, unit: 'd' };
    };

    const mapApiGranularityToUi = (g: unknown): ForecastGranularity | string => {
        const x = String(g ?? '').toLowerCase();
        if (x === 'd' || x === 'daily') return 'daily';
        if (x === 'w' || x === 'weekly') return 'weekly';
        if (x === 'm' || x === 'monthly') return 'monthly';
        return x || 'daily';
    };

    const normalizeForecastSettingItem = (item: Record<string, unknown>, index: number): ForecastNavigatorSetting => {
        const h = extractPeriod(item.horizon);
        const hist = extractPeriod(item.history);
        const idRaw = item.id;
        const id = typeof idRaw === 'number' ? idRaw : index;
        return {
            id,
            forecast_level: item.forecast_level == null || item.forecast_level === '' ? null : String(item.forecast_level),
            forecast_granularity: mapApiGranularityToUi(item.forecast_granularity),
            horizon: h.amount,
            history: hist.amount,
            horizonUnit: h.unit,
            historyUnit: hist.unit,
        };
    };

    const normalizeForecastSettingsResponse = (raw: unknown): ForecastNavigatorSetting[] => {
        if (raw == null) return [];
        let inner: unknown = raw;
        if (typeof raw === 'object' && raw !== null && 'data' in raw && (raw as { data?: unknown }).data != null) {
            inner = (raw as { data: unknown }).data;
        }
        if (Array.isArray(inner)) {
            return inner.map((row, i) => normalizeForecastSettingItem(row as Record<string, unknown>, i));
        }
        if (typeof inner === 'object' && inner !== null) {
            const o = inner as Record<string, unknown>;
            const hasShape =
                'forecast_granularity' in o ||
                'forecast_level' in o ||
                'horizon' in o ||
                'history' in o;
            if (hasShape) {
                return [normalizeForecastSettingItem(o, 0)];
            }
        }
        return [];
    };

    /** Same navigator row as the details form on the right (sidebar selection). */
    const activeNavigator = useMemo(
        () => (activedId == null ? null : navigators.find((n) => n.id === activedId) ?? null),
        [navigators, activedId]
    );

    const selectedNavigatorIdForSettings =
        activeNavigator?.id != null ? activeNavigator.id : null;

    const { data: forecastSettingsRaw, isLoading: loadingForecastSettings } = useQuery({
        queryKey: ['forecast-settings', selectedNavigatorIdForSettings],
        queryFn: () =>
            queryFromApi<unknown>(
                Api.get(
                    `${ENDPOINTS.SETTINGS}?navigator_id=${encodeURIComponent(String(selectedNavigatorIdForSettings))}`
                )
            ),
        // Only fetch when a list item is selected and resolved (same gate as NavigatorForm + forecast block).
        enabled: selectedNavigatorIdForSettings != null,
    });

    const forecastSettings = useMemo(
        () => normalizeForecastSettingsResponse(forecastSettingsRaw),
        [forecastSettingsRaw]
    );

    /** Forecast level choices = this navigator's Branches only (e.g. product.id, product.description). */
    const forecastLevelOptions = useMemo(() => {
        const raw = Array.isArray(activeNavigator?.branches) ? activeNavigator.branches : [];
        const branches = Array.from(new Set(raw.map((b) => String(b ?? '').trim()).filter(Boolean)));

        const bucket: Record<'customer' | 'location' | 'product', string[]> = {
            customer: [],
            location: [],
            product: [],
        };
        const other: string[] = [];

        branches.forEach((branch) => {
            const first = /^([^.]+)\./.exec(branch);
            const entity = first ? first[1].toLowerCase() : '';
            if (entity === 'product' || entity === 'location' || entity === 'customer') {
                bucket[entity].push(branch);
            } else {
                other.push(branch);
            }
        });

        const grouped: Array<{
            label: React.ReactNode;
            title: string;
            options: Array<{ label: React.ReactNode; value: string }>;
        }> = [];

        (['customer', 'location', 'product'] as const).forEach((entity) => {
            const items = Array.from(new Set(bucket[entity])).sort((a, b) => a.localeCompare(b));
            if (!items.length) return;
            const entityLabel = entity.charAt(0).toUpperCase() + entity.slice(1);
            grouped.push({
                label: <span>{entityLabel}</span>,
                title: entityLabel,
                options: items.map((value) => ({
                    label: <span>{value}</span>,
                    value,
                })),
            });
        });

        if (other.length) {
            const sorted = Array.from(new Set(other)).sort((a, b) => a.localeCompare(b));
            grouped.push({
                label: <span>Other</span>,
                title: 'Other',
                options: sorted.map((value) => ({
                    label: <span>{value}</span>,
                    value,
                })),
            });
        }

        return grouped;
    }, [activeNavigator?.branches]);

    useEffect(() => {
        if (demandQuery.isError || supplyQuery.isError) {
            message.error('Failed to fetch navigators');
        }
    }, [demandQuery.isError, supplyQuery.isError]);

    // Keep a valid activedId when the navigator list changes; do not override null when the user
    // switched to a tab with no navigators (tab handler sets null on purpose).
    useEffect(() => {
        if (navigators.length === 0) return;
        setActivedId((prev) => {
            if (prev != null && navigators.some((n) => n.id === prev)) return prev;
            return navigators[0].id;
        });
    }, [navigators]);

    useEffect(() => {
        setShowCreateForecastNavigator(false);
        forecastForm.resetFields();
    }, [activedId]);

    const saveToStorage = (values) => {
        if (values?.id) {
            const navType = values?.nav_type || NavType.DEMAND;
            Storage.setSelectedTreeItemId(values.id, navType);
        }
        if (values?.nav_type) {
            Storage.setNavType(values.nav_type);
        }

        if (values?.forecast_horizon) {
            Storage.setForecastHorizon(values.forecast_horizon)
        }

        if (values?.history_depth) {
            Storage.setHistoryDepth(values.history_depth)
        }
        if (values?.forecast_branch) {
            Storage.setForecastBranch(values.forecast_branch)
        }
        if (values?.granularity) {
            Storage.setGranularity(values.granularity)
        }
    }

    const showError = (error: Record<string, string[]>) => {
        if (error && Object.keys(error).length && Object.getPrototypeOf(error) === Object.prototype) {
            Object.keys(error).forEach((k) => message.error(error[k][0]));
            return true;
        }
        return false;
    };

    const createMutation = useMutation({
        mutationFn: async (values: { name?: string }) => {
            const res = await Api.post(`${ENDPOINTS.NAVIGATOR}`, values);
            if (res.error) throw { error: res.error };
            return { data: res.data, values };
        },
        onSuccess: ({ data: created, values }) => {
            message.success(`Navigator '${values.name}' created!`);
            queryClient.invalidateQueries({ queryKey: ['navigators'] });
            setShowCreateNavigator(false);
            setActivedId(created?.id ?? null);
        },
        onError: (err: { error?: Record<string, string[]> }) => {
            if (err?.error && showError(err.error)) return;
            message.error('Failed to create navigator. Please try again');
        },
    });

    const handleCreate = async (values) => {
        try {
            await createMutation.mutateAsync(values);
        } catch {
            message.error("Failed to create navigator: " + (createMutation.error as Error)?.message);
        }
    };

    const handleReloadPrevious = useCallback(() => {
        router.back();
        reload();
    }, [router]);

    const updateMutation = useMutation({
        mutationFn: async ({ currentSelected, values }: { currentSelected: INavigator; values: Record<string, unknown> }) => {
            const res = await Api.put(`${ENDPOINTS.NAVIGATOR}/${currentSelected.id}`, { ...currentSelected, ...values });
            if (res.error) throw { error: res.error };
            return { currentSelected, values };
        },
        onSuccess: ({ currentSelected, values }) => {
            if (selectedId === currentSelected.id) {
                if (values.granularity != null) Storage.setGranularity(String(values.granularity));
                if (values.forecast_horizon != null) Storage.setHorizonIndex(Number(values.forecast_horizon));
                saveToStorage(values);
            }
            message.success(`Navigator '${currentSelected.name}' updated!`);
            queryClient.invalidateQueries({ queryKey: ['navigators'] });
        },
        onError: (err: { error?: Record<string, string[]> }) => {
            if (err?.error && showError(err.error)) return;
            message.error('Failed to update navigator information. Please try again');
        },
    });

    const handleUpdate = useCallback(async (values) => {
        const currentSelected = navigators.find(nav => nav.id === activedId);
        if (currentSelected) {
            try {
                await updateMutation.mutateAsync({ currentSelected, values });
            } catch {
                message.error("Failed to save navigator: " + (updateMutation.error as Error)?.message);
                throw updateMutation.error;
            }
        }
    }, [navigators, activedId, selectedId, updateMutation]);

    const handleDelete = useCallback((id: number, name: string) => {
        setVisibleDelete((prev) => ({ ...prev, visible: true, id, name }));
    }, []);

    const treeSelectionMutation = useMutation({
        mutationFn: async (data: { id?: number; nav_type?: string; branches?: string[] }) => {
            const res = await Api.put(`${ENDPOINTS.NAVIGATOR}/${data?.id}`, { is_selected: true });
            if (res.error) throw { error: res.error };
            return data;
        },
        onSuccess: (data) => {
            const navType = (data?.nav_type || NavType.DEMAND) as NavType;
            Storage.setSelectedTreeItemId(data?.id, navType);
            const branches = data?.branches ? [...data.branches, 'item'] : ['item'];
            Storage.setSelectedTreeItemBranches(branches);
            saveToStorage(data);
            Storage.remove(keys.TREE_SELECTION_KEY);
            Storage.remove(keys.SELECTED_TREE_KEY);
            Storage.remove(keys.EXPANDED_TREE_KEY);
            setSelectedId(data.id!);
            setActivedId(data.id!);
            handleReloadPrevious();
        },
        onError: (err: { error?: Record<string, string[]> }) => {
            if (err?.error && showError(err.error)) return;
            message.error('Failed to update user information. Please try again');
        },
    });

    const handleTreeSelection = useCallback(async (data) => {
        setPerformingSelection(true);
        try {
            await treeSelectionMutation.mutateAsync(data);
        } finally {
            setPerformingSelection(false);
        }
    }, [treeSelectionMutation]);

    const deleteMutation = useMutation({
        mutationFn: async (id: number) => {
            const res = await Api.delete(`${ENDPOINTS.NAVIGATOR}/${id}`);
            if (res.error) throw { error: res.error };
            return id;
        },
        onSuccess: (id) => {
            message.success('Navigator deleted Successfully');
            const deletedNavigator = navigators.find(nav => nav.id === id);
            if (selectedId === id) {
                const navType = deletedNavigator?.nav_type || NavType.DEMAND;
                Storage.setSelectedTreeItemId(null, navType);
                setSelectedId(null);
            }
            if (activedId === id) {
                const remaining = navigators.filter(nav => nav.id !== id);
                setActivedId(remaining.length > 0 ? remaining[0].id : null);
            }
            queryClient.invalidateQueries({ queryKey: ['navigators'] });
            setVisibleDelete((prev) => ({ ...prev, visible: false, id: undefined, name: undefined }));
        },
        onError: (err: { error?: Record<string, string[]> }) => {
            if (err?.error && showError(err.error)) return;
            message.error('Failed to delete navigator. Please try again');
        },
    });

    const formatGranularityLabel = (g: string) => {
        const x = String(g).toLowerCase();
        if (x === 'daily' || x === 'd') return 'Days';
        if (x === 'weekly' || x === 'w') return 'Weeks';
        if (x === 'monthly' || x === 'm') return 'Months';
        return g;
    };

    const formatPeriodLabel = (amount: number, unit?: 'd' | 'w' | 'm') => {
        const u = unit ?? 'd';
        const suffix = u === 'd' ? 'days' : u === 'w' ? 'weeks' : 'months';
        return `${amount} ${suffix}`;
    };

    const createForecastSettingMutation = useMutation({
        mutationFn: async (values: { navigator_id: number } & Omit<ForecastNavigatorSetting, 'id' | 'horizonUnit' | 'historyUnit'>) => {
            const res = await Api.post(ENDPOINTS.SETTINGS, values);
            if (res.error) throw { error: res.error };
            return res.data;
        },
        onSuccess: (_data, variables) => {
            message.success('Forecast navigator setting created successfully');
            forecastForm.resetFields();
            setShowCreateForecastNavigator(false);
            queryClient.invalidateQueries({ queryKey: ['forecast-settings', variables.navigator_id] });
        },
        onError: (err: { error?: Record<string, string[]> }) => {
            if (err?.error && showError(err.error)) return;
            message.error('Failed to create forecast navigator setting. Please try again');
        },
    });

    const selected = useMemo(() => {
        return navigators.find(nav => nav.id === activedId);
    }, [navigators, activedId]);

    // Memoize the navigator object to prevent unnecessary re-renders
    const memoizedNavigator = useMemo(() => {
        return selected;
    }, [selected?.id, selected?.name, selected?.nav_type, selected?.has_data, selected?.is_selected]);

    // Check if this navigator is selected based on its nav_type
    const getSelectedIdForNavType = useCallback((navType: NavType) => {
        const raw = Storage.getSelectedTreeItemId(navType);
        if (raw == null || raw === '') return null;
        const n = typeof raw === 'number' ? raw : parseInt(String(raw), 10);
        return Number.isFinite(n) ? n : null;
    }, []);

    const isSelected = useMemo(() => {
        if (!selected) return false;
        if (selected.is_selected) return true;
        const navType = selected.nav_type || NavType.DEMAND;
        const typeSelectedId = getSelectedIdForNavType(navType);
        return typeSelectedId != null && typeSelectedId === selected.id;
    }, [selected, getSelectedIdForNavType]);

    if (loading) {
        return (<SidebarAndFormShimmer />);
    }

    const defaultNavigator: INavigator = {
        id: 0,
        name: '',
        granularity: 'd',
        forecast_horizon: 30,
        history_depth: 10,
        forecast_branch: null,
        has_data: false,
        branches: [],
    };

    type DialogDeleteTreeProps = {
        visible: boolean
        id?: number
        name?: string
        onConfirm: (id: number) => void
        performing: boolean
    }

    const DialogDeleteTree = ({ visible, id, name, onConfirm, performing }: DialogDeleteTreeProps) => {
        return (
            <SimpleDialog width={400} visible={visible} onCancel={() => setVisibleDelete((prev) => ({ ...prev, visible: false, id: undefined, name: undefined }))}>
                <h3 className='font-bold'>Delete navigator</h3>

                <div className="flex-col items-start">
                    <span>You are going to delete the <span className="font-bold text-primary">{name}</span> Navigator</span>
                    <span>Please note that, this action is <span className="font-bold text-primary">irreversible</span>.</span>
                    <h3 className="mt-3">Those data will be deleted:</h3>
                    <span className="font-bold text-primary">1. Navigator data</span>
                    <span className="font-bold text-primary">2. Actuals</span>
                    <span className="font-bold text-primary">3. Forecast</span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-5">
                    <Button
                        type="dashed"
                        disabled={performing}
                        onClick={() => setVisibleDelete((prev) => ({ ...prev, visible: false, id: undefined, name: undefined }))}
                        className="rounded-md w-full btn-height px-3"
                    >
                        Cancel
                    </Button>
                    <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                        <Button
                            htmlType="submit"
                            type="primary"
                            disabled={performing}
                            loading={performing}
                            onClick={() => id != null && onConfirm(id)}
                            className="rounded-md w-full btn-height px-3 ml-3"
                        >
                            Confirm
                        </Button>
                    </RestrictedTo>
                </div>
            </SimpleDialog>
        );
    };

    const EmptyState = () => {
        return (
            <div className="w-full p-5 card rounded-md flex flex-col items-center justify-center">
                <h3 className="text-xl font-semibold mb-4">No Navigators Found</h3>
                <p className="text-gray-600 mb-6 text-center">
                    You haven&apos;t created any navigators yet. Create your first navigator to get started.
                </p>
                <Button
                    type="primary"
                    onClick={() => setShowCreateNavigator(true)}
                    icon={<MergeOutlined />}
                >
                    Create Your First Navigator
                </Button>
            </div>
        );
    };

    const NavigatorList = () => {
        return (
            <>
                {showCreateNavigator ? (
                    <div className="w-full">
                        <NavigatorForm
                            navigator={defaultNavigator}
                            onSave={async (values) => {
                                await handleCreate(values);
                                setShowCreateNavigator(false);
                            }}
                            showCreateNavigator={showCreateNavigator}
                            onCancel={() => setShowCreateNavigator(false)}
                            selected={false}
                        />
                    </div>
                ) : (
                    <>
                        <SettingsMenu
                            activedId={activedId}
                            setActivedId={setActivedId}
                            selectedId={selectedId}
                            navigators={navigators}
                            getSelectedIdForNavType={getSelectedIdForNavType}
                        />
                        <div className="account-settings-content">
                            {memoizedNavigator && activedId != null && (
                                <>
                                    <NavigatorForm
                                        navigator={memoizedNavigator}
                                        onSave={handleUpdate}
                                        onSelect={handleTreeSelection}
                                        onDelete={handleDelete}
                                        selected={isSelected || false}
                                        has_data={memoizedNavigator?.has_data}
                                        performingSelection={performingSelection}
                                    />
                                    <div className="w-full">
                                        {showCreateForecastNavigator ? (
                                            <ForecastNavigatorAddForm />
                                        ) : loadingForecastSettings ? (
                                            <FormShimmer />
                                        ) : forecastSettings.length === 0 ? (
                                            <ForecastNavigatorEmptyState />
                                        ) : (
                                            <ForecastNavigatorList />
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                        <DialogDeleteTree
                            visible={visibleDelete.visible}
                            id={visibleDelete?.id}
                            name={visibleDelete?.name}
                            onConfirm={(id) => deleteMutation.mutate(id)}
                            performing={deleteMutation.isPending}
                        />
                    </>
                )}
            </>
        );
    };

    const ForecastNavigatorEmptyState = () => (
        <div className="settings-card">
            <div className="flex flex-col items-center justify-center p-4">
                <h3 className="text-lg font-semibold">No Forecast Navigator Yet</h3>
                <p className="text-gray-600 text-center max-w-md">
                    {activeNavigator?.name
                        ? `There is no forecast configuration for "${activeNavigator.name}" yet. Add one to set level, granularity, horizon, and history for this navigator.`
                        : 'Add a forecast navigator setting to define level, granularity, horizon, and history.'}
                </p>
                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    <div>
                        <Button
                            type="primary"
                            onClick={() => setShowCreateForecastNavigator(true)}
                        >
                            Add Forecast Navigator
                        </Button>
                    </div>
                </RestrictedTo>
            </div>
        </div>
    );

    const ForecastNavigatorAddForm = () => {
        const selectedForecastGranularity = Form.useWatch('forecast_granularity', forecastForm);

        return (
            <div className="settings-card">
                <div className="settings-card-header" style={{ padding: '16px 24px' }}>
                    <div>
                        <h3>Add Forecast Navigator</h3>
                        {activeNavigator?.name ? (
                            <p className="text-sm text-gray-500 mt-1 mb-0">
                                Will be saved for <span className="font-medium text-gray-700">{activeNavigator.name}</span>
                            </p>
                        ) : null}
                    </div>
                </div>
                <div className="settings-card-body">
                    <Form
                        form={forecastForm}
                        layout="vertical"
                        initialValues={{ forecast_granularity: 'daily', horizon: 1, history: 1 }}
                        onFinish={(values) => {
                            if (selectedNavigatorIdForSettings == null) return;
                            const payload = {
                                navigator_id: selectedNavigatorIdForSettings,
                                forecast_level: values.forecast_level,
                                forecast_granularity: values.forecast_granularity as ForecastGranularity,
                                horizon: values.horizon,
                                history: values.history,
                            };
                            createForecastSettingMutation.mutate(payload);
                        }}
                    >
                        <Form.Item label="Navigator">
                            <Input readOnly value={activeNavigator?.name ?? ''} />
                        </Form.Item>
                        <div className="info-grid">
                            <Form.Item
                                label="Forecast Level"
                                name="forecast_level"
                                rules={[{ required: true, message: 'Please select a forecast level' }]}
                            >
                                <Select
                                    options={forecastLevelOptions}
                                    placeholder="Select from navigator branches"
                                    showSearch
                                    optionLabelProp="value"
                                    optionFilterProp="label"
                                    filterOption={(input, option: any) => {
                                        if (option?.options) {
                                            return option.options.some((opt: any) =>
                                                String(opt?.label ?? '').toLowerCase().includes(input.toLowerCase()) ||
                                                String(opt?.value ?? '').toLowerCase().includes(input.toLowerCase())
                                            );
                                        }
                                        return String(option?.label ?? '').toLowerCase().includes(input.toLowerCase()) ||
                                            String(option?.value ?? '').toLowerCase().includes(input.toLowerCase());
                                    }}
                                />
                            </Form.Item>
                            <Form.Item
                                label="Granularity"
                                name="forecast_granularity"
                                rules={[{ required: true, message: 'Please select a granularity' }]}
                            >
                                <Radio.Group
                                    options={[
                                        { value: 'daily', label: 'Days' },
                                        { value: 'weekly', label: 'Weeks' },
                                        { value: 'monthly', label: 'Months' },
                                    ]}
                                    optionType="button"
                                    buttonStyle="outline"
                                    className="rounded-radio-group"
                                    style={{ width: '100%' }}
                                />
                            </Form.Item>
                        </div>


                        <div className="info-grid">
                            <Form.Item
                                label="Horizon"
                                tooltip="Horizon period. Must be at least 1."
                                required
                            >
                                <Row gutter={8} align="middle">
                                    <Col span={12}>
                                        <Form.Item
                                            name="horizon"
                                            noStyle
                                            rules={[
                                                { required: true, message: 'Please enter horizon' },
                                                { type: 'number', min: 1, message: 'Horizon must be at least 1' },
                                            ]}
                                        >
                                            <InputNumber min={1} className="w-full" />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Radio.Group
                                            options={[
                                                { value: 'daily', label: 'Days' },
                                                { value: 'weekly', label: 'Weeks' },
                                                { value: 'monthly', label: 'Months' },
                                            ]}
                                            optionType="button"
                                            buttonStyle="outline"
                                            className="rounded-radio-group"
                                            value={selectedForecastGranularity}
                                            onChange={(e) => forecastForm.setFieldValue('forecast_granularity', e.target.value)}
                                            style={{ width: '100%' }}
                                        />
                                    </Col>
                                </Row>
                            </Form.Item>
                            <Form.Item
                                label="History"
                                tooltip="History period. Must be at least 1."
                                required
                            >
                                <Row gutter={8} align="middle">
                                    <Col span={12}>
                                        <Form.Item
                                            name="history"
                                            noStyle
                                            rules={[
                                                { required: true, message: 'Please enter history' },
                                                { type: 'number', min: 1, message: 'History must be at least 1' },
                                            ]}
                                        >
                                            <InputNumber min={1} className="w-full" />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Radio.Group
                                            options={[
                                                { value: 'daily', label: 'Days' },
                                                { value: 'weekly', label: 'Weeks' },
                                                { value: 'monthly', label: 'Months' },
                                            ]}
                                            optionType="button"
                                            buttonStyle="outline"
                                            className="rounded-radio-group"
                                            value={selectedForecastGranularity}
                                            onChange={(e) => forecastForm.setFieldValue('forecast_granularity', e.target.value)}
                                            style={{ width: '100%' }}
                                        />
                                    </Col>
                                </Row>
                            </Form.Item>
                        </div>

                        <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                            <div className="flex justify-end gap-2">
                                <Button onClick={() => setShowCreateForecastNavigator(false)}>
                                    Cancel
                                </Button>
                                <Button
                                    type="primary"
                                    htmlType="submit"
                                    loading={createForecastSettingMutation.isPending}
                                >
                                    Save
                                </Button>
                            </div>
                        </RestrictedTo>
                    </Form>
                </div>
            </div>
        );
    };

    const ForecastNavigatorList = () => (
        <div className="account-settings-content">
            {forecastSettings.map((setting, index) => (
                <div key={setting.id !== 0 ? `id-${setting.id}` : `idx-${index}`} className="settings-card">
                    <div className="settings-card-header" style={{ padding: '12px 24px' }}>
                        <h3 className="mb-0">Forecast Navigator</h3>
                    </div>
                    <div className="settings-card-body">
                        <div className="info-grid">
                            <div>
                                <p className="text-sm text-gray-500 mb-1">Forecast Level</p>
                                <p>{setting.forecast_level ?? 'Not set'}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 mb-1">Granularity</p>
                                <p>{formatGranularityLabel(setting.forecast_granularity)}</p>
                            </div>
                        </div>
                        <div className="info-grid">
                            <div>
                                <p className="text-sm text-gray-500 mb-1">Horizon</p>
                                <p>{formatPeriodLabel(setting.horizon, setting.horizonUnit)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 mb-1">History</p>
                                <p>{formatPeriodLabel(setting.history, setting.historyUnit)}</p>
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <div className="w-full flex flex-col items-center justify-center navigator-settings-container mt-5">
            <div className="flex md:flex-col sm:flex-row justify-between items-start sm:items-center w-full gap-4">
                <h1 className="text-lg font-bold letter-28 title">Navigator Settings</h1>
                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    <Button
                        type="primary"
                        onClick={() => setShowCreateNavigator(true)}
                        icon={<PlusOutlined />}
                        className="md:w-full sm:w-auto"
                    >
                        Add Navigator
                    </Button>
                </RestrictedTo>
            </div>
            <div className="account-settings-container w-full mt-3">
                {navigators.length === 0 && !showCreateNavigator ? (
                    <EmptyState />
                ) : (
                    <NavigatorList />
                )}
            </div>
        </div>
    );
};