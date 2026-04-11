import { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Plus, Trash2, Edit, FolderOpen, Upload, Download, Loader2, MessageSquare, FileText, CalendarIcon, CheckCircle, Clock, Users, Search, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { sanitizeHtml } from '@/lib/sanitize';
import { InlineEditor } from '@/components/feedback/InlineEditor';
import { FeedbackPanel } from '@/components/feedback/FeedbackPanel';
import {
  loadInlineFeedbackBySubmissionIds,
  saveInlineFeedbackForSubmission,
} from '@/integrations/firebase/caInlineFeedback';
import {
  EssayAnnotation,
  SentenceSegment,
  annotationTypeMap,
  annotationTypeOptions,
  parseAnnotationTypes,
  splitEssayIntoSentences,
} from '@/components/feedback/feedback-config';

// Helper function to get a signed URL for private bucket files
const getSignedPdfUrl = async (filePath: string): Promise<string | null> => {
  const { data, error } = await supabase.storage
    .from('ca-project-pdfs')
    .createSignedUrl(filePath, 3600); // 1 hour expiry
  
  if (error || !data?.signedUrl) {
    console.error('Failed to generate signed URL:', error);
    return null;
  }
  return data.signedUrl;
};

interface Section {
  id: string;
  name: string;
  section_number: string | null;
}

interface CAProject {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  pdf_url: string | null;
  created_at: string;
  deadline_ideas: string | null;
  deadline_first_draft: string | null;
  deadline_second_draft: string | null;
  deadline_final_draft: string | null;
  sections?: Section;
}

interface CASubmission {
  id: string;
  project_id: string;
  student_id: string;
  stage: string;
  content: string | null;
  feedback: string | null;
  inline_annotations?: EssayAnnotation[] | null;
  submitted_at: string;
  students?: {
    id: string;
    full_name: string;
    student_id: string;
  };
}

interface Student {
  id: string;
  full_name: string;
  student_id: string;
}

interface SentenceFeedbackDraft {
  submissionId: string;
  sentenceId: string;
  text: string;
  start: number;
  end: number;
  abbreviations: string[];
  comment: string;
  annotationId: string | null;
}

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

const CAProjects = () => {
  const { user } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [projects, setProjects] = useState<CAProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<CAProject | null>(null);
  const [submissions, setSubmissions] = useState<CASubmission[]>([]);
  const [sectionStudents, setSectionStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingProjectId, setUploadingProjectId] = useState<string | null>(null);
  const [uploadTargetProjectId, setUploadTargetProjectId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formSectionId, setFormSectionId] = useState('');
  const [formDeadlineIdeas, setFormDeadlineIdeas] = useState<Date | undefined>();
  const [formDeadlineFirstDraft, setFormDeadlineFirstDraft] = useState<Date | undefined>();
  const [formDeadlineSecondDraft, setFormDeadlineSecondDraft] = useState<Date | undefined>();
  const [formDeadlineFinalDraft, setFormDeadlineFinalDraft] = useState<Date | undefined>();
  const [editingProject, setEditingProject] = useState<CAProject | null>(null);
  
  // Feedback states
  const [selectedSubmission, setSelectedSubmission] = useState<CASubmission | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [annotationsBySubmission, setAnnotationsBySubmission] = useState<Record<string, EssayAnnotation[]>>({});
  const [savingAnnotationsFor, setSavingAnnotationsFor] = useState<string | null>(null);
  const [selectedSentenceId, setSelectedSentenceId] = useState<string | null>(null);
  const [selectedSentence, setSelectedSentence] = useState<SentenceSegment | null>(null);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [previousSentenceId, setPreviousSentenceId] = useState<string | null>(null);
  const [sentenceDraftsBySubmission, setSentenceDraftsBySubmission] = useState<
    Record<string, Record<string, SentenceFeedbackDraft>>
  >({});
  const [pendingSelection, setPendingSelection] = useState<{
    submissionId: string;
    text: string;
    start: number;
    end: number;
    top: number;
    left: number;
  } | null>(null);
  const [pendingAnnotationTypes, setPendingAnnotationTypes] = useState<string[]>([]);
  const [pendingAnnotationComment, setPendingAnnotationComment] = useState('');
  const [pendingEditingAnnotationId, setPendingEditingAnnotationId] = useState<string | null>(null);
  const [annotationComposerOpen, setAnnotationComposerOpen] = useState(false);
  const [annotationComposerSubmission, setAnnotationComposerSubmission] = useState<CASubmission | null>(null);
  const [editingAnnotation, setEditingAnnotation] = useState<{ submissionId: string; annotation: EssayAnnotation } | null>(null);
  const [editingAnnotationTypes, setEditingAnnotationTypes] = useState<string[]>([annotationTypeOptions[0].value]);
  const [editingAnnotationComment, setEditingAnnotationComment] = useState('');

  // Progress dialog states
  const [progressDialogOpen, setProgressDialogOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentProgress, setSelectedStudentProgress] = useState<Student | null>(null);
  const essayRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    fetchData();
  }, [user]);

  useEffect(() => {
    const clearPendingSelection = () => {
      const selection = window.getSelection();
      if ((!selection || selection.isCollapsed) && !annotationComposerOpen) {
        resetPendingSelection();
      }
    };

    document.addEventListener('selectionchange', clearPendingSelection);
    return () => document.removeEventListener('selectionchange', clearPendingSelection);
  }, [annotationComposerOpen]);

  const fetchData = async () => {
    if (!user) return;

    // Fetch sections
    const { data: sectionsData } = await supabase
      .from('sections')
      .select('id, name, section_number')
      .eq('user_id', user.id);
    setSections(sectionsData || []);

    // Fetch projects
    const { data: projectsData, error } = await supabase
      .from('ca_projects')
      .select('*, sections(id, name, section_number)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Failed to load projects');
    } else {
      setProjects(projectsData || []);
    }
    setLoading(false);
  };

  const fetchSubmissions = async (projectId: string) => {
    const { data, error } = await supabase
      .from('ca_submissions')
      .select('*, students(id, full_name, student_id)')
      .eq('project_id', projectId)
      .order('submitted_at', { ascending: false });

    if (error) {
      toast.error('Failed to load submissions');
    } else {
      setSubmissions(data || []);

      const firebaseAnnotations = await loadInlineFeedbackBySubmissionIds((data || []).map((submission) => submission.id));
      const annotationsMap = Object.fromEntries(
        (data || []).map((submission) => {
          const supabaseAnnotations = Array.isArray(submission.inline_annotations) ? submission.inline_annotations : [];
          const firebaseSubmissionAnnotations = firebaseAnnotations[submission.id];
          const annotations =
            Array.isArray(firebaseSubmissionAnnotations) && firebaseSubmissionAnnotations.length > 0
              ? firebaseSubmissionAnnotations
              : supabaseAnnotations;
          return [submission.id, annotations] as const;
        }),
      );
      setAnnotationsBySubmission(annotationsMap);
    }
  };

  const fetchSectionStudents = async (sectionId: string) => {
    const { data, error } = await supabase
      .from('students')
      .select('id, full_name, student_id')
      .eq('section_id', sectionId)
      .order('full_name');

    if (error) {
      console.error('Failed to load section students:', error);
    } else {
      setSectionStudents(data || []);
    }
  };

  const handleCreateProject = async () => {
    if (!user || !formTitle.trim() || !formSectionId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const { error } = await supabase
      .from('ca_projects')
      .insert({
        user_id: user.id,
        section_id: formSectionId,
        title: formTitle.trim(),
        description: formDescription.trim() || null,
        deadline_ideas: formDeadlineIdeas?.toISOString() || null,
        deadline_first_draft: formDeadlineFirstDraft?.toISOString() || null,
        deadline_second_draft: formDeadlineSecondDraft?.toISOString() || null,
        deadline_final_draft: formDeadlineFinalDraft?.toISOString() || null,
      });

    if (error) {
      toast.error('Failed to create project');
    } else {
      toast.success('Project created');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleUpdateProject = async () => {
    if (!editingProject || !formTitle.trim() || !formSectionId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const { error } = await supabase
      .from('ca_projects')
      .update({
        section_id: formSectionId,
        title: formTitle.trim(),
        description: formDescription.trim() || null,
        deadline_ideas: formDeadlineIdeas?.toISOString() || null,
        deadline_first_draft: formDeadlineFirstDraft?.toISOString() || null,
        deadline_second_draft: formDeadlineSecondDraft?.toISOString() || null,
        deadline_final_draft: formDeadlineFinalDraft?.toISOString() || null,
      })
      .eq('id', editingProject.id);

    if (error) {
      toast.error('Failed to update project');
    } else {
      toast.success('Project updated');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!confirm('Are you sure you want to delete this project?')) return;

    const { error } = await supabase
      .from('ca_projects')
      .delete()
      .eq('id', projectId);

    if (error) {
      toast.error('Failed to delete project');
    } else {
      toast.success('Project deleted');
      if (selectedProject?.id === projectId) {
        setSelectedProject(null);
        setSubmissions([]);
        setSectionStudents([]);
      }
      fetchData();
    }
  };

  const handleUploadPDF = async (file: File) => {
    if (!uploadTargetProjectId) {
      toast.error('No project selected for upload');
      return;
    }

    if (!file.type.includes('pdf')) {
      toast.error('Please upload a PDF file');
      return;
    }

    setUploadingProjectId(uploadTargetProjectId);
    const fileName = `${uploadTargetProjectId}/${Date.now()}-${file.name}`;

    const { data, error: uploadError } = await supabase.storage
      .from('ca-project-pdfs')
      .upload(fileName, file);

    if (uploadError) {
      toast.error('Failed to upload PDF');
      setUploadingProjectId(null);
      return;
    }

    // Store the file path (not public URL) since bucket is now private
    // We'll generate signed URLs when accessing the file
    const { error: updateError } = await supabase
      .from('ca_projects')
      .update({ pdf_url: data.path })
      .eq('id', uploadTargetProjectId);

    if (updateError) {
      toast.error('Failed to save PDF URL');
    } else {
      toast.success('PDF uploaded successfully! Students can now download it.');
      fetchData();
    }
    setUploadingProjectId(null);
    setUploadTargetProjectId(null);
  };

  const handleProvideFeedback = async () => {
    if (!selectedSubmission) return;

    const { error } = await supabase
      .from('ca_submissions')
      .update({ feedback: feedbackText.trim() || null })
      .eq('id', selectedSubmission.id);

    if (error) {
      toast.error('Failed to save feedback');
    } else {
      toast.success('Feedback saved');
      setFeedbackDialogOpen(false);
      setSelectedSubmission(null);
      setFeedbackText('');
      if (selectedProject) {
        fetchSubmissions(selectedProject.id);
      }
    }
  };

  const saveInlineAnnotations = async (submissionId: string, annotationsOverride?: EssayAnnotation[]) => {
    setSavingAnnotationsFor(submissionId);

    const nextAnnotations = annotationsOverride ?? getSubmissionAnnotations(submissionId);

    try {
      await saveInlineFeedbackForSubmission(submissionId, nextAnnotations);
    } catch (error) {
      console.error('Failed to submit inline feedback', {
        error,
        code: (error as { code?: unknown })?.code,
        message: (error as { message?: unknown })?.message,
        name: (error as { name?: unknown })?.name,
      });
      toast.error('Failed to submit inline feedback');
      setSavingAnnotationsFor(null);
      return;
    }

    toast.success('Inline feedback submitted for the student');
    if (selectedProject) {
      fetchSubmissions(selectedProject.id);
    }

    setSavingAnnotationsFor(null);
  };

  const resetForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormSectionId('');
    setFormDeadlineIdeas(undefined);
    setFormDeadlineFirstDraft(undefined);
    setFormDeadlineSecondDraft(undefined);
    setFormDeadlineFinalDraft(undefined);
    setEditingProject(null);
  };

  const openEditProject = (project: CAProject) => {
    setEditingProject(project);
    setFormTitle(project.title);
    setFormDescription(project.description || '');
    setFormSectionId(project.section_id);
    setFormDeadlineIdeas(project.deadline_ideas ? new Date(project.deadline_ideas) : undefined);
    setFormDeadlineFirstDraft(project.deadline_first_draft ? new Date(project.deadline_first_draft) : undefined);
    setFormDeadlineSecondDraft(project.deadline_second_draft ? new Date(project.deadline_second_draft) : undefined);
    setFormDeadlineFinalDraft(project.deadline_final_draft ? new Date(project.deadline_final_draft) : undefined);
    setDialogOpen(true);
  };

  const selectProject = (project: CAProject) => {
    setSelectedProject(project);
    fetchSubmissions(project.id);
    fetchSectionStudents(project.section_id);
  };

  const openFeedback = (submission: CASubmission) => {
    setSelectedSubmission(submission);
    setFeedbackText(submission.feedback || '');
    setFeedbackDialogOpen(true);
  };

  const getSubmissionAnnotations = (submissionId: string) =>
    [...(annotationsBySubmission[submissionId] || [])].sort((a, b) => a.start - b.start);

  const getSentenceDrafts = (submissionId: string) => sentenceDraftsBySubmission[submissionId] || {};

  const getSentenceDraft = (submissionId: string, sentenceId: string | null) =>
    sentenceId ? getSentenceDrafts(submissionId)[sentenceId] || null : null;

  const upsertSentenceDraft = (
    submissionId: string,
    sentenceId: string,
    updater: (draft: SentenceFeedbackDraft) => SentenceFeedbackDraft,
  ) => {
    setSentenceDraftsBySubmission((prev) => {
      const submissionDrafts = prev[submissionId] || {};
      const currentDraft =
        submissionDrafts[sentenceId] ||
        ({
          submissionId,
          sentenceId,
          text: '',
          start: 0,
          end: 0,
          abbreviations: [],
          comment: '',
          annotationId: null,
        } satisfies SentenceFeedbackDraft);

      return {
        ...prev,
        [submissionId]: {
          ...submissionDrafts,
          [sentenceId]: updater(currentDraft),
        },
      };
    });
  };

  const syncActiveSentenceUi = (draft: SentenceFeedbackDraft | null) => {
    if (!draft) {
      setSelectedSentence(null);
      setSelectedSentenceId(null);
      setSelectedCodes([]);
      setComment('');
      setPendingSelection(null);
      setPendingAnnotationTypes([]);
      setPendingAnnotationComment('');
      setPendingEditingAnnotationId(null);
      return;
    }

    setSelectedSentence({
      id: draft.sentenceId,
      text: draft.text,
      start: draft.start,
      end: draft.end,
    });
    setSelectedSentenceId(draft.sentenceId);
    setSelectedCodes(draft.abbreviations);
    setComment(draft.comment);
    setPendingSelection({
      submissionId: draft.submissionId,
      text: draft.text,
      start: draft.start,
      end: draft.end,
      top: 12,
      left: 12,
    });
    setPendingAnnotationTypes(draft.abbreviations);
    setPendingAnnotationComment(draft.comment);
    setPendingEditingAnnotationId(draft.annotationId);
  };

  const getDraftAnnotationsForSubmission = (submissionId: string): EssayAnnotation[] =>
    Object.values(getSentenceDrafts(submissionId))
      .filter((draft) => draft.abbreviations.length > 0 && draft.comment.trim())
      .map((draft) => ({
        id: draft.annotationId || `sentence-${draft.sentenceId}`,
        text: draft.text,
        start: draft.start,
        end: draft.end,
        type: draft.abbreviations.join('|'),
        comment: draft.comment.trim(),
      }))
      .sort((a, b) => a.start - b.start);

  const getCurrentSentenceDraft = (submissionId: string) =>
    getSentenceDraft(submissionId, selectedSentence?.id || selectedSentenceId);

  const getDraftAnnotationForSubmission = (submissionId: string): EssayAnnotation | null => {
    const currentDraft = getCurrentSentenceDraft(submissionId);

    if (!currentDraft || !currentDraft.comment.trim() || currentDraft.abbreviations.length === 0) {
      return null;
    }

    return {
      id: currentDraft.annotationId || `sentence-${currentDraft.sentenceId}`,
      text: currentDraft.text,
      start: currentDraft.start,
      end: currentDraft.end,
      type: currentDraft.abbreviations.join('|'),
      comment: currentDraft.comment.trim(),
    };
  };

  const commitPendingDraftToSubmission = (submissionId: string) => {
    const draftAnnotation = getDraftAnnotationForSubmission(submissionId);

    if (!draftAnnotation) {
      return false;
    }

    setAnnotationsBySubmission((prev) => {
      const existing = prev[submissionId] || [];

      if (pendingEditingAnnotationId) {
        return {
          ...prev,
          [submissionId]: existing
            .map((annotation) => (annotation.id === pendingEditingAnnotationId ? draftAnnotation : annotation))
            .sort((a, b) => a.start - b.start),
        };
      }

      const hasOverlap = existing.some(
        (annotation) => draftAnnotation.start < annotation.end && draftAnnotation.end > annotation.start,
      );

      if (hasOverlap) {
        return prev;
      }

      return {
        ...prev,
        [submissionId]: [...existing, draftAnnotation].sort((a, b) => a.start - b.start),
      };
    });

    return true;
  };

  const getSubmissionAnnotationsForSubmit = (submissionId: string) => {
    const merged = new Map(getSubmissionAnnotations(submissionId).map((annotation) => [annotation.id, annotation]));

    getDraftAnnotationsForSubmission(submissionId).forEach((annotation) => {
      merged.set(annotation.id, annotation);
    });

    return Array.from(merged.values()).sort((a, b) => a.start - b.start);
  };

  const canSubmitInlineFeedback = (submissionId: string) =>
    getSubmissionAnnotations(submissionId).length > 0 || getDraftAnnotationsForSubmission(submissionId).length > 0;

  const handleSubmitInlineFeedback = async (submissionId: string) => {
    const nextAnnotations = getSubmissionAnnotationsForSubmit(submissionId);

    console.log('Submitting:', {
      sentence: selectedSentence,
      codes: selectedCodes,
      comment,
    });

    if (nextAnnotations.length === 0) {
      toast.error('Add at least one inline annotation before submitting');
      return;
    }

    setAnnotationsBySubmission((prev) => ({
      ...prev,
      [submissionId]: nextAnnotations,
    }));

    window.getSelection()?.removeAllRanges();
    resetPendingSelection();

    await saveInlineAnnotations(submissionId, nextAnnotations);
  };

  const getFeedbackSummary = (submissionId: string) => {
    const counts = new Map<string, number>();

    getSubmissionAnnotationsForSubmit(submissionId).forEach((annotation) => {
      parseAnnotationTypes(annotation.type).forEach((type) => {
        counts.set(type, (counts.get(type) || 0) + 1);
      });
    });

    return Array.from(counts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);
  };

  const getComposerStep = () => {
    let step = 0;
    if (selectedSentence?.text) step += 1;
    if (selectedCodes.length > 0) step += 1;
    if (comment.trim()) step += 1;
    return step;
  };

  const getComposerPreviewAnnotation = (): EssayAnnotation | null => {
    if (!annotationComposerSubmission || !selectedSentence || selectedCodes.length === 0 || !comment.trim()) {
      return null;
    }

    return {
      id: selectedSentenceId ? `sentence-${selectedSentenceId}` : `sentence-${selectedSentence.id}`,
      text: selectedSentence.text,
      start: selectedSentence.start,
      end: selectedSentence.end,
      type: selectedCodes.join('|'),
      comment: comment.trim(),
    };
  };

  const suggestCorrection = () => {
    if (!annotationComposerSubmission) {
      return;
    }

    const currentDraft = getCurrentSentenceDraft(annotationComposerSubmission.id);
    if (!currentDraft || !selectedSentence) {
      toast.error('Select a sentence first to generate a suggestion');
      return;
    }

    const labels = selectedCodes.map((type) => annotationTypeMap[type] || type).join(', ');
    const suggestion = `Suggested correction for "${selectedSentence.text}": revise this sentence to fix ${labels.toLowerCase()} and make the meaning clearer.`;

    const nextComment = comment.trim() ? `${comment.trim()}\n\n${suggestion}` : suggestion;
    upsertSentenceDraft(annotationComposerSubmission.id, currentDraft.sentenceId, (draft) => ({
      ...draft,
      comment: nextComment,
    }));
    setComment(nextComment);
    setPendingAnnotationComment(nextComment);
  };

  const resetPendingSelection = (preserveTypes = false) => {
    setSelectedSentenceId(null);
    setSelectedSentence(null);
    setPendingSelection(null);
    if (!preserveTypes) {
      setSelectedCodes([]);
      setPendingAnnotationTypes([]);
    }
    setComment('');
    setPendingAnnotationComment('');
    setPendingEditingAnnotationId(null);
  };

  const clearSelectionDraft = () => {
    resetPendingSelection();
    setAnnotationComposerOpen(false);
    setAnnotationComposerSubmission(null);
    setPreviousSentenceId(null);
  };

  const getSelectionOffsets = (container: HTMLElement, range: Range) => {
    const preSelectionRange = range.cloneRange();
    preSelectionRange.selectNodeContents(container);
    preSelectionRange.setEnd(range.startContainer, range.startOffset);
    const start = preSelectionRange.toString().length;
    const text = range.toString();

    return {
      start,
      end: start + text.length,
      text,
    };
  };

  const setPendingSelectionFromRange = (submissionId: string, range: Range) => {
    const container = essayRefs.current[submissionId];

    if (!container || !container.contains(range.commonAncestorContainer)) {
      resetPendingSelection();
      return false;
    }

    const { start, end, text } = getSelectionOffsets(container, range);
    const normalizedText = text.replace(/\s+/g, ' ').trim();

    if (!normalizedText || start === end) {
      resetPendingSelection();
      return false;
    }

    const hasOverlap = getSubmissionAnnotations(submissionId).some(
      (annotation) => start < annotation.end && end > annotation.start,
    );

    if (hasOverlap) {
      toast.error('Annotations cannot overlap');
      return false;
    }

    const rect = range.getBoundingClientRect();
    setPendingSelection({
      submissionId,
      text: normalizedText,
      start,
      end,
      top: Math.max(rect.top - 12, 12),
      left: Math.min(rect.left + rect.width / 2, window.innerWidth - 220),
    });

    return true;
  };

  const setPendingSelectionFromSentence = (submissionId: string, sentence: SentenceSegment) => {
    const hasOverlap = getSubmissionAnnotations(submissionId).some((annotation) => {
      if (pendingEditingAnnotationId && annotation.id === pendingEditingAnnotationId) {
        return false;
      }

      return sentence.start < annotation.end && sentence.end > annotation.start;
    });

    if (hasOverlap) {
      toast.error('Annotations cannot overlap');
      return false;
    }

    setPendingSelection({
      submissionId,
      text: sentence.text,
      start: sentence.start,
      end: sentence.end,
      top: 12,
      left: 12,
    });

    return true;
  };

  const getWordRangeFromPoint = (submissionId: string, clientX: number, clientY: number) => {
    const container = essayRefs.current[submissionId];
    if (!container) return null;

    let pointRange: Range | null = null;
    const doc = container.ownerDocument;

    if ('caretPositionFromPoint' in doc) {
      const caretPosition = (doc as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      }).caretPositionFromPoint?.(clientX, clientY);

      if (caretPosition) {
        pointRange = doc.createRange();
        pointRange.setStart(caretPosition.offsetNode, caretPosition.offset);
        pointRange.collapse(true);
      }
    } else if ('caretRangeFromPoint' in doc) {
      pointRange = (doc as Document & {
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
      }).caretRangeFromPoint?.(clientX, clientY) || null;
    }

    if (!pointRange) return null;

    const textNode =
      pointRange.startContainer.nodeType === Node.TEXT_NODE
        ? pointRange.startContainer
        : pointRange.startContainer.childNodes[pointRange.startOffset] || pointRange.startContainer.previousSibling;

    if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return null;

    const textContent = textNode.textContent || '';
    if (!textContent.trim()) return null;

    let start = Math.min(pointRange.startOffset, textContent.length);
    let end = start;

    while (start > 0 && /\S/.test(textContent[start - 1])) {
      start -= 1;
    }

    while (end < textContent.length && /\S/.test(textContent[end])) {
      end += 1;
    }

    if (start === end) return null;

    const wordRange = doc.createRange();
    wordRange.setStart(textNode, start);
    wordRange.setEnd(textNode, end);
    return wordRange;
  };

  const handleEssaySelection = (submissionId: string) => {
    const container = essayRefs.current[submissionId];
    const selection = window.getSelection();

    if (!container || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
      resetPendingSelection();
      return false;
    }

    const range = selection.getRangeAt(0);
    const hasSelection = setPendingSelectionFromRange(submissionId, range);

    if (!hasSelection) {
      selection.removeAllRanges();
    }

    return hasSelection;
  };

  const openAnnotationComposer = (submission: CASubmission) => {
    if (pendingSelection?.submissionId !== submission.id) {
      resetPendingSelection();
    }

    setAnnotationComposerSubmission(submission);
    setAnnotationComposerOpen(true);
  };

  const openAnnotationComposerFromSelection = (submission: CASubmission) => {
    const attemptDelays = [0, 30, 80, 160];
    let opened = false;

    attemptDelays.forEach((delay) => {
      setTimeout(() => {
        if (opened) return;

        const hasSelection = handleEssaySelection(submission.id);
        if (hasSelection) {
          opened = true;
          setAnnotationComposerSubmission(submission);
          setAnnotationComposerOpen(true);
        }
      }, delay);
    });
  };

  const applyAnnotation = () => {
    if (!annotationComposerSubmission) {
      return;
    }

    const currentDraft = getCurrentSentenceDraft(annotationComposerSubmission.id);

    if (!currentDraft || !currentDraft.comment.trim()) {
      toast.error('Add a comment before applying the annotation');
      return;
    }

    if (currentDraft.abbreviations.length === 0) {
      toast.error('Choose at least one abbreviation before applying the annotation');
      return;
    }

    if (currentDraft.annotationId) {
      setAnnotationsBySubmission((prev) => ({
        ...prev,
        [currentDraft.submissionId]: (prev[currentDraft.submissionId] || [])
          .map((annotation) =>
            annotation.id === currentDraft.annotationId
              ? {
                  ...annotation,
                  text: currentDraft.text,
                  start: currentDraft.start,
                  end: currentDraft.end,
                  type: currentDraft.abbreviations.join('|'),
                  comment: currentDraft.comment.trim(),
                }
              : annotation,
          )
          .sort((a, b) => a.start - b.start),
      }));

      window.getSelection()?.removeAllRanges();
      syncActiveSentenceUi(currentDraft);
      return;
    }

    const nextAnnotationId = `sentence-${currentDraft.sentenceId}`;
    const nextAnnotation: EssayAnnotation = {
      id: nextAnnotationId,
      text: currentDraft.text,
      start: currentDraft.start,
      end: currentDraft.end,
      type: currentDraft.abbreviations.join('|'),
      comment: currentDraft.comment.trim(),
    };

    setAnnotationsBySubmission((prev) => ({
      ...prev,
      [currentDraft.submissionId]: [...(prev[currentDraft.submissionId] || []), nextAnnotation].sort(
        (a, b) => a.start - b.start,
      ),
    }));

    upsertSentenceDraft(currentDraft.submissionId, currentDraft.sentenceId, (draft) => ({
      ...draft,
      annotationId: nextAnnotationId,
    }));

    window.getSelection()?.removeAllRanges();
    syncActiveSentenceUi({
      ...currentDraft,
      annotationId: nextAnnotationId,
    });
  };

  const handleAnnotationTypeDragStart = (event: React.DragEvent<HTMLButtonElement>, type: string) => {
    event.dataTransfer.setData('text/plain', type);
    event.dataTransfer.effectAllowed = 'move';
  };

  const togglePendingAnnotationType = (type: string) => {
    if (!annotationComposerSubmission || !selectedSentenceId || !selectedSentence) {
      return;
    }

    const currentDraft = getSentenceDraft(annotationComposerSubmission.id, selectedSentenceId);
    if (!currentDraft) {
      return;
    }

    const nextAbbreviations = currentDraft.abbreviations.includes(type)
      ? currentDraft.abbreviations.filter((item) => item !== type)
      : [...currentDraft.abbreviations, type];

    setSelectedCodes(nextAbbreviations);
    upsertSentenceDraft(annotationComposerSubmission.id, selectedSentenceId, (draft) => ({
      ...draft,
      abbreviations: nextAbbreviations,
    }));
    setPendingAnnotationTypes(nextAbbreviations);
  };

  const updatePendingAnnotationComment = (value: string) => {
    if (!annotationComposerSubmission || !selectedSentenceId || !selectedSentence) {
      setComment(value);
      setPendingAnnotationComment(value);
      return;
    }

    setComment(value);
    upsertSentenceDraft(annotationComposerSubmission.id, selectedSentenceId, (draft) => ({
      ...draft,
      comment: value,
    }));
    setPendingAnnotationComment(value);
  };

  const handleAnnotationTypeDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const droppedType = event.dataTransfer.getData('text/plain');
    if (annotationTypeOptions.some((option) => option.value === droppedType)) {
      togglePendingAnnotationType(droppedType);
    }
  };

  const handleAnnotationDropOnEssay = (
    event: React.DragEvent<HTMLDivElement>,
    submissionId: string,
  ) => {
    event.preventDefault();
    const droppedType = event.dataTransfer.getData('text/plain');

    if (!annotationTypeOptions.some((option) => option.value === droppedType)) {
      return;
    }

    const wordRange = getWordRangeFromPoint(submissionId, event.clientX, event.clientY);
    if (!wordRange) {
      toast.error('Drop the abbreviation on a word or heading in the student work');
      return;
    }

    const hasSelection = setPendingSelectionFromRange(submissionId, wordRange);
    if (!hasSelection) return;

    togglePendingAnnotationType(droppedType);
  };

  const openAnnotationEditor = (submissionId: string, annotation: EssayAnnotation) => {
    setEditingAnnotation({ submissionId, annotation });
    setEditingAnnotationTypes(parseAnnotationTypes(annotation.type));
    setEditingAnnotationComment(annotation.comment);
  };

  const openComposerAnnotationEditor = (submissionId: string, annotation: EssayAnnotation) => {
    const submissionContent = annotationComposerSubmission?.id === submissionId && annotationComposerSubmission.content
      ? getSubmissionPlainText(annotationComposerSubmission.content)
      : '';
    const containingSentence = splitEssayIntoSentences(submissionContent).find(
      (sentence) => sentence.start <= annotation.start && sentence.end >= annotation.end,
    );
    const sentenceId = containingSentence?.id || `${annotation.start}-${annotation.end}`;
    const nextDraft: SentenceFeedbackDraft = {
      submissionId,
      sentenceId,
      text: containingSentence?.text || annotation.text,
      start: containingSentence?.start ?? annotation.start,
      end: containingSentence?.end ?? annotation.end,
      abbreviations: parseAnnotationTypes(annotation.type),
      comment: annotation.comment,
      annotationId: annotation.id,
    };

    upsertSentenceDraft(submissionId, sentenceId, () => nextDraft);
    setPreviousSentenceId(selectedSentence?.id || selectedSentenceId || null);
    setSelectedSentence({
      id: sentenceId,
      text: nextDraft.text,
      start: nextDraft.start,
      end: nextDraft.end,
    });
    setSelectedSentenceId(sentenceId);
    setSelectedCodes(nextDraft.abbreviations);
    setComment(nextDraft.comment);
    syncActiveSentenceUi(nextDraft);
  };

  const handleComposerSentenceSelect = (sentence: SentenceSegment) => {
    if (!annotationComposerSubmission) return;

    const currentSubmissionId = annotationComposerSubmission.id;
    const selected = setPendingSelectionFromSentence(currentSubmissionId, sentence);
    if (!selected) return;

    setPreviousSentenceId(selectedSentence?.id || selectedSentenceId || null);
    setSelectedSentence(sentence);
    setSelectedSentenceId(sentence.id);
    setSelectedCodes([]);
    setComment('');

    const nextDraft: SentenceFeedbackDraft = {
      submissionId: currentSubmissionId,
      sentenceId: sentence.id,
      text: sentence.text,
      start: sentence.start,
      end: sentence.end,
      abbreviations: [],
      comment: '',
      annotationId: null,
    };

    upsertSentenceDraft(currentSubmissionId, sentence.id, () => nextDraft);

    syncActiveSentenceUi(nextDraft);
  };

  const handleComposerDeleteAnnotation = () => {
    if (!annotationComposerSubmission) {
      return;
    }

    const currentDraft = getCurrentSentenceDraft(annotationComposerSubmission.id);
    if (!currentDraft) {
      return;
    }

    if (currentDraft.annotationId) {
      deleteAnnotation(annotationComposerSubmission.id, currentDraft.annotationId);
    }

    setSentenceDraftsBySubmission((prev) => {
      const submissionDrafts = prev[annotationComposerSubmission.id] || {};
      if (!currentDraft.sentenceId || !submissionDrafts[currentDraft.sentenceId]) {
        return prev;
      }

      const { [currentDraft.sentenceId]: _removed, ...remainingDrafts } = submissionDrafts;
      return {
        ...prev,
        [annotationComposerSubmission.id]: remainingDrafts,
      };
    });
    resetPendingSelection();
  };

  const updateAnnotation = () => {
    if (!editingAnnotation || !editingAnnotationComment.trim()) {
      toast.error('Add a comment before saving');
      return;
    }

    setAnnotationsBySubmission((prev) => ({
      ...prev,
      [editingAnnotation.submissionId]: (prev[editingAnnotation.submissionId] || []).map((annotation) =>
        annotation.id === editingAnnotation.annotation.id
          ? { ...annotation, type: editingAnnotationTypes.join('|'), comment: editingAnnotationComment.trim() }
          : annotation,
      ),
    }));

    setEditingAnnotation(null);
  };

  const deleteAnnotation = (submissionId: string, annotationId: string) => {
    setAnnotationsBySubmission((prev) => ({
      ...prev,
      [submissionId]: (prev[submissionId] || []).filter((annotation) => annotation.id !== annotationId),
    }));
    setSentenceDraftsBySubmission((prev) => {
      const submissionDrafts = prev[submissionId] || {};
      const nextDrafts = Object.fromEntries(
        Object.entries(submissionDrafts).filter(([, draft]) => draft.annotationId !== annotationId),
      );

      return {
        ...prev,
        [submissionId]: nextDrafts,
      };
    });
  };

  const scrollToAnnotation = (submissionId: string, annotationId: string) => {
    const container = essayRefs.current[submissionId];
    const target = container?.querySelector<HTMLElement>(`[data-annotation-id="${annotationId}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const renderAnnotatedEssay = (submission: CASubmission) => {
    const content = submission.content || '';
    const annotations = getSubmissionAnnotations(submission.id);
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
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="relative rounded bg-muted/50 p-3 text-sm">
          <div
            ref={(node) => {
              essayRefs.current[submission.id] = node;
            }}
            className="whitespace-pre-wrap break-words leading-7"
            onMouseUp={() => openAnnotationComposerFromSelection(submission)}
            onKeyUp={() => openAnnotationComposerFromSelection(submission)}
          >
            {segments.map((segment) =>
              segment.annotation ? (
                <span key={segment.key} data-annotation-id={segment.annotation.id} className="rounded bg-amber-200/80 px-0.5">
                  {segment.text}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="ml-1 inline-flex select-none align-middle"
                        contentEditable={false}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Badge variant="secondary" className="h-5 cursor-pointer px-1.5 text-[10px]">
                          [{segment.annotation.type}]
                        </Badge>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 space-y-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">
                          [{segment.annotation.type}] {annotationTypeMap[segment.annotation.type]}
                        </p>
                        <p className="text-sm text-muted-foreground">{segment.annotation.comment}</p>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openAnnotationEditor(submission.id, segment.annotation)}
                        >
                          <Edit className="mr-2 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteAnnotation(submission.id, segment.annotation!.id)}
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </span>
              ) : (
                <span key={segment.key}>{segment.text}</span>
              ),
            )}
          </div>
          {pendingSelection?.submissionId === submission.id && (
            <div
              className="fixed z-50 w-72 rounded-lg border bg-background p-3 shadow-lg"
              style={{
                top: pendingSelection.top,
                left: pendingSelection.left,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="space-y-3">
                <Select value={pendingAnnotationTypes[0] ?? annotationTypeOptions[0].value} onValueChange={(value) => setPendingAnnotationTypes([value])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {annotationTypeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.value} → {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={pendingAnnotationComment}
                  onChange={(event) => setPendingAnnotationComment(event.target.value)}
                  placeholder="Add comment"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={clearSelectionDraft}>
                    Cancel
                  </Button>
                  <Button type="button" size="sm" onClick={applyAnnotation}>
                    Apply
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rounded border bg-background p-3">
          <p className="mb-3 text-sm font-semibold">Feedback Summary</p>
          <div className="space-y-2">
            {annotations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No inline annotations yet.</p>
            ) : (
              annotations.map((annotation) => (
                <button
                  key={annotation.id}
                  type="button"
                  className="w-full rounded-md border p-2 text-left text-sm transition-colors hover:bg-muted"
                  onClick={() => scrollToAnnotation(submission.id, annotation.id)}
                >
                  <span className="font-medium">[{annotation.type}]</span> {annotation.text} → {annotation.comment}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderAnnotatedEssayEnhanced = (submission: CASubmission) => {
    const content = submission.content || '';
    const annotations = getSubmissionAnnotations(submission.id);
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
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="relative rounded bg-muted/50 p-3 text-sm">
          <div
            ref={(node) => {
              essayRefs.current[submission.id] = node;
            }}
            className="whitespace-pre-wrap break-words leading-7"
            onMouseUp={() => handleEssaySelection(submission.id)}
            onKeyUp={() => handleEssaySelection(submission.id)}
          >
            {segments.map((segment) =>
              segment.annotation ? (
                <span key={segment.key} data-annotation-id={segment.annotation.id} className="rounded bg-amber-200/80 px-0.5">
                  {segment.text}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-background px-2 py-0.5 align-middle text-[10px] font-medium text-primary shadow-sm transition-colors hover:bg-primary/5"
                        contentEditable={false}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>
                          [{parseAnnotationTypes(segment.annotation.type).join(', ')}] {segment.annotation.comment}
                        </span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 space-y-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold">
                          [{parseAnnotationTypes(segment.annotation.type).join(', ')}]
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {parseAnnotationTypes(segment.annotation.type)
                            .map((type) => `${type}: ${annotationTypeMap[type]}`)
                            .join(' | ')}
                        </p>
                        <p className="text-sm text-muted-foreground">{segment.annotation.comment}</p>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openAnnotationEditor(submission.id, segment.annotation)}
                        >
                          <Edit className="mr-2 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteAnnotation(submission.id, segment.annotation.id)}
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </span>
              ) : (
                <span key={segment.key}>{segment.text}</span>
              ),
            )}
          </div>
        </div>

        <div className="rounded border bg-background p-3">
          <div className="space-y-3">
            <div>
              <p className="text-sm font-semibold">Feedback Summary</p>
              <p className="text-xs text-muted-foreground">
                Open the grading workspace to review sentences, attach comment bubbles, and submit inline feedback.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border bg-muted/40 p-3">
                <p className="font-medium text-foreground">Total errors</p>
                <p className="mt-1 text-xl font-semibold text-foreground">{annotations.length}</p>
              </div>
              <div className="rounded-xl border bg-muted/40 p-3">
                <p className="font-medium text-foreground">Top issues</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {getFeedbackSummary(submission.id).slice(0, 3).map((item) => (
                    <Badge key={item.type} variant="secondary" className="rounded-full px-2 py-0.5 text-[10px]">
                      [{item.type}] {item.count}
                    </Badge>
                  ))}
                  {annotations.length === 0 && <span className="text-muted-foreground">None yet</span>}
                </div>
              </div>
            </div>
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                openAnnotationComposer(submission);
              }}
            >
              Open Feedback Workspace
            </Button>
            <div className="space-y-2">
              {annotations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No inline annotations yet.</p>
              ) : (
                annotations.map((annotation) => (
                  <button
                    key={annotation.id}
                    type="button"
                    className="w-full rounded-md border p-2 text-left text-sm transition-colors hover:bg-muted"
                    onClick={() => scrollToAnnotation(submission.id, annotation.id)}
                  >
                    <span className="font-medium">[{parseAnnotationTypes(annotation.type).join(', ')}]</span> {annotation.text} - {annotation.comment}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderComposerPreview = () => {
    if (!annotationComposerSubmission?.content) {
      return 'No submission content available.';
    }

    const content = getSubmissionPlainText(annotationComposerSubmission.content);
    const savedAnnotations = getSubmissionAnnotations(annotationComposerSubmission.id);
    const previewAnnotations = [...savedAnnotations];

    if (pendingSelection?.submissionId === annotationComposerSubmission.id) {
      previewAnnotations.push({
        id: 'pending-preview',
        text: pendingSelection.text,
        start: pendingSelection.start,
        end: pendingSelection.end,
        type: pendingAnnotationTypes.join('|'),
        comment: pendingAnnotationComment.trim() || 'Draft annotation',
      });
    }

    previewAnnotations.sort((a, b) => a.start - b.start);

    const segments: Array<{ key: string; text: string; annotation?: EssayAnnotation; isPending?: boolean }> = [];
    let cursor = 0;

    previewAnnotations.forEach((annotation) => {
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
        isPending: annotation.id === 'pending-preview',
      });

      cursor = annotation.end;
    });

    if (cursor < content.length) {
      segments.push({
        key: 'tail',
        text: content.slice(cursor),
      });
    }

    return segments.map((segment) =>
      segment.annotation ? (
        <span
          key={segment.key}
          role="button"
          tabIndex={0}
          className={cn(
            'rounded px-0.5 cursor-pointer',
            segment.isPending ? 'bg-amber-200 ring-1 ring-amber-400' : 'bg-amber-100/70',
          )}
          onClick={() => {
            if (!segment.isPending && annotationComposerSubmission) {
              openComposerAnnotationEditor(annotationComposerSubmission.id, segment.annotation);
            }
          }}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !segment.isPending && annotationComposerSubmission) {
              event.preventDefault();
              openComposerAnnotationEditor(annotationComposerSubmission.id, segment.annotation);
            }
          }}
        >
          {segment.text}
          <span
            className={cn(
              'ml-1 inline-flex items-center rounded-full border px-2 py-0.5 align-middle text-[10px] font-medium shadow-sm',
              segment.isPending
                ? 'border-primary/30 bg-background text-primary'
                : 'border-slate-200 bg-background text-slate-700',
            )}
          >
            [{parseAnnotationTypes(segment.annotation.type).join(', ')}]
          </span>
        </span>
      ) : (
        <span key={segment.key}>{segment.text}</span>
      ),
    );
  };

  const getDeadlineStatus = (deadline: string | null) => {
    if (!deadline) return null;
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const daysRemaining = differenceInDays(deadlineDate, now);

    if (daysRemaining < 0) {
      return { text: 'Overdue', className: 'text-red-500 bg-red-500/10' };
    } else if (daysRemaining <= 3) {
      return { text: `${daysRemaining}d left`, className: 'text-yellow-500 bg-yellow-500/10' };
    } else {
      return { text: format(deadlineDate, 'MMM d'), className: 'text-muted-foreground bg-muted' };
    }
  };

  const getUniqueStudents = (): Student[] => {
    const studentMap = new Map<string, Student>();
    
    // Add students who have submitted
    submissions.forEach(sub => {
      if (sub.students && !studentMap.has(sub.students.id)) {
        studentMap.set(sub.students.id, {
          id: sub.students.id,
          full_name: sub.students.full_name,
          student_id: sub.students.student_id,
        });
      }
    });
    
    // Add all section students
    sectionStudents.forEach(student => {
      if (!studentMap.has(student.id)) {
        studentMap.set(student.id, student);
      }
    });
    
    return Array.from(studentMap.values()).sort((a, b) => a.full_name.localeCompare(b.full_name));
  };

  const getFilteredStudents = () => {
    const students = getUniqueStudents();
    if (!studentSearch.trim()) return students;
    
    const search = studentSearch.toLowerCase().trim();
    return students.filter(s => 
      s.full_name.toLowerCase().includes(search) ||
      s.student_id.toLowerCase().includes(search)
    );
  };

  const submissionHasTeacherReview = (submission: CASubmission) =>
    !!submission.feedback || getSubmissionAnnotations(submission.id).length > 0;

  const composerContent = annotationComposerSubmission?.content
    ? getSubmissionPlainText(annotationComposerSubmission.content)
    : '';
  const composerCurrentDraft = annotationComposerSubmission
    ? getCurrentSentenceDraft(annotationComposerSubmission.id)
    : null;
  const composerAnnotations = annotationComposerSubmission
    ? getSubmissionAnnotationsForSubmit(annotationComposerSubmission.id)
    : [];
  const composerSummary = annotationComposerSubmission
    ? getFeedbackSummary(annotationComposerSubmission.id)
    : [];
  const composerPreviewAnnotation = getComposerPreviewAnnotation();
  const composerStep = getComposerStep();

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">CA Projects</h1>
            <p className="text-muted-foreground">Manage CA projects and review student submissions</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Project
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingProject ? 'Edit Project' : 'Create Project'}</DialogTitle>
                <DialogDescription>
                  {editingProject ? 'Update project details and deadlines' : 'Create a new CA project with stage deadlines'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Section *</Label>
                  <Select value={formSectionId} onValueChange={setFormSectionId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a section" />
                    </SelectTrigger>
                    <SelectContent>
                      {sections.map((section) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.name} {section.section_number && `(${section.section_number})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Project title" />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Project description" />
                </div>
                
                {/* Stage Deadlines */}
                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <CalendarIcon className="h-4 w-4" />
                    Stage Deadlines
                  </Label>
                  <div className="grid grid-cols-2 gap-4">
                    {/* Ideas Deadline */}
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Ideas & Description</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formDeadlineIdeas && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formDeadlineIdeas ? format(formDeadlineIdeas, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={formDeadlineIdeas} onSelect={setFormDeadlineIdeas} initialFocus className="pointer-events-auto" />
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    {/* First Draft Deadline */}
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">First Draft</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formDeadlineFirstDraft && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formDeadlineFirstDraft ? format(formDeadlineFirstDraft, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={formDeadlineFirstDraft} onSelect={setFormDeadlineFirstDraft} initialFocus className="pointer-events-auto" />
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    {/* Second Draft Deadline */}
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Second Draft</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formDeadlineSecondDraft && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formDeadlineSecondDraft ? format(formDeadlineSecondDraft, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={formDeadlineSecondDraft} onSelect={setFormDeadlineSecondDraft} initialFocus className="pointer-events-auto" />
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    {/* Final Draft Deadline */}
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Final Draft</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formDeadlineFinalDraft && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formDeadlineFinalDraft ? format(formDeadlineFinalDraft, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={formDeadlineFinalDraft} onSelect={setFormDeadlineFinalDraft} initialFocus className="pointer-events-auto" />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                </div>
                
                <Button onClick={editingProject ? handleUpdateProject : handleCreateProject} className="w-full">
                  {editingProject ? 'Update Project' : 'Create Project'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Single hidden file input at page level */}
        <input
          type="file"
          accept=".pdf"
          ref={fileInputRef}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUploadPDF(file);
            e.target.value = '';
          }}
        />

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Project List */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Your Projects</h2>
            {projects.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No projects yet</p>
                </CardContent>
              </Card>
            ) : (
              projects.map((project) => (
                <Card 
                  key={project.id} 
                  className={`cursor-pointer transition-colors ${selectedProject?.id === project.id ? 'border-primary' : 'hover:border-primary/50'}`}
                  onClick={() => selectProject(project)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{project.title}</CardTitle>
                        <CardDescription>
                          {project.sections?.name} {project.sections?.section_number && `(${project.sections.section_number})`}
                        </CardDescription>
                      </div>
                      {project.pdf_url && (
                        <Badge variant="secondary">
                          <FileText className="mr-1 h-3 w-3" /> PDF
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {project.description && <p className="text-sm text-muted-foreground mb-3">{project.description}</p>}
                    
                    {/* Deadline badges */}
                    {(project.deadline_ideas || project.deadline_first_draft || project.deadline_second_draft || project.deadline_final_draft) && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {stages.map(stage => {
                          const deadline = stage.value === 'ideas' ? project.deadline_ideas :
                            stage.value === 'first_draft' ? project.deadline_first_draft :
                            stage.value === 'second_draft' ? project.deadline_second_draft :
                            project.deadline_final_draft;
                          const status = getDeadlineStatus(deadline);
                          if (!status) return null;
                          return (
                            <Badge key={stage.value} variant="outline" className={cn("text-xs", status.className)}>
                              {stage.label.split(' ')[0]}: {status.text}
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                    
                    <div className="flex gap-2 flex-wrap">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setUploadTargetProjectId(project.id);
                          fileInputRef.current?.click(); 
                        }}
                        disabled={uploadingProjectId === project.id}
                      >
                        {uploadingProjectId === project.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                        Upload PDF
                      </Button>
                      {project.pdf_url && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={async (e) => { 
                            e.stopPropagation(); 
                            const signedUrl = await getSignedPdfUrl(project.pdf_url!);
                            if (signedUrl) {
                              window.open(signedUrl, '_blank');
                            } else {
                              toast.error('Failed to access PDF');
                            }
                          }}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          View PDF
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); openEditProject(project); }}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); handleDeleteProject(project.id); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Submissions Section */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">
              {selectedProject ? `Submissions: ${selectedProject.title}` : 'Select a Project'}
            </h2>

            {!selectedProject ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Select a project to view submissions</p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Student Progress Overview - Trigger Button */}
                <Button 
                  variant="outline" 
                  className="w-full justify-between h-auto py-4 px-6 border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-all group"
                  onClick={() => setProgressDialogOpen(true)}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                      <Users className="h-5 w-5 text-primary" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-foreground">Student Progress Overview</p>
                      <p className="text-sm text-muted-foreground">{getUniqueStudents().length} students enrolled</p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </Button>

                {/* Student Progress Overview Dialog */}
                <Dialog open={progressDialogOpen} onOpenChange={setProgressDialogOpen}>
                  <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2 text-xl">
                        <Users className="h-5 w-5 text-primary" />
                        Student Progress Overview
                      </DialogTitle>
                      <DialogDescription>
                        Track submission status for {selectedProject?.title}
                      </DialogDescription>
                    </DialogHeader>
                    
                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by name or student ID..."
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    
                    {/* Progress Table */}
                    <div className="flex-1 overflow-y-auto border rounded-lg">
                      <Table>
                        <TableHeader className="sticky top-0 bg-background">
                          <TableRow>
                            <TableHead className="min-w-[200px]">Student</TableHead>
                            <TableHead className="min-w-[100px]">ID</TableHead>
                            {stages.map(s => (
                              <TableHead key={s.value} className="text-center min-w-[80px]">
                                {s.label.split(' ')[0]}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {getFilteredStudents().map(student => (
                            <TableRow 
                              key={student.id}
                              className="cursor-pointer hover:bg-muted/50"
                              onClick={() => setSelectedStudentProgress(student)}
                            >
                              <TableCell className="font-medium">{student.full_name}</TableCell>
                              <TableCell className="text-muted-foreground">{student.student_id}</TableCell>
                              {stages.map(s => {
                                const sub = submissions.find(sub => 
                                  sub.student_id === student.id && sub.stage === s.value
                                );
                                return (
                                  <TableCell key={s.value} className="text-center">
                                    {sub ? (
                                      sub.feedback ? 
                                        <CheckCircle className="h-4 w-4 text-green-500 mx-auto" /> : 
                                        <Clock className="h-4 w-4 text-yellow-500 mx-auto" />
                                    ) : (
                                      <span className="text-muted-foreground">—</span>
                                    )}
                                  </TableCell>
                                );
                              })}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      
                      {getFilteredStudents().length === 0 && (
                        <div className="py-12 text-center text-muted-foreground">
                          <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>No students found matching "{studentSearch}"</p>
                        </div>
                      )}
                    </div>
                    
                    {/* Legend */}
                    <div className="flex gap-6 pt-3 border-t text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" /> Reviewed
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-yellow-500" /> Pending Review
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">—</span> Not Submitted
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>

                {/* Individual Student Progress Dialog */}
                <Dialog 
                  open={!!selectedStudentProgress} 
                  onOpenChange={(open) => !open && setSelectedStudentProgress(null)}
                >
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>{selectedStudentProgress?.full_name}</DialogTitle>
                      <DialogDescription>ID: {selectedStudentProgress?.student_id}</DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-3">
                      {stages.map(stage => {
                        const sub = submissions.find(s => 
                          s.student_id === selectedStudentProgress?.id && s.stage === stage.value
                        );
                        return (
                          <div key={stage.value} className="flex items-center justify-between p-3 border rounded-lg">
                            <span className="font-medium">{stage.label}</span>
                            {sub ? (
                              <Badge variant={submissionHasTeacherReview(sub) ? 'default' : 'secondary'}>
                                {submissionHasTeacherReview(sub) ? 'Reviewed' : 'Pending'}
                              </Badge>
                            ) : (
                              <Badge variant="outline">Not Submitted</Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </DialogContent>
                </Dialog>

                {/* Submissions by Stage */}
                {submissions.length === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">No submissions yet</p>
                    </CardContent>
                  </Card>
                ) : (
                  <Tabs defaultValue="ideas" className="w-full">
                    <TabsList className="grid w-full grid-cols-4">
                      {stages.map((stage) => (
                        <TabsTrigger key={stage.value} value={stage.value}>
                          {stage.label.split(' ')[0]}
                        </TabsTrigger>
                      ))}
                    </TabsList>

                    {stages.map((stage) => {
                      const stageSubmissions = submissions.filter(s => s.stage === stage.value);
                      
                      return (
                        <TabsContent key={stage.value} value={stage.value} className="space-y-4 mt-4">
                          {stageSubmissions.length === 0 ? (
                            <Card>
                              <CardContent className="py-8 text-center text-muted-foreground">
                                No submissions for {stage.label}
                              </CardContent>
                            </Card>
                          ) : (
                            stageSubmissions.map((submission) => (
                              <Card key={submission.id}>
                                <CardHeader className="pb-2">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <CardTitle className="text-base">{submission.students?.full_name}</CardTitle>
                                      <CardDescription>ID: {submission.students?.student_id}</CardDescription>
                                    </div>
                                    <Badge variant={submissionHasTeacherReview(submission) ? 'default' : 'secondary'}>
                                      {submissionHasTeacherReview(submission) ? 'Reviewed' : 'Pending'}
                                    </Badge>
                                  </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                  {submission.content && (
                                    renderAnnotatedEssayEnhanced({
                                      ...submission,
                                      content: getSubmissionPlainText(submission.content),
                                    })
                                  )}
                                  {submission.feedback && (
                                    <div className="bg-primary/5 p-3 rounded text-sm border border-primary/20">
                                      <p className="font-medium mb-1 text-primary">Your Feedback:</p>
                                      <p>{submission.feedback}</p>
                                    </div>
                                  )}
                                  <Button variant="outline" size="sm" onClick={() => openFeedback(submission)}>
                                    <MessageSquare className="h-4 w-4 mr-2" />
                                    {submission.feedback ? 'Edit Feedback' : 'Add Feedback'}
                                  </Button>
                                </CardContent>
                              </Card>
                            ))
                          )}
                        </TabsContent>
                      );
                    })}
                  </Tabs>
                )}
              </>
            )}
          </div>
        </div>

        {/* Feedback Dialog */}
        <Dialog open={feedbackDialogOpen} onOpenChange={setFeedbackDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Provide Feedback</DialogTitle>
              <DialogDescription>
                Give feedback to {selectedSubmission?.students?.full_name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Feedback</Label>
                <Textarea 
                  value={feedbackText} 
                  onChange={(e) => setFeedbackText(e.target.value)} 
                  placeholder="Enter your feedback..."
                  rows={5}
                />
              </div>
              <Button onClick={handleProvideFeedback} className="w-full">
                Save Feedback
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={annotationComposerOpen} onOpenChange={(open) => !open && clearSelectionDraft()}>
          <DialogContent className="h-[94vh] max-w-[98vw] overflow-hidden border-0 bg-[#f8fafc] p-4 shadow-2xl sm:p-6">
            <DialogHeader>
              <DialogTitle>Add Inline Feedback</DialogTitle>
              <DialogDescription>
                A guided grading workspace inspired by modern document commenting tools.
              </DialogDescription>
            </DialogHeader>
            <div className="grid h-full gap-5 xl:grid-cols-[minmax(0,65%)_minmax(0,35%)]">
              <div className="min-h-0 rounded-[28px] border bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-foreground">Student Work</p>
                    <p className="text-sm text-muted-foreground">
                      Hover to preview, click a sentence to start feedback, and use the floating toolbar for quick actions.
                    </p>
                  </div>
                  <Badge variant="outline" className="rounded-full px-3 py-1">
                    {annotationComposerSubmission?.students?.full_name || 'Submission'}
                  </Badge>
                </div>
                <div
                  ref={(node) => {
                    if (annotationComposerSubmission) {
                      essayRefs.current[annotationComposerSubmission.id] = node;
                    }
                  }}
                  className="h-[74vh] overflow-y-auto rounded-[24px] bg-slate-50 p-6"
                >
                  <InlineEditor
                    content={composerContent}
                    annotations={composerAnnotations}
                    selectedSentenceId={selectedSentence?.id || selectedSentenceId}
                    previousSentenceId={previousSentenceId}
                    selectedTypes={selectedCodes}
                    onSentenceSelect={handleComposerSentenceSelect}
                    onQuickType={togglePendingAnnotationType}
                    onEditAnnotation={(annotation) => {
                      if (annotationComposerSubmission) {
                        openComposerAnnotationEditor(annotationComposerSubmission.id, annotation);
                      }
                    }}
                    onDeleteAnnotation={(annotationId) => {
                      if (annotationComposerSubmission) {
                        deleteAnnotation(annotationComposerSubmission.id, annotationId);
                        if (composerCurrentDraft?.annotationId === annotationId) {
                          resetPendingSelection();
                        }
                      }
                    }}
                  />
                </div>
              </div>

              <FeedbackPanel
                selectedText={selectedSentence?.text || composerCurrentDraft?.text || ''}
                selectedTypes={selectedCodes}
                comment={comment}
                previewAnnotation={composerPreviewAnnotation}
                totalErrors={composerAnnotations.length}
                errorBreakdown={composerSummary}
                isEditing={!!composerCurrentDraft?.annotationId}
                canApply={!!selectedSentence && selectedCodes.length > 0 && !!comment.trim()}
                canSubmit={!!annotationComposerSubmission && canSubmitInlineFeedback(annotationComposerSubmission.id)}
                saving={savingAnnotationsFor === annotationComposerSubmission?.id}
                step={composerStep}
                onToggleType={togglePendingAnnotationType}
                onCommentChange={updatePendingAnnotationComment}
                onSuggestCorrection={suggestCorrection}
                onApply={applyAnnotation}
                onSubmit={() => {
                  if (annotationComposerSubmission) {
                    handleSubmitInlineFeedback(annotationComposerSubmission.id);
                  }
                }}
                onDelete={composerCurrentDraft?.annotationId ? handleComposerDeleteAnnotation : undefined}
              />
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingAnnotation} onOpenChange={(open) => !open && setEditingAnnotation(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Annotation</DialogTitle>
              <DialogDescription>Update the feedback type or comment for this highlight.</DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label>Abbreviation Type</Label>
                <Select value={editingAnnotationTypes[0] ?? annotationTypeOptions[0].value} onValueChange={(value) => setEditingAnnotationTypes([value])}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {annotationTypeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.value} → {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Comment</Label>
                <Input
                  value={editingAnnotationComment}
                  onChange={(event) => setEditingAnnotationComment(event.target.value)}
                  placeholder="Add comment"
                />
              </div>
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    if (editingAnnotation) {
                      deleteAnnotation(editingAnnotation.submissionId, editingAnnotation.annotation.id);
                    }
                    setEditingAnnotation(null);
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
                <Button type="button" onClick={updateAnnotation}>
                  Save Changes
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default CAProjects;
