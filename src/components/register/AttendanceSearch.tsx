import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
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

interface AttendanceSearchProps {
  sections: Array<{ id: string; name: string; section_number?: string; course?: string }>;
  studentName?: string;
  onSearch: (criteria: SearchCriteria) => Promise<AttendanceRecord[]>;
  isLoading?: boolean;
}

export interface SearchCriteria {
  sectionId?: string;
  week?: number;
  status?: 'present' | 'late' | 'absent';
  studentName?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function AttendanceSearch({ sections = [], onSearch, isLoading = false }: AttendanceSearchProps) {
  try {
    const [searchCriteria, setSearchCriteria] = useState<SearchCriteria>({});
    const [results, setResults] = useState<AttendanceRecord[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
    const [hasSearched, setHasSearched] = useState(false);

    const handleSearch = async () => {
      if (!searchCriteria.sectionId && !searchCriteria.studentName && !searchCriteria.week && !searchCriteria.status) {
        alert('Please enter at least one search criteria');
        return;
      }

      setIsSearching(true);
      try {
        const records = await onSearch(searchCriteria);
        setResults(records || []);
        setHasSearched(true);
      } catch (error) {
        console.error('Search error:', error);
        alert('Error searching records. Please try again.');
      } finally {
        setIsSearching(false);
      }
    };

    const handleClearSearch = () => {
      setSearchCriteria({});
      setResults([]);
      setHasSearched(false);
    };

    const getStatusColor = (status: string) => {
      switch (status) {
        case 'present':
          return 'bg-green-100 text-green-800';
        case 'late':
          return 'bg-yellow-100 text-yellow-800';
        case 'absent':
          return 'bg-red-100 text-red-800';
        default:
          return 'bg-gray-100 text-gray-800';
      }
    };

    const formatDate = (dateString: string) => {
      try {
        return new Date(dateString).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      } catch {
        return dateString;
      }
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Search Attendance Records
          </CardTitle>
          <CardDescription>
            Search through attendance records by student, week, status, or date
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Search Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Section Filter */}
            <div className="space-y-2">
              <Label htmlFor="section">Section</Label>
              <Select 
                value={searchCriteria.sectionId || 'all'} 
                onValueChange={(value) => setSearchCriteria({ 
                  ...searchCriteria, 
                  sectionId: value === 'all' ? undefined : value 
                })}
              >
                <SelectTrigger id="section">
                  <SelectValue placeholder="All Sections" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sections</SelectItem>
                  {sections && sections.length > 0 && sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name} {section.section_number ? `(${section.section_number})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Week Filter */}
            <div className="space-y-2">
              <Label htmlFor="week">Week</Label>
              <Select 
                value={searchCriteria.week?.toString() || 'all'} 
                onValueChange={(value) => setSearchCriteria({ 
                  ...searchCriteria, 
                  week: value === 'all' ? undefined : parseInt(value, 10) 
                })}
              >
                <SelectTrigger id="week">
                  <SelectValue placeholder="All Weeks" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Weeks</SelectItem>
                  {Array.from({ length: 15 }, (_, i) => i + 1).map((week) => (
                    <SelectItem key={week} value={week.toString()}>
                      Week {week}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select 
                value={searchCriteria.status || 'all'} 
                onValueChange={(value) => setSearchCriteria({ 
                  ...searchCriteria, 
                  status: value === 'all' ? undefined : value as SearchCriteria['status'] 
                })}
              >
                <SelectTrigger id="status">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="late">Late</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Student Name Filter */}
            <div className="space-y-2">
              <Label htmlFor="studentName">Student Name</Label>
              <Input
                id="studentName"
                placeholder="Search by name..."
                value={searchCriteria.studentName || ''}
                onChange={(e) => setSearchCriteria({ ...searchCriteria, studentName: e.target.value })}
                className="h-9"
              />
            </div>

            {/* Search Button */}
            <div className="space-y-2">
              <Label>&nbsp;</Label>
              <Button 
                onClick={handleSearch} 
                disabled={isSearching || isLoading}
                className="w-full h-9"
              >
                {isSearching || isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Search
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Results Summary */}
          {hasSearched && (
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <p className="text-sm font-semibold">
                  Found {results.length} record{results.length !== 1 ? 's' : ''}
                </p>
                {results.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Showing attendance from {results.length} entry/entries
                  </p>
                )}
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleClearSearch}
              >
                Clear Search
              </Button>
            </div>
          )}

          {/* Results Table */}
          {hasSearched && results.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Week</TableHead>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">
                          {formatDate(record.date)}
                        </TableCell>
                        <TableCell>Week {record.week}</TableCell>
                        <TableCell>{record.student_name || 'Unknown'}</TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(record.status)}>
                            {record.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm max-w-xs truncate">
                          {record.notes || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => setSelectedRecord(record)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Attendance Record Details</DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4 mt-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <Label className="text-muted-foreground">Date</Label>
                                    <p className="font-medium">{formatDate(record.date)}</p>
                                  </div>
                                  <div>
                                    <Label className="text-muted-foreground">Week</Label>
                                    <p className="font-medium">Week {record.week}</p>
                                  </div>
                                  <div>
                                    <Label className="text-muted-foreground">Status</Label>
                                    <Badge className={`${getStatusColor(record.status)} mt-1`}>
                                      {record.status}
                                    </Badge>
                                  </div>
                                  <div>
                                    <Label className="text-muted-foreground">Student ID</Label>
                                    <p className="font-medium">{record.student_id}</p>
                                  </div>
                                </div>
                                <div>
                                  <Label className="text-muted-foreground">Notes</Label>
                                  <p className="font-medium">{record.notes || 'No notes'}</p>
                                </div>
                                {record.created_at && (
                                  <div className="text-xs text-muted-foreground">
                                    Recorded on: {new Date(record.created_at).toLocaleString()}
                                  </div>
                                )}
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

          {/* No Results */}
          {hasSearched && results.length === 0 && (
            <div className="text-center py-12">
              <Search className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-semibold">No records found</p>
              <p className="text-muted-foreground">
                Try adjusting your search criteria
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  } catch (error) {
    console.error('AttendanceSearch render error:', error);
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-red-500">Error loading attendance search. Please refresh the page.</p>
        </CardContent>
      </Card>
    );
  }
}
