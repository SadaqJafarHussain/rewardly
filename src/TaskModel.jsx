// =====================================================
// UPDATED TaskModal - Handles OAuth return properly
// =====================================================

// In your TaskModal component, UPDATE the useEffect that checks for OAuth:

// REPLACE this old useEffect:
/*
useEffect(() => {
  const oauthSuccess = localStorage.getItem("oauth_success");
  const oauthPlatform = localStorage.getItem("oauth_platform");
  
  if (oauthSuccess === "true" && oauthPlatform === task.platform) {
    localStorage.removeItem("oauth_success");
    localStorage.removeItem("oauth_platform");
    localStorage.removeItem("oauth_task_id");
    
    setOauthCompleted(true);
    setStep(2);
    showToast("تم ربط الحساب بنجاح!", "success");
  }
}, [task.platform, showToast]);
*/

// WITH THIS NEW VERSION:
useEffect(() => {
  // Check if account is already linked (from Firestore)
  const checkLinkedAccount = async () => {
    if (!user) return;

    try {
      const tokenDoc = await getDoc(doc(db, "tokens", user.uid));
      if (tokenDoc.exists()) {
        const data = tokenDoc.data();
        if (task.platform === "youtube" && data.youtube?.accessToken) {
          setOauthCompleted(true);
          setStep(2); // Skip linking, go to step 2
        } else if (task.platform === "facebook" && data.facebook?.accessToken) {
          setOauthCompleted(true);
          setStep(2); // Skip linking, go to step 2
        }
      }
    } catch (err) {
      console.error("Error checking linked account:", err);
    }
  };

  checkLinkedAccount();
}, [task.platform, user]);

// =====================================================
// COMPLETE UPDATED TaskModal COMPONENT
// =====================================================

