import { TopicInfo, TopicId } from '../types';

export const TOPICS: Record<TopicId, TopicInfo> = {
  furdozes_szabalyai: {
    id: 'furdozes_szabalyai',
    name: 'Fürdőzés szabályai',
    shortName: 'Fürdőzés',
    description: 'A biztonságos fürdőzés legfontosabb szabályai és tudnivalói.',
    iconName: 'Waves',
    emoji: '🏖️',
    color: '#0EA5E9',
    bgClass: 'bg-sky-500',
    borderClass: 'border-sky-400',
    textClass: 'text-sky-500',
    gradient: 'from-sky-500 to-blue-600',
  },
  viharjelzes: {
    id: 'viharjelzes',
    name: 'Viharjelzés',
    shortName: 'Viharjelzés',
    description: 'A balatoni viharjelző rendszer jelzései és a hozzájuk kapcsolódó fürdőzési szabályok.',
    iconName: 'CloudLightning',
    emoji: '🌩️',
    color: '#F59E0B',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-500',
    gradient: 'from-amber-400 to-orange-600',
  },
  csonak_vizisport: {
    id: 'csonak_vizisport',
    name: 'Csónakkal és vízisporteszközzel való közlekedés',
    shortName: 'Csónak és vízisport',
    description: 'A csónakkal és vízisporteszközökkel történő közlekedés szabályai.',
    iconName: 'Sailboat',
    emoji: '⛵',
    color: '#10B981',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-500',
    gradient: 'from-emerald-500 to-teal-700',
  },
};

export const TOPIC_LIST: TopicInfo[] = [
  TOPICS.furdozes_szabalyai,
  TOPICS.viharjelzes,
  TOPICS.csonak_vizisport,
];
