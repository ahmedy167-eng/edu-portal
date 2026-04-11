import { useEffect, useState, useCallback } from 'react';
import { useStudentAuth } from '@/hooks/useStudentAuth';
import { useStudentMessages } from '@/hooks/useStudentMessages';
import { useStudentApi } from '@/hooks/useStudentApi';
import { StudentLayout } from '@/components/student/StudentLayout';
import { NoticesPanel } from '@/components/student/NoticesPanel';
import { StudentUpdatesPanel } from '@/components/student/StudentUpdatesPanel';
import { MessageAdminDialog } from '@/components/student/MessageAdminDialog';
import { MessageNotificationBadge } from '@/components/student/MessageNotificationBadge';
import { StudentMessagesDialog } from '@/components/student/StudentMessagesDialog';
import { StudentLogoUpload } from '@/components/student/StudentLogoUpload';
import { StudentVideoLibrary } from '@/components/student/StudentVideoLibrary';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, BookOpen, FolderOpen, User, MessageSquare, MessageCircle, CheckCircle, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { loadInlineFeedbackBySubmissionIds } from '@/integrations/firebase/caInlineFeedback';

interface CAProject {
  id: string;
  title: string;
}

interface CASubmission {
  id: string;
  project_id: string;
  stage: string;
  content: string | null;
  inline_annotations?: EssayAnnotation[] | null;
  submitted_at: string;
}

interface EssayAnnotation {
  id: string;
  text: string;
  start: number;
  end: number;
  type: string;
  comment: string;
}

const stageLabels: Record<string, string> = {
  ideas: 'Ideas & Description',
  first_draft: 'First Draft',
  second_draft: 'Second Draft',
  final_draft: 'Final Draft',
};

