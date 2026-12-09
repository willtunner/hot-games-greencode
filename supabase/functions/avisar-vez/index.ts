// Edge Function "avisar-vez": envia o push de "sua vez de jogar" para celulares (Expo) e navegadores (Web Push).
// Chamada pelo gatilho avisar_vez do banco (sql/push-vez.sql) quando a vez da partida muda.
//
// Publicar:   supabase functions deploy avisar-vez --no-verify-jwt
// Segredos:   supabase secrets set AVISO_VEZ_SEGREDO=... VAPID_PUBLICA=... VAPID_PRIVADA=... VAPID_CONTATO=mailto:seu@email.com
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SEGREDO = Deno.env.get('AVISO_VEZ_SEGREDO') ?? '';
const VAPID_PUBLICA = Deno.env.get('VAPID_PUBLICA');
const VAPID_PRIVADA = Deno.env.get('VAPID_PRIVADA');
const VAPID_CONTATO = Deno.env.get('VAPID_CONTATO') ?? 'mailto:contato@example.com';
const webAtivo = !!(VAPID_PUBLICA && VAPID_PRIVADA);
if (webAtivo) webpush.setVapidDetails(VAPID_CONTATO, VAPID_PUBLICA!, VAPID_PRIVADA!);

// Chave de serviço: só existe no servidor (a Edge Function já recebe automaticamente)
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const FRASES_PAR = [
  'Não deixe seu parceiro esfriar, sua vez de jogar 🔥',
  'Seu par está esperando... é a sua vez de escolher o desafio 😈',
  'A vez é sua! Escolha um desafio antes que o clima esfrie 💋',
];
const FRASES_GRUPO = [
  'Não deixe o grupo esfriar, sua vez de jogar 🔥',
  'Todo mundo esperando você... é a sua vez de escolher o desafio 😈',
];
const sortear = (l: string[]) => l[Math.floor(Math.random() * l.length)];

interface Inscricao { tipo: 'expo' | 'web'; destino: string; dados: any }

const remover = (destino: string) => supabase.from('push_inscricoes').delete().eq('destino', destino);

Deno.serve(async (req) => {
  if (!SEGREDO || req.headers.get('authorization') !== `Bearer ${SEGREDO}`) {
    return new Response('não autorizado', { status: 401 });
  }

  const { usuarios = [], tipo, sala_id, chave, grupo } = await req.json();
  if (!Array.isArray(usuarios) || !usuarios.length) return Response.json({ enviados: 0 });

  const { data, error } = await supabase
    .from('push_inscricoes')
    .select('tipo, destino, dados')
    .in('user_id', usuarios);
  if (error) return Response.json({ erro: error.message }, { status: 500 });
  const inscricoes = (data ?? []) as Inscricao[];

  const titulo = tipo === 'escolher' ? 'Sua vez de jogar! 🔥' : 'Tem um desafio para você! 😈';
  const corpo = tipo === 'escolher'
    ? sortear(grupo ? FRASES_GRUPO : FRASES_PAR)
    : 'Escolheram um desafio para você. Toque para aceitar ou recusar.';
  let enviados = 0;

  // Celulares (Expo Push → FCM/APNs)
  const expo = inscricoes.filter((i) => i.tipo === 'expo');
  if (expo.length) {
    const resposta = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(expo.map((i) => ({
        to: i.destino,
        title: titulo,
        body: corpo,
        sound: 'default',
        priority: 'high',
        channelId: 'convites',
        data: { tipo: 'vez', salaId: sala_id, chave },
      }))),
    }).then((r) => r.json()).catch(() => null);
    const tickets: any[] = resposta?.data ?? [];
    await Promise.all(tickets.map((t, k) => {
      if (t?.status === 'ok') enviados++;
      // Aparelho desinstalou o app ou trocou de token: apaga
      return t?.details?.error === 'DeviceNotRegistered' ? remover(expo[k].destino) : null;
    }));
  }

  // Navegadores (Web Push)
  if (webAtivo) {
    const web = inscricoes.filter((i) => i.tipo === 'web' && i.dados?.endpoint);
    await Promise.all(web.map(async (i) => {
      try {
        await webpush.sendNotification(
          i.dados,
          JSON.stringify({ titulo, corpo, tag: chave, tipo: 'vez', url: '/game/HotGame' }),
          { TTL: 60 * 30, urgency: 'high' },
        );
        enviados++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await remover(i.destino); // inscrição expirada
      }
    }));
  }

  return Response.json({ enviados });
});
