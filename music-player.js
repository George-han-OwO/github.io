(() => {
  "use strict";

  const box = document.getElementById("music-box");
  const audio = document.getElementById("music-audio");
  if (!box || !audio) return;

  const title = document.getElementById("music-title");
  const cover = document.getElementById("music-cover");
  const fallback = document.getElementById("music-cover-fallback");
  const play = document.getElementById("music-play");
  const progress = document.getElementById("music-progress");
  const current = document.getElementById("music-current");
  const duration = document.getElementById("music-duration");
  const status = document.getElementById("music-status");
  const sourceLink = document.getElementById("music-source");
  const config = window.SITE_MUSIC || {};
  const mobile = window.matchMedia("(max-width: 700px)");
  let audioContext = null;
  let reverbEnabled = false;

  function effectPlaybackStatus() {
    if (!reverbEnabled) return "正在播放 · 当前浏览器未启用音效";
    if (!audioContext || audioContext.state !== "running") return "正在播放 · 手机浏览器未启动音效";
    return "正在播放 · 重低音 / 混响已开启";
  }

  function connectReverb() {
    if (audioContext) return reverbEnabled;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    let source = null;
    try {
      audioContext = new AudioContextClass();
      source = audioContext.createMediaElementSource(audio);
      source.connect(audioContext.destination);
      const bass = audioContext.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = mobile.matches ? 150 : 105;
      bass.gain.value = mobile.matches ? 9 : 7;
      const dry = audioContext.createGain();
      const convolver = audioContext.createConvolver();
      const wet = audioContext.createGain();
      const mix = audioContext.createGain();
      const compressor = audioContext.createDynamicsCompressor();
      const sampleRate = audioContext.sampleRate;
      const reverbLength = Math.floor(sampleRate * 2.4);
      const impulse = audioContext.createBuffer(2, reverbLength, sampleRate);

      for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
        const samples = impulse.getChannelData(channel);
        for (let i = 0; i < samples.length; i += 1) {
          const fade = Math.pow(1 - i / samples.length, 2.8);
          samples[i] = (Math.random() * 2 - 1) * fade;
        }
      }

      convolver.buffer = impulse;
      dry.gain.value = mobile.matches ? 0.76 : 0.84;
      wet.gain.value = mobile.matches ? 0.4 : 0.26;
      compressor.threshold.value = -12;
      compressor.knee.value = 10;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;
      source.disconnect();
      source.connect(bass);
      bass.connect(dry);
      dry.connect(mix);
      bass.connect(convolver);
      convolver.connect(wet);
      wet.connect(mix);
      mix.connect(compressor);
      compressor.connect(audioContext.destination);
      reverbEnabled = true;
      return true;
    } catch (error) {
      // If Web Audio is unavailable for this media element, keep normal playback usable.
      try {
        if (source && audioContext) {
          source.disconnect();
          source.connect(audioContext.destination);
        }
      } catch (_) {}
      return false;
    }
  }

  // 往下滑：胶囊收成只剩封面 + 黑胶 + 播放键，往回滑或鼠标悬停时展开；唱片随滚动转动
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const record = box.querySelector(".music-record");
  let lastY = window.scrollY;
  let spin = 0;
  let ticking = false;
  function onScroll() {
    const y = window.scrollY;
    const delta = y - lastY;
    if (mobile.matches) box.classList.add("is-compact");
    else if (y < 120) box.classList.remove("is-compact");
    else if (delta > 4) box.classList.add("is-compact");
    else if (delta < -4) box.classList.remove("is-compact");
    if (delta > 4) box.classList.remove("is-expanded");
    if (!reduceMotion && record) {
      spin += delta * 0.6;
      record.style.setProperty("--scroll-spin", `${spin}deg`);
    }
    box.classList.toggle("is-scrolling", Math.abs(delta) > 1);
    clearTimeout(onScroll.idle);
    onScroll.idle = setTimeout(() => box.classList.remove("is-scrolling"), 180);
    if (Math.abs(delta) > 40) widget?.classList.remove("is-peek");
    updateTuck();
    lastY = y;
    ticking = false;
  }
  // 让开首页的白子：播放条原位和勾线图重叠时滑到右边缘，只露出把手
  const widget = box.closest(".music-widget");
  const art = document.querySelector(".hero-art");
  function homeRect() {
    const r = box.getBoundingClientRect();
    const tf = getComputedStyle(box).transform;
    const t = new DOMMatrixReadOnly(tf === "none" ? undefined : tf);
    return { left: r.left - t.m41, right: r.right - t.m41, top: r.top - t.m42, bottom: r.bottom - t.m42 };
  }
  function updateTuck() {
    if (!widget || !art) return;
    const a = art.getBoundingClientRect();
    const h = homeRect();
    const pad = 8;
    const overlap = a.width > 0 && a.left < h.right + pad && a.right > h.left - pad && a.top < h.bottom + pad && a.bottom > h.top - pad;
    widget.style.setProperty("--edge", `${Math.max(0, window.innerWidth - h.right)}px`);
    widget.classList.toggle("is-tucked", overlap);
    if (!overlap) widget.classList.remove("is-peek");
  }
  widget?.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && widget.classList.contains("is-tucked")) widget.classList.add("is-peek"); });
  widget?.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") widget.classList.remove("is-peek"); });
  widget?.addEventListener("click", (e) => {
    if (widget.classList.contains("is-tucked") && !widget.classList.contains("is-peek")) {
      widget.classList.add("is-peek");
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  box.addEventListener("focusin", () => widget?.classList.add("is-peek"));
  window.addEventListener("resize", updateTuck);
  window.addEventListener("load", updateTuck);
  requestAnimationFrame(updateTuck);

  // 手机上默认是小胶囊，点封面展开 / 收起
  if (mobile.matches) box.classList.add("is-compact");
  mobile.addEventListener("change", () => box.classList.toggle("is-compact", mobile.matches || window.scrollY > 120));
  box.querySelector(".music-artwork")?.addEventListener("click", () => box.classList.toggle("is-expanded"));
  play.addEventListener("click", () => { if (mobile.matches) box.classList.add("is-expanded"); });
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
  }

  function updatePosition() {
    const position = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    progress.value = String(position);
    progress.style.setProperty("--progress", `${audio.duration ? position / audio.duration * 100 : 0}%`);
    current.textContent = formatTime(position);
    progress.setAttribute("aria-valuetext", `${current.textContent} / ${duration.textContent}`);
  }

  const songTitle = typeof config.title === "string" && config.title.trim() ? config.title.trim() : "Under Bright Lights";
  const songArtist = typeof config.artist === "string" ? config.artist.trim() : "";
  const songCredit = typeof config.credit === "string" ? config.credit.trim() : "";
  title.textContent = songTitle;
  title.title = [songTitle, songArtist, songCredit].filter(Boolean).join(" · ");
  document.getElementById("music-artist").textContent = songArtist;
  const credit = document.getElementById("music-credit");
  credit.textContent = songCredit;
  credit.hidden = !songCredit;

  if (config.cover) {
    cover.addEventListener("load", () => { cover.hidden = false; fallback.hidden = true; });
    cover.addEventListener("error", () => { cover.hidden = true; fallback.hidden = false; });
    cover.alt = `${songTitle} · 歌曲封面`;
    cover.src = config.cover;
  }

  sourceLink.href = config.sourcePage || "https://soundcloud.com/nightmoderecs/underbrightlights";
  sourceLink.textContent = "NIGHTMODE · 曲目信息";
  const configuredDuration = Number(config.duration);
  duration.textContent = formatTime(configuredDuration || 0);
  status.textContent = "点击播放即可加载音源";
  audio.preload = "metadata";
  audio.volume = 0.65;
  audio.src = config.audioSrc || "music/under-bright-lights.mp3";
  // Mobile browsers may defer metadata preloading until a user gesture.
  // Let visitors start playback immediately; enable seeking after metadata arrives.
  play.disabled = false;

  audio.addEventListener("loadedmetadata", () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    progress.max = String(audio.duration);
    progress.disabled = false;
    play.disabled = false;
    duration.textContent = formatTime(audio.duration);
    status.textContent = "本地完整音源 · 点击播放";
    updatePosition();
  });
  audio.addEventListener("play", () => {
    box.classList.add("is-active");
    box.classList.remove("is-playing");
    play.setAttribute("aria-label", "暂停");
    status.textContent = "正在加载完整音源…";
  });
  audio.addEventListener("playing", () => {
    box.classList.add("is-playing");
    status.textContent = effectPlaybackStatus();
  });
  audio.addEventListener("waiting", () => {
    if (!audio.paused) {
      box.classList.remove("is-playing");
      status.textContent = "音源缓冲中…";
    }
  });
  audio.addEventListener("pause", () => {
    box.classList.remove("is-playing");
    play.setAttribute("aria-label", "播放");
    if (!audio.ended && !audio.error) status.textContent = "已暂停";
  });
  audio.addEventListener("timeupdate", updatePosition);
  audio.addEventListener("seeked", updatePosition);
  audio.addEventListener("ended", () => {
    box.classList.remove("is-active", "is-playing");
    play.setAttribute("aria-label", "播放");
    status.textContent = "播放结束";
  });
  audio.addEventListener("error", () => {
    play.disabled = true;
    progress.disabled = true;
    status.textContent = "完整音源无法加载";
  });

  play.addEventListener("click", async () => {
    if (audio.paused) {
      connectReverb();
      try {
        // Start both APIs directly in the tap handler so mobile browsers keep
        // the user-gesture permission for Web Audio and HTML media playback.
        let resumePromise = Promise.resolve(true);
        if (audioContext && audioContext.state !== "running") {
          try {
            resumePromise = audioContext.resume().then(() => true, () => false);
          } catch (_) {
            resumePromise = Promise.resolve(false);
          }
        }
        const playbackPromise = audio.play();
        await playbackPromise;
        const resumed = await resumePromise;
        if (!audio.paused) {
          status.textContent = reverbEnabled && resumed && audioContext?.state === "running"
            ? effectPlaybackStatus()
            : reverbEnabled
              ? "正在播放 · 手机浏览器未启动音效"
              : "正在播放 · 当前浏览器未启用音效";
        }
      } catch (_) {
        status.textContent = "播放失败，请重试";
      }
    } else {
      audio.pause();
    }
  });
  progress.addEventListener("input", () => {
    if (!progress.disabled) audio.currentTime = Number(progress.value);
  });

  audio.load();
})();
