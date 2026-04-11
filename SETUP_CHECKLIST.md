# ✅ Video Recorder Setup Checklist

## Status: Code Deployed ✅ | Awaiting Firebase Setup

Your video recording feature is **live and ready** but needs one quick Firebase setup.

---

## 🎯 Quick Setup (5 minutes)

### ☐ Step 1: Gather Firebase Credentials
- [ ] Open [Firebase Console](https://console.firebase.google.com)
- [ ] Sign in
- [ ] Select **edu-learn-9a218** project
- [ ] Click ⚙️ Settings → Project Settings
- [ ] Scroll to "Your apps" → Web app config
- [ ] Copy all values (6 API keys)

### ☐ Step 2: Create `.env.local` File
Create a new file **`.env.local`** in your project root:

```bash
# Copy-paste from Firebase Console Web App Config
VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXX
VITE_FIREBASE_AUTH_DOMAIN=edu-learn-9a218.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=edu-learn-9a218
VITE_FIREBASE_STORAGE_BUCKET=edu-learn-9a218.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=XXXXXXXXXXXX
VITE_FIREBASE_APP_ID=1:XXXXXXXXXXXX:web:XXXXXXXXXXXXXXXX
```

Save the file.

### ☐ Step 3: Create Firestore Database
- [ ] Firebase Console → **Build** → **Firestore Database**
- [ ] Click **Create database**
- [ ] Location: **us-central1** (choose your region)
- [ ] Security rules: Select **Test mode**
- [ ] Click **Create**
- [ ] Wait for it to complete (~30 seconds)

### ☐ Step 4: Update Security Rules
- [ ] Go back to Firestore Database → **Rules** tab
- [ ] Clear all the existing text
- [ ] Paste this code:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /admin_videos/{document=**} {
      allow read: if true;
      allow create, delete: if request.auth != null;
      allow update: if false;
    }
  }
}
```

- [ ] Click **Publish**
- [ ] Wait for success message

### ☐ Step 5: Restart Your App
```bash
# If running locally:
npm run dev

# Then open http://localhost:5173
```

### ☐ Step 6: Test It!
- [ ] Go to Admin Dashboard
- [ ] Click on Video Recorder section
- [ ] Click **"Start Recording"**
- [ ] Record something for 2-3 seconds
- [ ] Click **"Stop Recording"**
- [ ] Click **"Upload Video"**
- [ ] Check if success toast appears ✅

---

## 🎉 Success Indicators

✅ **Upload succeeds** - "Video uploaded successfully!" message  
✅ **Video appears in list** - Shows in "Saved Recordings" section  
✅ **Play works** - Click play button, video plays  
✅ **Delete works** - Click delete button, video is removed  
✅ **Student can view** - Go to Student Portal → see video listed  

---

## 🔍 Troubleshooting

### **Video upload fails immediately**
- [ ] Check browser console (F12 → Console)
- [ ] Look for "Firebase project ID not found" - means `.env.local` isn't set
- [ ] Look for "Missing or insufficient permissions" - means Firestore rules aren't published

**Solution:**
1. Stop `npm run dev`
2. Check `.env.local` file exists and has all 6 values
3. Restart: `npm run dev`
4. Try uploading again

### **Firestore Database doesn't show up**
- [ ] Check you're in the right Firebase project
- [ ] Check you clicked "Create database" (not just "Build")
- [ ] Wait a few seconds if it's still creating

### **"No collection admin_videos"**
- That's normal! The collection is created automatically when you upload the first video.
- Try uploading a video - it will create the collection.

### **Still getting Supabase errors**
- [ ] Refresh the page (Ctrl+Shift+R to clear cache)
- [ ] Close and reopen browser
- [ ] Clear browser localStorage: F12 → Application → LocalStorage → Clear

---

## 📝 Important Notes

⚠️ **Don't commit `.env.local`** - It's in `.gitignore` by default  
⚠️ **Keep your API keys secret** - Don't share them publicly  
ℹ️ **Test mode expires after 30 days** - Upgrade to production rules before then  
ℹ️ **Free tier limit** - Firestore has generous free tier (1GB storage)  

---

## 📚 Reference Files

Need detailed instructions?
- **Complete Guide**: `FIREBASE_VIDEO_SETUP.md`
- **What Changed**: `FIREBASE_MIGRATION_SUMMARY.md`
- **Example Env**: `.env.example`

---

## ✨ You're All Set!

That's it! After these 5 steps:
- ✅ Videos save to Firestore
- ✅ Students can download
- ✅ Teachers can manage recordings
- ✅ Everything syncs automatically

**Questions?** Check the reference files above.

**Still stuck?** The error messages in browser console (F12) are very helpful - copy them to see what's missing.

---

**Good luck! 🎥**
