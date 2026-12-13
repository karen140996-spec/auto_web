(() => {
  'use strict';

  const config = window.SITE_CONFIG || {};
  const $ = selector => document.querySelector(selector);
  const all = selector => document.querySelectorAll(selector);
  const field = id => document.getElementById(id);
  const form = $('#request-form');
  const dialog = $('#quote');
  const heading = $('#modal-heading');
  const submit = $('.submit');
  const status = $('#status');
  const quickFields = ['from', 'to', 'date', 'passengers'];
  const dateFormat = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const calendar = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Volgograd', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  let sending = false;
  let step = 1;

  function https(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  const endpoint = https(config.requestEndpoint);
  const policy = https(config.privacyPolicyUrl);
  const online = Boolean(endpoint && policy);
  const trips = config.trips || [];
  const vehicles = config.vehicles || [];

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#' + id);
    svg.classList.add('icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }

  function setupLinks() {
    if (config.companyName) all('[data-brand]').forEach(node => node.textContent = config.companyName);
    if (config.region) all('[data-region]').forEach(node => node.textContent = config.region);
    if (config.serviceNote) {
      $('#service').hidden = false;
      $('#service').textContent = config.serviceNote;
    }
    const contacts = [];
    if (config.phone) {
      const number = config.phone.replace(/[\s()-]/g, '');
      if (/^\+?\d{7,15}$/.test(number)) contacts.push([config.phone, 'tel:' + number]);
    }
    if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(config.email || '')) {
      contacts.push([config.email, 'mailto:' + config.email]);
    }
    for (const messenger of config.messengers || []) {
      if (messenger.label && https(messenger.url)) contacts.push([messenger.label, https(messenger.url)]);
    }
    all('[data-contacts]').forEach(container => {
      for (const [label, url] of contacts) {
        const link = element('a', label);
        link.href = url;
        link.rel = 'noopener noreferrer';
        if (url.startsWith('https:')) link.target = '_blank';
        container.append(link);
      }
      container.hidden = !contacts.length;
    });
    if (policy) all('[data-policy]').forEach(link => {
      link.href = policy;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      link.hidden = false;
    });
    $('#offline').hidden = online;
    $('#permission').hidden = !online;
    for (const id of ['name', 'phone', 'consent']) field(id).required = online;
  }

  function setupContent() {
    for (const vehicle of vehicles) {
      const card = element('button', '', 'vehicle');
      card.type = 'button';
      card.setAttribute('aria-label', 'Выбрать транспорт — ' + vehicle.name + ', ' + vehicle.group);
      const group = element('span', vehicle.group, 'group');
      group.prepend(icon('people'));
      const plus = element('span', '', 'circle');
      plus.append(icon('plus'));
      card.append(element('strong', vehicle.name), group, plus);
      if (vehicle.image) {
        const img = element('img');
        img.alt = '';
        img.width = 864;
        img.height = 432;
        img.loading = 'lazy';
        img.src = vehicle.image;
        card.append(img);
      }
      card.addEventListener('click', () => {
        $('#vehicle').value = vehicle.name;
        openQuote();
      });
      $('#vehicles').append(card);
      $('#vehicle').add(new Option(vehicle.name, vehicle.name));
    }
    $('#vehicle-field').hidden = !vehicles.length;
    for (const trip of trips) {
      const button = element('button', '', 'trip');
      button.type = 'button';
      button.append(icon(trip.icon), element('span', trip.name), icon('plus'));
      button.addEventListener('click', () => {
        $('#type').value = trip.name;
        setError('type', '');
        openQuote();
      });
      $('#trip-options').append(button);
      $('#type').add(new Option(trip.name, trip.name));
    }
    $('#type').add(new Option('Другая поездка', 'Другая поездка'));
    $('#type').addEventListener('change', updateHint);
    for (const item of config.faq || []) {
      const detail = element('details');
      const question = element('summary', item.question);
      question.append(icon('plus'));
      detail.append(question, element('p', item.answer));
      $('#questions').append(detail);
    }
    for (const fact of config.advantages || []) {
      $('#advantages ul').append(element('li', fact));
      $('#advantages').hidden = false;
    }
  }

  function updateHint() {
    const trip = trips.find(item => item.name === $('#type').value);
    $('#comment').placeholder = trip?.hint || 'Багаж, остановки, обратный путь';
  }

  const menu = $('.menu');
  const nav = $('#nav');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    nav.classList.toggle('open', open);
  }
  menu.addEventListener('click', event => {
    const open = !nav.classList.contains('open');
    toggleMenu(open);
    if (open && event.detail === 0) nav.querySelector('a').focus();
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  $('.header').addEventListener('focusout', event => {
    if (event.relatedTarget && !$('.header').contains(event.relatedTarget)) toggleMenu(false);
  });
  window.matchMedia('(max-width: 57rem)').addEventListener('change', () => toggleMenu(false));

  function formattedDate(iso) {
    return dateFormat.format(new Date(iso + 'T00:00:00Z')).replace(/\s*г\.$/, '');
  }
  function updateDate() {
    const value = $('#quick-date').value;
    $('.date-value').textContent = value ? formattedDate(value) : 'Выберите дату';
    $('.date-value').classList.toggle('filled', Boolean(value));
  }
  function setMinDate() {
    const today = calendar.format(new Date());
    $('#quick-date').min = today;
    $('#date').min = today;
  }

  for (const id of quickFields) {
    const quick = field('quick-' + id);
    const input = field(id);
    quick.addEventListener('input', () => {
      input.value = quick.value;
      setError(id, '');
      if (id === 'date') updateDate();
    });
    input.addEventListener('input', () => {
      quick.value = input.value;
      if (id === 'date') updateDate();
    });
    quick.addEventListener('keydown', event => {
      if (event.key === 'Enter' && id !== 'date') {
        event.preventDefault();
        openQuote();
      }
    });
  }
  $('.swap').addEventListener('click', () => {
    const start = $('#quick-from');
    const end = $('#quick-to');
    [start.value, end.value] = [end.value, start.value];
    for (const input of [start, end]) input.dispatchEvent(new Event('input'));
  });
  $('#quick-date').addEventListener('focus', setMinDate);
  $('#quick-date').addEventListener('click', event => {
    if (!event.currentTarget.showPicker || !navigator.userActivation?.isActive) return;
    try {
      event.currentTarget.showPicker();
    } catch {
      // Встроенный выбор даты остаётся доступен в браузерах с ограничениями.
    }
  });

  function setError(id, message) {
    field(id + '-error').textContent = message;
    if (message) field(id).setAttribute('aria-invalid', 'true');
    else field(id).removeAttribute('aria-invalid');
  }

  function validPhone(value) {
    if (!/^\+?[\d\s().-]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    if (value.startsWith('+') && !value.startsWith('+7')) return /^[1-9]\d{7,14}$/.test(digits);
    if (value.startsWith('+7')) return /^7[3489]\d{9}$/.test(digits);
    return /^(?:7|8)?[3489]\d{9}$/.test(digits);
  }

  const get = id => field(id).value.trim();
  function validate() {
    setMinDate();
    let errors;
    if (step === 1) {
      errors = {
        from: get('from') ? '' : 'Укажите точку отправления.',
        to: get('to') ? '' : 'Укажите пункт назначения.',
        date: get('date') && $('#date').validity.valid ? '' : 'Выберите сегодняшнюю или будущую дату.',
        time: $('#time').validity.valid ? '' : 'Уточните время или очистите поле.',
        passengers: /^[1-9]\d{0,4}$/.test(get('passengers')) ? '' : 'Укажите целое число от 1 до 99 999.',
        type: get('type') ? '' : 'Выберите тип поездки.'
      };
    } else {
      errors = {
        name: online && !get('name') ? 'Введите имя.' : '',
        phone: (online || get('phone')) && !validPhone(get('phone')) ? 'Проверьте номер, например +7 900 000-00-00.' : '',
        consent: online && !$('#consent').checked ? 'Подтвердите согласие на обработку данных.' : ''
      };
    }
    for (const [id, message] of Object.entries(errors)) setError(id, message);
    const first = Object.keys(errors).find(id => errors[id]);
    if (first) field(first).focus();
    return !first;
  }

  function journeyText() {
    const when = formattedDate(get('date')) + (get('time') ? ', ' + get('time') : '');
    return [
      get('from') + ' — ' + get('to'),
      when + ' · Пассажиров: ' + get('passengers'),
      [get('type'), get('vehicle')].filter(Boolean).join(' · '),
      get('comment')
    ].filter(Boolean).join('\n');
  }

  function showStep(number) {
    step = number;
    $('#journey').hidden = step !== 1;
    $('#review').hidden = step !== 2;
    form.hidden = step === 3;
    $('#success').hidden = step !== 3;
    $('.manual').hidden = true;
    status.textContent = '';
    $('#step').textContent = step === 3 ? '' : 'Шаг ' + step + ' из 2';
    if (step === 1) {
      heading.textContent = 'Детали поездки';
      submit.textContent = 'Продолжить';
    } else if (step === 2) {
      heading.textContent = online ? 'Как с вами связаться?' : 'Запрос на расчёт';
      $('#summary').textContent = journeyText();
      submit.textContent = online ? 'Отправить заявку' : 'Скопировать запрос';
      if (!online) submit.prepend(icon('copy'));
    } else {
      heading.textContent = 'Заявка отправлена';
    }
    dialog.scrollTop = 0;
    heading.focus({preventScroll: true});
  }
  function openQuote() {
    toggleMenu(false);
    form.querySelectorAll('[aria-invalid]').forEach(input => setError(input.id, ''));
    setMinDate();
    for (const id of quickFields) field(id).value = field('quick-' + id).value;
    updateHint();
    dialog.showModal();
    showStep(1);
  }
  all('[data-open]').forEach(button => button.addEventListener('click', openQuote));
  all('.close').forEach(button => button.addEventListener('click', () => {
    if (!sending) dialog.close();
  }));
  dialog.addEventListener('cancel', event => {
    if (sending) event.preventDefault();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog || sending) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  $('#edit').addEventListener('click', () => showStep(1));
  form.addEventListener('input', event => {
    if (event.target.hasAttribute('aria-invalid')) setError(event.target.id, '');
    $('.manual').hidden = true;
    status.textContent = '';
  });

  async function copyRequest() {
    const text = ['Прошу рассчитать поездку.', journeyText(), get('name'), get('phone')].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Запрос скопирован. Его можно вставить в сообщение перевозчику.';
    } catch {
      const area = $('#manual-copy');
      area.value = text;
      $('.manual').hidden = false;
      status.textContent = 'Скопируйте выделенный текст вручную.';
    }
  }

  async function sendRequest() {
    const payload = {
      name: get('name'), phone: get('phone'), from: get('from'), to: get('to'),
      route: get('from') + ' — ' + get('to'), date: get('date'), time: get('time'),
      passengers: Number(get('passengers')), tripType: get('type'), vehicle: get('vehicle'),
      comment: get('comment'), consent: $('#consent').checked
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok || (await response.json()).accepted !== true) throw new Error();
      form.reset();
      for (const id of quickFields) field('quick-' + id).value = '';
      updateDate();
      showStep(3);
    } catch {
      status.className = 'error';
      status.textContent = 'Не удалось подтвердить отправку. Данные остались в форме. Попробуйте ещё раз или свяжитесь с нами напрямую.';
      if (!$('#review [data-contacts] a')) {
        status.textContent = 'Не удалось подтвердить отправку. Данные остались в форме. Попробуйте ещё раз.';
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || step === 3) return;
    status.textContent = '';
    status.className = '';
    if (!validate()) return;
    if (step === 1) {
      showStep(2);
      return;
    }
    if (!$('#date').validity.valid) {
      showStep(1);
      validate();
      return;
    }
    sending = true;
    const controls = dialog.querySelectorAll('input, button, select, textarea:not([readonly])');
    controls.forEach(control => control.disabled = true);
    form.setAttribute('aria-busy', 'true');
    try {
      if (online) {
        submit.textContent = 'Отправляем…';
        await sendRequest();
      } else {
        await copyRequest();
      }
    } finally {
      controls.forEach(control => control.disabled = false);
      form.removeAttribute('aria-busy');
      if (online) submit.textContent = 'Отправить заявку';
      sending = false;
      if (!$('.manual').hidden) {
        $('#manual-copy').focus();
        $('#manual-copy').select();
      }
      if (status.textContent) {
        if ($('.manual').hidden) submit.focus({ preventScroll: true });
        status.scrollIntoView({ block: 'nearest' });
      }
    }
  });

  setupLinks();
  setupContent();
  setMinDate();
  updateDate();
})();
