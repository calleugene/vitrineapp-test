import {screenValues} from './screen-content.js';

export function buildPreviewSlides({artifact, screens = []}) {
  const cover = {
    id: `cover-${artifact?.id || 'draft'}`,
    kind: 'cover',
    title: artifact?.title?.trim() || 'Название экспоната',
    body: artifact?.short_description?.trim() || artifact?.description?.trim() || '',
    imageURL: artifact?.cover_url || '',
  };
  const items = screens.map((screen, index) => {
    const values = screenValues(screen);
    return {
      id: screen.id || `screen-${index + 1}`,
      kind: 'screen',
      type: screen.type || 'text',
      title: values.title || (screen.type === 'quiz' ? 'Вопрос' : 'Без названия'),
      body: values.body || '',
      imageURL: values.imageURL || '',
      modelURL: values.modelURL || '',
      options: values.options || ['', ''],
      correct: values.correct,
      explanation: values.explanation || '',
    };
  });
  const finale = {
    id: `finale-${artifact?.id || 'draft'}`,
    kind: 'finale',
    title: 'История завершена',
    body: 'Вы дошли до конца. Можно вернуться к экрану и продолжить редактирование.',
  };
  return [cover, ...items, finale];
}

export function normalizePreviewIndex(index, total) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(total - 1, Math.max(0, index));
}
