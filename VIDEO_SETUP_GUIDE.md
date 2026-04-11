# 🎥 Video Recorder - One-Time Setup

Your video recorder feature is deployed and ready to use! You just need to run one simple SQL setup script in Supabase.

## ⚡ Quick Setup (2 Minutes)

### Step 1: Open Supabase SQL Editor
1. Go to [https://app.supabase.com](https://app.supabase.com)
2. Sign in to your account
3. Select your **edu-learn-9a218** project
4. Click **"SQL Editor"** in the left sidebar
5. Click **"New Query"** button

### Step 2: Copy the Setup SQL
Open the file `SETUP_VIDEO_RECORDER.sql` in your project (in the root directory)
- Copy **ALL** the content from that file

### Step 3: Run the Setup
1. Paste the SQL into the Supabase SQL Editor
2. Click the **"RUN"** button (green button at bottom right)
3. Wait for it to complete (should say "Success" ✓)

### Step 4: Done! 🎉
- Go back to your app
- Try uploading a video - it should work perfectly now!

---

## What Gets Created?

The setup script creates:
- ✅ `admin_video_recordings` table - stores your videos
- ✅ Security policies - ensures only authenticated users can upload
- ✅ Performance index - makes queries fast
- ✅ Database function - supports the Edge Function

---

## After Setup

Once you run the SQL:
- ✅ Video recording works fully
- ✅ Students can view your videos
- ✅ Downloads work
- ✅ All features are live

---

## Troubleshooting

**Q: I got an error about "already exists"**
- A: That's fine! The table already exists. Your setup is complete.

**Q: The video upload still doesn't work**
- A: Make sure the SQL ran successfully (no error messages after clicking RUN)
- Check the browser console for more details (F12 → Console tab)

**Q: Where do I find SETUP_VIDEO_RECORDER.sql?**
- A: Open your project folder → file is in the root directory next to `package.json`

---

## Alternative: Manual Setup with Node Script

If you prefer, you can also run the setup with Node.js:

```bash
# Get your credentials from Supabase dashboard
set SUPABASE_URL=https://your-project.supabase.co
set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Run setup
node setup-video-table.js
```

---

## Questions?

Everything is set up on the app side. The only step is running that SQL once in Supabase.
