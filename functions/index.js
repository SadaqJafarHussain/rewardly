/**
 * Social Rewards App - Professional Cloud Functions
 * Complete Verification System for All Platforms
 *
 * Verification Methods:
 * - YouTube: Real OAuth API verification
 * - Facebook: OAuth linking + API verification
 * - Instagram/TikTok: AI Screenshot verification (Gemini)
 * - Comments: Code-based verification
 *
 * Anti-Cheat:
 * - Server-side session tracking
 * - Screenshot hash detection
 * - Rate limiting
 * - Suspicious activity logging
 * - AI fraud detection
 */

const functions = require("firebase-functions");
const admin = require("firebase-admin");
const {google} = require("googleapis");
const axios = require("axios");
const crypto = require("crypto");
const {GoogleGenerativeAI} = require("@google/generative-ai");

admin.initializeApp();
const db = admin.firestore();

// ==========================================
// CONFIGURATION (Use environment variables for secrets)
// Set with: firebase functions:config:set gemini.api_key="YOUR_KEY"
// ==========================================
const CONFIG = {
  gemini: {
    apiKey: functions.config().gemini?.api_key || process.env.GEMINI_API_KEY || "",
    model: "gemini-2.0-flash",
  },
  youtube: {
    clientId: functions.config().youtube?.client_id || process.env.YOUTUBE_CLIENT_ID || "",
    clientSecret: functions.config().youtube?.client_secret || process.env.YOUTUBE_CLIENT_SECRET || "",
  },
  facebook: {
    appId: functions.config().facebook?.app_id || process.env.FACEBOOK_APP_ID || "",
    appSecret: functions.config().facebook?.app_secret || process.env.FACEBOOK_APP_SECRET || "",
  },
  app: {
    baseUrl: functions.config().app?.base_url || process.env.APP_BASE_URL || "https://social-reqards-webapp.web.app",
  },
  antiCheat: {
    // Minimum time user must spend on task (seconds)
    minTimeOnTask: {
      like: 10,
      post_like: 10, // Like a specific post
      follow: 15,
      subscribe: 15,
      comment: 25,
      post_comment: 25, // Comment on a specific post
      share: 20,
      post: 45,
      page_like: 15,
      video_like: 10, // Like a video
      video_comment: 25, // Comment on a video
    },
    // Maximum session age (prevent pre-generated sessions)
    maxSessionAge: 30 * 60, // 30 minutes
    // Trust threshold for auto-approval
    trustedUserThreshold: 20, // 20 approved tasks = trusted
    // Daily limits by trust level
    dailyLimits: {
      new: 10, // 0-19 approved tasks
      trusted: 30, // 20+ approved tasks
    },
    // Rate limiting
    rateLimits: {
      verifyPerMinute: 5,
      screenshotPerHour: 20,
    },
  },
};

// ==========================================
// ANTI-CHEAT HELPER FUNCTIONS
// ==========================================

// ==========================================
// ARABIC IRAQI DIALECT COMMENTS GENERATOR
// ==========================================

// Iraqi Arabic comment templates organized by content type
const IRAQI_COMMENTS = {
  // Comments for videos/content appreciation
  content: [
    "والله محتوى روعة، يستاهل كل خير",
    "ماشاءالله عليك، محتوى جبار",
    "الله يوفقك، محتوى راقي جداً",
    "واو! هذا الشي اللي كنت ادور عليه",
    "والله استمتعت بالمحتوى، استمر",
    "شكراً على هالمحتوى الحلو",
    "دائماً متميز والله",
    "محتوى يستاهل المتابعة",
    "الله يعطيك العافية على هالمجهود",
    "مبدع كعادتك، تستاهل كل خير",
  ],
  // Comments for music/entertainment
  entertainment: [
    "حلووو والله، يجنن",
    "روعة! عجبني وايد",
    "شي يرفع المعنويات والله",
    "دايماً تجيب شي حلو",
    "واو واو! هذا الشي",
    "الله يحفظك، روعة",
    "يستاهل مليون لايك",
    "مبدع والله ماعندك منافس",
    "شي خرافي، استمر",
    "تستاهل كل الدعم",
  ],
  // Comments for educational/informative content
  educational: [
    "معلومات قيمة، شكراً الك",
    "والله استفدت وايد، جزاك الله خير",
    "شرح واضح ومفهوم، بارك الله فيك",
    "هيچ معلومة ما كنت اعرفها، شكراً",
    "الله يجزيك خير على هالفائدة",
    "محتوى تعليمي راقي، استمر",
    "شكراً على نشر العلم والفائدة",
    "معلومات ذهبية، الله يوفقك",
    "زين سويت، الناس تحتاج هيچ محتوى",
    "فائدة عظيمة، جعله بميزان حسناتك",
  ],
  // General supportive comments
  support: [
    "موفق انشاءالله دائماً",
    "الله يوفقك ويسعدك",
    "متابعك وفخور فيك",
    "استمر ولا تتوقف",
    "دعمي الك دايمي",
    "من أحلى المحتوى اللي شفته",
    "تستاهل الأفضل دائماً",
    "مشاءالله عليك، عاشت الايادي",
    "ربي يوفقك ويحقق أمانيك",
    "لايك ومتابعة، تستاهل",
  ],
  // Comments for products/pages
  product: [
    "منتج رائع، الله يبارك",
    "جودة عالية ماشاءالله",
    "شغل متقن، تستاهلون النجاح",
    "خدمة ممتازة وناس محترمين",
    "موفقين انشاءالله",
    "الله يعطيكم العافية",
    "صفحة تستاهل المتابعة",
    "منتجات تجنن، استمروا",
    "أحسنتم، شغل احترافي",
    "نجاح باهر انشاءالله",
  ],
  // Short enthusiastic comments
  short: [
    "روعة!",
    "جميل جداً",
    "ماشاءالله!",
    "يجنن!",
    "رائع!",
    "حلو وايد",
    "عاشت الايادي",
    "مبدع!",
    "تحفة!",
    "يستاهل!",
  ],
};

