export const miniButtons = {
  like:'Нравится',dislike:'Дизлайк',shuffle:'Перемешать',previous:'Предыдущий',play:'Воспроизведение',next:'Следующий',repeat:'Повтор',
  lyrics:'Караоке',queue:'Сейчас играет',source:'Источник',sleep:'Таймер сна',tone:'Эквалайзер и темп',mute:'Выключение звука',volume:'Громкость',expand:'Развернуть'
} as const;
export type MiniButton=keyof typeof miniButtons;
