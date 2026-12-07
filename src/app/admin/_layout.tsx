import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';

// Toda a área /admin exige login: sem sessão, vai para o login e volta para cá depois
export default function AdminLayout() {
  // undefined = ainda verificando
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    // Se sair da conta com o admin aberto, volta para o login
    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => setSessao(novaSessao));
    return () => data.subscription.unsubscribe();
  }, []);

  if (sessao === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' }}>
        <ActivityIndicator size="large" color="#e91e63" />
      </View>
    );
  }

  if (!sessao) {
    return <Redirect href={{ pathname: '/online/login', params: { voltar: 'admin' } }} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
