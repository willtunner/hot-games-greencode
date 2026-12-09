import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { JogoService } from '../../services/JogoService';
import { ParticipanteService } from '../../services/ParticipanteService';
import { PresenceService } from '../../services/PresenceService';
import { iniciarAvisosVez, mostrarAvisoVez } from '../../services/notificacoes';

const TELA_DO_JOGO = '/game/HotGame';
const INTERVALO = 4000; // confere a partida a cada 4s (e na hora, quando alguém joga)

const FRASES_PAR = [
  'Não deixe seu parceiro esfriar, sua vez de jogar 🔥',
  'Seu par está esperando... é a sua vez de escolher o desafio 😈',
  'A vez é sua! Escolha um desafio antes que o clima esfrie 💋',
];
const FRASES_GRUPO = [
  'Não deixe o grupo esfriar, sua vez de jogar 🔥',
  'Todo mundo esperando você... é a sua vez de escolher o desafio 😈',
];
const sortear = (lista: string[]) => lista[Math.floor(Math.random() * lista.length)];

/**
 * Fica no layout raiz e avisa "sua vez de jogar" quando a vez da partida passa para esta pessoa.
 * Não avisa se ela já está olhando a tela do jogo. Tocar/clicar no aviso abre a partida.
 */
export function AvisoVez() {
  const router = useRouter();
  const pathname = usePathname();
  const caminho = useRef(pathname);
  caminho.current = pathname;
  const [userId, setUserId] = useState<string | null>(null);
  // Última situação vista: só avisa quando a vez MUDA para mim
  const ultimo = useRef<{ salaId: string; minhaVez: boolean } | null>(null);
  const avisados = useRef(new Set<string>());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null)).catch(() => {});
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // Clique no aviso: vai para a partida
  useEffect(() => iniciarAvisosVez(() => {
    if (caminho.current !== TELA_DO_JOGO) router.push(TELA_DO_JOGO);
  }), [router]);

  useEffect(() => {
    ultimo.current = null;
    if (!userId) return;
    let ativo = true;

    // Está com a partida aberta e visível? Então não precisa de notificação
    const vendoOJogo = () => {
      if (caminho.current !== TELA_DO_JOGO) return false;
      if (Platform.OS === 'web') return typeof document !== 'undefined' && document.visibilityState === 'visible';
      return AppState.currentState === 'active';
    };

    const verificar = async () => {
      try {
        const { salaId } = await ParticipanteService.obterSala();
        if (!salaId) { ultimo.current = null; return; }
        const jogo = await JogoService.estado(salaId).catch(() => null);
        if (!ativo || !jogo) return;

        const minhaVez = jogo.vez === userId && jogo.fase === 'escolhendo';
        const anterior = ultimo.current;
        ultimo.current = { salaId, minhaVez };
        // Primeira leitura desta partida: só guarda (não avisa ao abrir o app)
        if (!anterior || anterior.salaId !== salaId) return;
        if (!minhaVez || anterior.minhaVez) return;

        const id = `vez-${salaId}-${jogo.versao}`;
        if (avisados.current.has(id) || vendoOJogo()) return;
        avisados.current.add(id);
        const emGrupo = Object.keys(jogo.pontos ?? {}).length > 2;
        await mostrarAvisoVez({ id, titulo: 'Sua vez de jogar! 🔥', corpo: sortear(emGrupo ? FRASES_GRUPO : FRASES_PAR) });
      } catch (error) {
        console.warn('Aviso de vez:', error);
      }
    };

    verificar();
    const intervalo = setInterval(verificar, INTERVALO);
    const pararAviso = PresenceService.aoReceberConvite(verificar);
    const app = AppState.addEventListener('change', (e) => { if (e === 'active') verificar(); });
    return () => {
      ativo = false;
      clearInterval(intervalo);
      pararAviso();
      app.remove();
    };
  }, [userId]);

  return null;
}
