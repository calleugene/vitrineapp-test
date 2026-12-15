import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {artifactsApi} from '../api';
import {artifactReadiness} from '../features/artifacts/artifact-publication.js';
import {applyUnpublishSuccess, canUnpublishArtifact, shouldApplyArtifactResult} from '../features/artifacts/artifact-unpublish.js';

const emptyDraft = {title: '', short_description: '', description: '', category: 'other'};
const payloadFor = (body, imageURL = '', extra = {}) => JSON.stringify({version: 1, content: {...extra, body, image_url: imageURL}, body, image_url: imageURL});

function messageFor(error) {
  if (error?.code === 'screen_content_incomplete') return 'Проверьте экраны: в тесте нужны варианты и правильный ответ, в 3D-экране — модель.';
  if (error?.code === 'invalid_glb') return 'Не удалось прочитать модель. Нужен GLB 2.0 со встроенными текстурами и ресурсами.';
  if (error?.code === 'revision_conflict') return 'Мы загрузили новую версию черновика. Проверьте изменения перед повторной публикацией.';
  if (error?.code === 'no_unpublished_changes') return 'Все изменения уже опубликованы. Новая публикация не требуется.';
  if (error?.code === 'cannot_publish_empty') return 'Добавьте хотя бы один экран в разделе «Контент» перед публикацией.';
  if (error?.code === 'archived_artifact') return 'Сначала восстановите экспонат из архива.';
  if (error?.status === 401) return 'Сессия истекла или нет доступа к музею. Войдите в аккаунт заново.';
  if (error?.code === 'service_unavailable') return 'Сервис экспонатов недоступен. Попробуйте ещё раз.';
  if (error?.status === 404) return 'Экспонат или экран уже не существует.';
  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

export function useServerArtifactFlow({loadArtifacts, onNavigate, onArtifactAdded, contextEpoch}) {
  const creationStartedAt = useRef(null);
  const [artifact, setArtifact] = useState(null);
  const [screens, setScreens] = useState([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [publication, setPublication] = useState(null);
  const publishing = useRef(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const unpublishing = useRef(false);
  const [isUnpublishing, setIsUnpublishing] = useState(false);
  const selecting = useRef(false);
  const selectionVersion = useRef(0);
  const [selectionError, setSelectionError] = useState(null);

  useEffect(() => {
    const warnBeforeUnload = (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [dirty]);

  const loadScreens = useCallback(async (artifactId) => {
    const token = contextEpoch?.capture('artifact-screens');
    // Screen mutations also advance the artifact revision used by publication.
    const [response, latest] = await Promise.all([
      artifactsApi.listScreens(artifactId),
      artifactsApi.get(artifactId),
    ]);
    if (token && !contextEpoch.matches(token)) return;
    setScreens((response?.screens || []).filter((screen) => !screen.is_system));
    setArtifact((current) => current?.id === artifactId ? latest.artifact : current);
  }, [contextEpoch]);

  const select = useCallback(async (artifactId, nextView = 'artifact-basic', navigateAfterLoad = true) => {
    if (selecting.current) return false;
    selectionVersion.current += 1;
    const token = contextEpoch?.capture('artifact-select');
    selecting.current = true;
    setLoading(true); setError(''); setNotice(''); setSelectionError(null);
    try {
      const [{artifact: item}, response] = await Promise.all([
        artifactsApi.get(artifactId),
        artifactsApi.listScreens(artifactId),
      ]);
      if (token && !contextEpoch.matches(token)) return false;
      setArtifact(item);
      setScreens((response?.screens || []).filter((screen) => !screen.is_system));
      setDraft({title: item.title || '', short_description: item.short_description || '', description: item.description || '', category: item.category || 'other'});
      setDirty(false); setPublication(null);
      if (navigateAfterLoad) onNavigate(nextView, {artifactId: item.id});
      return true;
    } catch (nextError) {
      if (token && !contextEpoch.matches(token)) return false;
      setSelectionError(artifactId);
      setError(messageFor(nextError));
      return false;
    } finally {
      if (!token || contextEpoch.matches(token)) {selecting.current = false; setLoading(false);}
    }
  }, [contextEpoch, onNavigate]);

  const start = useCallback(() => {
    selectionVersion.current += 1;
    creationStartedAt.current = performance.now();
		setArtifact(null); setScreens([]); setDraft(emptyDraft); setDirty(false); setPublication(null); setError(''); setNotice(''); onNavigate('artifact-basic', {artifactId: null});
  }, [onNavigate]);

  const change = useCallback((patch) => { setDraft((current) => ({...current, ...patch})); setDirty(true); }, []);

  const save = useCallback(async () => {
    const title = draft.title.trim();
    if (!title) { setError('Укажите название экспоната.'); return null; }
    if (draft.short_description.length > 250) { setError('Краткое описание не должно превышать 250 символов.'); return null; }
    setLoading(true); setError('');
    const body = {title, short_description: draft.short_description.trim(), description: draft.description.trim() || draft.short_description.trim(), category: draft.category || 'other'};
    try {
      const startedAt = creationStartedAt.current;
      const response = artifact ? await artifactsApi.update(artifact.id, body) : await artifactsApi.create(body);
      const item = response.artifact;
      if (!artifact && startedAt !== null) {
        creationStartedAt.current = null;
        onArtifactAdded(item.id, performance.now() - startedAt);
      }
      setArtifact(item); setDraft({title: item.title || '', short_description: item.short_description || '', description: item.description || '', category: item.category || 'other'}); setDirty(false);
      await loadArtifacts();
      return item;
    } catch (nextError) { setError(messageFor(nextError)); return null; }
    finally { setLoading(false); }
  }, [artifact, draft, loadArtifacts, onArtifactAdded]);

  const saveAndGo = useCallback(async (view) => {
    if (loading || publishing.current) return;
    const item = artifact && !dirty ? artifact : await save();
    if (!item) return;
    setError('');
    onNavigate(view, {artifactId: item.id});
  }, [artifact, dirty, loading, onNavigate, save]);
  const uploadCover = useCallback(async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setError('Допустимы JPG, PNG или WebP до 10 МБ.'); return; }
    const item = artifact || await save();
    if (!item) return;
    setLoading(true); setError('');
    try { await artifactsApi.uploadCover(item.id, file); const latest = await artifactsApi.get(item.id); setArtifact(latest.artifact); setNotice('Обложка загружена.'); await loadArtifacts(); }
    catch (nextError) { setError(messageFor(nextError)); }
    finally { setLoading(false); }
  }, [artifact, loadArtifacts, save]);
  const addTextScreen = useCallback(async (type = 'text') => {
    const item = artifact || await save(); if (!item) return;
    setLoading(true); setError('');
    try { const response = await artifactsApi.createScreen(item.id, {type, title: type === 'quiz' ? 'Новый вопрос' : type === 'model' ? 'Рассмотрите экспонат' : 'Новый экран', payload: payloadFor('', '', type === 'quiz' ? {options: [], correct_answer: '', explanation: ''} : {})}); await loadScreens(item.id); setNotice('Экран добавлен.'); return response.screen; }
    catch (nextError) { setError(messageFor(nextError)); return null; }
    finally { setLoading(false); }
  }, [artifact, loadScreens, save]);
  const updateScreen = useCallback(async (screenId, title, body, imageURL = '', extra = {}) => {
    if (!artifact) return false;
    setLoading(true); setError('');
    try { await artifactsApi.updateScreen(artifact.id, screenId, {title: title.trim(), payload: payloadFor(body, imageURL, extra)}); await loadScreens(artifact.id); setNotice('Экран сохранён.'); return true; }
    catch (nextError) { setError(messageFor(nextError)); return false; }
    finally { setLoading(false); }
  }, [artifact, loadScreens]);
  const uploadScreenImage = useCallback(async (screenId, file) => {
    if (!artifact || !file) return '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setError('Допустимы JPG, PNG или WebP до 10 МБ.'); return ''; }
    setLoading(true); setError('');
    try { const response = await artifactsApi.uploadScreenImage(artifact.id, screenId, file); setNotice('Фоновое изображение загружено.'); return response.image_url || ''; }
    catch (nextError) { setError(messageFor(nextError)); return ''; }
    finally { setLoading(false); }
  }, [artifact]);
  const removeScreen = useCallback(async (screenId) => {
    if (!artifact) return;
    setLoading(true); setError('');
    try { await artifactsApi.removeScreen(artifact.id, screenId); await loadScreens(artifact.id); setNotice('Экран удалён.'); }
    catch (nextError) { setError(messageFor(nextError)); }
    finally { setLoading(false); }
  }, [artifact, loadScreens]);
  const duplicateScreen = useCallback(async (screen) => {
    if (!artifact) return;
    setLoading(true); setError('');
    try { await artifactsApi.duplicateScreen(artifact.id, screen.id); await loadScreens(artifact.id); setNotice('Экран продублирован.'); }
    catch (nextError) { setError(messageFor(nextError)); }
    finally { setLoading(false); }
  }, [artifact, loadScreens]);
  const reorder = useCallback(async (nextScreens) => {
    if (!artifact) return;
    setLoading(true); setError('');
    const before = screens; setScreens(nextScreens);
    try { await artifactsApi.reorderScreens(artifact.id, nextScreens.map((screen, index) => ({screenId: screen.id, order: index + 1}))); await loadScreens(artifact.id); setNotice('Порядок экранов сохранён.'); }
    catch (nextError) { setScreens(before); setError(messageFor(nextError)); }
    finally {setLoading(false);}
  }, [artifact, screens, loadScreens]);
  const listActionBusy = useRef(false);
  const [listBusy, setListBusy] = useState(false);
  useEffect(() => {
    if (!contextEpoch) return;
    selectionVersion.current += 1;
    selecting.current = false; publishing.current = false; unpublishing.current = false; listActionBusy.current = false;
    setArtifact(null); setScreens([]); setDraft(emptyDraft); setDirty(false); setPublication(null);
    setLoading(false); setListBusy(false); setIsPublishing(false); setIsUnpublishing(false); setSelectionError(null); setError(''); setNotice('');
  }, [contextEpoch]);
  const mutateArtifact = useCallback(async (action, artifactId, message) => {
    if (listActionBusy.current) return false;
    listActionBusy.current = true; setListBusy(true); setError(''); setNotice('');
    try { await action(artifactId); await loadArtifacts(); setNotice(message); return true; }
    catch (nextError) { setError(messageFor(nextError)); return false; }
    finally { listActionBusy.current = false; setListBusy(false); }
  }, [loadArtifacts]);
  const duplicateArtifact = useCallback((id) => mutateArtifact(artifactsApi.duplicate, id, 'Экспонат продублирован.'), [mutateArtifact]);
  const archiveArtifact = useCallback((id) => mutateArtifact(artifactsApi.archive, id, 'Экспонат перенесён в архив.'), [mutateArtifact]);
  const restoreArtifact = useCallback((id) => mutateArtifact(artifactsApi.restore, id, 'Экспонат восстановлен в черновики.'), [mutateArtifact]);
  const deleteArtifact = useCallback((id) => mutateArtifact(artifactsApi.remove, id, 'Экспонат удалён.'), [mutateArtifact]);
  const publish = useCallback(async () => {
    if (loading || selecting.current || publishing.current || unpublishing.current || !artifactReadiness({artifact, draft, screens, dirty}).canPublish) return;
    publishing.current = true;
    setIsPublishing(true);
    setError('');
    setNotice('');
    try {
      const result = await artifactsApi.publish(artifact.id, artifact.draft_revision);
      setPublication(result);
      setArtifact({
        ...artifact,
        status: 'published',
        published_revision: result.version,
        draft_revision: result.version,
        has_unpublished_changes: false,
        public_url: result.public_url || artifact.public_url,
        public_code: result.public_code || artifact.public_code,
      });
      onNavigate('artifact-success', {artifactId: artifact.id});
      void loadArtifacts();
    } catch (nextError) {
      if (['revision_conflict', 'no_unpublished_changes'].includes(nextError?.code)) {
        const reloaded = await select(artifact.id, 'artifact-publish', false);
        if (!reloaded) return;
      }
      setError(messageFor(nextError));
    } finally {
      publishing.current = false;
      setIsPublishing(false);
    }
  }, [artifact, dirty, draft, loading, loadArtifacts, onNavigate, screens, select]);

  const unpublish = useCallback(async () => {
    if (loading || selecting.current || publishing.current || unpublishing.current || !canUnpublishArtifact(artifact)) return false;
    const artifactId = artifact.id;
    const version = selectionVersion.current;
    const isCurrent = () => selectionVersion.current === version;
    unpublishing.current = true;
    setIsUnpublishing(true);
    setError('');
    setNotice('');
    try {
      await artifactsApi.unpublish(artifactId);
      if (!isCurrent()) return true;
      setPublication((previous) => previous?.artifact_id === artifactId ? null : previous);
      setArtifact((previous) => shouldApplyArtifactResult(artifactId, previous?.id) ? applyUnpublishSuccess(previous) : previous);
      try {
        const {artifact: latest} = await artifactsApi.get(artifactId);
        if (latest?.id !== artifactId) throw new Error('artifact_refresh_mismatch');
        if (isCurrent()) setArtifact((previous) => shouldApplyArtifactResult(artifactId, previous?.id) ? latest : previous);
      } catch {
        if (isCurrent()) setError('Публикация снята, но не удалось обновить данные экспоната. Обновите страницу позже.');
      }
      if (isCurrent()) void loadArtifacts();
      return true;
    } catch (nextError) {
      if (isCurrent()) setError(messageFor(nextError));
      return false;
    } finally {
      unpublishing.current = false;
      setIsUnpublishing(false);
    }
  }, [artifact, loading, loadArtifacts]);

	return useMemo(() => ({artifact, screens, draft, dirty, loading: loading || isPublishing || isUnpublishing, isPublishing, isUnpublishing, selectionError, error, notice, publication, select, start, change, save, saveAndGo, uploadCover, addTextScreen, updateScreen, uploadScreenImage, removeScreen, duplicateScreen, reorder, duplicateArtifact, archiveArtifact, restoreArtifact, deleteArtifact, listBusy, publish, unpublish, setError}), [artifact, screens, draft, dirty, loading, isPublishing, isUnpublishing, selectionError, error, notice, publication, select, start, change, save, saveAndGo, uploadCover, addTextScreen, updateScreen, uploadScreenImage, removeScreen, duplicateScreen, reorder, duplicateArtifact, archiveArtifact, restoreArtifact, deleteArtifact, listBusy, publish, unpublish]);
}
