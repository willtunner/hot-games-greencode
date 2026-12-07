import AsyncStorage from '@react-native-async-storage/async-storage';

// Preferências guardadas no próprio aparelho
const CHAVE_TIMERS = 'camera_timers';
export const TIMERS_PADRAO: [number, number] = [5, 10];
export const TIMER_MAXIMO = 60;

const limitar = (n: unknown, padrao: number) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(TIMER_MAXIMO, Math.max(0, v)) : padrao;
};

export const ConfigService = {
  // Os dois tempos (em segundos) dos botões de temporizador da câmera
  obterTimers: async (): Promise<[number, number]> => {
    try {
      const salvo = await AsyncStorage.getItem(CHAVE_TIMERS);
      if (!salvo) return TIMERS_PADRAO;
      const [a, b] = JSON.parse(salvo);
      return [limitar(a, TIMERS_PADRAO[0]), limitar(b, TIMERS_PADRAO[1])];
    } catch {
      return TIMERS_PADRAO;
    }
  },

  salvarTimers: async (a: number, b: number) => {
    await AsyncStorage.setItem(CHAVE_TIMERS, JSON.stringify([limitar(a, 0), limitar(b, 0)]));
  },
};
