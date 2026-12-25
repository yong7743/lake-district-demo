var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// ../nova-types/src/common/app-version.ts
var APP_VERSION = "1.0";
var APP_FRAMEWORK = "react";
var NOVA_ARCGIS_JS_VERSION = "5.2.4";
function compareAppVersions(left, right) {
  const [leftMajor, leftMinor] = left.split(".");
  const [rightMajor, rightMinor] = right.split(".");
  return Number(leftMajor) - Number(rightMajor) || Number(leftMinor) - Number(rightMinor);
}
function isReactApp(app) {
  return (app == null ? void 0 : app.framework) === APP_FRAMEWORK && typeof app.version === "string" && /^[1-9]\d*\.(?:0|[1-9]\d*)$/u.test(app.version);
}
function isUpgradableAppVersion(version) {
  return typeof version === "string" && /^0\.[3-7]$/u.test(version);
}

// src/protocol/app-version.ts
function isReactPage(artifact) {
  return isReactApp(artifact) && artifact.nova.presentationMode === "app";
}
function appVersionStanding(app) {
  if (isReactApp(app))
    return compareAppVersions(String(app == null ? void 0 : app.version), APP_VERSION) > 0 ? "newer" : "current";
  const value = app == null ? void 0 : app.version;
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u.test(value)) {
    return "unknown";
  }
  if (app && app.framework === void 0 && (isUpgradableAppVersion(value) || value === "1.0" || isTrialApp(app)))
    return "older";
  if (compareAppVersions(value, APP_VERSION) > 0) return "newer";
  return "unknown";
}
function isTrialApp(app) {
  return app.framework === void 0 && typeof app.version === "string" && /^2\.0$/u.test(app.version);
}
function isReadableAppVersion(value) {
  const standing = appVersionStanding(value);
  return isReactApp(value) || standing === "older";
}
function isLegacyApp(artifact) {
  return isUpgradableAppVersion(artifact == null ? void 0 : artifact.version);
}

// src/frame/artifact.ts
function isAppArtifact(value) {
  var _a;
  return typeof value === "object" && value !== null && isReadableAppVersion(value) && value.kind === "app" && typeof ((_a = value.item) == null ? void 0 : _a.title) === "string" && typeof value.app === "object" && isMapReference(value.map);
}
function isScene(config) {
  return config.map.type === "webscene";
}
function isMapReference(value) {
  return typeof value === "object" && value !== null && (value.type === "webmap" && value.path === "./map.json" || value.type === "webscene" && value.path === "./scene.json");
}

