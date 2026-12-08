import React, { useState, useCallback, useRef } from 'react';
import { useRouter, useFocusEffect } from "expo-router";
import {
  SafeAreaView, StyleSheet, Text, View, TouchableOpacity, Modal,
  Alert, Image, ScrollView, TextInput, Platform
} from "react-native";
import { escolherDaGaleria } from '../services/imagemGaleria';
import { BotaoHome } from "../components/home/BotaoHome";
import { FundoHome } from "../components/home/FundoHome";
import { CabecalhoHome } from "../components/home/CabecalhoHome";
import { ICONES_HOME } from "../components/home/imagensHome";
import { AuthService } from '../services/AuthService';
import { ProfileService, Perfil } from '../services/ProfileService';
import { useAmizades } from '../hooks/useAmizades';
import { AmigosSection } from '../components/amigos/AmigosSection';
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

  // Estados de Edição
  const [isEditando, setIsEditando] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editNickname, setEditNickname] = useState('');
  const [editIdade, setEditIdade] = useState('');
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

  // --- Lógica de Edição ---
  const iniciarEdicao = () => {
    if (perfil) {
      setEditNome(perfil.nome || '');
      setEditNickname(perfil.nickname || '');
      setEditIdade(String(perfil.idade || ''));
      setIsEditando(true);
    }
  };

  const salvarEdicao = async () => {
    if (!perfil) return;
    if (!(Number(editIdade) >= 18)) {
      if (Platform.OS === 'web') window.alert('É preciso ter 18 anos ou mais.');
      else Alert.alert("Atenção", "É preciso ter 18 anos ou mais.");
      return;
    }
    try {
      await ProfileService.atualizarPerfil(perfil.id, {
        nome: editNome,
        nickname: editNickname,
        idade: Number(editIdade)
      });
      const novoPerfil = await ProfileService.obterPerfilCompleto(perfil.id);
      setPerfil(novoPerfil);
      setIsEditando(false);
      Alert.alert("Sucesso", "Perfil atualizado!");
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    }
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



  // Imagens Padrão baseadas no gênero
  const getImagemPadrao = (genero: string) => {
    return genero === 'homem'
      ? 'https://cdn-icons-png.flaticon.com/512/4322/4322991.png' // Azul
      : 'https://cdn-icons-png.flaticon.com/512/4322/4322990.png'; // Rosa
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Fundo escuro com halos rosa/vinho */}
      <FundoHome />

      <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
        {/* Corações neon + "Jogo de Casais" */}
        <CabecalhoHome />

        {/* Os 7 botões, na ordem da referência */}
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
      </ScrollView>

      {/* MODAL DE PERFIL E AMIGOS */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitulo}>Meu Perfil</Text>

              {perfil && (
                <View style={styles.perfilCard}>
                  <TouchableOpacity onPress={handleAvatarClick} style={styles.avatarContainer} disabled={uploading}>
                    <Image
                      source={{
                        uri: perfil.avatar_url
                          ? `${perfil.avatar_url}?t=${new Date().getTime()}` // Força o cache a atualizar
                          : getImagemPadrao(perfil.genero)
                      }}
                      style={styles.avatar}
                    />
                    <Text style={styles.avatarHint}>{uploading ? 'Enviando...' : 'Mudar Foto'}</Text>
                    {/* Input escondido para Web */}
                    {Platform.OS === 'web' && (
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                        style={{ display: 'none' }}
                      />
                    )}
                  </TouchableOpacity>

                  {isEditando ? (
                    <View style={styles.editForm}>
                      <TextInput style={styles.input} value={editNome} onChangeText={setEditNome} placeholder="Nome" placeholderTextColor="#999" />
                      <TextInput style={styles.input} value={editNickname} onChangeText={setEditNickname} placeholder="Nickname" placeholderTextColor="#999" />
                      <TextInput style={styles.input} value={editIdade} onChangeText={setEditIdade} placeholder="Idade" keyboardType="numeric" placeholderTextColor="#999" />
                      <TouchableOpacity style={styles.btnSalvar} onPress={salvarEdicao}>
                        <Text style={styles.txtBtn}>Salvar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.btnCancelarEdit} onPress={() => setIsEditando(false)}>
                        <Text style={styles.txtCancelar}>Cancelar</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.infoContainer}>
                      <Text style={styles.infoText}><Text style={styles.infoLabel}>Nome:</Text> {perfil.nome}</Text>
                      <Text style={styles.emailText}>{emailUsuario}</Text>
                      <Text style={styles.infoText}><Text style={styles.infoLabel}>Nickname:</Text> {perfil.nickname}</Text>
                      <Text style={styles.infoText}><Text style={styles.infoLabel}>Idade:</Text> {perfil.idade}</Text>
                      <Text style={styles.infoText}><Text style={styles.infoLabel}>Gênero:</Text> {perfil.genero}</Text>
                      {conjuge && (
                        <Text style={styles.conjugeText}>💍 {descreverRelacionamento(perfil, conjuge)}</Text>
                      )}
                      <TouchableOpacity style={styles.btnEditar} onPress={iniciarEdicao}>
                        <Text style={styles.txtBtn}>Editar Perfil</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* PEDIDOS, BUSCA E LISTA DE AMIGOS */}
              {userId && <AmigosSection userId={userId} amizades={amizades} />}

              <TouchableOpacity style={styles.btnLogout} onPress={handleLogout}>
                <Text style={styles.textoBotao}>Sair da Conta</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.btnFechar} onPress={() => setModalVisible(false)}>
                <Text style={styles.textoFechar}>Fechar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#090608" },
  // Conteúdo colado no topo: logo/título perto do topo e botões logo abaixo
  conteudo: { flexGrow: 1, justifyContent: "flex-start", paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  menu: { width: "100%", maxWidth: 360, alignSelf: "center", gap: 14 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, width: '90%', maxWidth: 450, maxHeight: '85%' },
  modalTitulo: { color: '#fff', fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },

  perfilCard: { backgroundColor: '#2A2A2A', padding: 15, borderRadius: 12, marginBottom: 20, alignItems: 'center' },
  avatarContainer: { alignItems: 'center', marginBottom: 15 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: '#e91e63' },
  avatarHint: { color: '#e91e63', fontSize: 12, marginTop: 5, fontWeight: 'bold' },

  infoContainer: { width: '100%', alignItems: 'center' },
  infoText: { color: '#fff', fontSize: 16, marginBottom: 5 },
  infoLabel: { fontWeight: 'bold', color: '#e91e63' },
  emailText: { color: '#888', fontSize: 12, marginBottom: 10 },
  conjugeText: { color: '#ff80ab', fontSize: 16, fontWeight: 'bold', marginTop: 6, textAlign: 'center' },

  editForm: { width: '100%', gap: 10 },
  input: { backgroundColor: '#121212', color: '#fff', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#333' },

  btnEditar: { backgroundColor: '#4CAF50', padding: 10, borderRadius: 8, marginTop: 10, width: '100%', alignItems: 'center' },
  btnSalvar: { backgroundColor: '#4CAF50', padding: 10, borderRadius: 8, alignItems: 'center' },
  btnCancelarEdit: { padding: 10, alignItems: 'center' },

  btnLogout: { backgroundColor: '#e91e63', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  btnFechar: { padding: 15, alignItems: 'center' },

  textoBotao: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  textoFechar: { color: '#aaa', fontSize: 16 },
  txtBtn: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  txtCancelar: { color: '#aaa', fontSize: 14 },
});
