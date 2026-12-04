import * as ImagePicker from 'expo-image-picker';

export interface ImagemGaleria {
  bytes: ArrayBuffer;
  ext: 'jpg' | 'png' | 'webp' | 'gif';
  contentType: string;
}

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export const base64ParaBytes = (base64: string): ArrayBuffer => {
  const limpo = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor((limpo.length * 3) / 4));
  let acumulado = 0, bits = 0, posicao = 0;
  for (let i = 0; i < limpo.length; i++) {
    acumulado = ((acumulado << 6) | ALFABETO.indexOf(limpo[i])) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[posicao++] = (acumulado >> bits) & 0xff;
    }
  }
  return bytes.buffer;
};

// Descobre o formato pelo começo do arquivo, não pelo nome (no Android o endereço pode vir sem extensão)
const formato = (base64: string): Pick<ImagemGaleria, 'ext' | 'contentType'> => {
  if (base64.startsWith('iVBOR')) return { ext: 'png', contentType: 'image/png' };
  if (base64.startsWith('R0lGOD')) return { ext: 'gif', contentType: 'image/gif' };
  if (base64.startsWith('UklGR')) return { ext: 'webp', contentType: 'image/webp' };
  return { ext: 'jpg', contentType: 'image/jpeg' };
};

// Celular: abre a galeria e devolve os bytes prontos para o upload. null = usuário cancelou
export const escolherDaGaleria = async (opcoes: ImagePicker.ImagePickerOptions = {}): Promise<ImagemGaleria | null> => {
  const resultado = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 0.7,
    ...opcoes,
    base64: true, // ler o arquivo com fetch no celular falha ou envia vazio
  });
  if (resultado.canceled) return null;
  const base64 = resultado.assets[0].base64;
  if (!base64) throw new Error('Não foi possível ler a imagem escolhida.');
  return { bytes: base64ParaBytes(base64), ...formato(base64) };
};
