(() => {
  'use strict';
  const config = window.SITE_CONFIG || {};
  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  document.querySelectorAll('[data-company-name]').forEach((el) => { el.textContent = config.companyName || 'Название компании'; });
  $('#year').textContent = new Date().getFullYear();
  $('#capacity-options').innerHTML = (config.capacities || []).map((item) => `<a class="capacity-card" href="#request" data-passengers="${Number(item.passengers) || ''}"><span class="card-index">${escapeHtml(item.icon || '')}</span><span class="capacity-icon" aria-hidden="true">↗</span><h3>${escapeHtml(item.label)}</h3><p>${escapeHtml(item.hint || '')}</p></a>`).join('');
  $('#trip-options').innerHTML = (config.trips || []).map((item) => `<a class="trip-card" href="#request" data-trip="${escapeHtml(item.type)}"><span class="trip-icon" aria-hidden="true">${escapeHtml(item.icon || '↗')}</span><span class="trip-arrow" aria-hidden="true">↗</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.subtitle || '')}</p></a>`).join('');
  const select = $('#trip-type');
  (config.trips || []).forEach((item) => { const option = document.createElement('option'); option.value = item.type; option.textContent = item.title; select.append(option); });
  $('#faq-list').innerHTML = (config.faq || []).map((item, index) => `<article class="faq-item"><button class="faq-question" type="button" aria-expanded="${index === 0}" aria-controls="faq-answer-${index}" id="faq-question-${index}"><span>${escapeHtml(item.question)}</span><span aria-hidden="true">+</span></button><div class="faq-answer" id="faq-answer-${index}" role="region" aria-labelledby="faq-question-${index}"${index === 0 ? '' : ' hidden'}>${escapeHtml(item.answer)}</div></article>`).join('');
  if (config.privacyPolicyUrl) $('#policy-holder').innerHTML = ` <a href="${escapeHtml(config.privacyPolicyUrl)}" target="_blank" rel="noopener">Политика обработки персональных данных</a>.`;
  const contactInfo = $('#contact-info');
  if (config.phone) contactInfo.insertAdjacentHTML('beforeend', `<a href="tel:${escapeHtml(config.phone.replace(/[^+\d]/g, ''))}">${escapeHtml(config.phone)}</a>`);
  if (config.email) contactInfo.insertAdjacentHTML('beforeend', `<a href="mailto:${escapeHtml(config.email)}">${escapeHtml(config.email)}</a>`);
  (config.messengers || []).forEach((item) => { if (item.label && item.url) contactInfo.insertAdjacentHTML('beforeend', `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.label)}</a>`); });
  if (!contactInfo.childElementCount) contactInfo.textContent = 'Телефон, почта и мессенджеры появятся после добавления контактов компании.';

  const menuButton = $('.menu-toggle'); const mobileNav = $('#mobile-nav');
  menuButton.addEventListener('click', () => { const expanded = menuButton.getAttribute('aria-expanded') === 'true'; menuButton.setAttribute('aria-expanded', String(!expanded)); mobileNav.hidden = expanded; });
  mobileNav.addEventListener('click', (event) => { if (event.target.closest('a')) { mobileNav.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); } });
  $('#faq-list').addEventListener('click', (event) => { const button = event.target.closest('.faq-question'); if (!button) return; const expanded = button.getAttribute('aria-expanded') === 'true'; button.setAttribute('aria-expanded', String(!expanded)); $(`#${button.getAttribute('aria-controls')}`).hidden = expanded; });
  document.querySelectorAll('[data-passengers]').forEach((card) => card.addEventListener('click', () => { if (card.dataset.passengers) $('#passengers').value = card.dataset.passengers; }));
  document.querySelectorAll('[data-trip]').forEach((card) => card.addEventListener('click', () => { select.value = card.dataset.trip; }));

  const form = $('#request-form'); const status = $('#form-status'); const submit = $('.submit-button'); const disclaimer = $('#form-disclaimer');
  const fields = { name: $('#name'), phone: $('#phone'), route: $('#route'), date: $('#date'), passengers: $('#passengers'), tripType: $('#trip-type'), consent: $('#consent') };
  const dateInput = $('#date');
  const localToday = new Date(); dateInput.min = new Date(localToday.getTime() - localToday.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  function showError(name, message) { const field = fields[name]; const errorId = name === 'tripType' ? 'trip-type-error' : `${name}-error`; const error = $(`#${errorId}`); if (field) field.setAttribute('aria-invalid', message ? 'true' : 'false'); if (error) error.textContent = message || ''; }
  function validate() {
    let valid = true;
    const checks = {
      name: fields.name.value.trim() ? '' : 'Укажите имя.',
      phone: (() => { const digits = fields.phone.value.replace(/\D/g, ''); return digits.length >= 10 && digits.length <= 15 ? '' : 'Введите телефон с кодом страны или города.'; })(),
      route: fields.route.value.trim() ? '' : 'Укажите маршрут.',
      date: fields.date.value && fields.date.value >= dateInput.min ? '' : 'Выберите сегодняшнюю или будущую дату.',
      passengers: Number(fields.passengers.value) >= 1 && Number(fields.passengers.value) <= 1000 ? '' : 'Укажите число пассажиров от 1 до 1000.',
      tripType: fields.tripType.value ? '' : 'Выберите тип поездки.'
    };
    Object.entries(checks).forEach(([name, error]) => { showError(name, error); if (error) valid = false; });
    showError('consent', fields.consent.checked ? '' : 'Необходимо ваше согласие.'); if (!fields.consent.checked) valid = false;
    return valid;
  }
  Object.entries(fields).forEach(([name, field]) => field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') validate(); }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); status.textContent = ''; status.className = 'form-status';
    if (!validate()) { const firstInvalid = form.querySelector('[aria-invalid="true"]'); if (firstInvalid) firstInvalid.focus(); return; }
    if (!config.privacyPolicyUrl) { status.textContent = 'Заявка не отправлена: сначала добавьте ссылку на политику обработки персональных данных.'; status.classList.add('error'); return; }
    if (!config.requestEndpoint || !/^https:\/\//i.test(config.requestEndpoint)) { status.textContent = 'Заявка не отправлена: защищённый канал обработки ещё не настроен. Ваши данные остались в форме.'; status.classList.add('error'); disclaimer.textContent = 'Для отправки заявок добавьте HTTPS endpoint и утверждённую политику персональных данных в site-config.js.'; return; }
    submit.disabled = true; $('.button-label', submit).textContent = 'Отправляем…';
    try {
      const payload = { name: fields.name.value.trim(), phone: fields.phone.value.trim(), route: fields.route.value.trim(), date: fields.date.value, time: $('#time').value || '', passengers: Number(fields.passengers.value), tripType: fields.tripType.value, comment: $('#comment').value.trim(), consent: true };
      const response = await fetch(config.requestEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('Request failed');
      status.textContent = 'Запрос передан. Компания отдельно свяжется с вами для уточнения деталей и подтверждения условий.'; status.classList.add('success'); form.reset(); document.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
    } catch (_) { status.textContent = 'Не удалось передать заявку. Проверьте соединение и попробуйте ещё раз — введённые данные сохранены.'; status.classList.add('error'); }
    finally { submit.disabled = false; $('.button-label', submit).textContent = 'Отправить запрос'; }
  });
})();
