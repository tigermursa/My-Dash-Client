import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useAuth from "./useAuth";
import { shouldNavigateToMyDuty } from "./myDutyShortcutGuard";

/**
 * Global shortcut: pressing "d"/"D" navigates to /my-duty.
 * Admin-only (non-admins never navigate; the /my-duty AdminRoute guard
 * remains the authority). Inert while typing in inputs/textareas/
 * selects/contentEditable editors, with Ctrl/Alt/Meta held, during IME
 * composition, on key-repeat, or when already on /my-duty.
 * Mounted once in MainLayout (authenticated area only).
 */
const useMyDutyShortcut = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldNavigateToMyDuty(event, pathname, true)) return;
      navigate("/my-duty");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, navigate, pathname]);
};

export default useMyDutyShortcut;
