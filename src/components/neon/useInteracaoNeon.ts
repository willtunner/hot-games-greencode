import { useRef, useState } from 'react';
import { WEB, type VisualNeon } from './estilosNeon';

const TEMPO_SEGURAR = 350; // ms até contar como "segurar" no celular

interface Opcoes {
  /** Mantém o visual "ativo" (ex.: opção escolhida) */
  selecionado?: boolean;
  desabilitado?: boolean;
}

/**
 * Lógica dos 3 estados dos botões neon (a mesma da tela inicial):
 *  - Web:     mouse por cima = destaque | clicando = ativo
 *  - Celular: tocando = ativo | segurando (long press) = destaque, sem disparar o onPress
 *
 * Uso: const { visual, props } = useInteracaoNeon(onPress);  <Pressable {...props} />
 */
export function useInteracaoNeon(onPress: () => void, { selecionado = false, desabilitado = false }: Opcoes = {}) {
  const [mouseEmCima, setMouseEmCima] = useState(false); // web
  const [pressionado, setPressionado] = useState(false); // web e celular
  const [segurando, setSegurando] = useState(false); // celular
  const segurou = useRef(false);

  let visual: VisualNeon = WEB
    ? pressionado ? 'ativo' : mouseEmCima ? 'destaque' : 'normal'
    : segurando ? 'destaque' : pressionado ? 'ativo' : 'normal';
  if (selecionado) visual = 'ativo';
  if (desabilitado) visual = 'normal';

  const props = {
    disabled: desabilitado,
    onPress: () => {
      if (segurou.current) return;
      onPress();
    },
    onPressIn: () => {
      segurou.current = false;
      setPressionado(true);
    },
    onPressOut: () => {
      setPressionado(false);
      setSegurando(false);
    },
    onLongPress: WEB ? undefined : () => {
      segurou.current = true;
      setSegurando(true);
    },
    delayLongPress: TEMPO_SEGURAR,
    onHoverIn: () => setMouseEmCima(true),
    onHoverOut: () => setMouseEmCima(false),
  };

  return { visual, props };
}
