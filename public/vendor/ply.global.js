"use strict";
var Ply = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // dist/index.js
  var index_exports = {};
  __export(index_exports, {
    ActionBar: () => ActionBar,
    ActiveFilters: () => ActiveFilters,
    AdaptiveLayout: () => AdaptiveLayout,
    AdaptiveToolbar: () => AdaptiveToolbar,
    AppShell: () => AppShell,
    AppViewport: () => AppViewport,
    ArtworkCard: () => ArtworkCard,
    AsyncBoundary: () => AsyncBoundary,
    AsyncSearchPicker: () => AsyncSearchPicker,
    Avatar: () => Avatar,
    CollectionView: () => CollectionView,
    Composer: () => Composer,
    ContentTransition: () => ContentTransition,
    ContextPill: () => ContextPill,
    DetailPane: () => DetailPane,
    DockGroup: () => DockGroup,
    Entity: () => Entity,
    FilterBar: () => FilterBar,
    FitGrid: () => FitGrid,
    FloatingDock: () => FloatingDock,
    FocusRestore: () => FocusRestore,
    FollowLatest: () => FollowLatest,
    FormDialog: () => FormDialog,
    GroupedList: () => GroupedList,
    HeaderSearch: () => HeaderSearch,
    LayoutGroup: () => LayoutGroup,
    Meter: () => Meter,
    NavigationRail: () => NavigationRail,
    OverlayAction: () => OverlayAction,
    Pager: () => Pager,
    ProfileChart: () => ProfileChart,
    RadarChart: () => RadarChart,
    RecordDialog: () => RecordDialog,
    ResponsiveShelf: () => ResponsiveShelf,
    ScrollArea: () => ScrollArea,
    SelectionBoard: () => SelectionBoard,
    SelectionToolbar: () => SelectionToolbar,
    SortMenu: () => SortMenu,
    SurfaceStack: () => SurfaceStack,
    ToggleAction: () => ToggleAction,
    UndoAction: () => UndoAction,
    asyncAction: () => asyncAction,
    bars: () => bars,
    bindFilterPanel: () => bindFilterPanel,
    bindForm: () => bindForm,
    bindReorder: () => bindReorder,
    bindScrim: () => bindScrim,
    calendarDays: () => calendarDays,
    calendarLayout: () => calendarLayout,
    captureTransition: () => captureTransition,
    cleanForm: () => cleanForm,
    collectionFocus: () => collectionFocus,
    collectionPhase: () => collectionPhase,
    collectionRows: () => collectionRows,
    compare: () => compare,
    composer: () => composer,
    contentTransition: () => contentTransition,
    core: () => core,
    createFocusRestore: () => createFocusRestore,
    createUndo: () => createUndo,
    dataTable: () => dataTable,
    disclosure: () => disclosure,
    dismiss: () => dismiss,
    extended: () => extended,
    facetCounts: () => facetCounts,
    fitComposer: () => fitComposer,
    fitGrid: () => fitGrid,
    flourish: () => flourish,
    followLatest: () => followLatest,
    formatDay: () => formatDay,
    formatMinute: () => formatMinute,
    groupRows: () => groupRows,
    message: () => message,
    microphone: () => microphone,
    motionAllowed: () => motionAllowed,
    mount: () => mount,
    mountExperience: () => mountExperience,
    moveItem: () => moveItem,
    notify: () => notify,
    numberDisplay: () => numberDisplay,
    pagerState: () => pagerState,
    patchRows: () => patchRows,
    patchStats: () => patchStats,
    placeIndicator: () => placeIndicator,
    planGrid: () => planGrid,
    playTransition: () => playTransition,
    player: () => player,
    reveal: () => reveal,
    selectionState: () => selectionState,
    shiftDate: () => shiftDate,
    shiftMonth: () => shiftMonth,
    shortcuts: () => shortcuts,
    stopEffects: () => stopEffects,
    swipeNavigation: () => swipeNavigation,
    tablePage: () => tablePage,
    tableRows: () => tableRows,
    transitionPage: () => transitionPage,
    versionHistory: () => versionHistory,
    viewStore: () => viewStore,
    visibleActions: () => visibleActions,
    waveform: () => waveform
  });

  // dist/effects.js
  var modes = [
    "ripple",
    "dissolve",
    "flute",
    "prism",
    "glint",
    "pulse",
    "spark",
    "silk"
  ];
  var vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
  var fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform float t,aspect,ink;
