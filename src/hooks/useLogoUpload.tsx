import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface LogoUploadRequest {
  file: File;
  studentId: string;
  studentEmail: string;
}

interface LogoResponse {
  message: string;
  requestId?: string;
  error?: string;
}

export function useLogoUpload() {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { toast } = useToast();

  const uploadLogo = async ({
    file,
    studentId,
    studentEmail,
  }: LogoUploadRequest): Promise<LogoResponse> => {
    try {
      setUploading(true);
      setUploadProgress(10);

      // Validate file
      if (!file) {
        const msg = 'Please select a file';
        toast({
          title: 'Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      // Check file size (max 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        const msg = 'File must be less than 5MB';
        toast({
          title: 'File Too Large',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      // Check file type
      const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        const msg = 'Only PNG, JPG, and WebP images are allowed';
        toast({
          title: 'Invalid File Type',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      setUploadProgress(25);

      // Get authenticated user first
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        console.error('Auth error:', authError);
        const msg = 'Authentication error. Please log in again.';
        toast({
          title: 'Auth Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      if (!user) {
        const msg = 'User not authenticated';
        toast({
          title: 'Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      setUploadProgress(35);

      // Create a unique file name
      const fileName = `${studentId}-${Date.now()}-${file.name}`;
      const filePath = `${studentId}/${fileName}`;

      console.log('Uploading file to storage:', filePath);

      // Upload to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('logo-requests')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        let msg = uploadError.message;
        
        // Check if bucket doesn't exist
        if (uploadError.message.includes('Bucket not found') || uploadError.message.includes('does not exist')) {
          msg = 'Storage bucket not configured. Please contact admin.';
        }
        
        toast({
          title: 'Upload Failed',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      if (!uploadData) {
        const msg = 'Upload completed but no data returned';
        console.error(msg);
        toast({
          title: 'Upload Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      setUploadProgress(50);

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from('logo-requests').getPublicUrl(filePath);

      console.log('Public URL:', publicUrl);

      setUploadProgress(65);

      // Create logo request record in database
      const { data: requestData, error: requestError } = await supabase
        .from('logo_requests')
        .insert({
          student_id: studentId,
          student_email: studentEmail,
          file_url: publicUrl,
          file_name: file.name,
          file_size: file.size,
          status: 'pending',
        })
        .select()
        .single();

      if (requestError) {
        console.error('Database error:', requestError);
        const msg = requestError.message || 'Failed to create logo request';
        toast({
          title: 'Database Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      if (!requestData) {
        const msg = 'Database insert completed but no data returned';
        console.error(msg);
        toast({
          title: 'Error',
          description: msg,
          variant: 'destructive',
        });
        return { message: msg, error: msg };
      }

      setUploadProgress(100);

      toast({
        title: 'Success!',
        description:
          'Logo uploaded! Waiting for admin/teacher approval.',
      });

      return {
        message: 'Logo uploaded successfully',
        requestId: requestData.id,
      };
    } catch (error) {
      console.error('Upload error:', error);
      const msg = error instanceof Error ? error.message : 'Upload failed';
      toast({
        title: 'Error',
        description: msg,
        variant: 'destructive',
      });
      return { message: msg, error: msg };
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 500);
    }
  };

  return { uploadLogo, uploading, uploadProgress };
}