const StudentPortal = () => {
  const { student } = useStudentAuth();
  const { getData, getSessionToken } = useStudentApi();
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  const [messagesDialogOpen, setMessagesDialogOpen] = useState(false);
  const [caFeedbackLoading, setCaFeedbackLoading] = useState(true);
  const [caProjects, setCaProjects] = useState<CAProject[]>([]);
  const [caSubmissions, setCaSubmissions] = useState<CASubmission[]>([]);
  const [caAnnotationsBySubmission, setCaAnnotationsBySubmission] = useState<Record<string, EssayAnnotation[]>>({});

  const handleNewMessage = useCallback(() => {
    setMessagesDialogOpen(true);
  }, []);

  const {
    messages,
    unreadCount,
    loading: messagesLoading,
    markAsRead,
    markAllAsRead,
  } = useStudentMessages(student?.id, handleNewMessage);

  useEffect(() => {
    let mounted = true;

    const loadCaFeedback = async () => {
      if (!student?.section_id || !getSessionToken()) {
        if (mounted) {
          setCaFeedbackLoading(false);
        }
        return;
      }

      const [{ data: projectsData, error: projectsError }, { data: submissionsData, error: submissionsError }] =
        await Promise.all([
          getData<CAProject[]>('ca_projects'),
          getData<CASubmission[]>('ca_submissions'),
        ]);

      if (!mounted) return;

      if (!projectsError) {
        setCaProjects(projectsData || []);
      }

      if (!submissionsError) {
        const submissionList = submissionsData || [];
        setCaSubmissions(submissionList);

        const submissionIds = submissionList.map((submission) => submission.id);
        if (submissionIds.length > 0) {
          try {
            const firebaseAnnotations = await loadInlineFeedbackBySubmissionIds(submissionIds);
            if (mounted) {
              setCaAnnotationsBySubmission(
                Object.fromEntries(
                  submissionList.map((submission) => [
                    submission.id,
                    Array.isArray(firebaseAnnotations[submission.id]) && firebaseAnnotations[submission.id].length > 0
                      ? firebaseAnnotations[submission.id]
                      : (Array.isArray(submission.inline_annotations) ? submission.inline_annotations : []),
                  ]),
                ),
              );
            }
          } catch (error) {
            console.error('Failed to load CA feedback preview:', error);
            if (mounted) {
              setCaAnnotationsBySubmission(
                Object.fromEntries(
                  submissionList.map((submission) => [
                    submission.id,
                    Array.isArray(submission.inline_annotations) ? submission.inline_annotations : [],
                  ]),
                ),
              );
            }
          }
        }
      }

      setCaFeedbackLoading(false);
    };

    void loadCaFeedback();

    return () => {
      mounted = false;
    };
  }, [getData, getSessionToken, student?.section_id]);

  const feedbackItems = caSubmissions.flatMap((submission) => {
    const annotations = caAnnotationsBySubmission[submission.id] || [];

    return annotations.map((annotation) => ({
      id: `${submission.id}-${annotation.id}`,
      projectTitle: caProjects.find((project) => project.id === submission.project_id)?.title || 'CA Project',
      stage: submission.stage,
      stageLabel: stageLabels[submission.stage] || submission.stage,
      type: annotation.type,
      comment: annotation.comment,
      text: annotation.text,
    }));
  });

  const sections = [
    {
      title: 'Quizzes',
      description: 'Take quizzes and view your results',
      icon: ClipboardList,
      href: '/student-portal/quizzes',
      color: 'bg-blue-500/10 text-blue-500',
    },
    {
      title: 'LMS Updates',
      description: 'Track your learning progress and points',
      icon: BookOpen,
      href: '/student-portal/lms',
      color: 'bg-green-500/10 text-green-500',
    },
    {
      title: 'CA Projects',
      description: 'View and submit your CA project work',
      icon: FolderOpen,
      href: '/student-portal/ca-projects',
      color: 'bg-purple-500/10 text-purple-500',
    },
    {
      title: 'Chat',
      description: 'Message teachers and classmates',
      icon: MessageCircle,
      href: '/student-portal/chat',
      color: 'bg-orange-500/10 text-orange-500',
    },
  ];

  return (
    <StudentLayout>
      <div className="p-6 md:p-8">
        {/* Latest Updates Bar */}
        <div className="mb-6 animate-in">
          <StudentUpdatesPanel />
        </div>

        {/* Welcome Section */}
        <div className="flex items-center justify-between mb-8 animate-in">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Welcome, {student?.full_name}!
            </h1>
            <p className="text-muted-foreground">
              Access your quizzes, track your progress, and manage your projects.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <MessageNotificationBadge
              unreadCount={unreadCount}
              onClick={() => setMessagesDialogOpen(true)}
            />
            <Button onClick={() => setMessageDialogOpen(true)}>
              <MessageSquare className="h-4 w-4 mr-2" />
              Send Message
            </Button>
          </div>
        </div>

        {/* Student Info Card */}
        <Card className="mb-8 hover-lift animate-in stagger-1">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-primary/10 to-primary/5 rounded-full flex items-center justify-center">
                <User className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">{student?.full_name}</CardTitle>
                <CardDescription>Student ID: {student?.student_id}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 text-sm">
              {student?.section_number && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Section:</span>
                  <span className="font-medium">{student.section_number}</span>
                </div>
              )}
              {student?.course && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Course:</span>
                  <span className="font-medium">{student.course}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Logo Upload Section */}
        {student?.student_id && (
          <div className="mb-8 animate-in stagger-2">
            <StudentLogoUpload
              studentId={student.student_id}
              studentEmail={student.email || ''}
            />
          </div>
        )}

        {/* Video Library */}
        <div className="mb-8 animate-in stagger-3">
          <StudentVideoLibrary />
        </div>

        {/* Notices Panel */}
        <div className="mb-8 animate-in stagger-4">
          <NoticesPanel />
        </div>

        {/* CA Feedback Preview */}
        <div className="mb-8 animate-in stagger-5">
          <Card className="border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">CA Feedback</CardTitle>
                  <CardDescription>
                    View teacher abbreviations and comments, then revise your work in the CA Projects page.
                  </CardDescription>
                </div>
                <Button asChild variant="secondary">
                  <Link to="/student-portal/ca-projects">Open CA Projects</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {caFeedbackLoading ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 px-4 py-6 text-sm text-muted-foreground">
                  Loading CA feedback...
                </div>
              ) : feedbackItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white/80 px-4 py-6 text-sm text-muted-foreground">
                  No inline annotations yet. Once your teacher adds abbreviations and comments, they will appear here.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {feedbackItems.slice(0, 4).map((item) => (
                    <div key={item.id} className="rounded-xl border bg-white p-4 shadow-sm">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                            [{item.type}]
                          </Badge>
                          <span className="text-xs font-medium text-muted-foreground">{item.stageLabel}</span>
                        </div>
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <p className="text-sm font-medium text-foreground">{item.projectTitle}</p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Comment:</span> {item.comment}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Marked text:</span> {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Access Sections */}
        <h2 className="text-xl font-semibold mb-4 animate-in stagger-6">Quick Access</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {sections.map((section, index) => (
            <Link key={section.title} to={section.href} className="block h-full">
              <Card className={`h-full flex flex-col hover:border-primary/50 transition-all duration-300 cursor-pointer hover-lift animate-in stagger-${index + 4}`}>
                <CardHeader className="pb-4">
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${section.color}`}>
                    <section.icon className="w-6 h-6" />
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <CardTitle className="text-lg mb-2">{section.title}</CardTitle>
                  <CardDescription className="line-clamp-2">{section.description}</CardDescription>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <MessageAdminDialog 
        open={messageDialogOpen} 
        onOpenChange={setMessageDialogOpen} 
      />

      <StudentMessagesDialog
        open={messagesDialogOpen}
        onOpenChange={setMessagesDialogOpen}
        messages={messages}
        unreadCount={unreadCount}
        loading={messagesLoading}
        onMarkAsRead={markAsRead}
        onMarkAllAsRead={markAllAsRead}
      />
    </StudentLayout>
  );
};

export default StudentPortal;
