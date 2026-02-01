import React, {useState, useEffect, createContext, useContext} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import {httpsCallable} from "firebase/functions";
import {auth, db, functions} from "./firebase";
import AdminPanel from "./AdminPanel";
import {NotificationBell, savePushToken} from "./NotificationSystem";
import OAuthCallback, {isOAuthCallback} from "./OAuthCallback";
import "./styles.css";
import "./notifications.css";

// Check if this is OAuth callback BEFORE initializing app
const isCallback = isOAuthCallback();

// Theme Context
const ThemeContext = createContext(null);

export const useTheme = () => useContext(ThemeContext);

// Theme Provider Component
function ThemeProvider({children}) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('rewardly-theme');
    return saved || 'light';
  });

  useEffect(() => {
    if (theme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('rewardly-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(current => {
      if (current === 'system') return 'dark';
      if (current === 'dark') return 'light';
      return 'system';
    });
  };

  const setSpecificTheme = (newTheme) => {
    setTheme(newTheme);
  };

  return (
    <ThemeContext.Provider value={{theme, toggleTheme, setSpecificTheme}}>
      {children}
    </ThemeContext.Provider>
  );
}

// Auth Context
const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// Auth Provider Component
function AuthProvider({children}) {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        setUser(firebaseUser);

        if (firebaseUser) {
          const userRef = doc(db, "users", firebaseUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            setUserData(userSnap.data());
          } else {
            const newUser = {
              displayName: firebaseUser.displayName || "مستخدم",
              email: firebaseUser.email,
              photoURL: firebaseUser.photoURL,
              totalPoints: 0,
              availablePoints: 0,
              tasksCompleted: 0,
              level: 1,
              role: "user",
              createdAt: serverTimestamp(),
            };
            await setDoc(userRef, newUser);
            setUserData(newUser);
          }

          // Try to get push token after login
          if (
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            savePushToken(firebaseUser.uid);
          }

          const unsubUser = onSnapshot(userRef, (doc) => {
            if (doc.exists()) {
              setUserData(doc.data());
            }
          });

          setLoading(false);
          return () => unsubUser();
        } else {
          setUserData(null);
          setLoading(false);
        }
      } catch (error) {
        console.error("Auth error:", error);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/youtube.readonly");
    return signInWithPopup(auth, provider);
  };

  const signInWithFacebook = async () => {
    const provider = new FacebookAuthProvider();
    provider.addScope("user_likes");
    provider.addScope("pages_show_list");
    return signInWithPopup(auth, provider);
  };

  const logout = () => signOut(auth);

  const value = {
    user,
    userData,
    loading,
    signInWithGoogle,
    signInWithFacebook,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// App Logo Component
function AppLogo({size = 88}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0071e3"/>
          <stop offset="50%" stopColor="#147ce5"/>
          <stop offset="100%" stopColor="#bf5af2"/>
        </linearGradient>
        <linearGradient id="innerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff"/>
          <stop offset="100%" stopColor="#f5f5f7"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="22" fill="url(#logoGrad)"/>
      <circle cx="50" cy="42" r="18" fill="url(#innerGrad)"/>
      <path d="M35 58 Q50 75 65 58" stroke="url(#innerGrad)" strokeWidth="6" strokeLinecap="round" fill="none"/>
      <circle cx="50" cy="42" r="6" fill="url(#logoGrad)"/>
    </svg>
  );
}

// Theme Toggle Button - Three options for direct selection
function ThemeToggle() {
  const {theme, setSpecificTheme} = useTheme();

  return (
    <div className="theme-switcher-mini">
      <button
        className={`theme-btn-mini ${theme === 'light' ? 'active' : ''}`}
        onClick={() => setSpecificTheme('light')}
        title="فاتح"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="5"/>
          <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
        </svg>
      </button>
      <button
        className={`theme-btn-mini ${theme === 'system' ? 'active' : ''}`}
        onClick={() => setSpecificTheme('system')}
        title="تلقائي"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="3" width="20" height="14" rx="2"/>
          <path d="M8 21h8M12 17v4"/>
        </svg>
      </button>
      <button
        className={`theme-btn-mini ${theme === 'dark' ? 'active' : ''}`}
        onClick={() => setSpecificTheme('dark')}
        title="داكن"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
        </svg>
      </button>
    </div>
  );
}

// Toast Component
function Toast({message, type, onClose}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`toast ${type}`}>
      {type === "success" && "✓ "}
      {type === "error" && "✕ "}
      {type === "warning" && "⚠ "}
      {type === "info" && "ℹ "}
      {message}
    </div>
  );
}

// Platform Icon Component
function PlatformIcon({platform, size = 24}) {
  const icons = {
    youtube: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
    facebook: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
    instagram: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
    tiktok: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
      </svg>
    ),
  };
  return icons[platform] || null;
}

// Login Page
function LoginPage() {
  const {signInWithGoogle, signInWithFacebook} = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError("فشل تسجيل الدخول بجوجل");
      console.error(err);
    }
    setLoading(false);
  };

  const handleFacebookLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithFacebook();
    } catch (err) {
      setError("فشل تسجيل الدخول بفيسبوك");
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <div className="logo">
            <AppLogo size={72} />
          </div>
          <h1>Rewardly</h1>
          <p>اكسب مكافآت حقيقية من التواصل الاجتماعي</p>
        </div>

        <div className="login-features">
          <div className="feature">
            <span>✓</span> اشترك بالقنوات واربح نقاط
          </div>
          <div className="feature">
            <span>✓</span> تابع الصفحات والحسابات
          </div>
          <div className="feature">
            <span>✓</span> تفاعل واكسب مكافآت
          </div>
          <div className="feature">
            <span>✓</span> اسحب أرباحك بسهولة
          </div>
        </div>

        {error && <div className="error-message">{error}</div>}

        <div className="login-buttons">
          <button
            className="login-btn google"
            onClick={handleGoogleLogin}
            disabled={loading}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {loading ? "جاري التحميل..." : "تسجيل الدخول بجوجل"}
          </button>

          <button
            className="login-btn facebook"
            onClick={handleFacebookLogin}
            disabled={loading}
          >
            <PlatformIcon platform="facebook" size={20} />
            {loading ? "جاري التحميل..." : "تسجيل الدخول بفيسبوك"}
          </button>
        </div>

        <p className="login-terms">
          بالمتابعة، أنت توافق على شروط الاستخدام وسياسة الخصوصية
        </p>
      </div>
    </div>
  );
}

