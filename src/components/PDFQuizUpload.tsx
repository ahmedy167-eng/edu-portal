import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Upload, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import * as pdfjsLib from 'pdfjs-dist';
import { supabase } from '@/integrations/supabase/client';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface PDFQuizQuestion {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  explanation?: string;
}

interface PDFQuizUploadProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: Array<{ id: string; name: string }>;
  onSuccess: () => void;
}

export function PDFQuizUpload({ open, onOpenChange, sections, onSuccess }: PDFQuizUploadProps) {
  const [quizTitle, setQuizTitle] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [parsedQuestions, setParsedQuestions] = useState<PDFQuizQuestion[]>([]);
  const [step, setStep] = useState<'upload' | 'preview' | 'success'>('upload');

  const parsePDFQuestions = async (file: File): Promise<PDFQuizQuestion[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      // Better text extraction
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join('')
        .replace(/\s+/g, ' ');
      fullText += pageText + '\n\n';
    }

    // Parse questions from text
    // Expected format:
    // Q1: Question text?
    // A) Answer A B) Answer B C) Answer C D) Answer D
    // Answer: A
    // Explanation: explanation text (optional)

    const questions: PDFQuizQuestion[] = [];
    
    // Split by question numbers - more flexible pattern
    const questionPattern = /Q\s*\d+\s*[:.]?\s*([^Q]*?)(?=Q\s*\d+|$)/gis;
    let match;
    
    while ((match = questionPattern.exec(fullText)) !== null) {
      const blockText = match[1].trim();
      if (!blockText) continue;

      // Split into lines for processing
      const lines = blockText.split('\n')
        .map(l => l.trim())
        .filter(l => l && l.length > 0);

      if (lines.length < 2) continue;

      // First line is usually the question
      let questionText = lines[0];
      
      // Remove any leading markers and clean up
      questionText = questionText.replace(/^Question\s*[:.]?\s*/i, '').trim();
      
      // Ensure it ends with ?
      if (!questionText.endsWith('?')) {
        questionText += '?';
      }

      // Find all options - look across all remaining lines
      const fullBlockText = lines.slice(1).join(' ');
      
      const optionAMatch = fullBlockText.match(/[A\s]\s*\)\s*([^B]*?)(?=[B\s]\s*\)|$)/i);
      const optionBMatch = fullBlockText.match(/[B\s]\s*\)\s*([^C]*?)(?=[C\s]\s*\)|$)/i);
      const optionCMatch = fullBlockText.match(/[C\s]\s*\)\s*([^D]*?)(?=[D\s]\s*\)|$)/i);
      const optionDMatch = fullBlockText.match(/[D\s]\s*\)\s*([^A]*?)(?=Answer|Explain|$)/i);

      // Find the correct answer - look for "Answer: X" pattern
      const answerPatterns = [
        /Answer\s*[:.]?\s*([A-D])/i,
        /Correct\s*(?:Answer)?\s*[:.]?\s*([A-D])/i,
        /^\s*([A-D])\s*$/m, // Just a letter on its own line
      ];
      
      let correctAnswer = 'A';
      for (const pattern of answerPatterns) {
        const answerMatch = fullBlockText.match(pattern);
        if (answerMatch) {
          correctAnswer = answerMatch[1].toUpperCase();
          break;
        }
      }

      // Find explanation
      const explanationMatch = fullBlockText.match(/(?:Explanation|Exp|Note)\s*[:.]?\s*(.+?)(?=$)/i);
      const explanation = explanationMatch ? explanationMatch[1].trim() : '';

      // Validate we have all options
      if (optionAMatch && optionBMatch && optionCMatch && optionDMatch) {
        const cleanOption = (text: string | undefined) => 
          (text || '')
            .replace(/^[A-D]\s*[):.]\s*/i, '')
            .trim()
            .replace(/\s+/g, ' ')
            .substring(0, 500); // Limit length

        questions.push({
          question: questionText,
          optionA: cleanOption(optionAMatch[1]),
          optionB: cleanOption(optionBMatch[1]),
          optionC: cleanOption(optionCMatch[1]),
          optionD: cleanOption(optionDMatch[1]),
          correctAnswer: correctAnswer,
          explanation: explanation || undefined,
        });
      }
    }

    return questions;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
    } else {
      toast.error('Please select a PDF file');
    }
  };

  const handleParseAndPreview = async () => {
    if (!file || !quizTitle.trim()) {
      toast.error('Please select a file and enter quiz title');
      return;
    }

    setLoading(true);
    setProgress(0);
    try {
      setProgress(30);
      const questions = await parsePDFQuestions(file);
      setProgress(70);

      if (questions.length === 0) {
        toast.error('No questions found. Please ensure PDF follows the format: Q1: Question? A) Answer A) B) Answer B) ... Answer: A');
        setLoading(false);
        return;
      }

      setParsedQuestions(questions);
      setProgress(100);
      setStep('preview');
    } catch (error) {
      console.error('Failed to parse PDF:', error);
      toast.error('Failed to parse PDF. Check format and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateQuizFromPDF = async () => {
    if (!quizTitle.trim() || !sectionId || !parsedQuestions.length) {
      toast.error('Please complete all steps');
      return;
    }

    setLoading(true);
    try {
      const { user } = (await supabase.auth.getUser()).data;
      if (!user) {
        toast.error('Please log in');
        return;
      }

      // Create quiz
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .insert({
          user_id: user.id,
          section_id: sectionId,
          title: quizTitle.trim(),
          description: `Created from PDF | ${parsedQuestions.length} questions`,
          is_active: true,
        })
        .select()
        .single();

      if (quizError || !quizData) {
        toast.error('Failed to create quiz');
        return;
      }

      // Add questions
      const questionsToInsert = parsedQuestions.map(q => ({
        quiz_id: quizData.id,
        question_text: q.question,
        option_a: q.optionA,
        option_b: q.optionB,
        option_c: q.optionC,
        option_d: q.optionD,
        correct_answer: q.correctAnswer,
        explanation: q.explanation || null,
      }));

      const { error: questionsError } = await supabase
        .from('quiz_questions')
        .insert(questionsToInsert);

      if (questionsError) {
        toast.error('Failed to add questions');
        return;
      }

      toast.success(`Quiz created with ${parsedQuestions.length} questions!`);
      setStep('success');
      setTimeout(() => {
        resetForm();
        onOpenChange(false);
        onSuccess();
      }, 2000);
    } catch (error) {
      console.error('Error creating quiz:', error);
      toast.error('Failed to create quiz');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setQuizTitle('');
    setSectionId('');
    setFile(null);
    setParsedQuestions([]);
    setProgress(0);
    setStep('upload');
  };

  const handleClose = () => {
    if (step === 'success' || !loading) {
      resetForm();
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Create Quiz from PDF
          </DialogTitle>
          <DialogDescription>
            Upload a PDF with quiz questions to automatically create a quiz
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="quiz-title">Quiz Title</Label>
              <Input
                id="quiz-title"
                placeholder="Enter quiz title"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="section-select">Section</Label>
              <Select value={sectionId} onValueChange={setSectionId} disabled={loading}>
                <SelectTrigger id="section-select">
                  <SelectValue placeholder="Select a section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((sec) => (
                    <SelectItem key={sec.id} value={sec.id}>
                      {sec.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pdf-upload">Upload PDF</Label>
              <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                <Input
                  id="pdf-upload"
                  type="file"
                  accept=".pdf"
                  onChange={handleFileChange}
                  disabled={loading}
                  className="hidden"
                />
                <label htmlFor="pdf-upload" className="cursor-pointer">
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      {file ? file.name : 'Click to select PDF or drag and drop'}
                    </span>
                  </div>
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                PDF should contain questions in format: Q1: Question? A) Option A B) Option B ... Answer: A [Optional] Explanation: text
              </p>
            </div>

            <div className="pt-4 space-y-3">
              {loading && <Progress value={progress} className="h-2" />}
              <Button
                onClick={handleParseAndPreview}
                disabled={!file || !quizTitle.trim() || loading}
                className="w-full"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                {loading ? 'Parsing PDF...' : 'Parse & Preview'}
              </Button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 py-4">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-700 dark:text-blue-300">
                  <p className="font-semibold">Found {parsedQuestions.length} questions</p>
                  <p>Verify the preview below before creating the quiz.</p>
                </div>
              </div>
            </div>

            <div className="space-y-3 max-h-[400px] overflow-y-auto">
              {parsedQuestions.slice(0, 5).map((q, idx) => (
                <div key={idx} className="border rounded-lg p-3 space-y-2 text-sm">
                  <p className="font-medium">Q{idx + 1}: {q.question}</p>
                  <div className="grid gap-1 text-xs text-muted-foreground">
                    <p>A) {q.optionA}</p>
                    <p>B) {q.optionB}</p>
                    <p>C) {q.optionC}</p>
                    <p>D) {q.optionD}</p>
                  </div>
                  <p className="text-xs font-semibold text-green-600 dark:text-green-400">
                    Answer: {q.correctAnswer}
                  </p>
                </div>
              ))}
              {parsedQuestions.length > 5 && (
                <div className="text-center py-2 text-xs text-muted-foreground">
                  ... and {parsedQuestions.length - 5} more questions
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setStep('upload')}
                className="flex-1"
                disabled={loading}
              >
                Back
              </Button>
              <Button
                onClick={handleCreateQuizFromPDF}
                disabled={loading}
                className="flex-1"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Create Quiz
              </Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <div className="space-y-4 py-8 text-center">
            <div className="flex justify-center">
              <div className="bg-green-100 dark:bg-green-900/20 rounded-full p-4">
                <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-lg">Quiz Created Successfully!</h3>
              <p className="text-sm text-muted-foreground">
                {parsedQuestions.length} questions have been added to your quiz.
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
