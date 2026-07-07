import React, { useEffect, useState } from 'react';
import {
    Avatar,
    Button,
    Form,
    Input,
    message,
    Progress,
    Select,
    Upload,
} from 'antd';
import { HiPlus, HiOutlinePencil } from 'react-icons/hi';
import { useRecoilState } from 'recoil';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UploadFile } from 'antd/lib/upload/interface';
import axios from 'axios';
import ModalWrapper from 'components/ModalWrapper';
import { TAny } from 'lib/typings';
import { UsersState } from 'lib/bloc/atoms';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { mutateFromApi } from 'lib/queryFetcher';
import DropdownArrow from 'components/drawables/DropdownArrow';

const CreateUser = () => {
    const [form] = Form.useForm();
    const queryClient = useQueryClient();
    const [{ isCreate, isEdit, currentUser }, setCreateModal] = useRecoilState(UsersState);

    const onClose = () => {
        setCreateModal((currVal) => ({
            ...currVal,
            isCreate: false,
            isEdit: false,
        }));
    };

    const [fileList, setFileList] = useState<UploadFile<TAny>[]>([]);
    const [preview, setPreview] = useState<string | undefined>();

    const [performing, setPerforming] = useState(false);
    const [upload, setUpload] = useState({
        uploading: false,
        progress: 0,
    });

    const createUserMutation = useMutation({
        mutationFn: async ({ values, profileImage }: { values: TAny; profileImage?: string | null }) => {
            const body = { ...values };
            if (profileImage) body.profile_image = profileImage;
            if (body.role?.length > 2) body.role = USER_ROLES[body.role]?.value ?? body.role;
            return mutateFromApi(Api.post(ENDPOINTS.USERS, body));
        },
        onSuccess: () => {
            message.success('User was successfully added!');
            form.resetFields();
            onClose();
        },
        onError: (err) => {
            message.error(err instanceof Error ? err.message : 'Failed to add the user. Please try again');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        },
    });

    const updateUserMutation = useMutation({
        mutationFn: async ({ values, profileImage, userId }: { values: TAny; profileImage?: string | null; userId: string }) => {
            const body = { ...values };
            if (profileImage) body.profile_image = profileImage;
            if (body.role?.length > 2) body.role = USER_ROLES[body.role]?.value ?? body.role;
            return mutateFromApi(Api.put(`${ENDPOINTS.USERS}/${userId}`, body));
        },
        onSuccess: () => {
            message.success('User information successfully updated!');
            form.resetFields();
            onClose();
        },
        onError: (err) => {
            message.error(err instanceof Error ? err.message : 'Failed to update user information. Please try again');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        },
    });

    const initialValues = isEdit
        ? {
            firstName: currentUser?.info?.firstName,
            lastName: currentUser?.info?.lastName,
            role: currentUser?.role,
            email: currentUser.email,
        }
        : {};

    useEffect(() => {
        if (currentUser?.info?.avatarUrl && isEdit) {
            setPreview(currentUser.info.avatarUrl);
        }
    }, [currentUser?.info?.avatarUrl, isEdit]);

    useEffect(() => {
        if (currentUser && Object.keys(currentUser) && isCreate) {
            form?.resetFields();
            setPreview(undefined);
        }

        if (isEdit) {
            form.setFieldsValue({
                first_name: currentUser?.info?.firstName,
                last_name: currentUser?.info?.lastName,
                role: currentUser?.role,
                email: currentUser.email,
            });
        }
    }, [currentUser, form, isCreate, isEdit]);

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

        try {
            if (isEdit && currentUser?.key) {
                await updateUserMutation.mutateAsync({ values, profileImage, userId: currentUser.key });
            } else if (isCreate) {
                await createUserMutation.mutateAsync({ values, profileImage });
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
        <ModalWrapper
            width={440}
            open={isCreate || isEdit}
            onDelete={onClose}
        >
            <h3>{isCreate ? 'Add New User' : 'Edit Information'}</h3>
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
                            {
                                required: true,
                                message: "Please input user's First name!",
                            },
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
                            {
                                required: true,
                                message: "Please input user's Last name!",
                            },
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
                    required={isCreate}
                    tooltip={isCreate ? 'Password is required' : null}
                    name="password"
                    className="w-full"
                    hasFeedback
                    rules={[
                        {
                            required: isCreate,
                            message: "Please input user's Password!",
                        },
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
                        {
                            type: 'email',
                            message: 'The input is not valid E-mail!',
                        },
                        {
                            required: true,
                            message: "Please input user's E-mail!",
                        },
                    ]}
                >
                    <Input
                        type="email"
                        placeholder="Email"
                        className="border-w-2 rounded-sm p-1"
                    />
                </Form.Item>

                <Form.Item
                    label="Role"
                    name="role"
                    required
                    hasFeedback
                    rules={[
                        { required: true, message: "Please select user's role!" },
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

                {upload.uploading && <Progress percent={upload.progress} />}

                <Button
                    htmlType="submit"
                    type="primary"
                    className="rounded-md w-full btn-height px-3 mr-2"
                    disabled={performing}
                    loading={performing}
                >
                    {isCreate ? 'Add User' : 'Save Changes'}
                </Button>
            </Form>
        </ModalWrapper>
    );
};

export default CreateUser;
