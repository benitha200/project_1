import React from "react";
import { Button, Form, Input, Select, message, Radio } from "antd";
import { useEffect, useState, useRef, memo, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import TextArea from "antd/es/input/TextArea";
import { INavigator, NavType } from "lib/typings";
import RestrictedTo from "components/RestrictedTo";
import { USER_ROLES } from "lib/utils/helpers/constants";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import { queryFromApi } from "lib/queryFetcher";
import { SettingsCard } from "./SettingsCard";

const InfoRow = ({ children }) => (
    <div className="info-grid">{children}</div>
);

type NavigatorFormProps = {
    navigator: INavigator;
    onSave?: (values: INavigator) => void;
    onSelect?: (data: INavigator) => void;
    onDelete?: (id: number, name: string) => void;
    onCancel?: () => void;
    showCreateNavigator?: boolean;
    selected: boolean;
    has_data?: boolean;
    performingSelection?: boolean;
}
const NavigatorFormComponent = ({ navigator, onSave, onSelect, onDelete, onCancel, selected, showCreateNavigator, performingSelection = false, has_data: _has_data = false }: NavigatorFormProps) => {
    const [form] = Form.useForm();
    const [isDirty, setIsDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [forceBorderless, setForceBorderless] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [navType, setNavType] = useState<NavType>(navigator?.nav_type || NavType.DEMAND); // Default to demand

    const computeBranches = (nav) => {
        if (!nav) return [];
        if (nav.branches && nav.branches.length) return nav.branches;
        if (nav.attributes && nav.entity_types && nav.attributes.length === nav.entity_types.length) {
            return nav.attributes.map((attr: string, idx: number) => {
                const entity = (nav.entity_types[idx] || '').toString().toLowerCase();
                return entity && attr ? `${entity}.${attr}` : attr;
            }).filter(Boolean);
        }
        return [];
    };

    // Track previous navigator ID to prevent unnecessary resets
    const prevNavigatorIdRef = useRef<number | null>(null);
    
    useEffect(() => {
        // Only reset form if navigator ID actually changed
        if (prevNavigatorIdRef.current !== navigator?.id) {
            const branches = computeBranches(navigator);
            form.setFieldsValue({ ...navigator, nav_type: navigator?.nav_type || NavType.DEMAND, branches });
            setNavType(navigator?.nav_type || NavType.DEMAND);
            setIsDirty(false);
            prevNavigatorIdRef.current = navigator?.id || null;
        }
    }, [navigator?.id, form]);

    const { data: rawAttrs, isLoading: loadingAttributes, isError: attrsError } = useQuery({
        queryKey: ['nav-attributes-form', navType],
        queryFn: () => queryFromApi<Record<string, string[]> | { data: Record<string, string[]> }>(
            Api.get(`${ENDPOINTS.NAV_ATTRIBUTES}?nav_type=${navType}`)
        ),
        enabled: !!(showCreateNavigator || navigator?.id),
    });

    const attrsMap = useMemo(() => {
        const raw = rawAttrs;
        if (typeof raw?.data === 'object' && raw.data != null) return raw.data;
        return (raw && typeof raw === 'object' ? raw : {}) as Record<string, string[]>;
    }, [rawAttrs]);

    const branchOptions = useMemo(() => {
        if (!attrsMap || Object.keys(attrsMap).length === 0) return [];
        const grouped: Array<{ label: React.ReactNode; title: string; options: Array<{ label: React.ReactNode; value: string }> }> = [];
        Object.keys(attrsMap).forEach((entity) => {
            const attributes: string[] = attrsMap[entity] || [];
            const entityLabel = entity.charAt(0).toUpperCase() + entity.slice(1);
            grouped.push({
                label: <span>{entityLabel}</span>,
                title: entityLabel,
                options: attributes.map((attr) => ({ label: <span>{attr}</span>, value: `${entity}.${attr}` })),
            });
        });
        return grouped;
    }, [attrsMap]);

    useEffect(() => {
        if (attrsError) message.error('Failed to fetch navigation attributes');
        else if (rawAttrs != null && Object.keys(attrsMap).length === 0) message.warning('No navigation attributes available');
    }, [attrsError, rawAttrs, attrsMap]);

    // Watch granularity value
    const getVariant = () => {
        if (showCreateNavigator) return 'outlined';
        if (forceBorderless) return 'borderless';
        if (isEditing) return 'outlined';
        return 'borderless';
    };

    const handleNavTypeChange = (e) => {
        const newNavType = e.target.value;
        setNavType(newNavType);
        form.setFieldValue('nav_type', newNavType);
        // Clear branches when nav type changes
        form.setFieldValue('branches', []);
    };

    const handleValuesChange = (changedValues, allValues) => {
        setIsDirty(JSON.stringify(allValues) !== JSON.stringify(navigator));
        setIsEditing(true);
        setForceBorderless(false);
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const values = await form.validateFields();

            // Build attributes and entity_types arrays based on selected branches (order matters)
            const branches: string[] = values.branches || [];
            const attributes: string[] = [];
            const entity_types: string[] = [];

            branches.forEach((branch) => {
                const [entityRaw, attributeRaw] = branch.split('.');
                const attr = attributeRaw || entityRaw || branch;
                const entity = entityRaw
                    ? entityRaw.toLowerCase()
                    : '';
                attributes.push(attr);
                entity_types.push(entity);
            });

            const payload = {
                ...values,
                nav_type: navType,
                attributes,
                entity_types,
            };

            // Do not send branches in the payload
            delete (payload as any).branches;

            await onSave?.(payload as INavigator);
            setIsDirty(false);
            setForceBorderless(true);
            setIsEditing(false);
        } finally {
            setSaving(false);
        }
    };

    // Custom tag render for branches: only show 'x' when editing
    const customTagRender = (props) => {
        const { value, closable, onClose } = props;
        // Keep context on the chip: show Entity.Attribute using the value
        const tagText = value;
        return (
            <span
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: 'var(--bg-primary)',
                    borderRadius: 4,
                    padding: '0 8px',
                    marginRight: 4,
                    marginBottom: 2,
                    fontSize: 14,
                    height: 24,
                }}
            >
                {tagText}
                {isEditing && closable && (
                    <span
                        style={{ marginLeft: 4, cursor: 'pointer' }}
                        onClick={onClose}
                    >
                        ×
                    </span>
                )}
            </span>
        );
    };

    return (
        <SettingsCard
            title={showCreateNavigator ? 'Create Navigator' : `Navigator: ${navigator.name}`}
            data={navigator}
            selected={selected}
            onSelect={onSelect}
            onDelete={onDelete}
            onCancel={onCancel}
            showCreateNavigator={showCreateNavigator}
            performingSelection={performingSelection}
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSave}
                className="navigator-form"
                onValuesChange={handleValuesChange}
            >
                {showCreateNavigator && (
                   <Form.Item label="Navigator Type" required>
                        <Radio.Group
                            value={navType}
                            onChange={handleNavTypeChange}
                            buttonStyle="solid"
                            style={{ display: 'inline-flex', width: '49%' }}
                        >
                            <Radio.Button value="demand" style={{ flex: 1, minWidth: 150, textAlign: 'center' }}>
                                Demand
                            </Radio.Button>
                            <Radio.Button value="supply" style={{ flex: 1, minWidth: 150, textAlign: 'center' }}>
                                Supply
                            </Radio.Button>
                        </Radio.Group>
                    </Form.Item> 
                )}
                <InfoRow>
                    <Form.Item label="Name" name="name" rules={[{ required: true }]}>
                        <Input variant={getVariant()} />
                    </Form.Item>

                    <Form.Item label="Description" name="description" rules={[{ required: false }]}>
                        <TextArea rows={1} variant={getVariant()} />
                    </Form.Item>
                </InfoRow>

                <Form.Item label="Branches" name="branches" rules={[{ required: true }]}>
                    <Select
                        mode="multiple"
                        options={branchOptions}
                        placeholder={loadingAttributes ? "Loading branches..." : "Select branches"}
                        variant={getVariant()}
                        tagRender={customTagRender}
                        loading={loadingAttributes}
                        disabled={loadingAttributes}
                        showSearch
                        filterOption={(input, option: any) => {
                            // Handle grouped options filtering
                            if (option?.options) {
                                return option.options.some((opt: any) =>
                                    (opt.label as string)?.toLowerCase().includes(input.toLowerCase()) ||
                                    opt.value.toLowerCase().includes(input.toLowerCase())
                                );
                            }
                            return (option?.label as string)?.toLowerCase().includes(input.toLowerCase()) ||
                                (option?.value as string)?.toLowerCase().includes(input.toLowerCase());
                        }}
                    />
                </Form.Item>

                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    <div className="flex justify-end gap-2 mt-4">
                        {(saving || isDirty) && (
                            <Button
                                type="primary"
                                onClick={handleSave}
                                loading={saving}
                                disabled={saving || !isDirty}
                            >
                                Save
                            </Button>
                        )}
                    </div>
                </RestrictedTo>
            </Form>
        </SettingsCard>
    );
};

export const NavigatorForm = memo(NavigatorFormComponent, (prevProps, nextProps) => {
    // Return true if props are equal (skip re-render), false if different (re-render)
    // Only re-render if navigator ID changed or other important props changed
    const propsEqual = (
        prevProps.navigator?.id === nextProps.navigator?.id &&
        prevProps.selected === nextProps.selected &&
        prevProps.performingSelection === nextProps.performingSelection &&
        prevProps.showCreateNavigator === nextProps.showCreateNavigator &&
        prevProps.has_data === nextProps.has_data &&
        prevProps.navigator?.name === nextProps.navigator?.name &&
        prevProps.navigator?.nav_type === nextProps.navigator?.nav_type &&
        prevProps.navigator?.is_selected === nextProps.navigator?.is_selected
    );
    return propsEqual;
});