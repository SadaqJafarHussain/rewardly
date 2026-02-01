// Firebase Configuration
// Replace these with your actual Firebase project credentials
// Get them from: Firebase Console > Project Settings > General > Your apps

const firebaseConfig = {
  apiKey: "AIzaSyCisdabWoB-kDX6e-fVn6SzJ6TsdCe8ROU",
  authDomain: "social-reqards-webapp.firebaseapp.com",
  projectId: "social-reqards-webapp",
  storageBucket: "social-reqards-webapp.firebasestorage.app",
  messagingSenderId: "186623391588",
  appId: "1:186623391588:web:de704c55b1be5dc639ac71",
  measurementId: "G-9LS2WHDR7R",
};

export default firebaseConfig;

/*
===============================================
SETUP INSTRUCTIONS
===============================================

1. Go to https://console.firebase.google.com
2. Create a new project or select existing
3. Enable these services:
   - Authentication (Google & Facebook providers)
   - Firestore Database
   - Hosting
   - Functions

4. Add a Web App:
   - Project Settings > General > Your apps > Add app > Web
   - Copy the firebaseConfig object
   - Replace the values above

5. Enable Authentication Providers:
   - Authentication > Sign-in method
   - Enable Google (for YouTube)
   - Enable Facebook (requires Facebook App)

6. Set up Firestore:
   - Firestore Database > Create database
   - Start in production mode
   - Deploy rules with: firebase deploy --only firestore:rules

7. Configure Functions:
   firebase functions:config:set youtube.client_id="YOUR_YOUTUBE_CLIENT_ID"
   firebase functions:config:set youtube.client_secret="YOUR_YOUTUBE_CLIENT_SECRET"
   firebase functions:config:set youtube.redirect_uri="https://YOUR_PROJECT.cloudfunctions.net/youtubeCallback"
   firebase functions:config:set facebook.app_id="YOUR_FACEBOOK_APP_ID"
   firebase functions:config:set facebook.app_secret="YOUR_FACEBOOK_APP_SECRET"
   firebase functions:config:set facebook.redirect_uri="https://YOUR_PROJECT.cloudfunctions.net/facebookCallback"
   firebase functions:config:set app.base_url="https://YOUR_PROJECT.web.app"

8. Deploy:
   npm run deploy

===============================================
*/
