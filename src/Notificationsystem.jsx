import React, {useState, useEffect, useRef} from "react";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
  setDoc,
  serverTimestamp,
  limit,
} from "firebase/firestore";
import {getMessaging, getToken, onMessage} from "firebase/messaging";
import {db, app} from "./firebase";

// ==========================================
// NOTIFICATION BELL COMPONENT
// ==========================================
export function NotificationBell({userId}) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);
  const dropdownRef = useRef(null);

  // Load notifications
  useEffect(() => {
    if (!userId) return;

    const q = query(
      collection(db, "users", userId, "notifications"),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const notifs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setNotifications(notifs);
        setUnreadCount(notifs.filter((n) => !n.read).length);
      },
      (error) => {
        console.error("Notifications listener error:", error);
        // Still show empty notifications instead of breaking
        setNotifications([]);
        setUnreadCount(0);
      }
    );

    return () => unsubscribe();
  }, [userId]);

  // Check push notification status
  useEffect(() => {
    checkPushPermission();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Prevent body scroll when dropdown is open on mobile
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      document.body.style.position = "fixed";
      document.body.style.width = "100%";
      document.body.style.top = `-${window.scrollY}px`;
    } else {
      const scrollY = document.body.style.top;
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.width = "";
      document.body.style.top = "";
      if (scrollY) {
        window.scrollTo(0, parseInt(scrollY || "0") * -1);
      }
    }
    return () => {
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.width = "";
      document.body.style.top = "";
    };
  }, [isOpen]);

  // Listen for foreground push messages
  useEffect(() => {
    try {
      const messaging = getMessaging(app);
      const unsubscribe = onMessage(messaging, (payload) => {
        console.log("Foreground message:", payload);
        // Show in-app toast for foreground messages
        showPushToast(payload.notification?.title, payload.notification?.body);
      });
      return () => unsubscribe();
    } catch (error) {
      console.log("Messaging not supported:", error);
    }
  }, []);

  const checkPushPermission = async () => {
    if ("Notification" in window) {
      const permission = Notification.permission;
      setPushEnabled(permission === "granted");
      if (permission === "default") {
        setShowPermissionPrompt(true);
      }
    }
  };

  const requestPushPermission = async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        await savePushToken(userId);
        setPushEnabled(true);
        setShowPermissionPrompt(false);
      }
    } catch (error) {
      console.error("Push permission error:", error);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await updateDoc(
        doc(db, "users", userId, "notifications", notificationId),
        {read: true}
      );
    } catch (error) {
      console.error("Error marking as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const batch = writeBatch(db);
      notifications
        .filter((n) => !n.read)
        .forEach((n) => {
          batch.update(doc(db, "users", userId, "notifications", n.id), {
            read: true,
          });
        });
      await batch.commit();
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const getNotificationIcon = (type) => {
    const icons = {
      task_completed: "✅",
      points_earned: "⭐",
      withdrawal_approved: "💰",
      withdrawal_rejected: "❌",
      new_task: "📋",
      announcement: "📢",
      level_up: "🎉",
      welcome: "👋",
    };
    return icons[type] || "🔔";
  };

  const getTimeAgo = (timestamp) => {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const seconds = Math.floor((new Date() - date) / 1000);

    if (seconds < 60) return "الآن";
    if (seconds < 3600) return `منذ ${Math.floor(seconds / 60)} دقيقة`;
    if (seconds < 86400) return `منذ ${Math.floor(seconds / 3600)} ساعة`;
    if (seconds < 604800) return `منذ ${Math.floor(seconds / 86400)} يوم`;
    return date.toLocaleDateString("ar");
  };

  return (
    <div
      className={`notification-bell-container ${isOpen ? "is-open" : ""}`}
      ref={dropdownRef}
    >
      <button
        className={`notification-bell ${unreadCount > 0 ? "has-unread" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        🔔
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          {/* Overlay to close on mobile */}
          <div
            className="notification-overlay"
            onClick={() => setIsOpen(false)}
          />
          <div
            className="notification-dropdown"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="notification-header">
              <h3>الإشعارات</h3>
              <div className="notification-header-actions">
                {unreadCount > 0 && (
                  <button className="mark-all-read" onClick={markAllAsRead}>
                    تحديد الكل كمقروء
                  </button>
                )}
                <button
                  className="notification-close"
                  onClick={() => setIsOpen(false)}
                >
                  ✕
                </button>
              </div>
            </div>

            {showPermissionPrompt && !pushEnabled && (
              <div className="push-permission-prompt">
                <p>🔔 فعّل الإشعارات لتصلك التحديثات فوراً</p>
                <button onClick={requestPushPermission}>تفعيل الإشعارات</button>
              </div>
            )}

            <div
              className="notification-list"
              onTouchMove={(e) => e.stopPropagation()}
            >
              {notifications.length === 0 ? (
                <div className="no-notifications">
                  <span>🔕</span>
                  <p>لا توجد إشعارات</p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`notification-item ${
                      !notif.read ? "unread" : ""
                    }`}
                    onClick={() => markAsRead(notif.id)}
                  >
                    <span className="notification-icon">
                      {getNotificationIcon(notif.type)}
                    </span>
                    <div className="notification-content">
                      <p className="notification-title">{notif.title}</p>
                      <p className="notification-body">{notif.body}</p>
                      <span className="notification-time">
                        {getTimeAgo(notif.createdAt)}
                      </span>
                    </div>
                    {!notif.read && <span className="unread-dot"></span>}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ==========================================
// PUSH TOKEN MANAGEMENT
// ==========================================
export async function savePushToken(userId) {
  if (!userId) return;

  try {
    const messaging = getMessaging(app);

    // Get the token
    const token = await getToken(messaging, {
      vapidKey:
        "BFV03Q77ZVViIDaPVlhCzuXj4cLSN2_TvIm__JxCgw8KElvc26Lmbh7mUuqZHpAbTeNIX9IGgiwtWiOgLWMYPyE",
    });

    if (token) {
      // Save token to Firestore
      await updateDoc(doc(db, "users", userId), {
        pushTokens: {web: token},
        pushEnabled: true,
        updatedAt: serverTimestamp(),
      });
      console.log("Push token saved");
      return token;
    }
  } catch (error) {
    console.error("Error getting push token:", error);
  }
  return null;
}

// ==========================================
// PUSH TOAST (for foreground messages)
// ==========================================
let toastContainer = null;

function showPushToast(title, body) {
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.className = "push-toast-container";
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement("div");
  toast.className = "push-toast";
  toast.innerHTML = `
    <div class="push-toast-icon">🔔</div>
    <div class="push-toast-content">
      <strong>${title}</strong>
      <p>${body}</p>
    </div>
    <button class="push-toast-close">×</button>
  `;

  toast.querySelector(".push-toast-close").onclick = () => toast.remove();
  toastContainer.appendChild(toast);

  // Auto remove after 5 seconds
  setTimeout(() => toast.remove(), 5000);
}

// ==========================================
// NOTIFICATION HELPERS
// ==========================================
export const NotificationTypes = {
  TASK_COMPLETED: "task_completed",
  POINTS_EARNED: "points_earned",
  WITHDRAWAL_APPROVED: "withdrawal_approved",
  WITHDRAWAL_REJECTED: "withdrawal_rejected",
  NEW_TASK: "new_task",
  ANNOUNCEMENT: "announcement",
  LEVEL_UP: "level_up",
  WELCOME: "welcome",
};

// Create notification templates
export const NotificationTemplates = {
  taskCompleted: (taskTitle, points) => ({
    type: NotificationTypes.TASK_COMPLETED,
    title: "تم إكمال المهمة! 🎉",
    body: `حصلت على ${points} نقطة من "${taskTitle}"`,
  }),

  withdrawalApproved: (amount) => ({
    type: NotificationTypes.WITHDRAWAL_APPROVED,
    title: "تمت الموافقة على السحب ✅",
    body: `تم تحويل ${amount} نقطة إلى حسابك`,
  }),

  withdrawalRejected: (reason) => ({
    type: NotificationTypes.WITHDRAWAL_REJECTED,
    title: "تم رفض طلب السحب ❌",
    body: reason || "يرجى التواصل مع الدعم للمزيد من المعلومات",
  }),

  newTask: (taskTitle, points) => ({
    type: NotificationTypes.NEW_TASK,
    title: "مهمة جديدة متاحة! 📋",
    body: `${taskTitle} - ${points} نقطة`,
  }),

  announcement: (title, message) => ({
    type: NotificationTypes.ANNOUNCEMENT,
    title: title,
    body: message,
  }),

  levelUp: (newLevel) => ({
    type: NotificationTypes.LEVEL_UP,
    title: "ارتقيت لمستوى جديد! 🎉",
    body: `أنت الآن في المستوى ${newLevel}`,
  }),

  welcome: (name) => ({
    type: NotificationTypes.WELCOME,
    title: `مرحباً ${name}! 👋`,
    body: "ابدأ بإكمال المهام واربح نقاط حقيقية",
  }),
};
