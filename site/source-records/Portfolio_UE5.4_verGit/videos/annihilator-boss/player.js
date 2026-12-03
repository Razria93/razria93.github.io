(() => {
  const video = document.querySelector("#video");
  const list = document.querySelector("#chapter-list");
  const picker = document.querySelector("#picker");
  const sources = window.stellarTracks;
  const buttons = [...document.querySelectorAll("[data-track]")];
  const clock = document.querySelector("#clock");
  const scene = document.querySelector("#scene");
  const playback = document.querySelector("#play-action");
  const positions = {};
  const displayedDuration = {"play": "03:34", "play-only": "01:33", "full": "05:25"};
  let mode = "play";
  let pending = null;
  let selectedIndex = -1;

  function stamp(seconds) {
    if (!Number.isFinite(seconds)) return "--:--";
    return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, "0")).join(":");
  }

  function showPosition() {
    const { chapters } = sources[mode];
    const at = pending ?? video.currentTime;
    const active = chapters.findLastIndex(chapter => chapter.start <= at + 0.02);
    if (active !== selectedIndex && active >= 0) {
      selectedIndex = active;
      scene.textContent = chapters[active].title;
      picker.value = String(active);
      [...list.querySelectorAll("button")].forEach((item, index) => {
        if (index === active) item.setAttribute("aria-current", "true");
        else item.removeAttribute("aria-current");
      });
      if (list.clientHeight) {
        const row = list.querySelector('[aria-current="true"]');
        const bounds = list.getBoundingClientRect();
        const rowBounds = row.getBoundingClientRect();
        if (rowBounds.top < bounds.top) list.scrollTop += rowBounds.top - bounds.top;
        if (rowBounds.bottom > bounds.bottom) list.scrollTop += rowBounds.bottom - bounds.bottom;
      }
    }
    clock.textContent = stamp(at) + " / " + displayedDuration[mode];
  }

  function applyPendingSeek() {
    if (pending === null || video.readyState < 1) return;
    if (!video.seeking && Math.abs(video.currentTime - pending) < 0.01) pending = null;
    else video.currentTime = pending;
  }

  function seek(index) {
    pending = sources[mode].chapters[index].start;
    applyPendingSeek();
    showPosition();
    video.play().catch(() => {});
  }

  function choose(key, initial = false) {
    if (!initial && key === mode) return;
    if (!initial) positions[mode] = pending ?? video.currentTime;
    mode = key;
    const track = sources[mode];
    pending = positions[mode] ?? 0;
    selectedIndex = -1;
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.track === key)));
    video.setAttribute("aria-label", track.title);
    video.poster = track.poster;
    document.querySelector("#open").href = track.src;
    document.querySelector("#desc").textContent = track.desc;
    document.querySelector("#error").textContent = "";
    list.replaceChildren(...track.chapters.map((chapter, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const time = document.createElement("time");
      const title = document.createElement("span");
      button.classList.toggle("is-section", Boolean(chapter.section));
      time.textContent = stamp(chapter.start);
      time.dateTime = "PT" + Math.floor(chapter.start) + "S";
      title.textContent = chapter.title;
      button.append(time, title);
      button.addEventListener("click", () => seek(index));
      item.append(button);
      return item;
    }));
    picker.replaceChildren(...track.chapters.map((chapter, index) =>
      new Option(stamp(chapter.start) + "  " + chapter.title, String(index))));
    list.scrollTop = 0;
    if (!initial || key !== "play") {
      video.pause();
      video.src = track.src;
      video.load();
    }
    showPosition();
  }

  video.addEventListener("loadedmetadata", () => {
    video.style.aspectRatio = video.videoWidth + " / " + video.videoHeight;
    applyPendingSeek();
    showPosition();
  });
  video.addEventListener("seeked", () => {
    if (pending !== null && !video.seeking && Math.abs(video.currentTime - pending) < 0.5) {
      pending = null;
    }
    showPosition();
  });
  for (const event of ["timeupdate", "durationchange"]) video.addEventListener(event, showPosition);
  for (const event of ["play", "pause", "ended"]) video.addEventListener(event, () => {
    playback.textContent = video.paused || video.ended ? "재생" : "일시정지";
  });
  video.addEventListener("error", () => {
    document.querySelector("#error").textContent = "재생에 실패했습니다. 현재 영상 MP4를 열어 확인할 수 있습니다.";
  });
  playback.addEventListener("click", () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  buttons.forEach(button => button.addEventListener("click", () => choose(button.dataset.track)));
  picker.addEventListener("change", () => seek(Number(picker.value)));
  const requested = new URLSearchParams(location.search).get("mode");
  choose(Object.hasOwn(sources, requested) ? requested : "play", true);
})();
