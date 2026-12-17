import { useState, useEffect } from "react";
import { apiClient } from "@/lib/apiClient";
import { isSuperAdmin } from "@/lib/authRoles";

/**
 * Shared admin access hook.
 * Enforces role-based and super-admin domain checks without hardcoded personal emails.
 */
export function useAdminAccess() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const check = async () => {
      try {
        const authed = await apiClient.auth.isAuthenticated();
        if (!authed) {
          setLoading(false);
          return;
        }

        const user = await apiClient.auth.me();
        setIsAdmin(isSuperAdmin(user));
      } catch {
        setIsAdmin(false);
      }
      setLoading(false);
    };
    check();
  }, []);

  return { isAdmin, loading };
}
