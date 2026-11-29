/* global module */
(function (global) {
  'use strict';
  const VERSION = 1;
  function normalize(input) {
    if (!input || typeof input !== 'object') throw new Error('无效的共享配置');
    const text = (key, fallback = '') => typeof input[key] === 'string' ? input[key].trim() : fallback;
    const backend = text('backend', 'cli');
    if (!['cli', 'api', 'app-server'].includes(backend)) throw new Error('不支持的翻译后端');
    const side = text('side', 'right');
    if (!['left', 'right'].includes(side)) throw new Error('无效的译文位置');
    const baseUrl = text('baseUrl'); const model = text('model');
    if (backend === 'api') {
      const url = new URL(baseUrl);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('无效的 API 地址');
      if (!model) throw new Error('请填写 API 模型名称');
    }
    const reasoning = text('reasoning', 'low');
    if (!['', 'minimal', 'low', 'medium', 'high', 'xhigh'].includes(reasoning)) throw new Error('无效的推理强度');
    const innerTrim = Number(input.innerTrim ?? 80);
    if (!Number.isFinite(innerTrim) || innerTrim < 0 || innerTrim > 240) throw new Error('无效的 PDF 中缝参数');
    return { backend, model, baseUrl, apiKey: text('apiKey'), side, reasoning, innerTrim };
  }
  function fromPlugin(get) {
    const backend = String(get('backend', 'cli'));
    return normalize({ backend, model: get(backend === 'api' ? 'apiModel' : backend === 'app-server' ? 'appServerModel' : 'cliModel', ''),
      baseUrl: get('apiBaseURL', ''), apiKey: get('apiKey', ''), side: get('translationSide', 'right'),
      reasoning: get(backend === 'app-server' ? 'appServerReasoningEffort' : 'preservedPdfReasoning', 'low') || 'low', innerTrim: get('dualInnerTrimPoints', 80) });
  }
  function toPlugin(input) {
    const value = normalize(input);
    const modelKey = value.backend === 'api' ? 'apiModel' : value.backend === 'app-server' ? 'appServerModel' : 'cliModel';
    return { backend: value.backend, [modelKey]: value.model, apiBaseURL: value.baseUrl, apiKey: value.apiKey,
      translationSide: value.side, preservedPdfReasoning: value.reasoning, dualInnerTrimPoints: String(value.innerTrim),
      ...(value.backend === 'api' ? { apiProvider: 'custom', apiFormat: 'chat-completions' } : {}),
      ...(value.backend === 'app-server' ? { appServerReasoningEffort: value.reasoning } : {}) };
  }
  function snapshot(source, config, runtime) {
    if (!['desktop', 'zotero'].includes(source)) throw new Error('无效的配置来源');
    return { version: VERSION, source, updatedAt: new Date().toISOString(), config: normalize(config), ...(runtime ? { runtime } : {}) };
  }
  function readSnapshot(value, source) {
    if (!value || value.version !== VERSION || value.source !== source) throw new Error('共享配置版本或来源不匹配，请升级两端');
    return { ...value, config: normalize(value.config) };
  }
  const api = { VERSION, normalize, fromPlugin, toPlugin, snapshot, readSnapshot };
  global.PaperLingoSharedSettings = api;
  if (typeof module !== 'undefined') module.exports = api;
}(this));
