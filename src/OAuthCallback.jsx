// OAuthCallback.jsx
// Handles OAuth redirects - stores result in localStorage and redirects back to app

import {useEffect, useState, useRef} from "react";
import {httpsCallable} from "firebase/functions";
import {onAuthStateChanged} from "firebase/auth";
import {auth, functions} from "./firebase";

export default function OAuthCallback() {
  const [status, setStatus] = useState("processing");
  const [message, setMessage] = useState("جاري معالجة الربط...");
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    handleCallback();
  }, []);

  const handleCallback = async () => {
    try {
      // Get URL parameters
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get("code");
      const state = urlParams.get("state");
      const error = urlParams.get("error");

      console.log("=== OAuth Callback ===");
      console.log("Code:", code ? "YES" : "NO");
      console.log("State:", state ? "YES" : "NO");
      console.log("Error:", error || "NONE");

      // Check for OAuth errors
      if (error) {
        setStatus("error");
        setMessage("تم إلغاء عملية الربط");
        localStorage.removeItem("oauth_task_id");
        localStorage.removeItem("oauth_platform");
        redirectToApp(false);
        return;
      }

      if (!code) {
        setStatus("error");
        setMessage("رابط غير صالح");
        redirectToApp(false);
        return;
      }

      // Parse state
      let platform = "youtube";
      let userId = "";
      let taskId = "";

      if (state) {
        try {
          const stateData = JSON.parse(atob(state));
          platform = stateData.platform || "youtube";
          userId = stateData.userId || "";
          taskId = stateData.taskId || "";
          console.log("Platform:", platform);
          console.log("User ID:", userId);
          console.log("Task ID:", taskId);
        } catch (e) {
          console.warn("Could not parse state");
        }
      }

      const platformName = platform === "youtube" ? "يوتيوب" : "فيسبوك";
      setMessage(`جاري ربط حساب ${platformName}...`);

      // Give auth a moment to initialize
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const finalUserId = auth.currentUser?.uid || userId;

      if (!finalUserId) {
        console.error("No user ID available");
        setStatus("error");
        setMessage("يجب تسجيل الدخول أولاً");
        redirectToApp(false);
        return;
      }

      console.log("Using userId:", finalUserId);

      // Call exchange function
      if (platform === "youtube") {
        const exchangeYT = httpsCallable(functions, "exchangeYouTubeToken");
        await exchangeYT({code: code, userId: finalUserId});
      } else {
        const exchangeFB = httpsCallable(functions, "exchangeFacebookToken");
        await exchangeFB({code: code, userId: finalUserId});
      }

      console.log("Token exchange successful!");

      setStatus("success");
      setMessage(`تم ربط حساب ${platformName} بنجاح!`);

      // Store success in localStorage - KEEP task_id for auto-reopening
      localStorage.setItem("oauth_success", "true");
      localStorage.setItem("oauth_platform", platform);

      // Task ID should already be in localStorage from when OAuth started
      // But update from state if we have it there too
      if (taskId) {
        localStorage.setItem("oauth_task_id", taskId);
      }

      console.log("OAuth complete - localStorage:", {
        oauth_success: "true",
        oauth_platform: platform,
        oauth_task_id: localStorage.getItem("oauth_task_id"),
      });

      // Redirect back to app
      redirectToApp(true);
    } catch (error) {
      console.error("OAuth callback error:", error);
      setStatus("error");
      setMessage(error.message || "حدث خطأ في عملية الربط");
      // Clear task ID on error
      localStorage.removeItem("oauth_task_id");
      redirectToApp(false);
    }
  };

  const redirectToApp = (success, delay = 1500) => {
    setTimeout(() => {
      // Clear URL params and go to home
      window.location.href = window.location.origin;
    }, delay);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)",
        color: "white",
        fontFamily: "Tajawal, sans-serif",
        textAlign: "center",
        padding: "20px",
        direction: "rtl",
      }}
    >
      {status === "processing" && (
        <div
          style={{
            width: "50px",
            height: "50px",
            border: "4px solid rgba(255,255,255,0.2)",
            borderTop: "4px solid #fbbf24",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
            marginBottom: "20px",
          }}
        />
      )}

      {status === "success" && (
        <div style={{fontSize: "60px", marginBottom: "20px", color: "#10b981"}}>
          ✓
        </div>
      )}

      {status === "error" && (
        <div style={{fontSize: "60px", marginBottom: "20px", color: "#ef4444"}}>
          ✕
        </div>
      )}

      <h2
        style={{
          fontSize: "24px",
          marginBottom: "10px",
          color:
            status === "success"
              ? "#10b981"
              : status === "error"
              ? "#ef4444"
              : "#fbbf24",
        }}
      >
        {message}
      </h2>

      <p style={{color: "rgba(255,255,255,0.6)", fontSize: "14px"}}>
        جاري العودة للتطبيق...
      </p>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

// Check if current URL is OAuth callback
export function isOAuthCallback() {
  const params = new URLSearchParams(window.location.search);
  return params.has("code") || params.has("error");
}
