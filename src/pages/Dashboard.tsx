import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Users, BookOpen, CheckSquare, Clock, Plus, AlertTriangle, MessageSquare, Mail } from 'lucide-react';
import { TeacherMessagesDropdown } from '@/components/layout/TeacherMessagesDropdown';
import { Clock as ClockComponent } from '@/components/Clock';
import { format, isToday, isPast, isThisWeek, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  category: string;
  due_date: string | null;
  is_completed: boolean;
}

interface DashboardStats {
  totalStudents: number;
  activeClasses: number;
  pendingTasks: number;
  todayTasks: number;
  unreadMessages: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeClasses: 0,
    pendingTasks: 0,
    todayTasks: 0,
    unreadMessages: 0,
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [teacherName, setTeacherName] = useState<string | null>(null);
  const [showMessageNotification, setShowMessageNotification] = useState(false);
  const [hasShownNotification, setHasShownNotification] = useState(false);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
      fetchTeacherProfile();

      // Set up realtime subscription for message updates
      const channel = supabase
        .channel('dashboard-messages')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
          },
          (payload) => {
            // Show notification for new messages received
            setShowMessageNotification(true);
            fetchDashboardData();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user, hasShownNotification]);

  const fetchTeacherProfile = async () => {
    if (!user) return;
    const metaName = user.user_metadata?.full_name;
    if (metaName) {
      setTeacherName(metaName);
      return;
    }
    try {
      const { data } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .single();
      if (data?.full_name) {
        setTeacherName(data.full_name);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  const fetchDashboardData = async () => {
    if (!user) return;
    try {
      const { count: studentsCount } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      const { count: schedulesCount } = await supabase
        .from('schedules')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      const { data: tasksData } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_completed', false)
        .order('due_date', { ascending: true });

      const { count: unreadMessagesCount } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('sender_type', 'student')
        .or(`recipient_user_id.eq.${user.id},and(recipient_type.eq.admin,recipient_user_id.is.null)`)
        .eq('is_read', false);

      const allTasks = tasksData || [];
      const pendingCount = allTasks.length;
      const todayCount = allTasks.filter(t => 
        t.due_date && isToday(parseISO(t.due_date))
      ).length;

      setStats({
        totalStudents: studentsCount || 0,
        activeClasses: schedulesCount || 0,
        pendingTasks: pendingCount,
        todayTasks: todayCount,
        unreadMessages: unreadMessagesCount || 0,
      });

      // Show notification if there are unread messages and we haven't shown it yet
      if ((unreadMessagesCount || 0) > 0 && !hasShownNotification && loading) {
        setShowMessageNotification(true);
        setHasShownNotification(true);
      }

      const { data: allTasksData } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .order('due_date', { ascending: true })
        .limit(20);

      setTasks(allTasksData || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTaskComplete = async (taskId: string, isCompleted: boolean) => {
    await supabase
      .from('tasks')
      .update({ 
        is_completed: !isCompleted,
        completed_at: !isCompleted ? new Date().toISOString() : null
      })
      .eq('id', taskId);
    fetchDashboardData();
  };

  const overdueTasks = tasks.filter(t => 
    t.due_date && isPast(parseISO(t.due_date)) && !isToday(parseISO(t.due_date)) && !t.is_completed
  );

  const todayTasks = tasks.filter(t => 
    t.due_date && isToday(parseISO(t.due_date)) && !t.is_completed
  );

  const weekTasks = tasks.filter(t => 
    t.due_date && isThisWeek(parseISO(t.due_date)) && !t.is_completed
  );

  const completedTasks = tasks.filter(t => t.is_completed);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'outline';
    }
  };

  const statsCards = [
    { title: 'Total Students', value: stats.totalStudents, icon: Users, gradient: 'from-orange-500/20 to-orange-500/5' },
    { title: 'Active Classes', value: stats.activeClasses, icon: BookOpen, gradient: 'from-teal-500/20 to-teal-500/5' },
    { title: 'Pending Tasks', value: stats.pendingTasks, icon: CheckSquare, gradient: 'from-green-500/20 to-green-500/5' },
    { title: "Today's Tasks", value: stats.todayTasks, icon: Clock, gradient: 'from-purple-500/20 to-purple-500/5' },
    { title: 'Unread Messages', value: stats.unreadMessages, icon: MessageSquare, gradient: stats.unreadMessages > 0 ? 'from-red-500/20 to-red-500/5' : 'from-blue-500/20 to-blue-500/5', highlight: stats.unreadMessages > 0 },
  ];

  return (
    <DashboardLayout>
      {/* Message Notification Dialog */}
      <Dialog open={showMessageNotification} onOpenChange={setShowMessageNotification}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 dark:bg-blue-900/30 p-3 rounded-full">
                <Mail className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <DialogTitle className="text-lg">New Messages Received</DialogTitle>
              </div>
            </div>
          </DialogHeader>
          <DialogDescription className="py-4">
            <div className="space-y-3">
              <p className="text-foreground font-medium">
                You have <span className="text-lg font-bold text-blue-600">{stats.unreadMessages}</span> new {stats.unreadMessages === 1 ? 'message' : 'messages'} from students.
              </p>
              <p className="text-sm text-muted-foreground">
                💡 Click the <span className="font-semibold text-foreground">bell icon</span> in the top right corner to view and reply to your messages.
              </p>
            </div>
          </DialogDescription>
          <DialogFooter>
            <Button variant="default" onClick={() => setShowMessageNotification(false)} className="w-full">
              Got It
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between animate-in">
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground">
              Welcome back{teacherName ? `, ${teacherName}` : ''}! Here's your overview.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <ClockComponent />
            <div className="flex items-center gap-2">
              <TeacherMessagesDropdown />
              <Link to="/tasks">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {statsCards.map((stat, index) => (
            <Link key={stat.title} to={stat.title === 'Unread Messages' ? '/staff-chat' : '#'} className={stat.title === 'Unread Messages' ? 'cursor-pointer' : ''}>
              <Card className={`min-h-[120px] animate-in stagger-${index + 1} transition-all hover:shadow-lg ${stat.highlight ? 'border-red-500/50 bg-red-50/30 dark:bg-red-950/20' : ''} ${stat.title === 'Unread Messages' && stat.value > 0 ? 'hover:bg-red-100/50 dark:hover:bg-red-950/30' : ''}`}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-3xl font-bold">{stat.value}</p>
                        {stat.title === 'Unread Messages' && stat.value > 0 && (
                          <Badge variant="destructive" className="animate-pulse">{stat.value} new</Badge>
                        )}
                      </div>
                    </div>
                    <div className={`p-3 rounded-lg bg-gradient-to-br ${stat.gradient}`}>
                      <stat.icon className={`h-6 w-6 text-foreground ${stat.highlight ? 'animate-bounce' : ''}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Overdue Tasks */}
          {overdueTasks.length > 0 && (
            <Card className="border-destructive/50 animate-in">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="h-5 w-5 animate-pulse" />
                  Overdue Tasks ({overdueTasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {overdueTasks.slice(0, 5).map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg transition-colors hover:bg-destructive/15">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={task.is_completed}
                          onChange={() => toggleTaskComplete(task.id, task.is_completed)}
                          className="h-4 w-4 rounded border-border"
                        />
                        <div>
                          <p className="font-medium">{task.title}</p>
                          <p className="text-sm text-muted-foreground">
                            Due: {task.due_date && format(parseISO(task.due_date), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                      <Badge variant={getPriorityColor(task.priority)}>{task.priority}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Tasks Section */}
          <Card className={overdueTasks.length === 0 ? 'lg:col-span-2 animate-in' : 'animate-in'}>
            <CardHeader className="pb-3">
              <CardTitle>Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="today">
                <TabsList className="mb-4">
                  <TabsTrigger value="today">Today ({todayTasks.length})</TabsTrigger>
                  <TabsTrigger value="week">This Week ({weekTasks.length})</TabsTrigger>
                  <TabsTrigger value="completed">Completed ({completedTasks.length})</TabsTrigger>
                </TabsList>
                
                <TabsContent value="today" className="space-y-3">
                  {todayTasks.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No tasks for today</p>
                  ) : (
                    todayTasks.map((task) => (
                      <TaskItem key={task.id} task={task} onToggle={toggleTaskComplete} getPriorityColor={getPriorityColor} />
                    ))
                  )}
                </TabsContent>
                
                <TabsContent value="week" className="space-y-3">
                  {weekTasks.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No tasks this week</p>
                  ) : (
                    weekTasks.map((task) => (
                      <TaskItem key={task.id} task={task} onToggle={toggleTaskComplete} getPriorityColor={getPriorityColor} />
                    ))
                  )}
                </TabsContent>
                
                <TabsContent value="completed" className="space-y-3">
                  {completedTasks.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No completed tasks</p>
                  ) : (
                    completedTasks.slice(0, 5).map((task) => (
                      <TaskItem key={task.id} task={task} onToggle={toggleTaskComplete} getPriorityColor={getPriorityColor} />
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

function TaskItem({ 
  task, 
  onToggle, 
  getPriorityColor 
}: { 
  task: Task; 
  onToggle: (id: string, isCompleted: boolean) => void;
  getPriorityColor: (priority: string) => "default" | "destructive" | "secondary" | "outline";
}) {
  return (
    <div className="flex items-center justify-between p-3 bg-accent/50 rounded-lg transition-colors hover:bg-accent/80">
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={task.is_completed}
          onChange={() => onToggle(task.id, task.is_completed)}
          className="h-4 w-4 rounded border-border"
        />
        <div>
          <p className={`font-medium ${task.is_completed ? 'line-through text-muted-foreground' : ''}`}>
            {task.title}
          </p>
          {task.due_date && (
            <p className="text-sm text-muted-foreground">
              {format(parseISO(task.due_date), 'MMM d, yyyy')}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline">{task.category}</Badge>
        <Badge variant={getPriorityColor(task.priority)}>{task.priority}</Badge>
      </div>
    </div>
  );
}
