export const SUPER_ADMIN_DOMAINS = [
  'eds-360.com',
  'emergingdefensesolutions.com',
];

export function isSuperAdminDomain(email) {
  if (!email || typeof email !== 'string') return false;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  return SUPER_ADMIN_DOMAINS.includes(parts[1]);
}

export function getUserRole(user) {
  if (!user) return 'user';
  return user.app_metadata?.role || user.role || 'user';
}

export function isSuperAdmin(user) {
  if (!user) return false;
  if (isSuperAdminDomain(user.email)) return true;
  const role = getUserRole(user);
  return role === 'admin' || role === 'super_admin' || Boolean(user.app_metadata?.is_super_admin);
}

export function hasRoleAccess(user, allowedRoles = ['admin']) {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  return allowedRoles.includes(getUserRole(user));
}
