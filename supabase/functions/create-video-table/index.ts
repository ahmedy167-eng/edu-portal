import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.5';

// This Edge Function creates the admin_video_recordings table if it doesn't exist
// It calls a database function with admin privileges

export default async (req: Request) => {
  try {
    // Create admin client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Call the database function to initialize the table
    const { data, error } = await supabase.rpc('init_video_recordings_table');

    if (error) {
      console.error('Error initializing video table:', error);
      
      // If the function doesn't exist yet (before migration is applied),
      // provide helpful message
      if (error.message?.includes('does not exist') || error.message?.includes('not found')) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'Initialization function not yet deployed. Please run migrations.',
            error: error.message,
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      }

      throw error;
    }

    return new Response(
      JSON.stringify({
        success: true,
        data,
        message: 'Video table initialized successfully',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-video-table function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
