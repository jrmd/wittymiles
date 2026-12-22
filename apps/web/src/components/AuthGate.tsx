import { useMemo } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { getStravaLoginUrl } from "@/lib/api";

export interface AuthGateProps {
  onNavigateHome: () => void;
}

export function AuthGate({ onNavigateHome }: AuthGateProps) {
  const feedback = useMemo(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const auth = params.get("auth");
    const reason = params.get("reason");
    const signedOut = params.get("signed_out");

    if (signedOut === "1") {
      return {
        tone: "info" as const,
        message: "You have signed out. Sign in with Strava anytime to access your dashboard.",
      };
    }
    if (auth === "denied") {
      return {
        tone: "info" as const,
        message: reason
          ? `Strava authorization was canceled (${reason}).`
          : "Strava authorization was canceled.",
      };
    }
    if (auth === "error") {
      return {
        tone: "error" as const,
        message: "Could not complete Strava sign-in. Please try again.",
      };
    }
    if (auth === "unconfigured") {
      return {
        tone: "error" as const,
        message: "Strava sign-in is temporarily unavailable. Please check back shortly.",
      };
    }
    return null;
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A]">
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <img
              src="/logo.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span className="font-jakarta text-base font-bold tracking-tight text-[#0F172A]">
              WittyMiles
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-[#475569] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-14 sm:px-6 sm:py-20">
        <div className="w-full rounded-3xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-9">
          <div className="flex flex-col items-center text-center">
            <img
              src="/logo.svg"
              alt="WittyMiles"
              className="h-14 w-14 object-contain"
            />
            <h1 className="mt-5 font-jakarta text-2xl font-bold tracking-tight text-[#0F172A] sm:text-[26px]">
              Sign in to your WittyMiles dashboard
            </h1>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#475569]">
              Connect your Strava account to customize your spruce pipeline,
              track automated activity rewrites, and manage your Pro plan.
            </p>
          </div>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className={
                feedback.tone === "error"
                  ? "mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
                  : "mt-6 flex items-start gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E3A8A]"
              }
            >
              {feedback.tone === "error" ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="mt-7 flex justify-center">
            <a
              href={getStravaLoginUrl()}
              aria-label="Connect with Strava"
              className="inline-flex rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC5200]"
            >
              <img
                src="/strava/btn_strava_connect_with_orange.svg"
                alt="Connect with Strava"
                className="h-12 w-auto"
              />
            </a>
          </div>

          <p className="mt-3 text-center text-xs font-medium text-[#475569]">
            4-week free Pro trial · No credit card required · Then $8/year
          </p>
        </div>
      </main>
    </div>
  );
}