function TaskModal({ task, onClose, onComplete, showToast }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [verificationCode, setVerificationCode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [oauthCompleted, setOauthCompleted] = useState(false);
  const [checkingAccount, setCheckingAccount] = useState(true);

  const platformColors = {
    youtube: "#ff0000",
    facebook: "#1877f2",
    instagram: "#e4405f",
    tiktok: "#00f2ea",
  };

  // Check if account is already linked
  useEffect(() => {
    const checkLinkedAccount = async () => {
      if (!user) {
        setCheckingAccount(false);
        return;
      }

      // For Instagram/TikTok - no linking needed for time-based tasks
      if (
        (task.platform === "instagram" || task.platform === "tiktok") &&
        task.verificationMethod !== "code"
      ) {
        setCheckingAccount(false);
        return;
      }

      try {
        const tokenDoc = await getDoc(doc(db, "tokens", user.uid));
        if (tokenDoc.exists()) {
          const data = tokenDoc.data();
          if (task.platform === "youtube" && data.youtube?.accessToken) {
            console.log("YouTube already linked");
            setOauthCompleted(true);
            setStep(2);
          } else if (
            task.platform === "facebook" &&
            data.facebook?.accessToken
          ) {
            console.log("Facebook already linked");
            setOauthCompleted(true);
            setStep(2);
          }
        }
      } catch (err) {
        console.error("Error checking linked account:", err);
      }
      setCheckingAccount(false);
    };

    checkLinkedAccount();
  }, [task.platform, task.verificationMethod, user]);

  const getVerificationCode = async () => {
    setCodeLoading(true);
    try {
      const generateCode = httpsCallable(functions, "generateVerificationCode");
      const result = await generateCode({
        taskId: task.id,
        platform: task.platform,
      });
      setVerificationCode(result.data.code);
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

      // Save info before redirect
      localStorage.setItem("oauth_task_id", task.id);
      localStorage.setItem("oauth_platform", task.platform);

      // Redirect
      window.location.href = result.data.url;
    } catch (error) {
      console.error("OAuth error:", error);
      showToast("خطأ في بدء عملية الربط", "error");
      setLoading(false);
    }
  };

  const verifyTask = async () => {
    setLoading(true);
    try {
      let functionName;
      let params = { taskId: task.id };

      switch (task.platform) {
        case "youtube":
          functionName =
            task.action === "subscribe"
              ? "verifyYouTubeSubscription"
              : "verifyYouTubeLike";
          params.channelId = task.targetId;
          params.videoId = task.targetId;
          break;
        case "facebook":
          functionName = "verifyFacebookTask";
          break;
        case "instagram":
        case "tiktok":
          if (task.verificationMethod === "code") {
            functionName = "verifyCodeBasedTask";
          } else {
            functionName = "verifyTimeBasedTask";
          }
          break;
        default:
          functionName = "verifyTimeBasedTask";
      }

      const verifyFn = httpsCallable(functions, functionName);
      const result = await verifyFn(params);

      if (result.data.success) {
        showToast(`🎉 تهانينا! حصلت على ${result.data.points} نقطة`, "success");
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

  // Show loading while checking account status
  if (
    checkingAccount &&
    (task.platform === "youtube" || task.platform === "facebook")
  ) {
    return (
      <div className="modal-overlay">
        <div
          className="modal-content"
          style={{ textAlign: "center", padding: "40px" }}
        >
          <div className="spinner"></div>
          <p style={{ color: "white", marginTop: "20px" }}>جاري التحقق...</p>
        </div>
      </div>
    );
  }

  const renderInstructions = () => {
    if (task.platform === "youtube" || task.platform === "facebook") {
      return (
        <>
          <p className="instruction-text">
            سيتم ربط حسابك للتحقق التلقائي من إكمال المهمة
          </p>
          <div className="verification-badge oauth">🔐 تحقق آمن عبر OAuth</div>
        </>
      );
    } else if (task.verificationMethod === "code") {
      return (
        <>
          <p className="instruction-text">
            ستحصل على كود فريد. اكتبه في تعليق على المنشور للتحقق.
          </p>
          <div className="verification-badge code">🔑 تحقق برمز التعليق</div>
        </>
      );
    } else {
      return (
        <>
          <p className="instruction-text">
            افتح الرابط وأكمل المهمة ثم عد للتحقق
          </p>
          <div className="verification-badge time">⏱️ تحقق بالوقت</div>
        </>
      );
    }
  };

  const renderStep1 = () => {
    if (task.platform === "youtube" || task.platform === "facebook") {
      return (
        <button className="primary-btn" onClick={startOAuth} disabled={loading}>
          {loading ? (
            <>
              <span className="btn-spinner"></span>
              جاري الربط...
            </>
          ) : (
            `ربط حساب ${task.platform === "youtube" ? "يوتيوب" : "فيسبوك"}`
          )}
        </button>
      );
    } else if (task.verificationMethod === "code") {
      return (
        <button
          className="primary-btn"
          onClick={getVerificationCode}
          disabled={codeLoading}
        >
          {codeLoading ? "جاري التحميل..." : "الحصول على كود التحقق"}
        </button>
      );
    } else {
      return (
        <button className="primary-btn" onClick={() => setStep(2)}>
          التالي
        </button>
      );
    }
  };

  const renderStep2 = () => {
    if (task.verificationMethod === "code" && verificationCode) {
      return (
        <div className="step-content">
          <div className="verification-code-box">
            <p>كودك الفريد:</p>
            <div className="code-display">{verificationCode}</div>
            <button
              className="copy-btn"
              onClick={() => {
                navigator.clipboard.writeText(verificationCode);
                showToast("تم نسخ الكود", "success");
              }}
            >
              📋 نسخ
            </button>
          </div>

          <div className="instructions-box">
            <h4>الخطوات:</h4>
            <ol>
              <li>افتح الرابط أدناه</li>
              <li>
                اكتب تعليق يحتوي على الكود: <strong>{verificationCode}</strong>
              </li>
              <li>عد هنا واضغط "تحقق"</li>
            </ol>
          </div>

          <button className="primary-btn" onClick={openPlatform}>
            فتح {task.platform === "instagram" ? "انستغرام" : "تيك توك"}
          </button>
        </div>
      );
    } else {
      const platformName = {
        youtube: "يوتيوب",
        facebook: "فيسبوك",
        instagram: "انستغرام",
        tiktok: "تيك توك",
      }[task.platform];

      const actionName =
        {
          subscribe: "اشترك في القناة",
          like: "اعجب بالصفحة",
          follow: "تابع الحساب",
        }[task.action] || "أكمل المهمة";

      return (
        <div className="step-content">
          {oauthCompleted && (
            <div className="oauth-success">
              <span className="success-icon">✓</span>
              <p>الحساب مرتبط بنجاح!</p>
            </div>
          )}

          <div className="instructions-box">
            <h4>الآن قم بالتالي:</h4>
            <ol>
              <li>اضغط الزر أدناه لفتح {platformName}</li>
              <li>{actionName}</li>
              <li>عد هنا واضغط "تحقق"</li>
            </ol>
          </div>

          <button className="primary-btn" onClick={openPlatform}>
            فتح {platformName}
          </button>
        </div>
      );
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-header"
          style={{ background: `${platformColors[task.platform]}20` }}
        >
          <div
            className="modal-platform"
            style={{ background: platformColors[task.platform] }}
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
              {renderStep1()}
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
