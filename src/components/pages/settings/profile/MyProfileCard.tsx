import { UserOutlined } from "@ant-design/icons";
import { Avatar, Button, Spin, Upload } from "antd";
import { HiOutlinePencil } from "react-icons/hi";

export const MyProfileCard = ({ user, uploadProps, uploading, previewImage }) => (
    <div className="settings-card my-profile-card">
        <div className="profile-header">
            <Spin spinning={uploading} tip="Uploading...">
                <div className="profile-avatar-container">
                    <Avatar size={80} icon={<UserOutlined />} src={previewImage || user?.profile_image} />
                    <Upload {...uploadProps}>
                        <Button shape="circle" icon={<HiOutlinePencil />} className="avatar-edit-button" />
                    </Upload>
                </div>
            </Spin>
            <div className="profile-info">
                <h4>{`${user?.first_name || ''} ${user?.last_name || ''}`}</h4>
                <p>{user?.role}</p>
            </div>
        </div>
    </div>
);