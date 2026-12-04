import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { AuthService } from '../services/AuthService';
import { ParticipanteService } from '../services/ParticipanteService';

interface NotificationContextData {
    enviarConvite: (nickConvidado: string, nomeRemetente: string, deId: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextData>({} as NotificationContextData);
export const useNotification = () => useContext(NotificationContext);

interface InviteData {
    deId: string;
    nomeRemetente: string;
    deNickname: string;
    deIdade: number;
    deOrientacao: string;
    deGenero: string;
}



export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [usuarioLogado, setUsuarioLogado] = useState<any>(null);
    const [conviteAtual, setConviteAtual] = useState<InviteData | null>(null);

    const slideAnim = useRef(new Animated.Value(-150)).current;



    useEffect(() => {
        AuthService.obterUsuarioAtual().then(user => {
            if (user) setUsuarioLogado(user);
        });
    }, []);

    useEffect(() => {
        if (!usuarioLogado) return;

        const channel = supabase.channel(`user:${usuarioLogado.id}:notifications`);

        channel
            .on('broadcast', { event: 'game_invite' }, async (payload) => {
                const perfilRemetente = await AuthService.obterPerfil(payload.payload.deId);

                setConviteAtual({
                    deId: payload.payload.deId,
                    nomeRemetente: payload.payload.nomeRemetente || 'Seu parceiro',
                    deNickname: perfilRemetente?.nickname || payload.payload.nomeRemetente,
                    deIdade: perfilRemetente?.idade || 18,
                    deOrientacao: perfilRemetente?.orientacao || 'hetero',
                    deGenero: perfilRemetente?.genero || 'homem'
                });
                mostrarBanner();
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [usuarioLogado]);

    const mostrarBanner = () => {
        Animated.timing(slideAnim, { toValue: 40, duration: 300, useNativeDriver: true }).start();
    };

    const fecharBanner = () => {
        Animated.timing(slideAnim, { toValue: -150, duration: 300, useNativeDriver: true }).start(() => setConviteAtual(null));
    };

    const handleAceitar = async () => {
        if (!conviteAtual || !usuarioLogado) return;

        try {
            // 1. Cria a sala
            const salaId = await ParticipanteService.criarSala([conviteAtual.deId, usuarioLogado.id]);

            const dadosConvidado = {
                nickname: usuarioLogado.user_metadata.nickname || 'Você',
                idade: usuarioLogado.user_metadata.idade || 18,
                genero: usuarioLogado.user_metadata.genero || 'mulher',
                orientacao: usuarioLogado.user_metadata.orientacao || 'hetero'
            };
            const dadosRemetente = {
                nickname: conviteAtual.deNickname,
                idade: conviteAtual.deIdade,
                genero: conviteAtual.deGenero,
                orientacao: conviteAtual.deOrientacao
            };

            await ParticipanteService.salvar([dadosRemetente, dadosConvidado], 'hetero');
            await ParticipanteService.salvarSala(salaId, conviteAtual.deId);

            // 2. ATUALIZA O BANCO (O Participante 1 vai escutar isso)
            await ParticipanteService.atualizarSalaAceite(salaId, [dadosRemetente, dadosConvidado]);

            // 3. Ainda envia o Broadcast para garantir o redirecionamento rápido do Dono (opcional, mas bom)
            const channel = supabase.channel(`user:${conviteAtual.deId}:notifications`);
            await channel.subscribe();
            await channel.send({
                type: 'broadcast',
                event: 'invite_accepted',
                payload: {
                    salaId: salaId,
                    ownerId: conviteAtual.deId,
                    nomeParceiro: dadosConvidado.nickname,
                    idadeParceiro: dadosConvidado.idade,
                    orientacaoParceiro: dadosConvidado.orientacao,
                    generoParceiro: dadosConvidado.genero
                },
            });

            fecharBanner();

            // 4. Redireciona o convidado
            router.replace({
                pathname: '/casal/participantes',
                params: {
                    tipo: 'hetero',
                    parceiroNickname: conviteAtual.deNickname,
                    parceiroIdade: conviteAtual.deIdade.toString(),
                    parceiroGenero: conviteAtual.deGenero,
                    parceiroOrientacao: conviteAtual.deOrientacao
                }
            });

        } catch (error) {
            console.error(error);
            Alert.alert("Erro", "Não foi possível aceitar o convite.");
            fecharBanner();
        }
    };

    const handleRecusar = async () => {
        if (!conviteAtual) return;
        const targetChannel = supabase.channel(`user:${conviteAtual.deId}:notifications`);
        await targetChannel.subscribe();
        await targetChannel.send({ type: 'broadcast', event: 'invite_rejected', payload: {} });
        fecharBanner();
    };

    const enviarConvite = async (nickConvidado: string, nomeRemetente: string, deId: string) => {
        const { data: perfilConvidado, error } = await supabase.from('profiles').select('id').eq('nickname', nickConvidado).single();
        if (error || !perfilConvidado) throw new Error("Nickname não encontrado.");

        const channel = supabase.channel(`user:${perfilConvidado.id}:notifications`);
        await channel.subscribe();

        // Pequeno atraso para garantir conexão
        setTimeout(async () => {
            await channel.send({
                type: 'broadcast',
                event: 'game_invite',
                payload: { deId, nomeRemetente },
            });
        }, 500);
    };

    return (
        <NotificationContext.Provider value={{ enviarConvite }}>
            {children}

            {conviteAtual && (
                <Animated.View style={[styles.banner, { transform: [{ translateY: slideAnim }] }]}>
                    <View style={styles.bannerContent}>
                        <Text style={styles.bannerTitle}>Convite de Jogo</Text>
                        <Text style={styles.bannerText}>{conviteAtual.nomeRemetente} te chamou para jogar!</Text>

                        <View style={styles.bannerButtons}>
                            <TouchableOpacity style={styles.btnRecusar} onPress={handleRecusar}>
                                <Text style={styles.txtBtn}>Recusar</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnAceitar} onPress={handleAceitar}>
                                <Text style={styles.txtBtn}>Aceitar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Animated.View>
            )}
        </NotificationContext.Provider>
    );
}

const styles = StyleSheet.create({
    banner: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 9999, alignItems: 'center', paddingHorizontal: 20 },
    bannerContent: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#e91e63', width: '100%', maxWidth: 400, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 10 },
    bannerTitle: { color: '#e91e63', fontSize: 16, fontWeight: 'bold', marginBottom: 5, textAlign: 'center' },
    bannerText: { color: '#fff', fontSize: 15, textAlign: 'center', marginBottom: 15 },
    bannerButtons: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    btnRecusar: { flex: 1, backgroundColor: '#333', padding: 12, borderRadius: 8, alignItems: 'center' },
    btnAceitar: { flex: 1, backgroundColor: '#e91e63', padding: 12, borderRadius: 8, alignItems: 'center' },
    txtBtn: { color: '#fff', fontWeight: 'bold', fontSize: 15 }
});