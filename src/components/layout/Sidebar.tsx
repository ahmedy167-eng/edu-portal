import { useState, useEffect, useMemo } from 'react';
import { NavLink } from '@/components/NavLink';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions, FeatureKey } from '@/hooks/usePermissions';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { 
  LayoutDashboard, 
  Users, 
  FolderOpen,
  ClipboardList as RegisterIcon,
  Calendar, 
  BookOpen, 
  CheckSquare, 
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  LogOut,
  HelpCircle,
  GraduationCap,
  Shield,
  MessageCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: FeatureKey;
  category: 'core' | 'management' | 'planning' | 'learning';
  featured?: boolean;
}

const navItems: NavItem[] = [
  { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard, category: 'core', featured: true },
  { title: 'Students', url: '/students', icon: Users, permission: 'students', category: 'management', featured: true },
  { title: 'Sections', url: '/sections', icon: FolderOpen, permission: 'sections', category: 'management' },
  { title: 'Register', url: '/register', icon: RegisterIcon, permission: 'register', category: 'management', featured: true },
  { title: 'Virtual Audit', url: '/virtual-audit', icon: ClipboardList, permission: 'virtual_audit', category: 'management' },
  { title: 'Schedule', url: '/schedule', icon: Calendar, permission: 'schedule', category: 'planning' },
  { title: 'Lesson Plan', url: '/lesson-plan', icon: BookOpen, permission: 'lesson_plan', category: 'planning' },
  { title: 'Tasks', url: '/tasks', icon: CheckSquare, permission: 'tasks', category: 'planning', featured: true },
  { title: 'Quizzes', url: '/quizzes', icon: ClipboardList, category: 'learning' },
  { title: 'LMS Management', url: '/lms-management', icon: BookOpen, category: 'learning' },
  { title: 'CA Projects', url: '/ca-projects', icon: FolderOpen, category: 'learning' },
];

type SidebarCategory = 'featured' | 'core' | 'management' | 'planning' | 'learning' | 'workspace';

