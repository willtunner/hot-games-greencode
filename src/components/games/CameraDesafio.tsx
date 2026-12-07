import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Image, Modal, StyleSheet, TouchableOpacity, ActivityIndicator,
  PanResponder, Platform, PixelRatio, ScrollView, LayoutChangeEvent, TouchableWithoutFeedback,
} from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { captureRef } from 'react-native-view-shot';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { comprimirFoto } from '../../services/MidiaService';
import { ConfigService, TIMERS_PADRAO } from '../../services/ConfigService';

interface Props {
  visivel: boolean;
  poseUrl?: string | null; // foto de exemplo no canto superior direito
  onFechar: () => void; // desistiu antes de enviar
  onEnviar: (bytes: ArrayBuffer) => Promise<void>; // salva a foto (já com emojis e < 2 MB)
  onConcluir: () => void; // fechou a foto enviada: segue o jogo
}

type Etapa = 'camera' | 'editar' | 'enviada';
interface Foto { uri: string; width: number; height: number }
interface EmojiNaFoto { id: number; emoji: string; x: number; y: number; tam: number } // x, y e tam: fração da foto

const EMOJIS = ['😈', '🔥', '💋', '🍑', '🍆', '💦', '😍', '🙈', '❤️', '🖤', '⭐', '🍒', '👅', '😏', '🌶️', '🎉'];
const CHAVE_SOM = 'camera_som_disparo'; // lembra se a pessoa ligou o som do disparo
const LARGURA_FINAL = 1600; // pixels da foto final com emojis
// Fonte do emoji em relação à caixa dele. O desenho do emoji é mais alto que a fonte
// (principalmente no Android), então sobra espaço para ele aparecer inteiro.
const FONTE_EMOJI = 0.62;

const comoUri = (uri: string) =>
  uri.startsWith('data:') || uri.includes('://') || uri.startsWith('/') ? uri : `data:image/jpeg;base64,${uri}`;

const esperarTela = () => new Promise<void>(r => requestAnimationFrame(() => setTimeout(r, 60)));

