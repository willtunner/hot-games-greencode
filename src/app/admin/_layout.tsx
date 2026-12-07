import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';

// Toda a área /admin exige login e role = 'admin' na tabela profiles.
// Sem login: vai para o login e volta para cá depois. Logado sem ser admin: volta ao início.
export default function AdminLayout() {
  // undefined = ainda verificando
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [ehAdmin, setEhAdmin] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    // Se sair da conta com o admin aberto, volta para o login
    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => setSessao(novaSessao));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = sessao?.user.id;

  useEffect(() => {
    if (!userId) return;
    let ativo = true;
    setEhAdmin(undefined);
    supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (ativo) setEhAdmin(!error && data?.role === 'admin');
      });
    return () => { ativo = false; };
  }, [userId]);

  const carregando = (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' }}>
      <ActivityIndicator size="large" color="#e91e63" />
    </View>
  );

  if (sessao === undefined) return carregando;

  if (!sessao) {
    return <Redirect href={{ pathname: '/online/login', params: { voltar: 'admin' } }} />;
  }

  if (ehAdmin === undefined) return carregando;
  if (!ehAdmin) return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
