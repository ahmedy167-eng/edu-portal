import { useMemo, useState } from 'react';
import { MessageSquarePlus, PencilLine } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import { CommentBubble } from './CommentBubble';
import {
  EssayAnnotation,
  SentenceSegment,
  annotationTypeOptions,
  getToneClasses,
  parseAnnotationTypes,
  splitEssayIntoSentences,
} from './feedback-config';

interface InlineEditorProps {
  content: string;
  annotations: EssayAnnotation[];
  selectedSentenceId: string | null;
  previousSentenceId?: string | null;
  selectedTypes: string[];
  onSentenceSelect: (sentence: SentenceSegment) => void;
  onQuickType: (type: string) => void;
  onEditAnnotation: (annotation: EssayAnnotation) => void;
  onDeleteAnnotation: (annotationId: string) => void;
}

export const InlineEditor = ({
  content,
  annotations,
  selectedSentenceId,
  previousSentenceId,
  selectedTypes,
  onSentenceSelect,
  onQuickType,
  onEditAnnotation,
  onDeleteAnnotation,
}: InlineEditorProps) => {
  const [hoveredSentenceId, setHoveredSentenceId] = useState<string | null>(null);
  const [expandedBubbleId, setExpandedBubbleId] = useState<string | null>(null);

  const sentences = useMemo(() => splitEssayIntoSentences(content), [content]);

  const renderSentenceText = (sentence: SentenceSegment, sentenceAnnotations: EssayAnnotation[]) => {
    if (sentenceAnnotations.length === 0) {
      return <span>{sentence.text}</span>;
    }

    const segments: Array<{ key: string; text: string; annotation?: EssayAnnotation }> = [];
    let cursor = sentence.start;

    sentenceAnnotations.forEach((annotation) => {
      const start = Math.max(annotation.start, sentence.start);
      const end = Math.min(annotation.end, sentence.end);

      if (cursor < start) {
        segments.push({
          key: `${annotation.id}-before-${start}`,
          text: content.slice(cursor, start),
        });
      }

      segments.push({
        key: annotation.id,
        text: content.slice(start, end),
        annotation,
      });

      cursor = end;
    });

    if (cursor < sentence.end) {
      segments.push({
        key: `${sentence.id}-tail`,
        text: content.slice(cursor, sentence.end),
      });
    }

    return (
      <TooltipProvider delayDuration={100}>
        {segments.map((segment) => {
          if (!segment.annotation) {
            return <span key={segment.key}>{segment.text}</span>;
          }

          const primaryType = parseAnnotationTypes(segment.annotation.type)[0] || 'Gr';
          const tone = getToneClasses(primaryType);

          return (
            <Tooltip key={segment.key}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    'rounded-md px-1 py-0.5 text-left ring-1 transition-colors',
                    tone.highlight,
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    onEditAnnotation(segment.annotation!);
                  }}
                >
                  {segment.text}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-72">
                <p className="font-medium">{segment.annotation.comment}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </TooltipProvider>
    );
  };

  return (
    <div className="space-y-3 leading-[1.8]">
      {sentences.map((sentence) => {
        const sentenceAnnotations = annotations
          .filter((annotation) => annotation.start < sentence.end && annotation.end > sentence.start)
          .sort((a, b) => a.start - b.start);
        const selected = selectedSentenceId === sentence.id;
        const previous = previousSentenceId === sentence.id;
        const hovered = hoveredSentenceId === sentence.id;
        const annotated = sentenceAnnotations.length > 0;

        return (
          <div
            key={sentence.id}
            className="group relative grid gap-4 rounded-3xl py-3 transition-all duration-200 md:grid-cols-[minmax(0,1fr)_280px]"
            onMouseEnter={() => setHoveredSentenceId(sentence.id)}
            onMouseLeave={() => setHoveredSentenceId((current) => (current === sentence.id ? null : current))}
          >
            {(selected || hovered || annotated) && (
              <div
                className={cn(
                  'absolute inset-0 rounded-3xl transition-opacity',
                  selected
                    ? 'bg-gradient-to-r from-primary/10 via-primary/5 to-transparent ring-1 ring-primary/15'
                    : previous
                      ? 'bg-emerald-50 ring-1 ring-emerald-200'
                      : annotated
                      ? 'bg-primary/[0.035] ring-1 ring-primary/10'
                      : 'bg-gradient-to-r from-primary/8 via-primary/5 to-transparent ring-1 ring-primary/10',
                )}
              />
            )}

            <div className="relative">
              {selected && (
                <div className="absolute -top-10 left-1/2 z-20 flex -translate-x-1/2 scale-[0.85] flex-wrap items-center gap-1.5 rounded-2xl border bg-background/95 p-2 shadow-md backdrop-blur">
                  {annotationTypeOptions.slice(0, 5).map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={selectedTypes.includes(option.value) ? 'default' : 'outline'}
                      className="h-8 rounded-full px-3 text-xs"
                      onClick={() => onQuickType(option.value)}
                    >
                      [{option.value}]
                    </Button>
                  ))}
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-full">
                    <MessageSquarePlus className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 rounded-full"
                    onClick={() => {
                      if (sentenceAnnotations[0]) {
                        onEditAnnotation(sentenceAnnotations[0]);
                      }
                    }}
                    disabled={sentenceAnnotations.length === 0}
                  >
                    <PencilLine className="h-4 w-4" />
                  </Button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onSentenceSelect(sentence)}
                className={cn(
                  'relative mx-auto block w-full max-w-[90%] rounded-[12px] px-4 py-3 text-left text-lg leading-[1.8] text-slate-800 transition-all duration-200',
                  selected ? 'bg-white shadow-sm ring-1 ring-primary/20' : 'hover:bg-white/80',
                  previous && !selected && 'bg-emerald-50/70 ring-1 ring-emerald-200/70',
                )}
              >
                {renderSentenceText(sentence, sentenceAnnotations)}
              </button>
            </div>

            <div className="relative hidden md:block">
              <div className="space-y-3">
                {sentenceAnnotations.map((annotation) => (
                  <CommentBubble
                    key={annotation.id}
                    annotation={annotation}
                    expanded={expandedBubbleId === annotation.id}
                    onToggle={() =>
                      setExpandedBubbleId((current) => (current === annotation.id ? null : annotation.id))
                    }
                    onEdit={() => onEditAnnotation(annotation)}
                    onDelete={() => onDeleteAnnotation(annotation.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
