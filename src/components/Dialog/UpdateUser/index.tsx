import {
    Avatar,
    Button,
    Form,
    Input,
    Progress,
    Select,
    Upload,
    message
} from "antd";
import { HiOutlinePencil, HiPlus } from 'react-icons/hi';
import React, { useEffect, useState } from 'react';
import { useRecoilState } from 'recoil';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UploadFile } from 'antd/lib/upload/interface';
import axios from 'axios';
import Api from 'lib/Services';
import DropdownArrow from 'components/drawables/DropdownArrow';
import ENDPOINTS from 'lib/Services/endpoints';
import Storage from 'lib/utils/helpers/Storage';
import ModalWrapper from 'components/ModalWrapper';
import { TAny } from 'lib/typings';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import { UserState } from 'lib/bloc/atoms';
import { mutateFromApi } from 'lib/queryFetcher';
import keys from 'lib/utils/configs/keys';
import RestrictedTo from "components/RestrictedTo";

const DialogUpdateUser = () => {
    const [form] = Form.useForm();
    const queryClient = useQueryClient();
    const [{ isEdit, currentUser }, setCreateModal] = useRecoilState(UserState);

    const [fileList, setFileList] = useState<UploadFile<TAny>[]>([]);
    const [preview, setPreview] = useState<string | undefined>();

    const [performing, setPerforming] = useState(false);
    const [upload, setUpload] = useState({
        uploading: false,
        progress: 0,
    });

    const onClose = () => {
        setCreateModal((prev) => ({
            ...prev,
            isEdit: false,
        }));
        setTimeout(() => {
            window.location.reload();
        }, 100);
    };

    const updateUserMutation = useMutation({
        mutationFn: async ({ values, profileImage, userId }: { values: TAny; profileImage?: string | null; userId: string }) => {
            const body = { ...values };
            if (profileImage) body.profile_image = profileImage;
            if (body.role?.length > 2) body.role = USER_ROLES[body.role]?.value ?? body.role;
            return mutateFromApi(Api.put(`${ENDPOINTS.USERS}/${userId}`, body));
        },
        onSuccess: () => {
            message.success('User information successfully updated!');
            onClose();
        },
        onError: (err) => {
            message.error(err instanceof Error ? err.message : 'Failed to update user information. Please try again');
        },
        onSettled: () => {
            setPerforming(false);
            queryClient.invalidateQueries({ queryKey: ['user'] });
        },
    });

    const initialValues = {
        first_name: currentUser?.first_name,
        last_name: currentUser?.last_name,
        role: currentUser?.role,
        email: currentUser?.email,
    };

    useEffect(() => {
        if (currentUser?.profile_image && isEdit) {
            setPreview(currentUser?.profile_image);
        }
    }, [currentUser?.profile_image, isEdit]);

    useEffect(() => {
        if (isEdit) {
            form.setFieldsValue(initialValues);
        }
    }, [currentUser, form, isEdit]);

    const getUploadedFile = async (): Promise<string | null> => {
        if (!fileList.length) return null;

        try {
            const formData = new FormData();
            formData.set('file', fileList[0] as unknown as File);

            const config = {
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
                onUploadProgress: (progressEvent) => {
                    const { loaded, total } = progressEvent;
                    const percent = Math.floor((loaded * 100) / total);

                    if (percent <= 100) {
                        const progress = Math.floor((percent / 100) * 180);
                        setUpload({ ...upload, progress });
                    }
                },
            };

            setUpload({ ...upload, uploading: true });

            const response = await axios.post(
                ENDPOINTS.UPLOAD_IMAGE,
                formData,
                config,
            );

            if (response) {
                const { data } = response;

                if (data) {
                    const { savedFiles } = data;
                    setUpload({ ...upload, uploading: false });

                    return savedFiles.file;
                }

                setUpload({ progress: 0, uploading: false });
                message.warning(
                    'Something went wrong while uploading the file',
                );
            }
        } catch (error) {
            setUpload({ progress: 0, uploading: false });
            return null;
        }
        return null;
    };

    const onFinish = async (values: TAny) => {
        setPerforming(true);
        const profileImage = await getUploadedFile();
        const userId = Storage.get(keys.USER_ID);

        try {
            if (userId) {
                await updateUserMutation.mutateAsync({ values, profileImage, userId });
            }
        } finally {
            setPerforming(false);
        }
    };

    const uploadProps = {
        fileList,
        showUploadList: false,
        accept: ['image/png', 'image/jpeg', 'image/webp'].join(),
        beforeUpload: (file) => {
            if (file.size > 1024 * 1024) {
                message.warning(
                    'Image is too large, please upload an image of maximum 1MB',
                );
                return false;
            }
            setFileList([file]);

            setPreview(URL.createObjectURL(file));
            return false;
        },
    };

    return (
        <ModalWrapper width={440} open={isEdit} onDelete={onClose}>
            <h3>Edit Information</h3>
            <Form
                form={form}
                layout="vertical"
                requiredMark
                initialValues={initialValues}
                onFinish={onFinish}
            >
                <div className="flex justify-center mb-3 py-2">
                    {!preview && (
                        <Upload listType="picture-card" {...uploadProps}>
                            <HiPlus className="text-black-50" size="16px" />
                        </Upload>
                    )}

                    {preview && (
                        <div className="border rounded-md p-1 relative">
                            <Upload
                                className="change-profile-button border"
                                listType="picture"
                                {...uploadProps}
                            >
                                <HiOutlinePencil className="text-black-50" />
                            </Upload>
                            <Avatar
                                src={preview}
                                size={100}
                                shape="square"
                                className="rounded-md"
                            />
                        </div>
                    )}
                </div>

                <div className="flex justify-between">
                    <Form.Item
                        label="First Name"
                        required
                        tooltip="First Name is required"
                        name="first_name"
                        className="w-full"
                        hasFeedback
                        rules={[
                            { required: true, message: "Please input user's First name!" },
                        ]}
                        style={{ marginRight: '0.75rem' }}
                    >
                        <Input
                            placeholder="First Name"
                            className="border-w-2 rounded-sm p-1"
                        />
                    </Form.Item>
                    <Form.Item
                        label="Last Name"
                        required
                        tooltip="Last Name is required"
                        name="last_name"
                        className="w-full"
                        hasFeedback
                        rules={[
                            { required: true, message: "Please input user's Last name!" },
                        ]}
                    >
                        <Input
                            placeholder="Last Name"
                            className="border-w-2 rounded-sm p-1"
                        />
                    </Form.Item>
                </div>
                <Form.Item
                    label="Password"
                    required={false}
                    tooltip={null}
                    name="password"
                    className="w-full"
                    hasFeedback
                    rules={[
                        { required: false, message: "Please input user's Password!" },
                    ]}
                >
                    <Input.Password
                        autoComplete="off"
                        placeholder="Password"
                        className="border-w-2 rounded-sm p-1"
                    />
                </Form.Item>

                <Form.Item
                    label="Email"
                    name="email"
                    required
                    tooltip="Provide a valid email address"
                    hasFeedback
                    rules={[
                        { type: 'email', message: 'The input is not valid E-mail!' },
                        { required: true, message: "Please input user's E-mail!", },
                    ]}
                >
                    <Input
                        type="email"
                        placeholder="Email"
                        className="border-w-2 rounded-sm p-1"
                    />
                </Form.Item>

                <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
                    <Form.Item
                        label="Role"
                        name="role"
                        required
                        hasFeedback
                        rules={[
                            { required: false, message: "Please select user's role!" },
                        ]}
                    >
                        <Select
                            placeholder="Role"
                            className="border-w-2 select-options rounded-sm"
                            options={Object.values(USER_ROLES)}
                            // @ts-ignore
                            suffixIcon={DropdownArrow}
                        />
                    </Form.Item>
                </RestrictedTo>

                {upload.uploading && <Progress className='my-1' percent={upload.progress} />}

                <Button
                    htmlType="submit"
                    type="primary"
                    className="rounded-md w-full btn-height px-3 mr-2"
                    disabled={performing}
                    loading={performing}
                >
                    Save Changes
                </Button>
            </Form>
        </ModalWrapper>
    );
};

export default DialogUpdateUser;
