import Link from "next/link";
import { useRouter } from "next/router";
import { WiBarometer } from "react-icons/wi";
import { FiPieChart, FiBarChart } from "react-icons/fi";
import { GiHamburgerMenu } from "react-icons/gi";
import { BsCalendarWeek } from 'react-icons/bs';
import { DashboardOutlined } from "@ant-design/icons";
import ReusableDropdown from 'components/Menu/Dropdown';
import { USER_ROLES } from "../../../lib/utils/helpers/constants";

import RestrictedTo from "../../RestrictedTo";
import paths from "../../../lib/routes/paths";

const MenuDropdown = () => {
  const router = useRouter();
  const { pathname } = router;
  const items = [
    {
      key: 'menus-analytics',
      label: (
        <Link
          key="analytics"
          href={paths.REPORT_ANALYTICS}
          className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname.includes(paths.REPORT_ANALYTICS)
            ? 'border-b-2 border-blue text-blue'
            : ''
            }`}
        >
          <FiPieChart size="19.2px" />
          <div className="px-1">Analytics</div>
        </Link>
      ),
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'menu-sop',
      label: (
        <RestrictedTo key="sop" to={[USER_ROLES.Sales.value]}>
          <Link
            href={paths.REPORT_SOP}
            className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname.includes(paths.REPORT_SOP)
              ? 'border-b-2 border-blue text-blue'
              : ''
              }`}
          >
            <FiBarChart size="19.2px" />
            <div className="px-1">S&OP</div>
          </Link>
        </RestrictedTo>
      ),
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'menu-planning',
      label: (
        <Link
          key="planning"
          href={paths.DEMAND_PLANNING}
          className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname === paths.DEMAND_PLANNING
            ? 'border-b-2 border-blue text-blue'
            : ''
            }`}
        >
          <BsCalendarWeek size="16px" />
          <div className="px-1">Demand</div>
        </Link>
      ),
    },
    {
      key: 'menu-master-planning',
      label: (
        <Link
          key="master-planning"
          href={paths.MASTER_PLANNING}
          className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname === paths.MASTER_PLANNING
            ? 'border-b-2 border-blue text-blue'
            : ''
            }`}
        >
          <WiBarometer size="24px" />
          <div className="px-1">Master Planning</div>
        </Link>
      ),
    },
    {
      key: 'menu-dps',
      label: (
        <Link
          key="dps"
          href={paths.DPS}
          className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname === paths.DPS
            ? 'border-b-2 border-blue text-blue'
            : ''
            }`}
        >
          <DashboardOutlined size={19.2} />
          <div className="px-1">DPS</div>
        </Link>
      ),
    },
    {
      key: 'menu-iop',
      label: (
        <Link
          key="iop"
          href={paths.IOP}
          className={`ant-row ant-space-align-center ant-row-no-wrap text-black hover:text-blue ${pathname === paths.IOP || pathname === paths.IDR
            ? 'border-b-2 border-blue text-blue'
            : ''
            }`}
        >
          <DashboardOutlined size={19.2} />
          <div className="px-1">IOP</div>
        </Link>
      ),
    },
  ];

  return (
    <div className="pointer ml-2 p-2 lg:hidden sm:block">
      <ReusableDropdown items={items}>
        <div key="upload" className="ant-row ant-space-align-center ant-row-no-wrap hover:text-blue ml-0">
          <GiHamburgerMenu />
        </div>
      </ReusableDropdown>
    </div>
  );
};

export default MenuDropdown;
