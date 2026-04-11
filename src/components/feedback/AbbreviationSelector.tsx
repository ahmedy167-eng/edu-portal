import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  annotationGroups,
  annotationTypeOptions,
  getToneClasses,
} from './feedback-config';

interface AbbreviationSelectorProps {
  selectedTypes: string[];
  onToggleType: (type: string) => void;
}

export const AbbreviationSelector = ({
  selectedTypes,
  onToggleType,
}: AbbreviationSelectorProps) => {
  return (
    <TooltipProvider delayDuration={120}>
      <div className="space-y-4">
        <div className="max-h-[260px] space-y-4 overflow-y-auto pr-2">
          {annotationGroups.map((group) => (
            <div key={group} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">{group}</p>
                <span className="text-xs text-muted-foreground">
                  {annotationTypeOptions.filter((option) => option.group === group).length} options
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {annotationTypeOptions
                  .filter((option) => option.group === group)
                  .map((option) => {
                    const selected = selectedTypes.includes(option.value);
                    const tone = getToneClasses(option.value);

                    return (
                      <Tooltip key={option.value}>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onToggleType(option.value)}
                            className={cn(
                              'h-auto rounded-full px-3 py-2 text-xs transition-all duration-200',
                              selected
                                ? `${tone.border} ${tone.highlight} shadow-sm`
                                : 'border-border/70 bg-background text-foreground hover:bg-muted',
                            )}
                          >
                            <span className="font-semibold">[{option.value}]</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-56">
                          <p className="font-medium">{option.label}</p>
                          <p className="text-xs text-muted-foreground">{option.description}</p>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border bg-muted/30 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Selected Issues</p>
          <div className="mt-3 flex min-h-12 flex-wrap gap-2">
            {selectedTypes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Choose at least one abbreviation to continue.</p>
            ) : (
              selectedTypes.map((type) => {
                const option = annotationTypeOptions.find((item) => item.value === type);
                const tone = getToneClasses(type);

                return (
                  <Badge
                    key={type}
                    variant="secondary"
                    className={cn('rounded-full px-3 py-1 text-xs shadow-sm', tone.bubble)}
                  >
                    <span className={cn('mr-2 rounded-full px-1.5 py-0.5 text-[10px] font-semibold', tone.badge)}>
                      {type}
                    </span>
                    {option?.label || type}
                  </Badge>
                );
              })
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
};
