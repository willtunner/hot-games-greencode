import 'react-native-url-polyfill/auto'; // Necessário para funcionar no React Native
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_URL = 'https://dhvywcbdcezfyzvmsbvv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_8DMoSSIBUAr-V8djgEU2ig_xG77D_Xh';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // Desabilita para não conflitar com o Expo Router
  },
});