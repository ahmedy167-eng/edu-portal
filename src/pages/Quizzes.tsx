import { useState, useEffect, ReactNode } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
 import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
 import { Plus, Trash2, Edit, ClipboardList, Loader2, CheckCircle, HelpCircle, BookOpen, Users, BarChart3, XCircle, ChevronDown, ChevronUp, Upload, Brain, Sparkles, Settings2, Target, Trophy, Wand2, FileText, Clock3, SlidersHorizontal } from 'lucide-react';
 import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
 import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { PDFQuizUpload } from '@/components/PDFQuizUpload';

interface Section {
  id: string;
  name: string;
  section_number: string | null;
}

interface SectionStudentCount {
  section_id: string;
  count: number;
}

interface Quiz {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  is_active: boolean;
  duration_minutes: number | null;
  created_at: string;
  sections?: Section;
}

interface QuizQuestion {
  id: string;
  quiz_id: string;
  question_text: string;
  reading_passage: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
   explanation: string | null;
 }
 
interface StudentQuizSubmission {
   student_id: string;
   student_name: string;
   student_number: string;
   total_questions: number;
   correct_answers: number;
   incorrect_answers: number;
   score_percentage: number;
   submitted_at: string;
   answers: {
     question_id: string;
     question_text: string;
     selected_answer: string;
     correct_answer: string;
     is_correct: boolean;
   }[];
}

const QUIZ_DURATION_MARKER = '|||DURATION:';

const cleanQuizDescription = (description: string | null) => {
  if (!description) return '';
  return description.split(QUIZ_DURATION_MARKER)[0].trim();
};

const encodeQuizDescription = (description: string, durationMinutes: number) => {
  const cleanDescription = cleanQuizDescription(description);
  return `${cleanDescription}${QUIZ_DURATION_MARKER}${durationMinutes}`;
};

type QuizType = 'Practice' | 'Exam' | 'Challenge' | 'Adaptive';
type QuizDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Mixed';
type SkillFocus = 'Vocabulary' | 'Grammar' | 'Reading' | 'Writing' | 'Speaking';
type QuizSource = 'Manual' | 'PDF' | 'AI Topic' | 'Previous Quiz';
type AttemptsAllowed = '1' | '3' | 'Unlimited';
type StudentTarget = 'All Students' | 'Weak Students' | 'Custom Group';
type FeedbackType = 'Score Only' | 'Basic Feedback' | 'AI Detailed Feedback';
type LearningOutcome = 'Vocabulary Mastery' | 'Grammar Accuracy' | 'Reading Comprehension';

const skillFocusOptions: SkillFocus[] = ['Vocabulary', 'Grammar', 'Reading', 'Writing', 'Speaking'];
const quizTypeOptions: QuizType[] = ['Practice', 'Exam', 'Challenge', 'Adaptive'];
const difficultyOptions: QuizDifficulty[] = ['Easy', 'Medium', 'Hard', 'Mixed'];
const quizSourceOptions: QuizSource[] = ['Manual', 'PDF', 'AI Topic', 'Previous Quiz'];
const attemptsOptions: AttemptsAllowed[] = ['1', '3', 'Unlimited'];
const targetOptions: StudentTarget[] = ['All Students', 'Weak Students', 'Custom Group'];
const feedbackOptions: FeedbackType[] = ['Score Only', 'Basic Feedback', 'AI Detailed Feedback'];
const learningOutcomeOptions: LearningOutcome[] = ['Vocabulary Mastery', 'Grammar Accuracy', 'Reading Comprehension'];

function QuizBuilderSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="border-border/70 bg-card/95 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="mt-1">{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

