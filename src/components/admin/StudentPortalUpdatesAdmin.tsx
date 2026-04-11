import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Megaphone, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface StudentRecord {
  id: string;
  full_name: string;
  student_id: string;
  section_id: string | null;
  section_number: string | null;
  is_active: boolean;
}

interface SectionRecord {
  id: string;
  name: string;
  section_number: string | null;
}

type AudienceType = 'all' | 'section' | 'student';

export function StudentPortalUpdatesAdmin() {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [audienceType, setAudienceType] = useState<AudienceType>('all');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [message, setMessage] = useState('');

  const fetchAudienceData = async () => {
    setLoading(true);

    try {
      const [studentsRes, sectionsRes] = await Promise.all([
        supabase
          .from('students')
          .select('id, full_name, student_id, section_id, section_number, is_active')
          .eq('is_active', true)
          .order('full_name'),
        supabase
          .from('sections')
          .select('id, name, section_number')
          .order('section_number'),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (sectionsRes.error) throw sectionsRes.error;

      setStudents(studentsRes.data || []);
      setSections(sectionsRes.data || []);
    } catch (error) {
      console.error('Error loading student portal update audience:', error);
      toast.error('Failed to load students and sections');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudienceData();
  }, []);

  const selectedStudents = useMemo(() => {
    if (audienceType === 'all') {
      return students;
    }

    if (audienceType === 'section') {
      return students.filter((student) => student.section_id === selectedSectionId);
    }

    return students.filter((student) => student.id === selectedStudentId);
  }, [audienceType, selectedSectionId, selectedStudentId, students]);

  const selectedSection = sections.find((section) => section.id === selectedSectionId);
  const selectedStudent = students.find((student) => student.id === selectedStudentId);

  const audienceLabel = useMemo(() => {
    if (audienceType === 'all') {
      return `${selectedStudents.length} active students`;
    }

    if (audienceType === 'section') {
      if (!selectedSectionId) return 'Choose a section';
      return `${selectedSection?.section_number || selectedSection?.name || 'Selected section'}: ${selectedStudents.length} students`;
    }

    if (!selectedStudentId) return 'Choose a student';
    return selectedStudent ? `${selectedStudent.full_name} (${selectedStudent.student_id})` : 'Choose a student';
  }, [audienceType, selectedSection, selectedSectionId, selectedStudent, selectedStudentId, selectedStudents.length]);

  const resetForm = () => {
    setAudienceType('all');
    setSelectedSectionId('');
    setSelectedStudentId('');
    setMessage('');
  };

  const publishUpdate = async () => {
    const trimmedMessage = message.trim();

    if (!user) {
      toast.error('You must be signed in to publish updates');
      return;
    }

    if (!trimmedMessage) {
      toast.error('Please enter an update message');
      return;
    }

    if (trimmedMessage.length > 140) {
      toast.error('Keep the update message under 140 characters');
      return;
    }

    if (selectedStudents.length === 0) {
      toast.error('No student recipients found for this audience');
      return;
    }

    setPublishing(true);

    try {
      const batches: StudentRecord[][] = [];

      for (let index = 0; index < selectedStudents.length; index += 200) {
        batches.push(selectedStudents.slice(index, index + 200));
      }

      for (const batch of batches) {
        const payload = batch.map((student) => ({
          student_id: student.id,
          posted_by: user.id,
          notice_type: 'info',
          title: 'Portal update',
          content: trimmedMessage,
        }));

        const { error } = await supabase.from('student_notices').insert(payload);

        if (error) throw error;
      }

      toast.success(`Portal update published to ${selectedStudents.length} student${selectedStudents.length === 1 ? '' : 's'}`);
      resetForm();
    } catch (error) {
      console.error('Error publishing portal update:', error);
      toast.error('Failed to publish portal update');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Megaphone className="h-4 w-4" />
          Student Portal Updates
        </CardTitle>
        <CardDescription>
          Publish a short message to the scrolling updates bar at the top of the student portal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Audience</Label>
            <Select
              value={audienceType}
              onValueChange={(value: AudienceType) => {
                setAudienceType(value);
                setSelectedSectionId('');
                setSelectedStudentId('');
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All active students</SelectItem>
                <SelectItem value="section">One section</SelectItem>
                <SelectItem value="student">One student</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {audienceType === 'section' && (
            <div className="space-y-2">
              <Label>Section</Label>
              <Select value={selectedSectionId} onValueChange={setSelectedSectionId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.section_number || section.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {audienceType === 'student' && (
            <div className="space-y-2">
              <Label>Student</Label>
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.full_name} ({student.student_id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label>Update message</Label>
          <Input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Example: Class starts 15 minutes later tomorrow."
            maxLength={140}
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{audienceLabel}</span>
            <span>{message.trim().length}/140</span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            Students will see this in their top dashboard updates bar on the next refresh cycle.
          </span>
          <Button variant="outline" size="sm" onClick={fetchAudienceData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh audience
          </Button>
        </div>

        <Button onClick={publishUpdate} disabled={publishing || loading || !message.trim()}>
          {publishing ? 'Publishing...' : 'Publish to Student Portal'}
        </Button>
      </CardContent>
    </Card>
  );
}