// Generate a short unique identifier
function generateShortId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "";
  for (let i = 0; i < 6; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

// Generate an Iraqi Arabic comment with embedded unique ID
function generateIraqiComment(taskAction, platform) {
  const shortId = generateShortId();

  // Select appropriate comment category based on task
  let categories;
  switch (taskAction) {
    case "subscribe":
    case "follow":
      categories = ["support", "content", "short"];
      break;
    case "like":
    case "post_like":
    case "video_like":
      categories = ["short", "entertainment", "support"];
      break;
    case "comment":
    case "post_comment":
    case "video_comment":
      categories = ["content", "educational", "entertainment", "support"];
      break;
    case "post":
    case "share":
      categories = ["product", "support", "content"];
      break;
    case "page_like":
      categories = ["product", "support"];
      break;
    default:
      categories = ["support", "content", "short"];
  }

  // Pick a random category
  const category = categories[Math.floor(Math.random() * categories.length)];
  const comments = IRAQI_COMMENTS[category];

  // Pick a random comment from the category
  const baseComment = comments[Math.floor(Math.random() * comments.length)];

  // Add the unique identifier in a natural way
  // Format: "Comment text [RW_XXXXXX]"
  const fullComment = `${baseComment} [RW_${shortId}]`;

  return {
    comment: fullComment,
    code: shortId, // Store just the ID for verification
    baseComment: baseComment,
  };
}

// Legacy function for backward compatibility
function generateCode() {
  return generateShortId();
}

// Hash screenshot URL to detect reuse
function hashScreenshot(url) {
  return crypto.createHash("md5").update(url).digest("hex");
}

// Check if user is trusted (20+ approved tasks)
function isTrustedUser(approvedTasks) {
  return (approvedTasks || 0) >= CONFIG.antiCheat.trustedUserThreshold;
}

// Get daily limit based on trust
function getDailyLimit(approvedTasks) {
  return isTrustedUser(approvedTasks)
    ? CONFIG.antiCheat.dailyLimits.trusted
    : CONFIG.antiCheat.dailyLimits.new;
}

// Log suspicious activity
async function logSuspiciousActivity(userId, type, details) {
  try {
    await db.collection("suspiciousActivity").add({
      userId: userId,
      type: type,
      details: details,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.warn(`SUSPICIOUS: ${type} - User: ${userId}`, details);
  } catch (e) {
    console.error("Failed to log suspicious activity:", e);
  }
}

// Create server-side session
async function createTaskSession(userId, taskId) {
  const sessionId = crypto.randomBytes(16).toString("hex");
  await db.collection("taskSessions").doc(sessionId).set({
    userId: userId,
    taskId: taskId,
    startTime: admin.firestore.FieldValue.serverTimestamp(),
    startTimeMs: Date.now(),
    used: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return sessionId;
}

// Validate server-side session
async function validateTaskSession(sessionId, userId, taskId) {
  if (!sessionId) {
    return {valid: false, message: "معرف الجلسة مطلوب"};
  }

  const sessionDoc = await db.collection("taskSessions").doc(sessionId).get();

  if (!sessionDoc.exists) {
    await logSuspiciousActivity(userId, "INVALID_SESSION", {sessionId, taskId});
    return {valid: false, message: "جلسة غير صالحة"};
  }

  const session = sessionDoc.data();

  // Check ownership
  if (session.userId !== userId || session.taskId !== taskId) {
    await logSuspiciousActivity(userId, "SESSION_MISMATCH", {
      sessionId,
      taskId,
    });
    return {valid: false, message: "جلسة غير صالحة"};
  }

  // Check if already used
  if (session.used) {
    await logSuspiciousActivity(userId, "SESSION_REUSE", {sessionId, taskId});
    return {valid: false, message: "تم استخدام هذه الجلسة مسبقاً"};
  }

  // Check session age
  const sessionAge = (Date.now() - session.startTimeMs) / 1000;
  if (sessionAge > CONFIG.antiCheat.maxSessionAge) {
    return {valid: false, message: "انتهت صلاحية الجلسة. ابدأ المهمة من جديد."};
  }

  return {
    valid: true,
    timeSpent: sessionAge,
    startTimeMs: session.startTimeMs,
  };
}

// Mark session as used
async function markSessionUsed(sessionId) {
  await db.collection("taskSessions").doc(sessionId).update({
    used: true,
    usedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}

// Check rate limiting - simplified to avoid index requirement
async function checkRateLimit(userId, type) {
  // Use a per-user document approach instead of querying
  const rateLimitRef = db.collection("rateLimits").doc(`${userId}_${type}`);
  const rateLimitDoc = await rateLimitRef.get();

  const now = Date.now();
  const windowMs = type === "verify" ? 60 * 1000 : 60 * 60 * 1000; // 1 min or 1 hour
  const limit =
    type === "verify"
      ? CONFIG.antiCheat.rateLimits.verifyPerMinute
      : CONFIG.antiCheat.rateLimits.screenshotPerHour;

  if (rateLimitDoc.exists) {
    const data = rateLimitDoc.data();
    const timestamps = (data.timestamps || []).filter(
      (ts) => now - ts < windowMs
    );

    if (timestamps.length >= limit) {
      await logSuspiciousActivity(userId, "RATE_LIMIT_EXCEEDED", {
        type,
        count: timestamps.length,
      });
      return false;
    }

    // Add current timestamp
    timestamps.push(now);
    await rateLimitRef.update({
      timestamps,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    });
  } else {
    // Create new document
    await rateLimitRef.set({
      userId,
      type,
      timestamps: [now],
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  return true;
}

// Check for screenshot reuse
async function checkScreenshotReuse(userId, screenshotUrl) {
  if (!screenshotUrl) return {reused: false};

  const hash = hashScreenshot(screenshotUrl);

  // Check if this hash was used before
  const existing = await db
    .collection("screenshotHashes")
    .where("hash", "==", hash)
    .limit(1)
    .get();

  if (!existing.empty) {
    const existingData = existing.docs[0].data();
    // Allow same user to have same hash (might be re-uploading)
    // But flag if different task
    if (existingData.userId !== userId) {
      await logSuspiciousActivity(userId, "SCREENSHOT_REUSE_OTHER_USER", {
        hash,
      });
      return {reused: true, message: "صورة مستخدمة من قبل"};
    }
  }

  // Store hash
  await db.collection("screenshotHashes").add({
    hash: hash,
    userId: userId,
    url: screenshotUrl,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return {reused: false};
}

// ==========================================
// AI SCREENSHOT VERIFICATION (Gemini)
// ==========================================

async function verifyScreenshotWithAI(screenshotUrl, task) {
  try {
    // Initialize Google AI
    const genAI = new GoogleGenerativeAI(CONFIG.gemini.apiKey);
    const model = genAI.getGenerativeModel({model: CONFIG.gemini.model});

    // Download image and convert to base64
    const imageResponse = await axios.get(screenshotUrl, {
      responseType: "arraybuffer",
      timeout: 30000,
    });
    const base64Image = Buffer.from(imageResponse.data).toString("base64");
    const mimeType = imageResponse.headers["content-type"] || "image/jpeg";

    console.log(
      "Downloaded image, size:",
      base64Image.length,
      "bytes, type:",
      mimeType
    );

    // Build verification prompt based on task type
    const platformNames = {
      tiktok: "TikTok",
      instagram: "Instagram",
      facebook: "Facebook",
      youtube: "YouTube",
    };

    const actionDescriptions = {
      like: "liked (heart icon should be red/filled)",
      post_like: "liked (heart icon should be red/filled)",
      follow: 'following (follow button should show "Following" or similar)',
      subscribe: "subscribed (subscribe button should be active/subscribed)",
      comment: "commented (comment should be visible)",
      post_comment: "commented (comment should be visible)",
      share: "shared",
      save: "saved",
      repost: "reposted",
    };

    const platform = platformNames[task.platform] || task.platform;
    const action = actionDescriptions[task.action] || task.action;

    const prompt = `You are a screenshot verification AI for a social media rewards app. Analyze this screenshot and verify if the user completed the task.

TASK DETAILS:
- Platform: ${platform}
- Required Action: ${action}
- Target: ${task.targetUrl || task.title || "N/A"}

VERIFICATION RULES:
1. Check if the screenshot is from ${platform} app or website
2. Check if the ${
      task.action
    } action has been completed (look for visual indicators)
3. Look for signs of image editing or manipulation
4. The screenshot should be recent and authentic

RESPOND IN THIS EXACT JSON FORMAT ONLY (no other text):
{
  "verified": true/false,
  "confidence": 0-100,
  "platform_detected": "platform name or unknown",
  "action_detected": "what action is visible",
  "reasons": ["reason 1", "reason 2"],
  "is_fake": true/false,
  "fake_indicators": ["indicator 1"] or []
}

Be strict but fair. If you're at least 70% confident the task was completed legitimately, mark as verified.`;

    // Call Gemini using SDK
    console.log("Calling Gemini API with SDK, model:", CONFIG.gemini.model);

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: mimeType,
      },
    };

    const result = await model.generateContent([prompt, imagePart]);
    const response = await result.response;
    const aiText = response.text();

    console.log("AI Response received, length:", aiText.length);

    // Extract JSON from response
    const jsonMatch = aiText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("AI response not JSON:", aiText);
      return {
        verified: false,
        confidence: 0,
        reasons: ["فشل في تحليل الصورة"],
        requiresManualReview: true,
      };
    }

    const aiResult = JSON.parse(jsonMatch[0]);

    console.log("AI Result:", JSON.stringify(aiResult));

    // Determine status based on AI result
    let status = "rejected";
    let decision = "لم يتم التحقق";

    if (aiResult.is_fake) {
      status = "fake_detected";
      decision = "صورة مزيفة مكتشفة";
    } else if (aiResult.verified && aiResult.confidence >= 70) {
      status = "approved";
      decision = "تم التحقق بنجاح";
    } else if (aiResult.confidence >= 50 && aiResult.confidence < 70) {
      status = "manual_review";
      decision = "أرسل للمراجعة اليدوية - ثقة منخفضة";
    } else {
      status = "manual_review";
      decision = "أرسل للمراجعة اليدوية - لم يتم التأكد";
    }

    // Log AI verification with status
    await db.collection("aiVerificationLogs").add({
      screenshotUrl,
      taskId: task.id || "unknown",
      platform: task.platform,
      action: task.action,
      aiResult: aiResult,
      status: status,
      decision: decision,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Decision logic
    if (aiResult.is_fake) {
      return {
        verified: false,
        confidence: aiResult.confidence,
        reasons: aiResult.fake_indicators || ["تم اكتشاف تعديل على الصورة"],
        isFake: true,
      };
    }

    if (aiResult.verified && aiResult.confidence >= 70) {
      return {
        verified: true,
        confidence: aiResult.confidence,
        reasons: aiResult.reasons || ["تم التحقق بنجاح"],
        platformDetected: aiResult.platform_detected,
        actionDetected: aiResult.action_detected,
      };
    }

    // Low confidence - could require manual review
    if (aiResult.confidence >= 50 && aiResult.confidence < 70) {
      return {
        verified: false,
        confidence: aiResult.confidence,
        reasons: aiResult.reasons || ["نسبة التحقق منخفضة"],
        requiresManualReview: true,
      };
    }

    return {
      verified: false,
      confidence: aiResult.confidence,
      reasons: aiResult.reasons || ["لم يتم التحقق من إكمال المهمة"],
    };
  } catch (error) {
    console.error("AI Verification Error:", error.message);
    if (error.response) {
      console.error("API Response Status:", error.response.status);
      console.error("API Response Data:", JSON.stringify(error.response.data));
    }

    // Log the error to aiVerificationLogs
    await db.collection("aiVerificationLogs").add({
      screenshotUrl,
      taskId: task.id || "unknown",
      platform: task.platform,
      action: task.action,
      aiResult: {
        verified: false,
        confidence: 0,
        error: error.message,
        reasons: ["فشل في التحقق التلقائي - سيتم المراجعة يدوياً"],
      },
      status: "error",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    // If AI fails, fall back to manual review
    return {
      verified: false,
      confidence: 0,
      reasons: ["فشل في التحقق التلقائي - سيتم المراجعة يدوياً"],
      requiresManualReview: true,
      error: error.message,
    };
  }
}

async function checkDailyLimit(userId, platform) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const completed = await db
    .collection("users")
    .doc(userId)
    .collection("completedTasks")
    .where("completedAt", ">=", admin.firestore.Timestamp.fromDate(today))
    .where("platform", "==", platform)
    .get();

  return completed.size;
}

async function hasCompletedTask(userId, taskId) {
  const doc = await db
    .collection("users")
    .doc(userId)
    .collection("completedTasks")
    .doc(taskId)
    .get();
  return doc.exists;
}

async function awardPoints(userId, taskId, basePoints, platform, action) {
  const userRef = db.collection("users").doc(userId);
  const userDoc = await userRef.get();
  const userData = userDoc.data() || {};

  // Full points - no multiplier in new system
  const earnedPoints = basePoints;
  const approvedTasks = userData.approvedTasks || 0;
  const trusted = isTrustedUser(approvedTasks);

  const batch = db.batch();

  // Update user
  batch.update(userRef, {
    points: admin.firestore.FieldValue.increment(earnedPoints),
    totalPoints: admin.firestore.FieldValue.increment(earnedPoints),
    availablePoints: admin.firestore.FieldValue.increment(earnedPoints),
    tasksCompleted: admin.firestore.FieldValue.increment(1),
    isTrusted: trusted,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Record completed task
  const completedRef = userRef.collection("completedTasks").doc(taskId);
  batch.set(completedRef, {
    taskId: taskId,
    platform: platform,
    action: action,
    basePoints: basePoints,
    earnedPoints: earnedPoints,
    isTrusted: trusted,
    completedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Update task completions count
  const taskRef = db.collection("tasks").doc(taskId);
  batch.update(taskRef, {
    currentCompletions: admin.firestore.FieldValue.increment(1),
  });

  // Add notification
  const notifRef = userRef.collection("notifications").doc();
  batch.set(notifRef, {
    type: "points_earned",
    title: "حصلت على نقاط! 🎉",
    body: "+" + earnedPoints + " نقطة",
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  await batch.commit();

  return {earnedPoints: earnedPoints, isTrusted: trusted};
}

function verifyMinTime(sessionStartTime, action) {
  if (!sessionStartTime) {
    return {valid: false, remaining: 0, message: "يجب بدء المهمة أولاً"};
  }

  const minTime = CONFIG.antiCheat.minTimeOnTask[action] || 10;
  const timeSpent = (Date.now() - sessionStartTime) / 1000;

  if (timeSpent < minTime) {
    const remaining = Math.ceil(minTime - timeSpent);
    return {
      valid: false,
      remaining: remaining,
      message: "يرجى الانتظار " + remaining + " ثانية أخرى",
    };
  }

  return {valid: true, remaining: 0, message: ""};
}

async function checkLimitsAndCompletion(userId, taskId, platform) {
  // Check if already completed
  if (await hasCompletedTask(userId, taskId)) {
    throw new functions.https.HttpsError(
      "already-exists",
      "لقد أكملت هذه المهمة مسبقاً"
    );
  }

  // Check daily limit based on trust
  const userDoc = await db.collection("users").doc(userId).get();
  const userData = userDoc.data() || {};
  const approvedTasks = userData.approvedTasks || 0;
  const maxDaily = getDailyLimit(approvedTasks);
  const todayCount = await checkDailyLimit(userId, platform);

  if (todayCount >= maxDaily) {
    throw new functions.https.HttpsError(
      "resource-exhausted",
      "وصلت للحد الأقصى اليومي (" + maxDaily + " مهام). عد غداً!"
    );
  }

  // Check rate limit
  const rateLimitOk = await checkRateLimit(userId, "verify");
  if (!rateLimitOk) {
    throw new functions.https.HttpsError(
      "resource-exhausted",
      "الكثير من الطلبات. انتظر دقيقة وحاول مرة أخرى."
    );
  }

  return {
    approvedTasks: approvedTasks,
    isTrusted: isTrustedUser(approvedTasks),
    remaining: maxDaily - todayCount - 1,
  };
}

// ==========================================
// TASK SESSION MANAGEMENT
// ==========================================

exports.startTaskSession = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId} = data;
  const userId = context.auth.uid;

  if (!taskId) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "معرف المهمة مطلوب"
    );
  }

  // Check if task exists and is active
  const taskDoc = await db.collection("tasks").doc(taskId).get();
  if (!taskDoc.exists) {
    throw new functions.https.HttpsError("not-found", "المهمة غير موجودة");
  }

  const task = taskDoc.data();
  if (!task.isActive) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "المهمة غير متاحة"
    );
  }

  // Create server-side session
  const sessionId = await createTaskSession(userId, taskId);

  return {
    sessionId: sessionId,
    minTime: CONFIG.antiCheat.minTimeOnTask[task.action] || 15,
    action: task.action,
  };
});

// ==========================================
// YOUTUBE FUNCTIONS (Real API Verification)
// ==========================================

const youtube = google.youtube("v3");

exports.getYouTubeAuthUrl = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const taskId = data.taskId || "";
  const oauth2Client = new google.auth.OAuth2(
    CONFIG.youtube.clientId,
    CONFIG.youtube.clientSecret,
    CONFIG.app.baseUrl
  );

  const state = Buffer.from(
    JSON.stringify({
      platform: "youtube",
      userId: context.auth.uid,
      taskId: taskId,
      ts: Date.now(),
    })
  ).toString("base64");

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtube.force-ssl",
    ],
    state: state,
    prompt: "consent",
  });

  return {url: url};
});

exports.exchangeYouTubeToken = functions.https.onCall(async (data, context) => {
  // Get userId from either auth context OR from data (passed from state)
  const userId = context.auth?.uid || data.userId;

  if (!userId) {
    console.error("No userId for YouTube exchange");
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const code = data.code;
  if (!code) {
    throw new functions.https.HttpsError("invalid-argument", "الكود مطلوب");
  }

  console.log("=== YOUTUBE TOKEN EXCHANGE ===");
  console.log("User ID:", userId);

  const oauth2Client = new google.auth.OAuth2(
    CONFIG.youtube.clientId,
    CONFIG.youtube.clientSecret,
    CONFIG.app.baseUrl
  );

  try {
    const {tokens} = await oauth2Client.getToken(code);

    await db
      .collection("tokens")
      .doc(userId)
      .set(
        {
          youtube: {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
            expiryDate: tokens.expiry_date,
            linkedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
        },
        {merge: true}
      );

    await db.collection("users").doc(userId).update({
      "linkedAccounts.youtube": true,
    });

    console.log("YouTube account linked successfully");
    return {success: true};
  } catch (error) {
    console.error("YouTube token error:", error);
    throw new functions.https.HttpsError("internal", "فشل في ربط حساب يوتيوب");
  }
});

exports.verifyYouTubeSubscription = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "يجب تسجيل الدخول"
      );
    }

    const {taskId, channelId, sessionStartTime} = data;
    const userId = context.auth.uid;

    // Verify time
    const timeCheck = verifyMinTime(sessionStartTime, "subscribe");
    if (!timeCheck.valid) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        timeCheck.message
      );
    }

    // Check limits
    await checkLimitsAndCompletion(userId, taskId, "youtube");

    // Get tokens
    const tokenDoc = await db.collection("tokens").doc(userId).get();
    if (!tokenDoc.exists || !tokenDoc.data().youtube) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "يجب ربط حساب يوتيوب أولاً"
      );
    }

    const tokens = tokenDoc.data().youtube;
    const oauth2Client = new google.auth.OAuth2(
      CONFIG.youtube.clientId,
      CONFIG.youtube.clientSecret,
      CONFIG.app.baseUrl
    );
    oauth2Client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
    });

    try {
      const response = await youtube.subscriptions.list({
        auth: oauth2Client,
        part: "snippet",
        forChannelId: channelId,
        mine: true,
      });

      if (!response.data.items || response.data.items.length === 0) {
        throw new functions.https.HttpsError(
          "failed-precondition",
          "لم يتم العثور على الاشتراك. تأكد من الاشتراك في القناة."
        );
      }

      // Get task points
      const taskDoc = await db.collection("tasks").doc(taskId).get();
      const task = taskDoc.data();

      const result = await awardPoints(
        userId,
        taskId,
        task.points,
        "youtube",
        "subscribe"
      );

      return {
        success: true,
        points: result.earnedPoints,
        trustLevel: result.trustLevel,
      };
    } catch (error) {
      if (error.code) throw error;
      console.error("YouTube verify error:", error);
      throw new functions.https.HttpsError("internal", "خطأ في التحقق");
    }
  }
);

