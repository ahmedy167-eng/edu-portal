import { Sparkles, Trash2 } from 'lucide-react';

import { AbbreviationSelector } from './AbbreviationSelector';
import { CommentBubble } from './CommentBubble';
import { EssayAnnotation } from './feedback-config';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';

interface FeedbackPanelProps {
  selectedText: string;
  selectedTypes: string[];
  comment: string;
  previewAnnotation: EssayAnnotation | null;
  totalErrors: number;
  errorBreakdown: Array<{ type: string; count: number }>;
  isEditing: boolean;
  canApply: boolean;
  canSubmit: boolean;
  saving: boolean;
  step: number;
  onToggleType: (type: string) => void;
  onCommentChange: (value: string) => void;
  onSuggestCorrection: () => void;
  onApply: () => void;
  onSubmit: () => void;
  onDelete?: () => void;
}

export const FeedbackPanel = ({
  selectedText,
  selectedTypes,
  comment,
  previewAnnotation,
  totalErrors,
  errorBreakdown,
  isEditing,
  canApply,
  canSubmit,
  saving,
  step,
  onToggleType,
  onCommentChange,
  onSuggestCorrection,
  onApply,
  onSubmit,
  onDelete,
}: FeedbackPanelProps) => {
  const progressValue = Math.round((step / 3) * 100);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[28px] border bg-background shadow-sm">
      <div className="border-b px-5 py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-foreground">Feedback Panel</p>
            <p className="text-sm text-muted-foreground">
              Step {Math.max(step, 1)} of 3: select the sentence, choose the issue, then leave guidance.
            </p>
          </div>
          <Button type="button" onClick={onSubmit} disabled={saving || !canSubmit}>
            {saving ? 'Submitting...' : 'Submit Feedback'}
          </Button>
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <span>Workflow Progress</span>
            <span>{progressValue}%</span>
          </div>
          <Progress value={progressValue} className="h-2" />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border bg-muted/30 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total Errors</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{totalErrors}</p>
          </div>
          <div className="rounded-2xl border bg-muted/30 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Types</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {errorBreakdown.length === 0 ? (
                <span className="text-sm text-muted-foreground">No annotations yet</span>
              ) : (
                errorBreakdown.map((item) => (
                  <Badge key={item.type} variant="secondary" className="rounded-full px-3 py-1 text-xs">
                    [{item.type}] {item.count}
                  </Badge>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden px-5 py-5">
        <div className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-4">
          <section className="rounded-2xl border bg-muted/30 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Selected Sentence</p>
            <p className="mt-2 rounded-2xl bg-background px-4 py-3 text-base leading-6 text-foreground shadow-sm">
              {selectedText || 'Click a sentence in the student work area to begin.'}
            </p>
          </section>

          <section className="rounded-2xl border bg-muted/20 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-foreground">Comment</p>
                <p className="text-sm text-muted-foreground">
                  Explain the correction clearly so the student knows what to change.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={onSuggestCorrection} disabled={!selectedText}>
                <Sparkles className="mr-2 h-4 w-4" />
                Suggest correction
              </Button>
            </div>
            <Textarea
              value={comment}
              onChange={(event) => onCommentChange(event.target.value)}
              placeholder="Example: Replace “many people” with a clearer phrase and check the grammar in this sentence."
              className="mt-3 min-h-[108px] rounded-2xl bg-background"
            />
          </section>

          <section className="min-h-0 space-y-3 rounded-2xl border bg-background p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-foreground">Feedback Type</p>
                <p className="text-sm text-muted-foreground">Grouped issue codes with hover explanations.</p>
              </div>
              <div className="text-xs text-muted-foreground">Step {Math.max(step, 1)} of 3</div>
            </div>
            <AbbreviationSelector selectedTypes={selectedTypes} onToggleType={onToggleType} />
          </section>

          <section className="space-y-3 rounded-2xl border bg-muted/20 p-3">
            <div>
              <p className="text-base font-semibold text-foreground">Preview before submit</p>
              <p className="text-sm text-muted-foreground">This is how the feedback bubble will appear.</p>
            </div>
            {previewAnnotation ? (
              <CommentBubble annotation={previewAnnotation} expanded previewOnly />
            ) : (
              <div className="rounded-2xl border border-dashed bg-background px-4 py-5 text-sm text-muted-foreground">
                Select a sentence, choose an issue, and write a comment to preview the feedback.
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="shrink-0 border-t bg-background px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {isEditing ? 'Editing an existing comment bubble.' : 'Apply the note to preview it before sending.'}
          </div>
          <div className="flex flex-wrap gap-2">
            {isEditing && onDelete && (
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={onDelete}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onApply} disabled={!canApply}>
              {isEditing ? 'Update Bubble' : 'Add Bubble'}
            </Button>
            <Button type="button" onClick={onSubmit} disabled={saving || !canSubmit}>
              {saving ? 'Submitting...' : 'Submit Feedback'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
