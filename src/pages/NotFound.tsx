import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import PageHead from "@/components/PageHead";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    // Dismiss the boot splash overlay (normally hidden by ConnectionSplash on the main app)
    window.__appReady = true;
    document.getElementById("splash")?.classList.remove("show");
  }, [location.pathname]);


  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 text-foreground">
      <PageHead
        title="Page not found — Limassol Fitness — Personal Trainer Illarion Ientin"
        description="This page doesn't exist. Head back to Limassol Fitness to book a personal training session in Limassol, Cyprus."
        path={location.pathname}
        noIndex
      />

      <div className="w-full max-w-sm border-t border-foreground pt-4">
        <h1 className="mb-3 text-7xl leading-none">404</h1>
        <p className="mb-6 text-base text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="inline-flex min-h-[2.75rem] items-center border border-foreground px-5 text-sm font-bold transition-colors hover:bg-foreground hover:text-background">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
