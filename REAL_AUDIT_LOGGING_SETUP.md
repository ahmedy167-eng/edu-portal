# Setting Up Real Live Security Audit Logging

## Overview
Your admin dashboard is now configured to display **real live data** when users log in. Every login attempt (successful or failed) is automatically logged with:
- IP Address
- Device Information (Browser, OS, Device Type)
- User Email
- Timestamp
- Login Status (success/failed/warning)

## Setup Instructions

### Step 1: Create the audit_logs Table in Supabase

1. Go to https://supabase.com and login to your project
2. Click on **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy and paste the following SQL:

```sql
-- Create audit_logs table for tracking security events
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id VARCHAR(255),
  email VARCHAR(255) NOT NULL,
  action VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  device_type VARCHAR(50),
  browser VARCHAR(50),
  os VARCHAR(50),
  status VARCHAR(20) NOT NULL,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_email ON public.audit_logs(email);
CREATE INDEX IF NOT EXISTS idx_audit_logs_status ON public.audit_logs(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);

-- Enable Row Level Security
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY audit_logs_no_delete ON public.audit_logs
  FOR DELETE
  USING (false);

CREATE POLICY audit_logs_no_update ON public.audit_logs
  FOR UPDATE
  USING (false);
```

5. Click **Run** to execute the migration
6. You should see "Success" message

### Step 2: Verify the Table Creation

1. Go back and click on **Tables** in the SQL Editor left sidebar
2. You should see `audit_logs` in the list of tables
3. Click on it to view the structure

## How It Works

### Automatic Logging on Login

When any user logs in (Admin or Student), the system automatically:

1. **Captures Device Information**
   - Browser name (Chrome, Firefox, Safari, Edge, etc.)
   - Operating System (Windows, macOS, Linux, iOS, Android)
   - Device Type (Desktop, Mobile, Tablet)
   - Full User Agent string

2. **Captures Network Information**
   - User's public IP address (via ipify API)
   - Timestamp of login attempt

3. **Records the Outcome**
   - Success: Valid credentials provided
   - Failed: Invalid credentials or error
   - Warning: Suspicious activity detected

4. **Stores to Database**
   - Records are inserted into `audit_logs` table
   - Only admins can view the logs
   - Logs cannot be deleted or modified (immutable)

### Access the Security Dashboard

1. Login as an Admin
2. Go to **Admin Dashboard** → **Security Center**
3. You will see:
   - **Real statistics** showing actual successful/failed logins
   - **Security metrics** that update in real-time
   - **Real authentication events** from actual user logins
   - **Access logs** showing IP addresses, browsers, devices
   - **Live charts** tracking activity trends

## Real Data Examples

After the first login, you'll see:

### Security Activity Log
```
✓ Successful login
  User: admin@example.com
  IP: 192.168.1.100
  Chrome on Windows | Desktop
  2m ago
```

### Security Dashboard Cards
- **Successful Logins (24h)**: 5 (real count from today)
- **Failed Login Attempts**: 2 (real failed attempts)
- **Security Warnings**: 0 (unusual activity)

### Statistics Charts
- User growth (actual registrations)
- Login activity by day
- Security events distribution
- Access patterns by user role

## Access Control

The system uses Row Level Security (RLS) policies:

- ✅ **Admins**: Can view all audit logs
- ✅ **System**: Can insert new audit logs automatically
- ❌ **Anyone**: Cannot delete or modify logs (immutable audit trail)
- ❌ **Users**: Cannot view other users' logs

## What Gets Logged

### Successful Logins
```json
{
  "action": "login",
  "status": "success",
  "email": "admin@example.com",
  "ip_address": "203.0.113.42",
  "browser": "Chrome",
  "os": "Windows",
  "device_type": "Desktop"
}
```

### Failed Logins
```json
{
  "action": "failed_login",
  "status": "failed",
  "email": "teacher@example.com",
  "details": "Invalid login credentials",
  "ip_address": "198.51.100.89",
  "browser": "Firefox",
  "os": "macOS",
  "device_type": "Desktop"
}
```

## Live Monitoring Features

### Security Dashboard Shows:
1. ✅ **Real-time login metrics**
   - Successful logins in last 24 hours
   - Failed login attempts
   - Admin account count
   - Security warnings

2. ✅ **Access Protection**
   - IP address tracking
   - Device signature detection
   - Browser & OS information
   - Login timestamps

3. ✅ **Auto-refreshing logs**
   - Security Activity Log updates every 30 seconds
   - Shows last 20 events
   - Real user login attempts
   - Actual IP addresses and devices

### Charts & Analytics
- **User Growth**: Actual registration trends
- **Weekly Activity**: Real login volumes by day
- **Security Events**: Pie chart of successful vs failed logins
- **Access by Role**: Actual usage by admin/teacher/student
- **Failed Attempts**: Hourly breakdown of failed login attempts

## Testing the Setup

### To test successful login logging:
1. Go to https://edu-learn-9a218.web.app
2. Login as Admin or Student
3. Go to Admin Dashboard
4. Check **Security Activity Log** → you should see your login
5. Check **Security Dashboard** → counters should increment

### To test failed login logging:
1. Try to login with wrong credentials
2. Check **Security Activity Log** → "Failed login attempt" should appear
3. Failed login count should increment

## Auto-Refresh
- Security logs refresh automatically every 30 seconds
- No need to manually refresh the page
- Real-time monitoring of login activity

## Troubleshooting

### No logs appearing?
1. Check table was created: Go to Supabase → Tables → Look for `audit_logs`
2. Make sure RLS policies are enabled
3. Try logging in again - first login should create entry
4. Check browser console for errors

### IP Address showing as "Unknown"?
- Some networks block IP lookup services
- Try from different network
- Cloudflare VPN might cause issues

### Permission denied errors?
- Make sure user has 'admin' role
- Go to Supabase → user_roles table
- Verify your user_id has role='admin'

## Database Schema

```
id (UUID) - Unique identifier
user_id - User's ID (empty for failed logins)
email - User's email address
action - 'login', 'logout', 'failed_login', 'data_access', 'settings_change'
ip_address - User's public IP address
user_agent - Browser/Device identification string
device_type - 'Desktop', 'Mobile', 'Tablet'
browser - Browser name ('Chrome', 'Firefox', 'Safari', etc.)
os - Operating system ('Windows', 'macOS', 'Linux', 'iOS', 'Android')
status - 'success', 'failed', 'warning'
details - Additional information about the action
created_at - Timestamp (auto)
```

## Security Notes

✓ Audit logs are **immutable** - cannot be deleted or modified
✓ Only **admins** can view logs
✓ Logs include **full device fingerprinting**
✓ All data is **encrypted in transit** (HTTPS/TLS)
✓ Logs are stored in **Supabase PostgreSQL** (encrypted at rest)

---

After setting up the audit_logs table, restart your browser and login. You'll see real live data in your admin dashboard!