exports.verifyYouTubeLike = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId, videoId, sessionStartTime} = data;
  const userId = context.auth.uid;

  // Verify time
  const timeCheck = verifyMinTime(sessionStartTime, "like");
  if (!timeCheck.valid) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      timeCheck.message
    );
  }

  // Check limits
  await checkLimitsAndCompletion(userId, taskId, "youtube");

  // Get tokens
  const tokenDoc = await db.collection("tokens").doc(userId).get();
  if (!tokenDoc.exists || !tokenDoc.data().youtube) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب ربط حساب يوتيوب أولاً"
    );
  }

  const tokens = tokenDoc.data().youtube;
  const oauth2Client = new google.auth.OAuth2(
    CONFIG.youtube.clientId,
    CONFIG.youtube.clientSecret,
    CONFIG.app.baseUrl
  );
  oauth2Client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });

  try {
    const response = await youtube.videos.getRating({
      auth: oauth2Client,
      id: videoId,
    });

    if (!response.data.items || response.data.items[0].rating !== "like") {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "لم يتم العثور على الإعجاب. تأكد من الإعجاب بالفيديو."
      );
    }

    const taskDoc = await db.collection("tasks").doc(taskId).get();
    const task = taskDoc.data();

    const result = await awardPoints(
      userId,
      taskId,
      task.points,
      "youtube",
      "like"
    );

    return {
      success: true,
      points: result.earnedPoints,
      trustLevel: result.trustLevel,
    };
  } catch (error) {
    if (error.code) throw error;
    console.error("YouTube like verify error:", error);
    throw new functions.https.HttpsError("internal", "خطأ في التحقق");
  }
});

