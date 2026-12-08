import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Platform, Animated, KeyboardAvoidingView } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { InputCustomizado } from '../../components/ui/InputCustomizado';
import { RadioGroup } from '../../components/ui/RadioGroup';
import { AuthService } from '../../services/AuthService';

const OPCOES_ORIENTACAO = [
  { label: 'Hetero', valor: 'hetero' },
  { label: 'Bi', valor: 'bi' },
  { label: 'Homo', valor: 'homo' },
  { label: 'Pan', valor: 'pan' },
  { label: 'Trans', valor: 'trans' },
];

export default function LoginScreen() {
  const router = useRouter();
  // Veio da área administrativa sem estar logado
  const { voltar } = useLocalSearchParams<{ voltar?: string }>();
  const vemDoAdmin = voltar === 'admin';
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);

  const [nome, setNome] = useState('');
  const [nickname, setNickname] = useState('');
  const [idade, setIdade] = useState('');
  const [orientacao, setOrientacao] = useState('hetero');
  const [genero, setGenero] = useState<'homem' | 'mulher'>('homem');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  // Retorno visual do login: vermelho piscando no erro, verde ao entrar
  const [estadoLogin, setEstadoLogin] = useState<'normal' | 'erro' | 'ok'>('normal');
  const [mensagemLogin, setMensagemLogin] = useState('');
  const brilho = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const piscarErro = () => {
    brilho.stopAnimation();
    brilho.setValue(0);
    Animated.sequence([
      Animated.loop(
        Animated.sequence([
          Animated.timing(brilho, { toValue: 1, duration: 180, useNativeDriver: true }),
          Animated.timing(brilho, { toValue: 0.15, duration: 180, useNativeDriver: true }),
        ]),
        { iterations: 3 }
      ),
      Animated.timing(brilho, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  };

  const limparErro = () => {
    if (estadoLogin !== 'erro') return;
    setEstadoLogin('normal');
    setMensagemLogin('');
    brilho.stopAnimation();
    brilho.setValue(0);
  };

  const traduzirErro = (msg: string) => {
    if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
    if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail antes de entrar.';
    return msg;
  };

  const alternarModo = () => {
    limparErro();
    setIsLogin(!isLogin);
  };

  const handleAuth = async () => {
    if (estadoLogin === 'ok') return;
    if (!email || !senha || (!isLogin && (!nome || !nickname || !idade))) {
      Alert.alert("Atenção", "Preencha todos os campos obrigatórios.");
      return;
    }

    if (!isLogin && !(Number(idade) >= 18)) {
      if (Platform.OS === 'web') window.alert('O cadastro é só para maiores de 18 anos.');
      else Alert.alert("Atenção", "O cadastro é só para maiores de 18 anos.");
      return;
    }

    try {
      setLoading(true);
      if (isLogin) {
        try {
          await AuthService.login(email, senha);
        } catch (error: any) {
          setEstadoLogin('erro');
          setMensagemLogin(traduzirErro(error.message));
          setSenha('');
          piscarErro();
          return;
        }
        // Login certo: glow verde e entra logo depois
        setEstadoLogin('ok');
        setMensagemLogin('Login realizado!');
        brilho.stopAnimation();
        Animated.timing(brilho, { toValue: 1, duration: 250, useNativeDriver: true }).start();
        timer.current = setTimeout(() => router.replace(vemDoAdmin ? '/admin' : '/'), 800);
      } else {
        const resultado = await AuthService.cadastrar(
          nome, nickname, Number(idade), orientacao, genero, email, senha
        );
        
        if (resultado.precisaConfirmar) {
          Alert.alert(
            "Confirme seu e-mail",
            `Enviamos um link de confirmação para ${email}. Após clicar no link, volte e faça login.`,
            [{ text: "OK", onPress: () => setIsLogin(true) }]
          );
        } else {
          Alert.alert("Sucesso", "Conta criada com sucesso!");
          router.replace('/home');
        }
      }
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    // Sobe o formulário quando o teclado abre, para ver o que está digitando
    <KeyboardAvoidingView style={styles.tela} behavior={Platform.OS === 'web' ? undefined : 'padding'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 80} // altura da barra do "← Voltar" no topo
    >
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.contentWrapper}>
        <Text style={styles.titulo}>{isLogin ? 'Login' : 'Criar Conta'}</Text>
        {vemDoAdmin && <Text style={styles.aviso}>Faça login para acessar a área administrativa.</Text>}

        <View style={styles.form}>
          {!isLogin && (
            <>
              <InputCustomizado label="Nome" placeholder="Seu nome" value={nome} onChangeText={setNome} />
              <InputCustomizado label="Nickname" placeholder="Seu apelido no jogo" value={nickname} onChangeText={setNickname} autoCapitalize="none" />
              <InputCustomizado label="Idade" placeholder="Ex: 25" keyboardType="numeric" value={idade} onChangeText={setIdade} />
              
              <Text style={styles.label}>Gênero</Text>
              <RadioGroup 
                opcoes={[
                  { label: 'Homem', valor: 'homem' },
                  { label: 'Mulher', valor: 'mulher' }
                ]} 
                valorSelecionado={genero} 
                onChange={(val) => setGenero(val as 'homem' | 'mulher')} 
              />

              <Text style={styles.label}>Orientação Sexual</Text>
              <RadioGroup opcoes={OPCOES_ORIENTACAO} valorSelecionado={orientacao} onChange={setOrientacao} />
            </>
          )}
          
          <InputCustomizado
            label="E-mail"
            placeholder="seu@email.com"
            value={email}
            onChangeText={t => { setEmail(t); limparErro(); }}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={estadoLogin !== 'ok'}
            destaque={isLogin && estadoLogin !== 'normal' ? estadoLogin : undefined}
            brilho={brilho}
          />
          <InputCustomizado
            label="Senha"
            placeholder="******"
            value={senha}
            onChangeText={t => { setSenha(t); limparErro(); }}
            onSubmitEditing={handleAuth}
            senha
            editable={estadoLogin !== 'ok'}
            destaque={isLogin && estadoLogin !== 'normal' ? estadoLogin : undefined}
            brilho={brilho}
          />

          {isLogin && estadoLogin === 'erro' && <Text style={styles.avisoErro}>{mensagemLogin}</Text>}
          {isLogin && estadoLogin === 'ok' && <Text style={styles.avisoOk}>{mensagemLogin}</Text>}

          <TouchableOpacity
            style={[styles.botao, estadoLogin === 'ok' && styles.botaoOk]}
            onPress={handleAuth}
            disabled={loading || estadoLogin === 'ok'}
          >
            <Text style={styles.textoBotao}>
              {estadoLogin === 'ok' ? 'Entrando...' : loading ? 'Carregando...' : (isLogin ? 'Entrar' : 'Cadastrar')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.botaoAlternar} onPress={alternarModo}>
            <Text style={styles.textoAlternar}>{isLogin ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Faça login'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  container: { flexGrow: 1, backgroundColor: '#121212', justifyContent: 'center', padding: 20 },
  contentWrapper: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  titulo: { fontSize: 32, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 40 },
  aviso: { color: '#ffb300', textAlign: 'center', marginTop: -24, marginBottom: 24 },
  form: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12 },
  label: { fontSize: 14, fontWeight: 'bold', color: '#fff', marginBottom: 5, marginTop: 5 },
  botao: { backgroundColor: '#e91e63', padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  textoBotao: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  botaoOk: { backgroundColor: '#00a152' },
  avisoErro: { color: '#ff1744', textAlign: 'center', fontWeight: 'bold', marginTop: 2 },
  avisoOk: { color: '#00e676', textAlign: 'center', fontWeight: 'bold', marginTop: 2 },
  botaoAlternar: { marginTop: 15, alignItems: 'center' },
  textoAlternar: { color: '#aaa', fontSize: 14 },
});