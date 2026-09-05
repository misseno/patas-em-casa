import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qspxwyatyyfspceveyby.supabase.co';
const supabaseAnonKey = 'sb_publishable_G5U5AXB9Gc6w2-kycSvt8w_UHfzvDx0';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function test() {
  const { data, error } = await supabase.from('pets').select('*').order('created_at', { ascending: false });
  if (error) console.error(error);
  console.log(JSON.stringify(data, null, 2));
}

test();