// src/frame/log.ts
var LOG = "[nova-app]";
function describe(detail) {
  if (detail === void 0) {
    return "";
  }
  try {
    return typeof detail === "string" ? detail : JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}
function reportError(step, error) {
  const source = error != null ? error : {};
  const message = source.message ? source.message : String(error);
  const name = source.name ? source.name : "Error";
  const details = source.details ? describe(source.details) : "";
  try {
    console.error(
      LOG + " " + step + " :: " + name + ": " + message + (details ? " :: " + details : "")
    );
  } catch {
  }
}

// src/frame/auth.ts
var assistantAuth = /* @__PURE__ */ new Map();
function getAssistantRuntimeAuth(portalUrl, url) {
  const root = portalRootUrl(portalUrl);
  const auth = assistantAuth.get(root);
  if (!auth || auth.expiresAt !== void 0 && auth.expiresAt <= Date.now()) return void 0;
  if (url !== void 0 && !isPortalRestRequest(new URL(url), new URL(`${root}/sharing/rest`))) {
    return void 0;
  }
  return auth;
}
function isPortalRestRequest(request2, portal) {
  return request2.origin === portal.origin && (request2.pathname === portal.pathname || request2.pathname.startsWith(`${portal.pathname}/`));
}
function getRuntimeAuth() {
  const auth = window.__novaAuth;
  if (!auth || !auth.token || !auth.portalUrl) {
    return null;
  }
  if (auth.expiresAt && auth.expiresAt <= Date.now()) {
    return null;
  }
  return auth;
}
function observeAppRequests(config, report) {
  var _a;
  const interceptors = (_a = config == null ? void 0 : config.request) == null ? void 0 : _a.interceptors;
  if (!interceptors) return;
  const calls = /* @__PURE__ */ new WeakMap();
  const observer = {
    urls: /^https?:\/\//iu,
    before({ requestOptions }) {
      const stack = new Error().stack;
      if (requestOptions && (stack == null ? void 0 : stack.includes("/dist/app.js"))) calls.set(requestOptions, stack);
    },
    error(error) {
      var _a2;
      if ((error == null ? void 0 : error.name) === "AbortError") return;
      const options = (_a2 = error == null ? void 0 : error.details) == null ? void 0 : _a2.requestOptions;
      const stack = options && calls.get(options);
      if (stack) report(error, stack);
    }
  };
  for (const interceptor of interceptors) {
    const { before, error } = interceptor;
    interceptor.before = function(params) {
      observer.before(params);
      return before == null ? void 0 : before.call(this, params);
    };
    interceptor.error = function(reason) {
      observer.error(reason);
      return error == null ? void 0 : error.call(this, reason);
    };
  }
  interceptors.push(observer);
}
function isAnonymousColdStart() {
  return window.parent === window && window.location.protocol === "arcgis-nova:" && window.location.host === "preview" && window.__novaColdStart === true;
}
function classifyStartupAccessError(error, sourcePortalUrl) {
  var _a;
  const itemFailure = typeof error === "object" && error !== null ? portalItemLoadErrors.get(error) : void 0;
  error = (_a = itemFailure == null ? void 0 : itemFailure.error) != null ? _a : error;
  if (!error || typeof error !== "object" || !("name" in error)) return void 0;
  if (error.name === "identity-manager:not-authenticated") return "authentication-required";
  if (error.name !== "request:server" || !("details" in error)) return void 0;
  const { details } = error;
  if (!details || typeof details !== "object") return void 0;
  if ("httpStatus" in details && details.httpStatus === 401) return "authentication-required";
  const code = "raw" in details && details.raw && typeof details.raw === "object" && "code" in details.raw ? details.raw.code : void 0;
  if (code === 498 || code === 499) return "authentication-required";
  if (!sourcePortalUrl || !("httpStatus" in details) || !("url" in details) || typeof details.url !== "string")
    return void 0;
  const portal = URL.parse(`${portalRootUrl(sourcePortalUrl)}/sharing/rest`);
  const request2 = URL.parse(details.url);
  if (!portal || !request2 || portal.protocol !== "https:" && portal.protocol !== "http:" || portal.username || portal.password || portal.search || portal.hash || !isPortalRestRequest(request2, portal))
    return void 0;
  if (details.httpStatus === 498) return "authentication-required";
  if (itemFailure && details.httpStatus === 403 && code === 403 && request2.pathname === `${portal.pathname}/content/items/${itemFailure.itemId}`)
    return "portal-item-access-denied";
  return void 0;
}
var observedFeatureLayerPrototypes = /* @__PURE__ */ new WeakSet();
var portalItemLoadErrors = /* @__PURE__ */ new WeakMap();
function observeAnonymousFeatureLayerLoads(module) {
  const { prototype } = module;
  if (observedFeatureLayerPrototypes.has(prototype)) return;
  const load = prototype.load;
  prototype.load = function(...args) {
    const item = this.portalItem;
    const itemId = item == null ? void 0 : item.id;
    const result = load.apply(this, args);
    if (item && itemId && !this.url) {
      void this.when(void 0, (error) => {
        if (error === this.loadError && typeof error === "object" && error !== null && "name" in error && error.name === "feature-layer:missing-url-or-source" && item.loadError) {
          portalItemLoadErrors.set(error, { error: item.loadError, itemId });
        }
      });
    }
    return result;
  };
  observedFeatureLayerPrototypes.add(prototype);
}
var enterpriseInterceptorOrigin = null;
var enterpriseToken = null;
var ONLINE_SERVICES = /^https:\/\/(?:[a-z0-9-]+\.)+arcgis\.com\/(?:[^?#]*\/)?rest\/services\//iu;
function registerRuntimeAuth(IdentityManager, esriConfig, sourcePortalUrl) {
  var _a, _b, _c;
  const auth = getRuntimeAuth();
  const authWindow = window;
  assistantAuth.clear();
  for (const entry of (_a = authWindow.__novaAssistantAuth) != null ? _a : []) {
    assistantAuth.set(portalRootUrl(entry.portalUrl), entry);
  }
  delete authWindow.__novaAssistantAuth;
  delete authWindow.__novaAuth;
  const manager = IdentityManager;
  const config = esriConfig;
  if (config) {
    delete config.apiKey;
    const keys = config.apiKeys;
    const owned = (_b = keys == null ? void 0 : keys.scopes) == null ? void 0 : _b.find((scope) => scope.urls === ONLINE_SERVICES);
    if (keys && owned) {
      keys.scopes = (_c = keys.scopes) == null ? void 0 : _c.filter((scope) => scope !== owned);
      if (keys.basemapStyles === owned.token) delete keys.basemapStyles;
    }
  }
  if (isAnonymousColdStart()) {
    if (config == null ? void 0 : config.request) config.request.useIdentity = false;
    if (config && sourcePortalUrl) config.portalUrl = portalRootUrl(sourcePortalUrl);
    return config == null ? void 0 : config.portalUrl;
  }
  if (!manager || typeof manager.registerToken !== "function" || !config || !auth) {
    return void 0;
  }
  const portalUrl = applyRuntimeAuth(manager, config, auth);
  if (portalUrl) {
    installRuntimeAuthUpdate(manager, config, portalUrl);
  }
  return portalUrl;
}
function applyRuntimeAuth(manager, config, auth) {
  var _a, _b;
  try {
    const portalUrl = portalRootUrl(auth.portalUrl);
    config.portalUrl = portalUrl;
    manager.registerToken({
      server: `${portalUrl}/sharing/rest`,
      token: auth.token,
      expires: auth.expiresAt || void 0,
      userId: auth.username || void 0,
      ssl: true
    });
    if (isArcGisOnlinePortal(portalUrl)) {
      const keys = (_a = config.apiKeys) != null ? _a : config.apiKeys = {};
      keys.basemapStyles = auth.token;
      const scopes = (_b = keys.scopes) != null ? _b : keys.scopes = [];
      const existing = scopes.find((scope) => scope.urls === ONLINE_SERVICES);
      if (existing) existing.token = auth.token;
      else scopes.push({ urls: ONLINE_SERVICES, token: auth.token });
    } else {
      enterpriseToken = auth.token;
      installEnterpriseInterceptor(config, portalUrl);
    }
    return portalUrl;
  } catch (error) {
    reportError("preview auth registration failed for " + auth.portalUrl, error);
    return void 0;
  }
}
function installRuntimeAuthUpdate(manager, config, registeredPortalUrl) {
  window.__novaApplyAuth = (next) => {
    if (!(next == null ? void 0 : next.token) || !next.portalUrl || portalRootUrl(next.portalUrl) !== registeredPortalUrl) {
      return false;
    }
    return applyRuntimeAuth(manager, config, {
      token: next.token,
      portalUrl: next.portalUrl,
      ...next.expiresAt ? { expiresAt: next.expiresAt } : {},
      ...next.username ? { username: next.username } : {}
    }) !== void 0;
  };
}
function portalRootUrl(value) {
  return value.trim().replace(/\/sharing\/rest\/?$/iu, "").replace(/\/+$/u, "");
}
function isArcGisOnlinePortal(value) {
  const host = new URL(value).hostname.toLowerCase();
  return host === "arcgis.com" || host.endsWith(".arcgis.com");
}
function installEnterpriseInterceptor(config, portalUrl) {
  var _a;
  const origin = new URL(portalUrl).origin;
  if (enterpriseInterceptorOrigin === origin) {
    return;
  }
  const interceptors = (_a = config.request) == null ? void 0 : _a.interceptors;
  if (!interceptors) {
    return;
  }
  const escapedOrigin = origin.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  interceptors.push({
    urls: new RegExp(`^${escapedOrigin}/`, "u"),
    before(params) {
      var _a2, _b, _c, _d, _e;
      (_a2 = params.requestOptions) != null ? _a2 : params.requestOptions = {};
      (_c = (_b = params.requestOptions).query) != null ? _c : _b.query = {};
      if (enterpriseToken) {
        (_e = (_d = params.requestOptions.query).token) != null ? _e : _d.token = enterpriseToken;
      }
    }
  });
  enterpriseInterceptorOrigin = origin;
}

// ../nova-types/src/common/message-catalog.ts
function resolveCatalogLocale(requested, catalogs) {
  if (requested && Object.hasOwn(catalogs, requested)) return requested;
  if (requested == null ? void 0 : requested.trim()) {
    try {
      const { baseName, language } = new Intl.Locale(requested.trim());
      if (Object.hasOwn(catalogs, baseName)) return baseName;
      if (Object.hasOwn(catalogs, language)) return language;
    } catch {
    }
  }
  return "en-US";
}
function interpolateMessage(template, parameters) {
  return template.replace(
    /\{([^{}]+)\}/gu,
    (placeholder, name) => Object.hasOwn(parameters, name) ? String(parameters[name]) : placeholder
  );
}

// src/frame/message-format.ts
function formatMessage(catalogs, key, parameters = {}) {
  var _a;
  const locale = resolveCatalogLocale(document.documentElement.lang, catalogs);
  return interpolateMessage((_a = catalogs[locale][key]) != null ? _a : catalogs["en-US"][key], parameters);
}

// src/frame/locales/en-US.ts
var EN_US_MESSAGES = {
  back: "Back",
  pageFailed: "The page stopped working. Reload to try again.",
  narrowMainMap: "The main map is only {mapWidth}px wide between two panels on a {pageWidth}px page.",
  componentFailed: "This part of the page could not load.",
  embeddedPageBlocked: "An embedded page needs a title and an HTTPS address on a different origin.",
  emptyGroup: "(none)",
  cancel: "Cancel",
  other: "Other",
  reading: "Reading…",
  mapReplacedContent: "Content cleared after the map was replaced. This block can be edited.",
  readAt: "Read {time}",
  staleError: "Stale — {message}",
  unavailableError: "Unavailable — {message}",
  targetValue: "Target {value}",
  changeFrom: "Change from {label}",
  noFeaturesMatch: "No features match.",
  clickedFeatureNotFound: "The query did not find the clicked feature.",
  thematicClassRange: "{lower} to {upper}",
  thematicClassRangeExclusive: "> {lower} to {upper}",
  thematicNoData: "No data or outside the mapped range",
  total: "Total",
  all: "All",
  appLoadError: "This app could not load: {message}",
  chatLoadError: "AI Chat could not load. Reload the app to try again.",
  chatNeedsMap: "AI Chat needs the map of this App on the page.",
  moduleLoaderUnavailable: "The ArcGIS module loader is unavailable.",
  collapsePanel: "Collapse {title}",
  collapseUntitledPanel: "Collapse panel",
  expandPanel: "Expand {title}",
  expandUntitledPanel: "Expand panel",
  pauseSteps: "Pause",
  playSteps: "Play through each step",
  rangeMaximum: "{label}, maximum",
  rangeMinimum: "{label}, minimum",
  stopTour: "Stop tour",
  tourPlaces: "Tour these places",
  noSavedPlaces: "This map has no saved bookmarks or slides.",
  noPlaces: "No features with a location match this source.",
  switchToDarkMode: "Switch to dark mode",
  switchToLightMode: "Switch to light mode"
};

// src/frame/locales/zh-CN.ts
var ZH_CN_MESSAGES = {
  narrowMainMap: "页面宽度为 {pageWidth}px，两个侧栏之间的主地图仅宽 {mapWidth}px。",
  emptyGroup: "(无)",
  cancel: "取消",
  other: "其他",
  reading: "正在读取…",
  mapReplacedContent: "地图已替换，内容已清空。可以编辑此区块。",
  readAt: "读取时间：{time}",
  staleError: "数据已过期：{message}",
  unavailableError: "不可用：{message}",
  targetValue: "目标值 {value}",
  changeFrom: "与{label}相比的变化",
  noFeaturesMatch: "没有匹配的要素。",
  clickedFeatureNotFound: "未查询到点击的要素。",
  total: "合计",
  all: "全部",
  appLoadError: "无法加载应用：{message}",
  chatLoadError: "无法加载 AI Chat。请重新加载应用后重试。",
  chatNeedsMap: "AI Chat 需要页面上有此应用的地图。",
  moduleLoaderUnavailable: "ArcGIS 模块加载器不可用。",
  collapsePanel: "收起{title}",
  collapseUntitledPanel: "收起面板",
  expandPanel: "展开{title}",
  expandUntitledPanel: "展开面板",
  pauseSteps: "暂停",
  playSteps: "逐步播放",
  rangeMaximum: "{label}，最大值",
  rangeMinimum: "{label}，最小值",
  stopTour: "停止导览",
  tourPlaces: "浏览这些地点",
  noSavedPlaces: "此地图没有保存的书签或幻灯片。",
  noPlaces: "没有符合此数据源且带位置信息的要素。",
  thematicClassRange: "{lower} 至 {upper}",
  thematicClassRangeExclusive: "高于 {lower} 至 {upper}",
  thematicNoData: "无数据或超出分级范围",
  back: "返回",
  switchToDarkMode: "切换到深色模式",
  switchToLightMode: "切换到浅色模式",
  pageFailed: "页面出错了。请重新加载页面后重试。",
  componentFailed: "无法加载页面的这一部分。",
  embeddedPageBlocked: "嵌入的网页需要标题和与应用不同源的 HTTPS 地址。"
};

// src/frame/runtime-message-catalog.ts
var RUNTIME_MESSAGES = {
  "en-US": EN_US_MESSAGES,
  "zh-CN": ZH_CN_MESSAGES,
  zh: ZH_CN_MESSAGES
};

// src/frame/runtime-messages.ts
function runtimeText(key, parameters = {}) {
  return formatMessage(RUNTIME_MESSAGES, key, parameters);
}

// src/agent/output/arcgis-cdn.ts
var ARCGIS_JS_ORIGIN = "https://js.arcgis.com";
var NOVA_ARCGIS_JS_BASE_URL = `${ARCGIS_JS_ORIGIN}/${NOVA_ARCGIS_JS_VERSION}/`;
var ARCGIS_JS_BASE_URL = NOVA_ARCGIS_JS_BASE_URL;

// src/protocol/app-design.ts
var DENSITY = { compact: [4, 8, 12], balanced: [8, 16, 24], editorial: [16, 32, 64] };
var CORNERS = { role: [8, 16], crisp: [2, 4], soft: [8, 12], rounded: [16, 24] };
function resolveAppSurface(tokens = {}) {
  var _a, _b, _c, _d;
  const style = { motion: "subtle", ...tokens.style };
  if (typeof style.density !== "string" || !Object.hasOwn(DENSITY, style.density))
    delete style.density;
  if (typeof style.corners !== "string" || !Object.hasOwn(CORNERS, style.corners))
    delete style.corners;
  if (!style.density && ((_a = tokens.spacing) == null ? void 0 : _a.gap) === void 0) style.density = "compact";
  if (!style.corners && tokens.radius === void 0) style.corners = "role";
  if (style.elevation) delete style.depth;
  else if (!style.depth) style.elevation = "glass";
  const gap = DENSITY[(_b = style.density) != null ? _b : "compact"][1];
  return {
    style,
    spacing: { gap, padding: gap, ...tokens.spacing },
    radius: (_d = tokens.radius) != null ? _d : CORNERS[(_c = style.corners) != null ? _c : "role"][1],
    overlay: { opacity: 0.54, blur: 8, ...tokens.overlay }
  };
}
var APP_ARCGIS_THEME_LINK_ID = "app-arcgis-theme";
var APP_DESIGN_STYLE_ID = "app-design-style";
var PALETTE_PROPERTIES = {
  background: "--calcite-color-background",
  surface: "--calcite-color-foreground-1",
  surfaceRaised: "--calcite-color-foreground-2",
  foreground: "--calcite-color-text-1",
  foregroundMuted: "--calcite-color-text-2",
  border: "--calcite-color-border-1",
  accent: "--calcite-color-brand",
  accentHover: "--calcite-color-brand-hover",
  accentActive: "--calcite-color-brand-press",
  accentLabel: "--calcite-color-text-inverse",
  success: "--calcite-color-status-success",
  warning: "--calcite-color-status-warning",
  danger: "--calcite-color-status-danger",
  info: "--calcite-color-status-info",
  chrome: "--app-chrome",
  chromeText: "--app-chrome-text",
  chromeAccent: "--app-chrome-accent"
};
var chromeDerived = (palette) => [
  ...palette.chromeText === void 0 ? ["--app-chrome-text: var(--calcite-color-text-inverse);"] : [],
  ...palette.chromeAccent === void 0 ? ["--app-chrome-accent: var(--app-chrome-text);"] : [],
  "--app-chrome-muted: color-mix(in srgb, var(--app-chrome-text) 76%, var(--app-chrome));",
  "--app-chrome-border: color-mix(in srgb, var(--app-chrome-text) 24%, var(--app-chrome));",
  "--app-header-figure: var(--app-chrome-accent);",
  "--app-header-link: var(--app-chrome-text);"
];
var FIGURE_MONO = '"Cascadia Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace';
function styleRules(style, typography, tokens) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  const root = [];
  const rules = [];
  const scoped = (selectors, declarations) => rules.push({
    selector: selectors.map((selector) => `:root[data-design] ${selector}`).join(",\n"),
    declarations
  });
  if (style.edges === "bold") {
    root.push("--app-edge-width: 2px;", "--app-border: var(--calcite-color-text-1);");
  } else if (style.edges === "none") {
    root.push("--app-edge-width: 0px;");
  }
  if (style.depth === "soft") {
    root.push(
      "--app-rest-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 14px 28px -18px rgb(0 0 0 / 0.28);"
    );
  }
  const spaces = style.density && DENSITY[style.density];
  if (spaces) {
    root.push(
      `--app-space-small: ${spaces[0]}px;`,
      `--app-gap: ${(_b = (_a = tokens.spacing) == null ? void 0 : _a.gap) != null ? _b : spaces[1]}px;`,
      `--app-gap-in-card: ${(_d = (_c = tokens.spacing) == null ? void 0 : _c.gap) != null ? _d : spaces[1]}px;`,
      `--app-space-group: ${spaces[2]}px;`,
      `--app-pad: ${(_f = (_e = tokens.spacing) == null ? void 0 : _e.padding) != null ? _f : spaces[1]}px;`,
      `--app-block-pad: ${((_g = tokens.spacing) == null ? void 0 : _g.padding) === void 0 || tokens.spacing.padding === spaces[1] ? spaces[1] : Math.min(tokens.spacing.padding, BLOCK_PADDING_LIMIT)}px;`
    );
  }
  const corners = style.corners && CORNERS[style.corners];
  if (corners) {
    const control = controlRadius((_h = tokens.radius) != null ? _h : corners[1], style.corners);
    root.push(
      `--app-card-corner: ${(_i = tokens.radius) != null ? _i : corners[1]}px;`,
      `--app-radius: ${(_j = tokens.radius) != null ? _j : corners[1]}px;`,
      `--app-control-radius: ${control}px;`,
      "--app-pill-radius: 9999px;",
      ...APP_CONTROL_CORNER_PROPERTIES.map((property) => `${property}: var(--app-control-radius);`)
    );
  }
  if (style.elevation || style.depth) {
    const shadow = style.elevation === "lines" || style.depth === "flat" ? "none" : "0 2px 8px rgb(0 0 0 / 0.12)";
    if (style.depth !== "soft" || style.elevation === "lines")
      root.push(`--app-rest-shadow: ${shadow};`);
    root.push(`--app-overlay-shadow: ${shadow};`);
    if (!style.edges) root.push("--app-edge-width: 1px;");
    if (style.elevation && style.elevation !== "glass")
      root.push(
        "--app-overlay: var(--app-surface);",
        "--app-overlay-opacity: 1;",
        "--app-overlay-blur: 0px;"
      );
  }
  if (style.figureTone === "accent") root.push("--app-figure-color: var(--app-accent);");
  if (root.length > 0) rules.push({ selector: ":root[data-design] body", declarations: root });
  if (style.figures === "display") {
    scoped(
      [".app-block-value"],
      [
        ...typography.displayFamily !== void 0 ? [`font-family: ${typography.displayFamily};`] : [],
        "font-size: max(2.25rem, calc(var(--app-heading-size, 0px) + 16px));",
        ...typography.titleWeight !== void 0 ? [`font-weight: ${typography.titleWeight};`] : [],
        "letter-spacing: -0.02em;",
        "line-height: 1.05;"
      ]
    );
  } else if (style.figures === "mono") {
    scoped(
      [".app-block-value", ".app-gauge-percent"],
      [`font-family: ${FIGURE_MONO};`, "letter-spacing: -0.02em;"]
    );
  }
  return rules;
}
var NEUTRAL_ROLES = [
  "background",
  "surface",
  "surfaceRaised",
  "foreground",
  "foregroundMuted",
  "border"
];
var DERIVED_NEUTRALS = [
  "--calcite-color-foreground-3: color-mix(in srgb, var(--calcite-color-foreground-2) 95%, var(--calcite-color-text-1));",
  "--calcite-color-text-3: color-mix(in srgb, var(--calcite-color-text-2) 85%, var(--calcite-color-foreground-1));",
  "--calcite-color-border-2: color-mix(in srgb, var(--calcite-color-border-1) 75%, var(--calcite-color-foreground-1));",
  "--calcite-color-border-3: color-mix(in srgb, var(--calcite-color-border-1) 50%, var(--calcite-color-foreground-1));",
  "--calcite-color-border-input: color-mix(in srgb, var(--calcite-color-border-1) 60%, var(--calcite-color-text-1));"
];
var BASE_BODY_SIZE = 13;
var BLOCK_PADDING_LIMIT = 20;
var CONTROL_RADIUS_LIMIT = 6;
var CONTROL_RADIUS_FLOOR = 4;
var controlRadius = (radius, preset) => {
  if (preset && radius === CORNERS[preset][1]) return CORNERS[preset][0];
  const corner = Math.min(Math.round(radius * 2 / 3), CONTROL_RADIUS_LIMIT);
  return radius >= CONTROL_RADIUS_FLOOR ? Math.max(corner, CONTROL_RADIUS_FLOOR) : corner;
};
var APP_CONTROL_CORNER_PROPERTIES = [
  "--calcite-button-corner-radius",
  "--calcite-input-corner-radius",
  "--calcite-input-number-corner-radius",
  "--calcite-input-text-corner-radius",
  "--calcite-select-corner-radius"
];
function renderAppDesignStyles(tokens) {
  const rule = (selector, declarations) => {
    const present = declarations.filter((line) => typeof line === "string");
    return present.length > 0 ? [`${selector} {
${present.map((l) => `  ${l}`).join("\n")}
}`] : [];
  };
  const { typography = {}, spacing = {}, radius, overlay = {}, chart = {}, style = {} } = tokens;
  const series = (mode) => (Array.isArray(chart[mode]) ? chart[mode] : []).map(
    (color, index) => `--app-series-${index + 1}: ${color};`
  );
  return [
    ...["light", "dark"].flatMap(
      (mode) => {
        var _a;
        return rule(`:root[data-design] .calcite-mode-${mode}`, [
          ...Object.keys(PALETTE_PROPERTIES).map(
            (role) => {
              var _a2;
              return ((_a2 = tokens[mode]) == null ? void 0 : _a2[role]) !== void 0 && `${PALETTE_PROPERTIES[role]}: ${tokens[mode][role]};`;
            }
          ),
          ...NEUTRAL_ROLES.some((role) => {
            var _a2;
            return ((_a2 = tokens[mode]) == null ? void 0 : _a2[role]) !== void 0;
          }) ? DERIVED_NEUTRALS : [],
          ...((_a = tokens[mode]) == null ? void 0 : _a.chrome) !== void 0 ? chromeDerived(tokens[mode]) : [],
          ...series(mode)
        ]);
      }
    ),
    ...rule(":root[data-design]", [
      typography.fontFamily !== void 0 && `--app-font: ${typography.fontFamily};`,
      typography.headingSize !== void 0 && `--app-heading-size: ${typography.headingSize}px;`,
      spacing.gap !== void 0 && `--app-gap: ${spacing.gap}px;`,
      spacing.padding !== void 0 && `--app-pad: ${spacing.padding}px;`,
      radius !== void 0 && `--app-radius: ${radius}px;`,
      radius !== void 0 && `--app-card-corner: ${radius}px;`,
      overlay.opacity !== void 0 && `--app-overlay-opacity: ${overlay.opacity};`,
      overlay.blur !== void 0 && `--app-overlay-blur: ${overlay.blur}px;`,
      radius !== void 0 && `--app-control-radius: ${controlRadius(radius)}px;`,
      spacing.padding !== void 0 && `--app-block-pad: ${Math.min(spacing.padding, BLOCK_PADDING_LIMIT)}px;`,
      typography.bodySize !== void 0 && `--app-type-scale: ${Number((typography.bodySize / BASE_BODY_SIZE).toFixed(4))};`
    ]),
    ...rule(":root[data-design] [data-app-card]", [
      typography.lineHeight !== void 0 && `--calcite-font-line-height-relative-snug: ${typography.lineHeight};`
    ]),
    ...rule(":root[data-design] body", [
      typography.fontFamily !== void 0 && `--calcite-font-family: ${typography.fontFamily};`,
      typography.bodySize !== void 0 && `font-size: ${typography.bodySize}px;`,
      typography.lineHeight !== void 0 && `line-height: ${typography.lineHeight};`
    ]),
    // The title classes have weak rules, so the App's own stylesheet can change them. A brand's title
    // is written for a wide page, and on a narrow one it must leave room for the map.
    ...rule(":where(:root[data-design]) .app-heading", [
      typography.displayFamily !== void 0 && `font-family: ${typography.displayFamily};`,
      typography.titleSize !== void 0 && `font-size: min(${typography.titleSize}px, 8vw);`,
      typography.titleWeight !== void 0 && `font-weight: ${typography.titleWeight};`,
      typography.titleLineHeight !== void 0 && `line-height: ${typography.titleLineHeight};`,
      typography.titleLetterSpacing !== void 0 && `letter-spacing: ${typography.titleLetterSpacing}em;`
    ]),
    ...rule(
      ":where(:root[data-design]) .app-subheading",
      style.titles === "caps" ? [
        "font-size: calc(0.8125rem * var(--app-type-scale, 1));",
        "text-transform: uppercase;",
        "letter-spacing: 0.07em;",
        "font-weight: 700;"
      ] : [
        typography.displayFamily !== void 0 && `font-family: ${typography.displayFamily};`,
        typography.headingSize !== void 0 && `font-size: ${typography.headingSize}px;`
      ]
    ),
    // After the sizes above, so a style's own title size is the one that holds.
    ...styleRules(style, typography, tokens).flatMap(
      ({ selector, declarations }) => rule(selector, declarations)
    )
  ].join("\n");
}
var APP_DESIGN_LOGO_CLASS = "app-brand";

// src/protocol/app-theme.ts
var APP_THEME_MODES = ["light", "dark"];
function isAppThemeMode(value) {
  return APP_THEME_MODES.includes(value);
}
var CALCITE_BRAND_COLOR = {
  light: "#007ac2",
  dark: "#009af2"
};

// src/frame/theme.ts
var ARCGIS_THEME_HREF_PATTERN = /\/esri\/themes\/(?:light|dark)\//u;
function currentAppMode() {
  const mode = document.documentElement.dataset.theme;
  return isAppThemeMode(mode) ? mode : "light";
}
function applyAppTheme(mode) {
  document.documentElement.dataset.theme = mode;
  document.body.classList.toggle("calcite-mode-dark", mode === "dark");
  document.body.classList.toggle("calcite-mode-light", mode === "light");
  swapArcgisThemeStylesheet(mode);
  restampCalciteMode(mode);
}
function applyAppDesign(tokens) {
  var _a;
  const style = document.getElementById(APP_DESIGN_STYLE_ID);
  const surface = resolveAppSurface(tokens);
  if (style) style.textContent = renderAppDesignStyles({ ...tokens, ...surface });
  document.documentElement.dataset.design = "";
  document.documentElement.dataset.appMotion = surface.style.motion;
  document.documentElement.dataset.appElevation = (_a = surface.style.elevation) != null ? _a : "glass";
}
function currentAccentColor(fallback) {
  const value = getComputedStyle(document.body).getPropertyValue("--calcite-color-brand").trim();
  return /^#[0-9a-f]{6}$/iu.test(value) ? value.toLowerCase() : fallback;
}
function swapArcgisThemeStylesheet(mode) {
  const themeLink = document.getElementById(APP_ARCGIS_THEME_LINK_ID);
  if (themeLink && !themeLink.getAttribute("href")) {
    themeLink.setAttribute("href", `${ARCGIS_JS_BASE_URL}esri/themes/${mode}/main.css`);
    return;
  }
  const links = document.head.querySelectorAll('link[rel="stylesheet"]');
  links.forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || !ARCGIS_THEME_HREF_PATTERN.test(href)) {
      return;
    }
    const next = href.replace(ARCGIS_THEME_HREF_PATTERN, `/esri/themes/${mode}/`);
    if (next !== href) {
      link.setAttribute("href", next);
    }
  });
}
function restampCalciteMode(mode) {
  const stale = mode === "dark" ? "calcite-mode-light" : "calcite-mode-dark";
  document.querySelectorAll(`.${stale}`).forEach((element2) => {
    element2.classList.remove(stale);
    element2.classList.add(`calcite-mode-${mode}`);
  });
}
var VIEWER_MODE_KEY = "nova-app-theme:";
function viewerModeKey(appId) {
  return `${VIEWER_MODE_KEY}${appId}`;
}
function resolveColorMode(colorMode) {
  if (colorMode !== "auto") return colorMode;
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function readViewerMode(appId, appMode) {
  var _a;
  try {
    const saved = JSON.parse((_a = localStorage.getItem(viewerModeKey(appId))) != null ? _a : "null");
    return saved && saved.appMode === appMode && isAppThemeMode(saved.mode) ? saved.mode : void 0;
  } catch {
    return void 0;
  }
}
function rememberViewerMode(appId, appMode, mode) {
  try {
    if (mode === appMode) localStorage.removeItem(viewerModeKey(appId));
    else localStorage.setItem(viewerModeKey(appId), JSON.stringify({ mode, appMode }));
  } catch {
  }
}
function forgetViewerMode(appId) {
  try {
    localStorage.removeItem(viewerModeKey(appId));
  } catch {
  }
}
function applyAppLogo(logo) {
  currentLogo = logo;
  fillAppLogos(document.querySelectorAll("app-logo"));
}
var currentLogo = null;
function fillAppLogos(elements) {
  for (const element2 of elements) {
    element2.replaceChildren(...currentLogo ? [logoElement(currentLogo)] : []);
  }
  guardAppLogo();
}
function logoElement(logo) {
  const brand = document.createElement("div");
  brand.className = APP_DESIGN_LOGO_CLASS;
  for (const [mode, src] of [
    ["light", logo.light],
    ["dark", logo.dark]
  ]) {
    if (!src) continue;
    const image = document.createElement("img");
    image.className = `app-brand-logo app-brand-logo-${mode}`;
    image.src = src;
    image.alt = logo.alt;
    brand.append(image);
  }
  return brand;
}
var logoProblems = /* @__PURE__ */ new Set();
function guardAppLogo() {
  logoProblems.clear();
  document.querySelectorAll(".app-brand-logo").forEach((image) => {
    var _a;
    const mode = image.classList.contains("app-brand-logo-dark") ? "dark" : "light";
    (_a = image.decode) == null ? void 0 : _a.call(image).catch(() => {
      if (!image.isConnected) return;
      image.remove();
      logoProblems.add(`The design's ${mode} logo is not an image the browser can draw.`);
    });
  });
}
function brokenLogos() {
  return [...logoProblems];
}

// src/protocol/color-mode.ts
var APP_COLOR_MODES = ["light", "dark", "auto"];
function isAppColorMode(value) {
  return APP_COLOR_MODES.includes(value);
}

// src/frame/theme-boot.ts
function appThemeKey(app) {
  var _a, _b, _c;
  const nova = app == null ? void 0 : app.nova;
  return `${String((_a = nova == null ? void 0 : nova.basename) != null ? _a : "app")}:${String((_c = (_b = nova == null ? void 0 : nova.origin) == null ? void 0 : _b.mapId) != null ? _c : "")}`;
}
function appDefaultMode(app) {
  var _a, _b;
  const mode = (_b = (_a = app == null ? void 0 : app.app) == null ? void 0 : _a.theme) == null ? void 0 : _b.mode;
  return isAppThemeMode(mode) ? mode : "light";
}
async function readApp() {
  const app = await readJson("./app.json");
  if (isLegacyApp(app)) {
    return { app, colorMode: appDefaultMode(app) };
  }
  const config = app.nova;
  const value = config == null ? void 0 : config.colorMode;
  const colorMode = isAppColorMode(value) ? value : "light";
  const document2 = app;
  document2.app = { ...document2.app, theme: { mode: resolveColorMode(colorMode) } };
  return { app: document2, colorMode };
}
async function readJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}.`);
  return await response.json();
}

// src/frame/preview-session.ts
var START_FAILED_MESSAGE_TYPE = "nova-app-start-failed";
function announceAppRuntimeStartFailed(message, runtimeLocation = window.location) {
  if (!isManagedPreviewLocation(runtimeLocation)) {
    return;
  }
  const context2 = readManagedBridgeContext(runtimeLocation);
  const parent = readParentIdentity();
  if (!context2 || !parent) {
    return;
  }
  window.parent.postMessage(
    {
      type: START_FAILED_MESSAGE_TYPE,
      nonce: context2.nonce,
      frameGeneration: context2.frameGeneration,
      message
    },
    parent.targetOrigin
  );
}
function readPreviewSessionView(runtimeLocation = window.location) {
  var _a;
  if (!isManagedPreviewLocation(runtimeLocation)) {
    return null;
  }
  const parameters = new URLSearchParams(((_a = runtimeLocation.hash) != null ? _a : window.location.hash).slice(1));
  const encoded = parameters.get("nova-app-view");
  if (!encoded) {
    return null;
  }
  try {
    const sessionView = JSON.parse(encoded);
    const viewpoint = sessionView == null ? void 0 : sessionView.viewpoint;
    return typeof viewpoint === "object" && viewpoint !== null && !Array.isArray(viewpoint) && typeof (sessionView == null ? void 0 : sessionView.initialViewKey) === "string" ? { viewpoint, initialViewKey: sessionView.initialViewKey } : null;
  } catch {
    return null;
  }
}
function readManagedBridgeContext(location) {
  var _a, _b, _c, _d, _e, _f;
  const parameters = new URLSearchParams(((_a = location.hash) != null ? _a : window.location.hash).slice(1));
  const nonce = (_c = (_b = parameters.get("nova-app-nonce")) == null ? void 0 : _b.trim()) != null ? _c : "";
  const projectId = (_e = (_d = parameters.get("nova-app-project-id")) == null ? void 0 : _d.trim()) != null ? _e : "";
  const relativePath = normalizeRelativePath((_f = parameters.get("nova-app-relative-path")) != null ? _f : "");
  const frameGeneration = Number(parameters.get("nova-app-frame-generation"));
  if (!nonce || !projectId || !relativePath || !Number.isSafeInteger(frameGeneration) || frameGeneration <= 0) {
    return null;
  }
  return {
    nonce,
    projectId,
    relativePath,
    frameGeneration
  };
}
function normalizeRelativePath(value) {
  return value.trim().replace(/\\/gu, "/").replace(/^\.\//u, "");
}
function isManagedPreviewLocation(location) {
  return location.protocol === "arcgis-nova:" && location.hostname === "preview";
}
function readParentIdentity() {
  var _a;
  const ancestor = (_a = readAncestorOrigin()) != null ? _a : readReferrerOrigin();
  if (!ancestor) {
    return null;
  }
  return ancestor === "file://" ? { expectedOrigin: "null", targetOrigin: "file://" } : { expectedOrigin: ancestor, targetOrigin: ancestor };
}
function readAncestorOrigin() {
  var _a;
  try {
    const ancestor = (_a = window.location.ancestorOrigins) == null ? void 0 : _a[0];
    return ancestor && ancestor !== "null" ? ancestor : null;
  } catch {
    return null;
  }
}
function readReferrerOrigin() {
  if (!document.referrer) {
    return null;
  }
  try {
    const parent = new URL(document.referrer);
    if (parent.protocol === "file:") {
      return "file://";
    }
    return parent.origin === "null" ? null : parent.origin;
  } catch {
    return null;
  }
}

// src/agent/output/basemap-ids.ts
var BUILT_IN_BASEMAPS = [
  { id: "dark-gray", title: "Dark Gray Canvas", is3D: false },
  { id: "dark-gray-3d", title: "Dark Gray Canvas", is3D: true },
  { id: "dark-gray-vector", title: "Dark Gray Canvas", is3D: false },
  { id: "gray", title: "Light Gray Canvas", is3D: false },
  { id: "gray-3d", title: "Light Gray Canvas", is3D: true },
  { id: "gray-vector", title: "Light Gray Canvas", is3D: false },
  { id: "hybrid", title: "Imagery with Labels", is3D: false },
  { id: "navigation-3d", title: "Navigation", is3D: true },
  { id: "navigation-dark-3d", title: "Navigation (Dark)", is3D: true },
  { id: "oceans", title: "Oceans", is3D: false },
  { id: "osm", title: "OpenStreetMap", is3D: false },
  { id: "osm-3d", title: "OpenStreetMap", is3D: true },
  { id: "satellite", title: "Imagery", is3D: false },
  { id: "streets", title: "Streets", is3D: false },
  { id: "streets-3d", title: "Streets", is3D: true },
  { id: "streets-dark-3d", title: "Streets (Dark)", is3D: true },
  { id: "streets-navigation-vector", title: "World Navigation Map", is3D: false },
  { id: "streets-night-vector", title: "World Street Map (Night)", is3D: false },
  { id: "streets-relief-vector", title: "World Street Map (with Relief)", is3D: false },
  { id: "streets-vector", title: "Streets", is3D: false },
  { id: "terrain", title: "Terrain with Labels", is3D: false },
  { id: "topo", title: "Topographic", is3D: false },
  { id: "topo-3d", title: "Topographic", is3D: true },
  { id: "topo-vector", title: "Topographic", is3D: false }
];
var DEFAULT_BLANK_MAP_BASEMAP_ID = "topo-vector";
var DEFAULT_BLANK_SCENE_BASEMAP_ID = "hybrid";
var DEFAULT_BLANK_MAP_SPATIAL_REFERENCE = Object.freeze({
  wkid: 102100,
  latestWkid: 3857
});
var DEFAULT_BLANK_MAP_BASEMAP_DOCUMENT = Object.freeze({
  title: "Topographic",
  baseMapLayers: [
    {
      id: "world-hillshade-layer",
      title: "World Hillshade",
      url: "https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer",
      layerType: "ArcGISTiledMapServiceLayer",
      showLegend: false,
      visibility: true,
      opacity: 1
    },
    {
      id: "topo-vector-base-layer",
      title: "World Topo",
      styleUrl: "https://cdn.arcgis.com/sharing/rest/content/items/7dc6cea0b1764a1f9af2e679f642f0f5/resources/styles/root.json",
      layerType: "VectorTileLayer",
      visibility: true,
      opacity: 1
    }
  ]
});
var DEFAULT_BLANK_SCENE_BASEMAP_DOCUMENT = Object.freeze({
  title: "Imagery with Labels",
  baseMapLayers: [
    {
      id: "hybrid-base-layer",
      url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer",
      layerType: "ArcGISTiledMapServiceLayer",
      title: "World Imagery",
      showLegend: false,
      visibility: true,
      opacity: 1
    },
    {
      id: "hybrid-reference-layer",
      styleUrl: "https://cdn.arcgis.com/sharing/rest/content/items/30d6b8271e1849cd9c3042060001f425/resources/styles/root.json",
      layerType: "VectorTileLayer",
      title: "Hybrid Reference Layer",
      isReference: true,
      showLegend: false,
      visibility: true,
      opacity: 1
    }
  ]
});
var OSM_STYLE_BASEMAP_DOCUMENT = Object.freeze({
  title: "OpenStreetMap Style",
  baseMapLayers: [
    {
      id: "osm-style-base-layer",
      title: "OpenStreetMap Style",
      styleUrl: "https://cdn.arcgis.com/sharing/rest/content/items/165d7a1e43164d828064eb2027e219d5/resources/styles/root.json",
      layerType: "VectorTileLayer",
      visibility: true,
      opacity: 1
    }
  ]
});
var BUILT_IN_BASEMAP_IDS = BUILT_IN_BASEMAPS.map(
  (basemap) => basemap.id
);
function isPortalItemId(value) {
  return /^[a-f0-9]{32}$/iu.test(value.trim());
}
function describeBuiltInBasemapIds() {
  return BUILT_IN_BASEMAP_IDS.join(", ");
}
var DEFAULT_VIEW_CENTER = Object.freeze({
  x: -10909310097741e-6,
  y: 472167157258e-5,
  spatialReference: DEFAULT_BLANK_MAP_SPATIAL_REFERENCE
});
var DEFAULT_VIEW_SCALE = 2e7;
var DEFAULT_VIEW_ALTITUDE = 2e7;

// ../nova-types/src/app-runtime.ts
var APP_RUNTIME_COMMAND_TIMING = {
  mainResponseTimeoutMs: 1e4,
  rendererQueueTimeoutMs: 8e3,
  frameQueueTimeoutMs: 8e3
};
var APP_RUNTIME_SCRIPT_TIMING = {
  defaultTimeoutMs: 3e4,
  maxTimeoutMs: 6e4
};
function appRuntimeScriptTimeoutMs(requested) {
  if (typeof requested !== "number" || !Number.isInteger(requested)) {
    return APP_RUNTIME_SCRIPT_TIMING.defaultTimeoutMs;
  }
  return Math.max(100, Math.min(requested, APP_RUNTIME_SCRIPT_TIMING.maxTimeoutMs));
}
var APP_RUNTIME_PAGE_KEPT_ERROR_CODE = "APP_RUNTIME_PAGE_KEPT";
var MAX_APP_MEDIA_IMAGE_BYTES = 25 * 1024 * 1024;

// ../nova-types/src/chat.ts
var FEATURE_SELECTION_SNAPSHOT_MAX_OBJECT_IDS = 50;

// ../nova-types/src/common/gis/parquet-source.ts
function parseParquetSource(layer) {
  const source = layer.source;
  if (layer.itemId || (source == null ? void 0 : source.type) === "portal-item") {
    const itemId = parquetItemKey(layer.itemId || (source == null ? void 0 : source.itemId));
    return itemId ? { kind: "portal-item", itemId } : { kind: "malformed" };
  }
  if ((source == null ? void 0 : source.type) === "files" && Array.isArray(source.urls)) {
    const urls = source.urls.filter(
      (url) => typeof url === "string" && !!url.trim()
    );
    return { kind: "files", urls, complete: urls.length > 0 && urls.length === source.urls.length };
  }
  return source == null ? { kind: "missing" } : { kind: "malformed" };
}
function parquetItemId(layer) {
  const source = parseParquetSource(layer);
  return source.kind === "portal-item" ? source.itemId : void 0;
}
function parquetItemKey(id) {
  return typeof id === "string" && /^[a-f0-9]{32}$/iu.test(id) ? id.toLowerCase() : void 0;
}
function boundParquetPortal(layerId, itemId, bindings = []) {
  var _a;
  const key = parquetItemKey(itemId);
  if (typeof layerId !== "string" || !key || !Array.isArray(bindings)) return void 0;
  return onlinePortalRoot(
    (_a = bindings.find((binding) => (binding == null ? void 0 : binding.layerId) === layerId && binding.itemId === key)) == null ? void 0 : _a.portalUrl
  );
}
function onlinePortalRoot(value) {
  if (typeof value !== "string") return void 0;
  const match = /^https:\/\/(arcgis\.com|www\.arcgis\.com|[a-z0-9-]+\.maps\.arcgis\.com)(?:\/sharing(?:\/rest)?)?\/?$/iu.exec(
    value
  );
  if (!match) return void 0;
  const host = match[1].toLowerCase();
  return "https://" + (host === "arcgis.com" ? "www.arcgis.com" : host);
}

// ../nova-types/src/common/gis/persistent-graphic-attributes.ts
var PERSISTENT_GRAPHIC_ATTRIBUTE_PREFIX = "nova_";
var PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS = {
  graphicId: "nova_graphicId",
  title: "nova_title",
  description: "nova_description",
  origin: "nova_origin",
  visible: "nova_visible",
  createdAt: "nova_createdAt",
  updatedAt: "nova_updatedAt",
  style: "nova_style"
};
var LEGACY_PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS = {
  graphicId: "graphicId",
  title: "title",
  description: "description",
  origin: "origin",
  visible: "visible",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
  style: "novaStyle"
};
var LEGACY_ATTRIBUTE_NAMES = new Set(
  Object.values(LEGACY_PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS)
);
function isReservedPersistentGraphicAttributeName(name) {
  return name.startsWith(PERSISTENT_GRAPHIC_ATTRIBUTE_PREFIX);
}
function readPersistentGraphicAttributes(attributes) {
  const empty = {
    graphicId: null,
    title: null,
    description: null,
    origin: null,
    visible: null,
    createdAt: null,
    updatedAt: null,
    style: null,
    source: {}
  };
  if (!attributes) {
    return empty;
  }
  const isLegacy = !Object.keys(attributes).some(isReservedPersistentGraphicAttributeName);
  const keys = isLegacy ? LEGACY_PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS : PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS;
  const isNovaName = (name) => isLegacy ? LEGACY_ATTRIBUTE_NAMES.has(name) : isReservedPersistentGraphicAttributeName(name);
  const source = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (isNovaName(key)) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) {
      source[key] = value;
    }
  }
  const origin = attributes[keys.origin];
  const style = attributes[keys.style];
  return {
    graphicId: readString(attributes[keys.graphicId]),
    title: readString(attributes[keys.title]),
    description: readString(attributes[keys.description]),
    origin: origin === "ui" || origin === "agent" || origin === "derived" || origin === "restore" || origin === "system" ? origin : null,
    visible: typeof attributes[keys.visible] === "boolean" ? attributes[keys.visible] : null,
    createdAt: readFiniteNumber(attributes[keys.createdAt]),
    updatedAt: readFiniteNumber(attributes[keys.updatedAt]),
    style: style && typeof style === "object" && !Array.isArray(style) ? structuredClone(style) : null,
    source
  };
}
function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function readFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

// src/protocol/parquet-layer.ts
function capturedParquetPortalRoot(value) {
  if (!value) return;
  const online = onlinePortalRoot(value);
  if (online) return online;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" && url.protocol !== "http:" || url.username || url.password || url.search || url.hash)
    return;
  return url.href.replace(/\/+$/u, "").replace(/\/sharing(?:\/rest)?$/u, "");
}
function parquetLayers(document2) {
  return collectParquetMembers(document2, false);
}
var PARQUET_SCENE_ERROR = "Web Scenes cannot reopen GeoParquet layers. Use a 2D Output instead.";
function assertParquetDimension(target, document2) {
  if (target === "webscene" && (!document2 || parquetLayers(document2).length)) {
    throw new Error(PARQUET_SCENE_ERROR);
  }
}
function parquetTables(document2) {
  return collectParquetMembers(document2, true);
}
function parquetTableNames(document2) {
  return parquetTables(document2).map(parquetMemberName);
}
function parquetMemberName(member) {
  return String(member.title || member.id || "ParquetLayer");
}
function missingParquetDataSourceError(names) {
  return `Preview could not save the Parquet data source for ${names.join(", ")}.`;
}
function savedParquetTableCaptureError(names) {
  return `Preview could not preserve the saved Parquet tables (${names.join(", ")}). The saved map was kept.`;
}
function collectParquetMembers(document2, tablesOnly) {
  const found = [];
  function visit(entries, table) {
    if (!Array.isArray(entries)) return;
    for (const layer of entries) {
      if (!layer || typeof layer !== "object") continue;
      if (layer.layerType === "ParquetLayer" && (!tablesOnly || table)) found.push(layer);
      visit(layer.layers, table);
      visit(layer.tables, true);
    }
  }
  visit(document2.operationalLayers, false);
  visit(document2.tables, true);
  return found;
}
function hasParquetSource(layer) {
  const source = parseParquetSource(layer);
  return source.kind === "portal-item" || source.kind === "files" && source.complete;
}
function parquetResourceUrl(url) {
  return url.replace(
    /^https:\/\/cdn\.arcgis\.com(?=\/sharing\/rest\/content\/items\/[a-fA-F0-9]{32}\/resources\/[^/?#])/u,
    "https://www.arcgis.com"
  );
}
function equivalentParquetSources(left, right) {
  if (left.kind === "portal-item")
    return right.kind === "portal-item" && left.itemId === right.itemId;
  return left.kind === "files" && right.kind === "files" && left.complete && right.complete && left.urls.length === right.urls.length && left.urls.every(
    (url, index) => parquetResourceUrl(url) === parquetResourceUrl(right.urls[index])
  );
}

// src/frame/feature-collections.ts
var collectionSources = /* @__PURE__ */ new WeakMap();
function isEmbeddedFeatureCollection(value) {
  return isRecord(value) && isRecord(value.featureCollection);
}
function isEmbeddedGraphicsCollection(value) {
  return isEmbeddedFeatureCollection(value) && isRecord(value.nova) && value.nova.sourceLayerType === "graphics";
}
function readEmbeddedFeatureCollectionLayer(FeatureLayer, json) {
  const layer = new FeatureLayer();
  layer.read(json, { origin: "web-map" });
  layer.read(json, { origin: "web-scene" });
  collectionSources.set(layer, json);
  return layer;
}
function readEmbeddedGraphicsCollectionLayer(GraphicsLayer, Graphic, FeatureLayer, json) {
  const collection = isRecord(json.featureCollection) && Array.isArray(json.featureCollection.layers) ? json.featureCollection.layers : [];
  const graphics = collection.flatMap((entry) => {
    if (!isRecord(entry) || !isRecord(entry.featureSet) || !Array.isArray(entry.featureSet.features)) {
      return [];
    }
    return entry.featureSet.features.flatMap((feature) => {
      var _a, _b;
      if (!isRecord(feature)) {
        return [];
      }
      return [(_b = (_a = Graphic.fromJSON) == null ? void 0 : _a.call(Graphic, feature, { origin: "web-map" })) != null ? _b : new Graphic(feature)];
    });
  });
  const first = collection.find(isRecord);
  const display = new FeatureLayer();
  display.read(
    {
      ...json.effect !== void 0 ? { effect: json.effect } : {},
      ...json.blendMode !== void 0 ? { blendMode: json.blendMode } : {},
      ...isRecord(first == null ? void 0 : first.layerDefinition) ? { layerDefinition: first.layerDefinition } : {}
    },
    { origin: "web-map" }
  );
  return new GraphicsLayer({
    id: json.id,
    title: json.title,
    opacity: json.opacity,
    visible: json.visibility !== false,
    ...typeof json.listMode === "string" ? { listMode: json.listMode } : {},
    effect: display.effect,
    blendMode: display.blendMode,
    minScale: display.minScale,
    maxScale: display.maxScale,
    graphics
  });
}
function isFeatureCollectionGroup(value) {
  return isEmbeddedFeatureCollection(value) && Array.isArray(value.featureCollection.layers) && value.featureCollection.layers.length > 1;
}
var readOnlyCollections = /* @__PURE__ */ new WeakMap();
function readEmbeddedFeatureCollectionGroup(GroupLayer, FeatureLayer, json) {
  const group = readCollectionGroup(GroupLayer, FeatureLayer, json);
  rememberReadOnlyCollection(
    group,
    json,
    "web-scene",
    async () => readCollectionGroup(GroupLayer, FeatureLayer, structuredClone(json))
  );
  return group;
}
function readCollectionGroup(GroupLayer, FeatureLayer, json) {
  var _a, _b;
  const group = new GroupLayer();
  group.read(json, { origin: "web-scene" });
  const visibleLayers = Array.isArray(json.visibleLayers) ? json.visibleLayers : void 0;
  const showLegend = json.featureCollection.showLegend;
  const collectionLayers = Array.isArray(json.featureCollection.layers) ? json.featureCollection.layers : [];
  (_b = (_a = group.layers) == null ? void 0 : _a.addMany) == null ? void 0 : _b.call(
    _a,
    collectionLayers.map((collectionLayer, index) => {
      var _a2;
      const layer = new FeatureLayer();
      layer.read(collectionLayer, { origin: "web-map" });
      layer.read(collectionLayer, { origin: "web-scene" });
      layer.read(
        {
          id: `${String(json.id)}-sublayer-${index}`,
          visibility: (_a2 = visibleLayers == null ? void 0 : visibleLayers.includes(index)) != null ? _a2 : true,
          ...typeof showLegend === "boolean" ? { showLegend } : {}
        },
        { origin: "web-map" }
      );
      return layer;
    })
  );
  return group;
}
function rememberFeatureCollectionGroups(map, document2, WebMap) {
  const visit = (layers) => {
    var _a;
    for (const layer of Array.isArray(layers) ? layers : []) {
      if (!isRecord(layer)) {
        continue;
      }
      if (isFeatureCollectionGroup(layer) && typeof layer.id === "string") {
        const live = (_a = map.findLayerById) == null ? void 0 : _a.call(map, layer.id);
        if (isRecord(live) && live.type === "group") {
          const id = layer.id;
          rememberReadOnlyCollection(live, layer, "web-map", async () => {
            var _a2, _b;
            const scratch = WebMap.fromJSON({
              ...document2.version !== void 0 ? { version: document2.version } : {},
              operationalLayers: [structuredClone(layer)]
            });
            await ((_a2 = scratch.load) == null ? void 0 : _a2.call(scratch));
            return (_b = scratch.findLayerById) == null ? void 0 : _b.call(scratch, id);
          });
        }
      }
      visit(layer.layers);
    }
  };
  visit(document2.operationalLayers);
}
function rememberReadOnlyCollection(group, source, origin, readOffMap) {
  const collection = { source, origin, opened: Promise.resolve(null) };
  collection.opened = (async () => {
    try {
      const opened = await readOffMap();
      if (!opened) {
        return null;
      }
      await loadLayers(opened);
      collection.sceneSource = origin === "web-scene" ? source : withSceneDrawing(source, opened);
      return writeCollectionGroup(opened);
    } catch {
      return null;
    }
  })();
  readOnlyCollections.set(group, collection);
}
async function loadLayers(group) {
  var _a, _b, _c;
  await Promise.allSettled(
    ((_c = (_b = (_a = group.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : []).map(async (layer) => {
      var _a2;
      return await ((_a2 = layer.load) == null ? void 0 : _a2.call(layer));
    })
  );
}
function withSceneDrawing(source, opened) {
  var _a, _b, _c, _d, _e, _f;
  const scene = structuredClone(source);
  const sceneGroup = (_a = opened.write) == null ? void 0 : _a.call(opened, {}, { origin: "web-scene" });
  for (const key of Object.keys((_c = (_b = opened.write) == null ? void 0 : _b.call(opened, {}, { origin: "web-map" })) != null ? _c : {})) {
    if (!isRecord(sceneGroup) || !(key in sceneGroup)) {
      delete scene[key];
    }
  }
  const layers = (_f = (_e = (_d = opened.layers) == null ? void 0 : _d.toArray) == null ? void 0 : _e.call(_d)) != null ? _f : [];
  const collectionLayers = Array.isArray(scene.featureCollection.layers) ? scene.featureCollection.layers : [];
  collectionLayers.forEach((entry, index) => {
    var _a2;
    if (!isRecord(entry)) {
      return;
    }
    const layer = layers.find(
      (candidate) => candidate.id === `${String(source.id)}-sublayer-${index}`
    );
    const written = (_a2 = layer == null ? void 0 : layer.write) == null ? void 0 : _a2.call(layer, {}, { origin: "web-scene" });
    const drawingInfo = isRecord(written) && isRecord(written.layerDefinition) ? written.layerDefinition.drawingInfo : void 0;
    const definition = isRecord(entry.layerDefinition) ? entry.layerDefinition : {};
    if (isRecord(drawingInfo)) {
      definition.drawingInfo = drawingInfo;
    } else {
      delete definition.drawingInfo;
    }
    entry.layerDefinition = definition;
  });
  return scene;
}
function writeCollectionGroup(group) {
  var _a, _b, _c;
  const write = (layer) => {
    var _a2, _b2, _c2, _d;
    return {
      webMap: (_b2 = (_a2 = layer.write) == null ? void 0 : _a2.call(layer, {}, { origin: "web-map" })) != null ? _b2 : null,
      webScene: (_d = (_c2 = layer.write) == null ? void 0 : _c2.call(layer, {}, { origin: "web-scene" })) != null ? _d : null
    };
  };
  return JSON.stringify({
    group: write(group),
    layers: ((_c = (_b = (_a = group.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : []).map((layer) => ({ id: layer.id, ...write(layer) }))
  });
}
function isReadOnlyCollection(layer) {
  return readOnlyCollections.has(layer);
}
function readOnlyCollectionOf(layer) {
  if (!isRecord(layer)) {
    return void 0;
  }
  if (readOnlyCollections.has(layer)) {
    return { group: layer, whole: true };
  }
  const parent = layer.parent;
  return isRecord(parent) && readOnlyCollections.has(parent) ? { group: parent, whole: false } : void 0;
}
async function describeReadOnlyCollectionChanges(liveLayers) {
  const warnings = [];
  const visit = async (layers) => {
    var _a, _b, _c;
    for (const layer of layers) {
      const collection = readOnlyCollections.get(layer);
      if (!collection) {
        await visit((_c = (_b = (_a = layer.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : []);
        continue;
      }
      const opened = await collection.opened;
      await loadLayers(layer);
      if (opened === null) {
        warnings.push(
          `Layer "${layer.title || layer.id}" is a feature collection with more than one layer, which Nova saves as it was opened. Nova could not read it as it was opened, so its changes on the map were not checked, and a Web Scene keeps its 2D symbols.`
        );
      } else if (opened !== writeCollectionGroup(layer)) {
        warnings.push(
          `Layer "${layer.title || layer.id}" is a feature collection with more than one layer, which Nova saves as it was opened. Its changes on the map, such as a style, a visibility, or a layer added, removed or moved, are not saved and are gone when the output is reopened.`
        );
      }
    }
  };
  await visit(liveLayers);
  return warnings;
}
function splitRuntimeFeatureCollections(document2, scene) {
  const collections = [];
  const split = (value, parentId) => {
    const layers = Array.isArray(value) ? value : [];
    return layers.flatMap((layer, index) => {
      if (!isRecord(layer)) {
        return [layer];
      }
      const graphics = isEmbeddedGraphicsCollection(layer);
      if (graphics || scene && isEmbeddedFeatureCollection(layer)) {
        collections.push({
          index,
          json: layer,
          ...parentId ? { parentId } : {},
          sourceLayerType: graphics ? "graphics" : "feature"
        });
        return [];
      }
      if (Array.isArray(layer.layers)) {
        return [
          {
            ...layer,
            layers: split(layer.layers, typeof layer.id === "string" ? layer.id : parentId)
          }
        ];
      }
      return [layer];
    });
  };
  const operationalLayers = split(document2.operationalLayers);
  return collections.length === 0 ? { document: document2, collections } : { document: { ...document2, operationalLayers }, collections };
}
function writeClientSideLayers(document2, liveLayers, context2) {
  if (!isRecord(document2)) {
    return document2;
  }
  const captured = Array.isArray(document2.operationalLayers) ? document2.operationalLayers : [];
  return { ...document2, operationalLayers: writeLayerList(captured, liveLayers, context2) };
}
function writeLayerList(captured, liveLayers, context2) {
  var _a, _b, _c;
  const result = [...captured];
  let insertAt = 0;
  for (const live of liveLayers) {
    if (!live.id || context2.omittedLayerIds.has(live.id)) {
      continue;
    }
    const index = result.findIndex((entry2) => isRecord(entry2) && entry2.id === live.id);
    const entry = index === -1 ? void 0 : result[index];
    const written = writeClientSideLayer(live, isRecord(entry) ? entry : void 0, context2);
    if (written) {
      if (index === -1) {
        result.splice(insertAt, 0, written);
        insertAt += 1;
      } else {
        result[index] = written;
        insertAt = index + 1;
      }
      continue;
    }
    if (index === -1) {
      continue;
    }
    const children = (_c = (_b = (_a = live.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : [];
    if (children.length > 0 && isRecord(entry)) {
      const capturedChildren = Array.isArray(entry.layers) ? entry.layers : [];
      result[index] = { ...entry, layers: writeLayerList(capturedChildren, children, context2) };
    }
    insertAt = index + 1;
  }
  return result;
}
function writeClientSideLayer(live, captured, context2) {
  var _a, _b, _c;
  if (live.type === "graphics") {
    return writeGraphicsLayer(live, context2);
  }
  const readOnly = readOnlyCollections.get(live);
  if (readOnly) {
    return structuredClone(
      context2.mapType === "webscene" ? (_a = readOnly.sceneSource) != null ? _a : readOnly.source : readOnly.source
    );
  }
  if (!isMemoryFeatureLayer(live)) {
    return void 0;
  }
  const source = (_b = collectionSources.get(live)) != null ? _b : captured;
  if (!source && live.id) (_c = context2.uncapturedMemoryLayerIds) == null ? void 0 : _c.add(live.id);
  return isEmbeddedFeatureCollection(source) ? writeFeatureCollectionLayer(live, source, context2) : void 0;
}
function writeFeatureCollectionLayer(live, source, context2) {
  const scene = context2.mapType === "webscene";
  const own = writeLive(live, scene);
  if (!own) {
    return void 0;
  }
  const collectionLayers = Array.isArray(source.featureCollection.layers) ? source.featureCollection.layers : [];
  const writes = [
    ...own.writes,
    ...writeAgain(
      context2.FeatureLayer,
      {
        ...source,
        featureCollection: {
          ...source.featureCollection,
          layers: collectionLayers.map(
            (layer) => isRecord(layer) ? withoutFeatures(layer) : layer
          )
        }
      },
      scene
    )
  ];
  const { layerDefinition, popupInfo, ...operational } = own.written;
  const [only] = collectionLayers;
  const { featureCollection: _featureCollection, ...sourceOperational } = source;
  return {
    ...unwrittenValues(sourceOperational, writes),
    ...operational,
    featureCollection: {
      ...source.featureCollection,
      layers: collectionLayers.length === 1 && isRecord(only) ? [
        withCollectionDisplay(
          only,
          layerDefinition,
          popupInfo,
          writes.map((write) => write.layerDefinition).filter(isRecord)
        )
      ] : collectionLayers
    }
  };
}
function writeLive(live, scene) {
  var _a, _b;
  const webMap = (_a = live.write) == null ? void 0 : _a.call(live, {}, { origin: "web-map" });
  if (!isRecord(webMap)) {
    return void 0;
  }
  const webScene = scene ? (_b = live.write) == null ? void 0 : _b.call(live, {}, { origin: "web-scene" }) : void 0;
  if (!isRecord(webScene)) {
    return { written: webMap, writes: [webMap] };
  }
  return {
    written: {
      ...webScene,
      layerDefinition: {
        ...isRecord(webMap.layerDefinition) ? webMap.layerDefinition : {},
        ...isRecord(webScene.layerDefinition) ? webScene.layerDefinition : {}
      }
    },
    writes: [webMap, webScene]
  };
}
function writeAgain(FeatureLayer, json, scene) {
  const layer = new FeatureLayer();
  layer.read(json, { origin: "web-map" });
  if (scene) {
    layer.read(json, { origin: "web-scene" });
  }
  return [
    layer.write({}, { origin: "web-map" }),
    ...scene ? [layer.write({}, { origin: "web-scene" })] : []
  ].filter(isRecord);
}
function withoutFeatures(layer) {
  return isRecord(layer.featureSet) ? { ...layer, featureSet: { ...layer.featureSet, features: [] } } : layer;
}
function unwrittenValues(record, writes) {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !writes.some((write) => key in write))
  );
}
function withCollectionDisplay(collectionLayer, layerDefinition, popupInfo, writtenLayerDefinitions) {
  const { layerDefinition: previous, popupInfo: _popupInfo, ...rest } = collectionLayer;
  return {
    ...rest,
    layerDefinition: {
      ...isRecord(previous) ? unwrittenValues(previous, writtenLayerDefinitions) : {},
      ...isRecord(layerDefinition) ? layerDefinition : {}
    },
    ...popupInfo !== void 0 ? { popupInfo } : {}
  };
}
function writeGraphicsLayer(layer, context2) {
  var _a, _b, _c, _d, _e;
  const grouped = /* @__PURE__ */ new Map();
  for (const graphic of (_c = (_b = (_a = layer.graphics) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : []) {
    const serialized = toJson(graphic);
    const liveGeometry = isRecord(graphic) && isRecord(graphic.geometry) ? graphic.geometry : void 0;
    const serializedGeometry = isRecord(serialized) && isRecord(serialized.geometry) ? serialized.geometry : void 0;
    const geometry = liveGeometry != null ? liveGeometry : serializedGeometry;
    const geometryType = typeof (geometry == null ? void 0 : geometry.type) === "string" ? geometry.type : "unknown";
    grouped.set(geometryType, [...(_d = grouped.get(geometryType)) != null ? _d : [], serialized]);
  }
  const display = new context2.FeatureLayer({
    effect: layer.effect,
    blendMode: layer.blendMode,
    minScale: layer.minScale,
    maxScale: layer.maxScale
  }).write({}, { origin: context2.mapType === "webscene" ? "web-scene" : "web-map" });
  const scaleRange = isRecord(display) && isRecord(display.layerDefinition) ? display.layerDefinition : {};
  if (grouped.size === 0) {
    grouped.set("unknown", []);
  }
  const collectionLayers = [...grouped.entries()].map(([geometryType, features]) => {
    const webMapGeometryType = toWebMapGeometryType(geometryType);
    return {
      layerDefinition: {
        name: layer.title || layer.id || "Graphics",
        ...webMapGeometryType ? { geometryType: webMapGeometryType } : {},
        ...scaleRange
      },
      featureSet: {
        ...webMapGeometryType ? { geometryType: webMapGeometryType } : {},
        features
      }
    };
  });
  return {
    id: layer.id,
    title: layer.title || layer.id,
    layerType: "ArcGISFeatureLayer",
    opacity: (_e = layer.opacity) != null ? _e : 1,
    visibility: layer.visible !== false,
    ...layer.listMode ? { listMode: layer.listMode } : {},
    ...isRecord(display) && display.effect !== void 0 ? { effect: display.effect } : {},
    ...isRecord(display) && display.blendMode !== void 0 ? { blendMode: display.blendMode } : {},
    featureCollection: { layers: collectionLayers },
    nova: { sourceLayerType: "graphics" }
  };
}
function toWebMapGeometryType(type) {
  return {
    point: "esriGeometryPoint",
    multipoint: "esriGeometryMultipoint",
    polyline: "esriGeometryPolyline",
    polygon: "esriGeometryPolygon",
    mesh: "esriGeometryMesh"
  }[type];
}
function readClientFeatureContent(layer) {
  var _a, _b, _c, _d;
  const candidate = layer != null ? layer : {};
  const features = (_b = (_a = candidate.source) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a);
  if (!features) {
    return null;
  }
  const objectIdField = typeof candidate.objectIdField === "string" ? candidate.objectIdField : "OBJECTID";
  return JSON.stringify({
    title: (_c = candidate.title) != null ? _c : null,
    renderer: (_d = toJson(candidate.renderer)) != null ? _d : null,
    features: features.map((feature) => {
      var _a2, _b2, _c2;
      const graphic = isRecord(feature) ? feature : {};
      const { [objectIdField]: _objectId, ...attributes } = isRecord(graphic.attributes) ? graphic.attributes : {};
      return {
        geometry: (_a2 = toJson(graphic.geometry)) != null ? _a2 : null,
        attributes,
        symbol: (_b2 = toJson(graphic.symbol)) != null ? _b2 : null,
        popupTemplate: (_c2 = toJson(graphic.popupTemplate)) != null ? _c2 : null
      };
    })
  });
}
function isClientSideLayer(layer) {
  return layer.type === "graphics" || isMemoryFeatureLayer(layer) || readOnlyCollections.has(layer);
}
function isMemoryFeatureLayer(layer) {
  return layer.type === "feature" && !layer.url && isRecord(layer.source) && layer.source.type === "memory";
}
function toJson(value) {
  return isRecord(value) && typeof value.toJSON === "function" ? value.toJSON() : value;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/agent/output/sdk-module-contract.ts
var CHARTS_SETUP_UTILS_BARE_ID = "@arcgis/charts-components/model/shared/setup-utils";
var CHARTS_SETUP_UTILS_ESM_ID = "@arcgis/charts-components/model/shared/setup-utils.js";
function toAppEsmModuleId(moduleId) {
  if (moduleId === CHARTS_SETUP_UTILS_BARE_ID) {
    return CHARTS_SETUP_UTILS_ESM_ID;
  }
  return moduleId.startsWith("esri/") ? `@arcgis/core/${moduleId.slice("esri/".length)}.js` : moduleId;
}
function isSupportedAppArcgisModuleId(moduleId) {
  return /^esri\/[A-Za-z0-9_/-]+$/u.test(moduleId) || /^@arcgis\/core\/[A-Za-z0-9_/-]+\.js$/u.test(moduleId) || moduleId === CHARTS_SETUP_UTILS_BARE_ID || moduleId === CHARTS_SETUP_UTILS_ESM_ID;
}
function isSensitiveAppArcgisModuleId(moduleId) {
  return /^@arcgis\/core\/(?:config(?:\.js)?$|identity(?:\/|\.js$|$))/iu.test(
    toAppEsmModuleId(moduleId)
  );
}

// src/frame/modules.ts
function loaderWindow() {
  return window;
}
function toEsmModuleId(moduleId) {
  return toAppEsmModuleId(moduleId);
}
function isSupportedArcgisModuleId(moduleId) {
  return isSupportedAppArcgisModuleId(moduleId);
}
function isSensitiveArcgisModuleId(moduleId) {
  return isSensitiveAppArcgisModuleId(moduleId);
}
function toLoadedModuleMap(moduleIds, modules) {
  const loaded = {};
  for (let index = 0; index < moduleIds.length; index += 1) {
    loaded[moduleIds[index]] = modules[index];
  }
  return loaded;
}
function loadArcgisModules(moduleIds, onLoad, onError) {
  let attempts = 0;
  function attempt() {
    if (typeof window === "undefined") {
      onError(new Error("The ArcGIS module loader requires a browser window."));
      return;
    }
    const host = loaderWindow();
    const captured = captureLoader(host);
    if (captured) {
      void captured.load(moduleIds).then((modules) => {
        removeAmbientEsmLoader(host);
        onLoad(toLoadedModuleMap(moduleIds, modules), captured.loadOne);
      }).catch(onError);
      return;
    }
    attempts += 1;
    if (attempts > 100) {
      onError(
        new Error("no ArcGIS module loader: neither window.require nor window.$arcgis appeared")
      );
      return;
    }
    setTimeout(attempt, 100);
  }
  attempt();
}
function isCoreEsmModuleId(esmModuleId) {
  return esmModuleId.startsWith("@arcgis/core/") && esmModuleId.endsWith(".js");
}
function captureLoader(host) {
  const esmImport = host.$arcgis && typeof host.$arcgis.import === "function" ? host.$arcgis.import.bind(host.$arcgis) : null;
  if (typeof host.require === "function") {
    const requireModules = host.require.bind(host);
    const loadCore = async (moduleIds) => await new Promise((resolve, reject) => {
      requireModules(
        moduleIds.map(toAmdModuleId),
        (...modules) => resolve(modules),
        reject
      );
    });
    const loadOne = async (moduleId) => {
      const esmId = toEsmModuleId(moduleId);
      if (!isCoreEsmModuleId(esmId)) {
        if (!esmImport) {
          throw new Error(`ArcGIS ESM loader ($arcgis.import) is required to load ${moduleId}.`);
        }
        return await esmImport(esmId);
      }
      return (await loadCore([moduleId]))[0];
    };
    const load = async (moduleIds) => {
      if (moduleIds.every((id) => isCoreEsmModuleId(toEsmModuleId(id)))) {
        return await loadCore(moduleIds);
      }
      return await Promise.all(moduleIds.map(loadOne));
    };
    return { load, loadOne };
  }
  if (esmImport) {
    const loadOne = async (moduleId) => await esmImport(toEsmModuleId(moduleId));
    return {
      load: async (moduleIds) => await Promise.all(moduleIds.map(loadOne)),
      loadOne
    };
  }
  return null;
}
function toAmdModuleId(moduleId) {
  if (moduleId.startsWith("esri/")) {
    return moduleId;
  }
  return `esri/${toEsmModuleId(moduleId).slice("@arcgis/core/".length, -".js".length)}`;
}
function removeAmbientEsmLoader(host) {
  Reflect.deleteProperty(host, "$arcgis");
  if (host.$arcgis !== void 0) {
    try {
      Object.defineProperty(host, "$arcgis", {
        value: void 0,
        configurable: true,
        writable: true
      });
    } catch {
      Reflect.set(host, "$arcgis", void 0);
    }
  }
}

// src/frame/public-parquet-items.ts
var PUBLIC_PORTAL = "https://www.arcgis.com";
var fallbackSources = /* @__PURE__ */ new WeakMap();
function readParquetItemPortal(layer) {
  var _a, _b, _c, _d, _e;
  if (layer.type !== "parquet" || !layer.id || ((_a = layer.data) == null ? void 0 : _a.type) === "files") return void 0;
  const item = (_c = (_b = layer.data) == null ? void 0 : _b.portalItem) != null ? _c : layer.portalItem;
  const itemId = parquetItemKey(item == null ? void 0 : item.id);
  const portal = item == null ? void 0 : item.portal;
  if (!itemId) return void 0;
  if (!(portal == null ? void 0 : portal.url)) return { layerId: layer.id, itemId, portalUrl: null };
  const portalUrl = (_e = capturedParquetPortalRoot((_d = portal.restUrl) != null ? _d : portal.url)) != null ? _e : null;
  const fallback = fallbackSources.get(portal);
  if (fallback && fallback.effectivePortalUrl !== portalUrl) fallbackSources.delete(portal);
  return {
    layerId: layer.id,
    itemId,
    portalUrl: (fallback == null ? void 0 : fallback.itemId) === itemId && fallback.effectivePortalUrl === portalUrl ? fallback.portalUrl : portalUrl
  };
}
async function loadItem(item, signal) {
  signal.throwIfAborted();
  const cancel = () => item.cancelLoad();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await item.load({ signal });
    return item;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
async function needsFallback(item) {
  try {
    await loadItem(item.clone(), AbortSignal.timeout(5e3));
    return false;
  } catch {
    return true;
  }
}
function previewItemRoute(sourcePortal, activePortal) {
  if (!activePortal) return;
  const primary = onlinePortalRoot(sourcePortal != null ? sourcePortal : activePortal);
  if (!primary) return;
  return {
    primary,
    allowFallback: !!onlinePortalRoot(activePortal) && new URL(primary).hostname.endsWith(".maps.arcgis.com")
  };
}
async function restoreParquetItemPortals(map, document2, loadModule, bindings = [], sourcePortalUrl) {
  var _a, _b, _c, _d, _e;
  const defaultPortal = capturedParquetPortalRoot(sourcePortalUrl);
  if (!bindings.length && !defaultPortal) return;
  const layers = parquetLayers(document2);
  const applicable = bindings.filter(
    (binding) => layers.some(
      (layer) => boundParquetPortal(layer.id, parquetItemId(layer), [binding]) !== void 0
    )
  );
  if (!applicable.length && !(defaultPortal && layers.some(parquetItemId))) return;
  await map.load();
  for (const layer of [...map.allLayers, ...map.allTables]) {
    if (layer.type !== "parquet") continue;
    for (const item of /* @__PURE__ */ new Set([layer.portalItem, (_a = layer.data) == null ? void 0 : _a.portalItem])) {
      if (!item) continue;
      const itemId = parquetItemKey(item.id);
      if (!itemId) continue;
      const portalUrl = (_b = boundParquetPortal(layer.id, itemId, applicable)) != null ? _b : defaultPortal;
      if (!portalUrl || !layers.some(
        (saved) => (!saved.id || saved.id === layer.id) && parquetItemId(saved) === itemId
      ))
        continue;
      if (portalUrl === capturedParquetPortalRoot((_e = (_c = item.portal) == null ? void 0 : _c.restUrl) != null ? _e : (_d = item.portal) == null ? void 0 : _d.url))
        continue;
      const PortalClass = await loadModule(
        "esri/portal/Portal"
      );
      item.portal = new PortalClass({ url: portalUrl });
    }
  }
}
async function bindPublicParquetItems(map, document2, portalUrl, loadModule, bindings = [], sourcePortalUrl) {
  var _a, _b, _c;
  await restoreParquetItemPortals(map, document2, loadModule, bindings, sourcePortalUrl);
  if (!onlinePortalRoot(portalUrl)) return;
  const ids = new Set(parquetLayers(document2).map(parquetItemId).filter(Boolean));
  if (!ids.size) return;
  await map.load();
  const items = /* @__PURE__ */ new Map();
  for (const layer of [...map.allLayers, ...map.allTables]) {
    if (layer.type !== "parquet") continue;
    const layerItems = /* @__PURE__ */ new Set([layer.portalItem, (_a = layer.data) == null ? void 0 : _a.portalItem]);
    for (const item of layerItems) {
      const key = parquetItemKey(item == null ? void 0 : item.id);
      if (!item || !key || !ids.has(key)) continue;
      const route = previewItemRoute((_b = item.portal) == null ? void 0 : _b.url, portalUrl);
      if (!(route == null ? void 0 : route.allowFallback)) continue;
      const itemUrl = (_c = item.itemUrl) != null ? _c : `${route.primary}/sharing/rest/content/items/${key}`;
      const entry = items.get(itemUrl);
      if (entry) entry.group.push(item);
      else items.set(itemUrl, { primary: route.primary, group: [item] });
    }
  }
  const failed = (await Promise.all(
    Array.from(
      items,
      async ([itemUrl, entry]) => await needsFallback(entry.group[0]) ? { itemUrl, ...entry } : null
    )
  )).filter((entry) => entry !== null);
  if (!failed.length) return;
  const lookup = await createPublicItemLookup(loadModule);
  await Promise.all(
    failed.map(async ({ itemUrl, primary, group }) => {
      const candidate = await lookup(group[0], itemUrl, primary, AbortSignal.timeout(5e3));
      if (!candidate) return;
      for (const target of group) target.portal = candidate.portal;
    })
  );
}
async function resolveLayerItemForAdd(id, portalUrl, sourcePortalUrl, loadModule, responseDeadline = Date.now() + APP_RUNTIME_COMMAND_TIMING.mainResponseTimeoutMs) {
  var _a, _b, _c;
  if (!loadModule || !parquetItemKey(id)) return { id };
  const route = previewItemRoute(sourcePortalUrl, portalUrl);
  if (portalUrl && sourcePortalUrl && !route) {
    const source = capturedParquetPortalRoot(sourcePortalUrl);
    if (!source || source !== capturedParquetPortalRoot(portalUrl)) {
      throw new Error(
        "This item belongs to a different Portal. Switch to its Portal before adding it."
      );
    }
  }
  if (!route || !sourcePortalUrl && !route.allowFallback) return { id };
  const ItemClass = await loadModule(
    "esri/portal/PortalItem"
  );
  const PortalClass = await loadModule(
    "esri/portal/Portal"
  );
  const item = new ItemClass({
    id,
    ...sourcePortalUrl ? { portal: new PortalClass({ url: route.primary }) } : {}
  });
  const actual = previewItemRoute((_b = (_a = item.portal) == null ? void 0 : _a.url) != null ? _b : route.primary, portalUrl);
  const itemUrl = (_c = item.itemUrl) != null ? _c : `${route.primary}/sharing/rest/content/items/${id}`;
  const remaining = responseDeadline - Date.now() - 2e3;
  if (remaining <= 0) throw new DOMException("Layer materialization timed out.", "TimeoutError");
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(remaining)]);
  if (!(actual == null ? void 0 : actual.allowFallback)) return await loadItem(item, signal);
  let startFallback;
  const fallbackStart = new Promise((resolve) => {
    startFallback = resolve;
  });
  const timer = setTimeout(startFallback, 1500);
  let primaryError;
  const primary = loadItem(item, signal).catch((error) => {
    if (!signal.aborted) primaryError = error;
    startFallback();
    throw error;
  });
  const fallback = fallbackStart.then(async () => {
    signal.throwIfAborted();
    const lookup = await createPublicItemLookup(loadModule);
    const candidate = await lookup(item, itemUrl, actual.primary, signal);
    if (candidate) return candidate;
    throw new Error("Public Parquet item unavailable.");
  });
  try {
    const timedOut = new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
    return await Promise.race([Promise.any([primary, fallback]), timedOut]);
  } catch (error) {
    throw primaryError != null ? primaryError : signal.aborted ? signal.reason : error;
  } finally {
    clearTimeout(timer);
    stop.abort();
    startFallback();
  }
}
async function createPublicItemLookup(loadModule) {
  const [manager, PortalClass, ItemClass] = await Promise.all([
    loadModule("esri/identity/IdentityManager"),
    loadModule("esri/portal/Portal"),
    loadModule("esri/portal/PortalItem")
  ]);
  return async (original, itemUrl, primary, signal) => {
    signal.throwIfAborted();
    const id = parquetItemKey(original.id);
    const identity = manager.findCredential(`${new URL(itemUrl).origin}/sharing/rest`);
    if (!id || manager.findCredential(itemUrl) !== identity) return;
    const portal = new PortalClass({
      url: PUBLIC_PORTAL,
      authMode: identity ? "no-prompt" : "anonymous"
    });
    const candidate = new ItemClass({ id, portal });
    const sameReader = () => {
      const providerUrl = candidate.itemCdnUrl;
      return candidate.itemUrl && manager.findCredential(candidate.itemUrl) === identity && manager.findCredential(providerUrl != null ? providerUrl : candidate.itemUrl) === identity;
    };
    if (!sameReader()) return;
    try {
      await loadItem(candidate, signal);
      if (candidate.type === "Parquet Feature Layer" && candidate.access === "public" && parquetItemKey(candidate.id) === id && sameReader()) {
        const effectivePortalUrl = onlinePortalRoot(candidate.portal.url);
        if (effectivePortalUrl)
          fallbackSources.set(candidate.portal, {
            itemId: id,
            portalUrl: primary,
            effectivePortalUrl
          });
        return candidate;
      }
    } catch {
    }
  };
}

// src/frame/view.ts
var MODULE_IDS = [
  "esri/WebMap",
  "esri/WebScene",
  "esri/Basemap",
  "esri/views/MapView",
  "esri/views/SceneView",
  "esri/layers/FeatureLayer",
  "esri/layers/GraphicsLayer",
  "esri/layers/GroupLayer",
  "esri/Graphic",
  "esri/Viewpoint",
  "esri/identity/IdentityManager",
  "esri/config"
];
function collectionLength(value) {
  const collection = asRecord(value);
  const length = collection == null ? void 0 : collection.length;
  if (typeof length === "number") {
    return length;
  }
  return typeof (collection == null ? void 0 : collection.toArray) === "function" ? collection.toArray().length : 0;
}
function declaresBasemapLayers(document2, map) {
  const baseMap = asRecord(document2.baseMap);
  if (Array.isArray(baseMap == null ? void 0 : baseMap.baseMapLayers) && baseMap.baseMapLayers.length > 0) {
    return true;
  }
  const basemap = asRecord(map.basemap);
  return Boolean(basemap) && (collectionLength(basemap == null ? void 0 : basemap.baseLayers) > 0 || collectionLength(basemap == null ? void 0 : basemap.referenceLayers) > 0);
}
function observeViewResize(container, view) {
  if (typeof ResizeObserver === "undefined") {
    return () => void 0;
  }
  let scheduled = false;
  const observer = new ResizeObserver(() => {
    if (scheduled) {
      return;
    }
    scheduled = true;
    requestAnimationFrame(() => {
      var _a;
      scheduled = false;
      (_a = view.resize) == null ? void 0 : _a.call(view);
    });
  });
  observer.observe(container);
  return () => observer.disconnect();
}
function suppressViewFocusFrame(container) {
  container.style.setProperty("--arcgis-internal-view-outline", "none");
  container.style.setProperty("--esri-view-outline", "none");
}
function restoreBuiltInTerrain(map, mapDocument) {
  const ground = asRecord(mapDocument.ground);
  const groundId = typeof (ground == null ? void 0 : ground.groundId) === "string" ? ground.groundId.trim() : "";
  if (!groundId) {
    return void 0;
  }
  const customGroundLayers = readGroundLayers(map.ground);
  map.ground = groundId;
  const restoredGround = asRecord(map.ground);
  const restoredGroundLayers = asRecord(restoredGround == null ? void 0 : restoredGround.layers);
  const addGroundLayer = restoredGroundLayers == null ? void 0 : restoredGroundLayers.add;
  if (typeof addGroundLayer !== "function") {
    return groundId;
  }
  customGroundLayers.forEach((layer) => addGroundLayer.call(restoredGroundLayers, layer));
  return groundId;
}
function readGroundLayers(ground) {
  var _a;
  const layers = asRecord((_a = asRecord(ground)) == null ? void 0 : _a.layers);
  if (typeof (layers == null ? void 0 : layers.toArray) !== "function") {
    return [];
  }
  const values = layers.toArray();
  return Array.isArray(values) ? values : [];
}
function asRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function readInitialView(viewpoint, scene) {
  const camera = asRecord(viewpoint == null ? void 0 : viewpoint.camera);
  if (scene && camera) {
    return { camera };
  }
  const target = asRecord(viewpoint == null ? void 0 : viewpoint.targetGeometry);
  const scale = typeof (viewpoint == null ? void 0 : viewpoint.scale) === "number" && viewpoint.scale > 0 ? viewpoint.scale : null;
  const rotation = !scene && typeof (viewpoint == null ? void 0 : viewpoint.rotation) === "number" && viewpoint.rotation !== 0 ? { rotation: viewpoint.rotation } : {};
  if (typeof (target == null ? void 0 : target.xmin) === "number" && typeof target.ymin === "number") {
    return { extent: target, ...rotation };
  }
  if (typeof (target == null ? void 0 : target.x) === "number" && typeof target.y === "number") {
    return { center: target, ...scale ? { scale } : {}, ...rotation };
  }
  return scene ? {
    camera: {
      position: { ...DEFAULT_VIEW_CENTER, z: DEFAULT_VIEW_ALTITUDE },
      heading: 0,
      tilt: 0
    }
  } : { center: { ...DEFAULT_VIEW_CENTER }, scale: DEFAULT_VIEW_SCALE };
}
function readInitialViewpoint(mapDocument) {
  var _a;
  return asRecord((_a = asRecord(mapDocument.initialState)) == null ? void 0 : _a.viewpoint);
}
function initialViewKey(viewpoint) {
  var _a;
  const target = asRecord(viewpoint == null ? void 0 : viewpoint.targetGeometry);
  const position = asRecord((_a = asRecord(viewpoint == null ? void 0 : viewpoint.camera)) == null ? void 0 : _a.position);
  const place = target != null ? target : position ? {
    x: position.x,
    y: position.y,
    ...position.spatialReference ? { spatialReference: position.spatialReference } : {}
  } : null;
  return place ? sortedJson(place) : "";
}
function sortedJson(value) {
  return JSON.stringify(value, (_key, nested) => {
    const record = asRecord(nested);
    return record ? Object.fromEntries(Object.entries(record).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : nested;
  });
}
function readOpeningViewpoint(mapDocument, sessionView) {
  const initialViewpoint = readInitialViewpoint(mapDocument);
  return sessionView && sessionView.initialViewKey === initialViewKey(initialViewpoint) ? sessionView.viewpoint : initialViewpoint;
}
function initView(config, mapDocument, sessionView = null, page = null) {
  const container = document.getElementById("app-view");
  if (!container) {
    return Promise.reject(new Error("The app map container is missing."));
  }
  return new Promise((resolve, reject) => {
    loadArcgisModules(
      MODULE_IDS,
      async (modules, moduleLoader) => {
        var _a, _b, _c, _d, _e, _f, _g;
        try {
          const portalUrl = (_c = (_b = registerRuntimeAuth(
            modules["esri/identity/IdentityManager"],
            modules["esri/config"],
            config.nova.origin.portalUrl
          )) != null ? _b : (_a = modules["esri/config"]) == null ? void 0 : _a.portalUrl) != null ? _c : config.nova.origin.portalUrl;
          const scene = isScene(config);
          const savedParquetScene = scene && parquetLayers(mapDocument).length > 0;
          const savedParquetTables = scene ? void 0 : parquetTableNames(mapDocument);
          const Document = modules[scene ? "esri/WebScene" : "esri/WebMap"];
          const View = modules[scene ? "esri/views/SceneView" : "esri/views/MapView"];
          if (!(Document == null ? void 0 : Document.fromJSON) || !View) {
            throw new Error("The ArcGIS Map or View module is unavailable.");
          }
          const { document: readableDocument, collections } = splitRuntimeFeatureCollections(
            mapDocument,
            scene
          );
          const map = Document.fromJSON(readableDocument);
          if (!scene && isManagedPreviewLocation(window.location)) {
            await bindPublicParquetItems(
              map,
              readableDocument,
              portalUrl,
              moduleLoader,
              config.nova.parquetItemPortals,
              config.nova.origin.portalUrl
            );
          } else if (!scene) {
            await restoreParquetItemPortals(
              map,
              readableDocument,
              moduleLoader,
              config.nova.parquetItemPortals,
              config.nova.origin.portalUrl
            );
          }
          if (!scene) {
            (_d = map.when) == null ? void 0 : _d.call(
              map,
              () => rememberFeatureCollectionGroups(
                map,
                readableDocument,
                Document
              )
            );
          }
          if (collections.length > 0) {
            restoreFeatureCollections(
              map,
              collections,
              modules["esri/layers/FeatureLayer"],
              modules["esri/layers/GroupLayer"],
              modules["esri/layers/GraphicsLayer"],
              modules["esri/Graphic"]
            );
          }
          if (!declaresBasemapLayers(mapDocument, map)) {
            const Basemap = modules["esri/Basemap"];
            const fallback = (_e = Basemap == null ? void 0 : Basemap.fromId(
              scene ? DEFAULT_BLANK_SCENE_BASEMAP_ID : DEFAULT_BLANK_MAP_BASEMAP_ID
            )) != null ? _e : null;
            if (fallback) {
              map.basemap = fallback;
              void Promise.resolve((_f = fallback.load) == null ? void 0 : _f.call(fallback)).catch((error) => {
                reportError("the fallback basemap could not be loaded", error);
              });
            }
          }
          const builtInGroundId = scene ? restoreBuiltInTerrain(map, mapDocument) : void 0;
          const appPresentation = config.nova.presentationMode === "app";
          const initialView = readInitialView(
            readOpeningViewpoint(mapDocument, sessionView),
            scene
          );
          const initialViewpoint = readInitialViewpoint(mapDocument);
          const resources = {
            map,
            modules,
            moduleLoader,
            ...(savedParquetTables == null ? void 0 : savedParquetTables.length) ? { savedParquetTables } : {},
            ...savedParquetScene ? { savedParquetScene } : {},
            ...initialViewpoint ? { initialViewpoint } : {},
            ...builtInGroundId ? { builtInGroundId } : {},
            ...portalUrl ? { portalUrl } : {}
          };
          if (page) {
            const view2 = await page.openView(map, initialView, moduleLoader);
            if (scene) recoverStalledSceneGoTo(view2);
            resolve({ ...resources, view: view2 });
            return;
          }
          suppressViewFocusFrame(container);
          const view = new View({
            container,
            map,
            popup: appPresentation ? { defaultPopupTemplateEnabled: true } : null,
            popupEnabled: appPresentation,
            ...initialView
          });
          if (scene) {
            recoverStalledSceneGoTo(view);
          }
          (_g = view.when) == null ? void 0 : _g.call(
            view,
            () => {
              const stopObservingResize = observeViewResize(container, view);
              window.addEventListener("pagehide", stopObservingResize, { once: true });
              resolve({ ...resources, view });
            },
            (error) => reject(error)
          );
        } catch (error) {
          reportError("app view could not be initialized", error);
          reject(error);
        }
      },
      reject
    );
  });
}
function restoreFeatureCollections(map, collections, FeatureLayer, GroupLayer, GraphicsLayer, Graphic) {
  var _a;
  const document2 = map;
  (_a = document2.when) == null ? void 0 : _a.call(document2, () => {
    var _a2, _b, _c, _d;
    for (const { index, json, parentId, sourceLayerType } of collections) {
      try {
        const layer = sourceLayerType === "graphics" ? readEmbeddedGraphicsCollectionLayer(GraphicsLayer, Graphic, FeatureLayer, json) : isFeatureCollectionGroup(json) ? readEmbeddedFeatureCollectionGroup(GroupLayer, FeatureLayer, json) : readEmbeddedFeatureCollectionLayer(FeatureLayer, json);
        const target = parentId ? (_b = (_a2 = document2.findLayerById) == null ? void 0 : _a2.call(document2, parentId)) == null ? void 0 : _b.layers : document2;
        (_c = target == null ? void 0 : target.add) == null ? void 0 : _c.call(target, layer, index);
      } catch (error) {
        reportError(`the layer "${String((_d = json.title) != null ? _d : json.id)}" could not be restored`, error);
      }
    }
  });
}
function recoverStalledSceneGoTo(view) {
  const goTo = view.goTo;
  if (typeof goTo !== "function") {
    return;
  }
  view.goTo = async (target, options) => {
    try {
      return await goTo.call(view, target, options);
    } catch (error) {
      if ((error == null ? void 0 : error.name) !== "GotoAnimation:missing-animation") {
        throw error;
      }
      return await goTo.call(view, target, { ...options, animate: false });
    }
  };
}

// src/agent/output/owned-graphics-layer.ts
var OWNED_GRAPHICS_LAYER_PREFIX = "nova-graphics-";
var DEFAULT_COLLECTION_ID = "project-graphics";
var GEOMETRY_LAYER_SUFFIX = /--(?:polyline|polygon|multipoint)$/u;
function readOwnedGraphicsCollectionId(layerId) {
  return layerId.startsWith(OWNED_GRAPHICS_LAYER_PREFIX) ? layerId.slice(OWNED_GRAPHICS_LAYER_PREFIX.length).replace(GEOMETRY_LAYER_SUFFIX, "") : null;
}
function isDefaultOwnedGraphicsCollectionId(collectionId) {
  return collectionId === DEFAULT_COLLECTION_ID;
}
var PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS_LIST = [
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.graphicId,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.title,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.description,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.origin,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.visible,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.createdAt,
  PERSISTENT_GRAPHIC_ATTRIBUTE_KEYS.updatedAt
];
function readOwnedGraphicId(graphic) {
  return readPersistentGraphicAttributes(isRecord2(graphic.attributes) ? graphic.attributes : null).graphicId;
}
function toPersistentGraphicDescriptor(graphic, collectionId, collectionTitle, index) {
  var _a, _b, _c, _d, _e;
  const attributes = readPersistentGraphicAttributes(
    isRecord2(graphic.attributes) ? graphic.attributes : null
  );
  const geometry = requireGraphicGeometry(graphic, index);
  const geometryType = inferPersistentGraphicGeometryType(geometry);
  const { title, description } = attributes;
  const style = attributes.style;
  const symbol = isRecord2(graphic.symbol) ? structuredClone(graphic.symbol) : void 0;
  const popupTemplate = isRecord2(graphic.popupTemplate) ? structuredClone(graphic.popupTemplate) : void 0;
  const readTimestamp = Date.now();
  return {
    graphicId: (_a = attributes.graphicId) != null ? _a : `graphic-${index + 1}`,
    ...title ? { title } : {},
    ...description ? { description } : {},
    geometryType,
    geometry,
    ...style ? { style } : {},
    ...Object.keys(attributes.source).length > 0 ? { attributes: attributes.source } : {},
    ...symbol ? { symbol } : {},
    ...popupTemplate ? { popupTemplate } : {},
    visible: (_b = attributes.visible) != null ? _b : true,
    origin: (_c = attributes.origin) != null ? _c : "agent",
    ...isDefaultOwnedGraphicsCollectionId(collectionId) ? {} : {
      group: {
        groupId: collectionId,
        groupName: collectionTitle
      }
    },
    createdAt: (_d = attributes.createdAt) != null ? _d : readTimestamp,
    updatedAt: (_e = attributes.updatedAt) != null ? _e : readTimestamp
  };
}
function toPersistentGraphicSummaryDescriptor(graphic) {
  return {
    graphicId: graphic.graphicId,
    ...graphic.title ? { title: graphic.title } : {},
    ...graphic.description ? { description: graphic.description } : {},
    geometrySummary: {
      geometryType: graphic.geometryType,
      spatialReferenceWkid: readSpatialReferenceWkid(graphic.geometry),
      ...readGeometryExtent(graphic.geometry) ? { extent: readGeometryExtent(graphic.geometry) } : {},
      ...readGeometryPointCount(graphic.geometryType, graphic.geometry) ? { pointCount: readGeometryPointCount(graphic.geometryType, graphic.geometry) } : {}
    },
    ...graphic.style ? { style: graphic.style } : {},
    visible: graphic.visible,
    origin: graphic.origin,
    ...graphic.group ? { group: graphic.group } : {},
    createdAt: graphic.createdAt,
    updatedAt: graphic.updatedAt
  };
}
function requireGraphicGeometry(graphic, index) {
  if (!isRecord2(graphic.geometry)) {
    throw new Error(`Owned app graphic at index ${index} is missing geometry.`);
  }
  return structuredClone(graphic.geometry);
}
function inferPersistentGraphicGeometryType(geometry) {
  if ("x" in geometry && "y" in geometry) {
    return "point";
  }
  if ("paths" in geometry) {
    return "polyline";
  }
  if ("rings" in geometry) {
    return "polygon";
  }
  if ("points" in geometry) {
    return "multipoint";
  }
  if ("xmin" in geometry && "ymin" in geometry && "xmax" in geometry && "ymax" in geometry) {
    return "extent";
  }
  throw new Error("Owned app graphic geometry uses an unsupported shape.");
}
function readSpatialReferenceWkid(geometry) {
  const reference = isRecord2(geometry.spatialReference) ? geometry.spatialReference : null;
  return typeof (reference == null ? void 0 : reference.wkid) === "number" ? reference.wkid : void 0;
}
function readGeometryExtent(geometry) {
  if ("xmin" in geometry && "ymin" in geometry && "xmax" in geometry && "ymax" in geometry) {
    return {
      xmin: geometry.xmin,
      ymin: geometry.ymin,
      xmax: geometry.xmax,
      ymax: geometry.ymax,
      ...geometry.spatialReference ? { spatialReference: geometry.spatialReference } : {}
    };
  }
  return void 0;
}
function readGeometryPointCount(geometryType, geometry) {
  switch (geometryType) {
    case "point":
      return 1;
    case "multipoint":
      return "points" in geometry ? geometry.points.length : void 0;
    case "polyline":
      return "paths" in geometry ? geometry.paths.reduce((count, path) => count + path.length, 0) : void 0;
    case "polygon":
      return "rings" in geometry ? geometry.rings.reduce((count, ring) => count + ring.length, 0) : void 0;
    case "extent":
      return 4;
    default:
      return void 0;
  }
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/protocol/assistant-agents.ts
var APP_CHAT_ID = "ai-chat";
function appChats(artifact) {
  var _a, _b;
  const { aiChat } = artifact.nova;
  if (aiChat) {
    const { agents, instruction } = aiChat;
    return [
      {
        id: APP_CHAT_ID,
        config: {
          agents,
          ...instruction ? { instruction: { text: instruction, source: "agent" } } : {}
        }
      }
    ];
  }
  return ((_b = (_a = artifact.app) == null ? void 0 : _a.widgets) != null ? _b : []).flatMap(
    ({ id, type, config }) => type === "assistant" ? [{ id, config: config != null ? config : {} }] : []
  );
}

// src/frame/app-stylesheet.ts
var APP_STYLESHEET_ID = "app-own-stylesheet";
var request = 0;
async function setAppStylesheet(href, beforeReplace) {
  var _a;
  const current = ++request;
  const link = await loadStylesheet(href);
  if (current !== request) {
    link.remove();
    return;
  }
  try {
    beforeReplace == null ? void 0 : beforeReplace();
  } catch (error) {
    link.remove();
    throw error;
  }
  (_a = document.getElementById(APP_STYLESHEET_ID)) == null ? void 0 : _a.remove();
  link.id = APP_STYLESHEET_ID;
}
async function loadStylesheet(href, after) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  await new Promise((resolve, reject) => {
    link.addEventListener("load", () => resolve(), { once: true });
    link.addEventListener(
      "error",
      () => reject(new Error(`The App stylesheet ${href} did not load.`)),
      { once: true }
    );
    if (after) after.after(link);
    else document.head.append(link);
  }).catch((error) => {
    link.remove();
    throw error;
  });
  return link;
}

// src/frame/values.ts
function serializeValue(value) {
  if (value && typeof value === "object" && typeof value.toJSON === "function") {
    return value.toJSON();
  }
  return value;
}
function serializeRendererAppearance(renderer, mapType) {
  const serialized = serializeValue(renderer);
  return mapType === "webscene" ? restoreSceneMarkerColors(serialized, renderer) : serialized;
}
function restoreSceneMarkerColors(serialized, live) {
  if (Array.isArray(serialized) && Array.isArray(live)) {
    return serialized.map((entry, index) => restoreSceneMarkerColors(entry, live[index]));
  }
  if (!isRecord3(serialized) || !isRecord3(live)) return serialized;
  if (serialized.type === "esriSMS" && (serialized.style === "esriSMSCross" || serialized.style === "esriSMSX") && serialized.color === void 0 && isRecord3(live.color) && typeof live.color.toRgba === "function") {
    const [red, green, blue, alpha] = live.color.toRgba();
    return { ...serialized, color: [red, green, blue, Math.round(alpha * 255)] };
  }
  return Object.fromEntries(
    Object.entries(serialized).map(([key, value]) => [
      key,
      restoreSceneMarkerColors(value, live[key])
    ])
  );
}
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/frame/feature-helpers.ts
function toSelectionObjectId(layerId, featureId) {
  if (!/^-?\d+$/u.test(featureId)) {
    throw new Error(
      `Feature id ${featureId} cannot be mapped to a stable object id for live selection highlighting on layer ${layerId}.`
    );
  }
  const objectId = Number(featureId);
  if (!Number.isSafeInteger(objectId)) {
    throw new Error(
      `Feature id ${featureId} is outside the supported object id range for live selection highlighting on layer ${layerId}.`
    );
  }
  return objectId;
}
function toQueryPreviewFeatureDescriptor(layerId, objectIdField, feature, index) {
  var _a;
  return {
    layerId,
    featureId: resolveFeatureId(layerId, objectIdField, feature, index),
    attributes: (_a = feature.attributes) != null ? _a : {}
  };
}
function toQueryFeatureDescriptor(layerId, objectIdField, feature, index) {
  var _a;
  return {
    layerId,
    featureId: resolveFeatureId(layerId, objectIdField, feature, index),
    attributes: (_a = feature.attributes) != null ? _a : {},
    geometry: serializeValue(feature.geometry)
  };
}
function resolveFeatureId(layerId, objectIdField, feature, index) {
  var _a, _b, _c, _d, _e;
  const attributes = (_a = feature.attributes) != null ? _a : {};
  const featureId = (_e = (_d = (_c = (_b = feature.getObjectId) == null ? void 0 : _b.call(feature)) != null ? _c : objectIdField ? attributes[objectIdField] : void 0) != null ? _d : attributes.OBJECTID) != null ? _e : `${layerId}:${index}`;
  return String(featureId);
}
function toGeoprocessingFeatureCollection(layer, features, layerId, resultSpatialReference) {
  var _a, _b, _c, _d, _e;
  const fields = ((_a = layer.fields) != null ? _a : []).flatMap((field) => {
    if (!field.name) {
      return [];
    }
    return [
      {
        name: field.name,
        ...field.alias ? { alias: field.alias } : {},
        type: toGeoprocessingFieldType(field.type),
        ...typeof field.nullable === "boolean" ? { nullable: field.nullable } : {}
      }
    ];
  });
  const geometryType = toGeoprocessingGeometryType(layer.geometryType);
  const resolvedSpatialReference = (_e = (_b = toSpatialReference(serializeValue(resultSpatialReference))) != null ? _b : toSpatialReference(serializeValue(layer.spatialReference))) != null ? _e : toSpatialReference(
    serializeValue(
      (_d = (_c = features[0]) == null ? void 0 : _c.geometry) == null ? void 0 : _d.spatialReference
    )
  );
  const spatialReference = resolvedSpatialReference ? { ...resolvedSpatialReference } : void 0;
  return {
    layers: [
      {
        layerDefinition: {
          id: layerId,
          ...layer.title ? { name: layer.title } : {},
          ...geometryType ? { geometryType } : {},
          ...layer.objectIdField ? { objectIdField: layer.objectIdField } : {},
          ...layer.displayField ? { displayField: layer.displayField } : {},
          ...spatialReference ? { spatialReference } : {},
          ...fields.length > 0 ? { fields } : {}
        },
        featureSet: {
          ...geometryType ? { geometryType } : {},
          ...spatialReference ? { spatialReference } : {},
          ...fields.length > 0 ? { fields } : {},
          features: features.map((feature) => ({
            ...feature.attributes ? { attributes: { ...feature.attributes } } : {},
            ...feature.geometry ? { geometry: serializeValue(feature.geometry) } : {}
          }))
        }
      }
    ]
  };
}
function toGeoprocessingGeometryType(geometryType) {
  switch (geometryType) {
    case "point":
      return "esriGeometryPoint";
    case "polyline":
      return "esriGeometryPolyline";
    case "polygon":
      return "esriGeometryPolygon";
    case "multipoint":
      return "esriGeometryMultipoint";
    default:
      return geometryType;
  }
}
function toGeoprocessingFieldType(fieldType) {
  switch (fieldType) {
    case "oid":
      return "esriFieldTypeOID";
    case "string":
      return "esriFieldTypeString";
    case "small-integer":
      return "esriFieldTypeSmallInteger";
    case "integer":
      return "esriFieldTypeInteger";
    case "long":
      return "esriFieldTypeBigInteger";
    case "single":
      return "esriFieldTypeSingle";
    case "double":
      return "esriFieldTypeDouble";
    case "date":
      return "esriFieldTypeDate";
    case "guid":
      return "esriFieldTypeGUID";
    case "global-id":
      return "esriFieldTypeGlobalID";
    default:
      return fieldType != null ? fieldType : "esriFieldTypeString";
  }
}
function aggregateStatisticValue(records, definition) {
  if (definition.statisticType === "count") {
    return records.length;
  }
  const values = records.map((record) => definition.fieldName ? record[definition.fieldName] : void 0).filter((value) => typeof value === "number" && Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }
  switch (definition.statisticType) {
    case "sum":
      return values.reduce((total, value) => total + value, 0);
    case "avg":
      return values.reduce((total, value) => total + value, 0) / values.length;
    case "min":
      return Math.min(...values);
    case "max":
      return Math.max(...values);
    case "stddev": {
      const mean = values.reduce((total, value) => total + value, 0) / values.length;
      const variance = values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance);
    }
    default:
      return null;
  }
}
function sortAggregateRows(rows, orderByFields) {
  const [first] = orderByFields;
  if (!first) {
    return rows;
  }
  const [fieldName, rawDirection] = first.trim().split(/\s+/u);
  const direction = (rawDirection == null ? void 0 : rawDirection.toUpperCase()) === "DESC" ? -1 : 1;
  return [...rows].sort((left, right) => {
    var _a, _b, _c, _d;
    const leftValue = (_b = left.statistics[fieldName]) != null ? _b : (_a = left.groupValues) == null ? void 0 : _a[fieldName];
    const rightValue = (_d = right.statistics[fieldName]) != null ? _d : (_c = right.groupValues) == null ? void 0 : _c[fieldName];
    if (leftValue === rightValue) {
      return 0;
    }
    if (leftValue == null) {
      return 1;
    }
    if (rightValue == null) {
      return -1;
    }
    return leftValue > rightValue ? direction : -direction;
  });
}
function applySelectionMode(currentIds, requestedIds, mode) {
  switch (mode) {
    case "replace":
      return [...requestedIds];
    case "add":
      return [.../* @__PURE__ */ new Set([...currentIds, ...requestedIds])];
    case "remove":
      return currentIds.filter((id) => !requestedIds.includes(id));
    default:
      return [...requestedIds];
  }
}
function buildFeatureIdWhereClause(objectIdField, featureIds) {
  if (!objectIdField || featureIds.length === 0) {
    return void 0;
  }
  const literals = featureIds.map(
    (featureId) => /^-?\d+(?:\.\d+)?$/u.test(featureId) ? featureId : `'${featureId.replace(/'/gu, "''")}'`
  );
  return `${objectIdField} IN (${literals.join(", ")})`;
}
function orderFeaturesByRequestedIds(features, featureIds) {
  const order = new Map(featureIds.map((featureId, index) => [featureId, index]));
  return [...features].sort(
    (left, right) => {
      var _a, _b;
      return ((_a = order.get(left.featureId)) != null ? _a : Number.MAX_SAFE_INTEGER) - ((_b = order.get(right.featureId)) != null ? _b : Number.MAX_SAFE_INTEGER);
    }
  );
}
function toServiceSpatialRelationship(value) {
  switch (value) {
    case "within-filter":
      return "contains";
    case "contains-filter":
      return "within";
    default:
      return value;
  }
}
function toExtent(value) {
  if (!isRecord3(value)) {
    return void 0;
  }
  return typeof value.xmin === "number" && typeof value.ymin === "number" && typeof value.xmax === "number" && typeof value.ymax === "number" ? {
    xmin: value.xmin,
    ymin: value.ymin,
    xmax: value.xmax,
    ymax: value.ymax,
    ...toSpatialReference(value.spatialReference) ? { spatialReference: toSpatialReference(value.spatialReference) } : {}
  } : void 0;
}
function toSpatialReference(value) {
  if (!isRecord3(value) || typeof value.wkid !== "number") {
    return void 0;
  }
  return {
    wkid: value.wkid,
    ...typeof value.wkt === "string" ? { wkt: value.wkt } : {}
  };
}
function toEpochMillis(value) {
  return value instanceof Date ? value.getTime() : value;
}
function readGraphic(fromJSON, json) {
  const symbol = isRecord3(json.symbol) ? json.symbol : null;
  const popupTemplate = isRecord3(json.popupTemplate) ? json.popupTemplate : null;
  const constructorSymbol = symbol && typeof symbol.type === "string" && !symbol.type.startsWith("esri") && symbol.type !== "CIMSymbolReference";
  const constructorPopup = popupTemplate !== null && "content" in popupTemplate;
  if (!constructorSymbol && !constructorPopup) {
    return fromJSON(json);
  }
  const graphic = fromJSON({
    ...json,
    ...constructorSymbol ? { symbol: void 0 } : {},
    ...constructorPopup ? { popupTemplate: void 0 } : {}
  });
  if (constructorSymbol) {
    graphic.symbol = symbol;
  }
  if (constructorPopup) {
    graphic.popupTemplate = popupTemplate;
  }
  return graphic;
}
function collectSymbolTypes(renderer) {
  const types = [];
  const read = (value) => {
    if (!isRecord3(value)) {
      return;
    }
    if (typeof value.type === "string") {
      types.push(value.type);
    }
  };
  read(renderer.symbol);
  read(renderer.defaultSymbol);
  for (const key of ["uniqueValueInfos", "classBreakInfos"]) {
    const infos = renderer[key];
    if (Array.isArray(infos)) {
      for (const info of infos) {
        read(isRecord3(info) ? info.symbol : null);
      }
    }
  }
  return types;
}

