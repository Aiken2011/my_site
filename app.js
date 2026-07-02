const state = {
  events: loadEvents(),
  query: "",
  type: "all",
  level: "all",
  date: "all",
  price: "all",
  favorites: new Set(JSON.parse(localStorage.getItem("activeAgeFavorites") || "[]")),
  currentSignupId: null
};

const typeLabels = Object.fromEntries(CATEGORIES.map((item) => [item.id, item.title]));
const dateLabels = {
  all: "Все даты",
  today: "Сегодня",
  week: "На этой неделе",
  month: "В этом месяце"
};

function loadEvents() {
  const saved = localStorage.getItem("activeAgeEvents");
  return saved ? JSON.parse(saved) : INITIAL_EVENTS;
}

function saveEvents() {
  localStorage.setItem("activeAgeEvents", JSON.stringify(state.events));
}

function saveFavorites() {
  localStorage.setItem("activeAgeFavorites", JSON.stringify([...state.favorites]));
}

function byId(id) {
  return document.getElementById(id);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function matchesDate(eventDate, mode) {
  if (mode === "all") return true;
  const now = new Date("2026-07-02T12:00:00");
  const date = new Date(eventDate);
  const days = Math.ceil((date - now) / 86400000);
  if (mode === "today") return sameDay(date, now);
  if (mode === "week") return days >= 0 && days <= 7;
  if (mode === "month") return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  return true;
}

function filteredEvents() {
  const query = state.query.trim().toLowerCase();
  return state.events
    .filter((event) => {
      const text = `${event.title} ${event.district} ${event.address} ${event.description}`.toLowerCase();
      return (
        (!query || text.includes(query)) &&
        (state.type === "all" || event.type === state.type) &&
        (state.level === "all" || event.level === state.level) &&
        (state.price === "all" || (state.price === "free" ? event.isFree : !event.isFree)) &&
        matchesDate(event.date, state.date)
      );
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

function createChoice(group, value, label, checked) {
  const id = `${group}-${value}`;
  return `
    <label class="choice">
      <input type="radio" name="${group}" value="${value}" id="${id}" ${checked ? "checked" : ""}>
      <span>${label}</span>
    </label>
  `;
}

function renderFilters() {
  byId("typeFilters").innerHTML = [
    createChoice("type", "all", "Все", state.type === "all"),
    ...CATEGORIES.map((item) => createChoice("type", item.id, item.title, state.type === item.id))
  ].join("");

  byId("levelFilters").innerHTML = [
    createChoice("level", "all", "Любая", state.level === "all"),
    ...Object.entries(LEVELS).map(([id, label]) => createChoice("level", id, label, state.level === id))
  ].join("");

  byId("dateFilters").innerHTML = Object.entries(dateLabels)
    .map(([id, label]) => createChoice("date", id, label, state.date === id))
    .join("");

  byId("priceFilters").innerHTML = [
    createChoice("price", "all", "Любая", state.price === "all"),
    createChoice("price", "free", "Бесплатно", state.price === "free"),
    createChoice("price", "paid", "Платно", state.price === "paid")
  ].join("");
}

function eventCard(event) {
  const isFavorite = state.favorites.has(event.id);
  return `
    <article class="event-card">
      <img src="${event.image}" alt="" loading="lazy">
      <div class="event-card-body">
        <div class="card-topline">
          <span>${typeLabels[event.type]}</span>
          <button class="favorite-button" type="button" data-favorite="${event.id}" aria-pressed="${isFavorite}">
            ${isFavorite ? "В избранном" : "В избранное"}
          </button>
        </div>
        <h3>${event.title}</h3>
        <dl class="event-facts">
          <div><dt>Когда</dt><dd>${formatDate(event.date)}</dd></div>
          <div><dt>Где</dt><dd>${event.district}, ${event.address}</dd></div>
          <div><dt>Стоимость</dt><dd>${event.price}</dd></div>
          <div><dt>Нагрузка</dt><dd>${LEVELS[event.level]}</dd></div>
        </dl>
        <a class="primary-link" href="#event/${event.id}">Подробнее</a>
      </div>
    </article>
  `;
}

function renderEvents() {
  const events = filteredEvents();
  byId("resultCount").textContent = `Найдено: ${events.length}`;
  byId("eventGrid").innerHTML = events.length
    ? events.map(eventCard).join("")
    : `<p class="empty-state">Подходящих мероприятий пока нет. Попробуйте сбросить фильтры или позвоните нам.</p>`;
}

function renderCategories() {
  byId("categoryGrid").innerHTML = CATEGORIES.map(
    (item) => `
      <a class="category-tile" href="#catalog" data-category="${item.id}">
        <span aria-hidden="true">${item.icon}</span>
        <strong>${item.title}</strong>
      </a>
    `
  ).join("");
}

function renderDetail(id) {
  const event = state.events.find((item) => item.id === id);
  const detail = byId("detailView");
  if (!event) {
    location.hash = "#catalog";
    return;
  }

  detail.innerHTML = `
    <a class="back-link" href="#catalog">← Назад к списку</a>
    <article class="detail-layout">
      <div>
        <img class="detail-image" src="${event.image}" alt="">
        <div class="sticky-actions">
          <button class="primary-action" type="button" data-signup="${event.id}">Записаться</button>
          <a class="secondary-link" href="tel:${event.phone}">Позвонить организатору</a>
          <button class="plain-button" type="button" data-print>Распечатать</button>
          <button class="plain-button" type="button" data-speak="${event.id}">Озвучить текст</button>
        </div>
      </div>
      <div>
        <p class="eyebrow">${typeLabels[event.type]}</p>
        <h1 id="detailTitle">${event.title}</h1>
        <p class="lead">${event.description}</p>

        <div class="detail-grid">
          ${detailBox("Дата и время", formatDate(event.date))}
          ${detailBox("Место", `${event.address}. Ориентир: ${event.landmark}`)}
          ${detailBox("Стоимость", event.price)}
          ${detailBox("Нагрузка", LEVELS[event.level])}
          ${detailBox("Что взять", event.bring)}
          ${detailBox("Свободные места", `${Math.max(event.seats - event.signed, 0)} из ${event.seats}`)}
        </div>

        <section class="info-block">
          <h2>Как добраться</h2>
          <p>${event.route}</p>
          <p><strong>Парковка:</strong> ${event.parking}</p>
          <p><strong>Доступность:</strong> ${event.accessible}</p>
          <a class="secondary-link" target="_blank" rel="noreferrer" href="https://yandex.ru/maps/?text=${encodeURIComponent(event.address)}">
            Построить маршрут
          </a>
        </section>

        <section class="info-block">
          <h2>Организатор</h2>
          <p>${event.organizer}</p>
          <p><a href="tel:${event.phone}">${event.phone}</a></p>
        </section>

        <button class="primary-action bottom-signup" type="button" data-signup="${event.id}">Записаться</button>
      </div>
    </article>
  `;
}

function detailBox(title, value) {
  return `<div class="detail-box"><h2>${title}</h2><p>${value}</p></div>`;
}

function renderFavorites() {
  const events = state.events.filter((event) => state.favorites.has(event.id));
  byId("favoritesGrid").innerHTML = events.length
    ? events.map(eventCard).join("")
    : `<p class="empty-state">Вы ещё ничего не добавили. Нажмите «В избранное» на карточке мероприятия.</p>`;
}

function renderAdmin() {
  byId("adminTypeInput").innerHTML = CATEGORIES.map((item) => `<option value="${item.id}">${item.title}</option>`).join("");
  byId("adminLevelInput").innerHTML = Object.entries(LEVELS)
    .map(([id, label]) => `<option value="${id}">${label}</option>`)
    .join("");

  byId("adminList").innerHTML = state.events
    .map(
      (event) => `
        <article class="admin-row">
          <div>
            <strong>${event.title}</strong>
            <span>${formatDate(event.date)} · ${event.district}</span>
          </div>
          <button type="button" data-edit="${event.id}">Изменить</button>
        </article>
      `
    )
    .join("");
}

function showView() {
  const hash = location.hash || "#home";
  document.querySelectorAll(".page-view").forEach((view) => view.classList.add("hidden"));

  if (hash.startsWith("#event/")) {
    byId("detailView").classList.remove("hidden");
    renderDetail(hash.split("/")[1]);
  } else if (hash === "#favorites") {
    byId("favoritesView").classList.remove("hidden");
    renderFavorites();
  } else if (hash === "#admin") {
    byId("adminView").classList.remove("hidden");
    renderAdmin();
  } else {
    byId("homeView").classList.remove("hidden");
    byId("categoryView").classList.remove("hidden");
    byId("catalogView").classList.remove("hidden");
    renderEvents();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openSignup(eventId) {
  const event = state.events.find((item) => item.id === eventId);
  if (!event) return;
  state.currentSignupId = eventId;
  byId("signupEventName").textContent = event.title;
  byId("signupDialog").showModal();
}

function toast(message) {
  const node = byId("toast");
  node.textContent = message;
  node.classList.add("show");
  setTimeout(() => node.classList.remove("show"), 3600);
}

function resetAdminForm() {
  byId("adminForm").reset();
  byId("adminId").value = "";
}

function bindEvents() {
  byId("heroSearch").addEventListener("input", (event) => {
    state.query = event.target.value;
    byId("catalogSearch").value = state.query;
    renderEvents();
  });

  document.querySelector(".search-box").addEventListener("submit", (event) => {
    event.preventDefault();
    location.hash = "#catalog";
  });

  byId("catalogSearch").addEventListener("input", (event) => {
    state.query = event.target.value;
    byId("heroSearch").value = state.query;
    renderEvents();
  });

  document.addEventListener("change", (event) => {
    if (["type", "level", "date", "price"].includes(event.target.name)) {
      state[event.target.name] = event.target.value;
      renderEvents();
    }
  });

  document.addEventListener("click", (event) => {
    const favoriteId = event.target.closest("[data-favorite]")?.dataset.favorite;
    const signupId = event.target.closest("[data-signup]")?.dataset.signup;
    const categoryId = event.target.closest("[data-category]")?.dataset.category;
    const editId = event.target.closest("[data-edit]")?.dataset.edit;
    const speakId = event.target.closest("[data-speak]")?.dataset.speak;

    if (favoriteId) {
      state.favorites.has(favoriteId) ? state.favorites.delete(favoriteId) : state.favorites.add(favoriteId);
      saveFavorites();
      renderEvents();
      renderFavorites();
    }
    if (signupId) openSignup(signupId);
    if (categoryId) {
      state.type = categoryId;
      renderFilters();
      renderEvents();
    }
    if (event.target.closest("[data-print]")) window.print();
    if (speakId) speakEvent(speakId);
    if (editId) fillAdminForm(editId);
  });

  byId("clearFilters").addEventListener("click", () => {
    Object.assign(state, { query: "", type: "all", level: "all", date: "all", price: "all" });
    byId("heroSearch").value = "";
    byId("catalogSearch").value = "";
    renderFilters();
    renderEvents();
  });

  byId("fontToggle").addEventListener("click", () => {
    const enabled = document.body.classList.toggle("large-text");
    byId("fontToggle").setAttribute("aria-pressed", String(enabled));
  });

  byId("signupForm").addEventListener("submit", (event) => {
    event.preventDefault();
    byId("signupDialog").close();
    event.target.reset();
    toast("Вы записались! Мы позвоним вам для подтверждения.");
  });

  byId("adminForm").addEventListener("submit", saveAdminEvent);
  byId("resetAdminForm").addEventListener("click", resetAdminForm);
  window.addEventListener("hashchange", showView);
}

function speakEvent(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event || !("speechSynthesis" in window)) {
    toast("Озвучивание недоступно в этом браузере.");
    return;
  }
  speechSynthesis.cancel();
  const text = `${event.title}. ${event.description}. Когда: ${formatDate(event.date)}. Адрес: ${event.address}. Стоимость: ${event.price}.`;
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function fillAdminForm(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;
  byId("adminId").value = event.id;
  byId("adminTitleInput").value = event.title;
  byId("adminTypeInput").value = event.type;
  byId("adminDateInput").value = event.date;
  byId("adminDistrictInput").value = event.district;
  byId("adminAddressInput").value = event.address;
  byId("adminPriceInput").value = event.price;
  byId("adminLevelInput").value = event.level;
  byId("adminDescriptionInput").value = event.description;
}

function saveAdminEvent(event) {
  event.preventDefault();
  const id = byId("adminId").value || byId("adminTitleInput").value.toLowerCase().replace(/[^a-zа-я0-9]+/gi, "-");
  const existing = state.events.find((item) => item.id === id);
  const data = {
    ...(existing || INITIAL_EVENTS[0]),
    id,
    title: byId("adminTitleInput").value,
    type: byId("adminTypeInput").value,
    date: byId("adminDateInput").value,
    district: byId("adminDistrictInput").value,
    address: byId("adminAddressInput").value,
    price: byId("adminPriceInput").value,
    isFree: byId("adminPriceInput").value.toLowerCase().includes("бесплат"),
    level: byId("adminLevelInput").value,
    description: byId("adminDescriptionInput").value
  };
  if (existing) {
    state.events = state.events.map((item) => (item.id === id ? data : item));
  } else {
    state.events.push(data);
  }
  saveEvents();
  resetAdminForm();
  renderAdmin();
  renderEvents();
  toast("Мероприятие сохранено.");
}

renderCategories();
renderFilters();
bindEvents();
showView();
