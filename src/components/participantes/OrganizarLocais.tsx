import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CURSOR_WEB, ROSA_NEON } from '../neon';
import type { Jogador } from '../../services/ConviteService';
import { LocalizacaoService, Locais, Pares, compactarLocais, salaOrganizada } from '../../services/LocalizacaoService';

const VERDE = '#22C55E';
const AZUL = '#3B82F6';
const CORES_CASAL = ['#22C55E', '#EF4444']; // Casal 1 verde, Casal 2 vermelho

interface Opcoes {
  salaId: string | null;
  /** Jogadores na ordem dos cartões (em Casais: cartões 1+2 = Casal 1, 3+4 = Casal 2) */
  jogadores: (Partial<Jogador> | null)[];
  locais?: Locais | null;
  /** Mostra a localização só com a sala completa e antes de começar */
  ativo: boolean;
  casais?: boolean;
  /** Só quem criou a sala marca; os outros só veem */
  editavel: boolean;
  onMudou?: () => void;
}

/**
 * Localização dentro de cada cartão: "Local" (com quem está do lado) ou "À Distância".
 * Quem marca "junto de" fica no mesmo grupo (vale para os dois lados e para os amigos dos amigos).
 * Grava no banco os locais (e, em Casais, os pares pela posição dos cartões).
 */
