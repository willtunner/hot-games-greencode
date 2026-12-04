import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Ajuste o caminho conforme a localização da sua pasta assets na raiz
const imagemExemploPosse = require("../../../assets/exemplo-posse.png");

export default function HaveParty() {
  const [cameraAberta, setCameraAberta] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<any>(null);

  // Verifica permissões ao abrir a câmera
  useEffect(() => {
    if (cameraAberta && permission && !permission.granted) {
      requestPermission();
    }
  }, [cameraAberta, permission]);

  // --- RENDERIZAÇÃO: CÂMERA ABERTA ---
  if (cameraAberta) {
    if (!permission) {
      return (
        <View style={styles.cameraContainer}>
          <Text style={styles.textoPermissao}>Carregando permissões...</Text>
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View style={styles.cameraContainer}>
          <Text style={styles.textoPermissao}>
            Precisamos de acesso à câmera para continuar.
          </Text>
          <TouchableOpacity
            style={styles.botaoPermissao}
            onPress={requestPermission}
          >
            <Text style={styles.textoBotao}>Conceder Permissão</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.botaoPermissao,
              { backgroundColor: "#666", marginTop: 10 },
            ]}
            onPress={() => setCameraAberta(false)}
          >
            <Text style={styles.textoBotao}>Voltar</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <CameraView style={styles.camera} facing="back" ref={cameraRef}>
          {/* OVERLAY: imagem de exemplo */}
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

          {/* Botão Fechar Câmera */}
          <TouchableOpacity
            style={styles.botaoVoltar}
            onPress={() => setCameraAberta(false)}
          >
            <Text style={styles.textoBotaoVoltar}>X</Text>
          </TouchableOpacity>
        </CameraView>
      </View>
    );
  }

  // --- RENDERIZAÇÃO: COMPONENTE PADRÃO (CÂMERA FECHADA) ---
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Bem-vindos ao Jogo!</Text>
      <Text style={styles.subtitulo}>
        Aqui começarão as brincadeiras picantes...
      </Text>

      <TouchableOpacity
        style={styles.botaoIniciar}
        onPress={() => setCameraAberta(true)}
      >
        <Text style={styles.textoBotaoIniciar}>
          Abrir Câmera / Provar Posse
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// --- ESTILOS ---
const { width: larguraTela } = Dimensions.get("window");
const tamanhoOverlay = Math.min(Math.max(larguraTela * 0.2, 60), 150);

const styles = StyleSheet.create({
  // Tela normal do componente
  container: {
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  titulo: {
    fontSize: 28,
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },
  subtitulo: {
    fontSize: 16,
    color: "#aaa",
    marginBottom: 30,
    textAlign: "center",
  },
  botaoIniciar: {
    backgroundColor: "#e91e63",
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 12,
    marginTop: 20,
    elevation: 3,
  },
  textoBotaoIniciar: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },

  // Estilos da Câmera
  cameraContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    borderRadius: 12,
    overflow: "hidden",
    minHeight: 400, // Garante um tamanho mínimo no web
    width: "100%",
  },
  camera: {
    flex: 1,
    width: "100%",
  },
  textoPermissao: {
    color: "#fff",
    textAlign: "center",
    fontSize: 16,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  botaoPermissao: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 10,
    alignSelf: "center",
    width: "80%",
    maxWidth: 300,
  },
  textoBotao: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  overlayContainer: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 30,
    right: 20,
    alignItems: "center",
    zIndex: 10,
  },
  overlayBorda: {
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.3)",
    width: tamanhoOverlay,
    height: tamanhoOverlay,
  },
  imagemExemplo: {
    width: "100%",
    height: "100%",
  },
  overlayTexto: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 4,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 5,
  },
  botaoVoltar: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 30,
    left: 20,
    backgroundColor: "rgba(0,0,0,0.6)",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  textoBotaoVoltar: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
});
