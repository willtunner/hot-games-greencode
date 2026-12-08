import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthService } from '../../services/AuthService';
import { TelaNeon, TituloNeon, GradeNeon, BotaoOpcaoNeon } from '../../components/neon';

// Ícones neon otimizados (originais em assets/icones/sex-roons)
const ICONES = {
  coracoes: require('../../../assets/icones/sex-roons/app/heart.png'),
  eleEla: require('../../../assets/icones/sex-roons/app/ele-ela.png'),
  eleEle: require('../../../assets/icones/sex-roons/app/ele-ele.png'),
  elaEla: require('../../../assets/icones/sex-roons/app/ela-ela.png'),
};

const OPCOES = [
  { label: 'Ele / Ela', param: 'hetero', icone: ICONES.eleEla, proporcao: 1.076 },
  { label: 'Ele / Ele', param: 'gay', icone: ICONES.eleEle, proporcao: 1.076 },
  { label: 'Ela / Ela', param: 'lesbica', icone: ICONES.elaEla, proporcao: 1.231 },
];

export default function TipoCasal() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const checkUser = async () => {
      const user = await AuthService.obterUsuarioAtual();
      if (!user) {
        Alert.alert("Atenção", "Você precisa estar logado.", [
          { text: "Fazer Login", onPress: () => router.replace('/online/login') }
        ]);
        setIsLoggedIn(false);
      } else {
        setIsLoggedIn(true);
      }
    };
    checkUser();
  }, []);

  if (isLoggedIn === null) {
    return (
      <TelaNeon>
        <ActivityIndicator size="large" color="#FF2E79" />
      </TelaNeon>
    );
  }

  return (
    <TelaNeon>
      <TituloNeon titulo="Qual a formação do casal?" icone={ICONES.coracoes} proporcaoIcone={1.176} alturaIcone={78} />

      <GradeNeon larguraMinima={220} espaco={16}>
        {OPCOES.map((op) => (
          <BotaoOpcaoNeon
            key={op.param}
            titulo={op.label}
            icone={op.icone}
            proporcaoIcone={op.proporcao}
            onPress={() => router.push({ pathname: '/casal/participantes', params: { tipo: op.param } })}
          />
        ))}
      </GradeNeon>
    </TelaNeon>
  );
}
