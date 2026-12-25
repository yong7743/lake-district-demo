import {
  APP_DESIGN_STYLE_ID,
  COLOR_MODE_CHANGE_EVENT,
  CoreController,
  NO_APP_VIEW,
  PageKeptError,
  ReactPage,
  __publicField,
  announceAppRuntimeStartFailed,
  appThemeKey,
  applyAppDesign,
  applyAppLogo,
  applyAppTheme,
  classifyStartupAccessError,
  defaultOf,
  initView,
  isAnonymousColdStart,
  isAppArtifact,
  isManagedPreviewLocation,
  isReactPage,
  readApp,
  readMapSources,
  readPreviewSessionView,
  readViewerMode,
  resolveColorMode,
  runtimeText,
  wait
} from "./shared.js";

// src/frame/boot-watch.ts
var BOOT_WATCH_DELAY_MS = 1e4;
function createBootWatch() {
  let current = "loading the page";
  const timer = setTimeout(() => {
    console.warn(
      `The app runtime has not started after ${BOOT_WATCH_DELAY_MS / 1e3}s. Waiting on: ${current}.`
    );
  }, BOOT_WATCH_DELAY_MS);
  return {
    enter: (step) => {
      current = step;
    },
    finish: () => clearTimeout(timer)
  };
}

// src/frame/page/page.ts
var ROOT_ID = "app-page-root";
var AppPage = class {
  constructor() {
    __publicField(this, "root", null);
    __publicField(this, "react", new ReactPage());
    __publicField(this, "host", null);
    __publicField(this, "states", []);
  }
  loadPageModule() {
    return this.react.load("start");
  }
  /** Puts the layout on the page with its map, and resolves when the map has a view. */
  async openView(map, initialView, loadModule) {
    var _a, _b;
    document.body.classList.add("app-html");
    await ((_a = map.load) == null ? void 0 : _a.call(map));
    this.root = document.createElement("div");
    this.root.id = ROOT_ID;
    (_b = document.getElementById("app-error")) == null ? void 0 : _b.before(this.root);
    this.react.initialView = await readViewProperties(initialView, loadModule);
    return NO_APP_VIEW;
  }
  async start(host) {
    this.host = host;
    host.diagnostics.onError((record, error) => this.recordError(record, error));
    this.states = [{ kind: "custom", id: "App", status: "active" }];
    await this.react.apply(this.root, host, "start");
    this.followTheme();
    if (isAnonymousColdStart()) {
      await Promise.all([
        wait(350),
        readMapSources(
          host.map,
          [],
          (id, title, error) => this.react.layerError(host, id, title, error)
        )
      ]);
      await this.react.waitForQueries(5e3);
    } else if (isManagedPreviewLocation(window.location)) {
      void this.react.observeLayerErrors(host).catch((error) => {
        console.warn("Could not observe Preview layer errors.", error);
      });
    }
  }
  /**
   * Shows the files as they are now. `generation` gives them new URLs, because the browser runs a
   * module of one URL only once. What does not work is reported and stays on the page.
   */
  async apply(generation) {
    const host = this.host;
    if (!host) throw new Error("The App is still starting.");
    const previous = this.states;
    try {
      this.states = [{ kind: "custom", id: "App", status: "active" }];
      host.diagnostics.forget("App");
      await this.react.apply(this.root, host, generation);
      return {
        layout: this.describeLayout(),
        problems: host.diagnostics.errorsOf("App").slice(-5).map(({ message }) => ({ message })),
        warnings: this.react.inspect()
      };
    } catch (error) {
      this.states = previous;
      throw new PageKeptError(
        `${error instanceof Error ? error.message : String(error)} The page still shows the earlier version.`
      );
    }
  }
  /** The state of each component, as the start check reads it. */
  startReport() {
    if (this.host) {
      const errors = this.host.diagnostics.errorsOf("App");
      if (errors.length)
        return errors.map(({ message }) => {
          var _a;
          return {
            id: "App",
            status: "error",
            error: message,
            failureKind: (_a = this.states[0]) == null ? void 0 : _a.failureKind
          };
        });
    }
    return this.states.map(({ id, status, error, failureKind }) => ({
      id,
      status,
      ...error ? { error } : {},
      ...failureKind ? { failureKind } : {}
    }));
  }
  inspect() {
    var _a;
    const diagnostics = (_a = this.host) == null ? void 0 : _a.diagnostics;
    return {
      problems: diagnostics == null ? void 0 : diagnostics.errorsOf("App").slice(-5).map(({ message }) => message),
      warnings: this.react.inspect(),
      components: this.states.map((state) => ({ ...state })),
      layout: this.describeLayout()
    };
  }
  element() {
    var _a;
    return (_a = this.react.currentMap) != null ? _a : null;
  }
  get reactBuild() {
    return this.react.build;
  }
  /** The element of a custom component. */
  componentElement(id) {
    return id === "App" ? this.react.element : null;
  }
  rootElement() {
    return this.root;
  }
  /** Authentication can explain startup only when it accounts for every failure. */
  classifyFailure(state, error) {
    var _a;
    const kind = (state.status === "active" || state.failureKind) && isAnonymousColdStart() ? classifyStartupAccessError(error, (_a = this.host) == null ? void 0 : _a.portalUrl) : void 0;
    if (kind) {
      if (state.failureKind !== "portal-item-access-denied") state.failureKind = kind;
    } else {
      delete state.failureKind;
    }
  }
  /** A running component reported an error: its state says so until it mounts again. */
  recordError(record, error) {
    var _a;
    const state = this.states.find(({ id }) => id === record.componentId);
    if (!state || state.status === "failed") return;
    this.classifyFailure(state, error);
    state.status = "error";
    state.error = record.message;
    if (record.console.length) state.console = record.console;
    else delete state.console;
    if (record.location) state.location = record.location;
    else delete state.location;
    state.errorCount = ((_a = state.errorCount) != null ? _a : 0) + 1;
  }
  followTheme() {
    let scheduled = false;
    const read = () => {
      var _a, _b;
      return [
        document.body.classList.contains("calcite-mode-dark") ? "dark" : "light",
        (_b = (_a = document.getElementById(APP_DESIGN_STYLE_ID)) == null ? void 0 : _a.textContent) != null ? _b : ""
      ].join("\n");
    };
    let shown = read();
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        const now = read();
        if (now === shown) return;
        shown = now;
        document.dispatchEvent(new CustomEvent(COLOR_MODE_CHANGE_EVENT));
      }, 100);
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    const design = document.getElementById(APP_DESIGN_STYLE_ID);
    if (design) observer.observe(design, { childList: true, characterData: true, subtree: true });
  }
  describeLayout() {
    var _a, _b;
    const page = document.documentElement;
    const lines = [`page: ${page.clientWidth} × ${page.clientHeight}`];
    const elements = [
      ...(_b = (_a = this.root) == null ? void 0 : _a.querySelectorAll("arcgis-map,arcgis-scene")) != null ? _b : [],
      ...this.states.map(({ id }) => {
        var _a2;
        return (_a2 = this.root) == null ? void 0 : _a2.querySelector(`#${CSS.escape(id)}`);
      })
    ];
    for (const element of elements) {
      if (!element) continue;
      const id = element.id || element.localName;
      const box = element.getBoundingClientRect();
      const { display } = getComputedStyle(element);
      const hidden = box.width === 0 || box.height === 0 || display === "none";
      lines.push(
        hidden ? `${id}: not visible` : `${id}: left ${Math.round(box.left)}, top ${Math.round(box.top)}, ${Math.round(box.width)} × ${Math.round(box.height)}`
      );
    }
    return lines;
  }
};
async function readViewProperties(view, loadModule) {
  const classes = {
    extent: "esri/geometry/Extent",
    center: "esri/geometry/Point",
    camera: "esri/Camera"
  };
  const properties = {};
  for (const [name, value] of Object.entries(view)) {
    const moduleId = classes[name];
    if (!moduleId) {
      properties[name] = value;
      continue;
    }
    const Class = defaultOf(await loadModule(moduleId));
    properties[name] = new Class(value);
  }
  return properties;
}

