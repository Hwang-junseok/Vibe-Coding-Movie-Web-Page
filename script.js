const API_KEY = "cca9cee48291ce3a4f6e97cdcf9bfdad";
const BASE_URL = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/original";

const heroVideo = document.getElementById("heroVideo");
const heroFallback = document.getElementById("heroFallback");
const heroTitle = document.getElementById("heroTitle");
const heroOverview = document.getElementById("heroOverview");
const heroRelease = document.getElementById("heroRelease");
const heroRating = document.getElementById("heroRating");
const genreButtons = document.getElementById("genreButtons");
const moviesGrid = document.getElementById("moviesGrid");
const movieCardTemplate = document.getElementById("movieCardTemplate");
const recommendRows = document.getElementById("recommendRows");
const recommendCardTemplate = document.getElementById("recommendCardTemplate");

let genres = [];
let movies = [];
let activeGenre = 0; // 0 = 전체

document.addEventListener("DOMContentLoaded", () => {
  initPage().catch((err) => {
    console.error(err);
    alert("영화 데이터를 불러오는 중 오류가 발생했습니다.");
  });
});

async function initPage() {
  const [genreList, nowPlaying] = await Promise.all([fetchGenres(), fetchNowPlaying()]);
  genres = genreList;
  movies = nowPlaying;

  renderGenreButtons(genres);
  renderMovies(movies);
  renderRecommendations(movies);

  if (movies.length > 0) {
    await renderHero(movies[0]);
  }
}

async function fetchGenres() {
  const res = await fetch(`${BASE_URL}/genre/movie/list?api_key=${API_KEY}&language=ko-KR`);
  if (!res.ok) throw new Error("장르 정보를 불러오지 못했습니다.");
  const data = await res.json();
  return data.genres || [];
}

async function fetchNowPlaying() {
  const res = await fetch(`${BASE_URL}/movie/now_playing?api_key=${API_KEY}&language=ko-KR&page=1&region=KR`);
  if (!res.ok) throw new Error("현재 상영작을 불러오지 못했습니다.");
  const data = await res.json();
  return data.results || [];
}

async function fetchTrailerKey(movieId) {
  const res = await fetch(`${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}&language=ko-KR`);
  if (!res.ok) return null;
  const data = await res.json();
  const trailer = (data.results || []).find(
    (v) => v.site === "YouTube" && v.type === "Trailer"
  );
  return trailer ? trailer.key : null;
}

async function renderHero(movie) {
  heroTitle.textContent = movie.title || movie.name || "제목 없음";
  heroOverview.textContent = movie.overview || "줄거리 정보가 없습니다.";
  heroRelease.textContent = movie.release_date ? `개봉: ${movie.release_date}` : "";
  heroRating.textContent = movie.vote_average ? `평점: ${movie.vote_average.toFixed(1)}` : "";

  if (movie.backdrop_path) {
    heroFallback.style.backgroundImage = `url(${IMAGE_BASE}${movie.backdrop_path})`;
  }

  const trailerKey = await fetchTrailerKey(movie.id);
  if (trailerKey) {
    const src = `https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerKey}&rel=0&showinfo=0&modestbranding=1`;
    heroVideo.src = src;
    heroVideo.style.opacity = "1";
  } else {
    heroVideo.removeAttribute("src");
    heroVideo.style.opacity = "0";
  }
}

function renderGenreButtons(list) {
  genreButtons.innerHTML = "";

  const allBtn = createGenreButton(0, "전체");
  genreButtons.appendChild(allBtn);

  list.forEach((genre) => {
    const btn = createGenreButton(genre.id, genre.name);
    genreButtons.appendChild(btn);
  });

  setActiveGenre(0);
}

function createGenreButton(id, label) {
  const button = document.createElement("button");
  button.textContent = label;
  button.dataset.genreId = id;
  button.addEventListener("click", () => {
    setActiveGenre(id);
    const filtered = id === 0 ? movies : movies.filter((m) => m.genre_ids.includes(id));
    renderMovies(filtered);
    renderRecommendations(filtered);
  });
  return button;
}

