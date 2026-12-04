"use client";

export const dynamic = "force-dynamic";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import {
  Share2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { motion } from "framer-motion";
import { linkedinApi } from "@/lib/api";

function LinkedInCallbackContent() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (!code) {
      setStatus("error");
      setError("No authorization code received");
      return;
    }

    const completeOAuth = async () => {
      try {
        await linkedinApi.callback(code);
        setStatus("success");
      } catch (err: any) {
        setStatus("error");
        setError(err?.message || "Failed to complete LinkedIn connection");
      }
    };

    completeOAuth();
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="glass-card glow-blue p-8 max-w-md w-full text-center"
      >
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-6">
          <Share2 className="w-8 h-8 text-[#0A66C2]" />
        </div>

        {status === "loading" && (
          <div className="space-y-4">
            <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
            <h1 className="text-xl font-bold">Connecting to LinkedIn...</h1>
            <p className="text-sm text-muted">Please wait while we complete the connection.</p>
          </div>
        )}

        {status === "success" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h1 className="text-xl font-bold">LinkedIn Connected!</h1>
            <p className="text-sm text-muted">
              Your coding achievements will be shared on your LinkedIn profile.
            </p>
            <p className="text-xs text-muted/60">
              <span className="text-emerald-400 font-medium">Connected successfully</span>
            </p>
          </motion.div>
        )}

        {status === "error" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8 text-red-400" />
            </div>
            <h1 className="text-xl font-bold">Connection Failed</h1>
            <p className="text-sm text-muted">
              {error || "Something went wrong while connecting to LinkedIn."}
            </p>
          </motion.div>
        )}

        <Link
          href="/profile"
          className="mt-6 inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold btn-gradient text-white shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:scale-[1.01]"
        >
          Back to Profile
          <ArrowRight className="w-4 h-4" />
        </Link>
      </motion.div>
    </div>
  );
}

export default function LinkedInCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <LinkedInCallbackContent />
    </Suspense>
  );
}