const categoryLabels: Record<SidebarCategory, string> = {
  featured: 'Quick',
  core: 'Core',
  management: 'Manage',
  planning: 'Plan',
  learning: 'Learn',
  workspace: 'Work',
};

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<SidebarCategory>('featured');
  const { signOut, user } = useAuth();
  const { hasPermission, isAdmin, loading: permLoading } = usePermissions();
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const navigate = useNavigate();

  // Fetch unread staff chat message count
  useEffect(() => {
    if (!user) return;

    const fetchUnread = async () => {
      const { count, error } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .in('sender_type', ['admin', 'teacher'])
        .in('recipient_type', ['admin', 'teacher'])
        .eq('recipient_user_id', user.id)
        .eq('is_read', false);

      if (!error && count !== null) {
        setUnreadChatCount(count);
      }
    };

    fetchUnread();

    // Listen for realtime updates
    const channel = supabase
      .channel('sidebar-chat-badge')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `recipient_user_id=eq.${user.id}`,
        },
        () => fetchUnread()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const visibleNavItems = navItems.filter(item => {
    if (!item.permission) return true;
    if (permLoading) return true;
    return hasPermission(item.permission);
  });

  const workspaceItems = useMemo(() => {
    const items: Array<NavItem & { badge?: number }> = [];

    if (permLoading || hasPermission('staff_chat')) {
      items.push({
        title: 'Staff Chat',
        url: '/staff-chat',
        icon: MessageCircle,
        category: 'core',
        badge: unreadChatCount,
      });
    }

    if (permLoading || isAdmin) {
      items.push({
        title: 'Admin',
        url: '/admin',
        icon: Shield,
        category: 'core',
      });
    }

    return items;
  }, [hasPermission, isAdmin, permLoading, unreadChatCount]);

  const displayedItems = useMemo(() => {
    if (activeCategory === 'featured') {
      return visibleNavItems.filter((item) => item.featured);
    }

    if (activeCategory === 'workspace') {
      return workspaceItems;
    }

    return visibleNavItems.filter((item) => item.category === activeCategory);
  }, [activeCategory, visibleNavItems, workspaceItems]);

  return (
    <aside 
      className={cn(
        "flex flex-col h-screen bg-card border-r border-border transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className={cn("flex items-center gap-2", collapsed && "justify-center w-full")}>
          <div className="w-11 h-11 bg-primary rounded-lg flex items-center justify-center transition-transform duration-300 hover:rotate-12">
            <GraduationCap className="w-7 h-7 text-primary-foreground" />
          </div>
          {!collapsed && <span className="font-semibold text-foreground">EduPortal</span>}
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setCollapsed(!collapsed)}
          className={cn("h-8 w-8", collapsed && "hidden")}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-2 h-8 w-8"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-2">
        {!collapsed && (
          <div className="mb-3 rounded-2xl border border-border/70 bg-muted/30 p-2">
            <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Navigation
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['featured', 'management', 'planning', 'learning', 'workspace'] as SidebarCategory[]).map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={cn(
                    "rounded-xl px-2 py-2 text-xs font-medium transition-colors",
                    activeCategory === category
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  {categoryLabels[category]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={cn("space-y-1", collapsed && "pt-2")}>
          {displayedItems.map((item, index) => (
            <NavLink
              key={item.title}
              to={item.url}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition-all duration-200 hover:bg-accent hover:text-accent-foreground",
                collapsed && "justify-center px-2",
                `animate-in stagger-${Math.min(index + 1, 5)}`
              )}
              activeClassName="bg-accent text-accent-foreground font-medium border-l-2 border-primary"
            >
              <div className="relative flex-shrink-0">
                <item.icon className="h-5 w-5" />
                {'badge' in item && item.badge ? (
                  <Badge
                    variant="default"
                    className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center px-1 py-0 text-[10px]"
                  >
                    {item.badge > 9 ? '9+' : item.badge}
                  </Badge>
                ) : null}
              </div>
              {!collapsed && (
                <div className="flex w-full items-center justify-between">
                  <span>{item.title}</span>
                  {'badge' in item && item.badge ? (
                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                      {item.badge}
                    </Badge>
                  ) : null}
                </div>
              )}
            </NavLink>
          ))}

          {!collapsed && activeCategory !== 'workspace' && workspaceItems.length > 0 && (
            <div className="pt-3">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Workspace
              </p>
              <div className="space-y-1">
                {workspaceItems.map((item) => (
                  <NavLink
                    key={item.title}
                    to={item.url}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition-all duration-200 hover:bg-accent hover:text-accent-foreground"
                    activeClassName="bg-accent text-accent-foreground font-medium border-l-2 border-primary"
                  >
                    <div className="relative flex-shrink-0">
                      <item.icon className="h-5 w-5" />
                      {item.badge ? (
                        <Badge
                          variant="default"
                          className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center px-1 py-0 text-[10px]"
                        >
                          {item.badge > 9 ? '9+' : item.badge}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex w-full items-center justify-between">
                      <span>{item.title}</span>
                      {item.badge ? (
                        <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                          {item.badge}
                        </Badge>
                      ) : null}
                    </div>
                  </NavLink>
                ))}
              </div>
            </div>
          )}

          {collapsed && workspaceItems.map((item) => (
            <NavLink
              key={item.title}
              to={item.url}
              className="flex items-center justify-center rounded-xl px-2 py-2.5 text-muted-foreground transition-all duration-200 hover:bg-accent hover:text-accent-foreground"
              activeClassName="bg-accent text-accent-foreground font-medium border-l-2 border-primary"
            >
              <div className="relative flex-shrink-0">
                <item.icon className="h-5 w-5" />
                {item.badge ? (
                  <Badge
                    variant="default"
                    className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center px-1 py-0 text-[10px]"
                  >
                    {item.badge > 9 ? '9+' : item.badge}
                  </Badge>
                ) : null}
              </div>
            </NavLink>
          ))}
        </div>

        {displayedItems.length === 0 && !collapsed && (
          <div className="rounded-xl border border-dashed border-border/70 px-3 py-6 text-center text-sm text-muted-foreground">
            No shortcuts available in this section.
          </div>
        )}

        {/* Legacy direct links kept out of the long scroll */}
        {false && (permLoading || hasPermission('staff_chat')) && (
          <NavLink
            to="/staff-chat"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-all duration-200",
              collapsed && "justify-center px-2"
            )}
            activeClassName="bg-accent text-accent-foreground font-medium border-l-2 border-primary"
          >
            <div className="relative flex-shrink-0">
              <MessageCircle className="h-5 w-5" />
              {unreadChatCount > 0 && (
                <Badge
                  variant="default"
                  className="absolute -top-2 -right-2 h-4 min-w-4 flex items-center justify-center text-[10px] px-1 py-0"
                >
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </Badge>
              )}
            </div>
            {!collapsed && (
              <span className="flex items-center gap-2">
                Staff Chat
                {unreadChatCount > 0 && (
                  <Badge variant="default" className="text-xs px-1.5 py-0 h-5">
                    {unreadChatCount}
                  </Badge>
                )}
              </span>
            )}
          </NavLink>
        )}
        
        {false && (permLoading || isAdmin) && (
          <NavLink
            to="/admin"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-all duration-200",
              collapsed && "justify-center px-2"
            )}
            activeClassName="bg-accent text-accent-foreground font-medium border-l-2 border-primary"
          >
            <Shield className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span>Admin</span>}
          </NavLink>
        )}
      </nav>

      {/* Theme toggle and help */}
      <div className="p-2 border-t border-border">
        <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between px-2")}>
          <ThemeToggle />
          {!collapsed && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <HelpCircle className="h-4 w-4" />
              <span>Need help?</span>
            </div>
          )}
        </div>
      </div>

      {/* Logout */}
      <div className="p-2 border-t border-border">
        <Button
          variant="ghost"
          onClick={async () => {
            await signOut();
            navigate('/');
          }}
          className={cn(
            "w-full flex items-center gap-3 text-muted-foreground hover:text-destructive transition-colors",
            collapsed && "justify-center"
          )}
        >
          <LogOut className="h-5 w-5" />
          {!collapsed && <span>Logout</span>}
        </Button>
      </div>
    </aside>
  );
}