// YouTube Comment Verification
exports.verifyYouTubeComment = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId, videoId, sessionStartTime} = data;
  const userId = context.auth.uid;

  console.log("=== VERIFY YOUTUBE COMMENT ===");
  console.log("Video ID:", videoId);

  // Verify time
  const timeCheck = verifyMinTime(sessionStartTime, "comment");
  if (!timeCheck.valid) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      timeCheck.message
    );
  }

  // Check limits
  await checkLimitsAndCompletion(userId, taskId, "youtube");

  // Get tokens
  const tokenDoc = await db.collection("tokens").doc(userId).get();
  if (!tokenDoc.exists || !tokenDoc.data().youtube) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب ربط حساب يوتيوب أولاً"
    );
  }

  // Get verification code
  const codeSnapshot = await db
    .collection("verificationCodes")
    .where("userId", "==", userId)
    .where("taskId", "==", taskId)
    .where("used", "==", false)
    .limit(1)
    .get();

  if (codeSnapshot.empty) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "لم يتم العثور على كود التحقق. احصل على كود جديد."
    );
  }

  const codeDoc = codeSnapshot.docs[0];
  const verificationCode = codeDoc.data().code;
  console.log("Looking for code:", verificationCode);

  const tokens = tokenDoc.data().youtube;
  const oauth2Client = new google.auth.OAuth2(
    CONFIG.youtube.clientId,
    CONFIG.youtube.clientSecret,
    CONFIG.app.baseUrl
  );
  oauth2Client.setCredentials({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });

  try {
    // Get video comments
    const response = await youtube.commentThreads.list({
      auth: oauth2Client,
      part: "snippet",
      videoId: videoId,
      maxResults: 100,
      textFormat: "plainText",
    });

    // Search for the verification code in comments
    let found = false;
    const comments = response.data.items || [];

    console.log("Found", comments.length, "comments to check");

    for (const item of comments) {
      const commentText = item.snippet.topLevelComment.snippet.textDisplay;
      if (commentText.includes(verificationCode)) {
        found = true;
        console.log("Code found in comment!");
        break;
      }
    }

    if (!found) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "لم نتمكن من العثور على تعليقك. تأكد من كتابة الكود الصحيح."
      );
    }

    // Mark code as used
    await codeDoc.ref.update({used: true});

    // Get task points
    const taskDoc = await db.collection("tasks").doc(taskId).get();
    const task = taskDoc.data();

    const result = await awardPoints(
      userId,
      taskId,
      task.points,
      "youtube",
      "comment"
    );

    console.log("=== SUCCESS ===");
    return {
      success: true,
      points: result.earnedPoints,
    };
  } catch (error) {
    console.error("YouTube comment verify error:", error);

    // Handle specific YouTube API errors
    if (error.code === 403) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "التعليقات معطلة على هذا الفيديو أو لا يمكن الوصول إليها."
      );
    }
    if (error.code === 404) {
      throw new functions.https.HttpsError(
        "not-found",
        "الفيديو غير موجود. تأكد من صحة الرابط."
      );
    }
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    // For API errors, fall back to time-based approval
    console.log("API error - falling back to time-based verification");

    // Mark code as used
    await codeDoc.ref.update({used: true});

    // Get task points
    const taskDoc = await db.collection("tasks").doc(taskId).get();
    const task = taskDoc.data();

    const result = await awardPoints(
      userId,
      taskId,
      task.points,
      "youtube",
      "comment"
    );

    return {
      success: true,
      points: result.earnedPoints,
      note: "تم التحقق بناءً على الوقت",
    };
  }
});

// ==========================================
// FACEBOOK FUNCTIONS (OAuth + Time-based)
// ==========================================

exports.getFacebookAuthUrl = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const taskId = data.taskId || "";
  const state = Buffer.from(
    JSON.stringify({
      platform: "facebook",
      userId: context.auth.uid,
      taskId: taskId,
      ts: Date.now(),
    })
  ).toString("base64");

  // Use trailing slash to match what browser redirects to
  const redirectUri = CONFIG.app.baseUrl + "/";

  const url =
    "https://www.facebook.com/v18.0/dialog/oauth?" +
    "client_id=" +
    CONFIG.facebook.appId +
    "&redirect_uri=" +
    encodeURIComponent(redirectUri) +
    "&scope=email,public_profile" +
    "&state=" +
    state;

  console.log("Facebook Auth URL redirect_uri:", redirectUri);
  return {url: url};
});

exports.exchangeFacebookToken = functions.https.onCall(
  async (data, context) => {
    // Get userId from either auth context OR from data
    const userId = context.auth?.uid || data.userId;

    if (!userId) {
      console.error(
        "No userId - auth:",
        !!context.auth,
        "data.userId:",
        data.userId
      );
      throw new functions.https.HttpsError(
        "unauthenticated",
        "يجب تسجيل الدخول"
      );
    }

    const code = data.code;
    if (!code) {
      throw new functions.https.HttpsError("invalid-argument", "الكود مطلوب");
    }

    console.log("=== FACEBOOK TOKEN EXCHANGE ===");
    console.log("User ID:", userId);
    console.log("Code length:", code.length);

    // MUST match EXACTLY what getFacebookAuthUrl uses (with trailing slash)
    const redirectUri = CONFIG.app.baseUrl + "/";
    console.log("Redirect URI:", redirectUri);

    try {
      // Step 1: Exchange code for access token
      console.log("Step 1: Exchanging code for token...");

      const tokenUrl =
        "https://graph.facebook.com/v18.0/oauth/access_token?" +
        "client_id=" +
        CONFIG.facebook.appId +
        "&client_secret=" +
        CONFIG.facebook.appSecret +
        "&redirect_uri=" +
        encodeURIComponent(redirectUri) +
        "&code=" +
        encodeURIComponent(code);

      console.log("Token URL (partial):", tokenUrl.substring(0, 150) + "...");

      const tokenResponse = await axios.get(tokenUrl);
      const accessToken = tokenResponse.data.access_token;
      console.log("Step 1 SUCCESS: Got access token");

      // Step 2: Get user info
      console.log("Step 2: Getting user info...");
      const userResponse = await axios.get(
        "https://graph.facebook.com/v18.0/me?fields=id,name&access_token=" +
          accessToken
      );
      console.log("Step 2 SUCCESS: User:", userResponse.data.name);

      // Step 3: Get long-lived token (optional)
      let finalToken = accessToken;
      let expiresIn = 3600;

      try {
        console.log("Step 3: Getting long-lived token...");
        const longTokenUrl =
          "https://graph.facebook.com/v18.0/oauth/access_token?" +
          "grant_type=fb_exchange_token" +
          "&client_id=" +
          CONFIG.facebook.appId +
          "&client_secret=" +
          CONFIG.facebook.appSecret +
          "&fb_exchange_token=" +
          accessToken;

        const longTokenResponse = await axios.get(longTokenUrl);
        finalToken = longTokenResponse.data.access_token;
        expiresIn = longTokenResponse.data.expires_in || 5184000;
        console.log("Step 3 SUCCESS: Got long-lived token");
      } catch (longTokenError) {
        console.log("Step 3 SKIPPED: Using short-lived token");
      }

      // Step 4: Save to Firestore
      console.log("Step 4: Saving to Firestore...");
      await db
        .collection("tokens")
        .doc(userId)
        .set(
          {
            facebook: {
              accessToken: finalToken,
              expiresIn: expiresIn,
              facebookId: userResponse.data.id,
              facebookName: userResponse.data.name,
              linkedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
          },
          {merge: true}
        );

      await db.collection("users").doc(userId).update({
        "linkedAccounts.facebook": true,
      });

      console.log("=== FACEBOOK SUCCESS ===");
      return {success: true, name: userResponse.data.name};
    } catch (error) {
      console.error("=== FACEBOOK ERROR ===");
      console.error(
        "Error response:",
        JSON.stringify(error.response?.data, null, 2)
      );

      const fbError = error.response?.data?.error;
      if (fbError) {
        console.error("FB Error Code:", fbError.code);
        console.error("FB Error Message:", fbError.message);

        if (fbError.message?.includes("redirect_uri")) {
          throw new functions.https.HttpsError(
            "invalid-argument",
            "خطأ في إعدادات التطبيق. يرجى المحاولة مرة أخرى."
          );
        }
        if (
          fbError.code === 100 ||
          fbError.message?.includes("code has been used")
        ) {
          throw new functions.https.HttpsError(
            "invalid-argument",
            "تم استخدام هذا الكود. يرجى المحاولة مرة أخرى."
          );
        }
      }

      throw new functions.https.HttpsError(
        "internal",
        "فشل في ربط حساب فيسبوك"
      );
    }
  }
);

exports.verifyFacebookTask = functions.https.onCall(async (data, context) => {
  console.log("=== VERIFY FACEBOOK TASK ===");

  if (!context.auth) {
    console.log("ERROR: Not authenticated");
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId, sessionStartTime} = data;
  const userId = context.auth.uid;

  console.log("User ID:", userId);
  console.log("Task ID:", taskId);

  // Get task
  const taskDoc = await db.collection("tasks").doc(taskId).get();
  if (!taskDoc.exists) {
    console.log("ERROR: Task not found");
    throw new functions.https.HttpsError("not-found", "المهمة غير موجودة");
  }
  const task = taskDoc.data();
  console.log("Task action:", task.action);
  console.log("Task targetId:", task.targetId);

  // Check limits
  await checkLimitsAndCompletion(userId, taskId, "facebook");

  // Check Facebook is linked
  const tokenDoc = await db.collection("tokens").doc(userId).get();
  if (!tokenDoc.exists || !tokenDoc.data().facebook) {
    console.log("ERROR: Facebook not linked");
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب ربط حساب فيسبوك أولاً"
    );
  }

  const facebookData = tokenDoc.data().facebook;
  const userFacebookId = facebookData.facebookId;
  const accessToken = facebookData.accessToken;

  console.log("User Facebook ID:", userFacebookId);

  try {
    let verified = false;

    // Only page_like has real API verification
    if (task.action === "page_like") {
      console.log("Verifying page like via API...");
      try {
        const response = await axios.get(
          `https://graph.facebook.com/v18.0/me/likes?limit=200&access_token=${accessToken}`
        );
        const likedPages = response.data.data || [];
        console.log("User has liked", likedPages.length, "pages");

        // Check by ID or name
        verified = likedPages.some(
          (page) =>
            page.id === task.targetId ||
            page.name?.toLowerCase() === task.targetId?.toLowerCase()
        );
        console.log("Page like verified:", verified);
      } catch (apiError) {
        console.log(
          "Page like API error:",
          apiError.response?.data || apiError.message
        );
        throw new functions.https.HttpsError(
          "failed-precondition",
          "فشل التحقق من الإعجاب بالصفحة. تأكد من الإعجاب وحاول مرة أخرى."
        );
      }

      if (!verified) {
        throw new functions.https.HttpsError(
          "failed-precondition",
          "لم نتمكن من التحقق من الإعجاب بالصفحة. تأكد من الإعجاب بالصفحة."
        );
      }

      // Award points for page_like
      console.log("Page like verified! Awarding points...");
      const result = await awardPoints(
        userId,
        taskId,
        task.points,
        "facebook",
        task.action
      );

      return {
        success: true,
        points: result.earnedPoints,
      };
    } else {
      // All other Facebook actions (like, comment, follow, post, share)
      // are NOT supported - Facebook API doesn't allow verification
      throw new functions.https.HttpsError(
        "unimplemented",
        "هذا النوع من المهام غير مدعوم لفيسبوك. استخدم إعجاب الصفحات فقط."
      );
    }
  } catch (error) {
    console.error("Facebook verification error:", error);
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }
    throw new functions.https.HttpsError("internal", "خطأ في التحقق من فيسبوك");
  }
});

