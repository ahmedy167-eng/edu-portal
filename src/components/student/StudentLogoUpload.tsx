import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Upload, CheckCircle, Clock, XCircle, AlertCircle } from "lucide-react";

export function StudentLogoUpload({ onUploadSuccess }: { onUploadSuccess?: () => void }) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [currentRequest, setCurrentRequest] = useState<any>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [user, setUser] = useState<any>(null);

  // Load authenticated user
  useEffect(() => {
    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        setUploadError("Authentication error. Please log in again.");
        return;
      }
      setUser(data.user);
    };
    loadUser();
  }, []);

  // Check existing request
  useEffect(() => {
    if (!user) return;

    const checkRequest = async () => {
      const { data } = await supabase
        .from("logo_requests")
        .select("*")
        .eq("student_id", user.id)
        .order("requested_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) setCurrentRequest(data);
      setCheckingStatus(false);
    };

    checkRequest();
  }, [user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("File must be under 5MB.");
      return;
    }

    setUploadError(null);
    setSelectedFile(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || !user) return;

    setUploading(true);
    setUploadError(null);

    try {
      const fileExt = selectedFile.name.split(".").pop();
      const filePath = `${user.id}/${Date.now()}.${fileExt}`;

      // Upload to storage
      const { error: storageError } = await supabase.storage
        .from("logos")
        .upload(filePath, selectedFile);

      if (storageError) throw storageError;

      setUploadProgress(70);

      // Insert request row
      const { data, error } = await supabase
        .from("logo_requests")
        .insert({
          student_id: user.id,
          student_email: user.email,
          file_path: filePath,
          status: "pending",
        })
        .select()
        .single();

      if (error) throw error;

      setUploadProgress(100);
      setCurrentRequest(data);
      setSelectedFile(null);
      setPreviewUrl("");
      onUploadSuccess?.();

    } catch (err: any) {
      setUploadError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case "denied":
        return <XCircle className="w-5 h-5 text-red-600" />;
      case "pending":
        return <Clock className="w-5 h-5 text-yellow-600" />;
      default:
        return null;
    }
  };

  if (checkingStatus) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Dashboard Logo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Customize Your Dashboard Logo</CardTitle>
        <CardDescription>
          Upload a logo for your dashboard. Admin approval required.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">

        {uploadError && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex gap-3">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <div>
              <p className="font-medium text-sm text-red-900">Upload Failed</p>
              <p className="text-sm text-red-700">{uploadError}</p>
            </div>
          </div>
        )}

        {!currentRequest || currentRequest.status === "denied" ? (
          <>
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileSelect}
                className="hidden"
                id="logo-upload"
                disabled={uploading}
              />
              <label htmlFor="logo-upload" className="cursor-pointer flex flex-col items-center gap-2">
                <Upload className="w-8 h-8 text-gray-400" />
                <p>{selectedFile ? selectedFile.name : "Click to select a logo"}</p>
                <p className="text-xs text-gray-500">PNG, JPG, WebP — Max 5MB</p>
              </label>
            </div>

            {previewUrl && (
              <div className="bg-gray-50 p-4 flex justify-center">
                <img src={previewUrl} className="max-h-40 object-contain" />
              </div>
            )}

            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="w-full"
            >
              {uploading ? "Uploading..." : "Submit for Approval"}
            </Button>
          </>
        ) : (
          <div className="p-4 rounded-lg bg-yellow-50 border border-yellow-200 flex gap-3">
            {getStatusIcon(currentRequest.status)}
            <div>
              <p className="font-medium capitalize">
                Status: {currentRequest.status}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
