import React, {useEffect, useRef, useState} from 'react';
import {Button, Dialog, Icon} from '@gravity-ui/uikit';
import {ChevronLeft, ChevronRight, CircleCheck, Cube} from '@gravity-ui/icons';
import {SCREEN_TYPES} from './screen-content.js';
import {buildPreviewSlides, normalizePreviewIndex} from './content-preview.js';

export function ContentPreviewDialog({open, artifact, screens, index, onIndexChange, onClose}) {
  const slides = buildPreviewSlides({artifact, screens});
  const safeIndex = normalizePreviewIndex(index, slides.length);
  const slide = slides[safeIndex];
  const dialogRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => dialogRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);
  const move = (delta) => onIndexChange(normalizePreviewIndex(safeIndex + delta, slides.length));
  const onKeyDown = (event) => {
    if (!open || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('model-viewer')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') {event.preventDefault(); move(1);}
    if (event.key === 'ArrowLeft' || event.key === 'PageUp') {event.preventDefault(); move(-1);}
    if (event.key === 'Home') {event.preventDefault(); onIndexChange(0);}
    if (event.key === 'End') {event.preventDefault(); onIndexChange(slides.length - 1);}
  };
  return <Dialog open={open} onClose={onClose} size="l" aria-label="Предпросмотр истории" className="content-preview-dialog">
    <Dialog.Header caption="Предпросмотр истории" />
    <Dialog.Body>
      <div ref={dialogRef} role="group" aria-label="Навигация по истории" tabIndex={-1} className="content-preview-dialog-body" onKeyDown={onKeyDown}>
        <div className="content-preview-dialog-meta">
          <p className="content-muted">Так история выглядит на мобильном экране. Данные берутся из текущего черновика в панели.</p>
          <p className="content-preview-counter" aria-live="polite">Экран {safeIndex + 1} из {slides.length}</p>
        </div>
        <div className="content-preview-stage">
          <Button view="flat-secondary" size="xl" className="content-preview-nav" aria-label="Предыдущий экран" disabled={safeIndex === 0} onClick={() => move(-1)}><Icon data={ChevronLeft} size={22} /></Button>
          <div className="content-preview-device" aria-label={`Экран предпросмотра ${safeIndex + 1} из ${slides.length}`}>
            <StoryPreviewSlide key={slide.id} slide={slide} />
          </div>
          <Button view="flat-secondary" size="xl" className="content-preview-nav" aria-label="Следующий экран" disabled={safeIndex >= slides.length - 1} onClick={() => move(1)}><Icon data={ChevronRight} size={22} /></Button>
        </div>
        <div className="content-preview-dialog-footer">
          <div className="content-preview-dots" aria-label="Позиция в истории">{slides.map((item, dotIndex) => <button type="button" key={item.id} className={dotIndex === safeIndex ? 'is-active' : ''} aria-label={`Перейти к экрану ${dotIndex + 1}`} aria-current={dotIndex === safeIndex ? 'true' : undefined} onClick={() => onIndexChange(dotIndex)} />)}</div>
          <p className="content-muted content-preview-hint-text">Кнопки или стрелки на клавиатуре. Esc — закрыть.</p>
        </div>
      </div>
    </Dialog.Body>
  </Dialog>;
}

export function StoryPreviewSlide({slide}) {
  const kind = slide?.kind;
  const type = slide?.type || 'text';
  const title = slide?.title || (kind === 'cover' ? 'Название экспоната' : kind === 'finale' ? 'История завершена' : type === 'quiz' ? 'Вопрос' : 'Заголовок экрана');
  const body = slide?.body || '';
  const [answer, setAnswer] = useState(null);
  const correct = slide?.options?.[slide?.correct];
  const validAttempt = answer?.signature === JSON.stringify([slide?.options, slide?.correct]);
  const selected = answer?.option;
  const showPhoto = slide?.imageURL && kind !== 'finale' && type !== 'model';
  return <div className={`content-phone-preview content-story-preview content-phone-preview--${type} ${kind === 'cover' ? 'is-cover' : ''} ${kind === 'finale' ? 'is-finale' : ''}`}>
    {showPhoto && <img className="content-preview-photo" src={slide.imageURL} alt="" />}
    {type === 'model' && kind === 'screen' && (slide.modelURL ? <ModelPreview key={slide.modelURL} url={slide.modelURL} /> : <div className="content-preview-model-empty"><Icon data={Cube} size={64} /><span>Модель не выбрана</span></div>)}
    {kind === 'finale' && <div className="content-preview-finale-mark"><Icon data={CircleCheck} size={44} /></div>}
    <div className="content-preview-copy">
      <small>{kind === 'cover' ? 'Обложка' : kind === 'finale' ? 'Финал' : SCREEN_TYPES[type]?.label}</small>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {type === 'model' && kind === 'screen' && <p className="content-preview-hint">Вращайте модель и меняйте масштаб</p>}
      {kind === 'screen' && type === 'quiz' && <div className="content-preview-answers">{(slide.options || []).map((option, optionIndex) => <button type="button" key={optionIndex} disabled={validAttempt} className={validAttempt && option === correct ? 'is-correct' : validAttempt && selected === option ? 'is-wrong' : ''} onClick={() => setAnswer({option, signature: JSON.stringify([slide.options, slide.correct])})}>{option || `Вариант ${optionIndex + 1}`}</button>)}{validAttempt && <div className="content-preview-result" role="status"><strong>{slide.correct < 0 ? 'Правильный ответ ещё не выбран' : selected === correct ? 'Верно!' : 'Попробуем разобраться'}</strong>{slide.explanation && <p>{slide.explanation}</p>}<button type="button" onClick={() => setAnswer(null)}>Пройти ещё раз</button></div>}</div>}
    </div>
  </div>;
}

function ModelPreview({url}) {
  const ref = useRef(null);
  const [status, setStatus] = useState('loading');
  useEffect(() => {
    const model = document.createElement('model-viewer');
    model.setAttribute('src', url);model.setAttribute('camera-controls','');model.setAttribute('auto-rotate','');model.setAttribute('alt','Интерактивная 3D-модель экспоната');model.setAttribute('touch-action','pan-y');
    const loaded = () => setStatus('ready');const failed = () => setStatus('error');
    model.addEventListener('load', loaded);model.addEventListener('error', failed);
    ref.current?.appendChild(model);
    const timer = window.setTimeout(() => {if (!customElements.get('model-viewer')) setStatus('error');},15000);
    return () => {window.clearTimeout(timer);model.removeEventListener('load',loaded);model.removeEventListener('error',failed);model.remove();};
  }, [url]);
  return <div className="content-model-preview"><div ref={ref} />{status !== 'ready' && <p role="status">{status === 'error' ? 'Не удалось открыть модель. Проверьте файл и подключение.' : 'Загружаем модель…'}</p>}</div>;
}
