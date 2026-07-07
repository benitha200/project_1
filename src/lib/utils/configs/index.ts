import { USER_ROLES } from '../helpers/constants';
import Storage from '../helpers/Storage';
import keys from './keys';

export const currentRole = () => {
  const roleKey = Storage.get(keys.USER_ROLE_STORAGE);
  const userRole = Object.values(USER_ROLES).find(
    ({ value }) => value === roleKey,
  );

  return userRole;
};

export const isRole = (role = USER_ROLES.Sales.value) => {
  return currentRole()?.value === role;
};