uniform int mode;
uniform vec2 origin;
uniform sampler2D beforeTex,afterTex;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 s=vec2(aspect,1.);
 vec2 q=(uv-origin)*s;
 float d=length(q);
 float radius=length(max(origin,1.-origin)*s);
 float e=t*t*(3.-2.*t);
 float env=sin(t*3.14159265);
 float a=uv.x+.14*(uv.y-.5);
 if(mode>=4){
  float light=0.;
  if(mode==4){
   float band=abs(a-mix(-.28,1.28,t));
   light=.22*exp(-band*band*52.)+.18*exp(-band*band*680.);
  }else if(mode==5){
   float r=d/radius-(1.-pow(1.-t,2.))*.98;
   light=.35*exp(-r*r*64.)+.26*exp(-r*r*1200.);
  }else if(mode==6){
   for(int i=0;i<18;i++){
    float seed=float(i)+1.;
    float theta=seed*2.39996;
    vec2 p=vec2(cos(theta),sin(theta))*(.15+.55*hash(vec2(seed,7.)))*(1.-pow(1.-t,3.));
    p.y+=.17*t*t;
    vec2 v=abs(q-p);
    light+=.8*(1.-smoothstep(.002,.025,length(v)))+.38*exp(-60.*(min(v.x,v.y)*5.+max(v.x,v.y)));
   }
  }else{
   float center=.5+.29*sin(uv.x*5.-t*6.)+.1*sin(uv.x*12.+t*5.);
   float wave=uv.y-center;
   light=.24*exp(-wave*wave*8.)+.14*exp(-abs(wave)*8.)*pow(.5+.5*cos(105.*wave),4.);
  }
  vec3 warm=mix(vec3(1.,.68,.32),vec3(1.,.98,.9),smoothstep(.0,.45,light));
  result=vec4(mix(warm,vec3(.57,.19,.03),ink),min(light*env,.66));return;
 }
 vec2 p=uv, b=uv;
 float m=e,edge=0.;
 if(mode==0){
  float r=d/radius-mix(-.16,1.17,e);
  float wave=sin(r*39.)*exp(-r*r*60.)*env;
  vec2 n=q/max(d,.0001)/s;
  p+=n*.062*wave; b-=n*.041*wave;
  m=1.-smoothstep(-.105,.105,r);edge=.095*exp(-r*r*750.);
 }else if(mode==1){
  vec2 cells=floor(uv*s*94.);
  float field=.43*uv.x+.32*noise(uv*s*4.)+.15*noise(uv*s*15.)+.10*hash(cells);
  float r=field-mix(-.1,1.1,t);
  m=1.-smoothstep(-.04,.04,r);edge=.22*exp(-r*r*1700.);
 }else if(mode==2){
  float strip=uv.x*aspect*14.;
  float r=a-mix(-.45,1.45,e);
  float k=exp(-r*r*10.)*env;
  float lens=fract(strip)-.5;
  p.x+=k*lens*.14/aspect;b.x-=k*lens*.10/aspect;
  p.y+=k*.035*sin(strip*3.14159);
  m=1.-smoothstep(-.15,.15,r+.06*lens);
  edge=.21*pow(abs(lens)*2.,4.)*k;
 }else{
  float r=a+.12*sin(5.*uv.y+t*4.)-mix(-.5,1.5,e);
  float k=exp(-r*r*11.)*env;
  p.x+=.15*k; b.x-=.12*k;
  m=1.-smoothstep(-.18,.18,r);
  vec2 shift=vec2(.034*k,0.);
  vec3 rgb=mix(texture(beforeTex,p).rgb,texture(afterTex,b).rgb,m);
  rgb.r=mix(texture(beforeTex,p+shift).r,texture(afterTex,b+shift).r,m);
  rgb.b=mix(texture(beforeTex,p-shift).b,texture(afterTex,b-shift).b,m);
  result=vec4(rgb,1.);return;
 }
 result=mix(texture(beforeTex,p),texture(afterTex,b),m)+vec4(vec3(edge*env),0.);
}`;
  function createRenderer() {
    const canvas = document.createElement("canvas");
    canvas.className = "ply-fx-layer";
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
      premultipliedAlpha: false,
      preserveDrawingBuffer: true
    });
    if (!gl)
      return null;
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment]
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const uniform = (name) => gl.getUniformLocation(program, name);
    const time = uniform("t"), contrast = uniform("ink"), ratio = uniform("aspect"), mode = uniform("mode"), origin = uniform("origin");
    const textures = ["beforeTex", "afterTex"].map((name, i) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.uniform1i(uniform(name), i);
      return texture;
    });
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (active) {
        active.host.dataset.renderer = "css";
        active.stop();
      }
      renderer = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      renderer = void 0;
    });
    function setup(w, h, index, x, y, images, darkTheme) {
      if (gl.isContextLost())
        throw Error("Context lost");
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform1i(mode, index);
      gl.uniform1f(ratio, w / h);
      gl.uniform2f(origin, x, y);
      gl.uniform1f(contrast, darkTheme ? 1 : 0);
      images.forEach((image, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      });
    }
    function draw(t) {
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { canvas, setup, draw };
  }
  var renderer;
  var active;
  function enabled(host) {
    return host.isConnected && !host.closest("[data-motion=off]") && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden;
  }
  function frame(source, w, h) {
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");
    const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (!sw || !sh)
      throw Error("Image unavailable");
    const scale = Math.max(w / sw, h / sh);
    ctx.drawImage(source, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale);
    return out;
  }
  var fades = /* @__PURE__ */ new WeakMap();
  function fade(el, opacity, duration) {
    const last = fades.get(el);
    const from = last ? Number(getComputedStyle(el).opacity) : opacity;
    last?.cancel();
    const animation = el.animate([{ opacity: from }, { opacity: 1 }], {
      duration,
      easing: "ease-out"
    });
    fades.set(el, animation);
    animation.onfinish = animation.oncancel = () => {
      if (fades.get(el) === animation)
        fades.delete(el);
    };
  }
  function stopEffects(host) {
    fades.get(host)?.cancel();
    if (active?.host === host)
      active.stop();
  }
  function run(host, kind, x, y, images = []) {
    if (!enabled(host)) {
      stopEffects(host);
      return false;
    }
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height)
      return false;
    const index = modes.indexOf(kind);
    if (index < 0 || index < 4 !== (images.length === 2))
      return false;
    try {
      if (renderer === void 0)
        renderer = createRenderer();
      const gpu = renderer;
      if (!gpu)
        return false;
      const scale = Math.min(devicePixelRatio || 1, 2, 1280 / box.width, 800 / box.height, Math.sqrt(48e4 / (box.width * box.height)));
      const w = Math.max(1, Math.round(box.width * scale)), h = Math.max(1, Math.round(box.height * scale));
      const textures = images.map((img, i) => frame(i === 0 && active?.host === host ? gpu.canvas : img, w, h));
      active?.stop();
      gpu.setup(w, h, index, x, y, textures, getComputedStyle(host).colorScheme === "dark");
      let id = 0;
      const start = performance.now();
      const duration = index < 4 ? 650 : index === 7 ? 780 : 435;
      const stop = () => {
        cancelAnimationFrame(id);
        gpu.canvas.remove();
        document.removeEventListener("visibilitychange", stop);
        active = void 0;
      };
      const tick = (now) => {
        const t = Math.max(0, (now - start) / duration);
        if (t >= 1 || !enabled(host) || !host.getClientRects().length) {
          stop();
          return;
        }
        gpu.draw(t);
        id = requestAnimationFrame(tick);
      };
      active = { host, stop };
      host.append(gpu.canvas);
      host.dataset.renderer = "webgl2";
      document.addEventListener("visibilitychange", stop);
      tick(start);
      return true;
    } catch {
      stopEffects(host);
      return false;
    }
  }
  function flourish(host, kind = "glint", x = 0.5, y = 0.5) {
    if (!run(host, kind, x, y) && enabled(host)) {
      host.dataset.renderer = "css";
      if (typeof host.animate === "function")
        fade(host, 0.76, 155);
    }
  }
  function reveal(host, index, kind = "ripple", x = 0.5, y = 0.5) {
    const images = [...host.querySelectorAll(":scope > img")];
    const from = images.find((im) => !im.hidden), to = images[index];
    if (!to || to === from)
      return;
    const played = from && run(host, kind, x, y, [from, to]);
    for (const im of images)
      im.hidden = im !== to;
    if (!played) {
      stopEffects(host);
      host.dataset.renderer = "css";
      if (enabled(host) && typeof to.animate === "function")
        fade(to, 0.35, 175);
    }
  }

  // dist/core.js
  function motionAllowed(el) {
    return typeof el.animate === "function" && !el.closest('[data-motion="off"]') && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function core(root = document) {
    const life = new AbortController(), { signal } = life;
    const cleanups = [];
    for (const button of root.querySelectorAll("[data-ply-fx]")) {
      button.addEventListener("click", (e) => {
        const box = button.getBoundingClientRect();
        if (button.getAttribute("aria-disabled") === "true")
          return;
        flourish(button, button.dataset.plyFx, e.detail ? (e.clientX - box.left) / box.width : 0.5, e.detail ? (e.clientY - box.top) / box.height : 0.5);
      }, { signal });
      cleanups.push(() => stopEffects(button));
    }
    for (const row of root.querySelectorAll("details.ply-details"))
      cleanups.push(disclosure(row));
    for (const input of root.querySelectorAll("input.ply-range")) {
      const sync = () => {
        const min = Number(input.min || 0), max = Number(input.max || 100);
        input.style.setProperty("--ply-fill", (max > min ? (input.valueAsNumber - min) * 100 / (max - min) : 0) + "%");
      };
      sync();
      input.addEventListener("input", sync, { signal });
      input.addEventListener("change", sync, { signal });
      input.form?.addEventListener("reset", () => queueMicrotask(sync), {
        signal
      });
    }
    for (const group of root.querySelectorAll(".ply-segments,.ply-tabs")) {
      const tabs = [
        ...group.querySelectorAll(":scope > [role=tab]")
      ];
      const line = document.createElement("span");
      line.className = "ply-indicator";
      line.setAttribute("aria-hidden", "true");
      group.prepend(line);
      const update = () => {
        const active2 = group.querySelector("[role=tab][aria-selected=true]") ?? group.querySelector("input:checked")?.closest("label");
        line.hidden = !active2;
        if (!active2)
          return;
        placeIndicator(line, active2);
      };
      const select = (next) => {
        for (const tab of tabs) {
          tab.tabIndex = tab === next ? 0 : -1;
          tab.setAttribute("aria-selected", String(tab === next));
          const panel = tab.ownerDocument.getElementById(tab.getAttribute("aria-controls") || "");
          if (panel)
            panel.hidden = tab !== next;
        }
        update();
      };
      for (const tab of tabs) {
        tab.addEventListener("click", () => select(tab), { signal });
        tab.addEventListener("keydown", (e) => {
          const available = tabs.filter((t) => !t.disabled);
          const n = available.length, i = available.indexOf(tab);
          const dir = getComputedStyle(group).direction === "rtl" ? -1 : 1;
          const vertical = group.getAttribute("aria-orientation") === "vertical";
          const to = vertical ? {
            ArrowUp: (i - 1 + n) % n,
            ArrowDown: (i + 1) % n,
            Home: 0,
            End: n - 1
          } : {
            ArrowLeft: (i - dir + n) % n,
            ArrowRight: (i + dir + n) % n,
            Home: 0,
            End: n - 1
          };
          if (!Object.hasOwn(to, e.key))
            return;
          e.preventDefault();
          const next = available[to[e.key]];
          if (next) {
            select(next);
            next.focus();
          }
        }, { signal });
      }
      const initial = tabs.find((t) => t.getAttribute("aria-selected") === "true" && !t.disabled) ?? tabs.find((t) => !t.disabled);
      if (initial)
        select(initial);
      group.addEventListener("change", update, { signal });
      group.closest("form")?.addEventListener("reset", () => queueMicrotask(update), { signal });
      const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : { observe: () => {
      }, disconnect: () => {
      } };
      window.addEventListener("resize", update, { signal });
      observer.observe(group);
      for (const child of group.querySelectorAll("button,label"))
        observer.observe(child);
      update();
      group.dataset.ready = "";
      cleanups.push(() => {
        observer.disconnect();
        line.remove();
        delete group.dataset.ready;
      });
    }
    return () => {
      life.abort();
      for (const fn of cleanups)
        fn();
    };
  }
  function disclosure(row) {
    const summary = row.querySelector(":scope > summary");
    if (!summary)
      return () => {
      };
    let running;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const settle = (open) => {
      running?.cancel();
      running = void 0;
      row.open = open;
      delete row.dataset.expanding;
    };
    function change(open) {
      const start = row.getBoundingClientRect().height;
      running?.cancel();
      if (!motionAllowed(row) || !start) {
        settle(open);
        return;
      }
      row.open = true;
      row.dataset.expanding = String(open);
      const css = getComputedStyle(row);
      const closed = summary.getBoundingClientRect().height + [
        css.paddingTop,
        css.paddingBottom,
        css.borderTopWidth,
        css.borderBottomWidth
      ].reduce((n, v) => n + parseFloat(v), 0);
      const end = open ? row.getBoundingClientRect().height : closed;
      if (Math.abs(start - end) < 0.5) {
        settle(open);
        return;
      }
      const transition = row.animate([{ height: start + "px" }, { height: end + "px" }], {
        duration: open ? 245 : 190,
        easing: open ? "cubic-bezier(.2,.7,.16,1)" : "cubic-bezier(.34,0,.18,1)"
      });
      running = transition;
      transition.onfinish = () => {
        if (running === transition)
          settle(open);
      };
    }
    const collapse = () => {
      if (row.open && row.dataset.expanding !== "false")
        change(false);
    };
    const activate = (e) => {
      if (e.defaultPrevented || e.target instanceof Element && e.target.closest("a,button,input,select,textarea"))
        return;
      e.preventDefault();
      const open = running ? row.dataset.expanding === "false" : !row.open;
      const parent = row.parentElement;
      if (open && parent?.hasAttribute("data-ply-single")) {
        for (const peer of parent.querySelectorAll(":scope > details[open]"))
          if (peer !== row)
            peer.dispatchEvent(new Event("ply-collapse"));
      }
      change(open);
    };
    const finish = () => {
      if (running)
        settle(row.dataset.expanding === "true");
    };
    summary.addEventListener("click", activate);
    row.addEventListener("ply-collapse", collapse);
    reduced.addEventListener?.("change", finish);
    return () => {
      finish();
      summary.removeEventListener("click", activate);
      row.removeEventListener("ply-collapse", collapse);
      reduced.removeEventListener?.("change", finish);
    };
  }
  function placeIndicator(line, active2) {
    const vertical = line.parentElement?.getAttribute("aria-orientation") === "vertical";
    line.style.width = vertical ? "100%" : active2.offsetWidth + "px";
    if (vertical)
      line.style.height = active2.offsetHeight + "px";
    else
      line.style.removeProperty("height");
    line.style.transform = "translate(" + active2.offsetLeft + "px," + (vertical ? active2.offsetTop : 0) + "px)";
  }
  function numberDisplay(host, initial, format = (n) => Math.round(n).toLocaleString()) {
    const visual = document.createElement("span"), text = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    text.className = "ply-sr";
    host.replaceChildren(visual, text);
    let current = initial, id = 0;
    text.textContent = visual.textContent = format(current);
    function update(target) {
      if (!Number.isFinite(target))
        throw new RangeError("Expected a finite number");
      cancelAnimationFrame(id);
      text.textContent = format(target);
      const from = current, start = performance.now();
      function tick(now) {
        const t = motionAllowed(host) && host.isConnected ? Math.min(1, Math.max(0, (now - start) / 310)) : 1;
        current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3);
        visual.textContent = format(current);
        if (t < 1)
          id = requestAnimationFrame(tick);
      }
      tick(start);
    }
    return {
      update,
      destroy() {
        cancelAnimationFrame(id);
        host.textContent = text.textContent;
      }
    };
  }
  function asyncAction(button, task, labels = { busy: "Saving", success: "Saved", retry: "Retry" }) {
    const life = new AbortController(), original = button.textContent ?? "";
    let timer = 0, busy = false;
    const set = (state, label) => {
      if (state === "idle")
        button.style.removeProperty("--ply-action-width");
      button.dataset.phase = state;
      button.setAttribute("aria-busy", String(state === "pending"));
      button.setAttribute("aria-disabled", String(busy));
      const span = document.createElement("span");
      span.textContent = label;
      button.replaceChildren(span);
    };
    async function handle() {
      if (busy || button.disabled)
        return;
      busy = true;
      clearTimeout(timer);
      if (button.offsetWidth)
        button.style.setProperty("--ply-action-width", button.offsetWidth + "px");
      set("pending", labels.busy);
      try {
        await task(life.signal);
        if (life.signal.aborted)
          return;
        set("success", labels.success);
        flourish(button, "glint");
        timer = window.setTimeout(() => {
          busy = false;
          set("idle", original);
        }, 1500);
      } catch {
        if (life.signal.aborted)
          return;
        busy = false;
        set("error", labels.retry);
      }
    }
    button.addEventListener("click", handle, { signal: life.signal });
    return () => {
      life.abort();
      clearTimeout(timer);
      button.textContent = original;
      button.style.removeProperty("--ply-action-width");
      delete button.dataset.phase;
      button.removeAttribute("aria-busy");
      button.removeAttribute("aria-disabled");
    };
  }
  function compare(host) {
    const slider = host.querySelector("input[type=range]");
    const sync = () => {
      host.style.setProperty("--split", slider.value + "%");
      slider.setAttribute("aria-valuetext", slider.value + "% before, " + (100 - slider.valueAsNumber) + "% after");
    };
    slider.addEventListener("input", sync);
    sync();
    return () => slider.removeEventListener("input", sync);
  }
  var navigating = /* @__PURE__ */ new WeakMap();
  async function transitionPage(scope, commit, direction = "replace") {
    const doc = scope.ownerDocument, root = doc.documentElement;
    const token = /* @__PURE__ */ Symbol();
    latestPage.set(doc, token);
    navigating.get(doc)?.skipTransition();
    if (typeof doc.startViewTransition !== "function" || !motionAllowed(scope) || doc.visibilityState === "hidden") {
      await commit();
      return;
    }
    const rtl = getComputedStyle(scope).direction === "rtl";
    const kind = direction === "replace" ? direction : direction === "back" !== rtl ? "back" : "forward";
    root.dataset.plyNavigating = kind;
    let change;
    try {
      change = doc.startViewTransition(async () => {
        if (latestPage.get(doc) === token)
          await commit();
      });
    } catch {
      delete root.dataset.plyNavigating;
      await commit();
      return;
    }
    navigating.set(doc, change);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = () => change.skipTransition();
    reduced.addEventListener("change", skip);
    const cleanup = () => {
      reduced.removeEventListener("change", skip);
      if (navigating.get(doc) === change) {
        delete root.dataset.plyNavigating;
        navigating.delete(doc);
      }
    };
    change.ready.catch(() => {
    });
    change.finished.then(cleanup, cleanup);
    await change.updateCallbackDone;
  }
  var latestPage = /* @__PURE__ */ new WeakMap();

  // dist/runtime.js
  function observeBox(el, set) {
    const measure = () => {
      const width = el.clientWidth, height = el.clientHeight;
      set({ width, height, aspect: width / Math.max(1, height) });
    };
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }
  function bindViewport(el, embedded = false) {
    const vv = window.visualViewport;
    if (embedded || !vv)
      return;
    let frame2 = 0;
    function update() {
      frame2 = 0;
      if (!vv || vv.scale !== 1)
        return;
      el.style.setProperty("--ply-visible-height", vv.height + "px");
      el.style.setProperty("--ply-visible-top", vv.offsetTop + "px");
    }
    const schedule = () => {
      if (!frame2)
        frame2 = requestAnimationFrame(update);
    };
    update();
    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame2);
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      el.style.removeProperty("--ply-visible-height");
      el.style.removeProperty("--ply-visible-top");
    };
  }
  function chooseLayout(space, rules) {
    return rules.find((r) => space.width >= (r.minWidth ?? 0) && space.height >= (r.minHeight ?? 0) && space.aspect >= (r.minAspect ?? 0) && space.aspect <= (r.maxAspect ?? Infinity))?.name ?? "default";
  }
  function fitGrid(width, height, count, ratio, gap) {
    if (!Number.isFinite(count) || count < 1 || !Number.isFinite(ratio) || ratio <= 0)
      return { columns: 1, rows: 1, width: 0, height: 0, gap: 0 };
    count = Math.floor(count);
    gap = Math.max(0, Math.min(gap, Math.min(width, height) / Math.ceil(Math.sqrt(count)) / 2));
    let best = 0, columns = 1;
    for (let c = 1; c <= count; c++) {
      const rows = Math.ceil(count / c);
      const w = Math.min((width - gap * (c - 1)) / c, (height - gap * (rows - 1)) / rows * ratio);
      if (w > best) {
        columns = c;
        best = w;
      }
    }
    return {
      columns,
      rows: Math.ceil(count / columns),
      width: Math.floor(best * 64) / 64,
      height: Math.floor(best / ratio * 64) / 64,
      gap
    };
  }
  function sample(img) {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 20;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, 20, 20);
      const bytes = ctx.getImageData(0, 0, 20, 20).data, sum = [0, 0, 0];
      let total = 0;
      for (let i = 0; i < bytes.length; i += 4) {
        const [r, g, b, a] = bytes.subarray(i, i + 4);
        const weight = a / 255 * Math.pow((Math.max(r, g, b) - Math.min(r, g, b)) / 255, 2);
        for (let j = 0; j < 3; j++)
          sum[j] += bytes[i + j] * weight;
        total += weight;
      }
      if (total > 0)
        return "rgb(" + sum.map((v) => Math.round(v / total)).join(",") + ")";
    } catch {
    }
  }
  function bindScrollEdges(el, axis, ramp, container) {
    const clamp2 = (v) => Math.max(0, Math.min(1, v));
    const root = container ?? el;
    const horizontal = axis === "horizontal";
    let frame2 = 0;
    const measure = () => {
      frame2 = 0;
      const max = horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
      const raw = horizontal ? Math.abs(el.scrollLeft) : el.scrollTop;
      const distance = raw < 0.5 ? 0 : raw >= max - 0.5 ? max : raw;
      const fraction = max > 0 ? distance / max : 0;
      const strength = (n) => clamp2(n / Math.max(1, ramp));
      root.style.setProperty("--ply-scroll-start", String(strength(distance)));
      root.style.setProperty("--ply-scroll-end", String(strength(max - distance)));
      root.style.setProperty("--ply-scroll-progress", String(fraction));
      const overflow = max > 0 ? "true" : "false";
      if (root.dataset.overflow !== overflow)
        root.dataset.overflow = overflow;
      if (container) {
        if (el.tabIndex !== (max > 0 ? 0 : -1))
          el.tabIndex = max > 0 ? 0 : -1;
        for (const bar of root.querySelectorAll(":scope > .ply-scroll-progress"))
          bar.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
      }
    };
    const schedule = () => {
      if (!frame2)
        frame2 = requestAnimationFrame(measure);
    };
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    const observe2 = () => {
      resize?.disconnect();
      resize?.observe(el);
      for (const child of el.children)
        resize?.observe(child);
    };
    const changes = new MutationObserver((records) => {
      if (records.some((r) => r.target === el && r.type === "childList"))
        observe2();
      schedule();
    });
    changes.observe(el, {
      childList: true,
      subtree: true,
      characterData: true
    });
    if (horizontal) {
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        changes.observe(parent, { attributeFilter: ["dir"] });
      }
    }
    observe2();
    measure();
    el.addEventListener("scroll", schedule, { passive: true });
    el.addEventListener("load", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame2);
      resize?.disconnect();
      changes.disconnect();
      el.removeEventListener("scroll", schedule);
      el.removeEventListener("load", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }
  function runSearch(q, debounce, search, show2) {
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await search(q, request.signal);
        if (!request.signal.aborted)
          show2({ query: q, items });
      } catch {
        if (!request.signal.aborted)
          show2({ query: q, items: [], failed: true });
      }
    }, Math.max(0, debounce));
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }
  function planGrid(width, height, n, options = {}) {
    const ratio = options.ratio ?? 2 / 3;
    const max = options.maxTileWidth ?? Infinity;
    if (![width, height, n, ratio].every(Number.isFinite) || width <= 0 || height <= 0 || ratio <= 0 || !Number.isInteger(n) || n <= 0 || !(max > 0))
      return { tiles: [], columns: 0, mode: "empty", coverage: 0 };
    const fit = fitGrid(width, height, n, ratio, Number.isFinite(options.gap) ? options.gap : 12);
    const { columns, rows, gap } = fit;
    const w = Math.min(max, fit.width), h = w / ratio;
    const preference = options.preference ?? "uniform";
    const tiles = Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / columns), cols = preference === "uniform" ? columns : Math.min(columns, n - row * columns);
      return {
        x: (width - cols * w - (cols - 1) * gap) / 2 + i % columns * (w + gap),
        y: (height - rows * h - (rows - 1) * gap) / 2 + row * (h + gap),
        width: w,
        height: h
      };
    });
    let best = {
      tiles,
      columns,
      mode: "uniform",
      coverage: n * w * h / (width * height)
    };
    if (n < 3 || n > 24 || !(preference === "fill" || preference === "featured"))
      return best;
    for (let lead = 1; lead <= (preference === "featured" ? 1 : n - 2); lead++) {
      for (let depth = 2; depth <= Math.min(4, n - lead); depth++) {
        const across = (n - lead) / depth;
        if (!Number.isInteger(across))
          continue;
        const big = Math.min(max, height * ratio, (width - gap * (lead + across - 1) + across * gap * ratio * (depth - 1) / depth) / (lead + across / depth));
        const small = (big - gap * ratio * (depth - 1)) / depth;
        if (small < Math.max(options.minTileWidth ?? 64, w * 0.48) || big < w * 1.05)
          continue;
        const coverage = (lead * big * big + (n - lead) * small * small) / (ratio * width * height);
        if (preference === "featured" ? coverage < (best.mode === "uniform" ? best.coverage * 0.72 : best.coverage) : coverage < best.coverage + (best.mode === "uniform" ? 0.04 : 0))
          continue;
        const x = (width - lead * (big + gap) - across * (small + gap) + gap) / 2, y = (height - big / ratio) / 2;
        best = {
          mode: preference,
          columns: lead + across,
          coverage,
          tiles: Array.from({ length: n }, (_, i) => i < lead ? { x: x + i * (big + gap), y, width: big, height: big / ratio } : {
            x: x + lead * (big + gap) + (i - lead) % across * (small + gap),
            y: y + Math.floor((i - lead) / across) * (small / ratio + gap),
            width: small,
            height: small / ratio
          })
        };
      }
    }
    return best;
  }
  function bindGrid(root, options = {}) {
    const managed = /* @__PURE__ */ new Set();
    function reset(el) {
      for (const p of ["x", "y", "width", "height"])
        el.style.removeProperty("--ply-tile-" + p);
      delete el.dataset.plyClipped;
      managed.delete(el);
    }
    function measure() {
      const children = Array.from(root.children).filter((e) => e instanceof HTMLElement && !e.hidden);
      for (const old of managed)
        if (!children.includes(old))
          reset(old);
      const n = Math.max(0, Math.min(children.length, Math.floor(options.count ?? children.length)));
      const width = root.clientWidth, height = root.clientHeight;
      const plan = planGrid(width, height, n, options);
      root.dataset.columns = String(plan.columns);
      root.dataset.arrangement = plan.mode;
      root.style.setProperty("--ply-fit-ratio", String(options.ratio ?? 2 / 3));
      children.forEach((el, i) => {
        const tile = plan.tiles[i];
        managed.add(el);
        el.toggleAttribute("data-ply-clipped", i >= n);
        if (tile)
          for (const [key, v] of Object.entries(tile))
            el.style.setProperty("--ply-tile-" + key, 100 * v / (key === "x" || key === "width" ? width : height) + "%");
      });
    }
    const stop = observeBox(root, measure);
    const mutations = new MutationObserver(measure);
    mutations.observe(root, {
      childList: true,
      subtree: true,
      attributeFilter: ["hidden"]
    });
    return () => {
      stop();
      mutations.disconnect();
      managed.forEach(reset);
      delete root.dataset.columns;
      delete root.dataset.arrangement;
      root.style.removeProperty("--ply-fit-ratio");
    };
  }
  function initials(name) {
    const words = name.trim().split(/\s+/);
    const initials2 = [
      words[0],
      ...words.length > 1 ? [words[words.length - 1]] : []
    ].map((w) => Array.from(w)[0]).join("").toUpperCase();
    return initials2;
  }

  // dist/collections.js
  function stamp(date) {
    const value = /* @__PURE__ */ new Date(date + "T00:00:00Z");
    if (!Number.isFinite(value.valueOf()) || value.toISOString().slice(0, 10) !== date)
      throw new RangeError("Expected YYYY-MM-DD");
    return value;
  }
  function shiftDate(date, days) {
    const value = stamp(date);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
  }
  function shiftMonth(date, months) {
    const value = stamp(date);
    value.setUTCMonth(value.getUTCMonth() + months, 1);
    return value.toISOString().slice(0, 10);
  }
  function calendarDays(date, weekStartsOn = 1, month = false) {
    if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6)
      throw new RangeError("Expected week start 0 through 6");
    const anchor = month ? shiftMonth(date, 0) : date;
    const back = (stamp(anchor).getUTCDay() - weekStartsOn + 7) % 7;
    return Array.from({ length: month ? 42 : 7 }, (_, i) => shiftDate(anchor, i - back));
  }
  function formatDay(date, format, locale = "en-US") {
    return stamp(date).toLocaleDateString(locale, { ...format, timeZone: "UTC" });
  }
  function formatMinute(minute, locale = "en-US") {
    return new Date(Date.UTC(2e3, 0, 1, 0, minute)).toLocaleTimeString(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC"
    });
  }
  function calendarLayout(events, date, first, last) {
    const slots = events.filter((e) => e.date === date && e.end > e.start && e.end > first && e.start < last).map((event) => ({
      event,
      start: Math.max(first, event.start),
      end: Math.min(last, event.end),
      lane: 0,
      lanes: 1
    })).sort((a, b) => a.start - b.start || b.end - a.end);
    let lanes = [], group = 0, through = first;
    function flush(until) {
      for (let i = group; i < until; i++)
        slots[i].lanes = lanes.length;
      group = until;
      lanes = [];
    }
    slots.forEach((s, i) => {
      if (s.start >= through)
        flush(i);
      const free = lanes.findIndex((end) => end <= s.start);
      s.lane = free === -1 ? lanes.length : free;
      lanes[s.lane] = s.end;
      through = Math.max(through, s.end);
    });
    flush(slots.length);
    return slots;
  }
  function patchRows(file) {
    let old = file.oldStart ?? 1, next = file.newStart ?? 1;
    return file.lines.map((line) => ({
      ...line,
      before: line.kind === "add" ? void 0 : old++,
      after: line.kind === "remove" ? void 0 : next++
    }));
  }
  function patchStats(files) {
    let added = 0, removed = 0;
    for (const file of files)
      for (const { kind } of file.lines) {
        if (kind === "add")
          added++;
        if (kind === "remove")
          removed++;
      }
    return { added, removed };
  }
  var collator = new Intl.Collator(void 0, {
    numeric: true,
    sensitivity: "base"
  });
  function tableRows(rows, columns, search, sort, dir) {
    const q = search.trim().toLocaleLowerCase();
    const result = rows.filter((row) => !q || columns.some((c) => String(c.format?.(row) ?? c.value(row)).toLocaleLowerCase().includes(q)));
    const col = columns[sort];
    if (col)
      result.sort((a, b) => {
        const va = col.value(a), vb = col.value(b);
        return dir * (typeof va === "number" && typeof vb === "number" ? va - vb : collator.compare(String(va), String(vb)));
      });
    return result;
  }
  function tablePage(total, requested, size) {
    if (!Number.isSafeInteger(size) || size < 1 || !Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(requested))
      throw new RangeError("Expected integer page and total, positive page size");
    const page = Math.min(Math.max(0, requested), Math.max(0, Math.ceil(total / size) - 1));
    return { page, start: page * size, end: Math.min(total, (page + 1) * size) };
  }

  // dist/extended.js
  function bindScrim(dialog, dismiss2) {
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    let start, ready = false;
    function outside(e) {
      if (e.target !== dialog || !dialog.open)
        return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
    }
    function reset() {
      start = void 0;
      ready = false;
    }
    dialog.addEventListener("pointerdown", (e) => {
      reset();
      if (e.isPrimary && e.button === 0 && outside(e))
        start = e;
    }, opts);
    dialog.addEventListener("pointerup", (e) => {
      ready = !!start && start.pointerId === e.pointerId && outside(e) && Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) < 10;
      start = void 0;
    }, opts);
    dialog.addEventListener("click", (e) => {
      const close = ready && outside(e);
      reset();
      if (close) {
        e.preventDefault();
        e.stopPropagation();
        dismiss2();
      }
    }, opts);
    dialog.addEventListener("pointercancel", reset, opts);
    dialog.addEventListener("close", reset, opts);
    return () => controller.abort();
  }
  function extended(root = document) {
    const life = new AbortController(), { signal } = life;
    for (const close of root.querySelectorAll("[data-ply-dismiss]")) {
      let dismiss3 = function() {
        if (typeof dialog.close === "function")
          dialog.close("");
        else {
          dialog.removeAttribute("open");
          dialog.dispatchEvent(new Event("close"));
        }
      };
      var dismiss2 = dismiss3;
      const dialog = close.closest("dialog");
      if (!dialog)
        continue;
      const dispose = bindScrim(dialog, dismiss3);
      signal.addEventListener("abort", dispose, { once: true });
      close.addEventListener("click", dismiss3, { signal });
    }
    for (const button of root.querySelectorAll("[data-ply-open]")) {
      button.addEventListener("click", () => {
        const dialog = button.ownerDocument.getElementById(button.dataset.plyOpen);
        if (typeof HTMLDialogElement !== "undefined" && dialog instanceof HTMLDialogElement && dialog.showModal) {
          button.focus({ preventScroll: true });
          dialog.showModal();
        } else if (dialog) {
          dialog.setAttribute("open", "");
          dialog.querySelector("input,button")?.focus();
          dialog.querySelector("form")?.addEventListener("submit", (e) => {
            e.preventDefault();
            dialog.removeAttribute("open");
            button.focus();
          }, { signal, once: true });
        }
      }, { signal });
    }
    for (const list of root.querySelectorAll(".ply-queue[data-reorder]")) {
      const cleanup = bindReorder(list, (from, to) => {
        const row = list.children[from], target = list.children[to];
        if (from < to)
          target.after(row);
        else
          target.before(row);
        const status = list.nextElementSibling;
        if (status instanceof HTMLOutputElement)
          status.value = row.textContent + " moved to " + (to + 1);
      });
      signal.addEventListener("abort", cleanup, { once: true });
    }
    if (!("showPopover" in HTMLElement.prototype)) {
      for (const opener of root.querySelectorAll("[popovertarget]:not([popovertargetaction])")) {
        const content = opener.ownerDocument.getElementById(opener.getAttribute("popovertarget"));
        if (!content)
          continue;
        content.hidden = true;
        const setOpen = (open) => {
          content.hidden = !open;
          opener.setAttribute("aria-expanded", String(open));
          if (!open)
            opener.focus();
        };
        opener.setAttribute("aria-expanded", "false");
        opener.addEventListener("click", () => setOpen(content.hidden), {
          signal
        });
        content.querySelector("[popovertargetaction=hide]")?.addEventListener("click", () => setOpen(false), { signal });
        content.addEventListener("keydown", (e) => {
          if (e.key === "Escape")
            setOpen(false);
        }, { signal });
      }
    }
    for (const box of root.querySelectorAll(".ply-command")) {
      let filter2 = function() {
        const query = input.value.toLocaleLowerCase().trim();
        for (const row of rows)
          row.hidden = !(row.textContent + " " + (row.dataset.item ?? "")).toLocaleLowerCase().includes(query);
        if (empty)
          empty.hidden = rows.some((r) => !r.hidden);
      };
      var filter = filter2;
      const input = box.querySelector("input");
      if (!input)
        continue;
      const rows = [
        ...box.querySelectorAll("button[data-item]")
      ];
      const empty = box.querySelector("[data-empty]");
      input.addEventListener("input", filter2, { signal });
      box.addEventListener("keydown", (e) => {
        if (e.isComposing)
          return;
        const matches = rows.filter((r) => !r.hidden && !r.disabled);
        if (e.key === "Enter" && e.target === input) {
          e.preventDefault();
          matches[0]?.click();
          return;
        }
        if (!["ArrowDown", "ArrowUp"].includes(e.key))
          return;
        e.preventDefault();
        const items = [input, ...matches], i = items.indexOf(e.target);
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
      }, { signal });
      box.closest("dialog")?.addEventListener("close", () => {
        input.value = "";
        filter2();
      }, { signal });
      filter2();
    }
    return () => life.abort();
  }
  function bars(host, data, format = (n) => String(n)) {
    if (data.some((p) => p.value < 0 || !Number.isFinite(p.value)))
      throw new RangeError("Expected finite non-negative values");
    const max = Math.max(1, ...data.map((p) => p.value));
    const plot = document.createElement("div"), readout = document.createElement("output");
    plot.className = "ply-plot";
    const items = data.map((point, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ply-bar";
      b.setAttribute("aria-label", point.label + ", " + format(point.value));
      b.style.setProperty("--height", 100 * point.value / max + "%");
      const caption = document.createElement("span");
      caption.textContent = point.label;
      b.append(caption);
      b.onclick = () => show2(i);
      b.onfocus = () => show2(i);
      b.onpointerenter = (e) => {
        if (e.pointerType === "mouse")
          show2(i);
      };
      b.onkeydown = (e) => {
        const next = {
          Home: 0,
          End: data.length - 1,
          ArrowLeft: i - 1,
          ArrowRight: i + 1
        };
        if (Object.hasOwn(next, e.key)) {
          e.preventDefault();
          items[next[e.key]]?.focus();
        }
      };
      plot.append(b);
      return b;
    });
    function show2(i) {
      items.forEach((b, j) => {
        b.tabIndex = i === j ? 0 : -1;
        b.setAttribute("aria-pressed", String(i === j));
      });
      readout.textContent = data[i].label + " \xB7 " + format(data[i].value);
    }
    if (data.length)
      show2(data.length - 1);
    else
      readout.textContent = "No measurements yet";
    host.replaceChildren(readout, plot);
  }
  function notify(region, message2) {
    region.textContent = message2;
    if (motionAllowed(region)) {
      region.getAnimations().forEach((a) => a.cancel());
      region.animate([
        { opacity: 0, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" }
      ], { duration: 180, easing: "ease-out" });
    }
  }
  function dismiss(region) {
    const original = region.textContent;
    if (!motionAllowed(region)) {
      region.textContent = "";
      return;
    }
    const exit = region.animate([
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(-4px)" }
    ], { duration: 145, easing: "ease-in" });
    exit.onfinish = () => {
      if (region.textContent === original)
        region.textContent = "";
    };
  }
  function moveItem(item, by) {
    const sibling = by === 1 ? item.nextElementSibling : item.previousElementSibling;
    if (!(sibling instanceof HTMLElement) || !item.parentElement)
      return false;
    const active2 = item.ownerDocument.activeElement;
    const nodes = [item, sibling];
    const start = nodes.map((el) => el.getBoundingClientRect().top);
    if (by === 1)
      sibling.after(item);
    else
      sibling.before(item);
    if (active2 instanceof HTMLElement && item.contains(active2))
      active2.focus({ preventScroll: true });
    if (motionAllowed(item))
      nodes.forEach((el, i) => {
        el.getAnimations().forEach((a) => a.cancel());
        const y = start[i] - el.getBoundingClientRect().top;
        el.animate([{ transform: "translateY(" + y + "px)" }, { transform: "none" }], { duration: 205, easing: "cubic-bezier(.2,.75,.2,1)" });
      });
    return true;
  }
  function player(host) {
    const audio = host.querySelector("audio");
    const toggle = host.querySelector("[data-play]");
    const range = host.querySelector("input[type=range]");
    const elapsed = host.querySelector("[data-elapsed]");
    const total = host.querySelector("[data-duration]");
    const message2 = host.querySelector("[role=status]");
    const life = new AbortController(), { signal } = life;
    const clock = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
    function sync() {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      range.max = String(duration);
      range.disabled = !duration;
      range.value = String(audio.currentTime);
      range.setAttribute("aria-valuetext", clock(audio.currentTime) + " of " + clock(duration));
      range.style.setProperty("--ply-fill", (duration ? audio.currentTime / duration * 100 : 0) + "%");
      elapsed.textContent = clock(audio.currentTime);
      total.textContent = clock(duration);
      toggle.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
      toggle.querySelectorAll("[data-state]").forEach((el) => el.hidden = el.dataset.state !== (audio.paused ? "play" : "pause"));
      if (message2)
        message2.textContent = audio.error ? "Audio unavailable. Check the source." : "";
    }
    for (const event of [
      "timeupdate",
      "play",
      "pause",
      "loadedmetadata",
      "durationchange",
      "error",
      "emptied"
    ])
      audio.addEventListener(event, sync, { signal });
    toggle.addEventListener("click", async () => {
      if (audio.paused) {
        try {
          await audio.play();
        } catch (e) {
          if (message2 && !signal.aborted && e.name !== "AbortError")
            message2.textContent = "Playback unavailable. Check the source.";
        }
      } else
        audio.pause();
    }, { signal });
    range.addEventListener("input", () => {
      audio.currentTime = range.valueAsNumber;
      sync();
    }, { signal });
    for (const b of host.querySelectorAll("[data-skip]")) {
      b.addEventListener("click", () => {
        if (Number.isFinite(audio.duration))
          audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + Number(b.dataset.skip)));
      }, { signal });
    }
    sync();
    return () => life.abort();
  }
  function dataTable(host, columns, initial, pageSize = 10) {
    if (!columns.length || !Number.isSafeInteger(pageSize) || pageSize < 1)
      throw new RangeError("Supply columns and a positive page size");
    const wrap = document.createElement("div");
    wrap.className = "ply-data";
    const filter = document.createElement("input");
    filter.className = "ply-input";
    filter.type = "search";
    filter.placeholder = "Search rows";
    filter.setAttribute("aria-label", "Search " + (host.getAttribute("aria-label") || "rows"));
    const table = document.createElement("table");
    table.className = "ply-table";
    table.setAttribute("aria-label", host.getAttribute("aria-label") || "Results");
    const header = table.createTHead().insertRow(), body = table.createTBody();
    const controls = document.createElement("div"), count = document.createElement("output");
    controls.className = "ply-toolbar";
    function action(label, fn) {
      const b = document.createElement("button");
      b.className = "ply-btn";
      b.type = "button";
      b.textContent = label;
      b.onclick = fn;
      return b;
    }
    let rows = initial, page = 0, sort = -1, dir = 1;
    const prev = action("Previous", () => {
      page--;
      render();
    }), next = action("Next", () => {
      page++;
      render();
    });
    const icon = (path) => {
      const ns = "http://www.w3.org/2000/svg";
      const svg2 = document.createElementNS(ns, "svg");
      svg2.setAttribute("viewBox", "0 0 24 24");
      svg2.setAttribute("width", "16");
      svg2.setAttribute("height", "16");
      svg2.setAttribute("aria-hidden", "true");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", path);
      svg2.append(p);
      return svg2;
    };
    prev.prepend(icon("M15 5l-7 7 7 7"));
    next.append(icon("M9 5l7 7-7 7"));
    const order = document.createElement("select");
    order.className = "ply-input";
    order.setAttribute("aria-label", "Sort rows");
    order.add(new Option("Original order", "-1"));
    const heads = columns.map(({ name }, i) => {
      const th = document.createElement("th");
      th.scope = "col";
      const b = action(name, () => {
        dir = sort === i ? -dir : 1;
        sort = i;
        page = 0;
        render();
      });
      b.dataset.kind = "quiet";
      const sortIcon = icon("M7 9l5-5 5 5M7 15l5 5 5-5");
      const arrow = icon("M12 20V4M6 10l6-6 6 6");
      const glyph = document.createElement("span");
      glyph.className = "ply-sort-icon";
      glyph.append(sortIcon, arrow);
      b.append(glyph);
      th.append(b);
      header.append(th);
      order.add(new Option(name + " \xB7 ascending", i + " asc"));
      order.add(new Option(name + " \xB7 descending", i + " desc"));
      return th;
    });
    order.onchange = () => {
      sort = parseInt(order.value);
      dir = order.value.endsWith("desc") ? -1 : 1;
      page = 0;
      render();
    };
    let renderedRows = [];
    function render() {
      const q = filter.value.trim();
      const result = tableRows(rows, columns, q, sort, dir);
      heads.forEach((th, i) => {
        if (i === sort)
          th.setAttribute("aria-sort", dir === 1 ? "ascending" : "descending");
        else
          th.removeAttribute("aria-sort");
        th.firstElementChild.setAttribute("aria-label", columns[i].name + ", sort " + (i === sort && dir === 1 ? "descending" : "ascending"));
      });
      order.value = sort < 0 ? "-1" : sort + (dir === 1 ? " asc" : " desc");
      const n = result.length;
      const bounds = tablePage(n, page, pageSize);
      page = bounds.page;
      const { start, end } = bounds;
      const animate = motionAllowed(host) && body.rows.length > 0;
      const previous = animate ? Array.from(body.rows, (r) => r.getBoundingClientRect().top) : [];
      const visible = result.slice(start, end);
      body.replaceChildren();
      for (const row of visible) {
        const tr = body.insertRow();
        for (const col of columns) {
          const td = tr.insertCell();
          td.dataset.label = col.name;
          const value = col.value(row);
          const text = col.format?.(row) ?? String(value);
          if (typeof value === "number")
            td.className = "ply-number";
          if (col.tone) {
            const badge = document.createElement("span");
            badge.className = "ply-badge";
            badge.dataset.tone = col.tone(row);
            badge.textContent = text;
            td.append(badge);
          } else
            td.textContent = text;
        }
      }
      count.value = n ? start + 1 + "\u2013" + end + " of " + n : q ? "No matches. Try a different search." : "No rows yet";
      if (prev.matches(":focus") && page === 0 || next.matches(":focus") && end === n) {
        if (page === 0 && end === n)
          filter.focus();
        else
          (page === 0 ? next : prev).focus();
      }
      prev.disabled = page === 0;
      next.disabled = end === n;
      if (animate) {
        const positions = Array.from(body.rows, (r) => r.getBoundingClientRect().top);
        const indices = new Map(renderedRows.map((row, i) => [row, i]));
        visible.forEach((row, i) => {
          const index = indices.get(row);
          const delta = index === void 0 ? 5 : previous[index] - positions[i];
          if (Math.abs(delta) < 0.5)
            return;
          body.rows[i].animate([
            {
              transform: "translateY(" + delta + "px)",
              opacity: index === void 0 ? 0.35 : 0.78
            },
            { transform: "none", opacity: 1 }
          ], {
            duration: index === void 0 ? 165 : 245,
            easing: "cubic-bezier(.2,.75,.2,1)"
          });
        });
      }
      renderedRows = visible;
    }
    filter.oninput = () => {
      page = 0;
      render();
    };
    const scroll = document.createElement("div");
    scroll.className = "ply-scroll";
    scroll.append(table);
    controls.append(count, prev, next);
    const tools = document.createElement("div");
    tools.className = "ply-data-tools";
    tools.append(icon("M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6"), filter, order);
    wrap.append(tools, scroll, controls);
    host.replaceChildren(wrap);
    render();
    return {
      update(data) {
        rows = data;
        render();
      },
      destroy() {
        wrap.remove();
      }
    };
  }
  function message(log, author, text, label) {
    const row = document.createElement("div"), name = document.createElement("strong"), body = document.createElement("p");
    row.className = "ply-message";
    row.dataset.author = author;
    name.textContent = label ?? { human: "You", assistant: "Assistant", system: "System" }[author];
    body.textContent = text;
    row.append(name, body);
    const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.append(row);
    if (follow)
      log.scrollTop = log.scrollHeight;
    return row;
  }
  function fitComposer(field) {
    if (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content"))
      return;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
  }
  function composer(form, onSend) {
    const field = form.querySelector("textarea");
    const send2 = form.querySelector("[type=submit]");
    const life = new AbortController(), { signal } = life;
    function sync() {
      send2.disabled = !field.value.trim();
      fitComposer(field);
    }
    field.addEventListener("input", sync, { signal });
    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(pointer: coarse)").matches) {
        e.preventDefault();
        form.requestSubmit();
      }
    }, { signal });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!field.value.trim())
        return;
      onSend(field.value.trim());
      field.value = "";
      sync();
      field.focus();
    }, { signal });
    sync();
    return () => life.abort();
  }
  function waveform(host, samples) {
    const bars2 = [...host.children];
    if (bars2.length !== samples.length) {
      host.replaceChildren(...samples.map(() => document.createElement("span")));
    }
    samples.forEach((v, i) => {
      const h = Number.isFinite(v) ? Math.min(1, Math.abs(v)) : 0;
      host.children[i].style.transform = "scaleY(" + (0.09 + 0.91 * h) + ")";
    });
  }
  function microphone(host) {
    const button = host.querySelector("[data-mic]");
    const wave = host.querySelector(".ply-wave");
    const status = host.querySelector("[role=status]");
    const life = new AbortController(), { signal } = life;
    const original = button.textContent ?? "Use microphone";
    let ctx, stream, frame2 = 0, version = 0, active2 = false;
    function stop(text = "Microphone off") {
      active2 = false;
      version++;
      cancelAnimationFrame(frame2);
      stream?.getTracks().forEach((track) => track.stop());
      stream = void 0;
      if (ctx)
        void ctx.close().catch(() => {
        });
      ctx = void 0;
      button.textContent = original;
      button.setAttribute("aria-pressed", "false");
      status.textContent = text;
      waveform(wave, Array(48).fill(0));
    }
    async function start() {
      if (active2) {
        stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
        status.textContent = "Microphone unavailable. Use HTTPS or localhost, or type a message.";
        return;
      }
      active2 = true;
      const id = ++version;
      status.textContent = "Waiting for permission";
      button.textContent = "Cancel";
      try {
        let paint2 = function(t) {
          if (id !== version)
            return;
          if (t - last > 48) {
            last = t;
            analyzer.getByteTimeDomainData(bytes);
            const amplitude = Math.min(1, 5 * Math.sqrt(bytes.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / bytes.length));
            history.shift();
            history.push(amplitude);
            waveform(wave, motionAllowed(host) ? history : Array(48).fill(0.3));
          }
          frame2 = requestAnimationFrame(paint2);
        };
        var paint = paint2;
        ctx = new AudioContext();
        await ctx.resume();
        if (id !== version)
          return;
        const result = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (id !== version) {
          result.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = result;
        const analyzer = ctx.createAnalyser();
        analyzer.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyzer);
        stream.getAudioTracks()[0]?.addEventListener("ended", () => {
          if (version === id)
            stop("Microphone disconnected");
        }, { once: true });
        const bytes = new Uint8Array(analyzer.fftSize);
        const history = Array(48).fill(0);
        let last = -Infinity;
        button.textContent = "Stop microphone";
        button.setAttribute("aria-pressed", "true");
        status.textContent = "Microphone active \xB7 local only";
        frame2 = requestAnimationFrame(paint2);
      } catch (e) {
        if (id === version)
          stop(e.name === "NotAllowedError" ? "Permission denied. Type a message instead." : "Microphone unavailable. Type a message instead.");
      }
    }
    button.addEventListener("click", start, { signal });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && active2)
        stop();
    }, { signal });
    window.addEventListener("pagehide", () => stop(), { signal });
    return {
      stop: () => stop(),
      destroy() {
        life.abort();
        stop();
      }
    };
  }
  function bindReorder(list, commit) {
    const life = new AbortController(), opts = { signal: life.signal };
    let action;
    function stop(apply) {
      const d = action;
      if (!d)
        return;
      action = void 0;
      const moved = apply && d.from !== d.to && d.rows.every((row, i) => list.children[i] === row);
      const tops = d.rows.map((row) => row.getBoundingClientRect().top);
      if (moved)
        list.dataset.placing = "";
      for (const row of d.rows) {
        row.style.removeProperty("--ply-offset");
        delete row.dataset.drag;
      }
      if (moved) {
        commit(d.from, d.to);
        requestAnimationFrame(() => {
          if (list.isConnected && motionAllowed(list) && !action) {
            const deltas = d.rows.map((row, i) => tops[i] - row.getBoundingClientRect().top);
            d.rows.forEach((row, i) => {
              if (Math.abs(deltas[i]) > 0.5)
                row.animate([
                  { transform: "translateY(" + deltas[i] + "px)" },
                  { transform: "none" }
                ], { duration: 180, easing: "cubic-bezier(.2,.75,.2,1)" });
            });
          }
          delete list.dataset.placing;
        });
      }
    }
    list.addEventListener("pointerdown", (e) => {
      const grip = e.target.closest("[data-grab]");
      const row = grip?.closest("li");
      if (!grip || !row || row.parentElement !== list || !e.isPrimary || e.button !== 0 || action)
        return;
      const rows = Array.from(list.children), from = rows.indexOf(row);
      const boxes = rows.map((r) => r.getBoundingClientRect());
      action = {
        pointer: e.pointerId,
        start: e.clientY,
        from,
        to: from,
        rows,
        boxes
      };
      grip.setPointerCapture(e.pointerId);
      row.dataset.drag = "active";
    }, opts);
    list.addEventListener("pointermove", (e) => {
      const d = action;
      if (!d || e.pointerId !== d.pointer)
        return;
      const { rows, boxes, from } = d;
      const dy = Math.max(boxes[0].top - boxes[from].top, Math.min(e.clientY - d.start, boxes[rows.length - 1].bottom - boxes[from].bottom));
      const center = boxes[from].top + dy + boxes[from].height / 2;
      let to = from;
      while (to < rows.length - 1 && center >= boxes[to + 1].top + boxes[to + 1].height / 2)
        to++;
      while (to > 0 && center <= boxes[to - 1].top + boxes[to - 1].height / 2)
        to--;
      d.to = to;
      rows.forEach((r, i) => {
        const offset = i === from ? dy : i > from && i <= to ? -boxes[from].height : i < from && i >= to ? boxes[from].height : 0;
        r.style.setProperty("--ply-offset", offset + "px");
      });
    }, opts);
    list.addEventListener("pointerup", (e) => {
      if (e.pointerId === action?.pointer)
        stop(true);
    }, opts);
    for (const name of ["pointercancel", "lostpointercapture"])
      list.addEventListener(name, () => stop(false), opts);
    list.ownerDocument.addEventListener("keydown", (e) => {
      if (action && e.key === "Escape") {
        e.preventDefault();
        stop(false);
      }
    }, { ...opts, capture: true });
    return () => {
      stop(false);
      life.abort();
    };
  }

  // dist/artwork-zoom.js
  function bindArtworkZoom(root, label) {
    const frame2 = root.querySelector(".ply-art");
    const img = frame2?.querySelector("img");
    if (!frame2 || !img)
      return;
    const life = new AbortController();
    const opts = { signal: life.signal };
    let active2 = false;
    const zoom = (on, x = 0.5, y = 0.5) => {
      active2 = on;
      frame2.classList.toggle("ply-art-zoomed", on);
      frame2.setAttribute("aria-pressed", String(on));
      frame2.scrollLeft = on ? (frame2.scrollWidth - frame2.clientWidth) * x : 0;
      frame2.scrollTop = on ? (frame2.scrollHeight - frame2.clientHeight) * y : 0;
    };
    const clear = () => {
      zoom(false);
      frame2.classList.remove("ply-art-inspect");
      for (const name of ["role", "tabindex", "aria-pressed", "aria-label"])
        frame2.removeAttribute(name);
    };
    const reset = () => {
      clear();
      if (!img.complete || !img.naturalWidth)
        return;
      frame2.setAttribute("role", "button");
      frame2.setAttribute("aria-label", [label, img.alt].filter(Boolean).join(" "));
      frame2.setAttribute("aria-pressed", "false");
      frame2.tabIndex = 0;
      frame2.classList.add("ply-art-inspect");
    };
    frame2.addEventListener("click", (e) => {
      if (!frame2.classList.contains("ply-art-inspect"))
        return;
      if (!e.detail)
        return zoom(!active2);
      const r = frame2.getBoundingClientRect();
      zoom(!active2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      frame2.focus({ preventScroll: true });
    }, opts);
    frame2.addEventListener("keydown", (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey)
        return;
      if (!frame2.classList.contains("ply-art-inspect"))
        return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat)
          zoom(!active2);
        return;
      }
      if (!active2)
        return;
      const dir = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1]
      };
      if (e.key === "Escape")
        zoom(false);
      else if (dir[e.key]) {
        const [x, y] = dir[e.key];
        frame2.scrollBy(x * frame2.clientWidth * 0.28, y * frame2.clientHeight * 0.28);
      } else
        return;
      e.preventDefault();
      e.stopPropagation();
    }, opts);
    img.addEventListener("load", reset, opts);
    img.addEventListener("error", reset, opts);
    const observer = new MutationObserver(reset);
    observer.observe(img, { attributeFilter: ["src", "srcset", "alt"] });
    reset();
    return () => {
      observer.disconnect();
      life.abort();
      clear();
    };
  }

  // dist/structure.js
  function decorate(el, classes, setup = () => {
  }) {
    const names = classes.split(" ").filter((c) => !el.classList.contains(c));
    el.classList.add(...names);
    const stop = setup();
    return () => {
      stop?.();
      el.classList.remove(...names);
    };
  }
  function focus(el) {
    if (el?.isConnected)
      el.focus({ preventScroll: true });
  }
  function show(el) {
    if (el.showModal)
      el.showModal();
    else
      el.open = true;
  }
  function hide(el) {
    if (el.close)
      el.close();
    else {
      el.open = false;
      el.dispatchEvent(new Event("close"));
    }
  }
  function fire(el, name, detail) {
    el.dispatchEvent(new CustomEvent("ply:" + name, { bubbles: true, detail }));
  }
  function AppShell(el) {
    return decorate(el, "ply-app-shell ply-workspace");
  }
  function HeaderSearch(root) {
    return decorate(root, "ply-header-search", () => {
      const open = root.querySelector("[data-search-open]");
      const field = root.querySelector("[data-search-field]");
      const close = field?.querySelector("[data-search-close]");
      const input = field?.querySelector("input");
      if (!open || !field || !close || !input)
        return;
      const min = Number(root.dataset.minWidth) || 184;
      let compact = false;
      let expanded = false;
      const sync = () => {
        open.hidden = !compact || expanded;
        field.hidden = compact && !expanded;
        close.hidden = !expanded;
        root.toggleAttribute("data-expanded", expanded);
        open.setAttribute("aria-expanded", String(!field.hidden));
      };
      const reveal2 = () => {
        compact = root.clientWidth < min;
        expanded = compact || expanded;
        sync();
        focus(input);
      };
      const collapse = () => {
        expanded = false;
        sync();
      };
      const dismiss2 = () => {
        collapse();
        fire(root, "search-dismiss");
        compact = root.clientWidth < min;
        sync();
        focus(compact ? open : input);
      };
      const key = (event) => {
        if (!expanded || event.key !== "Escape" || event.isComposing)
          return;
        event.preventDefault();
        event.stopPropagation();
        dismiss2();
      };
      let frame2 = 0;
      const measure = () => {
        const width = root.clientWidth;
        const shrinking = !compact && width < min;
        compact = width < min;
        if (shrinking && (input.value || document.activeElement === input))
          expanded = true;
        const transfer = !compact && document.activeElement === open;
        sync();
        if (transfer)
          focus(input);
      };
      measure();
      const stop = observeBox(root, ({ width }) => {
        cancelAnimationFrame(frame2);
        if (width < min !== compact)
          frame2 = requestAnimationFrame(measure);
      });
      open.addEventListener("click", reveal2);
      close.addEventListener("click", dismiss2);
      root.addEventListener("keydown", key);
      root.addEventListener("ply:search-open", reveal2);
      root.addEventListener("ply:search-collapse", collapse);
      return () => {
        stop();
        cancelAnimationFrame(frame2);
        open.removeEventListener("click", reveal2);
        close.removeEventListener("click", dismiss2);
        root.removeEventListener("keydown", key);
        root.removeEventListener("ply:search-open", reveal2);
        root.removeEventListener("ply:search-collapse", collapse);
        open.hidden = close.hidden = true;
        field.hidden = false;
        open.removeAttribute("aria-expanded");
        root.removeAttribute("data-expanded");
      };
    });
  }
  function ActionBar(el) {
    return decorate(el, "ply-action-bar");
  }
  function DockGroup(el) {
    return decorate(el, "ply-dock-group");
  }
  function OverlayAction(el) {
    return decorate(el, "ply-btn ply-overlay-action");
  }
  function ContextPill(el) {
    return decorate(el, "ply-btn ply-context-pill", () => {
      const click = () => fire(el, "dismiss", el.dataset.plyContextPill);
      el.addEventListener("click", click);
      return () => el.removeEventListener("click", click);
    });
  }
  function visibleActions(widths, priorities, room, gap, more) {
    const keep = new Set(widths.map((_, i) => i));
    let total = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, widths.length - 1) * gap;
    if (total <= room + 0.25)
      return keep;
    total += gap + more;
    for (const i of [...keep].sort((a, b) => priorities[a] - priorities[b] || b - a)) {
      keep.delete(i);
      total -= widths[i] + gap;
      if (total <= room + 0.25)
        break;
    }
    return keep;
  }
  function AdaptiveToolbar(el) {
    return decorate(el, "ply-adaptive-toolbar", () => {
      const life = new AbortController(), opts = { signal: life.signal };
      const more = document.createElement("button"), popup = document.createElement("div");
      more.className = "ply-btn ply-more";
      more.type = "button";
      more.dataset.icon = "";
      more.setAttribute("aria-label", el.dataset.moreLabel || "More actions");
      more.textContent = "\u2022\u2022\u2022";
      more.setAttribute("aria-expanded", "false");
      popup.className = "ply-overflow";
      popup.setAttribute("role", "group");
      popup.setAttribute("aria-label", more.getAttribute("aria-label"));
      const native = typeof popup.showPopover === "function";
      if (native)
        popup.setAttribute("popover", "manual");
      popup.hidden = true;
      el.append(more, popup);
      let items = [], extra = [], frame2 = 0;
      const buttons = () => Array.from(popup.querySelectorAll("button:not(:disabled)"));
      function close(restore = false) {
        if (popup.hidden)
          return;
        if (native && popup.matches(":popover-open"))
          popup.hidePopover();
        popup.hidden = true;
        more.setAttribute("aria-expanded", "false");
        if (restore)
          focus(more);
      }
      function place() {
        if (popup.hidden || !native)
          return;
        const rect = more.getBoundingClientRect(), w = popup.offsetWidth, h = popup.offsetHeight;
        const x = getComputedStyle(el).direction === "rtl" ? rect.left : rect.right - w;
        popup.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + "px";
        popup.style.top = Math.max(6, Math.min(innerHeight - h - 6, rect.bottom + h + 6 <= innerHeight ? rect.bottom + 5 : rect.top - h - 5)) + "px";
      }
      function open(last = false) {
        if (!extra.length)
          return;
        popup.replaceChildren(...extra.map((original) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "ply-btn";
          button.dataset.kind = "quiet";
          button.textContent = original.getAttribute("aria-label") || original.textContent?.trim() || original.title;
          button.disabled = original.disabled;
          if (original.hasAttribute("aria-pressed"))
            button.setAttribute("aria-pressed", original.getAttribute("aria-pressed"));
          button.onclick = () => {
            close(true);
            original.click();
          };
          return button;
        }));
        popup.hidden = false;
        if (native)
          popup.showPopover();
        more.setAttribute("aria-expanded", "true");
        place();
        focus(buttons().at(last ? -1 : 0) ?? more);
      }
      function measure() {
        frame2 = 0;
        const style = getComputedStyle(el), gap = parseFloat(style.columnGap) || 0;
        const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        if (room <= 0)
          return;
        const widths = items.map((i) => i.offsetWidth);
        el.style.setProperty("--ply-toolbar-ideal", Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, items.length - 1)) + "px");
        const keep = visibleActions(widths, items.map((i) => Number(i.dataset.priority) || 0), room, gap, more.getBoundingClientRect().width);
        const next = items.filter((_, i) => !keep.has(i));
        const changed = extra.length !== next.length || extra.some((b, i) => b !== next[i]);
        const active2 = document.activeElement;
        if (changed)
          close(popup.contains(active2));
        extra = next;
        more.toggleAttribute("data-stowed", !extra.length);
        items.forEach((b, i) => b.toggleAttribute("data-stowed", !keep.has(i)));
        if (extra.includes(active2))
          focus(more);
        if (!extra.length && (active2 === more || popup.contains(active2)))
          focus(items.find((i) => !i.disabled));
        place();
      }
      const schedule = () => {
        if (!frame2)
          frame2 = requestAnimationFrame(measure);
      };
      const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
      function refresh() {
        ro?.disconnect();
        for (const b of items)
          if (b.parentElement !== el || b.hidden)
            b.removeAttribute("data-stowed");
        items = Array.from(el.children).filter((b) => b instanceof HTMLButtonElement && b !== more && !b.hidden);
        ro?.observe(el);
        ro?.observe(more);
        items.forEach((i) => ro?.observe(i));
        measure();
      }
      const mo = new MutationObserver((records) => {
        if (records.every((r) => popup.contains(r.target) || more.contains(r.target)))
          return;
        if (!popup.hidden)
          close(true);
        refresh();
      });
      mo.observe(el, {
        subtree: true,
        childList: true,
        characterData: true,
        attributeFilter: [
          "data-priority",
          "disabled",
          "aria-label",
          "aria-pressed",
          "hidden"
        ]
      });
      more.addEventListener("click", () => popup.hidden ? open() : close(true), opts);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !popup.hidden) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
          return;
        }
        if (e.target === more && ["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          open(e.key === "ArrowUp");
          return;
        }
        if (!popup.contains(e.target))
          return;
        const list = buttons();
        if (!list.length)
          return;
        const i = list.indexOf(e.target);
        const target = {
          ArrowDown: (i + 1) % list.length,
          ArrowUp: (i + list.length - 1) % list.length,
          Home: 0,
          End: list.length - 1
        }[e.key];
        if (typeof target === "number") {
          e.preventDefault();
          focus(list[target]);
        }
      }, opts);
      const holdFocus = (event) => {
        if (event.button === 0)
          event.preventDefault();
      };
      more.addEventListener("mousedown", holdFocus, opts);
      popup.addEventListener("mousedown", holdFocus, opts);
      const outside = (e) => {
        if (!popup.contains(e.target) && !more.contains(e.target))
          close();
      };
      document.addEventListener("pointerdown", outside, {
        ...opts,
        capture: true
      });
      document.addEventListener("focusin", outside, opts);
      window.addEventListener("resize", schedule, opts);
      window.addEventListener("scroll", place, { ...opts, capture: true });
      refresh();
      return () => {
        life.abort();
        mo.disconnect();
        ro?.disconnect();
        cancelAnimationFrame(frame2);
        close();
        more.remove();
        popup.remove();
        el.style.removeProperty("--ply-toolbar-ideal");
        items.forEach((i) => i.removeAttribute("data-stowed"));
      };
    });
  }
  function DetailPane(node, options = {}) {
    if (!(node instanceof HTMLDialogElement) || !node.parentElement)
      return () => {
      };
    const pane = node, host = pane.parentElement;
    const limit = options.collapseAt ?? Number(pane.dataset.collapseAt || 900);
    const trigger = options.trigger ?? Array.from(host.querySelectorAll("[data-pane-toggle]")).find((t) => t.getAttribute("aria-controls") === pane.id);
    const life = new AbortController(), opts = { signal: life.signal };
    const oldOpen = pane.open, oldHidden = trigger?.hidden, oldExpanded = trigger?.getAttribute("aria-expanded"), oldPopup = trigger?.getAttribute("aria-haspopup");
    const beforeClasses = [
      "ply-workspace-panel",
      "ply-workspace-sheet",
      "ply-dialog",
      "ply-surface"
    ].filter((c) => pane.classList.contains(c));
    let narrow, collapsed = options.startHidden ?? pane.hasAttribute("data-collapsed");
    const body = pane.querySelector(".ply-dialog-body") ?? pane;
    const close = () => {
      if (pane.open)
        hide(pane);
    };
    const clean = bindScrim(pane, () => {
      if (narrow)
        close();
    });
    let anim;
    function setWide() {
      pane.open = !collapsed;
      if (trigger) {
        trigger.hidden = !pane.hasAttribute("data-collapsible");
        trigger.removeAttribute("aria-haspopup");
        trigger.setAttribute("aria-expanded", String(pane.open));
      }
    }
    function measure({ width }) {
      const next = !!trigger && width <= limit;
      if (!width || narrow === next)
        return;
      const active2 = document.activeElement, inside = pane.contains(active2);
      const scroll = body.scrollTop, wasOpen = narrow && pane.open;
      narrow = next;
      anim?.cancel();
      if (wasOpen) {
        close();
        collapsed = false;
      }
      pane.classList.toggle("ply-workspace-panel", !narrow);
      pane.classList.toggle("ply-workspace-sheet", narrow);
      pane.classList.toggle("ply-dialog", narrow);
      pane.classList.toggle("ply-surface", narrow);
      pane.dataset.presentation = narrow ? pane.dataset.compact || "sheet" : "inline";
      if (narrow) {
        pane.open = false;
        if (trigger) {
          trigger.hidden = false;
          trigger.setAttribute("aria-haspopup", "dialog");
          trigger.removeAttribute("aria-expanded");
        }
        if (inside) {
          focus(trigger);
          show(pane);
          focus(active2);
        }
      } else {
        setWide();
        if (inside)
          focus(active2);
        else if (active2 === trigger && trigger?.hidden)
          focus(body);
      }
      body.scrollTop = scroll;
    }
    let frame2 = 0;
    const stop = observeBox(host, ({ width }) => {
      if (narrow === void 0)
        return measure({ width });
      cancelAnimationFrame(frame2);
      if (width && narrow !== (!!trigger && width <= limit)) {
        frame2 = requestAnimationFrame(() => measure({ width: host.clientWidth }));
      }
    });
    trigger?.addEventListener("click", () => {
      if (narrow) {
        focus(trigger);
        if (!pane.open)
          show(pane);
      } else {
        collapsed = !collapsed;
        if (anim?.playState === "running" && motionAllowed(pane)) {
          trigger.setAttribute("aria-expanded", String(!collapsed));
          anim.reverse();
          return;
        }
        anim?.cancel();
        if (!collapsed)
          setWide();
        trigger.setAttribute("aria-expanded", String(!collapsed));
        if (!motionAllowed(pane)) {
          setWide();
          return;
        }
        const w = pane.getBoundingClientRect().width;
        anim = pane.animate([
          { width: w + "px", opacity: 1 },
          { width: "0px", opacity: 0 }
        ], {
          duration: 185,
          direction: collapsed ? "normal" : "reverse",
          easing: "cubic-bezier(.2,.7,.2,1)"
        });
        anim.onfinish = () => {
          if (!narrow)
            setWide();
        };
      }
    }, opts);
    pane.addEventListener("click", (e) => {
      if (narrow && e.target.closest("[data-pane-close]"))
        close();
    }, opts);
    pane.addEventListener("close", () => {
      if (narrow && !pane.open && document.activeElement === document.body)
        focus(trigger);
    }, opts);
    return () => {
      stop();
      cancelAnimationFrame(frame2);
      clean();
      anim?.cancel();
      life.abort();
      if (narrow && pane.open)
        close();
      pane.open = oldOpen;
      delete pane.dataset.presentation;
      pane.classList.remove("ply-workspace-panel", "ply-workspace-sheet", "ply-dialog", "ply-surface");
      pane.classList.add(...beforeClasses);
      if (trigger) {
        trigger.hidden = !!oldHidden;
        if (oldExpanded == null)
          trigger.removeAttribute("aria-expanded");
        else
          trigger.setAttribute("aria-expanded", oldExpanded);
        if (oldPopup == null)
          trigger.removeAttribute("aria-haspopup");
        else
          trigger.setAttribute("aria-haspopup", oldPopup);
      }
    };
  }
  function SurfaceStack(host) {
    const life = new AbortController(), opts = { signal: life.signal };
    const history = [];
    const active2 = () => history.at(-1);
    function changed() {
      fire(host, "surface", {
        depth: history.length,
        current: active2()?.pane.dataset.surface
      });
    }
    function back() {
      const last = history.pop();
      if (!last)
        return;
      if (last.pane.open)
        hide(last.pane);
      const prev = active2();
      if (prev) {
        show(prev.pane);
        (prev.pane.querySelector(".ply-dialog-body") ?? prev.pane).scrollTop = prev.scroll;
      }
      focus(last.from);
      changed();
    }
    function push(id, from) {
      const pane = Array.from(host.querySelectorAll("dialog[data-surface]")).find((d) => d.dataset.surface === id && d.closest("[data-ply-stack]") === host.closest("[data-ply-stack]"));
      if (!pane || history.some((h) => h.pane === pane))
        return;
      const prev = active2();
      if (prev) {
        prev.scroll = (prev.pane.querySelector(".ply-dialog-body") ?? prev.pane).scrollTop;
        hide(prev.pane);
      }
      history.push({ pane, from, scroll: 0 });
      show(pane);
      changed();
    }
    host.addEventListener("click", (e) => {
      const button = e.target.closest("[data-push],[data-back]");
      if (!button || button.closest("[data-ply-stack]") !== host.closest("[data-ply-stack]"))
        return;
      if (button.dataset.push)
        push(button.dataset.push, button);
      else
        back();
    }, opts);
    host.addEventListener("close", (e) => {
      const top = active2();
      if (top && top.pane === e.target && !top.pane.open)
        back();
    }, { ...opts, capture: true });
    const clean = Array.from(host.querySelectorAll("dialog[data-surface]"), (d) => bindScrim(d, () => {
      if (d === active2()?.pane)
        back();
    }));
    return () => {
      life.abort();
      clean.forEach((f) => f());
      const pane = active2()?.pane;
      if (pane?.open)
        hide(pane);
      history.length = 0;
    };
  }

  // dist/collection-core.js
  function collectionRows(source, options = {}) {
    const q = options.query?.trim().toLowerCase() ?? "";
    const items = source.filter((row) => (!options.filter || options.filter(row)) && (!q || (options.text?.(row) ?? String(row)).toLowerCase().includes(q)));
    if (options.compare)
      items.sort(options.compare);
    return {
      items,
      total: source.length,
      count: items.length,
      filtered: !!q || !!options.filter
    };
  }
  function facetCounts(rows, choices, selected, matches) {
    const active2 = Object.entries(selected);
    const counts = Object.fromEntries(Object.entries(choices).map(([key, values]) => [
      key,
      Object.fromEntries(values.map((value) => [value, 0]))
    ]));
    const groups = Object.entries(counts);
    for (const row of rows) {
      const missed = active2.filter(([k, v]) => !matches(row, k, v));
      if (missed.length > 1)
        continue;
      for (const [key, totals] of groups) {
        if (missed.length && missed[0][0] !== key)
          continue;
        for (const value of Object.keys(totals))
          if (matches(row, key, value))
            totals[value]++;
      }
    }
    return counts;
  }
  function groupRows(items, by) {
    const groups = /* @__PURE__ */ new Map();
    for (const item of items) {
      const id = by(item), group = groups.get(id);
      if (group)
        group.push(item);
      else
        groups.set(id, [item]);
    }
    return Array.from(groups, ([id, rows]) => ({ id, rows }));
  }
  function selectionState(selected, scope) {
    const ids = new Set(selected), keys = new Set(scope);
    const visible = [...keys].filter((k) => ids.has(k));
    function change(values, on) {
      const result = new Set(ids);
      for (const id of values)
        if (on)
          result.add(id);
        else
          result.delete(id);
      return [...result];
    }
    return {
      selected: [...ids],
      visible,
      count: ids.size,
      all: keys.size > 0 && visible.length === keys.size,
      partial: visible.length > 0 && visible.length < keys.size,
      has: (id) => ids.has(id),
      toggle: (id) => change([id], !ids.has(id)),
      setVisible: (on) => change(keys, on)
    };
  }
  function viewStore(key, options) {
    const id = "ply:view:1:" + JSON.stringify([options?.namespace, key]);
    function storage() {
      return options?.storage === "local" ? window.localStorage : window.sessionStorage;
    }
    return {
      read(initial) {
        if (!options || typeof window === "undefined")
          return initial;
        try {
          const raw = storage().getItem(id);
          if (raw !== null) {
            const stored = JSON.parse(raw);
            if (options.validate(stored))
              return stored;
          }
        } catch {
        }
        return initial;
      },
      write(value) {
        if (!options || typeof window === "undefined")
          return false;
        try {
          if (!options.validate(value))
            return false;
          storage().setItem(id, JSON.stringify(value));
          return true;
        } catch {
          return false;
        }
      },
      clear() {
        try {
          if (options && typeof window !== "undefined")
            storage().removeItem(id);
        } catch {
        }
      }
    };
  }
  function createUndo(limit = 1) {
    if (!Number.isSafeInteger(limit) || limit < 1)
      throw new RangeError("Undo limit must be a positive integer");
    const pending = [];
    const listeners = /* @__PURE__ */ new Set();
    const current = () => pending.at(-1);
    function notify2() {
      listeners.forEach((fn) => fn());
    }
    function remove(step) {
      const index = pending.indexOf(step);
      if (index < 0)
        return;
      pending.splice(index, 1);
      notify2();
    }
    return {
      current,
      subscribe(fn) {
        listeners.add(fn);
        return () => {
          listeners.delete(fn);
        };
      },
      invalidate(scope) {
        for (const step of [...pending])
          if (step.scope === scope)
            remove(step);
      },
      offer(label, reverse, scope) {
        const step = { label, reverse, scope };
        pending.push(step);
        if (pending.length > limit)
          pending.shift();
        notify2();
        return () => remove(step);
      },
      undo() {
        const step = current();
        if (step) {
          step.reverse();
          remove(step);
        }
      },
      dismiss() {
        const step = current();
        if (step)
          remove(step);
      },
      clear() {
        pending.length = 0;
        notify2();
      }
    };
  }
  function createFocusRestore() {
    let record;
    return {
      capture(node, scroll = window) {
        const [left, top] = scroll instanceof HTMLElement ? [scroll.scrollLeft, scroll.scrollTop] : [scroll.scrollX, scroll.scrollY];
        record = { node, key: node.dataset.plyKey, scroll, left, top };
      },
      restore(root = document, fallback, scroll) {
        if (!record)
          return false;
        const r = record;
        record = void 0;
        const target = r.node.isConnected && root.contains(r.node) ? r.node : r.key === void 0 ? void 0 : Array.from(root.querySelectorAll("[data-ply-key]")).find((el) => el.dataset.plyKey === r.key);
        (scroll ?? r.scroll).scrollTo({
          top: r.top,
          left: r.left,
          behavior: "instant"
        });
        target?.focus({ preventScroll: true });
        if (!target || target !== document.activeElement)
          fallback?.focus({ preventScroll: true });
        return !!target && target === document.activeElement;
      },
      clear() {
        record = void 0;
      }
    };
  }
  function collectionPhase({ count, total, filtered, loading, error }) {
    if (loading)
      return count ? "refreshing" : "loading";
    if (error)
      return count ? "stale" : "error";
    if (count)
      return "ready";
    return filtered && total !== 0 ? "filtered" : "empty";
  }

  // dist/collection-dom.js
  var FocusRestore = createFocusRestore;
  function enhance(el, name, setup) {
    const added = !el.classList.contains(name);
    el.classList.add(name);
    const stop = setup?.();
    return () => {
      stop?.();
      if (added)
        el.classList.remove(name);
    };
  }
  function emit(el, type, detail) {
    el.dispatchEvent(new CustomEvent("ply:" + type, { bubbles: true, detail }));
  }
  function observe(el, attrs, update) {
    const observer = new MutationObserver(update);
    observer.observe(el, { attributeFilter: attrs, childList: true });
    update();
    return () => observer.disconnect();
  }
  function SortMenu(el) {
    return enhance(el, "ply-sort", () => {
      const change = () => emit(el, "sort", el.value);
      el.addEventListener("change", change);
      return () => el.removeEventListener("change", change);
    });
  }
  function bindFilterPanel(el, collapseAt) {
    const panel = el.querySelector(":scope > dialog[data-filter-panel]");
    const trigger = el.querySelector(":scope > [data-filter-trigger]");
    if (!panel || !trigger)
      return () => {
      };
    return DetailPane(panel, {
      trigger,
      collapseAt: collapseAt ?? Number(el.dataset.collapseAt || 640)
    });
  }
  function FilterBar(el) {
    return enhance(el, "ply-filter-bar", () => bindFilterPanel(el));
  }
  function ResponsiveShelf(el) {
    return enhance(el, "ply-shelf", () => {
      const tab = el.getAttribute("tabindex");
      const reset = () => {
        if (tab === null)
          el.removeAttribute("tabindex");
        else
          el.setAttribute("tabindex", tab);
      };
      const stop = observe(el, ["data-mode"], () => {
        if (el.dataset.mode === "rail")
          el.tabIndex = 0;
        else
          reset();
      });
      return () => {
        stop();
        reset();
      };
    });
  }
  function GroupedList(el) {
    return enhance(el, "ply-grouped-list");
  }
  function ActiveFilters(el) {
    return enhance(el, "ply-active-filters", () => {
      const click = (e) => {
        const button = e.target.closest("[data-remove-filter]");
        if (!button)
          return;
        const list = Array.from(el.querySelectorAll("[data-remove-filter]")), i = list.indexOf(button);
        emit(el, "remove-filter", button.dataset.removeFilter);
        if (!button.isConnected || button.hidden)
          [...list.slice(i + 1), ...list.slice(0, i).reverse()].find((b) => b.isConnected && !b.hidden && !b.matches(":disabled"))?.focus({ preventScroll: true });
      };
      el.addEventListener("click", click);
      return () => el.removeEventListener("click", click);
    });
  }
  function SelectionToolbar(el) {
    return enhance(el, "ply-selection-toolbar", () => {
      const hidden = el.hidden;
      const stop = observe(el, ["data-selected", "data-visible"], () => {
        const n = Number(el.dataset.selected) || 0, visible = Number(el.dataset.visible ?? n);
        el.hidden = n <= 0;
        const label = el.querySelector("[data-count-label]");
        if (label)
          label.textContent = n + " selected" + (visible < n ? " \xB7 " + (n - visible) + " hidden" : "");
      });
      const click = (e) => {
        if (e.target.closest("[data-clear-selection]"))
          emit(el, "clear-selection");
      };
      el.addEventListener("click", click);
      return () => {
        el.removeEventListener("click", click);
        el.hidden = hidden;
        stop();
      };
    });
  }
  function boundary(el, collection) {
    const original = /* @__PURE__ */ new Map();
    const initial = el.getAttribute("aria-busy");
    const stop = observe(el, [
      "data-count",
      "data-total",
      "data-filtered",
      "data-loading",
      "data-error",
      "data-retain"
    ], () => {
      const d = el.dataset, loading = d.loading != null && d.loading !== "false", error = d.error != null && d.error !== "false";
      const phase = collectionPhase({
        count: collection ? Number(d.count) || 0 : d.retain !== void 0 && d.retain !== "false" ? 1 : 0,
        total: d.total === void 0 ? void 0 : Number(d.total),
        filtered: d.filtered != null && d.filtered !== "false",
        loading,
        error
      });
      const ready = collection ? ["ready", "stale", "refreshing"].includes(phase) : !loading && !error || d.retain !== void 0 && d.retain !== "false";
      el.setAttribute("aria-busy", String(loading));
      const children = el.querySelectorAll(":scope > [data-state]");
      for (const node of original.keys())
        if (node.parentElement !== el)
          original.delete(node);
      for (const child of children) {
        if (!original.has(child))
          original.set(child, child.hidden);
        const state = child.dataset.state;
        child.hidden = !(state === "ready" ? ready : state === "loading" ? loading : state === "error" ? error && !loading : collection && phase === state);
      }
    });
    const click = (e) => {
      const target = e.target;
      if (target.closest("[data-retry]"))
        emit(el, "retry");
      else if (target.closest("[data-reset-filters]"))
        emit(el, "reset-filters");
    };
    el.addEventListener("click", click);
    return () => {
      stop();
      el.removeEventListener("click", click);
      original.forEach((hidden, node) => node.hidden = hidden);
      if (initial === null)
        el.removeAttribute("aria-busy");
      else
        el.setAttribute("aria-busy", initial);
    };
  }
  function CollectionView(el) {
    return boundary(el, true);
  }
  function AsyncBoundary(el) {
    return boundary(el, false);
  }
  function UndoAction(el, history) {
    return enhance(el, "ply-undo", () => {
      const label = document.createElement("span");
      label.setAttribute("role", "status");
      const undo = document.createElement("button"), dismiss2 = document.createElement("button");
      for (const b of [undo, dismiss2]) {
        b.type = "button";
        b.className = "ply-btn";
        b.dataset.plySize = "sm";
      }
      undo.textContent = "Undo";
      dismiss2.textContent = "\xD7";
      dismiss2.dataset.kind = "quiet";
      dismiss2.setAttribute("aria-label", "Dismiss undo");
      el.append(label, undo, dismiss2);
      let previous = null;
      const enter = (e) => {
        if (e.relatedTarget instanceof HTMLElement && !el.contains(e.relatedTarget))
          previous = e.relatedTarget;
      };
      el.addEventListener("focusin", enter);
      function render() {
        const step = history.current();
        label.textContent = step?.label ?? "";
        if (!step && el.contains(document.activeElement) && previous?.isConnected)
          previous.focus({ preventScroll: true });
        undo.hidden = dismiss2.hidden = !step;
        el.toggleAttribute("data-pending", !!step);
      }
      undo.onclick = history.undo;
      dismiss2.onclick = history.dismiss;
      const stop = history.subscribe(render);
      render();
      return () => {
        stop();
        label.remove();
        undo.remove();
        dismiss2.remove();
        el.removeEventListener("focusin", enter);
        delete el.dataset.pending;
      };
    });
  }

  // dist/reflow.js
  function surfaces(root) {
    return Array.from(root.querySelectorAll("[data-ply-layout]")).filter((el) => !el.closest("[data-placing]") && el.closest("[data-ply-group]") === (root.hasAttribute("data-ply-group") ? root : null));
  }
  function measureLayout(root) {
    const boxes = /* @__PURE__ */ new Map();
    if (motionAllowed(root) && !root.closest("[data-ply-navigating]"))
      for (const el of surfaces(root))
        boxes.set(el.dataset.plyLayout, el.getBoundingClientRect());
    return boxes;
  }
  function animateLayout(root, before, running) {
    if (!before.size || !motionAllowed(root))
      return;
    const targets = surfaces(root).map((el) => ({
      el,
      from: before.get(el.dataset.plyLayout),
      to: el.getBoundingClientRect()
    }));
    for (const { el, from, to } of targets) {
      if (!from?.width || !from.height || !to.width || !to.height)
        continue;
      const x = from.left - to.left, y = from.top - to.top;
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(from.width - to.width), Math.abs(from.height - to.height)) < 0.5)
        continue;
      const a = el.animate([
        {
          transformOrigin: "0 0",
          transform: `translate(${x}px,${y}px) scale(${from.width / to.width},${from.height / to.height})`
        },
        { transformOrigin: "0 0", transform: "none" }
      ], { duration: 280, easing: "cubic-bezier(.2,.78,.18,1)" });
      running.add(a);
      a.onfinish = a.oncancel = () => running.delete(a);
    }
  }
  function LayoutGroup(root) {
    const animations = /* @__PURE__ */ new Set();
    function cancel() {
      animations.forEach((a) => a.cancel());
      animations.clear();
    }
    return {
      update(change) {
        const before = measureLayout(root);
        cancel();
        change();
        animateLayout(root, before, animations);
      },
      dispose: cancel
    };
  }

  // dist/interaction.js
  var cleanForm = {
    dirty: false,
    pending: false,
    error: ""
  };
  function bindForm(form, save, change, saved) {
    const snapshot = () => JSON.stringify(Array.from(new FormData(form), ([k, v]) => [
      k,
      typeof v === "string" ? v : [v.name, v.size, v.lastModified]
    ]));
    let baseline = snapshot(), job, invalid = null, previous = null;
    function clearError() {
      if (invalid) {
        if (previous === null)
          invalid.removeAttribute("aria-invalid");
        else
          invalid.setAttribute("aria-invalid", previous);
        invalid = null;
      }
    }
    function status(error = "", field) {
      change({ dirty: snapshot() !== baseline, pending: !!job, error, field });
    }
    function edit() {
      clearError();
      status();
    }
    function cancel() {
      job?.abort();
      job = void 0;
      clearError();
    }
    function reset() {
      cancel();
      form.reset();
      baseline = snapshot();
      status();
    }
    async function submit(e) {
      e.preventDefault();
      if (job || !form.reportValidity())
        return;
      clearError();
      const active2 = new AbortController();
      job = active2;
      const sent = snapshot(), data = new FormData(form);
      status();
      let result;
      try {
        result = await save(data, active2.signal, form);
      } catch (err) {
        result = err instanceof Error && err.message ? err.message : "Could not save. Try again.";
      }
      if (active2.signal.aborted)
        return;
      job = void 0;
      if (result) {
        const field = typeof result === "string" ? void 0 : result.field;
        const el = field ? form.elements.namedItem(field) : null;
        if (el instanceof HTMLElement) {
          invalid = el;
          previous = el.getAttribute("aria-invalid");
          el.setAttribute("aria-invalid", "true");
          el.focus();
        }
        status(typeof result === "string" ? result : result.message, field);
        return;
      }
      baseline = sent;
      status();
      if (snapshot() === sent)
        saved?.();
    }
    form.addEventListener("input", edit);
    form.addEventListener("change", edit);
    form.addEventListener("submit", submit);
    return {
      reset,
      dispose() {
        cancel();
        form.removeEventListener("input", edit);
        form.removeEventListener("change", edit);
        form.removeEventListener("submit", submit);
      }
    };
  }
  function pagerState(index, count, loop = false) {
    const clamp2 = (v) => Math.max(0, Math.min(v, count - 1));
    const current = clamp2(index);
    function next(delta) {
      return loop && count > 0 ? ((current + delta) % count + count) % count : clamp2(current + delta);
    }
    return {
      current,
      count,
      next,
      canBack: next(-1) !== current,
      canNext: next(1) !== current
    };
  }
  var editable = "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=slider],[role=tab],[role=radio],[role=combobox],[role=menuitem]";
  function shortcuts(root, actions) {
    function key(event) {
      if (!(event instanceof KeyboardEvent) || event.defaultPrevented || event.isComposing || event.repeat)
        return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.closest(editable))
        return;
      const active2 = target.closest("dialog[open]");
      if (active2 && (!(root instanceof HTMLElement) || root.closest("dialog[open]") !== active2))
        return;
      if (!active2 && document.querySelector("dialog[open]"))
        return;
      const name = [
        event.ctrlKey || event.metaKey ? "mod" : "",
        event.altKey ? "alt" : "",
        event.shiftKey ? "shift" : "",
        event.key
      ].filter(Boolean).join("+").toLowerCase();
      const match = Object.keys(actions).find((k) => k.toLowerCase() === name);
      if (match) {
        event.preventDefault();
        actions[match](event);
      }
    }
    root.addEventListener("keydown", key);
    return () => root.removeEventListener("keydown", key);
  }
  function swipeNavigation(root, move, threshold = 48) {
    let start;
    function begin(e) {
      start = e.touches.length === 1 && !e.target.closest(editable + ",button,a,[data-no-swipe]") ? e.touches[0] : void 0;
    }
    function cancel() {
      start = void 0;
    }
    function end(e) {
      const a = start, b = e.changedTouches[0];
      cancel();
      if (!a || !b || a.identifier !== b.identifier || e.defaultPrevented)
        return;
      const dx = b.clientX - a.clientX, dy = b.clientY - a.clientY;
      if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy) * 1.5)
        move((dx < 0 ? 1 : -1) * (getComputedStyle(root).direction === "rtl" ? -1 : 1));
    }
    root.addEventListener("touchstart", begin, { passive: true });
    root.addEventListener("touchcancel", cancel);
    root.addEventListener("touchend", end);
    return () => {
      root.removeEventListener("touchstart", begin);
      root.removeEventListener("touchcancel", cancel);
      root.removeEventListener("touchend", end);
    };
  }
  function collectionFocus(node, root, selector, fallback) {
    const peers = Array.from(root.querySelectorAll(selector)), i = peers.indexOf(node);
    const candidates = [
      ...peers.slice(i + 1),
      ...peers.slice(0, Math.max(0, i)).reverse()
    ];
    return () => requestAnimationFrame(() => {
      if (document.activeElement !== document.body || node.isConnected && node.getClientRects().length && !node.closest("[hidden]"))
        return;
      const canFocus = (el) => el.isConnected && el.getClientRects().length && !el.closest("[inert],[hidden],:disabled") && getComputedStyle(el).visibility !== "hidden";
      const next = candidates.find(canFocus) ?? Array.from(root.querySelectorAll(selector)).find(canFocus) ?? fallback?.();
      next?.focus();
    });
  }
  function followLatest(log, change, threshold = 24) {
    let pinned = true, unread = false, frame2 = 0;
    function scroll() {
      pinned = log.scrollHeight - log.scrollTop - log.clientHeight <= threshold;
      if (pinned)
        unread = false;
      change(!pinned, unread);
    }
    function jump() {
      pinned = true;
      log.scrollTop = log.scrollHeight;
      unread = false;
      change(false, false);
    }
    function update() {
      cancelAnimationFrame(frame2);
      frame2 = requestAnimationFrame(() => {
        if (pinned)
          jump();
        else
          scroll();
      });
    }
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    function observe2() {
      resize?.disconnect();
      resize?.observe(log);
      for (const child of log.children)
        resize?.observe(child);
    }
    const changes = new MutationObserver((records) => {
      if (!pinned)
        unread = true;
      if (records.some((r) => r.target === log))
        observe2();
      update();
    });
    changes.observe(log, { subtree: true, childList: true, characterData: true });
    observe2();
    log.addEventListener("scroll", scroll, { passive: true });
    jump();
    return {
      jump,
      dispose() {
        cancelAnimationFrame(frame2);
        changes.disconnect();
        resize?.disconnect();
        log.removeEventListener("scroll", scroll);
      }
    };
  }
  function contentTransition(el, preset = "replace", from) {
    if (!motionAllowed(el) || el.closest("[data-ply-navigating]"))
      return;
    const dest = el.getBoundingClientRect(), dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    const shift = from && dest.width && dest.height ? "translate(" + (from.left - dest.left) + "px," + (from.top - dest.top) + "px)" : "none";
    const scale = from && dest.width && dest.height ? " scale(" + from.width / dest.width + "," + from.height / dest.height + ")" : "";
    const first = {
      replace: { opacity: 0.2, transform: "translateY(4px)" },
      forward: { opacity: 0.15, transform: "translateX(" + dir * 16 + "px)" },
      back: { opacity: 0.15, transform: "translateX(" + -dir * 16 + "px)" },
      crossfade: { opacity: 0 },
      expand: {
        height: (from?.height ?? 0) + "px",
        opacity: 0.3,
        overflow: "clip"
      },
      shared: { transform: shift + scale, transformOrigin: "0 0" },
      reflow: { transform: shift },
      success: { opacity: 0.25, transform: "scale(.97)" },
      remove: { opacity: 0, transform: "scale(.98) translateY(-3px)" }
    }[preset];
    const last = preset === "expand" ? { height: dest.height + "px", opacity: 1, overflow: "clip" } : {
      opacity: 1,
      transform: "none",
      transformOrigin: preset === "shared" ? "0 0" : "center"
    };
    return el.animate(preset === "remove" ? [last, first] : [first, last], {
      duration: preset === "remove" ? 145 : 215,
      easing: "cubic-bezier(.2,.75,.2,1)"
    });
  }
  function captureTransition(el, preset) {
    if (!motionAllowed(el) || el.closest("[data-ply-navigating]"))
      return null;
    const keyed = preset === "shared" || preset === "reflow" ? measureLayout(el) : void 0;
    const bounds = el.getBoundingClientRect();
    let ghost;
    if (["forward", "back", "crossfade", "remove"].includes(preset) && !el.querySelector("button,a,dialog,iframe,video,audio,input,textarea,select,form,canvas,[contenteditable],[tabindex]")) {
      ghost = el.cloneNode(true);
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      ghost.dataset.plyExiting = "";
      for (const child of [ghost, ...ghost.querySelectorAll("*")])
        for (const attr of child.getAttributeNames())
          if (attr === "id" || attr === "name" || attr.startsWith("data-ply-") && attr !== "data-ply-exiting")
            child.removeAttribute(attr);
      Object.assign(ghost.style, {
        position: "absolute",
        margin: "0",
        top: el.offsetTop + "px",
        left: el.offsetLeft + "px",
        width: el.offsetWidth + "px",
        height: el.offsetHeight + "px"
      });
    }
    return { preset, bounds, ghost, keyed };
  }
  function playTransition(el, snapshot) {
    if (!snapshot || !motionAllowed(el) || el.closest("[data-ply-navigating]"))
      return;
    const { preset, bounds, ghost, keyed } = snapshot, running = /* @__PURE__ */ new Set();
    if (keyed?.size)
      animateLayout(el, keyed, running);
    else {
      const a = contentTransition(el, preset === "remove" ? "replace" : preset, bounds);
      if (a)
        running.add(a);
    }
    if (ghost && el.parentNode) {
      el.after(ghost);
      const direction = (preset === "forward" ? -1 : preset === "back" ? 1 : 0) * (getComputedStyle(el).direction === "rtl" ? -1 : 1);
      const out = ghost.animate([
        { opacity: 1 },
        {
          opacity: 0,
          transform: preset === "remove" ? "scale(.97)" : "translateX(" + 10 * direction + "px)"
        }
      ], { duration: 145, easing: "ease-out" });
      running.add(out);
      out.onfinish = out.oncancel = () => {
        ghost.remove();
        running.delete(out);
      };
    }
    return () => {
      running.forEach((a) => a.cancel());
      ghost?.remove();
    };
  }
  function versionHistory(limit = 10) {
    if (!Number.isSafeInteger(limit) || limit < 1)
      throw new RangeError("Expected a positive history limit");
    let versions = [];
    const listeners = /* @__PURE__ */ new Set();
    function update(next) {
      versions = next.slice(-limit);
      listeners.forEach((fn) => fn());
    }
    return {
      current: () => versions,
      subscribe(fn) {
        listeners.add(fn);
        return () => {
          listeners.delete(fn);
        };
      },
      push(value) {
        update([...versions, value]);
      },
      restore(index = versions.length - 1) {
        if (!Number.isInteger(index) || index < 0 || index >= versions.length)
          return;
        const value = versions[index];
        update(versions.slice(0, index));
        return value;
      },
      clear() {
        update([]);
      }
    };
  }

  // dist/interaction-dom.js
  function listen(root, type, fn) {
    root.addEventListener(type, fn);
    return () => root.removeEventListener(type, fn);
  }
  function send(el, type, detail) {
    el.dispatchEvent(new CustomEvent("ply:" + type, { bubbles: true, detail }));
  }
  function Pager(el) {
    const refresh = () => {
      const state = pagerState(Number(el.dataset.index) || 0, Number(el.dataset.count) || 0, el.hasAttribute("data-loop"));
      const output = el.querySelector("output");
      if (output)
        output.textContent = (state.count ? state.current + 1 : 0) + " / " + state.count;
      for (const button of el.querySelectorAll("button[data-delta]"))
        button.disabled = Number(button.dataset.delta) < 0 ? !state.canBack : !state.canNext;
      return state;
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(el, {
      attributeFilter: ["data-index", "data-count", "data-loop"]
    });
    const stop = listen(el, "click", (e) => {
      const button = e.target.closest("[data-delta]");
      if (!button)
        return;
      const state = refresh(), next = state.next(Number(button.dataset.delta));
      el.dataset.index = String(next);
      refresh();
      send(el, "page", next);
    });
    return () => {
      stop();
      observer.disconnect();
    };
  }
  function ToggleAction(button, scope, fallback) {
    return listen(button, "click", () => {
      const after = scope && collectionFocus(button, scope, "[data-ply-toggle]", fallback), pressed = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(pressed));
      send(button, "toggle", pressed);
      after?.();
    });
  }
  function FollowLatest(log, jump) {
    const before = jump.hidden, api = followLatest(log, (away, unread) => {
      jump.hidden = !away;
      jump.toggleAttribute("data-unread", unread);
    });
    const stop = listen(jump, "click", () => {
      api.jump();
      log.focus({ preventScroll: true });
    });
    return () => {
      api.dispose();
      stop();
      jump.hidden = before;
      delete jump.dataset.unread;
    };
  }
  function RecordDialog(trigger, template, setup) {
    let current = null, release;
    function remove() {
      const dialog = current;
      if (!dialog)
        return;
      current = null;
      release?.();
      release = void 0;
      dialog.remove();
    }
    const open = listen(trigger, "click", () => {
      if (current)
        return;
      const dialog = template.content.querySelector("dialog")?.cloneNode(true);
      if (!dialog)
        throw new TypeError("Provide a dialog template");
      current = dialog;
      trigger.focus();
      trigger.after(dialog);
      const close = () => {
        if (dialog.close)
          dialog.close();
        else {
          dialog.open = false;
          remove();
        }
      };
      const stop = bindScrim(dialog, close);
      const click = listen(dialog, "click", (e) => {
        if (e.target.closest("[data-close]"))
          close();
      });
      dialog.addEventListener("close", remove, { once: true });
      const dispose = setup?.(dialog);
      release = () => {
        dialog.removeEventListener("close", remove);
        stop();
        click();
        dispose?.();
      };
      if (dialog.showModal)
        dialog.showModal();
      else
        dialog.open = true;
    });
    return () => {
      open();
      current?.close?.();
      remove();
    };
  }
  function FormDialog(trigger, template, save) {
    return RecordDialog(trigger, template, (dialog) => {
      const form = dialog.querySelector("form"), error = dialog.querySelector("[role=alert]");
      const state = bindForm(form, save, (s) => {
        form.setAttribute("aria-busy", String(s.pending));
        form.dataset.dirty = String(s.dirty);
        if (error)
          error.textContent = s.error;
        for (const b of dialog.querySelectorAll("[type=submit]"))
          b.disabled = s.pending;
      }, () => {
        send(trigger, "saved");
        if (dialog.close)
          dialog.close();
        else {
          dialog.open = false;
          dialog.dispatchEvent(new Event("close"));
        }
      });
      return state.dispose;
    });
  }
  function ContentTransition(el) {
    let stop;
    return {
      update(change, preset = "replace") {
        const before = captureTransition(el, preset);
        stop?.();
        change();
        stop = playTransition(el, before);
      },
      dispose() {
        stop?.();
      }
    };
  }

  // dist/dom.js
  var noop = () => {
  };
  var flag = (v) => v != null && v !== "false";
  var num = (v) => v?.trim() && Number.isFinite(+v) ? +v : void 0;
  function emit2(el, type, detail) {
    el.dispatchEvent(new CustomEvent("ply:" + type, { bubbles: true, detail }));
  }
  function part(el, name, setup = noop) {
    const added = !el.classList.contains(name);
    el.classList.add(name);
    const stop = setup();
    return () => {
      stop?.();
      if (added)
        el.classList.remove(name);
    };
  }
  function AppViewport(el) {
    return part(el, "ply-viewport", () => bindViewport(el, flag(el.dataset.embedded)));
  }
  function FloatingDock(el) {
    return part(el, "ply-dock", () => {
      const old = el.dataset.position;
      el.dataset.position = el.dataset.plyDock || old || "bottom";
      return () => {
        if (old === void 0)
          delete el.dataset.position;
        else
          el.dataset.position = old;
      };
    });
  }
  function AdaptiveLayout(el, rules) {
    if (!rules) {
      try {
        const value = JSON.parse(el.dataset.plyAdaptive || "[]");
        if (Array.isArray(value))
          rules = value.filter((r) => typeof r?.name === "string");
      } catch {
      }
    }
    return part(el, "ply-adaptive", () => {
      const stop = observeBox(el, (size) => {
        const layout = chooseLayout(size, rules ?? []);
        if (layout !== el.dataset.layout) {
          el.dataset.layout = layout;
          emit2(el, "layout", { ...size, layout });
        }
      });
      return () => {
        stop();
        delete el.dataset.layout;
      };
    });
  }
  function FitGrid(el, options = {}) {
    const d = el.dataset;
    return part(el, "ply-fit-grid", () => bindGrid(el, {
      count: num(d.count),
      ratio: num(d.ratio),
      gap: num(d.gap),
      preference: d.fit,
      minTileWidth: num(d.minTileWidth),
      maxTileWidth: num(d.maxTileWidth),
      ...options
    }));
  }
  function ScrollArea(el) {
    const axis = el.dataset.plyScroll === "horizontal" ? "horizontal" : "vertical";
    return part(el, "ply-scroll-native", () => {
      const old = el.getAttribute("tabindex");
      const stop = bindScrollEdges(el, axis, num(el.dataset.ramp) ?? 36, el);
      return () => {
        stop();
        if (old == null)
          el.removeAttribute("tabindex");
        else
          el.setAttribute("tabindex", old);
        for (const prop of ["start", "end", "progress"])
          el.style.removeProperty("--ply-scroll-" + prop);
        delete el.dataset.overflow;
      };
    });
  }
  function ArtworkCard(el) {
    return part(el, "ply-artwork", () => {
      const img = el.querySelector("img");
      if (!img)
        return;
      const fig = document.createElement("figure"), art = document.createElement("div"), placeholder = document.createElement("span"), glow = document.createElement("div");
      fig.className = "ply-image-frame";
      art.className = "ply-art";
      art.style.aspectRatio = el.dataset.ratio || "var(--ply-fit-ratio, 2 / 3)";
      const anchor = document.createComment("image");
      img.before(anchor, fig);
      fig.append(art);
      art.append(glow, placeholder, img);
      const hidden = img.hidden, fit = img.style.objectFit;
      if (!fit)
        img.style.objectFit = el.dataset.imageFit === "contain" ? "contain" : "cover";
      glow.className = "ply-atmosphere";
      glow.setAttribute("aria-hidden", "true");
      glow.style.opacity = ".4";
      const sync = () => {
        const failed = img.complete && !img.naturalWidth;
        img.hidden = failed;
        placeholder.hidden = img.complete && !failed;
        placeholder.className = failed ? "ply-image-error" : "ply-skeleton ply-art-loading";
        placeholder.textContent = failed ? el.dataset.fallback || img.alt || "Image unavailable" : "";
        glow.hidden = el.dataset.glow !== "ambient" || !img.naturalWidth;
        if (!glow.hidden)
          glow.style.background = "radial-gradient(ellipse 62% 100% at center," + (sample(img) || "var(--ply-accent)") + ", transparent 95%)";
      };
      img.addEventListener("load", sync);
      img.addEventListener("error", sync);
      const observer = new MutationObserver(sync);
      observer.observe(img, { attributeFilter: ["src", "srcset", "alt"] });
      sync();
      const label = el.dataset.zoomLabel;
      let stopZoom;
      if (label && !el.querySelector(".ply-artwork-open")) {
        stopZoom = bindArtworkZoom(el, label);
      }
      return () => {
        stopZoom?.();
        observer.disconnect();
        img.removeEventListener("load", sync);
        img.removeEventListener("error", sync);
        img.hidden = hidden;
        img.style.objectFit = fit;
        anchor.replaceWith(img);
        fig.remove();
      };
    });
  }
  function Composer(el) {
    const form = el.querySelector("form"), trigger = el.querySelector("[data-open]"), field = form?.querySelector("textarea");
    if (!form || !field || !trigger || !form.querySelector("[type=submit]"))
      return noop;
    const life = new AbortController(), { signal } = life;
    const wasHidden = form.hidden, wasOpen = trigger.hidden;
    function expand(open, focus2 = true) {
      form.hidden = !open;
      trigger.hidden = open;
      trigger.setAttribute("aria-expanded", String(open));
      el.dataset.open = String(open);
      if (focus2)
        (open ? field : trigger).focus({ preventScroll: true });
    }
    const stop = part(form, "ply-composer", () => composer(form, (text) => {
      emit2(el, "send", text);
      queueMicrotask(() => {
        if (!signal.aborted)
          expand(false);
      });
    }));
    form.setAttribute("data-expandable", "");
    expand(false, false);
    trigger.addEventListener("click", () => expand(true), { signal });
    form.querySelector("[data-close]")?.addEventListener("click", () => expand(false), { signal });
    form.addEventListener("keydown", (e) => {
      if (!e.isComposing && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        expand(false);
      }
    }, { signal });
    return () => {
      life.abort();
      stop();
      form.hidden = wasHidden;
      trigger.hidden = wasOpen;
      trigger.removeAttribute("aria-expanded");
      form.removeAttribute("data-expandable");
      delete el.dataset.open;
    };
  }
  function AsyncSearchPicker(el, options) {
    const field = el.querySelector("input");
    if (!field)
      return noop;
    const status = document.createElement("div"), list = document.createElement("div");
    status.setAttribute("role", "status");
    status.className = "ply-picker-empty";
    el.append(status, list);
    const life = new AbortController(), { signal } = life;
    let cancel = noop;
    const change = () => {
      cancel();
      list.replaceChildren();
      const q = field.value.trim();
      const enabled2 = q.length >= (options.minLength ?? 1);
      list.setAttribute("aria-busy", String(enabled2));
      status.hidden = false;
      status.textContent = enabled2 ? "Searching\u2026" : "Type to search";
      if (!enabled2)
        return;
      cancel = runSearch(q, options.debounce ?? 240, options.search, ({ items, failed }) => {
        list.setAttribute("aria-busy", "false");
        status.hidden = !!items.length;
        status.textContent = failed ? "Search failed" : items.length ? "" : "No matches";
        if (failed) {
          const retry = document.createElement("button");
          retry.type = "button";
          retry.className = "ply-btn";
          retry.textContent = "Retry";
          retry.onclick = () => {
            field.focus();
            change();
          };
          list.append(retry);
        }
        for (const item of items) {
          const option = document.createElement("button");
          option.type = "button";
          option.className = "ply-search-result";
          option.setAttribute("aria-label", options.label(item));
          option.append(options.render?.(item) ?? options.label(item));
          option.onclick = () => {
            options.onSelect?.(item);
            emit2(el, "select", item);
          };
          list.append(option);
        }
      });
    };
    field.addEventListener("input", change, { signal });
    el.addEventListener("keydown", (e) => {
      if (e.isComposing)
        return;
      const buttons = Array.from(list.querySelectorAll("button")), i = buttons.indexOf(document.activeElement);
      if (e.key === "Escape" && i >= 0) {
        e.preventDefault();
        e.stopPropagation();
        field.focus();
        return;
      }
      if (e.key === "Enter" && e.target === field && buttons.length) {
        e.preventDefault();
        buttons[0].click();
        return;
      }
      if (!buttons.length || !["ArrowDown", "ArrowUp"].includes(e.key))
        return;
      e.preventDefault();
      const next = i + (e.key === "ArrowDown" ? 1 : -1);
      (next < 0 || next >= buttons.length ? field : buttons[next]).focus();
    }, { signal });
    change();
    return part(el, "ply-picker", () => () => {
      cancel();
      life.abort();
      list.remove();
      status.remove();
    });
  }
  function NavigationRail(el) {
    return part(el, "ply-navigation", () => {
      const select = (e) => {
        const target = e.target.closest("[data-destination]");
        if (!target || target.matches(":disabled"))
          return;
        el.querySelectorAll("[data-destination]").forEach((btn) => btn.removeAttribute("aria-current"));
        target.setAttribute("aria-current", "page");
        emit2(el, "navigate", target.dataset.destination);
      };
      el.addEventListener("click", select);
      return () => el.removeEventListener("click", select);
    });
  }
  function SelectionBoard(el) {
    return part(el, "ply-selection-board", () => {
      const sync = () => {
        const selected = [];
        const totals = Array.from(el.querySelectorAll("[data-selection-group]"), (group) => {
          let total = 0;
          for (const input of group.querySelectorAll("input[type=checkbox]:checked")) {
            total += num(input.dataset.amount) ?? 0;
            selected.push(input.value);
          }
          const out = group.querySelector("output");
          if (out)
            out.value = String(+total.toFixed(Math.max(0, Math.min(12, num(el.dataset.precision) ?? 2))));
          return total;
        });
        emit2(el, "selection", { selected, totals });
      };
      sync();
      el.addEventListener("change", sync);
      return () => el.removeEventListener("change", sync);
    });
  }
  function Avatar(el) {
    return part(el, "ply-avatar", () => {
      const img = el.querySelector("img"), wasHidden = img?.hidden, fallback = document.createElement("span");
      fallback.textContent = initials(el.dataset.plyAvatar ?? "");
      el.append(fallback);
      const update = () => {
        fallback.hidden = !!img?.naturalWidth;
        if (img)
          img.hidden = !fallback.hidden;
      };
      update();
      img?.addEventListener("load", update);
      img?.addEventListener("error", update);
      return () => {
        fallback.remove();
        img?.removeEventListener("load", update);
        img?.removeEventListener("error", update);
        if (img)
          img.hidden = !!wasHidden;
      };
    });
  }
  function Entity(el) {
    return part(el, "ply-entity");
  }
  var bindings = {
    "filter-bar": FilterBar,
    sort: SortMenu,
    "active-filters": ActiveFilters,
    shelf: ResponsiveShelf,
    grouped: GroupedList,
    selection: SelectionToolbar,
    collection: CollectionView,
    "async-boundary": AsyncBoundary,
    shell: AppShell,
    "header-search": HeaderSearch,
    detail: DetailPane,
    toolbar: AdaptiveToolbar,
    stack: SurfaceStack,
    actions: ActionBar,
    "dock-group": DockGroup,
    overlay: OverlayAction,
    "context-pill": ContextPill,
    viewport: AppViewport,
    dock: FloatingDock,
    adaptive: AdaptiveLayout,
    grid: FitGrid,
    artwork: ArtworkCard,
    scroll: ScrollArea,
    composer: Composer,
    rail: NavigationRail,
    board: SelectionBoard,
    avatar: Avatar,
    entity: Entity
  };
  var mounted = /* @__PURE__ */ new WeakMap();
  function mountExperience(root = document) {
    mounted.get(root)?.();
    const attrs = Object.keys(bindings).map((k) => "data-ply-" + k), selector = attrs.map((a) => "[" + a + "]").join(",");
    const active2 = /* @__PURE__ */ new Map();
    function release(el) {
      active2.get(el)?.();
      active2.delete(el);
    }
    function bind(el) {
      if (active2.has(el) || !root.contains(el))
        return;
      const keys = Object.keys(bindings).filter((k) => el.hasAttribute("data-ply-" + k));
      if (!keys.length)
        return;
      const clean = keys.map((k) => bindings[k](el));
      active2.set(el, () => clean.reverse().forEach((f) => f()));
    }
    function scan(node) {
      if (node instanceof HTMLElement && node.matches(selector))
        bind(node);
      node.querySelectorAll(selector).forEach(bind);
    }
    scan(root);
    const observer = new MutationObserver((records) => {
      const refresh = /* @__PURE__ */ new Set();
      let removed = false;
      for (const r of records) {
        if (r.type === "attributes") {
          const el = r.target;
          if (r.attributeName !== "data-count" || el.hasAttribute("data-ply-grid"))
            refresh.add(el);
        } else {
          removed ||= !!r.removedNodes.length;
          for (const child of r.addedNodes)
            if (child instanceof HTMLElement)
              scan(child);
        }
      }
      if (removed) {
        for (const el of active2.keys())
          if (!root.contains(el))
            release(el);
      }
      for (const el of refresh) {
        release(el);
        bind(el);
      }
    });
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: [
        ...attrs,
        "data-ratio",
        "data-fit",
        "data-count",
        "data-gap",
        "data-min-tile-width",
        "data-max-tile-width",
        "data-ramp",
        "data-glow",
        "data-image-fit",
        "data-fallback",
        "data-precision",
        "data-embedded"
      ]
    });
    const dispose = () => {
      observer.disconnect();
      for (const el of active2.keys())
        release(el);
      if (mounted.get(root) === dispose)
        mounted.delete(root);
    };
    mounted.set(root, dispose);
    return dispose;
  }

  // dist/chart-core.js
  var clamp = (v) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  function radarGeometry({ values, max, compact, levels = 4 }) {
    const n = values.length, radius = compact ? 152 : 115;
    function xy(i, r) {
      const angle = i * 2 * Math.PI / n;
      return [190 + Math.sin(angle) * r, 160 - Math.cos(angle) * r];
    }
    function points(level) {
      return values.map((v, i) => xy(i, radius * (level ?? clamp(v / max))).join(",")).join(" ");
    }
    return {
      n,
      radius,
      xy,
      points,
      levels,
      viewBox: compact ? "30 0 320 320" : "0 0 380 320"
    };
  }
  function profileData({ values, labels, max, precision = 1 }) {
    if (!Number.isFinite(max) || max <= 0 || values.length !== labels.length || !Number.isInteger(precision) || precision < 0 || precision > 6)
      throw new RangeError("Check the profile scale, precision and labels.");
    const rows = labels.map((label, i) => {
      const value = values[i];
      if (value == null || !Number.isFinite(value))
        return { label };
      if (value < 0 || value > max)
        throw new RangeError("Value outside profile scale.");
      return { label, value, max, precision };
    });
    const complete = rows.length >= 3 && rows.every((row) => row.value != null);
    return { rows, points: complete ? rows.map((row) => row.value) : null };
  }

  // dist/chart-dom.js
  function svg(name, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs))
      el.setAttribute(key, String(value));
    return el;
  }
  function RadarChart(options) {
    const { labels, values, label, compact, color, vertex: vertex2, className } = options;
    const { xy, points, radius, n, levels, viewBox } = radarGeometry(options);
    if (n < 3 || !(options.max > 0)) {
      const el = document.createElement("span");
      el.textContent = label + " \xB7 Insufficient data";
      return el;
    }
    const description = values.map((v, i) => (labels?.[i] ? labels[i] + " " : "") + v).join(", ");
    const chart = svg("svg", {
      viewBox,
      role: "img",
      "aria-label": label + " \xB7 " + description,
      class: "ply-chart ply-radar " + (className ?? "")
    });
    if (color)
      chart.style.color = color;
    const grid = svg("g", { stroke: "var(--ply-line)", fill: "none" });
    for (let i = 1; i <= levels; i++)
      grid.append(svg("polygon", { points: points(i / levels) }));
    chart.append(grid);
    for (let i = 0; i < n; i++) {
      const [x2, y2] = xy(i, radius);
      grid.append(svg("line", { x1: 190, y1: 160, x2, y2 }));
      if (!compact && labels?.[i]) {
        const [x, y] = xy(i, radius + 15);
        const text = svg("text", {
          x,
          y,
          dy: ".34em",
          "text-anchor": Math.abs(x - 190) < 1 ? "middle" : x < 190 ? "end" : "start"
        });
        text.textContent = labels[i];
        chart.append(text);
      }
    }
    chart.append(svg("polygon", {
      points: points(),
      stroke: "currentColor",
      fill: "currentColor",
      "fill-opacity": ".19",
      "stroke-width": compact ? 4 : 2,
      "stroke-linejoin": "round"
    }));
    values.forEach((v, i) => {
      const [cx, cy] = xy(i, radius * clamp(v / options.max));
      chart.append(svg("circle", {
        cx,
        cy,
        r: compact ? 3.4 : 2.3,
        fill: vertex2 ?? "currentColor"
      }));
    });
    return chart;
  }
  function Meter({ label, value, max = 100, precision = 0 }) {
    const row = document.createElement("div"), caption = document.createElement("span"), track = document.createElement("i"), fill = document.createElement("b"), out = document.createElement("span");
    const ratio = clamp(value / max);
    row.className = "ply-meter";
    row.setAttribute("role", "meter");
    row.setAttribute("aria-label", label);
    row.setAttribute("aria-valuemin", "0");
    row.setAttribute("aria-valuemax", String(max));
    row.setAttribute("aria-valuenow", String(ratio * max));
    caption.textContent = label;
    out.textContent = value.toFixed(precision);
    fill.style.transform = "scaleX(" + ratio + ")";
    track.append(fill);
    row.append(caption, track, out);
    return row;
  }
  function ProfileChart(options) {
    const { rows, points } = profileData(options);
    const group = document.createElement("div");
    group.className = "ply-profile";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", options.label);
    if (points)
      group.append(RadarChart({ ...options, values: points }));
    const list = document.createElement("div");
    for (const row of rows) {
      if (row.value == null) {
        const gap = document.createElement("span");
        gap.textContent = row.label + " \xB7 Not recorded";
        list.append(gap);
      } else
        list.append(Meter({ ...row, value: row.value }));
    }
    group.append(list);
    return group;
  }

  // dist/index.js
  function mount(root = document) {
    const a = core(root), b = extended(root), c = mountExperience(root);
    return () => {
      c();
      b();
      a();
    };
  }
  return __toCommonJS(index_exports);
})();
