import { EditOutlined } from "@ant-design/icons";
import { Button } from "antd";

export const ProfileSettingsCard = ({ title, children, onEdit }) => (
    <div className="settings-card">
        <div className="settings-card-header">
            <h3>{title}</h3>
            {onEdit && <Button type="text" icon={<EditOutlined />} onClick={onEdit}>Edit</Button>}
        </div>
        <div className="settings-card-body">{children}</div>
    </div>
);