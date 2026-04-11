import { ChevronRight, Pencil, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { EssayAnnotation, getToneClasses, parseAnnotationTypes } from './feedback-config';

interface CommentBubbleProps {
  annotation: EssayAnnotation;
  expanded?: boolean;
  previewOnly?: boolean;
  onToggle?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export const CommentBubble = ({
  annotation,
  expanded = false,
  previewOnly = false,
  onToggle,
  onEdit,
  onDelete,
}: CommentBubbleProps) => {
  const primaryType = parseAnnotationTypes(annotation.type)[0] || 'Gr';
  const tone = getToneClasses(primaryType);

  return (
    <div className="relative flex items-start gap-3 pl-10">
      <div className="absolute left-2 top-5 h-px w-8 bg-border" />
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          'w-full rounded-2xl border p-3 text-left shadow-sm transition-all duration-200',
          tone.bubble,
          onToggle && 'hover:-translate-y-0.5 hover:shadow-md',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {parseAnnotationTypes(annotation.type).map((type) => (
                <span
                  key={type}
                  className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', tone.badge)}
                >
                  {type}
                </span>
              ))}
            </div>
            <p className={cn('text-sm leading-5', !expanded && 'line-clamp-2')}>{annotation.comment}</p>
          </div>
          {!previewOnly && onToggle && (
            <ChevronRight
              className={cn('mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-90')}
            />
          )}
        </div>

        {expanded && !previewOnly && (onEdit || onDelete) && (
          <div className="mt-3 flex items-center justify-end gap-2 border-t border-border/70 pt-3">
            {onEdit && (
              <Button type="button" variant="outline" size="sm" onClick={onEdit}>
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={onDelete}>
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>
        )}
      </button>
    </div>
  );
};
