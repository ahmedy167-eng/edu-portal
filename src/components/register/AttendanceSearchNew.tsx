import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export interface SearchCriteria {
  sectionId?: string;
  week?: number;
  status?: 'present' | 'late' | 'absent';
  studentName?: string;
}

interface AttendanceRecord {
  id: string;
  student_id: string;
  student_name?: string;
  week: number;
  date: string;
  status: 'present' | 'late' | 'absent';
  notes: string | null;
}

interface AttendanceSearchNewProps {
  sections?: Array<{ id: string; name: string; section_number?: string; course?: string }> | null;
  onSearch?: (criteria: SearchCriteria) => Promise<AttendanceRecord[]>;
}

export function AttendanceSearchNew({ sections = [], onSearch }: AttendanceSearchNewProps) {
  const [sectionId, setSectionId] = useState('all');
  const [week, setWeek] = useState('all');
  const [status, setStatus] = useState('all');
  const [studentName, setStudentName] = useState('');
  const [results, setResults] = useState<AttendanceRecord[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const sectionsArray = Array.isArray(sections) ? sections : [];

  const handleSearch = async () => {
    const hasSectionFilter = sectionId !== 'all';
    const hasWeekFilter = week !== 'all';
    const hasStatusFilter = status !== 'all';
    const hasStudentFilter = !!studentName;

    if (!hasSectionFilter && !hasWeekFilter && !hasStatusFilter && !hasStudentFilter) {
      toast.error('Please select at least one filter');
      return;
    }

    if (!onSearch) {
      toast.error('Search function not available');
      return;
    }

    setIsSearching(true);
    try {
      const criteria: SearchCriteria = {};
      if (hasSectionFilter) criteria.sectionId = sectionId;
      if (hasWeekFilter) criteria.week = parseInt(week, 10);
      if (hasStatusFilter) criteria.status = status as 'present' | 'late' | 'absent';
      if (hasStudentFilter) criteria.studentName = studentName;

      const data = await onSearch(criteria);
      setResults(Array.isArray(data) ? data : []);
      setHasSearched(true);

      if (Array.isArray(data) && data.length === 0) {
        toast.info('No records found');
      } else if (Array.isArray(data)) {
        toast.success(`Found ${data.length} record(s)`);
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Search failed. Please try again.');
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present':
        return 'bg-green-500/20 text-green-700';
      case 'late':
        return 'bg-yellow-500/20 text-yellow-700';
      case 'absent':
        return 'bg-red-500/20 text-red-700';
      default:
        return 'bg-gray-500/20 text-gray-700';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          Search Attendance Records
        </CardTitle>
        <CardDescription>Find student attendance by section, week, status, or name</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="search-section" className="text-sm font-medium">Section</Label>
            <Select value={sectionId} onValueChange={setSectionId}>
              <SelectTrigger id="search-section" className="w-full">
                <SelectValue placeholder="All sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sections</SelectItem>
                {sectionsArray.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="search-week" className="text-sm font-medium">Week</Label>
            <Select value={week} onValueChange={setWeek}>
              <SelectTrigger id="search-week" className="w-full">
                <SelectValue placeholder="All weeks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All weeks</SelectItem>
                {Array.from({ length: 15 }, (_, i) => i + 1).map(w => (
                  <SelectItem key={w} value={w.toString()}>
                    Week {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="search-status" className="text-sm font-medium">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="search-status" className="w-full">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="late">Late</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="search-name" className="text-sm font-medium">Student Name</Label>
            <Input
              id="search-name"
              placeholder="Search name..."
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full"
            />
          </div>
        </div>

        {/* Search Button */}
        <Button 
          onClick={handleSearch} 
          disabled={isSearching}
          className="w-full"
          size="lg"
        >
          {isSearching && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Search Attendance
        </Button>

        {/* Results */}
        {hasSearched && (
          <div className="space-y-4">
            {results.length > 0 ? (
              <>
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm font-semibold text-blue-900">
                    Found {results.length} record{results.length !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {results.map(record => (
                    <div key={record.id} className="p-3 border rounded-lg hover:bg-muted/50 transition">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm">{record.student_name || 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">
                            Week {record.week} • {record.date}
                          </p>
                          {record.notes && (
                            <p className="text-xs text-muted-foreground italic mt-1">{record.notes}</p>
                          )}
                        </div>
                        <Badge variant="outline" className={`flex-shrink-0 ${getStatusColor(record.status)}`}>
                          {record.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-4 text-center bg-muted/50 rounded-lg">
                <p className="text-sm text-muted-foreground">No records found</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


