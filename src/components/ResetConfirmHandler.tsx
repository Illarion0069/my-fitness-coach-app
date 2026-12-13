import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Handles the one-time ?reset_confirm=<token> link sent to the account owner's Telegram. */
const ResetConfirmHandler = () => {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    const url = new URL(window.location.href);
    const token = url.searchParams.get("reset_confirm");
    if (!token) return;
    done.current = true;
    url.searchParams.delete("reset_confirm");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    const ru = (localStorage.getItem("language") ?? navigator.language).startsWith("ru");
    supabase.functions
      .invoke("reset-password", { body: { action: "confirm_reset", token } })
      .then(({ data, error }) => {
        if (!error && data?.success) {
          toast.success(ru ? "Новый пароль отправлен вам в Telegram" : "Your new password was sent to Telegram");
        } else {
          toast.error(ru ? "Ссылка устарела или уже использована. Запросите сброс заново." : "This link has expired or was already used. Request a reset again.");
        }
      });
  }, []);
  return null;
};

export default ResetConfirmHandler;
