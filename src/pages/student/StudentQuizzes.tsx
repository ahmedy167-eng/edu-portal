import { useState, useEffect } from 'react';
import { useStudentAuth } from '@/hooks/useStudentAuth';
import { useStudentApi } from '@/hooks/useStudentApi';
import { StudentLayout } from '@/components/student/StudentLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
 import { ClipboardList, CheckCircle, XCircle, ArrowLeft, Loader2, Trophy, Lightbulb } from 'lucide-react';
 import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  is_active: boolean;
  duration_minutes: number | null;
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
  correct_answer?: string;
}

interface QuizSubmission {
  id: string;
  question_id: string;
  selected_answer: string;
  is_correct: boolean;
}

 interface QuizResult {
   question_id: string;
   question_text: string;
   reading_passage: string | null;
   option_a: string;
   option_b: string;
   option_c: string;
   option_d: string;
   selected_answer: string | null;
   correct_answer: string;
   is_correct: boolean;
   explanation: string | null;
 }
 
interface QuizResultsData {
   complete: boolean;
   totalQuestions: number;
   correctCount?: number;
   incorrectCount?: number;
   scorePercentage?: number;
   answeredCount?: number;
   results?: QuizResult[];
   message?: string;
 }

const QUIZ_DURATION_MARKER = '|||DURATION:';

const cleanQuizDescription = (description: string | null) => {
  if (!description) return '';
  return description.split(QUIZ_DURATION_MARKER)[0].trim();
};
 
