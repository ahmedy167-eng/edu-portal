import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { AlertTriangle, CheckCircle, AlertCircle, Lock, MapPin, Smartphone } from 'lucide-react';

interface SecurityEvent {
  id: string;
  timestamp: Date;
  type: 'success' | 'failed' | 'warning' | 'blocked';
  action: string;
  user: string;
  ipAddress: string;
  device?: string;
  browser?: string;
  os?: string;
}

export function SecurityLogs() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSecurityLogs();
    // Refresh logs every 30 seconds
    const interval = setInterval(fetchSecurityLogs, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchSecurityLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs' as any)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Error fetching audit logs:', error);
        return;
      }

      const mappedEvents: SecurityEvent[] = (data || []).map((log: any) => ({
        id: log.id || Math.random().toString(),
        timestamp: new Date(log.created_at),
        type: log.status === 'success' ? 'success' : log.status === 'failed' ? 'failed' : 'warning',
        action: getActionLabel(log.action),
        user: log.email || 'Unknown',
        ipAddress: log.ip_address || 'Unknown',
        device: log.device_type,
        browser: log.browser ? `${log.browser} on ${log.os}` : undefined,
        os: log.os,
      }));

      setEvents(mappedEvents);
    } catch (error) {
      console.error('Error in fetchSecurityLogs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActionLabel = (action: string): string => {
    const labels: Record<string, string> = {
      login: 'Successful login',
      logout: 'User logout',
      failed_login: 'Failed login attempt',
      data_access: 'Data accessed',
      settings_change: 'Settings changed',
    };
    return labels[action] || action;
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'failed':
        return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'warning':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      case 'blocked':
        return <Lock className="h-5 w-5 text-purple-600" />;
      default:
        return <AlertCircle className="h-5 w-5" />;
    }
  };

  const getEventBadgeVariant = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-green-500/10 text-green-700 border-green-200';
      case 'failed':
        return 'bg-red-500/10 text-red-700 border-red-200';
      case 'warning':
        return 'bg-yellow-500/10 text-yellow-700 border-yellow-200';
      case 'blocked':
        return 'bg-purple-500/10 text-purple-700 border-purple-200';
      default:
        return 'bg-gray-500/10 text-gray-700 border-gray-200';
    }
  };

  const formatTime = (time: Date) => {
    const now = new Date();
    const diff = now.getTime() - time.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Security Activity Log</CardTitle>
        <CardDescription>Real-time security events from actual user logins (auto-refreshing)</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && events.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">Loading security logs...</div>
        ) : events.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">No security events recorded yet</div>
        ) : (
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {events.map((event) => (
              <div key={event.id} className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="mt-1 flex-shrink-0">{getEventIcon(event.type)}</div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{event.action}</p>
                      <p className="text-xs text-muted-foreground">
                        User: <span className="font-mono">{event.user}</span>
                      </p>
                    </div>
                    <Badge className={`flex-shrink-0 ${getEventBadgeVariant(event.type)} border`}>
                      {event.type.charAt(0).toUpperCase() + event.type.slice(1)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="font-mono">{event.ipAddress}</span>
                    </div>
                    {event.browser && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Smartphone className="h-3 w-3" />
                        {event.browser}
                      </div>
                    )}
                    {event.device && (
                      <div className="text-xs text-muted-foreground">
                        <span className="w-3 h-3 rounded-full bg-muted-foreground/30 inline-block mr-1"></span>
                        {event.device}
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground mt-2">{formatTime(event.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
