import React from 'react';
import { useRouter } from 'expo-router';
import { TelaNeon, TituloNeon, GradeNeon, BotaoOpcaoNeon } from '../../components/neon';

// Ícones neon otimizados (originais em assets/icones/sex-roons)
const ICONES = {
  coracoes: require('../../../assets/icones/sex-roons/app/heart.png'),
  eleElaEla: require('../../../assets/icones/sex-roons/app/ele-ela-ela.png'),
  elaEleEle: require('../../../assets/icones/sex-roons/app/ela-ele-ele.png'),
};

const OPCOES = [
  { label: 'Ele / Ela / Ela', formacao: 'hmm', icone: ICONES.eleElaEla },
  { label: 'Ele / Ele / Ela', formacao: 'hhm', icone: ICONES.elaEleEle },
];

export default function TipoTrio() {
  const router = useRouter();

  return (
    <TelaNeon larguraMaxima={680}>
      <TituloNeon titulo="Qual a formação do trio?" icone={ICONES.coracoes} proporcaoIcone={1.176} alturaIcone={78} />

      <GradeNeon larguraMinima={240} espaco={18}>
        {OPCOES.map((op) => (
          <BotaoOpcaoNeon
            key={op.formacao}
            titulo={op.label}
            icone={op.icone}
            proporcaoIcone={1.076}
            onPress={() => router.push({ pathname: '/trio/participantes', params: { formacao: op.formacao } })}
          />
        ))}
      </GradeNeon>
    </TelaNeon>
  );
}
