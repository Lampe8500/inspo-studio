/* Inspo Studio – bevægelse. Lægger effekter på en almindelig HTML-side.
 * Konfiguration: window.__MOTION = { effects: ["reveal", ...], k: 1, libs: { gsap, scrollTrigger, lenis, three } }
 * Siden kan give hints med data-attributter: data-card, data-speed="0.5", data-horizontal, data-marquee, data-counter.
 * Respekterer "reducer bevægelse" i styresystemet. Indholdet er synligt, hvis scriptet fejler. */
(function () {
  "use strict";
  var cfg = window.__MOTION || { effects: [] };
  var effects = cfg.effects || [];
  var on = function (id) {
    return effects.indexOf(id) > -1;
  };
  var K = cfg.k || 1;
  var libs = cfg.libs || {};
  if (!effects.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && !cfg.ignoreReducedMotion) return;
  var fine = window.matchMedia("(pointer: fine)").matches;

  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = res;
      s.onerror = function () {
        rej(new Error("Kunne ikke hente " + src));
      };
      document.head.appendChild(s);
    });
  }
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  var visible = function (el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  /* ---------- Find dele af siden ---------- */
  function hero() {
    var h1 = document.querySelector("h1");
    var el = h1 && h1.closest("section, header, [data-hero]");
    if (el && el.tagName === "HEADER" && el.getBoundingClientRect().height < 200) el = null;
    return el || document.querySelector("main > section, body > section") || document.body;
  }
  function cards() {
    var marked = $$("[data-card], article, .card");
    if (marked.length) return marked.filter(visible).slice(0, 60);
    var out = [];
    $$("main *, body > section *").forEach(function (el) {
      var cs = getComputedStyle(el);
      if ((cs.display === "grid" || cs.display === "flex") && el.children.length >= 2 && el.children.length <= 12) {
        var kids = Array.prototype.slice.call(el.children);
        var ok = kids.every(function (k) {
          var r = k.getBoundingClientRect();
          return r.width > 140 && r.height > 120 && r.width < window.innerWidth * 0.6;
        });
        if (ok) out = out.concat(kids);
      }
    });
    return out.filter(function (el, i) {
      return out.indexOf(el) === i && !out.some(function (o) {
        return o !== el && o.contains(el);
      });
    }).slice(0, 60);
  }
  function buttons() {
    return $$("a, button").filter(function (el) {
      var cs = getComputedStyle(el);
      var r = el.getBoundingClientRect();
      var filled = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
      var bordered = parseFloat(cs.borderTopWidth) > 0;
      return (filled || bordered) && r.width > 40 && r.width < 360 && r.height < 90;
    });
  }
  function accent() {
    var b = buttons()[0];
    return (b && getComputedStyle(b).backgroundColor) || "#facc15";
  }
  function addStyle(css) {
    var s = document.createElement("style");
    s.setAttribute("data-inspo-motion", "");
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ---------- Hent biblioteker efter behov ---------- */
  var needGsap = ["reveal", "split", "magnetic", "pin", "parallax"].some(on);
  var chain = Promise.resolve();
  if (needGsap && libs.gsap) {
    chain = chain
      .then(function () {
        return window.gsap ? null : load(libs.gsap);
      })
      .then(function () {
        return window.ScrollTrigger ? null : load(libs.scrollTrigger);
      })
      .then(function () {
        window.gsap.registerPlugin(window.ScrollTrigger);
      });
  }
  if (on("smooth") && libs.lenis) {
    chain = chain.then(function () {
      return window.Lenis ? null : load(libs.lenis);
    });
  }
  chain
    .then(function () {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
      else start();
    })
    .catch(function (e) {
      console.warn("[motion]", e);
    });

  function start() {
    var gsap = window.gsap;
    var ST = window.ScrollTrigger;
    var H = hero();
    var run = function (id, fn) {
      if (!on(id)) return;
      try {
        fn();
      } catch (e) {
        console.warn("[motion] " + id, e);
      }
    };

    run("smooth", function () {
      var lenis = new window.Lenis({ lerp: 0.09 / Math.max(0.5, K) });
      if (gsap && ST) {
        lenis.on("scroll", ST.update);
        gsap.ticker.add(function (t) {
          lenis.raf(t * 1000);
        });
        gsap.ticker.lagSmoothing(0);
      } else {
        var raf = function (t) {
          lenis.raf(t);
          requestAnimationFrame(raf);
        };
        requestAnimationFrame(raf);
      }
    });

    run("split", function () {
      var h1 = document.querySelector("h1");
      if (!h1 || !gsap) return;
      var chars = [];
      (function wrap(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (word) {
              if (!word) return;
              if (/^\s+$/.test(word)) return frag.appendChild(document.createTextNode(word));
              var w = document.createElement("span");
              w.style.display = "inline-block";
              w.style.whiteSpace = "nowrap";
              word.split("").forEach(function (ch) {
                var c = document.createElement("span");
                c.textContent = ch;
                c.style.display = "inline-block";
                w.appendChild(c);
                chars.push(c);
              });
              frag.appendChild(w);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1) wrap(n);
        });
      })(h1);
      h1.style.perspective = "600px";
      gsap.from(chars, {
        yPercent: 90,
        rotateX: -70,
        opacity: 0,
        duration: 0.9,
        ease: "back.out(1.7)",
        stagger: 0.028 / K,
        delay: 0.15,
      });
    });

    run("reveal", function () {
      if (!gsap || !ST) return;
      var targets = $$("h2, h3, p, img, [data-card], article").filter(function (el) {
        return !H.contains(el) && visible(el) && !el.closest("nav, footer");
      });
      cards().forEach(function (c) {
        if (targets.indexOf(c) < 0 && !H.contains(c)) targets.push(c);
      });
      targets = targets.filter(function (el) {
        return !targets.some(function (o) {
          return o !== el && o.contains(el);
        });
      });
      gsap.set(targets, { opacity: 0, y: 36 * K });
      ST.batch(targets, {
        start: "top 90%",
        once: true,
        onEnter: function (batch) {
          gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.08, overwrite: true });
        },
      });
    });

    run("parallax", function () {
      if (!gsap || !ST) return;
      var layers = $$("[data-speed]");
      if (!layers.length) layers = $$("img, svg, [class*='blob'], [class*='shape']", H).filter(visible).slice(0, 6);
      layers.forEach(function (el, i) {
        var speed = parseFloat(el.getAttribute("data-speed")) || 0.3 + (i % 3) * 0.25;
        gsap.to(el, {
          y: function () {
            return -window.innerHeight * 0.35 * speed * K;
          },
          ease: "none",
          scrollTrigger: { trigger: H, start: "top top", end: "bottom top", scrub: true },
        });
        if (fine) {
          el.style.willChange = "transform";
          H.addEventListener("pointermove", function (e) {
            var dx = e.clientX / window.innerWidth - 0.5;
            gsap.to(el, { x: dx * 30 * speed * K, rotate: dx * 3 * speed, duration: 0.8, overwrite: "auto" });
          });
        }
      });
    });

    run("magnetic", function () {
      if (!gsap || !fine) return;
      buttons().forEach(function (b) {
        b.addEventListener("pointermove", function (e) {
          var r = b.getBoundingClientRect();
          gsap.to(b, {
            x: (e.clientX - r.left - r.width / 2) * 0.35 * K,
            y: (e.clientY - r.top - r.height / 2) * 0.45 * K,
            duration: 0.3,
            ease: "power3.out",
          });
        });
        b.addEventListener("pointerleave", function () {
          gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.35)" });
        });
      });
    });

    run("tilt", function () {
      if (!fine) return;
      cards().forEach(function (c) {
        c.style.transition = "transform 0.25s ease-out";
        c.style.transformStyle = "preserve-3d";
        c.style.willChange = "transform";
        c.addEventListener("pointermove", function (e) {
          var r = c.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5;
          var y = (e.clientY - r.top) / r.height - 0.5;
          c.style.transform =
            "perspective(900px) rotateX(" + -y * 12 * K + "deg) rotateY(" + x * 12 * K + "deg) translateZ(0)";
        });
        c.addEventListener("pointerleave", function () {
          c.style.transform = "";
        });
      });
    });

    run("spotlight", function () {
      if (!fine) return;
      addStyle(
        "[data-spot]{position:relative;overflow:hidden}" +
          "[data-spot]::after{content:'';position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;" +
          "background:radial-gradient(320px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255," +
          0.18 * K +
          "),transparent 60%)}" +
          "[data-spot]:hover::after{opacity:1}",
      );
      cards().forEach(function (c) {
        c.setAttribute("data-spot", "");
        c.addEventListener("pointermove", function (e) {
          var r = c.getBoundingClientRect();
          c.style.setProperty("--mx", e.clientX - r.left + "px");
          c.style.setProperty("--my", e.clientY - r.top + "px");
        });
      });
    });

    run("images", function () {
      addStyle(
        "[data-img-reveal]{clip-path:inset(12% 12% 12% 12% round 16px);transform:scale(1.12);" +
          "transition:clip-path 1.1s cubic-bezier(.2,.8,.2,1),transform 1.4s cubic-bezier(.2,.8,.2,1)}" +
          "[data-img-reveal].is-in{clip-path:inset(0 0 0 0 round 0);transform:scale(1)}" +
          "[data-img-reveal].is-in:hover{transform:scale(1.04)}",
      );
      var imgs = $$("img").filter(function (i) {
        return !H.contains(i) && i.getBoundingClientRect().width > 120;
      });
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) {
              en.target.classList.add("is-in");
              io.unobserve(en.target);
            }
          });
        },
        { threshold: 0.2 },
      );
      imgs.forEach(function (i) {
        i.setAttribute("data-img-reveal", "");
        io.observe(i);
      });
    });

    run("counter", function () {
      var nums = $$("[data-counter]");
      if (!nums.length) {
        nums = $$("strong, b, span, div, p, dt, dd, h2, h3").filter(function (el) {
          if (el.children.length) return false;
          var t = el.textContent.trim();
          return /^[\d.,]+\s*(%|\+|k|K|mio\.?|år)?$/.test(t) && parseFloat(getComputedStyle(el).fontSize) >= 22;
        });
      }
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            var el = en.target;
            var raw = el.textContent.trim();
            var m = raw.match(/^([\d.,]+)(.*)$/);
            if (!m) return;
            var dk = /\.\d{3}/.test(m[1]);
            var target = parseFloat(dk ? m[1].replace(/\./g, "").replace(",", ".") : m[1].replace(/,/g, ""));
            var dec = (m[1].split(dk ? "," : ".")[1] || "").length;
            var t0 = performance.now();
            var dur = 1400 / Math.max(0.5, K);
            (function tick(now) {
              var p = Math.min(1, (now - t0) / dur);
              var v = target * (1 - Math.pow(1 - p, 3));
              el.textContent = v.toLocaleString("da-DK", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[2];
              if (p < 1) requestAnimationFrame(tick);
              else el.textContent = raw;
            })(t0);
          });
        },
        { threshold: 0.6 },
      );
      nums.forEach(function (n) {
        io.observe(n);
      });
    });

    run("progress", function () {
      var bar = document.createElement("div");
      bar.setAttribute("aria-hidden", "true");
      bar.style.cssText =
        "position:fixed;left:0;top:0;height:4px;width:100%;z-index:9999;transform-origin:0 50%;transform:scaleX(0);background:" +
        accent();
      document.body.appendChild(bar);
      if (window.CSS && CSS.supports("animation-timeline: scroll()")) {
        addStyle("@keyframes inspo-progress{to{transform:scaleX(1)}}");
        bar.style.animation = "inspo-progress linear both";
        bar.style.animationTimeline = "scroll(root)";
      } else {
        var upd = function () {
          var h = document.documentElement.scrollHeight - innerHeight;
          bar.style.transform = "scaleX(" + (h > 0 ? scrollY / h : 0) + ")";
        };
        addEventListener("scroll", upd, { passive: true });
        upd();
      }
    });

    run("marquee", function () {
      var band = document.querySelector("[data-marquee]");
      if (!band) {
        var words = $$("h2, h3, nav a")
          .map(function (h) {
            return h.textContent.trim();
          })
          .filter(function (t) {
            return t && t.length < 40;
          })
          .slice(0, 8);
        if (!words.length) return;
        band = document.createElement("div");
        band.setAttribute("aria-hidden", "true");
        band.textContent = words.join("  ✦  ") + "  ✦  ";
        var h1 = document.querySelector("h1");
        var cs = getComputedStyle(h1 || document.body);
        band.style.cssText =
          "font-family:" + cs.fontFamily + ";font-size:clamp(28px,5vw,64px);font-weight:700;padding:28px 0;" +
          "background:" + accent() + ";color:#fff;letter-spacing:-0.02em";
        H.parentNode.insertBefore(band, H.nextSibling);
      }
      var text = band.textContent;
      band.textContent = "";
      band.style.overflow = "hidden";
      band.style.whiteSpace = "nowrap";
      var track = document.createElement("div");
      track.style.cssText = "display:inline-block;animation:inspo-marquee " + 28 / K + "s linear infinite";
      track.textContent = text + text + text + text;
      band.appendChild(track);
      addStyle("@keyframes inspo-marquee{to{transform:translateX(-50%)}}");
    });

    run("pin", function () {
      if (!gsap || !ST) return;
      var track = document.querySelector("[data-horizontal]");
      if (!track) {
        var cs = cards().filter(function (c) {
          return !H.contains(c);
        });
        track = cs.length >= 3 ? cs[0].parentElement : null;
      }
      if (!track) return;
      var section = track.closest("section") || track.parentElement;
      track.style.display = "flex";
      track.style.flexWrap = "nowrap";
      track.style.gap = track.style.gap || "24px";
      track.style.width = "max-content";
      Array.prototype.slice.call(track.children).forEach(function (c) {
        c.style.flex = "0 0 min(420px, 78vw)";
      });
      section.style.overflow = "hidden";
      var dist = function () {
        return Math.max(0, track.scrollWidth - section.clientWidth + 64);
      };
      if (dist() < 40) return;
      gsap.to(track, {
        x: function () {
          return -dist();
        },
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: function () {
            return "+=" + dist();
          },
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
    });

    run("cursor", function () {
      if (!fine) return;
      var dot = document.createElement("div");
      var ring = document.createElement("div");
      var col = accent();
      dot.style.cssText =
        "position:fixed;left:0;top:0;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;pointer-events:none;z-index:10000;background:" + col;
      ring.style.cssText =
        "position:fixed;left:0;top:0;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;pointer-events:none;z-index:10000;" +
        "border:1.5px solid " + col + ";transition:width .2s,height .2s,margin .2s,opacity .2s;opacity:.7";
      document.body.appendChild(dot);
      document.body.appendChild(ring);
      var mx = innerWidth / 2,
        my = innerHeight / 2,
        rx = mx,
        ry = my;
      addEventListener("pointermove", function (e) {
        mx = e.clientX;
        my = e.clientY;
        dot.style.transform = "translate(" + mx + "px," + my + "px)";
        var big = e.target.closest && e.target.closest("a, button, [data-card], article");
        var s = big ? 64 : 36;
        ring.style.width = ring.style.height = s + "px";
        ring.style.margin = -s / 2 + "px 0 0 " + -s / 2 + "px";
      });
      (function loop() {
        rx += (mx - rx) * 0.16 * K;
        ry += (my - ry) * 0.16 * K;
        ring.style.transform = "translate(" + rx + "px," + ry + "px)";
        requestAnimationFrame(loop);
      })();
    });

    run("particles", function () {
      if (!libs.three) return;
      import(libs.three)
        .then(function (THREE) {
          var host = H === document.body ? document.querySelector("header") || document.body : H;
          if (getComputedStyle(host).position === "static") host.style.position = "relative";
          Array.prototype.slice.call(host.children).forEach(function (c) {
            if (getComputedStyle(c).position === "static") {
              c.style.position = "relative";
              c.style.zIndex = "1";
            }
          });
          var canvas = document.createElement("canvas");
          canvas.setAttribute("aria-hidden", "true");
          canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0";
          host.insertBefore(canvas, host.firstChild);
          var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
          renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
          var scene = new THREE.Scene();
          var cam = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
          cam.position.set(0, 4, 13);
          cam.lookAt(0, 0, 0);
          var W = 110,
            D = 50,
            pos = new Float32Array(W * D * 3),
            i = 0;
          for (var x = 0; x < W; x++)
            for (var z = 0; z < D; z++) {
              pos[i++] = (x - W / 2) * 0.32;
              pos[i++] = 0;
              pos[i++] = (z - D / 2) * 0.32;
            }
          var geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          var mat = new THREE.PointsMaterial({ color: new THREE.Color(accent()), size: 0.05, transparent: true, opacity: 0.45 });
          var pts = new THREE.Points(geo, mat);
          scene.add(pts);
          var mouse = 0;
          host.addEventListener("pointermove", function (e) {
            mouse = e.clientX / innerWidth - 0.5;
          });
          var resize = function () {
            var r = host.getBoundingClientRect();
            renderer.setSize(r.width, r.height, false);
            cam.aspect = r.width / Math.max(1, r.height);
            cam.updateProjectionMatrix();
          };
          addEventListener("resize", resize);
          resize();
          (function frame(t) {
            var a = geo.attributes.position.array;
            for (var j = 0; j < a.length; j += 3) {
              a[j + 1] = Math.sin(a[j] * 0.45 + t * 0.0012 * K) * 0.5 + Math.cos(a[j + 2] * 0.5 + t * 0.0009 * K) * 0.5;
            }
            geo.attributes.position.needsUpdate = true;
            pts.rotation.y += (mouse * 0.4 - pts.rotation.y) * 0.04;
            renderer.render(scene, cam);
            requestAnimationFrame(frame);
          })(0);
        })
        .catch(function (e) {
          console.warn("[motion] particles", e);
        });
    });

    if (ST) setTimeout(function () {
      ST.refresh();
    }, 300);
  }
})();
