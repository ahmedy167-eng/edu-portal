import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { UserPermissionsDialog } from '@/components/admin/UserPermissionsDialog';
import { UserDetailsDialog } from '@/components/admin/UserDetailsDialog';
import { OnlineUsersPanel } from '@/components/admin/OnlineUsersPanel';
import { ActivityFeed } from '@/components/admin/ActivityFeed';
import { MessageInbox } from '@/components/admin/MessageInbox';
import { SessionAnalytics } from '@/components/admin/SessionAnalytics';
import { StudentManagement } from '@/components/admin/StudentManagement';
import { StudentPortalUpdatesAdmin } from '@/components/admin/StudentPortalUpdatesAdmin';
import { Clock } from '@/components/admin/Clock';
import { SecurityDashboard } from '@/components/admin/SecurityDashboard';
import { UserGrowthChart, ActivityTrendChart, SecurityEventChart, AccessByRoleChart, FailedLoginAttemptsChart } from '@/components/admin/SecurityCharts';
import { SecurityLogs } from '@/components/admin/SecurityLogs';
import { AccessProtection } from '@/components/admin/AccessProtection';
import { AdminLogoApprovals } from '@/components/admin/AdminLogoApprovals';
import { VideoRecorder } from '@/components/admin/VideoRecorder';
import {
  Activity,
  Eye,
  GraduationCap,
  LayoutGrid,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';

interface UserWithRole {
  id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'user';
  sectionsCount: number;
  studentsCount: number;
  auditsCount: number;
}

type AdminWindowId =
  | 'live-activity'
  | 'messages'
  | 'security'
  | 'security-monitoring'
  | 'video-recorder'
  | 'branding'
  | 'student-portal'
  | 'students'
  | 'users';

interface AdminWindowConfig {
  id: AdminWindowId;
  title: string;
  description: string;
  category: 'Operations' | 'Security' | 'Students';
  keywords: string;
  icon: typeof LayoutGrid;
  badge?: string;
}

const ADMIN_WINDOWS: AdminWindowConfig[] = [
  {
    id: 'live-activity',
    title: 'Live Activity',
    description: 'Open online users, activity feed, growth trends, and session analytics in one workspace.',
    category: 'Operations',
    keywords: 'online users activity feed sessions analytics growth',
    icon: Activity,
    badge: 'Live',
  },
  {
    id: 'messages',
    title: 'Admin Messages',
    description: 'Review inbox conversations and respond to pending admin messages quickly.',
    category: 'Operations',
    keywords: 'messages inbox unread replies chat',
    icon: MessageSquare,
    badge: 'Inbox',
  },
  {
    id: 'security',
    title: 'Security Center',
    description: 'See the security dashboard, events, role access, and protection settings together.',
    category: 'Security',
    keywords: 'security events access roles protection dashboard',
    icon: Shield,
    badge: 'Core',
  },
  {
    id: 'security-monitoring',
    title: 'Security Monitoring',
    description: 'Inspect failed logins and raw security logs in a focused monitoring window.',
    category: 'Security',
    keywords: 'security monitoring logs failed logins alerts',
    icon: ShieldAlert,
  },
  {
    id: 'video-recorder',
    title: 'Video Recorder',
    description: 'Manage admin recordings without leaving the dashboard launchpad.',
    category: 'Operations',
    keywords: 'video recorder recordings media',
    icon: Video,
  },
  {
    id: 'branding',
    title: 'Logo Approvals',
    description: 'Approve, reject, and review student logo requests in a dedicated window.',
    category: 'Students',
    keywords: 'logo approvals branding student uploads',
    icon: Eye,
  },
  {
    id: 'student-portal',
    title: 'Student Portal Updates',
    description: 'Publish student portal notices from a focused popup instead of a long admin page.',
    category: 'Students',
    keywords: 'student portal updates notices publish',
    icon: GraduationCap,
    badge: 'Portal',
  },
  {
    id: 'students',
    title: 'Student Management',
    description: 'Manage students and section-related records in a larger workspace window.',
    category: 'Students',
    keywords: 'students management sections register',
    icon: Users,
  },
  {
    id: 'users',
    title: 'User Management',
    description: 'View users, inspect their activity counts, and open permission controls from one window.',
    category: 'Operations',
    keywords: 'user management permissions accounts',
    icon: Settings,
  },
];

function AdminUsersPanel({
  loading,
  users,
  onViewUser,
  onEditUser,
}: {
  loading: boolean;
  users: UserWithRole[];
  onViewUser: (user: UserWithRole) => void;
  onEditUser: (user: UserWithRole) => void;
}) {
  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="px-0 pt-0">
        <CardTitle>User Management</CardTitle>
        <CardDescription>
          View and manage user permissions. Click Edit to modify a user's access.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-center">Sections</TableHead>
              <TableHead className="text-center">Students</TableHead>
              <TableHead className="text-center">Audits</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  Loading users...
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No users found
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.full_name || 'No name'}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                      {user.role === 'admin' ? 'Admin' : 'User'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">{user.sectionsCount}</TableCell>
                  <TableCell className="text-center">{user.studentsCount}</TableCell>
                  <TableCell className="text-center">{user.auditsCount}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button variant="outline" size="sm" onClick={() => onViewUser(user)}>
                      <Eye className="mr-1 h-4 w-4" />
                      View
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onEditUser(user)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function Admin() {
  const { isAdmin, loading: permLoading } = usePermissions();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserWithRole | null>(null);
  const [permDialogOpen, setPermDialogOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [studentCount, setStudentCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [windowSearch, setWindowSearch] = useState('');
  const [activeWindow, setActiveWindow] = useState<AdminWindowId | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [profilesRes, rolesRes, sectionsRes, studentsRes, auditsRes, messagesRes] = await Promise.all([
        supabase.from('profiles').select('user_id, email, full_name'),
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('sections').select('user_id'),
        supabase.from('students').select('user_id'),
        supabase.from('virtual_audits').select('user_id'),
        supabase.from('messages').select('id').eq('recipient_type', 'admin').eq('is_read', false),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (rolesRes.error) throw rolesRes.error;

      const sectionCounts = (sectionsRes.data || []).reduce((acc, section) => {
        acc[section.user_id] = (acc[section.user_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const studentCounts = (studentsRes.data || []).reduce((acc, student) => {
        acc[student.user_id] = (acc[student.user_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const auditCounts = (auditsRes.data || []).reduce((acc, audit) => {
        acc[audit.user_id] = (acc[audit.user_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const usersWithRoles: UserWithRole[] = (profilesRes.data || []).map((profile) => {
        const userRole = rolesRes.data?.find((role) => role.user_id === profile.user_id);
        return {
          id: profile.user_id,
          email: profile.email || '',
          full_name: profile.full_name,
          role: (userRole?.role as 'admin' | 'user') || 'user',
          sectionsCount: sectionCounts[profile.user_id] || 0,
          studentsCount: studentCounts[profile.user_id] || 0,
          auditsCount: auditCounts[profile.user_id] || 0,
        };
      });

      setUsers(usersWithRoles);
      setStudentCount(studentsRes.data?.length || 0);
      setUnreadMessages(messagesRes.data?.length || 0);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin]);

  const handleEditUser = (user: UserWithRole) => {
    setSelectedUser(user);
    setPermDialogOpen(true);
  };

  const handleViewUser = (user: UserWithRole) => {
    setSelectedUser(user);
    setDetailsDialogOpen(true);
  };

  const filteredWindows = useMemo(() => {
    const query = windowSearch.trim().toLowerCase();
    if (!query) return ADMIN_WINDOWS;

    return ADMIN_WINDOWS.filter((windowItem) =>
      `${windowItem.title} ${windowItem.description} ${windowItem.category} ${windowItem.keywords}`.toLowerCase().includes(query)
    );
  }, [windowSearch]);

  const windowsByCategory = useMemo(() => {
    return ['Operations', 'Security', 'Students'].map((category) => ({
      category,
      items: filteredWindows.filter((item) => item.category === category),
    }));
  }, [filteredWindows]);

  const activeWindowConfig = ADMIN_WINDOWS.find((windowItem) => windowItem.id === activeWindow) || null;

  const renderWindowContent = () => {
    switch (activeWindow) {
      case 'live-activity':
        return (
          <div className="grid gap-6 lg:grid-cols-2">
            <OnlineUsersPanel />
            <ActivityFeed />
            <SessionAnalytics />
            <UserGrowthChart />
            <ActivityTrendChart />
          </div>
        );
      case 'messages':
        return <MessageInbox />;
      case 'security':
        return (
          <div className="space-y-6">
            <SecurityDashboard />
            <div className="grid gap-6 lg:grid-cols-2">
              <SecurityEventChart />
              <AccessByRoleChart />
            </div>
            <AccessProtection />
          </div>
        );
      case 'security-monitoring':
        return (
          <div className="grid gap-6 lg:grid-cols-2">
            <FailedLoginAttemptsChart />
            <SecurityLogs />
          </div>
        );
      case 'video-recorder':
        return <VideoRecorder />;
      case 'branding':
        return <AdminLogoApprovals />;
      case 'student-portal':
        return <StudentPortalUpdatesAdmin />;
      case 'students':
        return <StudentManagement />;
      case 'users':
        return (
          <AdminUsersPanel
            loading={loading}
            users={users}
            onViewUser={handleViewUser}
            onEditUser={handleEditUser}
          />
        );
      default:
        return null;
    }
  };

  if (!permLoading && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold">
              <Shield className="h-6 w-6 text-primary" />
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground">
              Open each admin tool in its own window instead of scrolling through one long page.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={windowSearch}
                onChange={(event) => setWindowSearch(event.target.value)}
                placeholder="Search admin tools"
                className="pl-9"
              />
            </div>
            <Button variant="outline" onClick={fetchUsers} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-6">
          <Clock />
          <Card className="min-h-[120px]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.length}</div>
              <p className="text-xs text-muted-foreground">Registered accounts</p>
            </CardContent>
          </Card>
          <Card className="min-h-[120px]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Administrators</CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.filter((user) => user.role === 'admin').length}</div>
              <p className="text-xs text-muted-foreground">Admin access</p>
            </CardContent>
          </Card>
          <Card className="min-h-[120px]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Regular Users</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.filter((user) => user.role === 'user').length}</div>
              <p className="text-xs text-muted-foreground">Standard access</p>
            </CardContent>
          </Card>
          <Card className="min-h-[120px]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Students</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{studentCount}</div>
              <p className="text-xs text-muted-foreground">Enrolled students</p>
            </CardContent>
          </Card>
          <Card className="min-h-[120px]">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unread Messages</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{unreadMessages}</div>
              <p className="text-xs text-muted-foreground">Pending replies</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/15 bg-gradient-to-br from-background via-background to-primary/5">
          <CardHeader>
            <CardTitle className="text-lg">Admin Launchpad</CardTitle>
            <CardDescription>
              Click any card to open that area in a popup window. This keeps the dashboard short and easier to navigate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            {windowsByCategory.map(({ category, items }) =>
              items.length > 0 ? (
                <div key={category} className="space-y-4">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      {category}
                    </h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => {
                      const Icon = item.icon;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveWindow(item.id)}
                          className="group rounded-2xl border bg-card p-5 text-left transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                        >
                          <div className="mb-4 flex items-start justify-between gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                              <Icon className="h-5 w-5" />
                            </div>
                            {item.badge && (
                              <Badge variant="secondary" className="border border-primary/10 bg-primary/5 text-primary">
                                {item.badge}
                              </Badge>
                            )}
                          </div>
                          <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                          <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
                          <div className="mt-4 text-xs font-medium uppercase tracking-[0.18em] text-primary/80">
                            Open window
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null
            )}

            {filteredWindows.length === 0 && (
              <div className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
                No admin tools match your search.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!activeWindow} onOpenChange={(open) => !open && setActiveWindow(null)}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>{activeWindowConfig?.title}</DialogTitle>
            <DialogDescription>{activeWindowConfig?.description}</DialogDescription>
          </DialogHeader>
          <div className="pt-2">{renderWindowContent()}</div>
        </DialogContent>
      </Dialog>

      <UserPermissionsDialog
        user={selectedUser}
        open={permDialogOpen}
        onOpenChange={setPermDialogOpen}
        onUpdate={fetchUsers}
      />

      <UserDetailsDialog
        user={selectedUser}
        open={detailsDialogOpen}
        onOpenChange={setDetailsDialogOpen}
      />
    </DashboardLayout>
  );
}
