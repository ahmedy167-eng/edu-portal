import { useState, useEffect } from 'react';
import { useStudentAuth } from '@/hooks/useStudentAuth';
import { useStudentApi } from '@/hooks/useStudentApi';
import { StudentLayout } from '@/components/student/StudentLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { BookOpen, Trophy, CheckCircle, Clock, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';

interface LMSProgress {
  id: string;
  unit_name: string;
  points: number;
  is_completed: boolean;
  skill_type?: string;
  created_at?: string;
  updated_at: string;
}

const StudentLMS = () => {
  const { student } = useStudentAuth();
  const { getData } = useStudentApi();
  const [progress, setProgress] = useState<LMSProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUnit, setSelectedUnit] = useState<LMSProgress | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    fetchProgress();
  }, [student]);

  const fetchProgress = async () => {
    if (!student) {
      setLoading(false);
      return;
    }

    const { data, error } = await getData<LMSProgress[]>('lms_progress');

    if (error) {
      toast.error('Failed to load LMS progress');
    } else {
      setProgress(data || []);
    }
    setLoading(false);
  };

  const openUnitDetails = (unit: LMSProgress) => {
    setSelectedUnit(unit);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setSelectedUnit(null);
  };

  // Helper function to extract unit name, skill type, and comments from stored format
  const extractUnitInfo = (unitName: string) => {
    let name = unitName;
    let skillType = 'Reading & Writing';
    let comments = '';
    
    if (unitName.includes('|||SKILL:')) {
      const skillParts = unitName.split('|||SKILL:');
      name = skillParts[0];
      const skillAndComments = skillParts[1] || '';
      
      if (skillAndComments.includes('|||COMMENTS:')) {
        const commentParts = skillAndComments.split('|||COMMENTS:');
        skillType = commentParts[0] || 'Reading & Writing';
        comments = commentParts[1] || '';
      } else {
        skillType = skillAndComments || 'Reading & Writing';
      }
    }
    
    return { name, skillType, comments };
  };

  const totalPoints = progress.reduce((sum, p) => sum + p.points, 0);
  const completedUnits = progress.filter(p => p.is_completed).length;
  const totalUnits = progress.length;
  const completionPercentage = totalUnits > 0 ? (completedUnits / totalUnits) * 100 : 0;

  if (loading) {
    return (
      <StudentLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout>
      <div className="p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">LMS Updates</h1>
          <p className="text-muted-foreground">Track your learning progress and achievements</p>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Points</CardTitle>
              <Trophy className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalPoints}</div>
              <p className="text-xs text-muted-foreground">Points earned</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Units Completed</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{completedUnits} / {totalUnits}</div>
              <p className="text-xs text-muted-foreground">Units finished</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Overall Progress</CardTitle>
              <BookOpen className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Math.round(completionPercentage)}%</div>
              <Progress value={completionPercentage} className="mt-2" />
            </CardContent>
          </Card>
        </div>

        {/* Unit Progress List */}
        <h2 className="text-xl font-semibold mb-4">Unit Progress</h2>
        
        {progress.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No LMS progress recorded yet</p>
              <p className="text-sm text-muted-foreground">Your teacher will update your progress here</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {progress.map((unit) => (
              <Card 
                key={unit.id} 
                className="cursor-pointer hover:shadow-lg hover:border-primary/50 transition-all duration-200"
                onClick={() => openUnitDetails(unit)}
              >
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-4 flex-1">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      unit.is_completed ? 'bg-green-500/10' : 'bg-muted'
                    }`}>
                      {unit.is_completed ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <Clock className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1">
                      {(() => {
                        const { name, skillType } = extractUnitInfo(unit.unit_name);
                        return (
                          <>
                            <p className="font-medium">{name}</p>
                            <p className="text-sm text-muted-foreground">
                              {skillType}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {unit.is_completed ? 'Completed' : 'In Progress'}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-bold text-lg">{unit.points}</p>
                      <p className="text-xs text-muted-foreground">points</p>
                    </div>
                    <Badge variant={unit.is_completed ? 'default' : 'secondary'}>
                      {unit.is_completed ? 'Complete' : 'Pending'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Unit Details Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg">
                {selectedUnit && extractUnitInfo(selectedUnit.unit_name).name}
              </DialogTitle>
              <DialogDescription>
                View your learning progress details
              </DialogDescription>
            </DialogHeader>
            
            {selectedUnit && (
              <>
                <div className="space-y-4 py-4">
                  {/* Skill Type */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Skill Type</p>
                    <Badge className="w-fit">{extractUnitInfo(selectedUnit.unit_name).skillType}</Badge>
                  </div>

                  {/* Status */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Status</p>
                    <Badge variant={selectedUnit.is_completed ? 'default' : 'secondary'}>
                      {selectedUnit.is_completed ? (
                        <><CheckCircle className="w-3 h-3 mr-1" /> Completed</>
                      ) : (
                        <><Clock className="w-3 h-3 mr-1" /> In Progress</>
                      )}
                    </Badge>
                  </div>

                  {/* Points */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Points Earned</p>
                    <p className="text-3xl font-bold text-primary">{selectedUnit.points}</p>
                  </div>

                  {/* Last Updated */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Last Updated</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(selectedUnit.updated_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </p>
                  </div>

                  {/* Comments */}
                  {extractUnitInfo(selectedUnit.unit_name).comments && (
                    <div className="space-y-2 pt-2 border-t">
                      <p className="text-sm font-medium">Teacher's Comments</p>
                      <div className="p-3 bg-muted/50 rounded-lg border">
                        <p className="text-sm text-foreground whitespace-pre-wrap">
                          {extractUnitInfo(selectedUnit.unit_name).comments}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Progress Indicator */}
                  <div className="space-y-2 pt-2 border-t">
                    <p className="text-sm font-medium">Progress</p>
                    <div className="flex items-center gap-3">
                      <Progress value={selectedUnit.is_completed ? 100 : 50} className="flex-1" />
                      <span className="text-sm font-medium text-muted-foreground">
                        {selectedUnit.is_completed ? '100%' : '50%'}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="pt-4 border-t">
              <Button onClick={closeDialog} className="w-full">
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </StudentLayout>
  );
};

export default StudentLMS;