// src/frame/controller-support.ts
var MAX_OBJECT_ID_SUGGESTIONS = 20;
function readScriptTimeout(value) {
  return appRuntimeScriptTimeoutMs(value);
}
function readApprovedScriptModulePaths(value) {
  if (!Array.isArray(value) || !value.every(
    (moduleId) => typeof moduleId === "string" && isSupportedArcgisModuleId(moduleId) && !isSensitiveArcgisModuleId(moduleId)
  )) {
    throw new Error("App code execution requires its exact preflight-approved module paths.");
  }
  return new Set(value);
}
function readWorkspaceModulePath(value, command) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${command} requires a modulePath.`);
  }
  return value;
}
function readModuleEntry(value, modulePath) {
  const entry = isRecord3(value) ? value.default : void 0;
  if (typeof entry !== "function") {
    throw new Error(`Module "${modulePath}" must export one default function.`);
  }
  return entry;
}
function requireRecord(value, error) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(error);
  }
  return value;
}
function readObjectIdentity(value, name) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`app.objects requires a non-empty ${name}.`);
  }
  return value;
}
function readFeatureIdentities(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("app.objects.getFeatures requires one or more feature ids.");
  }
  const featureIds = value.map((featureId, index) => {
    if (typeof featureId === "number" && Number.isFinite(featureId)) {
      return featureId;
    }
    if (typeof featureId === "string" && featureId.trim().length > 0) {
      return featureId;
    }
    throw new Error(`app.objects received an invalid feature id at index ${index}.`);
  });
  if (new Set(featureIds.map(String)).size !== featureIds.length) {
    throw new Error("app.objects.getFeatures requires unique feature ids.");
  }
  return featureIds;
}
function quoteValue(value) {
  return JSON.stringify(value);
}
function quoteValues(values) {
  return values.map(quoteValue).join(", ");
}
function describeAvailableIds(kind, values) {
  const uniqueValues = [...new Set(values)];
  if (uniqueValues.length === 0) {
    return `No ${kind} IDs are available.`;
  }
  const visibleValues = uniqueValues.slice(0, MAX_OBJECT_ID_SUGGESTIONS);
  const truncation = uniqueValues.length > visibleValues.length ? ` Only the first ${MAX_OBJECT_ID_SUGGESTIONS} are shown.` : "";
  return `Available ${kind} IDs: ${quoteValues(visibleValues)}.${truncation}`;
}
function readExactFeatureObjectId(objectIdField, feature) {
  var _a, _b, _c, _d, _e;
  const objectId = (_e = (_c = (_a = feature.getObjectId) == null ? void 0 : _a.call(feature)) != null ? _c : objectIdField ? (_b = feature.attributes) == null ? void 0 : _b[objectIdField] : void 0) != null ? _e : (_d = feature.attributes) == null ? void 0 : _d.OBJECTID;
  return objectId === null || objectId === void 0 ? null : String(objectId);
}
function describeUnwrittenValues(messages, liveLayerIds) {
  return [
    ...new Set(
      messages.flatMap((entry) => {
        var _a, _b;
        const targetId = (_b = (_a = entry.details) == null ? void 0 : _a.target) == null ? void 0 : _b.id;
        return typeof targetId === "string" && liveLayerIds.has(targetId) || !entry.message ? [] : [`The saved document left out a value: ${entry.message}`];
      })
    )
  ];
}
function requireRecords(value, error) {
  if (!Array.isArray(value) || value.some((entry) => !entry || typeof entry !== "object" || Array.isArray(entry))) {
    throw new Error(error);
  }
  return value;
}
function readBoundedInt(value, fallback, min, max) {
  if (!Number.isInteger(value) || typeof value !== "number") {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
}
function programPathFromFrame(source) {
  var _a, _b;
  if (typeof source !== "string") {
    return null;
  }
  return (_b = (_a = /\/(?:runtime\/behaviors|\.nova-dev\/tasks|src)\/[^?\s)]+\.js/u.exec(source)) == null ? void 0 : _a[0]) != null ? _b : null;
}
function appSourceLocation(error, pageUrl = ((_a) => (_a = globalThis.document) == null ? void 0 : _a.baseURI)()) {
  const stack = error == null ? void 0 : error.stack;
  if (typeof stack !== "string" || !pageUrl) {
    return void 0;
  }
  let base;
  try {
    base = new URL("./", pageUrl).href;
  } catch {
    return void 0;
  }
  for (const [, url, line, column] of stack.matchAll(
    /([a-z][\w+.-]*:\/\/[^\s()]+):(\d+):(\d+)/giu
  )) {
    if (!url.startsWith(base)) continue;
    const path = url.slice(base.length).replace(/[?#].*$/u, "").replace(/^__nova-src\/[^/]+\//u, "");
    if (/^src\/.+\.js$/u.test(path)) {
      return `${path}:${line}:${column}`;
    }
  }
  return void 0;
}
function sanitizeErrorMessage(error) {
  return redactString(error instanceof Error ? error.message : String(error));
}
function detachLayer(map, layer) {
  var _a, _b, _c, _d, _e;
  const parent = (_a = layer.parent) != null ? _a : map;
  const index = (_d = (_c = (_b = parent.layers) == null ? void 0 : _b.indexOf) == null ? void 0 : _c.call(_b, layer)) != null ? _d : -1;
  (_e = parent.remove) == null ? void 0 : _e.call(parent, layer);
  return { parent, index };
}
var MediaChangeTimeoutError = class extends Error {
};
function enclosingGroups(map, layer) {
  const groups = [];
  let node = layer;
  while (node.parent && node.parent !== map) {
    node = node.parent;
    groups.push(node);
  }
  return node.parent === map ? groups : null;
}
function appBaseUrl() {
  return new URL("./", document.baseURI).href;
}
function createRuntimeSnapshotId() {
  if (typeof (crypto == null ? void 0 : crypto.randomUUID) === "function") {
    return crypto.randomUUID();
  }
  return `snapshot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function redactDebugDetails(details) {
  return Object.fromEntries(
    Object.entries(details).map(([key, value]) => {
      if (typeof value === "string") {
        return [key, redactString(value)];
      }
      return [key, value];
    })
  );
}
function redactString(value) {
  return value.replace(/access[_-]?token/giu, "[redacted-token]").replace(/authorization/giu, "[redacted-auth]").replace(/client[_-]?secret/giu, "[redacted-secret]");
}
function readGraphicPersistenceResult(payload) {
  const requestId = typeof payload.requestId === "string" ? payload.requestId.trim() : "";
  if (!requestId) {
    throw new Error("persist-graphic-result requires a requestId.");
  }
  if (payload.success === false) {
    const error = isRecord3(payload.error) ? payload.error : null;
    const code = typeof (error == null ? void 0 : error.code) === "string" ? error.code.trim() : "";
    const message = typeof (error == null ? void 0 : error.message) === "string" ? error.message.trim() : "";
    if (!code || !message) {
      throw new Error("persist-graphic-result requires an error code and message.");
    }
    return { requestId, success: false, error: { code, message } };
  }
  const graphic = isRecord3(payload.graphic) ? payload.graphic : null;
  if (payload.success !== true || !graphic || typeof graphic.graphicId !== "string" || typeof payload.appliedLive !== "boolean" || typeof payload.reloadRequired !== "boolean") {
    throw new Error("persist-graphic-result requires a successful Graphic result.");
  }
  return {
    requestId,
    success: true,
    graphic: structuredClone(graphic),
    appliedLive: payload.appliedLive,
    reloadRequired: payload.reloadRequired
  };
}
function normalizeAggregateGroupValue(value) {
  return typeof value === "string" || typeof value === "number" ? value : null;
}
var MODULE_IMPORT_TIMEOUT_MS = 15e3;
async function withModuleImportTimeout(loading, moduleId) {
  let timeout;
  try {
    return await Promise.race([
      loading,
      new Promise((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(
            new Error(
              `app.import("${moduleId}") did not return within ${MODULE_IMPORT_TIMEOUT_MS / 1e3} seconds. The most likely cause is a module id this SDK version does not have, which the loader never answers. Check the id with inspect_maps_sdk before importing it again.`
            )
          ),
          MODULE_IMPORT_TIMEOUT_MS
        );
      })
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}
function isGeographic(geometry) {
  var _a;
  return ((_a = geometry == null ? void 0 : geometry.spatialReference) == null ? void 0 : _a.isGeographic) === true;
}
function assertLatitudes(geometry, ys) {
  const invalid = ys.find((y) => Math.abs(y) > 90);
  if (isGeographic(geometry) && invalid !== void 0) {
    throw new Error(
      `In a geographic spatial reference x is the longitude and y is the latitude, and a latitude is between -90 and 90, but y is ${invalid}. Send the spatialReference the coordinates came with.`
    );
  }
}
function readGeometryYs(geometry) {
  const json = isRecord3(geometry) ? geometry : {};
  const vertices = [json.paths, json.rings, json.points].flatMap(
    (parts) => {
      var _a;
      return Array.isArray(parts) ? parts.flat(Array.isArray((_a = parts[0]) == null ? void 0 : _a[0]) ? 1 : 0) : [];
    }
  );
  return [
    json.y,
    json.ymin,
    json.ymax,
    ...vertices.map((vertex) => Array.isArray(vertex) ? vertex[1] : void 0)
  ].filter((y) => typeof y === "number");
}
function withGeographicDefault(value) {
  const json = requireRecord(value, "A valid geometry JSON object is required.");
  if (isRecord3(json.spatialReference)) {
    return json;
  }
  const ys = [json.y, json.ymin, json.ymax].filter(
    (entry) => typeof entry === "number"
  );
  if (ys.length === 0 || ys.some((y) => Math.abs(y) > 90)) {
    throw new Error(
      "These coordinates are not longitude and latitude, so they need their spatialReference."
    );
  }
  return { ...json, spatialReference: { wkid: 4326 } };
}
function droppedSymbolTypes(submitted, readBack) {
  const applied = new Set(collectSymbolTypes(readBack));
  return [...new Set(collectSymbolTypes(submitted))].filter((name) => !applied.has(name));
}

// src/frame/layer-access.ts
function readLayerSource(payload) {
  const source = payload.source;
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new Error("materialize-layer requires a source.");
  }
  const candidate = source;
  if (typeof candidate.url === "string" && candidate.url.trim()) {
    return { url: candidate.url.trim() };
  }
  if (typeof candidate.portalItemId === "string" && candidate.portalItemId.trim()) {
    const layerId = typeof candidate.layerId === "number" ? candidate.layerId : void 0;
    return {
      portalItemId: candidate.portalItemId.trim(),
      ...candidate.useDefaultPortal === true ? { useDefaultPortal: true } : {},
      ...typeof candidate.portalUrl === "string" && candidate.portalUrl ? { portalUrl: candidate.portalUrl } : {},
      ...layerId !== void 0 ? { layerId } : {}
    };
  }
  throw new Error("materialize-layer source requires a url or portalItemId.");
}
function readOptionalLayerSource(document2) {
  const url = typeof document2.url === "string" ? document2.url.trim() : "";
  if (url) {
    return { url };
  }
  const itemId = typeof document2.itemId === "string" ? document2.itemId.trim() : "";
  if (itemId) {
    const layerId = typeof document2.layerId === "number" ? document2.layerId : void 0;
    return { portalItemId: itemId, ...layerId === void 0 ? {} : { layerId } };
  }
  return null;
}
function findLayerById(layers, layerId) {
  var _a, _b;
  for (const layer of layers) {
    if (layer.id === layerId) {
      return layer;
    }
    const nested = (_b = (_a = layer.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a);
    if (nested == null ? void 0 : nested.length) {
      const match = findLayerById(nested, layerId);
      if (match) {
        return match;
      }
    }
  }
  return null;
}
function flattenLayers(layers) {
  return layers.flatMap((layer) => {
    var _a, _b, _c;
    return [layer, ...flattenLayers((_c = (_b = (_a = layer.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : [])];
  });
}
function toBasemapCatalogDescriptor(basemap) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m;
  if (!basemap) {
    return null;
  }
  const id = ((_b = (_a = basemap.portalItem) == null ? void 0 : _a.id) == null ? void 0 : _b.trim()) || ((_c = basemap.id) == null ? void 0 : _c.trim());
  if (!id) {
    return null;
  }
  const title = ((_d = basemap.title) == null ? void 0 : _d.trim()) || ((_f = (_e = basemap.portalItem) == null ? void 0 : _e.title) == null ? void 0 : _f.trim()) || id;
  const thumbnailUrl = ((_g = basemap.thumbnailUrl) == null ? void 0 : _g.trim()) || ((_i = (_h = basemap.portalItem) == null ? void 0 : _h.thumbnailUrl) == null ? void 0 : _i.trim());
  const itemType = (_m = (_l = (_j = basemap.portalItem) == null ? void 0 : _j.type) != null ? _l : (_k = basemap.item) == null ? void 0 : _k.type) == null ? void 0 : _m.trim().toLowerCase();
  const is3D = itemType === "web scene" || itemType === "webscene" || itemType === "mobile scene";
  return {
    id,
    title,
    ...thumbnailUrl ? { thumbnailUrl } : {},
    ...is3D ? { is3D: true, showSceneBadge: true } : {}
  };
}
async function loadResolvedBasemap(basemap, requestedId) {
  var _a;
  try {
    await ((_a = basemap.load) == null ? void 0 : _a.call(basemap));
  } catch (error) {
    throw new Error(
      `The basemap "${requestedId}" resolved but could not be loaded: ${error instanceof Error ? error.message : String(error)}. The app map was left as it was.`
    );
  }
  return basemap;
}
function removeLayerByIdFromMap(map, layerId) {
  var _a, _b, _c, _d;
  const rootLayers = (_c = (_b = (_a = map.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : [];
  const topLevelLayer = rootLayers.find((layer) => layer.id === layerId);
  if (topLevelLayer) {
    (_d = map.remove) == null ? void 0 : _d.call(map, topLevelLayer);
    return true;
  }
  return removeLayerFromNestedCollection(rootLayers, layerId);
}
function removeLayerFromNestedCollection(layers, layerId) {
  var _a, _b, _c, _d;
  for (const layer of layers) {
    const children = (_c = (_b = (_a = layer.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : [];
    const child = children.find((candidate) => candidate.id === layerId);
    if (child) {
      if (!((_d = layer.layers) == null ? void 0 : _d.remove)) {
        throw new Error(
          `Layer "${layerId}" is nested, but its owning collection does not support removal.`
        );
      }
      layer.layers.remove(child);
      return true;
    }
    if (children.length > 0 && removeLayerFromNestedCollection(children, layerId)) {
      return true;
    }
  }
  return false;
}
var RENDERER_KINDS = /* @__PURE__ */ new Set([
  "simple",
  "unique-value",
  "class-breaks",
  "heatmap",
  "dot-density",
  "pie-chart",
  "dictionary"
]);
function describeLayerStyle(layer) {
  var _a, _b;
  const renderer = layer.renderer;
  const labels = Array.isArray(layer.labelingInfo) ? layer.labelingInfo.length : 0;
  const style = {
    ...(renderer == null ? void 0 : renderer.type) ? {
      renderer: {
        kind: RENDERER_KINDS.has(renderer.type) ? renderer.type : "other",
        ...renderer.field ? { field: renderer.field } : {},
        ...((_a = renderer.symbol) == null ? void 0 : _a.type) ? { baseSymbolFamily: renderer.symbol.type } : {},
        ...((_b = renderer.visualVariables) == null ? void 0 : _b.some((variable) => variable.type === "size")) ? { graduatedSize: true } : {}
      }
    } : {},
    ...labels > 0 ? { labels: { count: labels, visible: layer.labelsVisible !== false } } : {},
    ...layer.popupTemplate ? { popup: true } : {}
  };
  return Object.keys(style).length > 0 ? style : void 0;
}

// src/frame/places.ts
var FLIGHT_MS = 1200;
function reducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
var POINT_SCALE = 25e4;
async function flyTo(view, target, signal) {
  var _a;
  const point = (target == null ? void 0 : target.type) === "point";
  const scale = typeof view.scale === "number" ? Math.min(view.scale, POINT_SCALE) : POINT_SCALE;
  const animate = !reducedMotion();
  await ((_a = view.goTo) == null ? void 0 : _a.call(view, point ? { target, scale } : target, {
    animate,
    ...animate ? { duration: FLIGHT_MS } : {},
    ...signal ? { signal } : {}
  }));
}
var INTERRUPTED_FLIGHT = /* @__PURE__ */ new Set([
  "AbortError",
  "view:goto-interrupted",
  "view:animation-stopped"
]);
function interruptedFlight(error) {
  const name = error == null ? void 0 : error.name;
  return typeof name === "string" && INTERRUPTED_FLIGHT.has(name);
}

// src/frame/blocks.ts
function element(name, className) {
  const node = document.createElement(name);
  if (className) {
    node.className = className;
  }
  return node;
}
var SVG_NS = "http://www.w3.org/2000/svg";
function svgElement(name, className) {
  const node = document.createElementNS(SVG_NS, name);
  if (className) {
    node.setAttribute("class", className);
  }
  return node;
}
function motionAllowed() {
  return document.documentElement.dataset.appMotion !== "still" && typeof window.matchMedia === "function" && typeof window.requestAnimationFrame === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function nextFrame(apply) {
  if (motionAllowed()) {
    window.requestAnimationFrame(() => window.requestAnimationFrame(apply));
  } else {
    apply();
  }
}
function formatNumber(value) {
  if (Math.abs(value) >= 1e6) {
    return new Intl.NumberFormat(document.documentElement.lang || void 0, {
      notation: "compact",
      maximumFractionDigits: 1
    }).format(value);
  }
  return new Intl.NumberFormat(document.documentElement.lang || void 0, {
    maximumFractionDigits: Number.isInteger(value) ? 0 : Math.abs(value) < 10 ? 2 : 1
  }).format(value);
}
function countTo(node, value) {
  const previous = Number(node.dataset.value);
  node.dataset.value = String(value);
  node.textContent = formatNumber(value);
  if (!motionAllowed() || !Number.isFinite(previous) || previous === value) {
    return;
  }
  const started = performance.now();
  const duration = document.documentElement.dataset.appMotion ? 200 : 700;
  const step = (now) => {
    if (node.dataset.value !== String(value)) {
      return;
    }
    if (!motionAllowed()) {
      node.textContent = formatNumber(value);
      return;
    }
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - (1 - progress) ** 3;
    node.textContent = formatNumber(
      progress < 1 ? roundLike(previous + (value - previous) * eased, value) : value
    );
    if (progress < 1) {
      window.requestAnimationFrame(step);
    }
  };
  node.textContent = formatNumber(previous);
  window.requestAnimationFrame(step);
}
function roundLike(value, target) {
  return Number.isInteger(target) ? Math.round(value) : value;
}
var GAUGE_RADIUS = 26;
var GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
function paintValue(slot, value, options = {}) {
  var _a;
  let number = slot.querySelector(".app-block-number");
  if (!number) {
    slot.replaceChildren();
    const row = element("div", "app-block-value-row");
    if (options.target !== void 0) {
      row.appendChild(buildGauge());
    }
    const text = element("div", "app-block-value-text");
    const valueNode = element("p", "app-block-value");
    number = element("span", "app-block-number");
    valueNode.appendChild(number);
    if (options.unit) {
      const unitNode = element("span", "app-block-unit");
      unitNode.textContent = options.unit;
      valueNode.appendChild(unitNode);
    }
    text.appendChild(valueNode);
    if (options.target !== void 0) {
      const targetNode = element("p", "app-block-target");
      targetNode.textContent = runtimeText("targetValue", {
        value: formatNumber(options.target)
      });
      text.appendChild(targetNode);
    }
    row.appendChild(text);
    slot.appendChild(row);
  }
  if (value === null) {
    delete number.dataset.value;
    number.textContent = "—";
  } else {
    countTo(number, value);
  }
  const arc = slot.querySelector(".app-gauge-arc");
  const percent = slot.querySelector(".app-gauge-percent");
  if (arc && percent && options.target !== void 0) {
    const ratio = value === null || options.target === 0 ? 0 : value / options.target;
    const clamped = Math.max(0, Math.min(1, ratio));
    (_a = slot.querySelector(".app-gauge")) == null ? void 0 : _a.setAttribute("data-met", String(ratio >= 1));
    percent.textContent = value === null ? "—" : new Intl.NumberFormat(document.documentElement.lang || void 0, {
      style: "percent"
    }).format(ratio);
    nextFrame(
      () => arc.setAttribute("stroke-dashoffset", String(GAUGE_CIRCUMFERENCE * (1 - clamped)))
    );
  }
}
function buildGauge() {
  const gauge = element("div", "app-gauge");
  const svg = svgElement("svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  const track = svgElement("circle", "app-gauge-track");
  const arc = svgElement("circle", "app-gauge-arc");
  for (const circle of [track, arc]) {
    circle.setAttribute("cx", "32");
    circle.setAttribute("cy", "32");
    circle.setAttribute("r", String(GAUGE_RADIUS));
  }
  arc.setAttribute("stroke-dasharray", String(GAUGE_CIRCUMFERENCE));
  arc.setAttribute("stroke-dashoffset", String(GAUGE_CIRCUMFERENCE));
  svg.append(track, arc);
  const percent = element("span", "app-gauge-percent");
  gauge.append(svg, percent);
  return gauge;
}

// src/frame/query.ts
var STAT_FIELD = "app_stat";
function isQueryableLayer(layer) {
  const candidate = layer;
  return typeof (candidate == null ? void 0 : candidate.createQuery) === "function" && typeof candidate.queryFeatures === "function";
}
function baseQuery(layer, source, view) {
  const query = layer.createQuery();
  narrowQuery(query, source.where);
  if (source.scope === "view" && (view == null ? void 0 : view.extent)) {
    query.geometry = view.extent;
    query.spatialRelationship = "intersects";
  }
  return query;
}
function readStatistic(attributes) {
  const value = attributes == null ? void 0 : attributes[STAT_FIELD];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
async function runGroupedStatistic(layer, source, groupBy, statistic, field, view) {
  var _a;
  const query = baseQuery(layer, source, view);
  query.outStatistics = [
    {
      statisticType: statistic,
      ...statistic === "count" ? {} : { onStatisticField: field },
      outStatisticFieldName: STAT_FIELD
    }
  ];
  if (statistic === "count") {
    query.outStatistics[0].onStatisticField = groupBy;
  }
  query.groupByFieldsForStatistics = [groupBy];
  query.orderByFields = [`${STAT_FIELD} DESC`];
  query.returnGeometry = false;
  const result = await layer.queryFeatures(query);
  return ((_a = result.features) != null ? _a : []).flatMap((feature) => {
    var _a2, _b;
    const value = readStatistic(feature.attributes);
    return value === null ? [] : [{ raw: (_b = (_a2 = feature.attributes) == null ? void 0 : _a2[groupBy]) != null ? _b : null, value }];
  });
}
function formatLabel(value) {
  if (value === null || value === void 0 || value === "") {
    return runtimeText("emptyGroup");
  }
  return String(value);
}
function formatCell(layer, name, value) {
  var _a, _b, _c;
  if (typeof value === "number" && Number.isFinite(value)) {
    if (/date|timestamp/iu.test((_c = (_b = (_a = layer.fields) == null ? void 0 : _a.find((field) => field.name === name)) == null ? void 0 : _b.type) != null ? _c : "")) {
      return new Date(value).toLocaleString(document.documentElement.lang || void 0);
    }
    if (!Number.isInteger(value)) {
      return formatNumber(value);
    }
  }
  return formatLabel(value);
}
function narrowQuery(query, where) {
  if (!where) return;
  const own = query.where && query.where.trim() !== "1=1" ? query.where : void 0;
  query.where = combineWhere(own, where);
}
function combineWhere(...clauses) {
  const present = clauses.filter((clause) => Boolean(clause && clause.trim()));
  if (present.length === 0) {
    return void 0;
  }
  return present.length === 1 ? present[0] : present.map((clause) => `(${clause})`).join(" AND ");
}
var FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_.]*$/u;
function sqlField(name) {
  if (!FIELD_NAME.test(name)) {
    throw new Error(`"${name}" is not a field name this app can filter on.`);
  }
  return name;
}
function sqlLiteral(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return `'${String(value).replace(/'/gu, "''")}'`;
}
function equalsClause(field, raw) {
  return raw === null || raw === void 0 ? `${sqlField(field)} IS NULL` : `${sqlField(field)} = ${sqlLiteral(raw)}`;
}
async function runDistinctValues(layer, where, field, limit) {
  var _a;
  const query = layer.createQuery();
  narrowQuery(query, where);
  query.outFields = [sqlField(field)];
  query.returnDistinctValues = true;
  query.returnGeometry = false;
  query.orderByFields = [field];
  const result = await layer.queryFeatures(query);
  const values = [
    ...new Set(((_a = result.features) != null ? _a : []).map((feature) => {
      var _a2, _b;
      return (_b = (_a2 = feature.attributes) == null ? void 0 : _a2[field]) != null ? _b : null;
    }))
  ];
  return {
    values: values.slice(0, limit),
    total: values.length,
    ...result.exceededTransferLimit && { truncated: true }
  };
}
async function runRange(layer, where, field) {
  var _a, _b;
  const query = layer.createQuery();
  narrowQuery(query, where);
  query.outStatistics = [
    { statisticType: "min", onStatisticField: sqlField(field), outStatisticFieldName: "app_min" },
    { statisticType: "max", onStatisticField: field, outStatisticFieldName: "app_max" }
  ];
  query.returnGeometry = false;
  const attributes = (_b = (_a = (await layer.queryFeatures(query)).features) == null ? void 0 : _a[0]) == null ? void 0 : _b.attributes;
  const min = attributes == null ? void 0 : attributes.app_min;
  const max = attributes == null ? void 0 : attributes.app_max;
  return typeof min === "number" && typeof max === "number" ? { min, max } : null;
}

// src/frame/live-blocks.ts
var AppLiveBlockController = class {
  constructor(resources, reportError2 = () => void 0, selectFeature = async () => void 0, selectionGeneration = () => 0) {
    __publicField(this, "resources", resources);
    __publicField(this, "reportError", reportError2);
    __publicField(this, "selectFeature", selectFeature);
    __publicField(this, "selectionGeneration", selectionGeneration);
    /** Notifies the React components that read this layer. */
    __publicField(this, "onFilterChange", null);
    __publicField(this, "onSelectionChange");
    /** layerId → owner id → the clause that owner applies. */
    __publicField(this, "filters", /* @__PURE__ */ new Map());
    /** Only lift filters that this controller applied. */
    __publicField(this, "filteredLayerIds", /* @__PURE__ */ new Set());
    /** What the App has selected, whoever selected it; the rows on that layer show it. */
    __publicField(this, "selection", null);
    __publicField(this, "rowFlight", null);
  }
  showSelection(layerId, ids) {
    var _a;
    (_a = this.onSelectionChange) == null ? void 0 : _a.call(this, layerId, ids);
    this.selection = ids.length > 0 ? { layerId, ids: new Set(ids) } : null;
  }
  async pickFeature(layerId, layer, key) {
    var _a, _b, _c, _d;
    const selected = () => {
      var _a2;
      return ((_a2 = this.selection) == null ? void 0 : _a2.layerId) === layerId && this.selection.ids.has(key);
    };
    try {
      if (selected()) {
        await this.selectFeature(layerId);
        return;
      }
      const selecting = this.selectFeature(layerId, key);
      const generation = this.selectionGeneration();
      const latest = () => generation === this.selectionGeneration();
      await selecting;
      if (!latest() || !this.resources.view.goTo || ((_b = (_a = this.resources.map).findTableById) == null ? void 0 : _b.call(_a, layerId)))
        return;
      const query = layer.createQuery();
      query.objectIds = [Number(key)];
      query.outFields = layer.objectIdField ? [layer.objectIdField] : [];
      query.returnGeometry = true;
      query.outSpatialReference = this.resources.view.spatialReference;
      const result = await layer.queryFeatures(query);
      const geometry = (_d = (_c = result.features) == null ? void 0 : _c[0]) == null ? void 0 : _d.geometry;
      if (geometry && latest()) {
        const flight = new AbortController();
        this.rowFlight = flight;
        await flyTo(this.resources.view, geometry, flight.signal);
      }
    } catch (error) {
      if (!interruptedFlight(error)) throw error;
    }
  }
  /** A later selection or click stops the flight even if it starts no flight of its own. */
  cancelRowFlight() {
    var _a;
    (_a = this.rowFlight) == null ? void 0 : _a.abort();
    this.rowFlight = null;
  }
  activeFilters() {
    return [...this.filters.entries()].flatMap(
      ([layerId, owners]) => [...owners.entries()].map(([ownerId, where]) => ({ layerId, ownerId, where }))
    );
  }
  /** Sets or clears one owner's clause on a layer, then redraws what reads that layer. */
  async setFilter(layerId, ownerId, where) {
    var _a, _b;
    const owners = (_a = this.filters.get(layerId)) != null ? _a : /* @__PURE__ */ new Map();
    if (where) {
      owners.set(ownerId, where);
    } else {
      owners.delete(ownerId);
    }
    if (owners.size > 0) {
      this.filters.set(layerId, owners);
    } else {
      this.filters.delete(layerId);
    }
    (_b = this.onFilterChange) == null ? void 0 : _b.call(this, layerId, ownerId);
    await this.applyViewFilter(layerId);
  }
  /** The clause one owner sets on the layer, or undefined when it sets none. */
  ownWhere(layerId, ownerId) {
    var _a;
    return (_a = this.filters.get(layerId)) == null ? void 0 : _a.get(ownerId);
  }
  /** Every clause on the layer: what its view draws. */
  filterWhere(layerId) {
    var _a, _b;
    return combineWhere(...(_b = (_a = this.filters.get(layerId)) == null ? void 0 : _a.values()) != null ? _b : []);
  }
  refreshView() {
    this.cancelRowFlight();
    for (const layerId of this.filters.keys()) void this.applyViewFilter(layerId);
  }
  async applyViewFilter(layerId) {
    var _a, _b;
    try {
      const layer = this.findLayer(layerId);
      if (!layer) return;
      const layerView = await ((_b = (_a = this.resources.view).whenLayerView) == null ? void 0 : _b.call(_a, layer));
      const where = this.filterWhere(layerId);
      if (!layerView || !where && !this.filteredLayerIds.has(layerId)) {
        return;
      }
      layerView.filter = where ? { where } : null;
      if (where) {
        this.filteredLayerIds.add(layerId);
      } else {
        this.filteredLayerIds.delete(layerId);
      }
    } catch (error) {
      this.reportError(`filter:${layerId}`, error);
    }
  }
  findLayer(layerId) {
    var _a, _b, _c, _d, _e;
    return (_e = (_b = (_a = this.resources.map).findLayerById) == null ? void 0 : _b.call(_a, layerId)) != null ? _e : (_d = (_c = this.resources.map.layers) == null ? void 0 : _c.toArray) == null ? void 0 : _d.call(_c).find((candidate) => candidate.id === layerId);
  }
};

// src/frame/map-document-capture.ts
function immutableJsonSnapshot(value) {
  return deepFreeze(JSON.parse(JSON.stringify(value)));
}
function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  for (const child of Object.values(value)) {
    deepFreeze(child);
  }
  return Object.freeze(value);
}
function withoutOperationalLayers(document2, layerIds) {
  if (!isRecord3(document2) || layerIds.size === 0 || !Array.isArray(document2.operationalLayers)) {
    return document2;
  }
  const retained = (layers) => layers.filter(
    (layer) => !(isRecord3(layer) && typeof layer.id === "string" && layerIds.has(layer.id))
  ).map(
    (layer) => isRecord3(layer) && layer.layerType === "GroupLayer" && Array.isArray(layer.layers) ? { ...layer, layers: retained(layer.layers) } : layer
  );
  return { ...document2, operationalLayers: retained(document2.operationalLayers) };
}
function writeLayersAsScene(document2, liveLayers, messages = [], warnings = []) {
  if (!isRecord3(document2) || !Array.isArray(document2.operationalLayers)) {
    return document2;
  }
  return {
    ...document2,
    operationalLayers: writeLayerListAsScene(
      document2.operationalLayers,
      liveLayers,
      messages,
      warnings
    )
  };
}
function writeLayerListAsScene(captured, liveLayers, messages, warnings) {
  return captured.flatMap((entry) => {
    var _a, _b, _c, _d;
    const live = isRecord3(entry) ? liveLayers.find((layer) => layer.id === entry.id) : void 0;
    if (!isRecord3(entry) || !(live == null ? void 0 : live.write) || isClientSideLayer(live)) {
      return [entry];
    }
    const written = live.write({}, { origin: "web-scene", messages });
    if (!isRecord3(written)) {
      return [];
    }
    const before = isRecord3(entry.layerDefinition) ? entry.layerDefinition : {};
    const after = isRecord3(written.layerDefinition) ? written.layerDefinition : {};
    const beforeRenderer = isRecord3(before.drawingInfo) ? before.drawingInfo.renderer : void 0;
    const afterRenderer = isRecord3(after.drawingInfo) ? after.drawingInfo.renderer : void 0;
    const title = live.title || live.id;
    if (isRecord3(beforeRenderer) && (!isRecord3(afterRenderer) || countRendererSymbols(afterRenderer) < countRendererSymbols(beforeRenderer))) {
      warnings.push(
        `Layer "${title}" lost some or all renderer symbols while being written as a Web Scene.`
      );
    }
    if (((_a = before.featureReduction) != null ? _a : entry.featureReduction) && !((_b = after.featureReduction) != null ? _b : written.featureReduction)) {
      warnings.push(`Layer "${title}" could not keep its feature reduction in the Web Scene.`);
    }
    const children = (_d = (_c = live.layers) == null ? void 0 : _c.toArray) == null ? void 0 : _d.call(_c);
    if (children && Array.isArray(entry.layers)) {
      return [
        { ...written, layers: writeLayerListAsScene(entry.layers, children, messages, warnings) }
      ];
    }
    return [written];
  });
}
function countRendererSymbols(value) {
  if (Array.isArray(value)) {
    return value.reduce((count, item) => count + countRendererSymbols(item), 0);
  }
  if (!isRecord3(value)) {
    return 0;
  }
  return Object.entries(value).reduce(
    (count, [key, item]) => count + ((key === "symbol" || key === "defaultSymbol") && isRecord3(item) ? 1 : countRendererSymbols(item)),
    0
  );
}
function collectLayerIds(layers, ids = /* @__PURE__ */ new Set()) {
  layers.forEach((layer) => {
    var _a, _b;
    if (layer.id) {
      ids.add(layer.id);
    }
    const children = (_b = (_a = layer.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a);
    if (children) {
      collectLayerIds(children, ids);
    }
  });
  return ids;
}
function describeUncapturedLiveContent(document2, liveLayers, omittedLayerIds, view) {
  const capturedIds = new Set(
    flattenCapturedOperationalLayers(document2.operationalLayers).map((layer) => layer.id).filter((id) => typeof id === "string")
  );
  const warnings = [];
  const visit = (layers) => {
    var _a, _b, _c, _d;
    for (const layer of layers) {
      if (!layer.id || omittedLayerIds.has(layer.id)) {
        continue;
      }
      if (!capturedIds.has(layer.id)) {
        warnings.push(
          `Layer "${layer.title || layer.id}" (${(_a = layer.type) != null ? _a : "unknown type"}) is on the live map but the saved document cannot hold it, so it is gone when the output is reopened.`
        );
        continue;
      }
      if (!isReadOnlyCollection(layer)) {
        visit((_d = (_c = (_b = layer.layers) == null ? void 0 : _b.toArray) == null ? void 0 : _c.call(_b)) != null ? _d : []);
      }
    }
  };
  visit(liveLayers);
  const graphicCount = collectionSize(view.graphics);
  if (graphicCount > 0) {
    warnings.push(
      `${graphicCount} graphic${graphicCount === 1 ? "" : "s"} in view.graphics are not saved and are gone when the output is reopened.`
    );
  }
  const analysisCount = collectionSize(view.analyses);
  if (analysisCount > 0) {
    warnings.push(
      `${analysisCount} ${analysisCount === 1 ? "analysis" : "analyses"} in view.analyses are not saved. A Web Scene keeps a viewshed, line of sight or dimension only as a ViewshedLayer, LineOfSightLayer or DimensionLayer in map.layers.`
    );
  }
  return warnings;
}
function collectionSize(value) {
  const length = isRecord3(value) ? value.length : void 0;
  return typeof length === "number" ? length : 0;
}
function flattenCapturedOperationalLayers(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap(
    (layer) => isRecord3(layer) ? [layer, ...flattenCapturedOperationalLayers(layer.layers)] : []
  );
}

// src/frame/pointer-focus.ts
function hideFocusRingForPointer(control) {
  control.addEventListener("pointerdown", suppressFocusRing, true);
}
function suppressFocusRing() {
  const root = document.documentElement;
  if (root.hasAttribute("data-pointer-focus")) return;
  root.setAttribute("data-pointer-focus", "");
  document.addEventListener("keydown", restoreFocusRing, true);
  window.addEventListener("blur", restoreFocusRing);
}
function restoreFocusRing() {
  document.documentElement.removeAttribute("data-pointer-focus");
  document.removeEventListener("keydown", restoreFocusRing, true);
  window.removeEventListener("blur", restoreFocusRing);
}

// src/frame/page/color-mode.ts
var COLOR_MODE_ICONS = {
  light: "brightness",
  dark: "moon"
};
var ColorModes = class {
  constructor(config, appMode) {
    __publicField(this, "config", config);
    __publicField(this, "appMode", appMode);
    __publicField(this, "listeners", /* @__PURE__ */ new Set());
  }
  /** The mode the App names, which can be `auto`. */
  named() {
    return this.appMode;
  }
  /**
   * The App's author chose `mode`. A viewer's own mode is dropped, because the author just chose
   * one.
   */
  setNamed(mode, theme = { mode: resolveColorMode(mode) }) {
    this.appMode = mode;
    this.config().app.theme = theme;
    forgetViewerMode(appThemeKey(this.config()));
    this.show(this.config().app.theme.mode);
  }
  /** Draws the page in `mode` and tells the components that follow the mode. */
  show(mode) {
    const changed = mode !== currentAppMode();
    applyAppTheme(mode);
    this.syncToggles();
    if (!changed) return;
    for (const listener of [...this.listeners]) {
      try {
        listener(mode);
      } catch (error) {
        console.warn(error instanceof Error ? error.message : String(error));
      }
    }
  }
  /** A viewer's switch to `mode`, kept in this browser for this App. */
  switchTo(mode) {
    rememberViewerMode(appThemeKey(this.config()), this.appMode, mode);
    this.show(mode);
  }
  /** `app.theme` of one script. `keep` takes what stops a listener with it. */
  createApi(assertActive, keep) {
    return Object.freeze({
      get current() {
        return currentAppMode();
      },
      get accentColor() {
        return currentAccentColor(CALCITE_BRAND_COLOR[currentAppMode()]);
      },
      set: (mode) => {
        assertActive();
        if (!isAppThemeMode(mode)) throw new Error('app.theme.set takes "light" or "dark".');
        this.switchTo(mode);
      },
      onChange: (listener) => {
        assertActive();
        if (typeof listener !== "function") {
          throw new Error("app.theme.onChange takes a function.");
        }
        const entry = (mode) => listener(mode);
        this.listeners.add(entry);
        const stop = () => {
          this.listeners.delete(entry);
        };
        keep(stop);
        return stop;
      }
    });
  }
  /** Puts a color mode switch into each `<app-color-mode-toggle>`. */
  fillToggles(elements) {
    for (const element2 of elements) {
      element2.replaceChildren(this.createToggle());
    }
    this.syncToggles();
  }
  createToggle() {
    const action = document.createElement("calcite-action");
    action.setAttribute("data-widget-type", "themeToggle");
    action.setAttribute("scale", "m");
    action.addEventListener("click", () => {
      this.switchTo(currentAppMode() === "dark" ? "light" : "dark");
    });
    hideFocusRingForPointer(action);
    return action;
  }
  /**
   * Each color mode switch shows the icon of the mode it switches to. `<app-color-mode-toggle>`
   * names the icon of each mode in `icon-light` and `icon-dark`.
   */
  syncToggles() {
    const next = currentAppMode() === "dark" ? "light" : "dark";
    const label = runtimeText(next === "dark" ? "switchToDarkMode" : "switchToLightMode");
    document.querySelectorAll('[data-widget-type="themeToggle"]').forEach((action) => {
      var _a;
      const host = action.closest("app-color-mode-toggle");
      const icon = ((_a = host == null ? void 0 : host.getAttribute(`icon-${next}`)) == null ? void 0 : _a.trim()) || COLOR_MODE_ICONS[next];
      action.setAttribute("icon", icon);
      action.setAttribute("text", label);
      action.setAttribute("label", label);
      action.title = label;
    });
  }
  /**
   * An App whose color mode is `auto` follows the reader's system, until the reader picks a mode
   * with a switch.
   */
  followSystem() {
    var _a;
    const query = (_a = window.matchMedia) == null ? void 0 : _a.call(window, "(prefers-color-scheme: dark)");
    query == null ? void 0 : query.addEventListener("change", () => {
      if (this.appMode !== "auto") return;
      if (readViewerMode(appThemeKey(this.config()), this.appMode) !== void 0) return;
      this.config().app.theme = { mode: resolveColorMode("auto") };
      this.show(this.config().app.theme.mode);
    });
  }
};

// src/frame/page/components/diagnostics.ts
var MAX_ERRORS = 50;
var MAX_SUMMARY_ERRORS = 10;
var MAX_SUMMARY_MESSAGE_LENGTH = 400;
var CONSOLE_LINES_WITH_ERROR = 5;
var MAX_CAUSES = 3;
var AppDiagnostics = class {
  constructor() {
    __publicField(this, "seq", 0);
    __publicField(this, "errors", /* @__PURE__ */ new Map());
    __publicField(this, "consoles", /* @__PURE__ */ new Map());
    __publicField(this, "listeners", /* @__PURE__ */ new Set());
    __publicField(this, "countListeners", /* @__PURE__ */ new Set());
  }
  /**
   * Records an error of a component. An `AbortError` is how work ends when its component is
   * removed, so it is not an error. Returns the record, or null when nothing was recorded.
   */
  reportError(componentId, error, original = error) {
    if (isAbortError(error)) return null;
    const message = describeError(error);
    const location = appSourceLocation(error);
    const key = `${componentId}\0${message}\0${location != null ? location : ""}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const lines = this.consoleOf(componentId);
    const known = this.errors.get(key);
    const record = known ? { ...known, seq: ++this.seq, count: known.count + 1, lastAt: now, console: lines } : {
      seq: ++this.seq,
      componentId,
      message,
      ...location ? { location } : {},
      count: 1,
      firstAt: now,
      lastAt: now,
      console: lines
    };
    this.errors.delete(key);
    this.errors.set(key, record);
    while (this.errors.size > MAX_ERRORS) {
      this.errors.delete(this.errors.keys().next().value);
    }
    for (const listener of [...this.listeners]) listener(record, original);
    this.countChanged();
    return record;
  }
  log(componentId, line) {
    var _a;
    const lines = (_a = this.consoles.get(componentId)) != null ? _a : [];
    lines.push(line);
    if (lines.length > CONSOLE_LINES_WITH_ERROR) lines.shift();
    this.consoles.set(componentId, lines);
  }
  /** A component that mounts again starts without the errors and console of its earlier code. */
  forget(componentId) {
    const before = this.errors.size;
    for (const [key, record] of this.errors) {
      if (record.componentId === componentId) this.errors.delete(key);
    }
    this.consoles.delete(componentId);
    if (this.errors.size !== before) this.countChanged();
  }
  errorsOf(componentId) {
    return [...this.errors.values()].filter((record) => record.componentId === componentId);
  }
  consoleOf(componentId) {
    var _a;
    return [...(_a = this.consoles.get(componentId)) != null ? _a : []];
  }
  /** The errors recorded or repeated after `seq`. */
  errorsSince(seq) {
    return [...this.errors.values()].filter((record) => record.seq > seq);
  }
  latestSeq() {
    return this.seq;
  }
  onError(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  /** Console clues belong to the trial report, not the Preview notice. */
  summaries(target = "notice") {
    return [...this.errors.values()].slice(-MAX_SUMMARY_ERRORS).reverse().map((record) => {
      const message = record.message.trim() || "Unknown error";
      return {
        componentId: record.componentId,
        message: message.length > MAX_SUMMARY_MESSAGE_LENGTH ? `${message.slice(0, MAX_SUMMARY_MESSAGE_LENGTH - 1)}…` : message,
        ...record.location ? { location: record.location } : {},
        ...target === "trial" && record.console.length ? { console: record.console } : {},
        count: record.count
      };
    });
  }
  /** Called with the count and latest summaries each time held errors may have changed. */
  onCountChange(listener) {
    this.countListeners.add(listener);
    return () => this.countListeners.delete(listener);
  }
  countChanged() {
    const summaryList = this.summaries();
    for (const listener of [...this.countListeners]) listener(this.errors.size, summaryList);
  }
};
function isAbortError(error) {
  var _a;
  const reason = error;
  return (reason == null ? void 0 : reason.name) === "AbortError" || ((_a = reason == null ? void 0 : reason.cause) == null ? void 0 : _a.name) === "AbortError";
}
function describeError(error) {
  const parts = [];
  let current = error;
  for (let depth = 0; depth <= MAX_CAUSES && current !== void 0 && current !== null; depth += 1) {
    const raw = sanitizeErrorMessage(
      typeof current === "object" && "message" in current && typeof current.message === "string" ? current.message : current
    ).trim();
    const base = raw === "[object Object]" ? "" : raw;
    const details = formatArcGisErrorDetails(current, base);
    if (base && details) {
      parts.push(`${base} (${details})`);
    } else if (base) {
      parts.push(base);
    } else if (details) {
      parts.push(details);
    }
    current = current.cause;
  }
  if (parts.length > 0) {
    return parts.join(" Caused by: ");
  }
  return "An operation failed without an error message.";
}
function formatArcGisErrorDetails(error, baseMessage) {
  var _a, _b, _c, _d;
  if (!error || typeof error !== "object") return "";
  const details = error.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) return "";
  const record = details;
  const info = [];
  if (typeof record.httpStatus === "number" && Number.isFinite(record.httpStatus)) {
    info.push(`HTTP ${record.httpStatus}`);
  }
  const seen = new Set(baseMessage ? [baseMessage.toLowerCase()] : []);
  const rawMessages = [];
  if (Array.isArray(record.messages)) {
    rawMessages.push(...record.messages);
  }
  if (typeof ((_b = (_a = record.raw) == null ? void 0 : _a.error) == null ? void 0 : _b.message) === "string") {
    rawMessages.push(record.raw.error.message);
  }
  if (Array.isArray((_d = (_c = record.raw) == null ? void 0 : _c.error) == null ? void 0 : _d.details)) {
    rawMessages.push(...record.raw.error.details);
  }
  let addedMessages = 0;
  for (const entry of rawMessages) {
    if (addedMessages >= 3 || typeof entry !== "string") continue;
    const cleaned = sanitizeErrorMessage(entry).trim();
    if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
    seen.add(cleaned.toLowerCase());
    info.push(cleaned);
    addedMessages += 1;
  }
  if (typeof record.url === "string" && record.url.trim()) {
    const safeUrl = sanitizeErrorUrl(record.url);
    if (safeUrl) info.push(safeUrl);
  }
  return info.join("; ");
}
function sanitizeErrorUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    parsed.search = "";
    parsed.hash = "";
    parsed.username = "";
    parsed.password = "";
    return sanitizeErrorMessage(parsed.toString()).trim();
  } catch {
    return sanitizeErrorMessage(trimmed.replace(/[?#].*$/u, "")).trim();
  }
}

// src/frame/page/support.ts
var DEFINE_WAIT_MS = 2e4;
var wait = async (milliseconds) => await new Promise((resolve) => setTimeout(resolve, milliseconds));
var nextFrame2 = async () => {
  await Promise.race([new Promise((resolve) => requestAnimationFrame(resolve)), wait(100)]);
};
async function whenDefined(tag) {
  const defined = await Promise.race([
    customElements.whenDefined(tag).then(() => true),
    wait(DEFINE_WAIT_MS).then(() => false)
  ]);
  if (!defined) throw new Error(`The ArcGIS Maps SDK did not load <${tag}>.`);
}
function defaultOf(module) {
  var _a;
  const value = (_a = module.default) != null ? _a : module;
  return value;
}
var PageKeptError = class extends Error {
};

// src/frame/page/elements/chart-model.ts
var SERIES_COLORS = 8;
var MAX_STYLED_SLICES = 24;
var BIN_UNITS = {
  hour: "hours",
  day: "days",
  week: "weeks",
  month: "months",
  year: "years"
};
var context;
function toRgba(color, at) {
  const probe = document.createElement("i");
  probe.style.cssText = "display:none";
  probe.style.color = color;
  if (at === document.body) at.append(probe);
  else at.after(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  context != null ? context : context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return [0, 0, 0, 255];
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000";
  context.fillStyle = resolved;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  return [red, green, blue, alpha];
}
function setPlainCalciteColors(element2) {
  for (const name of [...element2.style]) {
    if (name.startsWith("--calcite-color-")) element2.style.removeProperty(name);
  }
  const styles = getComputedStyle(element2);
  const names = [...styles].filter((name) => name.startsWith("--calcite-color-"));
  const plain = [];
  for (const name of names) {
    const value = styles.getPropertyValue(name).trim();
    if (!value || /^(?:#[0-9a-f]{3,8}|rgba?\([\d\s,./%]+\))$/iu.test(value)) continue;
    const [red, green, blue, alpha] = toRgba(value, element2);
    plain.push([name, `rgba(${red}, ${green}, ${blue}, ${Number((alpha / 255).toFixed(3))})`]);
  }
  for (const [name, value] of plain) element2.style.setProperty(name, value);
}
function chartFilters(chart, filter, view) {
  const where = combineWhere(chart.where, filter);
  const extent = view == null ? void 0 : view.extent;
  if (chart.within !== void 0 && extent) {
    return {
      where: where != null ? where : "1=1",
      geometry: extent.toJSON(),
      spatialRelationship: "intersects"
    };
  }
  return where ? { where } : void 0;
}
function chartFormatters(chart, source, formattingLocale) {
  if (chart.chartType === "pie" || !(chart.labels || chart.fields)) return null;
  const escape = (text) => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
  const label = (value, original) => {
    var _a, _b, _c;
    const key = String((_a = original != null ? original : value) != null ? _a : "");
    const name = (_c = (_b = chart.labels) == null ? void 0 : _b[key]) != null ? _c : chart.fields ? aliasOf(source, key) : void 0;
    return escape(name != null ? name : String(value != null ? value : ""));
  };
  return {
    axis: label,
    tooltip: ({ seriesName, statValue, xValue, originalXValue }) => {
      const value = typeof statValue === "number" ? statValue.toLocaleString(formattingLocale) : escape(String(statValue != null ? statValue : ""));
      const series = chart.splitBy ? `${escape(String(seriesName))}, ` : "";
      return `${series}${label(xValue, originalXValue)}: ${value}`;
    }
  };
}
async function buildChartModel(chart, source, layer, view, importModule, at) {
  var _a, _b, _c, _d;
  const { createModel } = await importModule(
    "@arcgis/charts-components/model/shared/setup-utils.js"
  );
  await ((_a = layer.load) == null ? void 0 : _a.call(layer));
  const pie = chart.chartType === "pie";
  const model = await createModel({ layer, chartType: `${chart.chartType}Chart` });
  const settle = async () => void await model.asyncUpdatesPromise;
  if (pie) model.category = (_b = chart.category) != null ? _b : "";
  else model.xAxisField = (_c = chart.category) != null ? _c : "";
  model.aggregationType = chart.statistic;
  await settle();
  if (chart.fields) model.numericFields = chart.fields;
  else if (chart.statistic !== "count" && chart.field) model.numericFields = [chart.field];
  if (chart.interval) {
    model.binTemporalData = true;
    model.temporalBinningSize = 1;
    model.temporalBinningUnit = BIN_UNITS[chart.interval];
    model.trimIncompleteTimeInterval = false;
  }
  if (chart.splitBy && !pie) {
    await settle();
    model.splitByField = chart.splitBy;
    await settle();
  }
  if (chart.chartType === "bar" && chart.horizontal) model.rotatedState = true;
  if (chart.sort) {
    (_d = model.setDataSortOrder) == null ? void 0 : _d.call(
      model,
      pie ? chart.sort === "value" ? "valueDesc" : "labelAsc" : chart.sort === "value" ? "yAxisDesc" : "xAxisAsc"
    );
  }
  await settle();
  await styleChart(model, chart, source, layer, view, at);
  await settle();
  model.titleText = chart.title;
  return model;
}
async function styleChart(model, chart, source, layer, view, at) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
  const series = Array.from(
    { length: SERIES_COLORS },
    (_, index) => toRgba(`var(--app-series-${index + 1})`, at)
  );
  const family = getComputedStyle(at).fontFamily.replace(/["']/gu, "").trim();
  const text = (token, size, weight) => ({
    type: "esriTS",
    color: toRgba(`var(${token})`, at),
    font: { ...family ? { family } : {}, size, ...weight ? { weight } : {} }
  });
  model.titleSymbol = text("--calcite-color-text-1", 14, "bold");
  model.colorMatch = false;
  if (chart.chartType !== "pie") {
    model.axisLabelsSymbol = text("--calcite-color-text-2", 11);
    (_a = model.setAxisTitleSymbol) == null ? void 0 : _a.call(model, text("--calcite-color-text-2", 11));
    if (chart.category) {
      const title = (_b = chart.labels) == null ? void 0 : _b[chart.category];
      if (title) (_c = model.setAxisTitleText) == null ? void 0 : _c.call(model, title, 0);
      const axis = (_e = (_d = model.config) == null ? void 0 : _d.axes) == null ? void 0 : _e[0];
      if (((_f = axis == null ? void 0 : axis.valueFormat) == null ? void 0 : _f.type) === "number") {
        axis.valueFormat = { type: "number", intlOptions: { useGrouping: false } };
      }
    }
    const valueTitle = chart.field && ((_g = chart.labels) == null ? void 0 : _g[chart.field]);
    if (valueTitle) (_h = model.setAxisTitleText) == null ? void 0 : _h.call(model, valueTitle, 1);
    const drawn = chart.splitBy ? (_j = (_i = model.config) == null ? void 0 : _i.series) != null ? _j : [] : [{}];
    for (const [index, { id, name }] of drawn.entries()) {
      const own = (_k = chart.colors) == null ? void 0 : _k[String(id != null ? id : name)];
      const color = own ? toRgba(own, at) : series[index % SERIES_COLORS];
      (_l = model.setSeriesColor) == null ? void 0 : _l.call(model, color, index);
      (_m = model.setSeriesMarkerColor) == null ? void 0 : _m.call(model, color, index);
      const label = (_n = chart.labels) == null ? void 0 : _n[String(id != null ? id : name)];
      if (label) (_o = model.setSeriesName) == null ? void 0 : _o.call(model, label, index);
    }
    if (chart.splitBy) {
      model.legendVisibility = true;
      model.legendTextSymbol = text("--calcite-color-text-2", 11);
    }
    return;
  }
  model.legendVisibility = true;
  model.legendTextSymbol = text("--calcite-color-text-2", 11);
  model.dataLabelsSymbol = text("--calcite-color-text-2", 11);
  const categories = chart.fields ? chart.fields.map((name) => {
    var _a2, _b2;
    return {
      id: name,
      label: (_b2 = (_a2 = chart.labels) == null ? void 0 : _a2[name]) != null ? _b2 : aliasOf(source, name)
    };
  }) : (await runGroupedStatistic(
    layer,
    {
      layerId: source.layerId,
      scope: "layer",
      ...chart.where ? { where: chart.where } : {}
    },
    chart.category,
    "count",
    void 0,
    view
  ).catch(() => [])).map(({ raw }) => {
    var _a2, _b2;
    return {
      id: String(raw),
      label: (_b2 = (_a2 = chart.labels) == null ? void 0 : _a2[String(raw)]) != null ? _b2 : typeof raw === "number" ? String(raw) : void 0
    };
  });
  model.slices = categories.slice(0, MAX_STYLED_SLICES).map(({ id, label }, index) => {
    var _a2;
    return {
      sliceId: id,
      originalLabel: id,
      ...label ? { label } : {},
      fillSymbol: {
        type: "esriSFS",
        style: "esriSFSSolid",
        color: ((_a2 = chart.colors) == null ? void 0 : _a2[id]) ? toRgba(chart.colors[id], at) : series[index % SERIES_COLORS]
      }
    };
  });
}
function aliasOf(source, name) {
  var _a, _b, _c;
  return (_c = (_b = (_a = source.fields) == null ? void 0 : _a.find((field) => field.name === name)) == null ? void 0 : _b.alias) != null ? _c : name;
}

// src/frame/page/elements/context.ts
var COLOR_MODE_CHANGE_EVENT = "nova-app-color-mode-change";

// src/frame/page/elements/chart.ts
var CHART_STYLE_ATTR = "data-nova-chart-style";
async function fillChartBox(element2) {
  var _a;
  await ((_a = element2.componentOnReady) == null ? void 0 : _a.call(element2));
  const root = element2.shadowRoot;
  if (!root || root.querySelector(`style[${CHART_STYLE_ATTR}]`)) return;
  const style = document.createElement("style");
  style.setAttribute(CHART_STYLE_ATTR, "");
  style.textContent = ".chart-wrapper { height: 100%; min-height: 150px; }";
  root.append(style);
}
async function fillChart(context2, id, element2, config) {
  var _a;
  const { source, layer } = context2.sourceOf(config.source);
  const host = context2.host;
  await whenDefined("arcgis-chart");
  void fillChartBox(element2).catch((error) => host.reportProblem(id, error));
  const warnings = [];
  const chart = { ...config, statistic: (_a = config.statistic) != null ? _a : "count" };
  const build = async () => {
    var _a2, _b;
    return await buildChartModel(
      chart,
      source,
      layer,
      (_b = (_a2 = context2.mapElement) == null ? void 0 : _a2.view) != null ? _b : {},
      async (moduleId) => await host.importModule(moduleId),
      element2
    );
  };
  setPlainCalciteColors(element2);
  const model = await build();
  element2.hideLoaderAnimation = true;
  if (context2.mapElement) element2.referenceElement = context2.mapElement;
  const formatters = chartFormatters(chart, source, document.documentElement.lang || void 0);
  if (formatters) {
    element2.xAxisLabelFormatter = formatters.axis;
    element2.tooltipFormatter = formatters.tooltip;
  }
  if (config.syncSelectionWith !== void 0) element2.syncViewSelection = true;
  let failure;
  let settled = false;
  const drawn = new Promise((resolve) => {
    const failed = (event) => {
      const { detail } = event;
      failure != null ? failure : failure = `The chart reported ${event.type.replace(/^arcgis/u, "")}${detail ? `: ${JSON.stringify(detail).slice(0, 300)}` : ""}.`;
      resolve("failed");
      if (settled) context2.recordLateFailure(id, failure);
    };
    element2.addEventListener("arcgisRenderingComplete", () => resolve("drawn"), { once: true });
    for (const name of [
      "arcgisDataProcessError",
      "arcgisRuntimeError",
      "arcgisInvalidConfigWarningRaise"
    ]) {
      element2.addEventListener(name, failed);
    }
    element2.addEventListener("arcgisBadDataWarningRaise", () => {
      warnings.push(`"${id}" has no data to draw, or more than a chart can draw.`);
      resolve("drawn");
    });
  });
  let filter;
  const narrow = () => {
    var _a2;
    element2.runtimeDataFilters = chartFilters(chart, filter, (_a2 = context2.mapElement) == null ? void 0 : _a2.view);
  };
  context2.filterOn(source.layerId, void 0, (where) => {
    filter = where;
    narrow();
  });
  if (config.within !== void 0) await context2.whenViewStops(narrow);
  element2.layer = layer;
  element2.model = model;
  const redraw = () => {
    void (async () => {
      setPlainCalciteColors(element2);
      const restyled = await build();
      if (element2.isConnected) element2.model = restyled;
    })().catch((error) => host.reportProblem(id, error));
  };
  document.addEventListener(COLOR_MODE_CHANGE_EVENT, redraw);
  context2.onCleanup(() => document.removeEventListener(COLOR_MODE_CHANGE_EVENT, redraw));
  const outcome = await Promise.race([
    drawn,
    // A chart in a closed tab draws when the tab opens.
    wait(element2.offsetParent === null ? 500 : context2.drawWait).then(() => "late")
  ]);
  settled = true;
  if (failure) throw new Error(failure);
  if (outcome === "late" && element2.offsetParent !== null) {
    warnings.push(`"${id}" has not finished drawing. Its service may be slow.`);
  }
  return warnings;
}

// src/frame/page/elements/expand-style.ts
var EXPAND_STYLE_ATTR = "data-nova-expand-style";
var STYLED_LAYER_LIST_ROOTS = /* @__PURE__ */ new WeakSet();
async function styleExpandParts(expand, signal) {
  var _a;
  if (!expand.shadowRoot && !("componentOnReady" in expand) && typeof customElements !== "undefined" && !customElements.get("arcgis-expand")) {
    await customElements.whenDefined("arcgis-expand");
  }
  await ((_a = expand.componentOnReady) == null ? void 0 : _a.call(expand));
  if ((signal == null ? void 0 : signal.aborted) || !expand.isConnected) return;
  if (expand.shadowRoot && !expand.shadowRoot.querySelector(`style[${EXPAND_STYLE_ATTR}]`)) {
    const style = document.createElement("style");
    style.setAttribute(EXPAND_STYLE_ATTR, "");
    style.textContent = `:host {
  --app-expand-content-radius: max(0px, calc(var(--calcite-popover-corner-radius, var(--calcite-corner-radius-round, 4px)) - 1px));
}
.content-container {
  border-radius: var(--app-expand-content-radius);
  overflow: hidden;
}`;
    expand.shadowRoot.append(style);
  }
  const layerList = expand.querySelector("arcgis-layer-list");
  if (layerList) roundLayerListFocus(layerList, signal);
}
function roundLayerListFocus(layerList, signal) {
  layerList.addEventListener(
    "focusin",
    (event) => {
      var _a;
      const [row] = event.composedPath();
      if (!(row instanceof HTMLElement) || !row.matches(".row")) return;
      const root = row.getRootNode();
      if (!(root instanceof ShadowRoot) || STYLED_LAYER_LIST_ROOTS.has(root)) return;
      const item = root.host;
      if (!item.matches("calcite-list > calcite-list-item") || ((_a = item.parentElement) == null ? void 0 : _a.closest("calcite-list-item"))) {
        return;
      }
      const style = document.createElement("style");
      style.textContent = `:host(:first-of-type) .row:focus {
  border-start-start-radius: var(--app-expand-content-radius);
  border-start-end-radius: var(--app-expand-content-radius);
}
:host(:last-of-type) .row:focus {
  border-end-start-radius: var(--app-expand-content-radius);
  border-end-end-radius: var(--app-expand-content-radius);
}
:host(:is(:first-of-type, :last-of-type)) .row:focus::before,
:host(:is(:first-of-type, :last-of-type)) .row:focus::after { content: none; }`;
      root.append(style);
      STYLED_LAYER_LIST_ROOTS.add(root);
    },
    signal ? { signal } : void 0
  );
}

// src/frame/page/layout/overlap.ts
var TOLERANCE = 8;
function overlapWarnings(elements, map) {
  const visible = elements.filter(
    (element2) => {
      var _a;
      return element2 !== map && ((_a = element2.checkVisibility) == null ? void 0 : _a.call(element2, { opacityProperty: true, visibilityProperty: true })) !== false;
    }
  );
  const warnings = [];
  for (const [index, one] of visible.entries()) {
    for (const other of visible.slice(index + 1)) {
      if (one.contains(other) || other.contains(one)) continue;
      const [first, second] = [visibleBox(one, other), visibleBox(other, one)];
      const common = first && second && intersect(first, second);
      if (!common) continue;
      warnings.push(
        `"${one.id || one.localName}" and "${other.id || other.localName}" overlap by ${Math.round(common.right - common.left)} × ${Math.round(common.bottom - common.top)} pixels. Give them more room in src/styles.css, or let the column scroll.`
      );
    }
  }
  return warnings;
}
function clippedWarnings(elements, map) {
  var _a;
  const warnings = [];
  for (const element2 of elements) {
    if ((map == null ? void 0 : map.contains(element2)) || ((_a = element2.checkVisibility) == null ? void 0 : _a.call(element2, { opacityProperty: true, visibilityProperty: true })) === false)
      continue;
    const box = element2.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    if (element2.localName === "arcgis-chart") {
      const missing = element2.scrollHeight - element2.clientHeight;
      if (missing > TOLERANCE) {
        warnings.push(
          `"${element2.id || element2.localName}" is ${Math.round(box.height)} pixels high and cuts off ${missing} pixels of its chart. Give it more height in src/styles.css, or let the column scroll.`
        );
        continue;
      }
    }
    const cutOff = cutOffBy(element2, box);
    if (cutOff) {
      const { parent, pixels } = cutOff;
      const name = parent.id ? `#${parent.id}` : [parent.localName, ...parent.classList].join(".");
      warnings.push(
        `"${element2.id || element2.localName}" is cut off by ${Math.round(pixels)} pixels at the edge of ${name}. Give it more room in src/styles.css, or let that box scroll with overflow: auto.`
      );
    }
  }
  return warnings;
}
function cutOffBy(element2, box) {
  const cuts = (value) => value === "hidden" || value === "clip";
  const scrolls = (value) => value === "auto" || value === "scroll";
  let parent = element2.parentElement;
  while (parent) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (scrolls(overflowX) || scrolls(overflowY)) return null;
    const edge = parent.getBoundingClientRect();
    const pixels = Math.max(
      cuts(overflowY) ? Math.max(box.bottom - edge.bottom, edge.top - box.top) : 0,
      cuts(overflowX) ? Math.max(box.right - edge.right, edge.left - box.left) : 0
    );
    if (pixels > TOLERANCE) return { parent, pixels };
    parent = parent.parentElement;
  }
  return null;
}
function intersect(one, other) {
  const box = {
    left: Math.max(one.left, other.left),
    top: Math.max(one.top, other.top),
    right: Math.min(one.right, other.right),
    bottom: Math.min(one.bottom, other.bottom)
  };
  return box.right - box.left > TOLERANCE && box.bottom - box.top > TOLERANCE ? box : null;
}
function visibleBox(element2, other) {
  let box = element2.getBoundingClientRect();
  for (let parent = element2.parentElement; parent && box && !parent.contains(other); parent = parent.parentElement) {
    if (getComputedStyle(parent).overflow !== "visible") {
      box = intersect(box, parent.getBoundingClientRect());
    }
  }
  return box;
}

// src/frame/page/layout/react-layout.ts
function mapWarnings(map) {
  const notes = [];
  const box = map.getBoundingClientRect();
  if (!box.width || !box.height) notes.push("The map has zero size.");
  else if (box.bottom <= 0 || box.right <= 0 || box.top >= innerHeight || box.left >= innerWidth)
    notes.push("The map is outside the viewport.");
  else if (document.elementFromPoint) {
    let covered = 0, total = 0;
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++) {
        const x = box.left + (i + 0.5) * box.width / 7, y = box.top + (j + 0.5) * box.height / 7;
        if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) continue;
        const top = document.elementFromPoint(x, y);
        if (!top) continue;
        total++;
        if (!map.contains(top) && !top.contains(map)) covered++;
      }
    if (total && covered / total > 0.5)
      notes.push(`Content covers ${Math.round(100 * covered / total)}% of the visible map.`);
  }
  for (let parent = map.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight - parent.clientHeight >= box.bottom - parent.getBoundingClientRect().top + parent.scrollTop && parent.scrollHeight > parent.clientHeight + 8 && /^(auto|scroll)$/u.test(getComputedStyle(parent).overflowY)) {
      notes.push("Scrolling the page can move the entire map out of view.");
      break;
    }
  }
  return notes;
}
function pageWarnings(page) {
  var _a, _b;
  const maps = [...page.querySelectorAll("arcgis-map,arcgis-scene")];
  const notes = maps.flatMap(
    (map, index) => mapWarnings(map).map(
      (text) => maps.length > 1 ? `${map.id || `${map.localName} ${index + 1}`}: ${text}` : text
    )
  );
  if (maps.length === 1 && innerWidth >= 1024 && !page.querySelector("[data-app-card],article,arcgis-chart,arcgis-feature-table")) {
    const map = maps[0];
    const box = map.getBoundingClientRect();
    const width = page.getBoundingClientRect().width;
    if (width >= 1024 && box.width > 0 && box.width < width / 3 && box.height >= innerHeight * 0.75) {
      const sides = [...(_b = (_a = map.parentElement) == null ? void 0 : _a.querySelectorAll(":scope > aside")) != null ? _b : []].map((el) => el.getBoundingClientRect()).filter((side) => side.height >= box.height * 0.75 && side.width > 0);
      if (sides.some((side) => side.right <= box.left) && sides.some((side) => side.left >= box.right))
        notes.push(
          runtimeText("narrowMainMap", {
            mapWidth: Math.round(box.width),
            pageWidth: Math.round(width)
          })
        );
    }
  }
  const elements = [
    ...page.querySelectorAll(
      "button,input:not([type=hidden]),select,textarea,aside,section,header,nav,footer,main,figure,article,arcgis-chart,arcgis-feature-table,[role=region]"
    )
  ].filter(
    (node) => !maps.some((map) => map.contains(node) || node.contains(map)) && !node.closest("[hidden]") && node.getClientRects().length
  ).slice(0, 60);
  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) notes.push(`${el.id || el.localName} has zero size.`);
  }
  return [...notes, ...clippedWarnings(elements, maps[0]), ...overlapWarnings(elements, maps[0])];
}

// src/frame/selectors.ts
var ALL = "\0all";
function paintChips(slot, label, options, onChange, selected) {
  var _a;
  const group = document.createElement("calcite-chip-group");
  group.className = "app-selector-chips";
  group.setAttribute("label", label);
  group.setAttribute("selection-mode", "multiple");
  group.setAttribute("scale", "s");
  for (const option of options) {
    const chip = document.createElement("calcite-chip");
    chip.setAttribute("label", option.label);
    chip.setAttribute("kind", "neutral");
    chip.setAttribute("appearance", "outline-fill");
    chip.setAttribute("scale", "s");
    chip.value = option.key;
    chip.setAttribute("data-key", option.key);
    chip.toggleAttribute("selected", (_a = selected == null ? void 0 : selected.includes(option.key)) != null ? _a : false);
    chip.textContent = option.label;
    group.appendChild(chip);
  }
  group.addEventListener("calciteChipGroupSelect", () => {
    var _a2;
    onChange(((_a2 = group.selectedItems) != null ? _a2 : []).map((chip) => String(chip.value)));
  });
  slot.replaceChildren(group);
}
function paintDropdown(slot, label, options, onChange, selected) {
  const select = document.createElement("calcite-select");
  select.className = "app-selector-select";
  select.setAttribute("label", label);
  select.setAttribute("scale", "s");
  const all = document.createElement("calcite-option");
  all.value = ALL;
  all.setAttribute("value", ALL);
  all.textContent = runtimeText("all");
  select.appendChild(all);
  for (const option of options) {
    const node = document.createElement("calcite-option");
    node.value = option.key;
    node.setAttribute("value", option.key);
    node.toggleAttribute("selected", option.key === selected);
    node.textContent = option.label;
    select.appendChild(node);
  }
  select.addEventListener("calciteSelectChange", () => {
    var _a;
    const value = (_a = select.value) != null ? _a : ALL;
    onChange(value === ALL ? [] : [value]);
  });
  slot.replaceChildren(select);
}
var STEP_INTERVAL_MS = 2500;
function paintSteps(slot, label, options, onChange, selected = ALL) {
  const row = document.createElement("div");
  row.className = "app-selector-steps";
  const control = document.createElement("calcite-segmented-control");
  control.setAttribute("aria-label", label);
  control.setAttribute("scale", "s");
  control.setAttribute("width", "full");
  const items = /* @__PURE__ */ new Map();
  for (const option of [{ key: ALL, label: runtimeText("all") }, ...options]) {
    const item = document.createElement("calcite-segmented-control-item");
    item.value = option.key;
    item.setAttribute("value", option.key);
    item.textContent = option.label;
    if (option.key === selected) item.setAttribute("checked", "");
    items.set(option.key, item);
    control.appendChild(item);
  }
  const play = document.createElement("calcite-action");
  play.setAttribute("scale", "s");
  let timer;
  let current = selected;
  const select = (key) => {
    current = key;
    items.forEach((item, itemKey) => {
      item.checked = itemKey === key;
      item.toggleAttribute("checked", itemKey === key);
    });
    onChange(key === ALL ? [] : [key]);
  };
  const setPlaying = (playing) => {
    if (timer) clearInterval(timer);
    timer = void 0;
    play.setAttribute("icon", playing ? "pause" : "play");
    play.setAttribute("text", runtimeText(playing ? "pauseSteps" : "playSteps"));
    play.toggleAttribute("active", playing);
    if (!playing) return;
    const advance = () => {
      if (!row.isConnected) {
        setPlaying(false);
        return;
      }
      const index = options.findIndex((option) => option.key === current);
      select(options[(index + 1) % options.length].key);
    };
    advance();
    timer = setInterval(advance, STEP_INTERVAL_MS);
  };
  control.addEventListener("calciteSegmentedControlChange", () => {
    var _a;
    setPlaying(false);
    select((_a = control.value) != null ? _a : ALL);
  });
  play.addEventListener("click", () => setPlaying(timer === void 0 && options.length > 0));
  setPlaying(false);
  row.append(play, control);
  slot.replaceChildren(row);
}
function paintRange(slot, label, range, onChange, selected = range) {
  const slider = document.createElement("calcite-slider");
  slider.className = "app-selector-range";
  slider.setAttribute("min-label", runtimeText("rangeMinimum", { label }));
  slider.setAttribute("max-label", runtimeText("rangeMaximum", { label }));
  slider.setAttribute("label-handles", "");
  slider.setAttribute("scale", "s");
  const step = niceStep(range.max - range.min);
  slider.min = range.min;
  slider.max = range.max;
  slider.step = step;
  slider.minValue = selected.min;
  slider.maxValue = selected.max;
  slider.labelFormatter = (value) => formatNumber(value);
  slider.addEventListener("calciteSliderChange", () => {
    const min = Number(slider.minValue);
    const max = Number(slider.maxValue);
    onChange(min <= range.min && max >= range.max ? void 0 : { min, max });
  });
  slot.replaceChildren(slider);
}
function niceStep(span) {
  if (!(span > 0)) {
    return 1;
  }
  const raw = span / 100;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  return (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
}

// src/frame/page/elements/feature-table.ts
async function fillTable(context2, id, element2, config) {
  var _a;
  const { source, layer } = context2.sourceOf(config.source);
  await whenDefined("arcgis-feature-table");
  await ((_a = layer.load) == null ? void 0 : _a.call(layer));
  if (context2.mapElement) element2.referenceElement = context2.mapElement;
  element2.filterByViewExtent = config.within !== void 0;
  element2.syncViewSelection = config.syncSelectionWith !== void 0;
  if (config.title) element2.tableTitle = config.title;
  else element2.setAttribute("hide-header", "");
  if (config.fields) {
    const TableTemplate = defaultOf(
      await context2.host.importModule("esri/widgets/FeatureTable/support/TableTemplate")
    );
    element2.tableTemplate = new TableTemplate({
      columnTemplates: config.fields.map(({ name, label }) => {
        var _a2, _b, _c;
        return {
          type: "field",
          fieldName: name,
          label: (_c = label != null ? label : (_b = (_a2 = source.fields) == null ? void 0 : _a2.find((field) => field.name === name)) == null ? void 0 : _b.alias) != null ? _c : name
        };
      })
    });
  }
  context2.filterOn(source.layerId, config.where, (where) => {
    element2.definitionExpression = where != null ? where : null;
  });
  element2.layer = layer;
  return [];
}

// src/frame/page/react-data.ts
function fieldOf(layer, name) {
  var _a;
  const field = (_a = layer.fields) == null ? void 0 : _a.find((f) => f.name === name);
  if (!field) throw Error(`Unknown field: ${name}`);
  return { type: field.type, name: sqlField(name) };
}
function filterSql(layer, filter) {
  if (!filter || typeof filter === "string") return filter;
  const clause = (name, value, op, search) => {
    var _a, _b;
    const field = fieldOf(layer, name);
    if (!["=", "<>", "<", ">", "<=", ">="].includes(op))
      throw Error("Unknown comparison operator.");
    if (value === null) {
      if (op !== "=" && op !== "<>") throw Error("Use = or <> to compare a field with null.");
      return `${name} IS ${op === "<>" ? "NOT " : ""}NULL`;
    }
    const type = field.type;
    if (type === "string") {
      if (!search) return `${name} ${op} ${sqlLiteral(String(value))}`;
      const expression = ((_b = (_a = layer.capabilities) == null ? void 0 : _a.query) == null ? void 0 : _b.supportsSqlExpression) === true;
      const text = expression ? String(value).toUpperCase() : String(value);
      const escaped = text.replace(/[!_%]/gu, "!$&");
      return `${expression ? `UPPER(${name})` : name} LIKE ${sqlLiteral(`%${escaped}%`)}${escaped !== text ? " ESCAPE '!'" : ""}`;
    }
    if (type === "date" || type === "date-only") {
      const date = new Date(value);
      if (Number.isFinite(date.valueOf()) && (!search || /^\d{4}-\d{2}-\d{2}/u.test(String(value)))) {
        const iso = date.toISOString().slice(0, 19).replace("T", " ");
        return `${name} ${op} ${type === "date-only" ? `DATE '${iso.slice(0, 10)}'` : `TIMESTAMP '${iso}'`}`;
      }
    } else if (["oid", "integer", "small-integer", "big-integer", "double", "single", "long"].includes(
      type != null ? type : ""
    )) {
      const n = Number(value);
      if (String(value).trim() && Number.isFinite(n)) return `${name} ${op} ${n}`;
    } else if (!search) return `${name} ${op} ${sqlLiteral(value)}`;
    if (search) return void 0;
    throw Error(`Expected a ${type} value for ${name}.`);
  };
  if ("search" in filter) {
    const clauses = filter.fields.map((name) => clause(name, filter.search, "=", true)).filter(Boolean);
    return clauses.length ? `(${clauses.join(" OR ")})` : "1=0";
  }
  return clause(filter.field, filter.value, filter.operator, false);
}
function transferLimitWarning(layer) {
  return `${layer.title || layer.id}: queryFeatures returned partial results (exceededTransferLimit). Use server statistics or page through all results.`;
}
async function queryRows(layer, options, scope, signal) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m;
  await ((_a = layer.load) == null ? void 0 : _a.call(layer));
  signal.throwIfAborted();
  if (options.inView && !scope.view.extent)
    throw Error("inView requires a ready view of the App map.");
  if (options.selected && !scope.ids.length) return { rows: [], truncated: false };
  const { fields, groupBy, splitBy, orderBy, limit, statistics } = options;
  const where = combineWhere(
    options.ignoreFilters ? void 0 : scope.where,
    filterSql(layer, options.where)
  );
  const query = baseQuery(
    layer,
    { layerId: layer.id, where, scope: options.inView ? "view" : "layer" },
    scope.view
  );
  query.returnGeometry = !!options.geometry && !(statistics == null ? void 0 : statistics.length);
  if (query.returnGeometry && layer.hasZ) query.returnZ = true;
  if (options.selected) query.objectIds = [...scope.ids];
  const caps = (_b = layer.capabilities) == null ? void 0 : _b.query;
  if (limit !== void 0 && (!Number.isSafeInteger(limit) || limit < 1))
    throw Error("Expected a positive row limit.");
  const groups = [.../* @__PURE__ */ new Set([...groupBy != null ? groupBy : [], ...splitBy ? [splitBy] : []])];
  if (statistics == null ? void 0 : statistics.length) {
    const first = statistics[0];
    if (!groups.length && statistics.length === 1 && first.statistic === "count" && !first.field && layer.queryFeatureCount) {
      const count = await layer.queryFeatureCount(query, { signal });
      return { rows: [{ attributes: { [first.name]: count } }], truncated: false };
    }
    if ((caps == null ? void 0 : caps.supportsStatistics) === false) throw Error("The service does not support statistics.");
    query.groupByFieldsForStatistics = groups.map((name) => fieldOf(layer, name).name);
    query.outStatistics = statistics.map(({ name, field, statistic }) => {
      var _a2;
      if (!field && statistic !== "count") throw Error(`${statistic} needs a field.`);
      return {
        statisticType: statistic,
        onStatisticField: field ? fieldOf(layer, field).name : (_a2 = layer.objectIdField) != null ? _a2 : "*",
        outStatisticFieldName: sqlField(name)
      };
    });
  } else
    query.outFields = (fields == null ? void 0 : fields.length) ? [.../* @__PURE__ */ new Set([...fields, ...layer.objectIdField ? [layer.objectIdField] : []])] : ["*"];
  if (orderBy) {
    if ((caps == null ? void 0 : caps.supportsOrderBy) === false) throw Error("The service does not support sorting.");
    const name = (statistics == null ? void 0 : statistics.some((stat) => stat.name === orderBy.field)) ? sqlField(orderBy.field) : fieldOf(layer, orderBy.field).name;
    query.orderByFields = [`${name} ${orderBy.direction === "desc" ? "DESC" : "ASC"}`];
  }
  const rows = [];
  let previous;
  for (; ; ) {
    signal.throwIfAborted();
    if (limit && (caps == null ? void 0 : caps.supportsPagination)) query.num = limit - rows.length + 1;
    const page = await layer.queryFeatures(query, { signal });
    const features = (_c = page.features) != null ? _c : [];
    const first = features[0];
    const cursor = first && JSON.stringify(
      groups.length ? groups.map((name) => {
        var _a2;
        return (_a2 = first.attributes) == null ? void 0 : _a2[name];
      }) : (_g = (_d = first.getObjectId) == null ? void 0 : _d.call(first)) != null ? _g : (_f = first.attributes) == null ? void 0 : _f[(_e = layer.objectIdField) != null ? _e : ""]
    );
    if (previous !== void 0 && cursor === previous) return { rows, truncated: true };
    previous = cursor;
    for (const feature of features) {
      if (limit && rows.length >= limit) return { rows, truncated: true };
      rows.push({
        attributes: (_h = feature.attributes) != null ? _h : {},
        ...query.returnGeometry && { geometry: (_i = feature.geometry) != null ? _i : null },
        ...!(statistics == null ? void 0 : statistics.length) && {
          objectId: (_m = (_j = feature.getObjectId) == null ? void 0 : _j.call(feature)) != null ? _m : (_l = feature.attributes) == null ? void 0 : _l[(_k = layer.objectIdField) != null ? _k : ""]
        }
      });
    }
    if (!page.exceededTransferLimit) return { rows, truncated: false };
    if (limit && rows.length >= limit || !features.length || !(caps == null ? void 0 : caps.supportsPagination) || cursor === void 0)
      return { rows, truncated: true };
    query.start = rows.length;
  }
}
var nextControlId = 0;
function pageData(host, mapElement, subscribe, selection, warn, report, watch) {
  const get = (id) => {
    var _a, _b, _c, _d, _e;
    const layer = (_e = (_b = (_a = host.map).findLayerById) == null ? void 0 : _b.call(_a, id)) != null ? _e : (_d = (_c = host.map).findTableById) == null ? void 0 : _d.call(_c, id);
    if (!isQueryableLayer(layer)) throw Error(`Layer ${id} cannot answer queries.`);
    return layer;
  };
  const watchExtent = (callback) => {
    var _a;
    const view = (_a = mapElement()) == null ? void 0 : _a.view;
    if (!view) return () => void 0;
    const handle = watch(
      () => view.stationary,
      (stationary) => {
        if (stationary) callback();
      },
      { sync: true }
    );
    return () => handle.remove();
  };
  const controlFilter = (id, signal) => {
    const owner = `control-${++nextControlId}`;
    let latest = 0;
    signal.addEventListener(
      "abort",
      () => {
        if (host.liveBlocks.ownWhere(id, owner))
          void host.liveBlocks.setFilter(id, owner, void 0).catch(report);
      },
      { once: true }
    );
    return async (value) => {
      var _a;
      const request2 = ++latest;
      const current = () => !signal.aborted && request2 === latest;
      const layer = get(id);
      if (typeof value === "object")
        await ((_a = layer.load) == null ? void 0 : _a.call(layer).catch((error) => {
          if (current()) throw error;
        }));
      if (current()) await host.liveBlocks.setFilter(id, owner, filterSql(layer, value));
    };
  };
  return {
    controlFilter,
    watchExtent,
    pick: async (id, objectId) => {
      const layer = get(id);
      await host.liveBlocks.pickFeature(id, layer, String(objectId));
    },
    query: async (ref, options, signal) => {
      var _a, _b, _c;
      const map = mapElement();
      if (options.inView && map && !((_a = map.view) == null ? void 0 : _a.extent)) await ((_b = map.viewOnReady) == null ? void 0 : _b.call(map));
      const layer = get(ref.layerId);
      const result = await queryRows(
        layer,
        options,
        {
          where: host.liveBlocks.filterWhere(ref.layerId),
          ids: selection(ref.layerId),
          view: (_c = map == null ? void 0 : map.view) != null ? _c : {}
        },
        signal
      );
      if (!signal.aborted && result.truncated && (!options.limit || result.rows.length < options.limit))
        warn(transferLimitWarning(layer));
      return result;
    },
    filter: async (id, value) => {
      var _a;
      const layer = get(id);
      await ((_a = layer.load) == null ? void 0 : _a.call(layer));
      await host.liveBlocks.setFilter(id, "App", filterSql(layer, value));
    },
    format: (ref, name, value) => {
      var _a, _b, _c, _d;
      const layer = get(ref.layerId);
      return (_d = (_c = (_b = (_a = layer.getFieldDomain) == null ? void 0 : _a.call(layer, name)) == null ? void 0 : _b.getName) == null ? void 0 : _c.call(_b, value)) != null ? _d : formatCell(layer, name, value);
    },
    draw: async (parent, source, input, signal) => {
      var _a, _b, _c;
      const layer = get(source.layerId);
      const map = mapElement();
      if (input.inView && !map) throw Error("inView requires a map element showing the App map.");
      const onCleanup = (fn) => {
        if (signal.aborted) fn();
        else signal.addEventListener("abort", fn, { once: true });
      };
      const context2 = {
        host,
        mapElement: map,
        drawWait: 1500,
        onCleanup,
        sourceOf: () => ({ layer, source }),
        filterOn: (id, own, apply) => {
          const refresh = () => {
            const ids = selection(id);
            const selected = input.selected ? ids.length ? `${sqlField(layer.objectIdField)} IN (${ids.join(",")})` : "1=0" : void 0;
            apply(
              combineWhere(
                own,
                input.ignoreFilters ? void 0 : host.liveBlocks.filterWhere(id),
                selected
              )
            );
          };
          refresh();
          onCleanup(subscribe(refresh));
        },
        whenViewStops: async (fn) => onCleanup(watchExtent(fn)),
        recordLateFailure: (_, message) => {
          if (!signal.aborted) report(Error(message));
        }
      };
      await ((_a = layer.load) == null ? void 0 : _a.call(layer));
      signal.throwIfAborted();
      if ("control" in input) {
        const field = sqlField(input.field);
        const setFilter = controlFilter(source.layerId, signal);
        const filter = (where) => {
          void setFilter(where).catch(report);
        };
        onCleanup(() => parent.replaceChildren());
        if (input.control === "range") {
          const range = await runRange(layer, void 0, field);
          signal.throwIfAborted();
          if (!range) throw Error(`${field} has no numeric values.`);
          paintRange(
            parent,
            input.title,
            range,
            (value) => filter(value ? `${field} >= ${value.min} AND ${field} <= ${value.max}` : void 0)
          );
        } else {
          const { values, total, truncated } = await runDistinctValues(
            layer,
            void 0,
            field,
            200
          );
          signal.throwIfAborted();
          if (truncated) warn(transferLimitWarning(layer));
          else if (total > values.length)
            warn(`${field}: showing ${values.length} of ${total} values.`);
          const options = values.map((value, i) => {
            var _a2, _b2, _c2, _d;
            return {
              key: String(i),
              label: (_d = (_c2 = (_b2 = (_a2 = layer.getFieldDomain) == null ? void 0 : _a2.call(layer, field)) == null ? void 0 : _b2.getName) == null ? void 0 : _c2.call(_b2, value)) != null ? _d : formatCell(layer, field, value)
            };
          });
          const paint = { chips: paintChips, dropdown: paintDropdown, steps: paintSteps }[input.control];
          paint(
            parent,
            input.title,
            options,
            (keys) => filter(
              keys.map((key) => equalsClause(field, values[Number(key)])).join(" OR ") || void 0
            )
          );
        }
        return;
      }
      const chart = "chartType" in input;
      const node = document.createElement(chart ? "arcgis-chart" : "arcgis-feature-table");
      node.setAttribute("aria-label", (_b = input.title) != null ? _b : source.title);
      parent.append(node);
      onCleanup(() => node.remove());
      const common = {
        source: source.layerId,
        syncSelectionWith: map == null ? void 0 : map.id,
        within: input.inView ? map == null ? void 0 : map.id : void 0,
        where: filterSql(layer, input.where)
      };
      const notes = chart ? await fillChart(context2, "App", node, {
        ...input,
        ...common,
        horizontal: (_c = input.horizontal) != null ? _c : false
      }) : await fillTable(context2, "App", node, { ...input, ...common });
      if (!signal.aborted) notes.forEach(warn);
    }
  };
}

// src/frame/page/react-page.ts
var NO_APP_VIEW = Object.freeze({});
var VIEW_REQUIRED = "This page has no App map view. Render arcgis-map or arcgis-scene with map={useAppMap()}.";
function appMapElements(page, map) {
  return [...page.querySelectorAll("arcgis-map,arcgis-scene")].filter(
    (element2) => element2.isConnected && element2.map === map
  );
}
function pageChartColors(page, report) {
  const charts = /* @__PURE__ */ new WeakSet();
  return (refresh = false) => {
    for (const chart of page.querySelectorAll("arcgis-chart")) {
      if (!refresh && charts.has(chart)) continue;
      if (!charts.has(chart) && !chart.closest("[data-app-display]"))
        void whenDefined("arcgis-chart").then(() => fillChartBox(chart)).catch(report);
      charts.add(chart);
      setPlainCalciteColors(chart);
    }
  };
}
var ReactPage = class {
  constructor() {
    __publicField(this, "element", null);
    __publicField(this, "currentMap");
    /** The mounted build, for Edit Tool. */
    __publicField(this, "build");
    __publicField(this, "initialView", {});
    __publicField(this, "dispose");
    __publicField(this, "listeners", /* @__PURE__ */ new Set());
    __publicField(this, "selection");
    __publicField(this, "empty", []);
    __publicField(this, "layerWarnings", /* @__PURE__ */ new Set());
    __publicField(this, "warnings", /* @__PURE__ */ new Set());
    __publicField(this, "pending", /* @__PURE__ */ new Set());
    __publicField(this, "observe");
    __publicField(this, "listening", false);
    __publicField(this, "observed", /* @__PURE__ */ new WeakSet());
    __publicField(this, "react", {});
    __publicField(this, "loadedMaps", /* @__PURE__ */ new Set());
  }
  inspect() {
    return [
      .../* @__PURE__ */ new Set([
        ...this.pending.size ? ["Data is still loading."] : [],
        ...this.layerWarnings,
        ...this.warnings,
        ...this.element ? pageWarnings(this.element) : []
      ])
    ].slice(0, 8);
  }
  async load(generation) {
    var _a;
    const suffix = `?v=${encodeURIComponent(generation)}`;
    const url = new URL(`./dist/app.js${suffix}`, document.baseURI);
    const module = await import(url.href);
    await Promise.all(
      ((_a = module.mapTags) != null ? _a : []).map(async (tag) => {
        if (this.loadedMaps.has(tag)) return;
        await whenDefined(tag);
        const probe = document.createElement(tag);
        const deadline = performance.now() + 15e3;
        while (!probe.view && performance.now() < deadline) await wait(20);
        if (!probe.view) throw Error(`The SDK did not initialize <${tag}>.`);
        probe.view.destroy();
        this.loadedMaps.add(tag);
      })
    );
    return module;
  }
  async apply(root, host, generation) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const suffix = `?v=${encodeURIComponent(generation)}`;
    const module = await this.load(generation);
    const notify = () => this.listeners.forEach((listener) => listener());
    const subscribe = (listener) => {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    };
    const selection = (id) => {
      var _a2;
      return ((_a2 = this.selection) == null ? void 0 : _a2.layerId) === id ? this.selection.ids : this.empty;
    };
    const pending = /* @__PURE__ */ new Set();
    const warnings = /* @__PURE__ */ new Set();
    const reported = /* @__PURE__ */ new WeakSet();
    const report = (error, stack) => {
      if (isAbortError(error)) return "";
      const message = runtimeMessage(error, api.locations, stack);
      if (error && typeof error === "object") {
        if (reported.has(error)) return message;
        reported.add(error);
      }
      host.diagnostics.reportError("App", Error(message), error);
      return message;
    };
    const first = !this.listening;
    if (first) {
      this.listening = true;
      Object.defineProperty(host.map, "destroy", { configurable: true, value: () => void 0 });
      (_a = host.observeRequests) == null ? void 0 : _a.call(host, (error, stack) => {
        var _a2;
        return (_a2 = this.observe) == null ? void 0 : _a2.report(error, stack);
      });
      window.addEventListener("unhandledrejection", (event) => {
        var _a2;
        return (_a2 = this.observe) == null ? void 0 : _a2.report(event.reason);
      });
      window.addEventListener("error", (event) => {
        var _a2;
        if (event.error) (_a2 = this.observe) == null ? void 0 : _a2.report(event.error);
      });
      for (const level of ["log", "info", "warn", "error"]) {
        const original = console[level].bind(console);
        console[level] = (...args) => {
          var _a2, _b2, _c2;
          original(...args);
          const frames = (_a2 = new Error().stack) == null ? void 0 : _a2.split("\n", 3);
          const caller = frames == null ? void 0 : frames[((_b2 = frames[0]) == null ? void 0 : _b2.startsWith("Error")) ? 2 : 1];
          if (caller) (_c2 = this.observe) == null ? void 0 : _c2.onConsole(level, args, caller);
        };
      }
    }
    let previous = this.observe;
    this.observe = {
      report,
      warnings,
      pending,
      onConsole(level, args, caller) {
        var _a2;
        if (!caller.includes(`dist/app.js${suffix}:`) || !sourceLocation(caller, api.locations))
          return;
        if (level === "error") {
          report(
            (_a2 = args.find((arg) => arg instanceof Error)) != null ? _a2 : args.find((arg) => arg != null),
            caller
          );
          return;
        }
        const text = args.map((arg) => {
          if (arg instanceof Error) return describeError(arg);
          return arg && (typeof arg === "object" || typeof arg === "function") ? "[object]" : String(arg);
        }).join(" ");
        if (text.trim()) host.diagnostics.log("App", `${level}: ${runtimeMessage(text, {})}`);
      }
    };
    const observe = (target, key) => {
      const fn = Reflect.get(target, key);
      if (typeof fn !== "function" || this.observed.has(fn)) return;
      const wrapped = new Proxy(fn, {
        apply: (original, receiver, args) => {
          const stack = new Error().stack;
          const result = Reflect.apply(original, receiver, args);
          if ((stack == null ? void 0 : stack.includes("dist/app.js")) && result instanceof Promise) {
            const current = this.observe;
            const token = /* @__PURE__ */ Symbol();
            current == null ? void 0 : current.pending.add(token);
            void result.then(
              (page) => {
                if (key === "queryFeatures" && (page == null ? void 0 : page.exceededTransferLimit) && this.observe === current)
                  current == null ? void 0 : current.warnings.add(transferLimitWarning(target));
              },
              (error) => {
                if (this.observe === current) current == null ? void 0 : current.report(error, stack);
              }
            ).finally(() => current == null ? void 0 : current.pending.delete(token));
          }
          return result;
        }
      });
      this.observed.add(wrapped);
      Reflect.set(target, key, wrapped);
    };
    if (first) {
      const tables = host.map.allTables;
      for (const collection of [host.map.allLayers, tables]) {
        const observeLayers = () => {
          var _a2, _b2;
          for (const layer of (_b2 = (_a2 = collection == null ? void 0 : collection.toArray) == null ? void 0 : _a2.call(collection)) != null ? _b2 : []) {
            for (const key of [
              "queryFeatures",
              "queryFeatureCount",
              "queryObjectIds",
              "queryExtent",
              "queryRelatedFeatures"
            ])
              observe(layer, key);
          }
        };
        observeLayers();
        (_b = collection == null ? void 0 : collection.on) == null ? void 0 : _b.call(collection, "change", observeLayers);
      }
    }
    host.liveBlocks.onFilterChange = notify;
    host.liveBlocks.onSelectionChange = (layerId, ids) => {
      var _a2;
      if (((_a2 = this.selection) == null ? void 0 : _a2.layerId) === layerId && ids.length === this.selection.ids.length && ids.every((id, index) => {
        var _a3;
        return Number(id) === ((_a3 = this.selection) == null ? void 0 : _a3.ids[index]);
      }))
        return;
      this.selection = { layerId, ids: ids.map(Number) };
      notify();
    };
    let chat;
    let stopChat;
    const candidate = document.createElement("div");
    const mapElement = () => appMapElements(candidate, host.map)[0];
    const viewListeners = /* @__PURE__ */ new Set();
    const [intl, { watch }] = await Promise.all([
      host.importModule("esri/intl"),
      host.importModule("esri/core/reactiveUtils")
    ]);
    const applyLocale = (locale) => {
      if (document.documentElement.lang !== locale) intl.setLocale(locale);
      document.documentElement.lang = locale;
      document.documentElement.dir = /^(ar|he|fa|ur)(-|$)/iu.test(locale) ? "rtl" : "ltr";
    };
    const api = {
      react: this.react,
      get componentFailed() {
        return runtimeText("componentFailed");
      },
      get embeddedPageBlocked() {
        return runtimeText("embeddedPageBlocked");
      },
      theme: host.theme,
      setLocale: (locale) => {
        if (!Object.hasOwn(api.locales, locale)) throw Error(`Missing locale: ${locale}`);
        api.locale = locale;
        api.messages = api.locales[locale];
        if (active) applyLocale(locale);
        notify();
      },
      locales: {},
      messages: {},
      map: host.map,
      watch,
      paintValue,
      currentView: () => {
        var _a2;
        const view2 = (_a2 = mapElement()) == null ? void 0 : _a2.view;
        return (view2 == null ? void 0 : view2.stationary) === void 0 || !view2.extent ? void 0 : view2;
      },
      subscribeView: (fn) => {
        viewListeners.add(fn);
        return () => viewListeners.delete(fn);
      },
      ...pageData(
        host,
        mapElement,
        subscribe,
        selection,
        (message) => warnings.add(message),
        report,
        watch
      ),
      locations: {},
      elements: void 0,
      report,
      pending: () => {
        const token = /* @__PURE__ */ Symbol();
        pending.add(token);
        return () => pending.delete(token);
      },
      mountChat: (node) => {
        if (chat) {
          report(Error("An App has one AI Chat. Only the first <AIChat /> on the page starts."));
          return () => void 0;
        }
        const mounted = chat = { node };
        syncChat();
        return () => {
          stopChat == null ? void 0 : stopChat();
          stopChat = void 0;
          if (chat === mounted) chat = void 0;
        };
      },
      savedLayers: { saveLayer: host.saveLayer, removeSavedLayer: host.removeSavedLayer },
      fillLogos: host.fillLogos,
      fillColorModeToggles: host.fillColorModeToggles,
      locale: document.documentElement.lang,
      load: async (id) => {
        var _a2, _b2;
        const tag = (_a2 = /\/components\/((?:arcgis|calcite)-[\w-]+)(?:\.js)?$/u.exec(id)) == null ? void 0 : _a2[1];
        if (!tag) {
          const sdk = await host.importModule(id);
          if (id === "@arcgis/core/request.js") {
            const request2 = { default: (_b2 = sdk.default) != null ? _b2 : sdk };
            observe(request2, "default");
            return request2;
          }
          if (id.startsWith("@arcgis/core/rest/") && sdk && typeof sdk === "object") {
            const exports = { ...sdk };
            for (const name of Object.keys(exports)) observe(exports, name);
            return exports;
          }
          return sdk;
        }
        await whenDefined(tag);
        const element2 = customElements.get(tag);
        return { default: element2, [element2.name]: element2 };
      },
      subscribe,
      where: (id) => host.liveBlocks.filterWhere(id),
      selection,
      select: host.select
    };
    const mount = await module.start(api).catch((error) => {
      this.observe = previous;
      throw Error(runtimeMessage(error, api.locations));
    });
    candidate.dataset.appRoot = "";
    candidate.style.cssText = "position:absolute;inset:0;visibility:hidden";
    root.prepend(candidate);
    let failure;
    let active = false;
    const alert = document.createElement("div");
    alert.setAttribute("role", "alert");
    alert.dataset.appFailure = "";
    let unmount;
    let view;
    const openMap = (element2) => {
      var _a2;
      if ((_a2 = element2.view) == null ? void 0 : _a2.ready) return;
      const ownCamera = ["center", "camera", "zoom", "scale", "extent", "viewpoint"].some((key) => {
        if (element2.hasAttribute(key)) return true;
        const value = Reflect.get(element2, key);
        return value != null && (key === "zoom" ? value >= 0 : key === "scale" ? value > 0 : true);
      });
      if (ownCamera) return;
      const { extent, ...properties } = this.initialView;
      Object.assign(element2, properties);
      if (extent) {
        const target = element2.localName === "arcgis-scene" ? element2.view : element2;
        if (target) Object.assign(target, { extent });
      }
    };
    const openViews = () => {
      const elements = appMapElements(candidate, host.map);
      elements.forEach(openMap);
      return elements[0];
    };
    const prepareCharts = pageChartColors(candidate, report);
    const expands = /* @__PURE__ */ new WeakSet();
    const syncChat = () => {
      var _a2;
      if (!active || !chat) return;
      const map = this.currentMap;
      const next = map ? ((_a2 = map.view) == null ? void 0 : _a2.ready) ? map.view : "loading" : "no-map";
      if (chat.shown === next) return;
      chat.shown = next;
      stopChat == null ? void 0 : stopChat();
      stopChat = void 0;
      const { node } = chat;
      node.replaceChildren();
      if (next === "no-map") {
        const notice = document.createElement("p");
        notice.setAttribute("role", "status");
        notice.textContent = runtimeText("chatNeedsMap");
        node.append(notice);
      } else if (next !== "loading") stopChat = host.mountChat(node, report);
    };
    const follow = () => {
      var _a2, _b2, _c2;
      if (!active) return;
      prepareCharts();
      for (const expand of candidate.querySelectorAll("arcgis-expand")) {
        if (expands.has(expand)) continue;
        expands.add(expand);
        hideFocusRingForPointer(expand);
        void styleExpandParts(expand).catch(report);
      }
      this.currentMap = openViews();
      if (view !== ((_a2 = this.currentMap) == null ? void 0 : _a2.view)) {
        view = (_b2 = this.currentMap) == null ? void 0 : _b2.view;
        (_c2 = host.viewChanged) == null ? void 0 : _c2.call(host, view);
        viewListeners.forEach((fn) => fn());
      }
      syncChat();
    };
    const observer = new MutationObserver(follow);
    candidate.addEventListener(
      "arcgisViewReadyChange",
      () => {
        follow();
        viewListeners.forEach((fn) => fn());
      },
      true
    );
    candidate.addEventListener(
      "arcgisLoadError",
      (event) => {
        var _a2;
        const target = event.target;
        const sources = target.loadErrorSources;
        if (sources == null ? void 0 : sources.length) {
          for (const source of sources)
            this.layerError(
              host,
              source.id,
              source.title || source.id || target.localName,
              source.loadError
            );
        } else
          report(
            (_a2 = event.detail) != null ? _a2 : Error(`<${target.localName}> failed to load without an error message.`)
          );
      },
      true
    );
    const previousLocale = document.documentElement.lang;
    try {
      applyLocale(api.locale);
      unmount = mount(candidate, (error) => {
        if (!active) {
          failure = error;
          return;
        }
        report(error);
        alert.textContent = runtimeText("pageFailed");
        root.append(alert);
      });
      if (failure) throw failure;
      prepareCharts();
      const current = openViews();
      const previousView = (_c = this.currentMap) == null ? void 0 : _c.view;
      if ((current == null ? void 0 : current.viewOnReady) && current.clientWidth && current.clientHeight)
        await current.viewOnReady();
      await setAppStylesheet(`./dist/app.css${suffix}`, () => {
        if (failure) throw failure;
      });
      if (failure) throw failure;
      const viewpoint = (_d = previousView == null ? void 0 : previousView.viewpoint) == null ? void 0 : _d.clone();
      if (viewpoint && (current == null ? void 0 : current.view) && current.view !== previousView && current.view.type === (previousView == null ? void 0 : previousView.type))
        current.view.viewpoint = viewpoint;
      const build = { root: candidate, elements: api.elements, locale: () => api.locale };
      if (this.build) (_e = host.buildReplaced) == null ? void 0 : _e.call(host, this.build, build);
      this.build = build;
      (_f = this.dispose) == null ? void 0 : _f.call(this);
      previous = void 0;
      this.currentMap = current;
      this.element = candidate;
      this.pending = pending;
      this.warnings = warnings;
      candidate.id = "App";
      candidate.style.cssText = "height:100%";
      active = true;
      const stopColors = (_g = host.theme) == null ? void 0 : _g.onChange(() => prepareCharts(true));
      observer.observe(candidate, { subtree: true, childList: true });
      follow();
      if (!view) (_h = host.viewChanged) == null ? void 0 : _h.call(host);
      this.dispose = () => {
        active = false;
        stopColors == null ? void 0 : stopColors();
        observer.disconnect();
        alert.remove();
        unmount == null ? void 0 : unmount();
        candidate.remove();
      };
      await nextFrame2();
      if (!first) await this.waitForQueries(1500);
    } catch (error) {
      this.observe = previous;
      unmount == null ? void 0 : unmount();
      candidate.remove();
      applyLocale(previousLocale);
      throw Error(runtimeMessage(error, api.locations));
    }
  }
  async waitForQueries(timeout) {
    const until = performance.now() + timeout;
    while (this.pending.size && performance.now() < until) await wait(30);
  }
  async observeLayerErrors(host) {
    const { watch } = await host.importModule(
      "esri/core/reactiveUtils"
    );
    const map = host.map;
    const tables = map.allTables;
    watch(
      () => {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        return [
          ...(_f = (_e = (_b = (_a = map.allLayers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _e : (_d = (_c = map.layers) == null ? void 0 : _c.toArray) == null ? void 0 : _d.call(_c)) != null ? _f : [],
          ...(_h = (_g = tables == null ? void 0 : tables.toArray) == null ? void 0 : _g.call(tables)) != null ? _h : []
        ].filter((layer) => layer.loadError);
      },
      (failed, previous) => {
        for (const layer of failed)
          if (!(previous == null ? void 0 : previous.includes(layer)))
            this.layerError(host, layer.id, layer.title || layer.id || "Layer", layer.loadError);
      },
      { initial: true }
    );
  }
  layerError(host, id, title, error) {
    var _a;
    if (isAbortError(error)) return;
    const message = `${title}: ${runtimeMessage(error, {})}`;
    if (id && ((_a = host.sourceFailures) == null ? void 0 : _a.includes(id))) this.layerWarnings.add(message);
    else host.diagnostics.reportError("App", Error(message), error);
  }
};
function sourceLocation(frames, locations) {
  var _a;
  for (const match of frames.matchAll(/dist\/app\.js[^:\s]*:(\d+):(\d+)/gu)) {
    const point = (_a = locations[Number(match[1])]) == null ? void 0 : _a.slice().reverse().find(([column]) => column <= Number(match[2]));
    if (point == null ? void 0 : point[1]) return point[1];
  }
}
function runtimeMessage(error, locations, stack) {
  var _a;
  const location = sourceLocation(
    (_a = stack != null ? stack : error instanceof Error ? error.stack : void 0) != null ? _a : "",
    locations
  );
  const reason = describeError(error).replace(/https?:\/\/[^\s)"']+/giu, (url) => URL.canParse(url) ? sanitizeUrl(url) : "[URL]").replace(
    /(?:(?:bearer|basic)\s+|(?:\b(?:token|password|secret|api[_-]?key|authorization)|\[redacted-\w+\])["']?\s*[:=]\s*(?:(?:bearer|basic)\s+)?)(?:"[^"]*"|'[^']*'|[^\s,;]+)/giu,
    "[redacted]"
  ).replace(/\bIN\s*\((?:'(?:''|[^'])*'|"[^"]*"|[^'")])*\)/giu, "IN ([value])").replace(
    /((?:\b(?:like|value|expression)\s*:?\s*|[=<>]\s*)\(?)(?:'(?:''|[^'])*'|"[^"]*"|-?\d+(?:\.\d+)?)/giu,
    "$1[value]"
  ).replace(/\b[\w.+-]+@[\w.-]+\.[a-z]+\b/giu, "[value]").slice(0, 350);
  return location ? `${location}: ${reason}` : reason;
}
function sanitizeUrl(url) {
  const parsed = new URL(url);
  return parsed.origin + parsed.pathname;
}

// src/frame/media-layers.ts
var APP_MEDIA_URL_PREFIX = "./resources/media/";
var EXTENSION_BY_TYPE = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif"
};
function readSingleImageElement(layer) {
  var _a, _b, _c;
  if (layer.type !== "media") {
    throw new Error("app.media.save takes a MediaLayer.");
  }
  const source = layer.source;
  const element2 = (source == null ? void 0 : source.elements) ? (_b = (_a = source.elements).at) == null ? void 0 : _b.call(_a, 0) : source;
  const count = (source == null ? void 0 : source.elements) ? (_c = source.elements.length) != null ? _c : 0 : source ? 1 : 0;
  if (count !== 1 || !element2 || element2.type !== "image") {
    throw new Error("app.media.save takes a MediaLayer whose source is exactly one ImageElement.");
  }
  return element2;
}
async function prepareMediaSave(layer, options) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const layerId = typeof layer.id === "string" ? layer.id.trim() : "";
  if (!layerId) {
    throw new Error("app.media.save needs a MediaLayer with an id.");
  }
  await ((_a = layer.load) == null ? void 0 : _a.call(layer));
  const element2 = readSingleImageElement(layer);
  await ((_b = element2.load) == null ? void 0 : _b.call(element2));
  const georeference = (_d = (_c = element2.write) == null ? void 0 : _c.call(element2, {}, { origin: options.origin, messages: [] })) == null ? void 0 : _d.georeference;
  if (!hasFourControlPoints(georeference)) {
    throw new Error(
      "app.media.save needs an image that has loaded and is placed with a georeference."
    );
  }
  if (typeof element2.image !== "string") {
    throw new Error("app.media.save needs the ImageElement image as a URL string.");
  }
  const absolute = new URL(element2.image, options.appBaseUrl);
  const mediaBase = new URL(APP_MEDIA_URL_PREFIX, options.appBaseUrl).href;
  let url;
  let image;
  let blob;
  if (absolute.href.startsWith(mediaBase)) {
    url = `${APP_MEDIA_URL_PREFIX}${absolute.href.slice(mediaBase.length)}`;
  } else if (absolute.protocol === "https:" && absolute.origin !== new URL(options.appBaseUrl).origin) {
    url = absolute.href;
  } else {
    const response = await fetch(absolute.href);
    const mimeType = ((_e = response.headers.get("content-type")) != null ? _e : "").split(";")[0].trim().toLowerCase();
    const extension = EXTENSION_BY_TYPE[mimeType];
    if (!response.ok || !extension) {
      throw new Error(
        `app.media.save takes a PNG, JPEG, WebP or GIF image, not ${mimeType || "this file"}.`
      );
    }
    assertMediaSize(Number((_f = response.headers.get("content-length")) != null ? _f : 0));
    const bytes = new Uint8Array(await response.arrayBuffer());
    assertMediaSize(bytes.byteLength);
    blob = new Blob([bytes], { type: mimeType });
    url = `${APP_MEDIA_URL_PREFIX}${await sha256Hex(bytes)}.${extension}`;
    image = { bytes, mimeType };
  }
  const copy = new options.MediaLayer({
    id: layerId,
    title: layer.title,
    opacity: layer.opacity,
    visible: layer.visible,
    blendMode: layer.blendMode,
    effect: layer.effect,
    listMode: layer.listMode,
    minScale: layer.minScale,
    maxScale: layer.maxScale
  });
  (_g = copy.read) == null ? void 0 : _g.call(copy, { url, mediaType: "image", georeference }, { origin: options.origin });
  const messages = [];
  const written = (_h = copy.write) == null ? void 0 : _h.call(copy, {}, { origin: options.origin, messages });
  if (!written || messages.length > 0) {
    throw new Error(
      `The MediaLayer could not be written: ${messages.map((entry) => entry.message).join("; ") || "no output"}.`
    );
  }
  const layerJson = { ...written, url };
  return {
    layerId,
    url,
    media: image ? { layer: layerJson, image } : { layer: layerJson },
    element: element2,
    ...blob ? { blob } : {}
  };
}
function relativizeAppUrls(document2, appBaseUrl2) {
  const visit = (layers) => {
    if (!Array.isArray(layers)) {
      return;
    }
    for (const layer of layers) {
      if (!isRecord3(layer)) {
        continue;
      }
      if (typeof layer.url === "string" && layer.url.startsWith(appBaseUrl2)) {
        layer.url = `./${layer.url.slice(appBaseUrl2.length)}`;
      }
      visit(layer.layers);
    }
  };
  visit(document2.operationalLayers);
}
var BROWSER_MEDIA_DATABASE = "arcgis-nova-app-media";
var BROWSER_MEDIA_STORE = "layers";
var BrowserMediaStore = class {
  constructor(appKey) {
    __publicField(this, "appKey", appKey);
  }
  async put(layerId, layer, image) {
    const record = {
      key: `${this.appKey}::${layerId}`,
      appKey: this.appKey,
      layerId,
      layer,
      ...image ? { image } : {}
    };
    await this.transact("readwrite", (store) => store.put(record));
  }
  async markRemoved(layerId) {
    const record = {
      key: `${this.appKey}::${layerId}`,
      appKey: this.appKey,
      layerId,
      layer: null
    };
    await this.transact("readwrite", (store) => store.put(record));
  }
  async list() {
    const all = await this.transact("readonly", (store) => store.getAll());
    return (all != null ? all : []).filter(
      (record) => isRecord3(record) && record.appKey === this.appKey && (record.layer === null || isRecord3(record.layer))
    );
  }
  async transact(mode, run) {
    const database = await openBrowserMediaDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request2 = run(
          database.transaction(BROWSER_MEDIA_STORE, mode).objectStore(BROWSER_MEDIA_STORE)
        );
        request2.onsuccess = () => resolve(request2.result);
        request2.onerror = () => {
          var _a;
          return reject((_a = request2.error) != null ? _a : new Error("Browser storage failed."));
        };
      });
    } finally {
      database.close();
    }
  }
};
function openBrowserMediaDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser has no storage for saved media."));
      return;
    }
    const request2 = indexedDB.open(BROWSER_MEDIA_DATABASE, 1);
    request2.onupgradeneeded = () => {
      request2.result.createObjectStore(BROWSER_MEDIA_STORE, { keyPath: "key" });
    };
    request2.onsuccess = () => resolve(request2.result);
    request2.onerror = () => {
      var _a;
      return reject((_a = request2.error) != null ? _a : new Error("Browser storage is unavailable."));
    };
  });
}
function hasFourControlPoints(value) {
  return isRecord3(value) && Array.isArray(value.controlPoints) && value.controlPoints.length === 4 && typeof value.width === "number" && value.width > 0 && typeof value.height === "number" && value.height > 0;
}
async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}
function assertMediaSize(byteLength) {
  if (byteLength > MAX_APP_MEDIA_IMAGE_BYTES) {
    throw new Error(
      `app.media.save takes an image of at most ${MAX_APP_MEDIA_IMAGE_BYTES / 1024 / 1024} MB; this one is ${(byteLength / 1024 / 1024).toFixed(1)} MB.`
    );
  }
}

