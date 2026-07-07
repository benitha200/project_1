import React from "react";
import { CheckCircleOutlined, DeleteOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { HiCheckCircle } from "react-icons/hi";
import RestrictedTo from "components/RestrictedTo";
import { INavigator } from "lib/typings";
import { USER_ROLES } from "lib/utils/helpers/constants";

type SettingsCardProps = {
    title: string;
    data: INavigator;
    children: React.ReactNode;
    selected: boolean;
    onSelect?: (data: INavigator) => void;
    onDelete?: (id: number, name: string) => void;
    onCancel?: () => void;
    showCreateNavigator?: boolean;
    performingSelection?: boolean;
}

export const SettingsCard = ({ title, data, children, selected = false, onSelect, onDelete, onCancel, showCreateNavigator, performingSelection = false }: SettingsCardProps) => (
    <div className="settings-card">
        <div className="settings-card-header">
            <div className="flex flex-row items-center justify-center gap-1">
                <h3>{title}</h3>
                {selected && (<HiCheckCircle size={24} style={{ color: '#1890ff' }} />)}
            </div>
            <div className="flex items-center gap-1">
                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    {!showCreateNavigator && !selected && (
                        <Button
                            type="default"
                            onClick={() => onSelect?.(data)}
                            icon={<CheckCircleOutlined />}
                            loading={performingSelection}
                            disabled={performingSelection}
                        >
                            <span>Select</span>
                        </Button>
                    )}
                </RestrictedTo>

                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    {onDelete && (
                        <Button
                            type="default"
                            danger
                            ghost
                            icon={<DeleteOutlined style={{ color: '#dd1313' }} />}
                            onClick={() => onDelete(data.id, data.name)}
                        >
                        </Button>
                    )}
                </RestrictedTo>

                {onCancel && (
                    <Button
                        onClick={onCancel}>
                        Cancel
                    </Button>
                )}
            </div>
        </div>
        <div className="settings-card-body">{children}</div>
    </div>
);