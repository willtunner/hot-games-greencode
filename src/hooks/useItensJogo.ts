import { useEffect, useState } from 'react';
import { ItemService, ItemJogo } from '../services/ItemService';

// Lista de brinquedos e lugares, buscada uma vez e compartilhada por todos os cards
let cache: Promise<ItemJogo[]> | null = null;
let ultimaLista: ItemJogo[] = [];

const carregar = (forcar = false) => {
  if (!cache || forcar) {
    cache = ItemService.listar()
      .then(lista => {
        ultimaLista = lista;
        if (!lista.length) cache = null; // lista vazia (ex.: login ainda carregando): busca de novo depois
        return lista;
      })
      .catch(erro => {
        cache = null; // tenta de novo na próxima vez
        throw erro;
      });
  }
  return cache;
};

// Chamar depois de cadastrar/editar/apagar um item, para as telas buscarem de novo
export const limparCacheItens = () => { cache = null; };

// idsNecessarios: ids que a tela precisa mostrar. Se algum não estiver na lista guardada
// (item novo, ou a lista foi buscada antes da hora), busca de novo.
export function useItensJogo(idsNecessarios?: string[]) {
  const [itens, setItens] = useState<ItemJogo[]>(ultimaLista);
  const chave = (idsNecessarios ?? []).join(',');

  useEffect(() => {
    let ativo = true;
    const ids = chave ? chave.split(',') : [];
    carregar()
      .then(lista => {
        const faltando = ids.some(id => !lista.some(i => i.id === id));
        return faltando ? carregar(true) : lista;
      })
      .then(lista => { if (ativo) setItens(lista); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [chave]);

  return itens;
}