// src/frame/page/saved-layers.ts
var SavedLayers = class {
  constructor(host) {
    __publicField(this, "host", host);
    __publicField(this, "pending", /* @__PURE__ */ new Map());
    /** Saves and removals in flight; a capture waits for them so it sees the stored result. */
    __publicField(this, "changes", /* @__PURE__ */ new Set());
  }
  /** Waits for the saves and removals in flight. */
  async settled() {
    await Promise.allSettled([...this.changes]);
  }
  origin() {
    return this.host.mapType === "webscene" ? "web-scene" : "web-map";
  }
  /**
   * `app.saveLayer`: a GraphicsLayer, or a MediaLayer with one image. It saves the layer into the
   * document, or into this browser when no host exists.
   *
   * On success the layer stops being runtime state: it leaves every component's owned layers, so a
   * capture writes it and a reinstall or uninstall keeps it. The live image then points at the
   * saved file, so the next capture writes the same URL the host stored.
   */
  async save(layer) {
    const type = layer == null ? void 0 : layer.type;
    if (type !== "media" && type !== "graphics") {
      throw new Error(
        `app.saveLayer takes a GraphicsLayer, or a MediaLayer with one image. This layer is ${typeof type === "string" ? `a "${type}" layer` : "not a layer"}.`
      );
    }
    const groups = enclosingGroups(this.host.map, layer);
    if (!groups) {
      throw new Error("app.saveLayer takes a layer on the map; add it to the map first.");
    }
    const live = layer;
    const { layerId, savedTo } = await this.trackMediaChange(
      type === "media" ? this.saveMediaLayerNow(live) : this.saveGraphicsLayerNow(live)
    );
    return { layerId, savedTo };
  }
  /**
   * Saves a GraphicsLayer as the feature collection a capture writes for it, so a Preview capture
   * and this save write the same entry.
   */
  async saveGraphicsLayerNow(layer) {
    if (!layer.id) throw new Error("app.saveLayer takes a layer with an id.");
    const FeatureLayer = await this.host.importModule(
      "esri/layers/FeatureLayer"
    );
    const json = writeGraphicsLayer(layer, {
      FeatureLayer,
      mapType: this.host.mapType,
      omittedLayerIds: /* @__PURE__ */ new Set()
    });
    let savedTo;
    if (this.host.publisher()) {
      await this.requestMediaChange({ type: "layer-save-request", saved: { layer: json } });
      savedTo = "output";
    } else {
      await this.browserMediaStore().put(layer.id, json);
      savedTo = "browser";
    }
    this.keepSavedLayer(layer, layer.id);
    return { layerId: layer.id, savedTo };
  }
  async saveMediaLayerNow(layer) {
    const MediaLayer = await this.host.importModule(
      "esri/layers/MediaLayer"
    );
    const prepared = await prepareMediaSave(layer, {
      MediaLayer,
      origin: this.origin(),
      appBaseUrl: appBaseUrl()
    });
    let savedTo;
    if (this.host.publisher()) {
      await this.requestMediaChange({ type: "layer-save-request", saved: prepared.media });
      if (prepared.element.image !== prepared.url) {
        prepared.element.image = prepared.url;
      }
      savedTo = "output";
    } else {
      await this.browserMediaStore().put(prepared.layerId, prepared.media.layer, prepared.blob);
      savedTo = "browser";
    }
    this.keepSavedLayer(layer, prepared.layerId);
    return { layerId: prepared.layerId, url: prepared.url, savedTo };
  }
  keepSavedLayer(layer, id) {
    var _a, _b;
    const groups = enclosingGroups(this.host.map, layer);
    if (groups == null ? void 0 : groups.some((group) => {
      var _a2;
      return !this.host.documentLayerIds.has((_a2 = group.id) != null ? _a2 : "");
    })) {
      detachLayer(this.host.map, layer);
      (_b = (_a = this.host.map).add) == null ? void 0 : _b.call(_a, layer);
    }
    this.host.documentLayerIds.add(id);
    this.host.refreshMapContents();
  }
  /**
   * Removes a media layer and the saved copy of it, and resolves once that removal is stored.
   *
   * The layer leaves the live map first, from whichever collection holds it, so no capture taken
   * meanwhile writes it back. In Preview the host then removes it from the document, whose write
   * drops the image file; if the host refuses, the layer returns to its place and the call rejects,
   * so the map still shows what is saved and the user can retry. When the host does not answer in
   * time it may still remove the layer and its file, so the layer stays off the map: a capture that
   * wrote it back would name an image that no longer exists. An exported app records the removal
   * in this browser, which also hides a layer the bundle itself shipped.
   */
  async remove(layerOrId) {
    return await this.trackMediaChange(this.removeSavedLayerNow(layerOrId));
  }
  async removeSavedLayerNow(layerOrId) {
    var _a, _b, _c, _d;
    const layerId = typeof layerOrId === "string" ? layerOrId : typeof (layerOrId == null ? void 0 : layerOrId.id) === "string" ? layerOrId.id : "";
    if (!layerId) {
      throw new Error("app.removeSavedLayer takes a saved layer or its id.");
    }
    const live = (_b = (_a = this.host.map).findLayerById) == null ? void 0 : _b.call(_a, layerId);
    if (live && live.type !== "media" && live.type !== "graphics") {
      throw new Error(`Layer "${layerId}" is not a GraphicsLayer or a MediaLayer.`);
    }
    const placement = live ? detachLayer(this.host.map, live) : null;
    this.host.refreshMapContents();
    let removedFrom;
    try {
      if (this.host.publisher()) {
        await this.requestMediaChange({ type: "layer-remove-request", layerId });
        removedFrom = "output";
      } else {
        await this.browserMediaStore().markRemoved(layerId);
        removedFrom = "browser";
      }
    } catch (error) {
      if (error instanceof MediaChangeTimeoutError) {
        this.forgetMediaLayer(layerId);
      } else if (live && placement) {
        (_d = (_c = placement.parent).add) == null ? void 0 : _d.call(_c, live, placement.index >= 0 ? placement.index : void 0);
        this.host.refreshMapContents();
      }
      throw error;
    }
    this.forgetMediaLayer(layerId);
    return { layerId, removedFrom };
  }
  forgetMediaLayer(layerId) {
    this.host.documentLayerIds.delete(layerId);
  }
  async trackMediaChange(change) {
    this.changes.add(change);
    try {
      return await change;
    } finally {
      this.changes.delete(change);
    }
  }
  /** Sends one save or removal to the host and waits for the stored result. */
  async requestMediaChange(request2) {
    const publisher = this.host.publisher();
    if (!publisher) {
      throw new Error("Changing saved layers in the Output is unavailable.");
    }
    const requestId = createRuntimeSnapshotId();
    const result = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(requestId);
        reject(
          new MediaChangeTimeoutError(
            request2.type === "layer-remove-request" ? "Removing the saved layer timed out. It is off the map; the Output may hold it until the map is saved again." : "Saving the layer timed out."
          )
        );
      }, 3e4);
      this.pending.set(requestId, { resolve, reject, timeout });
    });
    publisher({ ...request2, requestId });
    return await result;
  }
  resolve(payload) {
    const requestId = typeof payload.requestId === "string" ? payload.requestId : "";
    const pending = this.pending.get(requestId);
    if (!pending) {
      return { applied: false, reason: "unknown-request" };
    }
    clearTimeout(pending.timeout);
    this.pending.delete(requestId);
    if (payload.success === true && typeof payload.layerId === "string" && (payload.url === void 0 || typeof payload.url === "string")) {
      pending.resolve({
        layerId: payload.layerId,
        ...typeof payload.url === "string" ? { url: payload.url } : {}
      });
      return { applied: true, requestId, success: true };
    }
    const error = isRecord3(payload.error) ? payload.error : null;
    pending.reject(
      new Error(
        typeof (error == null ? void 0 : error.message) === "string" && error.message ? error.message : "The layer change was not stored."
      )
    );
    return { applied: true, requestId, success: false };
  }
  browserMediaStore() {
    return new BrowserMediaStore(`${new URL(appBaseUrl()).pathname}::${this.host.basename}`);
  }
  /**
   * Puts back what a viewer saved in this browser, before components start so they find it by id.
   *
   * Only an exported app does this; a failure leaves the bundle's own document showing.
   */
  async readSavedGraphicsLayer(json) {
    const [GraphicsLayer, Graphic, FeatureLayer] = await Promise.all([
      this.host.importModule("esri/layers/GraphicsLayer"),
      this.host.importModule("esri/Graphic"),
      this.host.importModule("esri/layers/FeatureLayer")
    ]);
    return readEmbeddedGraphicsCollectionLayer(
      GraphicsLayer,
      Graphic,
      FeatureLayer,
      json
    );
  }
  async restore() {
    var _a, _b, _c, _d;
    if (this.host.publisher() || typeof indexedDB === "undefined") {
      return;
    }
    try {
      const records = await this.browserMediaStore().list();
      if (records.length === 0) {
        return;
      }
      const MediaLayer = await this.host.importModule(
        "esri/layers/MediaLayer"
      );
      const { map } = this.host;
      for (const record of records) {
        const existing = (_a = map.findLayerById) == null ? void 0 : _a.call(map, record.layerId);
        const placement = existing ? detachLayer(map, existing) : null;
        if (!record.layer) {
          this.host.documentLayerIds.delete(record.layerId);
          continue;
        }
        const layer = isEmbeddedGraphicsCollection(record.layer) ? await this.readSavedGraphicsLayer(record.layer) : new MediaLayer();
        if (layer instanceof MediaLayer) {
          (_b = layer.read) == null ? void 0 : _b.call(layer, record.layer, { origin: this.origin() });
          if (record.image) {
            readSingleImageElement(layer).image = URL.createObjectURL(record.image);
          }
        }
        const parent = (_c = placement == null ? void 0 : placement.parent) != null ? _c : map;
        (_d = parent.add) == null ? void 0 : _d.call(parent, layer, placement && placement.index >= 0 ? placement.index : void 0);
        this.host.documentLayerIds.add(record.layerId);
      }
    } catch (error) {
      this.host.recordDebugEvent("startup", "restore-browser-media", "failed", {
        error: sanitizeErrorMessage(error)
      });
    }
  }
};

