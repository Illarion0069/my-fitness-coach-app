import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import { installGlobalErrorReporting } from "@/lib/errorReporter";
import { installClickTracking } from "@/lib/analytics";
import { initGoogleAnalytics } from "@/lib/gtag";
import AppErrorBoundary from "@/components/AppErrorBoundary";

// Изолированные демо-страницы ничего не отправляют: ни статистики, ни отчётов об ошибках.
const isIsolatedDemo = window.location.pathname.startsWith('/demo/');
if (!isIsolatedDemo) {
  installGlobalErrorReporting();
  installClickTracking();
  void initGoogleAnalytics();
}

createRoot(document.getElementById("root")!).render(
  <AppErrorBoundary>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </AppErrorBoundary>
);
