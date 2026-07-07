import { Button, Form, Input, message } from "antd";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import { InfoRow, InfoItem } from "./InfoRow";
import { ProfileSettingsCard } from "./ProfileSettingsCard";

export const PersonalInfoCard = ({ user, onUserUpdate }) => {
    const queryClient = useQueryClient();
    const [isEditing, setIsEditing] = useState(false);
    const [form] = Form.useForm();

    const updateProfileMutation = useMutation({
        mutationFn: (values: { first_name?: string; last_name?: string; email?: string }) =>
            Api.put(`${ENDPOINTS.USERS}/${user.id}`, values).then((res) => { if (res.error) throw res.error; return values; }),
        onSuccess: (values) => {
            message.success('Profile information updated!');
            onUserUpdate({ ...user, ...values });
            setIsEditing(false);
            queryClient.invalidateQueries({ queryKey: ['user', user.id] });
        },
        onError: () => message.error("Failed to update profile. Please try again."),
    });
    const loading = updateProfileMutation.isPending;

    const handleEdit = () => {
        setIsEditing(true);
        form.setFieldsValue({
            first_name: user?.first_name,
            last_name: user?.last_name,
            email: user?.email,
        });
    };

    const handleCancel = () => {
        setIsEditing(false);
        form.resetFields();
    };

    const handleSave = (values) => updateProfileMutation.mutate(values);

    return (
        <ProfileSettingsCard title="Personal information" onEdit={!isEditing ? handleEdit : undefined}>
            {isEditing ? (
                <Form form={form} layout="vertical" onFinish={handleSave}>
                    <InfoRow>
                        <Form.Item
                            label="First Name"
                            name="first_name"
                            rules={[{ required: true, message: 'Please input your first name!' }]}
                        >
                            <Input placeholder="Enter first name" />
                        </Form.Item>
                        <Form.Item
                            label="Last Name"
                            name="last_name"
                            rules={[{ required: true, message: 'Please input your last name!' }]}
                        >
                            <Input placeholder="Enter last name" />
                        </Form.Item>
                    </InfoRow>
                    <Form.Item
                        label="Email Address"
                        name="email"
                        rules={[{ required: true, type: 'email', message: 'Please input a valid email!' }]}
                    >
                        <Input placeholder="Enter email address" />
                    </Form.Item>
                    <div className="flex justify-end gap-2 mt-4">
                        <Button onClick={handleCancel} disabled={loading}>Cancel</Button>
                        <Button type="primary" htmlType="submit" loading={loading}>Save Changes</Button>
                    </div>
                </Form>
            ) : (
                <>
                    <InfoRow>
                        <InfoItem label="First Name" value={user?.first_name} />
                        <InfoItem label="Last Name" value={user?.last_name} />
                    </InfoRow>
                    <InfoItem label="Email address" value={user?.email} />
                </>
            )}
        </ProfileSettingsCard>
    );
};
