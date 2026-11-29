# 划词翻译服务 / Selection translation providers

默认使用必应免密钥接口。失败不会自动调用付费模型，也不查询本地译文缓存。
Default: the keyless Bing browser endpoint. No automatic fallback to paid models or local translation-cache lookup.

在右侧“划词翻译”选择服务，展开“服务配置与连通测试”。测试只发送固定的 `Hello world`，不发送论文。
Choose a provider in the selection-translation tab and expand its configuration/test panel. Tests send only a fixed public example, not your paper.

| 服务 / Provider | 接入方式 / Availability |
| --- | --- |
| 必应 / Bing | 内置免密钥浏览器接口；默认 / Built-in keyless browser endpoint; default |
| Google | 内置免密钥网页接口，可能 429 限流 / Built-in web endpoint; may be rate-limited |
| 火山网页翻译 / Volcengine web | 内置免密钥网页接口；不是收费云 API / Built-in web endpoint, not the paid cloud API |
| MyMemory | 内置免密钥 API，有每日额度；自动按 UTF-8 字节数拆分 / Keyless API with daily quota; byte-aware splitting |
| 腾讯 TransMart | 内置免密钥网页接口；不是腾讯云收费 API / Built-in web endpoint, not Tencent Cloud |
| 有道 / Youdao | 内置公开演示接口，可能限流或停用 / Public demo endpoint; availability is not guaranteed |
| DeepLX | 填写自建或自备 `/translate` 地址及可选令牌 / Supply your own endpoint and optional token |
| Google(API) | 填写自己的 Google Cloud API 密钥，可能计费 / Requires your own Cloud API key; may incur charges |
| CNKI、海词、金山词霸 | 直连接口未验证或不适合安全直连；保留兼容代理入口，不能视为已连通 / Native access not validated or unsafe; compatible proxy configuration only |

兼容代理约定：HTTPS POST `{ "text": "...", "source": "en", "target": "zh" }`，返回 `{ "translation": "..." }`。
Compatible proxy contract: HTTPS POST with `text`, `source`, and `target`; return a string `translation` field.
非本机 HTTP 地址会被拒绝。DeepLX 等本机服务允许 `http://127.0.0.1` / `http://localhost`。
Remote plain HTTP is rejected; loopback HTTP is allowed for local services.

密钥只保存在 Zotero 本机配置目录，不写入 XPI、源码或测试报告。不要把密钥填在地址中。
Keys are stored only in the local Zotero profile, not in source code, the XPI, or test reports. Do not put keys in URLs.

“免密钥”不等于无限额度或永远稳定。划选文字会发送给所选服务商，请勿发送不允许外传的材料。
Keyless does not mean unlimited or permanently available. Selected text is sent to the chosen provider; do not submit restricted material.

开发者可运行 `node scripts/test-free-selection-providers.mjs` 检查本机网络。该脚本仅测试免密钥服务，不读取个人配置或付费密钥。
The optional network smoke test uses public example text and free providers only; it does not read personal settings or paid API keys.

接口资料参考：[Translate for Zotero 服务目录](https://github.com/windingwind/zotero-pdf-translate/tree/main/src/modules/services)、[MyMemory API 说明](https://mymemory.translated.net/doc/spec.php)。本插件适配器独立实现，不复制第三方插件源码或账户密钥。
Protocol references: the provider directory linked above and the MyMemory API specification. Adapters are independently implemented; third-party plugin source and account credentials are not bundled.
