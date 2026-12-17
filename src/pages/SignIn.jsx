import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck, Radio, BookOpen, PlayCircle, Library, FileText,
  Lock, ArrowRight, Star, Zap, Mail, KeyRound, Loader2, CheckCircle2, AlertCircle
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { isSuperAdmin } from "@/lib/authRoles";

const perks = [
  { icon: FileText, label: "Early Research Access", desc: "Get cutting-edge cybersecurity research before public release" },
  { icon: BookOpen, label: "Exclusive Blog Posts", desc: "In-depth articles from industry experts and field operators" },
  { icon: PlayCircle, label: "Video Content", desc: "Training videos, interviews, and tactical breakdowns" },
  { icon: Library, label: "Resource Library", desc: "Tools, templates, threat assessments & more" },
];

export default function SignIn() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("signin"); // "signin" | "forgot"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data?.session?.user;
      if (!user) return;
      navigate(isSuperAdmin(user) ? "/AdminDashboard" : "/MemberPortal", { replace: true });
    });
  }, [navigate]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg("Authentication service is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message || "Invalid email or password.");
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const returnTo = params.get("returnTo");
      if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")) {
        navigate(returnTo, { replace: true });
      } else if (isSuperAdmin(data?.user)) {
        navigate("/AdminDashboard", { replace: true });
      } else {
        navigate("/MemberPortal", { replace: true });
      }
    } catch (err) {
      setErrorMsg(err?.message || "Sign in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg("Authentication service is not configured.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Enter the email address associated with your account.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setErrorMsg(error.message || "Could not send password reset email.");
        return;
      }
      setStatusMsg("Password reset instructions sent. Check your inbox.");
    } catch (err) {
      setErrorMsg(err?.message || "Failed to send password reset email.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col lg:flex-row">
      {/* Left Panel — Branding */}
      <div className="relative lg:w-1/2 bg-gradient-to-br from-slate-900 via-slate-950 to-black flex flex-col justify-between p-8 lg:p-14 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[-80px] left-[-80px] w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-[-60px] right-[-60px] w-72 h-72 bg-blue-600/10 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Asaad Morman</h1>
              <p className="text-xs text-slate-400">Cybersecurity Entrepreneur</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 my-8 lg:my-0 lg:flex-1 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 rounded-full px-4 py-1.5 text-xs font-semibold mb-5 w-fit">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Shield and Signal Podcast
          </div>
          <h2 className="text-3xl lg:text-4xl font-black text-white leading-tight mb-4">
            Your Early Access<br />
            <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
              Community Portal
            </span>
          </h2>
          <p className="text-slate-400 text-base leading-relaxed mb-8 max-w-md">
            Sign in to unlock exclusive research, insights, and resources curated for cybersecurity professionals and enthusiasts.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {perks.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3 bg-slate-900/50 border border-slate-800 rounded-xl p-3.5">
                <div className="w-8 h-8 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <p className="text-white text-xs font-semibold">{label}</p>
                  <p className="text-slate-500 text-xs mt-0.5 leading-snug">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex items-start gap-3 mt-8 bg-slate-900/40 border border-slate-800 rounded-xl p-4">
          <Star className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
          <p className="text-slate-400 text-xs italic">
            "The Shield and Signal research library alone is worth the sign-up. Asaad delivers operator-level insight you won't find anywhere else."
          </p>
        </div>
      </div>

      {/* Right Panel — Sign In / Forgot Password */}
      <div className="lg:w-1/2 flex flex-col items-center justify-center p-8 lg:p-14">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 rounded-2xl flex items-center justify-center mx-auto mb-5">
              {mode === "signin" ? (
                <Lock className="w-8 h-8 text-cyan-400" />
              ) : (
                <KeyRound className="w-8 h-8 text-cyan-400" />
              )}
            </div>
            <h2 className="text-2xl lg:text-3xl font-bold text-white mb-2">
              {mode === "signin" ? "Welcome Back" : "Reset Your Password"}
            </h2>
            <p className="text-slate-400 text-sm">
              {mode === "signin"
                ? "Sign in to access your member portal"
                : "Enter your email to receive a secure password reset link"}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {mode === "signin" ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label htmlFor="signin-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signin-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organization.com"
                    className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signin-password" className="block text-xs font-semibold text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode("forgot"); setErrorMsg(""); setStatusMsg(""); }}
                    className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="signin-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-all duration-300 shadow-lg shadow-cyan-500/20 text-base"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-5 h-5" />
                )}
                {submitting ? "Signing In..." : "Sign In"}
                {!submitting && <ArrowRight className="w-5 h-5" />}
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organization.com"
                    className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-all duration-300 shadow-lg shadow-cyan-500/20 text-sm"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                {submitting ? "Sending Reset Link..." : "Send Reset Link"}
              </button>

              <button
                type="button"
                onClick={() => { setMode("signin"); setErrorMsg(""); setStatusMsg(""); }}
                className="w-full text-center text-xs text-slate-400 hover:text-cyan-400 transition-colors pt-1"
              >
                Back to Sign In
              </button>
            </form>
          )}

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-slate-600 text-xs">Members get full access</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <div className="space-y-3">
            {[
              { icon: Zap, text: "Instant access to the Shield & Signal research library" },
              { icon: BookOpen, text: "New blogs and video drops before the general public" },
              { icon: Library, text: "Free security templates & threat assessment tools" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-slate-400">
                <div className="w-6 h-6 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-3 h-3 text-cyan-400" />
                </div>
                {text}
              </div>
            ))}
          </div>

          <p className="text-center text-slate-600 text-xs mt-10">
            By signing in, you agree to our{" "}
            <a href="/TermsOfUse" className="text-slate-400 hover:text-cyan-400 transition-colors">Terms of Use</a>
            {" "}and{" "}
            <a href="/PrivacyPolicy" className="text-slate-400 hover:text-cyan-400 transition-colors">Privacy Policy</a>.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
