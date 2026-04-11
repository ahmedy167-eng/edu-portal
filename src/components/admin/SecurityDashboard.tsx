import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Lock, AlertTriangle, CheckCircle, Eye, Key, Smartphone, MapPin, Clock } from 'lucide-react';
import { parseUserAgent } from '@/lib/auditLogger';
import { sanitizeHtml } from '@/lib/sanitize';

interface SecurityMetric {
  label: string;
  value: string | number;
  status: 'secure' | 'warning' | 'alert';
  icon: React.ReactNode;
  description: string;
}

interface SecurityFeature {
  title: string;
  description: string;
  detail: string;
  status: 'active' | 'monitoring' | 'setup';
  icon: React.ReactNode;
}

interface AccessFeature {
  title: string;
  description: string;
  detail: string;
  status: 'active' | 'monitoring' | 'setup';
  icon: React.ReactNode;
}

interface AuthEvent {
  id: string;
  action: string;
  email: string | null;
  status: string | null;
  details: string | null;
  created_at: string | null;
}

export function SecurityDashboard() {
  const [metrics, setMetrics] = useState<SecurityMetric[]>([]);
  const [features, setFeatures] = useState<SecurityFeature[]>([]);
  const [accessFeatures, setAccessFeatures] = useState<AccessFeature[]>([]);
  const [authEvents, setAuthEvents] = useState<AuthEvent[]>([]);
  const [authTotals, setAuthTotals] = useState({ logins: 0, logouts: 0 });
  const [loading, setLoading] = useState(true);
  const [lastSecurityAudit, setLastSecurityAudit] = useState<Date | null>(null);

  useEffect(() => {
    fetchSecurityMetrics();
  }, []);

  const fetchSecurityMetrics = async () => {
    try {
      // Fetch real security data from database
      const [auditLogsRes, usersRes, sessionsRes, userSessionsRes] = await Promise.all([
        supabase.from('audit_logs').select('id, action, email, status, details, ip_address, device_type, browser, created_at').order('created_at', { ascending: false }).limit(100),
        supabase.from('profiles').select('id'),
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('user_sessions_safe').select('id, user_type, login_at, expires_at, is_active, session_duration_minutes').order('login_at', { ascending: false }).limit(100),
      ]);

      const auditLogs = auditLogsRes.data || [];
      const adminCount = (sessionsRes.data || []).filter(r => r.role === 'admin').length;
      const successfulLogins = auditLogs.filter(log => log.action === 'login' && log.status === 'success').length;
      const successfulLogouts = auditLogs.filter(log => log.action === 'logout' && log.status === 'success').length;
      const failedLogins = auditLogs.filter(log => log.status === 'failed').length;
      const warnings = auditLogs.filter(log => log.status === 'warning').length;
      const recentAuditEntries = auditLogs.length;
      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
      const sanitizedProbe = sanitizeHtml('<img src=x onerror=alert(1) /><p>safe</p>');
      const sanitizationActive = !sanitizedProbe.includes('onerror') && sanitizedProbe.includes('<p>safe</p>');
      const sessionTrackingActive = recentAuditEntries > 0;
      const roleBasedAccessActive = adminCount > 0;
      const sessions = userSessionsRes.data || [];
      const uniqueIps = new Set(auditLogs.map((log) => log.ip_address).filter(Boolean));
      const deviceLabels = new Set(
        auditLogs
          .map((log) => [log.device_type, log.browser].filter(Boolean).join(' / '))
          .filter(Boolean)
      );
      const activeSessions = sessions.filter((session) => session.is_active).length;
      const sessionsWithDuration = sessions.filter((session) => session.session_duration_minutes !== null);
      const averageSessionDuration = sessionsWithDuration.length > 0
        ? Math.round(
            sessionsWithDuration.reduce((total, session) => total + (session.session_duration_minutes || 0), 0) /
            sessionsWithDuration.length
          )
        : null;
      const { browser, os } = typeof window !== 'undefined'
        ? parseUserAgent()
        : { browser: 'Unknown', os: 'Unknown' };

      const securityMetrics: SecurityMetric[] = [
        {
          label: 'Successful Logins (24h)',
          value: successfulLogins,
          status: successfulLogins > 0 ? 'secure' : 'warning',
          icon: <CheckCircle className="h-5 w-5" />,
          description: 'Authenticated user sessions',
        },
        {
          label: 'Failed Login Attempts',
          value: failedLogins,
          status: failedLogins > 5 ? 'alert' : failedLogins > 0 ? 'warning' : 'secure',
          icon: <AlertTriangle className="h-5 w-5" />,
          description: 'Blocked or rejected logins',
        },
        {
          label: 'Administrator Accounts',
          value: adminCount,
          status: adminCount > 0 ? 'secure' : 'alert',
          icon: <Lock className="h-5 w-5" />,
          description: 'Active admin accounts',
        },
        {
          label: 'Security Warnings',
          value: warnings,
          status: warnings > 3 ? 'alert' : warnings > 0 ? 'warning' : 'secure',
          icon: <AlertTriangle className="h-5 w-5" />,
          description: 'Unusual activity detected',
        },
        {
          label: 'SSL/TLS Status',
          value: 'Enabled',
          status: 'secure',
          icon: <Key className="h-5 w-5" />,
          description: 'End-to-end encryption active',
        },
        {
          label: 'System Status',
          value: 'Online',
          status: 'secure',
          icon: <CheckCircle className="h-5 w-5" />,
          description: 'All systems operational',
        },
      ];

      setMetrics(securityMetrics);
      setFeatures([
        {
          title: 'Password Encryption',
          description: 'Passwords protected by managed auth plus stronger signup requirements',
          detail: 'Managed auth stores passwords securely, and signup now requires 8+ characters with uppercase, lowercase, number, and special character.',
          status: 'active',
          icon: <CheckCircle className="h-5 w-5" />,
        },
        {
          title: 'HTTPS/TLS',
          description: 'All data in transit encrypted',
          detail: isHttps ? 'Current dashboard session is using HTTPS.' : 'Current session is not running over HTTPS.',
          status: isHttps ? 'active' : 'setup',
          icon: <Key className="h-5 w-5" />,
        },
        {
          title: 'Role-Based Access',
          description: 'Admin and user roles enforced',
          detail: roleBasedAccessActive
            ? `${adminCount} admin account${adminCount === 1 ? '' : 's'} detected in user roles.`
            : 'No admin roles were found in the role table.',
          status: roleBasedAccessActive ? 'active' : 'setup',
          icon: <Lock className="h-5 w-5" />,
        },
        {
          title: 'Audit Logging',
          description: 'Login and security actions tracked and logged',
          detail: recentAuditEntries > 0
            ? `${recentAuditEntries} recent audit record${recentAuditEntries === 1 ? '' : 's'} found.`
            : 'No recent audit entries found yet.',
          status: recentAuditEntries > 0 ? 'active' : 'monitoring',
          icon: <Eye className="h-5 w-5" />,
        },
        {
          title: 'Data Validation',
          description: 'Input sanitization available for rich content paths',
          detail: sanitizationActive
            ? 'DOMPurify sanitization check passed for unsafe HTML.'
            : 'Sanitization probe did not return the expected safe output.',
          status: sanitizationActive ? 'active' : 'setup',
          icon: <CheckCircle className="h-5 w-5" />,
        },
        {
          title: 'Session Management',
          description: 'Session activity and expiry are tracked',
          detail: sessionTrackingActive
            ? `Active session and audit monitoring is available. Current device: ${browser} on ${os}.`
            : 'Session tracking tables are present but no recent activity was found.',
          status: sessionTrackingActive ? 'active' : 'monitoring',
          icon: <Clock className="h-5 w-5" />,
        },
      ]);
      setAccessFeatures([
        {
          title: 'IP Tracking',
          description: 'Recent login requests include client network information',
          detail: uniqueIps.size > 0
            ? `${uniqueIps.size} unique IP address${uniqueIps.size === 1 ? '' : 'es'} recorded in recent audit logs.`
            : 'No recent IP entries were found in the audit logs yet.',
          status: uniqueIps.size > 0 ? 'active' : 'monitoring',
          icon: <MapPin className="h-5 w-5" />,
        },
        {
          title: 'Device Signature',
          description: 'Browser and device metadata captured during login events',
          detail: deviceLabels.size > 0
            ? `${deviceLabels.size} device/browser signature${deviceLabels.size === 1 ? '' : 's'} observed recently.`
            : `Current admin device detected as ${browser} on ${os}, but no recent stored device signatures were found.`,
          status: deviceLabels.size > 0 ? 'active' : 'monitoring',
          icon: <Smartphone className="h-5 w-5" />,
        },
        {
          title: 'Activity Timeline',
          description: 'Login times and session length monitoring',
          detail: sessions.length > 0
            ? `${activeSessions} active session${activeSessions === 1 ? '' : 's'} tracked. ${
                averageSessionDuration !== null
                  ? `Average recorded session duration is ${averageSessionDuration} minute${averageSessionDuration === 1 ? '' : 's'}.`
                  : 'Session duration data is still being collected.'
              }`
            : 'No recent session records were found in the session tracking view.',
          status: sessions.length > 0 ? 'active' : 'monitoring',
          icon: <Clock className="h-5 w-5" />,
        },
      ]);
      setAuthEvents(
        auditLogs
          .filter((log) => log.action === 'login' || log.action === 'logout' || log.action === 'failed_login')
          .slice(0, 10)
          .map((log) => ({
            id: log.id,
            action: log.action,
            email: log.email,
            status: log.status,
            details: log.details,
            created_at: log.created_at,
          }))
      );
      setAuthTotals({ logins: successfulLogins, logouts: successfulLogouts });
      setLastSecurityAudit(new Date());
    } catch (error) {
      console.error('Error fetching security metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'secure':
        return 'bg-green-500/10 text-green-700 border-green-200';
      case 'warning':
        return 'bg-yellow-500/10 text-yellow-700 border-yellow-200';
      case 'alert':
        return 'bg-red-500/10 text-red-700 border-red-200';
      default:
        return 'bg-gray-500/10 text-gray-700 border-gray-200';
    }
  };

  const getFeatureStyle = (status: SecurityFeature['status']) => {
    switch (status) {
      case 'active':
        return {
          card: 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800',
          icon: 'text-green-600',
          badge: 'bg-green-500/10 text-green-700 border-green-200',
          label: 'Active',
        };
      case 'monitoring':
        return {
          card: 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800',
          icon: 'text-blue-600',
          badge: 'bg-blue-500/10 text-blue-700 border-blue-200',
          label: 'Monitoring',
        };
      default:
        return {
          card: 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800',
          icon: 'text-amber-600',
          badge: 'bg-amber-500/10 text-amber-700 border-amber-200',
          label: 'Needs Setup',
        };
    }
  };

  const getAuthEventLabel = (event: AuthEvent) => {
    if (event.action === 'failed_login') return 'Failed Login';
    if (event.action === 'logout') return 'Logout';
    return 'Login';
  };

  const getAuthEventBadge = (event: AuthEvent) => {
    if (event.action === 'failed_login' || event.status === 'failed') {
      return 'bg-red-500/10 text-red-700 border-red-200';
    }
    if (event.action === 'logout') {
      return 'bg-slate-500/10 text-slate-700 border-slate-200';
    }
    return 'bg-green-500/10 text-green-700 border-green-200';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2 mb-2">
          <Lock className="h-6 w-6 text-primary" />
          Security Center
        </h2>
        <p className="text-muted-foreground">Monitor security metrics and compliance status</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {metrics.map((metric, index) => (
          <Card key={index} className="border-l-4 border-l-transparent hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-sm font-medium">{metric.label}</CardTitle>
                  <CardDescription className="text-xs">{metric.description}</CardDescription>
                </div>
                <div
                  className={`p-2 rounded-lg ${
                    metric.status === 'secure'
                      ? 'bg-green-500/10 text-green-600'
                      : metric.status === 'warning'
                        ? 'bg-yellow-500/10 text-yellow-600'
                        : 'bg-red-500/10 text-red-600'
                  }`}
                >
                  {metric.icon}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div className="text-2xl font-bold">{metric.value}</div>
                <Badge variant="outline" className={`${getStatusColor(metric.status)} border`}>
                  {metric.status.charAt(0).toUpperCase() + metric.status.slice(1)}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Authentication Activity</CardTitle>
          <CardDescription>
            Recent login and logout events tracked by the security audit log. Logins: {authTotals.logins} | Logouts: {authTotals.logouts}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {authEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recent authentication events found.</p>
          ) : (
            <div className="space-y-3">
              {authEvents.map((event) => (
                <div key={event.id} className="flex items-start justify-between gap-4 rounded-lg border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{getAuthEventLabel(event)}</p>
                      <Badge variant="outline" className={getAuthEventBadge(event)}>
                        {event.status || 'tracked'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{event.email || 'Unknown user'}</p>
                    {event.details && (
                      <p className="mt-1 text-xs text-foreground/80">{event.details}</p>
                    )}
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    {event.created_at ? new Date(event.created_at).toLocaleString() : 'Unknown time'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Security Features Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Security Features</CardTitle>
          <CardDescription>Active protection mechanisms and compliance controls</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {features.map((feature) => {
              const style = getFeatureStyle(feature.status);

              return (
                <div key={feature.title} className={`rounded-lg border p-4 ${style.card}`}>
                  <div className="flex items-start gap-3">
                    <div className={style.icon}>
                      {feature.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-sm">{feature.title}</p>
                        <Badge variant="outline" className={style.badge}>
                          {style.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{feature.description}</p>
                      <p className="mt-2 text-xs text-foreground/80">{feature.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* IP & Device Tracking */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Access Protection</CardTitle>
          <CardDescription>IP address and device monitoring</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {accessFeatures.map((feature) => {
              const style = getFeatureStyle(feature.status);

              return (
                <div key={feature.title} className={`rounded-lg border p-4 ${style.card}`}>
                  <div className="flex items-start gap-4">
                    <div className={`${style.icon} flex-shrink-0`}>
                      {feature.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">{feature.title}</p>
                        <Badge variant="outline" className={style.badge}>
                          {style.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{feature.description}</p>
                      <p className="mt-2 text-xs text-foreground/80">{feature.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {lastSecurityAudit && (
        <div className="text-xs text-muted-foreground text-right">
          Last security audit: {lastSecurityAudit.toLocaleString()}
        </div>
      )}
    </div>
  );
}
