"use strict";
// 终末地 / 明日方舟官网式动效。动效失败时页面照常可用；减少动态效果时全部跳过。
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => document.querySelector(s);
  const VIEWS = {
    home: ["00", "HOME", "首页"],
    about: ["01", "ABOUT", "关于我"],
    works: ["02", "WORKS", "作品"],
    games: ["03", "GAMES", "游戏世界"],
    contact: ["04", "CONTACT", "联系我"],
  };
  const ORDER = Object.keys(VIEWS);
  const TOTAL = String(ORDER.length - 1).padStart(2, "0");

  // 开场：进度条走满后淡出
  const boot = $("#boot");
  if (boot) {
    if (reduce) boot.remove();
    else {
      const fill = $("#bootFill"), pct = $("#bootPct");
      const start = performance.now(), dur = 1100;
      let loaded = document.readyState === "complete";
      window.addEventListener("load", () => (loaded = true));
      const tick = (now) => {
        let p = Math.min((now - start) / dur, 1);
        if (!loaded) p = Math.min(p, 0.9);
        const eased = 1 - Math.pow(1 - p, 3);
        fill.style.transform = `scaleX(${eased})`;
        pct.textContent = String(Math.round(eased * 100)).padStart(2, "0");
        if (p < 1) requestAnimationFrame(tick);
        else setTimeout(() => {
          boot.classList.add("out");
          setTimeout(() => boot.remove(), 950);
        }, 180);
      };
      requestAnimationFrame(tick);
      setTimeout(() => (loaded = true), 4000);
    }
  }

  // 分区内容：标记要滑入的元素，进入视野时播放
  const sections = ORDER.map((id) => document.getElementById(id)).filter(Boolean);
  if (!reduce && "IntersectionObserver" in window) {
    document.documentElement.classList.add("ak-ready");
    sections.forEach((sec) => {
      const root = sec.id === "home" ? sec.querySelector(".hero-text") : sec;
      [...(root || sec).children].forEach((el, i) => {
        el.classList.add("ak");
        el.style.setProperty("--i", i);
      });
      if (sec.id === "home") sec.querySelector(".hero-art")?.classList.add("ak");
    });
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => e.target.classList.toggle("ak-in", e.isIntersecting)),
      { threshold: 0.08 },
    );
    sections.forEach((s) => io.observe(s));
    const pill = document.querySelector(".wallpaper-screen");
    if (pill) {
      pill.querySelector(".pill")?.classList.add("ak");
      io.observe(pill);
    }
  }

  // 右侧分区编号：跟随滚动翻牌
  const rail = $("#hudRail"), num = $("#hrNum"), label = $("#hrLabel");
  let currentId = "home";
  function setRail(id) {
    if (!rail || id === currentId) return;
    currentId = id;
    const [i, en, zh] = VIEWS[id];
    num.innerHTML = `<b>${i}</b><span>/ ${TOTAL}</span>`;
    label.innerHTML = `${en}<em>${zh}</em>`;
    if (!reduce) {
      num.firstChild.animate([{ transform: "translateY(100%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" });
      label.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" });
    }
  }
  let pending = false;
  window.addEventListener("scroll", () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      let cur = sections[0];
      for (const s of sections) if (s.getBoundingClientRect().top <= window.innerHeight * 0.35) cur = s;
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) cur = sections.at(-1);
      if (cur) setRail(cur.id);
    });
  }, { passive: true });

  // 快门转场：点导航时，面板扫过，盖住画面的一瞬间跳到目标分区，再从另一侧离开
  const sh = $("#shutter");
  let busy = false;
  function shutter(toId) {
    const target = document.getElementById(toId);
    if (!sh || !target || busy) return false;
    busy = true;
    const dir = ORDER.indexOf(toId) >= ORDER.indexOf(currentId) ? 1 : -1;
    const [i, en, zh] = VIEWS[toId];
    $("#shIdx").textContent = i;
    $("#shLabel").textContent = en;
    $("#shZh").textContent = zh;
    sh.className = "shutter on" + (dir < 0 ? " rev" : "");
    const off = (n) => `translateX(${n * dir}%)`;
    const inA = sh.animate([{ transform: off(-101) }, { transform: off(0) }], { duration: 380, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" });
    sh.querySelector(".sh-text").animate([{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 160, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" });
    inA.finished
      .then(() => {
        const html = document.documentElement;
        const prev = html.style.scrollBehavior;
        html.style.scrollBehavior = "auto";
        target.scrollIntoView({ block: "start" });
        html.style.scrollBehavior = prev;
        history.replaceState(null, "", "#" + toId);
        setRail(toId);
        return new Promise((r) => setTimeout(r, 160));
      })
      .then(() => sh.animate([{ transform: off(0) }, { transform: off(101) }], { duration: 520, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" }).finished)
      .catch(() => {})
      .finally(() => {
        sh.className = "shutter";
        sh.getAnimations().forEach((a) => a.cancel());
        busy = false;
      });
    return true;
  }
  if (!reduce) {
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.getAttribute("href").slice(1);
      if (!VIEWS[id]) return;
      if (shutter(id)) e.preventDefault();
    });
  }
})();