// Task Card Component
function TaskCard({task, onStart, completed}) {
  const platformColors = {
    youtube: "var(--youtube)",
    facebook: "var(--facebook)",
    instagram: "var(--instagram)",
    tiktok: "var(--tiktok)",
  };

  return (
    <div className={`task-card ${completed ? "completed" : ""}`}>
      <div
        className="task-platform"
        style={{background: platformColors[task.platform]}}
      >
        <PlatformIcon platform={task.platform} size={28} />
      </div>

      <div className="task-content">
        <h3>{task.title}</h3>
        <p>{task.description}</p>

        <div className="task-meta">
          <span className="task-points">+{task.points} نقطة</span>
          <span className="task-time">{task.estimatedTime}</span>
        </div>
      </div>

      {completed ? (
        <div className="task-completed-badge">✓ مكتمل</div>
      ) : (
        <button className="task-start-btn" onClick={() => onStart(task)}>
          ابدأ
        </button>
      )}
    </div>
  );
}

// Task Modal Component
function TaskModal({task, onClose, onComplete, showToast, userData}) {
  const {user} = useAuth();
  const [step, setStep] = useState(1);
  const [verificationCode, setVerificationCode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [oauthCompleted, setOauthCompleted] = useState(false);
  const [checkingAccount, setCheckingAccount] = useState(true);
  const [sessionId, setSessionId] = useState(null);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [minTime, setMinTime] = useState(15);
  const [screenshot, setScreenshot] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);

  // Check if user is trusted (10+ approved screenshot tasks) - for AI verification
  const TRUST_THRESHOLD = 10;
  const approvedScreenshotTasks = userData?.approvedScreenshotTasks || 0;
  const isTrustedUser = approvedScreenshotTasks >= TRUST_THRESHOLD;

  // Instagram/TikTok/Facebook ALWAYS need screenshot (no reliable API)
  const needsScreenshot =
    task.platform === "instagram" ||
    task.platform === "tiktok" ||
    task.platform === "facebook";

  // Start server-side session when needed
  const startServerSession = async () => {
    try {
      const startSession = httpsCallable(functions, "startTaskSession");
      const result = await startSession({taskId: task.id});
      setSessionId(result.data.sessionId);
      setMinTime(result.data.minTime);
      setSessionStartTime(Date.now()); // Also track client-side for UI countdown
      return result.data.sessionId;
    } catch (error) {
      console.error("Failed to start session:", error);
      showToast("خطأ في بدء المهمة", "error");
      return null;
    }
  };

  const platformColors = {
    youtube: "var(--youtube)",
    facebook: "var(--facebook)",
    instagram: "var(--instagram)",
    tiktok: "var(--tiktok)",
  };

  // Check if account is already linked - skip to step 2 if so
  useEffect(() => {
    const checkLinkedAccount = async () => {
      if (!user) {
        setCheckingAccount(false);
        return;
      }

      // For Instagram/TikTok - no OAuth linking needed
      if (task.platform === "instagram" || task.platform === "tiktok") {
        setCheckingAccount(false);
        return;
      }

      // For YouTube only - check if already linked (Facebook now uses screenshot)
      if (task.platform === "youtube") {
        // First check: Did we just come back from OAuth? (localStorage check)
        const oauthSuccess = localStorage.getItem("oauth_success");
        const oauthPlatform = localStorage.getItem("oauth_platform");

        if (oauthSuccess === "true" && oauthPlatform === task.platform) {
          console.log("Just returned from OAuth, skipping to step 2");
          setOauthCompleted(true);

          // For comment/post/share tasks, we need to get verification code first
          if (
            task.action === "comment" ||
            task.action === "post" ||
            task.action === "share"
          ) {
            // Stay on step 1 but show account linked - user needs to get code
            setStep(1);
          } else {
            setStep(2);
            setSessionStartTime(Date.now());
          }

          // Clear localStorage now that we've processed it
          localStorage.removeItem("oauth_success");
          localStorage.removeItem("oauth_task_id");
          localStorage.removeItem("oauth_platform");

          setCheckingAccount(false);
          return;
        }

        // Second check: Is token already in Firestore?
        try {
          const tokenDoc = await getDoc(doc(db, "tokens", user.uid));
          if (tokenDoc.exists()) {
            const data = tokenDoc.data();
            const isLinked =
              task.platform === "youtube" && data.youtube?.accessToken;

            if (isLinked) {
              console.log(`${task.platform} already linked (Firestore)`);
              setOauthCompleted(true);

              // For comment/post/share tasks, stay on step 1 to get code
              // For like/subscribe tasks, skip to step 2
              if (
                task.action !== "comment" &&
                task.action !== "post" &&
                task.action !== "share"
              ) {
                setStep(2);
                setSessionStartTime(Date.now());
              }
            }
          }
        } catch (err) {
          console.error("Error checking linked account:", err);
        }
      }

      setCheckingAccount(false);
    };

    checkLinkedAccount();
  }, [task.platform, task.action, user]);

  const getVerificationCode = async () => {
    setCodeLoading(true);
    try {
      const generateCode = httpsCallable(functions, "generateVerificationCode");
      const result = await generateCode({
        taskId: task.id,
        platform: task.platform,
      });
      setVerificationCode(result.data.code);

      // Start server session for Instagram/TikTok (anti-cheat)
      if (task.platform === "instagram" || task.platform === "tiktok") {
        await startServerSession();
      } else {
        setSessionStartTime(Date.now()); // For YouTube/Facebook, client-side is ok
      }

      setStep(2);
    } catch (error) {
      console.error("Error getting code:", error);
      showToast(error.message || "خطأ في الحصول على الكود", "error");
    }
    setCodeLoading(false);
  };

  const startOAuth = async () => {
    setLoading(true);
    try {
      const functionName =
        task.platform === "youtube"
          ? "getYouTubeAuthUrl"
          : "getFacebookAuthUrl";

      const getAuthUrl = httpsCallable(functions, functionName);
      const result = await getAuthUrl({
        taskId: task.id,
        userId: user.uid,
      });

      // Save task info before redirect
      localStorage.setItem("oauth_task_id", task.id);
      localStorage.setItem("oauth_platform", task.platform);

      // Redirect to OAuth provider
      window.location.href = result.data.url;
    } catch (error) {
      console.error("OAuth error:", error);
      showToast("خطأ في بدء عملية الربط", "error");
      setLoading(false);
    }
  };

  const verifyTask = async () => {
    // Check if screenshot is required but not provided
    if (needsScreenshot && !screenshot) {
      showToast("يجب رفع صورة الشاشة للتحقق", "error");
      return;
    }

    setLoading(true);
    try {
      let screenshotUrl = null;

      // Upload screenshot if provided
      if (screenshot && needsScreenshot) {
        setUploadingScreenshot(true);
        const {getStorage, ref, uploadBytes, getDownloadURL} = await import(
          "firebase/storage"
        );
        const storage = getStorage();
        const screenshotRef = ref(
          storage,
          `screenshots/${user.uid}/${task.id}_${Date.now()}.jpg`
        );
        await uploadBytes(screenshotRef, screenshot);
        screenshotUrl = await getDownloadURL(screenshotRef);
        setUploadingScreenshot(false);
      }

      let functionName;
      let params = {
        taskId: task.id,
        sessionId: sessionId, // Server-side session for anti-cheat
        screenshotUrl: screenshotUrl,
      };

      // Determine which function to call based on platform and action
      switch (task.platform) {
        case "youtube":
          if (task.action === "subscribe") {
            functionName = "verifyYouTubeSubscription";
            params.channelId = task.targetId;
            params.sessionStartTime = sessionStartTime; // YouTube still uses client time
          } else if (task.action === "like") {
            functionName = "verifyYouTubeLike";
            params.videoId = task.targetId;
            params.sessionStartTime = sessionStartTime;
          } else if (task.action === "comment") {
            functionName = "verifyYouTubeComment";
            params.videoId = task.targetId;
            params.sessionStartTime = sessionStartTime;
          } else {
            functionName = "verifyTimeBasedTask";
          }
          break;

        case "facebook":
        case "instagram":
        case "tiktok":
          // All these platforms use screenshot verification
          if (
            task.action === "comment" ||
            task.action === "post" ||
            task.action === "share"
          ) {
            functionName = "verifyCodeBasedTask";
          } else {
            functionName = "verifyTimeBasedTask";
          }
          break;

        default:
          functionName = "verifyTimeBasedTask";
      }

      console.log("Calling:", functionName, "with params:", params);

      const verifyFn = httpsCallable(functions, functionName);
      const result = await verifyFn(params);

      if (result.data.aiVerified) {
        // Task verified by AI automatically!
        showToast(`تم التحقق تلقائياً! ${result.data.message}`, "success");
        onComplete(task);
        onClose();
      } else if (result.data.trustBuilding) {
        // User is in trust building phase
        const remaining = result.data.remainingForAI;
        showToast(
          `تم الإرسال للمراجعة. أكمل ${remaining} مهمة لتفعيل التحقق التلقائي!`,
          "info"
        );
        onClose();
      } else if (result.data.pending) {
        // Task requires manual review
        if (result.data.aiAttempted) {
          showToast(
            `لم يتم التحقق تلقائياً. تم إرسال المهمة للمراجعة.`,
            "info"
          );
        } else {
          showToast(result.data.message, "info");
        }
        onClose();
      } else if (result.data.success) {
        // Task auto-verified (YouTube API, etc.)
        showToast(
          `تهانينا! حصلت على ${
            result.data.points || result.data.earnedPoints
          } نقطة`,
          "success"
        );
        onComplete(task);
        onClose();
      }
    } catch (error) {
      console.error("Verification error:", error);
      showToast(error.message || "فشل التحقق. تأكد من إكمال المهمة.", "error");
    }
    setLoading(false);
  };

  const openPlatform = () => {
    window.open(task.targetUrl, "_blank");
  };

  // Handle screenshot selection
  const handleScreenshotChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith("image/")) {
        showToast("يجب اختيار صورة", "error");
        return;
      }
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        showToast("حجم الصورة يجب أن يكون أقل من 5 ميجابايت", "error");
        return;
      }
      setScreenshot(file);
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshotPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Remove selected screenshot
  const removeScreenshot = () => {
    setScreenshot(null);
    setScreenshotPreview(null);
  };

  // Show loading while checking account status
  if (checkingAccount && task.platform === "youtube") {
    return (
      <div className="modal-overlay">
        <div
          className="modal-content"
          style={{textAlign: "center", padding: "40px"}}
        >
          <div className="spinner"></div>
          <p style={{marginTop: "20px"}}>جاري التحقق...</p>
        </div>
      </div>
    );
  }

  const renderInstructions = () => {
    // Determine if task requires admin approval (screenshot-based platforms)
    const requiresAdminApproval =
      task.platform === "instagram" ||
      task.platform === "tiktok" ||
      task.platform === "facebook"; // Facebook now uses screenshot verification

    // Comment tasks need code-based verification on ALL platforms
    if (task.action === "comment") {
      // If YouTube and linked, show success + code info
      if (task.platform === "youtube" && oauthCompleted) {
        return (
          <>
            <div
              className="oauth-success"
              style={{
                background: "rgba(52, 199, 89, 0.15)",
                borderRadius: "12px",
                padding: "12px",
                marginBottom: "16px",
                textAlign: "center",
              }}
            >
              <span style={{color: "var(--accent-success)"}}>✓ الحساب مرتبط بنجاح!</span>
            </div>
            <p className="instruction-text">
              الآن احصل على كود التحقق واكتبه في تعليق على المنشور.
            </p>
            <div className="verification-badge code">تحقق تلقائي بالكود</div>
          </>
        );
      }

      // Need to link first for YouTube
      if (task.platform === "youtube" && !oauthCompleted) {
        return (
          <>
            <p className="instruction-text">
              أولاً اربط حسابك، ثم ستحصل على كود فريد لكتابته في التعليق.
            </p>
            <div className="verification-badge oauth">
              ربط الحساب + كود التعليق
            </div>
          </>
        );
      }

      // Instagram/TikTok - code + admin approval
      return (
        <>
          <p className="instruction-text">
            ستحصل على كود فريد. اكتبه في تعليق على المنشور ثم سيتم مراجعته.
          </p>
          <div
            className="verification-badge"
            style={{
              background: "rgba(255, 149, 0, 0.15)",
              color: "var(--accent-warning)",
            }}
          >
            يتطلب موافقة المشرف
          </div>
        </>
      );
    }

    // Post/Share tasks need hashtag code
    if (task.action === "post" || task.action === "share") {
      // If YouTube and linked, show success + hashtag info
      if (task.platform === "youtube" && oauthCompleted) {
        return (
          <>
            <div
              className="oauth-success"
              style={{
                background: "rgba(52, 199, 89, 0.15)",
                borderRadius: "12px",
                padding: "12px",
                marginBottom: "16px",
                textAlign: "center",
              }}
            >
              <span style={{color: "var(--accent-success)"}}>✓ الحساب مرتبط بنجاح!</span>
            </div>
            <p className="instruction-text">
              الآن احصل على كود التحقق واكتبه كهاشتاق في منشورك.
            </p>
            <div className="verification-badge code">
              تحقق تلقائي بالهاشتاق
            </div>
          </>
        );
      }

      // Need to link first for YouTube
      if (task.platform === "youtube" && !oauthCompleted) {
        return (
          <>
            <p className="instruction-text">
              أولاً اربط حسابك، ثم ستحصل على كود فريد لكتابته كهاشتاق.
            </p>
            <div className="verification-badge oauth">
              ربط الحساب + هاشتاق
            </div>
          </>
        );
      }

      // Instagram/TikTok - hashtag + admin approval
      return (
        <>
          <p className="instruction-text">
            ستحصل على كود فريد. اكتبه كهاشتاق في منشورك ثم سيتم مراجعته.
          </p>
          <div
            className="verification-badge"
            style={{
              background: "rgba(255, 149, 0, 0.15)",
              color: "var(--accent-warning)",
            }}
          >
            يتطلب موافقة المشرف
          </div>
        </>
      );
    }

    // YouTube uses OAuth for likes/subscribes (auto-verified)
    if (task.platform === "youtube") {
      return (
        <>
          <p className="instruction-text">
            سيتم ربط حسابك للتحقق التلقائي من إكمال المهمة
          </p>
          <div className="verification-badge oauth">
            تحقق تلقائي عبر OAuth
          </div>
        </>
      );
    }

    // Facebook - uses screenshot verification now
    if (task.platform === "facebook") {
      return (
        <>
          <p className="instruction-text">
            افتح الرابط وأكمل المهمة ثم التقط صورة شاشة للتحقق.
          </p>
          <div
            className="verification-badge"
            style={{
              background: "rgba(255, 149, 0, 0.15)",
              color: "var(--accent-warning)",
            }}
          >
            صورة شاشة + موافقة المشرف
          </div>
        </>
      );
    }

    // Instagram/TikTok - check if trusted (10+ approved screenshot tasks)
    const remaining = TRUST_THRESHOLD - approvedScreenshotTasks;

    if (isTrustedUser) {
      return (
        <>
          <p className="instruction-text">
            افتح الرابط وأكمل المهمة. سيتم التحقق تلقائياً!
          </p>
          <div
            className="verification-badge"
            style={{
              background: "rgba(52, 199, 89, 0.15)",
              color: "var(--accent-success)",
            }}
          >
            تحقق تلقائي (مستخدم موثوق)
          </div>
        </>
      );
    }

    // New user - needs screenshot + admin review
    return (
      <>
        <p className="instruction-text">
          افتح الرابط وأكمل المهمة، ثم ارفع صورة الشاشة للتحقق.
        </p>
        <div
          className="verification-badge"
          style={{
            background: "rgba(255, 149, 0, 0.15)",
            color: "var(--accent-warning)",
          }}
        >
          صورة شاشة + موافقة المشرف
        </div>
        <div
          style={{
            marginTop: "12px",
            padding: "8px 12px",
            background: "rgba(0, 122, 255, 0.1)",
            borderRadius: "8px",
            fontSize: "13px",
            color: "var(--accent-primary)",
          }}
        >
          بقي {remaining} مهمة للحصول على التحقق التلقائي
        </div>
      </>
    );
  };

  const renderStep1Button = () => {
    // Comment and Post/Share tasks need verification code
    if (
      task.action === "comment" ||
      task.action === "post" ||
      task.action === "share"
    ) {
      // If YouTube and NOT linked yet, show link button first
      if (task.platform === "youtube" && !oauthCompleted) {
        return (
          <button
            className="primary-btn"
            onClick={startOAuth}
            disabled={loading}
          >
            {loading ? "جاري الربط..." : "ربط حساب يوتيوب"}
          </button>
        );
      }

      // Account is linked (or Instagram/TikTok/Facebook), show get code button
      return (
        <button
          className="primary-btn"
          onClick={getVerificationCode}
          disabled={codeLoading}
        >
          {codeLoading ? "جاري التحميل..." : "الحصول على كود التحقق"}
        </button>
      );
    }

    // YouTube needs OAuth linking for likes/subscribes
    if (task.platform === "youtube") {
      return (
        <button className="primary-btn" onClick={startOAuth} disabled={loading}>
          {loading ? "جاري الربط..." : "ربط حساب يوتيوب"}
        </button>
      );
    }

    // Instagram/TikTok follows - start server session and go to step 2
    return (
      <button
        className="primary-btn"
        onClick={async () => {
          const newSessionId = await startServerSession();
          if (newSessionId) {
            setStep(2);
          }
        }}
        disabled={loading}
      >
        {loading ? "جاري التحميل..." : "التالي"}
      </button>
    );
  };

  const renderStep2 = () => {
    const platformName = {
      youtube: "يوتيوب",
      facebook: "فيسبوك",
      instagram: "انستغرام",
      tiktok: "تيك توك",
    }[task.platform];

    // For comment tasks - show code UI
    if (task.action === "comment" && verificationCode) {
      return (
        <div className="step-content">
          <div className="verification-code-box">
            <p>كودك الفريد:</p>
            <div className="code-display">
              {verificationCode}
            </div>
            <button
              className="copy-btn"
              onClick={() => {
                navigator.clipboard.writeText(verificationCode);
                showToast("تم نسخ الكود", "success");
              }}
            >
              نسخ الكود
            </button>
          </div>

          <div className="instructions-box">
            <h4>الخطوات:</h4>
            <ol>
              <li>افتح الرابط أدناه</li>
              <li>
                اكتب تعليق يحتوي على الكود:{" "}
                <strong style={{color: "var(--accent-primary)"}}>{verificationCode}</strong>
              </li>
              {needsScreenshot && <li>التقط صورة شاشة تُظهر تعليقك</li>}
              <li>
                عد هنا {needsScreenshot ? "وارفع الصورة ثم " : "و"}اضغط "تحقق"
              </li>
            </ol>
          </div>

          <button className="primary-btn" onClick={openPlatform}>
            فتح {platformName}
          </button>

          {/* Screenshot Upload for Instagram/TikTok comments */}
          {needsScreenshot && (
            <div
              style={{
                marginTop: "20px",
                padding: "16px",
                background: "var(--bg-tertiary)",
                borderRadius: "12px",
                border: "1px dashed var(--separator-opaque)",
              }}
            >
              <h4 style={{margin: "0 0 12px", color: "var(--accent-warning)"}}>
                رفع صورة الشاشة
              </h4>

              {!screenshotPreview ? (
                <label
                  style={{
                    display: "block",
                    padding: "30px",
                    textAlign: "center",
                    cursor: "pointer",
                    background: "var(--bg-secondary)",
                    borderRadius: "8px",
                    border: "2px dashed var(--separator-opaque)",
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleScreenshotChange}
                    style={{display: "none"}}
                  />
                  <div style={{fontSize: "40px", marginBottom: "10px"}}>📷</div>
                  <div style={{color: "var(--text-tertiary)"}}>اضغط لاختيار صورة</div>
                </label>
              ) : (
                <div style={{textAlign: "center"}}>
                  <img
                    src={screenshotPreview}
                    alt="Screenshot preview"
                    style={{
                      maxWidth: "100%",
                      maxHeight: "200px",
                      borderRadius: "8px",
                      marginBottom: "12px",
                    }}
                  />
                  <button
                    onClick={removeScreenshot}
                    style={{
                      background: "var(--accent-error)",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      cursor: "pointer",
                    }}
                  >
                    حذف
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    // For post/share tasks - show hashtag UI
    if (
      (task.action === "post" || task.action === "share") &&
      verificationCode
    ) {
      const hashtag = `#SR_${verificationCode}`;

      return (
        <div className="step-content">
          <div
            className="verification-code-box"
            style={{
              background: "rgba(88, 86, 214, 0.1)",
            }}
          >
            <p style={{color: "var(--accent-secondary)"}}>هاشتاق التحقق:</p>
            <div
              className="code-display"
              style={{
                color: "var(--accent-secondary)",
              }}
            >
              {hashtag}
            </div>
            <button
              className="copy-btn"
              onClick={() => {
                navigator.clipboard.writeText(hashtag);
                showToast("تم نسخ الهاشتاق", "success");
              }}
            >
              نسخ الهاشتاق
            </button>
          </div>

          <div className="instructions-box">
            <h4>الخطوات:</h4>
            <ol>
              <li>انشر منشوراً جديداً على {platformName}</li>
              <li>
                أضف الهاشتاق:{" "}
                <strong style={{color: "var(--accent-secondary)"}}>{hashtag}</strong>
              </li>
              {needsScreenshot && (
                <li>التقط صورة شاشة تُظهر منشورك مع الهاشتاق</li>
              )}
              <li>
                عد هنا {needsScreenshot ? "وارفع الصورة ثم " : "و"}اضغط "تحقق"
              </li>
            </ol>
          </div>

          <button className="primary-btn" onClick={openPlatform}>
            فتح {platformName}
          </button>

          {/* Screenshot Upload for Instagram/TikTok posts */}
          {needsScreenshot && (
            <div
              style={{
                marginTop: "20px",
                padding: "16px",
                background: "var(--bg-tertiary)",
                borderRadius: "12px",
                border: "1px dashed var(--separator-opaque)",
              }}
            >
              <h4 style={{margin: "0 0 12px", color: "var(--accent-warning)"}}>
                رفع صورة الشاشة
              </h4>

              {!screenshotPreview ? (
                <label
                  style={{
                    display: "block",
                    padding: "30px",
                    textAlign: "center",
                    cursor: "pointer",
                    background: "var(--bg-secondary)",
                    borderRadius: "8px",
                    border: "2px dashed var(--separator-opaque)",
                  }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleScreenshotChange}
                    style={{display: "none"}}
                  />
                  <div style={{fontSize: "40px", marginBottom: "10px"}}>📷</div>
                  <div style={{color: "var(--text-tertiary)"}}>اضغط لاختيار صورة</div>
                </label>
              ) : (
                <div style={{textAlign: "center"}}>
                  <img
                    src={screenshotPreview}
                    alt="Screenshot preview"
                    style={{
                      maxWidth: "100%",
                      maxHeight: "200px",
                      borderRadius: "8px",
                      marginBottom: "12px",
                    }}
                  />
                  <button
                    onClick={removeScreenshot}
                    style={{
                      background: "var(--accent-error)",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      cursor: "pointer",
                    }}
                  >
                    حذف
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    // For likes/subscribes/follows after OAuth linking
    const actionName =
      {
        subscribe: "اشترك في القناة",
        like: "اعجب بالمنشور",
        follow: "تابع الحساب",
        page_like: "اعجب بالصفحة",
      }[task.action] || "أكمل المهمة";

    return (
      <div className="step-content">
        {oauthCompleted && (
          <div
            className="oauth-success"
            style={{
              background: "rgba(52, 199, 89, 0.15)",
              borderRadius: "12px",
              padding: "16px",
              marginBottom: "20px",
              textAlign: "center",
            }}
          >
            <span
              style={{fontSize: "32px", color: "var(--accent-success)"}}
            >
              ✓
            </span>
            <p style={{color: "var(--accent-success)", margin: "8px 0 0"}}>
              الحساب مرتبط بنجاح!
            </p>
          </div>
        )}

        <div className="instructions-box">
          <h4>الآن قم بالتالي:</h4>
          <ol>
            <li>اضغط الزر أدناه لفتح {platformName}</li>
            <li>{actionName}</li>
            {needsScreenshot && <li>التقط صورة شاشة تُظهر إكمال المهمة</li>}
            <li>
              عد هنا {needsScreenshot ? "وارفع الصورة ثم " : "و"}اضغط "تحقق"
            </li>
          </ol>
        </div>

        <button className="primary-btn" onClick={openPlatform}>
          فتح {platformName}
        </button>

        {/* Screenshot Upload Section - Only for non-trusted users on Instagram/TikTok */}
        {needsScreenshot && (
          <div
            style={{
              marginTop: "20px",
              padding: "16px",
              background: "var(--bg-tertiary)",
              borderRadius: "12px",
              border: "1px dashed var(--separator-opaque)",
            }}
          >
            <h4 style={{margin: "0 0 12px", color: "var(--accent-warning)"}}>
              رفع صورة الشاشة
            </h4>

            {!screenshotPreview ? (
              <label
                style={{
                  display: "block",
                  padding: "30px",
                  textAlign: "center",
                  cursor: "pointer",
                  background: "var(--bg-secondary)",
                  borderRadius: "8px",
                  border: "2px dashed var(--separator-opaque)",
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleScreenshotChange}
                  style={{display: "none"}}
                />
                <div style={{fontSize: "40px", marginBottom: "10px"}}>📷</div>
                <div style={{color: "var(--text-tertiary)"}}>اضغط لاختيار صورة</div>
                <div
                  style={{fontSize: "12px", color: "var(--text-quaternary)", marginTop: "4px"}}
                >
                  (الحد الأقصى 5 ميجابايت)
                </div>
              </label>
            ) : (
              <div style={{textAlign: "center"}}>
                <img
                  src={screenshotPreview}
                  alt="Screenshot preview"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "200px",
                    borderRadius: "8px",
                    marginBottom: "12px",
                  }}
                />
                <button
                  onClick={removeScreenshot}
                  style={{
                    background: "var(--accent-error)",
                    color: "white",
                    border: "none",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "14px",
                  }}
                >
                  حذف الصورة
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{background: `${platformColors[task.platform]}15`}}
        >
          <div
            className="modal-platform"
            style={{background: platformColors[task.platform]}}
          >
            <PlatformIcon platform={task.platform} size={32} />
          </div>
          <button className="close-btn" onClick={onClose}>
            ×
          </button>
          <h2>{task.title}</h2>
          <div className="modal-points">+{task.points} نقطة</div>
        </div>

        <div className="step-indicator">
          <div className={`step ${step >= 1 ? "active" : ""}`}>1</div>
          <div className="step-line"></div>
          <div className={`step ${step >= 2 ? "active" : ""}`}>2</div>
          <div className="step-line"></div>
          <div className={`step ${step >= 3 ? "active" : ""}`}>3</div>
        </div>

        <div className="modal-body">
          {step === 1 && (
            <div className="step-content">
              <p>{task.description}</p>
              {renderInstructions()}
              {renderStep1Button()}
            </div>
          )}

          {step === 2 && renderStep2()}

          {step >= 2 && (
            <button
              className="verify-btn"
              onClick={verifyTask}
              disabled={loading}
            >
              {loading ? "جاري التحقق..." : "✓ تحقق من الإكمال"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Tasks Page
function TasksPage() {
  const {user, userData} = useAuth();
  const [tasks, setTasks] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [filter, setFilter] = useState("all");
  const [toasts, setToasts] = useState([]);

  const showToast = (message, type = "info") => {
    const id = Date.now();
    setToasts((prev) => [...prev, {id, message, type}]);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Load tasks from Firestore
  useEffect(() => {
    const q = query(
      collection(db, "tasks"),
      where("isActive", "==", true),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskList = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setTasks(taskList);
    });

    return () => unsubscribe();
  }, []);

  // Load completed tasks
  useEffect(() => {
    if (!user) return;

    const q = collection(db, "users", user.uid, "completedTasks");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const completed = snapshot.docs.map((doc) => doc.id);
      setCompletedTasks(completed);
    });

    return () => unsubscribe();
  }, [user]);

  // *** AUTO-OPEN TASK AFTER OAUTH SUCCESS ***
  useEffect(() => {
    const oauthSuccess = localStorage.getItem("oauth_success");
    const oauthTaskId = localStorage.getItem("oauth_task_id");
    const oauthPlatform = localStorage.getItem("oauth_platform");

    if (oauthSuccess === "true" && oauthTaskId && tasks.length > 0) {
      console.log("OAuth success detected, looking for task:", oauthTaskId);

      // Find the task and open the modal
      const task = tasks.find((t) => t.id === oauthTaskId);
      if (task) {
        console.log("Found task, opening modal:", task.title);
        // Open modal immediately - localStorage will be cleared by TaskModal
        setSelectedTask(task);
        showToast(
          `تم ربط حساب ${
            oauthPlatform === "youtube" ? "يوتيوب" : "فيسبوك"
          } بنجاح!`,
          "success"
        );
      } else {
        // Task not found, clear localStorage
        localStorage.removeItem("oauth_success");
        localStorage.removeItem("oauth_task_id");
        localStorage.removeItem("oauth_platform");
      }
    }
  }, [tasks]);

  const filteredTasks = tasks.filter(
    (t) => filter === "all" || t.platform === filter
  );

  const handleTaskComplete = (task) => {
    setCompletedTasks((prev) => [...prev, task.id]);
  };

  const platforms = [
    {id: "all", name: "الكل", icon: "📱"},
    {id: "youtube", name: "يوتيوب", color: "var(--youtube)"},
    {id: "facebook", name: "فيسبوك", color: "var(--facebook)"},
    {id: "instagram", name: "انستغرام", color: "var(--instagram)"},
    {id: "tiktok", name: "تيك توك", color: "var(--tiktok)"},
  ];

  return (
    <div className="tasks-page">
      <div className="toast-container">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>

      <header className="page-header">
        <div className="header-top">
          <div className="user-stats">
            <div className="stat">
              <span className="stat-value">{userData?.totalPoints || 0}</span>
              <span className="stat-label">نقطة</span>
            </div>
            <div className="stat">
              <span className="stat-value">
                {userData?.tasksCompleted || 0}
              </span>
              <span className="stat-label">مهمة</span>
            </div>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <NotificationBell userId={user?.uid} />
          </div>
        </div>
        <h1>المهام المتاحة</h1>
      </header>

      <div className="filter-tabs">
        {platforms.map((p) => (
          <button
            key={p.id}
            className={`filter-tab ${filter === p.id ? "active" : ""}`}
            onClick={() => setFilter(p.id)}
            style={p.color && filter === p.id ? {background: p.color} : {}}
          >
            {p.icon ? p.icon : <PlatformIcon platform={p.id} size={16} />}
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      <div className="tasks-list">
        {filteredTasks.length === 0 ? (
          <div className="empty-state">
            <p>لا توجد مهام متاحة حالياً</p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              completed={completedTasks.includes(task.id)}
              onStart={setSelectedTask}
            />
          ))
        )}
      </div>

      {selectedTask && (
        <TaskModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onComplete={handleTaskComplete}
          showToast={showToast}
          userData={userData}
        />
      )}
    </div>
  );
}

// Wallet Page
function WalletPage() {
  const {user, userData} = useAuth();
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawMethod, setWithdrawMethod] = useState("zain_cash");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawDetails, setWithdrawDetails] = useState("");
  const [loading, setLoading] = useState(false);

  const handleWithdraw = async () => {
    const amount = parseInt(withdrawAmount);
    const currentBalance =
      userData?.availablePoints ?? userData?.totalPoints ?? 0;
    if (!amount || amount < 5000) {
      alert("الحد الأدنى للسحب 5000 نقطة");
      return;
    }
    if (amount > currentBalance) {
      alert("رصيد غير كافي");
      return;
    }

    setLoading(true);
    try {
      const requestWithdrawal = httpsCallable(functions, "requestWithdrawal");
      await requestWithdrawal({
        amount,
        method: withdrawMethod,
        details: {phone: withdrawDetails},
      });
      alert("تم إرسال طلب السحب بنجاح!");
      setShowWithdraw(false);
      setWithdrawAmount("");
      setWithdrawDetails("");
    } catch (error) {
      alert(error.message);
    }
    setLoading(false);
  };

  return (
    <div className="wallet-page">
      <header className="page-header">
        <div className="header-top">
          <h1>المحفظة</h1>
          <div className="header-actions">
            <ThemeToggle />
            <NotificationBell userId={user?.uid} />
          </div>
        </div>
      </header>

      <div className="balance-card">
        <div className="balance-label">رصيدك الحالي</div>
        <div className="balance-amount">
          {userData?.availablePoints ?? userData?.totalPoints ?? 0}
        </div>
        <div className="balance-currency">نقطة</div>
      </div>

      <div className="conversion-info">
        <p>1000 نقطة = 1 دولار</p>
        <p>الحد الأدنى للسحب: 5000 نقطة</p>
      </div>

      <button
        className="withdraw-btn"
        disabled={
          (userData?.availablePoints ?? userData?.totalPoints ?? 0) < 5000
        }
        onClick={() => setShowWithdraw(true)}
      >
        طلب سحب
      </button>

      {showWithdraw && (
        <div className="modal-overlay" onClick={() => setShowWithdraw(false)}>
          <div
            className="modal-content withdraw-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-btn"
              onClick={() => setShowWithdraw(false)}
            >
              ×
            </button>
            <h2>طلب سحب</h2>

            <div className="withdraw-form">
              <div className="form-group">
                <label>المبلغ (نقاط)</label>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="5000"
                  min="5000"
                  max={userData?.availablePoints ?? userData?.totalPoints ?? 0}
                />
              </div>

              <div className="form-group">
                <label>طريقة السحب</label>
                <select
                  value={withdrawMethod}
                  onChange={(e) => setWithdrawMethod(e.target.value)}
                >
                  <option value="zain_cash">زين كاش</option>
                  <option value="asia_hawala">آسيا حوالة</option>
                </select>
              </div>

              <div className="form-group">
                <label>رقم الهاتف / التفاصيل</label>
                <input
                  type="text"
                  value={withdrawDetails}
                  onChange={(e) => setWithdrawDetails(e.target.value)}
                  placeholder="07xxxxxxxxx"
                />
              </div>

              <button
                className="submit-withdraw-btn"
                onClick={handleWithdraw}
                disabled={loading}
              >
                {loading ? "جاري الإرسال..." : "إرسال طلب السحب"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Profile Page
function ProfilePage() {
  const {user, userData, logout} = useAuth();
  const {theme, setSpecificTheme} = useTheme();

  // Calculate trust level for AI verification (10 screenshot tasks threshold)
  const approvedScreenshotTasks = userData?.approvedScreenshotTasks || 0;
  const approvedTasks = userData?.approvedTasks || 0;
  const TRUST_THRESHOLD = 10;
  const isTrustedUser = approvedScreenshotTasks >= TRUST_THRESHOLD;
  const remaining = Math.max(0, TRUST_THRESHOLD - approvedScreenshotTasks);

  const trustLabel = isTrustedUser ? "مستخدم موثوق" : "مستخدم جديد";
  const trustColor = isTrustedUser ? "var(--accent-success)" : "var(--accent-warning)";

  return (
    <div className="profile-page">
      <header className="page-header">
        <div className="header-top">
          <h1>الملف الشخصي</h1>
          <div className="header-actions">
            <ThemeToggle />
            <NotificationBell userId={user?.uid} />
          </div>
        </div>
      </header>

      <div className="profile-card">
        <img
          src={user?.photoURL || "/default-avatar.png"}
          alt="Profile"
          className="profile-avatar"
        />
        <h2>{userData?.displayName || "مستخدم"}</h2>
        <p>{user?.email}</p>

        {/* Trust Level Badge */}
        <div
          style={{
            marginTop: "12px",
            padding: "8px 16px",
            borderRadius: "20px",
            background: `${trustColor}20`,
            color: trustColor,
            fontWeight: "600",
            fontSize: "14px",
          }}
        >
          {trustLabel}
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{userData?.totalPoints || 0}</div>
          <div className="stat-label">إجمالي النقاط</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{userData?.tasksCompleted || 0}</div>
          <div className="stat-label">مهام مكتملة</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{approvedScreenshotTasks}</div>
          <div className="stat-label">مهام معتمدة</div>
        </div>
      </div>

      {/* Theme Settings */}
      <div className="settings-section">
        <div className="settings-section-title">المظهر</div>
        <div className="settings-item">
          <span className="settings-item-label">سمة التطبيق</span>
          <div className="theme-selector">
            <button
              className={`theme-option ${theme === 'system' ? 'active' : ''}`}
              onClick={() => setSpecificTheme('system')}
            >
              تلقائي
            </button>
            <button
              className={`theme-option ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setSpecificTheme('light')}
            >
              فاتح
            </button>
            <button
              className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setSpecificTheme('dark')}
            >
              داكن
            </button>
          </div>
        </div>
      </div>

      {/* Trust Progress */}
      {!isTrustedUser && (
        <div
          style={{
            background: "var(--bg-secondary)",
            borderRadius: "16px",
            padding: "16px",
            margin: "16px 24px",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div style={{marginBottom: "8px", fontWeight: "600"}}>
            التقدم نحو التحقق التلقائي
          </div>
          <div style={{fontSize: "14px", color: "var(--text-tertiary)", marginBottom: "12px"}}>
            أكمل {remaining} مهمة أخرى بنجاح لتفعيل التحقق التلقائي الفوري
          </div>
          <div
            style={{
              background: "var(--bg-tertiary)",
              borderRadius: "10px",
              height: "8px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                background: trustColor,
                height: "100%",
                width: `${(approvedScreenshotTasks / TRUST_THRESHOLD) * 100}%`,
                borderRadius: "10px",
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div style={{fontSize: "12px", color: "var(--text-quaternary)", marginTop: "8px"}}>
            {approvedScreenshotTasks} / {TRUST_THRESHOLD} مهمة معتمدة
          </div>
        </div>
      )}

      {isTrustedUser && (
        <div
          style={{
            background: "rgba(52, 199, 89, 0.1)",
            borderRadius: "16px",
            padding: "16px",
            margin: "16px 24px",
            textAlign: "center",
          }}
        >
          <div style={{fontSize: "24px", marginBottom: "8px"}}>✓</div>
          <div style={{color: "var(--accent-success)", fontWeight: "600"}}>
            تم تفعيل التحقق التلقائي!
          </div>
          <div style={{fontSize: "13px", color: "var(--text-tertiary)", marginTop: "8px"}}>
            مهامك تُراجع فورياً بدون انتظار المشرف
          </div>
        </div>
      )}

      <button className="logout-btn" onClick={logout}>
        تسجيل الخروج
      </button>
    </div>
  );
}

// Navigation Component
function Navigation({currentPage, setCurrentPage}) {
  const pages = [
    {id: "tasks", label: "المهام", icon: "📋"},
    {id: "wallet", label: "المحفظة", icon: "💰"},
    {id: "profile", label: "حسابي", icon: "👤"},
  ];

  return (
    <nav className="bottom-nav">
      {pages.map((page) => (
        <button
          key={page.id}
          className={`nav-item ${currentPage === page.id ? "active" : ""}`}
          onClick={() => setCurrentPage(page.id)}
        >
          <span className="nav-icon">{page.icon}</span>
          <span className="nav-label">{page.label}</span>
        </button>
      ))}
    </nav>
  );
}

// User App Component (for regular users)
function UserApp() {
  const [currentPage, setCurrentPage] = useState("tasks");

  return (
    <div className="app">
      {currentPage === "tasks" && <TasksPage />}
      {currentPage === "wallet" && <WalletPage />}
      {currentPage === "profile" && <ProfilePage />}
      <Navigation currentPage={currentPage} setCurrentPage={setCurrentPage} />
    </div>
  );
}

// Admin App Component (with logout)
function AdminApp() {
  const {user, logout} = useAuth();

  return <AdminPanel user={user} onLogout={logout} />;
}

// Root App with Auth Check
export default function App() {
  // If this is an OAuth callback, show callback handler
  if (isCallback) {
    return <OAuthCallback />;
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    </ThemeProvider>
  );
}

// Auth Consumer - Routes based on role
function AuthConsumer() {
  const {user, userData, loading} = useAuth();

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner"></div>
        <p>جاري التحميل...</p>
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return <LoginPage />;
  }

  // Admin user -> Admin Panel
  if (userData?.role === "admin") {
    return <AdminApp />;
  }

  // Regular user -> User App
  return <UserApp />;
}
