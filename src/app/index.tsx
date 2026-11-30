import React, { useState, useRef, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  Image, 
  Dimensions, 
  Platform 
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

// Simulação de imagem de exemplo (substitua pelo require da sua imagem local)
// Se estiver usando uma URL remota, use { uri: 'https://...' }
const imagemExemploPosse = require('../../assets/exemplo-posse.png');

export default function App() {
  const [telaAtual, setTelaAtual] = useState('home'); // 'home' ou 'camera'
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);

  // Verifica permissões ao entrar na tela da câmera
  useEffect(() => {
    if (telaAtual === 'camera' && permission && !permission.granted) {
      requestPermission();
    }
  }, [telaAtual, permission]);

  // Função para voltar para Home
  const voltarParaHome = () => {
    setTelaAtual('home');
  };

  // Tela Home
  if (telaAtual === 'home') {
    return (
      <View style={styles.containerHome}>
        <Text style={styles.titulo}>App de Posse</Text>
        <TouchableOpacity 
          style={styles.botaoAbrirCamera} 
          onPress={() => setTelaAtual('camera')}
        >
          <Text style={styles.textoBotao}>Abrir Câmera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Tela da Câmera
  
  // 1. Caso as permissões ainda estejam carregando
  if (!permission) {
    return (
      <View style={styles.containerCamera}>
        <Text style={styles.textoPermissao}>Carregando permissões...</Text>
      </View>
    );
  }

  // 2. Caso a permissão não tenha sido concedida
  if (!permission.granted) {
    return (
      <View style={styles.containerCamera}>
        <Text style={styles.textoPermissao}>
          Precisamos de acesso à câmera para continuar.
        </Text>
        <TouchableOpacity style={styles.botaoPermissao} onPress={requestPermission}>
          <Text style={styles.textoBotao}>Conceder Permissão</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.botaoPermissao, { backgroundColor: '#666', marginTop: 10 }]} onPress={voltarParaHome}>
          <Text style={styles.textoBotao}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 3. Tela da Câmera Ativa
  return (
    <View style={styles.containerCamera}>
      <CameraView 
        style={styles.camera} 
        facing="back" // ou "front" se preferir
        ref={cameraRef}
      >
        {/* OVERLAY: Imagem de exemplo no canto superior direito */}
        <View style={styles.overlayContainer}>
          <View style={styles.overlayBorda}>
            <Image 
              source={imagemExemploPosse} 
              style={styles.imagemExemplo} 
              resizeMode="contain"
            />
          </View>
          <Text style={styles.overlayTexto}>Exemplo</Text>
        </View>
        
        {/* Botão para voltar (opcional, sobreposto) */}
        <TouchableOpacity style={styles.botaoVoltar} onPress={voltarParaHome}>
          <Text style={styles.textoBotaoVoltar}>X</Text>
        </TouchableOpacity>
      </CameraView>
    </View>
  );
}

// --- ESTILOS RESPONSIVOS ---
// Usamos Dimensions para ajustar tamanhos em diferentes telas (celular vs web/tablet)
const { width: larguraTela } = Dimensions.get('window');
// Define um tamanho base para a imagem de exemplo (ex: 15% da largura, com limites)
const tamanhoOverlay = Math.min(Math.max(larguraTela * 0.2, 60), 150); 

const styles = StyleSheet.create({
  // --- Home ---
  containerHome: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 40,
    color: '#333',
    textAlign: 'center',
  },
  botaoAbrirCamera: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 30,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    // Largura máxima para web
    maxWidth: 400,
    width: '80%',
  },
  textoBotao: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },

  // --- Câmera ---
  containerCamera: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  camera: {
    flex: 1,
    width: '100%',
  },
  textoPermissao: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 16,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  botaoPermissao: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignSelf: 'center',
    width: '80%',
    maxWidth: 300,
  },

  // --- Overlay (Imagem de Exemplo) ---
  overlayContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30, // Ajuste para não sobrepor a status bar
    right: 20,
    alignItems: 'center',
    zIndex: 10,
  },
  overlayBorda: {
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
    // Tamanho responsivo calculado acima
    width: tamanhoOverlay,
    height: tamanhoOverlay,
  },
  imagemExemplo: {
    width: '100%',
    height: '100%',
  },
  overlayTexto: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 5,
  },

  // --- Botão Voltar (X) ---
  botaoVoltar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 30,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  textoBotaoVoltar: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});