import React, { useState, useCallback, useRef } from 'react';
import { useRouter, useFocusEffect } from "expo-router";
import { SafeAreaView, StyleSheet, View, Alert, ScrollView, Platform, ActivityIndicator } from "react-native";
import { escolherDaGaleria } from '../services/imagemGaleria';
import { BotaoHome } from "../components/home/BotaoHome";
import { FundoHome } from "../components/home/FundoHome";
import { CabecalhoHome } from "../components/home/CabecalhoHome";
import { ICONES_HOME } from "../components/home/imagensHome";
import { AuthService } from '../services/AuthService';
import { ProfileService, Perfil } from '../services/ProfileService';
import { useAmizades } from '../hooks/useAmizades';
import { PerfilModal } from '../components/perfil/PerfilModal';
import { RelacionamentoService, Relacionamento, descreverRelacionamento } from '../services/RelacionamentoService';
import { AdminSessao } from '../services/AdminSessao';

export default function Index() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [emailUsuario, setEmailUsuario] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  // Cônjuge confirmado e pedidos de cônjuge esperando resposta
  const [conjuge, setConjuge] = useState<Relacionamento | null>(null);
  const [pedidosConjuge, setPedidosConjuge] = useState(0);
  // Os botões só aparecem depois de saber se está logado e quem é (evita "Entrar" piscando e Admin surgindo depois)
  const [carregouInicio, setCarregouInicio] = useState(false);

  const [uploading, setUploading] = useState(false);

  // Ref para o input de arquivo (Web)
  const fileInputRef = useRef<any>(null);

  // Amizades: fica ouvindo em tempo real enquanto o usuário estiver logado
  const amizades = useAmizades(userId);
  const { recarregar } = amizades;
  const totalPedidos = amizades.recebidos.length;

  // Roda toda vez que a tela ganha foco (inclusive ao voltar do login)
  useFocusEffect(
    useCallback(() => {
      const checkLogin = async () => {
       try {
        const user = await AuthService.obterUsuarioAtual();
        setIsLoggedIn(!!user);
        setUserId(user?.id ?? null);
        setEmailUsuario(user?.email || '');
        setPerfil(user ? await ProfileService.obterPerfilCompleto(user.id) : null);
        try {
          const situacao = user ? await RelacionamentoService.minhaSituacao() : null;
          setConjuge(situacao?.atual ?? null);
          setPedidosConjuge(situacao?.recebidos.length ?? 0);
        } catch {
          // Sem o sql/conjuge.sql ainda: segue sem a parte de cônjuge
          setConjuge(null);
          setPedidosConjuge(0);
        }
       } catch (error) {
        console.error('Erro ao carregar o início:', error);
       } finally {
        setCarregouInicio(true);
       }
      };
      checkLogin();
      recarregar();
    }, [recarregar])
  );

  const handleCasalClick = () => {
    if (!isLoggedIn) {
      Alert.alert("Atenção", "Você precisa estar logado para jogar.", [
        { text: "Fazer Login", onPress: () => router.push("/online/login") }
      ]);
      return;
    }
    router.push("/casal/tipo");
  };

  const abrirGrupo = (formato: 'casais') => {
    if (isLoggedIn) router.push({ pathname: '/grupo', params: { formato } });
    else router.push('/online/login');
  };

  const handleOnlineClick = () => {
    if (isLoggedIn) {
      recarregar();
      setModalVisible(true);
    } else {
      router.push("/online/login");
    }
  };

  const handleLogout = async () => {
    try {
      await AuthService.logout();
      await AdminSessao.encerrar(); // ao sair da conta, o painel admin pede a senha de novo
      setModalVisible(false);
      setIsLoggedIn(false);
      setUserId(null);
      setPerfil(null);
      setEmailUsuario('');
      setConjuge(null);
      setPedidosConjuge(0);
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    }
  };

  // --- Edição do perfil (a janela mostra o erro, se houver) ---
  const salvarPerfil = async (dados: { nome: string; nickname: string; idade: number }) => {
    if (!perfil) return;
    await ProfileService.atualizarPerfil(perfil.id, dados);
    setPerfil(await ProfileService.obterPerfilCompleto(perfil.id));
  };

  // --- Lógica de Upload de Avatar ---
  const handleAvatarClick = () => {
    if (Platform.OS === 'web') {
      fileInputRef.current?.click();
    } else {
      selecionarImagemMobile();
    }
  };

  const handleFileChange = async (event: any) => {
    const file = event.target.files[0];
    if (!file || !perfil) return;

    const fileExt = file.name.split('.').pop() || 'jpg';
    processarUpload(file, fileExt);
  };

  const selecionarImagemMobile = async () => {
    try {
      const imagem = await escolherDaGaleria({ aspect: [1, 1] });
      if (imagem) await processarUpload(imagem.bytes, imagem.ext);
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    }
  };

  const processarUpload = async (fileBody: any, fileExt: string) => {
    if (!perfil) return;
    try {
      setUploading(true);

      // Faz o upload do ArrayBuffer
      const url = await ProfileService.uploadAvatar(perfil.id, fileBody, fileExt);

      // Salva a URL no banco
      await ProfileService.atualizarPerfil(perfil.id, { avatar_url: url });

      // Atualiza o estado forçando a re-renderização
      setPerfil((prev) => prev ? { ...prev, avatar_url: url } : null);

      Alert.alert("Sucesso", "Foto atualizada!");
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    } finally {
      setUploading(false);
    }
  };



  return (
    <SafeAreaView style={styles.container}>
      {/* Fundo escuro com halos rosa/vinho */}
      <FundoHome />

      <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
        {/* Corações neon + "Jogo de Casais" */}
        <CabecalhoHome />

        {/* Os 7 botões, na ordem da referência (carregando até saber quem está logado) */}
        {!carregouInicio ? (
          <ActivityIndicator size="large" color="#FF2E79" style={styles.carregando} />
        ) : (
        <View style={styles.menu}>
          <BotaoHome titulo="Casal" icone={ICONES_HOME.casal.fonte} proporcaoIcone={ICONES_HOME.casal.proporcao} onPress={handleCasalClick} />
          <BotaoHome
            titulo="Trisal"
            icone={ICONES_HOME.trisal.fonte}
            proporcaoIcone={ICONES_HOME.trisal.proporcao}
            onPress={() => isLoggedIn ? router.push('/trio/tipo') : router.push('/online/login')}
          />
          <BotaoHome titulo="Casais" icone={ICONES_HOME.casais.fonte} proporcaoIcone={ICONES_HOME.casais.proporcao} onPress={() => abrirGrupo('casais')} />

          {/* Logado: "Meu Perfil" com ponto verde e nº de pedidos de amizade */}
          <BotaoHome
            titulo={isLoggedIn ? "Meu Perfil" : "Entrar"}
            icone={ICONES_HOME.perfil.fonte}
            proporcaoIcone={ICONES_HOME.perfil.proporcao}
            onPress={handleOnlineClick}
            online={isLoggedIn}
            contador={totalPedidos}
          />

          <BotaoHome
            titulo="Games"
            icone={ICONES_HOME.games.fonte}
            proporcaoIcone={ICONES_HOME.games.proporcao}
            onPress={() => router.push(isLoggedIn ? "/games" : "/online/login")}
          />

          {/* Nº de pedidos de cônjuge esperando resposta */}
          <BotaoHome
            titulo="Configurações"
            icone={ICONES_HOME.configuracao.fonte}
            proporcaoIcone={ICONES_HOME.configuracao.proporcao}
            onPress={() => router.push('/configuracoes')}
            contador={pedidosConjuge}
          />

          {/* Só aparece para quem tem role = 'admin' na tabela profiles */}
          {perfil?.role === 'admin' && (
            <BotaoHome titulo="Admin" icone={ICONES_HOME.admin.fonte} proporcaoIcone={ICONES_HOME.admin.proporcao} onPress={() => router.push("/admin")} />
          )}
        </View>
        )}
      </ScrollView>

      {/* Input escondido para escolher a foto na Web */}
      {Platform.OS === 'web' && (
        <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" style={{ display: 'none' }} />
      )}

      {/* MODAL DE PERFIL E AMIGOS */}
      <PerfilModal
        visivel={modalVisible}
        perfil={perfil}
        email={emailUsuario}
        relacionamento={perfil && conjuge ? descreverRelacionamento(perfil, conjuge) : null}
        userId={userId}
        amizades={amizades}
        enviandoFoto={uploading}
        onMudarFoto={handleAvatarClick}
        onSalvar={salvarPerfil}
        onSair={handleLogout}
        onFechar={() => setModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#090608" },
  // Logo e botões centralizados na tela (vertical e horizontal), na web e no celular
  conteudo: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, paddingVertical: 24 },
  menu: { width: "100%", maxWidth: 360, alignSelf: "center", gap: 14 },
  carregando: { marginTop: 40 },
});
