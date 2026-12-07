import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';
import { base64ParaBytes } from './imagemGaleria';
import type { Papel } from './tags';

const BUCKET = 'hot-games-img';
const LIMITE = 2 * 1024 * 1024 - 64 * 1024; // abaixo de 2 MB, com folga

export interface Midia {
  id: string;
  sala_id: string;
  user_id: string;
  nickname: string | null;
  titulo: string;
  papeis: Papel[];
  pontos: number;
  caminho: string;
  created_at: string;
  url: string | null; // link temporário para ver a foto (bucket privado)
}

// Cada tentativa reduz mais a foto, até ficar abaixo do limite
const TENTATIVAS = [
  { largura: 1600, qualidade: 0.75 },
  { largura: 1280, qualidade: 0.65 },
  { largura: 1024, qualidade: 0.6 },
  { largura: 800, qualidade: 0.5 },
  { largura: 640, qualidade: 0.4 },
];

// Na web a câmera devolve só o base64; no celular, um arquivo
const comoUri = (uri: string) =>
  uri.startsWith('data:') || uri.includes('://') || uri.startsWith('/') ? uri : `data:image/jpeg;base64,${uri}`;

export interface FotoPronta {
  bytes: ArrayBuffer; // JPEG para enviar
  dataUri: string; // para mostrar na tela
}

// Reduz tamanho/qualidade da foto para ficar com menos de 2 MB (JPEG)
export const comprimirFoto = async (uri: string, larguraOriginal: number): Promise<FotoPronta> => {
  for (const { largura, qualidade } of TENTATIVAS) {
    const contexto = ImageManipulator.manipulate(comoUri(uri));
    if (larguraOriginal > largura) contexto.resize({ width: largura, height: null });
    const imagem = await contexto.renderAsync();
    const resultado = await imagem.saveAsync({ format: SaveFormat.JPEG, compress: qualidade, base64: true });
    if (!resultado.base64) continue;
    const bytes = base64ParaBytes(resultado.base64);
    if (bytes.byteLength <= LIMITE) return { bytes, dataUri: `data:image/jpeg;base64,${resultado.base64}` };
  }
  throw new Error('Não foi possível reduzir a foto para menos de 2 MB.');
};

export const MidiaService = {
  // Envia a foto do desafio atual e registra no histórico da partida
  enviarFotoDesafio: async (salaId: string, userId: string, bytes: ArrayBuffer) => {
    const caminho = `${salaId}/${userId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(caminho, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(`Erro ao enviar a foto: ${error.message}`);

    const { error: erroRegistro } = await supabase.rpc('partida_registrar_midia', { p_sala: salaId, p_caminho: caminho });
    if (erroRegistro) {
      await supabase.storage.from(BUCKET).remove([caminho]).catch(() => {});
      throw new Error(erroRegistro.message);
    }
    return caminho;
  },

  // Fotos mais recentes da sala que ainda não estão em "conhecidas" (para avisar os outros jogadores).
  // Só gera link para as novas, para não pesar na verificação periódica.
  novas: async (salaId: string, conhecidas: Set<string>, limite = 10): Promise<{ ids: string[]; novas: Midia[] }> => {
    const { data, error } = await supabase
      .from('partida_midias')
      .select('*')
      .eq('sala_id', salaId)
      .order('created_at', { ascending: false })
      .limit(limite);
    if (error) throw new Error(error.message);
    const lista = (data || []) as Omit<Midia, 'url'>[];
    const novas = lista.filter(m => !conhecidas.has(m.id)).reverse(); // da mais antiga para a mais nova
    if (!novas.length) return { ids: lista.map(m => m.id), novas: [] };

    const { data: links } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(novas.map(m => m.caminho), 60 * 60);
    const urlDe = new Map((links || []).map(l => [l.path, l.signedUrl]));
    return { ids: lista.map(m => m.id), novas: novas.map(m => ({ ...m, url: urlDe.get(m.caminho) ?? null })) };
  },

  // Fotos da partida, da mais nova para a mais antiga, com links válidos por 1 hora
  listar: async (salaId: string): Promise<Midia[]> => {
    const { data, error } = await supabase
      .from('partida_midias')
      .select('*')
      .eq('sala_id', salaId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    const midias = (data || []) as Omit<Midia, 'url'>[];
    if (!midias.length) return [];

    const { data: links } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(midias.map(m => m.caminho), 60 * 60);
    const urlDe = new Map((links || []).map(l => [l.path, l.signedUrl]));
    return midias.map(m => ({ ...m, url: urlDe.get(m.caminho) ?? null }));
  },
};