// src/frame/pointer-input.ts
function readGraphicLayerInfo(graphic) {
  if (isRecord3(graphic == null ? void 0 : graphic.layer)) {
    return graphic.layer;
  }
  return isRecord3(graphic == null ? void 0 : graphic.sourceLayer) ? graphic.sourceLayer : null;
}
function readHitTestGraphicMatch(result) {
  if (!result.graphic) {
    return null;
  }
  const hitLayer = isRecord3(result.layer) ? result.layer : null;
  const layer = typeof (hitLayer == null ? void 0 : hitLayer.id) === "string" && hitLayer.id ? hitLayer : readGraphicLayerInfo(result.graphic);
  return typeof (layer == null ? void 0 : layer.id) === "string" && layer.id ? { graphic: result.graphic, layer } : null;
}
function readScreenAnchor(event) {
  if (!isRecord3(event)) {
    return null;
  }
  return typeof event.x === "number" && Number.isFinite(event.x) && typeof event.y === "number" && Number.isFinite(event.y) ? { x: event.x, y: event.y } : null;
}
function readPointerInput(event) {
  const point = readScreenAnchor(event);
  if (!point || !isRecord3(event)) {
    return null;
  }
  const nativeEvent = isRecord3(event.native) ? event.native : null;
  const button = typeof event.button === "number" ? event.button : typeof (nativeEvent == null ? void 0 : nativeEvent.button) === "number" ? nativeEvent.button : void 0;
  return button === void 0 ? point : { ...point, button };
}