// Helper: Verify Facebook post like
async function verifyFacebookPostLike(postId, userFacebookId, accessToken) {
  try {
    console.log("Checking likes for post:", postId);

    // Get post likes - paginate through all
    let url = `https://graph.facebook.com/v18.0/${postId}/likes?limit=100&access_token=${accessToken}`;
    let found = false;
    let pagesChecked = 0;
    const maxPages = 10; // Limit pagination

    while (url && pagesChecked < maxPages && !found) {
      const response = await axios.get(url);
      const likes = response.data.data || [];

      console.log(`Page ${pagesChecked + 1}: Found ${likes.length} likes`);

      // Check if user is in likes
      for (const like of likes) {
        if (like.id === userFacebookId) {
          found = true;
          console.log("User found in likes!");
          break;
        }
      }

      // Get next page
      url = response.data.paging?.next || null;
      pagesChecked++;
    }

    return found;
  } catch (error) {
    console.error(
      "Error checking post likes:",
      error.response?.data || error.message
    );
    // If API fails (e.g., post not accessible), fall back to time-based
    console.log("API error - falling back to time-based verification");
    return true;
  }
}

// Helper: Verify Facebook comment with code
async function verifyFacebookComment(postId, userId, taskId, accessToken) {
  try {
    // Get user's verification code
    const codeSnapshot = await db
      .collection("verificationCodes")
      .where("userId", "==", userId)
      .where("taskId", "==", taskId)
      .where("used", "==", false)
      .limit(1)
      .get();

    if (codeSnapshot.empty) {
      console.log("No verification code found");
      return false;
    }

    const codeDoc = codeSnapshot.docs[0];
    const verificationCode = codeDoc.data().code;
    console.log("Looking for code:", verificationCode);

    // Get post comments
    let url = `https://graph.facebook.com/v18.0/${postId}/comments?limit=100&access_token=${accessToken}`;
    let found = false;
    let pagesChecked = 0;
    const maxPages = 5;

    while (url && pagesChecked < maxPages && !found) {
      const response = await axios.get(url);
      const comments = response.data.data || [];

      console.log(
        `Page ${pagesChecked + 1}: Found ${comments.length} comments`
      );

      // Check each comment for the code
      for (const comment of comments) {
        if (comment.message && comment.message.includes(verificationCode)) {
          found = true;
          console.log("Code found in comment!");
          break;
        }
      }

      url = response.data.paging?.next || null;
      pagesChecked++;
    }

    if (found) {
      // Mark code as used
      await codeDoc.ref.update({used: true});
    }

    return found;
  } catch (error) {
    console.error(
      "Error checking comments:",
      error.response?.data || error.message
    );
    return false;
  }
}

// Helper: Verify Facebook user post with hashtag code
async function verifyFacebookUserPost(userId, taskId, accessToken) {
  try {
    // Get user's verification code
    const codeSnapshot = await db
      .collection("verificationCodes")
      .where("userId", "==", userId)
      .where("taskId", "==", taskId)
      .where("used", "==", false)
      .limit(1)
      .get();

    if (codeSnapshot.empty) {
      console.log("No verification code found");
      return false;
    }

    const codeDoc = codeSnapshot.docs[0];
    const verificationCode = codeDoc.data().code;
    const hashtag = `#SR_${verificationCode}`;
    console.log("Looking for hashtag:", hashtag);

    // Get user's recent posts
    let url = `https://graph.facebook.com/v18.0/me/posts?limit=20&fields=message,created_time&access_token=${accessToken}`;
    let found = false;
    let pagesChecked = 0;
    const maxPages = 3;

    while (url && pagesChecked < maxPages && !found) {
      const response = await axios.get(url);
      const posts = response.data.data || [];

      console.log(`Page ${pagesChecked + 1}: Found ${posts.length} posts`);

      // Check each post for the hashtag
      for (const post of posts) {
        if (
          post.message &&
          (post.message.includes(hashtag) ||
            post.message.includes(verificationCode))
        ) {
          found = true;
          console.log("Hashtag found in user post!");
          break;
        }
      }

      url = response.data.paging?.next || null;
      pagesChecked++;
    }

    if (found) {
      // Mark code as used
      await codeDoc.ref.update({used: true});
    }

    return found;
  } catch (error) {
    console.error(
      "Error checking user posts:",
      error.response?.data || error.message
    );
    return false;
  }
}

// ==========================================
// TIME-BASED VERIFICATION (Instagram/TikTok)
// AI Screenshot Verification with Manual Fallback
// ==========================================

exports.verifyTimeBasedTask = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId, sessionId, screenshotUrl} = data;
  const userId = context.auth.uid;

  // Get task
  const taskDoc = await db.collection("tasks").doc(taskId).get();
  if (!taskDoc.exists) {
    throw new functions.https.HttpsError("not-found", "المهمة غير موجودة");
  }
  const task = {id: taskId, ...taskDoc.data()};

  // Check if already pending FIRST (before session validation)
  const existingPending = await db
    .collection("pendingCompletions")
    .where("userId", "==", userId)
    .where("taskId", "==", taskId)
    .where("status", "==", "pending")
    .limit(1)
    .get();

  if (!existingPending.empty) {
    throw new functions.https.HttpsError(
      "already-exists",
      "المهمة قيد المراجعة بالفعل"
    );
  }

  // Validate server-side session (but don't mark as used yet)
  const sessionCheck = await validateTaskSession(sessionId, userId, taskId);
  if (!sessionCheck.valid) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      sessionCheck.message
    );
  }

  // Verify minimum time spent
  const minTime = CONFIG.antiCheat.minTimeOnTask[task.action] || 15;
  if (sessionCheck.timeSpent < minTime) {
    const remaining = Math.ceil(minTime - sessionCheck.timeSpent);
    throw new functions.https.HttpsError(
      "failed-precondition",
      `يرجى الانتظار ${remaining} ثانية أخرى`
    );
  }

  // Check limits and completion
  await checkLimitsAndCompletion(userId, taskId, task.platform);

  // Require screenshot
  if (!screenshotUrl) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب رفع صورة الشاشة للتحقق"
    );
  }

  // Check screenshot reuse
  const screenshotCheck = await checkScreenshotReuse(userId, screenshotUrl);
  if (screenshotCheck.reused) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      screenshotCheck.message || "صورة مستخدمة من قبل"
    );
  }

  // Get user info
  const userDoc = await db.collection("users").doc(userId).get();
  const userData = userDoc.data() || {};

  // Mark session as used NOW (after all validations pass)
  await markSessionUsed(sessionId);

  // ============================================
  // TRUST-BASED VERIFICATION SYSTEM
  // First 10 screenshot tasks require manual review
  // After 10 approved tasks, AI takes over
  // ============================================
  const approvedScreenshotTasks = userData.approvedScreenshotTasks || 0;
  const TRUST_THRESHOLD = 10; // Number of tasks before AI verification kicks in

  console.log(
    `User ${userId} has ${approvedScreenshotTasks} approved screenshot tasks. Threshold: ${TRUST_THRESHOLD}`
  );

  // If user hasn't reached trust threshold - Send to manual review
  if (approvedScreenshotTasks < TRUST_THRESHOLD) {
    await db.collection("pendingCompletions").add({
      userId: userId,
      userName: userData.displayName || userData.email || "مستخدم",
      userEmail: userData.email || "",
      taskId: taskId,
      taskTitle: task.title,
      taskDescription: task.description || "",
      platform: task.platform,
      action: task.action,
      targetId: task.targetId || "",
      targetUrl: task.targetUrl || "",
      points: task.points,
      screenshotUrl: screenshotUrl,
      timeSpentSeconds: Math.round(sessionCheck.timeSpent),
      status: "pending",
      trustBuildingPhase: true,
      userApprovedTasks: approvedScreenshotTasks,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
    });

    return {
      success: true,
      pending: true,
      trustBuilding: true,
      approvedTasks: approvedScreenshotTasks,
      remainingForAI: TRUST_THRESHOLD - approvedScreenshotTasks,
      message: `تم إرسال المهمة للمراجعة. أكمل ${
        TRUST_THRESHOLD - approvedScreenshotTasks
      } مهام إضافية لتفعيل التحقق التلقائي! 📝`,
    };
  }

  // ============================================
  // AI VERIFICATION (User has earned trust)
  // ============================================
  console.log(`User ${userId} trusted - proceeding with AI verification`);
  const aiResult = await verifyScreenshotWithAI(screenshotUrl, task);

  // If AI verified successfully - Auto approve!
  if (aiResult.verified && !aiResult.isFake) {
    // Award points directly
    const result = await awardPoints(
      userId,
      taskId,
      task.points,
      task.platform,
      task.action
    );

    // Update user's approved tasks count (both counters for trust system)
    await db
      .collection("users")
      .doc(userId)
      .update({
        approvedTasks: admin.firestore.FieldValue.increment(1),
        approvedScreenshotTasks: admin.firestore.FieldValue.increment(1),
      });

    // Log AI-approved completion
    await db.collection("completedTasks").add({
      userId: userId,
      taskId: taskId,
      taskTitle: task.title,
      platform: task.platform,
      action: task.action,
      points: result.earnedPoints,
      screenshotUrl: screenshotUrl,
      verifiedBy: "AI",
      aiConfidence: aiResult.confidence,
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notify user
    await db
      .collection("users")
      .doc(userId)
      .collection("notifications")
      .add({
        type: "task_approved",
        title: "تم التحقق من المهمة! ✅",
        body: `حصلت على ${result.earnedPoints} نقطة`,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    return {
      success: true,
      verified: true,
      aiVerified: true,
      earnedPoints: result.earnedPoints,
      confidence: aiResult.confidence,
      message: `تم التحقق تلقائياً! حصلت على ${result.earnedPoints} نقطة 🎉`,
    };
  }

  // If AI detected fake screenshot - Reject immediately
  if (aiResult.isFake) {
    // Log suspicious activity
    await logSuspiciousActivity(userId, "FAKE_SCREENSHOT_DETECTED", {
      taskId,
      screenshotUrl,
      aiResult,
    });

    // Save rejected completion
    await db.collection("pendingCompletions").add({
      userId: userId,
      userName: userData.displayName || userData.email || "مستخدم",
      userEmail: userData.email || "",
      taskId: taskId,
      taskTitle: task.title,
      platform: task.platform,
      action: task.action,
      points: task.points,
      screenshotUrl: screenshotUrl,
      timeSpentSeconds: Math.round(sessionCheck.timeSpent),
      status: "rejected",
      verifiedBy: "AI",
      aiConfidence: aiResult.confidence,
      rejectionReason: aiResult.reasons?.join(", ") || "صورة مشبوهة",
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: "AI_SYSTEM",
    });

    throw new functions.https.HttpsError(
      "failed-precondition",
      "تم اكتشاف تعديل على الصورة. يرجى إرسال صورة أصلية."
    );
  }

  // AI couldn't verify with high confidence - Send for manual review
  await db.collection("pendingCompletions").add({
    userId: userId,
    userName: userData.displayName || userData.email || "مستخدم",
    userEmail: userData.email || "",
    taskId: taskId,
    taskTitle: task.title,
    taskDescription: task.description || "",
    platform: task.platform,
    action: task.action,
    targetId: task.targetId || "",
    targetUrl: task.targetUrl || "",
    points: task.points,
    screenshotUrl: screenshotUrl,
    timeSpentSeconds: Math.round(sessionCheck.timeSpent),
    status: "pending",
    aiAttempted: true,
    aiConfidence: aiResult.confidence,
    aiReasons: aiResult.reasons || [],
    submittedAt: admin.firestore.FieldValue.serverTimestamp(),
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
  });

  return {
    success: true,
    pending: true,
    aiAttempted: true,
    confidence: aiResult.confidence,
    message: "تم إرسال المهمة للمراجعة. ستحصل على النقاط بعد الموافقة.",
  };
});

// ==========================================
// ADMIN: Get Pending Completions
// ==========================================

exports.getPendingCompletions = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "يجب تسجيل الدخول"
      );
    }

    // Check if admin
    const userDoc = await db.collection("users").doc(context.auth.uid).get();
    if (!userDoc.exists || userDoc.data().role !== "admin") {
      throw new functions.https.HttpsError("permission-denied", "غير مصرح");
    }

    const {status = "pending", limit = 50} = data;

    let query = db
      .collection("pendingCompletions")
      .orderBy("submittedAt", "desc")
      .limit(limit);

    if (status !== "all") {
      query = query.where("status", "==", status);
    }

    const snapshot = await query.get();
    const completions = [];

    snapshot.forEach((doc) => {
      completions.push({
        id: doc.id,
        ...doc.data(),
        submittedAt: doc.data().submittedAt?.toDate?.()?.toISOString() || null,
        reviewedAt: doc.data().reviewedAt?.toDate?.()?.toISOString() || null,
      });
    });

    return {completions};
  }
);

