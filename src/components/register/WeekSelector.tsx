import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface WeekSelectorProps {
  selectedWeek: number;
  onWeekChange: (week: number) => void;
}

export function WeekSelector({ selectedWeek, onWeekChange }: WeekSelectorProps) {
  const weeks = Array.from({ length: 15 }, (_, i) => i + 1);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Select Week</CardTitle>
      </CardHeader>
      <CardContent>
        <Select 
          value={selectedWeek.toString()} 
          onValueChange={(value) => onWeekChange(parseInt(value))}
        >
          <SelectTrigger className="w-full md:w-[200px]">
            <SelectValue placeholder="Select a week..." />
          </SelectTrigger>
          <SelectContent>
            {weeks.map((week) => (
              <SelectItem key={week} value={week.toString()}>
                Week {week}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}
