import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import HaveParty from '@/components/games/HaveParty';
import { ParticipanteCard } from '@/components/ui/ParticipanteCard';
import { ParticipanteService } from '@/services/ParticipanteService';

export default function HomeTab() {
  const router = useRouter();
  const [participantes, setParticipantes] = useState<any[]>([]);
  const [tipoCasal, setTipoCasal] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const carregarDados = async () => {
      const dados = await ParticipanteService.obterTodos();
      const tipo = await ParticipanteService.obterTipoCasal();
      
      setParticipantes(dados);
      setTipoCasal(tipo);
      setLoading(false);
    };

    carregarDados();
  }, []);

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#e91e63" /></View>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.tituloPrincipal}>Participantes</Text>
      <Text style={styles.subtitulo}>
        {tipoCasal === 'hetero' ? 'Casal (Ele x Ela)' : 'Casal'}
      </Text>

      {participantes.length > 0 ? (
        <View style={styles.cardsContainer}>
          {participantes.map((p, index) => (
            <ParticipanteCard 
              key={index}
              nickname={p.nickname} 
              idade={p.idade}
              orientacao={p.orientacao}
              genero={p.genero}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.textoVazio}>Nenhum participante cadastrado.</Text>
      )}

      <View style={styles.actionContainer}>
        <HaveParty />

        <TouchableOpacity 
          style={styles.botaoJogar}
          onPress={() => router.push('/game/HotGame')}
        >
          <Text style={styles.textoBotaoJogar}>Jogar</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: 20,
    paddingBottom: 40,
    backgroundColor: '#121212',
  },
  tituloPrincipal: { fontSize: 32, color: '#fff', fontWeight: 'bold', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 2 },
  subtitulo: { fontSize: 16, color: '#e91e63', fontWeight: 'bold', marginBottom: 30, textTransform: 'uppercase' },
  cardsContainer: { width: '100%', maxWidth: 900, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
  textoVazio: { color: '#aaa', fontSize: 16, marginBottom: 30 },
  
  actionContainer: {
    marginTop: 20,
    width: '100%',
    alignItems: 'center',
    gap: 20,
  },
  botaoJogar: {
    backgroundColor: '#e91e63',
    paddingVertical: 16,
    paddingHorizontal: 60,
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  textoBotaoJogar: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
});