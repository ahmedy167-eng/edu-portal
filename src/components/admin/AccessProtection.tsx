import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { MapPin, Smartphone, Clock, AlertTriangle, CheckCircle, Download } from 'lucide-react';
import { exportLogsToPDF } from '@/lib/pdfExporter';

interface AccessRecord {
  id: string;
  user_id: string;
  email: string;
  ip_address: string;
  device_type: string;
  browser: string;
  os: string;
  action: string;
  timestamp: Date;
  status: 'success' | 'failed';
}

interface IPTracking {
  ip: string;
  count: number;
  lastAccess: Date;
  users: string[];
}

interface DeviceSignature {
  device: string;
  browser: string;
  count: number;
  lastAccess: Date;
  users: string[];
}

export function AccessProtection() {
  const [ipTracking, setIpTracking] = useState<IPTracking[]>([]);
  const [deviceSignatures, setDeviceSignatures] = useState<DeviceSignature[]>([]);
  const [activityTimeline, setActivityTimeline] = useState<AccessRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAccessData();
    const interval = setInterval(fetchAccessData, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchAccessData = async () => {
    try {
      const { data, error } = await supabase
        .from('audit_logs' as any)
        .select('id, user_id, email, ip_address, device_type, browser, os, status, details, created_at, action')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Error fetching access data:', error);
        setLoading(false);
        return;
      }

      const logs: AccessRecord[] = (data || []).map((log: any) => {
        return {
          id: log.id || Math.random().toString(),
          user_id: log.user_id || 'unknown',
          email: log.email || 'unknown@example.com',
          ip_address: log.ip_address || 'unknown',
          device_type: log.device_type || 'unknown',
          browser: log.browser || 'unknown',
          os: log.os || 'unknown',
          action: log.action || 'unknown',
          timestamp: new Date(log.created_at),
          status: log.status === 'failed' ? 'failed' : 'success',
        };
      });

      // Process IP Tracking
      const ipMap = new Map<string, { count: number; lastAccess: Date; users: Set<string> }>();
      logs.forEach((log) => {
        if (!ipMap.has(log.ip_address)) {
          ipMap.set(log.ip_address, { count: 0, lastAccess: log.timestamp, users: new Set() });
        }
        const current = ipMap.get(log.ip_address)!;
        current.count++;
        current.lastAccess = new Date(Math.max(current.lastAccess.getTime(), log.timestamp.getTime()));
        current.users.add(log.email);
      });

      const ips: IPTracking[] = Array.from(ipMap.entries()).map(([ip, data]) => ({
        ip,
        count: data.count,
        lastAccess: data.lastAccess,
        users: Array.from(data.users),
      })).sort((a, b) => b.count - a.count).slice(0, 10);

      // Process Device Signatures
      const deviceMap = new Map<string, { count: number; lastAccess: Date; users: Set<string> }>();
      logs.forEach((log) => {
        const key = `${log.device_type}|${log.browser}|${log.os}`;
        if (!deviceMap.has(key)) {
          deviceMap.set(key, { count: 0, lastAccess: log.timestamp, users: new Set() });
        }
        const current = deviceMap.get(key)!;
        current.count++;
        current.lastAccess = new Date(Math.max(current.lastAccess.getTime(), log.timestamp.getTime()));
        current.users.add(log.email);
      });

      const devices: DeviceSignature[] = Array.from(deviceMap.entries()).map(([key, data]) => {
        const [device, browser, os] = key.split('|');
        return {
          device: device || 'Unknown Device',
          browser: `${browser} on ${os}` || 'Unknown Browser',
          count: data.count,
          lastAccess: data.lastAccess,
          users: Array.from(data.users),
        };
      }).sort((a, b) => b.count - a.count).slice(0, 10);

      setIpTracking(ips);
      setDeviceSignatures(devices);
      setActivityTimeline(logs.slice(0, 15));
      setLoading(false);
    } catch (error) {
      console.error('Error in fetchAccessData:', error);
      setLoading(false);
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

  const handleDownloadPDF = () => {
    exportLogsToPDF(activityTimeline, ipTracking, deviceSignatures, `audit_logs_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Access Protection</CardTitle>
          <CardDescription>Loading access data...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Download Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleDownloadPDF}
          className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
        >
          <Download className="h-4 w-4" />
          Download PDF Report
        </Button>
      </div>

      {/* IP Tracking */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-blue-600" />
            <div>
              <CardTitle>IP Tracking</CardTitle>
              <CardDescription>All user IPs monitored for suspicious activity</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {ipTracking.length === 0 ? (
              <p className="text-sm text-muted-foreground">No IP tracking data available</p>
            ) : (
              ipTracking.map((ip) => (
                <div
                  key={ip.ip}
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <MapPin className="h-5 w-5 text-blue-500 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-mono font-semibold">{ip.ip}</p>
                        <p className="text-xs text-muted-foreground">
                          {ip.count} access{ip.count !== 1 ? 'es' : ''}
                        </p>
                      </div>
                      <Badge variant="outline">{ip.count}</Badge>
                    </div>
                    <div className="mt-2">
                      <p className="text-xs text-muted-foreground mb-1">Users from this IP:</p>
                      <div className="flex flex-wrap gap-1">
                        {ip.users.map((user) => (
                          <Badge key={user} variant="secondary" className="text-xs">
                            {user}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Last access: {formatTime(ip.lastAccess)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Device Signature */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-purple-600" />
            <div>
              <CardTitle>Device Signature</CardTitle>
              <CardDescription>Browser fingerprinting to detect unauthorized access</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {deviceSignatures.length === 0 ? (
              <p className="text-sm text-muted-foreground">No device data available</p>
            ) : (
              deviceSignatures.map((device, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <Smartphone className="h-5 w-5 text-purple-500 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{device.device}</p>
                        <p className="text-xs text-muted-foreground">{device.browser}</p>
                      </div>
                      <Badge variant="outline">{device.count}</Badge>
                    </div>
                    <div className="mt-2">
                      <p className="text-xs text-muted-foreground mb-1">Users:</p>
                      <div className="flex flex-wrap gap-1">
                        {device.users.map((user) => (
                          <Badge key={user} variant="secondary" className="text-xs">
                            {user}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Last access: {formatTime(device.lastAccess)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Activity Timeline */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-emerald-600" />
            <div>
              <CardTitle>Activity Timeline</CardTitle>
              <CardDescription>Login times and session durations tracked</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {activityTimeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity data available</p>
            ) : (
              activityTimeline.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  {activity.status === 'success' ? (
                    <CheckCircle className="h-5 w-5 text-green-600 mt-1 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-600 mt-1 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">{activity.action}</p>
                        <p className="text-xs text-muted-foreground font-mono">{activity.email}</p>
                      </div>
                      <Badge
                        variant={activity.status === 'success' ? 'default' : 'destructive'}
                        className={activity.status === 'success' ? 'bg-green-500' : ''}
                      >
                        {activity.status.charAt(0).toUpperCase() + activity.status.slice(1)}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        <span className="font-mono">{activity.ip_address}</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Smartphone className="h-3 w-3" />
                        {activity.browser} on {activity.os}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatTime(activity.timestamp)}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
