import { lazy, Suspense, useState, useEffect } from 'react';
import { useStudentAuth } from '@/hooks/useStudentAuth';
import { useStudentApi } from '@/hooks/useStudentApi';
import { StudentLayout } from '@/components/student/StudentLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { FolderOpen, Download, FileText, Loader2, CheckCircle, MessageSquare, Eye, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import { saveAs } from 'file-saver';
import { format, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { sanitizeHtml } from '@/lib/sanitize';
import { loadInlineFeedbackBySubmissionIds } from '@/integrations/firebase/caInlineFeedback';

interface CAProject {
  id: string;
  title: string;
  description: string | null;
  pdf_url: string | null;
  deadline_ideas: string | null;
  deadline_first_draft: string | null;
  deadline_second_draft: string | null;
  deadline_final_draft: string | null;
}

interface CASubmission {
  id: string;
  project_id: string;
  stage: string;
  content: string | null;
  feedback: string | null;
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

const annotationTypeMap: Record<string, string> = {
  Gr: 'Grammar',
  's/v': 'Subject-Verb Agreement',
  ten: 'Tense',
  Prep: 'Preposition',
  Art: 'Article',
  Pl: 'Plural',
  Cp: 'Capitalization',
  Pun: 'Punctuation',
  Sp: 'Spelling',
  Wf: 'Word Form',
  WO: 'Word Order',
  'Run-on': 'Run-on sentence',
  WW: 'Wrong Word',
};

const parseAnnotationTypes = (value: string) =>
  value
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);

const getSubmissionPlainText = (content: string) => {
  const sanitized = sanitizeHtml(content)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6)>/gi, '\n');

  const parser = new DOMParser();
  return (parser.parseFromString(sanitized, 'text/html').body.textContent || '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const stages = [
  { value: 'ideas', label: 'Ideas & Description' },
  { value: 'first_draft', label: 'First Draft' },
  { value: 'second_draft', label: 'Second Draft' },
  { value: 'final_draft', label: 'Final Draft' },
];

const RichTextEditor = lazy(() =>
  import('@/components/ui/rich-text-editor').then((module) => ({
    default: module.RichTextEditor,
  })),
);