const Quizzes = () => {
  const { user } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [sectionStudentCounts, setSectionStudentCounts] = useState<Record<string, number>>({});
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formSectionId, setFormSectionId] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formQuizType, setFormQuizType] = useState<QuizType>('Practice');
  const [formDifficulty, setFormDifficulty] = useState<QuizDifficulty>('Medium');
  const [formSkillFocus, setFormSkillFocus] = useState<SkillFocus[]>(['Reading']);
  const [formGenerateWithAi, setFormGenerateWithAi] = useState(true);
  const [formAiTopic, setFormAiTopic] = useState('');
  const [formAiQuestionCount, setFormAiQuestionCount] = useState('10');
  const [formAiDifficulty, setFormAiDifficulty] = useState<QuizDifficulty>('Mixed');
  const [formQuizSource, setFormQuizSource] = useState<QuizSource>('AI Topic');
  const [formTimeLimit, setFormTimeLimit] = useState('20');
  const [formAttemptsAllowed, setFormAttemptsAllowed] = useState<AttemptsAllowed>('3');
  const [formShuffleQuestions, setFormShuffleQuestions] = useState(true);
  const [formShuffleAnswers, setFormShuffleAnswers] = useState(true);
  const [formTargetSelection, setFormTargetSelection] = useState<StudentTarget>('All Students');
  const [formFeedbackType, setFormFeedbackType] = useState<FeedbackType>('AI Detailed Feedback');
  const [formLearningOutcome, setFormLearningOutcome] = useState<LearningOutcome>('Reading Comprehension');
  const [formRewardXp, setFormRewardXp] = useState(true);
  const [formRewardLeaderboard, setFormRewardLeaderboard] = useState(false);
  const [formRewardBadges, setFormRewardBadges] = useState(true);
  const [formTeacherNotes, setFormTeacherNotes] = useState('');
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);

  // Question form states
  const [questionText, setQuestionText] = useState('');
  const [readingPassage, setReadingPassage] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
   const [explanation, setExplanation] = useState('');
 
   // Results view states
   const [resultsDialogOpen, setResultsDialogOpen] = useState(false);
   const [resultsLoading, setResultsLoading] = useState(false);
   const [studentResults, setStudentResults] = useState<StudentQuizSubmission[]>([]);
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  const buildQuizPayload = () => {
    const durationMinutes = Math.max(1, parseInt(formTimeLimit, 10) || 30);

    return {
      user_id: user?.id,
      section_id: formSectionId,
      title: formTitle.trim(),
      description: encodeQuizDescription(formDescription, durationMinutes),
      is_active: formIsActive,
      duration_minutes: durationMinutes,
    };
  };

  const buildLegacyQuizPayload = () => {
    const fullPayload = buildQuizPayload();

    return {
      user_id: fullPayload.user_id,
      section_id: fullPayload.section_id,
      title: fullPayload.title,
      description: fullPayload.description,
      is_active: fullPayload.is_active,
    };
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;

    const { data: sectionsData } = await supabase
      .from('sections')
      .select('id, name, section_number')
      .eq('user_id', user.id);
    setSections(sectionsData || []);

    // Fetch student counts per section
    const sectionIds = (sectionsData || []).map(s => s.id);
    if (sectionIds.length > 0) {
      const { data: studentsData } = await supabase
        .from('students')
        .select('section_id')
        .in('section_id', sectionIds);
      
      const counts: Record<string, number> = {};
      (studentsData || []).forEach(student => {
        if (student.section_id) {
          counts[student.section_id] = (counts[student.section_id] || 0) + 1;
        }
      });
      setSectionStudentCounts(counts);
    }

    const { data: quizzesData, error } = await supabase
      .from('quizzes')
      .select('*, sections(id, name, section_number)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Failed to load quizzes');
    } else {
      setQuizzes(quizzesData || []);
    }
    setLoading(false);
  };

  const fetchQuestions = async (quizId: string) => {
    const { data, error } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('quiz_id', quizId)
      .order('created_at', { ascending: true });

    if (error) {
      toast.error('Failed to load questions');
    } else {
       setQuestions((data || []).map(q => ({ ...q, explanation: q.explanation || null })));
    }
  };

   const fetchQuizResults = async (quizId: string) => {
     setResultsLoading(true);
     
     // Fetch all questions for this quiz
     const { data: questionsData } = await supabase
       .from('quiz_questions')
       .select('id, question_text, correct_answer')
       .eq('quiz_id', quizId);
     
     if (!questionsData || questionsData.length === 0) {
       setStudentResults([]);
       setResultsLoading(false);
       return;
     }
     
     const questionIds = questionsData.map(q => q.id);
     
     // Fetch all submissions for these questions
     const { data: submissionsData } = await supabase
       .from('quiz_submissions')
       .select('student_id, question_id, selected_answer, is_correct, submitted_at')
       .in('question_id', questionIds);
     
     if (!submissionsData || submissionsData.length === 0) {
       setStudentResults([]);
       setResultsLoading(false);
       return;
     }
     
     // Get unique student IDs
     const studentIds = [...new Set(submissionsData.map(s => s.student_id))];
     
     // Fetch student details
     const { data: studentsData } = await supabase
       .from('students')
       .select('id, full_name, student_id')
       .in('id', studentIds);
     
     const studentsMap = new Map(studentsData?.map(s => [s.id, s]) || []);
     const questionsMap = new Map(questionsData.map(q => [q.id, q]));
     
     // Group submissions by student
     const studentSubmissions = new Map<string, typeof submissionsData>();
     submissionsData.forEach(sub => {
       const existing = studentSubmissions.get(sub.student_id) || [];
       existing.push(sub);
       studentSubmissions.set(sub.student_id, existing);
     });
     
     // Build results
     const results: StudentQuizSubmission[] = [];
     studentSubmissions.forEach((subs, studentId) => {
       const student = studentsMap.get(studentId);
       if (!student) return;
       
       const correctCount = subs.filter(s => s.is_correct).length;
       const latestSubmission = subs.reduce((latest, s) => 
         new Date(s.submitted_at) > new Date(latest.submitted_at) ? s : latest
       , subs[0]);
       
       results.push({
         student_id: studentId,
         student_name: student.full_name,
         student_number: student.student_id,
         total_questions: questionsData.length,
         correct_answers: correctCount,
         incorrect_answers: subs.length - correctCount,
         score_percentage: Math.round((correctCount / questionsData.length) * 100),
         submitted_at: latestSubmission.submitted_at,
         answers: subs.map(s => {
           const question = questionsMap.get(s.question_id);
           return {
             question_id: s.question_id,
             question_text: question?.question_text || '',
             selected_answer: s.selected_answer,
             correct_answer: question?.correct_answer || '',
             is_correct: s.is_correct
           };
         })
       });
     });
     
     // Sort by score descending
     results.sort((a, b) => b.score_percentage - a.score_percentage);
     
     setStudentResults(results);
     setResultsLoading(false);
   };
 
   const openResultsDialog = (quiz: Quiz) => {
     setSelectedQuiz(quiz);
     setResultsDialogOpen(true);
     fetchQuizResults(quiz.id);
   };
 
  const handleCreateQuiz = async () => {
    if (!user || !formTitle.trim() || !formSectionId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const quizPayload = buildQuizPayload();
    const legacyQuizPayload = buildLegacyQuizPayload();

    let { error } = await supabase
      .from('quizzes')
      .insert({
        user_id: user.id,
        ...quizPayload,
      });

    if (error) {
      ({ error } = await supabase
        .from('quizzes')
        .insert({
          ...legacyQuizPayload,
        }));
    }

    if (error) {
      toast.error(error.message || 'Failed to create quiz');
    } else {
      toast.success('Quiz created successfully');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleUpdateQuiz = async () => {
    if (!editingQuiz || !formTitle.trim() || !formSectionId) {
      toast.error('Please fill in all required fields');
      return;
    }

    const quizPayload = buildQuizPayload();
    const legacyQuizPayload = buildLegacyQuizPayload();

    let { error } = await supabase
      .from('quizzes')
      .update(quizPayload)
      .eq('id', editingQuiz.id);

    if (error) {
      ({ error } = await supabase
        .from('quizzes')
        .update(legacyQuizPayload)
        .eq('id', editingQuiz.id));
    }

    if (error) {
      toast.error(error.message || 'Failed to update quiz');
    } else {
      toast.success('Quiz updated successfully');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    if (!confirm('Are you sure you want to delete this quiz?')) return;

    const { error } = await supabase
      .from('quizzes')
      .delete()
      .eq('id', quizId);

    if (error) {
      toast.error('Failed to delete quiz');
    } else {
      toast.success('Quiz deleted');
      if (selectedQuiz?.id === quizId) {
        setSelectedQuiz(null);
        setQuestions([]);
      }
      fetchData();
    }
  };

  const handleCreateQuestion = async () => {
    if (!selectedQuiz || !questionText.trim() || !optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim() || !correctAnswer) {
      toast.error('Please fill in all required fields');
      return;
    }

    const { error } = await supabase
      .from('quiz_questions')
      .insert({
        quiz_id: selectedQuiz.id,
        question_text: questionText.trim(),
        reading_passage: readingPassage.trim() || null,
        option_a: optionA.trim(),
        option_b: optionB.trim(),
        option_c: optionC.trim(),
        option_d: optionD.trim(),
        correct_answer: correctAnswer,
         explanation: explanation.trim() || null,
      });

    if (error) {
      toast.error('Failed to create question');
    } else {
      toast.success('Question added');
      resetQuestionForm();
      setQuestionDialogOpen(false);
      fetchQuestions(selectedQuiz.id);
    }
  };

  const handleUpdateQuestion = async () => {
    if (!editingQuestion || !questionText.trim() || !optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim() || !correctAnswer) {
      toast.error('Please fill in all required fields');
      return;
    }

    const { error } = await supabase
      .from('quiz_questions')
      .update({
        question_text: questionText.trim(),
        reading_passage: readingPassage.trim() || null,
        option_a: optionA.trim(),
        option_b: optionB.trim(),
        option_c: optionC.trim(),
        option_d: optionD.trim(),
        correct_answer: correctAnswer,
         explanation: explanation.trim() || null,
      })
      .eq('id', editingQuestion.id);

    if (error) {
      toast.error('Failed to update question');
    } else {
      toast.success('Question updated');
      resetQuestionForm();
      setQuestionDialogOpen(false);
      fetchQuestions(selectedQuiz!.id);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;

    const { error } = await supabase
      .from('quiz_questions')
      .delete()
      .eq('id', questionId);

    if (error) {
      toast.error('Failed to delete question');
    } else {
      toast.success('Question deleted');
      fetchQuestions(selectedQuiz!.id);
    }
  };

  const resetForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormSectionId('');
    setFormIsActive(true);
    setFormQuizType('Practice');
    setFormDifficulty('Medium');
    setFormSkillFocus(['Reading']);
    setFormGenerateWithAi(true);
    setFormAiTopic('');
    setFormAiQuestionCount('10');
    setFormAiDifficulty('Mixed');
    setFormQuizSource('AI Topic');
    setFormTimeLimit('20');
    setFormAttemptsAllowed('3');
    setFormShuffleQuestions(true);
    setFormShuffleAnswers(true);
    setFormTargetSelection('All Students');
    setFormFeedbackType('AI Detailed Feedback');
    setFormLearningOutcome('Reading Comprehension');
    setFormRewardXp(true);
    setFormRewardLeaderboard(false);
    setFormRewardBadges(true);
    setFormTeacherNotes('');
    setEditingQuiz(null);
  };

  const resetQuestionForm = () => {
    setQuestionText('');
    setReadingPassage('');
    setOptionA('');
    setOptionB('');
    setOptionC('');
    setOptionD('');
    setCorrectAnswer('');
    setEditingQuestion(null);
     setExplanation('');
  };

  const openEditQuiz = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setFormTitle(quiz.title);
    setFormDescription(cleanQuizDescription(quiz.description));
    setFormSectionId(quiz.section_id);
    setFormIsActive(quiz.is_active);
    setFormQuizType('Practice');
    setFormDifficulty('Medium');
    setFormSkillFocus(['Reading']);
    setFormGenerateWithAi(false);
    setFormAiTopic('');
    setFormAiQuestionCount('10');
    setFormAiDifficulty('Mixed');
    setFormQuizSource('Manual');
    setFormTimeLimit(String(quiz.duration_minutes || 30));
    setFormAttemptsAllowed('3');
    setFormShuffleQuestions(true);
    setFormShuffleAnswers(true);
    setFormTargetSelection('All Students');
    setFormFeedbackType('Basic Feedback');
    setFormLearningOutcome('Reading Comprehension');
    setFormRewardXp(true);
    setFormRewardLeaderboard(false);
    setFormRewardBadges(true);
    setFormTeacherNotes('');
    setDialogOpen(true);
  };

  const openEditQuestion = (question: QuizQuestion) => {
    setEditingQuestion(question);
    setQuestionText(question.question_text);
    setReadingPassage(question.reading_passage || '');
    setOptionA(question.option_a);
    setOptionB(question.option_b);
    setOptionC(question.option_c);
    setOptionD(question.option_d);
    setCorrectAnswer(question.correct_answer);
     setExplanation(question.explanation || '');
    setQuestionDialogOpen(true);
  };

  const selectQuiz = (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    fetchQuestions(quiz.id);
  };

  const toggleSkillFocus = (skill: SkillFocus) => {
    setFormSkillFocus((current) =>
      current.includes(skill) ? current.filter((item) => item !== skill) : [...current, skill]
    );
  };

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
      <div className="p-6 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <ClipboardList className="h-6 w-6 text-primary" />
              </div>
              Quizzes
            </h1>
            <p className="text-muted-foreground">Create and manage quizzes for your students</p>
          </div>
          
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button size="lg" className="shadow-sm">
                <Plus className="mr-2 h-5 w-5" />
                Create Quiz
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[92vh] overflow-y-auto border-border/70 bg-background/95 shadow-2xl backdrop-blur sm:max-w-5xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-2xl">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  {editingQuiz ? 'Edit Intelligent Quiz' : 'Create Intelligent Quiz'}
                </DialogTitle>
                <DialogDescription>
                  Build an AI-powered quiz experience for EduPortal with adaptive settings, learning targets, and engagement controls.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5 pt-4">
                <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
                  <div className="space-y-5">
                    <QuizBuilderSection
                      icon={FileText}
                      title="Basic Information"
                      description="Define the core identity of this quiz and where it belongs."
                    >
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Section or Class *</Label>
                          <Select value={formSectionId} onValueChange={setFormSectionId}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a section" />
                            </SelectTrigger>
                            <SelectContent>
                              {sections.map((section) => (
                                <SelectItem key={section.id} value={section.id}>
                                  {section.name} {section.section_number && `(${section.section_number})`} - {sectionStudentCounts[section.id] || 0} students
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Quiz title *</Label>
                          <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Example: Unit 4 Reading Sprint" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea
                          value={formDescription}
                          onChange={(e) => setFormDescription(e.target.value)}
                          placeholder="Give students context, expectations, or success criteria."
                          rows={4}
                        />
                      </div>
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={Settings2}
                      title="Quiz Settings"
                      description="Set the instructional mode, difficulty profile, and skill emphasis."
                    >
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        <div className="space-y-2">
                          <Label>Quiz type</Label>
                          <Select value={formQuizType} onValueChange={(value: QuizType) => setFormQuizType(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {quizTypeOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Difficulty</Label>
                          <Select value={formDifficulty} onValueChange={(value: QuizDifficulty) => setFormDifficulty(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {difficultyOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Source</Label>
                          <Select value={formQuizSource} onValueChange={(value: QuizSource) => setFormQuizSource(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {quizSourceOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Skill focus</Label>
                        <div className="flex flex-wrap gap-2">
                          {skillFocusOptions.map((skill) => (
                            <Button
                              key={skill}
                              type="button"
                              variant={formSkillFocus.includes(skill) ? 'default' : 'outline'}
                              className="rounded-full"
                              onClick={() => toggleSkillFocus(skill)}
                            >
                              {skill}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={Brain}
                      title="AI Features"
                      description="Turn on AI generation for intelligent topic-based quiz drafting."
                    >
                      <div className="flex items-center justify-between rounded-2xl border bg-muted/30 px-4 py-3">
                        <div>
                          <p className="font-medium text-foreground">Generate with AI</p>
                          <p className="text-sm text-muted-foreground">Let EduPortal prepare a structured first draft.</p>
                        </div>
                        <Switch checked={formGenerateWithAi} onCheckedChange={setFormGenerateWithAi} />
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Quiz source</Label>
                          <Select value={formQuizSource} onValueChange={(value: QuizSource) => setFormQuizSource(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {quizSourceOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="rounded-2xl border border-dashed bg-background px-4 py-3 text-sm text-muted-foreground">
                          {formQuizSource === 'AI Topic' && 'Ideal for generating a fresh quiz from a teaching objective or topic.'}
                          {formQuizSource === 'PDF' && 'Use uploaded material as the content source, then refine questions manually.'}
                          {formQuizSource === 'Manual' && 'Build every question yourself with full control over the quiz structure.'}
                          {formQuizSource === 'Previous Quiz' && 'Reuse a past quiz pattern and refresh it with new prompts or content.'}
                        </div>
                      </div>
                      {formGenerateWithAi && (
                        <div className="grid gap-4 rounded-2xl border border-primary/15 bg-primary/5 p-4 md:grid-cols-3">
                          <div className="space-y-2 md:col-span-3">
                            <Label>Topic or prompt</Label>
                            <Input
                              value={formAiTopic}
                              onChange={(e) => setFormAiTopic(e.target.value)}
                              placeholder="Example: Identifying tone and inference in short reading passages"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Number of questions</Label>
                            <Input
                              type="number"
                              min="1"
                              max="50"
                              value={formAiQuestionCount}
                              onChange={(e) => setFormAiQuestionCount(e.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>AI difficulty</Label>
                            <Select value={formAiDifficulty} onValueChange={(value: QuizDifficulty) => setFormAiDifficulty(value)}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {difficultyOptions.map((option) => (
                                  <SelectItem key={option} value={option}>{option}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="rounded-2xl border bg-background px-4 py-3 text-sm text-muted-foreground">
                            AI will balance question structure, pacing, and skill coverage before you fine-tune.
                          </div>
                        </div>
                      )}
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={SlidersHorizontal}
                      title="Control Settings"
                      description="Define pacing, attempts, and randomized delivery."
                    >
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        <div className="space-y-2">
                          <Label>Time limit in minutes</Label>
                          <Input type="number" min="0" value={formTimeLimit} onChange={(e) => setFormTimeLimit(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Attempts allowed</Label>
                          <Select value={formAttemptsAllowed} onValueChange={(value: AttemptsAllowed) => setFormAttemptsAllowed(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {attemptsOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Publish status</Label>
                          <div className="flex items-center justify-between rounded-2xl border bg-muted/30 px-4 py-3">
                            <div>
                              <p className="font-medium text-foreground">{formIsActive ? 'Live for students' : 'Draft mode'}</p>
                              <p className="text-xs text-muted-foreground">Control when learners can access it.</p>
                            </div>
                            <Switch checked={formIsActive} onCheckedChange={setFormIsActive} />
                          </div>
                        </div>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="flex items-center justify-between rounded-2xl border bg-muted/20 px-4 py-3">
                          <div>
                            <p className="font-medium">Shuffle questions</p>
                            <p className="text-xs text-muted-foreground">Randomize question order per attempt.</p>
                          </div>
                          <Switch checked={formShuffleQuestions} onCheckedChange={setFormShuffleQuestions} />
                        </div>
                        <div className="flex items-center justify-between rounded-2xl border bg-muted/20 px-4 py-3">
                          <div>
                            <p className="font-medium">Shuffle answers</p>
                            <p className="text-xs text-muted-foreground">Randomize answer choices to reduce patterning.</p>
                          </div>
                          <Switch checked={formShuffleAnswers} onCheckedChange={setFormShuffleAnswers} />
                        </div>
                      </div>
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={Target}
                      title="Intelligence Features"
                      description="Personalize who the quiz targets and what kind of feedback it returns."
                    >
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        <div className="space-y-2">
                          <Label>Target selection</Label>
                          <Select value={formTargetSelection} onValueChange={(value: StudentTarget) => setFormTargetSelection(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {targetOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Feedback type</Label>
                          <Select value={formFeedbackType} onValueChange={(value: FeedbackType) => setFormFeedbackType(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {feedbackOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Learning outcome</Label>
                          <Select value={formLearningOutcome} onValueChange={(value: LearningOutcome) => setFormLearningOutcome(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {learningOutcomeOptions.map((option) => (
                                <SelectItem key={option} value={option}>{option}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={Trophy}
                      title="Engagement"
                      description="Add reward loops to make the experience more motivating."
                    >
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="flex items-center justify-between rounded-2xl border bg-muted/20 px-4 py-3">
                          <div>
                            <p className="font-medium">XP points</p>
                            <p className="text-xs text-muted-foreground">Award progress points for completion.</p>
                          </div>
                          <Switch checked={formRewardXp} onCheckedChange={setFormRewardXp} />
                        </div>
                        <div className="flex items-center justify-between rounded-2xl border bg-muted/20 px-4 py-3">
                          <div>
                            <p className="font-medium">Leaderboard</p>
                            <p className="text-xs text-muted-foreground">Show rank-based competition.</p>
                          </div>
                          <Switch checked={formRewardLeaderboard} onCheckedChange={setFormRewardLeaderboard} />
                        </div>
                        <div className="flex items-center justify-between rounded-2xl border bg-muted/20 px-4 py-3">
                          <div>
                            <p className="font-medium">Badges</p>
                            <p className="text-xs text-muted-foreground">Reward mastery milestones visually.</p>
                          </div>
                          <Switch checked={formRewardBadges} onCheckedChange={setFormRewardBadges} />
                        </div>
                      </div>
                    </QuizBuilderSection>

                    <QuizBuilderSection
                      icon={BookOpen}
                      title="Additional"
                      description="Teacher-only notes and internal planning details."
                    >
                      <div className="space-y-2">
                        <Label>Teacher notes</Label>
                        <Textarea
                          value={formTeacherNotes}
                          onChange={(e) => setFormTeacherNotes(e.target.value)}
                          placeholder="Visible only to teachers. Add reminders, rubric notes, or AI prompt guidance."
                          rows={4}
                        />
                      </div>
                    </QuizBuilderSection>
                  </div>

                  <div className="space-y-5">
                    <Card className="border-primary/15 bg-gradient-to-br from-primary/10 via-background to-background shadow-sm">
                      <CardHeader>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                            <Wand2 className="h-5 w-5" />
                          </div>
                          <div>
                            <CardTitle className="text-base">Intelligent Quiz Preview</CardTitle>
                            <CardDescription>See the learning blueprint before you publish.</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4 text-sm">
                        <div className="rounded-2xl border bg-background/80 p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Audience</p>
                          <p className="mt-2 font-medium text-foreground">
                            {sections.find((section) => section.id === formSectionId)?.name || 'Choose a section'}
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                          <div className="rounded-2xl border bg-background/80 p-4">
                            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Quiz profile</p>
                            <p className="mt-2 font-medium text-foreground">{formQuizType} • {formDifficulty}</p>
                          </div>
                          <div className="rounded-2xl border bg-background/80 p-4">
                            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Feedback</p>
                            <p className="mt-2 font-medium text-foreground">{formFeedbackType}</p>
                          </div>
                          <div className="rounded-2xl border bg-background/80 p-4">
                            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Outcome</p>
                            <p className="mt-2 font-medium text-foreground">{formLearningOutcome}</p>
                          </div>
                        </div>
                        <div className="rounded-2xl border bg-background/80 p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Skill stack</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {formSkillFocus.length > 0 ? formSkillFocus.map((skill) => (
                              <Badge key={skill} variant="secondary" className="rounded-full px-3 py-1">
                                {skill}
                              </Badge>
                            )) : (
                              <span className="text-muted-foreground">Select at least one skill focus</span>
                            )}
                          </div>
                        </div>
                        <div className="rounded-2xl border bg-background/80 p-4">
                          <div className="flex items-center gap-2">
                            <Clock3 className="h-4 w-4 text-primary" />
                            <p className="font-medium text-foreground">Control Summary</p>
                          </div>
                          <ul className="mt-3 space-y-2 text-muted-foreground">
                            <li>Time limit: {formTimeLimit || '0'} minutes</li>
                            <li>Attempts: {formAttemptsAllowed}</li>
                            <li>Shuffle questions: {formShuffleQuestions ? 'On' : 'Off'}</li>
                            <li>Shuffle answers: {formShuffleAnswers ? 'On' : 'Off'}</li>
                          </ul>
                        </div>
                        {formGenerateWithAi && (
                          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                            <p className="font-medium text-foreground">AI drafting enabled</p>
                            <p className="mt-2 text-sm text-muted-foreground">
                              EduPortal will use{formAiTopic ? ` "${formAiTopic}"` : ' your topic prompt'} to generate
                              {` ${formAiQuestionCount || '0'} `}
                              questions at {formAiDifficulty.toLowerCase()} difficulty.
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between gap-4 rounded-2xl border bg-background/95 px-4 py-4 shadow-lg backdrop-blur">
                  <div>
                    <p className="font-medium text-foreground">Premium AI-powered quiz builder</p>
                    <p className="text-sm text-muted-foreground">Create a smarter quiz experience for your students in one step.</p>
                  </div>
                  <Button onClick={editingQuiz ? handleUpdateQuiz : handleCreateQuiz} size="lg" className="min-w-44 shadow-sm">
                    <Sparkles className="mr-2 h-4 w-4" />
                    {editingQuiz ? 'Update Quiz' : 'Create Quiz'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button 
            size="lg" 
            variant="outline" 
            className="shadow-sm"
            onClick={() => setPdfDialogOpen(true)}
          >
            <Upload className="mr-2 h-5 w-5" />
            Upload PDF
          </Button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <ClipboardList className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{quizzes.length}</p>
                  <p className="text-xs text-muted-foreground">Total Quizzes</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-500/10 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{quizzes.filter(q => q.is_active).length}</p>
                  <p className="text-xs text-muted-foreground">Active</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <HelpCircle className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{questions.length}</p>
                  <p className="text-xs text-muted-foreground">Questions</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/10 rounded-lg">
                  <Users className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{sections.length}</p>
                  <p className="text-xs text-muted-foreground">Sections</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-5 items-start">
          {/* Quiz List - Left Panel */}
          <Card className="lg:col-span-2 flex flex-col min-h-[600px]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Your Quizzes</CardTitle>
                <Badge variant="secondary">{quizzes.length} total</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col p-0">
              <ScrollArea className="flex-1 px-6 pb-6">
              {quizzes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 border border-dashed rounded-lg">
                    <div className="p-4 bg-muted rounded-full mb-4">
                      <ClipboardList className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-muted-foreground">No quizzes yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Create your first quiz to get started</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {quizzes.map((quiz) => (
                    <Card 
                      key={quiz.id} 
                      className={`cursor-pointer transition-all hover:shadow-md ${
                        selectedQuiz?.id === quiz.id 
                          ? 'border-primary bg-primary/5 shadow-sm' 
                          : 'hover:border-primary/50'
                      }`}
                      onClick={() => selectQuiz(quiz)}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <CardTitle className="text-base truncate">{quiz.title}</CardTitle>
                            <CardDescription className="text-xs">
                              <span className="flex items-center gap-1">
                                <BookOpen className="h-3 w-3" />
                                {quiz.sections?.name}
                                {quiz.sections?.section_number && ` (${quiz.sections.section_number})`}
                              </span>
                            </CardDescription>
                          </div>
                          <Badge 
                            variant={quiz.is_active ? 'default' : 'secondary'}
                            className={quiz.is_active ? 'bg-green-500/10 text-green-600 border-green-200' : ''}
                          >
                            {quiz.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="flex items-center gap-2 mb-3">
                          <Badge variant="outline" className="text-xs">
                            <Users className="h-3 w-3 mr-1" />
                            {sectionStudentCounts[quiz.section_id] || 0} students
                          </Badge>
                        </div>
                        {cleanQuizDescription(quiz.description) && (
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{cleanQuizDescription(quiz.description)}</p>
                        )}
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="flex-1"
                            onClick={(e) => { e.stopPropagation(); openEditQuiz(quiz); }}
                          >
                            <Edit className="h-3.5 w-3.5 mr-1" />
                            Edit
                          </Button>
                         <Button 
                           variant="outline" 
                           size="sm"
                           onClick={(e) => { e.stopPropagation(); openResultsDialog(quiz); }}
                         >
                           <BarChart3 className="h-3.5 w-3.5" />
                         </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); handleDeleteQuiz(quiz.id); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Questions Panel - Right Side */}
          <Card className="lg:col-span-3 flex flex-col min-h-[600px]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">
                  {selectedQuiz ? selectedQuiz.title : 'Select a Quiz'}
                </CardTitle>
              {selectedQuiz && (
                <Dialog open={questionDialogOpen} onOpenChange={(open) => { setQuestionDialogOpen(open); if (!open) resetQuestionForm(); }}>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Question
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>{editingQuestion ? 'Edit Question' : 'Add New Question'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      <div className="space-y-2">
                        <Label>Reading Passage (Optional)</Label>
                        <Textarea value={readingPassage} onChange={(e) => setReadingPassage(e.target.value)} placeholder="Enter reading comprehension passage..." rows={4} />
                      </div>
                      <div className="space-y-2">
                        <Label>Question *</Label>
                        <Textarea value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="Enter the question..." rows={2} />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Option A *</Label>
                          <Input value={optionA} onChange={(e) => setOptionA(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Option B *</Label>
                          <Input value={optionB} onChange={(e) => setOptionB(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Option C *</Label>
                          <Input value={optionC} onChange={(e) => setOptionC(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label>Option D *</Label>
                          <Input value={optionD} onChange={(e) => setOptionD(e.target.value)} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Correct Answer *</Label>
                        <Select value={correctAnswer} onValueChange={setCorrectAnswer}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select correct answer" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A">A</SelectItem>
                            <SelectItem value="B">B</SelectItem>
                            <SelectItem value="C">C</SelectItem>
                            <SelectItem value="D">D</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                       <div className="space-y-2">
                         <Label>Explanation (Optional)</Label>
                         <Textarea 
                           value={explanation} 
                           onChange={(e) => setExplanation(e.target.value)} 
                           placeholder="Explain why this is the correct answer... (shown to students after they complete the quiz)" 
                           rows={3} 
                         />
                         <p className="text-xs text-muted-foreground">
                           This explanation will be shown to students who answer incorrectly after completing the quiz
                         </p>
                       </div>
                      <Button onClick={editingQuestion ? handleUpdateQuestion : handleCreateQuestion} className="w-full">
                        {editingQuestion ? 'Update Question' : 'Add Question'}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col p-0">
              <ScrollArea className="flex-1 px-6 pb-6">
              {!selectedQuiz ? (
                <div className="flex flex-col items-center justify-center py-20 border border-dashed rounded-lg">
                    <div className="p-4 bg-muted rounded-full mb-4">
                      <HelpCircle className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-muted-foreground">No quiz selected</p>
                    <p className="text-sm text-muted-foreground mt-1">Select a quiz from the left to manage questions</p>
                </div>
              ) : questions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 border border-dashed rounded-lg">
                    <div className="p-4 bg-muted rounded-full mb-4">
                      <Plus className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-muted-foreground">No questions yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Add your first question to this quiz</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {questions.map((question, index) => (
                    <Card key={question.id} className="overflow-hidden">
                      <CardHeader className="pb-3 bg-muted/30">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-semibold text-sm">
                              {index + 1}
                            </div>
                            <span className="font-medium">Question {index + 1}</span>
                          </div>
                          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-200">
                            Answer: {question.correct_answer}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-4">
                        {question.reading_passage && (
                          <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">📖 Reading Passage</p>
                            <p className="text-sm line-clamp-3">{question.reading_passage}</p>
                          </div>
                        )}
                        
                        <p className="font-medium text-foreground">{question.question_text}</p>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {['A', 'B', 'C', 'D'].map((option) => {
                            const optionValue = question[`option_${option.toLowerCase()}` as keyof QuizQuestion] as string;
                            const isCorrect = question.correct_answer === option;
                            return (
                              <div 
                                key={option}
                                className={`p-3 rounded-lg border text-sm ${
                                  isCorrect 
                                    ? 'bg-green-500/10 border-green-300 dark:border-green-700' 
                                    : 'bg-muted/30 border-border'
                                }`}
                              >
                                <span className="font-semibold mr-2">{option}.</span>
                                {optionValue}
                                {isCorrect && <CheckCircle className="inline-block ml-2 h-4 w-4 text-green-500" />}
                              </div>
                            );
                          })}
                        </div>
                        
                        <Separator />
                        
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEditQuestion(question)}>
                            <Edit className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteQuestion(question.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                         
                         {question.explanation && (
                           <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
                             <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-1">💡 Explanation</p>
                             <p className="text-sm text-amber-700 dark:text-amber-300">{question.explanation}</p>
                           </div>
                         )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
         
         {/* Results Dialog */}
         <Dialog open={resultsDialogOpen} onOpenChange={setResultsDialogOpen}>
           <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
             <DialogHeader>
               <DialogTitle className="flex items-center gap-2">
                 <BarChart3 className="h-5 w-5" />
                 Quiz Results: {selectedQuiz?.title}
               </DialogTitle>
               <DialogDescription>
                 Student performance and detailed answers
               </DialogDescription>
             </DialogHeader>
             
             <ScrollArea className="flex-1 -mx-6 px-6">
               {resultsLoading ? (
                 <div className="flex items-center justify-center py-12">
                   <Loader2 className="h-8 w-8 animate-spin text-primary" />
                 </div>
               ) : studentResults.length === 0 ? (
                 <div className="flex flex-col items-center justify-center py-12">
                   <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
                   <p className="text-muted-foreground">No submissions yet</p>
                   <p className="text-sm text-muted-foreground">Students haven't taken this quiz yet</p>
                 </div>
               ) : (
                 <div className="space-y-3">
                   {studentResults.map((result) => (
                     <Collapsible 
                       key={result.student_id}
                       open={expandedStudent === result.student_id}
                       onOpenChange={(open) => setExpandedStudent(open ? result.student_id : null)}
                     >
                       <Card>
                         <CollapsibleTrigger asChild>
                           <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors pb-3">
                             <div className="flex items-center justify-between">
                               <div className="flex items-center gap-3">
                                 <div className="space-y-1">
                                   <CardTitle className="text-base">{result.student_name}</CardTitle>
                                   <CardDescription className="text-xs">ID: {result.student_number}</CardDescription>
                                 </div>
                               </div>
                               <div className="flex items-center gap-4">
                                 <div className="text-right">
                                   <p className="text-lg font-bold text-primary">{result.score_percentage}%</p>
                                   <p className="text-xs text-muted-foreground">
                                     {result.correct_answers}/{result.total_questions} correct
                                   </p>
                                 </div>
                                 <div className="flex items-center gap-2">
                                   <Badge variant="outline" className="bg-green-50 text-green-600 border-green-200">
                                     <CheckCircle className="h-3 w-3 mr-1" />
                                     {result.correct_answers}
                                   </Badge>
                                   <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200">
                                     <XCircle className="h-3 w-3 mr-1" />
                                     {result.incorrect_answers}
                                   </Badge>
                                   {expandedStudent === result.student_id ? (
                                     <ChevronUp className="h-4 w-4 text-muted-foreground" />
                                   ) : (
                                     <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                   )}
                                 </div>
                               </div>
                             </div>
                             <Progress value={result.score_percentage} className="h-2 mt-2" />
                           </CardHeader>
                         </CollapsibleTrigger>
                         <CollapsibleContent>
                           <CardContent className="pt-0">
                             <Separator className="mb-4" />
                             <Table>
                               <TableHeader>
                                 <TableRow>
                                   <TableHead className="w-12">#</TableHead>
                                   <TableHead>Question</TableHead>
                                   <TableHead className="w-24">Selected</TableHead>
                                   <TableHead className="w-24">Correct</TableHead>
                                   <TableHead className="w-20">Result</TableHead>
                                 </TableRow>
                               </TableHeader>
                               <TableBody>
                                 {result.answers.map((answer, idx) => (
                                   <TableRow key={answer.question_id}>
                                     <TableCell className="font-medium">{idx + 1}</TableCell>
                                     <TableCell className="max-w-xs truncate">{answer.question_text}</TableCell>
                                     <TableCell>
                                       <Badge variant="outline">{answer.selected_answer}</Badge>
                                     </TableCell>
                                     <TableCell>
                                       <Badge variant="outline" className="bg-green-50 text-green-600 border-green-200">
                                         {answer.correct_answer}
                                       </Badge>
                                     </TableCell>
                                     <TableCell>
                                       {answer.is_correct ? (
                                         <CheckCircle className="h-5 w-5 text-green-600" />
                                       ) : (
                                         <XCircle className="h-5 w-5 text-red-600" />
                                       )}
                                     </TableCell>
                                   </TableRow>
                                 ))}
                               </TableBody>
                             </Table>
                           </CardContent>
                         </CollapsibleContent>
                       </Card>
                     </Collapsible>
                   ))}
                 </div>
               )}
             </ScrollArea>
           </DialogContent>
         </Dialog>

        <PDFQuizUpload
          open={pdfDialogOpen}
          onOpenChange={setPdfDialogOpen}
          sections={sections}
          onSuccess={() => {
            setPdfDialogOpen(false);
            fetchData();
          }}
        />
      </div>
    </DashboardLayout>
  );
};

export default Quizzes;
