# Rewardly - Social Media Rewards Platform

A full-stack social media rewards platform where users earn real rewards by completing tasks on YouTube, Facebook, Instagram, TikTok, and Twitter. Features automatic API verification, AI-powered screenshot analysis, and comprehensive anti-fraud protection.

---

## Screenshots

### User Interface

<p align="center">
  <img src="screenshots/01-login.png" width="250" alt="Login Screen">
  <img src="screenshots/04-profile.png" width="250" alt="User Profile">
  <img src="screenshots/05-wallet.png" width="250" alt="Wallet">
</p>

<p align="center">
  <img src="screenshots/06-tasks.png" width="250" alt="Tasks List">
  <img src="screenshots/07-tasks-facebook.png" width="250" alt="Facebook Tasks">
  <img src="screenshots/02-notifications.png" width="250" alt="Notifications">
</p>

### Admin Panel

<p align="center">
  <img src="screenshots/12-admin-dashboard.png" width="400" alt="Admin Dashboard">
  <img src="screenshots/11-admin-tasks.png" width="400" alt="Task Management">
</p>

<p align="center">
  <img src="screenshots/09-admin-ai-logs.png" width="400" alt="AI Verification Logs">
  <img src="screenshots/08-admin-settings.png" width="400" alt="Admin Settings">
</p>

---

## Features

### Multi-Platform Task Verification

| Platform | Verification Method | How It Works |
|----------|-------------------|--------------|
| YouTube | OAuth API | Direct account linking with automatic verification |
| Facebook | OAuth API | Direct account linking with automatic verification |
| Twitter | OAuth API | Direct account linking with automatic verification |
| Instagram | Timer + Screenshot | Wait timer + upload screenshot + AI verification |
| TikTok | Timer + Screenshot | Wait timer + upload screenshot + AI verification |

### Core Features

- **Real-time Task Tracking** - Live countdown timers and progress updates
- **AI Screenshot Verification** - Google Gemini 2.0 analyzes uploaded proofs
- **OAuth Social Login** - Google and Facebook authentication
- **Points & Wallet System** - Earn, track, and withdraw rewards
- **Activity History** - Complete log of all completed tasks
- **Push Notifications** - Real-time updates via Firebase Cloud Messaging
- **Admin Dashboard** - Full control over tasks, users, and withdrawals
- **Arabic RTL Support** - Complete Arabic interface with Iraqi dialect
- **Dark/Light Theme** - System-aware theme switching
- **Responsive Design** - Optimized for mobile, tablet, and desktop

### Anti-Fraud Protection

- Minimum time-on-task enforcement
- Session age validation (30-minute max)
- Screenshot hash detection (prevents reuse)
- Rate limiting (5 verifications/min, 20 screenshots/hour)
- Trusted user thresholds
- Daily task limits
- Suspicious activity logging

---

## Tech Stack

### Frontend
- React 18 with Hooks and Context API
- React Router DOM 6
- Vite 5 (build tool)
- CSS3 with custom properties

### Backend
- Firebase Authentication (Google & Facebook OAuth)
- Cloud Firestore (NoSQL database)
- Firebase Cloud Functions (Node.js 20)
- Firebase Cloud Messaging (push notifications)
- Firebase Hosting

### APIs & Services
- YouTube Data API v3
- Google Gemini 2.0 Flash (AI verification)
- Axios for HTTP requests

---

## Project Structure

```
social-rewards-webapp/
├── src/
│   ├── main.jsx                  # App entry point
│   ├── App.jsx                   # Main component (auth, routing, dashboard)
│   ├── AdminPanel.jsx            # Admin dashboard
│   ├── TaskModel.jsx             # Task completion modal
│   ├── Notificationsystem.jsx    # Push notifications
│   ├── OAuthCallback.jsx         # OAuth redirect handler
│   ├── firebase.js               # Firebase exports
│   ├── firebase.config.js        # Firebase configuration
│   ├── styles.css                # Main stylesheet
│   ├── admin.css                 # Admin panel styles
│   └── notifications.css         # Notification styles
│
├── functions/
│   ├── index.js                  # Cloud Functions (verification, AI, anti-cheat)
│   ├── add-tasks.js              # Task seeding script
│   └── package.json              # Functions dependencies
│
├── screenshots/                  # App screenshots
├── index.html                    # HTML entry point
├── vite.config.js                # Vite configuration
├── package.json                  # Project dependencies
├── firebase.json                 # Firebase config
├── firestore.rules               # Security rules
└── firestore.indexes.json        # Database indexes
```

