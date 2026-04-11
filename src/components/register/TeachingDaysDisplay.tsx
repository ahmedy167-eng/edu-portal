import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar } from 'lucide-react';

interface TeachingDaysDisplayProps {
  teachingDays: string[] | null | undefined;
}

const DAY_ABBREVIATIONS: Record<string, string> = {
  'Sunday': 'Sun',
  'Monday': 'Mon',
  'Tuesday': 'Tue',
  'Wednesday': 'Wed',
  'Thursday': 'Thu',
  'Friday': 'Fri',
  'Saturday': 'Sat',
};

export function TeachingDaysDisplay({ teachingDays }: TeachingDaysDisplayProps) {
  if (!teachingDays || teachingDays.length === 0) {
    return null;
  }

  const sortedDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].filter(
    day => teachingDays.some(d => d.toLowerCase() === day.toLowerCase())
  );

  const offDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].filter(
    day => !teachingDays.some(d => d.toLowerCase() === day.toLowerCase())
  );

  return (
    <Card className="bg-blue-50/50 border-blue-200">
      <CardContent className="pt-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-semibold text-foreground">Teaching Schedule</span>
          </div>
          
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-muted-foreground font-medium">Teaching Days:</span>
              {sortedDays.map(day => (
                <Badge key={day} variant="default" className="bg-green-600 hover:bg-green-700">
                  {DAY_ABBREVIATIONS[day]}
                </Badge>
              ))}
            </div>
            
            {offDays.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">Off Days:</span>
                {offDays.map(day => (
                  <Badge key={day} variant="outline" className="border-red-300 text-red-700">
                    {DAY_ABBREVIATIONS[day]}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
