import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import OAuthConsent from "./pages/OAuthConsent";
import NotFound from "./pages/NotFound";
import LegalPage from "./pages/legal/LegalPage";
import { LEGAL_PAGES_PUBLIC } from "./pages/legal/legalContent";
import SeasonalSnow from "./components/SeasonalSnow";
import PasswordRecoveryHandler from "./components/PasswordRecoveryHandler";

// Изолированное демо на вымышленных данных; грузится отдельно от основного сайта.
const NutritionDemo = lazy(() => import("./pages/NutritionDemo"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <SeasonalSnow />
      <PasswordRecoveryHandler />
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/index" element={<Index />} />
          <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
          {LEGAL_PAGES_PUBLIC && (
            <>
              <Route path="/privacy" element={<LegalPage kind="privacy" />} />
              <Route path="/terms" element={<LegalPage kind="terms" />} />
            </>
          )}
          <Route path="/demo/nutrition" element={<Suspense fallback={null}><NutritionDemo /></Suspense>} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
