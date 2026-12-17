$(function () {
  'use strict';

  const AUTH_KEY = 'library.currentUser';

  let currentUser = null;
  let sortKey = null;
  let sortDir = 1;
  const filter = { q: '', genre: '' };

  function formatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('ru-RU');
  }

  function addDays(iso, days) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getFilteredBooks() {
    const q = filter.q.trim().toLowerCase();

    return books.filter(function (book) {
      const okQ =
        !q ||
        book.title.toLowerCase().indexOf(q) !== -1 ||
        book.author.toLowerCase().indexOf(q) !== -1;

      const okGenre = !filter.genre || book.genre === filter.genre;

      return okQ && okGenre;
    });
  }

  function getSortedBooks(list) {
    if (!sortKey) return list.slice();

    return list.slice().sort(function (a, b) {
      let va = a[sortKey];
      let vb = b[sortKey];

      if (sortKey === 'year' || sortKey === 'rating') {
        va = Number(va);
        vb = Number(vb);
      } else {
        va = String(va).toLowerCase();
        vb = String(vb).toLowerCase();
      }

      if (va < vb) return -1 * sortDir;
      if (va > vb) return 1 * sortDir;
      return 0;
    });
  }

  function renderBooks() {
    const $tbody = $('#books tbody').empty();
    const list = getSortedBooks(getFilteredBooks());

    $.each(list, function (_, book) {
      const $tr = $('<tr>', {
        'class': 'book' + (book.available ? '' : ' unavailable'),
        'data-id': book.id,
        'data-genre': book.genre,
        'data-available': String(book.available)
      });

      $('<td>', { 'class': 'title', text: book.title }).appendTo($tr);
      $('<td>', { 'class': 'author', text: book.author }).appendTo($tr);
      $('<td>', { 'class': 'year', text: book.year || '' }).appendTo($tr);
      $('<td>', { 'class': 'genre', text: book.genre }).appendTo($tr);
      $('<td>', { 'class': 'rating', text: book.rating }).appendTo($tr);

      const $btn = $('<button>', {
        'class': 'take',
        type: 'button',
        text: book.available ? 'Взять' : 'Выдана'
      }).prop('disabled', !book.available);

      $('<td>').append($btn).appendTo($tr);
      $tr.appendTo($tbody);
    });
  }

  function renderMyBooks() {
    const $list = $('#my-list').empty();

    if (!currentUser) {
      $list.append($('<li>', { text: 'Войдите, чтобы увидеть свои книги' }));
      return;
    }

    const activeLoans = loans.filter(function (loan) {
      return loan.userId === currentUser.id && !loan.returnedAt;
    });

    if (!activeLoans.length) {
      $list.append($('<li>', { text: 'У вас нет активных книг' }));
      return;
    }

    $.each(activeLoans, function (_, loan) {
      const book = books.find(function (b) {
        return b.id === loan.bookId;
      });

      if (!book) return;

      const due = addDays(loan.takenAt, 28);

      const $li = $('<li>', { 'data-book-id': book.id });
      $li.append(document.createTextNode(book.title + ' '));

      $('<span>', {
        'class': 'due',
        text: 'вернуть до ' + formatDate(due)
      }).appendTo($li);

      $list.append($li);
    });
  }

  function setAuth() {
    const $auth = $('#auth').empty();

    $auth.append(
      document.createTextNode(currentUser ? currentUser.name + '. ' : 'Гость. ')
    );

    $('<button>', {
      id: 'login-btn',
      type: 'button',
      text: currentUser ? 'Выйти' : 'Войти'
    }).appendTo($auth);
  }

  function saveAuth() {
    if (currentUser) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ id: currentUser.id }));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  }

  function restoreAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return;

      const saved = JSON.parse(raw);
      currentUser = users.find(function (u) {
        return u.id === saved.id;
      }) || null;
    } catch (e) {
      currentUser = null;
    }
  }

  function logout() {
    currentUser = null;
    saveAuth();
    setAuth();
    renderMyBooks();
    $('#login').stop(true, true).slideUp(200);
  }

  $(document).on('click', '#login-btn', function () {
    if (currentUser) {
      logout();
      return;
    }

    $('#login').stop(true, true).slideToggle(200);
  });

  $('#login-form').on('submit', function (e) {
    e.preventDefault();

    const $form = $(this);
    const login = $form.find('[name="login"]').val().trim();
    const password = $form.find('[name="password"]').val();
    const $error = $('#login-error').text('');

    const user = users.find(function (u) {
      return u.login === login && u.password === password;
    });

    if (!user) {
      $error.text('Неверный логин или пароль');
      return;
    }

    currentUser = user;
    saveAuth();
    this.reset();

    $('#login').stop(true, true).slideUp(200);
    setAuth();
    renderMyBooks();
  });

  $('#search-form').on('submit', function (e) {
    e.preventDefault();

    filter.q = $(this).find('[name="q"]').val();
    filter.genre = $(this).find('[name="genre"]').val();

    renderBooks();
  });

  $('#search-form').on('input change', 'input[name="q"], select[name="genre"]', function () {
    filter.q = $('#search-form [name="q"]').val();
    filter.genre = $('#search-form [name="genre"]').val();

    renderBooks();
  });

  $('#books').on('click', 'th[data-sort]', function () {
    const key = $(this).data('sort');

    if (sortKey === key) {
      sortDir *= -1;
    } else {
      sortKey = key;
      sortDir = 1;
    }

    renderBooks();
  });

  $('#books').on('click', '.take', function () {
    const $btn = $(this);
    const $tr = $btn.closest('tr.book');

    if ($tr.hasClass('unavailable')) return;

    const id = Number($tr.data('id'));
    const book = books.find(function (b) {
      return b.id === id;
    });

    if (!book || !book.available) return;

    if (!currentUser) {
      $('#login-error').text('Сначала войдите в аккаунт');
      $('#login').stop(true, true).slideDown(200);
      return;
    }

    book.available = false;

    const newLoanId = loans.length
      ? Math.max.apply(null, loans.map(function (l) { return l.id; })) + 1
      : 1;

    loans.push({
      id: newLoanId,
      userId: currentUser.id,
      bookId: book.id,
      takenAt: new Date().toISOString().slice(0, 10),
      returnedAt: null,
      rating: null
    });

    $btn.prop('disabled', true).text('Выдана');
    $tr.addClass('unavailable').attr('data-available', 'false');

    renderMyBooks();
  });

  $('#add-form').on('submit', function (e) {
    e.preventDefault();

    const $form = $(this);
    const $error = $('#add-error').text('');

    const title = $form.find('[name="title"]').val().trim();
    const author = $form.find('[name="author"]').val().trim();
    const yearRaw = $form.find('[name="year"]').val();
    const year = yearRaw ? Number(yearRaw) : null;
    const genre = $form.find('[name="genre"]').val();
    const available = $form.find('[name="available"]').prop('checked');

    if (!title || title.length < 2) {
      $error.text('Название должно быть не короче 2 символов');
      return;
    }

    if (!author) {
      $error.text('Укажите автора');
      return;
    }

    if (yearRaw && (year < 1450 || year > 2026)) {
      $error.text('Год должен быть в диапазоне 1450–2026');
      return;
    }

    if (!genre) {
      $error.text('Выберите жанр');
      return;
    }

    const newId = books.length
      ? Math.max.apply(null, books.map(function (b) { return b.id; })) + 1
      : 1;

    books.push({
      id: newId,
      title: title,
      author: author,
      year: year || '',
      genre: genre,
      available: available,
      rating: 0
    });

    renderBooks();
    this.reset();
  });

  $('#add-form').on('reset', function () {
    $('#add-error').text('');
  });

  restoreAuth();
  setAuth();
  renderBooks();
  renderMyBooks();

  $('#year').text(new Date().getFullYear());
});