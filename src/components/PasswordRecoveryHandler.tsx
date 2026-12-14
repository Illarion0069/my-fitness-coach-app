import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

/** Opens a "set new password" dialog when the user arrives from the email recovery link. */
const PasswordRecoveryHandler = () => {
  const [open, setOpen] = useState(
    () => typeof window !== "undefined" &&
      (window.location.hash.includes("type=recovery") || sessionStorage.getItem("pw_recovery") === "1"),
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ru = (localStorage.getItem("language") ?? navigator.language).startsWith("ru");
  const t = (en: string, r: string) => (ru ? r : en);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setOpen(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const save = async () => {
    setError(null);
    if (password.length < 6) return setError(t("At least 6 characters", "Минимум 6 символов"));
    if (password !== confirm) return setError(t("Passwords do not match", "Пароли не совпадают"));
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) return setError(err.message);
    toast.success(t("New password saved", "Новый пароль сохранён"));
    setOpen(false);
    sessionStorage.removeItem("pw_recovery");
    window.history.replaceState({}, "", window.location.pathname + window.location.search);
  };

  const input = "w-full bg-secondary/50 border border-border/50 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary/50";
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) sessionStorage.removeItem("pw_recovery"); }}>
      <DialogContent className="z-[200]">
        <DialogHeader>
          <DialogTitle>{t("Set a new password", "Новый пароль")}</DialogTitle>
          <DialogDescription>{t("Enter a new password for your account.", "Придумайте новый пароль для входа.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <input type="password" autoComplete="new-password" className={input} value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder={t("New password", "Новый пароль")} />
          <input type="password" autoComplete="new-password" className={input} value={confirm}
            onChange={(e) => setConfirm(e.target.value)} placeholder={t("Repeat password", "Повторите пароль")} />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <button onClick={save} disabled={saving}
            className="w-full gradient-primary text-primary-foreground font-bold py-3.5 rounded-xl disabled:opacity-60">
            {saving ? t("Saving…", "Сохраняем…") : t("Save password", "Сохранить пароль")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordRecoveryHandler;
