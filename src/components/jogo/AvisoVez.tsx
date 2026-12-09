import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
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
 * Fica no layout raiz e avisa quando é a vez desta pessoa: de escolher o desafio ("sua vez de jogar")
 * ou de responder o desafio que escolheram para ela. Avisa em qualquer tela, inclusive na do jogo.
 * Tocar/clicar no aviso abre a partida.
 */
export function AvisoVez() {
  const router = useRouter();
  const pathname = usePathname();
  const caminho = useRef(pathname);
  caminho.current = pathname;
  const [userId, setUserId] = useState<string | null>(null);
  // Partida já lida (na primeira leitura não avisa) e avisos já mostrados
  const salaVista = useRef<string | null>(null);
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
    salaVista.current = null;
    if (!userId) return;
    let ativo = true;

    const verificar = async () => {
      try {
        const { salaId } = await ParticipanteService.obterSala();
        if (!salaId) { salaVista.current = null; return; }
        const jogo = await JogoService.estado(salaId).catch(() => null);
        if (!ativo || !jogo) return;

        // Vez de escolher o desafio
        const escolher = jogo.vez === userId && jogo.fase === 'escolhendo';
        // Vez de responder (aceitar ou recusar) o desafio que alguém escolheu
        const respondem = jogo.respondem?.length ? jogo.respondem : Object.keys(jogo.pontos ?? {}).filter(id => id !== jogo.vez);
        const responder = jogo.fase === 'respondendo' && jogo.vez !== userId
          && respondem.includes(userId) && !jogo.aceites?.includes(userId);

        // Mesma chave do servidor (sql/push-vez.sql): o aviso local e o push não aparecem repetidos
        const chave = escolher ? `vez-${salaId}-e-${jogo.versao}`
          : responder ? `vez-${salaId}-r-${jogo.vez}-${jogo.escolhida?.id}` : null;

        // Primeira leitura desta partida: só guarda (não avisa ao abrir o app)
        if (salaVista.current !== salaId) {
          salaVista.current = salaId;
          if (chave) avisados.current.add(chave);
          return;
        }
        if (!chave || avisados.current.has(chave)) return;
        avisados.current.add(chave);

        const emGrupo = Object.keys(jogo.pontos ?? {}).length > 2;
        await mostrarAvisoVez(escolher
          ? { id: chave, titulo: 'Sua vez de jogar! 🔥', corpo: sortear(emGrupo ? FRASES_GRUPO : FRASES_PAR) }
          : { id: chave, titulo: 'Tem um desafio para você! 😈', corpo: 'Escolheram um desafio para você. Toque para aceitar ou recusar.' });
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
