import React, { ReactNode, useEffect, useState } from 'react';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import { currentRole } from 'lib/utils/configs';

interface IProps {
  fallbackElement?: ReactNode;
  to?: string[];
  children: React.ReactNode | React.ReactNode[]
}

/**
 *
 * @param {to} array => Role of users with no permissions to access the component
 * Available types: admin | sales | planner
 * @returns {ReactNode} children with permission
 */
const RestrictedTo = ({
  to = [USER_ROLES.Planner.value, USER_ROLES.Sales.value],
  fallbackElement = null,
  children,
}: IProps) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null; // Prevents hydration mismatch

  const role = currentRole();

  if (!role) return null;

  return <>
    {to?.includes(role.value) ? fallbackElement : children}
  </>;
};

export default RestrictedTo;