---

## Quick Start

### Prerequisites

- Node.js 18+ installed
- Firebase CLI (`npm install -g firebase-tools`)
- Firebase project created

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/social-rewards-webapp.git
cd social-rewards-webapp

# Install dependencies
npm install

# Install Cloud Functions dependencies
cd functions && npm install && cd ..
```

### Configuration

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com)

2. Enable Authentication providers (Google, Facebook)

3. Create a Firestore database

4. Update `src/firebase.config.js` with your Firebase credentials:

```javascript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "your-sender-id",
  appId: "your-app-id"
};
```

5. Set Cloud Functions environment variables:

```bash
firebase functions:config:set gemini.api_key="YOUR_GEMINI_API_KEY"
firebase functions:config:set youtube.api_key="YOUR_YOUTUBE_API_KEY"
```

### Development

```bash
# Start development server
npm start
# Opens at http://localhost:5173

# Start Firebase emulators (optional)
npm run emulators
```

### Deployment

```bash
# Deploy everything (hosting + functions)
npm run deploy

# Deploy only hosting
npm run deploy:hosting

# Deploy only Cloud Functions
npm run deploy:functions

# Deploy Firestore rules
firebase deploy --only firestore:rules
```

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start Vite dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run deploy` | Deploy to Firebase |
| `npm run deploy:functions` | Deploy Cloud Functions only |
| `npm run deploy:hosting` | Deploy Hosting only |
| `npm run emulators` | Start Firebase emulators |

---

## Firebase Emulator Ports

| Service | Port |
|---------|------|
| Authentication | 9099 |
| Cloud Functions | 5001 |
| Firestore | 8080 |
| Hosting | 5000 |

---

## How It Works

### OAuth-Verified Platforms (YouTube, Facebook, Twitter)

1. User clicks on a task
2. Task modal opens with platform link
3. User clicks "Open Platform" and completes the action
4. User returns and clicks "Verify"
5. System checks OAuth-linked account for completion
6. Points awarded automatically

### Screenshot-Verified Platforms (Instagram, TikTok)

1. User clicks on a task
2. Task modal opens with platform link
3. User clicks "Open Platform" and completes the action
4. User returns and waits for countdown timer
5. User uploads screenshot proof
6. AI (Gemini 2.0) analyzes the screenshot
7. If verified, points awarded

---

## Admin Panel

Access the admin dashboard at `/admin` (requires admin role).

### Admin Features

- **Dashboard** - Overview of users, tasks, points, and withdrawals
- **Task Management** - Create, edit, delete, pause/resume tasks
- **User Management** - View users, modify roles, ban accounts
- **Withdrawal Requests** - Approve/reject withdrawal requests
- **AI Verification Logs** - Review screenshot analysis with confidence scores
- **Settings** - Configure points conversion, withdrawal limits, payment methods

---

## Security

### Firestore Rules

- Users can only read/write their own data
- Admin-only access for task management
- Rate limiting on verification requests
- Secure session validation

### Anti-Cheat Measures

- Server-side session management
- Screenshot hash tracking (MD5)
- Minimum time requirements per action type
- Daily limits based on trust level
- Suspicious activity detection and logging

---

## Localization

The platform fully supports Arabic (RTL) including:

- Complete Arabic interface
- Iraqi Arabic dialect for generated comments
- RTL layout with proper text alignment
- Bilingual support throughout

---

## License

MIT License - Free to use and modify.

---

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature-amazing-feature`)
5. Open a Pull Request

---

## Support

For questions or issues, please open an issue on GitHub.
