import { Image, type ImageSourcePropType } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { ProfileService } from './ProfileService';

/**
 * Etapas reais da abertura do app (usadas pela splash).
 * Cada etapa tem tempo-limite: se a internet estiver lenta ou algo falhar,
 * a abertura segue mesmo assim (nada aqui é obrigatório para o app funcionar).
 */

/** Espera a promessa, mas desiste depois de `ms` (sem lançar erro). */
export async function comTempoLimite<T>(promessa: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promessa.catch((e) => { console.warn('Inicialização:', e?.message ?? e); return undefined; }),
      new Promise<undefined>((resolver) => { timer = setTimeout(() => resolver(undefined), ms); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Garante que a etapa dure pelo menos `ms` (para a animação ser percebida). */
export async function noMinimo<T>(promessa: Promise<T>, ms: number): Promise<T> {
  const [resultado] = await Promise.all([promessa, new Promise((r) => setTimeout(r, ms))]);
  return resultado;
}

/** Etapa 1: imagens principais, preferências salvas e sessão do usuário. */
export async function carregarRecursos(imagens: ImageSourcePropType[]) {
  // Imagens locais: no celular já vêm no app; na web/desenvolvimento são baixadas antes
  const baixar = imagens.map((fonte) => {
    const uri = Image.resolveAssetSource(fonte as any)?.uri;
    return uri && /^https?:/.test(uri) ? Image.prefetch(uri) : Promise.resolve(true);
  });
  await Promise.all([
    comTempoLimite(Promise.all(baixar), 3000),
    comTempoLimite(AsyncStorage.getAllKeys(), 2000),
  ]);
  const sessao = await comTempoLimite(supabase.auth.getSession(), 3000);
  return sessao?.data.session?.user.id ?? null;
}

/** Etapa 2: conexão com o servidor e dados iniciais (perfil de quem está logado). */
export async function prepararDados(userId: string | null) {
  if (!userId) return;
  await comTempoLimite(ProfileService.obterPerfilCompleto(userId), 4000);
}
