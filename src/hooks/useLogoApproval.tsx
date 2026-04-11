import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface LogoRequest {
  id: string;
  student_id: string;
  student_email: string;
  file_url: string;
  file_name: string;
  file_size: number;
  status: 'pending' | 'approved' | 'denied';
  requested_at: string;
  reviewed_by?: string;
  reviewed_at?: string;
  notes?: string;
}

export function useLogoApproval() {
  const [requests, setRequests] = useState<LogoRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  // Fetch all logo requests
  const fetchRequests = async (statusFilter?: string) => {
    try {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('logo_requests')
        .select('*')
        .order('requested_at', { ascending: false });

      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;

      setRequests(data || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch requests';
      setError(errorMessage);
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Approve a logo request
  const approveLogo = async (
    requestId: string,
    notes?: string
  ): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('logo_requests')
        .update({
          status: 'approved',
          reviewed_by: (await supabase.auth.getUser()).data.user?.id,
          reviewed_at: new Date().toISOString(),
          notes: notes || '',
        })
        .eq('id', requestId);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Logo approved!',
      });

      // Refresh the list
      await fetchRequests();
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to approve logo';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
      return false;
    }
  };

  // Deny a logo request
  const denyLogo = async (
    requestId: string,
    notes: string
  ): Promise<boolean> => {
    try {
      if (!notes.trim()) {
        toast({
          title: 'Error',
          description: 'Please provide a reason for denial',
          variant: 'destructive',
        });
        return false;
      }

      const { error } = await supabase
        .from('logo_requests')
        .update({
          status: 'denied',
          reviewed_by: (await supabase.auth.getUser()).data.user?.id,
          reviewed_at: new Date().toISOString(),
          notes: notes,
        })
        .eq('id', requestId);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Logo denied.',
      });

      // Refresh the list
      await fetchRequests();
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to deny logo';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
      return false;
    }
  };

  return {
    requests,
    loading,
    error,
    fetchRequests,
    approveLogo,
    denyLogo,
  };
}
