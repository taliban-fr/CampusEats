import { useEffect, useMemo, useState } from "react";
import { AuthContext } from "./auth-context";
import * as api from "../services/api";

const STAFF_ROLES = ["staff", "manager", "admin"];

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On start-up: get the CSRF cookie, then ask who is logged in
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await api.fetchCsrf();
        const me = await api.getMe();
        if (active) setUser(me);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    isStaff: !!user && STAFF_ROLES.includes(user.role),
    async login(email, password) {
      const u = await api.loginUser({ email, password });
      setUser(u);
      return u;
    },
    async register(data) {
      const u = await api.registerUser(data);
      setUser(u);
      return u;
    },
    async logout() {
      await api.logoutUser();
      setUser(null);
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}