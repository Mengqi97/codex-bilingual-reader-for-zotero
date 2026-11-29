/* global module */
(function (global) {
  "use strict";

  const CATALOG = [
    { id: "bing", label: "必应", free: true, endpoint: "https://edge.microsoft.com/translate/translatetext", note: "免密钥的浏览器翻译接口，可能限流或变更。默认免费服务。" },
    { id: "cnki", label: "CNKI", mode: "proxy", note: "原网页接口未能验证；可填写自备 HTTPS 兼容代理地址，不表示 CNKI 官方接口已接通。" },
    { id: "deeplx", label: "DeepLX", mode: "endpoint", note: "填写自己的 DeepLX /translate 地址，可选访问令牌。自建服务或第三方服务是否收费由提供方决定。" },
    { id: "google", label: "Google", free: true, endpoint: "https://translate.googleapis.com/translate_a/single", note: "免密钥网页接口，非 Google Cloud API；可能出现 429 限流。" },
    { id: "google-api", label: "Google(API)", mode: "key", endpoint: "https://translation.googleapis.com/language/translate/v2", note: "需要个人 Google Cloud API 密钥，可能计费。不会自动调用。" },
    { id: "haici", label: "海词", mode: "proxy", note: "旧接口依赖 HTTP 和过期微软服务，不直接发送论文内容；可填写 HTTPS 兼容代理。" },
    { id: "huoshanweb", label: "火山网页翻译", free: true, endpoint: "https://translate.volcengine.com/crx/translate/v1/", note: "免密钥网页接口，不是火山云付费 API；可能限流或停用。" },
    { id: "iciba", label: "金山词霸", mode: "proxy", note: "网页签名接口未独立验证；保留 HTTPS 兼容代理入口，不假定可直接使用。" },
    { id: "mymemory", label: "MyMemory", free: true, endpoint: "https://api.mymemory.translated.net/get", note: "免密钥但有每日免费额度。单次 500 字节限制会按句拆分；请求只发往 MyMemory。" },
    { id: "transmart", label: "腾讯TransMart", free: true, endpoint: "https://transmart.qq.com/api/imt", note: "免密钥网页翻译接口，不是腾讯云收费 API；可能限流或变更。" },
    { id: "youdao", label: "有道", free: true, endpoint: "https://aidemo.youdao.com/trans", note: "公开演示翻译接口，可能限流或停用，不保证长期可用。" },
  ];

  function validateEndpoint(value) {
    const url = new URL(value);
    if (url.username || url.password) throw new Error("请把密钥填入访问令牌栏，不要放在地址的用户名或密码中。");
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
      throw new Error("翻译接口须使用 HTTPS；只有本机 localhost/127.0.0.1 允许 HTTP。");
    }
    return url;
  }

  function utf8Length(text) {
    let length = 0;
    for (const char of text) { const code = char.codePointAt(0); length += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4; }
    return length;
  }

  function splitMyMemory(text) {
    const result = []; let current = "", bytes = 0;
    for (const part of text.match(/[^.!?。！？\n]+[.!?。！？\n]*|[.!?。！？\n]+/g) || []) {
      if (current && bytes + utf8Length(part) > 480) { result.push(current); current = ""; bytes = 0; }
      for (const char of part) {
        const size = utf8Length(char);
        if (bytes + size > 480) { result.push(current); current = ""; bytes = 0; }
        current += char; bytes += size;
      }
    }
    if (current) result.push(current);
    return result;
  }

  async function translate(id, text, { request, chinese = false, config = {}, timeout = 12000 } = {}) {
    const provider = CATALOG.find(entry => entry.id === id);
    if (!provider) throw new Error("未知划词服务，请重新选择。");
    if (!String(text).trim()) throw new Error("没有可翻译的文字。");
    if (provider.mode === "proxy" && !config.endpoint) throw new Error(provider.label + "尚未接通直连接口。请展开服务配置，填写自己的兼容代理地址。");
    if (provider.mode === "endpoint" && !config.endpoint) throw new Error("请先填写自己的 DeepLX /translate 地址。");
    if (provider.mode === "key" && !config.key) throw new Error("请先填写个人 Google Cloud API 密钥；该服务可能计费。");
    const endpoint = validateEndpoint(config.endpoint || provider.endpoint);
    const headers = { "Content-Type": "application/json" };
    if (config.key) headers[provider.mode === "key" ? "X-Goog-Api-Key" : "Authorization"] = provider.mode === "key" ? config.key : "Bearer " + config.key;
    const options = { responseType: "json", successCodes: [200], timeout, headers };
    const from = chinese ? "zh" : "en", to = chinese ? "en" : "zh";
    const deadline = Date.now() + 30000;
    const call = async (method, url, body, extra = {}) => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error(provider.label + "翻译超过 30 秒，请缩小选区后重试。");
      try {
        const response = await request(method, String(url), { ...options, ...extra, timeout: Math.min(timeout, remaining), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        return response.response;
      } catch (error) {
        const status = Number(error.status || error.xmlhttp?.status);
        if (status === 429 || /429/.test(String(error.message || error))) throw new Error(provider.label + "被限流（429）。请选择其它免费服务；不会回退到付费模型。");
        throw new Error(provider.label + "请求失败或超时" + (status ? "（" + status + "）" : "") + "，请检查网络或服务配置。");
      }
    };
    let result;
    if (id === "bing") {
      endpoint.search = new URLSearchParams({ from: chinese ? "zh-Hans" : "en", to: chinese ? "en" : "zh-Hans", isEnterpriseClient: "false" });
      const data = await call("POST", endpoint, [text]);
      result = data?.[0]?.translations?.[0]?.text;
    } else if (id === "google") {
      if (Array.from(text).length > 4000) throw new Error("Google 网页接口单次最多 4000 字符，请缩小选区或选择其它服务。");
      endpoint.search = new URLSearchParams({ client: "gtx", sl: chinese ? "zh-CN" : "en", tl: chinese ? "en" : "zh-CN", dt: "t", q: text });
      const data = await call("GET", endpoint);
      result = Array.isArray(data?.[0]) ? data[0].map(row => typeof row?.[0] === "string" ? row[0] : "").join("") : "";
    } else if (id === "mymemory") {
      const parts = splitMyMemory(text);
      const translated = [];
      // Anonymous quotas are shared by IP; do not fan out requests or retry a
      // depleted quota. Splitting preserves every code point and its order.
      for (const part of parts) {
        const url = new URL(endpoint); url.search = new URLSearchParams({ q: part, langpair: (chinese ? "zh-CN" : "en") + "|" + (chinese ? "en" : "zh-CN") });
        const data = await call("GET", url);
        if (data?.quotaFinished || Number(data?.responseStatus) !== 200) throw new Error("MyMemory 免费额度不足或请求被拒绝：" + String(data?.responseDetails || "请稍后再试") + "；不会调用付费服务。");
        if (typeof data?.responseData?.translatedText !== "string") throw new Error("MyMemory 没有返回可用译文。");
        translated.push(data.responseData.translatedText);
      }
      result = translated.join(" ");
    } else if (id === "huoshanweb") {
      const data = await call("POST", endpoint, { source_language: from, target_language: to, text });
      result = data?.translation;
    } else if (id === "transmart") {
      const uuid = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => { const digit = Math.floor(Math.random() * 16); return (char === "x" ? digit : (digit & 3) | 8).toString(16); });
      const data = await call("POST", endpoint, { header: { fn: "auto_translation", client_key: "browser-chrome-120.0.0-Windows-" + uuid + "-" + Date.now() }, type: "plain", model_category: "normal", source: { lang: from, text_list: [text] }, target: { lang: to } });
      result = Array.isArray(data?.auto_translation) ? data.auto_translation.join("\n") : "";
    } else if (id === "youdao") {
      const response = await call("POST", endpoint, undefined, { headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ from: chinese ? "zh-CHS" : "en", to: chinese ? "en" : "zh-CHS", q: text }).toString() });
      result = Array.isArray(response?.translation) ? response.translation.join("\n") : "";
    } else if (id === "google-api") {
      const data = await call("POST", endpoint, { q: [text], source: chinese ? "zh-CN" : "en", target: chinese ? "en" : "zh-CN", format: "text" });
      result = data?.data?.translations?.[0]?.translatedText;
    } else if (id === "deeplx") {
      const data = await call("POST", endpoint, { text, source_lang: chinese ? "ZH" : "EN", target_lang: chinese ? "EN" : "ZH" });
      result = typeof data?.data === "string" ? data.data : data?.translation;
    } else {
      // Explicitly configured compatible proxies, not undocumented claims of
      // native CNKI/Haici/ICIBA support. The contract is visible in the UI.
      const data = await call("POST", endpoint, { text, source: from, target: to });
      result = data?.translation || data?.translatedText;
    }
    if (typeof result !== "string" || !result.trim()) throw new Error(provider.label + "没有返回可用译文。网页接口可能已变更或需要授权。");
    return { text: result, provider: id };
  }

  const api = { CATALOG, translate, validateEndpoint, utf8Length, splitMyMemory };
  global.CodexSelectionProviders = api;
  if (typeof module !== "undefined") module.exports = api;
}(this));