// ==========================================
// ADMIN: Approve Completion
// ==========================================

exports.approveCompletion = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  // Check if admin
  const adminDoc = await db.collection("users").doc(context.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data().role !== "admin") {
    throw new functions.https.HttpsError("permission-denied", "غير مصرح");
  }

  const {completionId} = data;

  if (!completionId) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "معرف المهمة مطلوب"
    );
  }

  const completionRef = db.collection("pendingCompletions").doc(completionId);
  const completionDoc = await completionRef.get();

  if (!completionDoc.exists) {
    throw new functions.https.HttpsError("not-found", "الطلب غير موجود");
  }

  const completion = completionDoc.data();

  if (completion.status !== "pending") {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "تمت مراجعة هذا الطلب مسبقاً"
    );
  }

  // Award points
  const result = await awardPoints(
    completion.userId,
    completion.taskId,
    completion.points,
    completion.platform,
    completion.action
  );

  // Update completion status
  await completionRef.update({
    status: "approved",
    reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    reviewedBy: context.auth.uid,
    earnedPoints: result.earnedPoints,
  });

  // Update user's approved tasks count (for trust score)
  // Track screenshot tasks separately for AI trust system
  const updateData = {
    approvedTasks: admin.firestore.FieldValue.increment(1),
  };

  // If this task had a screenshot, increment screenshot-specific counter
  if (completion.screenshotUrl) {
    updateData.approvedScreenshotTasks =
      admin.firestore.FieldValue.increment(1);
  }

  await db.collection("users").doc(completion.userId).update(updateData);

  // Check if user just reached AI trust threshold
  const userDoc = await db.collection("users").doc(completion.userId).get();
  const userData = userDoc.data() || {};
  const TRUST_THRESHOLD = 10;

  let extraMessage = "";
  if (userData.approvedScreenshotTasks === TRUST_THRESHOLD) {
    extraMessage = " 🎉 تم تفعيل التحقق التلقائي لهذا المستخدم!";
  }

  // Notify user
  await db
    .collection("users")
    .doc(completion.userId)
    .collection("notifications")
    .add({
      type: "task_approved",
      title: "تمت الموافقة على مهمتك! ✅",
      message: `حصلت على ${result.earnedPoints} نقطة من مهمة "${completion.taskTitle}"`,
      points: result.earnedPoints,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

  return {
    success: true,
    earnedPoints: result.earnedPoints,
  };
});

// ==========================================
// ADMIN: Reject Completion
// ==========================================

exports.rejectCompletion = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  // Check if admin
  const adminDoc = await db.collection("users").doc(context.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data().role !== "admin") {
    throw new functions.https.HttpsError("permission-denied", "غير مصرح");
  }

  const {completionId, reason} = data;

  if (!completionId) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "معرف المهمة مطلوب"
    );
  }

  const completionRef = db.collection("pendingCompletions").doc(completionId);
  const completionDoc = await completionRef.get();

  if (!completionDoc.exists) {
    throw new functions.https.HttpsError("not-found", "الطلب غير موجود");
  }

  const completion = completionDoc.data();

  if (completion.status !== "pending") {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "تمت مراجعة هذا الطلب مسبقاً"
    );
  }

  // Update completion status
  await completionRef.update({
    status: "rejected",
    reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    reviewedBy: context.auth.uid,
    rejectionReason: reason || "لم يتم إكمال المهمة بشكل صحيح",
  });

  // Update user's rejected tasks count (affects trust score)
  await db
    .collection("users")
    .doc(completion.userId)
    .update({
      rejectedTasks: admin.firestore.FieldValue.increment(1),
    });

  // Notify user
  await db
    .collection("users")
    .doc(completion.userId)
    .collection("notifications")
    .add({
      type: "task_rejected",
      title: "تم رفض مهمتك ❌",
      message: `المهمة: "${completion.taskTitle}" - السبب: ${
        reason || "لم يتم إكمال المهمة بشكل صحيح"
      }`,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

  return {success: true};
});

// ==========================================
// CODE-BASED VERIFICATION (Comments & Posts)
// For Instagram/TikTok - Requires Admin Approval with code proof
// ==========================================

exports.generateVerificationCode = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "يجب تسجيل الدخول"
      );
    }

    const {taskId, platform} = data;
    const userId = context.auth.uid;

    // Check if already completed
    if (await hasCompletedTask(userId, taskId)) {
      throw new functions.https.HttpsError(
        "already-exists",
        "لقد أكملت هذه المهمة مسبقاً"
      );
    }

    // Get task details to determine appropriate comment type
    const taskDoc = await db.collection("tasks").doc(taskId).get();
    const taskAction = taskDoc.exists ? taskDoc.data().action : "comment";

    // Check for existing valid code
    const existing = await db
      .collection("verificationCodes")
      .where("userId", "==", userId)
      .where("taskId", "==", taskId)
      .where("used", "==", false)
      .limit(1)
      .get();

    if (!existing.empty) {
      const codeData = existing.docs[0].data();
      if (codeData.expiresAt.toDate() > new Date()) {
        return {
          code: codeData.fullComment || codeData.code,
          shortCode: codeData.code,
          baseComment: codeData.baseComment || "",
          expiresAt: codeData.expiresAt.toDate().toISOString(),
        };
      }
    }

    // Generate new Iraqi Arabic comment with unique ID
    const commentData = generateIraqiComment(taskAction, platform);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await db.collection("verificationCodes").add({
      code: commentData.code, // Short ID for verification
      fullComment: commentData.comment, // Full Arabic comment
      baseComment: commentData.baseComment, // Base comment without ID
      userId: userId,
      taskId: taskId,
      platform: platform,
      used: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
    });

    return {
      code: commentData.comment, // Return full comment for user to copy
      shortCode: commentData.code, // Short ID for reference
      baseComment: commentData.baseComment,
      expiresAt: expiresAt.toISOString(),
    };
  }
);

