import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudentAuth } from '@/hooks/useStudentAuth';
import { useStudentApi } from '@/hooks/useStudentApi';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardCheck, AlertTriangle, Bell, BookOpen, ClipboardList, FolderOpen, Info, Megaphone, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface ContentUpdate {
  id: string;
  update_type: 'quiz' | 'lms' | 'ca_project' | 'admin';
  title: string;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

interface NoticeUpdate {
  id: string;
  notice_type: 'info' | 'warning' | 'attendance' | 'achievement' | string;
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

type DashboardUpdate =
  | {
      id: string;
      kind: 'content';
      update_type: ContentUpdate['update_type'];
      title: string;
      is_read: boolean;
      created_at: string;
    }
  | {
      id: string;
      kind: 'notice';
      notice_type: NoticeUpdate['notice_type'];
      title: string;
      is_read: boolean;
      created_at: string;
    };

const updateIcons: Record<string, typeof ClipboardList> = {
  quiz: ClipboardList,
  lms: BookOpen,
  ca_project: FolderOpen,
  admin: Megaphone,
};

const updateColors: Record<string, string> = {
  quiz: 'border border-blue-200/90 bg-blue-50 text-blue-900 shadow-sm shadow-blue-100/60',
  lms: 'border border-emerald-200/90 bg-emerald-50 text-emerald-900 shadow-sm shadow-emerald-100/60',
  ca_project: 'border border-violet-200/90 bg-violet-50 text-violet-900 shadow-sm shadow-violet-100/60',
  admin: 'border border-amber-200/90 bg-amber-50 text-amber-900 shadow-sm shadow-amber-100/60',
};

const noticeIcons: Record<string, typeof Bell> = {
  info: Info,
  warning: AlertTriangle,
  attendance: ClipboardCheck,
  achievement: Trophy,
};

const noticeColors: Record<string, string> = {
  info: 'border border-slate-200/90 bg-slate-50 text-slate-900 shadow-sm shadow-slate-100/70',
  warning: 'border border-yellow-200/90 bg-yellow-50 text-yellow-900 shadow-sm shadow-yellow-100/70',
  attendance: 'border border-orange-200/90 bg-orange-50 text-orange-900 shadow-sm shadow-orange-100/70',
  achievement: 'border border-green-200/90 bg-green-50 text-green-900 shadow-sm shadow-green-100/70',
};

const updateRoutes: Partial<Record<ContentUpdate['update_type'], string>> = {
  quiz: '/student-portal/quizzes',
  lms: '/student-portal/lms',
  ca_project: '/student-portal/ca-projects',
};

export function StudentUpdatesPanel() {
  const { student } = useStudentAuth();
  const { getData, performAction, getSessionToken } = useStudentApi();
  const [updates, setUpdates] = useState<DashboardUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchUpdates = useCallback(async () => {
    if (!student || !getSessionToken()) {
      setLoading(false);
      return;
    }

    try {
      const [{ data: contentData, error: contentError }, { data: noticesData, error: noticesError }] = await Promise.all([
        getData<ContentUpdate[]>('content_updates'),
        getData<NoticeUpdate[]>('notices'),
      ]);

      if (contentError) throw contentError;
      if (noticesError) throw noticesError;

      const contentUpdates = (contentData || []).map<DashboardUpdate>((update) => ({
        id: update.id,
        kind: 'content',
        update_type: update.update_type,
        title: update.title,
        is_read: update.is_read,
        created_at: update.created_at,
      }));

      const noticeUpdates = (noticesData || []).map<DashboardUpdate>((notice) => ({
        id: notice.id,
        kind: 'notice',
        notice_type: notice.notice_type,
        title: notice.title === 'Portal update' ? notice.content : notice.title,
        is_read: !!notice.is_read,
        created_at: notice.created_at,
      }));

      const mergedUpdates = [...contentUpdates, ...noticeUpdates]
        .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())
        .slice(0, 20);

      setUpdates(mergedUpdates);
    } catch (error) {
      console.error('Error fetching content updates:', error);
    } finally {
      setLoading(false);
    }
  }, [student, getData, getSessionToken]);

  useEffect(() => {
    if (!student || !getSessionToken()) {
      setLoading(false);
      return;
    }

    fetchUpdates();
    const interval = setInterval(fetchUpdates, 30000);
    return () => clearInterval(interval);
  }, [fetchUpdates, getSessionToken, student]);

  const handleClick = async (update: DashboardUpdate) => {
    if (!update.is_read) {
      try {
        if (update.kind === 'content') {
          await performAction('mark_update_read', { updateId: update.id });
        } else {
          await performAction('mark_notice_read', { noticeId: update.id });
        }

        setUpdates(prev => prev.map(u =>
          u.id === update.id ? { ...u, is_read: true } : u
        ));
      } catch (error) {
        console.error('Error marking update as read:', error);
      }
    }

    if (update.kind === 'content') {
      const route = updateRoutes[update.update_type];
      if (route) {
        navigate(route);
      }
    }
  };

  const unreadCount = updates.filter(u => !u.is_read).length;
  const marqueeUpdates = updates.length > 1 ? [...updates, ...updates] : updates;

  if (loading) {
    return (
      <Card className="overflow-hidden border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-100 shadow-sm">
        <CardContent className="flex items-center gap-3 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/5 ring-1 ring-slate-200">
            <RefreshCw className="h-4 w-4 animate-spin text-slate-700" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Notice banner</p>
            <p className="text-xs text-slate-600">Checking for new items...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (updates.length === 0) {
    return (
      <Card className="overflow-hidden border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-100 shadow-sm">
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/5 ring-1 ring-slate-200">
              <Bell className="h-4 w-4 text-slate-700" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Notice banner</p>
              <p className="text-xs text-slate-600">
                New notices and updates will scroll here automatically.
              </p>
            </div>
          </div>
          <div className="min-w-0 flex-1 rounded-full border border-dashed border-slate-300 bg-white/90 px-4 py-3 text-sm text-slate-600">
            No notices or updates yet
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <style>
        {`
          @keyframes student-updates-marquee {
            from {
              transform: translateX(0);
            }
            to {
              transform: translateX(-50%);
            }
          }

          @keyframes banner-highlight {
            0%, 100% {
              opacity: 0.35;
              transform: translateX(-10%);
            }
            50% {
              opacity: 0.75;
              transform: translateX(10%);
            }
          }

          .student-updates-marquee:hover .student-updates-track {
            animation-play-state: paused;
          }
        `}
      </style>
      <Card className="relative overflow-hidden border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-100 shadow-sm">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-40 bg-gradient-to-r from-slate-300/45 via-white/0 to-transparent blur-2xl"
          style={{ animation: 'banner-highlight 5s ease-in-out infinite' }}
        />
        <CardContent className="relative flex items-center gap-4 py-4">
          <div className="flex shrink-0 items-center gap-3 rounded-full border border-slate-200 bg-white/95 px-4 py-2 shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/5 ring-1 ring-slate-200">
              <Sparkles className="h-4 w-4 text-slate-700" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Live notices</p>
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="h-5 px-2 text-[10px] shadow-sm">
                    {unreadCount} new
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-600">Smooth auto-scrolling student updates</p>
            </div>
          </div>

          <div className="student-updates-marquee min-w-0 flex-1 overflow-hidden rounded-full border border-slate-200 bg-white/95 shadow-inner shadow-slate-200/60">
            <div
              className="student-updates-track flex w-max items-center gap-0 px-6 py-3"
              style={
                updates.length > 1
                  ? { animation: 'student-updates-marquee 20s linear infinite' }
                  : undefined
              }
              aria-live="polite"
            >
              {marqueeUpdates.map((update, index) => {
                const IconComponent =
                  update.kind === 'content'
                    ? updateIcons[update.update_type] || RefreshCw
                    : noticeIcons[update.notice_type] || Bell;
                const colorClass =
                  update.kind === 'content'
                    ? updateColors[update.update_type] || 'bg-muted text-muted-foreground'
                    : noticeColors[update.notice_type] || 'bg-muted text-muted-foreground';

                return (
                  <div key={`${update.id}-${index}`} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => handleClick(update)}
                      className={`group inline-flex items-center gap-3 whitespace-nowrap rounded-full px-3 py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:opacity-100 ${colorClass} ${
                        !update.is_read ? 'opacity-100' : 'opacity-75'
                      }`}
                    >
                      <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-black/5">
                        <IconComponent className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{update.title}</span>
                      {!update.is_read && (
                        <Badge variant="secondary" className="h-5 border border-white/70 bg-white/80 px-2 text-[10px] text-slate-700">
                          New
                        </Badge>
                      )}
                      <span className="text-xs font-medium text-slate-600">
                        {formatDistanceToNow(new Date(update.created_at), { addSuffix: true })}
                      </span>
                    </button>
                    <span className="mx-5 text-slate-300">•</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
