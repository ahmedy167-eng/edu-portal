import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2, Edit, BookOpen, Loader2, CheckCircle, Clock, History } from 'lucide-react';
import { toast } from 'sonner';

interface Student {
  id: string;
  full_name: string;
  student_id: string;
  section_id: string | null;
  section_number: string | null;
}

interface Section {
  id: string;
  name: string;
  section_number: string | null;
}

interface LMSProgress {
  id: string;
  student_id: string;
  unit_name: string;
  points: number;
  is_completed: boolean;
  skill_type: string;
  created_at?: string;
  students?: {
    full_name: string;
    student_id: string;
  };
}

const LMSManagement = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [progress, setProgress] = useState<LMSProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [selectedHistoryStudent, setSelectedHistoryStudent] = useState<Student | null>(null);
  const [filterSectionId, setFilterSectionId] = useState('all');
  
  // Form states
  const [formStudentId, setFormStudentId] = useState('');
  const [formUnitName, setFormUnitName] = useState('');
  const [formPoints, setFormPoints] = useState('0');
  const [formIsCompleted, setFormIsCompleted] = useState(false);
  const [formSkillType, setFormSkillType] = useState('Reading & Writing');
  const [formComments, setFormComments] = useState('');
  const [editingProgress, setEditingProgress] = useState<LMSProgress | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LMSProgress[]>([]);
  const [historySearchQuery, setHistorySearchQuery] = useState('');

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;

    // Fetch sections for filter
    const { data: sectionsData } = await supabase
      .from('sections')
      .select('id, name, section_number')
      .eq('user_id', user.id)
      .order('name');
    setSections(sectionsData || []);

    // Fetch students
    const { data: studentsData } = await supabase
      .from('students')
      .select('id, full_name, student_id, section_id, section_number')
      .eq('user_id', user.id);
    setStudents(studentsData || []);

    // Fetch LMS progress with student info
    const { data: progressData, error } = await supabase
      .from('lms_progress')
      .select('*, students(full_name, student_id)')
      .eq('updated_by', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Failed to load LMS progress');
    } else {
      setProgress(progressData || []);
    }
    setLoading(false);
  };

  // Filter students by section
  const filteredStudents = filterSectionId === 'all'
    ? students
    : students.filter(s => s.section_id === filterSectionId);

  const handleCreate = async () => {
    if (!user || !formStudentId || !formUnitName.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Store skill_type and comments in unit_name with delimiters
    let unitNameWithData = `${formUnitName.trim()}|||SKILL:${formSkillType}`;
    if (formComments.trim()) {
      unitNameWithData = `${unitNameWithData}|||COMMENTS:${formComments.trim()}`;
    }

    const { error } = await supabase
      .from('lms_progress')
      .insert({
        student_id: formStudentId,
        unit_name: unitNameWithData,
        points: parseInt(formPoints) || 0,
        is_completed: formIsCompleted,
        updated_by: user.id,
      });

    if (error) {
      toast.error('Failed to add progress');
    } else {
      toast.success('Progress added successfully');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleUpdate = async () => {
    if (!editingProgress || !formUnitName.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Store skill_type and comments in unit_name with delimiters
    let unitNameWithData = `${formUnitName.trim()}|||SKILL:${formSkillType}`;
    if (formComments.trim()) {
      unitNameWithData = `${unitNameWithData}|||COMMENTS:${formComments.trim()}`;
    }

    const { error } = await supabase
      .from('lms_progress')
      .update({
        unit_name: unitNameWithData,
        points: parseInt(formPoints) || 0,
        is_completed: formIsCompleted,
      })
      .eq('id', editingProgress.id);

    if (error) {
      toast.error('Failed to update progress');
    } else {
      toast.success('Progress updated');
      resetForm();
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this progress entry?')) return;

    const { error } = await supabase
      .from('lms_progress')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Failed to delete');
    } else {
      toast.success('Progress deleted');
      fetchData();
    }
  };

  const resetForm = () => {
    setFormStudentId('');
    setFormUnitName('');
    setFormPoints('0');
    setFormIsCompleted(false);
    setFormSkillType('Reading & Writing');
    setFormComments('');
    setEditingProgress(null);
    setSearchQuery('');
    setSearchResults([]);
  };

  // Search for previous progress records
  const searchPreviousProgress = (query: string) => {
    setSearchQuery(query);
    
    if (query.trim().length === 0) {
      setSearchResults([]);
      return;
    }

    const lowerQuery = query.toLowerCase();
    const results = progress.filter(p => {
      const studentName = p.students?.full_name?.toLowerCase() || '';
      const studentId = p.students?.student_id?.toLowerCase() || '';
      const unitName = p.unit_name.split('|||')[0].toLowerCase();
      
      return (
        studentName.includes(lowerQuery) ||
        studentId.includes(lowerQuery) ||
        unitName.includes(lowerQuery)
      );
    });

    setSearchResults(results);
  };

  // Load a previous record into the form
  const loadPreviousRecord = (prev: LMSProgress) => {
    setFormStudentId(prev.student_id);
    
    const { name, skillType } = extractUnitInfo(prev.unit_name);
    setFormUnitName(name);
    setFormSkillType(skillType);
    setFormPoints(prev.points.toString());
    setFormIsCompleted(prev.is_completed);
    
    // Extract comments if present
    let comments = '';
    if (prev.unit_name.includes('|||COMMENTS:')) {
      const commentParts = prev.unit_name.split('|||COMMENTS:');
      comments = commentParts[1] || '';
    }
    setFormComments(comments);
    
    setSearchQuery('');
    setSearchResults([]);
    setHistoryDialogOpen(false);
  };

  // Get all progress records for a student
  const getStudentProgress = (studentId: string): LMSProgress[] => {
    return progress.filter(p => p.student_id === studentId)
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  };

  // Get students that have progress records
  const getStudentsWithProgress = (): Student[] => {
    const studentsWithProgress = new Set(progress.map(p => p.student_id));
    return students.filter(s => studentsWithProgress.has(s.id))
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  };

  // Helper function to extract unit info for display
  const extractUnitInfo = (unitName: string) => {
    let name = unitName;
    let skillType = 'Reading & Writing';
    
    if (unitName.includes('|||SKILL:')) {
      const skillParts = unitName.split('|||SKILL:');
      name = skillParts[0];
      const skillAndComments = skillParts[1] || '';
      
      if (skillAndComments.includes('|||COMMENTS:')) {
        const commentParts = skillAndComments.split('|||COMMENTS:');
        skillType = commentParts[0] || 'Reading & Writing';
      } else {
        skillType = skillAndComments || 'Reading & Writing';
      }
    }
    
    return { name, skillType };
  };

  const openEdit = (prog: LMSProgress) => {
    setEditingProgress(prog);
    setFormStudentId(prog.student_id);
    
    // Extract unit name, skill type, and comments from stored format
    let displayName = prog.unit_name;
    let skillType = 'Reading & Writing';
    let comments = '';
    
    if (prog.unit_name.includes('|||SKILL:')) {
      const parts = prog.unit_name.split('|||SKILL:');
      displayName = parts[0];
      const skillAndComments = parts[1] || '';
      
      if (skillAndComments.includes('|||COMMENTS:')) {
        const skillParts = skillAndComments.split('|||COMMENTS:');
        skillType = skillParts[0] || 'Reading & Writing';
        comments = skillParts[1] || '';
      } else {
        skillType = skillAndComments || 'Reading & Writing';
      }
    }
    
    setFormUnitName(displayName);
    setFormPoints(prog.points.toString());
    setFormIsCompleted(prog.is_completed);
    setFormSkillType(skillType);
    setFormComments(comments);
    setDialogOpen(true);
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
      <div className="p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">LMS Management</h1>
            <p className="text-muted-foreground">Track and update student learning progress</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={historyDialogOpen} onOpenChange={(open) => {
              setHistoryDialogOpen(open);
              if (!open) {
                setSelectedHistoryStudent(null);
                setHistorySearchQuery('');
              }
            }}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <History className="mr-2 h-4 w-4" />
                  View History
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[82vh]">
                <DialogHeader>
                  <DialogTitle className="text-xl">Student Update History</DialogTitle>
                  <DialogDescription>Search for a student and view or reuse their progress records</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-4 gap-4 h-[500px]">
                  {/* Students Search Panel */}
                  <div className="border rounded-lg flex flex-col bg-slate-50 dark:bg-slate-950">
                    <div className="p-4 border-b bg-white dark:bg-slate-900 shrink-0">
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Find Student</p>
                        <Input
                          placeholder="Type name or ID..."
                          value={historySearchQuery}
                          onChange={(e) => setHistorySearchQuery(e.target.value)}
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                    <ScrollArea className="flex-1">
                      <div className="p-3 space-y-2">
                        {(() => {
                          if (!historySearchQuery.trim()) {
                            return (
                              <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 rounded-lg mb-3 flex items-center justify-center">
                                  <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                  </svg>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Start typing to search</p>
                              </div>
                            );
                          }

                          const allStudents = getStudentsWithProgress();
                          const filtered = allStudents.filter(s =>
                            s.full_name.toLowerCase().includes(historySearchQuery.toLowerCase()) ||
                            s.student_id.toLowerCase().includes(historySearchQuery.toLowerCase())
                          );

                          return filtered.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                              <div className="w-12 h-12 bg-amber-200 dark:bg-amber-900/30 rounded-lg mb-3 flex items-center justify-center">
                                <svg className="w-6 h-6 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400">No students found</p>
                            </div>
                          ) : (
                            filtered.map((student) => {
                              const recordCount = getStudentProgress(student.id).length;
                              return (
                                <button
                                  key={student.id}
                                  onClick={() => {
                                    setSelectedHistoryStudent(student);
                                    setHistorySearchQuery('');
                                  }}
                                  className={`w-full text-left p-3 rounded-lg text-sm transition-all ${
                                    selectedHistoryStudent?.id === student.id
                                      ? 'bg-blue-600 text-white shadow-md'
                                      : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <p className="font-semibold truncate">{student.full_name}</p>
                                  <p className={`text-xs mt-1 ${selectedHistoryStudent?.id === student.id ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'}`}>
                                    {student.student_id}
                                  </p>
                                  <p className={`text-xs mt-1 ${selectedHistoryStudent?.id === student.id ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'}`}>
                                    {recordCount} {recordCount === 1 ? 'record' : 'records'}
                                  </p>
                                </button>
                              );
                            })
                          );
                        })()}
                      </div>
                    </ScrollArea>
                  </div>

                  {/* Records Panel */}
                  <div className="col-span-3 border rounded-lg flex flex-col bg-slate-50 dark:bg-slate-950">
                    <div className="p-4 border-b bg-white dark:bg-slate-900 shrink-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {selectedHistoryStudent
                          ? `${selectedHistoryStudent.full_name}'s Progress Records`
                          : 'Select a student to view records'}
                      </p>
                      {selectedHistoryStudent && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{selectedHistoryStudent.student_id}</p>
                      )}
                    </div>
                    <ScrollArea className="flex-1">
                      <div className="p-4 space-y-2">
                        {selectedHistoryStudent ? (
                          (() => {
                            const records = getStudentProgress(selectedHistoryStudent.id);
                            return records.length === 0 ? (
                              <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 rounded-lg mb-3 flex items-center justify-center">
                                  <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                  </svg>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">No records found</p>
                              </div>
                            ) : (
                              records.map((record) => {
                                const unitInfo = extractUnitInfo(record.unit_name);
                                return (
                                  <div
                                    key={record.id}
                                    className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:shadow-md transition-all"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{unitInfo.name}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{unitInfo.skillType}</p>
                                        <div className="flex items-center gap-2 mt-2">
                                          <span className="inline-block px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded text-xs font-medium">
                                            {record.points} pts
                                          </span>
                                          <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                                            record.is_completed
                                              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                                              : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                                          }`}>
                                            {record.is_completed ? '✓ Completed' : 'Pending'}
                                          </span>
                                        </div>
                                        {record.created_at && (
                                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                                            {new Date(record.created_at).toLocaleDateString('en-US', { 
                                              year: 'numeric', 
                                              month: 'short', 
                                              day: 'numeric' 
                                            })}
                                          </p>
                                        )}
                                      </div>
                                      <button
                                        onClick={() => {
                                          loadPreviousRecord(record);
                                          setDialogOpen(true);
                                        }}
                                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium transition-colors shrink-0"
                                      >
                                        Use
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            );
                          })()
                        ) : (
                          <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 rounded-lg mb-3 flex items-center justify-center">
                              <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400">Select a student from the left to see their records</p>
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Progress
                </Button>
              </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="text-lg">{editingProgress ? 'Edit Progress' : 'Add Progress'}</DialogTitle>
                <DialogDescription className="text-xs">
                  {editingProgress ? 'Update student progress' : 'Record student learning progress'}
                </DialogDescription>
              </DialogHeader>
              <div className="max-h-[70vh] overflow-y-auto">
                {/* Search Previous Data when Adding Progress */}
                {!editingProgress && (
                  <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2">🔍 Search Previous Records</h3>
                    <Input
                      placeholder="Search by student name, ID, or unit name..."
                      value={searchQuery}
                      onChange={(e) => searchPreviousProgress(e.target.value)}
                      className="h-8 text-sm mb-2"
                    />
                    {searchResults.length > 0 && (
                      <div className="space-y-2 max-h-[200px] overflow-y-auto">
                        {searchResults.map((result) => {
                          const unitInfo = extractUnitInfo(result.unit_name);
                          return (
                            <button
                              key={result.id}
                              onClick={() => loadPreviousRecord(result)}
                              className="w-full text-left p-2 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-md border border-amber-200 dark:border-amber-800 transition-colors"
                            >
                              <div className="text-xs">
                                <p className="font-semibold text-amber-900 dark:text-amber-100">
                                  {result.students?.full_name} ({result.students?.student_id})
                                </p>
                                <p className="text-amber-800 dark:text-amber-200">
                                  {unitInfo.name} • {unitInfo.skillType} • {result.points}pts
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {searchQuery && searchResults.length === 0 && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">No matching records found</p>
                    )}
                  </div>
                )}
                
                {/* Previous Data Display when Editing */}
                {editingProgress && (
                  <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2">Current Data</h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-blue-700 dark:text-blue-300 font-medium">Unit Name:</p>
                        <p className="text-blue-900 dark:text-blue-100">{editingProgress.unit_name.split('|||')[0]}</p>
                      </div>
                      <div>
                        <p className="text-blue-700 dark:text-blue-300 font-medium">Skill Type:</p>
                        <p className="text-blue-900 dark:text-blue-100">{extractUnitInfo(editingProgress.unit_name).skillType}</p>
                      </div>
                      <div>
                        <p className="text-blue-700 dark:text-blue-300 font-medium">Points:</p>
                        <p className="text-blue-900 dark:text-blue-100">{editingProgress.points}</p>
                      </div>
                      <div>
                        <p className="text-blue-700 dark:text-blue-300 font-medium">Status:</p>
                        <p className="text-blue-900 dark:text-blue-100">{editingProgress.is_completed ? '✓ Completed' : 'Pending'}</p>
                      </div>
                    </div>
                  </div>
                )}
                
                <div className="space-y-3">
                  {!editingProgress && (
                    <div className="space-y-1.5">
                    <Label className="text-xs">Filter by Section</Label>
                    <Select value={filterSectionId} onValueChange={setFilterSectionId}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px]">
                        <SelectItem value="all">All Sections</SelectItem>
                        {sections.map((section) => (
                          <SelectItem key={section.id} value={section.id}>
                            {section.name} {section.section_number && `(${section.section_number})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs">Skill Type *</Label>
                  <Select value={formSkillType} onValueChange={setFormSkillType}>
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-[200px]">
                      <SelectItem value="Reading & Writing">Reading & Writing</SelectItem>
                      <SelectItem value="Listening & Speaking">Listening & Speaking</SelectItem>
                    </SelectContent>
                  </Select>
                  {editingProgress && formSkillType !== extractUnitInfo(editingProgress.unit_name).skillType && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      📝 Changing from: <span className="font-semibold">{extractUnitInfo(editingProgress.unit_name).skillType}</span> → <span className="font-semibold">{formSkillType}</span>
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Student *</Label>
                  <Select value={formStudentId} onValueChange={setFormStudentId} disabled={!!editingProgress}>
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue placeholder="Select a student" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[200px]">
                      {filteredStudents.map((student) => (
                        <SelectItem key={student.id} value={student.id}>
                          {student.full_name} ({student.student_id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {formStudentId && (() => {
                  const selectedStudent = filteredStudents.find(s => s.id === formStudentId);
                  const selectedSection = sections.find(sec => sec.id === selectedStudent?.section_id);
                  return (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Section</Label>
                      <div className="px-2 py-1.5 border border-input rounded-md bg-muted text-sm">
                        <p className="text-xs">{selectedSection?.name || 'No section assigned'}</p>
                      </div>
                    </div>
                  );
                })()}
                <div className="space-y-1.5">
                  <Label className="text-xs">Unit Name *</Label>
                  <Input value={formUnitName} onChange={(e) => setFormUnitName(e.target.value)} placeholder="e.g., Unit 1" className="h-8 text-sm" />
                  {editingProgress && formUnitName !== editingProgress.unit_name.split('|||')[0] && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      📝 Changing from: <span className="font-semibold">{editingProgress.unit_name.split('|||')[0]}</span> → <span className="font-semibold">{formUnitName}</span>
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Points</Label>
                  <Input type="number" value={formPoints} onChange={(e) => setFormPoints(e.target.value)} min="0" className="h-8 text-sm" />
                  {editingProgress && parseInt(formPoints) !== editingProgress.points && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      📝 Changing from: <span className="font-semibold">{editingProgress.points}</span> → <span className="font-semibold">{formPoints}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center space-x-2 bg-muted p-2 rounded">
                  <Switch checked={formIsCompleted} onCheckedChange={setFormIsCompleted} className="h-4 w-7" />
                  <Label className="text-xs font-medium cursor-pointer">Completed</Label>
                </div>
                {editingProgress && formIsCompleted !== editingProgress.is_completed && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 -mt-2">
                    📝 Changing from: <span className="font-semibold">{editingProgress.is_completed ? '✓ Completed' : 'Pending'}</span> → <span className="font-semibold">{formIsCompleted ? '✓ Completed' : 'Pending'}</span>
                  </p>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs">Comments (Optional)</Label>
                  <textarea 
                    value={formComments} 
                    onChange={(e) => setFormComments(e.target.value)} 
                    placeholder="Feedback..."
                    className="w-full min-h-[60px] text-xs p-2 border border-input rounded-md bg-background resize-none"
                  />
                </div>
                <Button onClick={editingProgress ? handleUpdate : handleCreate} className="w-full h-8 text-sm">
                  {editingProgress ? 'Update' : 'Add Progress'}
                </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
            </div>
        </div>

        {progress.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No LMS progress recorded yet</p>
              <p className="text-sm text-muted-foreground">Add progress for your students</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Student Progress</CardTitle>
              <CardDescription>All LMS progress entries</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Skill Type</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {progress.map((prog) => {
                    const unitInfo = extractUnitInfo(prog.unit_name);
                    return (
                      <TableRow key={prog.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{prog.students?.full_name}</p>
                            <p className="text-xs text-muted-foreground">{prog.students?.student_id}</p>
                          </div>
                        </TableCell>
                        <TableCell>{unitInfo.name}</TableCell>
                        <TableCell>{unitInfo.skillType}</TableCell>
                        <TableCell>{prog.points}</TableCell>
                        <TableCell>
                          <Badge variant={prog.is_completed ? 'default' : 'secondary'}>
                            {prog.is_completed ? (
                              <><CheckCircle className="mr-1 h-3 w-3" /> Complete</>
                            ) : (
                              <><Clock className="mr-1 h-3 w-3" /> Pending</>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(prog)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(prog.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default LMSManagement;