// src/frame/runtime-selection-controller.ts
var RUNTIME_SELECTION_MAX_FEATURES = FEATURE_SELECTION_SNAPSHOT_MAX_OBJECT_IDS;
function selectRuntimeClickFeatures(matches) {
  var _a, _b, _c;
  const first = matches.find((match) => readStableFeatureId(match) !== null);
  if (!first) {
    return null;
  }
  const ids = [];
  const graphics = [];
  const selectedMatches = [];
  const seen = /* @__PURE__ */ new Set();
  const popupTemplate = (_c = first.layer.popupTemplate) != null ? _c : (_b = (_a = first.layer).createPopupTemplate) == null ? void 0 : _b.call(_a);
  for (const match of matches) {
    if (match.layer.id !== first.layer.id) {
      continue;
    }
    const featureId = readStableFeatureId(match);
    if (featureId === null || seen.has(featureId)) {
      continue;
    }
    seen.add(featureId);
    ids.push(featureId);
    graphics.push(withPopupTemplate(match.graphic, popupTemplate));
    selectedMatches.push(match);
    if (ids.length === RUNTIME_SELECTION_MAX_FEATURES) {
      break;
    }
  }
  return ids.length > 0 ? { layerId: first.layer.id, ids, graphics, matches: selectedMatches } : null;
}
function readStableFeatureId(match) {
  var _a, _b, _c, _d;
  const direct = (_b = (_a = match.graphic).getObjectId) == null ? void 0 : _b.call(_a);
  if (typeof direct === "string" || typeof direct === "number") {
    const value2 = String(direct).trim();
    return value2 || null;
  }
  const field = (_c = match.layer.objectIdField) == null ? void 0 : _c.trim();
  if (!field) {
    return null;
  }
  const attribute = (_d = match.graphic.attributes) == null ? void 0 : _d[field];
  if (typeof attribute !== "string" && typeof attribute !== "number") {
    return null;
  }
  const value = String(attribute).trim();
  return value || null;
}
function withPopupTemplate(graphic, popupTemplate) {
  if (graphic.popupTemplate == null) {
    graphic.popupTemplate = popupTemplate;
  }
  return graphic;
}

