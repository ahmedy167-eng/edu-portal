import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';

import { auth, db } from '@/integrations/firebase/client';
import type { EssayAnnotation } from '@/components/feedback/feedback-config';

const INLINE_FEEDBACK_COLLECTION = 'inline_feedback';
let firebaseAuthPromise: Promise<void> | null = null;

const ensureFirebaseAuth = async () => {
  if (auth.currentUser) return;

  if (!firebaseAuthPromise) {
    firebaseAuthPromise = new Promise<void>((resolve, reject) => {
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
          unsubscribe();
          resolve();
        }
      });

      signInAnonymously(auth).catch((error) => {
        unsubscribe();
        reject(error);
      });
    }).catch((error) => {
      firebaseAuthPromise = null;
      throw error;
    });
  }

  await firebaseAuthPromise;
};

interface InlineFeedbackRecord {
  submissionId: string;
  annotations: EssayAnnotation[];
  updatedAt: unknown;
}

export const loadInlineFeedbackBySubmissionId = async (): Promise<Record<string, EssayAnnotation[]>> => {
  return loadInlineFeedbackBySubmissionIds();
};

export const loadInlineFeedbackBySubmissionIds = async (
  submissionIds?: string[],
): Promise<Record<string, EssayAnnotation[]>> => {
  await ensureFirebaseAuth();

  if (submissionIds) {
    if (submissionIds.length === 0) {
      return {};
    }

    const records = await Promise.all(submissionIds.map(async (submissionId) => {
      const record = await getDoc(doc(db, INLINE_FEEDBACK_COLLECTION, submissionId));

      if (!record.exists()) {
        return [submissionId, []] as const;
      }

      const data = record.data() as Partial<InlineFeedbackRecord> & { annotations?: unknown };
      const annotations = Array.isArray(data.annotations) ? (data.annotations as EssayAnnotation[]) : [];
      return [submissionId, annotations] as const;
    }));

    return Object.fromEntries(records);
  }

  const snapshot = await getDocs(collection(db, INLINE_FEEDBACK_COLLECTION));

  return snapshot.docs.reduce<Record<string, EssayAnnotation[]>>((acc, record) => {
    const data = record.data() as Partial<InlineFeedbackRecord> & { annotations?: unknown };
    const submissionId = typeof data.submissionId === 'string' ? data.submissionId : record.id;
    const annotations = Array.isArray(data.annotations) ? (data.annotations as EssayAnnotation[]) : [];

    acc[submissionId] = annotations;
    return acc;
  }, {});
};

export const saveInlineFeedbackForSubmission = async (
  submissionId: string,
  annotations: EssayAnnotation[],
) => {
  await ensureFirebaseAuth();

  await setDoc(
    doc(db, INLINE_FEEDBACK_COLLECTION, submissionId),
    {
      submissionId,
      annotations,
      updatedAt: serverTimestamp(),
    } satisfies InlineFeedbackRecord,
    { merge: true },
  );
};
