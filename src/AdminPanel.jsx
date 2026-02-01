import React, {useState, useEffect} from "react";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
  limit,
} from "firebase/firestore";
import {httpsCallable} from "firebase/functions";
import {signOut} from "firebase/auth";
import {db, functions, auth} from "./firebase";
import "./admin.css";

// ==========================================
// أيقونات SVG
// ==========================================
const Icons = {
  Dashboard: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7" rx="1"/>
      <rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/>
      <rect x="14" y="14" width="7" height="7" rx="1"/>
    </svg>
  ),
  Tasks: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 11l3 3L22 4"/>
      <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>
    </svg>
  ),
  Users: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
    </svg>
  ),
  Wallet: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="4" width="22" height="16" rx="2"/>
      <path d="M1 10h22"/>
    </svg>
  ),
  Review: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>
    </svg>
  ),
  AI: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2a2 2 0 012 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 017 7h1a1 1 0 011 1v3a1 1 0 01-1 1h-1v1a2 2 0 01-2 2H5a2 2 0 01-2-2v-1H2a1 1 0 01-1-1v-3a1 1 0 011-1h1a7 7 0 017-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 012-2z"/>
      <circle cx="7.5" cy="14.5" r="1.5"/>
      <circle cx="16.5" cy="14.5" r="1.5"/>
    </svg>
  ),
  Settings: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
  ),
  Logout: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
      <polyline points="16,17 21,12 16,7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
  Sun: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="5"/>
      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
    </svg>
  ),
  Moon: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
    </svg>
  ),
  Monitor: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8M12 17v4"/>
    </svg>
  ),
  ChevronLeft: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 18l-6-6 6-6"/>
    </svg>
  ),
  Plus: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14"/>
    </svg>
  ),
  Check: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 6L9 17l-5-5"/>
    </svg>
  ),
  X: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 6L6 18M6 6l12 12"/>
    </svg>
  ),
  Edit: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  ),
  Trash: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
    </svg>
  ),
  Sparkles: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z"/>
      <path d="M5 19l.5 1.5L7 21l-1.5.5L5 23l-.5-1.5L3 21l1.5-.5L5 19z"/>
      <path d="M19 5l.5 1.5L21 7l-1.5.5L19 9l-.5-1.5L17 7l1.5-.5L19 5z"/>
    </svg>
  ),
};

