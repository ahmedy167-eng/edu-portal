import { supabase } from '@/integrations/supabase/client';

export interface AuditLogEntry {
  user_id: string;
  email: string;
  action: 'login' | 'logout' | 'failed_login' | 'data_access' | 'settings_change';
  ip_address: string;
  user_agent: string;
  device_type: string;
  browser: string;
  os: string;
  status: 'success' | 'failed' | 'warning';
  details?: string;
}

// Get user's IP address
export async function getClientIP(): Promise<string> {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || 'Unknown';
  } catch (error) {
    console.error('Error getting IP:', error);
    return 'Unknown';
  }
}

// Parse user agent to get device info
export function parseUserAgent(): { device_type: string; browser: string; os: string } {
  const ua = navigator.userAgent;
  
  let device_type = 'Desktop';
  let browser = 'Unknown';
  let os = 'Unknown';

  // Detect device type
  if (/mobile|android|iphone|ipad|smartphone/i.test(ua)) {
    device_type = 'Mobile';
  } else if (/tablet|ipad/i.test(ua)) {
    device_type = 'Tablet';
  }

  // Detect browser
  if (/chrome|crios/i.test(ua) && !/edge/i.test(ua)) {
    browser = 'Chrome';
  } else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
    browser = 'Safari';
  } else if (/firefox/i.test(ua)) {
    browser = 'Firefox';
  } else if (/edge|edg/i.test(ua)) {
    browser = 'Edge';
  } else if (/opera|opr/i.test(ua)) {
    browser = 'Opera';
  }

  // Detect OS
  if (/windows/i.test(ua)) {
    os = 'Windows';
  } else if (/macintosh|mac os x/i.test(ua)) {
    os = 'macOS';
  } else if (/linux/i.test(ua)) {
    os = 'Linux';
  } else if (/android/i.test(ua)) {
    os = 'Android';
  } else if (/iphone|ipad/i.test(ua)) {
    os = 'iOS';
  }

  return { device_type, browser, os };
}

// Log user activity to audit_logs table
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    const { error } = await supabase.from('audit_logs').insert({
      user_id: entry.user_id,
      email: entry.email,
      action: entry.action,
      ip_address: entry.ip_address,
      user_agent: entry.user_agent,
      device_type: entry.device_type,
      browser: entry.browser,
      os: entry.os,
      status: entry.status,
      details: entry.details,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('Error logging audit event:', error);
    }
  } catch (error) {
    console.error('Error in logAuditEvent:', error);
  }
}

// Log successful login
export async function logLoginSuccess(userId: string, email: string): Promise<void> {
  try {
    const ip = await getClientIP();
    const { device_type, browser, os } = parseUserAgent();

    await logAuditEvent({
      user_id: userId,
      email: email,
      action: 'login',
      ip_address: ip,
      user_agent: navigator.userAgent,
      device_type,
      browser,
      os,
      status: 'success',
      details: `Successful login from ${device_type}`,
    });
  } catch (error) {
    console.error('Error logging login success:', error);
  }
}

// Log logout
export async function logLogout(userId: string, email: string): Promise<void> {
  try {
    const ip = await getClientIP();
    const { device_type, browser, os } = parseUserAgent();

    await logAuditEvent({
      user_id: userId,
      email,
      action: 'logout',
      ip_address: ip,
      user_agent: navigator.userAgent,
      device_type,
      browser,
      os,
      status: 'success',
      details: `User signed out from ${device_type}`,
    });
  } catch (error) {
    console.error('Error logging logout:', error);
  }
}

// Log failed login attempt
export async function logLoginFailure(email: string, reason: string = 'Invalid credentials'): Promise<void> {
  try {
    const ip = await getClientIP();
    const { device_type, browser, os } = parseUserAgent();

    await logAuditEvent({
      user_id: 'unknown',
      email: email,
      action: 'failed_login',
      ip_address: ip,
      user_agent: navigator.userAgent,
      device_type,
      browser,
      os,
      status: 'failed',
      details: reason,
    });
  } catch (error) {
    console.error('Error logging login failure:', error);
  }
}

// Log data access
export async function logDataAccess(userId: string, email: string, resource: string): Promise<void> {
  try {
    const ip = await getClientIP();
    const { device_type, browser, os } = parseUserAgent();

    await logAuditEvent({
      user_id: userId,
      email: email,
      action: 'data_access',
      ip_address: ip,
      user_agent: navigator.userAgent,
      device_type,
      browser,
      os,
      status: 'success',
      details: `Accessed ${resource}`,
    });
  } catch (error) {
    console.error('Error logging data access:', error);
  }
}
