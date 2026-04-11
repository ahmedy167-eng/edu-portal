# 🎥 Firebase Video Recorder Setup

Your video recorder is now powered by **Firebase Firestore** instead of Supabase! No more database setup issues.

## ⚡ Quick Setup (5 Minutes)

### Step 1: Get Your Firebase Credentials

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Sign in with the same Google account
3. Select your **edu-learn-9a218** project
4. Click **Settings icon** ⚙️ → **Project Settings**
5. Scroll down to "Your apps" section
6. Find your web app (it might say "learn-dash..." or similar)
7. Click the **copy icon** next to the config object
8. Copy the entire config

Your config looks like this:
```javascript
{
  apiKey: "AIzaSyBanana...",
  authDomain: "project.firebaseapp.com",
  projectId: "edu-learn-9a218",
  storageBucket: "project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc..."
}
```

### Step 2: Add Credentials to Your Environment

Create or update `.env.local` in your project root:

```env
VITE_FIREBASE_API_KEY=AIzaSyBanana...
VITE_FIREBASE_AUTH_DOMAIN=project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=edu-learn-9a218
VITE_FIREBASE_STORAGE_BUCKET=project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc...
```

### Step 3: Enable Firestore Database

1. In Firebase Console, go to **Build** → **Firestore Database**
2. Click **"Create database"**
3. Choose location: **us-central1** (or closest to you)
4. For security rules, select **"Start in test mode"** (we'll set proper rules next)
5. Click **"Create"**

### Step 4: Set Up Security Rules

Once Firestore is created:

1. Go to **Firestore Database** → **Rules** tab
2. Replace the default rules with this:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow anyone to read videos
    match /admin_videos/{document=**} {
      allow read: if true;
      allow create, delete: if request.auth != null;
      allow update: if false;
    }
  }
}
```

3. Click **Publish**

### Step 5: Done! 🎉

- The app is already deployed with Firebase support
- Refresh your app: `npm run dev`
- Try recording and uploading a video
- It should work immediately!

---

## How It Works Now

✅ **Videos stored in Firestore** (no Supabase needed)  
✅ **Automatic syncing** across all devices  
✅ **Cloud backup** - videos are safe in the cloud  
✅ **Easy to manage** - view/delete videos anytime  
✅ **No setup scripts needed** - works instantly once rules are set

---

## Troubleshooting

### "Failed to save video"
- **Check**: Are your Firebase credentials in `.env.local`?
- **Check**: Did you create the Firestore database?
- **Check**: Did you publish the security rules?
- **Console tip**: Open browser console (F12) to see the exact error

### "Cannot read videos"
- **Check**: Security rules are published
- **Check**: Firestore collections are accessible (temporarily use test mode if needed)

### "Function not found" errors in browser console
- **Solution**: Refresh the page (browser cache)
- **Solution**: Clear `.env` cache by stopping `npm run dev` and restarting

### Videos show as blank
- **Check**: Firestore fields are named correctly:
  - `title` ✓
  - `duration` ✓
  - `video_url` ✓
  - `created_at` ✓

---

## File Locations

- **Firebase config**: `src/integrations/firebase/client.ts`
- **Video functions**: `src/integrations/firebase/videoDB.ts`
- **Video recorder**: `src/components/admin/VideoRecorder.tsx`
- **Student library**: `src/components/student/StudentVideoLibrary.tsx`

---

## Environment Variables Reference

| Variable | Where to Find |
|----------|---------------|
| `VITE_FIREBASE_API_KEY` | Firebase Console → Project Settings → Web App Config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Same location, `authDomain` field |
| `VITE_FIREBASE_PROJECT_ID` | Same location, `projectId` field |
| `VITE_FIREBASE_STORAGE_BUCKET` | Same location, `storageBucket` field |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Same location, `messagingSenderId` field |
| `VITE_FIREBASE_APP_ID` | Same location, `appId` field |

---

## Next Steps (Optional)

Once videos are working, you can:

1. **Add student authentication** - Restrict video uploads to admin only
2. **Add video thumbnails** - Generate preview images
3. **Add video search** - Search videos by title or date
4. **Add video analytics** - Track how many students watched each video

---

## Questions?

Everything is already coded and deployed. You just need to:
1. Add Firebase credentials to `.env.local`
2. Create Firestore database
3. Publish security rules

That's it! ✨
