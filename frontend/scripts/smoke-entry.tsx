// Harness temporal: monta la app real contra la API viva para detectar
// errores de ejecución que el chequeo de tipos no ve.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { StrictMode } from "react";

import { App } from "../src/App";
import { ToastProvider } from "../src/components/ui/Toast";
import { ThemeProvider } from "../src/hooks/useTheme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 } },
});

(window as unknown as Record<string, unknown>).__mount = (
  container: HTMLElement,
  route: string,
) => {
  createRoot(container).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={[route]}>
              <App />
            </MemoryRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
};
