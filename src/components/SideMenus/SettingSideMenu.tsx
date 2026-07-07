import React from 'react';
import { FiBell, FiSettings, FiUser, FiUsers } from "react-icons/fi";
import { useRouter } from 'next/router';
import { Divider } from "antd";
import paths from 'lib/routes/paths';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import RestrictedTo from "components/RestrictedTo";

const SettingSideMenu = () => {
  const router = useRouter();
  const open = (path: string) => {
    router.push(path);
  };

  return (
    <div className="settings-sidemenu">
      <span className='text-black text-lg font-medium px-4 py-2 block'>GENERAL SETTINGS</span>
      <Divider className='my-3' />
      <ul>
        <li
          key="settings_navigators"
          className={`${router.pathname === paths.SETTINGS ? 'active' : ''}`}
          onClick={() => open(paths.SETTINGS)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>Navigators</span>
          <FiSettings size={18} />
        </li>

        <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
          <li
            key="setting_users"
            className={`${router.pathname === paths.SETTINGS_USERS ? 'active' : ''}`}
            onClick={() => open(paths.SETTINGS_USERS)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <span>Users</span>
            <FiUsers size={18} />
          </li>
        </RestrictedTo>

        <li
          key="setting_profile"
          className={`${router.pathname === paths.SETTINGS_PROFILE ? 'active' : ''}`}
          onClick={() => open(paths.SETTINGS_PROFILE)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>Profile</span>
          <FiUser size={18} />
        </li>

        <li
          key="setting_notification"
          className={`${router.pathname === paths.SETTINGS_NOTIFICATION ? 'active' : ''}`}
          onClick={() => open(paths.SETTINGS_NOTIFICATION)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>Notifications</span>
          <FiBell size={18} />
        </li>
      </ul>
    </div>
  );
};

export default SettingSideMenu;
