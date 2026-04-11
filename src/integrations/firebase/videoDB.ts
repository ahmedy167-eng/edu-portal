import { collection, addDoc, deleteDoc, doc, getDocs } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { db, storage } from "@/integrations/firebase/client";

export interface VideoRecording {
  id?: string;
  title: string;
  video_url: string;
  duration: number;
  created_at: Date;
}

export const saveVideoRecording = async (
  title: string,
  duration: number,
  file: File,
  onProgress?: (progress: number) => void
): Promise<VideoRecording> => {
  const storageRef = ref(storage, `videos/${Date.now()}_${file.name}`);
  const uploadTask = uploadBytesResumable(storageRef, file);

  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        if (!onProgress || snapshot.totalBytes === 0) return;
        onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
      },
      reject,
      () => resolve()
    );
  });

  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
  const createdAt = new Date();

  const docRef = await addDoc(collection(db, "admin_videos"), {
    title,
    video_url: downloadURL,
    duration,
    created_at: createdAt,
  });

  return {
    id: docRef.id,
    title,
    video_url: downloadURL,
    duration,
    created_at: createdAt,
  };
};

export const getVideoRecordings = async (): Promise<VideoRecording[]> => {
  const snapshot = await getDocs(collection(db, "admin_videos"));

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as Omit<VideoRecording, "id">),
  }));
};

export const deleteVideoRecording = async (
  id: string,
  videoUrl: string
) => {
  await deleteDoc(doc(db, "admin_videos", id));

  const storageRef = ref(storage, videoUrl);
  await deleteObject(storageRef);
};
