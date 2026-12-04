import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';

interface Props {
  nickname: string;
  idade: number;
  orientacao: string;
  genero: 'homem' | 'mulher';
}

export function ParticipanteCard({ nickname, idade, orientacao, genero }: Props) {
  const isHomem = genero === 'homem';
  
  const corFundo = isHomem ? '#E3F2FD' : '#FCE4EC';
  const corBorda = isHomem ? '#1976D2' : '#E91E63';
  const corTexto = isHomem ? '#0D47A1' : '#880E4F';
  
  const imagemPadrao = isHomem 
    ? 'https://cdn-icons-png.flaticon.com/512/4322/4322991.png' 
    : 'https://cdn-icons-png.flaticon.com/512/4322/4322990.png';

  return (
    <View style={[styles.card, { backgroundColor: corFundo, borderColor: corBorda }]}>
      <View style={[styles.avatarBorder, { borderColor: corBorda }]}>
        <Image source={{ uri: imagemPadrao }} style={styles.avatar} />
      </View>
      
      <View style={styles.infoContainer}>
        <Text style={[styles.nome, { color: corTexto }]} numberOfLines={1}>{nickname || 'Sem nome'}</Text>
        <Text style={[styles.detalhe, { color: corTexto }]}>Idade: {idade}</Text>
        <Text style={[styles.detalhe, { color: corTexto }]} numberOfLines={1}>Orientação: {orientacao}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 16,
    borderWidth: 2,
    flex: 1, 
    minWidth: 250,
    maxWidth: 400,
    margin: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarBorder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    overflow: 'hidden',
    marginRight: 15,
    backgroundColor: '#fff',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  infoContainer: {
    flex: 1,
  },
  nome: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  detalhe: {
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 2,
  }
});