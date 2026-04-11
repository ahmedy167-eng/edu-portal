import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Users, Loader2, Plus, Pencil, Trash2, ClipboardList, Search, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import { WeekSelector } from '@/components/register/WeekSelector';

interface Section {
  id: string;
  name: string;
  section_number: string | null;
  course: string | null;
  category: string | null;
}

interface Student {
  id: string;
  full_name: string;
  student_id: string;
  section_id: string | null;
  present_count: number;
  late_count: number;
  absent_count: number;
  notes: string | null;
}

interface AttendanceRecord {
  id: string;
  student_id: string;
  status: 'present' | 'late' | 'absent';
}

type AttendanceStatus = 'present' | 'late' | 'absent';

const EMPTY_FORM = {
  full_name: '',
  student_id: '',
};

export default function Register() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSectionId = searchParams.get('section');

  const [sections, setSections] = useState<Section[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingSections, setLoadingSections] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [weekAttendance, setWeekAttendance] = useState<Map<string, AttendanceRecord>>(new Map());
  const [pendingAttendance, setPendingAttendance] = useState<Map<string, AttendanceStatus>>(new Map());

  const [studentDialogOpen, setStudentDialogOpen] = useState(false);
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [deleteStudentId, setDeleteStudentId] = useState<string | null>(null);

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentForm, setStudentForm] = useState(EMPTY_FORM);
  const [commentStudent, setCommentStudent] = useState<Student | null>(null);
  const [commentText, setCommentText] = useState('');

  const [savingStudent, setSavingStudent] = useState(false);
  const [savingComment, setSavingComment] = useState(false);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [submittingRegister, setSubmittingRegister] = useState(false);

  const selectedSection = useMemo(
    () => sections.find((section) => section.id === selectedSectionId) ?? null,
    [sections, selectedSectionId]
  );

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return students;

    return students.filter((student) =>
      student.full_name.toLowerCase().includes(query) ||
      student.student_id.toLowerCase().includes(query)
    );
  }, [students, searchQuery]);

  useEffect(() => {
    if (!user?.id) return;
    void fetchSections();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !selectedSectionId) {
      setStudents([]);
      setWeekAttendance(new Map());
      setPendingAttendance(new Map());
      return;
    }

    void fetchStudentsForSection(selectedSectionId);
  }, [user?.id, selectedSectionId]);

  useEffect(() => {
    if (!user?.id || !selectedSectionId) return;
    void fetchWeekAttendance(selectedSectionId, selectedWeek);
  }, [user?.id, selectedSectionId, selectedWeek]);

  const fetchSections = async () => {
    if (!user?.id) return;

    setLoadingSections(true);
    try {
      const { data, error } = await supabase
        .from('sections')
        .select('id, name, section_number, course, category')
        .eq('user_id', user.id)
        .order('name');

      if (error) throw error;
      setSections(data ?? []);
    } catch (error) {
      console.error('Error fetching sections:', error);
      toast.error('Failed to load sections');
    } finally {
      setLoadingSections(false);
    }
  };

  const fetchStudentsForSection = async (sectionId: string) => {
    if (!user?.id) return;

    setLoadingStudents(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select('id, full_name, student_id, section_id, present_count, late_count, absent_count, notes')
        .eq('user_id', user.id)
        .eq('section_id', sectionId)
        .order('full_name');

      if (error) throw error;
      setStudents(data ?? []);
      setPendingAttendance(new Map());
    } catch (error) {
      console.error('Error fetching students:', error);
      toast.error('Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  };

  const fetchWeekAttendance = async (sectionId: string, week: number) => {
    if (!user?.id) return;

    setLoadingAttendance(true);
    try {
      const { data, error } = await supabase
        .from('attendance_records')
        .select('id, student_id, status')
        .eq('user_id', user.id)
        .eq('section_id', sectionId)
        .eq('week', week);

      if (error) {
        if (error.message?.includes('attendance_records') || error.message?.includes('schema cache')) {
          setWeekAttendance(new Map());
          return;
        }
        throw error;
      }

      const nextAttendance = new Map<string, AttendanceRecord>();
      (data ?? []).forEach((record) => {
        nextAttendance.set(record.student_id, record);
      });
      setWeekAttendance(nextAttendance);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      toast.error('Failed to load attendance');
    } finally {
      setLoadingAttendance(false);
    }
  };

  const handleSectionChange = (sectionId: string) => {
    setSearchParams({ section: sectionId });
  };

  const resetStudentForm = () => {
    setEditingStudent(null);
    setStudentForm(EMPTY_FORM);
  };

  const openAddDialog = () => {
    resetStudentForm();
    setStudentDialogOpen(true);
  };

  const openEditDialog = (student: Student) => {
    setEditingStudent(student);
    setStudentForm({
      full_name: student.full_name,
      student_id: student.student_id,
    });
    setStudentDialogOpen(true);
  };

  const saveStudent = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!user?.id || !selectedSectionId) {
      toast.error('Please select a section first');
      return;
    }

    if (!studentForm.full_name.trim() || !studentForm.student_id.trim()) {
      toast.error('Full name and Student ID are required');
      return;
    }

    setSavingStudent(true);
    try {
      if (editingStudent) {
        const { error } = await supabase
          .from('students')
          .update({
            full_name: studentForm.full_name.trim(),
            student_id: studentForm.student_id.trim(),
          })
          .eq('id', editingStudent.id);

        if (error) throw error;
        toast.success('Student updated successfully');
      } else {
        const { error } = await supabase
          .from('students')
          .insert([{
            user_id: user.id,
            section_id: selectedSectionId,
            full_name: studentForm.full_name.trim(),
            student_id: studentForm.student_id.trim(),
            present_count: 0,
            late_count: 0,
            absent_count: 0,
          }]);

        if (error) throw error;
        toast.success('Student added successfully');
      }

      setStudentDialogOpen(false);
      resetStudentForm();
      await fetchStudentsForSection(selectedSectionId);
    } catch (error: any) {
      console.error('Error saving student:', error);
      toast.error(error.message || 'Failed to save student');
    } finally {
      setSavingStudent(false);
    }
  };

  const openCommentDialog = (student: Student) => {
    setCommentStudent(student);
    setCommentText(student.notes ?? '');
    setCommentDialogOpen(true);
  };

  const saveComment = async () => {
    if (!commentStudent) return;

    setSavingComment(true);
    try {
      const { error } = await supabase
        .from('students')
        .update({ notes: commentText.trim() || null })
        .eq('id', commentStudent.id);

      if (error) throw error;

      toast.success('Comment saved');
      setCommentDialogOpen(false);
      setCommentStudent(null);
      setCommentText('');
      if (selectedSectionId) {
        await fetchStudentsForSection(selectedSectionId);
      }
    } catch (error) {
      console.error('Error saving comment:', error);
      toast.error('Failed to save comment');
    } finally {
      setSavingComment(false);
    }
  };

  const confirmDeleteStudent = async () => {
    if (!deleteStudentId) return;

    setDeletingStudent(true);
    try {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', deleteStudentId);

      if (error) throw error;

      toast.success('Student removed successfully');
      setDeleteStudentId(null);
      if (selectedSectionId) {
        await fetchStudentsForSection(selectedSectionId);
      }
    } catch (error) {
      console.error('Error deleting student:', error);
      toast.error('Failed to delete student');
    } finally {
      setDeletingStudent(false);
    }
  };

  const getWeekStatus = (studentId: string) => {
    return pendingAttendance.get(studentId) ?? weekAttendance.get(studentId)?.status;
  };

  const updateAttendance = (studentId: string, status: AttendanceStatus) => {
    setPendingAttendance((current) => {
      const next = new Map(current);
      next.set(studentId, status);
      return next;
    });
  };

  const submitRegister = async () => {
    if (!user?.id || !selectedSectionId || pendingAttendance.size === 0) return;

    setSubmittingRegister(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const records = Array.from(pendingAttendance.entries()).map(([studentId, status]) => ({
        student_id: studentId,
        section_id: selectedSectionId,
        user_id: user.id,
        week: selectedWeek,
        date: today,
        status,
        notes: null,
      }));

      const { error } = await supabase
        .from('attendance_records')
        .upsert(records, { onConflict: 'student_id,date' });

      if (error) throw error;

      for (const [studentId, status] of pendingAttendance.entries()) {
        const student = students.find((entry) => entry.id === studentId);
        if (!student) continue;

        const countUpdate: Partial<Student> = {};
        if (status === 'present') countUpdate.present_count = (student.present_count ?? 0) + 1;
        if (status === 'late') countUpdate.late_count = (student.late_count ?? 0) + 1;
        if (status === 'absent') countUpdate.absent_count = (student.absent_count ?? 0) + 1;

        await supabase.from('students').update(countUpdate).eq('id', studentId);
      }

      toast.success(`Week ${selectedWeek} register submitted`);
      setPendingAttendance(new Map());
      setSubmitDialogOpen(false);
      await fetchStudentsForSection(selectedSectionId);
      await fetchWeekAttendance(selectedSectionId, selectedWeek);
    } catch (error: any) {
      console.error('Error submitting register:', error);
      toast.error(error.message || 'Failed to submit register');
    } finally {
      setSubmittingRegister(false);
    }
  };

  const calculateAbsencePercentage = (student: Student) => {
    const totalAbsents = (student.absent_count || 0) + Math.floor((student.late_count || 0) / 2);
    return (totalAbsents * 0.25).toFixed(2);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Class Register</h1>
            <p className="text-muted-foreground">Select a section to manage students and submit weekly attendance.</p>
          </div>
          <Button variant="outline" onClick={() => navigate('/sections')}>
            Manage Sections
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Select Section
            </CardTitle>
            <CardDescription>Choose the section you want to take attendance for.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingSections ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading sections...</span>
              </div>
            ) : sections.length === 0 ? (
              <div className="space-y-4 py-8 text-center">
                <p className="text-muted-foreground">No sections found. Create one first.</p>
                <Button onClick={() => navigate('/sections/new')}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Section
                </Button>
              </div>
            ) : (
              <Select value={selectedSectionId || undefined} onValueChange={handleSectionChange}>
                <SelectTrigger className="w-full md:w-[420px]">
                  <SelectValue placeholder="Select a section..." />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                      {section.section_number ? ` (${section.section_number})` : ''}
                      {section.course ? ` - ${section.course}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        {selectedSection && (
          <>
            <WeekSelector selectedWeek={selectedWeek} onWeekChange={setSelectedWeek} />

            <Card>
              <CardHeader>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      {selectedSection.name} Register
                    </CardTitle>
                    <CardDescription>
                      {selectedSection.course || 'Course not set'}
                      {selectedSection.category && <Badge className="ml-2" variant="secondary">{selectedSection.category}</Badge>}
                      <span className="ml-4 font-semibold text-primary">Week {selectedWeek}/15</span>
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={openAddDialog}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Student
                    </Button>
                    <Button onClick={() => setSubmitDialogOpen(true)} disabled={pendingAttendance.size === 0 || submittingRegister}>
                      {submittingRegister && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Submit Week {selectedWeek}
                      {pendingAttendance.size > 0 && <Badge className="ml-2" variant="secondary">{pendingAttendance.size}</Badge>}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative max-w-md">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search students by name or ID..."
                    className="pl-10"
                  />
                </div>

                {loadingStudents || loadingAttendance ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="py-12 text-center">
                    <Users className="mx-auto h-12 w-12 text-muted-foreground" />
                    <h3 className="mt-4 text-lg font-semibold">No students found</h3>
                    <p className="text-muted-foreground">
                      {students.length === 0 ? 'Add students to this section to start attendance.' : 'Try a different search term.'}
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>#</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Attendance</TableHead>
                        <TableHead>Absence %</TableHead>
                        <TableHead>Comments</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.map((student, index) => (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">{index + 1}</TableCell>
                          <TableCell className="font-medium">{student.full_name}</TableCell>
                          <TableCell>{student.student_id}</TableCell>
                          <TableCell>
                            <div className="space-y-2">
                              <Select
                                value={getWeekStatus(student.id)}
                                onValueChange={(value) => updateAttendance(student.id, value as AttendanceStatus)}
                              >
                                <SelectTrigger className="h-8 w-[130px]">
                                  <SelectValue placeholder="Mark..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="present">Present</SelectItem>
                                  <SelectItem value="late">Late</SelectItem>
                                  <SelectItem value="absent">Absent</SelectItem>
                                </SelectContent>
                              </Select>
                              <div className="flex gap-3 border-t pt-1 text-xs text-muted-foreground">
                                <span className="text-green-600">P: {student.present_count || 0}</span>
                                <span className="text-amber-600">L: {student.late_count || 0}</span>
                                <span className="text-red-600">A: {student.absent_count || 0}</span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={parseFloat(calculateAbsencePercentage(student)) >= 1 ? 'destructive' : 'secondary'}>
                              {calculateAbsencePercentage(student)}%
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="relative h-8 w-8" onClick={() => openCommentDialog(student)}>
                              <MessageSquare className={`h-4 w-4 ${student.notes ? 'text-primary' : 'text-muted-foreground'}`} />
                              {student.notes && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary" />}
                            </Button>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(student)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteStudentId(student.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </>
        )}

        <Dialog
          open={studentDialogOpen}
          onOpenChange={(open) => {
            setStudentDialogOpen(open);
            if (!open) resetStudentForm();
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingStudent ? 'Edit Student' : 'Add New Student'}</DialogTitle>
              <DialogDescription>Students use their full name and student ID for access and records.</DialogDescription>
            </DialogHeader>
            <form onSubmit={saveStudent} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="student-name">Full Name</Label>
                <Input
                  id="student-name"
                  value={studentForm.full_name}
                  onChange={(event) => setStudentForm((current) => ({ ...current, full_name: event.target.value }))}
                  placeholder="Enter student's full name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="student-id">Student ID</Label>
                <Input
                  id="student-id"
                  value={studentForm.student_id}
                  onChange={(event) => setStudentForm((current) => ({ ...current, student_id: event.target.value }))}
                  placeholder="Enter student ID"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStudentDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingStudent}>
                  {savingStudent && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingStudent ? 'Update Student' : 'Add Student'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog
          open={commentDialogOpen}
          onOpenChange={(open) => {
            setCommentDialogOpen(open);
            if (!open) {
              setCommentStudent(null);
              setCommentText('');
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Comments for {commentStudent?.full_name}</DialogTitle>
              <DialogDescription>Add notes for this student.</DialogDescription>
            </DialogHeader>
            <Textarea
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              className="min-h-[120px]"
              placeholder="Enter comments..."
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCommentDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveComment} disabled={savingComment}>
                {savingComment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Comment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Submit Week {selectedWeek} Register</AlertDialogTitle>
              <AlertDialogDescription>
                You are about to save attendance for {pendingAttendance.size} student{pendingAttendance.size === 1 ? '' : 's'}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={submittingRegister}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={submitRegister} disabled={submittingRegister}>
                {submittingRegister && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Submit
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={!!deleteStudentId} onOpenChange={(open) => !open && setDeleteStudentId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Student</AlertDialogTitle>
              <AlertDialogDescription>This will permanently remove the student from this section.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingStudent}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeleteStudent} disabled={deletingStudent} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {deletingStudent && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Remove Student
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