function setActiveGenre(id) {
  activeGenre = id;
  const buttons = genreButtons.querySelectorAll("button");
  buttons.forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.genreId) === id);
  });
}

function renderMovies(list) {
  moviesGrid.innerHTML = "";

  if (!list.length) {
    moviesGrid.textContent = "해당 장르의 상영 중인 영화가 없습니다.";
    return;
  }

  const fragment = document.createDocumentFragment();

  list.forEach((movie) => {
    const card = movieCardTemplate.content.firstElementChild.cloneNode(true);

    const posterEl = card.querySelector(".poster");
    posterEl.src = movie.poster_path
      ? `${IMAGE_BASE}${movie.poster_path}`
      : "https://via.placeholder.com/300x450?text=No+Image";
    posterEl.alt = `${movie.title} 포스터`;

    const titleEl = card.querySelector(".title");
    titleEl.textContent = movie.title || movie.name || "제목 없음";

    const dateEl = card.querySelector(".date");
    dateEl.textContent = movie.release_date ? `개봉: ${movie.release_date}` : "개봉 정보 없음";

    const ratingEl = card.querySelector(".rating-badge");
    ratingEl.textContent = movie.vote_average ? movie.vote_average.toFixed(1) : "-";

    fragment.appendChild(card);
  });

  moviesGrid.appendChild(fragment);
}

function renderRecommendations(list) {
  recommendRows.innerHTML = "";

  if (!genres.length || !list.length) {
    recommendRows.textContent = "추천할 영화를 찾지 못했습니다.";
    return;
  }

  const MAX_GENRES = 6;
  const MAX_MOVIES_PER_GENRE = 6;

  let genreGroups = [];

  if (activeGenre === 0) {
    genreGroups = genres
      .map((genre) => ({
        genre,
        movies: list
          .filter((m) => Array.isArray(m.genre_ids) && m.genre_ids.includes(genre.id))
          .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0)),
      }))
      .filter((g) => g.movies.length > 0)
      .slice(0, MAX_GENRES);
  } else {
    const genre = genres.find((g) => g.id === activeGenre);
    const genreMovies = list
      .filter((m) => Array.isArray(m.genre_ids) && m.genre_ids.includes(activeGenre))
      .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));

    if (genre && genreMovies.length) {
      genreGroups = [{ genre, movies: genreMovies }];
    }
  }

  if (!genreGroups.length) {
    recommendRows.textContent = "추천할 영화를 찾지 못했습니다.";
    return;
  }

  const fragment = document.createDocumentFragment();

  genreGroups.forEach(({ genre, movies: genreMovies }) => {
    const row = document.createElement("div");
    row.className = "recommend-row";

    const title = document.createElement("h3");
    title.textContent = genre.name;
    row.appendChild(title);

    const cards = document.createElement("div");
    cards.className = "recommend-cards";

    genreMovies.slice(0, MAX_MOVIES_PER_GENRE).forEach((movie) => {
      const card = recommendCardTemplate.content.firstElementChild.cloneNode(true);

      const posterEl = card.querySelector(".rec-poster");
      posterEl.src = movie.poster_path
        ? `${IMAGE_BASE}${movie.poster_path}`
        : "https://via.placeholder.com/300x450?text=No+Image";
      posterEl.alt = `${movie.title} 추천 포스터`;

      const ratingEl = card.querySelector(".rec-rating");
      ratingEl.textContent = movie.vote_average ? movie.vote_average.toFixed(1) : "-";

      const titleEl = card.querySelector(".rec-title");
      titleEl.textContent = movie.title || movie.name || "제목 없음";

      const dateEl = card.querySelector(".rec-date");
      dateEl.textContent = movie.release_date ? `개봉: ${movie.release_date}` : "개봉 정보 없음";

      cards.appendChild(card);
    });

    row.appendChild(cards);
    fragment.appendChild(row);
  });

  recommendRows.appendChild(fragment);
}

