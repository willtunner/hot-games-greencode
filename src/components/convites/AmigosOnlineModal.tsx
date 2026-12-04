import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Perfil } from '../../services/ProfileService';

interface Props {
  visivel: boolean;
  amigos: Perfil[]; // compatíveis, com os online primeiro
  online: ReadonlySet<string>;
  ocupado: boolean;
  erro: string;
  onConvidar: (amigo: Perfil) => void;
  onFechar: () => void;
}

const imagemPadrao = (genero: string) =>
  genero === 'homem'
    ? 'https://cdn-icons-png.flaticon.com/512/4322/4322991.png'
    : 'https://cdn-icons-png.flaticon.com/512/4322/4322990.png';

export function AmigosOnlineModal({ visivel, amigos, online, ocupado, erro, onConvidar, onFechar }: Props) {
  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Convidar amigo</Text>
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          <ScrollView>
            {amigos.length === 0 && <Text style={styles.vazio}>Nenhum amigo compatível com essa formação.</Text>}
            {amigos.map(a => (
              <View key={a.id} style={styles.item}>
                <View>
                  <Image source={{ uri: a.avatar_url || imagemPadrao(a.genero) }} style={styles.avatar} />
                  {online.has(a.id) && <View style={styles.ponto} />}
                </View>
                <View style={styles.dados}>
                  <Text style={styles.nome} numberOfLines={1}>{a.nickname || a.nome}</Text>
                  <Text style={styles.status}>{online.has(a.id) ? 'Online' : 'Offline'}</Text>
                </View>
                <TouchableOpacity style={styles.botao} onPress={() => onConvidar(a)} disabled={ocupado}>
                  <Text style={styles.txt}>Convidar para partida</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.fechar} onPress={onFechar}>
            <Text style={styles.txtFechar}>Fechar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  caixa: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, width: '92%', maxWidth: 440, maxHeight: '80%' },
  titulo: { color: '#fff', fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 15 },
  erro: { color: '#ffb300', textAlign: 'center', marginBottom: 10 },
  vazio: { color: '#aaa', textAlign: 'center', marginVertical: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#2A2A2A', padding: 10, borderRadius: 8, marginBottom: 8 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  ponto: { position: 'absolute', right: -1, bottom: -1, width: 13, height: 13, borderRadius: 7, backgroundColor: '#4CAF50', borderWidth: 2, borderColor: '#2A2A2A' },
  dados: { flex: 1 },
  nome: { color: '#fff', fontSize: 16 },
  status: { color: '#aaa', fontSize: 12 },
  botao: { backgroundColor: '#e91e63', padding: 8, borderRadius: 6 },
  txt: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  fechar: { padding: 12, alignItems: 'center' },
  txtFechar: { color: '#aaa', fontSize: 16 },
});