export function useOrganizarLocais({ salaId, jogadores, locais, ativo, casais, editavel, onMudou }: Opcoes) {
  const ids = jogadores.map(j => j?.id).filter(Boolean) as string[];
  const nome = (id: string) => jogadores.find(j => j?.id === id)?.nickname || 'Jogador';
  const pares: Pares | null = casais && ids.length === 4 ? [[ids[0], ids[1]], [ids[2], ids[3]]] : null;

  const [meus, setMeus] = useState<Locais>(locais ?? {});
  // Marcou "Local" mas ainda não disse quem está do lado (só na tela de quem cria)
  const [semCompanhia, setSemCompanhia] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const pendentes = useRef(0);

  useEffect(() => {
    if (pendentes.current === 0) setMeus(locais ?? {});
  }, [JSON.stringify(locais ?? null)]);

  const grupoDe = (mapa: Locais, id: string) => (mapa[id] ? ids.filter(x => mapa[x] === mapa[id]) : []);
  const novoNumero = (mapa: Locais) => Math.max(0, ...Object.values(mapa)) + 1;

  const salvar = async (mapa: Locais, sem: string[]) => {
    const compactos = compactarLocais(ids, mapa);
    setMeus(compactos);
    setSemCompanhia(sem.filter(id => grupoDe(compactos, id).length <= 1));
    if (!salaId) return;
    setErro('');
    pendentes.current += 1;
    setSalvando(true);
    try {
      await LocalizacaoService.configurar(salaId, compactos, pares, ids);
      onMudou?.();
    } catch (e: any) {
      setErro(e.message);
    } finally {
      pendentes.current -= 1;
      if (pendentes.current === 0) setSalvando(false);
    }
  };

  // Sai do grupo em que está (quem sobrar sozinho volta a precisar de companhia)
  const separar = (mapa: Locais, id: string, sem: string[]) => {
    const antes = grupoDe(mapa, id).filter(x => x !== id);
    const novo = { ...mapa, [id]: novoNumero(mapa) };
    return { novo, sem: antes.length === 1 ? [...sem, antes[0]] : sem };
  };

  const acoes = {
    distancia: (id: string) => {
      const { novo, sem } = separar(meus, id, semCompanhia.filter(x => x !== id));
      salvar(novo, sem);
    },
    local: (id: string) => {
      if (grupoDe(meus, id).length > 1) return;
      setSemCompanhia(atual => (atual.includes(id) ? atual : [...atual, id]));
    },
    alternar: (id: string, outro: string) => {
      if (meus[id] && meus[id] === meus[outro]) {
        const { novo, sem } = separar(meus, outro, semCompanhia);
        salvar(novo, sem.includes(outro) ? sem : [...sem, outro]);
      } else {
        // Junta os dois grupos (o meu e o da outra pessoa)
        const alvo = meus[id] || novoNumero(meus);
        const juntar = new Set([id, ...grupoDe(meus, outro), outro]);
        const novo = { ...meus };
        ids.forEach(x => { if (juntar.has(x)) novo[x] = alvo; });
        salvar(novo, semCompanhia.filter(x => !juntar.has(x)));
      }
    },
    todos: (id: string) => {
      const todosJuntos = grupoDe(meus, id).length === ids.length;
      if (todosJuntos) {
        // Desmarcar "Todos": fico só eu, esperando escolher
        setSemCompanhia(ids);
        salvar({}, ids);
      } else {
        salvar(Object.fromEntries(ids.map(x => [x, 1])), []);
      }
    },
  };

  // Casais: troca as parceiras entre os dois casais (os cartões se reorganizam)
  const trocarCasais = async () => {
    if (!salaId || !pares) return;
    setErro('');
    setSalvando(true);
    try {
      await LocalizacaoService.configurar(salaId, compactarLocais(ids, meus), [[ids[0], ids[3]], [ids[2], ids[1]]], ids);
      onMudou?.();
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  };

  const completa = semCompanhia.length === 0 && salaOrganizada(ids, meus, pares, casais);

  const controle = (jogador: Partial<Jogador> | null, indice: number) => {
    if (!ativo || !jogador?.id) return null;
    const id = jogador.id;
    const grupo = grupoDe(meus, id);
    const modo: 'local' | 'distancia' | null =
      grupo.length > 1 || semCompanhia.includes(id) ? 'local' : meus[id] ? 'distancia' : null;
    const casal = casais && pares ? (indice < 2 ? 0 : 1) : null;
    const parceiro = casal !== null ? pares![casal].find(x => x !== id) : null;
    return (
      <LocalizacaoCartao
        key={id}
        id={id}
        outros={ids.filter(x => x !== id).map(x => ({ id: x, nome: nome(x) }))}
        grupo={grupo}
        totalJogadores={ids.length}
        modo={modo}
        editavel={editavel && !salvando}
        casal={casal}
        parceiro={parceiro ? nome(parceiro) : null}
        acoes={acoes}
      />
    );
  };

  return { completa, controle, salvando, erro, trocarCasais };
}

interface PropsCartao {
  id: string;
  outros: { id: string; nome: string }[];
  grupo: string[];
  totalJogadores: number;
  modo: 'local' | 'distancia' | null;
  editavel: boolean;
  casal: number | null;
  parceiro: string | null;
  acoes: {
    distancia: (id: string) => void;
    local: (id: string) => void;
    alternar: (id: string, outro: string) => void;
    todos: (id: string) => void;
  };
}

function LocalizacaoCartao({ id, outros, grupo, totalJogadores, modo, editavel, casal, parceiro, acoes }: PropsCartao) {
  const [aberto, setAberto] = useState(false);
  const comigo = outros.filter(o => grupo.includes(o.id));
  const todos = totalJogadores > 2 && grupo.length === totalJogadores;
  const juntoDe = todos ? 'Todos' : comigo.map(o => o.nome).join(', ');

  return (
    <View style={styles.area}>
      {casal !== null && (
        <View style={styles.casal}>
          <View style={[styles.bolinha, { backgroundColor: CORES_CASAL[casal] }]} />
          <Text style={[styles.casalTexto, { color: CORES_CASAL[casal] }]}>
            Casal {casal + 1}{parceiro ? <Text style={styles.cinza}> · com {parceiro}</Text> : null}
          </Text>
        </View>
      )}

      <View style={styles.radios}>
        <Radio rotulo="Local" icone="👥" cor={VERDE} marcado={modo === 'local'} desabilitado={!editavel}
          onPress={() => { acoes.local(id); setAberto(true); }} />
        <Radio rotulo="À Distância" icone="🌐" cor={AZUL} marcado={modo === 'distancia'} desabilitado={!editavel}
          onPress={() => { acoes.distancia(id); setAberto(false); }} />
      </View>

      {modo === 'local' && (
        <View style={styles.detalhe}>
          <Pressable
            onPress={() => setAberto(a => !a)}
            disabled={!editavel}
            style={[styles.seletor, CURSOR_WEB]}
            accessibilityRole="button"
            accessibilityLabel="Quem está do meu lado"
          >
            <Text style={styles.rotulo}>Junto de: </Text>
            <Text style={[styles.valor, !juntoDe && styles.falta]} numberOfLines={2}>
              {juntoDe || 'escolha quem está do seu lado'}
            </Text>
            {editavel && <Text style={styles.seta}>{aberto ? '▴' : '▾'}</Text>}
          </Pressable>

          {editavel && aberto && (
            <View style={styles.lista}>
              {outros.map(o => (
                <Caixa key={o.id} rotulo={o.nome} marcado={grupo.includes(o.id)} onPress={() => acoes.alternar(id, o.id)} />
              ))}
              {totalJogadores > 2 && <Caixa rotulo="Todos" marcado={todos} onPress={() => acoes.todos(id)} />}
            </View>
          )}
        </View>
      )}
      {modo === 'distancia' && <Text style={styles.legenda}>Recebe só desafios à distância com os outros.</Text>}
      {!modo && !editavel && <Text style={styles.legenda}>Aguardando quem criou a sala marcar...</Text>}
    </View>
  );
}

function Radio({ rotulo, icone, cor, marcado, desabilitado, onPress }: {
  rotulo: string; icone: string; cor: string; marcado: boolean; desabilitado: boolean; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={desabilitado} style={[styles.radio, CURSOR_WEB]}
      accessibilityRole="radio" accessibilityState={{ checked: marcado }}>
      {({ hovered }: any) => (
        <>
          <View style={[styles.circulo, (marcado || hovered) && { borderColor: ROSA_NEON }, marcado && styles.circuloMarcado]}>
            {marcado && <View style={styles.ponto} />}
          </View>
          <Text style={[styles.icone, { color: cor }]}>{icone}</Text>
          <Text style={[styles.radioTexto, marcado && { color: '#fff', fontWeight: '700' }]}>{rotulo}</Text>
        </>
      )}
    </Pressable>
  );
}

function Caixa({ rotulo, marcado, onPress }: { rotulo: string; marcado: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.caixaLinha, CURSOR_WEB]}
      accessibilityRole="checkbox" accessibilityState={{ checked: marcado }}>
      <View style={[styles.caixa, marcado && styles.caixaMarcada]}>
        {marcado && <Text style={styles.check}>✓</Text>}
      </View>
      <Text style={styles.caixaTexto} numberOfLines={1}>{rotulo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.08)', gap: 10 },
  casal: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bolinha: { width: 10, height: 10, borderRadius: 5 },
  casalTexto: { fontSize: 14, fontWeight: '700' },
  cinza: { color: '#B9A9B1', fontWeight: '500' },
  radios: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 8 },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 28 },
  circulo: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  circuloMarcado: { boxShadow: '0 0 8px rgba(255, 46, 121, 0.6)' },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: ROSA_NEON },
  icone: { fontSize: 15 },
  radioTexto: { color: '#E6DADF', fontSize: 15 },
  detalhe: { gap: 8 },
  seletor: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  rotulo: { color: '#B9A9B1', fontSize: 13.5 },
  valor: { color: '#fff', fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  falta: { color: '#FFB800', fontWeight: '600' },
  seta: { color: '#fff', fontSize: 13, marginLeft: 6 },
  lista: {
    gap: 8, padding: 10, borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  caixaLinha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  caixa: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  caixaMarcada: { backgroundColor: ROSA_NEON, borderColor: ROSA_NEON },
  check: { color: '#fff', fontSize: 12, fontWeight: '900', lineHeight: 14 },
  caixaTexto: { color: '#E6DADF', fontSize: 14 },
  legenda: { color: '#B9A9B1', fontSize: 13 },
});