// Web: desenha a foto e os emojis num canvas (o view-shot na web exigiria outra biblioteca).
// Usa as mesmas frações de posição/tamanho da tela, então fica igual ao que a pessoa montou.
const montarNoNavegador = (foto: Foto, emojis: EmojiNaFoto[]) =>
  new Promise<string>((resolve, reject) => {
    const img = new (window as any).Image() as HTMLImageElement;
    img.onload = () => {
      const largura = Math.min(LARGURA_FINAL, img.naturalWidth || foto.width);
      const altura = Math.round(largura * ((img.naturalHeight || foto.height) / (img.naturalWidth || foto.width)));
      const canvas = document.createElement('canvas');
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Não foi possível montar a foto.'));
      ctx.drawImage(img, 0, 0, largura, altura);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const e of emojis) {
        const tamanho = e.tam * largura;
        ctx.font = `${tamanho * FONTE_EMOJI}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        ctx.fillText(e.emoji, e.x * largura, e.y * altura);
      }
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => reject(new Error('Não foi possível ler a foto.'));
    img.src = foto.uri;
  });

// Emoji que dá para arrastar por cima da foto
function EmojiArrastavel({ item, largura, altura, selecionado, onSelecionar, onMover }: {
  item: EmojiNaFoto; largura: number; altura: number; selecionado: boolean;
  onSelecionar: (id: number) => void; onMover: (id: number, x: number, y: number) => void;
}) {
  const atual = useRef({ item, largura, altura, onSelecionar, onMover });
  atual.current = { item, largura, altura, onSelecionar, onMover };
  const inicio = useRef({ x: 0, y: 0 });

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      const a = atual.current;
      inicio.current = { x: a.item.x, y: a.item.y };
      a.onSelecionar(a.item.id);
    },
    onPanResponderMove: (_e, g) => {
      const a = atual.current;
      if (!a.largura || !a.altura) return;
      const x = Math.min(1, Math.max(0, inicio.current.x + g.dx / a.largura));
      const y = Math.min(1, Math.max(0, inicio.current.y + g.dy / a.altura));
      a.onMover(a.item.id, x, y);
    },
  })).current;

  const tamanho = item.tam * largura;
  return (
    <View
      {...pan.panHandlers}
      style={[
        styles.emojiCaixa,
        { left: item.x * largura - tamanho / 2, top: item.y * altura - tamanho / 2, width: tamanho, height: tamanho },
        selecionado && styles.emojiSelecionado,
      ]}
    >
      <Text style={[styles.emojiTexto, { fontSize: tamanho * FONTE_EMOJI }]} allowFontScaling={false} selectable={false}>
        {item.emoji}
      </Text>
    </View>
  );
}

// Abre a câmera (frontal/traseira ou webcam), deixa colocar emojis e envia a foto
export function CameraDesafio({ visivel, poseUrl, onFechar, onEnviar, onConcluir }: Props) {
  const [permissao, pedirPermissao] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const editor = useRef<View>(null);
  const proximoId = useRef(1);
  const [etapa, setEtapa] = useState<Etapa>('camera');
  const [pronta, setPronta] = useState(false);
  const [lado, setLado] = useState<CameraType>('front');
  const [foto, setFoto] = useState<Foto | null>(null);
  const [emojis, setEmojis] = useState<EmojiNaFoto[]>([]);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [enviada, setEnviada] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  // Temporizador: 0 = tira na hora; 5 ou 10 = conta os segundos na tela antes de tirar
  // Os dois tempos vêm de Configurações > Timer da foto (padrão 5s e 10s)
  const [timers, setTimers] = useState<[number, number]>(TIMERS_PADRAO);
  const [temporizador, setTemporizador] = useState<'t1' | 't2' | 'off'>('off');
  const segundos = temporizador === 't1' ? timers[0] : temporizador === 't2' ? timers[1] : 0;

  // Relê os tempos sempre que a câmera abre (podem ter mudado em Configurações)
  useEffect(() => {
    if (visivel) ConfigService.obterTimers().then(setTimers).catch(() => {});
  }, [visivel]);
  const [contagem, setContagem] = useState<number | null>(null);
  // Som do disparo: começa desligado (respeita o celular no mudo); a pessoa pode ligar
  const [somAtivo, setSomAtivo] = useState(false);
  const [poseAberta, setPoseAberta] = useState(false); // foto de exemplo ampliada

  useEffect(() => {
    AsyncStorage.getItem(CHAVE_SOM).then(v => setSomAtivo(v === '1')).catch(() => {});
  }, []);

  const alternarSom = () => {
    setSomAtivo(atual => {
      const novo = !atual;
      AsyncStorage.setItem(CHAVE_SOM, novo ? '1' : '0').catch(() => {});
      return novo;
    });
  };

  // Contagem regressiva: diminui 1 por segundo e tira a foto ao chegar em 0
  useEffect(() => {
    if (contagem === null) return;
    if (contagem === 0) {
      setContagem(null);
      bater();
      return;
    }
    const t = setTimeout(() => setContagem(c => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contagem]);

  const zerar = () => {
    setContagem(null);
    setPoseAberta(false);
    setEtapa('camera');
    setFoto(null);
    setEmojis([]);
    setSelecionado(null);
    setEnviada(null);
    setPronta(false);
    setErro('');
  };

  const concluir = () => {
    zerar();
    onConcluir();
  };

  const fechar = () => {
    if (ocupado) return;
    if (etapa === 'enviada') return concluir();
    zerar();
    onFechar();
  };

  const bater = async () => {
    if (!camera.current || !pronta || ocupado) return;
    setErro('');
    try {
      const r = await camera.current.takePictureAsync({ quality: 0.85, shutterSound: somAtivo });
      if (!r) return;
      setFoto({ uri: comoUri(r.uri), width: r.width, height: r.height });
      setEmojis([]);
      setSelecionado(null);
      setPronta(false);
      setEtapa('editar');
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível tirar a foto.');
    }
  };

  // Botão de tirar foto: na hora, ou inicia/cancela a contagem
  const disparar = () => {
    if (contagem !== null) return setContagem(null); // tocar de novo cancela
    if (segundos === 0) return bater();
    setErro('');
    setContagem(segundos);
  };

  const tirarOutra = () => {
    setFoto(null);
    setEmojis([]);
    setSelecionado(null);
    setEtapa('camera');
  };

  // --- Emojis ---
  const adicionarEmoji = (emoji: string) => {
    const id = proximoId.current++;
    setEmojis(lista => [...lista, { id, emoji, x: 0.5, y: 0.5, tam: 0.24 }]);
    setSelecionado(id);
  };
  const moverEmoji = (id: number, x: number, y: number) =>
    setEmojis(lista => lista.map(e => (e.id === id ? { ...e, x, y } : e)));
  const redimensionar = (fator: number) =>
    setEmojis(lista => lista.map(e => (e.id === selecionado ? { ...e, tam: Math.min(0.8, Math.max(0.08, e.tam * fator)) } : e)));
  const removerEmoji = () => {
    setEmojis(lista => lista.filter(e => e.id !== selecionado));
    setSelecionado(null);
  };

  // Tamanho da foto na tela, sem cortar (mesma proporção da foto)
  const medirArea = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea({ w: width, h: height });
  };
  const proporcao = foto ? foto.width / foto.height : 3 / 4;
  const caixa = area.h > 0 && area.w / area.h > proporcao
    ? { w: area.h * proporcao, h: area.h }
    : { w: area.w, h: area.w / proporcao };

  const enviar = async () => {
    if (!foto) return;
    setOcupado(true);
    setErro('');
    try {
      let origem = foto.uri;
      let largura = foto.width;
      if (emojis.length && Platform.OS === 'web') {
        origem = await montarNoNavegador(foto, emojis);
        largura = Math.min(LARGURA_FINAL, foto.width);
      } else if (emojis.length) {
        // Celular: "fotografa" a foto com os emojis por cima, sem a borda de seleção
        setSelecionado(null);
        await esperarTela();
        const escala = LARGURA_FINAL / caixa.w;
        origem = await captureRef(editor, {
          format: 'jpg',
          quality: 0.92,
          result: 'tmpfile',
          width: Math.round((caixa.w * escala) / PixelRatio.get()),
          height: Math.round((caixa.h * escala) / PixelRatio.get()),
        });
        largura = LARGURA_FINAL;
      }
      const pronta = await comprimirFoto(origem, largura);
      await onEnviar(pronta.bytes);
      setEnviada(pronta.dataUri);
      setEtapa('enviada');
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível enviar a foto.');
    } finally {
      setOcupado(false);
    }
  };

  const telaCamera = () => {
    if (!permissao) return <ActivityIndicator size="large" color="#e91e63" />;
    if (!permissao.granted) {
      return (
        <View style={styles.centro}>
          <Text style={styles.texto}>Precisamos da sua permissão para usar a câmera.</Text>
          <TouchableOpacity style={styles.btnPrimario} onPress={pedirPermissao}>
            <Text style={styles.txtBtn}>Permitir câmera</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.tela}>
        <CameraView ref={camera} style={styles.camera} facing={lado} onCameraReady={() => setPronta(true)} />
        {/* Som do disparo: 🔇 desligado / 🔊 ligado */}
        <TouchableOpacity
          style={styles.btnSom}
          onPress={alternarSom}
          accessibilityRole="switch"
          accessibilityState={{ checked: somAtivo }}
          accessibilityLabel={somAtivo ? 'Som do disparo ligado. Toque para desligar' : 'Som do disparo desligado. Toque para ligar'}
        >
          <Text style={styles.iconeSom}>{somAtivo ? '🔊' : '🔇'}</Text>
        </TouchableOpacity>
        {!!poseUrl && (
          <TouchableOpacity
            style={styles.pose}
            onPress={() => setPoseAberta(true)}
            activeOpacity={0.8}
            accessibilityLabel="Ampliar a foto de exemplo"
          >
            <Image source={{ uri: poseUrl }} style={styles.poseImagem} resizeMode="cover" />
            <Text style={styles.poseTexto}>🔍 Exemplo</Text>
          </TouchableOpacity>
        )}
        {/* Contagem do temporizador */}
        {contagem !== null && contagem > 0 && (
          <View style={styles.contagem} pointerEvents="none">
            <Text style={styles.contagemNumero}>{contagem}</Text>
          </View>
        )}
        <View style={styles.barraCamera}>
          <TouchableOpacity
            style={[styles.btnRedondo, contagem !== null && { opacity: 0.4 }]}
            onPress={() => { setPronta(false); setLado(l => (l === 'front' ? 'back' : 'front')); }}
            disabled={contagem !== null}
            accessibilityLabel="Trocar câmera frontal/traseira"
          >
            <Text style={styles.icone}>🔄</Text>
          </TouchableOpacity>
          <View style={styles.disparoArea}>
            {/* Temporizador em arco em volta do botão: os 2 tempos de Configurações e desligado */}
            {([
              { valor: 't1', texto: `${timers[0]}s`, seg: timers[0], pos: styles.tempEsquerda },
              { valor: 't2', texto: `${timers[1]}s`, seg: timers[1], pos: styles.tempTopo },
              { valor: 'off', texto: 'off', seg: 0, pos: styles.tempDireita },
            ] as const).map(op => (
              <TouchableOpacity
                key={op.valor}
                style={[styles.tempBtn, op.pos, temporizador === op.valor && styles.tempAtivo]}
                onPress={() => setTemporizador(op.valor)}
                disabled={contagem !== null}
                accessibilityLabel={op.valor !== 'off' ? `Temporizador de ${op.seg} segundos` : 'Temporizador desligado'}
              >
                <Text style={[styles.tempTxt, temporizador === op.valor && styles.tempTxtAtivo]}>{op.texto}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.disparo, !pronta && { opacity: 0.5 }, contagem !== null && styles.disparoContando]}
              onPress={disparar}
              disabled={!pronta}
              accessibilityLabel={contagem !== null ? 'Cancelar temporizador' : 'Tirar foto'}
            >
              <Text style={contagem !== null ? styles.txtCancelar : styles.icone}>{contagem !== null ? '✕' : '📷'}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.btnRedondo}>
            <Text style={styles.ladoTxt}>{lado === 'front' ? 'Frontal' : 'Traseira'}</Text>
          </View>
        </View>
      </View>
    );
  };

  const telaEditar = () => (
    <View style={styles.tela}>
      <View style={styles.areaFoto} onLayout={medirArea}>
        {!!foto && caixa.w > 0 && (
          <View ref={editor} collapsable={false} style={{ width: caixa.w, height: caixa.h, overflow: 'hidden' }}>
            <TouchableOpacity activeOpacity={1} onPress={() => setSelecionado(null)} style={StyleSheet.absoluteFill}>
              <Image source={{ uri: foto.uri }} style={{ width: caixa.w, height: caixa.h }} resizeMode="cover" />
            </TouchableOpacity>
            {emojis.map(item => (
              <EmojiArrastavel
                key={item.id}
                item={item}
                largura={caixa.w}
                altura={caixa.h}
                selecionado={item.id === selecionado}
                onSelecionar={setSelecionado}
                onMover={moverEmoji}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.painel}>
        {selecionado !== null ? (
          <View style={styles.ferramentas}>
            <TouchableOpacity style={styles.ferramenta} onPress={() => redimensionar(0.8)} disabled={ocupado}>
              <Text style={styles.txtBtn}>－ Menor</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ferramenta} onPress={() => redimensionar(1.25)} disabled={ocupado}>
              <Text style={styles.txtBtn}>＋ Maior</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ferramenta} onPress={removerEmoji} disabled={ocupado}>
              <Text style={styles.txtBtn}>🗑 Remover</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.dica}>Toque num emoji para colocar na foto e arraste para posicionar.</Text>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.paleta}>
          {EMOJIS.map(e => (
            <TouchableOpacity key={e} style={styles.emojiBtn} onPress={() => adicionarEmoji(e)} disabled={ocupado}>
              <Text style={styles.emojiPaleta}>{e}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.barra}>
          <TouchableOpacity style={styles.btnSecundario} onPress={tirarOutra} disabled={ocupado}>
            <Text style={styles.txtBtn}>Tirar outra</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnPrimario, styles.flex, ocupado && { opacity: 0.6 }]} onPress={enviar} disabled={ocupado}>
            {ocupado ? <ActivityIndicator color="#fff" /> : <Text style={styles.txtBtn}>Enviar</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const telaEnviada = () => (
    <View style={styles.tela}>
      <Text style={styles.tituloEnviada}>Foto enviada! ✅</Text>
      {!!enviada && <Image source={{ uri: enviada }} style={styles.fotoEnviada} resizeMode="contain" />}
      <Text style={styles.dicaEnviada}>Ela fica salva em Mídias para ver depois.</Text>
      <View style={styles.barra}>
        <TouchableOpacity style={[styles.btnPrimario, styles.flex]} onPress={concluir}>
          <Text style={styles.txtBtn}>Fechar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={fechar}>
      <View style={styles.fundo}>
        {etapa !== 'enviada' && (
          <TouchableOpacity style={styles.fechar} onPress={fechar} disabled={ocupado}>
            <Text style={styles.txtFechar}>✕</Text>
          </TouchableOpacity>
        )}
        {etapa === 'camera' && telaCamera()}
        {etapa === 'editar' && telaEditar()}
        {etapa === 'enviada' && telaEnviada()}
        {!!erro && <Text style={styles.erro}>{erro}</Text>}
      </View>

      {/* Foto de exemplo ampliada: toque fora da imagem para fechar */}
      <Modal visible={poseAberta && !!poseUrl} transparent animationType="fade" onRequestClose={() => setPoseAberta(false)}>
        <TouchableWithoutFeedback onPress={() => setPoseAberta(false)} accessibilityLabel="Fechar a foto de exemplo">
          <View style={styles.poseFundo}>
            {/* Toque na própria imagem não fecha */}
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.poseGrande}>
                <Image source={{ uri: poseUrl ?? undefined }} style={styles.poseImagem} resizeMode="contain" />
              </View>
            </TouchableWithoutFeedback>
            <Text style={styles.poseDica}>Toque fora da imagem para fechar</Text>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  tela: { flex: 1 },
  centro: { alignItems: 'center', padding: 24 },
  camera: { flex: 1 },
  texto: { color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 16 },
  pose: {
    position: 'absolute', top: 60, right: 16, width: 110, height: 150, borderRadius: 12,
    overflow: 'hidden', borderWidth: 2, borderColor: '#e91e63', backgroundColor: '#111',
  },
  poseImagem: { width: '100%', height: '100%' },
  poseFundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.88)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  poseGrande: { width: '100%', height: '75%', borderRadius: 12 },
  poseDica: { color: '#ccc', marginTop: 14, fontSize: 14 },
  poseTexto: {
    position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center',
    color: '#fff', fontSize: 11, fontWeight: 'bold', backgroundColor: 'rgba(0,0,0,0.55)', paddingVertical: 2,
  },
  barraCamera: {
    position: 'absolute', bottom: 30, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-end',
  },
  disparo: {
    width: 78, height: 78, borderRadius: 39, backgroundColor: '#e91e63',
    alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#fff',
  },
  // Área que contém o disparador e os 3 botões do temporizador (no Android o toque fora do pai não funciona)
  disparoArea: { width: 170, height: 136, alignItems: 'center', justifyContent: 'flex-end' },
  disparoContando: { backgroundColor: '#333' },
  txtCancelar: { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  tempBtn: {
    position: 'absolute', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)',
  },
  tempEsquerda: { left: 6, top: 40 },
  tempTopo: { left: 66, top: 0 },
  tempDireita: { right: 6, top: 40 },
  tempAtivo: { backgroundColor: '#e91e63', borderColor: '#fff' },
  tempTxt: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  tempTxtAtivo: { color: '#fff' },
  contagem: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  contagemNumero: {
    color: '#fff', fontSize: 140, fontWeight: 'bold',
    textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 12,
  },
  btnRedondo: { marginBottom: 13, width: 64, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  icone: { fontSize: 28 },
  ladoTxt: { color: '#fff', fontSize: 11, fontWeight: 'bold' },

  // Editor
  areaFoto: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 56 },
  emojiCaixa: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  emojiTexto: { textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  emojiSelecionado: { borderWidth: 1.5, borderColor: '#fff', borderStyle: 'dashed', borderRadius: 8 },
  painel: { backgroundColor: '#121212', paddingTop: 10 },
  ferramentas: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingHorizontal: 10 },
  ferramenta: { backgroundColor: '#333', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  dica: { color: '#aaa', textAlign: 'center', fontSize: 13, paddingHorizontal: 16 },
  paleta: { paddingHorizontal: 10, paddingVertical: 10, gap: 6 },
  emojiBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1E1E1E', alignItems: 'center', justifyContent: 'center' },
  emojiPaleta: { fontSize: 26 },

  // Foto enviada
  tituloEnviada: { color: '#fff', fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginTop: 56, marginBottom: 12 },
  fotoEnviada: { flex: 1, width: '100%' },
  dicaEnviada: { color: '#aaa', textAlign: 'center', marginTop: 10 },

  barra: { flexDirection: 'row', gap: 10, padding: 16, backgroundColor: '#121212' },
  flex: { flex: 1 },
  btnPrimario: { backgroundColor: '#e91e63', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center' },
  btnSecundario: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#555' },
  txtBtn: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  btnSom: {
    position: 'absolute', top: 16, left: 72, zIndex: 10, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)',
  },
  iconeSom: { fontSize: 22 },
  fechar: { position: 'absolute', top: 16, left: 16, zIndex: 10, padding: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20 },
  txtFechar: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  erro: { color: '#ffb300', textAlign: 'center', padding: 10, backgroundColor: '#121212' },
});
