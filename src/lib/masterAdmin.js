import { isSuperAdmin, isSuperAdminDomain } from './authRoles';

export { SUPER_ADMIN_DOMAINS, isSuperAdmin, isSuperAdminDomain } from './authRoles';

export const isMasterAdmin = (userOrEmail) => {
  if (!userOrEmail) return false;
  if (typeof userOrEmail === 'string') {
    return isSuperAdminDomain(userOrEmail);
  }
  return isSuperAdmin(userOrEmail);
};
