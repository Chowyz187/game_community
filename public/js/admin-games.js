'use strict';

function setGameForm(game) {
  const form = document.querySelector('#gameForm form');
  if (!form) return;
  form.elements.gameId.value = game._id;
  form.elements.title.value = game.title || '';
  form.elements.slug.value = game.slug || '';
  form.elements.status.value = game.status || 'published';
  form.elements.description.value = game.description || '';
  form.elements.article.value = game.article || '';
  form.elements.coverUrl.value = game.coverImage?.url || '';
  form.elements.bannerUrl.value = game.bannerImage?.url || '';
  form.elements.genres.value = (game.genres || []).join(', ');
  form.elements.releaseDate.value = game.releaseDate
    ? new Date(game.releaseDate).toISOString().slice(0, 10)
    : '';
  const topicIds = new Set((game.topics || []).map((topic) => String(topic._id || topic)));
  form.querySelectorAll('input[name="topicIds"]').forEach((checkbox) => {
    checkbox.checked = topicIds.has(String(checkbox.value));
  });

  const collapse = document.querySelector('#gameForm');
  if (collapse && !collapse.classList.contains('show')) {
    bootstrap.Collapse.getOrCreateInstance(collapse).show();
  }
  collapse?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setTopicForm(topic) {
  const form = document.querySelector('.card:last-of-type form');
  if (!form) return;
  form.elements.topicId.value = topic._id;
  form.elements.title.value = topic.title || '';
  form.elements.slug.value = topic.slug || '';
  form.elements.kind.value = topic.kind || 'award';
  form.elements.year.value = topic.year || '';
  form.elements.status.value = topic.status || 'published';
  form.elements.description.value = topic.description || '';
  form.elements.topicCoverUrl.value = topic.coverImage?.url || '';
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.querySelectorAll('[data-edit-game]').forEach((button) => {
  button.addEventListener('click', () => {
    try { setGameForm(JSON.parse(button.dataset.editGame)); } catch (error) {
      console.error('[ADMIN GAME]', error);
    }
  });
});

document.querySelectorAll('[data-edit-topic]').forEach((button) => {
  button.addEventListener('click', () => {
    try { setTopicForm(JSON.parse(button.dataset.editTopic)); } catch (error) {
      console.error('[ADMIN TOPIC]', error);
    }
  });
});