// src/frame/core-controller.ts
var MAX_DEBUG_EVENTS = 200;
var EMPTY_SELECTION = { ids: [], layerId: "", count: 0 };
var CoreController = class {
  constructor(config, resources, page = null, colorMode = config.app.theme.mode) {
    __publicField(this, "config", config);
    __publicField(this, "resources", resources);
    __publicField(this, "page", page);
    __publicField(this, "chat");
    __publicField(this, "assistantEmbeddingUpdatesDeferred", false);
    __publicField(this, "liveBlocks");
    __publicField(this, "sourceLayerIds");
    /**
     * The initial view, `initialState.viewpoint` in the document. Home goes there. Only
     * `set-initial-view` changes it, after the host has written the document.
     */
    __publicField(this, "initialViewpoint");
    __publicField(this, "startupState", "constructed");
    __publicField(this, "startupFailure");
    __publicField(this, "status", "");
    __publicField(this, "debugSequence", 0);
    __publicField(this, "debugEvents", []);
    __publicField(this, "selection", { ...EMPTY_SELECTION });
    __publicField(this, "selectionHighlight", null);
    __publicField(this, "selectionHighlightGeneration", 0);
    __publicField(this, "managedGraphicLayerIds", /* @__PURE__ */ new Set());
    __publicField(this, "savedLayers");
    __publicField(this, "colorModes");
    __publicField(this, "runtimeClickGeneration", 0);
    __publicField(this, "uiEventPublisher", null);
    __publicField(this, "interactionListener", null);
    /** Set when the page goes away, so a tool that finishes loading after that is not mounted. */
    __publicField(this, "frameDisposed", false);
    __publicField(this, "frameCleanupBound", false);
    /** Errors and console output of the App's custom components. */
    __publicField(this, "diagnostics", new AppDiagnostics());
    var _a, _b, _c, _d;
    this.colorModes = new ColorModes(() => this.config, colorMode);
    this.sourceLayerIds = collectLayerIds((_c = (_b = (_a = resources.map.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : []);
    this.savedLayers = new SavedLayers({
      map: resources.map,
      mapType: config.map.type,
      basename: config.nova.basename,
      documentLayerIds: this.sourceLayerIds,
      publisher: () => this.uiEventPublisher,
      importModule: async (moduleId) => await this.importModule(moduleId),
      refreshMapContents: () => {
        var _a2;
        return (_a2 = this.refreshMapContents) == null ? void 0 : _a2.call(this);
      },
      recordDebugEvent: (phase, action, status, details) => this.recordDebugEvent(phase, action, status, details)
    });
    this.initialViewpoint = (_d = resources.initialViewpoint) != null ? _d : null;
    this.applyInitialViewToMap();
    this.config.nova.ownedGraphicsLayerIds.forEach((layerId) => {
      this.managedGraphicLayerIds.add(layerId);
    });
    this.liveBlocks = new AppLiveBlockController(
      resources,
      (blockId, error) => this.recordDebugEvent("block", blockId, "failed", {
        error: sanitizeErrorMessage(error)
      }),
      async (layerId, featureId) => {
        if (featureId === void 0) this.clearSelection();
        else await this.selectFeatures(layerId, [featureId], "replace");
      },
      () => this.runtimeClickGeneration
    );
  }
  async loadChat() {
    if (this.chat) return this.chat;
    if (!this.page) throw new Error("The widget requires an App page.");
    const { ChatWidgets } = await import(new URL("runtime/chat.js", document.baseURI).href);
    const shell = document.querySelector('link[rel="stylesheet"][href$="runtime/shell.css"]');
    const stylesheet = await loadStylesheet("./runtime/chat.css", shell);
    if (this.frameDisposed) {
      stylesheet.remove();
      throw new Error("The page closed while loading the widget.");
    }
    if (this.chat) {
      stylesheet.remove();
      return this.chat;
    }
    return this.chat = new ChatWidgets(
      stylesheet,
      this.resources,
      () => this.config,
      (url) => {
        var _a, _b;
        return (_b = (_a = this.requestDownload) == null ? void 0 : _a.call(this, url)) != null ? _b : false;
      },
      () => this.assistantEmbeddingUpdatesDeferred,
      getAssistantRuntimeAuth
    );
  }
  /** Only the record lets a chat start, so code the compiler did not see starts no agent. */
  mountAppChat(node, report) {
    let stopped = false;
    let unmount;
    const fail = (error) => {
      if (stopped || this.frameDisposed) return;
      const notice = document.createElement("p");
      notice.setAttribute("role", "alert");
      notice.textContent = runtimeText("chatLoadError");
      node.replaceChildren(notice);
      report(error);
    };
    const [chat] = appChats(this.config);
    if (chat) {
      void this.loadChat().then((widgets) => {
        if (!stopped) unmount = widgets.mountAppChat(node, chat);
      }).catch(fail);
    } else fail(new Error("This AI Chat is not in the App record. Write <AIChat /> as JSX."));
    return () => {
      stopped = true;
      unmount == null ? void 0 : unmount();
      node.replaceChildren();
    };
  }
  async start() {
    var _a, _b, _c, _d, _e, _f, _g;
    this.recordDebugEvent("startup", "start", "started");
    try {
      this.captureFrameErrors();
      this.bindFrameCleanup();
      document.body.classList.toggle("app-map-presentation", this.isMapPresentation());
      this.positionMapPresentationControls();
      await ((_a = this.mountMapPresentationControls) == null ? void 0 : _a.call(this));
      this.bindViewClickDispatcher();
      await this.savedLayers.restore();
      if (this.page) {
        this.colorModes.followSystem();
        await this.page.start({
          map: this.resources.map,
          liveBlocks: this.liveBlocks,
          diagnostics: this.diagnostics,
          sourceFailures: (_e = this.config.nova.origin.sourceFailures) != null ? _e : this.config.nova.origin.sourceItem ? flattenLayers((_d = (_c = (_b = this.resources.map.layers) == null ? void 0 : _b.toArray) == null ? void 0 : _c.call(_b)) != null ? _d : []).flatMap(
            (layer) => layer.id ? [layer.id] : []
          ) : [],
          viewChanged: (view) => {
            var _a2, _b2, _c2;
            (_b2 = (_a2 = this.interactionListener) == null ? void 0 : _a2.remove) == null ? void 0 : _b2.call(_a2);
            this.interactionListener = null;
            this.resources.view = view != null ? view : NO_APP_VIEW;
            if ((view == null ? void 0 : view.type) === "3d") recoverStalledSceneGoTo(view);
            this.bindViewClickDispatcher();
            (_c2 = this.previewViewChanged) == null ? void 0 : _c2.call(this);
            this.liveBlocks.refreshView();
            const { layerId, ids } = this.selection;
            if (layerId)
              void this.syncSelectionHighlight(
                layerId,
                ids.map((id) => toSelectionObjectId(layerId, id))
              ).catch((error) => reportError("Restoring selection failed", error));
          },
          observeRequests: (report) => observeAppRequests(this.resources.modules["esri/config"], report),
          select: async (id, ids) => {
            await this.selectFeatures(id, ids.map(String), "replace");
          },
          portalUrl: (_f = this.resources.portalUrl) != null ? _f : this.config.nova.origin.portalUrl,
          theme: this.colorModes.createApi(
            () => void 0,
            () => void 0
          ),
          importModule: async (moduleId) => {
            const loaded = await this.importModule(moduleId);
            if (isAnonymousColdStart() && toEsmModuleId(moduleId) === "@arcgis/core/layers/FeatureLayer.js") {
              observeAnonymousFeatureLayerLoads(loaded);
            }
            return loaded;
          },
          saveLayer: async (layer) => await this.savedLayers.save(layer),
          removeSavedLayer: async (layer) => await this.savedLayers.remove(layer),
          fillColorModeToggles: (elements) => this.colorModes.fillToggles(elements),
          fillLogos: fillAppLogos,
          ...(_g = this.pageTools) == null ? void 0 : _g.call(this),
          mountChat: (node, report) => this.mountAppChat(node, report),
          reportProblem: (component, error) => {
            this.recordDebugEvent("runtime", component, "failed", {
              error: sanitizeErrorMessage(error)
            });
          }
        });
      }
      this.startupState = "ready";
      this.recordDebugEvent("startup", "start", "succeeded");
    } catch (error) {
      this.startupFailure = error;
      this.startupState = "failed";
      this.recordDebugEvent("startup", "start", "failed", {
        error: sanitizeErrorMessage(error)
      });
      throw error;
    }
  }
  /**
   * Keeps the map's `initialViewProperties.viewpoint` the same as the initial view. The SDK reads it
   * from `initialState` when the document opens; after `set-initial-view` only this keeps it
   * current. A script reads the initial view there, and a capture writes it back from there.
   */
  applyInitialViewToMap() {
    const viewpoint = this.readInitialViewpoint();
    const properties = this.resources.map.initialViewProperties;
    if (viewpoint && properties) {
      properties.viewpoint = viewpoint;
    }
  }
  /**
   * Points a Home control at the initial view. Without it Home goes to where the view first opened,
   * which after a reload is the reader's last place, not the initial view.
   */
  applyInitialViewToHome(controls) {
    const viewpoint = this.readInitialViewpoint();
    if (!viewpoint) return;
    for (const home of controls) home.viewpoint = viewpoint;
  }
  /** The initial view as an SDK `Viewpoint`, or null when the map has none. */
  readInitialViewpoint() {
    var _a, _b;
    if (!this.initialViewpoint) {
      return null;
    }
    const Viewpoint = this.resources.modules["esri/Viewpoint"];
    return (_b = (_a = Viewpoint == null ? void 0 : Viewpoint.fromJSON) == null ? void 0 : _a.call(Viewpoint, this.initialViewpoint)) != null ? _b : null;
  }
  positionMapPresentationControls() {
    if (!this.isMapPresentation()) {
      return;
    }
    ["zoom", "compass", "navigation-toggle"].forEach((control) => {
      var _a, _b;
      (_b = (_a = this.resources.view.ui) == null ? void 0 : _a.remove) == null ? void 0 : _b.call(_a, control);
    });
    if (this.resources.view.ui) {
      this.resources.view.ui.padding = 0;
    }
  }
  bindFrameCleanup() {
    if (this.frameCleanupBound) {
      return;
    }
    this.frameCleanupBound = true;
    const cleanup = (event) => {
      if (event.persisted) return;
      window.removeEventListener("pagehide", cleanup);
      this.disposeFrameRuntime();
    };
    window.addEventListener("pagehide", cleanup);
  }
  disposeFrameRuntime() {
    var _a, _b, _c, _d;
    this.frameDisposed = true;
    (_a = this.chat) == null ? void 0 : _a.dispose();
    this.runtimeClickGeneration += 1;
    this.selectionHighlightGeneration += 1;
    (_c = (_b = this.interactionListener) == null ? void 0 : _b.remove) == null ? void 0 : _c.call(_b);
    this.interactionListener = null;
    try {
      (_d = this.selectionHighlight) == null ? void 0 : _d.remove();
    } finally {
      this.selectionHighlight = null;
      this.selection = { ...EMPTY_SELECTION };
      this.liveBlocks.showSelection("", []);
      document.body.classList.remove("app-map-presentation");
      this.uiEventPublisher = null;
    }
  }
  setAssistantEmbeddingUpdatesDeferred(deferred) {
    var _a, _b;
    this.assistantEmbeddingUpdatesDeferred = deferred;
    for (const widget of (_b = (_a = this.chat) == null ? void 0 : _a.widgets.values()) != null ? _b : [])
      widget.setEmbeddingUpdatesDeferred(deferred);
  }
  isMapPresentation() {
    return this.config.nova.presentationMode === "map";
  }
  requireLayer(layerId) {
    var _a, _b, _c;
    const layer = findLayerById((_c = (_b = (_a = this.resources.map.layers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _c : [], layerId);
    if (!layer) {
      throw new Error(`Layer not found: ${layerId}`);
    }
    return layer;
  }
  requireQueryableLayer(layerId) {
    var _a, _b, _c;
    const layer = (_c = (_b = (_a = this.resources.map).findTableById) == null ? void 0 : _b.call(_a, layerId)) != null ? _c : this.requireLayer(layerId);
    if (!isQueryableLayer(layer)) {
      throw new Error(`Layer "${layerId}" does not support queries in the open app.`);
    }
    return layer;
  }
  createLayerQuery(layer, input) {
    var _a, _b, _c;
    const query = (_b = (_a = layer.createQuery) == null ? void 0 : _a.call(layer)) != null ? _b : {};
    if (input.queryScope === "layer") {
      narrowQuery(query, input.where);
    } else if (input.where || input.queryScope === "source") {
      query.where = (_c = input.where) != null ? _c : "1=1";
    }
    if (input.geometry) {
      query.geometry = input.geometry;
    }
    if (input.spatialRelationship) {
      query.spatialRelationship = input.spatialRelationship;
    }
    if (input.outFields) {
      query.outFields = input.outFields;
    }
    if (input.orderByFields) {
      query.orderByFields = input.orderByFields;
    }
    if (typeof input.limit === "number") {
      query.num = input.limit;
    }
    if (typeof input.returnGeometry === "boolean") {
      query.returnGeometry = input.returnGeometry;
    }
    return query;
  }
  async selectFeatures(layerId, featureIds, mode) {
    const generation = this.startSelectionChange();
    const layer = this.requireQueryableLayer(layerId);
    const normalizedIds = [
      ...new Set(featureIds.map((featureId) => featureId.trim()).filter(Boolean))
    ];
    const currentIds = this.selection.layerId === layerId ? this.selection.ids : [];
    const nextIds = applySelectionMode(currentIds, normalizedIds, mode);
    const objectIds = nextIds.map((featureId) => toSelectionObjectId(layerId, featureId));
    const nextSelection = nextIds.length > 0 ? {
      layerId,
      ids: nextIds,
      count: nextIds.length
    } : { ...EMPTY_SELECTION };
    const nextFeatures = nextSelection.count > 0 ? await this.readSelectedFeatures(layerId, layer, nextSelection.ids) : [];
    if (generation !== this.runtimeClickGeneration) {
      return this.selection;
    }
    const stillCurrent = () => generation === this.runtimeClickGeneration;
    if (!await this.syncSelectionHighlight(layerId, objectIds, stillCurrent)) {
      return this.selection;
    }
    this.commitSelection(nextSelection, nextFeatures);
    return this.selection;
  }
  /** Marks the start of a selection, clear or click: whatever an earlier one still has pending yields. */
  startSelectionChange() {
    this.liveBlocks.cancelRowFlight();
    return ++this.runtimeClickGeneration;
  }
  clearSelection(options = {}) {
    var _a;
    if (options.invalidatePendingClick !== false) {
      this.startSelectionChange();
    }
    this.selectionHighlightGeneration += 1;
    try {
      (_a = this.selectionHighlight) == null ? void 0 : _a.remove();
    } finally {
      this.selectionHighlight = null;
      this.commitSelection({ ...EMPTY_SELECTION }, []);
    }
  }
  commitSelection(selection, features, popupGraphics = [], anchor) {
    var _a, _b;
    this.selection = selection;
    this.liveBlocks.showSelection((_a = selection.layerId) != null ? _a : "", selection.ids);
    (_b = this.selectionChanged) == null ? void 0 : _b.call(this, popupGraphics, anchor);
  }
  async commitManagedGraphicSelection(match, event, clickGeneration) {
    var _a;
    const graphicJson = serializeValue(match.graphic);
    if (!isRecord3(graphicJson)) {
      throw new Error("The clicked managed Graphic could not be serialized.");
    }
    const graphicId = readOwnedGraphicId(graphicJson);
    const collectionId = readOwnedGraphicsCollectionId(match.layer.id);
    if (!graphicId || !collectionId) {
      throw new Error("The clicked managed Graphic has no persistent identity.");
    }
    const descriptor = toPersistentGraphicDescriptor(
      graphicJson,
      collectionId,
      typeof match.layer.title === "string" ? match.layer.title : collectionId,
      0
    );
    if (!await this.syncSelectionHighlight(match.layer.id, match.graphic)) {
      return void 0;
    }
    if (clickGeneration !== this.runtimeClickGeneration) {
      return void 0;
    }
    const summary = toPersistentGraphicSummaryDescriptor(descriptor);
    this.selection = { ...EMPTY_SELECTION };
    this.liveBlocks.showSelection("", []);
    (_a = this.graphicChanged) == null ? void 0 : _a.call(this, match, event, summary);
    return this.selection;
  }
  async commitRuntimeClickSelection(clickSelection, event, clickGeneration) {
    const popupGraphics = await this.readRuntimePopupGraphics(clickSelection);
    if (clickGeneration !== this.runtimeClickGeneration) {
      return void 0;
    }
    const layer = this.requireLayer(clickSelection.layerId);
    const descriptors = popupGraphics.map(
      (graphic, index) => toQueryFeatureDescriptor(
        clickSelection.layerId,
        layer.objectIdField,
        {
          attributes: graphic.attributes,
          geometry: isRecord3(graphic.geometry) || typeof graphic.geometry === "object" && graphic.geometry !== null ? graphic.geometry : void 0,
          getObjectId: graphic.getObjectId
        },
        index
      )
    );
    if (!await this.syncSelectionHighlight(clickSelection.layerId, clickSelection.graphics)) {
      return void 0;
    }
    if (clickGeneration !== this.runtimeClickGeneration) {
      return void 0;
    }
    const selection = {
      layerId: clickSelection.layerId,
      ids: clickSelection.ids,
      count: clickSelection.ids.length
    };
    const anchor = readScreenAnchor(event);
    this.commitSelection(selection, descriptors, popupGraphics, anchor != null ? anchor : void 0);
    return selection;
  }
  async readRuntimePopupGraphics(clickSelection) {
    var _a, _b, _c;
    let layer;
    try {
      layer = this.requireQueryableLayer(clickSelection.layerId);
    } catch {
      return clickSelection.graphics;
    }
    try {
      const query = this.createLayerQuery(layer, {
        where: buildFeatureIdWhereClause(layer.objectIdField, clickSelection.ids),
        outFields: ["*"],
        returnGeometry: true
      });
      const result = await layer.queryFeatures(query);
      const queried = (_a = result.features) != null ? _a : [];
      if (queried.length === 0) {
        return clickSelection.graphics;
      }
      const popupTemplate = (_c = layer.popupTemplate) != null ? _c : (_b = layer.createPopupTemplate) == null ? void 0 : _b.call(layer);
      const byId = new Map(
        queried.map((graphic, index) => [
          resolveFeatureId(clickSelection.layerId, layer.objectIdField, graphic, index),
          graphic
        ])
      );
      return clickSelection.ids.map((featureId, index) => {
        var _a2, _b2;
        const graphic = (_a2 = byId.get(featureId)) != null ? _a2 : clickSelection.graphics[index];
        (_b2 = graphic.popupTemplate) != null ? _b2 : graphic.popupTemplate = popupTemplate;
        return graphic;
      });
    } catch (error) {
      this.recordDebugEvent("runtime", "selection-popup-hydration", "info", {
        error: sanitizeErrorMessage(error),
        layerId: clickSelection.layerId
      });
      return clickSelection.graphics;
    }
  }
  async syncSelectionHighlight(layerId, target, stillCurrent = () => true) {
    var _a, _b;
    const generation = ++this.selectionHighlightGeneration;
    const previousHighlight = this.selectionHighlight;
    if (Array.isArray(target) && target.length === 0 || typeof this.resources.view.whenLayerView !== "function" || ((_b = (_a = this.resources.map).findTableById) == null ? void 0 : _b.call(_a, layerId))) {
      try {
        previousHighlight == null ? void 0 : previousHighlight.remove();
      } finally {
        this.selectionHighlight = null;
      }
      return true;
    }
    const layer = this.requireLayer(layerId);
    const layerView = await this.resources.view.whenLayerView(layer);
    if (generation !== this.selectionHighlightGeneration || !stillCurrent()) {
      return false;
    }
    if (typeof layerView.highlight !== "function") {
      try {
        previousHighlight == null ? void 0 : previousHighlight.remove();
      } finally {
        this.selectionHighlight = null;
      }
      this.recordDebugEvent("runtime", "selection-highlight", "info", {
        layerId,
        reason: "The layer view does not support highlighting; the selection is kept without one."
      });
      return true;
    }
    const handle = layerView.highlight(target);
    if (!handle || typeof handle.remove !== "function") {
      throw new Error(`Layer ${layerId} returned an invalid selection highlight handle.`);
    }
    if (generation !== this.selectionHighlightGeneration) {
      handle.remove();
      return false;
    }
    try {
      previousHighlight == null ? void 0 : previousHighlight.remove();
    } catch (error) {
      handle.remove();
      throw error;
    }
    this.selectionHighlight = handle;
    return true;
  }
  async readSelectedFeatures(layerId, layer, featureIds) {
    var _a;
    const query = this.createLayerQuery(layer, {
      where: buildFeatureIdWhereClause(layer.objectIdField, featureIds),
      outFields: ["*"],
      returnGeometry: true
    });
    const result = await layer.queryFeatures(query);
    const descriptors = ((_a = result.features) != null ? _a : []).map(
      (feature, index) => toQueryFeatureDescriptor(layerId, layer.objectIdField, feature, index)
    );
    if (descriptors.length > 0) {
      return orderFeaturesByRequestedIds(descriptors, featureIds);
    }
    return descriptors;
  }
  /**
   * Bind the one view listener every declared gesture dispatches through.
   *
   * Bound once and unconditionally, and the list is read on each click. A component started after
   * startup adds interactions to a realm that is already running, and a listener bound only when the
   * boot-time list was non-empty never saw them.
   */
  bindViewClickDispatcher() {
    var _a;
    if (!this.resources.view.on || this.interactionListener) {
      return;
    }
    const handles = [];
    (_a = this.bindLocationHold) == null ? void 0 : _a.call(this, handles);
    handles.push(
      this.resources.view.on("click", (event) => {
        void this.handleRuntimeMapClick(event);
      })
    );
    this.interactionListener = {
      remove: () => handles.forEach((handle) => {
        var _a2;
        return (_a2 = handle.remove) == null ? void 0 : _a2.call(handle);
      })
    };
  }
  async handleRuntimeMapClick(event) {
    var _a, _b, _c, _d;
    if (!this.isMapPresentation()) {
      return;
    }
    const clickGeneration = this.startSelectionChange();
    let matches;
    try {
      const hit = await ((_b = (_a = this.resources.view).hitTest) == null ? void 0 : _b.call(_a, event));
      if (clickGeneration !== this.runtimeClickGeneration) {
        return;
      }
      matches = (_d = (_c = hit == null ? void 0 : hit.results) == null ? void 0 : _c.flatMap((result) => {
        const match = readHitTestGraphicMatch(result);
        return match ? [match] : [];
      })) != null ? _d : [];
    } catch (error) {
      this.recordDebugEvent("runtime", "map-click", "failed", {
        error: sanitizeErrorMessage(error)
      });
      return;
    }
    const managedGraphicMatch = matches.find(
      (candidate) => this.managedGraphicLayerIds.has(candidate.layer.id) && readOwnedGraphicId(serializeValue(candidate.graphic))
    );
    const clickSelection = managedGraphicMatch ? null : selectRuntimeClickFeatures(matches);
    if (!managedGraphicMatch && !clickSelection) {
      this.clearSelection({ invalidatePendingClick: false });
      return;
    }
    try {
      if (managedGraphicMatch) {
        await this.commitManagedGraphicSelection(managedGraphicMatch, event, clickGeneration);
      } else if (clickSelection) {
        await this.commitRuntimeClickSelection(clickSelection, event, clickGeneration);
      }
    } catch (error) {
      this.recordDebugEvent("runtime", "map-click", "failed", {
        error: sanitizeErrorMessage(error)
      });
    }
  }
  /**
   * The one module gate for everything authored inside an app.
   *
   * Every app workspace module shares this loader and one answer about what an
   * app may import. Two modules are denied, `config` and
   * `identity/`, because the Preview holds the user's live credential and those
   * are where it is readable rather than merely spendable. `request` and
   * `portal/` were denied too and should not have been: they expose no token,
   * they are the SDK's own authenticated read paths, and denying them left raw
   * anonymous `fetch` as the only route.
   *
   * The gate lives in the runtime as well as preflight so a checked module id
   * cannot gain different authority when the committed program replays.
   */
  async importModule(moduleId) {
    if (!isSupportedArcgisModuleId(moduleId)) {
      throw new Error(
        "app.import accepts an ArcGIS SDK module id in esri/... or @arcgis/core/... .js form."
      );
    }
    if (isSensitiveArcgisModuleId(moduleId)) {
      throw new Error(
        `App code cannot import SDK identity or configuration authority: ${moduleId}. Those hold the token itself; esri/request, esri/portal/* and the service APIs already spend it for you.`
      );
    }
    const esmModuleId = toEsmModuleId(moduleId);
    const cached = this.resources.modules[esmModuleId];
    if (cached) {
      return cached;
    }
    if (!this.resources.moduleLoader) {
      throw new Error(`The private ArcGIS module loader is unavailable for "${moduleId}".`);
    }
    const loaded = await withModuleImportTimeout(this.resources.moduleLoader(moduleId), moduleId);
    this.resources.modules[esmModuleId] = loaded;
    return loaded;
  }
  /** Each component of the page and whether it started, for the start status. */
  componentStartReport() {
    var _a, _b;
    return (_b = (_a = this.page) == null ? void 0 : _a.startReport()) != null ? _b : [];
  }
  recordDebugEvent(phase, action, status, details) {
    this.debugSequence += 1;
    this.debugEvents.push({
      seq: this.debugSequence,
      phase,
      action,
      status,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      ...(details == null ? void 0 : details.durationMs) !== void 0 ? { durationMs: details.durationMs } : {},
      ...details ? { details: redactDebugDetails(details) } : {}
    });
    if (this.debugEvents.length > MAX_DEBUG_EVENTS) {
      this.debugEvents.splice(0, this.debugEvents.length - MAX_DEBUG_EVENTS);
    }
  }
  /** Routes uncaught frame errors into the bounded app-code diagnostics. */
  captureFrameErrors() {
    window.addEventListener("error", (event) => {
      var _a;
      this.recordFrameError((_a = event.error) != null ? _a : event.message, event.filename);
    });
    window.addEventListener("unhandledrejection", (event) => {
      this.recordFrameError(event.reason, void 0);
    });
  }
  recordFrameError(error, filename) {
    var _a;
    if (isAbortError(error)) return;
    const stack = error == null ? void 0 : error.stack;
    const programPath = (_a = programPathFromFrame(filename)) != null ? _a : programPathFromFrame(stack);
    if (programPath) {
      const message = sanitizeErrorMessage(error);
      this.status = `App code failed: ${message}`;
    }
    const location = appSourceLocation(error);
    this.recordDebugEvent("runtime", "uncaught", "failed", {
      error: sanitizeErrorMessage(error),
      ...programPath ? { programPath } : {},
      ...location ? { location } : {}
    });
  }
};

// src/frame/page/map-sources.ts
async function readMapSources(map, warnings = [], onFailure) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const collection = (_f = (_e = (_b = (_a = map.allLayers) == null ? void 0 : _a.toArray) == null ? void 0 : _b.call(_a)) != null ? _e : (_d = (_c = map.layers) == null ? void 0 : _c.toArray) == null ? void 0 : _d.call(_c)) != null ? _f : [];
  const tables = (_i = (_h = (_g = map.allTables) == null ? void 0 : _g.toArray) == null ? void 0 : _h.call(_g)) != null ? _i : [];
  return (await Promise.all(
    [...collection, ...tables].map(async (layer) => {
      var _a2, _b2, _c2, _d2, _e2, _f2;
      if (!layer.id) return [];
      let loaded = false;
      try {
        await Promise.race([
          (_a2 = layer.load) == null ? void 0 : _a2.call(layer),
          wait(15e3).then(() => {
            throw Error("Layer load timed out.");
          })
        ]);
        loaded = true;
      } catch (error) {
        if (!isAbortError(error)) {
          const title = layer.title || layer.id;
          warnings.push(`${title}: ${sanitizeErrorMessage(error)}`);
          onFailure == null ? void 0 : onFailure(layer.id, title, error);
        }
      }
      const fields = loaded ? ((_b2 = layer.fields) != null ? _b2 : []).flatMap(
        ({ name, alias, type }) => name ? [{ name, ...alias ? { alias } : {}, ...type ? { type } : {} }] : []
      ) : void 0;
      const url = layer.url && /\/(?:Feature|Map)Server\/?$/iu.test(layer.url) && typeof layer.layerId === "number" && layer.layerId >= 0 ? `${layer.url.replace(/\/$/u, "")}/${layer.layerId}` : layer.url;
      const itemId = layer.type === "parquet" ? (_c2 = readParquetItemPortal(layer)) == null ? void 0 : _c2.itemId : (_d2 = layer.portalItem) == null ? void 0 : _d2.id;
      return [
        {
          layerId: layer.id,
          title: (_e2 = layer.title) != null ? _e2 : layer.id,
          type: (_f2 = layer.type) != null ? _f2 : "unknown",
          ...layer.geometryType ? { geometryType: layer.geometryType } : {},
          ...url ? { url } : {},
          ...itemId ? { itemId } : {},
          ...fields ? { fields } : {}
        }
      ];
    })
  )).flat();
}

export {
  __publicField,
  isReactPage,
  isAppArtifact,
  reportError,
  isAnonymousColdStart,
  classifyStartupAccessError,
  observeAnonymousFeatureLayerLoads,
  APP_RUNTIME_PAGE_KEPT_ERROR_CODE,
  parseParquetSource,
  readOwnedGraphicId,
  serializeValue,
  serializeRendererAppearance,
  isRecord3 as isRecord,
  toQueryPreviewFeatureDescriptor,
  toGeoprocessingFeatureCollection,
  aggregateStatisticValue,
  sortAggregateRows,
  toServiceSpatialRelationship,
  toExtent,
  toEpochMillis,
  readGraphic,
  collectSymbolTypes,
  toEsmModuleId,
  MAX_OBJECT_ID_SUGGESTIONS,
  readScriptTimeout,
  readApprovedScriptModulePaths,
  readWorkspaceModulePath,
  readModuleEntry,
  requireRecord,
  readObjectIdentity,
  readFeatureIdentities,
  quoteValue,
  quoteValues,
  describeAvailableIds,
  readExactFeatureObjectId,
  describeUnwrittenValues,
  requireRecords,
  readBoundedInt,
  appSourceLocation,
  sanitizeErrorMessage,
  appBaseUrl,
  createRuntimeSnapshotId,
  readGraphicPersistenceResult,
  normalizeAggregateGroupValue,
  isGeographic,
  assertLatitudes,
  readGeometryYs,
  withGeographicDefault,
  droppedSymbolTypes,
  readLayerSource,
  readOptionalLayerSource,
  flattenLayers,
  toBasemapCatalogDescriptor,
  loadResolvedBasemap,
  removeLayerByIdFromMap,
  describeLayerStyle,
  runtimeText,
  isQueryableLayer,
  isEmbeddedFeatureCollection,
  readEmbeddedFeatureCollectionLayer,
  readOnlyCollectionOf,
  describeReadOnlyCollectionChanges,
  writeClientSideLayers,
  readClientFeatureContent,
  immutableJsonSnapshot,
  withoutOperationalLayers,
  writeLayersAsScene,
  collectLayerIds,
  describeUncapturedLiveContent,
  isAppThemeMode,
  APP_DESIGN_STYLE_ID,
  currentAppMode,
  applyAppTheme,
  applyAppDesign,
  resolveColorMode,
  readViewerMode,
  applyAppLogo,
  brokenLogos,
  appThemeKey,
  readApp,
  wait,
  defaultOf,
  PageKeptError,
  COLOR_MODE_CHANGE_EVENT,
  NO_APP_VIEW,
  VIEW_REQUIRED,
  ReactPage,
  relativizeAppUrls,
  readHitTestGraphicMatch,
  readScreenAnchor,
  readPointerInput,
  OSM_STYLE_BASEMAP_DOCUMENT,
  isPortalItemId,
  describeBuiltInBasemapIds,
  parquetLayers,
  PARQUET_SCENE_ERROR,
  assertParquetDimension,
  missingParquetDataSourceError,
  savedParquetTableCaptureError,
  hasParquetSource,
  equivalentParquetSources,
  announceAppRuntimeStartFailed,
  readPreviewSessionView,
  readManagedBridgeContext,
  normalizeRelativePath,
  isManagedPreviewLocation,
  readParentIdentity,
  readParquetItemPortal,
  resolveLayerItemForAdd,
  initialViewKey,
  initView,
  CoreController,
  readMapSources
};
