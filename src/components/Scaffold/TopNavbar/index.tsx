'use client'

import React, { useEffect, useState } from "react";
import { Button, Dropdown, message, Tooltip } from "antd";
import { useRecoilState } from "recoil";
import { FiPieChart, FiSun, FiMoon, FiUser, FiSettings, FiBarChart } from "react-icons/fi";
import { DashboardOutlined } from "@ant-design/icons";
import { HiOutlineLogout } from 'react-icons/hi';
import { GiHamburgerMenu } from "react-icons/gi";
import Link from "next/link";
import { useRouter } from "next/router";
import { WiBarometer } from 'react-icons/wi';
import { BsCalendarWeek } from "react-icons/bs";
import RestrictedTo from 'components/RestrictedTo';
import useLogout from 'lib/Hooks/useLogout';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import paths from 'lib/routes/paths';
import Storage from "lib/utils/helpers/Storage";
import { ITheme } from "lib/typings";
import { themeState } from "../../../lib/bloc/atoms";
import LogoutConfirmation from '../../Dialog/LogoutConfirmation';

const TopNavbar = ({ hideSideBarInMedium = false }) => {
  const [theme, setTheme] = useRecoilState(themeState);
  const [mounted, setMounted] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [logoutError, setLogoutError] = useState<string | undefined>();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const router = useRouter();
  const { pathname } = router;
  const onLogout = useLogout();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const toggleTheme = (theme: ITheme) => {
    setTheme(theme);
    Storage.setTheme(theme);
  };

  const handleLogoutClick = () => {
    setLogoutError(undefined);
    setShowLogoutConfirm(true);
  };

  const handleLogoutConfirm = async () => {
    setIsLoggingOut(true);
    try {
      await onLogout();
      message.success('Successfully logged out');
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Logout failed');
      message.error('Logout failed. Please try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleLogoutCancel = () => {
    setShowLogoutConfirm(false);
    setLogoutError(undefined);
  };

  const userMenuItems = [
    {
      key: 'download actuals template',
      label: (
        <div key="settings">
          <Link
            href={paths.SETTINGS}
            className='p-0 m-0 hover:bg-transparent text-black flex items-center ant-row-no-wrap hover:text-blue'
          >
            <FiSettings size="19.2px" />
            <div className="px-1">Settings</div>
          </Link>
        </div>
      ),
    },
    { type: 'divider' as const },
    {
      key: 'logout',
      label: (
        <Button
          type="text"
          onClick={handleLogoutClick}
          disabled={isLoggingOut}
          className="p-0 m-0 hover:bg-transparent text-black flex items-center ant-row-no-wrap hover:text-blue"
        >
          <HiOutlineLogout size="19.2px" />
          <div className="px-1">
            {isLoggingOut ? 'Logging out...' : 'Logout'}
          </div>
        </Button>
      ),
    },
  ];

  const currentNavKey = (() => {
    if (pathname === paths.REPORT_ANALYTICS) return 'analytics';
    if (pathname === paths.DEMAND_PLANNING) return 'demand';
    if (pathname.includes(paths.REPORT_SOP)) return 'sop';
    if (pathname === paths.MASTER_PLANNING) return 'master-planning';
    if (pathname === paths.DPS) return 'dps';
    if (pathname === paths.IOP || pathname === paths.IDR) return 'iop';
    return undefined;
  })();

  const navMenuItems = [
    {
      key: 'analytics',
      label: (
        <Link
          href={paths.REPORT_ANALYTICS}
          className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
            currentNavKey === 'analytics' ? 'selected-text-blue font-medium' : ''
          }`}
        >
          <FiPieChart size="19.2px" />
          <div className="px-1">Analytics</div>
        </Link>
      ),
    },
    {
      key: 'demand',
      label: (
        <Link
          href={paths.DEMAND_PLANNING}
          className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
            currentNavKey === 'demand' ? 'selected-text-blue font-medium' : ''
          }`}
        >
          <BsCalendarWeek size="16px" />
          <div className="px-1 title">Demand Planning</div>
        </Link>
      ),
    },
    {
      key: 'sop',
      label: (
        <RestrictedTo to={[USER_ROLES.Sales.value]}>
          <Link
            href={paths.REPORT_SOP}
            className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
              currentNavKey === 'sop' ? 'selected-text-blue font-medium' : ''
            }`}
          >
            <FiBarChart size="19.2px" />
            <div className="px-1">S&OP</div>
          </Link>
        </RestrictedTo>
      ),
    },
    {
      key: 'master-planning',
      label: (
        <Link
          href={paths.MASTER_PLANNING}
          className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
            currentNavKey === 'master-planning' ? 'selected-text-blue font-medium' : ''
          }`}
        >
          <WiBarometer size="24px" />
          <div className="px-1">Master Planning</div>
        </Link>
      ),
    },
    {
      key: 'dps',
      label: (
        <Tooltip title="Details Production Scheduling">
          <Link
            href={paths.DPS}
            className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
              currentNavKey === 'dps' ? 'selected-text-blue font-medium' : ''
            }`}
          >
            <DashboardOutlined size={19.2} />
            <div className="px-1">DPS</div>
          </Link>
        </Tooltip>
      ),
    },
    {
      key: 'iop',
      label: (
        <Tooltip title="Inventory Optimisation">
          <Link
            href={paths.IOP}
            className={`flex flex-row items-center align-center nowrap hover:text-blue title ${
              currentNavKey === 'iop' ? 'selected-text-blue font-medium' : ''
            }`}
          >
            <DashboardOutlined size={19.2} />
            <div className="px-1">IO</div>
          </Link>
        </Tooltip>
      ),
    },
  ];

  return (
    <div className={`flex items-center h-full ${hideSideBarInMedium ? 'lg:flex-row flex-col' : ''}`}>
      {/* Desktop navigation links */}
      <div className="topnav-desktop flex flex-nowrap">
        <Link
          key="analytics"
          href={paths.REPORT_ANALYTICS}
          className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
            pathname === paths.REPORT_ANALYTICS ? 'border-b-2 border-blue text-blue' : 'title'
          }`}
        >
          <FiPieChart size="19.2px" />
          <div className="px-1">Analytics</div>
        </Link>

        <Link
          key="demand"
          href={paths.DEMAND_PLANNING}
          className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
            pathname === paths.DEMAND_PLANNING ? 'border-b-2 border-blue text-blue' : 'title'
          }`}
        >
          <BsCalendarWeek size="16px" />
          <div className="px-1 title">Demand Planning</div>
        </Link>

        <RestrictedTo key="sop" to={[USER_ROLES.Sales.value]}>
          <Link
            href={paths.REPORT_SOP}
            className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
              pathname.includes(paths.REPORT_SOP) ? 'border-b-2 border-blue text-blue' : 'title'
            }`}
          >
            <FiBarChart size="19.2px" />
            <div className="px-1">S&OP</div>
          </Link>
        </RestrictedTo>

        <Link
          key="master-planning"
          href={paths.MASTER_PLANNING}
          className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
            pathname === paths.MASTER_PLANNING ? 'border-b-2 border-blue text-blue' : 'title'
          }`}
        >
          <WiBarometer size="24px" />
          <div className="px-1">Master Planning</div>
        </Link>

        <Tooltip title="Details Production Scheduling">
          <Link
            key="dps"
            href={paths.DPS}
            className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
              pathname === paths.DPS ? 'border-b-2 border-blue text-blue' : 'title'
            }`}
          >
            <DashboardOutlined size={19.2} />
            <div className="px-1">DPS</div>
          </Link>
        </Tooltip>

        <Tooltip title="Inventory Optimisation">
          <Link
            key="iop"
            href={paths.IOP}
            className={`topnav-link flex flex-row items-center align-center nowrap hover:text-blue mr-2 ${
              pathname === paths.IOP || pathname === paths.IDR ? 'border-b-2 border-blue text-blue' : 'title'
            }`}
          >
            <DashboardOutlined size={19.2} />
            <div className="px-1">IO</div>
          </Link>
        </Tooltip>

        {/* <RestrictedTo key="uploads" to={[USER_ROLES.Sales.value]}>
          <DownloadDropdown key="download" />
          <UploadDropdown key="upload" />
        </RestrictedTo> */}
      </div>

      {/* Mobile navigation dropdown */}
      <div className="topnav-mobile mr-2">
        <Dropdown
          menu={{
            items: navMenuItems,
            selectedKeys: currentNavKey ? [currentNavKey] : undefined,
          }}
          trigger={['click']}
        >
          <Button
            type="default"
            className="flex items-center"
            icon={<GiHamburgerMenu size="18px" />}
          />
        </Dropdown>
      </div>

      {/* Right-side controls: theme toggle + user menu */}
      <div className="flex items-center ml-auto">
        <button
          aria-label="Toggle dark mode"
          onClick={() => toggleTheme(theme === 'dark' ? 'light' : 'dark')}
          className="theme-toggle-btn"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: 22,
            marginRight: 12,
            color: theme === 'dark' ? '#ffd700' : '#222',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {theme === 'dark' ? <FiSun /> : <FiMoon />}
        </button>
        <Dropdown
          key="user details"
          menu={{ items: userMenuItems }}
          className="cursor-pointer flex items-center p-2"
        >
          <div style={{ margin: 8 }} className="flex items-center border border-blue rounded-full p-1">
            <FiUser className="text-blue" />
          </div>
        </Dropdown>
      </div>

      <LogoutConfirmation
        visible={showLogoutConfirm}
        onCancel={handleLogoutCancel}
        onConfirm={handleLogoutConfirm}
        loading={isLoggingOut}
        error={logoutError}
      />
    </div>
  );
};

export default TopNavbar;
