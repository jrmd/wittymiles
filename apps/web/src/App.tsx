import { useCallback, useEffect, useState } from "react";
import type { PlanTier } from "@wittymiles/shared";
import { AuthGate } from "@/components/AuthGate";
import { fetchAuthMe, type AuthUser } from "@/lib/api";
import { DashboardPage } from "@/pages/DashboardPage";
import { CobaltKineticPrototype } from "@/prototypes/CobaltKineticPrototype";

type AppRoute = "/" | "/login" | "/dashboard";

function normalizePath(pathname: string): AppRoute {
  if (pathname.startsWith("/dashboard")) return "/dashboard";
  if (pathname.startsWith("/login")) return "/login";
  return "/";
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? normalizePath(window.location.pathname) : "/",
  );
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>("free");
  const [authState, setAuthState] = useState<{
    loading: boolean;
    user: AuthUser | null;
  }>({
    loading: true,
    user: null,
  });

  useEffect(() => {
    let cancelled = false;

    fetchAuthMe().then((res) => {
      if (cancelled) return;
      setAuthState({
        loading: false,
        user: res.authenticated ? res.user : null,
      });
      if (res.authenticated && res.user) {
        setSelectedPlan(res.user.effectivePlan);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizePath(window.location.pathname));
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const nextRoute = normalizePath(path);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, "", nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const navigateHome = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const navigateDashboard = useCallback(() => {
    navigate("/dashboard");
  }, [navigate]);

  const handleUserChange = useCallback((nextUser: AuthUser) => {
    setAuthState({ loading: false, user: nextUser });
    setSelectedPlan(nextUser.effectivePlan);
  }, []);

  const handleSignedOut = useCallback(() => {
    setAuthState({ loading: false, user: null });
    setSelectedPlan("free");
    if (window.location.pathname !== "/login" || window.location.search !== "?signed_out=1") {
      window.history.pushState({}, "", "/login?signed_out=1");
    }
    setRoute("/login");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    if (!authState.loading && authState.user && route === "/login") {
      window.history.replaceState({}, "", "/dashboard");
      setRoute("/dashboard");
    }
  }, [authState.loading, authState.user, route]);

  if (route === "/dashboard" || route === "/login") {
    if (authState.loading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] font-sans text-[#475569]">
          <div className="flex items-center gap-3 text-sm font-medium">
            <img
              src="/logo.svg"
              alt=""
              aria-hidden="true"
              className="h-8 w-8 animate-pulse object-contain"
            />
            <span>Checking your session...</span>
          </div>
        </div>
      );
    }

    if (!authState.user) {
      return <AuthGate onNavigateHome={navigateHome} />;
    }

    return (
      <DashboardPage
        user={authState.user}
        onUserChange={handleUserChange}
        onSignedOut={handleSignedOut}
        onNavigateHome={navigateHome}
      />
    );
  }

  return (
    <CobaltKineticPrototype
      selectedPlan={selectedPlan}
      onSelectPlan={setSelectedPlan}
      onNavigateDashboard={navigateDashboard}
      isAuthenticated={Boolean(authState.user)}
      athleteName={authState.user?.displayName}
    />
  );
}

export default App;
