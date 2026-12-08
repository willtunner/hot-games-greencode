import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { AdminSessao } from '../../services/AdminSessao';

// Toda a área /admin exige login e role = 'admin' na tabela profiles.
// Sem login: vai para o login e volta para cá depois. Logado sem ser admin: volta ao início.
// Além disso, o painel exige a senha do admin, que vale por 1 hora (AdminSessao):
//  - com a sessão valendo, o botão ADMIN entra direto no painel;
//  - quando a hora acaba, sai do painel e pede a senha de novo.
export default function AdminLayout() {
  const caminho = usePathname();
  const naTelaDeSenha = caminho === '/admin';

  // undefined = ainda verificando
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [ehAdmin, setEhAdmin] = useState<boolean | undefined>(undefined);
  const [expira, setExpira] = useState<number | null | undefined>(undefined);
  const expirou = useRef(false); // a hora acabou com o painel aberto: mostra o aviso na tela de senha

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

  // Lê a sessão do painel uma vez e depois só acompanha quando ela abre/fecha.
  // (Não pode voltar a "carregando" ao trocar de tela: isso desmonta a navegação do admin.)
  useEffect(() => {
    if (!userId || !ehAdmin) return;
    let ativo = true;
    AdminSessao.expiraEm(userId).then(v => { if (ativo) setExpira(v); });
    const parar = AdminSessao.ouvir(s => {
      if (ativo) setExpira(s && s.userId === userId && s.expira > Date.now() ? s.expira : null);
    });
    return () => { ativo = false; parar(); };
  }, [userId, ehAdmin]);

  // Quando a hora acabar: encerra e volta para a senha, mesmo com o painel aberto
  useEffect(() => {
    if (!expira) return;
    expirou.current = false; // sessão nova valendo
    const t = setTimeout(() => {
      expirou.current = true;
      AdminSessao.encerrar(); // avisa este layout, que leva para a tela de senha
    }, Math.max(0, expira - Date.now()));
    return () => clearTimeout(t);
  }, [expira]);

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

  if (expira === undefined) return carregando;
  // Sessão valendo: o botão ADMIN pula a senha
  if (naTelaDeSenha && expira) return <Redirect href="/admin/dashboard" />;
  // Sem sessão (ou expirada): qualquer tela do painel pede a senha
  if (!naTelaDeSenha && !expira) {
    return <Redirect href={expirou.current ? { pathname: '/admin', params: { expirou: '1' } } : '/admin'} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
