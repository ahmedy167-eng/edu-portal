import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Search, Eye, Loader2 } from 'lucide-react';

interface AttendanceRecord {
  id: string;
  student_id: string;
  student_name?: string;
  section_id: string;
  week: number;
  date: string;
  status: 'present' | 'late' | 'absent';
  notes: string | null;
  created_at?: string;
}

export interface SearchCriteria {
  sectionId?: string;
  week?: number;
  status?: 'present' | 'late' | 'absent';
  studentName?: string;
}

interface AttendanceSearchProps {
  sections: Array<{ id: string; name: string; section_number?: string; course?: string }> | null | undefined;
  onSearch: (criteria: SearchCriteria) => Promise<AttendanceRecord[]>;
  isLoading?: boolean;
}

export function AttendanceSearch({ sections = [], onSearch, isLoading = false }: AttendanceSearchProps) {
  const [searchCriteria, setSearchCriteria] = useState<SearchCriteria>({});
  const [results, setResults] = useState<AttendanceRecord[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const sectionsArray = Array.isArray(sections) ? sections : [];

  const handleSearch = async () => {
    if (!searchCriteria.sectionId && !searchCriteria.studentName && !searchCriteria.week && !searchCriteria.status) {
      alert('Please select at least one filter');
      return;
    }

    setIsSearching(true);
    try {
      const data = await onSearch(searchCriteria);
      setResults(Array.isArray(data) ? data : []);
      setHasSearched(true);
    } catch (err) {
      console.error('Search failed:', err);
      alert('Search failed. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  const getStatusBadgeVariant = (status: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      present: 'default',
      late: 'secondary',
      absent: 'destructive',
    };
    return variants[status] || 'outline';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          Search Attendance Records
        </CardTitle>
        <CardDescription>Find attendance records by section, week, status, or student</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">

        {/* Filters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">

          {/* SECTION */}
          <div>
            <Label>Section</Label>
            <Select
              value={searchCriteria.sectionId || 'all'}
              onValueChange={(v) =>
                setSearchCriteria({
                  ...searchCriteria,
                  sectionId: v === 'all' ? undefined : v
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sections</SelectItem>
                {sectionsArray.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* WEEK */}
          <div>
            <Label>Week</Label>
            <Select
              value={searchCriteria.week?.toString() || 'all'}
              onValueChange={(v) =>
                setSearchCriteria({
                  ...searchCriteria,
                  week: v === 'all' ? undefined : parseInt(v)
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Weeks</SelectItem>
                {Array.from({ length: 15 }, (_, i) => i + 1).map(w => (
                  <SelectItem key={w} value={w.toString()}>
                    Week {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* STATUS */}
          <div>
            <Label>Status</Label>
            <Select
              value={searchCriteria.status || 'all'}
              onValueChange={(v) =>
                setSearchCriteria({
                  ...searchCriteria,
                  status: v === 'all' ? undefined : (v as any)
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="late">Late</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* STUDENT */}
          <div>
            <Label>Student Name</Label>
            <Input
              placeholder="Search..."
              value={searchCriteria.studentName || ''}
              onChange={(e) =>
                setSearchCriteria({
                  ...searchCriteria,
                  studentName: e.target.value
                })
              }
            />
          </div>

        </div>

        {/* Search Button */}
        <Button onClick={handleSearch} disabled={isSearching || isLoading} className="w-full">
          {isSearching ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Searching...
            </>
          ) : (
            <>Search</>
          )}
        </Button>

        {/* Results */}
        {hasSearched && results.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Found {results.length} record(s)</p>
            <div className="border rounded overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Week</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>{r.date}</TableCell>
                      <TableCell>W{r.week}</TableCell>
                      <TableCell>{r.student_name || 'Unknown'}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(r.status)}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs truncate max-w-xs">
                        {r.notes || '-'}
                      </TableCell>
                      <TableCell>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Record Details</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-2 text-sm">
                              <div><span className="font-semibold">Date:</span> {r.date}</div>
                              <div><span className="font-semibold">Week:</span> {r.week}</div>
                              <div><span className="font-semibold">Status:</span> <Badge variant={getStatusBadgeVariant(r.status)}>{r.status}</Badge></div>
                              <div><span className="font-semibold">Student ID:</span> {r.student_id}</div>
                              <div><span className="font-semibold">Notes:</span> {r.notes || 'None'}</div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {hasSearched && results.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-8">
            No records found
          </p>
        )}

      </CardContent>
    </Card>
  );
}