// ==========================================
// لوحة التحكم الرئيسية
// ==========================================
export default function AdminPanel({user, onLogout}) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [pendingReviews, setPendingReviews] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);
  const [toast, setToast] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('rewardly-theme') || 'light');

  const showToast = (message, type = "success") => {
    setToast({message, type});
    setTimeout(() => setToast(null), 3000);
  };

  const applyTheme = (newTheme) => {
    setTheme(newTheme);
    if (newTheme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', newTheme);
    }
    localStorage.setItem('rewardly-theme', newTheme);
  };

  useEffect(() => {
    const saved = localStorage.getItem('rewardly-theme') || 'light';
    applyTheme(saved);
  }, []);

  const handleLogout = async () => {
    if (window.confirm("هل تريد تسجيل الخروج؟")) {
      try {
        await signOut(auth);
        if (onLogout) onLogout();
      } catch (error) {
        showToast("حدث خطأ في تسجيل الخروج", "error");
      }
    }
  };

  useEffect(() => {
    const loadStats = async () => {
      try {
        const usersSnap = await getDocs(collection(db, "users"));
        const tasksSnap = await getDocs(collection(db, "tasks"));
        const withdrawalsSnap = await getDocs(collection(db, "withdrawals"));

        let totalPoints = 0;
        usersSnap.forEach((doc) => {
          totalPoints += doc.data().totalPoints || 0;
        });

        const activeTasks = tasksSnap.docs.filter((doc) => doc.data().isActive).length;
        const pendingWithdrawals = withdrawalsSnap.docs.filter((doc) => doc.data().status === "pending").length;

        setStats({
          totalUsers: usersSnap.size,
          activeTasks,
          totalPoints,
          pendingWithdrawals,
        });
      } catch (error) {
        console.error("Error loading stats:", error);
      }
    };

    loadStats();

    const unsubTasks = onSnapshot(
      query(collection(db, "tasks"), orderBy("createdAt", "desc")),
      (snapshot) => setTasks(snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()})))
    );

    const unsubUsers = onSnapshot(
      query(collection(db, "users"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setUsers(snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()})));
        setLoading(false);
      }
    );

    const unsubWithdrawals = onSnapshot(
      query(collection(db, "withdrawals"), orderBy("createdAt", "desc")),
      (snapshot) => setWithdrawals(snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()})))
    );

    const unsubReviews = onSnapshot(
      query(collection(db, "pendingCompletions"), where("status", "==", "pending"), orderBy("submittedAt", "desc"), limit(50)),
      (snapshot) => setPendingReviews(snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()})))
    );

    const unsubAiLogs = onSnapshot(
      query(collection(db, "aiVerificationLogs"), orderBy("timestamp", "desc"), limit(50)),
      (snapshot) => setAiLogs(snapshot.docs.map((doc) => ({id: doc.id, ...doc.data()})))
    );

    return () => {
      unsubTasks();
      unsubUsers();
      unsubWithdrawals();
      unsubReviews();
      unsubAiLogs();
    };
  }, []);

  useEffect(() => {
    const pendingCount = pendingReviews.length + withdrawals.filter(w => w.status === "pending").length;
    document.title = pendingCount > 0 ? `(${pendingCount}) لوحة التحكم - Rewardly` : "لوحة التحكم - Rewardly";
  }, [pendingReviews, withdrawals]);

  const pendingReviewsCount = pendingReviews.length;
  const pendingWithdrawalsCount = withdrawals.filter(w => w.status === "pending").length;

  const navItems = [
    {id: "dashboard", label: "الرئيسية", icon: Icons.Dashboard, badge: 0},
    {id: "tasks", label: "المهام", icon: Icons.Tasks, badge: 0},
    {id: "users", label: "المستخدمين", icon: Icons.Users, badge: 0},
    {id: "withdrawals", label: "السحوبات", icon: Icons.Wallet, badge: pendingWithdrawalsCount},
    {id: "reviews", label: "المراجعات", icon: Icons.Review, badge: pendingReviewsCount},
    {id: "ai-logs", label: "سجلات الذكاء", icon: Icons.AI, badge: 0},
    {id: "settings", label: "الإعدادات", icon: Icons.Settings, badge: 0},
  ];

  const getPageTitle = () => {
    const titles = {
      dashboard: "الرئيسية",
      tasks: "إدارة المهام",
      users: "إدارة المستخدمين",
      withdrawals: "طلبات السحب",
      reviews: "مراجعة الطلبات",
      "ai-logs": "سجلات الذكاء الاصطناعي",
      settings: "الإعدادات",
    };
    return titles[activeTab] || "الرئيسية";
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="spinner"></div>
        <p>جاري تحميل لوحة التحكم...</p>
      </div>
    );
  }

  return (
    <div className="admin-layout">
      {toast && <div className={`admin-toast ${toast.type}`}>{toast.message}</div>}

      <aside className={`admin-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <svg viewBox="0 0 40 40" width="36" height="36">
              <defs>
                <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FF6B6B"/>
                  <stop offset="50%" stopColor="#4ECDC4"/>
                  <stop offset="100%" stopColor="#45B7D1"/>
                </linearGradient>
              </defs>
              <rect width="40" height="40" rx="12" fill="url(#logoGrad)"/>
              <circle cx="20" cy="15" r="6" fill="white"/>
              <path d="M11 25 Q20 34 29 25" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none"/>
            </svg>
            {!sidebarCollapsed && <span>Rewardly</span>}
          </div>
          <button className="sidebar-toggle" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
            <Icons.ChevronLeft />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
              title={sidebarCollapsed ? item.label : ''}
            >
              <item.icon />
              {!sidebarCollapsed && <span>{item.label}</span>}
              {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="theme-switcher">
            <button className={`theme-btn ${theme === 'light' ? 'active' : ''}`} onClick={() => applyTheme('light')} title="فاتح">
              <Icons.Sun />
            </button>
            <button className={`theme-btn ${theme === 'system' ? 'active' : ''}`} onClick={() => applyTheme('system')} title="تلقائي">
              <Icons.Monitor />
            </button>
            <button className={`theme-btn ${theme === 'dark' ? 'active' : ''}`} onClick={() => applyTheme('dark')} title="داكن">
              <Icons.Moon />
            </button>
          </div>

          <div className="sidebar-user">
            {!sidebarCollapsed && (
              <div className="user-info">
                <span className="user-email">{user?.email}</span>
                <span className="user-role">مدير</span>
              </div>
            )}
            <button className="logout-btn" onClick={handleLogout} title="خروج">
              <Icons.Logout />
            </button>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <h1>{getPageTitle()}</h1>
        </header>

        <div className="admin-content">
          {activeTab === "dashboard" && <DashboardView stats={stats} users={users} tasks={tasks} />}
          {activeTab === "tasks" && <TasksView tasks={tasks} showToast={showToast} />}
          {activeTab === "users" && <UsersView users={users} showToast={showToast} />}
          {activeTab === "withdrawals" && <WithdrawalsView withdrawals={withdrawals} showToast={showToast} />}
          {activeTab === "reviews" && <ReviewsView reviews={pendingReviews} showToast={showToast} />}
          {activeTab === "ai-logs" && <AILogsView logs={aiLogs} />}
          {activeTab === "settings" && <SettingsView showToast={showToast} />}
        </div>
      </main>
    </div>
  );
}

// ==========================================
// عرض الرئيسية
// ==========================================
const StatIcons = {
  Users: () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
    </svg>
  ),
  Tasks: () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 11l3 3L22 4"/>
      <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>
    </svg>
  ),
  Points: () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  ),
  Wallet: () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="4" width="22" height="16" rx="2"/>
      <path d="M1 10h22"/>
      <circle cx="17" cy="14" r="2"/>
    </svg>
  ),
};

function DashboardView({stats, users, tasks}) {
  const statCards = [
    {label: "إجمالي المستخدمين", value: stats.totalUsers || 0, icon: StatIcons.Users, gradient: "linear-gradient(135deg, #FF6B6B 0%, #FF8E53 100%)"},
    {label: "المهام النشطة", value: stats.activeTasks || 0, icon: StatIcons.Tasks, gradient: "linear-gradient(135deg, #4ECDC4 0%, #44A08D 100%)"},
    {label: "إجمالي النقاط", value: (stats.totalPoints || 0).toLocaleString('ar-EG'), icon: StatIcons.Points, gradient: "linear-gradient(135deg, #A855F7 0%, #6366F1 100%)"},
    {label: "سحوبات معلقة", value: stats.pendingWithdrawals || 0, icon: StatIcons.Wallet, gradient: "linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)"},
  ];

  const recentUsers = users.slice(0, 5);
  const recentTasks = tasks.slice(0, 5);

  return (
    <div className="dashboard-view">
      <div className="stats-grid">
        {statCards.map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon" style={{background: stat.gradient}}>
              <stat.icon />
            </div>
            <div className="stat-info">
              <span className="stat-value">{stat.value}</span>
              <span className="stat-label">{stat.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <div className="card-header">
            <h3>أحدث المستخدمين</h3>
          </div>
          <div className="card-content">
            {recentUsers.length === 0 ? (
              <div className="empty-state" style={{padding: '40px'}}>
                <span>👥</span>
                <p>لا يوجد مستخدمين بعد</p>
              </div>
            ) : (
              recentUsers.map(user => (
                <div key={user.id} className="list-item">
                  <img src={user.photoURL || '/avatar.png'} alt="" className="avatar" />
                  <div className="item-info">
                    <span className="item-name">{user.displayName}</span>
                    <span className="item-meta">{(user.totalPoints || 0).toLocaleString('ar-EG')} نقطة</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="dashboard-card">
          <div className="card-header">
            <h3>أحدث المهام</h3>
          </div>
          <div className="card-content">
            {recentTasks.length === 0 ? (
              <div className="empty-state" style={{padding: '40px'}}>
                <span>📋</span>
                <p>لا يوجد مهام بعد</p>
              </div>
            ) : (
              recentTasks.map(task => (
                <div key={task.id} className="list-item">
                  <span className={`platform-dot ${task.platform}`}></span>
                  <div className="item-info">
                    <span className="item-name">{task.title}</span>
                    <span className="item-meta">{task.points} نقطة</span>
                  </div>
                  <span className={`status-dot ${task.isActive ? 'active' : 'inactive'}`}></span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// عرض المهام
// ==========================================
function TasksView({tasks, showToast}) {
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [formData, setFormData] = useState({
    platform: "youtube",
    action: "subscribe",
    title: "",
    description: "",
    points: 10,
    targetUrl: "",
    isActive: true,
  });

  const platformNames = {youtube: "يوتيوب", facebook: "فيسبوك", instagram: "انستغرام", tiktok: "تيك توك"};
  const actionNames = {subscribe: "اشتراك/متابعة", like: "إعجاب", comment: "تعليق", share: "مشاركة"};

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editTask) {
        await updateDoc(doc(db, "tasks", editTask.id), formData);
        showToast("تم تحديث المهمة بنجاح");
      } else {
        await addDoc(collection(db, "tasks"), {...formData, createdAt: serverTimestamp(), currentCompletions: 0});
        showToast("تم إنشاء المهمة بنجاح");
      }
      setShowModal(false);
      setEditTask(null);
      setFormData({platform: "youtube", action: "subscribe", title: "", description: "", points: 10, targetUrl: "", isActive: true});
    } catch (error) {
      showToast("حدث خطأ في حفظ المهمة", "error");
    }
  };

  const handleDelete = async (taskId) => {
    if (window.confirm("هل تريد حذف هذه المهمة؟")) {
      try {
        await deleteDoc(doc(db, "tasks", taskId));
        showToast("تم حذف المهمة");
      } catch (error) {
        showToast("حدث خطأ في الحذف", "error");
      }
    }
  };

  const handleEdit = (task) => {
    setEditTask(task);
    setFormData({platform: task.platform, action: task.action, title: task.title, description: task.description || "", points: task.points, targetUrl: task.targetUrl, isActive: task.isActive});
    setShowModal(true);
  };

  const toggleActive = async (task) => {
    try {
      await updateDoc(doc(db, "tasks", task.id), {isActive: !task.isActive});
      showToast(task.isActive ? "تم إيقاف المهمة" : "تم تفعيل المهمة");
    } catch (error) {
      showToast("حدث خطأ", "error");
    }
  };

  return (
    <div className="tasks-view">
      <div className="view-header">
        <h2>المهام ({tasks.length})</h2>
        <button className="btn btn-primary" onClick={() => {setShowModal(true); setEditTask(null);}}>
          <Icons.Plus /> إضافة مهمة
        </button>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>المنصة</th>
              <th>العنوان</th>
              <th>الإجراء</th>
              <th>النقاط</th>
              <th>الحالة</th>
              <th>الإكمالات</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map(task => (
              <tr key={task.id} className={!task.isActive ? 'inactive' : ''}>
                <td><span className={`platform-badge ${task.platform}`}>{platformNames[task.platform]}</span></td>
                <td>{task.title}</td>
                <td>{actionNames[task.action]}</td>
                <td className="points">{task.points}</td>
                <td><span className={`status-badge ${task.isActive ? 'active' : 'inactive'}`}>{task.isActive ? 'نشط' : 'متوقف'}</span></td>
                <td>{task.currentCompletions || 0}</td>
                <td className="actions">
                  <button onClick={() => handleEdit(task)} title="تعديل"><Icons.Edit /></button>
                  <button onClick={() => toggleActive(task)} title="تبديل">{task.isActive ? '⏸' : '▶'}</button>
                  <button onClick={() => handleDelete(task.id)} className="delete" title="حذف"><Icons.Trash /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editTask ? 'تعديل المهمة' : 'إضافة مهمة جديدة'}</h3>
              <button className="close-btn" onClick={() => setShowModal(false)}><Icons.X /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>المنصة</label>
                  <select value={formData.platform} onChange={e => setFormData({...formData, platform: e.target.value})}>
                    <option value="youtube">يوتيوب</option>
                    <option value="facebook">فيسبوك</option>
                    <option value="instagram">انستغرام</option>
                    <option value="tiktok">تيك توك</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>الإجراء</label>
                  <select value={formData.action} onChange={e => setFormData({...formData, action: e.target.value})}>
                    <option value="subscribe">اشتراك/متابعة</option>
                    <option value="like">إعجاب</option>
                    <option value="comment">تعليق</option>
                    <option value="share">مشاركة</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>العنوان</label>
                <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="أدخل عنوان المهمة" required />
              </div>
              <div className="form-group">
                <label>الوصف</label>
                <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="وصف اختياري للمهمة" />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>النقاط</label>
                  <input type="number" value={formData.points} onChange={e => setFormData({...formData, points: parseInt(e.target.value)})} min="1" required />
                </div>
                <div className="form-group">
                  <label>رابط الهدف</label>
                  <input type="url" value={formData.targetUrl} onChange={e => setFormData({...formData, targetUrl: e.target.value})} placeholder="https://..." required />
                </div>
              </div>
              <div className="form-group checkbox">
                <label>
                  <input type="checkbox" checked={formData.isActive} onChange={e => setFormData({...formData, isActive: e.target.checked})} />
                  تفعيل المهمة
                </label>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
                <button type="submit" className="btn btn-primary">{editTask ? 'تحديث' : 'إنشاء'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// عرض المستخدمين
// ==========================================
function UsersView({users, showToast}) {
  const [search, setSearch] = useState("");

  const filteredUsers = users.filter(u =>
    u.displayName?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const toggleRole = async (user) => {
    const newRole = user.role === "admin" ? "user" : "admin";
    if (window.confirm(`هل تريد ${newRole === 'admin' ? 'ترقية' : 'إزالة صلاحيات'} ${user.displayName}؟`)) {
      try {
        await updateDoc(doc(db, "users", user.id), {role: newRole});
        showToast(newRole === 'admin' ? "تم ترقية المستخدم لمدير" : "تم إزالة صلاحيات المدير");
      } catch (error) {
        showToast("حدث خطأ", "error");
      }
    }
  };

  return (
    <div className="users-view">
      <div className="view-header">
        <h2>المستخدمين ({users.length})</h2>
        <input type="text" className="search-input" placeholder="بحث عن مستخدم..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>المستخدم</th>
              <th>البريد</th>
              <th>النقاط</th>
              <th>المهام</th>
              <th>الدور</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(user => (
              <tr key={user.id}>
                <td>
                  <div className="user-cell">
                    <img src={user.photoURL || '/avatar.png'} alt="" />
                    <span>{user.displayName}</span>
                  </div>
                </td>
                <td>{user.email}</td>
                <td className="points">{(user.totalPoints || 0).toLocaleString('ar-EG')} <span className="available">({(user.availablePoints || 0).toLocaleString('ar-EG')} متاح)</span></td>
                <td>{user.tasksCompleted || 0}</td>
                <td><span className={`role-badge ${user.role || 'user'}`}>{user.role === 'admin' ? 'مدير' : 'مستخدم'}</span></td>
                <td className="actions">
                  <button onClick={() => toggleRole(user)} title="تغيير الدور">{user.role === 'admin' ? '👤' : '🛡️'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================
// عرض السحوبات
// ==========================================
function WithdrawalsView({withdrawals, showToast}) {
  const [filter, setFilter] = useState("all");

  const filteredWithdrawals = withdrawals.filter(w => filter === "all" || w.status === filter);
  const statusNames = {all: "الكل", pending: "معلق", approved: "موافق", completed: "مكتمل", rejected: "مرفوض"};
  const statusArabic = {pending: "معلق", approved: "موافق", completed: "مكتمل", rejected: "مرفوض"};

  const updateStatus = async (id, status) => {
    try {
      await updateDoc(doc(db, "withdrawals", id), {status, reviewedAt: serverTimestamp()});
      showToast(status === "approved" ? "تمت الموافقة على السحب" : "تم رفض السحب");
    } catch (error) {
      showToast("حدث خطأ", "error");
    }
  };

  return (
    <div className="withdrawals-view">
      <div className="view-header">
        <h2>طلبات السحب ({withdrawals.length})</h2>
        <div className="filter-btns">
          {Object.entries(statusNames).map(([key, label]) => (
            <button key={key} className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>المستخدم</th>
              <th>المبلغ</th>
              <th>الطريقة</th>
              <th>التفاصيل</th>
              <th>الحالة</th>
              <th>التاريخ</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredWithdrawals.map(w => (
              <tr key={w.id}>
                <td>{w.userId}</td>
                <td className="amount">{w.amount} نقطة</td>
                <td>{w.method}</td>
                <td className="details">{w.details?.phone || '-'}</td>
                <td><span className={`status-badge ${w.status}`}>{statusArabic[w.status]}</span></td>
                <td>{w.createdAt?.toDate?.()?.toLocaleDateString('ar-EG') || '-'}</td>
                <td className="actions">
                  {w.status === "pending" && (
                    <>
                      <button className="approve" onClick={() => updateStatus(w.id, "approved")} title="موافقة"><Icons.Check /></button>
                      <button className="reject" onClick={() => updateStatus(w.id, "rejected")} title="رفض"><Icons.X /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================
// عرض المراجعات
// ==========================================
function ReviewsView({reviews, showToast}) {
  const [processing, setProcessing] = useState(null);
  const actionNames = {subscribe: "اشتراك", like: "إعجاب", comment: "تعليق", share: "مشاركة"};

  const handleApprove = async (review) => {
    setProcessing(review.id);
    try {
      const approveCompletion = httpsCallable(functions, "approveCompletion");
      await approveCompletion({completionId: review.id});
      showToast("تمت الموافقة على المهمة!");
    } catch (error) {
      showToast("حدث خطأ في الموافقة", "error");
    }
    setProcessing(null);
  };

  const handleReject = async (review) => {
    const reason = prompt("سبب الرفض:");
    if (!reason) return;
    setProcessing(review.id);
    try {
      const rejectCompletion = httpsCallable(functions, "rejectCompletion");
      await rejectCompletion({completionId: review.id, reason});
      showToast("تم رفض المهمة");
    } catch (error) {
      showToast("حدث خطأ في الرفض", "error");
    }
    setProcessing(null);
  };

  return (
    <div className="reviews-view">
      <div className="view-header">
        <h2>المراجعات المعلقة ({reviews.length})</h2>
      </div>

      {reviews.length === 0 ? (
        <div className="empty-state">
          <span>✅</span>
          <p>لا توجد مراجعات معلقة</p>
        </div>
      ) : (
        <div className="reviews-grid">
          {reviews.map(review => (
            <div key={review.id} className="review-card">
              <div className="review-header">
                <span className={`platform-badge ${review.platform}`}>{review.platform}</span>
                <span className="action-badge">{actionNames[review.action]}</span>
                <span className="points-badge">{review.points} نقطة</span>
              </div>
              {review.screenshotUrl && (
                <img src={review.screenshotUrl} alt="لقطة الشاشة" className="review-screenshot" onClick={() => window.open(review.screenshotUrl, '_blank')} />
              )}
              <div className="review-body">
                <p><strong>المهمة:</strong> {review.taskTitle}</p>
                {review.verificationCode && <p><strong>الكود:</strong> {review.verificationCode}</p>}
              </div>
              <div className="review-actions">
                <button className="btn btn-success" onClick={() => handleApprove(review)} disabled={processing === review.id}>
                  <Icons.Check /> موافقة
                </button>
                <button className="btn btn-danger" onClick={() => handleReject(review)} disabled={processing === review.id}>
                  <Icons.X /> رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ==========================================
// عرض سجلات الذكاء الاصطناعي
// ==========================================
function AILogsView({logs}) {
  const statusArabic = {
    auto_approved: "موافقة تلقائية",
    rejected: "مرفوض",
    pending_review: "بانتظار المراجعة",
    pending: "معلق"
  };

  const platformArabic = {
    youtube: "يوتيوب",
    facebook: "فيسبوك",
    instagram: "انستغرام",
    tiktok: "تيك توك"
  };

  const actionArabic = {
    subscribe: "اشتراك",
    like: "إعجاب",
    comment: "تعليق",
    share: "مشاركة",
    follow: "متابعة"
  };

  // ترجمة أسباب الذكاء الاصطناعي
  const translateReason = (reason) => {
    const reasonsMap = {
      // أسباب النجاح
      "verification code found": "تم العثور على كود التحقق",
      "code verified": "تم التحقق من الكود",
      "screenshot verified": "تم التحقق من لقطة الشاشة",
      "action completed": "تم إكمال الإجراء",
      "subscribed": "تم الاشتراك",
      "liked": "تم الإعجاب",
      "commented": "تم التعليق",
      "shared": "تم المشاركة",
      "followed": "تم المتابعة",
      // أسباب الفشل
      "no verification code": "لا يوجد كود تحقق",
      "code not found": "لم يتم العثور على الكود",
      "invalid code": "كود غير صالح",
      "wrong code": "كود خاطئ",
      "screenshot unclear": "لقطة الشاشة غير واضحة",
      "screenshot blurry": "لقطة الشاشة ضبابية",
      "low quality image": "جودة الصورة منخفضة",
      "fake screenshot": "لقطة شاشة مزيفة",
      "edited image": "صورة معدلة",
      "manipulated": "تم التلاعب بها",
      "action not completed": "لم يتم إكمال الإجراء",
      "not subscribed": "لم يتم الاشتراك",
      "not liked": "لم يتم الإعجاب",
      "button not clicked": "لم يتم الضغط على الزر",
      "wrong platform": "منصة خاطئة",
      "wrong page": "صفحة خاطئة",
      "suspicious activity": "نشاط مشبوه",
      "duplicate submission": "إرسال مكرر",
      "expired": "منتهي الصلاحية",
      "timeout": "انتهت المهلة",
      // حالات عامة
      "verified": "تم التحقق",
      "not verified": "لم يتم التحقق",
      "approved": "موافق عليه",
      "rejected": "مرفوض",
      "pending": "قيد الانتظار",
      "success": "نجاح",
      "failed": "فشل",
      "error": "خطأ"
    };

    const lowerReason = reason.toLowerCase().trim();
    return reasonsMap[lowerReason] || reason;
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence >= 70) return "عالية";
    if (confidence >= 50) return "متوسطة";
    return "منخفضة";
  };

  return (
    <div className="ai-logs-view">
      <div className="view-header">
        <h2>سجلات الذكاء الاصطناعي</h2>
        <p className="view-description">نتائج تحليل الذكاء الاصطناعي للقطات الشاشة</p>
      </div>

      {logs.length === 0 ? (
        <div className="empty-state">
          <span>🤖</span>
          <p>لا توجد سجلات بعد</p>
        </div>
      ) : (
        <div className="logs-list">
          {logs.map(log => (
            <div key={log.id} className="log-card">
              <div className="log-header">
                <span className={`platform-badge ${log.platform}`}>{platformArabic[log.platform] || log.platform}</span>
                <span className={`badge ${log.status === 'auto_approved' ? 'badge-success' : log.status === 'rejected' ? 'badge-error' : 'badge-warning'}`}>
                  {statusArabic[log.status] || log.status}
                </span>
                <span className={`confidence ${(log.aiResult?.confidence || 0) >= 70 ? 'high' : (log.aiResult?.confidence || 0) >= 50 ? 'medium' : 'low'}`}>
                  ثقة {getConfidenceLabel(log.aiResult?.confidence || 0)} ({log.aiResult?.confidence || 0}%)
                </span>
              </div>
              <div className="log-body">
                {log.screenshotUrl && (
                  <img src={log.screenshotUrl} alt="لقطة الشاشة" className="log-screenshot" onClick={() => window.open(log.screenshotUrl, '_blank')} />
                )}
                <div className="log-details">
                  <p><strong>الإجراء:</strong> {actionArabic[log.action] || log.action}</p>
                  <p><strong>تم التحقق:</strong> {log.aiResult?.verified ? 'نعم ✓' : 'لا ✗'}</p>
                  <p><strong>مزيف:</strong> {log.aiResult?.is_fake ? 'نعم ⚠️' : 'لا ✓'}</p>
                  {log.aiResult?.reasons && log.aiResult.reasons.length > 0 && (
                    <p><strong>الأسباب:</strong> {log.aiResult.reasons.map(r => translateReason(r)).join('، ')}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ==========================================
// عرض الإعدادات
// ==========================================
function SettingsView({showToast}) {
  const [formData, setFormData] = useState({
    pointsToUSD: 1000,
    minWithdrawal: 5000,
    withdrawalMethods: ["zain_cash", "asia_hawala"],
  });

  const methodNames = {zain_cash: "زين كاش", asia_hawala: "آسيا حوالة", paypal: "باي بال"};

  const handleSave = async () => {
    try {
      await setDoc(doc(db, "settings", "general"), formData);
      showToast("تم حفظ الإعدادات");
    } catch (error) {
      showToast("حدث خطأ في الحفظ", "error");
    }
  };

  return (
    <div className="settings-view">
      <div className="view-header">
        <h2>الإعدادات</h2>
      </div>

      <div className="settings-card">
        <div className="setting-group">
          <h3>تحويل النقاط</h3>
          <div className="form-group">
            <label>نقاط لكل 1 دولار</label>
            <input type="number" value={formData.pointsToUSD} onChange={e => setFormData({...formData, pointsToUSD: parseInt(e.target.value)})} />
            <span className="hint">عدد النقاط المطلوبة للحصول على دولار واحد</span>
          </div>
        </div>

        <div className="setting-group">
          <h3>السحب</h3>
          <div className="form-group">
            <label>الحد الأدنى للسحب (نقاط)</label>
            <input type="number" value={formData.minWithdrawal} onChange={e => setFormData({...formData, minWithdrawal: parseInt(e.target.value)})} />
          </div>
          <div className="form-group">
            <label>طرق السحب المتاحة</label>
            <div className="checkbox-group">
              {Object.entries(methodNames).map(([key, label]) => (
                <label key={key} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={formData.withdrawalMethods.includes(key)}
                    onChange={e => {
                      if (e.target.checked) {
                        setFormData({...formData, withdrawalMethods: [...formData.withdrawalMethods, key]});
                      } else {
                        setFormData({...formData, withdrawalMethods: formData.withdrawalMethods.filter(m => m !== key)});
                      }
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <button className="btn btn-primary" onClick={handleSave}>حفظ الإعدادات</button>
      </div>
    </div>
  );
}
