import React, { useEffect } from "react";
import { useRecoilState } from "recoil";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, message } from "antd";
import { useRouter } from "next/router";
import { UserAddOutlined } from "@ant-design/icons";
import { HiArrowLeft } from "react-icons/hi";
import { UsersState } from "lib/bloc/atoms";
import { IUserTableData } from "lib/typings";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import { queryFromApi, mutateFromApi } from "lib/queryFetcher";
import { toUser } from "lib/utils/helpers";
import SettingSideMenu from "components/SideMenus/SettingSideMenu";
import Scaffold from "components/Scaffold";
import UserTable from "components/UserTable";
import paths from "lib/routes/paths";
import CreateUser from "components/Dialog/CreateUser";

const SettingsUsersPage = () => {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [{ currentUser, users }, setUser] = useRecoilState(UsersState);

    const { data, isLoading: loading, isFetched } = useQuery({
        queryKey: ['users'],
        queryFn: () => queryFromApi(Api.get(ENDPOINTS.USERS)),
    });

    const deleteUserMutation = useMutation({
        mutationFn: (userId: string) => mutateFromApi(Api.delete(`${ENDPOINTS.USERS}/${userId}`)),
        onSuccess: (_, userId) => {
            const user = users.find((u) => u.key === userId);
            const fullName = `${user?.info?.firstName || ''} ${user?.info?.lastName || ''}`.trim() || 'User';
            message.success(`${fullName} was deleted successfully`);
            setUser((currVal) => ({
                ...currVal,
                currentUser: {},
                users: users.filter((u) => u.key !== userId),
                showDetails: false,
            }));
        },
        onError: () => {
            message.error('Failed to delete the user. Please try again');
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        },
    });

    useEffect(() => {
        setUser((s) => ({
            ...s,
            loading,
            hasLoaded: !loading && isFetched,
            ...(data != null && Array.isArray(data) ? { users: data.map(toUser) } : {}),
        }));
    }, [loading, isFetched, data, setUser]);

    const onEdit = (currentUser = {}) => {
        if (currentUser && Object.keys(currentUser).length) {
            setUser((currVal) => ({
                ...currVal,
                isEdit: true,
                isCreate: false,
                showDetails: false,
                currentUser,
            }));
            return;
        }

        setUser((currVal) => ({
            ...currVal,
            isEdit: true,
            isCreate: false,
            showDetails: true,
        }));
    };

    const onDelete = (record?: IUserTableData) => {
        const user = record || currentUser;
        if (user?.key) deleteUserMutation.mutate(user.key);
    };

    const onBackPress = () => {
        router.push(paths.SETTINGS);
    }

    return (
        <Scaffold sideBar={<SettingSideMenu />}>
            <div className="w-full flex flex-col items-center justify-center px-5 xs:px-3">
                <div className="w-full flex items-center justify-between mb-4">
                    <Button type='default' className='flex align-center text-primary' shape='round' onClick={onBackPress}>
                        <HiArrowLeft width={32} height={32} className='mr-2' />
                        Back
                    </Button>
                </div>
                <div className="w-full flex flex-col items-center justify-center px-10 md:px-5 xs:px-3">
                    <div className="w-full flex flex-row justify-between items-center mb-2">
                        <h1 className="text-lg font-bold letter-28 title">Users list</h1>
                        <Button
                            type="primary"
                            onClick={() =>
                                setUser((currval) => ({
                                    ...currval,
                                    isCreate: true,
                                    isEdit: false,
                                }))
                            }
                            icon={<UserAddOutlined />}
                        >
                            Add User
                        </Button>
                    </div>
                    <UserTable
                        data={users}
                        loading={loading}
                        performing={deleteUserMutation.isPending}
                        onEdit={onEdit}
                        onDelete={onDelete}
                    />
                </div>

                <CreateUser />
            </div>
        </Scaffold>
    );
};

export default SettingsUsersPage;