import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  saveVideoRecording,
  getVideoRecordings,
  deleteVideoRecording,
  type VideoRecording,
} from '@/integrations/firebase/videoDB';
import { Video, Play, Trash2, Upload, Square } from 'lucide-react';
import { toast } from 'sonner';

function getRecordingOptions(): MediaRecorderOptions {
  const preferredMimeTypes = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
  ];

  const mimeType = preferredMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));

  return {
    mimeType,
    videoBitsPerSecond: 700_000,
    audioBitsPerSecond: 96_000,
  };
}

export function VideoRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordings, setRecordings] = useState<VideoRecording[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [timer, setTimer] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef(0);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const MAX_DURATION = 12;

  useEffect(() => {
    void fetchRecordings();
  }, []);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }

      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    if (isRecording && timer >= MAX_DURATION) {
      stopRecording();
    }
  }, [timer, isRecording]);

  const fetchRecordings = async () => {
    try {
      const data = await getVideoRecordings();
      setRecordings(data || []);
    } catch {
      toast.error('Failed to load recordings');
    }
  };

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraReady(false);
  };

  const initializeCamera = async () => {
    try {
      if (streamRef.current) {
        if (videoRef.current) {
          videoRef.current.srcObject = streamRef.current;
        }
        setCameraReady(true);
        return streamRef.current;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, max: 854 },
          height: { ideal: 360, max: 480 },
          frameRate: { ideal: 24, max: 24 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      streamRef.current = stream;
      setCameraReady(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      return stream;
    } catch {
      setCameraReady(false);
      setCameraEnabled(false);
      toast.error('Unable to access camera.');
      return null;
    }
  };

  const toggleCamera = async (enabled: boolean) => {
    if (enabled) {
      setCameraEnabled(true);
      const stream = await initializeCamera();
      if (!stream) {
        setCameraEnabled(false);
      }
      return;
    }

    if (isRecording) {
      stopRecording();
    }

    setCameraEnabled(false);
    stopCameraStream();
  };

  const uploadRecording = async (blob: Blob, duration: number) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const title = `Recording - ${new Date().toLocaleString()}`;
      const file = new File(
        [blob],
        `recording_${Date.now()}.webm`,
        { type: 'video/webm' }
      );

      const savedRecording = await saveVideoRecording(
        title,
        duration,
        file,
        setUploadProgress
      );

      setRecordings((prev) => [savedRecording, ...prev]);
      setTimer(0);
      timerRef.current = 0;
      toast.success('Video uploaded successfully!');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed';
      toast.error(message);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const startRecording = async () => {
    try {
      if (!cameraEnabled) {
        toast.error('Turn the camera on before recording.');
        return;
      }

      const stream = await initializeCamera();
      if (!stream) return;

      const mediaRecorder = new MediaRecorder(stream, getRecordingOptions());
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstart = () => {
        setIsRecording(true);
        setTimer(0);
        timerRef.current = 0;
        timerIntervalRef.current = setInterval(() => {
          setTimer((prev) => {
            const nextValue = prev + 1;
            timerRef.current = nextValue;
            return nextValue;
          });
        }, 1000);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        void uploadRecording(blob, Math.max(timerRef.current, 1));
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      toast.error('Unable to access camera.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);

      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    }
  };

  const deleteRecording = async (id: string, url: string) => {
    try {
      await deleteVideoRecording(id, url);
      setRecordings((prev) => prev.filter((recording) => recording.id !== id));
      toast.success('Recording deleted');
    } catch {
      toast.error('Failed to delete recording');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Video Recorder</CardTitle>
        <CardDescription>Record 12-second videos and upload them automatically</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <video
          ref={videoRef}
          className="w-full rounded bg-black"
          autoPlay
          muted
          playsInline
        />

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border/70 bg-muted/20 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-foreground">Laptop camera access</p>
            <p className="text-sm text-muted-foreground">
              {cameraEnabled && cameraReady
                ? 'Camera is on and ready.'
                : 'Camera is off until you switch it on.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {cameraEnabled ? 'Switch off' : 'Switch on'}
            </span>
            <Switch
              checked={cameraEnabled}
              onCheckedChange={(checked) => void toggleCamera(checked)}
              disabled={isUploading}
              aria-label="Toggle laptop camera"
            />
          </div>
        </div>

        {!isRecording && !isUploading && (
          <Button onClick={startRecording} disabled={!cameraEnabled || !cameraReady}>
            <Video className="mr-2" /> Start Recording
          </Button>
        )}

        {isRecording && (
          <Button onClick={stopRecording}>
            <Square className="mr-2" /> Stop Recording
          </Button>
        )}

        {isUploading && (
          <div className="space-y-2">
            <Button disabled>
              <Upload className="mr-2" />
              {`Uploading... ${uploadProgress}%`}
            </Button>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {recordings.map((recording) => (
          <div key={recording.id} className="flex items-center justify-between">
            <span>{recording.title}</span>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setPlayingId(recording.id || null)}>
                <Play size={16} />
              </Button>
              <Button
                size="sm"
                onClick={() => deleteRecording(recording.id!, recording.video_url)}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </div>
        ))}

        <Dialog open={!!playingId} onOpenChange={() => setPlayingId(null)}>
          <DialogContent>
            {playingId && (
              <video
                src={recordings.find((recording) => recording.id === playingId)?.video_url}
                controls
                autoPlay
                className="w-full"
              />
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
