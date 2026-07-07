import { Button, Form, Input, message, Select } from "antd";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import { InfoItem } from "./InfoRow";
import { ProfileSettingsCard } from "./ProfileSettingsCard";

export const SecurityCard = ({ user, onUserUpdate }) => {
    const queryClient = useQueryClient();
    const [isEditing, setIsEditing] = useState(false);
    const [form] = Form.useForm();

    const updateSecurityMutation = useMutation({
        mutationFn: (payload: Record<string, unknown>) =>
            Api.put(`${ENDPOINTS.USERS}/${user.id}`, payload).then((res) => { if (res.error) throw res.error; return payload; }),
        onSuccess: (payload) => {
            message.success('Security information updated!');
            onUserUpdate({ ...user, ...payload });
            setIsEditing(false);
            queryClient.invalidateQueries({ queryKey: ['user', user.id] });
        },
        onError: () => message.error("Failed to update security details. Please try again."),
    });
    const loading = updateSecurityMutation.isPending;


    const handleEdit = () => {
        setIsEditing(true);
        form.setFieldsValue({
            role: user?.role,
        });
    };

    const handleCancel = () => {
        setIsEditing(false);
        form.resetFields();
    };

    const handleSave = (values) => {
        const payload = { ...values };
        if (!payload.password) {
            delete payload.password;
            delete payload.confirmPassword;
        }
        updateSecurityMutation.mutate(payload);
    };

    return (
        <ProfileSettingsCard title="Security" onEdit={!isEditing ? handleEdit : undefined}>
            {isEditing ? (
                <Form form={form} layout="vertical" onFinish={handleSave} initialValues={{ role: user?.role }}>
                    <Form.Item
                        label="New Password"
                        name="password"
                        rules={[{ min: 8, message: 'Password must be at least 8 characters' }]}
                    >
                        <Input.Password placeholder="Enter new password (optional)" />
                    </Form.Item>
                    <Form.Item
                        label="Confirm New Password"
                        name="confirmPassword"
                        dependencies={['password']}
                        hasFeedback
                        rules={[
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (!getFieldValue('password') || !value) {
                                        return Promise.resolve(); // Only validate if new password is entered
                                    }
                                    if (getFieldValue('password') === value) {
                                        return Promise.resolve();
                                    }
                                    return Promise.reject(new Error('The two passwords do not match!'));
                                },
                            }),
                        ]}
                    >
                        <Input.Password placeholder="Confirm new password" />
                    </Form.Item>
                    <Form.Item
                        label="Role"
                        name="role"
                        rules={[{ required: true, message: 'Please select a role!' }]}
                    >
                        <Select>
                            <Select.Option value="AD">Admin</Select.Option>
                            <Select.Option value="User">User</Select.Option>
                        </Select>
                    </Form.Item>
                    <div className="flex justify-end gap-2 mt-4">
                        <Button onClick={handleCancel} disabled={loading}>Cancel</Button>
                        <Button type="primary" htmlType="submit" loading={loading}>Save Changes</Button>
                    </div>
                </Form>
            ) : (
                <>
                    <InfoItem label="Password" value="••••••••" />
                    <InfoItem label="Role" value={user?.role} />
                </>
            )}
        </ProfileSettingsCard>
    );
};
