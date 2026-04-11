import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getVideoRecordings, type VideoRecording } from '@/integrations/firebase/videoDB';
import { Video, Play, Download } from 'lucide-react';
import { toast } from 'sonner';

export function StudentVideoLibrary() {
  const [recordings, setRecordings] = useState<VideoRecording[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    fetchRecordings();
  }, []);

  const fetchRecordings = async () => {
    try {
      const data = await getVideoRecordings();
      setRecordings(data || []);
    } catch (error) {
      console.error('Error fetching recordings:', error);
      toast.error('Failed to load videos');
    } finally {
      setLoading(false);
    }
  };

  const downloadVideo = (recording: VideoRecording) => {
    // Create a link to download the base64 video
    const link = document.createElement('a');
    link.href = recording.video_url;
    link.download = `${recording.title.replace(/[^a-z0-9]/gi, '_')}.webm`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Download started');
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            Teacher Recordings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Video className="h-5 w-5" />
          Teacher Recordings
        </CardTitle>
        <CardDescription>Watch videos recorded by your teacher</CardDescription>
      </CardHeader>
      <CardContent>
        {recordings.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">No recordings available yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recordings.map((recording) => (
              <div
                key={recording.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition"
              >
                <div className="flex-1">
                  <h3 className="font-medium">{recording.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    Duration: {recording.duration}s •{' '}
                    {new Date(recording.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => setPlayingId(recording.id)}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4 mr-1" />
                    Watch
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadVideo(recording)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Video Player Dialog */}
        <Dialog open={playingId !== null} onOpenChange={() => setPlayingId(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {recordings.find((r) => r.id === playingId)?.title}
              </DialogTitle>
            </DialogHeader>
            {playingId && (
              <div className="space-y-2">
                <video
                  src={recordings.find((r) => r.id === playingId)?.video_url}
                  controls
                  className="w-full rounded-lg"
                  autoPlay
                />
                <div className="text-sm text-muted-foreground">
                  Duration: {recordings.find((r) => r.id === playingId)?.duration}s
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
