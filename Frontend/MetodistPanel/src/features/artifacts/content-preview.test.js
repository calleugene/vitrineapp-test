import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPreviewSlides, normalizePreviewIndex} from './content-preview.js';

test('buildPreviewSlides builds cover-content-finale in saved order', () => {
  const slides = buildPreviewSlides({
    artifact: {id: 'a1', title: 'Амфора', short_description: 'Описание', cover_url: '/cover.jpg'},
    screens: [
      {id: 's1', type: 'text', title: 'История', payload: JSON.stringify({content: {body: 'Текст', image_url: '/s1.jpg'}})},
      {id: 's2', type: 'model', title: 'Модель', payload: JSON.stringify({content: {model_url: '/m.glb'}})},
      {id: 's3', type: 'quiz', title: 'Вопрос', payload: JSON.stringify({content: {options: ['Да', 'Нет'], correct_answer: 'Да', explanation: 'Пояснение'}})},
    ],
  });

  assert.deepEqual(slides.map((slide) => [slide.kind, slide.id, slide.type || null]), [
    ['cover', 'cover-a1', null],
    ['screen', 's1', 'text'],
    ['screen', 's2', 'model'],
    ['screen', 's3', 'quiz'],
    ['finale', 'finale-a1', null],
  ]);
  assert.equal(slides[0].imageURL, '/cover.jpg');
  assert.equal(slides[2].modelURL, '/m.glb');
  assert.equal(slides[3].correct, 0);
});

test('buildPreviewSlides keeps cover and finale when there are no screens', () => {
  const slides = buildPreviewSlides({artifact: {id: 'a2', title: ''}, screens: []});
  assert.equal(slides.length, 2);
  assert.equal(slides[0].kind, 'cover');
  assert.equal(slides[0].title, 'Название экспоната');
  assert.equal(slides[1].kind, 'finale');
});

test('normalizePreviewIndex clamps to available range', () => {
  assert.equal(normalizePreviewIndex(-1, 4), 0);
  assert.equal(normalizePreviewIndex(0, 4), 0);
  assert.equal(normalizePreviewIndex(3, 4), 3);
  assert.equal(normalizePreviewIndex(9, 4), 3);
  assert.equal(normalizePreviewIndex(Number.NaN, 4), 0);
  assert.equal(normalizePreviewIndex(1, 0), 0);
});
