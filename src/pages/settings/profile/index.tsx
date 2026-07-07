import { Button, Upload, message } from "antd";
import React, { useEffect, useState } from "react";
import { useRecoilState } from "recoil";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { HiArrowLeft } from "react-icons/hi";
import { useRouter } from 'next/router';
import axios from 'axios';
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import Storage from "lib/utils/helpers/Storage";
import Scaffold from "components/Scaffold";
import SettingSideMenu from "components/SideMenus/SettingSideMenu";
import { UserState } from "lib/bloc/atoms";
import keys from "lib/utils/configs/keys";
import paths from "lib/routes/paths";
import { queryFromApi } from "lib/queryFetcher";

import { ProfilePageContent } from "components/pages/settings/profile/ProfilePageContent";

const SettingProfilePage = () => {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [{ currentUser }, setCreateModal] = useRecoilState(UserState);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const handleUserUpdate = (updatedUser: { id?: number; [k: string]: unknown }) => {
        setCreateModal(prev => ({ ...prev, currentUser: updatedUser }));
    };

    type ProfileImageVars = { userId: number; profile_image: string; currentUser?: { id?: number; [k: string]: unknown }; previewUrl?: string };
    const updateProfileImageMutation = useMutation({
        mutationFn: async (v: ProfileImageVars) => {
            const res = await Api.put(`${ENDPOINTS.USERS}/${v.userId}`, { profile_image: v.profile_image });
            if (res.error) throw new Error(res.error as string);
            return v.profile_image;
        },
        onSuccess: (profile_image, v) => {
            message.success('Profile picture updated!');
            if (v.currentUser) handleUserUpdate({ ...v.currentUser, profile_image });
            queryClient.invalidateQueries({ queryKey: ['user', v.userId] });
        },
        onError: () => message.error('Failed to update profile picture.'),
        onSettled: (_, __, v) => {
            if (v?.previewUrl) URL.revokeObjectURL(v.previewUrl);
            setPreviewImage(null);
        },
    });
    const uploading = updateProfileImageMutation.isPending;

    const userId = typeof window !== 'undefined' ? Storage.get(keys.USER_ID) : null;
    const { data, isError } = useQuery({
        queryKey: ['user', userId],
        queryFn: () => queryFromApi(Api.get(`${ENDPOINTS.USERS}/${userId}`)),
        enabled: !!userId,
    });

    useEffect(() => {
        if (data) {
            setCreateModal((prev) => ({ ...prev, currentUser: data }));
        }
    }, [data, setCreateModal]);

    useEffect(() => {
        if (isError) {
            message.error("Failed to fetch user data.");
        }
    }, [isError]);

    const uploadProps = {
        showUploadList: false,
        accept: 'image/png, image/jpeg, image/webp',
        beforeUpload: async (file: File) => {
            if (file.size > 1024 * 1024) {
                message.error('Image must be smaller than 1MB!');
                return Upload.LIST_IGNORE;
            }
            const previewUrl = URL.createObjectURL(file);
            setPreviewImage(previewUrl);
            try {
                const formData = new FormData();
                formData.set('file', file);
                const { data: uploadData } = await axios.post(ENDPOINTS.UPLOAD_IMAGE, formData);
                const profile_image = uploadData.savedFiles.file;
                if (currentUser?.id != null) updateProfileImageMutation.mutate({ userId: currentUser.id, profile_image, currentUser, previewUrl });
            } catch {
                message.error('File upload failed.');
                setPreviewImage(null);
                URL.revokeObjectURL(previewUrl);
            }
            return false;
        },
    };

    const onBackPress = () => {
        router.push(paths.SETTINGS);
    }

    return (
        <Scaffold sideBar={<SettingSideMenu />}>
            <div className="w-full flex items-center justify-between mb-4 px-4 sm:px-0 pt-6">
                <Button type='default' className='flex align-center text-primary' shape='round' onClick={onBackPress}>
                    <HiArrowLeft width={32} height={32} className='mr-2' />
                    Back
                </Button>
            </div>

            <div className="w-full flex flex-col items-center justify-center px-10 md:px-5 xs:px-3">
                <div className="w-full flex flex-row justify-between items-center mb-2">
                    <h1 className="text-lg font-bold letter-28 title">My Profile</h1>
                </div>
                <ProfilePageContent
                    user={currentUser}
                    onUserUpdate={handleUserUpdate}
                    uploadProps={{ ...uploadProps, disabled: uploading }}
                    uploading={uploading}
                    previewImage={previewImage}
                />
            </div>

        </Scaffold>
    )
}
export default SettingProfilePage;