const StudentCAProjects = () => {
  const { student } = useStudentAuth();
  const { getData, performAction } = useStudentApi();
  const [projects, setProjects] = useState<CAProject[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, CASubmission[]>>({});
  const [inlineAnnotationsBySubmission, setInlineAnnotationsBySubmission] = useState<Record<string, EssayAnnotation[]>>({});
  const [currentContent, setCurrentContent] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Success dialog state
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [lastSubmittedStage, setLastSubmittedStage] = useState<string | null>(null);
  const [lastSubmittedProject, setLastSubmittedProject] = useState<CAProject | null>(null);

  useEffect(() => {
    fetchProjects();
  }, [student]);

  // Poll for updates every 30 seconds since we can't use realtime without auth
  useEffect(() => {
    if (!student?.section_id) return;

    const interval = setInterval(() => {
      fetchProjects();
    }, 30000);

    return () => clearInterval(interval);
  }, [student?.section_id]);

  const fetchProjects = async () => {
    if (!student?.section_id) {
      setLoading(false);
      return;
    }

    const { data, error } = await getData<CAProject[]>('ca_projects');

    if (error) {
      toast.error('Failed to load CA projects');
    } else {
      setProjects(data || []);
    }

    setLoading(false);

    void (async () => {
      const { data: submissionsData, error: submissionsError } = await getData<CASubmission[]>('ca_submissions');

      if (submissionsError) {
        toast.error('Failed to load submissions');
        return;
      }

      const submissionsMap: Record<string, CASubmission[]> = {};
      (submissionsData || []).forEach((sub) => {
        if (!submissionsMap[sub.project_id]) {
          submissionsMap[sub.project_id] = [];
        }
        submissionsMap[sub.project_id].push(sub);
      });
      setSubmissions(submissionsMap);

      const submissionIds = (submissionsData || []).map((submission) => submission.id);
      if (submissionIds.length === 0) {
        setInlineAnnotationsBySubmission({});
      } else {
        void loadInlineFeedbackBySubmissionIds(submissionIds)
          .then((firebaseAnnotations) => {
            setInlineAnnotationsBySubmission(
              Object.fromEntries(
                (submissionsData || []).map((submission) => {
                  const supabaseAnnotations = Array.isArray(submission.inline_annotations)
                    ? submission.inline_annotations
                    : [];
                  const firebaseSubmissionAnnotations = firebaseAnnotations[submission.id];
                  const annotations =
                    Array.isArray(firebaseSubmissionAnnotations) && firebaseSubmissionAnnotations.length > 0
                      ? firebaseSubmissionAnnotations
                      : supabaseAnnotations;
                  return [submission.id, annotations] as const;
                }),
              ),
            );
          })
          .catch((error) => {
            console.error('Failed to load inline feedback:', error);
            setInlineAnnotationsBySubmission(
              Object.fromEntries(
                (submissionsData || []).map((submission) => [
                  submission.id,
                  Array.isArray(submission.inline_annotations) ? submission.inline_annotations : [],
                ]),
              ),
            );
          });
      }
    })();
  };

  const handleViewPDF = (pdfUrl: string) => {
    window.open(pdfUrl, '_blank');
  };

  const handleDownloadPDF = async (pdfUrl: string, title: string) => {
    try {
      const response = await fetch(pdfUrl);
      const blob = await response.blob();
      const sanitizedTitle = title.replace(/[^a-z0-9]/gi, '_');
      saveAs(blob, `CA_Project_${sanitizedTitle}.pdf`);
    } catch (error) {
      toast.error('Failed to download PDF');
    }
  };

  const handleSubmitStage = async (project: CAProject, stage: string) => {
    if (!student || !currentContent[stage]) {
      toast.error('Please enter your content before submitting');
      return;
    }

    setSubmitting(true);

    // Sanitize content before submission
    const sanitizedContent = sanitizeHtml(currentContent[stage]);

    // Check if submission already exists
    const existingSubmission = submissions[project.id]?.find(s => s.stage === stage);

    if (existingSubmission) {
      // Update existing
      const { error } = await performAction('update_ca', {
        submissionId: existingSubmission.id,
        content: sanitizedContent,
      });

      if (error) {
        toast.error('Failed to update submission');
      } else {
        toast.success('Submission updated successfully');
        fetchProjects();
      }
    } else {
      // Create new
      const { error } = await performAction('submit_ca', {
        projectId: project.id,
        stage,
        content: sanitizedContent,
      });

      if (error) {
        toast.error('Failed to submit');
      } else {
        // Show success dialog
        setLastSubmittedStage(stage);
        setLastSubmittedProject(project);
        setSuccessDialogOpen(true);
        fetchProjects();
      }
    }

    setSubmitting(false);
  };

  const getStageSubmission = (projectId: string, stage: string) => {
    return submissions[projectId]?.find(s => s.stage === stage);
  };

  const getStageDeadline = (project: CAProject, stage: string): string | null => {
    switch (stage) {
      case 'ideas': return project.deadline_ideas;
      case 'first_draft': return project.deadline_first_draft;
      case 'second_draft': return project.deadline_second_draft;
      case 'final_draft': return project.deadline_final_draft;
      default: return null;
    }
  };

  const getNextStage = (current: string | null): string | null => {
    if (!current) return null;
    const order = ['ideas', 'first_draft', 'second_draft', 'final_draft'];
    const idx = order.indexOf(current);
    return idx < order.length - 1 ? order[idx + 1] : null;
  };

  const getStageLabel = (stage: string | null): string => {
    if (!stage) return '';
    return stages.find(s => s.value === stage)?.label || stage;
  };

  const getDeadlineStatus = (deadline: string | null) => {
    if (!deadline) return null;
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const daysRemaining = differenceInDays(deadlineDate, now);

    if (daysRemaining < 0) {
      return { text: 'Overdue', className: 'text-red-500' };
    } else if (daysRemaining <= 3) {
      return { text: format(deadlineDate, 'MMM d'), className: 'text-yellow-500' };
    } else {
      return { text: format(deadlineDate, 'MMM d'), className: 'text-muted-foreground' };
    }
  };

  const renderStudentInlineFeedback = (submission: CASubmission) => {
    const content = submission.content ? getSubmissionPlainText(submission.content) : '';
    const annotations = [...(inlineAnnotationsBySubmission[submission.id] || [])].sort((a, b) => a.start - b.start);
    const segments: Array<{ key: string; text: string; annotation?: EssayAnnotation }> = [];
    let cursor = 0;

    annotations.forEach((annotation) => {
      if (cursor < annotation.start) {
        segments.push({
          key: `${annotation.id}-before`,
          text: content.slice(cursor, annotation.start),
        });
      }

      segments.push({
        key: annotation.id,
        text: content.slice(annotation.start, annotation.end),
        annotation,
      });

      cursor = annotation.end;
    });

    if (cursor < content.length) {
      segments.push({
        key: 'tail',
        text: content.slice(cursor),
      });
    }

    return (
      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="mb-3 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Inline Corrections</span>
        </div>
        <div className="whitespace-pre-wrap break-words text-sm leading-7">
          {segments.map((segment) =>
            segment.annotation ? (
              <span key={segment.key} className="rounded bg-amber-200/80 px-0.5">
                {segment.text}
                <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-background px-2 py-0.5 align-middle text-[10px] font-medium text-primary shadow-sm">
                  [{parseAnnotationTypes(segment.annotation.type).join(', ')}] {segment.annotation.comment}
                </span>
              </span>
            ) : (
              <span key={segment.key}>{segment.text}</span>
            ),
          )}
        </div>
        <div className="mt-4 space-y-2">
          {annotations.map((annotation) => (
            <div key={annotation.id} className="rounded-md border bg-background p-2 text-sm">
              <span className="font-medium">[{parseAnnotationTypes(annotation.type).join(', ')}]</span>{' '}
              <span>{annotation.comment}</span>
              <div className="mt-1 text-xs text-muted-foreground">
                {parseAnnotationTypes(annotation.type)
                  .map((type) => `${type}: ${annotationTypeMap[type]}`)
                  .join(' | ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const getProjectFeedbackItems = (projectId: string) => {
    return (submissions[projectId] || []).flatMap((submission) => {
      const annotations = inlineAnnotationsBySubmission[submission.id] || [];

      return annotations.map((annotation) => ({
        id: `${submission.id}-${annotation.id}`,
        stageLabel: stages.find((stage) => stage.value === submission.stage)?.label || submission.stage,
        type: annotation.type,
        comment: annotation.comment,
        text: annotation.text,
      }));
    });
  };

  return (
    <StudentLayout>
      <div className="p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">CA Projects</h1>
          <p className="text-muted-foreground">View project requirements and submit your work</p>
        </div>

        {loading && (
          <Card className="mb-6">
            <CardContent className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span>Loading CA projects...</span>
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && projects.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No CA projects available yet</p>
              <p className="text-sm text-muted-foreground">Your teacher will add projects here</p>
            </CardContent>
          </Card>
        ) : projects.length > 0 ? (
          <div className="space-y-6">
            {projects.map((project) => (
              <Card key={project.id}>
                <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle>{project.title}</CardTitle>
                        {project.pdf_url && (
                          <Badge className="bg-green-500 hover:bg-green-600">
                            <FileText className="mr-1 h-3 w-3" />
                            PDF Available
                          </Badge>
                        )}
                      </div>
                      {project.description && (
                        <CardDescription className="mt-1">{project.description}</CardDescription>
                      )}
                    </div>
                    {project.pdf_url ? (
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => handleViewPDF(project.pdf_url!)}>
                          <Eye className="mr-2 h-4 w-4" />
                          View PDF
                        </Button>
                        <Button onClick={() => handleDownloadPDF(project.pdf_url!, project.title)}>
                          <Download className="mr-2 h-4 w-4" />
                          Download PDF
                        </Button>
                      </div>
                    ) : (
                      <Badge variant="secondary">No PDF yet</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {getProjectFeedbackItems(project.id).length > 0 && (
                    <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-sky-950">Teacher feedback available</p>
                          <p className="text-xs text-sky-900/80">
                            Review the abbreviations and comments below, then revise the matching draft.
                          </p>
                        </div>
                        <Badge className="rounded-full bg-sky-600 text-white hover:bg-sky-600">
                          {getProjectFeedbackItems(project.id).length} note{getProjectFeedbackItems(project.id).length === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {getProjectFeedbackItems(project.id).slice(0, 4).map((item) => (
                          <div key={item.id} className="rounded-xl border border-sky-100 bg-white/90 p-3 text-sm shadow-sm">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-sky-950">[{item.type}]</span>
                              <span className="text-xs text-sky-700">{item.stageLabel}</span>
                            </div>
                            <p className="mt-1 text-sky-950">{item.comment}</p>
                            <p className="mt-1 text-xs text-sky-700">Marked text: {item.text}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <Tabs defaultValue="ideas" className="w-full">
                    <TabsList className="grid w-full grid-cols-4 h-auto p-1.5 gap-1">
                      {stages.map((stage) => {
                        const submission = getStageSubmission(project.id, stage.value);
                        
                        return (
                      <TabsTrigger 
                          key={stage.value} 
                          value={stage.value} 
                          className="flex items-center gap-1.5 px-3 py-2.5"
                        >
                            <span className="text-xs sm:text-sm font-medium">{stage.label.split(' ')[0]}</span>
                            {submission && (
                              <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                            )}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>

                    {stages.map((stage) => {
                      const submission = getStageSubmission(project.id, stage.value);
                      const inlineAnnotations = submission ? (inlineAnnotationsBySubmission[submission.id] || []) : [];
                      const deadline = getStageDeadline(project, stage.value);
                      const deadlineStatus = getDeadlineStatus(deadline);
                      
                      return (
                        <TabsContent key={stage.value} value={stage.value} className="space-y-4 mt-4">
                          {deadline && (
                            <div className={cn(
                              "flex items-center gap-2 text-sm p-2 rounded-lg",
                              deadlineStatus?.className === 'text-red-500' ? 'bg-red-500/10' : 
                              deadlineStatus?.className === 'text-yellow-500' ? 'bg-yellow-500/10' : 'bg-muted/50'
                            )}>
                              <Calendar className="h-4 w-4" />
                              <span>
                                Deadline: <strong>{format(new Date(deadline), 'PPP')}</strong>
                                {deadlineStatus?.className === 'text-red-500' && ' (Overdue)'}
                              </span>
                            </div>
                          )}

                          {submission && inlineAnnotations.length > 0 && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                              <div className="flex items-center gap-2 font-medium">
                                <CheckCircle className="h-4 w-4" />
                                Revise this submission
                              </div>
                              <p className="mt-1 text-amber-900/80">
                                Your teacher left {inlineAnnotations.length} inline note{inlineAnnotations.length === 1 ? '' : 's'}.
                                Review the marked text and update your draft below.
                              </p>
                            </div>
                          )}
                          
                          <div className="space-y-2">
                            <Label>{stage.label}</Label>
                            <Suspense
                              fallback={
                                <div className="rounded-lg border bg-background">
                                  <div className="flex flex-wrap gap-1 border-b bg-muted/30 p-2">
                                    <div className="h-8 w-8 rounded bg-muted" />
                                    <div className="h-8 w-8 rounded bg-muted" />
                                    <div className="h-8 w-8 rounded bg-muted" />
                                  </div>
                                  <div className="min-h-[150px] animate-pulse p-4">
                                    <div className="h-4 w-3/4 rounded bg-muted" />
                                    <div className="mt-3 h-4 w-full rounded bg-muted" />
                                    <div className="mt-3 h-4 w-5/6 rounded bg-muted" />
                                  </div>
                                </div>
                              }
                            >
                              <RichTextEditor
                                value={currentContent[stage.value] ?? submission?.content ?? ''}
                                onChange={(value) => setCurrentContent(prev => ({ ...prev, [stage.value]: value }))}
                                placeholder={`Enter your ${stage.label.toLowerCase()} here...`}
                              />
                            </Suspense>
                          </div>

                          {submission && inlineAnnotations.length > 0 && (
                            renderStudentInlineFeedback(submission)
                          )}

                          {submission?.feedback && (
                            <div className="bg-muted/50 p-4 rounded-lg">
                              <div className="flex items-center gap-2 mb-2">
                                <MessageSquare className="h-4 w-4 text-primary" />
                                <span className="font-medium text-sm">Teacher Feedback</span>
                              </div>
                              <p className="text-sm">{submission.feedback}</p>
                            </div>
                          )}

                          <div className="flex items-center justify-between">
                            {submission && (
                              <Badge variant="secondary">
                                <CheckCircle className="mr-1 h-3 w-3" />
                                Submitted
                              </Badge>
                            )}
                            <Button 
                              onClick={() => handleSubmitStage(project, stage.value)}
                              disabled={submitting}
                              className="ml-auto"
                            >
                              {submitting ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
                              ) : submission ? (
                                'Update Submission'
                              ) : (
                                'Submit'
                              )}
                            </Button>
                          </div>
                        </TabsContent>
                      );
                    })}
                  </Tabs>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : null}

        {/* Success Dialog */}
        <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
          <DialogContent className="text-center sm:max-w-md">
            <div className="flex flex-col items-center py-4">
              <div className="bg-green-100 p-4 rounded-full mb-4">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <DialogTitle className="text-2xl mb-2">Well Done! 🎉</DialogTitle>
              <DialogDescription className="text-base">
                You've successfully submitted your {getStageLabel(lastSubmittedStage)}.
              </DialogDescription>
              
              {lastSubmittedStage && getNextStage(lastSubmittedStage) && lastSubmittedProject && (
                <div className="mt-4 p-4 bg-primary/10 rounded-lg w-full">
                  <p className="font-medium">
                    Your next step: <span className="text-primary">{getStageLabel(getNextStage(lastSubmittedStage))}</span>
                  </p>
                  {getStageDeadline(lastSubmittedProject, getNextStage(lastSubmittedStage)!) && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Due by: {format(new Date(getStageDeadline(lastSubmittedProject, getNextStage(lastSubmittedStage)!)!), 'PPP')}
                    </p>
                  )}
                </div>
              )}
              
              {lastSubmittedStage === 'final_draft' && (
                <p className="mt-4 text-lg font-bold text-green-600">
                  Congratulations! You've completed all stages! 🏆
                </p>
              )}
            </div>
            <Button onClick={() => setSuccessDialogOpen(false)} className="w-full">
              Continue
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    </StudentLayout>
  );
};

export default StudentCAProjects;