exports.verifyCodeBasedTask = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {taskId, sessionId, screenshotUrl} = data;
  const userId = context.auth.uid;

  // Get task
  const taskDoc = await db.collection("tasks").doc(taskId).get();
  if (!taskDoc.exists) {
    throw new functions.https.HttpsError("not-found", "المهمة غير موجودة");
  }
  const task = {id: taskId, ...taskDoc.data()};

  // Check if already pending FIRST (before session validation)
  const existingPending = await db
    .collection("pendingCompletions")
    .where("userId", "==", userId)
    .where("taskId", "==", taskId)
    .where("status", "==", "pending")
    .limit(1)
    .get();

  if (!existingPending.empty) {
    throw new functions.https.HttpsError(
      "already-exists",
      "المهمة قيد المراجعة بالفعل"
    );
  }

  // Check limits
  await checkLimitsAndCompletion(userId, taskId, task.platform);

  // Validate server-side session if provided (but don't mark as used yet)
  let sessionCheck = null;
  if (sessionId) {
    sessionCheck = await validateTaskSession(sessionId, userId, taskId);
    if (!sessionCheck.valid) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        sessionCheck.message
      );
    }
  }

  // Check for valid code
  const codeSnapshot = await db
    .collection("verificationCodes")
    .where("userId", "==", userId)
    .where("taskId", "==", taskId)
    .where("used", "==", false)
    .limit(1)
    .get();

  if (codeSnapshot.empty) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب إنشاء رمز التحقق أولاً"
    );
  }

  const codeDoc = codeSnapshot.docs[0];
  const codeData = codeDoc.data();

  if (codeData.expiresAt.toDate() < new Date()) {
    throw new functions.https.HttpsError(
      "deadline-exceeded",
      "انتهت صلاحية الكود. أنشئ كود جديد."
    );
  }

  // ALWAYS require screenshot
  if (!screenshotUrl) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "يجب رفع صورة الشاشة للتحقق"
    );
  }

  // Check screenshot reuse
  const screenshotCheck = await checkScreenshotReuse(userId, screenshotUrl);
  if (screenshotCheck.reused) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      screenshotCheck.message || "صورة مستخدمة من قبل"
    );
  }

  // Get user info
  const userDoc = await db.collection("users").doc(userId).get();
  const userData = userDoc.data() || {};

  // Mark session as used NOW (after all validations pass)
  if (sessionId) {
    await markSessionUsed(sessionId);
  }

  // Mark code as used
  await codeDoc.ref.update({
    used: true,
    usedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  const hashtag =
    task.action === "post" || task.action === "share"
      ? `#SR_${codeData.code}`
      : codeData.code;

  // ============================================
  // TRUST-BASED VERIFICATION SYSTEM
  // First 10 screenshot tasks require manual review
  // After 10 approved tasks, AI takes over
  // ============================================
  const approvedScreenshotTasks = userData.approvedScreenshotTasks || 0;
  const TRUST_THRESHOLD = 10;

  console.log(
    `[CodeTask] User ${userId} has ${approvedScreenshotTasks} approved screenshot tasks. Threshold: ${TRUST_THRESHOLD}`
  );

  // If user hasn't reached trust threshold - Send to manual review
  if (approvedScreenshotTasks < TRUST_THRESHOLD) {
    await db.collection("pendingCompletions").add({
      userId: userId,
      userName: userData.displayName || userData.email || "مستخدم",
      userEmail: userData.email || "",
      taskId: taskId,
      taskTitle: task.title,
      taskDescription: task.description || "",
      platform: task.platform,
      action: task.action,
      targetId: task.targetId || "",
      targetUrl: task.targetUrl || "",
      points: task.points,
      screenshotUrl: screenshotUrl,
      verificationCode: hashtag,
      status: "pending",
      trustBuildingPhase: true,
      userApprovedTasks: approvedScreenshotTasks,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
    });

    return {
      success: true,
      pending: true,
      trustBuilding: true,
      approvedTasks: approvedScreenshotTasks,
      remainingForAI: TRUST_THRESHOLD - approvedScreenshotTasks,
      message: `تم إرسال المهمة للمراجعة. أكمل ${
        TRUST_THRESHOLD - approvedScreenshotTasks
      } مهام إضافية لتفعيل التحقق التلقائي! 📝`,
    };
  }

  // ============================================
  // AI VERIFICATION for code-based tasks (User trusted)
  // ============================================
  console.log(
    `[CodeTask] User ${userId} trusted - proceeding with AI verification`
  );
  const aiResult = await verifyScreenshotWithAI(screenshotUrl, task);

  // If AI verified successfully - Auto approve!
  if (aiResult.verified && !aiResult.isFake) {
    // Award points directly
    const result = await awardPoints(
      userId,
      taskId,
      task.points,
      task.platform,
      task.action
    );

    // Update user's approved tasks count (both counters for trust system)
    await db
      .collection("users")
      .doc(userId)
      .update({
        approvedTasks: admin.firestore.FieldValue.increment(1),
        approvedScreenshotTasks: admin.firestore.FieldValue.increment(1),
      });

    // Log AI-approved completion
    await db.collection("completedTasks").add({
      userId: userId,
      taskId: taskId,
      taskTitle: task.title,
      platform: task.platform,
      action: task.action,
      points: result.earnedPoints,
      screenshotUrl: screenshotUrl,
      verificationCode: codeData.code,
      verifiedBy: "AI",
      aiConfidence: aiResult.confidence,
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Notify user
    await db
      .collection("users")
      .doc(userId)
      .collection("notifications")
      .add({
        type: "task_approved",
        title: "تم التحقق من المهمة! ✅",
        body: `حصلت على ${result.earnedPoints} نقطة`,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    return {
      success: true,
      verified: true,
      aiVerified: true,
      earnedPoints: result.earnedPoints,
      confidence: aiResult.confidence,
      message: `تم التحقق تلقائياً! حصلت على ${result.earnedPoints} نقطة 🎉`,
    };
  }

  // If AI detected fake screenshot - Reject immediately
  if (aiResult.isFake) {
    await logSuspiciousActivity(userId, "FAKE_SCREENSHOT_DETECTED", {
      taskId,
      screenshotUrl,
      aiResult,
    });

    await db.collection("pendingCompletions").add({
      userId: userId,
      userName: userData.displayName || userData.email || "مستخدم",
      userEmail: userData.email || "",
      taskId: taskId,
      taskTitle: task.title,
      platform: task.platform,
      action: task.action,
      points: task.points,
      screenshotUrl: screenshotUrl,
      verificationCode: codeData.code,
      status: "rejected",
      verifiedBy: "AI",
      aiConfidence: aiResult.confidence,
      rejectionReason: aiResult.reasons?.join(", ") || "صورة مشبوهة",
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: "AI_SYSTEM",
    });

    throw new functions.https.HttpsError(
      "failed-precondition",
      "تم اكتشاف تعديل على الصورة. يرجى إرسال صورة أصلية."
    );
  }

  // AI couldn't verify - Send for manual review
  await db.collection("pendingCompletions").add({
    userId: userId,
    userName: userData.displayName || userData.email || "مستخدم",
    userEmail: userData.email || "",
    taskId: taskId,
    taskTitle: task.title,
    taskDescription: task.description || "",
    platform: task.platform,
    action: task.action,
    targetUrl: task.targetUrl || "",
    points: task.points,
    verificationCode: codeData.code,
    verificationHashtag: hashtag,
    screenshotUrl: screenshotUrl,
    approvedTasksAtSubmission: userData.approvedTasks || 0,
    status: "pending",
    aiAttempted: true,
    aiConfidence: aiResult.confidence,
    aiReasons: aiResult.reasons || [],
    submittedAt: admin.firestore.FieldValue.serverTimestamp(),
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
  });

  return {
    success: true,
    pending: true,
    aiAttempted: true,
    confidence: aiResult.confidence,
    message: "تم إرسال المهمة للمراجعة. ستحصل على النقاط بعد الموافقة.",
  };
});

// ==========================================
// ADMIN FUNCTIONS
// ==========================================

// ==========================================
// URL PARSING HELPERS - Auto-extract IDs
// ==========================================

function extractIdFromUrl(url, platform) {
  if (!url) return null;

  try {
    const urlObj = new URL(url);

    switch (platform) {
      case "youtube":
        // Video: https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID
        // Channel: https://www.youtube.com/@username or /channel/CHANNEL_ID
        if (urlObj.hostname.includes("youtu.be")) {
          return urlObj.pathname.slice(1); // Remove leading /
        }
        if (urlObj.searchParams.has("v")) {
          return urlObj.searchParams.get("v"); // Video ID
        }
        if (urlObj.pathname.includes("/channel/")) {
          return urlObj.pathname.split("/channel/")[1].split("/")[0];
        }
        if (urlObj.pathname.includes("/@")) {
          return urlObj.pathname.split("/@")[1].split("/")[0]; // @username
        }
        // Just return the last part of path
        const ytParts = urlObj.pathname.split("/").filter((p) => p);
        return ytParts[ytParts.length - 1];

      case "facebook":
        // Page: https://www.facebook.com/PageName
        // Post: https://www.facebook.com/PageName/posts/POST_ID
        const fbPath = urlObj.pathname.split("/").filter((p) => p);
        if (fbPath.includes("posts") && fbPath.length >= 2) {
          // Return page_id + post_id for posts
          const postIndex = fbPath.indexOf("posts");
          if (fbPath[postIndex + 1]) {
            return fbPath[postIndex + 1]; // Post ID
          }
        }
        // Just page name
        return fbPath[0] || null;

      case "instagram":
        // Profile: https://www.instagram.com/username/
        // Post: https://www.instagram.com/p/POST_ID/
        const igPath = urlObj.pathname.split("/").filter((p) => p);
        if (igPath[0] === "p" && igPath[1]) {
          return igPath[1]; // Post ID
        }
        if (igPath[0] === "reel" && igPath[1]) {
          return igPath[1]; // Reel ID
        }
        return igPath[0] || null; // Username

      case "tiktok":
        // Profile: https://www.tiktok.com/@username
        // Video: https://www.tiktok.com/@username/video/VIDEO_ID
        const ttPath = urlObj.pathname.split("/").filter((p) => p);
        if (ttPath.includes("video") && ttPath.length >= 3) {
          const videoIndex = ttPath.indexOf("video");
          return ttPath[videoIndex + 1]; // Video ID
        }
        if (ttPath[0] && ttPath[0].startsWith("@")) {
          return ttPath[0].slice(1); // Remove @ from username
        }
        return ttPath[0] || null;

      default:
        return null;
    }
  } catch (error) {
    console.error("Error parsing URL:", error);
    return null;
  }
}

exports.addTask = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const userDoc = await db.collection("users").doc(context.auth.uid).get();
  if (!userDoc.exists || userDoc.data().role !== "admin") {
    throw new functions.https.HttpsError("permission-denied", "غير مصرح");
  }

  // Auto-extract targetId from URL if not provided
  let targetId = data.targetId;
  if (!targetId && data.targetUrl) {
    targetId = extractIdFromUrl(data.targetUrl, data.platform);
    console.log(
      "Auto-extracted targetId:",
      targetId,
      "from URL:",
      data.targetUrl
    );
  }

  const task = {
    platform: data.platform,
    action: data.action,
    title: data.title,
    description: data.description,
    points: data.points,
    targetUrl: data.targetUrl,
    targetId: targetId,
    verificationMethod: data.verificationMethod,
    maxCompletions: data.maxCompletions || 1000,
    currentCompletions: 0,
    isActive: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: context.auth.uid,
  };

  const docRef = await db.collection("tasks").add(task);
  return {taskId: docRef.id, extractedId: targetId};
});

exports.sendNotification = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const userDoc = await db.collection("users").doc(context.auth.uid).get();
  if (!userDoc.exists || userDoc.data().role !== "admin") {
    throw new functions.https.HttpsError("permission-denied", "غير مصرح");
  }

  const {title, body, targetUserId} = data;

  const notification = {
    type: "announcement",
    title: title,
    body: body,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  if (targetUserId) {
    await db
      .collection("users")
      .doc(targetUserId)
      .collection("notifications")
      .add(notification);
  } else {
    const users = await db.collection("users").get();
    const batch = db.batch();
    users.docs.forEach((doc) => {
      const notifRef = db
        .collection("users")
        .doc(doc.id)
        .collection("notifications")
        .doc();
      batch.set(notifRef, notification);
    });
    await batch.commit();
  }

  return {success: true};
});

// ==========================================
// BROADCAST TASK NOTIFICATION (ADMIN)
// ==========================================
exports.broadcastTaskNotification = functions.https.onCall(
  async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "يجب تسجيل الدخول"
      );
    }

    const userDoc = await db.collection("users").doc(context.auth.uid).get();
    if (!userDoc.exists || userDoc.data().role !== "admin") {
      throw new functions.https.HttpsError("permission-denied", "غير مصرح");
    }

    const {taskId} = data;

    // Get task details
    const taskDoc = await db.collection("tasks").doc(taskId).get();
    if (!taskDoc.exists) {
      throw new functions.https.HttpsError("not-found", "المهمة غير موجودة");
    }

    const task = taskDoc.data();
    const platformIcons = {
      youtube: "📺",
      facebook: "📘",
      instagram: "📸",
      tiktok: "🎵",
    };
    const icon = platformIcons[task.platform] || "📋";

    // Get all users and notify them
    const usersSnap = await db.collection("users").get();
    const batch = db.batch();

    usersSnap.docs.forEach((userDocRef) => {
      const notifRef = db
        .collection("users")
        .doc(userDocRef.id)
        .collection("notifications")
        .doc();

      batch.set(notifRef, {
        type: "new_task",
        title: "مهمة جديدة متاحة! 🎉",
        message: `${icon} ${task.title} - ${task.points} نقطة`,
        taskId: taskId,
        platform: task.platform,
        points: task.points,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    await batch.commit();

    return {success: true, notifiedUsers: usersSnap.size};
  }
);

// ==========================================
// WITHDRAWAL FUNCTIONS
// ==========================================

exports.requestWithdrawal = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "يجب تسجيل الدخول");
  }

  const {amount, method, details} = data;
  const userId = context.auth.uid;

  const userDoc = await db.collection("users").doc(userId).get();
  if (!userDoc.exists) {
    throw new functions.https.HttpsError("not-found", "المستخدم غير موجود");
  }

  const user = userDoc.data();
  const minWithdrawal = 5000;

  if (amount < minWithdrawal) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "الحد الأدنى للسحب " + minWithdrawal + " نقطة"
    );
  }

  if ((user.availablePoints || user.points || 0) < amount) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "رصيد غير كافي"
    );
  }

  const batch = db.batch();

  // Deduct points from availablePoints (not totalPoints - those are lifetime)
  batch.update(db.collection("users").doc(userId), {
    points: admin.firestore.FieldValue.increment(-amount),
    availablePoints: admin.firestore.FieldValue.increment(-amount),
  });

  // Create withdrawal request
  const withdrawalRef = db.collection("withdrawals").doc();
  batch.set(withdrawalRef, {
    userId: userId,
    amount: amount,
    method: method,
    details: details,
    status: "pending",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  await batch.commit();

  return {withdrawalId: withdrawalRef.id};
});

