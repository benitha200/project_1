import React, { useState } from "react";
import { Button } from "antd";
import { useRouter } from "next/router";
import { HiArrowLeft } from "react-icons/hi";
import Scaffold from 'components/Scaffold';
import SettingSideMenu from "components/SideMenus/SettingSideMenu";
import { AccountSettings } from "components/pages/settings/NavigatorSettings";

const Settings = () => {
    const router = useRouter();
    const [showCreateNavigator, setShowCreateNavigator] = useState(false);

    const onBackPress = () => {
        router.back();
    }

    return (
        <Scaffold sideBar={<SettingSideMenu />}>
            <div className="mb-4 px-4 sm:px-0 pt-6">
                <Button type='default' className='flex align-center text-primary' shape='round' onClick={onBackPress}>
                    <HiArrowLeft width={32} height={32} className='mr-2' />
                    Back
                </Button>
            </div>

            <AccountSettings
                showCreateNavigator={showCreateNavigator}
                setShowCreateNavigator={setShowCreateNavigator}
            />
        </Scaffold>
    );
};

export default Settings;