const StudentQuizzes = () => {
  const { student } = useStudentAuth();
  const { getData, performAction } = useStudentApi();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, QuizSubmission>>({});
  const [currentAnswers, setCurrentAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
   const [showResults, setShowResults] = useState(false);
   const [quizResults, setQuizResults] = useState<QuizResultsData | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerActive, setTimerActive] = useState(false);

  const shuffleArray = <T,>(items: T[]) => {
    const nextItems = [...items];
    for (let index = nextItems.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [nextItems[index], nextItems[swapIndex]] = [nextItems[swapIndex], nextItems[index]];
    }
    return nextItems;
  };

  useEffect(() => {
    fetchQuizzes();
  }, [student]);

  const getQuizDurationMinutes = (quiz: Quiz) => {
    if (quiz.description && quiz.description.includes(QUIZ_DURATION_MARKER)) {
      const parts = quiz.description.split(QUIZ_DURATION_MARKER);
      return parseInt(parts[1], 10) || 30;
    }

    return quiz.duration_minutes || 30;
  };

  // Timer effect
  useEffect(() => {
    if (!timerActive || timeRemaining <= 0) {
      setTimerActive(false);
      return;
    }

    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          setTimerActive(false);
          toast.error('Time is up!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerActive, timeRemaining]);

  const fetchQuizzes = async () => {
    if (!student?.section_id) {
      setLoading(false);
      return;
    }

    const { data, error } = await getData<Quiz[]>('quizzes');

    if (error) {
      toast.error('Failed to load quizzes');
    } else {
      setQuizzes(data || []);
    }
    setLoading(false);
  };

  const fetchQuizDetails = async (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setLoading(true);

    // Fetch questions
    const { data: questionsData, error: questionsError } = await getData<QuizQuestion[]>('quiz_questions', { quizId: quiz.id });

    if (questionsError) {
      toast.error('Failed to load quiz questions');
      setLoading(false);
      return;
    }

    setQuestions(shuffleArray(questionsData || []));

    // Fetch existing submissions
    if (student) {
      const { data: submissionsData } = await getData<QuizSubmission[]>('quiz_submissions');

      const submissionsMap: Record<string, QuizSubmission> = {};
      const answersMap: Record<string, string> = {};
      const questionIds = new Set((questionsData || []).map(q => q.id));
      submissionsData?.forEach(sub => {
        if (questionIds.has(sub.question_id)) {
          submissionsMap[sub.question_id] = sub;
          answersMap[sub.question_id] = sub.selected_answer;
        }
      });
      setSubmissions(submissionsMap);
      setCurrentAnswers(answersMap);
    }

    const durationMinutes = getQuizDurationMinutes(quiz);

    // Initialize and start timer
    setTimeRemaining(durationMinutes * 60);
    setTimerActive(true);
    setLoading(false);
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    setCurrentAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const handleSubmitQuiz = async () => {
    if (!student || !selectedQuiz) return;

    const unansweredQuestions = questions.filter((question) => !currentAnswers[question.id]);
    if (unansweredQuestions.length > 0) {
      toast.error('Please answer all questions before submitting the quiz');
      return;
    }

    const pendingQuestions = questions.filter((question) => !submissions[question.id]);
    if (pendingQuestions.length === 0) {
      await handleViewResults();
      return;
    }

    setSubmitting(true);

    try {
      const nextSubmissions: Record<string, QuizSubmission> = { ...submissions };

      for (const question of pendingQuestions) {
        const { data, error } = await performAction<QuizSubmission>('submit_quiz', {
          questionId: question.id,
          selectedAnswer: currentAnswers[question.id],
          isCorrect: false,
        });

        if (error || !data) {
          throw error || new Error('Failed to submit quiz');
        }

        nextSubmissions[question.id] = data;
      }

      setSubmissions(nextSubmissions);
      toast.success('Quiz submitted successfully');
      await handleViewResults();
    } catch (error) {
      console.error('Error submitting quiz:', error);
      toast.error('Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const goBack = () => {
    setSelectedQuiz(null);
    setQuestions([]);
    setSubmissions({});
    setCurrentAnswers({});
     setShowResults(false);
     setQuizResults(null);
     setTimerActive(false);
     setTimeRemaining(0);
  };
 
  // Check if all questions are answered locally and whether the full quiz is already submitted
  const answeredQuestionsCount = questions.filter((question) => !!currentAnswers[question.id]).length;
  const allQuestionsAnswered = questions.length > 0 && questions.every(q => !!currentAnswers[q.id]);
  const quizAlreadySubmitted = questions.length > 0 && questions.every(q => !!submissions[q.id]);
 
   const handleViewResults = async () => {
     if (!selectedQuiz) return;
     
     setLoadingResults(true);
     const { data, error } = await getData<QuizResultsData>('quiz_results', { quizId: selectedQuiz.id });
     
     if (error) {
       toast.error('Failed to load results');
       setLoadingResults(false);
       return;
     }
     
     if (data && data.complete) {
       setQuizResults(data);
       setShowResults(true);
     } else {
       toast.error(data?.message || 'Complete all questions first');
     }
     setLoadingResults(false);
   };
 
   const getOptionLabel = (answer: string, question: QuizResult) => {
     switch (answer) {
       case 'A': return question.option_a;
       case 'B': return question.option_b;
       case 'C': return question.option_c;
       case 'D': return question.option_d;
       default: return '';
     }
   };

   const formatTime = (seconds: number): string => {
     const hours = Math.floor(seconds / 3600);
     const minutes = Math.floor((seconds % 3600) / 60);
     const secs = seconds % 60;
     
     if (hours > 0) {
       return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
     }
     return `${minutes}:${secs.toString().padStart(2, '0')}`;
   };

   const getTimerColor = () => {
     if (!selectedQuiz) return 'text-green-500';
     
     const durationMinutes = getQuizDurationMinutes(selectedQuiz);
     
     const totalSeconds = durationMinutes * 60;
     const percentage = (timeRemaining / totalSeconds) * 100;
     
     if (percentage <= 25) return 'text-red-500';
     if (percentage <= 50) return 'text-yellow-500';
     return 'text-green-500';
   };

  if (loading && !selectedQuiz) {
    return (
      <StudentLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </StudentLayout>
    );
  }

   // Quiz Results View
  if (selectedQuiz) {
     if (showResults && quizResults) {
       return (
         <StudentLayout>
           <div className="p-6 md:p-8">
             <Button variant="ghost" onClick={() => setShowResults(false)} className="mb-4">
               <ArrowLeft className="mr-2 h-4 w-4" />
               Back to Questions
             </Button>
 
             {/* Score Summary Card */}
             <Card className="mb-6 border-primary/20">
               <CardHeader className="text-center pb-4">
                 <div className="mx-auto mb-4 p-4 bg-primary/10 rounded-full w-fit">
                   <Trophy className="h-8 w-8 text-primary" />
                 </div>
                 <CardTitle className="text-2xl">Quiz Complete!</CardTitle>
                 <CardDescription>{selectedQuiz.title}</CardDescription>
               </CardHeader>
               <CardContent className="space-y-4">
                 <div className="text-center">
                   <p className="text-4xl font-bold text-primary mb-2">
                     {quizResults.correctCount}/{quizResults.totalQuestions}
                   </p>
                   <p className="text-muted-foreground">
                     Score: {quizResults.scorePercentage}%
                   </p>
                 </div>
                 <Progress value={quizResults.scorePercentage} className="h-3" />
                 <div className="flex justify-center gap-6 pt-2">
                   <div className="text-center">
                     <div className="flex items-center gap-1 text-green-600">
                       <CheckCircle className="h-4 w-4" />
                       <span className="font-semibold">{quizResults.correctCount}</span>
                     </div>
                     <p className="text-xs text-muted-foreground">Correct</p>
                   </div>
                   <div className="text-center">
                     <div className="flex items-center gap-1 text-red-600">
                       <XCircle className="h-4 w-4" />
                       <span className="font-semibold">{quizResults.incorrectCount}</span>
                     </div>
                     <p className="text-xs text-muted-foreground">Incorrect</p>
                   </div>
                 </div>
               </CardContent>
             </Card>
 
             {/* Question Results */}
             <div className="space-y-4">
               <h2 className="text-lg font-semibold">Question Review</h2>
               {quizResults.results?.map((result, index) => (
                 <Card key={result.question_id} className={result.is_correct ? 'border-green-200' : 'border-red-200'}>
                   <CardHeader className="pb-3">
                     <div className="flex items-start justify-between">
                       <CardTitle className="text-base">Question {index + 1}</CardTitle>
                       <Badge variant={result.is_correct ? 'default' : 'destructive'}>
                         {result.is_correct ? (
                           <><CheckCircle className="w-3 h-3 mr-1" /> Correct</>
                         ) : (
                           <><XCircle className="w-3 h-3 mr-1" /> Incorrect</>
                         )}
                       </Badge>
                     </div>
                   </CardHeader>
                   <CardContent className="space-y-4">
                     {result.reading_passage && (
                       <div className="bg-muted/50 p-4 rounded-lg">
                         <p className="text-sm font-medium mb-2">Reading Passage:</p>
                         <p className="text-sm whitespace-pre-wrap">{result.reading_passage}</p>
                       </div>
                     )}
 
                     <p className="font-medium">{result.question_text}</p>
 
                     <div className="space-y-2">
                       {['A', 'B', 'C', 'D'].map((option) => {
                         const isSelected = result.selected_answer === option;
                         const isCorrect = result.correct_answer === option;
                         let className = 'p-3 rounded-lg border text-sm flex items-center justify-between';
                         
                         if (isCorrect) {
                           className += ' bg-green-50 border-green-300 dark:bg-green-950/30 dark:border-green-700';
                         } else if (isSelected && !isCorrect) {
                           className += ' bg-red-50 border-red-300 dark:bg-red-950/30 dark:border-red-700';
                         } else {
                           className += ' bg-muted/30 border-border';
                         }
                         
                         return (
                           <div key={option} className={className}>
                             <span>
                               <span className="font-semibold mr-2">{option}.</span>
                               {getOptionLabel(option, result)}
                             </span>
                             <div className="flex items-center gap-2">
                               {isSelected && (
                                 <Badge variant="outline" className="text-xs">Your answer</Badge>
                               )}
                               {isCorrect && (
                                 <CheckCircle className="h-4 w-4 text-green-600" />
                               )}
                             </div>
                           </div>
                         );
                       })}
                     </div>
 
                     {/* Explanation for incorrect answers */}
                     {!result.is_correct && result.explanation && (
                       <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                         <div className="flex items-start gap-2">
                           <Lightbulb className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                           <div>
                             <p className="text-sm font-medium text-amber-800 dark:text-amber-200 mb-1">Explanation</p>
                             <p className="text-sm text-amber-700 dark:text-amber-300">{result.explanation}</p>
                           </div>
                         </div>
                       </div>
                     )}
                   </CardContent>
                 </Card>
               ))}
             </div>
 
             <div className="mt-6">
               <Button onClick={goBack} variant="outline" className="w-full">
                 <ArrowLeft className="mr-2 h-4 w-4" />
                 Back to Quizzes
               </Button>
             </div>
           </div>
         </StudentLayout>
       );
     }
 
     // Quiz Questions View
    return (
      <StudentLayout>
        <div className="p-6 md:p-8">
          <Button variant="ghost" onClick={goBack} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Quizzes
          </Button>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">{selectedQuiz.title}</h1>
            {cleanQuizDescription(selectedQuiz.description) && (
              <p className="text-muted-foreground mt-1">{cleanQuizDescription(selectedQuiz.description)}</p>
            )}
          </div>

          {/* Timer Card */}
          {timerActive && (
            <Card className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`text-3xl font-bold ${getTimerColor()}`}>
                      {formatTime(timeRemaining)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <p>Time Remaining</p>
                    </div>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    <p>Total: {formatTime(getQuizDurationMinutes(selectedQuiz) * 60)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : questions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No questions in this quiz yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
               {quizAlreadySubmitted && (
                 <Card className="border-primary/50 bg-primary/5">
                   <CardContent className="flex flex-col items-center justify-center py-6">
                     <CheckCircle className="mb-2 h-8 w-8 text-primary" />
                     <p className="mb-1 text-lg font-semibold">Quiz already submitted</p>
                     <p className="mb-4 text-sm text-muted-foreground">Your answers are locked. Open the results whenever you are ready.</p>
                     <Button onClick={handleViewResults} disabled={loadingResults} size="lg">
                       {loadingResults ? (
                         <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Results...</>
                       ) : (
                         <><Trophy className="mr-2 h-4 w-4" /> View Results</>
                       )}
                     </Button>
                   </CardContent>
                 </Card>
               )}
 
              {questions.map((question, index) => {
                const submission = submissions[question.id];
                const hasSubmitted = !!submission;

                return (
                  <Card key={question.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg">Question {index + 1}</CardTitle>
                        {hasSubmitted && (
                          <Badge variant={submission.is_correct ? 'default' : 'destructive'}>
                            {submission.is_correct ? (
                              <><CheckCircle className="w-3 h-3 mr-1" /> Correct</>
                            ) : (
                              <><XCircle className="w-3 h-3 mr-1" /> Incorrect</>
                            )}
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {question.reading_passage && (
                        <div className="bg-muted/50 p-4 rounded-lg">
                          <p className="text-sm font-medium mb-2">Reading Passage:</p>
                          <p className="text-sm whitespace-pre-wrap">{question.reading_passage}</p>
                        </div>
                      )}

                      <p className="font-medium">{question.question_text}</p>

                      <RadioGroup
                        value={currentAnswers[question.id] || submission?.selected_answer || ''}
                        onValueChange={(value) => handleAnswerChange(question.id, value)}
                        disabled={quizAlreadySubmitted}
                      >
                        {[
                          { value: 'A', label: question.option_a },
                          { value: 'B', label: question.option_b },
                          { value: 'C', label: question.option_c },
                          { value: 'D', label: question.option_d },
                        ].map((option) => (
                          <div key={option.value} className="flex items-center space-x-2">
                            <RadioGroupItem value={option.value} id={`${question.id}-${option.value}`} />
                            <Label htmlFor={`${question.id}-${option.value}`}>
                              {option.value}. {option.label}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>

                      {!quizAlreadySubmitted && (
                        <p className="text-sm text-muted-foreground">
                          Choose an answer here. Your final submission happens once at the end of the quiz.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}

              {!quizAlreadySubmitted && (
                <Card className="border-primary/50 bg-primary/5 shadow-sm">
                  <CardContent className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-primary" />
                        <p className="text-lg font-semibold">Final Quiz Submission</p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Answer all questions, then submit once to grade the full quiz and generate your score.
                      </p>
                      <p className="text-sm font-medium text-foreground">
                        {answeredQuestionsCount} of {questions.length} questions answered
                      </p>
                    </div>
                    <Button onClick={handleSubmitQuiz} disabled={submitting || !allQuestionsAnswered} size="lg" className="min-w-[220px]">
                      {submitting ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting Quiz...</>
                      ) : allQuestionsAnswered ? (
                        <><Trophy className="mr-2 h-4 w-4" /> Submit Quiz</>
                      ) : (
                        <>Answer All Questions First</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </StudentLayout>
    );
  }

  // Quiz List View
  return (
    <StudentLayout>
      <div className="p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Quizzes</h1>
          <p className="text-muted-foreground">Practice and test your knowledge</p>
        </div>

        {quizzes.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No quizzes available yet</p>
              <p className="text-sm text-muted-foreground">Check back later for new quizzes</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => (
              <Card key={quiz.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => fetchQuizDetails(quiz)}>
                <CardHeader>
                  <CardTitle className="text-lg">{quiz.title}</CardTitle>
                  {cleanQuizDescription(quiz.description) && (
                    <CardDescription>{cleanQuizDescription(quiz.description)}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full">
                    Start Quiz
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudentLayout>
  );
};

export default StudentQuizzes;