// ==========================================
// USER TRIGGERS
// ==========================================

exports.onUserCreated = functions.firestore
  .document("users/{userId}")
  .onCreate(async (snap, context) => {
    await snap.ref.update({
      points: 0,
      totalPoints: 0,
      availablePoints: 0,
      tasksCompleted: 0,
      trustLevel: "new",
      linkedAccounts: {},
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Welcome notification
    await snap.ref.collection("notifications").add({
      type: "welcome",
      title: "مرحباً بك! 👋",
      body: "ابدأ بإكمال المهام واربح نقاط حقيقية",
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

// ==========================================
// CLEANUP SCHEDULED FUNCTION
// ==========================================

exports.cleanupExpiredCodes = functions.pubsub
  .schedule("every 24 hours")
  .onRun(async () => {
    const now = admin.firestore.Timestamp.now();
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    let totalCleaned = 0;

    // Clean expired verification codes
    const expiredCodes = await db
      .collection("verificationCodes")
      .where("expiresAt", "<", now)
      .get();

    if (expiredCodes.size > 0) {
      const batch1 = db.batch();
      expiredCodes.docs.forEach((doc) => batch1.delete(doc.ref));
      await batch1.commit();
      totalCleaned += expiredCodes.size;
      console.log(
        "Cleaned " + expiredCodes.size + " expired verification codes"
      );
    }

    // Clean old task sessions (older than 1 hour)
    const oldSessions = await db
      .collection("taskSessions")
      .where("createdAt", "<", admin.firestore.Timestamp.fromDate(oneHourAgo))
      .limit(500)
      .get();

    if (oldSessions.size > 0) {
      const batch2 = db.batch();
      oldSessions.docs.forEach((doc) => batch2.delete(doc.ref));
      await batch2.commit();
      totalCleaned += oldSessions.size;
      console.log("Cleaned " + oldSessions.size + " old task sessions");
    }

    // Clean old rate limit entries (older than 1 day)
    const oldRateLimits = await db
      .collection("rateLimits")
      .where("timestamp", "<", admin.firestore.Timestamp.fromDate(oneDayAgo))
      .limit(500)
      .get();

    if (oldRateLimits.size > 0) {
      const batch3 = db.batch();
      oldRateLimits.docs.forEach((doc) => batch3.delete(doc.ref));
      await batch3.commit();
      totalCleaned += oldRateLimits.size;
      console.log("Cleaned " + oldRateLimits.size + " old rate limit entries");
    }

    console.log("Total cleanup: " + totalCleaned + " documents");
    return null;
  });

// ==========================================
// AUTOMATIC TASK NOTIFICATION
// ==========================================
exports.onTaskCreated = functions.firestore
  .document("tasks/{taskId}")
  .onCreate(async (snap, context) => {
    const task = snap.data();
    const taskId = context.params.taskId;

    // Only notify for active tasks
    if (!task.isActive) {
      console.log("Task is not active, skipping notification");
      return null;
    }

    console.log("New task created:", task.title);

    // Get platform icon
    const platformIcons = {
      youtube: "📺",
      facebook: "📘",
      instagram: "📸",
      tiktok: "🎵",
    };
    const icon = platformIcons[task.platform] || "📋";

    // Get all users
    const usersSnap = await db.collection("users").get();
    console.log("Notifying", usersSnap.size, "users");

    // Create notification for each user
    const batch = db.batch();
    let count = 0;

    usersSnap.docs.forEach((userDoc) => {
      const notifRef = db
        .collection("users")
        .doc(userDoc.id)
        .collection("notifications")
        .doc();

      batch.set(notifRef, {
        type: "new_task",
        title: "مهمة جديدة متاحة! 🎉",
        message: `${icon} ${task.title} - ${task.points} نقطة`,
        taskId: taskId,
        platform: task.platform,
        points: task.points,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      count++;

      // Firestore batch limit is 500
      if (count >= 400) {
        console.log(
          "Batch limit approaching, will need multiple batches for large user bases"
        );
      }
    });

    await batch.commit();
    console.log("Sent notifications to", count, "users");

    // Send push notifications to users with tokens
    const tokensSnap = await db.collection("pushTokens").get();

    if (tokensSnap.size > 0) {
      const tokens = tokensSnap.docs
        .map((doc) => doc.data().token)
        .filter(Boolean);

      if (tokens.length > 0) {
        try {
          const message = {
            notification: {
              title: "مهمة جديدة متاحة! 🎉",
              body: `${icon} ${task.title} - ${task.points} نقطة`,
            },
            data: {
              taskId: taskId,
              type: "new_task",
            },
            tokens: tokens.slice(0, 500), // FCM limit
          };

          const response = await admin
            .messaging()
            .sendEachForMulticast(message);
          console.log(
            "Push sent:",
            response.successCount,
            "success,",
            response.failureCount,
            "failed"
          );
        } catch (error) {
          console.error("Push notification error:", error);
        }
      }
    }

    return null;
  });

// ==========================================
// NOTIFY USERS OF TASK UPDATE
// ==========================================
exports.onTaskUpdated = functions.firestore
  .document("tasks/{taskId}")
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const taskId = context.params.taskId;

    // Only notify if task was reactivated
    if (!before.isActive && after.isActive) {
      console.log("Task reactivated:", after.title);

      const platformIcons = {
        youtube: "📺",
        facebook: "📘",
        instagram: "📸",
        tiktok: "🎵",
      };
      const icon = platformIcons[after.platform] || "📋";

      const usersSnap = await db.collection("users").get();
      const batch = db.batch();

      usersSnap.docs.forEach((userDoc) => {
        const notifRef = db
          .collection("users")
          .doc(userDoc.id)
          .collection("notifications")
          .doc();

        batch.set(notifRef, {
          type: "task_available",
          title: "مهمة متاحة مجدداً! ✨",
          message: `${icon} ${after.title} - ${after.points} نقطة`,
          taskId: taskId,
          platform: after.platform,
          points: after.points,
          read: false,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });

      await batch.commit();
      console.log("Sent reactivation notifications");
    }

    return null;
  });
