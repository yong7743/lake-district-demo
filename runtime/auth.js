const config = {"mode":"public","portalUrl":"https://esridevbeijing.maps.arcgis.com"};
const moduleIds = {"identityManager":"@arcgis/core/identity/IdentityManager.js","oauthInfo":"@arcgis/core/identity/OAuthInfo.js","config":"@arcgis/core/config.js"};
const catalog = {"en-US":"The ArcGIS module loader is unavailable.","zh-CN":"ArcGIS 模块加载器不可用。","zh":"ArcGIS 模块加载器不可用。"};
function loaderUnavailableMessage() {
  try {
    const locale = new Intl.Locale(document.documentElement.lang.trim() || 'en-US');
    return catalog[locale.baseName] ?? catalog[locale.language] ?? catalog['en-US'];
  } catch {
    return catalog['en-US'];
  }
}

function showFailure(error) {
  const node = document.getElementById('app-error');
  if (!node) return;
  node.hidden = false;
  node.textContent = error instanceof Error ? error.message : String(error);
}

// Without a deployment portal, the App's own portal from app.json, as an export would name it.
async function appPortalUrl() {
  try {
    const response = await fetch('./app.json', { cache: 'no-store' });
    const value = (await response.json())?.nova?.origin?.portalUrl;
    if (typeof value !== 'string' || !value.trim()) return undefined;
    return value.trim().replace(/\/sharing(?:\/rest)?\/?$/i, '').replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

async function start() {
  const loader = globalThis.$arcgis;
  if (!loader || typeof loader.import !== 'function') {
    throw new Error(loaderUnavailableMessage());
  }
  const esriConfig = await loader.import(moduleIds.config);
  const portalUrl = config.portalUrl ?? (await appPortalUrl());
  // Item ids, helper services and the basemap gallery resolve against this portal in both modes.
  if (portalUrl) esriConfig.portalUrl = portalUrl;
  if (config.mode === 'public') {
    await import("./runtime.js");
    return;
  }
  const [IdentityManager, OAuthInfo] = await Promise.all([
    loader.import(moduleIds.identityManager),
    loader.import(moduleIds.oauthInfo),
  ]);
  IdentityManager.registerOAuthInfos([
    new OAuthInfo({
      appId: config.appId,
      portalUrl,
      redirectUri: config.redirectUri,
      popup: false,
    }),
  ]);
  const sharingUrl = portalUrl.replace(/\/+$/, '') + '/sharing';
  try {
    await IdentityManager.checkSignInStatus(sharingUrl);
  } catch {
    await IdentityManager.getCredential(sharingUrl);
    location.reload();
    return;
  }
  await import("./runtime.js");
}

void start().catch(showFailure);
