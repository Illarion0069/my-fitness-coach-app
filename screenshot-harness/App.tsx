import '@/index.css';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AuthProvider } from '@/contexts/AuthContext';
import ClientDashboard from '@/components/ClientDashboard';

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <div className="min-h-screen bg-background text-foreground">
            <ClientDashboard />
          </div>
        </TooltipProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
