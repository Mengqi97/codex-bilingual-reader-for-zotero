import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

// Preview the actual production markup and controller with isolated sample data.
// Does not read or write Zotero's profile or reading history.
const source = await readFile(resolve("addon/content/reading-history.xhtml"), "utf8");
const styles = [...source.matchAll(/<html:style>([\s\S]*?)<\/html:style>/g)]
  .map(match => match[1].replace('@import url("chrome://codex-bilingual/content/dialog.css");', '@import url("../../addon/content/dialog.css");')).join("\n");
const main = source.match(/<html:main[\s\S]*?<\/html:main>/)[0].replaceAll("html:", "")
  .replace(/<(div|span|p|h2|strong|ul|i)([^>]*?)\/>/g, "<$1$2></$1>");
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>阅读足迹 · 演示</title>
<style>${styles} body{margin:0;} .demo{padding:8px 22px;background:#fff3cd;color:#594400;font-size:12px;}</style>
<div class="demo">界面预览 · 以下为虚构演示数据，不代表真实阅读记录</div>${main}
<script src="../../src/reading-history.js"></script><script>
const helper=window.CodexReadingHistory;
const rows=[]; const now=new Date();
for(let i=0;i<365;i++){
  const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12);
  if(i%7===2||i%11===3)continue;
  for(let n=0;n<(i%3)+1;n++)rows.push({day:helper.localDay(date),library:"personal",key:["PAPER001","PAPER002","PAPER003"][n],device:"preview",title:["示例论文：视觉上下文学习与检索策略","示例论文：机器人规划中的反事实推理","示例论文：多模态模型评估方法"][n],seconds:(n+1)*420,firstAt:date.toISOString(),lastAt:new Date(date.getTime()+(n+1)*420000).toISOString()});
}
let enabled=true;
window.Zotero={CodexBilingual:{readingHistory:{...helper,day:helper.localDay,list:async()=>helper.summarize(rows,{minimumSeconds:0}),enabled:()=>enabled,setEnabled:value=>{enabled=value},path:()=>"<Zotero 数据目录>/zotero-research-archive/reading-history-v1.json",select:async()=>{},transfer:async()=>false,clear:async()=>{rows.length=0},exportLog:async()=>false}}};
window.Services={prompt:{confirm:()=>false}};
</script><script src="../../addon/content/reading-history.js"></script></html>`;
await mkdir(resolve("output/playwright"), { recursive: true });
const destination = resolve("output/playwright/reading-history-preview.html");
await writeFile(destination, html);
console.log(destination);