// src/frame/main.ts
var currentStep = "loading the page";
var startupPortalUrl;
function publishStatus(status) {
  window.__novaRuntimeStatus = Object.freeze({
    ...status,
    ...isAnonymousColdStart() ? { anonymousDiagnostics: true } : {}
  });
}
function fail(error) {
  const message = error instanceof Error ? error.message : String(error);
  const failureKind = isAnonymousColdStart() ? classifyStartupAccessError(error, startupPortalUrl) : void 0;
  publishStatus({
    state: "failed",
    step: currentStep,
    error: message,
    ...failureKind ? { failureKind } : {}
  });
  announceAppRuntimeStartFailed(message);
  const node = document.getElementById("app-error");
  if (node) {
    node.hidden = false;
    node.textContent = runtimeText("appLoadError", { message });
  }
}
async function boot() {
  Error.stackTraceLimit = 50;
  const bootWatch = createBootWatch();
  const watch = {
    enter(step) {
      currentStep = step;
      bootWatch.enter(step);
      publishStatus({ state: "starting", step });
    }
  };
  publishStatus({ state: "starting", step: currentStep });
  try {
    await start(watch);
  } finally {
    bootWatch.finish();
  }
}
async function readBoot() {
  var _a, _b;
  const boot2 = await ((_a = window.__novaBoot) == null ? void 0 : _a.catch(() => void 0));
  if (boot2 == null ? void 0 : boot2.app) return boot2;
  const { app, colorMode } = await readApp();
  return {
    appearance: {},
    ...boot2,
    colorMode,
    mode: (_b = readViewerMode(appThemeKey(app), colorMode)) != null ? _b : resolveColorMode(colorMode),
    app
  };
}
async function start(watch) {
  var _a;
  watch.enter("reading the app document");
  const boot2 = await readBoot();
  const config = boot2.app;
  if (!isAppArtifact(config)) {
    throw new Error("app.json is missing the required app document fields.");
  }
  startupPortalUrl = config.nova.origin.portalUrl;
  document.body.classList.toggle("app-map-presentation", config.nova.presentationMode === "map");
  watch.enter("reading the map document");
  const mapResponse = await fetch(config.map.path, { cache: "no-store" });
  if (!mapResponse.ok) {
    throw new Error(`${config.map.path} returned HTTP ${mapResponse.status}.`);
  }
  const mapDocument = await mapResponse.json();
  document.body.toggleAttribute(
    "data-nova-map-canvas-fallback",
    config.map.type === "webmap" && mapDocument.background == null
  );
  applyAppDesign(boot2.appearance.tokens);
  applyAppTheme(boot2.mode);
  applyAppLogo((_a = boot2.appearance.logo) != null ? _a : null);
  document.title = config.item.title;
  const page = isReactPage(config) ? new AppPage() : null;
  watch.enter("initializing the map view");
  const [resources] = await Promise.all([
    initView(config, mapDocument, readPreviewSessionView(), page),
    page == null ? void 0 : page.loadPageModule()
  ]);
  const args = [
    config,
    resources,
    page,
    boot2.colorMode
  ];
  watch.enter("starting the app runtime");
  let controller;
  if (isManagedPreviewLocation(window.location)) {
    const preview = await import("./authoring/preview.js");
    controller = await preview.startPreview(args);
  } else {
    controller = new CoreController(...args);
    await controller.start();
  }
  publishStatus({ state: "ready", components: controller.componentStartReport() });
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void boot().catch(fail), { once: true });
} else {
  void boot().catch(fail);
}
